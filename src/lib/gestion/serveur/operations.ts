/**
 * Admin des restaurateurs (lots L6-L7) : lectures et écritures, toujours au nom de l'utilisateur connecté.
 *
 * Règles, pour chaque fonction :
 * - l'API locale de Payload est appelée avec `{ user, overrideAccess: false }` (fonction `comme`) : les
 *   règles d'accès des collections (cloisonnement par restaurant) s'appliquent comme pour une requête HTTP ;
 * - les listes sont en plus filtrées sur le restaurant de l'utilisateur : même le super-admin, qui lit tout,
 *   ne voit dans cet admin que son propre restaurant (aucun s'il n'en a pas) ;
 * - ce que le client envoie passe par une liste blanche ; `company` n'est jamais lu du client (imposé par
 *   le hook `imposerRestaurant`), un id est toujours un entier.
 *
 * Ces fonctions ne connaissent ni les cookies ni Next : les Server Actions (src/lib/gestion/actions.ts)
 * retrouvent l'utilisateur puis les appellent, et les tests les appellent avec deux restaurants.
 */
import type { CollectionSlug, Payload, Where } from 'payload'

import { ALLERGENES } from '../../../payload/champs'
import { MESSAGE_MOT_DE_PASSE, REGLE_MOT_DE_PASSE } from '../regles-compte'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	CarteCourteStrapi,
	CarteDetailleeStrapi,
	CarteDuRestaurant,
	CarteReglages,
	CategorieCourteStrapi,
	CategorieStrapi,
	IngredientStrapi,
	ListeRest,
	MediaStrapi,
	Moi,
	PlatCourtStrapi,
	PlatStrapi,
	ReponseCategorie,
	ReponseRest,
	RestaurantMoi,
} from '../types'
import {
	annulerChangementEmail,
	type DemandePreparee,
	type EmailEnAttente,
	emailEnAttenteDe,
	envoyerChangementEmail,
	motDePasseCorrect,
	preparerChangementEmail,
	renvoyerConfirmation,
	type VerifierMotDePasse,
} from './changement-email'
import {
	categorieCourte,
	categoriesRestStrapi,
	type Index,
	idRel,
	ingredientStrapi,
	jourPayload,
	mediaStrapi,
	menuCourt,
	platComplet,
	platCourt,
	reponseStrapi,
	typesStrapi,
	urlMemeOrigine,
} from './strapi'

type Doc = Record<string, unknown>

export type Utilisateur = Doc & {
	id: number
	collection?: string
	role?: string | null
	company?: unknown
	email?: string
}
export type Ctx = { payload: Payload; user: Utilisateur }

/** Erreur destinée au restaurateur (message affiché tel quel), avec le statut HTTP équivalent. */
export class ErreurAdmin extends Error {
	constructor(
		message: string,
		public statut = 400
	) {
		super(message)
	}
}

const comme = (ctx: Ctx) => ({ user: ctx.user as never, overrideAccess: false as const })

/** Restaurant de l'utilisateur (null : aucun, rien n'est listé ni créé). */
export function restaurantDe(ctx: Ctx): number | null {
	// Seul un restaurateur a un restaurant ici (le super-admin travaille dans /cms).
	return ctx.user?.role === 'restaurateur' ? idRel(ctx.user.company) : null
}

function exigerRestaurant(ctx: Ctx): number {
	const cid = restaurantDe(ctx)
	if (cid === null) throw new ErreurAdmin('Votre compte n’est associé à aucun restaurant.', 403)
	return cid
}

function exigerId(v: unknown): number {
	const id = idRel(v)
	if (id === null || id <= 0) throw new ErreurAdmin('Identifiant invalide.', 400)
	return id
}

const chaine = (v: unknown, max = 5000): string | null => {
	if (v === null || v === undefined) return null
	if (typeof v !== 'string' && typeof v !== 'number') throw new ErreurAdmin('Valeur invalide.', 400)
	const s = String(v)
	if (s.length > max) throw new ErreurAdmin('Texte trop long.', 400)
	return s
}

const entierOuNull = (v: unknown): number | null => {
	if (v === null || v === undefined || v === '') return null
	const n = typeof v === 'number' ? v : Number(v)
	if (!Number.isFinite(n)) throw new ErreurAdmin('Nombre invalide.', 400)
	return Math.trunc(n)
}

async function tous(
	ctx: Ctx,
	collection: CollectionSlug,
	where: Where,
	sort: string | string[] = 'id',
	depth = 0
): Promise<Doc[]> {
	const { docs } = await ctx.payload.find({
		collection,
		where,
		sort,
		depth,
		limit: 0,
		pagination: false,
		...comme(ctx),
	})
	return docs as unknown as Doc[]
}

const duRestaurant = (cid: number): Where => ({ company: { equals: cid } })

/** Document du restaurant de l'utilisateur, ou erreur 404 (inexistant ou d'un autre restaurant : même réponse). */
async function sien(ctx: Ctx, collection: CollectionSlug, idBrut: unknown, depth = 0): Promise<Doc> {
	const cid = exigerRestaurant(ctx)
	const id = exigerId(idBrut)
	const { docs } = await ctx.payload.find({
		collection,
		where: { and: [{ id: { equals: id } }, duRestaurant(cid)] },
		depth,
		limit: 1,
		...comme(ctx),
	})
	if (!docs[0]) throw new ErreurAdmin('Introuvable.', 404)
	return docs[0] as unknown as Doc
}

// ━━ Lectures ━━

/** Médias cités (restaurant ou communs), lus avec les droits de l'utilisateur. */
async function medias(ctx: Ctx, ids: Array<number | null>): Promise<Map<number, Doc>> {
	const liste = [...new Set(ids.filter((i): i is number => i !== null))]
	if (!liste.length) return new Map()
	const docs = await tous(ctx, 'media', { id: { in: liste } })
	return new Map(docs.map(d => [d.id as number, d]))
}

/** Tout ce qu'il faut pour reconstruire les réponses de l'ancienne API pour un restaurant. */
async function indexDuRestaurant(ctx: Ctx, cid: number) {
	const [categories, ingredients, types, plats, cartes] = await Promise.all([
		tous(ctx, 'categories', duRestaurant(cid)),
		tous(ctx, 'ingredients', duRestaurant(cid)),
		tous(ctx, 'type-dishes', {}),
		tous(ctx, 'dishes', duRestaurant(cid)),
		tous(ctx, 'menus', duRestaurant(cid)),
	])
	const media = await medias(ctx, [
		...categories.map(c => idRel(c.icon)),
		...types.map(t => idRel(t.icon)),
		...plats.map(p => idRel(p.image)),
	])
	const index: Index = {
		categories: new Map(categories.map(c => [c.id as number, c])),
		ingredients: new Map(ingredients.map(i => [i.id as number, i])),
		types: new Map(types.map(t => [t.id as number, t])),
		medias: media,
	}
	return { index, categories, ingredients, types, plats, cartes }
}

/** L'utilisateur connecté et son restaurant (Strapi : /api/users/me?populate=company), sans aucune donnée de compte. */
export async function moi(ctx: Ctx): Promise<Moi> {
	const u = await ctx.payload.findByID({ collection: 'users', id: ctx.user.id, depth: 0, ...comme(ctx) })
	const cid = restaurantDe(ctx)
	let company: RestaurantMoi | null = null
	if (cid !== null) {
		const r = (await ctx.payload
			.findByID({ collection: 'companies', id: cid, depth: 0, ...comme(ctx) })
			.catch(() => null)) as Doc | null
		if (r) {
			company = {
				id: r.id,
				name: texte(r.name),
				description: texte(r.description),
				country: texte(r.country),
				postcode: texte(r.postcode),
				street: texte(r.street),
				city: texte(r.city),
				createdAt: texte(r.createdAt),
				updatedAt: texte(r.updatedAt),
				locale: 'fr',
				color: texte(r.color),
				fonts: texte(r.fonts),
				fonts_title: texte(r.fontsTitle),
				slug: texte(r.slug),
				activated: r.activated === true,
			}
		}
	}
	const v = u as unknown as Doc
	// Photo de profil : servie par Payload avec son contrôle d'accès (chacun ne lit que la sienne).
	const photo = idRel(v.profilePicture)
	const avatar =
		photo !== null
			? ((await ctx.payload
					.findByID({ collection: 'avatars', id: photo, depth: 0, ...comme(ctx) })
					.catch(() => null)) as Doc | null)
			: null
	return {
		id: v.id,
		username: texte(v.username),
		email: texte(v.email),
		firstname: texte(v.firstname),
		lastname: texte(v.lastname),
		phoneNumber: texte(v.phoneNumber),
		profilePicture: photo,
		profilePictureUrl: avatar ? urlMemeOrigine(avatar.url) : null,
		company,
	}
}

const texte = (v: unknown): string | null => (typeof v === 'string' ? v : null)

/** Cartes du restaurant, avec { id, slug } du restaurant (ancien get_data_menus). */
export async function cartesDuRestaurant(ctx: Ctx): Promise<CarteDuRestaurant[]> {
	const cid = restaurantDe(ctx)
	if (cid === null) return []
	const r = (await ctx.payload.findByID({
		collection: 'companies',
		id: cid,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	const cartes = await tous(ctx, 'menus', duRestaurant(cid))
	return cartes.map(m => ({ ...(menuCourt(m) as CarteCourteStrapi), company: { id: cid, slug: texte(r.slug) } }))
}

/** Une carte et sa configuration complète (écran de modification de la carte, lot L7). */
export async function carte(ctx: Ctx, idBrut: unknown): Promise<CarteReglages> {
	const m = await sien(ctx, 'menus', idBrut)
	const media = await medias(ctx, [idRel(m.image), ...(Array.isArray(m.background) ? m.background.map(idRel) : [])])
	return {
		...(menuCourt(m) as CarteCourteStrapi),
		image: mediaStrapi(media.get(idRel(m.image) ?? -1) ?? null),
		background: (Array.isArray(m.background) ? m.background : [])
			.map(b => mediaStrapi(media.get(idRel(b) ?? -1) ?? null))
			.filter(Boolean) as MediaStrapi[],
	}
}

/**
 * Une carte avec ses catégories et leurs plats (Strapi : /api/menu-deep/:id).
 * Catégories dans leur rang de la carte (`menuOrder`, puis `order`, puis id), plats dans leur ordre.
 */
export async function carteDetaillee(ctx: Ctx, idBrut: unknown): Promise<CarteDetailleeStrapi> {
	const cid = exigerRestaurant(ctx)
	const m = await sien(ctx, 'menus', idBrut)
	const { index, categories, plats } = await indexDuRestaurant(ctx, cid)
	const rang = (v: unknown) => (typeof v === 'number' ? v : Number.POSITIVE_INFINITY)
	const deLaCarte = categories
		.filter(c => idRel(c.menu) === m.id)
		.sort(
			(a, b) =>
				rang(a.menuOrder) - rang(b.menuOrder) || rang(a.order) - rang(b.order) || (a.id as number) - (b.id as number)
		)
	const avecIcone = (c: Doc | undefined | null) =>
		c
			? {
					...omettre(categorieCourte(c) as CategorieCourteStrapi, ['createdAt', 'updatedAt']),
					icon: mediaStrapi(index.medias.get(idRel(c.icon) ?? -1) ?? null),
				}
			: null
	return {
		id: m.id as number,
		title: texte(m.title),
		description: texte(m.description),
		activated: m.activated === true,
		locale: 'fr',
		image: mediaStrapi(index.medias.get(idRel(m.image) ?? -1) ?? null),
		categories: deLaCarte.map(c => ({
			...avecIcone(c)!,
			category: avecIcone(index.categories.get(idRel(c.parent) ?? -1)),
			categories: categories
				.filter(e => idRel(e.parent) === c.id)
				.sort((a, b) => rang(a.order) - rang(b.order) || (a.id as number) - (b.id as number))
				.map(avecIcone),
			dishes: plats
				.filter(p => idRel(p.category) === c.id)
				.sort((a, b) => rang(a.order) - rang(b.order) || (a.id as number) - (b.id as number))
				.map(p => platComplet(p, index)),
		})),
	}
}

function omettre<T extends object, K extends keyof T>(d: T, cles: K[]): Omit<T, K> {
	const r = { ...d }
	for (const c of cles) delete r[c]
	return r
}

/** Ingrédients du restaurant (Strapi : /api/my-ingredients). */
export async function ingredientsDuRestaurant(ctx: Ctx): Promise<IngredientStrapi[]> {
	const cid = restaurantDe(ctx)
	if (cid === null) return []
	return (await tous(ctx, 'ingredients', duRestaurant(cid))).map(i => ingredientStrapi(i) as IngredientStrapi)
}

/** Types de plat, communs à tous (Strapi : /api/type-dishes). */
export async function typesDePlat(ctx: Ctx): Promise<ListeRest<AttributsTypePlat>> {
	return typesStrapi(await tous(ctx, 'type-dishes', {}))
}

/** Catégories du restaurant d'une profondeur donnée (Strapi : /api/categories?filters[depth]…). */
export async function categoriesDeProfondeur(ctx: Ctx, profondeur: number): Promise<ListeRest<AttributsCategorie>> {
	const cid = restaurantDe(ctx)
	if (cid === null) return categoriesRestStrapi([])
	return categoriesRestStrapi(
		await tous(ctx, 'categories', { and: [duRestaurant(cid), { depth: { equals: profondeur } }] })
	)
}

/** Catégories du restaurant avec parent, enfants, icône, plats et carte (Strapi : /api/my-categories). */
export async function categoriesDuRestaurant(ctx: Ctx): Promise<CategorieStrapi[]> {
	const cid = restaurantDe(ctx)
	if (cid === null) return []
	const { index, categories, plats, cartes } = await indexDuRestaurant(ctx, cid)
	const cartesParId = new Map(cartes.map(m => [m.id as number, m]))
	return categories.map(c => ({
		...(categorieCourte(c) as CategorieCourteStrapi),
		category: categorieCourte(index.categories.get(idRel(c.parent) ?? -1) ?? null),
		categories: categories
			.filter(e => idRel(e.parent) === c.id)
			.sort((a, b) => ((a.order as number) ?? 0) - ((b.order as number) ?? 0) || (a.id as number) - (b.id as number))
			.map(e => categorieCourte(e)),
		icon: mediaStrapi(index.medias.get(idRel(c.icon) ?? -1) ?? null),
		dishes: plats.filter(p => idRel(p.category) === c.id).map(p => platCourt(p)),
		menu: menuCourt(cartesParId.get(idRel(c.menu) ?? -1) ?? null),
	}))
}

/** Plats du restaurant avec catégorie, ingrédients, image et type (Strapi : /api/my-dish). */
export async function platsDuRestaurant(ctx: Ctx): Promise<PlatStrapi[]> {
	const cid = restaurantDe(ctx)
	if (cid === null) return []
	const { index, plats } = await indexDuRestaurant(ctx, cid)
	return plats.map(p => platComplet(p, index) as PlatStrapi)
}

// ━━ Écritures : plats ━━

/** Plat au format de l'ancien admin → champs Payload (liste blanche). `partiel` : seulement les champs présents. */
export function platVersPayload(p: Doc, { creation }: { creation: boolean }): Doc {
	const data: Doc = {}
	if (creation || 'name' in p) data.name = chaine(p.name, 300) ?? ''
	if (creation || 'description' in p) data.description = chaine(p.description)
	if ('price' in p) {
		const prix = p.price === null || p.price === '' ? null : Number(p.price)
		if (prix !== null && (!Number.isFinite(prix) || prix < 0)) throw new ErreurAdmin('Le prix est invalide.', 400)
		data.price = prix
	}
	if ('activated' in p) data.activated = p.activated === true
	else if (creation) data.activated = false // comme l'ancienne API : un plat créé n'est pas en ligne
	if ('order' in p && p.order !== undefined) data.order = entierOuNull(p.order)
	if ('available_date_start' in p) data.availableFrom = jourPayload(p.available_date_start)
	if ('available_date_end' in p) data.availableTo = jourPayload(p.available_date_end)
	if ('is_sidedish' in p) data.isSideDish = p.is_sidedish === true
	const allergenes: Doc = {}
	for (const a of ALLERGENES) if (`is_allergen_${a}` in p) allergenes[a] = p[`is_allergen_${a}`] === true
	if (Object.keys(allergenes).length) data.allergens = allergenes
	const regimes: Doc = {}
	if ('is_vegetarian' in p) regimes.vegetarian = p.is_vegetarian === true
	if ('is_vegan' in p) regimes.vegan = p.is_vegan === true
	if ('is_pescetarian' in p) regimes.pescetarian = p.is_pescetarian === true
	// Le bouton « Pescétarien » de l'ancien admin écrit `is_pescatarian` : on l'enregistre sur le vrai champ.
	if ('is_pescatarian' in p) regimes.pescetarian = p.is_pescatarian === true
	if (Object.keys(regimes).length) data.diet = regimes
	if ('category' in p) data.category = idRel(p.category)
	if ('type_dish' in p) data.typeDish = idRel(p.type_dish)
	if ('ingredients' in p) {
		const liste = Array.isArray(p.ingredients) ? p.ingredients : []
		data.ingredients = [...new Set(liste.map(idRel).filter((i): i is number => i !== null))]
	}
	// L'ancien admin envoyait `image: null` à chaque enregistrement et effaçait l'image du plat : une image
	// absente ne change plus rien, seule une nouvelle image remplace l'ancienne.
	if (p.image !== null && p.image !== undefined) data.image = idRel(p.image)
	if ('dishes_2' in p || 'parentDish' in p) data.parentDish = idRel(p.dishes_2 ?? p.parentDish)
	return data
}

export async function creerPlat(ctx: Ctx, p: Doc): Promise<ReponseRest<Omit<PlatCourtStrapi, 'id'>>> {
	exigerRestaurant(ctx)
	const doc = await ctx.payload.create({
		collection: 'dishes',
		data: platVersPayload(p, { creation: true }) as never,
		depth: 0,
		...comme(ctx),
	})
	return reponseStrapi(platCourt(doc))
}

export async function majPlat(ctx: Ctx, idBrut: unknown, p: Doc): Promise<ReponseRest<Omit<PlatCourtStrapi, 'id'>>> {
	const actuel = await sien(ctx, 'dishes', idBrut)
	const doc = await ctx.payload.update({
		collection: 'dishes',
		id: actuel.id as number,
		data: platVersPayload(p, { creation: false }) as never,
		depth: 0,
		...comme(ctx),
	})
	return reponseStrapi(platCourt(doc))
}

export async function supprimerPlat(ctx: Ctx, idBrut: unknown): Promise<ReponseRest<Omit<PlatCourtStrapi, 'id'>>> {
	const actuel = await sien(ctx, 'dishes', idBrut)
	// Les options (sous-plats) de ce plat perdent leur parent, elles ne sont pas supprimées.
	await ctx.payload.update({
		collection: 'dishes',
		where: { and: [duRestaurant(exigerRestaurant(ctx)), { parentDish: { equals: actuel.id } }] },
		data: { parentDish: null },
		...comme(ctx),
	})
	const doc = await ctx.payload.delete({ collection: 'dishes', id: actuel.id as number, depth: 0, ...comme(ctx) })
	return reponseStrapi(platCourt(doc))
}

export async function basculer(
	ctx: Ctx,
	collection: 'dishes' | 'menus' | 'ingredients',
	idBrut: unknown,
	active: unknown
): Promise<ReponseRest<{ activated: unknown }>> {
	const actuel = await sien(ctx, collection, idBrut)
	const doc = (await ctx.payload.update({
		collection,
		id: actuel.id as number,
		data: { activated: active === true } as never,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	return reponseStrapi({ id: doc.id, activated: doc.activated })
}

// ━━ Écritures : catégories ━━

/** Catégorie de l'ancien admin ({ name, order, depth, menu, category, dishes }) → Payload. La profondeur est calculée. */
function categorieVersPayload(c: Doc, { creation }: { creation: boolean }): Doc {
	const data: Doc = {}
	if (creation || 'name' in c) data.name = chaine(c.name, 300) ?? ''
	if ('order' in c) data.order = entierOuNull(c.order)
	if ('menu' in c) data.menu = idRel(c.menu)
	if ('category' in c) data.parent = idRel(c.category)
	if ('parent' in c) data.parent = idRel(c.parent)
	if ('icon' in c && c.icon !== undefined) data.icon = idRel(c.icon)
	return data
}

/** Les plats cochés passent dans la catégorie ; ceux qui en sont décochés la quittent (relation inverse de Strapi). */
async function rattacherPlats(ctx: Ctx, categorie: number, platsBruts: unknown) {
	if (!Array.isArray(platsBruts)) return
	const cid = exigerRestaurant(ctx)
	const voulus = [...new Set(platsBruts.map(idRel).filter((i): i is number => i !== null))]
	const actuels = await tous(ctx, 'dishes', { and: [duRestaurant(cid), { category: { equals: categorie } }] })
	for (const p of actuels) {
		if (!voulus.includes(p.id as number))
			await ctx.payload.update({
				collection: 'dishes',
				id: p.id as number,
				data: { category: null },
				depth: 0,
				...comme(ctx),
			})
	}
	for (const id of voulus) {
		if (actuels.some(p => p.id === id)) continue
		const plat = await sien(ctx, 'dishes', id)
		await ctx.payload.update({
			collection: 'dishes',
			id: plat.id as number,
			data: { category: categorie },
			depth: 0,
			...comme(ctx),
		})
	}
}

/** Réponse de l'ancienne API à POST/PUT /api/categories?populate=category,menu,dishes. */
async function reponseCategorie(ctx: Ctx, doc: Doc): Promise<ReponseCategorie> {
	const cid = exigerRestaurant(ctx)
	const [parent, carteDoc, plats] = await Promise.all([
		idRel(doc.parent) !== null ? sien(ctx, 'categories', doc.parent).catch(() => null) : null,
		idRel(doc.menu) !== null ? sien(ctx, 'menus', doc.menu).catch(() => null) : null,
		tous(ctx, 'dishes', { and: [duRestaurant(cid), { category: { equals: doc.id } }] }),
	])
	const rel = (d: Doc | null) => {
		if (!d) return { data: null }
		const { id, ...attributes } = d
		return { data: { id, attributes } }
	}
	const base = categorieCourte(doc) as Doc
	const { id, ...attributes } = base
	return {
		data: {
			id,
			attributes: {
				...attributes,
				category: rel(categorieCourte(parent)),
				menu: rel(menuCourt(carteDoc)),
				dishes: { data: plats.map(p => rel(platCourt(p)).data) },
			},
		},
		meta: {},
	} as ReponseCategorie
}

/** Rang d'une nouvelle catégorie sans ordre : après ses voisines (la carte publique exige un `order`). */
async function ordreSuivant(ctx: Ctx, menu: unknown, parent: unknown): Promise<number> {
	const cid = exigerRestaurant(ctx)
	const voisines = await tous(ctx, 'categories', {
		and: [
			duRestaurant(cid),
			idRel(menu) === null ? { menu: { exists: false } } : { menu: { equals: idRel(menu) } },
			idRel(parent) === null ? { parent: { exists: false } } : { parent: { equals: idRel(parent) } },
		],
	})
	return voisines.reduce((max, v) => Math.max(max, typeof v.order === 'number' ? v.order : 0), 0) + 1
}

export async function creerCategorie(ctx: Ctx, c: Doc): Promise<ReponseCategorie> {
	exigerRestaurant(ctx)
	const data = categorieVersPayload(c, { creation: true })
	if (data.order === null || data.order === undefined) data.order = await ordreSuivant(ctx, data.menu, data.parent)
	const doc = (await ctx.payload.create({
		collection: 'categories',
		data: data as never,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	await rattacherPlats(ctx, doc.id as number, c.dishes)
	await renumeroterLaCarteDe(ctx, doc.menu)
	return reponseCategorie(ctx, doc)
}

export async function majCategorie(ctx: Ctx, idBrut: unknown, c: Doc): Promise<ReponseCategorie> {
	const actuelle = await sien(ctx, 'categories', idBrut)
	const data = categorieVersPayload(c, { creation: false })
	if ('order' in data && data.order === null) {
		data.order = await ordreSuivant(
			ctx,
			'menu' in data ? data.menu : actuelle.menu,
			'parent' in data ? data.parent : actuelle.parent
		)
	}
	const doc = (await ctx.payload.update({
		collection: 'categories',
		id: actuelle.id as number,
		data: data as never,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	await rattacherPlats(ctx, doc.id as number, c.dishes)
	await recalculerProfondeurs(ctx, doc.id as number)
	if ('menu' in data || 'parent' in data || 'order' in data) {
		await renumeroterLaCarteDe(ctx, doc.menu)
		if (idRel(actuelle.menu) !== idRel(doc.menu)) await renumeroterLaCarteDe(ctx, actuelle.menu)
	}
	return reponseCategorie(ctx, doc)
}

/** Après un changement de parent, la profondeur des sous-catégories suit (hook beforeChange de chacune). */
async function recalculerProfondeurs(ctx: Ctx, parent: number, garde = 0) {
	if (garde > 20) return
	const cid = exigerRestaurant(ctx)
	const enfants = await tous(ctx, 'categories', { and: [duRestaurant(cid), { parent: { equals: parent } }] })
	for (const e of enfants) {
		await ctx.payload.update({
			collection: 'categories',
			id: e.id as number,
			data: { parent },
			depth: 0,
			...comme(ctx),
		})
		await recalculerProfondeurs(ctx, e.id as number, garde + 1)
	}
}

export async function supprimerCategorie(
	ctx: Ctx,
	idBrut: unknown
): Promise<ReponseRest<Omit<CategorieCourteStrapi, 'id'>>> {
	const actuelle = await sien(ctx, 'categories', idBrut)
	const cid = exigerRestaurant(ctx)
	// Ordre voulu après la suppression, lu avant toute écriture : les enfants remontés prennent la place de la
	// catégorie supprimée parmi ses sœurs (sinon leur ancien `order` les intercalerait ailleurs).
	let remontee: { parent: number | null; ids: number[] } | null = null
	if (idRel(actuelle.menu) !== null) {
		const s = await structureDeLaCarte(ctx, actuelle.menu)
		const parent = s.parentDe(actuelle)
		const enfantsIds = s.enfants(actuelle.id as number).map(c => c.id as number)
		remontee = {
			parent,
			ids: s.enfants(parent).flatMap(c => (c.id === actuelle.id ? enfantsIds : [c.id as number])),
		}
	}
	// Comme dans Strapi : les plats et sous-catégories restent, sans catégorie (ou remontés d'un niveau).
	await ctx.payload.update({
		collection: 'dishes',
		where: { and: [duRestaurant(cid), { category: { equals: actuelle.id } }] },
		data: { category: null },
		...comme(ctx),
	})
	const enfants = await tous(ctx, 'categories', { and: [duRestaurant(cid), { parent: { equals: actuelle.id } }] })
	for (const e of enfants) {
		await ctx.payload.update({
			collection: 'categories',
			id: e.id as number,
			data: { parent: idRel(actuelle.parent) },
			depth: 0,
			...comme(ctx),
		})
		await recalculerProfondeurs(ctx, e.id as number)
	}
	const doc = (await ctx.payload.delete({
		collection: 'categories',
		id: actuelle.id as number,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	if (remontee) {
		const s = await structureDeLaCarte(ctx, actuelle.menu)
		const { parent, ids } = remontee
		const presents = ids.filter(id => s.parId.has(id))
		const ordre = [
			...presents,
			...s.enfants(parent).flatMap(c => (presents.includes(c.id as number) ? [] : [c.id as number])),
		]
		await renumeroter(ctx, s, { ordres: new Map([[parent, ordre]]) })
	}
	return reponseStrapi(categorieCourte(doc))
}

// ━━ Écritures : ingrédients ━━

function ingredientVersPayload(i: Doc, { creation }: { creation: boolean }): Doc {
	const data: Doc = {}
	if (creation || 'name' in i) {
		const nom = (chaine(i.name, 300) ?? '').trim()
		if (!nom) throw new ErreurAdmin('Le nom de l’ingrédient est requis.', 400)
		data.name = nom
	}
	if ('activated' in i) data.activated = i.activated === true
	// L'ancien admin envoyait l'objet entier à la place des dates : ici, les dates elles-mêmes.
	if ('available_date_start' in i) data.availableFrom = jourPayload(i.available_date_start)
	if ('available_date_end' in i) data.availableTo = jourPayload(i.available_date_end)
	return data
}

async function nomIngredientLibre(ctx: Ctx, nom: unknown, sauf?: number) {
	if (typeof nom !== 'string') return
	const cid = exigerRestaurant(ctx)
	const memes = await tous(ctx, 'ingredients', { and: [duRestaurant(cid), { name: { equals: nom.trim() } }] })
	if (memes.some(m => m.id !== sauf)) throw new ErreurAdmin('Cet ingrédient existe déjà.', 400)
}

export async function creerIngredient(ctx: Ctx, i: Doc): Promise<ReponseRest<Omit<IngredientStrapi, 'id'>>> {
	exigerRestaurant(ctx)
	const data = ingredientVersPayload(i, { creation: true })
	await nomIngredientLibre(ctx, data.name)
	const doc = await ctx.payload.create({ collection: 'ingredients', data: data as never, depth: 0, ...comme(ctx) })
	return reponseStrapi(ingredientStrapi(doc))
}

export async function majIngredient(
	ctx: Ctx,
	idBrut: unknown,
	i: Doc
): Promise<ReponseRest<Omit<IngredientStrapi, 'id'>>> {
	const actuel = await sien(ctx, 'ingredients', idBrut)
	const data = ingredientVersPayload(i, { creation: false })
	if (data.name !== undefined) await nomIngredientLibre(ctx, data.name, actuel.id as number)
	const doc = await ctx.payload.update({
		collection: 'ingredients',
		id: actuel.id as number,
		data: data as never,
		depth: 0,
		...comme(ctx),
	})
	return reponseStrapi(ingredientStrapi(doc))
}

export async function supprimerIngredient(
	ctx: Ctx,
	idBrut: unknown
): Promise<ReponseRest<Omit<IngredientStrapi, 'id'>>> {
	const actuel = await sien(ctx, 'ingredients', idBrut)
	const cid = exigerRestaurant(ctx)
	// Retiré des plats qui le citent (la relation est portée par le plat dans Payload).
	const plats = await tous(ctx, 'dishes', { and: [duRestaurant(cid), { ingredients: { in: [actuel.id] } }] })
	for (const p of plats) {
		const reste = (Array.isArray(p.ingredients) ? p.ingredients : [])
			.map(idRel)
			.filter(i => i !== null && i !== actuel.id)
		await ctx.payload.update({
			collection: 'dishes',
			id: p.id as number,
			data: { ingredients: reste as number[] },
			depth: 0,
			...comme(ctx),
		})
	}
	const doc = await ctx.payload.delete({ collection: 'ingredients', id: actuel.id as number, depth: 0, ...comme(ctx) })
	return reponseStrapi(ingredientStrapi(doc))
}

// ━━ Images ━━

export type Fichier = { data: Buffer; mimetype: string; name: string; size: number }

/** Image d'un plat ou d'une carte (Strapi : POST /api/upload → tableau de fichiers). 1 Mo, PNG/JPG/WEBP (hook de Media). */
export async function envoyerImage(ctx: Ctx, fichier: Fichier): Promise<MediaStrapi[]> {
	const cid = exigerRestaurant(ctx)
	const doc = await ctx.payload.create({
		collection: 'media',
		data: { company: cid } as never,
		file: fichier,
		depth: 0,
		...comme(ctx),
	})
	return [mediaStrapi(doc) as MediaStrapi]
}

// ━━ Compte ━━

/**
 * Changement de mot de passe : l'ancien est vérifié, la confirmation doit être identique. Payload ferme alors les
 * autres sessions du compte et garde celle qui fait le changement (useSessions).
 */
export async function changerMotDePasse(ctx: Ctx, d: Doc): Promise<Doc> {
	const actuel = chaine(d.currentPassword, 200) ?? ''
	const nouveau = chaine(d.password, 200) ?? ''
	const confirmation = chaine(d.passwordConfirmation, 200) ?? ''
	// Même règle et même message que le formulaire (regles-compte.ts).
	if (!REGLE_MOT_DE_PASSE.test(nouveau)) throw new ErreurAdmin(`${MESSAGE_MOT_DE_PASSE}.`, 400)
	if (nouveau !== confirmation) throw new ErreurAdmin('La confirmation ne correspond pas au nouveau mot de passe.', 400)
	const u = (await ctx.payload.findByID({
		collection: 'users',
		id: ctx.user.id,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	try {
		await ctx.payload.login({ collection: 'users', data: { email: String(u.email), password: actuel } })
	} catch {
		throw new ErreurAdmin('L’ancien mot de passe est incorrect.', 400)
	}
	await ctx.payload.update({
		collection: 'users',
		id: ctx.user.id,
		data: { password: nouveau } as never,
		depth: 0,
		...comme(ctx),
	})
	return { ok: true }
}

/** Message du profil pour une demande de changement d'email refusée. */
const REFUS_EMAIL: Record<string, [string, number]> = {
	invalide: ['Email invalide.', 400],
	// Sans ce contrôle, l'index unique de Payload donnait « Certaines valeurs sont invalides » sans nommer le champ.
	// Message volontairement neutre, comme l'inscription : il ne confirme pas à qui l'adresse appartient.
	prise: ['Cette adresse email ne peut pas être utilisée : choisissez-en une autre.', 400],
	trop: ["Trop de demandes de changement d'adresse. Réessayez dans une heure.", 429],
	envoi: ["L'email de confirmation n'a pas pu être envoyé. Réessayez plus tard.", 503],
	'mot-de-passe-requis': ["Saisissez votre mot de passe actuel pour changer d'adresse email.", 400],
	'mot-de-passe': ['Le mot de passe actuel est incorrect.', 400],
	essais: ['Trop de tentatives. Réessayez dans une minute.', 429],
	aucune: ["Aucune demande de changement d'adresse en cours.", 400],
}

function refusEmail(r: { ok: false; raison: string }): never {
	const [message, statut] = REFUS_EMAIL[r.raison] ?? ['Une erreur est survenue.', 500]
	throw new ErreurAdmin(message, statut)
}

/** Profil après enregistrement : demande de changement d'email en cours, et si un email vient de partir. */
export type ProfilEnregistre = Moi & { emailEnAttente: EmailEnAttente | null; emailEnvoye: boolean }

/** Demande de changement d'email en cours du compte connecté (champs cachés, lus pour lui seul). */
export const changementEmailEnCours = (ctx: Ctx) => emailEnAttenteDe(ctx.payload, ctx.user.id)

/**
 * Profil (onglet « Configuration générale ») : nom, prénom, téléphone, photo, et demande de changement d'email.
 * Ni rôle, ni restaurant. Une nouvelle adresse n'est PAS écrite : elle attend la confirmation par le lien envoyé à
 * cette adresse (changement-email.ts), et sa demande exige le mot de passe actuel (`currentPassword`). Une adresse
 * refusée (prise, invalide, trop de demandes, mauvais mot de passe) refuse tout l'enregistrement, avant toute
 * écriture ; les emails ne partent qu'une fois le reste du profil enregistré.
 *
 * `limiteMotDePasse` : limite des essais de mot de passe (par compte, posée par la Server Action).
 */
export async function majProfil(
	ctx: Ctx,
	d: Doc,
	photo?: Fichier | null,
	limiteMotDePasse: () => boolean = () => true
): Promise<ProfilEnregistre> {
	const data: Doc = {}
	if ('lastname' in d) data.lastname = chaine(d.lastname, 200)
	if ('firstname' in d) data.firstname = chaine(d.firstname, 200)
	if ('phone' in d) data.phoneNumber = chaine(d.phone, 50)
	let demande: Extract<DemandePreparee, { statut: 'a-envoyer' }> | null = null
	if ('email' in d) {
		const verifier: VerifierMotDePasse = async emailActuel => {
			const mdp = chaine(d.currentPassword, 200) ?? ''
			if (!mdp) return 'requis'
			if (!limiteMotDePasse()) return 'trop'
			return (await motDePasseCorrect(ctx.payload, ctx.user.id, emailActuel, mdp)) ? 'ok' : 'faux'
		}
		const r = await preparerChangementEmail(ctx.payload, ctx.user.id, chaine(d.email, 320) ?? '', verifier)
		if (!r.ok) refusEmail(r)
		if (r.statut === 'a-envoyer') demande = r
	}
	let anciennePhoto: number | null = null
	if (photo) {
		const avant = (await ctx.payload.findByID({
			collection: 'users',
			id: ctx.user.id,
			depth: 0,
			...comme(ctx),
		})) as unknown as Doc
		anciennePhoto = idRel(avant.profilePicture)
		const avatar = (await ctx.payload.create({
			collection: 'avatars',
			data: {} as never,
			file: photo,
			depth: 0,
			...comme(ctx),
		})) as unknown as Doc
		data.profilePicture = avatar.id
	}
	await ctx.payload.update({ collection: 'users', id: ctx.user.id, data: data as never, depth: 0, ...comme(ctx) })
	// L'ancienne photo n'est plus utilisée (une photo n'appartient qu'à son compte) : supprimée après l'enregistrement,
	// sinon chaque envoi en laissait une de plus. Un échec ici ne change rien au profil enregistré.
	if (anciennePhoto !== null && anciennePhoto !== data.profilePicture) {
		await ctx.payload.delete({ collection: 'avatars', id: anciennePhoto, ...comme(ctx) }).catch(() => {})
	}
	// Le profil est enregistré : la demande d'adresse peut partir (avant, un enregistrement refusé laissait les deux
	// emails partis et la demande posée, avec un message d'erreur à l'écran).
	if (demande) {
		const r = await envoyerChangementEmail(ctx.payload, ctx.user.id, demande)
		if (!r.ok) refusEmail(r)
	}
	return { ...(await moi(ctx)), emailEnAttente: await changementEmailEnCours(ctx), emailEnvoye: demande !== null }
}

/** « Renvoyer l'email » de confirmation de la nouvelle adresse (nouveau lien, limité). */
export async function renvoyerConfirmationEmail(ctx: Ctx): Promise<EmailEnAttente | null> {
	const r = await renvoyerConfirmation(ctx.payload, ctx.user.id)
	if (!r.ok) refusEmail(r)
	return changementEmailEnCours(ctx)
}

/** « Annuler la demande » : l'adresse actuelle reste, le lien envoyé ne vaut plus rien. */
export async function annulerConfirmationEmail(ctx: Ctx): Promise<null> {
	await annulerChangementEmail(ctx.payload, ctx.user.id)
	return null
}

// ━━ Mon restaurant : liste publique de app.formenu.fr ━━

/** Ce que l'onglet « Mon restaurant » du profil affiche : le choix d'apparaître dans la liste publique. */
export async function visibiliteDuRestaurant(
	ctx: Ctx
): Promise<{ listePublique: boolean; enLigne: boolean; slug: string | null }> {
	const cid = exigerRestaurant(ctx)
	const r = (await ctx.payload.findByID({
		collection: 'companies',
		id: cid,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	return { listePublique: r.listePublique === true, enLigne: r.activated === true, slug: texte(r.slug) }
}

/**
 * Accepte ou retire l'apparition du restaurant dans la liste publique de app.formenu.fr. Seul le restaurant de
 * l'utilisateur est modifié (id lu de la session, jamais du client), et seul ce champ.
 */
export async function majListePublique(
	ctx: Ctx,
	valeur: unknown
): Promise<{ listePublique: boolean; enLigne: boolean; slug: string | null }> {
	const cid = exigerRestaurant(ctx)
	if (typeof valeur !== 'boolean') throw new ErreurAdmin('Valeur invalide.', 400)
	await ctx.payload.update({
		collection: 'companies',
		id: cid,
		data: { listePublique: valeur } as never,
		depth: 0,
		...comme(ctx),
	})
	const apres = await visibiliteDuRestaurant(ctx)
	// Un champ refusé par le contrôle d'accès est ignoré sans erreur par Payload : on vérifie qu'il a bien changé.
	if (apres.listePublique !== valeur) throw new ErreurAdmin('Modification refusée.', 403)
	return apres
}

// ━━ Mon restaurant : logo ━━

export type LogoDuRestaurant = { nom: string | null; url: string | null }

/**
 * Logo du restaurant (`content.homeImage`, le même que l'accueil de sa carte publique), pour la navigation de
 * l'admin et l'onglet « Mon restaurant ». URL relative, servie par Payload avec le contrôle d'accès.
 * Aucun restaurant (super-admin) : rien, la navigation garde le logo ForMenu.
 */
export async function logoDuRestaurant(ctx: Ctx): Promise<LogoDuRestaurant> {
	const cid = restaurantDe(ctx)
	if (cid === null) return { nom: null, url: null }
	const r = (await ctx.payload
		.findByID({ collection: 'companies', id: cid, depth: 0, ...comme(ctx) })
		.catch(() => null)) as Doc | null
	if (!r) return { nom: null, url: null }
	const contenu = (r.content ?? {}) as Doc
	const idLogo = idRel(contenu.homeImage)
	const media =
		idLogo === null
			? null
			: ((await ctx.payload
					.findByID({ collection: 'media', id: idLogo, depth: 0, ...comme(ctx) })
					.catch(() => null)) as Doc | null)
	const image = mediaStrapi(media)
	return { nom: texte(r.name), url: image?.formats?.small?.url ?? image?.url ?? null }
}

/**
 * Supprime un ancien logo s'il appartient au restaurant et que plus rien ne l'utilise (accueil et fonds du
 * restaurant, plats, cartes, catégories, types de plat, réglages du site). Un média commun ou encore utilisé
 * est gardé. Ne lève jamais : le logo est déjà changé, un échec ici laisse seulement l'image dans les médias.
 */
async function supprimerAncienLogo(ctx: Ctx, cid: number, idMedia: number): Promise<void> {
	try {
		const media = (await ctx.payload.findByID({
			collection: 'media',
			id: idMedia,
			depth: 0,
			overrideAccess: true,
		})) as unknown as Doc
		if (idRel(media.company) !== cid) return
		const utilisations = (collection: CollectionSlug, where: Where) =>
			ctx.payload.count({ collection, where, overrideAccess: true }).then(r => r.totalDocs)
		const comptes = await Promise.all([
			utilisations('companies', {
				or: [{ 'content.homeImage': { equals: idMedia } }, { 'content.homeBackgroundImages': { in: [idMedia] } }],
			}),
			utilisations('dishes', { image: { equals: idMedia } }),
			utilisations('menus', { or: [{ image: { equals: idMedia } }, { background: { in: [idMedia] } }] }),
			utilisations('categories', { icon: { equals: idMedia } }),
			utilisations('type-dishes', { icon: { equals: idMedia } }),
		])
		if (comptes.some(n => n > 0)) return
		const site = (await ctx.payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true })) as unknown as Doc
		const fonds = Array.isArray(site.homeBackgroundImages) ? site.homeBackgroundImages.map(idRel) : []
		if (idRel(site.homeImage) === idMedia || fonds.includes(idMedia)) return
		await ctx.payload.delete({ collection: 'media', id: idMedia, ...comme(ctx) })
	} catch {
		// Image gardée dans les médias du restaurant.
	}
}

/**
 * Change le logo du restaurant de l'utilisateur (id lu de la session, jamais du client) : l'image est créée
 * chez lui (hook de Media : format, taille, restaurant imposé), puis seule `content.homeImage` change.
 * `fichier` null retire le logo. L'ancien logo est supprimé des médias s'il n'est plus utilisé nulle part.
 */
export async function majLogoRestaurant(ctx: Ctx, fichier: Fichier | null): Promise<LogoDuRestaurant> {
	const cid = exigerRestaurant(ctx)
	const avant = (await ctx.payload
		.findByID({ collection: 'companies', id: cid, depth: 0, ...comme(ctx) })
		.catch(() => null)) as Doc | null
	const ancienLogo = idRel(((avant?.content ?? {}) as Doc).homeImage)
	let idLogo: number | null = null
	if (fichier) {
		const media = await ctx.payload.create({
			collection: 'media',
			data: { company: cid } as never,
			file: fichier,
			depth: 0,
			...comme(ctx),
		})
		idLogo = media.id as number
	}
	await ctx.payload.update({
		collection: 'companies',
		id: cid,
		data: { content: { homeImage: idLogo } } as never,
		depth: 0,
		...comme(ctx),
	})
	if (ancienLogo !== null && ancienLogo !== idLogo) await supprimerAncienLogo(ctx, cid, ancienLogo)
	return logoDuRestaurant(ctx)
}

// ━━ Cartes (lot L7) ━━

const COULEURS_CARTE = /^[a-z]+(-\d{2,3})?$/

function carteVersPayload(c: Doc, { creation }: { creation: boolean }): Doc {
	const data: Doc = {}
	if (creation || 'title' in c) {
		const titre = (chaine(c.title, 200) ?? '').trim()
		if (!titre) throw new ErreurAdmin('Le titre de la carte est requis.', 400)
		data.title = titre
	}
	if ('description' in c) data.description = chaine(c.description)
	if ('activated' in c) data.activated = c.activated === true
	if ('available_date_start' in c) data.availableFrom = jourPayload(c.available_date_start)
	if ('available_date_end' in c) data.availableTo = jourPayload(c.available_date_end)
	if (data.availableFrom && data.availableTo && String(data.availableFrom) > String(data.availableTo)) {
		throw new ErreurAdmin('La date de fin doit suivre la date de début.', 400)
	}
	if ('color' in c) {
		const couleur = (chaine(c.color, 30) ?? '').trim()
		if (couleur && !COULEURS_CARTE.test(couleur)) throw new ErreurAdmin('Couleur invalide.', 400)
		data.color = couleur || null
	}
	if ('fonts' in c) data.fonts = c.fonts === 'lato' ? 'lato' : 'lato'
	if ('fonts_title' in c) data.fontsTitle = c.fonts_title === 'fraunces' ? 'fraunces' : 'fraunces'
	if ('image' in c) data.image = idRel(c.image)
	if ('background' in c)
		data.background = (Array.isArray(c.background) ? c.background : [])
			.map(idRel)
			.filter((i): i is number => i !== null)
	return data
}

export async function creerCarte(ctx: Ctx, c: Doc): Promise<ReponseRest<Omit<CarteCourteStrapi, 'id'>>> {
	exigerRestaurant(ctx)
	const doc = await ctx.payload.create({
		collection: 'menus',
		data: { activated: false, ...carteVersPayload(c, { creation: true }) } as never,
		depth: 0,
		...comme(ctx),
	})
	return reponseStrapi(menuCourt(doc))
}

export async function majCarte(ctx: Ctx, idBrut: unknown, c: Doc): Promise<ReponseRest<Omit<CarteCourteStrapi, 'id'>>> {
	const actuelle = await sien(ctx, 'menus', idBrut)
	const doc = await ctx.payload.update({
		collection: 'menus',
		id: actuelle.id as number,
		data: carteVersPayload(c, { creation: false }) as never,
		depth: 0,
		...comme(ctx),
	})
	return reponseStrapi(menuCourt(doc))
}

/** Suppression d'une carte : ses catégories restent (sans carte), avec leurs plats ; rien d'autre n'est effacé. */
export async function supprimerCarte(ctx: Ctx, idBrut: unknown): Promise<ReponseRest<Omit<CarteCourteStrapi, 'id'>>> {
	const actuelle = await sien(ctx, 'menus', idBrut)
	const cid = exigerRestaurant(ctx)
	await ctx.payload.update({
		collection: 'categories',
		where: { and: [duRestaurant(cid), { menu: { equals: actuelle.id } }] },
		data: { menu: null },
		...comme(ctx),
	})
	const doc = await ctx.payload.delete({ collection: 'menus', id: actuelle.id as number, depth: 0, ...comme(ctx) })
	return reponseStrapi(menuCourt(doc))
}

/** Plat dans l'arborescence d'une carte. */
export type PlatDeNoeud = {
	id: number
	name: string | null
	order: number | null
	activated: boolean
	price: number | null
	/** accompagnement (absent de la liste des plats sur la carte publique) */
	accompagnement: boolean
	/** option d'un autre plat (affichée avec ce plat sur la carte publique) */
	option: boolean
}

function platDeNoeud(p: Doc): PlatDeNoeud {
	return {
		id: p.id as number,
		name: texte(p.name),
		order: typeof p.order === 'number' ? p.order : null,
		activated: p.activated === true,
		price: typeof p.price === 'number' ? p.price : null,
		accompagnement: p.isSideDish === true,
		option: idRel(p.parentDish) !== null,
	}
}

export type NoeudCategorie = {
	id: number
	name: string | null
	order: number | null
	depth: number | null
	icon: MediaStrapi | null
	dishes: PlatDeNoeud[]
	categories: NoeudCategorie[]
}

/** Arborescence des catégories d'une carte, chaque niveau dans l'ordre de la carte publique (`order`, puis id). */
export async function arbreDeLaCarte(ctx: Ctx, idBrut: unknown): Promise<NoeudCategorie[]> {
	const cid = exigerRestaurant(ctx)
	const m = await sien(ctx, 'menus', idBrut)
	const { index, categories, plats } = await indexDuRestaurant(ctx, cid)
	const rang = (v: unknown) => (typeof v === 'number' ? v : Number.POSITIVE_INFINITY)
	const tri = (a: Doc, b: Doc) => rang(a.order) - rang(b.order) || (a.id as number) - (b.id as number)
	const deLaCarte = categories.filter(c => idRel(c.menu) === m.id)
	const ids = new Set(deLaCarte.map(c => c.id as number))
	const noeud = (c: Doc, garde: number): NoeudCategorie => ({
		id: c.id as number,
		name: texte(c.name),
		order: typeof c.order === 'number' ? c.order : null,
		depth: typeof c.depth === 'number' ? c.depth : null,
		icon: mediaStrapi(index.medias.get(idRel(c.icon) ?? -1) ?? null),
		dishes: plats
			.filter(p => idRel(p.category) === c.id)
			.sort(tri)
			.map(platDeNoeud),
		categories:
			garde > 10
				? []
				: deLaCarte
						.filter(e => idRel(e.parent) === c.id)
						.sort(tri)
						.map(e => noeud(e, garde + 1)),
	})
	// Racines : sans parent, ou dont le parent n'est pas dans cette carte.
	return deLaCarte
		.filter(c => idRel(c.parent) === null || !ids.has(idRel(c.parent) as number))
		.sort(tri)
		.map(c => noeud(c, 0))
}

/**
 * Monte ou descend une catégorie (ou un plat) parmi ses voisins de même niveau : les rangs sont
 * renumérotés 1, 2, 3… dans l'ordre obtenu, ce qui règle aussi les ex aequo hérités de Strapi.
 */
export async function deplacer(
	ctx: Ctx,
	collection: 'categories' | 'dishes',
	idBrut: unknown,
	sens: unknown
): Promise<Doc> {
	if (sens !== 'haut' && sens !== 'bas') throw new ErreurAdmin('Sens invalide.', 400)
	const cid = exigerRestaurant(ctx)
	const actuel = await sien(ctx, collection, idBrut)
	const voisinsWhere: Where =
		collection === 'categories'
			? {
					and: [
						duRestaurant(cid),
						idRel(actuel.menu) === null ? { menu: { exists: false } } : { menu: { equals: idRel(actuel.menu) } },
						idRel(actuel.parent) === null
							? { parent: { exists: false } }
							: { parent: { equals: idRel(actuel.parent) } },
					],
				}
			: {
					and: [
						duRestaurant(cid),
						idRel(actuel.category) === null
							? { category: { exists: false } }
							: { category: { equals: idRel(actuel.category) } },
					],
				}
	const rang = (v: unknown) => (typeof v === 'number' ? v : Number.POSITIVE_INFINITY)
	const voisins = (await tous(ctx, collection, voisinsWhere)).sort(
		(a, b) => rang(a.order) - rang(b.order) || (a.id as number) - (b.id as number)
	)
	const i = voisins.findIndex(v => v.id === actuel.id)
	const j = sens === 'haut' ? i - 1 : i + 1
	if (i < 0 || j < 0 || j >= voisins.length) return { ok: true, change: false }
	;[voisins[i], voisins[j]] = [voisins[j], voisins[i]]
	for (const [k, v] of voisins.entries()) {
		if (v.order !== k + 1)
			await ctx.payload.update({
				collection,
				id: v.id as number,
				data: { order: k + 1 } as never,
				depth: 0,
				...comme(ctx),
			})
	}
	if (collection === 'categories') await renumeroterLaCarteDe(ctx, actuel.menu)
	return { ok: true, change: true }
}

// ━━ Ordre d'une carte : sections, sous-sections et plats (glisser-déposer de l'écran de réglages) ━━
//
// Numérotation, refaite après chaque changement de structure par `renumeroter` :
// - `order` est continu PAR PROFONDEUR sur toute la carte, dans l'ordre de lecture : sections 1..n, puis toutes
//   les sous-sections 1..m (celles de la 1re section, puis de la 2e…). La carte publique trie chaque niveau par
//   `order` et ses boutons « précédent / suivant » prennent la voisine de même profondeur dans la même carte
//   (src/lib/carte/services/voisines.ts) : avec cette numérotation, ils passent d'une section à la suivante, dans
//   l'ordre de lecture ;
// - `menuOrder` (rang dans la liste de l'admin, écran « voir la carte ») suit le même parcours ;
// - les plats sont numérotés 1..n dans leur catégorie (la carte publique les trie puis les filtre par catégorie).
// Une catégorie n'est jamais recréée pour être déplacée : son id est dans les URL publiques (QR codes imprimés).
// Tout est vérifié avant la première écriture (Payload n'écrit pas ici en une transaction).

const rangDe = (v: unknown) => (typeof v === 'number' ? v : Number.POSITIVE_INFINITY)
const parRang = (a: Doc, b: Doc) => rangDe(a.order) - rangDe(b.order) || (a.id as number) - (b.id as number)

/** Liste d'ids envoyée par le navigateur : entiers positifs, sans doublon, 500 au plus. */
function listeIds(v: unknown): number[] {
	if (!Array.isArray(v) || v.length > 500) throw new ErreurAdmin('Liste invalide.', 400)
	const ids = v.map(exigerId)
	if (new Set(ids).size !== ids.length) throw new ErreurAdmin('Liste invalide.', 400)
	return ids
}

/** Position d'insertion envoyée par le navigateur, ramenée dans [0, longueur]. */
function positionDe(v: unknown, longueur: number): number {
	const n = typeof v === 'number' ? v : Number(v)
	if (!Number.isInteger(n)) throw new ErreurAdmin('Position invalide.', 400)
	return Math.min(Math.max(n, 0), longueur)
}

const CARTE_CHANGEE = 'La carte a changé entre-temps : la page va se recharger.'

/** Une carte du restaurant (sinon 404) et ses catégories, avec le parent de chacune DANS cette carte. */
async function structureDeLaCarte(ctx: Ctx, idBrut: unknown) {
	const cid = exigerRestaurant(ctx)
	const m = await sien(ctx, 'menus', idBrut)
	const cats = await tous(ctx, 'categories', { and: [duRestaurant(cid), { menu: { equals: m.id } }] })
	const parId = new Map(cats.map(c => [c.id as number, c]))
	// Racine : sans parent, ou dont le parent n'est pas dans cette carte (comme arbreDeLaCarte).
	const parentDe = (c: Doc): number | null => {
		const p = idRel(c.parent)
		return p !== null && parId.has(p) ? p : null
	}
	const enfants = (p: number | null) => cats.filter(c => parentDe(c) === p).sort(parRang)
	return { cid, menu: m.id as number, cats, parId, parentDe, enfants }
}

type Structure = Awaited<ReturnType<typeof structureDeLaCarte>>

/**
 * Renumérote les catégories d'une carte (voir plus haut), en appliquant des changements déjà vérifiés :
 * `parents` (id → nouveau parent) et `ordres` (parent → ids de ses enfants, dans l'ordre voulu, liste complète).
 * N'écrit que les documents qui changent.
 */
async function renumeroter(
	ctx: Ctx,
	s: Structure,
	{
		parents = new Map(),
		ordres = new Map(),
	}: { parents?: Map<number, number | null>; ordres?: Map<number | null, number[]> } = {}
) {
	const parentDe = (c: Doc) => (parents.has(c.id as number) ? (parents.get(c.id as number) ?? null) : s.parentDe(c))
	const enfants = (p: number | null): Doc[] => {
		const impose = ordres.get(p)
		if (impose) return impose.map(id => s.parId.get(id)).filter((c): c is Doc => !!c)
		return s.cats.filter(c => parentDe(c) === p).sort(parRang)
	}
	const parProfondeur: number[] = []
	const vus = new Set<number>()
	const ecritures: Array<{ c: Doc; data: Doc }> = []
	let rangCarte = 0
	const parcourir = (p: number | null, profondeur: number) => {
		if (profondeur > 10) return
		for (const c of enfants(p)) {
			const id = c.id as number
			if (vus.has(id)) continue
			vus.add(id)
			parProfondeur[profondeur] = (parProfondeur[profondeur] ?? 0) + 1
			rangCarte += 1
			const data: Doc = {}
			if (c.order !== parProfondeur[profondeur]) data.order = parProfondeur[profondeur]
			if (c.menuOrder !== rangCarte) data.menuOrder = rangCarte
			if (parents.has(id) && parents.get(id) !== idRel(c.parent)) data.parent = parents.get(id)
			if (Object.keys(data).length) ecritures.push({ c, data })
			parcourir(id, profondeur + 1)
		}
	}
	parcourir(null, 0)
	for (const { c, data } of ecritures) {
		await ctx.payload.update({
			collection: 'categories',
			id: c.id as number,
			data: data as never,
			depth: 0,
			...comme(ctx),
		})
	}
}

/** Renumérote la carte d'une catégorie (après une création, un déplacement par flèches ou une suppression). */
async function renumeroterLaCarteDe(ctx: Ctx, menu: unknown) {
	if (idRel(menu) === null) return
	await renumeroter(ctx, await structureDeLaCarte(ctx, menu))
}

/**
 * Nouvel ordre des enfants d'un parent de la carte (`parent` null : les sections). `ids` doit être exactement la
 * liste actuelle de ces enfants : sinon la page est périmée (409), rien n'est écrit.
 */
export async function ordonnerCategories(
	ctx: Ctx,
	menuBrut: unknown,
	parentBrut: unknown,
	idsBruts: unknown,
	departBrut: unknown
): Promise<{ ok: true }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const parent = parentBrut === null || parentBrut === undefined ? null : exigerId(parentBrut)
	if (parent !== null && !s.parId.has(parent)) throw new ErreurAdmin('Introuvable.', 404)
	const ids = listeIds(idsBruts)
	const depart = listeIds(departBrut)
	const actuels = s.enfants(parent).map(c => c.id as number)
	// L'ordre de départ vu par la page doit être l'ordre enregistré : sinon un autre onglet l'a changé entre-temps.
	if (depart.join() !== actuels.join() || actuels.length !== ids.length || !ids.every(id => actuels.includes(id))) {
		throw new ErreurAdmin(CARTE_CHANGEE, 409)
	}
	await renumeroter(ctx, s, { ordres: new Map([[parent, ids]]) })
	return { ok: true }
}

/**
 * Déplace une sous-section dans une autre section de la même carte, à la position `position`.
 * Deux niveaux seulement : la section d'arrivée est une section (racine), la sous-section n'a pas d'enfants.
 */
export async function deplacerSousCategorie(
	ctx: Ctx,
	menuBrut: unknown,
	idBrut: unknown,
	parentBrut: unknown,
	positionBrute: unknown
): Promise<{ ok: true }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const id = exigerId(idBrut)
	const parent = exigerId(parentBrut)
	const cat = s.parId.get(id)
	const section = s.parId.get(parent)
	if (!cat || !section) throw new ErreurAdmin('Introuvable.', 404)
	if (s.parentDe(cat) === null) throw new ErreurAdmin('Seule une sous-section change de section.', 400)
	if (s.parentDe(section) !== null || parent === id) {
		throw new ErreurAdmin('Une sous-section se range dans une section, pas dans une autre sous-section.', 400)
	}
	if (s.enfants(id).length) throw new ErreurAdmin('Cette sous-section contient elle-même des sous-sections.', 400)
	const arrivee = s
		.enfants(parent)
		.map(c => c.id as number)
		.filter(i => i !== id)
	arrivee.splice(positionDe(positionBrute, arrivee.length), 0, id)
	await renumeroter(ctx, s, { parents: new Map([[id, parent]]), ordres: new Map([[parent, arrivee]]) })
	return { ok: true }
}

/** Plats d'une catégorie de la carte (tous, accompagnements et options compris : ceux que l'écran affiche). */
async function platsDe(ctx: Ctx, s: Structure, categorie: number) {
	return (await tous(ctx, 'dishes', { and: [duRestaurant(s.cid), { category: { equals: categorie } }] })).sort(parRang)
}

async function numeroterPlats(ctx: Ctx, plats: Doc[], categorie: number | null) {
	for (const [k, p] of plats.entries()) {
		const data: Doc = {}
		if (p.order !== k + 1) data.order = k + 1
		if (idRel(p.category) !== categorie) data.category = categorie
		if (Object.keys(data).length)
			await ctx.payload.update({
				collection: 'dishes',
				id: p.id as number,
				data: data as never,
				depth: 0,
				...comme(ctx),
			})
	}
}

/** Nouvel ordre des plats d'une catégorie de la carte ; `ids` : exactement ses plats actuels (sinon 409). */
export async function ordonnerPlats(
	ctx: Ctx,
	menuBrut: unknown,
	categorieBrute: unknown,
	idsBruts: unknown,
	departBrut: unknown
): Promise<{ ok: true }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const categorie = exigerId(categorieBrute)
	if (!s.parId.has(categorie)) throw new ErreurAdmin('Introuvable.', 404)
	const ids = listeIds(idsBruts)
	const depart = listeIds(departBrut)
	const actuels = await platsDe(ctx, s, categorie)
	if (
		depart.join() !== actuels.map(p => p.id).join() ||
		actuels.length !== ids.length ||
		!ids.every(id => actuels.some(p => p.id === id))
	) {
		throw new ErreurAdmin(CARTE_CHANGEE, 409)
	}
	await numeroterPlats(
		ctx,
		ids.map(id => actuels.find(p => p.id === id) as Doc),
		categorie
	)
	return { ok: true }
}

/**
 * Range un plat dans une catégorie de la carte, à la position `position`. Le plat vient d'une catégorie de cette
 * carte, ou n'est rangé nulle part (plats « non rangés ») : on ne prend pas le plat d'une autre carte.
 */
export async function rangerPlat(
	ctx: Ctx,
	menuBrut: unknown,
	platBrut: unknown,
	categorieBrute: unknown,
	positionBrute: unknown
): Promise<{ ok: true }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const plat = await sien(ctx, 'dishes', platBrut)
	const categorie = exigerId(categorieBrute)
	if (!s.parId.has(categorie)) throw new ErreurAdmin('Introuvable.', 404)
	const depart = idRel(plat.category)
	if (depart !== null && !s.parId.has(depart)) throw new ErreurAdmin('Ce plat est rangé dans une autre carte.', 400)
	const arrivee = (await platsDe(ctx, s, categorie)).filter(p => p.id !== plat.id)
	arrivee.splice(positionDe(positionBrute, arrivee.length), 0, plat)
	await numeroterPlats(ctx, arrivee, categorie)
	if (depart !== null && depart !== categorie) await numeroterPlats(ctx, await platsDe(ctx, s, depart), depart)
	return { ok: true }
}

/**
 * Crée une section (`parent` null) ou une sous-section d'une section de la carte, à la position `position` parmi ses
 * sœurs (au-delà : en dernier).
 */
export async function creerCategorieA(
	ctx: Ctx,
	menuBrut: unknown,
	parentBrut: unknown,
	nomBrut: unknown,
	positionBrute: unknown
): Promise<{ ok: true; id: number }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const parent = parentBrut === null || parentBrut === undefined ? null : exigerId(parentBrut)
	if (parent !== null && !s.parId.has(parent)) throw new ErreurAdmin('Introuvable.', 404)
	if (parent !== null && s.parentDe(s.parId.get(parent) as Doc) !== null) {
		throw new ErreurAdmin('Une sous-section se range dans une section, pas dans une autre sous-section.', 400)
	}
	const name = chaine(nomBrut, 300)
	if (!name) throw new ErreurAdmin('Le nom est requis.', 400)
	const freres = s.enfants(parent).map(c => c.id as number)
	const position = positionDe(positionBrute, freres.length)
	const doc = (await ctx.payload.create({
		collection: 'categories',
		data: { name, menu: s.menu, parent, order: freres.length + 1 } as never,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	const id = doc.id as number
	freres.splice(position, 0, id)
	await renumeroter(ctx, await structureDeLaCarte(ctx, s.menu), { ordres: new Map([[parent, freres]]) })
	return { ok: true, id }
}

/** Crée un plat (hors ligne) dans une catégorie de la carte, à la position `position` parmi ses plats. */
export async function creerPlatA(
	ctx: Ctx,
	menuBrut: unknown,
	categorieBrute: unknown,
	p: Doc,
	positionBrute: unknown
): Promise<{ ok: true; id: number }> {
	const s = await structureDeLaCarte(ctx, menuBrut)
	const categorie = exigerId(categorieBrute)
	if (!s.parId.has(categorie)) throw new ErreurAdmin('Introuvable.', 404)
	const data = platVersPayload({ name: p?.name, price: p?.price ?? null }, { creation: true })
	if (!data.name) throw new ErreurAdmin('Le nom est requis.', 400)
	const plats = await platsDe(ctx, s, categorie)
	const doc = (await ctx.payload.create({
		collection: 'dishes',
		data: { ...data, category: categorie, order: plats.length + 1 } as never,
		depth: 0,
		...comme(ctx),
	})) as unknown as Doc
	plats.splice(positionDe(positionBrute, plats.length), 0, doc)
	await numeroterPlats(ctx, plats, categorie)
	return { ok: true, id: doc.id as number }
}

/** Plats du restaurant rangés dans aucune catégorie (à glisser dans une sous-section de la carte). */
export async function platsNonRanges(ctx: Ctx): Promise<PlatDeNoeud[]> {
	const cid = restaurantDe(ctx)
	if (cid === null) return []
	return (await tous(ctx, 'dishes', { and: [duRestaurant(cid), { category: { exists: false } }] }))
		.sort(parRang)
		.map(platDeNoeud)
}
