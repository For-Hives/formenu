/** Tri des tableaux de l'admin : toute la liste, alphabet français, cellules vides à la fin. */
import { describe, expect, it } from 'vitest'

import { trier } from '@/lib/gestion/trier'

const noms = (lignes: { name?: string | null }[]) => lignes.map(l => l.name)
const ligne = (name: string | null, reste: Record<string, unknown> = {}) => ({ name, ...reste })

describe('tri des tableaux de l’admin', () => {
	it('range les noms selon l’alphabet français, accents et majuscules compris', () => {
		const lignes = ['Zeste', 'éclair', 'Entrecôte', 'Abricot', 'eau', 'Œuf', 'Plat 10', 'Plat 2'].map(n => ligne(n))
		const attendu = ['Abricot', 'eau', 'éclair', 'Entrecôte', 'Œuf', 'Plat 2', 'Plat 10', 'Zeste']
		expect(noms(trier(lignes, { column: 'name', direction: 'ascending' }))).toEqual(attendu)
		expect(noms(trier(lignes, { column: 'name', direction: 'descending' }))).toEqual([...attendu].reverse())
	})

	it('compare les nombres comme des nombres, et les relations par leur nombre d’éléments', () => {
		const lignes = [
			ligne('a', { price: 10, dishes: [1, 2, 3] }),
			ligne('b', { price: 9.5, dishes: [] }),
			ligne('c', { price: 100, dishes: [1] }),
		]
		expect(noms(trier(lignes, { column: 'price', direction: 'ascending' }))).toEqual(['b', 'a', 'c'])
		expect(noms(trier(lignes, { column: 'dishes', direction: 'descending' }))).toEqual(['a', 'c', 'b'])
	})

	it('garde les cellules vides à la fin dans les deux sens, même mêlées aux autres', () => {
		const dates = ['2026-03-01', null, '2026-01-01', '', undefined, '2026-02-01']
		const lignes = dates.map((available_date_start, i) => ligne(String(i), { available_date_start }))
		const tri = (direction: 'ascending' | 'descending') =>
			noms(trier(lignes, { column: 'available_date_start', direction }))
		expect(tri('ascending')).toEqual(['2', '5', '0', '1', '3', '4'])
		expect(tri('descending')).toEqual(['0', '5', '2', '1', '3', '4'])
	})

	it('garde l’ordre reçu à égalité, et ne touche pas à la liste d’origine', () => {
		const lignes = [ligne('b', { depth: 1 }), ligne('a', { depth: 0 }), ligne('c', { depth: 1 })]
		expect(noms(trier(lignes, { column: 'depth', direction: 'ascending' }))).toEqual(['a', 'b', 'c'])
		expect(noms(trier(lignes, { column: 'depth', direction: 'descending' }))).toEqual(['b', 'c', 'a'])
		expect(noms(lignes)).toEqual(['b', 'a', 'c'])
	})
})
