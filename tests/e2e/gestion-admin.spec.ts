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

/**
 * Retarde de `ms` les envois d'images (Server Action en multipart) : la modale peut être fermée et rouverte sur un autre
 * plat avant la fin de l'envoi, comme sur une connexion mobile lente.
 */
async function envoisLents(page: Page, ms = 4_000) {
	await page.route('**/admin/**', async route => {
		const requete = route.request()
		if (requete.method() === 'POST' && (requete.headers()['content-type'] ?? '').includes('multipart/form-data'))
			await new Promise(fin => setTimeout(fin, ms))
		await route.continue()
	})
}

/** Nom du fichier enregistré du plat, sans extension (null sans image), lu par l'API. */
async function fichierDuPlat(page: Page, id: number | string) {
	const plat = await (await page.request.get(`/api/dishes/${id}?depth=1`)).json()
	const nom = (plat.image?.filename as string | undefined) ?? null
	return nom ? nom.replace(/\.[^.]+$/, '') : null
}

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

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
	// Carte du restaurant de démo (id gardé par le seed). Écran refait par le lot de l'éditeur : une rangée par plat,
	// interrupteur et bouton « Modifier » nommés d'après le plat.
	await page.goto('/admin/cartes/5')
	const modifier = page.getByRole('button', { name: /^Modifier le plat / }).first()
	await expect(modifier).toBeVisible()
	const nom = ((await modifier.getAttribute('aria-label')) ?? '').replace('Modifier le plat ', '')
	const interrupteur = page.getByRole('switch', { name: `Activer le plat ${nom}` })
	await expect(interrupteur).toBeChecked()
	// Activé : le rond est poussé à droite (il restait à 16 px, posé sur le mot « activé »).
	const margeDuRond = () =>
		page
			.locator('label')
			.filter({ has: interrupteur })
			.evaluate(l => {
				const rond = [...l.querySelectorAll('span')].find(s => s.className.includes('h-[20px]'))
				return rond ? getComputedStyle(rond).marginLeft : null
			})
	expect(await margeDuRond()).toBe('59px')

	await page.locator('label').filter({ has: interrupteur }).click()
	await expect(page.getByText('Plat modifié avec succès')).toBeVisible()
	await expect(interrupteur).not.toBeChecked()
	await fermerNotifications(page)

	await modifier.click()
	const modale = page.getByRole('dialog')
	await expect(modale.getByText('Plat désactivé !')).toBeVisible()
	const interrupteurModale = modale.getByRole('switch')
	await expect(interrupteurModale).not.toBeChecked()

	await modale.locator('label:has(input[role="switch"])').click()
	await expect(modale.getByText('Plat activé !')).toBeVisible()
	await fermerNotifications(page)
	await modale.getByRole('button', { name: 'Close', exact: true }).click()
	await expect(modale).toBeHidden()
	await expect(interrupteur).toBeChecked()

	await page.reload()
	await expect(page.getByRole('switch', { name: `Activer le plat ${nom}` })).toBeChecked()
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
	await expect(page.getByText(/^Image envoyée\. Cliquez sur « Enregistrer & fermer »/)).toBeVisible()
	await expect(modale.getByTestId('zone-image').locator('img')).toHaveAttribute('src', /image-du-plat-a/)
	await fermerNotifications(page)
	await fermer()

	// Plat B : son image à lui (ou aucune), et l'enregistrer ne la change pas.
	await ouvrir(indiceB)
	const apercu = modale.getByTestId('zone-image').locator('img')
	const fichierB = await fichierDuPlat(page, idB)
	if (fichierB) await expect(apercu).toHaveAttribute('src', new RegExp(echapper(fichierB)))
	else await expect(apercu).toHaveCount(0)
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	expect(await imageDe(idB)).toEqual(imageAvant)
})

test('/admin/plats : un envoi d’image lent ne passe pas au plat ouvert ensuite ; crayon accessible au clavier', async ({
	page,
}) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await page.goto('/admin/plats')
	const rangees = page.locator('tbody tr')
	const modale = page.getByRole('dialog')
	await expect(rangees.nth(3)).toBeVisible()
	const idDe = async (i: number) => (await rangees.nth(i).locator('td').first().innerText()).trim()
	const imageDe = async (id: string) =>
		(await (await page.request.get(`/api/dishes/${id}?depth=0`)).json()).image ?? null

	// Au clavier : la rangée est le point d'arrêt de Tab, les flèches mènent au crayon, Entrée ouvre le plat.
	const crayon = rangees.first().getByRole('button', { name: /^Modifier le plat / })
	await rangees.first().focus()
	for (let i = 0; i < 10; i++) {
		if (await crayon.evaluate(b => b === document.activeElement)) break
		await page.keyboard.press('ArrowRight')
	}
	await expect(crayon).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(modale).toBeVisible()
	await page.keyboard.press('Escape')
	await expect(modale).toBeHidden()

	const idD = await idDe(3)
	const imageD = await imageDe(idD)
	const fichierD = await fichierDuPlat(page, idD)
	await envoisLents(page)
	const envoiFini = page.waitForResponse(
		r => r.request().method() === 'POST' && (r.request().headers()['content-type'] ?? '').includes('multipart'),
		{ timeout: 30_000 }
	)
	await rangees.nth(0).getByTitle('Modifier le plat').click()
	await expect(modale).toBeVisible()
	await modale
		.getByTestId('zone-image')
		.locator('input[type=file]')
		.setInputFiles({ name: 'plats-lent.png', mimeType: 'image/png', buffer: PNG })
	await page.keyboard.press('Escape')
	await expect(modale).toBeHidden()
	await rangees.nth(3).getByTitle('Modifier le plat').click()
	await expect(modale).toBeVisible()
	await envoiFini
	await page.waitForTimeout(500)
	const apercu = modale.getByTestId('zone-image').locator('img')
	if (fichierD) await expect(apercu).toHaveAttribute('src', new RegExp(echapper(fichierD)))
	else await expect(apercu).toHaveCount(0)
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	expect(await imageDe(idD)).toEqual(imageD)
	await page.unrouteAll({ behavior: 'wait' })
})

test('« voir une carte » : l’image d’un plat ne passe pas au plat ouvert ensuite, et reste après enregistrement', async ({
	page,
}) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await page.goto('/admin/cartes/5')
	const modale = page.getByRole('dialog')
	const boutons = page.getByRole('button', { name: /^Modifier le plat / })
	await expect(boutons.first()).toBeVisible()
	const nomDe = async (i: number) =>
		((await boutons.nth(i).getAttribute('aria-label')) ?? '').replace('Modifier le plat ', '')
	const idDe = async (i: number) => {
		const nom = await nomDe(i)
		const r = await (
			await page.request.get(`/api/dishes?where[name][equals]=${encodeURIComponent(nom)}&depth=0`)
		).json()
		return r.docs[0].id as number
	}
	const imageDe = async (id: number) =>
		(await (await page.request.get(`/api/dishes/${id}?depth=0`)).json()).image ?? null
	const apercu = modale.getByTestId('zone-image').locator('img')
	/** L'aperçu de la modale montre l'image enregistrée du plat (lue par l'API), ou rien s'il n'en a pas. */
	const apercuEstCeluiDe = async (id: number) => {
		const fichier = await fichierDuPlat(page, id)
		if (fichier) await expect(apercu).toHaveAttribute('src', new RegExp(echapper(fichier)))
		else await expect(apercu).toHaveCount(0)
	}
	const ouvrir = async (i: number) => {
		await boutons.nth(i).click()
		await expect(modale).toBeVisible()
	}
	const fermer = async () => {
		await page.keyboard.press('Escape')
		await expect(modale).toBeHidden()
	}
	const deposer = (nom: string) =>
		modale
			.getByTestId('zone-image')
			.locator('input[type=file]')
			.setInputFiles({ name: nom, mimeType: 'image/png', buffer: PNG })
	const envoyer = async (nom: string) => {
		await deposer(nom)
		await expect(page.getByText(/^Image envoyée\. Cliquez sur « Enregistrer & fermer »/)).toBeVisible()
		await expect(apercu).toHaveAttribute('src', new RegExp(nom.replace('.png', '')))
		await fermerNotifications(page)
	}
	const [idA, idB, idC, idD] = [await idDe(0), await idDe(1), await idDe(2), await idDe(3)]
	const imageB = await imageDe(idB)

	// Plat A : image envoyée, puis modale fermée par Échap sans enregistrer.
	await ouvrir(0)
	await envoyer('carte-plat-a.png')
	await fermer()

	// Plat B : son image à lui, et l'enregistrer tel quel ne la change pas.
	await ouvrir(1)
	await apercuEstCeluiDe(idB)
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	expect(await imageDe(idB)).toEqual(imageB)

	// Plat B enregistré avec une nouvelle image : l'aperçu reste à la réouverture, et ne passe pas au plat C.
	await fermerNotifications(page)
	await ouvrir(1)
	await envoyer('carte-plat-b.png')
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	await fermerNotifications(page)
	await ouvrir(1)
	await expect(apercu).toHaveAttribute('src', /carte-plat-b/)
	await fermer()
	await ouvrir(2)
	await apercuEstCeluiDe(idC)
	await fermer()

	// Envoi lent : la modale du plat A est fermée pendant l'envoi, puis le plat D est ouvert. L'image arrive après :
	// elle ne doit ni s'afficher sur D, ni être enregistrée avec lui.
	const imageD = await imageDe(idD)
	await envoisLents(page)
	const envoiFini = page.waitForResponse(
		r => r.request().method() === 'POST' && (r.request().headers()['content-type'] ?? '').includes('multipart'),
		{ timeout: 30_000 }
	)
	await ouvrir(0)
	await deposer('carte-plat-lent.png')
	await fermer()
	await ouvrir(3)
	await envoiFini
	await page.waitForTimeout(500)
	await apercuEstCeluiDe(idD)
	await expect(apercu).not.toHaveAttribute('src', /carte-plat-lent/)
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale).toBeHidden()
	expect(await imageDe(idD)).toEqual(imageD)
	expect(await fichierDuPlat(page, idA)).not.toMatch(/carte-plat-lent/)
	await page.unrouteAll({ behavior: 'wait' })
})

test('modale d’un plat : fermer une notification d’un vrai clic ne ferme pas la modale', async ({ page }) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await page.goto('/admin/cartes/5')
	const modale = page.getByRole('dialog')
	await page
		.getByRole('button', { name: /^Modifier le plat / })
		.nth(1)
		.click()
	await expect(modale).toBeVisible()
	const nom = modale.getByRole('textbox').first()
	await nom.fill('Nom modifié, pas encore enregistré')
	await modale
		.getByTestId('zone-image')
		.locator('input[type=file]')
		.setInputFiles({ name: 'carte-toast.png', mimeType: 'image/png', buffer: PNG })
	await expect(page.getByText(/^Image envoyée\. Cliquez sur « Enregistrer & fermer »/)).toBeVisible()
	// Vrai clic de souris (pointerdown compris) sur la croix de la notification, hors de la modale pour HeroUI.
	await page.locator('.Toastify__close-button').first().click()
	await expect(page.locator('.Toastify__toast')).toHaveCount(0)
	await expect(modale).toBeVisible()
	await expect(nom).toHaveValue('Nom modifié, pas encore enregistré')
	await expect(modale.getByTestId('zone-image').locator('img')).toHaveAttribute('src', /carte-toast/)
	// Échap ferme toujours.
	await page.keyboard.press('Escape')
	await expect(modale).toBeHidden()
})

test('compte neuf : la modale d’un plat dit où créer une catégorie, et le prix vide est « requis »', async ({
	page,
}) => {
	await nouveauRestaurateur(page)
	await page.goto('/admin/cartes/nouvelle')
	await page.getByLabel('Titre de la carte').fill('Carte vide')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(u => /^\/admin\/cartes\/\d+/.test(u.pathname))
	const id = new URL(page.url()).pathname.split('/')[3]
	await page.goto(`/admin/cartes/${id}`)
	await page.getByRole('button', { name: 'Ajouter un plat' }).click()
	const modale = page.getByRole('dialog')
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(modale.getByText('Le prix du plat est requis.')).toBeVisible()
	const aide = modale.getByTestId('aucune-categorie')
	await expect(aide).toContainText("créez d'abord une section et une sous-section")
	await aide.getByRole('link').click()
	await page.waitForURL(`**/admin/cartes/${id}/modifier`)
})
