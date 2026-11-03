/**
 * Inscription libre (lot L8) : formulaire, email de confirmation (boîte locale), confirmation qui met la
 * carte en ligne, connexion, cloisonnement, mot de passe oublié, limite de tentatives par IP.
 */
import { expect, type Page, test } from '@playwright/test'

import { adresseUnique, CARTE, ipDeTest, lienRecu, seConnecter } from './aide'

const MDP = 'Inscription-E2e-2026'

async function sInscrire(page: Page, email: string, restaurant: string) {
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(restaurant)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
}

test.describe('parcours complet', () => {
	test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

	test('inscription → email → confirmation → connexion → carte en ligne ; cloisonnement', async ({ page }) => {
		const email = adresseUnique('resto')
		const nom = `Le Bistrot E2E ${Date.now().toString(36)}`
		const slug = nom.toLowerCase().replace(/[^a-z0-9]+/g, '-')

		// Formulaire invalide : erreurs par champ, rien n'est envoyé.
		await page.goto('/admin/inscription')
		await page.locator('#email').fill('pas-un-email')
		await page.locator('#password').fill('court')
		await page.getByRole('button', { name: 'Créer mon compte' }).click()
		await expect(page.getByText('Email invalide')).toBeVisible()
		await expect(page.getByText(/au moins 8 caractères/)).toBeVisible()

		await sInscrire(page, email, nom)
		await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()

		// Avant confirmation : connexion refusée, carte hors ligne.
		await page.goto('/admin/connexion')
		await page.locator('#email').fill(email)
		await page.locator('#password').fill(MDP)
		await page.getByRole('button', { name: 'Se connecter' }).click()
		await expect(page.getByText("Ce n'est pas le bon email ou mot de passe ! Réessayez !")).toBeVisible()
		const carte = await page.context().newPage()
		await carte.goto(`${CARTE}/${slug}`)
		await expect(carte.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()

		// Lien de l'email : la page ne confirme rien toute seule, le bouton confirme.
		const lien = await lienRecu(email, 'verification')
		await page.goto(lien)
		await expect(page.getByRole('heading', { name: 'Confirmer mon adresse' })).toBeVisible()
		await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
		await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
		// Le lien ne sert qu'une fois.
		await page.goto(lien)
		await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
		await expect(page.getByRole('heading', { name: 'Lien invalide' })).toBeVisible()

		await seConnecter(page, email, MDP)
		await expect(page.getByText(nom)).toBeVisible()
		// La carte (vide) est en ligne à l'adresse tirée du nom.
		await carte.goto(`${CARTE}/${slug}`)
		await expect(carte.getByRole('heading', { name: nom })).toBeVisible()
		await carte.close()

		// Cloisonnement : la carte, les plats et la catégorie du restaurant de démo restent invisibles.
		await page.goto('/admin/cartes/5')
		await expect(page.getByRole('heading', { name: 'Vous êtes perdu ?' })).toBeVisible()
		await expect(page.getByText('Menu de base')).toHaveCount(0)
		await page.goto('/admin/plats')
		await expect(page.getByText('Plateau du Matelot')).toHaveCount(0)
		await page.goto('/admin/categories')
		await expect(page.getByText('Nos fruits de Mer')).toHaveCount(0)
	})

	test('mot de passe oublié depuis la page de connexion, puis connexion avec le nouveau', async ({ page }) => {
		const email = adresseUnique('oubli')
		await sInscrire(page, email, `Oubli E2E ${Date.now().toString(36)}`)
		await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
		await page.goto(await lienRecu(email, 'verification'))
		await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
		await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()

		await page.goto('/admin/connexion')
		await page.getByRole('link', { name: "J'ai oublié mon mot de passe" }).click()
		await page.waitForURL('**/admin/mot-de-passe-oublie')
		await page.locator('#email').fill(email)
		await page.getByRole('button', { name: 'Recevoir le lien' }).click()
		await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()

		await page.goto(await lienRecu(email, 'reinitialiser'))
		await page.locator('#password').fill('Nouveau-E2e-2026')
		await page.locator('#confirmation').fill('Autre-E2e-2026')
		await page.getByRole('button', { name: 'Enregistrer' }).click()
		await expect(page.getByText('Les deux mots de passe sont différents')).toBeVisible()
		await page.locator('#confirmation').fill('Nouveau-E2e-2026')
		await page.getByRole('button', { name: 'Enregistrer' }).click()
		await expect(page.getByRole('heading', { name: 'Mot de passe changé' })).toBeVisible()

		await seConnecter(page, email, 'Nouveau-E2e-2026')
	})

	test('mot de passe oublié pour une adresse inconnue : même réponse', async ({ page }) => {
		await page.goto('/admin/mot-de-passe-oublie')
		await page.locator('#email').fill(adresseUnique('inconnu'))
		await page.getByRole('button', { name: 'Recevoir le lien' }).click()
		await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	})
})

test.describe('limite de tentatives', () => {
	test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

	test('la 6e inscription en une minute depuis la même IP est refusée', async ({ page }) => {
		for (let i = 0; i < 5; i++) {
			await sInscrire(page, adresseUnique(`rafale${i}`), `Rafale E2E ${i} ${Date.now().toString(36)}`)
			await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
		}
		await sInscrire(page, adresseUnique('rafale6'), `Rafale E2E 6 ${Date.now().toString(36)}`)
		await expect(page.getByText('Trop de tentatives. Réessayez dans une minute.')).toBeVisible()
		await expect(page.getByRole('heading', { name: 'Créer mon compte' })).toBeVisible()
	})
})
