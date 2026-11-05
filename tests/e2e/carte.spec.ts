/** Carte publique sur l'hôte de la carte (app.localhost, comme app.formenu.fr) : mêmes URL que les QR codes. */
import { expect, test } from '@playwright/test'

import { CARTE } from './aide'

const RESTO = `${CARTE}/le-cormoran-bleu`

test('accueil de la carte : le restaurant de démo est listé', async ({ page }) => {
	await page.goto(`${CARTE}/`)
	await expect(page.getByText('Le Cormoran Bleu').first()).toBeVisible()
})

test('carte du restaurant, catégorie imprimée en QR code, plat déplié, panier', async ({ page }) => {
	await page.goto(RESTO)
	await expect(page.getByRole('link', { name: 'Menu classique' })).toHaveAttribute('href', '/le-cormoran-bleu/10')
	// Mêmes numéros de catégorie que l'ancienne carte (QR codes imprimés).
	await page.goto(`${RESTO}/1`)
	await expect(page.getByText('Plateau du Mousse').first()).toBeVisible()
	await page.locator('button:has-text("Plateau du Mousse")').first().click()
	await expect(page.getByText(/langoustines/i).first()).toBeVisible()
	// Bouton « ajouter au panier » du plat déplié (sous un calque, -z-10 : clic par le DOM, comme les captures).
	await page
		.locator('button:has(div[style*="shopping_add.svg"])')
		.first()
		.evaluate(e => (e as HTMLButtonElement).click())
	await expect(page.locator('a[href="/le-cormoran-bleu/cart"]')).toContainText('1')
	await page.locator('a[href="/le-cormoran-bleu/cart"]').first().click()
	await page.waitForURL(`${RESTO}/cart`)
	await expect(page.getByText('Plateau du Mousse').first()).toBeVisible()
	// Le panier est gardé dans l'onglet (sessionStorage, par restaurant) : un rechargement ne le vide plus.
	await page.reload()
	await expect(page.getByRole('heading', { name: 'Les plats dans votre panier (1)' })).toBeVisible()
	await expect(page.getByText('Plateau du Mousse').first()).toBeVisible()
})

// Sans loading.tsx dans la carte, notFound() est rendu avant l'envoi de l'en-tête : vrai statut 404.
test('catégorie inconnue et restaurant inconnu : page « perdu », statut 404', async ({ page }) => {
	expect((await page.goto(`${RESTO}/999999`))?.status()).toBe(404)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
	expect((await page.goto(`${CARTE}/restaurant-qui-n-existe-pas`))?.status()).toBe(404)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
})
