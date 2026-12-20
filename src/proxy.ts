/**
 * Proxy (ex-middleware) de ForMenu v2. Ses rôles :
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
 * 5. Sur l'hôte de la carte, /admin et /cms sont renvoyés vers le site principal (SERVER_URL) : l'admin n'a qu'une
 *    adresse, celle de ses cookies de session (05/11/2026 ; avant, app-beta.formenu.fr/admin servait l'admin).
 * 7. /cms/forgot (page « mot de passe oublié » de Payload, liée depuis /cms/login) renvoie vers celle de l'admin :
 *    son formulaire appelait une route fermée (4.) et ne pouvait pas aboutir.
 * 6. Hors production (FORMENU_INDEXABLE absente, src/lib/indexation.ts), en-tête `X-Robots-Tag: noindex` sur toutes
 *    les réponses qui passent ici. Lu à l'exécution : les en-têtes de next.config sont figés au build.
 */
import { type NextRequest, NextResponse } from 'next/server'

import { siteIndexable, X_ROBOTS_NOINDEX } from './lib/indexation'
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
	// Lien du changement d'adresse email, ouvert parfois sur un autre appareil que celui de la demande.
	'/admin/confirmer-email',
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

/**
 * Adresse de l'admin ou du CMS sur le site principal pour une requête reçue sur l'hôte de la carte (voir 5.), ou
 * null. `/api` n'est jamais renvoyé : la carte y lit ses images (/api/media/file/...). Pas de renvoi si SERVER_URL
 * est absente, illisible ou elle-même un hôte de carte (boucle).
 *
 * Pas de renvoi non plus vers une adresse locale (localhost, 127.0.0.1…, développement et tests) : Next rend relatif
 * (`/admin`) un renvoi vers sa propre adresse d'écoute, que le navigateur suivrait sur l'hôte de la carte, en boucle.
 * Derrière Coolify, l'adresse d'écoute (0.0.0.0:3000) n'est jamais SERVER_URL.
 */
export function adresseHorsCarte(
	chemin: string,
	recherche: string,
	hote: string | null,
	serveur: string | undefined = process.env.SERVER_URL
): string | null {
	if (!estHoteCarte(hote) || !/^\/(admin|cms)(\/|$)/i.test(chemin) || !serveur) return null
	let base: URL
	try {
		base = new URL(serveur)
	} catch {
		return null
	}
	if (!/^https?:$/.test(base.protocol) || estHoteCarte(base.host)) return null
	if (/^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1?\])$/i.test(base.hostname)) return null
	return `${base.origin}${chemin}${recherche}`
}

/**
 * Adresse sans « www. » pour une requête reçue sur `www.` + l'hôte de SERVER_URL (www.formenu.fr → formenu.fr), ou
 * null. Seul ce nom-là est renvoyé : un autre hôte en www. reçu par erreur ne devient pas une redirection ouverte.
 */
export function adresseSansWww(
	chemin: string,
	recherche: string,
	hote: string | null,
	serveur: string | undefined = process.env.SERVER_URL
): string | null {
	if (!hote || !serveur) return null
	let base: URL
	try {
		base = new URL(serveur)
	} catch {
		return null
	}
	if (hote.toLowerCase() !== `www.${base.host.toLowerCase()}`) return null
	return `${base.origin}${chemin}${recherche}`
}

/** Page « mot de passe oublié » de Payload (voir 7.), chemin décodé comme pour les routes fermées. */
export function estMotDePasseOublieCms(chemin: string): boolean {
	let c: string
	try {
		c = decodeURIComponent(chemin)
	} catch {
		return false
	}
	return /^\/cms\/forgot\/?$/.test(c.replace(/\/{2,}/g, '/').toLowerCase())
}

/** Réponse finale : `X-Robots-Tag: noindex` hors production (voir 6.). */
function finir(res: NextResponse): NextResponse {
	if (!siteIndexable()) res.headers.set('X-Robots-Tag', X_ROBOTS_NOINDEX)
	return res
}

export function proxy(req: NextRequest) {
	return finir(aiguiller(req))
}

function aiguiller(req: NextRequest): NextResponse {
	const { pathname, search } = req.nextUrl

	if (estRouteCompteFermee(pathname)) return new NextResponse(null, { status: 404 })
	const sansWww = adresseSansWww(pathname, search, req.headers.get('host'))
	if (sansWww) return NextResponse.redirect(sansWww, 308)
	const horsCarte = adresseHorsCarte(pathname, search, req.headers.get('host'))
	if (horsCarte) return NextResponse.redirect(horsCarte, 307)
	if (estMotDePasseOublieCms(pathname)) {
		const url = req.nextUrl.clone()
		url.pathname = '/admin/mot-de-passe-oublie'
		url.search = ''
		return NextResponse.redirect(url, 307)
	}
	// L'API et /cms n'entrent ici que pour les contrôles ci-dessus (et l'en-tête de 6.).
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
	// (`:path*` couvre aussi les segments encodés) ; les médias, pour l'en-tête X-Robots-Tag de la préproduction.
	matcher: ['/((?!_next/|api/|cms(?:/|$)).*)', '/api/users/:path*', '/api/media/:path*', '/cms/:path*'],
}
