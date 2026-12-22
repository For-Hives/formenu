/** /admin/ingredients : créer un ingrédient, le retrouver par la recherche, le supprimer (compte de test). */
import { expect, test } from '@playwright/test'

import { COMPTE_TEST, ipDeTest, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

test('un ingrédient créé se retrouve par la recherche, puis disparaît une fois supprimé', async ({ page }) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	const nom = `Ingrédient E2E ${Date.now().toString(36)}`
	const recherche = page.getByPlaceholder('Rechercher un ingrédient...')
	const rangee = page.getByRole('row').filter({ hasText: nom })

	await page.goto('/admin/ingredients')
	await page.getByRole('button', { name: "Ajout d'ingrédient" }).click()
	const modale = page.getByRole('dialog')
	await modale.getByPlaceholder("Nom de l'ingrédient...").fill(nom)
	await modale.getByRole('button', { name: 'Ajouter', exact: true }).click()
	await expect(modale).toBeHidden()

	// Relu depuis la base, pas seulement ajouté au tableau affiché.
	await recherche.fill(nom)
	await expect(rangee).toHaveCount(1)
	await page.reload()
	await recherche.fill(nom)
	await expect(rangee).toHaveCount(1)

	await rangee.getByTitle("Supprimer l'ingrédient").click()
	const confirmation = page.getByRole('dialog')
	await expect(confirmation.getByText('Êtes-vous sûr de vouloir supprimer cet ingrédient ?')).toBeVisible()
	await confirmation.getByRole('button', { name: 'Confirmer' }).click()
	await expect(rangee).toHaveCount(0)

	await page.reload()
	await recherche.fill(nom)
	await expect(page.getByText('Aucun ingrédient trouvé')).toBeVisible()
	await expect(rangee).toHaveCount(0)
})
