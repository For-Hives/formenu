/**
 * Toutes les pages, en bureau et en mobile : chacune répond avec le bon statut, affiche un contenu qui lui est propre,
 * sans erreur de console, sans exception et sans image cassée. Sur les pages publiques en mobile, rien ne dépasse en
 * largeur (signe simple d'une feuille de style cassée).
 *
 * But : arrêter une mise à jour de bibliothèque qui casse une page qu'aucun parcours n'ouvre. Les gestes eux-mêmes sont
 * testés dans les autres fichiers.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test'

import { CARTE, COMPTE_TEST, ipDeTest, seConnecter, surveillerErreurs } from './aide'

const TAILLES = [
	{ nom: 'bureau', viewport: { width: 1440, height: 900 } },
	{ nom: 'mobile', viewport: { width: 390, height: 844 } },
]

type PageAttendue = {
	adresse: string
	statut?: number
	/** Contenu propre à la page (jamais le seul titre du document, commun à presque tout l'admin). */
	contenu: (page: Page) => Locator
}

const titre = (nom: string | RegExp) => (page: Page) =>
	page.getByRole('heading', { name: nom, exact: typeof nom === 'string' })
const texte = (t: string) => (page: Page) => page.getByText(t)

/** Images affichées mais pas chargées. Chacune est amenée à l'écran : le chargement « lazy » part à ce moment-là. */
const imagesCassees = (page: Page) =>
	page.locator('img').evaluateAll(async (images: HTMLImageElement[]) => {
		const cassees = () => images.filter(i => i.checkVisibility() && (!i.complete || i.naturalWidth === 0))
		for (const image of cassees()) {
			image.scrollIntoView({ block: 'center', behavior: 'instant' })
			await new Promise(suite => requestAnimationFrame(() => requestAnimationFrame(suite)))
		}
		return cassees().map(i => i.currentSrc || i.src || i.alt)
	})

/** Ouvre la page dans un onglet neuf et renvoie ce qui ne va pas, adresse comprise. */
async function controler(
	contexte: BrowserContext,
	{ adresse, statut = 200, contenu }: PageAttendue,
	sansDebordement: boolean
): Promise<string[]> {
	const page = await contexte.newPage()
	const url = new URL(adresse, test.info().project.use.baseURL).href
	const problemes = surveillerErreurs(page, statut === 404 ? url : undefined)
	try {
		const reponse = await page.goto(url)
		if (reponse?.status() !== statut) problemes.push(`statut ${reponse?.status()} au lieu de ${statut}`)
		if (page.url() !== url) problemes.push(`renvoyée vers ${page.url()}`)
		await expect(contenu(page).first(), 'contenu propre à la page').toBeVisible()
		await page.waitForLoadState('networkidle')
		await expect.poll(() => imagesCassees(page), { message: 'images cassées' }).toEqual([])
		if (sansDebordement) {
			const [contenuPx, ecranPx] = await page.evaluate(() => [
				document.documentElement.scrollWidth,
				document.documentElement.clientWidth,
			])
			if (contenuPx > ecranPx) problemes.push(`déborde en largeur : ${contenuPx} px pour ${ecranPx} px`)
		}
	} catch (e) {
		problemes.push(e instanceof Error ? e.message : String(e))
	} finally {
		await page.close()
	}
	return problemes.map(p => `${adresse} : ${p}`)
}

/** Ouvre toutes les pages, puis échoue une seule fois avec la liste complète. */
async function controlerTout(contexte: BrowserContext, pages: PageAttendue[], sansDebordement = false) {
	const problemes: string[] = []
	for (const p of pages) problemes.push(...(await controler(contexte, p, sansDebordement)))
	expect(problemes).toEqual([])
}

const VITRINE: PageAttendue[] = [
	{ adresse: '/', contenu: titre(/Un menu\s+numérique/) },
	{ adresse: '/demo', contenu: titre('Essayez ForMenu') },
	{ adresse: '/blog', contenu: titre(/Le blog de ForMenu/) },
	{ adresse: '/mentions-legales', contenu: titre('Mentions légales') },
	{ adresse: '/open-source', contenu: titre(/open source/i) },
	{ adresse: '/programme-dapport-daffaires', contenu: titre(/programme d.apport d.affaires/) },
	{ adresse: '/page-inexistante-e2e', statut: 404, contenu: titre('404') },
]

const COMPTE: PageAttendue[] = [
	{ adresse: '/admin/connexion', contenu: titre('Connexion') },
	{ adresse: '/admin/inscription', contenu: titre('Créer mon compte') },
	{ adresse: '/admin/mot-de-passe-oublie', contenu: titre('Mot de passe oublié') },
	// Les trois pages d'arrivée des liens d'email, ouvertes sans jeton : chacune a son explication.
	{ adresse: '/admin/reinitialiser', contenu: texte('Ce lien est incomplet.') },
	{ adresse: '/admin/verification', contenu: texte('Ce lien de confirmation est invalide') },
	{ adresse: '/admin/confirmer-email', contenu: texte('Ce lien est invalide, a déjà servi ou a été remplacé') },
	{ adresse: '/cms/login', contenu: page => page.locator('#field-email') },
]

const PUBLIQUES_CARTE: PageAttendue[] = [
	{ adresse: `${CARTE}/`, contenu: page => page.locator('a[href="/le-cormoran-bleu"]') },
	{ adresse: `${CARTE}/le-cormoran-bleu`, contenu: titre('Le Cormoran Bleu') },
	{ adresse: `${CARTE}/le-cormoran-bleu/1`, contenu: titre('Plateau du Mousse') },
	{ adresse: `${CARTE}/le-cormoran-bleu/cart`, contenu: titre('Les plats dans votre panier (0)') },
	{ adresse: `${CARTE}/restaurant-inexistant-e2e`, statut: 404, contenu: titre('Vous êtes perdu ?') },
]

const ADMIN: PageAttendue[] = [
	{ adresse: '/admin', contenu: texte('Voir les cartes existantes') },
	{ adresse: '/admin/cartes', contenu: titre('Mes cartes') },
	{ adresse: '/admin/cartes/5', contenu: texte('Fiches complètes des plats') },
	{ adresse: '/admin/cartes/5/modifier', contenu: page => page.getByRole('tablist', { name: 'Réglages de la carte' }) },
	{ adresse: '/admin/cartes/nouvelle', contenu: titre("Création d'une carte") },
	{ adresse: '/admin/plats', contenu: titre('Mes plats') },
	{ adresse: '/admin/categories', contenu: titre('Mes catégories') },
	{ adresse: '/admin/ingredients', contenu: titre('Mes ingrédients') },
	{ adresse: '/admin/profil', contenu: titre('Modification de votre profil') },
	{ adresse: '/admin/tutoriel', contenu: titre('Apprenez ForMenu pas à pas') },
]

/** Titre de chaque article du seed, par slug (seed/demo/donnees.json). */
const ARTICLES = new Map(
	(
		JSON.parse(readFileSync(path.resolve('seed/demo/donnees.json'), 'utf8')) as {
			blogArticles: { slug: string; title: string }[]
		}
	).blogArticles.map(a => [`/blog/${a.slug}`, a.title])
)

for (const { nom, viewport } of TAILLES) {
	const mobile = nom === 'mobile'
	test.describe(`pages en ${nom}`, () => {
		test.use({ viewport, extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

		test('vitrine et blog', async ({ page, context }) => {
			await page.goto('/blog')
			const liens = await page
				.locator('a[href^="/blog/"]')
				.evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href') as string))])
			expect(liens.sort(), 'articles listés sur /blog').toEqual([...ARTICLES.keys()].sort())
			const articles = liens.map(l => ({ adresse: l, contenu: titre(ARTICLES.get(l) as string) }))
			await controlerTout(context, [...VITRINE, ...(mobile ? articles.slice(0, 1) : articles)], mobile)
		})

		test('connexion, compte et /cms sans session', async ({ context }) => {
			await controlerTout(context, COMPTE, mobile)
		})

		test('carte publique', async ({ context }) => {
			await controlerTout(context, PUBLIQUES_CARTE, mobile)
		})

		test('admin connecté', async ({ page, context }) => {
			await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
			await controlerTout(context, ADMIN)
		})
	})
}
