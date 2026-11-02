#!/usr/bin/env node
/**
 * Après le build : aucun secret ne doit se trouver dans ce que le navigateur télécharge.
 * Parcourt .next/static (JS et CSS servis tels quels) et cherche :
 * - la VALEUR de chaque secret présent dans l'environnement du build (jamais affichée) ;
 * - une chaîne de connexion Postgres ;
 * - une variable NEXT_PUBLIC_* au nom de secret (TOKEN, SECRET, PASSWORD, KEY).
 * Échoue (code 1) au premier constat, en ne citant que le nom du secret et le fichier.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import dotenv from 'dotenv'

dotenv.config({ path: '.env.local', quiet: true })

const RACINE = '.next/static'
const SECRETS = [
	'PAYLOAD_SECRET',
	'DATABASE_URL',
	'S3_ACCESS_KEY_ID',
	'S3_SECRET_ACCESS_KEY',
	'RESEND_API_KEY',
	'FORMENU_SUPERADMIN_PASSWORD',
	'FORMENU_DEMO_PASSWORD',
].filter(nom => (process.env[nom] || '').length >= 8)

const MOTIFS = [
	['chaîne de connexion Postgres', /postgres(ql)?:\/\/[^\s"'`]+:[^\s"'`]+@/],
	['variable publique au nom de secret', /NEXT_PUBLIC_[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|_KEY)\b/],
]

function* fichiers(dossier) {
	for (const nom of readdirSync(dossier)) {
		const chemin = join(dossier, nom)
		if (statSync(chemin).isDirectory()) yield* fichiers(chemin)
		else if (/\.(js|css|json|map|txt|html)$/.test(nom)) yield chemin
	}
}

let constats = 0
let lus = 0
for (const f of fichiers(RACINE)) {
	const texte = readFileSync(f, 'utf8')
	lus++
	for (const nom of SECRETS) {
		if (texte.includes(process.env[nom])) {
			console.error(`FUITE : valeur de ${nom} dans ${f}`)
			constats++
		}
	}
	for (const [nom, motif] of MOTIFS) {
		if (motif.test(texte)) {
			console.error(`FUITE : ${nom} dans ${f}`)
			constats++
		}
	}
}
if (lus === 0) {
	console.error(`aucun fichier dans ${RACINE} : lancer le build d'abord`)
	process.exit(1)
}
console.log(`verifier-fuites : ${lus} fichiers servis lus, ${SECRETS.length} secrets cherchés, ${constats} fuite(s)`)
process.exit(constats ? 1 : 0)
