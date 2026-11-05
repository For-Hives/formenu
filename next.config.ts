import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * En-têtes de sécurité (05/11/2026). Pas de Content-Security-Policy stricte : Payload (/cms) et Next injectent des
 * scripts et styles en ligne, une CSP mal réglée casserait l'admin. HSTS modéré (180 jours), sans includeSubDomains
 * ni preload : réversible en six mois au plus. X-Robots-Tag (préproduction) est posé par src/proxy.ts, à l'exécution.
 */
const ENTETES_COMMUNS = [
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{
		key: 'Permissions-Policy',
		value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
	},
	{ key: 'Strict-Transport-Security', value: 'max-age=15552000' },
]

/** Admin et CMS : jamais dans le cadre d'un autre site (clickjacking). La carte reste intégrable par un restaurant. */
const ENTETES_SANS_CADRE = [
	{ key: 'X-Frame-Options', value: 'SAMEORIGIN' },
	{ key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
]

const nextConfig: NextConfig = {
	output: 'standalone',
	reactStrictMode: true,
	poweredByHeader: false,
	async headers() {
		return [
			{ source: '/:chemin*', headers: ENTETES_COMMUNS },
			{ source: '/admin/:chemin*', headers: ENTETES_SANS_CADRE },
			{ source: '/cms/:chemin*', headers: ENTETES_SANS_CADRE },
		]
	},
	images: {
		// Médias de l'ancienne API (R2), tant que les cartes y pointent, et médias servis par Payload.
		remotePatterns: [{ protocol: 'https', hostname: '**.andy-cinquin.fr' }],
		localPatterns: [
			{ pathname: '/_next/static/media/**' },
			{ pathname: '/api/media/file/**' },
			{ pathname: '/icons/**' },
			{ pathname: '/images/**' },
			{ pathname: '/assets/**' },
			{ pathname: '/*' },
		],
	},
	experimental: {
		// Plusieurs layouts racines (vitrine, carte, gestion, payload) : la 404 globale a son propre document.
		globalNotFound: true,
		// Images de l'admin envoyées par Server Action : 5 Mo par image (src/lib/regles-images.ts, vérifié par
		// Payload) plus l'enveloppe multipart. Au-delà, Next refuse le corps avant l'action (message côté client).
		serverActions: { bodySizeLimit: '6mb' },
	},
	webpack: webpackConfig => {
		webpackConfig.resolve.extensionAlias = {
			'.cjs': ['.cts', '.cjs'],
			'.js': ['.ts', '.tsx', '.js', '.jsx'],
			'.mjs': ['.mts', '.mjs'],
		}
		return webpackConfig
	},
	turbopack: { root: path.resolve(dirname) },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
