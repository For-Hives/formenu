/**
 * Référencement et partage (src/lib/seo.ts) : métadonnées complètes, JSON-LD valide, image de partage.
 * La partie HTTP lit les balises <head> d'un serveur lancé (sinon sautée), comme tests/int/http.int.spec.ts :
 *   FORMENU_TEST_URL=http://127.0.0.1:3364 npm run test:int
 */
import { request } from 'node:http'
import path from 'node:path'

import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
	articleBlog,
	DESCRIPTION_ACCUEIL,
	DESCRIPTION_CARTE,
	descriptionRestaurant,
	grapheAccueil,
	IMAGE_OG,
	imageRestaurant,
	jsonLdSur,
	metaPage,
	premiereImage,
	TITRE_ACCUEIL,
	TITRE_CARTE,
	texteBrut,
} from '../../src/lib/seo'

describe('métadonnées (src/lib/seo.ts)', () => {
	it("l'accueil ne parle ni de gratuit ni d'open source, en longueurs raisonnables", () => {
		expect(DESCRIPTION_ACCUEIL).not.toMatch(/gratuit/i)
		expect(DESCRIPTION_ACCUEIL).not.toMatch(/open source|MIT/)
		for (const titre of [TITRE_ACCUEIL, TITRE_CARTE]) expect(titre.length).toBeLessThanOrEqual(60)
		for (const d of [DESCRIPTION_ACCUEIL, DESCRIPTION_CARTE]) {
			expect(d.length).toBeGreaterThanOrEqual(120)
			expect(d.length).toBeLessThanOrEqual(160)
		}
		for (const t of [TITRE_ACCUEIL, DESCRIPTION_ACCUEIL, TITRE_CARTE, DESCRIPTION_CARTE])
			expect(t).not.toMatch(/révolution|abonnement|€|prix/i)
	})

	it('metaPage pose title, description, canonique, Open Graph et Twitter complets', () => {
		const m = metaPage({ titre: 'T', description: 'D', chemin: '/x' })
		expect(m.alternates?.canonical).toBe('/x')
		expect(m.openGraph).toMatchObject({
			type: 'website',
			url: '/x',
			title: 'T',
			description: 'D',
			siteName: 'ForMenu',
			locale: 'fr_FR',
			images: [IMAGE_OG],
		})
		expect(m.twitter).toMatchObject({ card: 'summary_large_image', title: 'T', images: [IMAGE_OG] })

		const a = metaPage({
			titre: 'A',
			description: 'D',
			chemin: '/blog/a',
			type: 'article',
			publie: '2026-11-05T00:00:00.000Z',
		})
		expect(a.openGraph).toMatchObject({ type: 'article', publishedTime: '2026-11-05T00:00:00.000Z' })

		const n = metaPage({ titre: 'N', description: 'D', chemin: '/admin/connexion', noindex: true })
		expect(n.alternates).toBeUndefined()
		expect(n.robots).toEqual({ index: false, follow: true })
	})

	it('extraits Markdown en texte brut, coupés sur un mot', () => {
		expect(texteBrut('Un **extrait** avec [un lien](https://x.fr)')).toBe('Un extrait avec un lien')
		const long = texteBrut('mot '.repeat(80))
		expect(long.length).toBeLessThanOrEqual(160)
		expect(long.endsWith('mot…')).toBe(true)
		expect(premiereImage('texte ![photo](/api/media/file/a.png) suite')).toBe('/api/media/file/a.png')
		expect(premiereImage('pas d’image')).toBeNull()
	})

	it('carte d’un restaurant : description et image de partage', () => {
		expect(descriptionRestaurant('Le Cormoran Bleu', 'Traditionnel et authentique', null)).toBe(
			'Le Cormoran Bleu — Traditionnel et authentique. Consultez la carte en ligne : plats, allergènes et régimes alimentaires, toujours à jour.'
		)
		// Description posée d'office à l'inscription : remplacée par le sous-titre, ou rien.
		expect(descriptionRestaurant('Chez Lou', 'La carte de Chez Lou', 'Bistrot')).toMatch(/^Chez Lou — Bistrot\./)
		expect(descriptionRestaurant('Chez Lou', 'La carte de Chez Lou', '')).toMatch(/^Chez Lou : consultez la carte/)
		expect(
			imageRestaurant({ home_background_images: [null, { url: '/f.jpg' }], home_image: { url: '/l.png' } }, 'X')
		).toEqual({ image: { url: '/f.jpg', alt: 'X : la carte' } })
		expect(imageRestaurant({ home_image: { url: '/l.png' } }, 'X')).toMatchObject({ carteTwitter: 'summary' })
		expect(imageRestaurant(null, 'X')).toEqual({ image: IMAGE_OG })
	})

	it('JSON-LD : Organization, WebSite, SoftwareApplication sans offre, BlogPosting', () => {
		const graphe = JSON.parse(jsonLdSur(grapheAccueil()))
		const types = graphe['@graph'].map((n: { '@type': string }) => n['@type'])
		expect(types).toEqual(['Organization', 'WebSite', 'SoftwareApplication'])
		const app = graphe['@graph'][2]
		expect(app).toMatchObject({
			applicationCategory: 'BusinessApplication',
			operatingSystem: 'Web',
		})
		expect(app.offers).toBeUndefined()
		expect(app.isAccessibleForFree).toBeUndefined()
		expect(graphe['@graph'][0].sameAs).not.toContain('https://github.com/For-Hives/formenu')

		const article = articleBlog({ titre: 'a</script><b>', description: 'd', slug: 's', date: '2026-11-05' })
		const json = jsonLdSur(article)
		expect(json).not.toContain('</script>')
		expect(JSON.parse(json)).toMatchObject({
			'@type': 'BlogPosting',
			headline: 'a</script><b>',
			datePublished: '2026-11-05T00:00:00.000Z',
			author: { '@type': 'Person', name: 'Andy Cinquin' },
			publisher: { '@type': 'Organization', name: 'ForMenu' },
		})
	})

	it("l'image de partage existe en 1200 × 630", async () => {
		const { width, height, format } = await sharp(path.resolve('public', IMAGE_OG.url.slice(1))).metadata()
		expect([width, height, format]).toEqual([1200, 630, 'png'])
	})
})

// ─── Serveur lancé ────────────────────────────────────────────────────────────────────────────────────────────────

const URL_TEST = process.env.FORMENU_TEST_URL

/** GET avec un en-tête Host choisi (fetch ne permet pas de le changer). */
function get(chemin: string, hote?: string): Promise<{ status: number; type: string; corps: Buffer }> {
	const u = new URL(chemin, URL_TEST)
	return new Promise((ok, ko) => {
		const req = request(
			{ hostname: u.hostname, port: u.port, path: u.pathname, headers: hote ? { host: hote } : {} },
			rep => {
				const morceaux: Buffer[] = []
				rep.on('data', b => morceaux.push(b))
				rep.on('end', () =>
					ok({
						status: rep.statusCode ?? 0,
						type: String(rep.headers['content-type'] ?? ''),
						corps: Buffer.concat(morceaux),
					})
				)
			}
		)
		req.on('error', ko)
		req.end()
	})
}

const meta = (html: string, cle: string) =>
	new RegExp(`<meta (?:property|name)="${cle}" content="([^"]*)"`).exec(html)?.[1]?.replace(/&#x27;/g, "'")

describe.skipIf(!URL_TEST)('balises <head> servies', () => {
	it('accueil : description sans « gratuit », Open Graph complet, image accessible, JSON-LD lisible', async () => {
		const { status, corps } = await get('/')
		expect(status).toBe(200)
		const html = corps.toString('utf8')
		expect(meta(html, 'description')).not.toMatch(/gratuit/i)
		for (const cle of ['og:title', 'og:description', 'og:url', 'og:site_name', 'og:locale', 'og:type', 'og:image:alt'])
			expect(meta(html, cle), cle).toBeTruthy()
		expect(meta(html, 'og:image:width')).toBe('1200')
		expect(meta(html, 'og:image:height')).toBe('630')
		expect(meta(html, 'twitter:card')).toBe('summary_large_image')

		const image = new URL(meta(html, 'og:image') as string)
		const img = await get(image.pathname)
		expect(img.status).toBe(200)
		expect(img.type).toBe('image/png')
		const { width, height } = await sharp(img.corps).metadata()
		expect([width, height]).toEqual([1200, 630])

		const blocs = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(m => JSON.parse(m[1]))
		expect(blocs.length).toBeGreaterThan(0)
		expect(blocs[0]['@graph'].map((n: { '@type': string }) => n['@type'])).toContain('SoftwareApplication')
	})

	it('liens d’icônes et manifeste', async () => {
		const html = (await get('/')).corps.toString('utf8')
		for (const lien of ['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest']) {
			expect(html).toContain(`href="${lien}"`)
			expect((await get(lien)).status, lien).toBe(200)
		}
		expect(meta(html, 'theme-color')).toBe('#ffffff')
	})

	it('accueil de la carte (hôte de la carte) : titre et Open Graph propres au domaine de la carte', async () => {
		const { status, corps } = await get('/', 'app.localhost')
		expect(status).toBe(200)
		const html = corps.toString('utf8')
		expect(html).toContain(`<title>${TITRE_CARTE}</title>`)
		expect(meta(html, 'og:image')).toMatch(/\/images\/og-formenu-v3\.png$/)
		expect(meta(html, 'og:url')).not.toMatch(/^https:\/\/formenu\.fr/)
	})
})
