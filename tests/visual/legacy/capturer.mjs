#!/usr/bin/env node
// Référence visuelle LOCALE des anciennes applications ForMenu (carte, admin, vitrine), lot L1 de la v2.
// Copié de references/formenu/capturer.mjs (capture de la prod) : même horloge gelée, même hasard figé,
// même capture par tuiles CDP, mêmes tailles. Ajouts : cibles locales, écrans à états (actions),
// session admin (storageState), recadrage sur un élément, réseau limité à la machine et aux médias R2.
// usage : node capturer.mjs <dossier-sortie> --cible carte|carte-prod|admin|vitrine [--base URL]
//         [--etat storageState.json] [--sans-masques] [--paralleles N] [--filtre texte]
// Écrit pour chaque capture : <taille>/<page>.png, .txt (texte visible), .serveur.html (HTML reçu), .dom.html (DOM rendu).
// Aucun fichier JS de /_next/static n'est conservé.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import { CIBLES } from './pages.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const positionnels = []
const options = { masques: true, paralleles: 2, filtre: null, cible: null, base: null, etat: null }
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--sans-masques') options.masques = false
	else if (args[i] === '--paralleles') options.paralleles = Math.min(3, Number(args[++i]))
	else if (args[i] === '--filtre') options.filtre = args[++i]
	else if (args[i] === '--cible') options.cible = args[++i]
	else if (args[i] === '--base') options.base = args[++i]
	else if (args[i] === '--etat') options.etat = args[++i]
	else positionnels.push(args[i])
}
const [sortie] = positionnels
if (!sortie || !CIBLES[options.cible]) {
	console.error(`usage : node capturer.mjs <dossier-sortie> --cible ${Object.keys(CIBLES).join('|')} [--base URL] [--etat storageState.json] [--sans-masques] [--paralleles N] [--filtre texte]`)
	process.exit(2)
}
const BASE = (options.base ?? CIBLES[options.cible].base).replace(/\/$/, '')
const PAGES = CIBLES[options.cible].pages
const FIGER_IMAGES = !!CIBLES[options.cible].figerImages
const VUE_SEULE = !!CIBLES[options.cible].vueSeule
if (PAGES.some(p => p.auth) && !options.etat) console.log('attention : pas de --etat, les écrans connectés seront capturés déconnectés')
const TAILLES = {
	bureau: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
	tablette: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
	telephone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
}
const MESURES_BLOQUEES = /(^|\.)(umami\.wadefade\.fr|googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net)$/
// Réseau autorisé : la machine (apps et Strapi locaux, app.localhost pour la carte v2) et la lecture publique des médias R2. Tout le reste est bloqué
// et compté ; une seule requête vers un hôte formenu.fr / formenu.net fait échouer la capture (la réplique doit être autonome).
const HOTES_AUTORISES = new Set(['127.0.0.1', 'localhost', 'app.localhost', 'r2-formenu.andy-cinquin.fr'])
const DELAI_IMAGES = Number(process.env.FORMENU_DELAI_IMAGES ?? 400)
const PRODUCTION = /(^|\.)formenu\.(fr|net)$/
const HEURE_FIXE = new Date('2026-11-02T12:00:00+01:00').getTime()

const REGLES = options.masques && existsSync(join(ICI, 'masques.json')) ? JSON.parse(readFileSync(join(ICI, 'masques.json'), 'utf8')) : []
const reglesPour = (page, taille) => REGLES.filter(r => (!r.pages || r.pages.includes(page)) && (!r.tailles || r.tailles.includes(taille)) && (!r.cibles || r.cibles.includes(options.cible)))

const TRANCHE = 4000
const pause = ms => new Promise(r => setTimeout(r, ms))

// Masque tout ce qui ressemble à un secret avant écriture (jeton Strapi : longue suite hexadécimale).
const JETONS = [/\b[0-9a-f]{40,}\b/gi, /(bearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g]
const masquerSecrets = texte => {
	let n = 0
	let t = texte
	for (const re of JETONS) t = t.replace(re, (m, prefixe) => { n++; return (typeof prefixe === 'string' ? prefixe : '') + '<MASQUE>' })
	return { texte: t, masques: n }
}

const graine = () => {
	let a = 0x2f6e2b1
	Math.random = () => {
		a = (a + 0x6d2b79f5) | 0
		let t = Math.imul(a ^ (a >>> 15), 1 | a)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

async function capturerUne(navigateur, definition, taille) {
	const nomPage = definition.nom
	const url = `${BASE}${definition.chemin}`
	const contexte = await navigateur.newContext({
		...(definition.auth && options.etat ? { storageState: options.etat } : {}),
		...TAILLES[taille],
		deviceScaleFactor: 1,
		locale: 'fr-FR',
		timezoneId: 'Europe/Paris',
		colorScheme: 'light',
		reducedMotion: 'no-preference',
		serviceWorkers: 'block',
	})
	const journal = { mesures_bloquees: 0, non_get_bloquees: [], echecs: [], erreurs_console: 0, hotes: new Set(), requetes_production: [], hors_machine_bloquees: [] }
	await contexte.route('**/*', route => {
		const requete = route.request()
		const u = requete.url()
		if (u.startsWith('data:') || u.startsWith('blob:')) return route.continue()
		const hote = new URL(u).hostname
		journal.hotes.add(hote)
		if (requete.method() !== 'GET') {
			journal.non_get_bloquees.push(`${requete.method()} ${u.split('?')[0]}`)
			return route.abort('blockedbyclient')
		}
		if (MESURES_BLOQUEES.test(hote)) {
			journal.mesures_bloquees++
			return route.abort('blockedbyclient')
		}
		if (PRODUCTION.test(hote)) {
			journal.requetes_production.push(u.split('?')[0])
			return route.abort('blockedbyclient')
		}
		if (!HOTES_AUTORISES.has(hote)) {
			journal.hors_machine_bloquees.push(hote)
			return route.abort('blockedbyclient')
		}
		// Images retardées comme en production (réseau) : sans délai, Chromium rastérise parfois les fonds
		// avant la fin du chargement et garde un décodage différent (deux rendus stables, écart de 1 à 10 niveaux).
		if (DELAI_IMAGES && requete.resourceType() === 'image') return pause(DELAI_IMAGES).then(() => route.continue())
		return route.continue()
	})
	await contexte.addInitScript(graine)
	await contexte.clock.install({ time: HEURE_FIXE })
	await contexte.clock.pauseAt(HEURE_FIXE + 1000)

	const page = await contexte.newPage()
	page.on('console', m => { if (m.type() === 'error') journal.erreurs_console++ })
	page.on('requestfailed', r => {
		const f = r.failure()?.errorText ?? ''
		if (f.includes('BLOCKED_BY_CLIENT') || f === 'net::ERR_ABORTED') return
		journal.echecs.push(`${f} ${r.url().split('?')[0]}`)
	})
	const avancer = async (fois, ms = 250) => { for (let i = 0; i < fois; i++) await page.clock.fastForward(ms) }
	const repos = async () => {
		await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {})
		await page.evaluate(() => document.fonts.ready.then(() => true))
	}

	const reponse = await page.goto(url, { waitUntil: 'load', timeout: 60000 })
	const htmlServeur = reponse ? await reponse.text().catch(() => '') : ''
	await repos()
	await avancer(12)

	// Défilement par paliers : images paresseuses et entrées framer-motion.
	const hauteurVue = page.viewportSize().height
	for (let y = 0, tours = 0; tours < 200; tours++, y += Math.round(hauteurVue * 0.7)) {
		const total = await page.evaluate(v => { window.scrollTo({ top: v, behavior: 'instant' }); return document.documentElement.scrollHeight }, y)
		await pause(150)
		await avancer(1)
		if (y >= total) break
	}
	await repos()
	// Attente côté Node : dans la page, setTimeout et Date.now suivent l'horloge gelée et ne avancent pas.
	await page.evaluate(() => { for (const i of document.images) if (i.loading === 'lazy') i.loading = 'eager' })
	for (const limite = Date.now() + 20000; Date.now() < limite;) {
		if (!(await page.evaluate(() => [...document.images].some(i => !i.complete)))) break
		await pause(150)
	}
	const imagesNonChargees = await page.evaluate(async () => {
		const imgs = [...document.images]
		await Promise.all(imgs.filter(i => i.complete && i.naturalWidth).map(i => i.decode().catch(() => {})))
		return imgs.filter(i => !i.complete || !i.naturalWidth).map(i => (i.currentSrc || i.src).split('?')[0]).slice(0, 10)
	})
	await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
	await avancer(12)
	await repos()
	await avancer(4)
	if (definition.actions) {
		await definition.actions(page, { avancer, repos, pause })
		await repos()
		await avancer(8)
		await page.evaluate(() => { for (const i of document.images) if (i.loading === 'lazy') i.loading = 'eager' })
		for (const limite = Date.now() + 15000; Date.now() < limite;) {
			if (!(await page.evaluate(() => [...document.images].some(i => !i.complete)))) break
			await pause(150)
		}
	}
	// Source d'image figée (option figerImages de la cible) : la capture CDP au-delà de l'écran change la taille de la vue, ce qui relance le choix
	// dans srcset (et une nouvelle requête next/image, servie avec must-revalidate). L'image en cours de rechargement
	// était peinte vide dans deux prises de suite (onglets de la vitrine). On fige donc src = currentSrc, la source
	// déjà choisie pour cette taille d'écran : même fichier, mêmes pixels, plus de nouveau choix pendant la capture.
	// Seulement pour les cibles qui le demandent (vitrine) : la carte et l'admin gardent le chemin d'origine,
	// celui qui donne 0 pixel contre la prod.
	if (FIGER_IMAGES) await page.evaluate(() => {
		for (const i of document.images) {
			if (!i.currentSrc || !(i.srcset || i.parentElement?.tagName === 'PICTURE')) continue
			const choisie = i.currentSrc
			for (const s of i.parentElement?.tagName === 'PICTURE' ? i.parentElement.querySelectorAll('source') : []) s.remove()
			i.removeAttribute('srcset')
			i.removeAttribute('sizes')
			i.src = choisie
		}
	})
	for (const limite = Date.now() + 15000; Date.now() < limite;) {
		if (!(await page.evaluate(() => [...document.images].some(i => !i.complete)))) break
		await pause(150)
	}
	await pause(1200) // transitions CSS et WAAPI : temps réel, pas l'horloge simulée.
	// Toutes les images visibles décodées avant la première prise : une grande image paresseuse (onglets de la
	// vitrine) peut être chargée mais pas encore peinte, et deux prises « sans elle » se ressemblent.
	await page.evaluate(() => Promise.all([...document.images].filter(i => i.complete && i.naturalWidth).map(i => i.decode().catch(() => {}))))
	await pause(300)

	const regles = reglesPour(nomPage, taille)
	const aCacher = regles.filter(r => r.methode === 'cacher').map(r => r.selecteur)
	await page.evaluate(selecteurs => {
		// Zones de texte NextUI : transition-height de 100 ms relancée à chaque mesure de react-textarea-autosize ;
		// sans elle la hauteur est prise à mi-course (trois hauteurs différentes en trois captures).
		const feuille = document.createElement('style')
		feuille.textContent = `*{caret-color:transparent!important}textarea{transition:none!important}${selecteurs.length ? `${selecteurs.join(',')}{visibility:hidden!important}` : ''}`
		document.head.append(feuille)
		for (const a of document.getAnimations()) {
			if (a.effect?.getTiming?.().iterations === Infinity) a.cancel()
			else a.finish()
		}
		for (const e of document.querySelectorAll('body, body *')) if (e.scrollLeft || e.scrollTop) { e.scrollLeft = 0; e.scrollTop = 0 }
	}, aCacher)
	await pause(400)
	const zones = []
	for (const r of regles) {
		for (const loc of await page.locator(r.selecteur).all()) {
			const box = await loc.boundingBox().catch(() => null)
			zones.push({ selecteur: r.selecteur, methode: r.methode, boite: box })
		}
	}

	// Capture par tuiles CDP assemblées, prise jusqu'à deux fois identique octet par octet.
	const cdp = await contexte.newCDPSession(page)
	const prendre = async () => {
		const { w, h } = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }))
		const image = new PNG({ width: w, height: h })
		for (let y = 0; y < h; y += TRANCHE) {
			const hauteur = Math.min(TRANCHE, h - y)
			// Cibles « vueSeule » (admin) : au-delà de la vue seulement si la page la dépasse. Pour une page qui tient dans
			// la vue (tableaux de l'admin), captureBeyondViewport faisait peindre une prise sur deux sans la modale NextUI
			// ouverte (calque composité) dans l'admin v2 : douze prises sans paire identique. L'ancien admin recapturé avec
			// cette règle ne diffère de sa référence L1 que par le curseur de pagination (README, lots L6-L7). La carte et la
			// vitrine gardent le chemin d'origine : sur la carte, la barre de défilement apparaît sans captureBeyondViewport.
			const auDela = !VUE_SEULE || h > page.viewportSize().height || w > page.viewportSize().width
			const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: auDela, clip: { x: 0, y, width: w, height: hauteur, scale: 1 } })
			const tuile = PNG.sync.read(Buffer.from(data, 'base64'))
			if (tuile.width !== w || tuile.height !== hauteur) throw new Error(`tuile ${tuile.width}x${tuile.height} au lieu de ${w}x${hauteur}`)
			PNG.bitblt(tuile, image, 0, 0, w, hauteur, 0, y)
		}
		return PNG.sync.write(image)
	}
	// Signature du DOM (balises, attributs, styles en ligne, sans les scripts) : deux prises identiques ne suffisent pas
	// si le DOM bouge encore entre elles (curseur de pagination NextUI posé tard quand la machine est chargée).
	const signatureDom = () => page.evaluate(() => {
		const c = document.body.cloneNode(true)
		for (const s of c.querySelectorAll('script')) s.remove()
		return c.outerHTML
	})
	// Curseur de pagination NextUI : il n'apparaît (data-moving) qu'après l'IntersectionObserver, parfois tard quand
	// la machine est chargée. On attend qu'il soit posé, en avançant l'horloge de la page.
	for (let i = 0; i < 40 && await page.locator('[data-slot="cursor"]:not([data-moving])').count(); i++) {
		await avancer(2)
		await pause(250)
	}
	let precedente = await prendre()
	let domPrecedent = await signatureDom()
	let tampon = null
	let essais = 1
	for (; essais < 12; essais++) {
		// L'horloge de la page est arrêtée : sans l'avancer, un minuteur en attente (curseur de pagination NextUI,
		// transition d'onglet) donnerait deux images identiques d'un état intermédiaire.
		await avancer(4)
		await pause(800)
		const courante = await prendre()
		const domCourant = await signatureDom()
		if (essais >= 2 && courante.equals(precedente) && domCourant === domPrecedent) {
			// Contre-épreuve : le DOM ne doit plus bouger après la paire retenue (zone de texte NextUI redimensionnée
			// après coup, vue en passage 2 : deux prises identiques à 120 px puis 60 px dans le DOM final).
			await avancer(4)
			await pause(800)
			if ((await signatureDom()) === domCourant) { tampon = courante; break }
		}
		precedente = courante
		domPrecedent = domCourant
	}
	const stable = !!tampon
	tampon ??= precedente
	let decoupe = null
	if (definition.decoupe) {
		decoupe = await page.evaluate(sel => {
			const e = document.querySelector(sel)
			if (!e) return null
			const r = e.getBoundingClientRect()
			return { x: Math.max(0, Math.round(r.left + scrollX)), y: Math.max(0, Math.round(r.top + scrollY)), largeur: Math.round(r.width), hauteur: Math.round(r.height) }
		}, definition.decoupe)
		if (!decoupe || !decoupe.largeur || !decoupe.hauteur) throw new Error(`élément à découper introuvable : ${definition.decoupe}`)
		const entiere = PNG.sync.read(tampon)
		decoupe.largeur = Math.min(decoupe.largeur, entiere.width - decoupe.x)
		decoupe.hauteur = Math.min(decoupe.hauteur, entiere.height - decoupe.y)
		const recadree = new PNG({ width: decoupe.largeur, height: decoupe.hauteur })
		PNG.bitblt(entiere, recadree, decoupe.x, decoupe.y, decoupe.largeur, decoupe.hauteur, 0, 0)
		tampon = PNG.sync.write(recadree)
	}

	const relatif = join(taille, `${nomPage}.png`)
	const cible = join(sortie, relatif)
	mkdirSync(dirname(cible), { recursive: true })
	writeFileSync(cible, tampon)
	let secretsMasques = 0
	const ecrireTexte = (chemin, contenu) => { const m = masquerSecrets(contenu); secretsMasques += m.masques; writeFileSync(chemin, m.texte) }
	ecrireTexte(cible.replace(/\.png$/, '.txt'), await page.evaluate(() => document.body?.innerText ?? ''))
	ecrireTexte(cible.replace(/\.png$/, '.serveur.html'), htmlServeur)
	ecrireTexte(cible.replace(/\.png$/, '.dom.html'), await page.content())
	const dimensions = await page.evaluate(() => ({ largeur: document.documentElement.scrollWidth, hauteur: document.documentElement.scrollHeight }))
	const fixes = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed').map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.y * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10, ...[...e.querySelectorAll('img')].map(i => (i.currentSrc.match(/w=\d+/) ?? [''])[0] + ':' + i.naturalWidth)].join(',') }))
	const vue = await page.evaluate(() => ({ innerHeight, innerWidth, vv: visualViewport?.height, scrollY }))
	await contexte.close()
	return {
		fichier: relatif, page: nomPage, url, taille,
		statut: reponse?.status(), url_finale: page.url(), dimensions,
		essais_capture: essais + 1, capture_stable: stable, images_non_chargees: imagesNonChargees, zones_masquees: zones, decoupe,
		fixes, vue, connecte: !!(definition.auth && options.etat), v2: definition.v2 ?? null,
		sha256: createHash('sha256').update(tampon).digest('hex'),
		sha256_texte: createHash('sha256').update(readFileSync(cible.replace(/\.png$/, '.txt'))).digest('hex'),
		secrets_masques_dans_les_fichiers: secretsMasques,
		...journal, hotes: [...journal.hotes].sort(), hors_machine_bloquees: [...new Set(journal.hors_machine_bloquees)].sort(),
	}
}

const travaux = []
for (const definition of PAGES) for (const taille of Object.keys(TAILLES)) {
	if (!options.filtre || `${taille}/${definition.nom}`.includes(options.filtre)) travaux.push([definition, taille])
}

mkdirSync(sortie, { recursive: true })
const navigateur = await chromium.launch({ args: ['--font-render-hinting=none', '--force-color-profile=srgb', '--disable-lcd-text', '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-partial-raster', '--disable-gpu-rasterization', '--disable-image-animation-resync', ...(process.env.FORMENU_DRAPEAUX ? process.env.FORMENU_DRAPEAUX.split(' ') : [])] })
const resultats = []
const erreurs = []
let suivant = 0
await Promise.all(Array.from({ length: options.paralleles }, async () => {
	while (suivant < travaux.length) {
		const [definition, taille] = travaux[suivant++]
		const nom = definition.nom
		const debut = Date.now()
		try {
			let r = await capturerUne(navigateur, definition, taille)
			for (let reprise = 1; reprise <= 2 && r.images_non_chargees.length; reprise++) {
				console.log(`reprise ${reprise} ${taille}/${nom} : ${r.images_non_chargees.length} image(s) non chargée(s)`)
				r = await capturerUne(navigateur, definition, taille)
			}
			resultats.push(r)
			if (!r.capture_stable) erreurs.push({ nom, taille, erreur: 'capture instable : pas deux prises identiques (pixels et DOM)' })
			if (r.requetes_production.length) erreurs.push({ nom, taille, erreur: `requêtes vers la production : ${r.requetes_production.slice(0, 5).join(', ')}` })
			console.log(`ok ${taille}/${nom} ${r.statut} ${r.dimensions.largeur}x${r.dimensions.hauteur} essais=${r.essais_capture}${r.capture_stable ? '' : ' INSTABLE'} ${Date.now() - debut}ms`)
		} catch (e) {
			erreurs.push({ nom, taille, erreur: String(e).slice(0, 400) })
			console.log(`ECHEC ${taille}/${nom} ${String(e).slice(0, 200)}`)
		}
	}
}))
const version = navigateur.version()
await navigateur.close()
if (options.filtre && existsSync(join(sortie, 'manifeste.json'))) {
	const refaites = new Set(resultats.map(r => r.fichier))
	for (const c of JSON.parse(readFileSync(join(sortie, 'manifeste.json'), 'utf8')).captures) if (!refaites.has(c.fichier)) resultats.push(c)
}
resultats.sort((a, b) => a.fichier.localeCompare(b.fichier))
writeFileSync(join(sortie, 'manifeste.json'), JSON.stringify({
	date: new Date().toISOString(), heure_fixe_navigateur: new Date(HEURE_FIXE).toISOString(),
	playwright: JSON.parse(readFileSync([join(ICI, 'node_modules/playwright/package.json'), join(ICI, '../node_modules/playwright/package.json')].find(existsSync), 'utf8')).version, chromium: version,
	tailles: TAILLES, masques_appliques: options.masques, regles: REGLES, captures: resultats, erreurs,
}, null, 2))
console.log(`${resultats.length} captures, ${erreurs.length} échecs`)
process.exit(erreurs.length ? 1 : 0)
