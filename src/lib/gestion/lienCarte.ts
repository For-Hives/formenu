/**
 * Adresse publique de la carte d'un restaurant, pour les liens « Voir la carte publique » de l'admin.
 * FORMENU_URL_CARTE (ex. https://app.formenu.fr, lu côté serveur) : `<base>/<slug>`. Sans elle, le chemin interne
 * `/carte/<slug>`, servi par la même application sur tous ses hôtes.
 */
export function lienCartePublique(slug: string | null | undefined): string | null {
	if (!slug) return null
	const base = (process.env.FORMENU_URL_CARTE || '').replace(/\/+$/, '')
	return base ? `${base}/${encodeURIComponent(slug)}` : `/carte/${encodeURIComponent(slug)}`
}
