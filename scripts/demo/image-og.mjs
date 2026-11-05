#!/usr/bin/env node
/**
 * Image de partage (Open Graph, Twitter) de formenu.fr et des cartes sans image : 1200 × 630, rendue depuis du HTML
 * avec Playwright. Même charte que la plaquette (scripts/demo/captures-vitrine.mjs) : fond blanc, taches indigo-50,
 * titres en Lexend, accent indigo-600, logo ForMenu et illustration de la landing (src/images/vitrine/Ilustration.webp).
 *
 *   node scripts/demo/image-og.mjs
 *
 * Aucun serveur nécessaire. Seules les polices Google Fonts (Lexend, Inter) sont chargées : rien d'autre ne sort de
 * la machine. Écrit public/images/og-formenu-v3.png (nom nouveau : les réseaux gardent en cache les anciennes images
 * og-formenu.png et og-formenu-v3.png, qui parlaient d'open source). L'adresse de l'image est dans src/lib/seo.ts (IMAGE_OG).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import sharp from 'sharp'

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SORTIE = path.join(RACINE, 'public/images/og-formenu-v3.png')
const LARGEUR = 1200
const HAUTEUR = 630

const illustration = (await sharp(path.join(RACINE, 'src/images/vitrine/Ilustration.webp')).png().toBuffer()).toString(
	'base64'
)
const logo = readFileSync(path.join(RACINE, 'public/logo.svg')).toString('base64')

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Lexend:wght@400;600;700&display=block">
<style>
	* { box-sizing: border-box; margin: 0; }
	html, body { width: ${LARGEUR}px; height: ${HAUTEUR}px; }
	body { position: relative; overflow: hidden; background: #fff; color: #0f172a; font-family: Inter, system-ui, sans-serif; }
	.tache { position: absolute; border-radius: 50%; background: #eef2ff; }
	.texte { position: absolute; left: 64px; top: 58px; width: 560px; }
	.marque { display: flex; align-items: center; gap: 14px; }
	.marque img { height: 58px; }
	.marque span { font-family: Lexend, sans-serif; font-size: 40px; color: #0c1a2e; }
	h1 { margin-top: 44px; font-family: Lexend, sans-serif; font-weight: 700; font-size: 46px; line-height: 1.16;
		letter-spacing: -0.8px; color: #0f172a; }
	h1 em { font-style: normal; color: #4f46e5; }
	h1::after { content: ''; display: block; width: 90px; height: 8px; border-radius: 4px; background: #4f46e5; margin-top: 22px; }
	p { margin-top: 22px; font-size: 20px; line-height: 1.45; color: #334155; }
	.pied { position: absolute; left: 64px; bottom: 44px; display: flex; gap: 12px; align-items: center; }
	.pastille { display: inline-flex; align-items: center; gap: 8px; padding: 9px 18px; border-radius: 999px;
		background: #fff; box-shadow: 0 10px 26px rgba(15, 23, 42, 0.10); border: 1px solid rgba(15, 23, 42, 0.06);
		font-family: Lexend, sans-serif; font-size: 20px; color: #0f172a; }
	.pastille b { color: #4f46e5; font-weight: 600; }
	.illustration { position: absolute; right: -36px; top: 128px; width: 600px; }
</style></head><body>
<div class="tache" style="width:620px;height:560px;right:-160px;top:-240px"></div>
<div class="tache" style="width:520px;height:460px;left:-300px;bottom:-280px"></div>
<div class="texte">
	<div class="marque"><img src="data:image/svg+xml;base64,${logo}" alt=""><span>For<b>Me</b>nu</span></div>
	<h1>La carte digitale<br><em>gratuite</em><br>pour les restaurants</h1>
	<p>QR code, allergènes et régimes, mise à jour instantanée,<br>tutoriel guidé.</p>
</div>
<div class="pied">
	<span class="pastille"><b>Gratuit</b> · démo publique</span>
	<span class="pastille">formenu.fr</span>
</div>
<img class="illustration" src="data:image/png;base64,${illustration}" alt="">
</body></html>`

const navigateur = await chromium.launch()
try {
	const c = await navigateur.newContext({ viewport: { width: LARGEUR, height: HAUTEUR }, deviceScaleFactor: 1 })
	await c.route('**/*', r => {
		const u = r.request().url()
		return ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(new URL(u).hostname) || u.startsWith('data:')
			? r.continue()
			: r.abort()
	})
	const page = await c.newPage()
	await page.setContent(html, { waitUntil: 'networkidle' })
	await page.evaluate(() => document.fonts.ready)
	// Le texte ne doit ni déborder de l'image ni passer sous les pastilles du pied.
	const { basTexte, hautPied } = await page.evaluate(() => ({
		basTexte: document.querySelector('.texte').getBoundingClientRect().bottom,
		hautPied: document.querySelector('.pied').getBoundingClientRect().top,
	}))
	if (basTexte > hautPied - 12) throw new Error(`image OG : le texte touche le pied (${Math.round(basTexte)} px)`)
	const png = await page.screenshot({ type: 'png' })
	await sharp(png).png({ compressionLevel: 9, palette: false }).toFile(SORTIE)
	const { width, height } = await sharp(SORTIE).metadata()
	if (width !== LARGEUR || height !== HAUTEUR) throw new Error(`image OG : ${width} × ${height}`)
	console.log(`ok public/images/og-formenu-v3.png (${width} × ${height})`)
} finally {
	await navigateur.close()
}
