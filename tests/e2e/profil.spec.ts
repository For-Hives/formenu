/**
 * Page /admin/profil (05/11/2026). Depuis zod 4, la page entière plantait au chargement (« Oups ! Une erreur est
 * survenue ») : un `.required()` visait des clés absentes du schéma du mot de passe. Ce fichier verrouille aussi les
 * défauts trouvés ensuite : champs du mot de passe vidés avant la réponse, validations manquantes, autres sessions,
 * email déjà pris, message de photo invisible, libellés des champs.
 *
 * Compte neuf à chaque test : le compte de test partagé (COMPTE_TEST) ne doit changer ni de mot de passe ni d'email.
 */
import { expect, type Page, test } from '@playwright/test'

import { adresseUnique, COMPTE_TEST, fermerNotifications, ipDeTest, lienRecu, seConnecter } from './aide'

const IP = ipDeTest()
test.use({ extraHTTPHeaders: { 'x-real-ip': IP } })

const MDP = 'Profil-E2e-2026'
const NOUVEAU_MDP = 'Profil-Nouveau-2026'

const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
	'base64'
)

async function nouveauRestaurateur(page: Page) {
	const email = adresseUnique('profil')
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(`Profil E2E ${Date.now().toString(36)}`)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, MDP)
	return email
}

async function ouvrirProfil(page: Page) {
	await page.goto('/admin/profil')
	await expect(page.getByRole('heading', { name: 'Modification de votre profil' })).toBeVisible()
	await expect(page.getByText('Oups')).toHaveCount(0)
}

/** Opacité réellement vue : produit des opacités de l'élément et de ses parents. */
const opaciteVue = (page: Page, texte: string | RegExp) =>
	page.getByText(texte).evaluate(el => {
		let o = 1
		for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity)
		return o
	})

test('mot de passe : la page s’ouvre, les erreurs s’affichent, les champs restent remplis après un refus', async ({
	page,
	browser,
	baseURL,
}) => {
	const erreursPage: string[] = []
	page.on('pageerror', e => erreursPage.push(e.message))
	const email = await nouveauRestaurateur(page)

	// Seconde session du même compte, ouverte ailleurs : fermée par le changement de mot de passe.
	const ailleurs = await browser.newContext({ baseURL, extraHTTPHeaders: { 'x-real-ip': IP } })
	const autre = await ailleurs.newPage()
	await seConnecter(autre, email, MDP)

	await ouvrirProfil(page)
	await page.getByRole('tab', { name: 'Mot de passe' }).click()
	const ancien = page.getByLabel('Quel est votre ancien mot de passe ?')
	const nouveau = page.getByLabel('Nouveau mot de passe ?')
	const confirmation = page.getByLabel('Confirmation de votre nouveau mot de passe')
	const bouton = page.getByRole('button', { name: 'Changer mon mot de passe' })

	// Formulaire vide : les trois champs sont signalés, l'ancien mot de passe compris (chaîne vide).
	await bouton.click()
	await expect(page.getByText('L’ancien mot de passe est requis')).toBeVisible()
	await expect(ancien).toHaveAttribute('aria-invalid', 'true')
	// Même message que le serveur : pas de caractère spécial exigé.
	await expect(page.getByText(/au moins 8 caractères/)).toHaveText(
		'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre'
	)

	// Confirmation différente : signalée avant tout envoi.
	await ancien.fill(MDP)
	await nouveau.fill(NOUVEAU_MDP)
	await confirmation.fill(`${NOUVEAU_MDP}x`)
	await bouton.click()
	await expect(page.getByText('La confirmation ne correspond pas au nouveau mot de passe')).toBeVisible()

	// Ancien mot de passe faux : refus du serveur, bouton occupé pendant l'envoi, champs gardés.
	await page.route('**/admin/**', async route => {
		if (route.request().method() === 'POST') await new Promise(fin => setTimeout(fin, 1_500))
		await route.continue()
	})
	await ancien.fill('Mauvais-2026')
	await confirmation.fill(NOUVEAU_MDP)
	await bouton.click()
	await expect(page.getByRole('button', { name: 'Modification…' })).toBeDisabled()
	await expect(page.getByText('L’ancien mot de passe est incorrect.')).toBeVisible()
	await expect(ancien).toHaveValue('Mauvais-2026')
	await expect(nouveau).toHaveValue(NOUVEAU_MDP)
	await expect(confirmation).toHaveValue(NOUVEAU_MDP)
	await page.unrouteAll({ behavior: 'wait' })
	await fermerNotifications(page)

	// Bon mot de passe : changé, champs vidés, cette session reste ouverte, l'autre est fermée.
	await ancien.fill(MDP)
	await bouton.click()
	await expect(page.getByText('Mot de passe modifié avec succès')).toBeVisible()
	await expect(ancien).toHaveValue('')
	await expect(nouveau).toHaveValue('')
	await ouvrirProfil(page)
	await autre.goto('/admin/profil')
	await autre.waitForURL(u => u.pathname === '/admin/connexion')
	await ailleurs.close()

	await page.context().clearCookies()
	await seConnecter(page, email, NOUVEAU_MDP)
	expect(erreursPage).toEqual([])
})

test('configuration générale : libellés, photo annoncée, email déjà utilisé', async ({ page }) => {
	const email = await nouveauRestaurateur(page)
	await ouvrirProfil(page)

	// Chaque champ a un nom accessible (les questions étaient de simples <span>).
	await expect(page.getByRole('textbox', { name: 'Nom', exact: true })).toBeVisible()
	await expect(page.getByRole('textbox', { name: 'Prénom' })).toBeVisible()
	await expect(page.getByLabel('Quelle est votre adresse email ?')).toHaveValue(email)
	await expect(page.getByLabel('Quel est votre numéro de téléphone ?')).toBeVisible()

	// Photo choisie : le message est vraiment visible (il était à l'opacité 0, dans le calque de la zone).
	await page
		.getByTestId('zone-image')
		.locator('input[type=file]')
		.setInputFiles({ name: 'photo-profil.png', mimeType: 'image/png', buffer: PNG })
	const pret = /^Nouvelle photo prête/
	await expect(page.getByText(pret)).toBeVisible()
	expect(await opaciteVue(page, pret)).toBe(1)

	// Email d'un autre compte : message sur l'email, et non « Certaines valeurs sont invalides ».
	await page.getByLabel('Quelle est votre adresse email ?').fill(COMPTE_TEST.email)
	await page.getByRole('button', { name: 'Enregistrer les changements' }).click()
	await expect(page.getByText('Cette adresse email ne peut pas être utilisée : choisissez-en une autre.')).toBeVisible()
	await fermerNotifications(page)

	// Son adresse remise : la photo et le nom sont enregistrés.
	await page.getByLabel('Quelle est votre adresse email ?').fill(email)
	await page.getByRole('textbox', { name: 'Prénom' }).fill('Profil')
	await page.getByRole('button', { name: 'Enregistrer les changements' }).click()
	await expect(page.getByText('Profil modifié avec succès')).toBeVisible()
	await page.reload()
	await expect(page.getByRole('textbox', { name: 'Prénom' })).toHaveValue('Profil')
	await expect(page.getByTestId('zone-image').locator('img')).toHaveAttribute('src', /photo-profil/)
	await expect(page.getByText("Cliquez sur l'image ou déposez-en une autre pour la remplacer.")).toBeVisible()
})
