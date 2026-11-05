import logo from '@/images/gestion/menu_final.svg'

/**
 * Ancienne adresse du logo de l'admin (/admin/menu_final.svg), gardée pour les liens et favoris existants : la page
 * de connexion, la Nav et les pages de compte importent désormais le logo (servi par /_next/static).
 *
 * Renvoi avec une adresse RELATIVE : derrière le proxy de Coolify, `req.url` vaut http://0.0.0.0:3000/...
 * (adresse d'écoute du serveur, pas celle du visiteur) et `new URL(logo.src, req.url)` envoyait le navigateur vers
 * https://0.0.0.0:3000/_next/static/... (image cassée sur beta.formenu.fr, 05/11/2026).
 */
export function GET() {
	return new Response(null, { status: 307, headers: { Location: logo.src } })
}
