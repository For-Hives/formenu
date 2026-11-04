/**
 * Liens de la navigation de l'admin : une seule liste pour la barre latérale (grand écran) et le menu du
 * téléphone. `tuto` est l'attribut `data-tuto` du lien, repéré par le tutoriel (src/lib/gestion/tutoriel).
 */
export type LienNav = {
	href: string
	icone: string
	texte: string
	/** Faux : entrée de l'ancien admin pas encore disponible (affichée grisée, sans lien). */
	actif: boolean
	tuto?: string
}

export const liensNav: LienNav[] = [
	{ href: '/admin', icone: 'fi-rr-apps', texte: 'Tableau de bord', actif: true, tuto: 'nav-accueil' },
	// Les cartes se gèrent dans /admin/cartes (lot L7) : le lien n'était resté grisé que par l'ancien admin.
	{ href: '/admin/cartes', icone: 'fi-rr-folder-open', texte: 'Mes cartes', actif: true, tuto: 'nav-cartes' },
	{
		href: '/admin/categories',
		icone: 'fi-rr-folder-tree',
		texte: 'Mes catégories',
		actif: true,
		tuto: 'nav-categories',
	},
	{
		href: '/admin/ingredients',
		icone: 'fi-rr-pan-frying',
		texte: 'Mes ingrédients',
		actif: true,
		tuto: 'nav-ingredients',
	},
	{ href: '/admin/plats', icone: 'fi-rr-room-service', texte: 'Mes plats', actif: true, tuto: 'nav-plats' },
	{ href: '/admin/tutoriel', icone: 'fi-rr-graduation-cap', texte: 'Tutoriel', actif: true, tuto: 'nav-tutoriel' },
	{ href: '/admin/mes-stats', icone: 'fi-rr-chart-pie-alt', texte: 'Mes stats', actif: false },
	{ href: '/admin/exporter', icone: 'fi-rr-file-export', texte: 'Exporter', actif: false },
	{ href: '/admin/mes-parametres', icone: 'fi-rr-settings-sliders', texte: 'Mes paramètres', actif: false },
]

/** Lien de la page affichée : le tableau de bord seulement sur /admin, les autres aussi sur leurs sous-pages. */
export function lienActif(href: string, chemin: string | null): boolean {
	if (!chemin) return false
	if (href === '/admin') return chemin === '/admin'
	return chemin === href || chemin.startsWith(`${href}/`)
}
