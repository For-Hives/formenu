/** Page de démonstration publique (lot L9) : de la vitrine à la carte du restaurant de démo. */
import { expect, test } from '@playwright/test'

import { CARTE } from './aide'

test('vitrine → « Je veux une démo » → /demo → carte de démonstration', async ({ page }) => {
	await page.goto('/')
	await page.getByRole('link', { name: 'Je veux une démo' }).click()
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
	await expect(lien).toHaveAttribute('href', `${CARTE}/le-cormoran-bleu`)
	await lien.click()
	await page.waitForURL(`${CARTE}/le-cormoran-bleu`)
	await expect(page.getByRole('heading', { name: 'Le Cormoran Bleu' })).toBeVisible()
	await expect(page.getByRole('link', { name: 'Menu classique' })).toBeVisible()
})

test('héros de la vitrine : badge « Gratuit et open source » vers /open-source, sur bureau et sur téléphone', async ({
	page,
}) => {
	// Nom exact : les cartes de tarifs ont aussi des liens « Gratuit et open source (MIT) ». Sur téléphone, la ligne
	// « Licence MIT » du badge est masquée et sort du nom accessible.
	const nomBadge = /^Gratuit et open source(?: Licence MIT, code sur GitHub)?$/
	for (const largeur of [1440, 390]) {
		await page.setViewportSize({ width: largeur, height: largeur === 1440 ? 900 : 844 })
		await page.goto('/')
		const badge = page.getByRole('link', { name: nomBadge })
		await expect(badge).toBeVisible()
		await expect(badge).toHaveAttribute('href', '/open-source')
	}
	await page.getByRole('link', { name: nomBadge }).click()
	await page.waitForURL('**/open-source')
})

test("le programme d'apport d'affaires reste en ligne, hors navigation, marqué comme arrêté", async ({ page }) => {
	const r = await page.goto('/programme-dapport-daffaires')
	expect(r?.status()).toBe(200)
	await expect(page.getByRole('complementary', { name: 'Programme arrêté' })).toContainText(
		"Ce programme n'a plus cours"
	)
	await page.goto('/')
	await expect(page.locator('a[href="/programme-dapport-daffaires"]')).toHaveCount(0)
})
