#!/usr/bin/env node
// Connexion du restaurateur de test LOCAL à l'admin (next-auth), session écrite en storageState pour capturer.mjs.
// usage : node connexion.mjs <base-admin> <fichier-etat> [--v2]   (identifiants lus dans .env.local, jamais affichés)
//   --v2 : admin de la v2 (http://127.0.0.1:3360, pages sous /admin, connexion par Payload).
import { chmodSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
const ICI = dirname(fileURLToPath(import.meta.url))
const env = Object.fromEntries(readFileSync(join(ICI, '.env.local'), 'utf8').split('\n').filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const V2 = process.argv.includes('--v2')
const [base = V2 ? 'http://127.0.0.1:3360' : 'http://127.0.0.1:3342', fichier = join(ICI, 'etat-admin.json')] = process.argv.slice(2).filter(a => a !== '--v2')
const CONNEXION = V2 ? '/admin/connexion' : '/auth/signin'
const hote = new URL(base).hostname
if (!['127.0.0.1', 'localhost'].includes(hote)) { console.error('connexion refusée hors de la machine'); process.exit(2) }
const navigateur = await chromium.launch()
const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 900 } })
await contexte.route('**/*', r => (['127.0.0.1', 'localhost'].includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()))
const page = await contexte.newPage()
await page.goto(`${base}${CONNEXION}`, { waitUntil: 'networkidle' })
await page.locator('input[type="email"], input[name="email"]').first().fill(env.FORMENU_TEST_EMAIL)
await page.locator('input[type="password"], input[name="password"]').first().fill(env.FORMENU_TEST_PASSWORD)
await page.locator('button[type="submit"]').first().click()
await page.waitForURL(u => !u.pathname.startsWith(CONNEXION), { timeout: 30000 }).catch(() => {})
await page.goto(`${base}${V2 ? '/admin' : ''}/cartes`, { waitUntil: 'load' })
await page.waitForTimeout(2000)
const ok = !page.url().includes(CONNEXION)
await contexte.storageState({ path: fichier })
chmodSync(fichier, 0o600)
await navigateur.close()
console.log(ok ? `connecté, session écrite dans ${fichier}` : 'ÉCHEC de la connexion')
process.exit(ok ? 0 : 1)
