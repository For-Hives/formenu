/**
 * Admin des restaurateurs (04/11/2026) : logo du restaurant en haut à gauche, envoi d'image avec message
 * clair, interrupteurs d'un même plat qui ne se contredisent plus, image d'un plat jamais reprise par le
 * plat ouvert ensuite.
 */
import { expect, type Page, test } from '@playwright/test'

import { adresseUnique, COMPTE_TEST, fermerNotifications, ipDeTest, lienRecu, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const MDP = 'Admin-Logo-E2e-2026'

/** PNG 1×1 : un logo suffisant pour le test. */
const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
	'base64'
)

async function nouveauRestaurateur(page: Page) {
	const email = adresseUnique('logo')
	const nom = `Logo E2E ${Date.now().toString(36)}`
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(nom)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, MDP)
	return nom
}

test('logo du restaurant : ForMenu par défaut, puis le sien dans la navigation, sans recharger', async ({ page }) => {
	const nom = await nouveauRestaurateur(page)
	const logoNav = page.getByTestId('logo-nav').locator('img')
	await expect(logoNav).toHaveAttribute('alt', 'Logo ForMenu')

	await page.goto('/admin/profil')
	await page.getByRole('tab', { name: 'Mon restaurant' }).click()
	const zone = page.getByRole('tabpanel').getByTestId('zone-image').locator('input[type=file]')

	// Un format refusé : message clair, rien n'est envoyé.
	await zone.setInputFiles({ name: 'logo.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') })
	await expect(page.getByText('Format non accepté : envoyez une image PNG, JPG ou WEBP.')).toBeVisible()
	await fermerNotifications(page)

	await zone.setInputFiles({ name: 'logo-essai.png', mimeType: 'image/png', buffer: PNG })
	await expect(page.getByText('Logo enregistré')).toBeVisible()
	await expect(logoNav).toHaveAttribute('alt', `Logo de ${nom}`)
	await expect(logoNav).toHaveAttribute('src', /^\/api\/media\/file\/logo-essai/)
	// Servi par la même origine, avec le contrôle d'accès (restaurant pas encore listé).
	const src = (await logoNav.getAttribute('src')) as string
	expect((await page.request.get(src)).status()).toBe(200)
	await fermerNotifications(page)

	// Sur toutes les pages de l'admin.
	await page.goto('/admin/plats')
	await expect(logoNav).toHaveAttribute('alt', `Logo de ${nom}`)

	await page.goto('/admin/profil')
	await page.getByRole('tab', { name: 'Mon restaurant' }).click()
	// Le logo est aussi l'accueil de la carte publique : confirmation demandée avant de le retirer.
	page.once('dialog', dialogue => dialogue.accept())
	await page.getByRole('button', { name: 'Retirer le logo' }).click()
	await expect(page.getByText('Logo retiré')).toBeVisible()
	await expect(logoNav).toHaveAttribute('alt', 'Logo ForMenu')
})

test('un plat basculé dans sa rangée l’est aussi dans sa modale, et inversement', async ({ page }) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	// Carte du restaurant de démo (id gardé par le seed).
	await page.goto('/admin/cartes/5')
	// Repère stable de la rangée d'un plat (l'ancien sélecteur de classes ne suivait plus la mise en page).
	const rangee = page.locator('[data-tuto="fiche-plat"]').first()
	const interrupteur = rangee.locator('input[role="switch"]')
	await expect(interrupteur).toBeChecked()

	await rangee.locator('label:has(input[role="switch"])').click()
	await expect(page.getByText('Plat modifié avec succès')).toBeVisible()
	await expect(interrupteur).not.toBeChecked()
	await fermerNotifications(page)

	await rangee.getByRole('button', { name: /^Modifier le plat/ }).click()
	const modale = page.locator('[role="dialog"]')
	await expect(modale.getByText('Plat désactivé !')).toBeVisible()
	await expect(modale.locator('input[role="switch"]')).not.toBeChecked()

	await modale.locator('label:has(input[role="switch"])').click()
	await expect(modale.getByText('Plat activé !')).toBeVisible()
	await expect(interrupteur).toBeChecked()
	await fermerNotifications(page)
	await modale.getByRole('button', { name: 'Close', exact: true }).click()

	await page.reload()
	await expect(page.locator('[data-tuto="fiche-plat"]').first().locator('input[role="switch"]')).toBeChecked()
})

test('une image envoyée dans la modale d’un plat puis abandonnée ne passe pas au plat ouvert ensuite', async ({
	page,
}) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await page.goto('/admin/plats')
	const rangees = page.locator('tbody tr')
	const modale = page.getByRole('dialog')
	await expect(rangees.first()).toBeVisible()
	const idDe = async (i: number) => (await rangees.nth(i).locator('td').first().innerText()).trim()
	const imageDe = async (id: string) =>
		(await (await page.request.get(`/api/dishes/${id}?depth=0`)).json()).image ?? null

	// Plat B : le premier (après A) dont la catégorie est renseignée, pour pouvoir l'enregistrer tel quel.
	const ouvrir = async (i: number) => {
		await rangees.nth(i).getByTitle('Modifier le plat').click()
		await expect(modale).toBeVisible()
	}
	const fermer = async () => {
		await page.keyboard.press('Escape')
		await expect(modale).toBeHidden()
	}
	let indiceB = -1
	for (let i = 1; i < (await rangees.count()) && indiceB < 0; i++) {
		await ouvrir(i)
		const categorie = (await modale.locator('button[data-slot=trigger]').first().innerText()).trim()
		if (!categorie.startsWith('Catégorie du plat')) indiceB = i
		await fermer()
	}
	expect(indiceB).toBeGreaterThan(0)
	const idB = await idDe(indiceB)
	const imageAvant = await imageDe(idB)

	// Plat A : image envoyée, puis modale fermée par Échap sans enregistrer.
	await ouvrir(0)
	await modale
		.getByTestId('zone-image')
		.locator('input[type=file]')
		.setInputFiles({ name: 'image-du-plat-a.png', mimeType: 'image/png', buffer: PNG })
	await expect(page.getByText('Image envoyée avec succès')).toBeVisible()
	await expect(modale.getByTestId('zone-image').locator('img')).toHaveAttribute('src', /image-du-plat-a/)
	await fermerNotifications(page)
	await fermer()

	// Plat B : son image à lui (ou aucune), et l'enregistrer ne la change pas.
	await ouvrir(indiceB)
	const apercu = modale.getByTestId('zone-image').locator('img')
	if (await apercu.count()) await expect(apercu).not.toHaveAttribute('src', /image-du-plat-a/)
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	expect(await imageDe(idB)).toEqual(imageAvant)
})
