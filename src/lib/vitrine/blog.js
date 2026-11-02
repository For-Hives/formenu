/*
 * Lectures Payload du blog de la vitrine, avec les droits du PUBLIC (`overrideAccess: false`, aucun
 * utilisateur) : seuls les articles publiés sont lus, jamais un brouillon.
 *
 * Les articles sont rendus au format de l'ancienne API Strapi (`{ id, attributes: { … } }`) pour que
 * le JSX des pages reste celui de l'ancienne vitrine. Ordre : celui de Strapi (id croissant).
 *
 * Sans `server-only` pour être testé (tests/int/vitrine.int.spec.ts) : seules les pages l'importent.
 */

const PUBLIC = { overrideAccess: false, depth: 0 }

/** Article Payload → article au format de /api/landing-blog-articles (champs utiles seulement). */
export function articleStrapi(doc) {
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
export async function lireArticles(p) {
	const { docs } = await p.find({ collection: 'blog-articles', sort: 'id', pagination: false, ...PUBLIC })
	return docs.map(articleStrapi)
}

/** Un article publié par son slug, ou null. */
export async function lireArticle(p, slug) {
	const { docs } = await p.find({
		collection: 'blog-articles',
		where: { slug: { equals: String(slug) } },
		limit: 1,
		...PUBLIC,
	})
	return docs[0] ? articleStrapi(docs[0]) : null
}
