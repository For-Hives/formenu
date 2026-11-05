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

/**
 * Adresse publique du domaine de la carte, sans `/` final : FORMENU_URL_CARTE (lu à l'exécution), sinon
 * NEXT_PUBLIC_URL, sinon app.formenu.fr. Même règle que le lien de la page /demo.
 */
export function baseCarte(): string {
	return (process.env.FORMENU_URL_CARTE || process.env.NEXT_PUBLIC_URL || 'https://app.formenu.fr').replace(/\/+$/, '')
}

/**
 * Adresse complète de la carte, celle que porte son QR code (un QR code a besoin d'une adresse absolue) :
 * baseCarte() puis `/<slug>`. Elle ne change pas quand les cartes du restaurant changent : seul le slug compte.
 */
export function adresseCarteAbsolue(slug: string | null | undefined): string | null {
	if (!slug) return null
	return `${baseCarte()}/${encodeURIComponent(slug)}`
}
