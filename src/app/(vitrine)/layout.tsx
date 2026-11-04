// Layout racine de la vitrine (ancien For-Hives/formenu-front, formenu.fr).

import type { ReactNode } from 'react'
import Document, { viewport } from '@/components/vitrine/Document'

export { viewport }

export const metadata = {
	title: 'ForMenu - Le menu connecté et sur-mesure !',
	metadataBase: new URL('https://formenu.fr'),
}

export default function RootLayout({ children }: { children: ReactNode }) {
	return <Document>{children}</Document>
}
