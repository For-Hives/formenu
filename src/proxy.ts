/**
 * Proxy (ex-middleware) de ForMenu v2. Trois rôles :
 *
 * 1. Réécriture par hôte. Sur l'hôte de la carte (app.formenu.fr), `/<slug>/...` est servi par
 *    `/carte/<slug>/...` : les URL publiques et les QR codes imprimés ne changent pas.
 *    Les fichiers de public/, /_next, /api et /cms ne sont jamais réécrits.
 * 2. Protection de /admin : sans cookie de session, renvoi vers la page de connexion. Le cookie
 *    n'est qu'un indice : chaque page de l'admin revérifie l'utilisateur côté serveur.
 * 3. Redirections des anciennes URL de l'admin (/auth/signin, /auth/signout).
 * 4. Fermeture des routes REST de Payload pour le mot de passe oublié, la réinitialisation et la
 *    vérification d'email : ces parcours passent par les pages de l'admin et leurs Server Actions,
 *    limitées en nombre de tentatives (lot L8).
 */
import { type NextRequest, NextResponse } from 'next/server'

import { SLUGS_RESERVES } from './lib/slugs'

const HOTES_CARTE = (process.env.CARTE_HOSTS || 'app.formenu.fr,app-beta.formenu.fr,app.localhost')
	.split(',')
	.map(h => h.trim().toLowerCase())
	.filter(Boolean)

/** Pages de l'admin accessibles sans être connecté. */
const ADMIN_PUBLIC = ['/admin/connexion', '/admin/inscription', '/admin/mot-de-passe-oublie', '/admin/reinitialiser', '/admin/verification']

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
 * Routes REST de Payload fermées (voir 4.). Avec `first-register` et la page /cms/create-first-user : sur une base
 * sans compte, Payload crée le premier compte avec overrideAccess et les données du client, donc avec le rôle choisi
 * par le visiteur. Le super-admin ne vient que du seed.
 */
export function estRouteCompteFermee(chemin: string): boolean {
	return /^\/api\/users\/(forgot-password|reset-password|verify|first-register)(\/|$)/.test(chemin) || /^\/cms\/create-first-user\/?$/.test(chemin)
}

export function proxy(req: NextRequest) {
	const { pathname, search } = req.nextUrl

	if (estRouteCompteFermee(pathname)) return new NextResponse(null, { status: 404 })

	const ancienne = ANCIENNES_URL[pathname]
	if (ancienne) return NextResponse.redirect(new URL(ancienne + search, req.url), 308)

	if (estHoteCarte(req.headers.get('host'))) {
		const cible = cheminCarte(pathname)
		if (cible) {
			const url = req.nextUrl.clone()
			url.pathname = cible
			return NextResponse.rewrite(url)
		}
		return NextResponse.next()
	}

	if (pathname === '/admin' || pathname.startsWith('/admin/')) {
		const libre = ADMIN_PUBLIC.some(p => pathname === p || pathname.startsWith(p + '/'))
		if (!libre && !req.cookies.has('payload-token')) {
			const url = req.nextUrl.clone()
			url.pathname = '/admin/connexion'
			url.search = ''
			return NextResponse.redirect(url)
		}
	}
	return NextResponse.next()
}

export const config = {
	// Ni les ressources de Next, ni l'API, ni le CMS.
	matcher: ['/((?!_next/|api/|cms(?:/|$)).*)', '/api/users/forgot-password', '/api/users/reset-password', '/api/users/verify/:path*', '/api/users/first-register', '/cms/create-first-user'],
}
