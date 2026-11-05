import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { baseCarte } from '@/lib/gestion/lienCarte'
import { baseSite, siteIndexable } from '@/lib/indexation'
import { estHoteCarte } from '@/proxy'

// Lu à chaque requête : FORMENU_INDEXABLE et l'hôte sont ceux du serveur qui répond, pas ceux du build.
export const dynamic = 'force-dynamic'

/**
 * robots.txt. Hors production (FORMENU_INDEXABLE absente, voir src/lib/indexation.ts) : tout est interdit. En
 * production, chaque domaine cite son propre plan du site (src/app/sitemap.ts) : la vitrine sur formenu.fr, les
 * cartes sur app.formenu.fr.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
	if (!siteIndexable()) return { rules: { userAgent: '*', disallow: '/' } }
	const carte = estHoteCarte((await headers()).get('host'))
	return {
		rules: {
			userAgent: '*',
			// Carte : l'admin, le CMS et l'API (JSON de tous les restaurants activés), sauf les images des plats
			// (/api/media/, la règle la plus longue l'emporte). Le panier (/<slug>/cart) reste ouvert au robot : sinon il
			// ne lirait jamais sa balise noindex et pourrait indexer l'adresse seule.
			// Site principal : l'admin, le CMS, l'API et le doublon /carte/<slug> des cartes (leur adresse canonique est
			// sur le domaine de la carte).
			allow: carte ? ['/', '/api/media/'] : '/',
			disallow: carte ? ['/admin', '/cms', '/api/'] : ['/admin', '/cms', '/api/', '/carte'],
		},
		sitemap: `${carte ? baseCarte() : baseSite()}/sitemap.xml`,
	}
}
