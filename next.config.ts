import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
	output: 'standalone',
	reactStrictMode: true,
	poweredByHeader: false,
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
