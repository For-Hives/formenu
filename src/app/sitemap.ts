import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { lireRestaurant, lireRestaurants } from '@/lib/carte/services/lecture'
import { baseCarte } from '@/lib/gestion/lienCarte'
import { baseSite } from '@/lib/indexation'
import { payload } from '@/lib/payload'
import { lireArticles } from '@/lib/vitrine/blog'
import { estHoteCarte } from '@/proxy'

// Lu à chaque requête (base de données et hôte du serveur qui répond) : rien n'est figé au build.
export const dynamic = 'force-dynamic'
/** Pages publiques de la vitrine (formenu.fr). Sans la page d'apport d'affaires, en noindex. */
/** Pages publiques de la vitrine (formenu.fr). */
const PAGES_VITRINE = ['/', '/demo', '/blog', '/open-source', '/mentions-legales']

/**
 * Plan du site, propre à chaque domaine (un plan ne liste que des adresses de son domaine) :
 * - site principal : pages de la vitrine et articles publiés du blog ;
 * - domaine de la carte : accueil, puis chaque restaurant de la liste publique (en ligne, et restaurant de démo ou
 *   restaurateur qui a accepté d'y figurer : `listePublique`, voir LISTE_PUBLIQUE) avec les sections de ses cartes
 *   disponibles aujourd'hui. Les autres restaurants restent ouverts à leur adresse (QR codes), sans être annoncés.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const p = await payload()
	if (!estHoteCarte((await headers()).get('host'))) {
		const base = baseSite()
		const articles = await lireArticles(p)
		return [
			...PAGES_VITRINE.map(chemin => ({ url: `${base}${chemin === '/' ? '' : chemin}` })),
			...articles.map(a => ({
				url: `${base}/blog/${encodeURIComponent(a.attributes.slug)}`,
				...(a.attributes.date ? { lastModified: a.attributes.date } : {}),
			})),
		]
	}

	const base = baseCarte()
	const restaurants = await lireRestaurants(p)
	const adresses: MetadataRoute.Sitemap = [{ url: base }]
	for (const { id, slug } of restaurants) {
		if (!slug) continue
		const [restaurant] = await lireRestaurant(p, id)
		// Toutes les cartes hors période (ou aucune) : la page du restaurant est vide, pas annoncée (« soft 404 »).
		if (!restaurant?.menus?.length) continue
		const racine = `${base}/${encodeURIComponent(slug)}`
		adresses.push({ url: racine })
		for (const carte of restaurant?.menus ?? []) {
			for (const section of carte.categories) adresses.push({ url: `${racine}/${section.id}` })
		}
	}
	return adresses
}
