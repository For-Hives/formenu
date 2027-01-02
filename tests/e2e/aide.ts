import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import nextEnv from '@next/env'
import { expect, type Locator, type Page } from '@playwright/test'

nextEnv.loadEnvConfig(path.resolve('.'))

export const BOITE = path.resolve('tests/e2e/.sortie/boite-emails.jsonl')
export const CARTE = `http://app.localhost:${process.env.FORMENU_E2E_PORT || 3361}`

/** Compte de test au nom fictif (scripts/e2e/compte-test.ts), identifiants lus dans .env.local. */
export const COMPTE_TEST = {
	email: process.env.FORMENU_E2E_EMAIL as string,
	password: process.env.FORMENU_E2E_PASSWORD as string,
}

/** Super-admin jetable de la base formenu_e2e, pour /cms (même script). */
export const COMPTE_SUPERADMIN = {
	email: process.env.FORMENU_E2E_SUPERADMIN_EMAIL as string,
	password: process.env.FORMENU_E2E_SUPERADMIN_PASSWORD as string,
}

/** Script de statistiques de la vitrine et de la carte, injoignable pendant les tests (playwright.config.ts). */
const UMAMI = 'https://umami.wadefade.fr/'

/**
 * Erreurs de console et exceptions d'une page, à appeler avant de l'ouvrir. Deux tolérances seulement, jugées sur
 * l'adresse en cause et jamais sur le texte : Umami, bloqué exprès, et le document d'une 404 attendue (`adresse404`).
 */
export function surveillerErreurs(page: Page, adresse404?: string): string[] {
	const erreurs: string[] = []
	page.on('console', m => {
		const source = m.location().url
		if (m.type() !== 'error' || source.startsWith(UMAMI) || (adresse404 && source === adresse404)) return
		erreurs.push(`console : ${m.text().slice(0, 500)} (${source})`)
	})
	page.on('pageerror', e => erreurs.push(`exception : ${e.message.slice(0, 500)}`))
	return erreurs
}

/** Adresse unique par test, sur un domaine qui ne sort jamais de la machine. */
export const adresseUnique = (nom: string) =>
	`${nom}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.formenu.localhost`

/** IP distincte par fichier de test : les limites de tentatives sont comptées par IP. */
export const ipDeTest = () =>
	`10.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}.${(Math.random() * 250) | 0}`

type Email = { to: string; subject: string; html: string }

/** Emails reçus par cette adresse dans la boîte locale (FORMENU_BOITE_EMAILS). */
export function emailsRecus(adresse: string): Email[] {
	return existsSync(BOITE)
		? readFileSync(BOITE, 'utf8')
				.trim()
				.split('\n')
				.filter(Boolean)
				.map(l => JSON.parse(l) as Email)
				.filter(m => String(m.to).includes(adresse))
		: []
}

/** Dernier lien envoyé à cette adresse vers /admin/<page>, lu dans la boîte locale (FORMENU_BOITE_EMAILS). */
export async function lienRecu(
	adresse: string,
	page: 'verification' | 'reinitialiser' | 'confirmer-email'
): Promise<string> {
	let lien: string | undefined
	await expect
		.poll(
			() => {
				const emails: Email[] = existsSync(BOITE)
					? readFileSync(BOITE, 'utf8')
							.trim()
							.split('\n')
							.filter(Boolean)
							.map(l => JSON.parse(l))
					: []
				const e = emails.filter(m => String(m.to).includes(adresse)).at(-1)
				lien = e?.html.match(new RegExp(`href="(http[^"]+/admin/${page}\\?token=[a-f0-9]+)"`))?.[1]
				return lien
			},
			{ timeout: 20_000 }
		)
		.toBeTruthy()
	return lien as string
}

export async function seConnecter(page: Page, email: string, password: string) {
	await page.goto('/admin/connexion')
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(password)
	await page.getByRole('button', { name: 'Se connecter' }).click()
	await page.waitForURL(u => u.pathname === '/admin', { timeout: 30_000 })
}

/** Inscrit un restaurateur au compte neuf (adresse confirmée par le lien reçu), puis le connecte. */
export async function inscrireRestaurateur(page: Page, prefixe: string) {
	const email = adresseUnique(prefixe)
	const mdp = 'Restaurateur-E2e-2026'
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(`${prefixe} ${Date.now().toString(36)}`)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(mdp)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, mdp)
}

type Collection = 'categories' | 'dishes' | 'ingredients' | 'menus'

/** Document du restaurant connecté créé par l'API (préparation d'un test), rendu avec son id. */
export async function creer(page: Page, collection: Collection, data: Record<string, unknown>) {
	const reponse = await page.request.post(`/api/${collection}`, {
		headers: { origin: new URL(page.url()).origin },
		data,
	})
	expect(reponse.status(), await reponse.text()).toBe(201)
	return (await reponse.json()).doc as Record<string, unknown> & { id: number }
}

/** Document tel qu'il est en base (relations par leur id), null s'il n'existe plus. */
export async function lire(page: Page, collection: Collection, id: number) {
	const reponse = await page.request.get(`/api/${collection}/${id}?depth=0`)
	if (reponse.status() === 404) return null
	expect(reponse.status()).toBe(200)
	return (await reponse.json()) as Record<string, unknown> & { id: number }
}

/** Liste déroulante d'une modale : ouverte au clavier, plus sûr qu'un clic pendant l'animation d'ouverture. */
export async function choisirDansListe(page: Page, liste: Locator, option: string) {
	await liste.focus()
	await page.keyboard.press('Enter')
	const choix = page.getByRole('option', { name: option, exact: true })
	await choix.click()
	await expect(choix).toBeHidden()
	await expect(liste).toContainText(option)
}

/** Attend la réponse d'une Server Action (POST) déclenchée par le geste. */
export async function action(page: Page, geste: () => Promise<unknown>) {
	const reponse = page.waitForResponse(r => r.request().method() === 'POST', { timeout: 30_000 })
	await geste()
	expect((await reponse).status()).toBe(200)
	await page.waitForLoadState('networkidle')
}

/** Ferme les notifications (en haut à droite, elles restent ouvertes et couvrent les interrupteurs). */
export async function fermerNotifications(page: Page) {
	await page.evaluate(() =>
		document.querySelectorAll<HTMLButtonElement>('.Toastify__close-button').forEach(b => {
			b.click()
		})
	)
	await expect(page.locator('.Toastify__toast')).toHaveCount(0, { timeout: 15_000 })
}
