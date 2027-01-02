/**
 * /admin/categories : créer, modifier, supprimer une catégorie et lui lier des plats. Compte neuf : lier un plat le
 * retire de sa catégorie d'avant, ce qui changerait la carte de démo lue par les autres fichiers.
 */
import { expect, type Page, test } from '@playwright/test'

import { action, choisirDansListe, creer, inscrireRestaurateur, ipDeTest, lire, surveillerErreurs } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const rangee = (page: Page, nom: string) =>
	page.getByRole('row').filter({ has: page.getByRole('gridcell', { name: nom, exact: true }) })
/** Cellules d'une rangée : nom, ordre, niveau, nombre de plats, actions. */
const cellules = (page: Page, nom: string) => rangee(page, nom).getByRole('gridcell')
const modale = (page: Page) => page.getByRole('dialog')
const champ = (page: Page, nom: 'Nom' | 'Ordre' | 'Profondeur') =>
	modale(page).getByPlaceholder(`${nom} de la catégorie...`)
const liste = (page: Page, nom: 'Catégorie' | 'Menu') => modale(page).getByRole('button', { name: nom })

/** Ouvre la modale de modification d'une catégorie, page rechargée : ce qui s'affiche vient de la base. */
async function modifier(page: Page, nom: string) {
	await page.goto('/admin/categories')
	await rangee(page, nom).getByTitle('Modifier la catégorie').click()
	await expect(modale(page)).toBeVisible()
}

async function enregistrer(page: Page, bouton: 'Ajouter' | 'Modifier') {
	await action(page, () => modale(page).getByRole('button', { name: bouton, exact: true }).click())
	await expect(modale(page)).toBeHidden()
}

/** Id de la catégorie : la colonne N°, en-tête de la rangée. */
const idDe = async (page: Page, nom: string) => Number(await rangee(page, nom).getByRole('rowheader').innerText())

test('une catégorie se crée, se modifie et se supprime', async ({ page }) => {
	await inscrireRestaurateur(page, 'categories')
	const carte = await creer(page, 'menus', { title: 'Carte du soir' })
	const section = await creer(page, 'categories', { name: 'Section mère', order: 1, menu: carte.id })
	const voisine = await creer(page, 'categories', { name: 'Voisine', order: 1, parent: section.id, menu: carte.id })

	// Créer : nom, ordre, catégorie parente et carte.
	await page.goto('/admin/categories')
	await page.getByRole('button', { name: "Ajout d'une catégorie" }).click()
	await champ(page, 'Nom').fill('Fromages')
	await champ(page, 'Ordre').fill('7')
	await champ(page, 'Profondeur').fill('1')
	await choisirDansListe(page, liste(page, 'Catégorie'), 'Section mère')
	await choisirDansListe(page, liste(page, 'Menu'), 'Carte du soir')
	await enregistrer(page, 'Ajouter')
	await expect(rangee(page, 'Fromages')).toHaveCount(1)
	const id = await idDe(page, 'Fromages')
	// L'ordre demandé range la catégorie parmi ses voisines, que l'application renumérote ensuite 1, 2, 3…
	const creee = { id, name: 'Fromages', order: 2, depth: 1, parent: section.id, menu: carte.id }
	expect(await lire(page, 'categories', id)).toMatchObject(creee)

	// Modifier : la modale montre les valeurs enregistrées, et seules celles qu'on change changent.
	await modifier(page, 'Fromages')
	await expect(champ(page, 'Nom')).toHaveValue('Fromages')
	await expect(champ(page, 'Ordre')).toHaveValue('2')
	await expect(champ(page, 'Profondeur')).toHaveValue('1')
	await expect(liste(page, 'Catégorie')).toContainText('Section mère')
	await expect(liste(page, 'Menu')).toContainText('Carte du soir')
	await champ(page, 'Nom').fill('Fromages affinés')
	await champ(page, 'Ordre').fill('0')
	await enregistrer(page, 'Modifier')
	await expect(rangee(page, 'Fromages affinés')).toHaveCount(1)
	await expect(rangee(page, 'Fromages')).toHaveCount(0)
	expect(await lire(page, 'categories', id)).toMatchObject({ ...creee, name: 'Fromages affinés', order: 1 })
	expect(await lire(page, 'categories', voisine.id)).toMatchObject({ name: 'Voisine', order: 2 })

	// Supprimer : « Annuler » ne touche à rien, « Confirmer » supprime pour de bon.
	await page.reload()
	await expect(cellules(page, 'Fromages affinés')).toHaveText(['Fromages affinés', '1', 'Sous-section', '0', ''])
	const corbeille = rangee(page, 'Fromages affinés').getByTitle('Supprimer la catégorie')
	await corbeille.click()
	await expect(modale(page).getByText('Êtes-vous sûr de vouloir supprimer cette catégorie ?')).toBeVisible()
	await modale(page).getByRole('button', { name: 'Annuler' }).click()
	await expect(modale(page)).toBeHidden()
	expect(await lire(page, 'categories', id)).not.toBeNull()
	await corbeille.click()
	await action(page, () => modale(page).getByRole('button', { name: 'Confirmer' }).click())
	await expect(rangee(page, 'Fromages affinés')).toHaveCount(0)
	expect(await lire(page, 'categories', id)).toBeNull()
	await page.reload()
	await expect(rangee(page, 'Section mère')).toHaveCount(1)
	await expect(rangee(page, 'Fromages affinés')).toHaveCount(0)
})

test('une catégorie tout juste enregistrée se rouvre, à son vrai rang, sans recharger la page', async ({ page }) => {
	await inscrireRestaurateur(page, 'categories-rouvrir')
	const erreurs = surveillerErreurs(page)
	const carte = await creer(page, 'menus', { title: 'Carte du soir' })
	const section = await creer(page, 'categories', { name: 'Section mère', order: 1, menu: carte.id })
	await creer(page, 'categories', { name: 'Voisine', order: 1, parent: section.id, menu: carte.id })
	await creer(page, 'dishes', { name: 'Brie', price: 4 })
	const rouvrir = async (nom: string) => {
		await rangee(page, nom).getByTitle('Modifier la catégorie').click()
		await expect(modale(page)).toBeVisible()
		await expect(champ(page, 'Nom')).toHaveValue(nom)
	}

	// Une seule ouverture de la page pour tout le test.
	await page.goto('/admin/categories')
	await page.getByRole('button', { name: "Ajout d'une catégorie" }).click()
	await champ(page, 'Nom').fill('Fromages')
	await champ(page, 'Ordre').fill('7')
	await champ(page, 'Profondeur').fill('1')
	await choisirDansListe(page, liste(page, 'Catégorie'), 'Section mère')
	await choisirDansListe(page, liste(page, 'Menu'), 'Carte du soir')
	await modale(page).getByRole('button', { name: 'Modifier les plats' }).click()
	await modale(page).getByRole('checkbox', { name: 'Brie' }).check()
	await modale(page).getByRole('button', { name: 'Revenir en arrière' }).click()
	await enregistrer(page, 'Ajouter')
	// Ordre 7 demandé, deuxième de sa section : le tableau montre le rang enregistré et le plat coché.
	await expect(cellules(page, 'Fromages')).toHaveText(['Fromages', '2', 'Sous-section', '1', ''])

	// Créée à l'instant, avec sa parente, sa carte et son plat.
	await rouvrir('Fromages')
	await expect(champ(page, 'Ordre')).toHaveValue('2')
	await expect(liste(page, 'Catégorie')).toContainText('Section mère')
	await expect(liste(page, 'Menu')).toContainText('Carte du soir')
	await expect(modale(page).getByText('Brie')).toBeVisible()
	// Passée devant sa voisine, qui recule : les deux rangées changent.
	await champ(page, 'Ordre').fill('0')
	await enregistrer(page, 'Modifier')
	await expect(cellules(page, 'Fromages').nth(1)).toHaveText('1')
	await expect(cellules(page, 'Voisine').nth(1)).toHaveText('2')

	// Sans carte ni parente : se rouvre après sa création, puis après une modification.
	await page.getByRole('button', { name: "Ajout d'une catégorie" }).click()
	await champ(page, 'Nom').fill('Hors carte')
	await champ(page, 'Ordre').fill('3')
	await champ(page, 'Profondeur').fill('0')
	await enregistrer(page, 'Ajouter')
	// La recherche en cours reste en place quand la liste est relue.
	const recherche = page.getByPlaceholder('Rechercher une catégorie...')
	await recherche.fill('hors')
	await rouvrir('Hors carte')
	await expect(liste(page, 'Catégorie')).toContainText('Catégorie...')
	await expect(liste(page, 'Menu')).toContainText('Menu...')
	await champ(page, 'Nom').fill('Encore hors carte')
	await enregistrer(page, 'Modifier')
	await expect(recherche).toHaveValue('hors')
	await expect(rangee(page, 'Voisine')).toHaveCount(0)
	await rouvrir('Encore hors carte')
	await page.keyboard.press('Escape')
	await expect(modale(page)).toBeHidden()
	const id = await idDe(page, 'Encore hors carte')
	expect(await lire(page, 'categories', id)).toMatchObject({ parent: null, menu: null, depth: 0 })
	expect(erreurs).toEqual([])
})

test('une catégorie sans ordre, créée par l’API, s’ouvre et reçoit un rang', async ({ page }) => {
	await inscrireRestaurateur(page, 'categories-sans-ordre')
	const { id } = await creer(page, 'categories', { name: 'Sans ordre' })
	await modifier(page, 'Sans ordre')
	await expect(champ(page, 'Ordre')).toHaveValue('')
	await enregistrer(page, 'Modifier')
	await expect(cellules(page, 'Sans ordre').nth(1)).toHaveText('1')
	expect(await lire(page, 'categories', id)).toMatchObject({ order: 1 })
})

test('des plats se lient à une catégorie et s’en détachent', async ({ page }) => {
	await inscrireRestaurateur(page, 'categories-plats')
	const carte = await creer(page, 'menus', { title: 'Carte du midi' })
	const categorie = await creer(page, 'categories', { name: 'Desserts maison', order: 1, menu: carte.id })
	const tarte = await creer(page, 'dishes', { name: 'Tarte aux pommes', price: 7 })
	const mousse = await creer(page, 'dishes', { name: 'Mousse au chocolat', price: 6 })
	const sorbet = await creer(page, 'dishes', { name: 'Sorbet citron', price: 5 })
	const categorieDe = async (plat: { id: number }) => (await lire(page, 'dishes', plat.id))?.category ?? null
	const nombreDePlats = () => cellules(page, 'Desserts maison').nth(3)
	const cocher = async (...plats: string[]) => {
		await modale(page).getByRole('button', { name: 'Modifier les plats' }).click()
		for (const plat of plats) {
			await modale(page).getByRole('checkbox', { name: plat }).check()
		}
		await modale(page).getByRole('button', { name: 'Revenir en arrière' }).click()
	}

	// Deux plats cochés sur trois.
	await modifier(page, 'Desserts maison')
	await expect(modale(page).getByText("Aucun plat n'est sélectionné pour le moment.")).toBeVisible()
	await cocher('Tarte aux pommes', 'Mousse au chocolat')
	await enregistrer(page, 'Modifier')
	await expect(nombreDePlats()).toHaveText('2')
	expect(await Promise.all([tarte, mousse, sorbet].map(categorieDe))).toEqual([categorie.id, categorie.id, null])

	// Page rechargée : les deux plats sont là. L'un part par sa croix, le troisième arrive.
	await modifier(page, 'Desserts maison')
	await expect(modale(page).getByText('Mousse au chocolat')).toBeVisible()
	await modale(page).getByText('Tarte aux pommes').locator('..').getByRole('button').click()
	await expect(modale(page).getByText('Tarte aux pommes')).toHaveCount(0)
	await cocher('Sorbet citron')
	await enregistrer(page, 'Modifier')
	await expect(nombreDePlats()).toHaveText('2')
	expect(await Promise.all([tarte, mousse, sorbet].map(categorieDe))).toEqual([null, categorie.id, categorie.id])
})
