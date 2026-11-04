/*
 * Navigation d'un client dans la carte publique (04/11/2026) : il reste dans la carte et dans la section qu'il lit.
 *
 * Un restaurant peut avoir plusieurs cartes (carte du midi, carte des boissons…), et chaque carte numérote ses
 * sections 1..n (`order`, par profondeur). L'ancienne lecture comparait `order ± 1` à la même profondeur sur TOUTES
 * les catégories du restaurant : précédent / suivant sautaient d'une carte à l'autre, l'accueil mélangeait les
 * sections des cartes et la barre des sous-sections listait celles de toutes les sections.
 *
 * Ici, les « voisines » d'une catégorie sont celles de la même carte, du même parent et de la même profondeur, triées
 * par `order` puis par id (l'ordre de la carte publique). Précédente et suivante sont ses voisines immédiates dans cette
 * liste, même si la numérotation a des trous. Pour un restaurant à une seule carte dont les sous-sections sont dans une
 * même section (le cas de la carte de démo et des cartes de la v1), le résultat est exactement celui d'avant.
 *
 * Module pur (sans 'server-only' ni Payload) : testé dans tests/int/carte-navigation.int.spec.ts.
 */
import type { CarteCategory, CarteMenu } from './menuMappers'

/** Ce que la navigation lit d'une catégorie. */
type Categorie = Pick<CarteCategory, 'id' | 'order' | 'depth'> & {
	categories: ReadonlyArray<Pick<CarteCategory['categories'][number], 'id'>>
}
type Carte<C extends Categorie> = Pick<CarteMenu, 'id' | 'title'> & { categories: readonly C[] }

/** Position d'une catégorie : sa carte et son parent (null pour une section). */
type Place = { carte: CarteMenu['id']; parent: Categorie['id'] | null }

const parOrdre = (a: Categorie, b: Categorie) =>
	(a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || Number(a.id) - Number(b.id)

/** Carte et parent de chaque catégorie, lus dans la structure (les catégories n'ont pas de clé `menu` ni `parent`). */
function places<C extends Categorie>(cartes: readonly Carte<C>[]): Map<string, Place> {
	const resultat = new Map<string, Place>()
	for (const carte of cartes) {
		for (const categorie of carte.categories) {
			const ici = resultat.get(String(categorie.id))
			resultat.set(String(categorie.id), { carte: carte.id, parent: ici?.parent ?? null })
		}
		for (const categorie of carte.categories) {
			for (const enfant of categorie.categories) {
				const ici = resultat.get(String(enfant.id))
				if (ici) ici.parent = categorie.id
			}
		}
	}
	return resultat
}

/** Les catégories de la même carte, du même parent et de la même profondeur que `courante` (elle comprise), dans l'ordre. */
export function voisines<C extends Categorie>(cartes: readonly Carte<C>[], courante: Categorie | undefined): C[] {
	if (!courante) return []
	const index = places(cartes)
	const place = index.get(String(courante.id))
	if (!place) return []
	const carte = cartes.find(c => c.id === place.carte)
	return (carte?.categories ?? [])
		.filter(c => {
			const p = index.get(String(c.id))
			return p?.parent === place.parent && String(c.depth) === String(courante.depth)
		})
		.sort(parOrdre)
}

/** Catégorie précédente (-1) ou suivante (+1) dans la même carte et la même section, ou undefined. */
export function voisine<C extends Categorie>(
	cartes: readonly Carte<C>[],
	courante: Categorie | undefined,
	sens: -1 | 1
): C | undefined {
	const liste = voisines(cartes, courante)
	const i = liste.findIndex(c => String(c.id) === String(courante?.id))
	return i < 0 ? undefined : liste[i + sens]
}

/** Sections (profondeur 0) de chaque carte, dans l'ordre des cartes puis de leurs sections ; cartes sans section omises. */
export function sectionsParCarte<C extends Categorie>(
	cartes: readonly Carte<C>[]
): { carte: Pick<CarteMenu, 'id' | 'title'>; sections: C[] }[] {
	return cartes
		.map(carte => ({
			carte: { id: carte.id, title: carte.title },
			sections: carte.categories.filter(c => c.depth === 0).sort(parOrdre),
		}))
		.filter(groupe => groupe.sections.length > 0)
}
