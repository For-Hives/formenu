/** Connexion, protection de /admin, déconnexion (compte de test au nom fictif). */
import { expect, test } from '@playwright/test'

import { COMPTE_TEST, ipDeTest, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

test('/admin sans session renvoie vers la connexion ; anciennes URL redirigées', async ({ page }) => {
	await page.goto('/admin/plats')
	await expect(page).toHaveURL(/\/admin\/connexion$/)
	await page.goto('/auth/signin')
	await expect(page).toHaveURL(/\/admin\/connexion$/)
})

test('mauvais mot de passe refusé, bon mot de passe accepté, déconnexion', async ({ page }) => {
	await page.goto('/admin/connexion')
	await page.locator('#email').fill(COMPTE_TEST.email)
	await page.locator('#password').fill('Mauvais-Mdp-2026')
	await page.getByRole('button', { name: 'Se connecter' }).click()
	await expect(page.getByText("Ce n'est pas le bon email ou mot de passe ! Réessayez !")).toBeVisible()
	await expect(page).toHaveURL(/\/admin\/connexion$/)

	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await expect(page.getByText('MARTIN Camille')).toBeVisible()
	// Aucun jeton lisible par le JavaScript de la page : le cookie de session est HTTP-only.
	expect(await page.evaluate(() => document.cookie)).not.toContain('payload-token')
	await page.goto('/admin/connexion')
	await expect(page.getByText('Vous êtes déjà connecté')).toBeVisible()

	await page.getByRole('button', { name: 'Se déconnecter' }).click()
	await page.waitForURL(/\/admin\/connexion$/)
	await page.goto('/admin/plats')
	await expect(page).toHaveURL(/\/admin\/connexion$/)
})

test('routes REST de Payload pour les emails de compte fermées', async ({ request }) => {
	for (const chemin of [
		'/api/users/forgot-password',
		'/api/users/reset-password',
		'/api/users/verify/abc',
		'/api/users/first-register',
	]) {
		const r = await request.post(chemin, { data: { email: COMPTE_TEST.email } })
		expect(r.status(), chemin).toBe(404)
	}
	expect((await request.get('/cms/create-first-user')).status()).toBe(404)
})
