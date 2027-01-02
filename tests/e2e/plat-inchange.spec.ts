/**
 * Un plat existant ouvert puis enregistré garde sa catégorie, son type et tout le reste, et un changement de l'un ou
 * de l'autre est bien enregistré : depuis le tableau des plats
 * et depuis la fiche du plat sur sa carte (deux modales, les mêmes champs).
 */
import { expect, test } from '@playwright/test'

import { choisirDansListe, creer, inscrireRestaurateur, ipDeTest, lire } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

for (const { ecran, adresse } of [
	{ ecran: 'le tableau des plats', adresse: () => '/admin/plats' },
	{ ecran: 'sa carte', adresse: (carte: number) => `/admin/cartes/${carte}` },
]) {
	test(`un plat enregistré depuis ${ecran} garde sa catégorie et son type`, async ({ page }) => {
		await inscrireRestaurateur(page, 'plat-inchange')
		const types = (await (await page.request.get('/api/type-dishes?limit=100&depth=0')).json()).docs as {
			id: number
			name: string
		}[]
		const typeNomme = (nom: string) => (types.find(t => t.name === nom) as { id: number }).id
		const carte = await creer(page, 'menus', { title: 'Carte du plat' })
		const section = await creer(page, 'categories', { name: 'Section du plat', order: 1, menu: carte.id })
		const rangement = { order: 1, menu: carte.id, parent: section.id }
		// Une catégorie avant et une après : ni la première ni la dernière de la liste ne doivent être prises à sa place.
		await creer(page, 'categories', { name: 'Avant', ...rangement })
		const categorie = await creer(page, 'categories', { name: 'Grillades', ...rangement })
		const autre = await creer(page, 'categories', { name: 'Après', ...rangement })
		const ingredient = await creer(page, 'ingredients', { name: 'Poivre' })
		const { id } = await creer(page, 'dishes', {
			name: 'Entrecôte du test',
			description: 'Grillée, sauce au poivre',
			price: 21,
			category: categorie.id,
			typeDish: typeNomme('viande'),
			ingredients: [ingredient.id],
			allergens: { milk: true },
		})
		const avant = await lire(page, 'dishes', id)
		expect(avant).toMatchObject({ category: categorie.id, typeDish: typeNomme('viande'), price: 21 })

		const modale = page.getByRole('dialog')
		const categorieDuPlat = modale.getByRole('button', { name: /Catégorie du plat/ })
		const typeDuPlat = modale.getByRole('button', { name: /Type du plat/ })
		const ouvrir = async () => {
			await page.getByRole('button', { name: 'Modifier le plat Entrecôte du test' }).click()
			await expect(categorieDuPlat).toContainText('Grillades')
			await expect(typeDuPlat).toContainText('viande')
		}
		const enregistrer = async () => {
			await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
			await expect(modale).toBeHidden()
			return lire(page, 'dishes', id)
		}

		// Sans rien toucher : enregistré pour de bon (date de modification), à l'identique.
		await page.goto(adresse(carte.id))
		await ouvrir()
		const apres = await enregistrer()
		expect(apres?.updatedAt).not.toBe(avant?.updatedAt)
		expect(apres).toEqual({ ...avant, updatedAt: apres?.updatedAt })

		// Rouvert sans recharger la page, catégorie et type toujours là. Un champ changé : lui seul change.
		await ouvrir()
		await modale.getByPlaceholder('Prix du plat...').fill('23.5')
		const modifie = await enregistrer()
		expect(modifie).toEqual({ ...avant, price: 23.5, updatedAt: modifie?.updatedAt })

		// Catégorie et type choisis dans les listes : enregistrés tous les deux.
		await ouvrir()
		await choisirDansListe(page, categorieDuPlat, 'Après')
		await choisirDansListe(page, typeDuPlat, 'dessert')
		expect(await enregistrer()).toMatchObject({ category: autre.id, typeDish: typeNomme('dessert'), price: 23.5 })
	})
}
