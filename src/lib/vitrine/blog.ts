/*
 * Lectures Payload du blog de la vitrine, avec les droits du PUBLIC (`overrideAccess: false`, aucun
 * utilisateur) : seuls les articles publiés sont lus, jamais un brouillon.
 *
 * Les articles sont rendus au format de l'ancienne API Strapi (`{ id, attributes: { … } }`) pour que
 * le JSX des pages reste celui de l'ancienne vitrine. Ordre : celui de Strapi (id croissant).
 *
 * Sans `server-only` pour être testé (tests/int/vitrine.int.spec.ts) : seules les pages l'importent.
 */
import type { Payload } from 'payload'
import type { BlogArticle } from '@/payload-types'

const PUBLIC = { overrideAccess: false, depth: 0 } as const

/** Article Payload → article au format de /api/landing-blog-articles (champs utiles seulement). */
export function articleStrapi(doc: Pick<BlogArticle, 'id' | 'slug'> & Partial<BlogArticle>) {
	return {
		id: doc.id,
		attributes: {
			title: doc.title ?? '',
			slug: doc.slug,
			date: doc.date ?? null,
			excerpt: doc.excerpt ?? '',
			content: doc.content ?? '',
		},
	}
}

/** Tous les articles publiés (page /blog). */
export async function lireArticles(p: Payload) {
	const { docs } = await p.find({ collection: 'blog-articles', sort: 'id', pagination: false, ...PUBLIC })
	return docs.map(articleStrapi)
}

/** Un article publié par son slug, ou null. */
export async function lireArticle(p: Payload, slug: string) {
	const { docs } = await p.find({
		collection: 'blog-articles',
		where: { slug: { equals: String(slug) } },
		limit: 1,
		...PUBLIC,
	})
	return docs[0] ? articleStrapi(docs[0]) : null
}

/** Article du blog au format de l'ancienne API Strapi. */
export type ArticleStrapi = ReturnType<typeof articleStrapi>
