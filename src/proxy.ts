/**
 * Proxy (ex-middleware) de ForMenu v2. Trois rôles :
 *
 * 1. Réécriture par hôte. Sur l'hôte de la carte (app.formenu.fr), `/<slug>/...` est servi par
 *    `/carte/<slug>/...` : les URL publiques et les QR codes imprimés ne changent pas.
 *    Les fichiers de public/, /_next, /api et /cms ne sont jamais réécrits.
 * 2. Protection de /admin : sans cookie de session, renvoi vers la page de connexion. Le cookie
 *    n'est qu'un indice : chaque page de l'admin revérifie l'utilisateur côté serveur.
 * 3. Redirections des anciennes URL de l'admin (/auth/signin, /auth/signout) et des anciens slugs de restaurant
 *    (ANCIENS_SLUGS : `/<ancien>/...` sur l'hôte de la carte, `/carte/<ancien>/...` partout), en 308.
 * 4. Fermeture des routes REST de Payload pour le mot de passe oublié, la réinitialisation et la
 *    vérification d'email : ces parcours passent par les pages de l'admin et leurs Server Actions,
 *    limitées en nombre de tentatives (lot L8).
 */
import { type NextRequest, NextResponse } from 'next/server'

import { ANCIENS_SLUGS, SLUGS_RESERVES } from './lib/slugs'

const HOTES_CARTE = (process.env.CARTE_HOSTS || 'app.formenu.fr,app-beta.formenu.fr,app.localhost')
	.split(',')
	.map(h => h.trim().toLowerCase())
	.filter(Boolean)

/** Pages de l'admin accessibles sans être connecté. */
const ADMIN_PUBLIC = [
	'/admin/connexion',
	'/admin/inscription',
	'/admin/mot-de-passe-oublie',
	'/admin/reinitialiser',
	'/admin/verification',
]

/**
 * Ressources de ces pages servies sous /admin, libres elles aussi (chemin exact, rien d'autre) : le logo de la page de
 * connexion restait cassé sans session (307 vers la connexion), comme dans l'ancien admin.
 */
const RESSOURCES_ADMIN_PUBLIQUES = ['/admin/menu_final.svg']

/** Chemin de l'admin accessible sans session : pages publiques (et leurs sous-chemins), ressources listées. */
export function adminSansSession(pathname: string): boolean {
	return (
		RESSOURCES_ADMIN_PUBLIQUES.includes(pathname) ||
		ADMIN_PUBLIC.some(p => pathname === p || pathname.startsWith(`${p}/`))
	)
}

const ANCIENNES_URL: Record<string, string> = {
	'/auth/signin': '/admin/connexion',
	'/auth/signout': '/admin/deconnexion',
}

export function estHoteCarte(hote: string | null): boolean {
	if (!hote) return false
	return HOTES_CARTE.includes(hote.split(':')[0].toLowerCase())
}

/** Chemin interne servi pour un chemin public de l'hôte carte, ou null s'il ne faut pas réécrire. */
export function cheminCarte(chemin: string): string | null {
	if (chemin === '/' || chemin === '') return '/carte'
	let premier: string
	try {
		premier = decodeURIComponent(chemin.split('/')[1] ?? '').toLowerCase()
	} catch {
		return null
	}
	if (SLUGS_RESERVES.has(premier)) return null
	// Un fichier (point dans le dernier segment) n'est jamais une carte.
	if (/\.[a-z0-9]+$/i.test(chemin)) return null
	return `/carte${chemin}`
}

/**
 * Nouveau chemin pour un ancien slug de restaurant, ou null. `surHoteCarte` : forme `/<slug>[/...]` de
 * app.formenu.fr ; sinon (et aussi sur l'hôte de la carte) forme interne `/carte/<slug>[/...]`.
 * Seul le segment exact compte : `/les-pieds-dans-l-eau-2` n'est pas redirigé.
 */
export function cheminAncienSlug(chemin: string, surHoteCarte: boolean): string | null {
	const m = /^(\/carte)?\/([^/]+)(\/.*)?$/.exec(chemin)
	if (!m) return null
	const [, prefixe = '', segment, reste = ''] = m
	if (!prefixe && !surHoteCarte) return null
	let slug: string
	try {
		slug = decodeURIComponent(segment).toLowerCase()
	} catch {
		return null
	}
	const nouveau = Object.hasOwn(ANCIENS_SLUGS, slug) ? ANCIENS_SLUGS[slug] : undefined
	return nouveau ? `${prefixe}/${nouveau}${reste}` : null
}

/**
 * Routes REST de Payload fermées (voir 4.). La fermeture qui fait foi est dans la collection Users (endpoints
 * déclarés avant ceux de Payload, garde beforeOperation) : un chemin encodé (`%66irst-register`) n'entre pas toujours
 * dans ce proxy. Ici, un renfort sur le chemin décodé : avec `first-register` et la page /cms/create-first-user, sur
 * une base sans compte, Payload créerait le premier compte avec le rôle choisi par le visiteur.
 */
export function estRouteCompteFermee(chemin: string): boolean {
	let c: string
	try {
		c = decodeURIComponent(chemin)
	} catch {
		return true
	}
	c = c.replace(/\/{2,}/g, '/').toLowerCase()
	return (
		/^\/api\/users\/(forgot-password|reset-password|verify|first-register)(\/|$)/.test(c) ||
		/^\/cms\/create-first-user\/?$/.test(c)
	)
}

export function proxy(req: NextRequest) {
	const { pathname, search } = req.nextUrl

	if (estRouteCompteFermee(pathname)) return new NextResponse(null, { status: 404 })
	// L'API et /cms n'entrent ici que pour le contrôle ci-dessus.
	if (/^\/(api|cms)(\/|$)/.test(pathname)) return NextResponse.next()

	const ancienne = ANCIENNES_URL[pathname]
	if (ancienne) return NextResponse.redirect(new URL(ancienne + search, req.url), 308)

	const hoteCarte = estHoteCarte(req.headers.get('host'))
	const renomme = cheminAncienSlug(pathname, hoteCarte)
	if (renomme) {
		const url = req.nextUrl.clone()
		url.pathname = renomme
		return NextResponse.redirect(url, 308)
	}

	if (hoteCarte) {
		const cible = cheminCarte(pathname)
		if (cible) {
			const url = req.nextUrl.clone()
			url.pathname = cible
			return NextResponse.rewrite(url)
		}
		return NextResponse.next()
	}

	if (pathname === '/admin' || pathname.startsWith('/admin/')) {
		if (!adminSansSession(pathname) && !req.cookies.has('payload-token')) {
			const url = req.nextUrl.clone()
			url.pathname = '/admin/connexion'
			url.search = ''
			return NextResponse.redirect(url)
		}
	}
	return NextResponse.next()
}

export const config = {
	// Tout sauf les ressources de Next. L'API des comptes et /cms ne passent que par le contrôle des routes fermées
	// (`:path*` couvre aussi les segments encodés).
	matcher: ['/((?!_next/|api/|cms(?:/|$)).*)', '/api/users/:path*', '/cms/:path*'],
}
