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

test('pages publiques de l’admin : logo ForMenu affiché sans session, aucune image cassée', async ({ page }) => {
	for (const chemin of ['connexion', 'inscription', 'mot-de-passe-oublie', 'reinitialiser', 'verification']) {
		await page.goto(`/admin/${chemin}`)
		await page.waitForLoadState('networkidle')
		await expect(page.getByAltText('Logo ForMenu').first()).toBeVisible()
		// Images affichées (les images masquées en « lazy », jamais chargées, ne comptent pas).
		const cassees = await page
			.locator('img')
			.evaluateAll((images: HTMLImageElement[]) =>
				images.filter(i => i.checkVisibility() && (!i.complete || i.naturalWidth === 0)).map(i => i.alt || i.src)
			)
		expect(cassees, chemin).toEqual([])
	}
	// Seul ce chemin exact est libre : le reste de l'admin demande toujours une session.
	expect((await page.request.get('/admin/menu_final.svg/x', { maxRedirects: 0 })).status()).toBe(307)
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
