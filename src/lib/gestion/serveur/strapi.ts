/**
 * Admin des restaurateurs (lot L6) : documents Payload remis au format des réponses de l'ancienne API
 * Strapi, celles que les composants de l'ancien admin lisent (JSX gardé tel quel, au pixel près).
 *
 * Chaque fonction est une LISTE BLANCHE : seuls les champs que l'ancien admin recevait sortent, jamais
 * un champ de compte (hachage, sessions, tentatives de connexion) ni le restaurant d'un autre.
 * Les formes de référence sont les réponses de l'ancien Strapi enregistrées pour le compte de test
 * (tests/int/gestion.int.spec.ts les compare champ à champ).
 */
import { ALLERGENES } from '../../../payload/champs'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	CarteCourteStrapi,
	CategorieCourteStrapi,
	IngredientStrapi,
	ListeRest,
	MediaStrapi,
	PlatCourtStrapi,
	PlatStrapi,
	ReponseRest,
	TypePlatStrapi,
} from '../types'

type Doc = Record<string, unknown>

const LOCALE = 'fr'

/** Identifiant d'une relation peuplée ou non. */
export function idRel(v: unknown): number | null {
	if (v === null || v === undefined || v === '') return null
	if (typeof v === 'number') return Number.isInteger(v) ? v : null
	if (typeof v === 'string') return /^\d+$/.test(v) ? Number(v) : null
	if (typeof v === 'object' && 'id' in (v as Doc)) return idRel((v as Doc).id)
	return null
}

const objet = (v: unknown): Doc | null => (v && typeof v === 'object' ? (v as Doc) : null)
const texte = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Date « jour » de Strapi (AAAA-MM-JJ) depuis une date Payload (ISO). */
export function jourStrapi(v: unknown): string | null {
	return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null
}

/** Date Payload depuis une date « jour » (AAAA-MM-JJ), à midi UTC : le même jour sous tous les fuseaux d'Europe. */
export function jourPayload(v: unknown): string | null {
	if (typeof v !== 'string') return null
	const m = /^(\d{4}-\d{2}-\d{2})/.exec(v.trim())
	if (!m) return null
	const d = new Date(`${m[1]}T12:00:00.000Z`)
	return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/**
 * URL d'un fichier servi par Payload, rendue relative à la racine du site (chemin et paramètres gardés).
 * Payload la rend absolue (SERVER_URL) : sur un autre hôte (beta.formenu.fr, app.formenu.fr, localhost) elle
 * pointait ailleurs, et next/image la refusait (hôte absent de `images.remotePatterns`), ce qui cassait
 * l'aperçu de chaque image envoyée. Avec S3, Payload ajoute `?prefix=media` : il est gardé. Une URL externe
 * (anciens médias R2) reste telle quelle.
 */
export function urlMemeOrigine(url: unknown): string | null {
	if (typeof url !== 'string' || !url) return null
	const m = /^https?:\/\/[^/?#]+(\/api\/(?:media|avatars)\/file\/[^#]*)$/i.exec(url)
	return m ? m[1] : url
}

/** Média (upload Strapi). */
export function mediaStrapi(v: unknown): MediaStrapi | null {
	const m = objet(v)
	if (!m || idRel(m) === null) return null
	const tailles = objet(m.sizes)
	const formats: NonNullable<MediaStrapi['formats']> = {}
	for (const [nom, t] of Object.entries(tailles ?? {})) {
		const taille = objet(t)
		if (!taille || typeof taille.url !== 'string') continue
		formats[nom] = {
			ext: extension(texte(taille.filename)),
			url: urlMemeOrigine(taille.url) as string,
			mime: texte(taille.mimeType),
			name: texte(taille.filename),
			path: null,
			size: nombre(taille.filesize) !== null ? Math.round((taille.filesize as number) / 10) / 100 : null,
			width: nombre(taille.width),
			height: nombre(taille.height),
		}
	}
	return {
		id: idRel(m) as number,
		name: texte(m.filename),
		alternativeText: texte(m.alt),
		caption: null,
		width: nombre(m.width),
		height: nombre(m.height),
		formats: Object.keys(formats).length ? formats : null,
		ext: extension(texte(m.filename)),
		mime: texte(m.mimeType),
		size: nombre(m.filesize) !== null ? Math.round((m.filesize as number) / 10) / 100 : null,
		url: urlMemeOrigine(m.url),
		previewUrl: null,
		provider: 'payload',
		provider_metadata: null,
		createdAt: texte(m.createdAt),
		updatedAt: texte(m.updatedAt),
	}
}

function extension(nom: string | null): string | null {
	const m = nom ? /(\.[a-z0-9]+)$/i.exec(nom) : null
	return m ? m[1].toLowerCase() : null
}

/** Ingrédient (forme de /api/my-ingredients). */
export function ingredientStrapi(v: unknown): IngredientStrapi | null {
	const i = objet(v)
	if (!i) return null
	return {
		id: idRel(i) as number,
		name: texte(i.name),
		createdAt: texte(i.createdAt),
		updatedAt: texte(i.updatedAt),
		locale: LOCALE,
		activated: typeof i.activated === 'boolean' ? i.activated : null,
		available_date_start: jourStrapi(i.availableFrom),
		available_date_end: jourStrapi(i.availableTo),
	}
}

/** Catégorie sans relations. */
export function categorieCourte(v: unknown): CategorieCourteStrapi | null {
	const c = objet(v)
	if (!c) return null
	return {
		id: idRel(c) as number,
		name: texte(c.name),
		createdAt: texte(c.createdAt),
		updatedAt: texte(c.updatedAt),
		locale: LOCALE,
		order: nombre(c.order),
		depth: nombre(c.depth),
	}
}

/** Carte sans relations. */
export function menuCourt(v: unknown): CarteCourteStrapi | null {
	const m = objet(v)
	if (!m) return null
	return {
		id: idRel(m) as number,
		title: texte(m.title),
		description: texte(m.description),
		activated: typeof m.activated === 'boolean' ? m.activated : null,
		createdAt: texte(m.createdAt),
		updatedAt: texte(m.updatedAt),
		locale: LOCALE,
		color: texte(m.color),
		fonts: texte(m.fonts),
		fonts_title: texte(m.fontsTitle),
		available_date_start: jourStrapi(m.availableFrom),
		available_date_end: jourStrapi(m.availableTo),
	}
}

/** Plat sans relations (les 14 allergènes et les régimes sous leurs noms Strapi). */
export function platCourt(v: unknown): PlatCourtStrapi | null {
	const d = objet(v)
	if (!d) return null
	const allergenes = objet(d.allergens) ?? {}
	const regimes = objet(d.diet) ?? {}
	const plat: Doc = {
		id: idRel(d) as number,
		activated: typeof d.activated === 'boolean' ? d.activated : null,
		name: texte(d.name),
		description: texte(d.description),
	}
	for (const a of ALLERGENES) plat[`is_allergen_${a}`] = typeof allergenes[a] === 'boolean' ? allergenes[a] : null
	Object.assign(plat, {
		is_vegetarian: typeof regimes.vegetarian === 'boolean' ? regimes.vegetarian : null,
		is_vegan: typeof regimes.vegan === 'boolean' ? regimes.vegan : null,
		is_sidedish: typeof d.isSideDish === 'boolean' ? d.isSideDish : null,
		createdAt: texte(d.createdAt),
		updatedAt: texte(d.updatedAt),
		locale: LOCALE,
		order: nombre(d.order),
		price: nombre(d.price),
		available_date_start: jourStrapi(d.availableFrom),
		available_date_end: jourStrapi(d.availableTo),
		is_pescetarian: typeof regimes.pescetarian === 'boolean' ? regimes.pescetarian : null,
	})
	return plat as PlatCourtStrapi
}

export type Index = {
	categories: Map<number, Doc>
	ingredients: Map<number, Doc>
	types: Map<number, Doc>
	medias: Map<number, Doc>
}

const parId = (map: Map<number, Doc>, v: unknown): Doc | null => {
	const id = idRel(v)
	if (id === null) return null
	return objet(v) && 'name' in (v as Doc) ? (v as Doc) : (map.get(id) ?? null)
}

/** Type de plat avec son icône (forme imbriquée dans un plat). */
export function typePlatStrapi(v: unknown, index: Index): TypePlatStrapi | null {
	const t = parId(index.types, v)
	if (!t) return null
	return {
		id: idRel(t) as number,
		name: texte(t.name),
		color: texte(t.color),
		icon: mediaStrapi(parId(index.medias, t.icon)),
	}
}

/** Plat avec sa catégorie, ses ingrédients (dans leur ordre), son image et son type. */
export function platComplet(v: unknown, index: Index): PlatStrapi | null {
	const d = objet(v)
	const plat = platCourt(d)
	if (!d || !plat) return null
	const ingredients = (Array.isArray(d.ingredients) ? d.ingredients : [])
		.map(i => ingredientStrapi(parId(index.ingredients, i)))
		.filter((i): i is IngredientStrapi => i !== null)
	return {
		...plat,
		category: categorieCourte(parId(index.categories, d.category)),
		ingredients,
		image: mediaStrapi(parId(index.medias, d.image)),
		type_dish: typePlatStrapi(d.typeDish, index),
	}
}

/** Types de plat, forme REST de Strapi (/api/type-dishes). */
export function typesStrapi(types: Doc[]): ListeRest<AttributsTypePlat> {
	return {
		data: types.map(t => ({
			id: idRel(t) as number,
			attributes: {
				color: texte(t.color),
				createdAt: texte(t.createdAt),
				updatedAt: texte(t.updatedAt),
				name: texte(t.name),
			},
		})),
		meta: { pagination: { page: 1, pageSize: 25, pageCount: 1, total: types.length } },
	}
}

/** Catégories filtrées, forme REST de Strapi (/api/categories?filters…). */
export function categoriesRestStrapi(categories: Doc[]): ListeRest<AttributsCategorie> {
	return {
		data: categories.map(c => {
			const { id, ...attributes } = categorieCourte(c) as CategorieCourteStrapi
			return { id: id as number, attributes }
		}),
		meta: { pagination: { page: 1, pageSize: 25, pageCount: 1, total: categories.length } },
	}
}

/** Réponse REST de Strapi à une création ou une modification : { data: { id, attributes } }. */
export function reponseStrapi<T extends { id?: unknown }>(doc: T | null): ReponseRest<Omit<T, 'id'>> {
	if (!doc) return { data: null, meta: {} }
	const { id, ...attributes } = doc
	return { data: { id: id as number, attributes }, meta: {} }
}

/** Relation dans une réponse REST de Strapi (populate) : { data: { id, attributes } } ou { data: null }. */
export function relationStrapi<T extends { id?: unknown }>(doc: T | null): ReponseRest<Omit<T, 'id'>> {
	return reponseStrapi(doc)
}
