import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import nextEnv from '@next/env'
import { expect, type Page } from '@playwright/test'

nextEnv.loadEnvConfig(path.resolve('.'))

export const BOITE = path.resolve('tests/e2e/.sortie/boite-emails.jsonl')
export const CARTE = `http://app.localhost:${process.env.FORMENU_E2E_PORT || 3361}`

/** Compte de test au nom fictif (scripts/e2e/compte-test.ts), identifiants lus dans .env.local. */
export const COMPTE_TEST = {
	email: process.env.FORMENU_E2E_EMAIL as string,
	password: process.env.FORMENU_E2E_PASSWORD as string,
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
