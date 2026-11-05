#!/usr/bin/env node
/**
 * Captures de l'admin pour la page publique /demo (lot L9), prises sur une v2 LOCALE avec le compte de
 * test au nom fictif (scripts/e2e/compte-test.ts : Camille Martin, restaurant de démo). Aucun nom ni email
 * réel n'apparaît : le bandeau de profil affiche « MARTIN Camille » et « Le Cormoran Bleu » (restaurant fictif).
 *
 *   node scripts/demo/captures-admin.mjs [http://localhost:3360]
 *
 * localhost et non 127.0.0.1 : Next 16 bloque en développement les ressources demandées depuis une autre origine
 * (allowedDevOrigins), la page ne s'hydraterait pas.
 *
 * Écrit src/images/vitrine/demo/*.webp (1440 × 900, webp qualité 82). Identifiants lus dans .env.local.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import sharp from 'sharp'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SORTIE = path.join(RACINE, 'src/images/vitrine/demo')
const env = Object.fromEntries(
	readFileSync(path.join(RACINE, '.env.local'), 'utf8')
		.split('\n')
		.filter(l => /^[A-Z0-9_]+=/.test(l))
		.map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
)
const base = process.argv[2] || 'http://localhost:3360'
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
	throw new Error('captures refusées hors de la machine')

const ECRANS = [
	{ nom: 'tableau-de-bord', chemin: '/admin' },
	{ nom: 'carte', chemin: '/admin/cartes/5' },
	// Onglet « Informations et apparence » : la légende de /demo parle des réglages (titre, dates, couleur…).
	{ nom: 'reglages-carte', chemin: '/admin/cartes/5/modifier', onglet: 'Informations et apparence' },
	// Plat visé par son nom (et non le premier de la liste) : la fiche montrée sur /demo reste cohérente. La légende
	// annonce une photo : la demi-douzaine en a une, et ses ingrédients sont courts.
	{ nom: 'plat', chemin: '/admin/plats', plat: "Demi-douzaine d'huîtres" },
]

// Chromium complet (channel « chromium ») et non le headless shell, qui n'embarque que l'anglais : avec --lang,
// les champs de date affichent « jj/mm/aaaa » et non « dd/mm/yyyy ».
const navigateur = await chromium.launch({
	channel: 'chromium',
	args: ['--lang=fr-FR'],
	env: { ...process.env, LANG: 'fr_FR.UTF-8' },
})
const contexte = await navigateur.newContext({
	viewport: { width: 1440, height: 900 },
	locale: 'fr-FR',
	timezoneId: 'Europe/Paris',
})
await contexte.route('**/*', r =>
	['127.0.0.1', 'localhost'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()
)
// Tutoriel de l'admin : ni invitation ni visite guidée dans les captures. La progression lue du stockage dit
// « invitation fermée » pour tout compte, et aucune visite n'est en cours.
await contexte.addInitScript(() => {
	const lire = Storage.prototype.getItem
	Storage.prototype.getItem = function (cle) {
		if (typeof cle === 'string' && cle.startsWith('formenu:tutoriel:')) {
			return cle.includes(':visite:') ? null : JSON.stringify({ termines: [], invitationFermee: true })
		}
		return lire.call(this, cle)
	}
})
const page = await contexte.newPage()
try {
	await page.goto(`${base}/admin/connexion`, { waitUntil: 'networkidle' })
	await page.locator('#email').fill(env.FORMENU_E2E_EMAIL)
	await page.locator('#password').fill(env.FORMENU_E2E_PASSWORD)
	await page.locator('button[type="submit"]').click()
	await page.waitForURL(u => u.pathname === '/admin', { timeout: 30000 })
	for (const e of ECRANS) {
		await page.goto(`${base}${e.chemin}`, { waitUntil: 'networkidle' })
		if (e.onglet) {
			await page.getByRole('tab', { name: e.onglet }).click()
			await page.getByRole('tabpanel', { name: e.onglet }).waitFor()
		}
		if (e.plat) {
			await page
				.getByRole('row')
				.filter({ has: page.getByRole('gridcell', { name: e.plat, exact: true }) })
				.getByRole('button', { name: /^Modifier le plat / })
				.click()
			await page.locator('[role="dialog"]').first().waitFor()
		}
		// Indicateur de Next en développement (bouton « N ») : jamais dans une capture.
		await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' })
		// Le tutoriel ne doit pas apparaître (stockage simulé plus haut) : on vérifie plutôt que de le cacher.
		if (await page.getByTestId('invitation-tutoriel').count())
			throw new Error(`${e.nom} : invitation au tutoriel présente`)
		await page.evaluate(() => document.fonts.ready)
		await page.waitForTimeout(1500)
		const png = await page.screenshot({ animations: 'disabled' })
		const texte = await page.locator('body').innerText()
		if (!texte.includes('Camille') && e.nom !== 'plat')
			throw new Error(`${e.nom} : compte de test attendu dans le bandeau`)
		await sharp(png)
			.webp({ quality: 82 })
			.toFile(path.join(SORTIE, `${e.nom}.webp`))
		console.log(`ok ${e.nom}`)
	}
} finally {
	await navigateur.close()
}
