/**
 * Tutoriel de l'admin (04/11/2026) : navigation commune (menu du téléphone), invitation, visite guidée qui passe
 * d'une page à l'autre, reprend après un rechargement, et ne bloque jamais (restaurant sans carte).
 */
import { expect, type Page, test } from '@playwright/test'

import { adresseUnique, COMPTE_TEST, ipDeTest, lienRecu, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const bulle = (page: Page) => page.locator('[data-tuto-bulle]')

/** Attend l'étape affichée (posée, plus en attente) et rend son repère « chapitre:index ». */
async function etapeAffichee(page: Page, etape: string) {
	await expect(bulle(page)).toHaveAttribute('data-etape', etape, { timeout: 60_000 })
	await expect(bulle(page)).not.toHaveAttribute('data-cible', 'attente', { timeout: 60_000 })
	await expect(bulle(page)).toBeInViewport({ ratio: 1 })
}

test('visite multi-pages : invitation, étape à faire, rechargement, chapitre coché', async ({ page }) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)

	// Invitation discrète sur le tableau de bord ; fermée, elle ne revient pas.
	const invitation = page.getByTestId('invitation-tutoriel')
	await expect(invitation).toBeVisible()
	await invitation.getByRole('button', { name: "Fermer l'invitation au tutoriel" }).click()
	await expect(invitation).toHaveCount(0)
	await page.reload()
	await expect(page.getByRole('link', { name: 'Tableau de bord' })).toBeVisible()
	await expect(invitation).toHaveCount(0)

	await page.getByRole('link', { name: 'Tutoriel' }).click()
	await expect(page).toHaveURL(/\/admin\/tutoriel$/)
	await expect(page.getByTestId('progression-tutoriel')).toHaveText('0 chapitre sur 10')

	await page.getByRole('button', { name: 'Lancer le chapitre « Créer une carte »' }).click()
	await expect(page).toHaveURL(/\/admin\/cartes$/)
	await etapeAffichee(page, 'creer-carte:0')
	await expect(bulle(page)).toHaveAttribute('role', 'dialog')
	await expect(bulle(page).getByRole('heading', { name: 'Mes cartes' })).toBeVisible()
	await expect(bulle(page).getByText('Étape 1 sur 11', { exact: true })).toBeVisible()
	await expect(bulle(page).getByRole('button', { name: 'Suivant' })).toBeFocused()

	// Flèche → : étape suivante, à faire soi-même (le lien reste cliquable, il fait avancer la visite).
	await page.keyboard.press('ArrowRight')
	await etapeAffichee(page, 'creer-carte:1')
	await expect(bulle(page).getByText('À vous :')).toBeVisible()
	await page.locator('[data-tuto="cartes-nouvelle"]').click()
	await expect(page).toHaveURL(/\/admin\/cartes\/nouvelle$/)
	await etapeAffichee(page, 'creer-carte:2')
	await expect(bulle(page).getByRole('heading', { name: 'Le titre' })).toBeVisible()

	// Rechargement : la visite reprend à la même étape.
	await page.reload()
	await etapeAffichee(page, 'creer-carte:2')

	// Flèche ← : retour à l'étape précédente, sur la page d'avant.
	await page.keyboard.press('ArrowLeft')
	await expect(page).toHaveURL(/\/admin\/cartes$/)
	await etapeAffichee(page, 'creer-carte:1')

	// Jusqu'au bout : la visite repasse par le formulaire puis la liste, et rien n'est créé.
	for (let i = 1; i < 10; i++) {
		await bulle(page).getByRole('button', { name: 'Suivant' }).click()
		await etapeAffichee(page, `creer-carte:${i + 1}`)
		await expect(bulle(page)).toHaveAttribute('data-cible', 'trouvee')
	}
	await bulle(page).getByRole('button', { name: 'Terminer le chapitre' }).click()
	await expect(page).toHaveURL(/\/admin\/tutoriel$/)
	await expect(bulle(page)).toHaveCount(0)
	await expect(page.locator('[data-chapitre="creer-carte"]')).toHaveAttribute('data-termine', 'oui')
	await expect(page.getByTestId('progression-tutoriel')).toHaveText('1 chapitre sur 10')

	// Échap quitte la visite à tout moment.
	await page.getByRole('button', { name: "Lancer le chapitre « Découvrir l'admin »" }).click()
	await etapeAffichee(page, 'decouvrir:0')
	await page.keyboard.press('Escape')
	await expect(bulle(page)).toHaveCount(0)
	await expect(page.locator('[data-chapitre="decouvrir"]')).toHaveCount(0) // on est sur /admin
	// Le bouton qui a lancé la visite n'existe plus (autre page) : le focus revient au contenu, pas sur <body>.
	await expect(page.locator('#contenu')).toBeFocused()
	await page.goto('/admin/tutoriel')
	await expect(page.locator('[data-chapitre="decouvrir"]')).toHaveAttribute('data-termine', 'non')
})

test('la visite ne ramène jamais de force : Retour ou adresse tapée l’arrêtent', async ({ page }) => {
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)
	await page.goto('/admin/tutoriel')
	await page.getByRole('button', { name: 'Lancer le chapitre « Créer une carte »' }).click()
	await etapeAffichee(page, 'creer-carte:0')
	await bulle(page).getByRole('button', { name: 'Suivant' }).click()
	await etapeAffichee(page, 'creer-carte:1')
	await bulle(page).getByRole('button', { name: 'Suivant' }).click()
	await expect(page).toHaveURL(/\/admin\/cartes\/nouvelle$/)
	await etapeAffichee(page, 'creer-carte:2')

	// Bouton Retour du navigateur : on reste où l'utilisateur est allé, la visite s'arrête et le dit.
	await page.goBack()
	await expect(page).toHaveURL(/\/admin\/cartes$/)
	await expect(bulle(page)).toHaveCount(0)
	await expect(page.getByText('Visite du tutoriel arrêtée')).toBeVisible()
	await page.waitForTimeout(1500)
	await expect(page).toHaveURL(/\/admin\/cartes$/)

	// Le QR code de la carte (chapitre « Partager sa carte et le QR code ») : image et téléchargements.
	await page.getByRole('button', { name: 'QR code' }).click()
	const qr = page.getByRole('dialog', { name: 'Le QR code de votre carte' })
	await expect(qr.getByRole('img', { name: /QR code de la carte/ })).toBeVisible()
	await expect(qr.getByRole('link', { name: 'Télécharger en PNG' })).toHaveAttribute('href', /^data:image\/png;base64,/)
	await expect(qr.getByRole('link', { name: 'Télécharger en SVG' })).toHaveAttribute('download', /\.svg$/)
	await page.keyboard.press('Escape')
	await expect(qr).toHaveCount(0)

	// Adresse tapée pendant une étape (chargement complet) : pareil, pas de retour forcé à la page de l'étape.
	await page.goto('/admin/tutoriel')
	await page.getByRole('button', { name: 'Lancer le chapitre « Créer une carte »' }).click()
	await etapeAffichee(page, 'creer-carte:0')
	await page.goto('/admin/categories')
	await page.waitForTimeout(2000)
	await expect(page).toHaveURL(/\/admin\/categories$/)
	await expect(bulle(page)).toHaveCount(0)
})

test('sur téléphone : menu de l’admin, et la visite montre le bouton « Menu » à la place des liens', async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 })
	await seConnecter(page, COMPTE_TEST.email, COMPTE_TEST.password)

	// Menu du téléphone : tous les liens, Échap le referme.
	const menu = page.getByRole('button', { name: 'Menu', exact: true })
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await menu.click()
	const tiroir = page.getByRole('dialog', { name: "Menu de l'admin" })
	for (const lien of ['Tableau de bord', 'Mes cartes', 'Mes catégories', 'Mes ingrédients', 'Mes plats', 'Tutoriel']) {
		await expect(tiroir.getByRole('link', { name: lien })).toBeVisible()
	}
	await page.keyboard.press('Escape')
	await expect(tiroir).toHaveCount(0)
	await expect(menu).toHaveAttribute('aria-expanded', 'false')
	await menu.click()
	await page.getByRole('dialog', { name: "Menu de l'admin" }).getByRole('link', { name: 'Tutoriel' }).click()
	await expect(page).toHaveURL(/\/admin\/tutoriel$/)

	// Aucun défilement horizontal, rien qui dépasse à droite.
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

	await page.getByRole('button', { name: 'Voir le tutoriel' }).click()
	await expect(page).toHaveURL(/\/admin$/)
	await etapeAffichee(page, 'decouvrir:0')
	await bulle(page).getByRole('button', { name: 'Suivant' }).click()
	await etapeAffichee(page, 'decouvrir:1')
	await bulle(page).getByRole('button', { name: 'Suivant' }).click()
	await etapeAffichee(page, 'decouvrir:2')
	// Barre latérale cachée : la bulle montre le bouton « Menu », avec son texte du téléphone.
	await expect(bulle(page)).toHaveAttribute('data-cible', 'repli')
	await expect(bulle(page).getByText('Sur téléphone, tous les liens')).toBeVisible()
})

test('restaurant sans carte : les étapes sur une carte s’affichent au centre, sans bloquer', async ({ page }) => {
	const email = adresseUnique('tuto')
	const mdp = 'Tutoriel-E2e-2026'
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(`Tuto E2E ${Date.now().toString(36)}`)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(mdp)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, mdp)

	await page.goto('/admin/tutoriel')
	await page.getByRole('button', { name: 'Lancer le chapitre « Sections et sous-sections »' }).click()
	await etapeAffichee(page, 'sections:0')
	await expect(bulle(page)).toHaveAttribute('data-cible', 'centre')
	// Pas d'« Étape 1 sur 14 » ni de « Terminer le chapitre » : le passage est à reprendre, avec une carte.
	await expect(bulle(page).getByRole('heading', { name: 'Il vous faut d’abord une carte' })).toBeVisible()
	await expect(bulle(page).getByText('vous n’en avez pas encore')).toBeVisible()
	await expect(bulle(page).getByText('À reprendre', { exact: true })).toBeVisible()
	await expect(bulle(page).getByText(/^Étape \d+ sur/)).toHaveCount(0)
	await expect(bulle(page).getByRole('button', { name: /Terminer le chapitre/ })).toHaveCount(0)
	// Toutes ses étapes demandent une carte : la visite s'arrête, le chapitre reste à faire.
	await bulle(page).getByRole('button', { name: 'Fermer' }).click()
	await expect(page).toHaveURL(/\/admin\/tutoriel$/)
	await expect(page.locator('[data-chapitre="sections"]')).toHaveAttribute('data-termine', 'non')

	// La bulle propose de créer la carte : elle lance le chapitre « Créer une carte ».
	await page.getByRole('button', { name: 'Lancer le chapitre « Sections et sous-sections »' }).click()
	await etapeAffichee(page, 'sections:0')
	await bulle(page).getByRole('button', { name: 'Créer une carte' }).click()
	await expect(page).toHaveURL(/\/admin\/cartes$/)
	await etapeAffichee(page, 'creer-carte:0')
	for (let i = 0; i < 8; i++) {
		await page.keyboard.press('ArrowRight')
		await etapeAffichee(page, `creer-carte:${i + 1}`)
	}
	await expect(bulle(page)).toHaveAttribute('data-cible', 'centre')
	await expect(bulle(page).getByText('dès que vous en aurez créé une')).toBeVisible()
})
