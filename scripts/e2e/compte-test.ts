/**
 * Compte de test LOCAL des tests de bout en bout et des captures de la page /demo : un restaurateur au
 * nom fictif (Camille Martin), rattaché au restaurant de démo (id 1), email déjà confirmé.
 *
 *   DATABASE_URL=…/formenu_e2e FORMENU_DB_PUSH=0 npx tsx scripts/e2e/compte-test.ts
 *
 * Identifiants : FORMENU_E2E_EMAIL et FORMENU_E2E_PASSWORD de .env.local. S'ils manquent, ils sont générés et
 * ajoutés à .env.local (mode 600, jamais committé), sans jamais être affichés. Refuse toute base hors machine.
 * À relancer après `npm run seed`, qui supprime les comptes du restaurant de démo.
 */
import { randomBytes } from 'node:crypto'
import { appendFileSync, chmodSync, existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import nextEnv from '@next/env'
import { getPayload } from 'payload'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const ENV_LOCAL = path.join(RACINE, '.env.local')
nextEnv.loadEnvConfig(RACINE)

const hote = new URL(process.env.DATABASE_URL || 'postgres://x').hostname
if (!['127.0.0.1', 'localhost'].includes(hote)) throw new Error('compte de test refusé : base hors de la machine')

function assurerIdentifiants() {
	const lu = existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, 'utf8') : ''
	const ajouts: string[] = []
	if (!/^FORMENU_E2E_EMAIL=.+/m.test(lu)) {
		process.env.FORMENU_E2E_EMAIL = 'camille.martin@e2e.formenu.localhost'
		ajouts.push(`FORMENU_E2E_EMAIL=${process.env.FORMENU_E2E_EMAIL}`)
	}
	if (!/^FORMENU_E2E_PASSWORD=.+/m.test(lu)) {
		// Respecte la règle de la page de connexion : majuscule, minuscule, chiffre, 8 caractères au moins.
		process.env.FORMENU_E2E_PASSWORD = `E2e-${randomBytes(12).toString('base64url')}-9a`
		ajouts.push(`FORMENU_E2E_PASSWORD=${process.env.FORMENU_E2E_PASSWORD}`)
	}
	if (ajouts.length) {
		appendFileSync(
			ENV_LOCAL,
			`\n# Compte de test des tests de bout en bout (scripts/e2e/compte-test.ts)\n${ajouts.join('\n')}\n`,
			{ mode: 0o600 }
		)
		chmodSync(ENV_LOCAL, 0o600)
	}
	return { email: process.env.FORMENU_E2E_EMAIL as string, password: process.env.FORMENU_E2E_PASSWORD as string }
}

const { email, password } = assurerIdentifiants()
const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })
try {
	const donnees = {
		email,
		password,
		role: 'restaurateur' as const,
		company: 1,
		firstname: 'Camille',
		lastname: 'Martin',
		username: 'Camille',
		_verified: true,
		loginAttempts: 0,
		lockUntil: null,
	}
	const { docs } = await payload.find({
		collection: 'users',
		where: { email: { equals: email } },
		overrideAccess: true,
		depth: 0,
	})
	if (docs[0]) await payload.update({ collection: 'users', id: docs[0].id, data: donnees, overrideAccess: true })
	else
		await payload.create({ collection: 'users', data: donnees, overrideAccess: true, disableVerificationEmail: true })
	console.log(`compte de test prêt (restaurant 1, ${docs[0] ? 'mis à jour' : 'créé'})`)
} finally {
	await payload.destroy()
}
process.exit(0)
