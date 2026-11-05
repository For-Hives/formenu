/**
 * Décisions du 03/11/2026 : lien « Créer un compte » sur la page de connexion ; l'accueil de la carte ne liste
 * que le restaurant de démo et les restaurants qui l'acceptent (onglet « Mon restaurant » du profil). Décision du
 * 05/11/2026 : un restaurant sans carte disponible aujourd'hui n'est pas listé.
 */
import { expect, type Page, test } from '@playwright/test'

import { action, adresseUnique, CARTE, fermerNotifications, ipDeTest, lienRecu, seConnecter } from './aide'

const MDP = 'Liste-Publique-E2e-2026'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

test('la page de connexion mène à l’inscription', async ({ page }) => {
	await page.goto('/admin/connexion')
	await expect(page.getByText('contactez un administrateur')).toHaveCount(0)
	await page.getByRole('link', { name: 'Créer un compte' }).click()
	await expect(page).toHaveURL(/\/admin\/inscription$/)
	await expect(page.getByRole('button', { name: 'Créer mon compte' })).toBeVisible()
})

async function listeDeLaCarte(page: Page) {
	await page.goto(`${CARTE}/`)
	// Le restaurant de démo est toujours listé.
	await expect(page.locator('a[href="/le-cormoran-bleu"]')).toBeVisible()
}

test('un restaurant en ligne n’apparaît dans la liste publique qu’avec son accord, et le retire', async ({ page }) => {
	const email = adresseUnique('liste')
	const nom = `Liste E2E ${Date.now().toString(36)}`
	const slug = nom.toLowerCase().replace(/[^a-z0-9]+/g, '-')

	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(nom)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()

	// En ligne, mais sans accord : ouvert à son adresse, absent de la liste.
	const carte = await page.context().newPage()
	await carte.goto(`${CARTE}/${slug}`)
	await expect(carte.getByRole('heading', { name: nom })).toBeVisible()
	await listeDeLaCarte(carte)
	await expect(carte.getByText(nom)).toHaveCount(0)

	await seConnecter(page, email, MDP)
	await page.goto('/admin/profil')
	await page.getByRole('tab', { name: 'Mon restaurant' }).click()
	const caseListe = page.getByRole('checkbox', { name: 'Faire apparaître mon restaurant dans la liste publique' })
	await expect(caseListe).not.toBeChecked()
	await expect(page.getByText(`app.formenu.fr/${slug}`)).toBeVisible()

	await caseListe.check()
	await action(page, () => page.getByRole('button', { name: 'Enregistrer les changements' }).click())
	await expect(page.getByText('Choix enregistré')).toBeVisible()
	await fermerNotifications(page)
	await page.reload()
	await page.getByRole('tab', { name: 'Mon restaurant' }).click()
	await expect(caseListe).toBeChecked()

	// Accord donné, mais aucune carte disponible (décision du 05/11/2026) : sa page serait vide, il reste absent.
	await listeDeLaCarte(carte)
	await expect(carte.getByText(nom)).toHaveCount(0)

	// Une carte créée puis activée : le restaurant apparaît dans la liste.
	await page.goto('/admin/cartes/nouvelle')
	await page.getByLabel('Titre de la carte').fill('Carte E2E')
	await page.getByLabel('Description de la carte').fill('Carte de la liste publique')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(/\/admin\/cartes\/\d+\/modifier$/, { timeout: 30_000 })
	await action(page, () => page.locator('main label:has(input[role="switch"])').first().click())

	await listeDeLaCarte(carte)
	await expect(carte.getByRole('link', { name: nom })).toBeVisible()
	await expect(carte.getByRole('link', { name: nom })).toHaveAttribute('href', `/${slug}`)

	// Accord retiré : la carte reste ouverte, le restaurant quitte la liste.
	await page.goto('/admin/profil')
	await page.getByRole('tab', { name: 'Mon restaurant' }).click()
	await expect(caseListe).toBeChecked()
	await caseListe.uncheck()
	await action(page, () => page.getByRole('button', { name: 'Enregistrer les changements' }).click())
	await expect(page.getByText('Choix enregistré')).toBeVisible()
	await listeDeLaCarte(carte)
	await expect(carte.getByText(nom)).toHaveCount(0)
	await carte.goto(`${CARTE}/${slug}`)
	await expect(carte.getByRole('heading', { name: nom })).toBeVisible()
	await carte.close()
})
