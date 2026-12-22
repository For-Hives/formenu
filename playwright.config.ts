/**
 * Tests de bout en bout de la v2 (lots L8-L9) : carte publique, inscription, confirmation de l'email,
 * connexion, mot de passe oublié, gestion d'une carte, page de démonstration.
 *
 * Ils tournent sur un serveur DÉDIÉ (port 3361) et une base DÉDIÉE (formenu_e2e), recréée à chaque lancement
 * par scripts/e2e/preparer.sh : jamais sur la base de développement ni sur le serveur :3360 des captures.
 *
 *   npm run build && npm run test:e2e
 */
import path from 'node:path'

import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.FORMENU_E2E_PORT || 3361)
const BASE = `http://127.0.0.1:${PORT}`
export const BOITE_EMAILS = path.resolve('tests/e2e/.sortie/boite-emails.jsonl')
const BASE_E2E = process.env.DATABASE_URL_E2E || 'postgres://formenu:formenu_local@127.0.0.1:5563/formenu_e2e'

export default defineConfig({
	testDir: 'tests/e2e',
	outputDir: 'tests/e2e/.sortie/resultats',
	// Une seule base partagée et des parcours qui écrivent : un fichier après l'autre.
	workers: 1,
	fullyParallel: false,
	// En CI, un test sensible au temps (glisser-déposer au pointeur) est rejoué avant d'être déclaré en échec.
	retries: process.env.CI ? 2 : 0,
	timeout: 120_000,
	expect: { timeout: 20_000 },
	reporter: [['list']],
	use: {
		baseURL: BASE,
		locale: 'fr-FR',
		timezoneId: 'Europe/Paris',
		viewport: { width: 1440, height: 900 },
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
				// Umami injoignable : les tests n'envoient aucune visite dans les vraies statistiques et ne dépendent pas de
				// ce serveur. Réglé au lancement du navigateur : vaut aussi pour les contextes créés à la main.
				launchOptions: { args: ['--host-resolver-rules=MAP umami.wadefade.fr ~NOTFOUND'] },
			},
		},
	],
	webServer: {
		command: `bash scripts/e2e/preparer.sh && npx next start -p ${PORT} -H 127.0.0.1`,
		url: `${BASE}/admin/connexion`,
		reuseExistingServer: false,
		timeout: 600_000,
		stdout: 'pipe',
		env: {
			DATABASE_URL: BASE_E2E,
			SERVER_URL: BASE,
			FORMENU_URL_CARTE: `http://app.localhost:${PORT}`,
			FORMENU_BOITE_EMAILS: BOITE_EMAILS,
			NODE_OPTIONS: '--no-deprecation',
		},
	},
})
