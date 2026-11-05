#!/usr/bin/env node
// Comparaison stricte, seuil 0 : un pixel diffère si un seul canal RGBA diffère (pas d'anticrénelage toléré).
// usage : node comparer.mjs <dossier-a> <dossier-b> <dossier-resultat>
// Écrit <dossier-resultat>/comparaison.json et une image de différence par page. Code de sortie 1 si écart.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { PNG } from 'pngjs'

const [a, b, resultat] = process.argv.slice(2)
if (!a || !b || !resultat) {
	console.error('usage : node comparer.mjs <dossier-a> <dossier-b> <dossier-resultat>')
	process.exit(2)
}
const lister = (racine, d = racine) => readdirSync(d).flatMap(n => {
	const p = join(d, n)
	if (statSync(p).isDirectory()) return n === 'successives' ? [] : lister(racine, p)
	return n.endsWith('.png') ? [relative(racine, p)] : []
})
const CELLULE = 40
function zonesDepuis(cellules) {
	const zones = []
	const vus = new Set()
	for (const depart of cellules) {
		if (vus.has(depart)) continue
		const pile = [depart]
		vus.add(depart)
		let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1]
		while (pile.length) {
			const [cx, cy] = pile.pop().split(',').map(Number)
			x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy)
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
				const k = `${cx + dx},${cy + dy}`
				if (cellules.has(k) && !vus.has(k)) { vus.add(k); pile.push(k) }
			}
		}
		zones.push({ x: x0 * CELLULE, y: y0 * CELLULE, largeur: (x1 - x0 + 1) * CELLULE, hauteur: (y1 - y0 + 1) * CELLULE })
	}
	return zones.sort((p, q) => p.y - q.y)
}
function comparer(fa, fb, sortieDiff) {
	const ia = PNG.sync.read(readFileSync(fa))
	const ib = PNG.sync.read(readFileSync(fb))
	const largeur = Math.max(ia.width, ib.width)
	const hauteur = Math.max(ia.height, ib.height)
	const diff = new PNG({ width: largeur, height: hauteur })
	const cellules = new Set()
	let pixels = 0
	for (let y = 0; y < hauteur; y++) for (let x = 0; x < largeur; x++) {
		const dansA = x < ia.width && y < ia.height
		const dansB = x < ib.width && y < ib.height
		const ga = (x + y * ia.width) * 4
		const gb = (x + y * ib.width) * 4
		const g = (x + y * largeur) * 4
		const different = !dansA || !dansB ||
			ia.data[ga] !== ib.data[gb] || ia.data[ga + 1] !== ib.data[gb + 1] ||
			ia.data[ga + 2] !== ib.data[gb + 2] || ia.data[ga + 3] !== ib.data[gb + 3]
		if (different) {
			pixels++
			cellules.add(`${Math.floor(x / CELLULE)},${Math.floor(y / CELLULE)}`)
			diff.data[g] = 255; diff.data[g + 1] = 0; diff.data[g + 2] = 0; diff.data[g + 3] = 255
		} else {
			const gris = 255 - (255 - Math.round((ia.data[ga] + ia.data[ga + 1] + ia.data[ga + 2]) / 3)) * 0.25
			diff.data[g] = gris; diff.data[g + 1] = gris; diff.data[g + 2] = gris; diff.data[g + 3] = 255
		}
	}
	let image = null
	if (pixels) {
		mkdirSync(dirname(sortieDiff), { recursive: true })
		writeFileSync(sortieDiff, PNG.sync.write(diff))
		image = sortieDiff
	}
	return {
		pixels_differents: pixels, total_pixels: largeur * hauteur,
		dimensions_a: [ia.width, ia.height], dimensions_b: [ib.width, ib.height],
		dimensions_identiques: ia.width === ib.width && ia.height === ib.height,
		zones: zonesDepuis(cellules), image_difference: image,
	}
}
const manifeste = d => {
	const p = join(d, 'manifeste.json')
	if (!existsSync(p)) return new Map()
	return new Map(JSON.parse(readFileSync(p, 'utf8')).captures.map(c => [c.fichier, c]))
}
mkdirSync(resultat, { recursive: true })
const la = lister(a)
const lb = lister(b)
const [ma, mb] = [manifeste(a), manifeste(b)]
const pages = []
for (const f of la.filter(x => lb.includes(x)).sort()) {
	const r = comparer(join(a, f), join(b, f), join(resultat, f))
	// Une zone masquée qui change de place est un écart, même si ses pixels sont cachés.
	// Vérifié seulement si les deux dossiers ont un manifeste pour cette capture.
	const boites = c => JSON.stringify(c.zones_masquees.map(z => [z.selecteur, ...['x', 'y', 'width', 'height'].map(k => Math.round(z.boite?.[k] ?? -1))]))
	const identiques = !ma.has(f) || !mb.has(f) || boites(ma.get(f)) === boites(mb.get(f))
	pages.push({ fichier: f, ...r, zones_masquees_identiques: identiques })
}
const absentes = [...la.filter(x => !lb.includes(x)).map(f => ({ fichier: f, absente_de: 'b' })), ...lb.filter(x => !la.includes(x)).map(f => ({ fichier: f, absente_de: 'a' }))]
const ecart = pages.filter(p => p.pixels_differents > 0 || !p.zones_masquees_identiques)
const bilan = {
	a, b, seuil: 0, captures_comparees: pages.length, absentes,
	captures_avec_ecart: ecart.length, pixels_differents_total: pages.reduce((s, p) => s + p.pixels_differents, 0),
	identique: ecart.length === 0 && absentes.length === 0, pages,
}
writeFileSync(join(resultat, 'comparaison.json'), JSON.stringify(bilan, null, 2))
for (const p of ecart) console.log(`${p.fichier} ${p.pixels_differents}px ${p.dimensions_a}/${p.dimensions_b} zones=${JSON.stringify(p.zones.slice(0, 8))}${p.zones_masquees_identiques ? '' : ' MASQUE-DEPLACE'}`)
console.log(`${pages.length} comparées, ${ecart.length} avec écart, ${absentes.length} absentes, ${bilan.pixels_differents_total} pixels`)
process.exit(bilan.identique ? 0 : 1)
