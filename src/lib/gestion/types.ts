/*
 * Données de l'admin des restaurateurs, au format des réponses de l'ancienne API Strapi
 * (construites en liste blanche par serveur/strapi.ts, comparées aux réponses enregistrées
 * dans tests/int/fixtures/strapi-admin). Ce sont les formes que lisent les composants recopiés
 * de l'ancien admin.
 */
import type { ALLERGENES } from '@/payload/champs'

/** Clé d'allergène au format Strapi (`is_allergen_gluten`…). */
export type CleAllergeneStrapi = `is_allergen_${(typeof ALLERGENES)[number]}`

/** Format d'image (miniature…) d'un média. */
export type FormatMediaStrapi = {
	ext: string | null
	url: string
	mime: string | null
	name: string | null
	path: null
	size: number | null
	width: number | null
	height: number | null
}

/** Média (upload Strapi). */
export type MediaStrapi = {
	id: number
	name: string | null
	alternativeText: string | null
	caption: null
	width: number | null
	height: number | null
	formats: Record<string, FormatMediaStrapi> | null
	ext: string | null
	mime: string | null
	size: number | null
	url: string | null
	previewUrl: null
	provider: string
	provider_metadata: null
	createdAt: string | null
	updatedAt: string | null
}

/** Ingrédient (/api/my-ingredients). */
export type IngredientStrapi = {
	id: number
	name: string | null
	createdAt: string | null
	updatedAt: string | null
	locale: string
	activated: boolean | null
	available_date_start: string | null
	available_date_end: string | null
}

/** Catégorie sans relations. */
export type CategorieCourteStrapi = {
	id: number
	name: string | null
	createdAt?: string | null
	updatedAt?: string | null
	locale: string
	order: number | null
	depth: number | null
}

/** Carte sans relations. */
export type CarteCourteStrapi = {
	id: number
	title: string | null
	description: string | null
	activated: boolean | null
	createdAt: string | null
	updatedAt: string | null
	locale: string
	color: string | null
	fonts: string | null
	fonts_title: string | null
	available_date_start: string | null
	available_date_end: string | null
}

/** Plat sans relations : les 14 allergènes et les régimes sous leurs noms Strapi. */
export type PlatCourtStrapi = {
	id: number
	activated: boolean | null
	name: string | null
	description: string | null
	is_vegetarian: boolean | null
	is_vegan: boolean | null
	is_sidedish: boolean | null
	createdAt: string | null
	updatedAt: string | null
	locale: string
	order: number | null
	price: number | null
	available_date_start: string | null
	available_date_end: string | null
	is_pescetarian: boolean | null
} & Record<CleAllergeneStrapi, boolean | null>

/** Type de plat avec son icône (dans un plat). */
export type TypePlatStrapi = {
	id: number
	name: string | null
	color: string | null
	icon: MediaStrapi | null
}

/** Plat avec sa catégorie, ses ingrédients, son image et son type (/api/my-dish). */
export type PlatStrapi = PlatCourtStrapi & {
	category: CategorieCourteStrapi | null
	ingredients: IngredientStrapi[]
	image: MediaStrapi | null
	type_dish: TypePlatStrapi | null
}

/** Élément d'une réponse REST de Strapi : { id, attributes }. */
export type EntreeRest<T> = {
	id: number
	attributes: T
}

/** Réponse REST paginée de Strapi (/api/type-dishes, /api/categories?filters…). */
export type ListeRest<T> = {
	data: EntreeRest<T>[]
	meta: { pagination: { page: number; pageSize: number; pageCount: number; total: number } }
}

/** Type de plat, forme REST (/api/type-dishes). */
export type AttributsTypePlat = {
	color: string | null
	createdAt: string | null
	updatedAt: string | null
	name: string | null
}

/** Catégorie, forme REST (/api/categories?filters…). */
export type AttributsCategorie = Omit<CategorieCourteStrapi, 'id'>

/** Catégorie du restaurant avec parent, enfants, icône, plats et carte (/api/my-categories). */
export type CategorieStrapi = CategorieCourteStrapi & {
	category: CategorieCourteStrapi | null
	categories: (CategorieCourteStrapi | null)[]
	icon: MediaStrapi | null
	dishes: (PlatCourtStrapi | null)[]
	menu: CarteCourteStrapi | null
}

/** Catégorie avec son icône (dans une carte détaillée). */
export type CategorieAvecIcone = Omit<CategorieCourteStrapi, 'createdAt' | 'updatedAt'> & { icon: MediaStrapi | null }

/** Catégorie d'une carte détaillée (/api/menu-deep/:id). */
export type CategorieDeCarte = CategorieAvecIcone & {
	category: CategorieAvecIcone | null
	categories: (CategorieAvecIcone | null)[]
	dishes: (PlatStrapi | null)[]
}

/** Carte avec ses catégories et leurs plats (/api/menu-deep/:id). */
export type CarteDetailleeStrapi = {
	id: number
	title: string | null
	description: string | null
	activated: boolean
	locale: string
	image: MediaStrapi | null
	categories: CategorieDeCarte[]
}

/** Carte du restaurant avec { id, slug } du restaurant (liste des cartes). */
export type CarteDuRestaurant = CarteCourteStrapi & { company: { id: number; slug: string | null } }

/** Carte et sa configuration (écran de réglages d'une carte). */
export type CarteReglages = CarteCourteStrapi & { image: MediaStrapi | null; background: MediaStrapi[] }

/** Restaurant de l'utilisateur connecté. */
export type RestaurantMoi = {
	id: unknown
	name: string | null
	description: string | null
	country: string | null
	postcode: string | null
	street: string | null
	city: string | null
	createdAt: string | null
	updatedAt: string | null
	locale: string
	color: string | null
	fonts: string | null
	fonts_title: string | null
	slug: string | null
	activated: boolean
}

/** L'utilisateur connecté et son restaurant (/api/users/me?populate=company), sans donnée de compte. */
export type Moi = {
	id: unknown
	username: string | null
	email: string | null
	firstname: string | null
	lastname: string | null
	phoneNumber: string | null
	profilePicture: number | null
	profilePictureUrl: string | null
	company: RestaurantMoi | null
}

/** Réponse REST de Strapi à une création, une modification ou une suppression : { data: { id, attributes } }. */
export interface ReponseRest<T = Record<string, unknown>> {
	data: EntreeRest<T> | null
	meta: Record<string, never>
}

/** Réponse d'une Server Action de l'admin. */
export type ReponseAction<T> = { ok: true; data: T } | { ok: false; statut: number; message: string | null }

/** Choix d'apparaître dans la liste publique de app.formenu.fr (onglet « Mon restaurant »). */
export type VisibiliteRestaurant = {
	listePublique: boolean
	enLigne: boolean
	slug: string | null
}

/**
 * Plat en cours d'édition dans les modales de l'ancien admin : un plat Strapi, complété au fil du
 * formulaire. La catégorie et le type choisis y arrivent au format REST ({ id, attributes }), comme
 * dans l'ancien admin, et l'image vient de l'envoi du fichier.
 */
export type PlatEnEdition = Partial<Omit<PlatStrapi, 'category' | 'type_dish'>> & {
	category?: CategorieCourteStrapi | EntreeRest<AttributsCategorie> | null
	type_dish?: TypePlatStrapi | EntreeRest<AttributsTypePlat> | null
}

/** Catégorie d'une carte détaillée dont les plats peuvent être en cours d'édition. */
export type CategorieDeCarteEnEdition = Omit<CategorieDeCarte, 'dishes'> & { dishes: (PlatEnEdition | null)[] }

/** Carte détaillée telle que la garde le store de l'écran de la carte (vide au départ). */
export type CarteEnEdition = Partial<Omit<CarteDetailleeStrapi, 'categories'>> & {
	categories?: CategorieDeCarteEnEdition[]
}

/** Champs du formulaire d'un plat (modales des plats). */
export type FormulairePlat = {
	name_dish: string
	description_dish: string
	price_dish: string
	category_dish: string
	type_dish: string
}

/** Champs du formulaire d'une catégorie. */
export type FormulaireCategorie = { name: string; order: string; depth: string; menu: string; category: string }

/** Champs du formulaire d'un ingrédient. */
export type FormulaireIngredient = {
	name: string
	activated: boolean
	available_date_start?: string
	available_date_end?: string
}

/** Relation dans une réponse REST de Strapi (populate) : { data: { id, attributes } } ou { data: null }. */
export type RelationRest<T extends { id: number }> = { data: EntreeRest<Omit<T, 'id'>> | null }

/** Réponse de l'ancienne API à POST/PUT /api/categories?populate=category,menu,dishes. */
export type ReponseCategorie = {
	data: EntreeRest<
		Omit<CategorieCourteStrapi, 'id'> & {
			category: RelationRest<CategorieCourteStrapi>
			menu: RelationRest<CarteCourteStrapi>
			dishes: { data: (EntreeRest<Omit<PlatCourtStrapi, 'id'>> | null)[] }
		}
	>
	meta: Record<string, never>
}

/**
 * Catégorie du tableau des catégories : celle de /api/my-categories, ou celle que la modale reconstruit
 * après un enregistrement (à la création, ses relations restent au format REST, comme dans l'ancien admin).
 */
export type CategorieEnEdition = Partial<Omit<CategorieStrapi, 'category' | 'menu' | 'dishes'>> & {
	category?: CategorieCourteStrapi | Partial<CategorieCourteStrapi> | RelationRest<CategorieCourteStrapi> | null
	menu?: CarteCourteStrapi | Partial<CarteCourteStrapi> | RelationRest<CarteCourteStrapi> | null
	dishes?:
		| (PlatCourtStrapi | PlatStrapi | Partial<PlatCourtStrapi> | null | undefined)[]
		| { data: (EntreeRest<Omit<PlatCourtStrapi, 'id'>> | null)[] }
}
