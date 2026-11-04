#!/usr/bin/env node
/**
 * Images de la vitrine (landing) refaites depuis la v2 RÉELLE, sur une base LOCALE seedée : admin du compte de test
 * au nom fictif (scripts/e2e/compte-test.ts : Camille Martin) et carte publique du restaurant fictif « Le Cormoran
 * Bleu ». Captures Playwright uniquement (aucune image générée), compositions faites avec sharp.
 *
 *   node scripts/demo/captures-vitrine.mjs [http://localhost:3360]
 *
 * Prérequis : `npm run seed` puis `npx tsx scripts/e2e/compte-test.ts` (le seed détache le compte de test du
 * restaurant de démo), serveur `npm run dev` lancé. localhost et non 127.0.0.1 : Next 16 bloque en développement
 * les ressources demandées depuis une autre origine (allowedDevOrigins), la page ne s'hydraterait pas.
 * Les captures de /demo restent faites par scripts/demo/captures-admin.mjs.
 *
 * Écrit :
 * - src/images/vitrine/1 - ForMenu - {Facile,Intelligent,Legal,Malin,Pratique}.webp : admin, 1920 × 1080 ;
 *   1 - ForMenu - Sur-Mesure.webp : 1250 × 844 (mêmes rapports que les maquettes d'origine) ;
 * - src/images/vitrine/carte-mobile/*.webp : carte publique sur téléphone (390 × 844 en CSS, rendu × 2), et deux
 *   écrans de l'admin sur téléphone (admin-*.webp : ingrédient désactivé, QR code) ;
 * - src/images/vitrine/Ilustration.webp : écran d'admin + téléphone, fond transparent, 2041 × 1253 ;
 * - public/Plaquette présentation - Print.png : plaquette 1748 × 2480 (A5 à 300 ppp), rendue depuis du HTML.
 *   Seule la plaquette charge des polices de Google Fonts (Lexend, Inter) ; toutes les autres pages bloquent
 *   les hôtes extérieurs. Sans réseau, la plaquette prend la police de repli.
 * Identifiants lus dans .env.local, jamais affichés.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import QRCode from 'qrcode'
import sharp from 'sharp'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const VITRINE = path.join(RACINE, 'src/images/vitrine')
const MOBILE = path.join(VITRINE, 'carte-mobile')
const PLAQUETTE = path.join(RACINE, 'public/Plaquette présentation - Print.png')
const env = Object.fromEntries(
	readFileSync(path.join(RACINE, '.env.local'), 'utf8')
		.split('\n')
		.filter(l => /^[A-Z0-9_]+=/.test(l))
		.map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
)
const base = process.argv[2] || 'http://localhost:3360'
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
	throw new Error('captures refusées hors de la machine')
const CARTE = `${base}/carte/le-cormoran-bleu`
const LOCAL = ['127.0.0.1', 'localhost']
/** Adresse publique de la carte de démo en production (repli de src/lib/gestion/lienCarte.ts). */
const ADRESSE_PROD = 'https://app.formenu.fr/le-cormoran-bleu'

// Chromium complet (channel « chromium ») et non le headless shell, qui n'embarque que l'anglais : avec --lang,
// les champs de date affichent « jj/mm/aaaa » et non « dd/mm/yyyy ».
const navigateur = await chromium.launch({
	channel: 'chromium',
	args: ['--lang=fr-FR'],
	env: { ...process.env, LANG: 'fr_FR.UTF-8' },
})

/** Contexte de navigateur qui n'atteint que la machine locale. */
async function contexte(options) {
	const c = await navigateur.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris', ...options })
	await c.route('**/*', r => (LOCAL.includes(new URL(r.request().url()).hostname) ? r.continue() : r.abort()))
	// Aucune attente sans fin : une étape bloquée échoue au bout d'une minute.
	c.setDefaultTimeout(60000)
	return c
}

/** Page prête à capturer : polices et images chargées, rien de propre au développement, aucun toast. */
async function pret(page, nom) {
	// Indicateur de Next en développement (bouton « N ») et barre d'outils de Payload : jamais dans une capture.
	await page.addStyleTag({
		content: 'nextjs-portal, #payload-toolbar, .payload-toolbar { display: none !important; }',
	})
	await page.evaluate(async () => {
		await document.fonts.ready
		// Images différées (loading="lazy") hors de l'écran : jamais chargées, on ne les attend pas.
		const visibles = [...document.images].filter(i => {
			const r = i.getBoundingClientRect()
			return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
		})
		await Promise.all(
			visibles.map(i =>
				i.complete
					? i.decode().catch(() => {})
					: new Promise(ok => {
							i.addEventListener('load', ok, { once: true })
							i.addEventListener('error', ok, { once: true })
						})
			)
		)
	})
	await page.waitForTimeout(1200)
	if (await page.getByTestId('invitation-tutoriel').count()) throw new Error(`${nom} : invitation au tutoriel présente`)
	if (await page.locator('.Toastify__toast').count()) throw new Error(`${nom} : un toast est affiché`)
	const casses = await page.evaluate(() =>
		[...document.images]
			.filter(i => {
				const r = i.getBoundingClientRect()
				return r.width > 0 && r.bottom > 0 && r.top < innerHeight && i.naturalWidth === 0
			})
			.map(i => i.src)
	)
	if (casses.length) throw new Error(`${nom} : images non chargées ${casses.join(', ')}`)
}

async function webp(png, fichier, largeur, hauteur) {
	await sharp(png).resize(largeur, hauteur, { fit: 'cover', position: 'top' }).webp({ quality: 84 }).toFile(fichier)
	console.log(`ok ${path.relative(RACINE, fichier)}`)
}

/** Tutoriel de l'admin : ni invitation ni visite guidée dans les captures (même principe que captures-admin.mjs). */
async function sansTutoriel(c) {
	await c.addInitScript(() => {
		const lire = Storage.prototype.getItem
		Storage.prototype.getItem = function (cle) {
			if (typeof cle === 'string' && cle.startsWith('formenu:tutoriel:')) {
				return cle.includes(':visite:') ? null : JSON.stringify({ termines: [], invitationFermee: true })
			}
			return lire.call(this, cle)
		}
	})
}

async function connecter(page) {
	await page.goto(`${base}/admin/connexion`, { waitUntil: 'networkidle' })
	await page.locator('#email').fill(env.FORMENU_E2E_EMAIL)
	await page.locator('#password').fill(env.FORMENU_E2E_PASSWORD)
	await page.locator('button[type="submit"]').click()
	await page.waitForURL(u => u.pathname === '/admin', { timeout: 60000 })
}

/**
 * Fenêtre d'un ingrédient ouverte depuis la liste ; `desactiver` bascule l'interrupteur sur « non » sans
 * enregistrer : la base n'est pas modifiée.
 */
async function ouvrirIngredient(page, nom, desactiver) {
	await page.getByPlaceholder(/Rechercher un ingrédient/).fill(nom)
	const ligne = page.getByRole('row').filter({ hasText: nom })
	await ligne.first().waitFor()
	await ligne.first().getByTitle("Modifier l'ingredient").click()
	await page.locator('[role="dialog"]').first().waitFor()
	if (desactiver)
		await page
			.locator('[role="dialog"] [role="switch"], [role="dialog"] input[type="checkbox"]')
			.first()
			.click({ force: true })
}

/**
 * Fenêtre du QR code d'une carte. En local, le QR code porte l'adresse de la machine : on montre celui de la
 * production, calculé avec les mêmes options que src/lib/gestion/qrCarte.ts, pour qu'un visiteur qui le scanne
 * sur la landing tombe sur la vraie carte de démo.
 */
async function montrerQr(page) {
	await page.getByRole('button', { name: 'QR code' }).first().click()
	await page.locator('[role="dialog"] img[alt^="QR code"]').waitFor()
	const svg = await QRCode.toString(ADRESSE_PROD, {
		errorCorrectionLevel: 'M',
		margin: 2,
		color: { dark: '#082f49', light: '#ffffff' },
		type: 'svg',
	})
	await page.evaluate(
		({ src, adresse }) => {
			const dialogue = document.querySelector('[role="dialog"]')
			dialogue.querySelector('img[alt^="QR code"]').src = src
			for (const p of dialogue.querySelectorAll('p'))
				if (/^https?:\/\//.test(p.textContent.trim())) p.textContent = adresse
		},
		{ src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, adresse: ADRESSE_PROD }
	)
}

// ─── Admin (arguments de la landing) ────────────────────────────────────────────────────────────────────────────
// Rendu 1440 × 810 en CSS × 4/3 = 1920 × 1080 : texte lisible une fois l'image réduite à ~1085 px sur la landing.
const ADMIN = [
	{
		nom: 'Sur-Mesure',
		// Couleur, image et description de la carte : ce qui rend chaque carte propre au restaurant.
		chemin: '/admin/cartes/5/modifier',
		onglet: 'Informations et apparence',
		vue: { width: 1250, height: 844 },
		echelle: 1,
		taille: [1250, 844],
	},
	{
		nom: 'Pratique',
		// Un ingrédient en rupture se désactive : les plats qui le contiennent disparaissent de la carte.
		chemin: '/admin/ingredients',
		ingredient: 'Pain de seigle',
		// Interrupteur basculé sur « non » dans la fenêtre, sans enregistrer : la base n'est pas modifiée.
		desactiver: true,
	},
	{ nom: 'Facile', chemin: '/admin/cartes/5/modifier' },
	{ nom: 'Intelligent', chemin: '/admin/tutoriel' },
	// Le QR code à imprimer une fois pour toutes : plus d'imprimeur à chaque changement de carte.
	{ nom: 'Malin', chemin: '/admin/cartes', qr: true },
	// Fenêtre des allergènes du burger (5 allergènes cochés).
	{ nom: 'Legal', chemin: '/admin/plats', plat: 'Burger du Cormoran', allergenes: true },
]

const admin = await contexte({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 })
await sansTutoriel(admin)
let ecranAdmin
try {
	const page = await admin.newPage()
	await connecter(page)

	for (const e of ADMIN) {
		const vue = e.vue ?? { width: 1440, height: 810 }
		await page.setViewportSize(vue)
		await page.goto(`${base}${e.chemin}`, { waitUntil: 'networkidle' })
		if (!(await page.locator('body').innerText()).includes('Cormoran Bleu'))
			throw new Error(`${e.nom} : restaurant de démo absent (compte de test détaché ? relancer compte-test.ts)`)
		if (e.onglet) {
			await page.getByRole('tab', { name: e.onglet }).click()
			await page.getByRole('tabpanel', { name: e.onglet }).waitFor()
		}
		if (e.ingredient) await ouvrirIngredient(page, e.ingredient, e.desactiver)
		if (e.qr) await montrerQr(page)
		if (e.plat) {
			// Recherche d'abord : le tableau derrière la fenêtre ne montre que ce plat.
			await page.getByPlaceholder('Rechercher un plat...').fill(e.plat)
			await page.getByRole('row').filter({ hasText: e.plat }).first().waitFor()
			await page.getByRole('button', { name: `Modifier le plat ${e.plat}`, exact: true }).click()
			await page.locator('[role="dialog"]').first().waitFor()
			if (e.allergenes) {
				await page.getByRole('button', { name: 'Modifier les allergènes' }).click()
				// La fenêtre du plat bascule sur la grille des allergènes (même fenêtre, pas une seconde).
				await page.getByRole('button', { name: 'Modifier les allergènes' }).waitFor({ state: 'hidden' })
				await page.locator('[role="dialog"] img[src*="/icons/allergens/"]').first().waitFor()
			}
		}
		// Souris hors des boutons : aucun survol ni info-bulle.
		await page.mouse.move(vue.width / 2, 2)
		await pret(page, e.nom)
		const png = await page.screenshot({ animations: 'disabled' })
		const [l, h] = e.taille ?? [1920, 1080]
		await webp(png, path.join(VITRINE, `1 - ForMenu - ${e.nom}.webp`), l, h)
	}

	// Écran de la composition du hero : le tableau de bord, dont le coin bas droit reste vide pour le badge
	// « Gratuit et open source » posé par Hero.tsx.
	await page.setViewportSize({ width: 1440, height: 822 })
	await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
	await page.mouse.move(720, 2)
	await pret(page, 'tableau de bord')
	ecranAdmin = await page.screenshot({ animations: 'disabled' })
} finally {
	await admin.close()
}

// ─── Carte publique sur téléphone ───────────────────────────────────────────────────────────────────────────────
// Capture de la fenêtre seulement (jamais fullPage) : 390 × 844, comme un iPhone récent.
const MOBILES = [
	{ nom: 'carte-accueil', chemin: '' },
	{ nom: 'carte-entrees', chemin: '/2' },
	// Plat déplié : photo, description, prix, ingrédients et allergènes, le tout dans l'écran (description courte).
	{ nom: 'carte-plat-allergenes', chemin: '/11', plat: 'Tagliatelles fraîches à la tomate' },
	// Filtres de la carte : régime (végétarien coché) et allergènes à éviter.
	{ nom: 'carte-filtres', chemin: '/11', filtres: true },
]
const telephone = await contexte({
	viewport: { width: 390, height: 844 },
	deviceScaleFactor: 2,
	isMobile: true,
	hasTouch: true,
})
let ecranTelephone
try {
	const page = await telephone.newPage()
	for (const m of MOBILES) {
		await page.goto(`${CARTE}${m.chemin}`, { waitUntil: 'networkidle' })
		if (m.plat) {
			const carte = page.getByRole('button').filter({ has: page.getByRole('heading', { name: m.plat }) })
			await carte.click()
			await page.getByText('Allergènes présents dans le plat').waitFor()
			// Haut de page gardé (en-tête du restaurant et section) ; défilement minimal seulement si la ligne des
			// allergènes sortait de l'écran. Le titre du plat doit rester sous la barre du haut (~100 px).
			const hors = await page.evaluate(nom => {
				window.scrollTo(0, 0)
				const h = [...document.querySelectorAll('h3')].find(e => e.textContent?.trim() === nom)
				const bas = h.closest('button').getBoundingClientRect().bottom
				if (bas > window.innerHeight - 16) window.scrollBy(0, bas - window.innerHeight + 16)
				return h.getBoundingClientRect().top < 100
			}, m.plat)
			if (hors) throw new Error(`${m.nom} : la fiche du plat ne tient pas dans l'écran`)
		}
		if (m.filtres) {
			// Bouton loupe de la barre du haut : son icône est un masque CSS (aucun texte à viser).
			await page.locator('button.btn-nav:has(div[style*="magnifying-glass"])').click()
			const vegetarien = page.locator('div.col-span-3').filter({ hasText: /^Végétarien$/ })
			await vegetarien.locator('button').click()
			await page.evaluate(() => window.scrollTo(0, 0))
		}
		await pret(page, m.nom)
		const png = await page.screenshot({ animations: 'disabled' })
		await webp(png, path.join(MOBILE, `${m.nom}.webp`), 780, 1688)
		if (m.plat) ecranTelephone = png
	}

	// Admin sur téléphone, pour les arguments qui se passent côté restaurateur (onglets Pratique et Malin) : la
	// désactivation d'un ingrédient en rupture et le QR code à imprimer une fois pour toutes.
	await sansTutoriel(telephone)
	await connecter(page)
	const ADMIN_MOBILE = [
		{ nom: 'admin-ingredient-desactive', chemin: '/admin/ingredients', ingredient: 'Pain de seigle' },
		{ nom: 'admin-qr-code', chemin: '/admin/cartes', qr: true },
	]
	for (const m of ADMIN_MOBILE) {
		await page.goto(`${base}${m.chemin}`, { waitUntil: 'networkidle' })
		if (m.ingredient) await ouvrirIngredient(page, m.ingredient, true)
		if (m.qr) await montrerQr(page)
		await pret(page, m.nom)
		const png = await page.screenshot({ animations: 'disabled' })
		await webp(png, path.join(MOBILE, `${m.nom}.webp`), 780, 1688)
	}
} finally {
	await telephone.close()
}

// ─── Composition du hero : écran d'admin + téléphone ────────────────────────────────────────────────────────────
// Même cadrage que l'illustration d'origine (2041 × 1253, fond transparent) : écran à droite, téléphone à gauche
// qui le chevauche, cadres gris clair, coins arrondis, ombre légère.
const L = 2041
const H = 1253
const ECRAN = { x: 120, y: 24, l: 1897, h: 1110, bord: 14, barre: 44, rayon: 22 }
const TEL = { x: 24, y: 300, l: 440, h: 930, bord: 14, rayon: 52 }

function ombre({ x, y, l, h, rayon }) {
	return Buffer.from(
		`<svg width="${L}" height="${H}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="f" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="14"/></filter></defs><rect x="${x}" y="${y + 10}" width="${l}" height="${h}" rx="${rayon}" fill="#0f172a" fill-opacity="0.22" filter="url(#f)"/></svg>`
	)
}
function cadre({ x, y, l, h, rayon }, couleur) {
	return Buffer.from(
		`<svg width="${L}" height="${H}" xmlns="http://www.w3.org/2000/svg"><rect x="${x}" y="${y}" width="${l}" height="${h}" rx="${rayon}" fill="${couleur}"/></svg>`
	)
}
async function arrondi(png, l, h, rayon) {
	const masque = Buffer.from(
		`<svg width="${l}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="${l}" height="${h}" rx="${rayon}" fill="#fff"/></svg>`
	)
	return sharp(png)
		.resize(l, h, { fit: 'cover', position: 'top' })
		.composite([{ input: masque, blend: 'dest-in' }])
		.png()
		.toBuffer()
}
{
	const ie = { x: ECRAN.x + ECRAN.bord, y: ECRAN.y + ECRAN.bord + ECRAN.barre }
	const le = ECRAN.l - 2 * ECRAN.bord
	const he = ECRAN.h - 2 * ECRAN.bord - ECRAN.barre
	const barre = Buffer.from(
		`<svg width="${le}" height="${ECRAN.barre}" xmlns="http://www.w3.org/2000/svg"><rect width="${le}" height="${ECRAN.barre + 20}" rx="10" fill="#0c1a2e"/>${[0, 1, 2].map(i => `<circle cx="${30 + i * 28}" cy="${ECRAN.barre / 2}" r="8" fill="${['#f3f4f6', '#cbd5e1', '#94a3b8'][i]}"/>`).join('')}</svg>`
	)
	const it = { x: TEL.x + TEL.bord, y: TEL.y + TEL.bord }
	const lt = TEL.l - 2 * TEL.bord
	const ht = TEL.h - 2 * TEL.bord
	// Barre d'état du téléphone (encoche comprise) : la capture commence dessous et l'encoche ne cache plus les
	// icônes de l'en-tête de la carte.
	const etat = 44
	const encoche = Buffer.from(
		`<svg width="${lt}" height="${etat}" xmlns="http://www.w3.org/2000/svg"><rect width="${lt}" height="${etat}" fill="#111827"/><rect x="${lt / 2 - 55}" y="10" width="110" height="26" rx="13" fill="#000"/></svg>`
	)
	const fondTel = Buffer.from(
		`<svg width="${lt}" height="${ht}" xmlns="http://www.w3.org/2000/svg"><rect width="${lt}" height="${ht}" rx="${TEL.rayon - TEL.bord}" fill="#111827"/></svg>`
	)
	const capture = await sharp(ecranTelephone)
		.resize(lt, ht - etat, { fit: 'cover', position: 'top' })
		.png()
		.toBuffer()
	const ecranTel = await arrondi(
		await sharp(fondTel)
			.composite([{ input: capture, left: 0, top: etat }])
			.png()
			.toBuffer(),
		lt,
		ht,
		TEL.rayon - TEL.bord
	)
	await sharp({ create: { width: L, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
		.composite([
			{ input: ombre(ECRAN), left: 0, top: 0 },
			{ input: cadre(ECRAN, '#d7dbe2'), left: 0, top: 0 },
			{ input: barre, left: ie.x, top: ECRAN.y + ECRAN.bord },
			{ input: await arrondi(ecranAdmin, le, he, 6), left: ie.x, top: ie.y },
			{ input: ombre(TEL), left: 0, top: 0 },
			{ input: cadre(TEL, '#1f2937'), left: 0, top: 0 },
			{ input: ecranTel, left: it.x, top: it.y },
			{ input: encoche, left: it.x, top: it.y },
		])
		.webp({ quality: 88, alphaQuality: 100 })
		.toFile(path.join(VITRINE, 'Ilustration.webp'))
	console.log('ok src/images/vitrine/Ilustration.webp')
}

// ─── Plaquette imprimable ───────────────────────────────────────────────────────────────────────────────────────
const ARGUMENTS = [
	{
		titre: 'Révolutionnaire !',
		texte:
			'Découvrez une expérience inédite, conçue pour répondre aux besoins de chacun et pour apporter une toute nouvelle façon de consulter une carte.',
	},
	{
		titre: 'Pratique !',
		texte:
			"En cas de rupture de stock, plus besoin de prévenir chaque client qu'un plat n'est plus disponible : désactivez l'ingrédient ou le plat dans l'application et le tour est joué ! Cela évite les frustrations et améliore la réputation du restaurant.",
		droite: true,
	},
	{
		titre: 'Sur-mesure !',
		texte:
			'Votre carte garde votre identité : logo, couleur, image et description se règlent en quelques clics pour que la carte en ligne vous ressemble.',
	},
	{ composition: true },
	{
		titre: 'Intelligent !',
		texte:
			"Une modification de carte est en ligne immédiatement, sans repasser par l'imprimeur : le QR code posé sur vos tables ne change pas. Un tutoriel intégré vous guide pas à pas dans chaque partie de l'administration.",
		droite: true,
	},
	{
		titre: 'Facile !',
		texte:
			'Une expérience simple, fluide et naturelle pour les clients comme pour les restaurateurs : sections et plats se rangent par glisser-déposer. La prise en main est rapide et intuitive pour tous !',
	},
	{
		titre: 'Polyvalent !',
		texte:
			"La carte s'adapte à tous les écrans, quelle que soit leur taille : téléphone, tablette ou ordinateur. Vos clients filtrent les plats selon leur régime et leurs allergies.",
		droite: true,
	},
]
{
	const illustration = (await sharp(path.join(VITRINE, 'Ilustration.webp')).png().toBuffer()).toString('base64')
	const logo = readFileSync(path.join(RACINE, 'public/logo.svg')).toString('base64')
	const echapper = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
	const blocs = ARGUMENTS.map(a =>
		a.composition
			? `<div class="compo"><img src="data:image/png;base64,${illustration}" alt=""><div class="marque"><img src="data:image/svg+xml;base64,${logo}" alt=""><span>For<b>Me</b>nu</span></div></div>`
			: `<section class="${a.droite ? 'droite' : ''}"><h2>${echapper(a.titre)}</h2><p>${echapper(a.texte)}</p></section>`
	).join('')
	const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Lexend:wght@400;600;700&display=block">
<style>
	* { box-sizing: border-box; margin: 0; }
	html, body { width: 1748px; height: 2480px; }
	body { position: relative; overflow: hidden; background: #fff; color: #0f172a;
		font-family: Inter, 'Montserrat', system-ui, sans-serif; padding: 110px 190px 90px; display: flex; flex-direction: column; gap: 36px; }
	.tache { position: absolute; border-radius: 50%; background: #eef2ff; z-index: -1; }
	section h2 { font-family: Lexend, 'Montserrat', sans-serif; font-weight: 700; font-size: 60px; letter-spacing: -0.5px; color: #0f172a; }
	section h2::after { content: ''; display: block; width: 90px; height: 8px; border-radius: 4px; background: #4f46e5; margin-top: 10px; }
	section.droite { text-align: right; }
	section.droite h2::after { margin-left: auto; }
	section p { margin-top: 14px; font-size: 31px; line-height: 1.5; color: #334155; }
	.compo { position: relative; margin: 0 200px 56px; }
	.compo > img { width: 100%; display: block; }
	.marque { position: absolute; right: 0; bottom: -40px; display: flex; align-items: center; gap: 22px; background: #fff;
		padding: 16px 30px; border-radius: 999px; box-shadow: 0 18px 40px rgba(15, 23, 42, 0.12); }
	.marque img { height: 90px; }
	.marque span { font-family: Lexend, 'Montserrat', sans-serif; font-size: 60px; color: #0c1a2e; }
	footer { margin-top: auto; text-align: center; font-family: Lexend, 'Montserrat', sans-serif; font-size: 34px; color: #4f46e5; }
	footer b { color: #0f172a; }
</style></head><body>
<div class="tache" style="width:1100px;height:900px;left:-520px;top:-380px"></div>
<div class="tache" style="width:900px;height:900px;right:-520px;top:1150px"></div>
<div class="tache" style="width:800px;height:700px;left:-440px;bottom:-300px"></div>
${blocs}
<footer><b>Gratuit et open source</b> · formenu.fr</footer>
</body></html>`
	const c = await navigateur.newContext({ viewport: { width: 1748, height: 2480 }, deviceScaleFactor: 1 })
	// Google Fonts seulement, pour Lexend et Inter (polices de la vitrine) : rien d'autre ne sort de la machine.
	await c.route('**/*', r => {
		const h = new URL(r.request().url()).hostname
		return ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(h) || r.request().url().startsWith('data:')
			? r.continue()
			: r.abort()
	})
	try {
		const page = await c.newPage()
		await page.setContent(html, { waitUntil: 'networkidle' })
		await page.evaluate(() => document.fonts.ready)
		// Les taches de fond débordent volontairement : seul le pied de page (dernier bloc) doit tenir dans la page.
		const bas = await page.evaluate(() => {
			const f = document.querySelector('footer')
			// Hauteur naturelle du contenu, même si le pied de page est poussé en bas par margin-top: auto.
			const blocs = [...document.body.children].filter(e => !e.classList.contains('tache'))
			return Math.max(...blocs.map(e => e.getBoundingClientRect().bottom), f.getBoundingClientRect().bottom)
		})
		if (bas > 2480 - 60) throw new Error(`plaquette : le contenu dépasse la page (${Math.round(bas)} px)`)
		await page.screenshot({ path: PLAQUETTE })
		console.log('ok public/Plaquette présentation - Print.png')
	} finally {
		await c.close()
	}
}

await navigateur.close()
