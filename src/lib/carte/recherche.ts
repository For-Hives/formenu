import Fuse from 'fuse.js'
import { fuze_config } from '@/lib/carte/config/fuze_config'

/**
 * Plats affichés pour une recherche par mot clé : tous sans recherche, sinon ceux que Fuse trouve, du plus
 * proche au plus lointain. Aucun résultat donne une liste vide : la carte entière s'affichait, comme si la
 * recherche n'avait pas filtré.
 */
export function platsRecherches<T extends object>(
	plats: T[],
	recherche: string,
	fuse?: Fuse<T>
): (T & { score?: number })[] {
	if (!recherche.trim()) return plats as (T & { score?: number })[]
	return (fuse ?? new Fuse(plats, fuze_config))
		.search(recherche)
		.map(resultat => ({ ...resultat.item, score: resultat.score }))
		.sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
}
