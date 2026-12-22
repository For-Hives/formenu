#!/usr/bin/env node
/**
 * Test de fumée : les pages principales d'un serveur ForMenu déjà lancé répondent 200 avec le contenu attendu,
 * sans page d'erreur. Lancé par la CI sur l'image de production (job « Image de production et test de fumée »),
 * sur une base migrée puis semée (restaurant de démo « Le Cormoran Bleu », articles du blog).
 *
 *   node scripts/ci/fumee.mjs http://127.0.0.1:3000
 *
 * Lecture seule (GET). L'hôte de la carte est simulé par l'en-tête Host (app.localhost, voir CARTE_HOSTS).
 * Ne couvre pas : les parcours connectés (admin, /cms), l'envoi d'images, les emails, le stockage S3.
 */
import { request } from 'node:http'

const BASE = process.argv[2] || process.env.FORMENU_TEST_URL
if (!BASE) {
	console.error('usage : node scripts/ci/fumee.mjs <adresse du serveur>')
	process.exit(2)
}
const HOTE_CARTE = process.env.FORMENU_HOTE_CARTE || 'app.localhost'

/** Marques d'une page d'erreur rendue avec un statut 200 (erreur du serveur ou du rendu). */
const ERREURS = [/Application error/i, /Internal Server Error/i, /NEXT_HTTP_ERROR_FALLBACK;500/, /"digest":"\d+/]

function get(chemin, hote) {
	const u = new URL(chemin, BASE)
	return new Promise((ok, ko) => {
		const req = request(
			{
				hostname: u.hostname,
				port: u.port,
				path: u.pathname + u.search,
				headers: hote ? { host: hote } : {},
				timeout: 60_000,
			},
			rep => {
				const morceaux = []
				rep.on('data', b => morceaux.push(b))
				rep.on('end', () =>
					ok({
						statut: rep.statusCode ?? 0,
						type: String(rep.headers['content-type'] ?? ''),
						octets: Buffer.concat(morceaux),
					})
				)
			}
		)
		req.on('timeout', () => req.destroy(new Error('délai dépassé')))
		req.on('error', ko)
		req.end()
	})
}

const echecs = []
let nombre = 0

/**
 * @param {string} nom
 * @param {string} chemin
 * @param {{ hote?: string, statut?: number, type?: RegExp, contient?: (string | RegExp)[], absent?: (string | RegExp)[] }} attendu
 */
async function verifier(nom, chemin, attendu = {}) {
	nombre++
	const { hote, statut = 200, type = /text\/html/, contient = [], absent = [] } = attendu
	const probleme = []
	let rep
	try {
		rep = await get(chemin, hote)
	} catch (e) {
		echecs.push(`${nom} (${chemin}) : ${e instanceof Error ? e.message : e}`)
		console.log(`ÉCHEC  ${nom}`)
		return null
	}
	const texte = /^(text\/|application\/(json|xml))/.test(rep.type) ? rep.octets.toString('utf8') : ''
	if (rep.statut !== statut) probleme.push(`statut ${rep.statut} au lieu de ${statut}`)
	if (!type.test(rep.type)) probleme.push(`type « ${rep.type} » au lieu de ${type}`)
	for (const c of contient) {
		if (!(c instanceof RegExp ? c.test(texte) : texte.includes(c))) probleme.push(`contenu attendu absent : ${c}`)
	}
	for (const c of [...absent, ...(statut === 200 && texte ? ERREURS : [])]) {
		if (c instanceof RegExp ? c.test(texte) : texte.includes(c)) probleme.push(`contenu interdit présent : ${c}`)
	}
	if (probleme.length) echecs.push(`${nom} (${hote ?? 'site'}${chemin}) : ${probleme.join(' ; ')}`)
	console.log(`${probleme.length ? 'ÉCHEC ' : 'ok    '} ${nom}`)
	return { ...rep, texte }
}

// ━━ Santé ━━
await verifier('route de santé', '/api/health', { type: /application\/json/, contient: ['"ok":true'] })

// ━━ Vitrine (formenu.fr) ━━
const accueil = await verifier('vitrine : accueil', '/', { contient: ['id="__next"', 'ForMenu', '<title>'] })
await verifier('vitrine : démo', '/demo', { contient: ['id="__next"', '/le-cormoran-bleu'] })
const blog = await verifier('vitrine : blog', '/blog', { contient: ['id="__next"', 'href="/blog/'] })
const article = blog?.texte.match(/href="(\/blog\/[^"/]+)"/)?.[1]
if (article) await verifier('vitrine : un article du blog', article, { contient: ['id="__next"', '<h1'] })
else echecs.push('vitrine : aucun article listé sur /blog (base non semée ?)')
await verifier('vitrine : mentions légales', '/mentions-legales', { contient: ['id="__next"'] })
await verifier('vitrine : open source', '/open-source', { contient: ['id="__next"'] })
await verifier('vitrine : apport d’affaires', '/programme-dapport-daffaires', {
	contient: ['id="__next"', /Notre programme d.{1,6}apport d.{1,6}affaires/],
})
await verifier('vitrine : page inconnue', '/page-inexistante-fumee', { statut: 404 })
await verifier('robots.txt', '/robots.txt', { type: /text\/plain/, contient: ['User-Agent'] })
await verifier('vitrine : plan du site', '/sitemap.xml', { type: /application\/xml/, contient: ['<urlset', '/blog/'] })

// Les fichiers statiques du build sont bien dans l'image (feuille de style et script de la page d'accueil).
for (const [nom, motif, type] of [
	['feuille de style du build', /"(\/_next\/static\/[^"]+\.css)"/, /text\/css/],
	['script du build', /"(\/_next\/static\/[^"]+\.js)"/, /javascript/],
]) {
	const fichier = accueil?.texte.match(motif)?.[1]
	if (fichier) await verifier(nom, fichier, { type })
	else echecs.push(`${nom} : aucun lien /_next/static dans la page d'accueil`)
}

// ━━ Admin et CMS (pages publiques seulement) ━━
// Les formulaires de l'admin sont rendus dans le navigateur : ici seuls le statut et le titre sont vérifiés, les
// parcours eux-mêmes le sont par les tests de bout en bout (tests/e2e).
await verifier('admin : connexion', '/admin/connexion', { contient: ['<title>Connexion à ForMenu</title>'] })
await verifier('admin : inscription', '/admin/inscription', { contient: [/<title>[^<]*ForMenu<\/title>/] })
await verifier('admin : mot de passe oublié', '/admin/mot-de-passe-oublie', {
	contient: [/<title>Mot de passe oublié[^<]*<\/title>/],
})
await verifier('admin sans session : renvoi vers la connexion', '/admin', { statut: 307, type: /.*/ })
await verifier('cms : connexion', '/cms/login', { contient: ['ForMenu CMS'] })

// ━━ API publique (lecture de la base) ━━
await verifier('API : restaurants en ligne', '/api/companies?depth=0&limit=5', {
	type: /application\/json/,
	contient: ['"slug":"le-cormoran-bleu"'],
	absent: [/"(password|hash|salt|email)"/],
})
await verifier('API : comptes fermés au public', '/api/users', { statut: 403, type: /application\/json/ })

// ━━ Carte publique (app.formenu.fr) ━━
const hote = HOTE_CARTE
await verifier('carte : accueil (liste des restaurants)', '/', { hote, contient: ['href="/le-cormoran-bleu"'] })
const carte = await verifier('carte : restaurant de démo', '/le-cormoran-bleu', {
	hote,
	contient: ['Le Cormoran Bleu'],
})
const section = carte?.texte.match(/href="(\/le-cormoran-bleu\/\d+)"/)?.[1]
if (section) await verifier('carte : une section et ses plats', section, { hote, contient: ['Le Cormoran Bleu'] })
else echecs.push('carte : aucun lien de section sur la page du restaurant de démo')
await verifier('carte : panier', '/le-cormoran-bleu/cart', { hote })
await verifier('carte : plan du site', '/sitemap.xml', {
	hote,
	type: /application\/xml/,
	contient: ['<urlset', '/le-cormoran-bleu'],
})
await verifier('carte : restaurant inconnu', '/restaurant-inexistant-fumee', { hote, statut: 404 })
await verifier('carte : /admin jamais servi comme une carte', '/admin/connexion', { hote, contient: ['Connexion'] })

// Une photo du restaurant de démo : servie par Payload, puis redimensionnée par l'optimiseur de Next (sharp).
// (Pas un SVG : l'optimiseur les refuse.)
let image = null
try {
	const medias = await get('/api/media?depth=0&limit=1&sort=id&where[mimeType][not_equals]=image/svg%2Bxml')
	image = JSON.parse(medias.octets.toString('utf8')).docs?.[0]?.filename ?? null
} catch {
	// Signalé juste en dessous.
}
if (image) {
	const fichier = `/api/media/file/${encodeURIComponent(image)}`
	await verifier('image : fichier servi par Payload', fichier, { hote, type: /^image\// })
	await verifier('image : optimiseur de Next', `/_next/image?url=${encodeURIComponent(fichier)}&w=640&q=75`, {
		hote,
		type: /^image\//,
	})
} else echecs.push("image : aucune photo du restaurant de démo listée par l'API (base non semée ?)")

console.log('')
if (echecs.length) {
	console.error(`test de fumée : ${echecs.length} échec(s) sur ${nombre} vérifications`)
	for (const e of echecs) console.error(`  - ${e}`)
	process.exit(1)
}
console.log(`test de fumée : ${nombre} vérifications passées sur ${BASE}`)
