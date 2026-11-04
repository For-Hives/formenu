/** Carte publique sur l'hôte de la carte (app.localhost, comme app.formenu.fr) : mêmes URL que les QR codes. */
import { expect, test } from '@playwright/test'

import { CARTE } from './aide'

const RESTO = `${CARTE}/les-pieds-dans-l-eau`

test('accueil de la carte : le restaurant de démo est listé', async ({ page }) => {
	await page.goto(`${CARTE}/`)
	await expect(page.getByText("Les pieds dans l'eau").first()).toBeVisible()
})

test('carte du restaurant, catégorie imprimée en QR code, plat déplié, panier', async ({ page }) => {
	await page.goto(RESTO)
	await expect(page.getByRole('link', { name: 'Menu classique' })).toHaveAttribute('href', '/les-pieds-dans-l-eau/10')
	// Mêmes numéros de catégorie que l'ancienne carte (QR codes imprimés).
	await page.goto(`${RESTO}/1`)
	await expect(page.getByText('Plateau du Matelot').first()).toBeVisible()
	await page.locator('button:has-text("Plateau du Matelot")').first().click()
	await expect(page.getByText(/langoustines/i).first()).toBeVisible()
	// Bouton « ajouter au panier » du plat déplié (sous un calque, -z-10 : clic par le DOM, comme les captures).
	await page
		.locator('button:has(div[style*="shopping_add.svg"])')
		.first()
		.evaluate(e => (e as HTMLButtonElement).click())
	await expect(page.locator('a[href="/les-pieds-dans-l-eau/cart"]')).toContainText('1')
	// Le panier vit dans la page (store) : on y va par le lien de la barre, sans recharger.
	await page.locator('a[href="/les-pieds-dans-l-eau/cart"]').first().click()
	await page.waitForURL(`${RESTO}/cart`)
	await expect(page.getByText('Plateau du Matelot').first()).toBeVisible()
})

// La page est envoyée en flux (layout dynamique) : le statut HTTP est déjà parti quand notFound() est rendu.
test('catégorie inconnue et restaurant inconnu : page « perdu »', async ({ page }) => {
	await page.goto(`${RESTO}/999999`)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
	await page.goto(`${CARTE}/restaurant-qui-n-existe-pas`)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
})
