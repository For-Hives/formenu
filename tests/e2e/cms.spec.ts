/**
 * /cms (interface de Payload, super-admin) : connexion, listes, ouverture et enregistrement d'une fiche. Cette
 * interface est rendue dans le navigateur et Payload se met à jour seul : rien d'autre ne l'ouvre en entier.
 * Super-admin jetable créé par scripts/e2e/compte-test.ts.
 */
import { expect, test } from '@playwright/test'

import { COMPTE_SUPERADMIN, ipDeTest, surveillerErreurs } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

test('/cms : connexion, liste des restaurants, fiche modifiée et relue, liste des médias', async ({ page }) => {
	const erreurs = surveillerErreurs(page)

	await page.goto('/cms/login')
	await page.locator('#field-email').fill(COMPTE_SUPERADMIN.email)
	await page.locator('#field-password').fill(COMPTE_SUPERADMIN.password)
	await page.locator('form button[type="submit"]').click()
	await page.waitForURL(u => u.pathname === '/cms')

	await page.goto('/cms/collections/companies')
	await expect(page.getByRole('cell', { name: 'Le Cormoran Bleu' }).first()).toBeVisible()

	await page.goto('/cms/collections/companies/1')
	await expect(page.locator('#field-name')).toHaveValue('Le Cormoran Bleu')

	// « Pays » n'est affiché nulle part (ni carte, ni admin). Valeur unique : un second essai a toujours un changement à
	// enregistrer. La valeur du seed est remise ensuite par le même formulaire.
	const pays = page.locator('#field-country')
	for (const valeur of [`France ${Date.now().toString(36)}`, 'France']) {
		await pays.fill(valeur)
		const enregistrement = page.waitForResponse(
			r => r.request().method() !== 'GET' && new URL(r.url()).pathname === '/api/companies/1'
		)
		await page.locator('#action-save').click()
		expect((await enregistrement).status()).toBe(200)
		await page.reload()
		await expect(pays).toHaveValue(valeur)
	}

	await page.goto('/cms/collections/media')
	await expect(page.locator('table tbody tr').first()).toBeVisible()
	await page.waitForLoadState('networkidle')
	expect(erreurs).toEqual([])
})
