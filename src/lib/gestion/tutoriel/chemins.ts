/**
 * Pages des étapes du tutoriel. `:carte` désigne une carte du restaurant : celle qu'affiche déjà la page (on ne
 * renvoie jamais l'utilisateur vers une autre carte que celle qu'il regarde), sinon celle retenue pour la visite.
 */
const CARTE = ':carte'

export const demandeUneCarte = (page: string) => page.includes(CARTE)

/** Expression qui reconnaît la page d'une étape (`:carte` : un id de carte). */
function motif(page: string) {
	const echappe = page.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(CARTE, '(\\d+)')
	return new RegExp(`^${echappe}/?$`)
}

/** Vrai si le chemin affiché est la page de l'étape (pour n'importe quelle carte si la page en demande une). */
export function surLaPage(page: string, chemin: string | null): boolean {
	return !!chemin && motif(page).test(chemin)
}

/** Id de carte présent dans le chemin affiché (/admin/cartes/12/…), sinon null. */
export function carteDuChemin(chemin: string | null): number | null {
	const m = chemin?.match(/^\/admin\/cartes\/(\d+)(\/|$)/)
	return m ? Number(m[1]) : null
}

/**
 * Chemin où aller pour une étape : la page telle quelle, ou avec la carte (celle du chemin affiché d'abord, puis
 * celle de la visite). null si l'étape demande une carte et qu'aucune n'est connue.
 */
export function cheminDeLEtape(page: string, chemin: string | null, carte: number | null | undefined): string | null {
	if (!demandeUneCarte(page)) return page
	const id = carteDuChemin(chemin) ?? carte
	return typeof id === 'number' ? page.replace(CARTE, String(id)) : null
}

/** Carte montrée par le tutoriel : la première de « Mes cartes » (celle que montrent les étapes de la liste). */
export function carteAMontrer(cartes: Array<{ id: number | string }>): number | null {
	const id = Number(cartes[0]?.id)
	return Number.isInteger(id) && id > 0 ? id : null
}
