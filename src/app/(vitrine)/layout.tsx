// Layout racine de la vitrine (ancien For-Hives/formenu-front, formenu.fr).

import type { ReactNode } from 'react'
import Document, { viewport } from '@/components/vitrine/Document'

export { viewport }

export const metadata = {
	title: 'ForMenu - Le menu connecté et sur-mesure !',
	metadataBase: new URL('https://formenu.fr'),
	// Image de partage par défaut (1200×630, tirée de l'illustration de la landing : public/images/og-formenu.png).
	openGraph: {
		type: 'website',
		locale: 'fr_FR',
		siteName: 'ForMenu',
		images: [
			{
				url: '/images/og-formenu.png',
				width: 1200,
				height: 630,
				alt: 'ForMenu : la carte du restaurant sur téléphone et son administration',
			},
		],
	},
	twitter: { card: 'summary_large_image', images: ['/images/og-formenu.png'] },
}

export default function RootLayout({ children }: { children: ReactNode }) {
	return <Document>{children}</Document>
}
