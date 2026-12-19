/**
 * Route de santé : 200 dès que le serveur Next répond. Volontairement sans Payload ni base de données (une base
 * indisponible ne doit pas faire passer l'application pour arrêtée) et sans aucun détail interne.
 * Hors du proxy (src/proxy.ts ne voit de /api que les comptes et les médias) : jamais de renvoi vers la connexion,
 * même adresse sur tous les hôtes. Sert au test de fumée de la CI et à une surveillance externe.
 * Le HEALTHCHECK du Dockerfile reste sur /admin/connexion : cette page initialise Payload, donc applique les
 * migrations, ce que le service `seed` du compose attend avant de démarrer.
 */
export const dynamic = 'force-dynamic'

export function GET() {
	return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
