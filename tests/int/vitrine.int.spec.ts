/**
 * Vitrine (lot L5) : blog lu dans Payload avec les droits du public, au format de l'ancienne API
 * Strapi, et même rendu Markdown que l'ancienne vitrine (remark + remark-html).
 */
import { createHash } from 'node:crypto'

import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { lireDonnees } from '../../scripts/seed/index'
import { articleStrapi, lireArticle, lireArticles } from '../../src/lib/vitrine/blog'
import { convertToStringDate, processMarkdown } from '../../src/lib/vitrine/utils'
import { payloadDeTest } from './aide'

type Article = { id: number; attributes: Record<string, string | null> }

let payload: Payload
const o = { overrideAccess: true, depth: 0 } as const
const SUFFIXE = `l5-${Date.now()}`
const crees: number[] = []

beforeAll(async () => {
	payload = await payloadDeTest()
	for (const [slug, statut] of [
		[`publie-${SUFFIXE}`, 'published'],
		[`brouillon-${SUFFIXE}`, 'draft'],
	] as const) {
		const doc = await payload.create({
			collection: 'blog-articles',
			data: {
				title: `Titre ${slug}`,
				slug,
				date: '2024-05-06',
				excerpt: 'Un **extrait**',
				content: '# Bonjour',
				_status: statut,
			},
			draft: statut === 'draft',
			...o,
		})
		crees.push(doc.id as number)
	}
})

afterAll(async () => {
	for (const id of crees) await payload.delete({ collection: 'blog-articles', id, ...o })
})

describe('blog de la vitrine', () => {
	it('la liste ne contient que les articles publiés, triés par id comme dans Strapi', async () => {
		const articles: Article[] = await lireArticles(payload)
		const slugs = articles.map(a => a.attributes.slug)
		expect(slugs).toContain(`publie-${SUFFIXE}`)
		expect(slugs).not.toContain(`brouillon-${SUFFIXE}`)
		const ids = articles.map(a => a.id)
		expect(ids).toEqual([...ids].sort((a, b) => a - b))
	})

	it('un brouillon ou un slug inconnu ne se lit pas (404)', async () => {
		expect(await lireArticle(payload, `brouillon-${SUFFIXE}`)).toBeNull()
		expect(await lireArticle(payload, `inconnu-${SUFFIXE}`)).toBeNull()
	})

	it('un article publié arrive au format Strapi, sans aucun autre champ', async () => {
		const a = await lireArticle(payload, `publie-${SUFFIXE}`)
		expect(a).not.toBeNull()
		expect(Object.keys(a!)).toEqual(['id', 'attributes'])
		expect(Object.keys(a!.attributes).sort()).toEqual(['content', 'date', 'excerpt', 'slug', 'title'])
		expect(a!.attributes.excerpt).toBe('Un **extrait**')
		expect(articleStrapi({ id: 1, slug: 's' }).attributes).toEqual({
			title: '',
			slug: 's',
			date: null,
			excerpt: '',
			content: '',
		})
	})

	it('dates affichées comme sur l’ancienne vitrine (fuseau Europe/Paris)', () => {
		expect(convertToStringDate('2023-12-01T00:00:00.000Z')).toBe('1 décembre 2023')
		expect(convertToStringDate('2022-02-23T00:00:00.000Z')).toBe('23 février 2022')
	})

	it('Markdown des articles du seed rendu à l’octet près comme l’ancienne vitrine', async () => {
		// Empreintes du HTML produit par remark 15.0.1 + remark-html 16.0.1 dans formenu-front@master.
		const attendu: Record<string, string> = {
			'formenu-presentation': '827b9afc30f90d02b4c3b71bb357444b13ee028e43fa56f933166629f58db95a',
			stage: 'fe1c4105db2993e60f57e856dedb7cd92d4a4ded7c3974c67684d7bab3bba8d9',
		}
		// Seuls les articles repris de l'ancienne vitrine ont une empreinte ; les nouveaux sont vérifiés plus bas.
		for (const a of lireDonnees().blogArticles.filter(x => x.slug in attendu)) {
			const html = await processMarkdown(a.content as string)
			expect(createHash('sha256').update(html).digest('hex'), a.slug).toBe(attendu[a.slug])
		}
	})

	it('article de la v2 : titres et liens rendus', async () => {
		const a = lireDonnees().blogArticles.find(x => x.slug === 'formenu-v2-gratuit-open-source')
		const html = await processMarkdown(a?.content as string)
		expect(html).toContain('<h2>La v2 est sortie, et tout est gratuit</h2>')
		expect(html).toContain('<a href="https://github.com/For-Hives/formenu">open source</a>')
		expect(html).toContain('<a href="/demo">démo</a>')
	})
})
