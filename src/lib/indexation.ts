/*
 * Indexation par les moteurs de recherche (05/11/2026).
 *
 * Une seule application sert la production (formenu.fr, app.formenu.fr) et la préproduction (beta.formenu.fr,
 * app-beta.formenu.fr). L'indexation dépend d'une variable d'environnement explicite, lue à l'exécution, plutôt que de
 * l'hôte (un hôte de plus, un nom mal recopié ou un en-tête Host forgé ne doivent pas ouvrir la préproduction) :
 *
 * - FORMENU_INDEXABLE=1 (production seulement) : robots.txt autorise et cite sitemap.xml ;
 * - absente ou toute autre valeur : robots.txt « Disallow: / » et en-tête `X-Robots-Tag: noindex, nofollow` sur
 *   toutes les réponses qui passent par src/proxy.ts.
 */

/** Vrai si le site peut être indexé (FORMENU_INDEXABLE=1, lue à chaque appel : pas figée au build). */
export function siteIndexable(): boolean {
	return process.env.FORMENU_INDEXABLE === '1'
}

/** Valeur de l'en-tête X-Robots-Tag hors production. */
export const X_ROBOTS_NOINDEX = 'noindex, nofollow'

/** Adresse du site principal (vitrine et admin), sans `/` final : SERVER_URL, sinon formenu.fr. */
export function baseSite(): string {
	return (process.env.SERVER_URL || 'https://formenu.fr').replace(/\/+$/, '')
}
