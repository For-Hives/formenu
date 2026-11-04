/*
 * Navigation d'un client dans la carte publique (04/11/2026) : il reste dans la carte qu'il lit.
 *
 * Un restaurant peut avoir plusieurs cartes (carte du midi, carte des boissons…), et chaque carte numérote ses
 * catégories de façon continue par profondeur (`order`, voir `renumeroter` dans src/lib/gestion/serveur/operations.ts) :
 * sections 1..n, puis toutes les sous-sections 1..m, celles de la 1re section puis de la 2e… L'ancienne lecture
 * comparait `order ± 1` à la même profondeur sur TOUTES les catégories du restaurant : avec plusieurs cartes,
 * précédent / suivant sautaient d'une carte à l'autre, l'accueil mélangeait les sections des cartes et la barre listait
 * les catégories de toutes les cartes.
 *
 * Ici, les « voisines » d'une catégorie sont celles de la même carte et de la même profondeur, triées par `order` puis
 * par id (l'ordre de la carte publique). Précédente et suivante sont ses voisines immédiates dans cette liste, même si
 * la numérotation a des trous ; comme avant, elles passent d'une section à la suivante (une sous-section mène à la
 * première sous-section de la section d'après). Pour un restaurant à une seule carte numérotée par l'éditeur, le
 * résultat est exactement celui d'avant, quelle que soit la répartition de ses sous-sections.
 *
 * Module pur (sans 'server-only' ni Payload) : testé dans tests/int/carte-navigation.int.spec.ts.
 */
import type { CarteCategory, CarteMenu } from './menuMappers'

/** Ce que la navigation lit d'une catégorie. */
type Categorie = Pick<CarteCategory, 'id' | 'order' | 'depth'>
type Carte<C extends Categorie> = Pick<CarteMenu, 'id' | 'title'> & { categories: readonly C[] }

const parOrdre = (a: Categorie, b: Categorie) =>
	(a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) || Number(a.id) - Number(b.id)

/** Les catégories de la même carte et de la même profondeur que `courante` (elle comprise), dans l'ordre. */
export function voisines<C extends Categorie>(cartes: readonly Carte<C>[], courante: Categorie | undefined): C[] {
	if (!courante) return []
	const carte = cartes.find(c => c.categories.some(x => String(x.id) === String(courante.id)))
	return (carte?.categories ?? []).filter(c => String(c.depth) === String(courante.depth)).sort(parOrdre)
}

/** Catégorie précédente (-1) ou suivante (+1) de même profondeur dans la même carte, ou undefined. */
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
