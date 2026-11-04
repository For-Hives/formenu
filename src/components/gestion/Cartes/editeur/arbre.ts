/**
 * État de l'éditeur de carte (sections → sous-sections → plats) et ses transformations, sans effet de bord :
 * le glisser-déposer les applique tout de suite à l'écran (état optimiste), puis le serveur enregistre.
 */
import type { NoeudCategorie, PlatDeNoeud } from '@/lib/gestion/serveur/operations'

export type Etat = { sections: NoeudCategorie[]; nonRanges: PlatDeNoeud[] }
export type Genre = 'section' | 'sous' | 'plat'

/** Conteneur des plats non rangés (les ids de catégorie sont > 0). */
export const NON_RANGES = 0

// Ids du glisser-déposer : une catégorie et un plat peuvent avoir le même id, d'où un préfixe par genre.
export const cle = {
	section: (id: number) => `s:${id}`,
	sous: (id: number) => `c:${id}`,
	plat: (id: number) => `p:${id}`,
	/** zone de dépôt d'une section vide ou repliée (pour une sous-section) */
	zoneSous: (id: number) => `zc:${id}`,
	/** zone de dépôt d'une catégorie sans plat ou repliée (pour un plat) */
	zonePlats: (id: number) => `zp:${id}`,
}

export type Cle = { genre: Genre | 'zoneSous' | 'zonePlats'; id: number }

export function lireCle(c: string | number): Cle | null {
	const [prefixe, id] = String(c).split(':')
	const genre = ({ s: 'section', c: 'sous', p: 'plat', zc: 'zoneSous', zp: 'zonePlats' } as const)[
		prefixe as 's' | 'c' | 'p' | 'zc' | 'zp'
	]
	const n = Number(id)
	return genre && Number.isInteger(n) ? { genre, id: n } : null
}

/** Sections et sous-sections, dans l'ordre de lecture. */
export function toutesLesCategories(etat: Etat): NoeudCategorie[] {
	const sortie: NoeudCategorie[] = []
	const parcourir = (liste: NoeudCategorie[]) => {
		for (const c of liste) {
			sortie.push(c)
			parcourir(c.categories)
		}
	}
	parcourir(etat.sections)
	return sortie
}

export function platsDe(etat: Etat, conteneur: number): PlatDeNoeud[] {
	if (conteneur === NON_RANGES) return etat.nonRanges
	return toutesLesCategories(etat).find(c => c.id === conteneur)?.dishes ?? []
}

/** Catégorie (ou NON_RANGES) qui contient ce plat, ou null. */
export function conteneurDuPlat(etat: Etat, plat: number): number | null {
	if (etat.nonRanges.some(p => p.id === plat)) return NON_RANGES
	return toutesLesCategories(etat).find(c => c.dishes.some(p => p.id === plat))?.id ?? null
}

/** Section qui contient cette sous-section, ou null. */
export function sectionDe(etat: Etat, sous: number): number | null {
	return etat.sections.find(s => s.categories.some(c => c.id === sous))?.id ?? null
}

/** Applique `f` à la catégorie `id`, où qu'elle soit dans l'arbre. */
export function majCategorie(etat: Etat, id: number, f: (c: NoeudCategorie) => NoeudCategorie): Etat {
	const parcourir = (liste: NoeudCategorie[]): NoeudCategorie[] =>
		liste.map(c => (c.id === id ? f(c) : { ...c, categories: parcourir(c.categories) }))
	return { ...etat, sections: parcourir(etat.sections) }
}

export function avecPlats(etat: Etat, conteneur: number, plats: PlatDeNoeud[]): Etat {
	if (conteneur === NON_RANGES) return { ...etat, nonRanges: plats }
	return majCategorie(etat, conteneur, c => ({ ...c, dishes: plats }))
}

/** Déplace un plat dans le conteneur `vers`, à la position `index` (bornée). */
export function deplacerPlatVers(etat: Etat, plat: number, vers: number, index: number): Etat {
	const depart = conteneurDuPlat(etat, plat)
	if (depart === null) return etat
	const objet = platsDe(etat, depart).find(p => p.id === plat) as PlatDeNoeud
	let suivant = avecPlats(
		etat,
		depart,
		platsDe(etat, depart).filter(p => p.id !== plat)
	)
	const arrivee = [...platsDe(suivant, vers)]
	arrivee.splice(Math.min(Math.max(index, 0), arrivee.length), 0, objet)
	suivant = avecPlats(suivant, vers, arrivee)
	return suivant
}

/** Déplace une sous-section dans la section `vers`, à la position `index` (bornée). */
export function deplacerSousVers(etat: Etat, sous: number, vers: number, index: number): Etat {
	const depart = sectionDe(etat, sous)
	if (depart === null) return etat
	const objet = etat.sections.find(s => s.id === depart)?.categories.find(c => c.id === sous) as NoeudCategorie
	const sections = etat.sections.map(s =>
		s.id === depart ? { ...s, categories: s.categories.filter(c => c.id !== sous) } : s
	)
	return {
		...etat,
		sections: sections.map(s => {
			if (s.id !== vers) return s
			const liste = [...s.categories]
			liste.splice(Math.min(Math.max(index, 0), liste.length), 0, objet)
			return { ...s, categories: liste }
		}),
	}
}

export function majPlat(etat: Etat, plat: number, patch: Partial<PlatDeNoeud>): Etat {
	const conteneur = conteneurDuPlat(etat, plat)
	if (conteneur === null) return etat
	return avecPlats(
		etat,
		conteneur,
		platsDe(etat, conteneur).map(p => (p.id === plat ? { ...p, ...patch } : p))
	)
}

/** Nom affiché d'un élément du glisser-déposer (annonces pour les lecteurs d'écran, aperçu). */
export function nomDe(etat: Etat, c: string | number | undefined | null): string {
	const k = c === undefined || c === null ? null : lireCle(c)
	if (!k) return 'l’élément'
	if (k.genre === 'plat') {
		const conteneur = conteneurDuPlat(etat, k.id)
		const p = conteneur === null ? null : platsDe(etat, conteneur).find(x => x.id === k.id)
		return `le plat « ${p?.name ?? ''} »`
	}
	const cat = toutesLesCategories(etat).find(x => x.id === k.id)
	if (k.genre === 'zoneSous') return `la section « ${cat?.name ?? ''} »`
	if (k.genre === 'zonePlats') return `la sous-section « ${cat?.name ?? ''} »`
	return `${k.genre === 'section' ? 'la section' : 'la sous-section'} « ${cat?.name ?? ''} »`
}
