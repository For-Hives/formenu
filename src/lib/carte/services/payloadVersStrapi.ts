/*
 * Documents Payload -> forme de la réponse Strapi que lisaient les mappers de la carte.
 *
 * La carte (composants recopiés à l'identique de For-Hives/formenu) attend les objets que
 * produisait menuMappers.ts à partir de /api/all-company et /api/content-website. Plutôt que de
 * réécrire les composants, on reconstruit ici cette réponse à partir des documents Payload,
 * puis on la fait passer par les MÊMES mappers en liste blanche (menuMappers.ts).
 *
 * Pur : aucune requête, aucun import (types mis à part). getData.ts fait les requêtes (API locale, accès public),
 * ce fichier ne fait que réorganiser ce qu'on lui donne. Testé par tests/int/carte.int.spec.ts.
 */
import type { Category, Company, Dish, Ingredient, Media, Menu, Site, TypeDish } from '@/payload-types'

/** Relation Payload : id, document peuplé, ou vide. */
type Relation = number | string | { id?: unknown } | null | undefined

/** Préfixe des 14 booléens d'allergènes de Strapi (`is_allergen_gluten`…). */
const PREFIXE_ALLERGENE = 'is_allergen_'

/** Identifiant d'une relation Payload, peuplée (objet) ou non (id). */
export function idDe(valeur: unknown): number | null {
	if (valeur === null || valeur === undefined || valeur === '') return null
	if (typeof valeur === 'object') return idDe((valeur as { id?: unknown }).id)
	const n = Number(valeur)
	return Number.isInteger(n) ? n : null
}

/**
 * URL d'un média, relative à la racine du site. Payload renvoie une URL absolue
 * (SERVER_URL) : sur app.formenu.fr elle serait d'une autre origine, et une icône servie en
 * `mask-image` d'une autre origine exige CORS. Le nom de fichier garde son extension (.svg :
 * next/image ne le ré-encode pas, comme avant).
 */
export function urlMedia(media: Pick<Media, 'filename'> | null | undefined): string | undefined {
	if (!media || typeof media.filename !== 'string' || !media.filename) return undefined
	return `/api/media/file/${encodeURIComponent(media.filename)}`
}

/** Média au format « peuplé » de Strapi (entityService) : { url }. */
function media(medias: Map<number, Media>, valeur: Relation): { url: string | undefined } | null {
	const id = idDe(valeur)
	if (id === null) return null
	const m = medias.get(id)
	return m ? { url: urlMedia(m) } : null
}

/** Ordre de Strapi : `order` croissant, puis id (Strapi départageait les ex aequo par id). */
function parOrdre(a: { id: number; order?: number | null }, b: { id: number; order?: number | null }): number {
	const oa = typeof a.order === 'number' ? a.order : Number.POSITIVE_INFINITY
	const ob = typeof b.order === 'number' ? b.order : Number.POSITIVE_INFINITY
	return oa - ob || a.id - b.id
}

function ingredientStrapi(ingredient: Ingredient) {
	return {
		id: ingredient.id,
		name: ingredient.name,
		activated: ingredient.activated ?? null,
		available_date_start: ingredient.availableFrom ?? null,
		available_date_end: ingredient.availableTo ?? null,
	}
}

/** Booléens d'allergènes au format de Strapi (`is_allergen_gluten`…). */
type AllergenesStrapi = Partial<Record<`is_allergen_${keyof NonNullable<Dish['allergens']>}`, boolean | null>>

function allergenesStrapi(dish: Dish): AllergenesStrapi {
	const sortie: Record<string, boolean | null> = {}
	for (const [nom, valeur] of Object.entries(dish.allergens ?? {})) {
		if (nom === 'id') continue
		sortie[PREFIXE_ALLERGENE + nom] = valeur ?? null
	}
	return sortie as AllergenesStrapi
}

/** Documents Payload (depth 0) d'un restaurant, tels que lecture.ts les lit. */
export interface DocumentsRestaurant {
	/** document `companies` (depth 0) */
	company: Company
	menus?: Menu[]
	categories?: Category[]
	dishes?: Dish[]
	ingredients?: Ingredient[]
	/** types de plat (communs) */
	typeDishes?: TypeDish[]
	/** médias référencés */
	medias?: Media[]
}

/** Un élément de la réponse de /api/all-company. */
export function restaurantStrapi({
	company,
	menus = [],
	categories = [],
	dishes = [],
	ingredients = [],
	typeDishes = [],
	medias = [],
}: DocumentsRestaurant) {
	const parMedia = new Map(medias.map(m => [m.id, m]))
	const parIngredient = new Map<number | null, Ingredient>(ingredients.map(i => [i.id, i]))
	const parType = new Map<number | null, TypeDish>(typeDishes.map(t => [t.id, t]))

	const ingredientsDe = (dish: Dish) =>
		(
			(dish.ingredients ?? [])
				.map(idDe)
				.map(id => parIngredient.get(id))
				.filter(Boolean) as Ingredient[]
		).map(ingredientStrapi)

	const regimes = (dish: Dish) => ({
		is_vegetarian: dish.diet?.vegetarian ?? null,
		is_vegan: dish.diet?.vegan ?? null,
		is_pescetarian: dish.diet?.pescetarian ?? null,
	})

	// Options d'un plat (Strapi : dish.dishes) : les plats dont il est le parent.
	const options = new Map<number, Dish[]>()
	for (const d of [...dishes].sort(parOrdre)) {
		const parent = idDe(d.parentDish)
		if (parent === null) continue
		if (!options.has(parent)) options.set(parent, [])
		options.get(parent)!.push(d)
	}

	const optionStrapi = (d: Dish) => ({
		id: d.id,
		name: d.name,
		ingredients: ingredientsDe(d),
		activated: d.activated ?? null,
		available_date_start: d.availableFrom ?? null,
		available_date_end: d.availableTo ?? null,
		...allergenesStrapi(d),
		...regimes(d),
	})

	const typeStrapi = (valeur: Relation) => {
		const t = parType.get(idDe(valeur))
		if (!t) return null
		return { id: t.id, name: t.name, color: t.color ?? null, icon: media(parMedia, t.icon) }
	}

	const platStrapi = (d: Dish) => ({
		id: d.id,
		name: d.name,
		description: d.description ?? null,
		price: d.price ?? null,
		activated: d.activated ?? null,
		available_date_start: d.availableFrom ?? null,
		available_date_end: d.availableTo ?? null,
		createdAt: d.createdAt,
		...allergenesStrapi(d),
		...regimes(d),
		is_sidedish: d.isSideDish ?? null,
		ingredients: ingredientsDe(d),
		dishes: (options.get(d.id) ?? []).map(optionStrapi),
		image: media(parMedia, d.image),
		type_dish: typeStrapi(d.typeDish),
	})

	const categoriesTriees = [...categories].sort(parOrdre)
	const platsTries = [...dishes].sort(parOrdre)

	const enfantStrapi = (c: Category) => ({
		id: c.id,
		name: c.name,
		depth: c.depth ?? null,
		order: c.order ?? null,
		icon: media(parMedia, c.icon),
	})

	const categorieStrapi = (c: Category) => ({
		id: c.id,
		name: c.name,
		depth: c.depth ?? null,
		order: c.order ?? null,
		icon: media(parMedia, c.icon),
		categories: categoriesTriees.filter(e => idDe(e.parent) === c.id).map(enfantStrapi),
		// Strapi n'envoyait pas les accompagnements (is_sidedish) dans la liste d'une catégorie.
		dishes: platsTries.filter(d => idDe(d.category) === c.id && d.isSideDish !== true).map(platStrapi),
	})

	const content: NonNullable<Company['content']> = company.content ?? {}
	return {
		id: company.id,
		name: company.name,
		slug: company.slug,
		color: company.color ?? null,
		fonts: company.fonts ?? null,
		fonts_title: company.fontsTitle ?? null,
		activated: company.activated ?? null,
		content: {
			metadata_title: content.metadataTitle ?? null,
			metadata_description: content.metadataDescription ?? null,
			home_title: content.homeTitle ?? null,
			home_subtitle: content.homeSubtitle ?? null,
			home_image: media(parMedia, content.homeImage),
			home_background_images: (content.homeBackgroundImages ?? []).map(v => media(parMedia, v)).filter(Boolean),
		},
		menus: [...menus]
			.sort((a, b) => a.id - b.id)
			.map(m => ({
				id: m.id,
				title: m.title,
				description: m.description ?? null,
				activated: m.activated ?? null,
				available_date_start: m.availableFrom ?? null,
				available_date_end: m.availableTo ?? null,
				color: m.color ?? null,
				fonts: m.fonts ?? null,
				image: media(parMedia, m.image),
				categories: categoriesTriees.filter(c => idDe(c.menu) === m.id).map(categorieStrapi),
			})),
	}
}

/** Global `site` (accueil de app.formenu.fr) -> réponse REST de /api/content-website. */
export function contenuSiteStrapi(site: Partial<Site> | null | undefined, medias: Media[] = []) {
	const parMedia = new Map<number | null, Media>(medias.map(m => [m.id, m]))
	const rest = (valeur: Relation) => {
		const m = parMedia.get(idDe(valeur))
		return { attributes: { url: m ? urlMedia(m) : undefined } }
	}
	return {
		data: {
			attributes: {
				content: {
					metadata_title: site?.metadataTitle ?? null,
					metadata_description: site?.metadataDescription ?? null,
					home_title: site?.homeTitle ?? null,
					home_subtitle: site?.homeSubtitle ?? null,
					home_image: { data: site?.homeImage ? rest(site.homeImage) : null },
					home_background_images: { data: (site?.homeBackgroundImages ?? []).map(rest) },
				},
			},
		},
	}
}

/** Ids des médias cités par un restaurant et ses documents (pour une seule requête `media`). */
export function idsMedias({
	company,
	menus = [],
	categories = [],
	dishes = [],
	typeDishes = [],
}: {
	company?: { content?: Company['content'] | Partial<Site> | null }
	menus?: Menu[]
	categories?: Category[]
	dishes?: Dish[]
	typeDishes?: TypeDish[]
}): number[] {
	const ids = new Set<number>()
	const ajouter = (v: Relation) => {
		const id = idDe(v)
		if (id !== null) ids.add(id)
	}
	if (company) {
		ajouter(company.content?.homeImage)
		for (const v of company.content?.homeBackgroundImages ?? []) ajouter(v)
	}
	for (const m of menus) ajouter(m.image)
	for (const c of categories) ajouter(c.icon)
	for (const d of dishes) ajouter(d.image)
	for (const t of typeDishes) ajouter(t.icon)
	return [...ids]
}

/** Restaurant au format de /api/all-company (entrée des mappers de menuMappers.ts). */
export type RestaurantStrapi = ReturnType<typeof restaurantStrapi>
/** Réponse de /api/content-website. */
export type ContenuSiteStrapi = ReturnType<typeof contenuSiteStrapi>
