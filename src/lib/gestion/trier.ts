import type { SortDescriptor } from '@heroui/react'

/** Ordre alphabétique français : ni les accents ni les majuscules n'éloignent un nom de ses voisins. */
const alphabet = new Intl.Collator('fr', { numeric: true })

/** Valeur comparable d'une cellule : une relation se trie par son nombre d'éléments, celui que montre le tableau. */
const valeur = (v: unknown) => (Array.isArray(v) ? v.length : typeof v === 'boolean' ? Number(v) : v)
const vide = (v: unknown) => v === null || v === undefined || v === ''

/**
 * Lignes d'un tableau de l'admin rangées selon la colonne choisie. À appeler sur la liste ENTIÈRE, avant de la couper
 * en pages. Les cellules vides restent à la fin dans les deux sens ; à égalité, l'ordre reçu est gardé.
 */
export function trier<T extends object>(lignes: T[], { column, direction }: SortDescriptor): T[] {
	const sens = direction === 'descending' ? -1 : 1
	return [...lignes].sort((ligneA, ligneB) => {
		const a = valeur(ligneA[column as keyof T])
		const b = valeur(ligneB[column as keyof T])
		if (vide(a) || vide(b)) return Number(vide(a)) - Number(vide(b))
		if (typeof a === 'number' && typeof b === 'number') return sens * (a - b)
		return sens * alphabet.compare(String(a), String(b))
	})
}
