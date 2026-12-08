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

// Issue #34 : sous les plats, continuer à faire défiler ouvre la catégorie suivante, mais pas l'élan qui amène en bas.
test('en bas des plats, continuer à faire défiler passe à la catégorie suivante', async ({ page }) => {
	await page.goto(`${RESTO}/1`)
	const jauge = page.getByTestId('defiler-vers-suivant')
	await expect(jauge).toContainText('« Entrées »')
	await page.mouse.move(400, 400)
	const enBas = () =>
		page.evaluate(() => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4)

	// Descente d'un seul élan, molette sans pause : arrivé en bas, la suite de l'élan ne compte pas.
	for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 200)
	await expect.poll(enBas).toBe(true)
	await page.waitForTimeout(1_000)
	await expect(page).toHaveURL(`${RESTO}/1`)
	await expect(jauge).toHaveAttribute('data-progres', '0')

	// Nouveau geste après une pause : la jauge se remplit, remonter la vide.
	await page.mouse.wheel(0, 100)
	await expect(jauge).not.toHaveAttribute('data-progres', '0')
	await page.mouse.wheel(0, -100)
	await expect(jauge).toHaveAttribute('data-progres', '0')
	await page.mouse.wheel(0, 200)
	await expect.poll(enBas).toBe(true)

	// Arrêt en cours de route : la jauge se vide d'elle-même.
	await page.waitForTimeout(400)
	await page.mouse.wheel(0, 100)
	await expect(jauge).not.toHaveAttribute('data-progres', '0')
	await expect(jauge).toHaveAttribute('data-progres', '0', { timeout: 3_000 })
	await expect(page).toHaveURL(`${RESTO}/1`)

	// Trois crans à la suite : catégorie suivante.
	await page.waitForTimeout(400)
	for (let i = 0; i < 3; i++) {
		await page.mouse.wheel(0, 120)
		await page.waitForTimeout(80)
	}
	await page.waitForURL(`${RESTO}/2`)
	await expect(page.getByTestId('defiler-vers-suivant')).toContainText('« Plats »')
})

// Sans loading.tsx dans la carte, notFound() est rendu avant l'envoi de l'en-tête : vrai statut 404.
test('catégorie inconnue et restaurant inconnu : page « perdu », statut 404', async ({ page }) => {
	expect((await page.goto(`${RESTO}/999999`))?.status()).toBe(404)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
	expect((await page.goto(`${CARTE}/restaurant-qui-n-existe-pas`))?.status()).toBe(404)
	await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
})
