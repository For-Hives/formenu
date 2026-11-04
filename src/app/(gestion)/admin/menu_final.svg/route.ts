import logo from '@/images/gestion/menu_final.svg'

/**
 * Logo de l'admin. Dans l'ancien admin, /menu_final.svg passait par le middleware d'authentification :
 * sans session, la requête était renvoyée vers la connexion et l'image restait cassée (page de connexion,
 * en prod comme dans la référence L1). Servi sous /admin, il suit la même règle (src/proxy.ts) : visible
 * une fois connecté seulement, au pixel près de l'ancien rendu.
 */
export function GET(req: Request) {
	return Response.redirect(new URL(logo.src, req.url), 307)
}
