/** Page de démonstration publique (lot L9) : de la vitrine à la carte du restaurant de démo. */
import { expect, test } from '@playwright/test'

import { CARTE } from './aide'

test('vitrine → « Je veux une demo » → /demo → carte de démonstration', async ({ page }) => {
	await page.goto('/')
	await page.getByRole('link', { name: 'Je veux une demo' }).click()
	await page.waitForURL('**/demo')
	await expect(page.getByRole('heading', { name: 'Essayez ForMenu' })).toBeVisible()
	// Les quatre captures de l'admin sont chargées (largeur naturelle non nulle).
	const images = page.locator('figure img')
	await expect(images).toHaveCount(4)
	for (const img of await images.all()) {
		await img.scrollIntoViewIfNeeded()
		await expect.poll(() => img.evaluate(e => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
	}
	const inscription = page.getByRole('link', { name: 'Créer mon compte gratuitement' })
	await expect(inscription).toHaveAttribute('href', '/admin/inscription')
	const lien = page.getByRole('link', { name: 'Voir la carte de démonstration' })
	await expect(lien).toHaveAttribute('href', `${CARTE}/les-pieds-dans-l-eau`)
	await lien.click()
	await page.waitForURL(`${CARTE}/les-pieds-dans-l-eau`)
	await expect(page.getByRole('heading', { name: "Les pieds dans l'eau" })).toBeVisible()
	await expect(page.getByRole('link', { name: 'Menu classique' })).toBeVisible()
})

test("le programme d'apport d'affaires reste en ligne, hors navigation", async ({ page }) => {
	const r = await page.goto('/programme-dapport-daffaires')
	expect(r?.status()).toBe(200)
	await page.goto('/')
	await expect(page.locator('a[href="/programme-dapport-daffaires"]')).toHaveCount(0)
})
