/**
 * Compte de test LOCAL des tests de bout en bout et des captures de la page /demo : un restaurateur au
 * nom fictif (Camille Martin), rattaché au restaurant de démo (id 1), email déjà confirmé. Plus un super-admin
 * jetable, sans restaurant, pour le parcours de /cms (tests/e2e/cms.spec.ts).
 *
 *   DATABASE_URL=…/formenu_e2e FORMENU_DB_PUSH=0 npx tsx scripts/e2e/compte-test.ts
 *
 * Identifiants : FORMENU_E2E_EMAIL, FORMENU_E2E_PASSWORD, FORMENU_E2E_SUPERADMIN_EMAIL et
 * FORMENU_E2E_SUPERADMIN_PASSWORD de .env.local (à part de FORMENU_SUPERADMIN_*, le vrai super-admin du seed). S'ils
 * manquent, ils sont générés et ajoutés à .env.local (mode 600, jamais committé), sans jamais être affichés. Refuse
 * toute base hors machine. À relancer après `npm run seed`, qui supprime les comptes du restaurant de démo.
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

/** Identifiants d'un compte : `<prefixe>_EMAIL` et `<prefixe>_PASSWORD`, générés dans .env.local s'ils manquent. */
function assurerIdentifiants(prefixe: 'FORMENU_E2E' | 'FORMENU_E2E_SUPERADMIN', adresse: string) {
	const lu = existsSync(ENV_LOCAL) ? readFileSync(ENV_LOCAL, 'utf8') : ''
	const ajouts: string[] = []
	const assurer = (nom: string, valeur: string) => {
		if (new RegExp(`^${nom}=.+`, 'm').test(lu)) return
		process.env[nom] = valeur
		ajouts.push(`${nom}=${valeur}`)
	}
	assurer(`${prefixe}_EMAIL`, adresse)
	// Respecte la règle de la page de connexion : majuscule, minuscule, chiffre, 8 caractères au moins.
	assurer(`${prefixe}_PASSWORD`, `E2e-${randomBytes(12).toString('base64url')}-9a`)
	if (ajouts.length) {
		appendFileSync(
			ENV_LOCAL,
			`\n# Compte de test des tests de bout en bout (scripts/e2e/compte-test.ts)\n${ajouts.join('\n')}\n`,
			{ mode: 0o600 }
		)
		chmodSync(ENV_LOCAL, 0o600)
	}
	return {
		email: process.env[`${prefixe}_EMAIL`] as string,
		password: process.env[`${prefixe}_PASSWORD`] as string,
	}
}

const restaurateur = {
	...assurerIdentifiants('FORMENU_E2E', 'camille.martin@e2e.formenu.localhost'),
	role: 'restaurateur' as const,
	company: 1,
	firstname: 'Camille',
	lastname: 'Martin',
	username: 'Camille',
}
const superadmin = {
	...assurerIdentifiants('FORMENU_E2E_SUPERADMIN', 'super-admin@e2e.formenu.localhost'),
	role: 'superadmin' as const,
	company: null,
	firstname: 'Dominique',
	lastname: 'Durand',
	username: 'Dominique',
}

const { default: config } = await import('../../src/payload.config')
const payload = await getPayload({ config })
try {
	for (const compte of [restaurateur, superadmin]) {
		const data = { ...compte, _verified: true, loginAttempts: 0, lockUntil: null }
		const { docs } = await payload.find({
			collection: 'users',
			where: { email: { equals: compte.email } },
			overrideAccess: true,
			depth: 0,
		})
		if (docs[0]) await payload.update({ collection: 'users', id: docs[0].id, data, overrideAccess: true })
		else await payload.create({ collection: 'users', data, overrideAccess: true, disableVerificationEmail: true })
		console.log(
			`compte de test prêt (${compte.role === 'superadmin' ? 'super-admin' : 'restaurant 1'}, ${docs[0] ? 'mis à jour' : 'créé'})`
		)
	}
} finally {
	await payload.destroy()
}
process.exit(0)
