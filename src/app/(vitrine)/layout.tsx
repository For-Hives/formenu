// Layout racine de la vitrine (ancien For-Hives/formenu-front, formenu.fr).

import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Document, { viewport } from '@/components/vitrine/Document'
import { DESCRIPTION_ACCUEIL, ICONES, IMAGE_OG, NOM, SITE, TITRE_ACCUEIL } from '@/lib/seo'

export { viewport }

// Valeurs par défaut : chaque page pose les siennes, complètes, avec metaPage() (src/lib/seo.ts).
export const metadata: Metadata = {
	metadataBase: new URL(SITE),
	title: TITRE_ACCUEIL,
	description: DESCRIPTION_ACCUEIL,
	...ICONES,
	openGraph: { type: 'website', locale: 'fr_FR', siteName: NOM, images: [IMAGE_OG] },
	twitter: { card: 'summary_large_image', images: [IMAGE_OG] },
}

export default function RootLayout({ children }: { children: ReactNode }) {
	return <Document>{children}</Document>
}
