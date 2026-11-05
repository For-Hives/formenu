/**
 * Slugs de restaurant interdits.
 *
 * Sur app.formenu.fr, l'adresse d'une carte est `/<slug>` : tout premier segment qui n'est pas un
 * slug réservé est réécrit vers `/carte/<slug>` (src/proxy.ts). Un restaurant ne doit donc jamais
 * pouvoir prendre le nom d'une route de l'application ni d'un fichier ou dossier de `public/`
 * (sinon `/icons/...` ou `/logo.svg` deviendrait sa carte, ou sa carte deviendrait inaccessible).
 *
 * La liste des entrées de `public/` est générée (npm run slugs:reserves) et vérifiée par les tests.
 */
import entreesPublic from './slugs-reserves-public.json'

/** Premiers segments utilisés par l'application (routes, API, ressources de Next). */
export const SEGMENTS_APPLICATION = [
	'_next',
	'admin',
	'api',
	'auth',
	'blog',
	'carte',
	'cart',
	'cms',
	'demo',
	'formenu',
	'mentions-legales',
	'open-source',
	'programme-dapport-daffaires',
	'static',
	'www',
	'app',
	'inscription',
	'connexion',
	'deconnexion',
	'robots.txt',
	'sitemap.xml',
	'manifest.webmanifest',
	'favicon.ico',
	'icon',
	'apple-icon',
	'opengraph-image',
	'twitter-image',
] as const

/**
 * Anciens slugs de restaurant → slug actuel. Le restaurant de démonstration portait le nom d'un vrai restaurant
 * (« Les pieds dans l'eau ») : il est devenu le restaurant fictif « Le Cormoran Bleu ». Les adresses déjà
 * partagées ou imprimées en QR codes sont redirigées de façon permanente (src/proxy.ts) ; l'ancien slug reste
 * réservé pour qu'aucun nouveau restaurant ne le reprenne (sa carte serait inaccessible derrière la redirection).
 */
export const ANCIENS_SLUGS: Readonly<Record<string, string>> = {
	'les-pieds-dans-l-eau': 'le-cormoran-bleu',
}

export const SLUGS_RESERVES: ReadonlySet<string> = new Set<string>([
	...SEGMENTS_APPLICATION,
	...(entreesPublic as string[]),
	...Object.keys(ANCIENS_SLUGS),
])

/** Forme d'un slug : minuscules, chiffres et tirets simples, 2 à 64 caractères. */
export const FORME_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function estSlugReserve(slug: string): boolean {
	return SLUGS_RESERVES.has(slug.toLowerCase())
}

/** Message d'erreur, ou true si le slug est utilisable. */
export function validerSlug(slug: unknown): true | string {
	if (typeof slug !== 'string' || slug.length < 2 || slug.length > 64) {
		return "L'adresse doit faire entre 2 et 64 caractères."
	}
	if (!FORME_SLUG.test(slug)) {
		return "L'adresse ne peut contenir que des lettres minuscules sans accent, des chiffres et des tirets."
	}
	if (estSlugReserve(slug)) return 'Cette adresse est réservée.'
	return true
}
