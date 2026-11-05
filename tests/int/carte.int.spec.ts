/**
 * Carte publique (lot L4) : lectures Payload avec les droits du public, reconstruction de la réponse
 * Strapi et mappers en liste blanche. Ce que ces tests vérifient arrive tel quel dans le HTML public.
 */
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { lireDonnees } from '../../scripts/seed/index'
import { allergens } from '../../src/lib/carte/enum/allergensData'
import { idDuSlug, lireContenuSite, lireRestaurant, lireRestaurants } from '../../src/lib/carte/services/lecture'
import { ALLERGEN_KEYS, mapAllCompanyPayload, mapContentWebsitePayload } from '../../src/lib/carte/services/menuMappers'
import { restaurantStrapi } from '../../src/lib/carte/services/payloadVersStrapi'
import { ALLERGENES } from '../../src/payload/champs'
import { type Monde, payloadDeTest, preparerMonde } from './aide'

type Plat = {
	id: number
	name: string
	allergens: Record<string, boolean | null>
	ingredients: { name: string }[]
	dishes: { id: number }[]
}
type Categorie = {
	id: number
	name: string
	order: number
	depth: number
	categories: { id: number }[]
	dishes: Plat[]
}

let payload: Payload
let monde: Monde
const d = lireDonnees()
const o = { overrideAccess: true, depth: 0 } as const

beforeAll(async () => {
	payload = await payloadDeTest()
	monde = await preparerMonde(payload)
})

afterAll(async () => {
	await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: false }, ...o })
})

/** Dates exigées par les types Payload, sans effet sur ce que testent ces cas. */
const D = { createdAt: '2024-01-01T00:00:00.000Z', updatedAt: '2024-01-01T00:00:00.000Z' }

describe('allergènes', () => {
	it('les 14 allergènes de Payload arrivent sous les clés que la carte affiche et filtre, crustacés compris', () => {
		expect(ALLERGENES.map(a => `is_allergen_${a}`).sort()).toEqual([...ALLERGEN_KEYS].sort())
		expect(allergens.map(a => a.key).sort()).toEqual([...ALLERGEN_KEYS].sort())
	})

	it('un plat avec crustacés est marqué comme tel après les mappers (le filtre « Crustacés » l’exclut)', () => {
		const tous = Object.fromEntries(ALLERGENES.map(a => [a, false]))
		const brut = restaurantStrapi({
			company: { id: 9, name: 'R', slug: 'r', activated: true, ...D },
			menus: [{ id: 1, title: 'M', activated: true, ...D }],
			categories: [{ id: 2, name: 'C', order: 0, depth: 0, menu: 1, ...D }],
			dishes: [
				{ id: 3, name: 'P', activated: true, category: 2, allergens: { ...tous, shellfishes: true }, diet: {}, ...D },
			],
		})
		const { dishes } = mapAllCompanyPayload([brut], 9)
		expect(dishes[0].allergens).toEqual({
			...Object.fromEntries(ALLERGEN_KEYS.map(k => [k, false])),
			is_allergen_shellfishes: true,
		})
	})
})

describe('liste blanche', () => {
	it('un champ inattendu ou une donnée de compte ne traverse jamais les mappers', () => {
		const poison = {
			email: 'fuite@exemple.fr',
			password: 'motdepasse',
			hash: 'h4sh',
			salt: 's4lt',
			users: [{ email: 'fuite@exemple.fr' }],
		}
		const brut = restaurantStrapi({
			company: {
				id: 9,
				name: 'R',
				slug: 'r',
				activated: true,
				...D,
				...poison,
				content: { homeTitle: 'T', ...poison },
			},
			menus: [{ id: 1, title: 'M', activated: true, ...D, ...poison }],
			categories: [{ id: 2, name: 'C', order: 0, depth: 0, menu: 1, ...D, ...poison }],
			dishes: [{ id: 3, name: 'P', activated: true, category: 2, allergens: {}, diet: {}, ...D, ...poison }],
			ingredients: [],
			medias: [{ id: 4, filename: 'x.png', url: 'http://localhost:3360/api/media/file/x.png', ...D, ...poison }],
		})
		const json = JSON.stringify(mapAllCompanyPayload([{ ...brut, ...poison }], 9))
		for (const v of ['fuite@exemple.fr', 'motdepasse', 'h4sh', 's4lt', '"email"', '"password"', '"users"'])
			expect(json).not.toContain(v)
	})
})

describe('lecture publique (droits du public, aucun jeton)', () => {
	it('restaurant de démo : mêmes catégories, ids, ordre des plats et des ingrédients que Strapi', async () => {
		const id = await idDuSlug(payload, 'le-cormoran-bleu')
		expect(id).toBe(1)
		const { companies, categories } = mapAllCompanyPayload(await lireRestaurant(payload, id!), id)
		expect(companies[0]).toMatchObject({
			name: 'Le Cormoran Bleu',
			slug: 'le-cormoran-bleu',
			color: 'blue',
			fonts: 'lato',
			fonts_title: 'fraunces',
		})
		// Médias servis par la même origine (mask-image sans CORS), extension conservée.
		expect(companies[0].home_image!.url).toBe('/api/media/file/logo_restaurant_32f5dbe359.svg')
		const cats = categories as Categorie[]
		expect(cats.map(c => c.id).sort((a, b) => a - b)).toEqual(d.categories.map(c => c.id).sort((a, b) => a - b))
		const c1 = cats.find(c => c.id === 1) as Categorie
		// Plats sans catégorie dans Strapi (1, 4, 6, 9, 10) rattachés par le seed le 04/11/2026 : ils sont sur la carte.
		expect(c1.dishes.map(p => p.id)).toEqual([3, 4, 5, 6])
		// Foie gras (7) rangé avec les entrées le 04/11/2026 ; plats fictifs ajoutés (ids 9001+) dans les sections vides.
		expect((cats.find(c => c.id === 2) as Categorie).dishes.map(p => p.id)).toEqual([1, 2, 7, 9])
		expect((cats.find(c => c.id === 3) as Categorie).dishes.map(p => p.id)).toEqual([10, 9012, 9013])
		expect((cats.find(c => c.id === 4) as Categorie).dishes.map(p => p.id)).toEqual([9001, 9002, 9003, 9004])
		expect((cats.find(c => c.id === 11) as Categorie).dishes.map(p => p.id)).toEqual([9005, 9006, 9007])
		expect((cats.find(c => c.id === 12) as Categorie).dishes.map(p => p.id)).toEqual([9008, 9009, 9010, 9011])
		const c10 = cats.find(c => c.id === 10) as Categorie
		expect(c10.categories.map(c => c.id)).toEqual([1, 2, 3, 4])
		const huitres = (cats.find(c => c.id === 2) as Categorie).dishes.find(p => p.id === 2) as Plat
		const attendu = (d.dishes.find(p => p.id === 2) as { ingredients: number[] }).ingredients.map(
			i => d.ingredients.find(x => x.id === i)?.name
		)
		expect(huitres.ingredients.map(i => i.name)).toEqual(attendu)
		expect(JSON.stringify(categories)).not.toMatch(/@|password|hash|salt|localhost:3360/)
	})

	it('restaurant désactivé : ni slug, ni carte', async () => {
		expect(await idDuSlug(payload, 'restaurant-b')).toBeNull()
		expect(await lireRestaurant(payload, monde.B.company)).toEqual([])
		expect((await lireRestaurants(payload)).map((r: { slug: string }) => r.slug)).toEqual(['le-cormoran-bleu'])
	})

	it('restaurant activé : le plat désactivé n’est jamais lu, les comptes jamais', async () => {
		await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: true }, ...o })
		try {
			const id = await idDuSlug(payload, 'restaurant-b')
			expect(id).toBe(monde.B.company)
			const donnees = mapAllCompanyPayload(await lireRestaurant(payload, id!), id)
			expect(donnees.dishes.map(p => p.id)).toEqual([monde.B.platActif])
			const json = JSON.stringify(donnees)
			expect(json).not.toContain('Plat caché')
			expect(json).not.toContain('test.formenu.localhost')
			// Ingrédient lu (la carte masque un plat dont un ingrédient est désactivé).
			expect(donnees.dishes[0].ingredients.map((i: { name: string }) => i.name)).toEqual(['Secret [B]'])
		} finally {
			await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: false }, ...o })
		}
	})

	it('une carte désactivée n’est plus affichée', async () => {
		await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: true }, ...o })
		await payload.update({ collection: 'menus', id: monde.B.menu, data: { activated: false }, ...o })
		try {
			const donnees = mapAllCompanyPayload(await lireRestaurant(payload, monde.B.company), monde.B.company)
			expect(donnees.menus).toEqual([])
			expect(donnees.categories).toEqual([])
		} finally {
			await payload.update({ collection: 'menus', id: monde.B.menu, data: { activated: true }, ...o })
			await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: false }, ...o })
		}
	})

	it('une carte hors de sa période n’est pas affichée, ni ses sections (bornes incluses, heure de Paris)', async () => {
		await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: true }, ...o })
		// Dates enregistrées comme par l'admin (jourPayload : le jour à midi UTC).
		await payload.update({
			collection: 'menus',
			id: monde.B.menu,
			data: { availableFrom: '2026-12-01T12:00:00.000Z', availableTo: '2026-12-31T12:00:00.000Z' },
			...o,
		})
		const lire = async (instant: string) =>
			mapAllCompanyPayload(await lireRestaurant(payload, monde.B.company, new Date(instant)), monde.B.company)
		try {
			// 30/11 à 23:59 à Paris : pas encore.
			expect((await lire('2026-11-30T22:59:00Z')).menus).toEqual([])
			expect((await lire('2026-11-30T22:59:00Z')).categories).toEqual([])
			// 01/12 à 00:00 à Paris (23:00 UTC la veille) : visible, avec ses sections.
			expect((await lire('2026-11-30T23:00:00Z')).menus.map(m => m.id)).toEqual([monde.B.menu])
			expect((await lire('2026-11-30T23:00:00Z')).categories.length).toBeGreaterThan(0)
			// 31/12 à 23:30 à Paris : encore visible, le dernier jour compte en entier.
			expect((await lire('2026-12-31T22:30:00Z')).menus).toHaveLength(1)
			// 01/01 à 00:00 à Paris : retirée.
			expect((await lire('2026-12-31T23:00:00Z')).menus).toEqual([])
			// Une seule borne (« À partir du ») suffit.
			await payload.update({ collection: 'menus', id: monde.B.menu, data: { availableTo: null }, ...o })
			expect((await lire('2026-11-15T12:00:00Z')).menus).toEqual([])
			expect((await lire('2027-06-01T12:00:00Z')).menus).toHaveLength(1)
		} finally {
			await payload.update({
				collection: 'menus',
				id: monde.B.menu,
				data: { availableFrom: null, availableTo: null },
				...o,
			})
			await payload.update({ collection: 'companies', id: monde.B.company, data: { activated: false }, ...o })
		}
	})

	it('accueil de app.formenu.fr : contenu du global `site` au format de l’ancienne API', async () => {
		const site = mapContentWebsitePayload(await lireContenuSite(payload))
		expect(site).toMatchObject({ home_title: d.site.homeTitle, home_subtitle: d.site.homeSubtitle })
		expect(site.home_background_images!.data).toHaveLength(3)
		expect(site.home_image.data.attributes.url).toMatch(/^\/api\/media\/file\/menu_final_[0-9a-f]+\.svg$/)
	})
})
