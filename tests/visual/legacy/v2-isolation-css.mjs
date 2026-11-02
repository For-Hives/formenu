#!/usr/bin/env node
/**
 * v2 : chaque groupe de routes (layout racine) ne charge que SA feuille et SES polices.
 * Une fuite (preflight Tailwind en double, feuille d'un autre groupe) casserait le pixel près.
 *   node v2-isolation-css.mjs [http://127.0.0.1:3360]
 * Chaque feuille porte un témoin `--formenu-feuille: <groupe>` ; les polices sont lues dans les @font-face.
 */
import { chromium } from 'playwright'

const BASE = (process.argv[2] || 'http://127.0.0.1:3360').replace(/\/$/, '')
const CAS = [
	{ nom: 'vitrine', chemin: '/', feuilles: ['vitrine'], polices: [/^Material Icons( |$)/] },
	// Lot L4 : la carte se lit sur son hôte (app.localhost, réécrit vers /carte comme app.formenu.fr).
	{ nom: 'carte', hote: 'app.localhost', chemin: '/', feuilles: ['carte'], polices: [/Lato/, /Fraunces/] },
	// Le proxy ne regarde que la présence du cookie ; la page de socle ne lit pas la session.
	{ nom: 'gestion', chemin: '/admin', cookie: true, feuilles: ['gestion'], polices: [/Kanit/, /Playpen/, /^uicons-/] },
	{ nom: '404 globale', chemin: '/page-inexistante-reference', feuilles: ['vitrine'], polices: [/^Material Icons( |$)/] },
	{ nom: 'payload (/cms)', chemin: '/cms/login', feuilles: [], polices: null },
]

const navigateur = await chromium.launch()
let echecs = 0
for (const cas of CAS) {
	const contexte = await navigateur.newContext()
	if (cas.cookie) await contexte.addCookies([{ name: 'payload-token', value: 'x', url: BASE }])
	const page = await contexte.newPage()
	await page.route(u => !/^https?:\/\/(127\.0\.0\.1|(app\.)?localhost)[:/]/.test(u.toString()), r => r.abort())
	const base = cas.hote ? BASE.replace(/\/\/[^:/]+/, `//${cas.hote}`) : BASE
	await page.goto(base + cas.chemin, { waitUntil: 'networkidle' })
	const lu = await page.evaluate(() => {
		const feuilles = new Set()
		const polices = new Set()
		for (const feuille of document.styleSheets) {
			let regles
			try {
				regles = feuille.cssRules
			} catch {
				continue
			}
			for (const r of regles) {
				const texte = r.cssText
				const m = texte.match(/--formenu-feuille:\s*([a-z]+)/)
				if (m) feuilles.add(m[1])
				if (r instanceof CSSFontFaceRule) polices.add(r.style.getPropertyValue('font-family').replace(/["']/g, '').trim())
			}
		}
		return { feuilles: [...feuilles].sort(), polices: [...polices].sort() }
	})
	const okFeuilles = JSON.stringify(lu.feuilles) === JSON.stringify(cas.feuilles)
	const etrangeres = cas.polices ? lu.polices.filter(p => !/Fallback$/.test(p) && !cas.polices.some(re => re.test(p))) : []
	const manquantes = cas.polices ? cas.polices.filter(re => !lu.polices.some(p => re.test(p))) : []
	const ok = okFeuilles && etrangeres.length === 0 && manquantes.length === 0
	if (!ok) echecs++
	console.log(
		`${ok ? 'ok ' : 'ÉCHEC'} ${cas.nom.padEnd(16)} feuilles=${JSON.stringify(lu.feuilles)} polices=${cas.polices ? JSON.stringify(lu.polices) : '(non vérifiées)'}` +
			(etrangeres.length ? ` étrangères=${JSON.stringify(etrangeres)}` : '') +
			(manquantes.length ? ` manquantes=${manquantes.join(',')}` : '')
	)
	await contexte.close()
}
await navigateur.close()
console.log(`${CAS.length} pages, ${echecs} échec(s)`)
process.exit(echecs ? 1 : 0)
