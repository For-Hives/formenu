/*
 * Lectures Payload de la carte publique, avec les droits du PUBLIC.
 *
 * Toutes les requêtes passent `overrideAccess: false` sans utilisateur : la carte ne voit que ce que
 * le contrôle d'accès des collections publie (restaurant activé, cartes et plats activés, médias
 * publics). Aucun jeton, aucune donnée de compte. Les résultats sont au format de la réponse
 * Strapi (payloadVersStrapi.ts), à faire passer par les mappers en liste blanche (menuMappers.ts).
 *
 * Sans `server-only` pour être testé (tests/int/carte.int.spec.ts) : seul getData.ts, réservé au
 * serveur, l'importe dans l'application.
 */
import type { Payload, Where } from 'payload'
import { dansLaPeriode } from '@/lib/disponibilite'
import type { Category, Company, Dish, Ingredient, Menu, TypeDish } from '@/payload-types'
import { contenuSiteStrapi, idsMedias, restaurantStrapi } from './payloadVersStrapi'

/** Options communes : droits du public, aucune pagination (un restaurant a peu de documents). */
const PUBLIC = { overrideAccess: false, depth: 0, pagination: false } as const

/** Médias d'une liste d'ids (accès public). */
async function lireMedias(p: Payload, ids: number[]) {
	if (!ids.length) return []
	const { docs } = await p.find({ collection: 'media', where: { id: { in: ids } }, ...PUBLIC })
	return docs
}

/** Accueil de app.formenu.fr (global `site`), au format REST de /api/content-website. */
export async function lireContenuSite(p: Payload) {
	const site = await p.findGlobal({ slug: 'site', overrideAccess: false, depth: 0 })
	const medias = await lireMedias(p, idsMedias({ company: { content: site } }))
	return contenuSiteStrapi(site, medias)
}

/**
 * Restaurants listés sur l'accueil de app.formenu.fr, sans leurs cartes : en ligne, et soit le restaurant de
 * démo, soit un restaurant dont le restaurateur a accepté d'apparaître dans la liste (`listePublique`).
 * Les autres restaurants en ligne restent ouverts à leur adresse (QR codes), seulement absents de la liste.
 */
export const LISTE_PUBLIQUE: Where = {
	and: [{ activated: { equals: true } }, { or: [{ isDemo: { equals: true } }, { listePublique: { equals: true } }] }],
}

/**
 * Restaurants de la liste publique qui ont aujourd'hui au moins une carte à montrer : un restaurant dont toutes les
 * cartes sont désactivées ou hors de leur période (ou qui n'en a aucune) afficherait une page vide, il est retiré de
 * la liste comme du plan du site (décision d'Andy du 05/11/2026). Sa page reste ouverte à son adresse (QR codes).
 */
export async function lireRestaurants(p: Payload, maintenant: Date = new Date()) {
	const { docs: candidats } = await p.find({
		collection: 'companies',
		where: LISTE_PUBLIQUE,
		sort: 'id',
		...PUBLIC,
	})
	const { docs: cartes } = candidats.length
		? await p.find({
				collection: 'menus',
				where: {
					and: [{ company: { in: candidats.map(c => c.id) } }, { activated: { equals: true } }],
				},
				select: { company: true, availableFrom: true, availableTo: true },
				...PUBLIC,
			})
		: { docs: [] as Menu[] }
	const avecCarte = new Set(
		cartes
			.filter(m => carteDisponible(m, maintenant))
			.map(m => (typeof m.company === 'object' && m.company ? m.company.id : m.company))
	)
	const docs = candidats.filter(c => avecCarte.has(c.id))
	const medias = await lireMedias(
		p,
		docs.flatMap((company: Company) => idsMedias({ company }))
	)
	return docs.map((company: Company) => restaurantStrapi({ company, medias }))
}

/** Id du restaurant activé qui porte ce slug, ou null. */
export async function idDuSlug(p: Payload, slug: string | number): Promise<number | null> {
	const { docs } = await p.find({
		collection: 'companies',
		where: { and: [{ slug: { equals: String(slug) } }, { activated: { equals: true } }] },
		limit: 1,
		overrideAccess: false,
		depth: 0,
	})
	return docs[0]?.id ?? null
}

/**
 * Carte dans sa période de disponibilité (« Quand votre carte est-elle disponible ? » dans l'admin : « En dehors de
 * ces dates, elle n'apparaît pas aux clients »). Bornes facultatives, jours inclus, heure de Paris
 * (src/lib/disponibilite.ts).
 */
export function carteDisponible(menu: Pick<Menu, 'availableFrom' | 'availableTo'>, maintenant: Date = new Date()) {
	return dansLaPeriode({ available_date_start: menu.availableFrom, available_date_end: menu.availableTo }, maintenant)
}

/**
 * Un restaurant activé et tout ce que sa carte affiche, au format de /api/all-company
 * (tableau d'un élément, vide si le restaurant n'est pas public). Les cartes hors de leur période sont retirées ici,
 * avec leurs sections : accueil du restaurant, pages de section (404), sections voisines, panier et plan du site.
 */
export async function lireRestaurant(p: Payload, company_id: number | string, maintenant: Date = new Date()) {
	const company = await p
		.findByID({ collection: 'companies', id: company_id, overrideAccess: false, depth: 0, disableErrors: true })
		.catch(() => null)
	if (company?.activated !== true) return []
	const duRestaurant = { company: { equals: company.id } }
	const [menus, categories, dishes, ingredients, typeDishes] = await Promise.all([
		// Une carte désactivée dans l'admin n'est plus affichée (l'ancienne API l'envoyait quand même).
		p.find({
			collection: 'menus',
			where: { and: [duRestaurant, { activated: { equals: true } }] },
			sort: 'id',
			...PUBLIC,
		}),
		p.find({ collection: 'categories', where: duRestaurant, sort: ['order', 'id'], ...PUBLIC }),
		p.find({ collection: 'dishes', where: duRestaurant, sort: ['order', 'id'], ...PUBLIC }),
		p.find({ collection: 'ingredients', where: duRestaurant, sort: 'id', ...PUBLIC }),
		p.find({ collection: 'type-dishes', sort: 'id', ...PUBLIC }),
	]).then(resultats => resultats.map(r => r.docs) as [Menu[], Category[], Dish[], Ingredient[], TypeDish[]])
	const documents = {
		company,
		menus: menus.filter(m => carteDisponible(m, maintenant)),
		categories,
		dishes,
		ingredients,
		typeDishes,
	}
	const medias = await lireMedias(p, idsMedias(documents))
	return [restaurantStrapi({ ...documents, medias })]
}
