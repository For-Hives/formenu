import logo from '@/images/gestion/menu_final.svg'

/**
 * Logo de l'admin. Dans l'ancien admin, /menu_final.svg passait par le middleware d'authentification :
 * sans session, la requête était renvoyée vers la connexion et l'image restait cassée (page de connexion,
 * en prod comme dans la référence L1). Depuis le 04/11/2026, ce chemin exact est libre dans src/proxy.ts
 * (RESSOURCES_ADMIN_PUBLIQUES) : le logo s'affiche aussi sur les pages publiques de l'admin.
 */
export function GET(req: Request) {
	return Response.redirect(new URL(logo.src, req.url), 307)
}
