/**
 * Tableaux de l'admin (catégories, ingrédients, plats) : tri, pages, nombre de lignes, croix de la recherche, crayon
 * et corbeille au clavier, focus rendu à la fermeture d'une fenêtre. Chaque tableau a sa propre copie du code : les
 * mêmes tests tournent sur les trois, avec 17 lignes créées dans un compte neuf (une page en montre 15).
 */
import { type Cookie, expect, type Locator, type Page, test } from '@playwright/test'

import { creer, inscrireRestaurateur, ipDeTest } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const TABLEAUX = [
	{
		adresse: '/admin/categories',
		collection: 'categories',
		element: 'la catégorie',
		recherche: 'Rechercher une catégorie...',
		vide: 'Aucune catégorie trouvée',
		ajout: "Ajout d'une catégorie",
	},
	{
		adresse: '/admin/ingredients',
		collection: 'ingredients',
		element: "l'ingrédient",
		recherche: 'Rechercher un ingrédient...',
		vide: 'Aucun ingrédient trouvé',
		ajout: "Ajout d'ingrédient",
	},
	{
		adresse: '/admin/plats',
		collection: 'dishes',
		element: 'le plat',
		recherche: 'Rechercher un plat...',
		vide: 'Aucun plat trouvé',
		ajout: "Ajout d'un plat",
	},
] as const

const LIGNES = 17
const PAR_PAGE = 15

/** Noms dans le désordre : l'ordre de création (colonne N°) n'est ni l'ordre alphabétique, ni son inverse. */
const NOMS = Array.from({ length: LIGNES }, (_, i) => `Ligne ${String(((i * 7) % LIGNES) + 1).padStart(2, '0')}`)

const rangees = (page: Page) =>
	page.getByRole('row').filter({ has: page.getByRole('gridcell', { name: /^Ligne \d+$/ }) })
const nomsAffiches = (page: Page) => page.getByRole('gridcell', { name: /^Ligne \d+$/ }).allInnerTexts()
const numerosAffiches = async (page: Page) =>
	(await rangees(page).evaluateAll(lignes => lignes.map(l => l.children[0]?.textContent ?? ''))).map(Number)
const pagination = (page: Page) => page.getByRole('navigation', { name: 'pagination navigation' })

/** Flèche droite depuis la rangée (point d'arrêt de Tab) jusqu'au bouton voulu. */
async function atteindreAuClavier(page: Page, nom: string) {
	const bouton = rangees(page).first().getByRole('button', { name: nom, exact: true })
	await expect(bouton).toHaveCount(1)
	await rangees(page).first().focus()
	for (let i = 0; i < 10; i++) {
		if (await bouton.evaluate(b => b === document.activeElement)) break
		await page.keyboard.press('ArrowRight')
	}
	await expect(bouton).toBeFocused()
	return bouton
}

let cookies: Cookie[] = []

test.beforeAll(async ({ browser }) => {
	const page = await browser.newPage()
	await inscrireRestaurateur(page, 'tableaux')
	for (const { collection } of TABLEAUX) for (const name of NOMS) await creer(page, collection, { name, order: 1 })
	cookies = await page.context().cookies()
	await page.close()
})

// Une seule connexion pour tout le fichier : elles sont limitées à 10 par minute.
test.beforeEach(({ context }) => context.addCookies(cookies))

for (const { adresse, element, recherche, vide, ajout } of TABLEAUX) {
	test.describe(adresse, () => {
		test.beforeEach(async ({ page }) => {
			await page.goto(adresse)
			await expect(rangees(page)).toHaveCount(PAR_PAGE)
		})

		test('le tri par nom et par numéro range toute la liste, pas seulement la page affichée', async ({ page }) => {
			const entete = (colonne: string) => page.getByRole('columnheader', { name: colonne, exact: true })
			const trier = async (colonne: string, sens: 'ascending' | 'descending') => {
				if ((await entete(colonne).getAttribute('aria-sort')) !== sens) await entete(colonne).click()
				if ((await entete(colonne).getAttribute('aria-sort')) !== sens) await entete(colonne).click()
				await expect(entete(colonne)).toHaveAttribute('aria-sort', sens)
			}
			/** Les deux pages, lues à la suite, puis retour à la première. */
			const verifier = async <T>(lire: (page: Page) => Promise<T[]>, attendu: T[]) => {
				await expect.poll(() => lire(page)).toEqual(attendu.slice(0, PAR_PAGE))
				await page.getByRole('button', { name: 'Suivant', exact: true }).click()
				await expect.poll(() => lire(page)).toEqual(attendu.slice(PAR_PAGE))
				await page.getByRole('button', { name: 'Précédent', exact: true }).click()
				await expect(rangees(page)).toHaveCount(PAR_PAGE)
			}
			const noms = [...NOMS].sort()
			await page.getByLabel('Éléments par page:').selectOption('30')
			await expect(rangees(page)).toHaveCount(LIGNES)
			const numeros = (await numerosAffiches(page)).sort((a, b) => a - b)
			await page.getByLabel('Éléments par page:').selectOption('15')
			await expect(rangees(page)).toHaveCount(PAR_PAGE)

			await trier('Nom', 'descending')
			await verifier(nomsAffiches, [...noms].reverse())
			await trier('Nom', 'ascending')
			await verifier(nomsAffiches, noms)
			await trier('N°', 'ascending')
			await verifier(numerosAffiches, numeros)
			await trier('N°', 'descending')
			await verifier(numerosAffiches, [...numeros].reverse())

			// Changer de tri depuis la deuxième page ramène au début de la liste.
			await page.getByRole('button', { name: 'Suivant', exact: true }).click()
			await expect(rangees(page)).toHaveCount(LIGNES - PAR_PAGE)
			await trier('Nom', 'ascending')
			await expect.poll(() => nomsAffiches(page)).toEqual(noms.slice(0, PAR_PAGE))
		})

		test('les numéros de page et les boutons « Précédent » et « Suivant » changent de page', async ({ page }) => {
			const premiere = (await nomsAffiches(page)).sort()
			const reste = NOMS.filter(nom => !premiere.includes(nom)).sort()
			expect(reste).toHaveLength(LIGNES - PAR_PAGE)
			const affiche = (noms: string[]) => expect.poll(async () => (await nomsAffiches(page)).sort()).toEqual(noms)

			await pagination(page).getByRole('button', { name: /\b2$/ }).click()
			await affiche(reste)
			await pagination(page).getByRole('button', { name: /\b1$/ }).click()
			await affiche(premiere)
			await page.getByRole('button', { name: 'Suivant', exact: true }).click()
			await affiche(reste)
			await page.getByRole('button', { name: 'Précédent', exact: true }).click()
			await affiche(premiere)
		})

		test('le nombre de lignes choisi s’applique, et ramène à la première page', async ({ page }) => {
			const nombre = page.getByLabel('Éléments par page:')
			await page.getByRole('button', { name: 'Suivant', exact: true }).click()
			await expect(rangees(page)).toHaveCount(LIGNES - PAR_PAGE)
			await nombre.selectOption('30')
			await expect(rangees(page)).toHaveCount(LIGNES)
			await expect(pagination(page).getByRole('button', { name: /\b2$/ })).toHaveCount(0)
			await nombre.selectOption('15')
			await expect(rangees(page)).toHaveCount(PAR_PAGE)
		})

		test('la croix vide la recherche et rend toutes les lignes', async ({ page }) => {
			const champ = page.getByPlaceholder(recherche)
			// Nom en minuscules : la recherche ne tient pas compte de la casse.
			await champ.fill('ligne 05')
			await expect.poll(() => nomsAffiches(page)).toEqual(['Ligne 05'])
			await champ.fill('introuvable')
			await expect(page.getByText(vide)).toBeVisible()
			await page.getByRole('button', { name: 'clear input' }).click()
			await expect(champ).toHaveValue('')
			await expect(rangees(page)).toHaveCount(PAR_PAGE)
		})

		test('le crayon et la corbeille s’atteignent et s’actionnent au clavier', async ({ page }) => {
			const nom = (await nomsAffiches(page))[0]
			const modale = page.getByRole('dialog')
			await atteindreAuClavier(page, `Modifier ${element} ${nom}`)
			await page.keyboard.press('Enter')
			await expect(modale.getByRole('textbox').first()).toHaveValue(nom)
			await page.keyboard.press('Escape')
			await expect(modale).toBeHidden()
			await atteindreAuClavier(page, `Supprimer ${element} ${nom}`)
			await page.keyboard.press('Enter')
			await expect(modale.getByText(/^Êtes-vous sûr de vouloir supprimer/)).toBeVisible()
			await modale.getByRole('button', { name: 'Annuler' }).click()
			await expect(modale).toBeHidden()
			await expect(rangees(page)).toHaveCount(PAR_PAGE)
		})

		test('une fenêtre fermée rend le focus au bouton qui l’a ouverte', async ({ page }) => {
			const modale = page.getByRole('dialog')
			const nom = (await nomsAffiches(page))[0]
			const ouvrirPuisFermer = async (bouton: Locator, fermer: () => Promise<void>) => {
				await expect(bouton).toBeFocused()
				await page.keyboard.press('Enter')
				await expect(modale).toBeVisible()
				// Le focus est bien entré dans la fenêtre : son retour veut dire quelque chose.
				await expect.poll(() => modale.evaluate(m => m.contains(document.activeElement))).toBe(true)
				await fermer()
				await expect(modale).toBeHidden()
				await expect(bouton).toBeFocused()
			}
			const echap = () => page.keyboard.press('Escape')
			const croix = () => modale.getByRole('button', { name: 'Close', exact: true }).click()
			const annuler = () => modale.getByRole('button', { name: 'Annuler', exact: true }).click()

			const boutonAjout = page.getByRole('button', { name: ajout })
			await boutonAjout.focus()
			await ouvrirPuisFermer(boutonAjout, echap)
			await ouvrirPuisFermer(await atteindreAuClavier(page, `Modifier ${element} ${nom}`), croix)
			await ouvrirPuisFermer(await atteindreAuClavier(page, `Supprimer ${element} ${nom}`), annuler)
		})
	})
}
