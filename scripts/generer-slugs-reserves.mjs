#!/usr/bin/env node
// Écrit src/lib/slugs-reserves-public.json : chaque entrée de premier niveau de public/ (fichier ou dossier),
// telle qu'elle apparaît dans l'URL. Un restaurant ne peut pas prendre ces noms comme slug (voir src/lib/slugs.ts).
import { readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const entrees = readdirSync(join(racine, 'public'))
	.filter(nom => !nom.startsWith('.'))
	.map(nom => nom.toLowerCase())
	.sort()
writeFileSync(join(racine, 'src/lib/slugs-reserves-public.json'), `${JSON.stringify(entrees, null, '\t')}\n`)
console.log(`${entrees.length} entrées de public/ réservées`)
