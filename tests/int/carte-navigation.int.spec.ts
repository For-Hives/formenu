/**
 * Navigation de la carte publique (04/11/2026) : accueil, précédent / suivant et barre des sous-sections restent dans
 * la carte et la section en cours. Un restaurant à une seule carte (la démo, les cartes de la v1) garde exactement la
 * même navigation qu'avant.
 */
import { describe, expect, it } from 'vitest'

import { lireDonnees } from '../../scripts/seed/index'
import { sectionsParCarte, voisine, voisines } from '../../src/lib/carte/services/voisines'

type Cat = { id: number; name: string; order: number | null; depth: number | null; categories: { id: number }[] }
type Brute = {
	id: number
	name: string
	order: number | null
	depth: number | null
	parent: number | null
	menu: number
}

/** Même forme que les cartes de menuMappers : catégories de la carte, chacune avec la liste de ses enfants. */
function cartes(menus: { id: number; title: string }[], brutes: Brute[]) {
	const tri = [...brutes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id)
	return menus.map(m => ({
		id: m.id,
		title: m.title,
		categories: tri
			.filter(c => c.menu === m.id)
			.map(
				(c): Cat => ({
					id: c.id,
					name: c.name,
					order: c.order,
					depth: c.depth,
					categories: tri.filter(e => e.parent === c.id).map(e => ({ id: e.id })),
				})
			),
	}))
}

const ids = (liste: { id: number }[]) => liste.map(c => c.id)

describe('carte de démo (une seule carte) : navigation inchangée', () => {
	const d = lireDonnees() as unknown as { menus: { id: number; title: string }[]; categories: Brute[] }
	const demo = cartes(d.menus, d.categories)
	const cat = (id: number) => demo[0].categories.find(c => c.id === id)

	it('accueil : les sections dans leur ordre, sans titre de carte', () => {
		const groupes = sectionsParCarte(demo)
		expect(groupes).toHaveLength(1)
		expect(ids(groupes[0].sections)).toEqual([11, 10, 12])
	})

	it('précédent / suivant et barre : comme order ± 1 à la même profondeur', () => {
		expect(ids(voisines(demo, cat(2)))).toEqual([1, 2, 3, 4])
		expect(voisine(demo, cat(2), -1)?.id).toBe(1)
		expect(voisine(demo, cat(2), 1)?.id).toBe(3)
		expect(voisine(demo, cat(1), -1)).toBeUndefined()
		expect(voisine(demo, cat(4), 1)).toBeUndefined()
		expect(ids(voisines(demo, cat(10)))).toEqual([11, 10, 12])
		expect(voisine(demo, cat(11), 1)?.id).toBe(10)
		expect(voisine(demo, cat(12), 1)).toBeUndefined()
	})
})

describe('restaurant à plusieurs cartes', () => {
	const menus = [
		{ id: 5, title: 'Carte du midi' },
		{ id: 6, title: 'Carte des boissons' },
	]
	const brutes: Brute[] = [
		{ id: 11, name: 'Menu du jour', order: 1, depth: 0, parent: null, menu: 5 },
		{ id: 10, name: 'Menu classique', order: 2, depth: 0, parent: null, menu: 5 },
		{ id: 1, name: 'Fruits de mer', order: 1, depth: 1, parent: 10, menu: 5 },
		{ id: 2, name: 'Entrées', order: 2, depth: 1, parent: 10, menu: 5 },
		{ id: 3, name: 'Plats du jour', order: 3, depth: 1, parent: 11, menu: 5 },
		{ id: 13, name: 'Vins', order: 1, depth: 0, parent: null, menu: 6 },
		{ id: 14, name: 'Softs', order: 2, depth: 0, parent: null, menu: 6 },
		{ id: 15, name: 'Rouges', order: 1, depth: 1, parent: 13, menu: 6 },
		// Trou dans la numérotation (ancienne base) : la voisine reste la suivante dans l'ordre.
		{ id: 16, name: 'Blancs', order: 4, depth: 1, parent: 13, menu: 6 },
	]
	const c = cartes(menus, brutes)
	const cat = (id: number) => c.flatMap(m => m.categories).find(x => x.id === id)

	it('accueil : sections regroupées par carte, dans l’ordre de chaque carte', () => {
		const groupes = sectionsParCarte(c)
		expect(groupes.map(g => g.carte.title)).toEqual(['Carte du midi', 'Carte des boissons'])
		expect(groupes.map(g => ids(g.sections))).toEqual([
			[11, 10],
			[13, 14],
		])
	})

	it('précédent / suivant restent dans la carte', () => {
		expect(voisine(c, cat(10), 1)).toBeUndefined()
		expect(voisine(c, cat(13), -1)).toBeUndefined()
		expect(voisine(c, cat(13), 1)?.id).toBe(14)
		expect(ids(voisines(c, cat(13)))).toEqual([13, 14])
	})

	it('sous-sections : barre et précédent / suivant limités à la section en cours', () => {
		expect(ids(voisines(c, cat(2)))).toEqual([1, 2])
		expect(voisine(c, cat(2), 1)).toBeUndefined()
		expect(ids(voisines(c, cat(3)))).toEqual([3])
		expect(voisine(c, cat(15), 1)?.id).toBe(16)
		expect(voisine(c, cat(16), -1)?.id).toBe(15)
	})

	it('catégorie inconnue ou absente : aucune voisine', () => {
		expect(voisines(c, undefined)).toEqual([])
		expect(voisine(c, { id: 999, order: 1, depth: 0, categories: [] }, 1)).toBeUndefined()
	})
})
