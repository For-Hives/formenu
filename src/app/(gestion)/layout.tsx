// Layout racine de l'administration des restaurateurs (ancien For-Hives/admin-formenu, lot L6).
// Mêmes polices, mêmes attributs et mêmes fournisseurs ; la session next-auth est remplacée par le cookie
// HTTP-only de Payload, relu côté serveur par chaque page et chaque Server Action.
import '@/styles/gestion.css'
import 'react-toastify/dist/ReactToastify.css'

import type { Metadata } from 'next'
import { Kanit, Playpen_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import BandeauDemo from '@/components/BandeauDemo'
import { StoreProvider } from '@/lib/gestion/providers/StoreProvider'
import WrapHeroUiProvider from '@/lib/gestion/providers/WrapHeroUiProvider'
import { ICONES, IMAGE_OG, NOM, SITE, VIEWPORT } from '@/lib/seo'

const kanit = Kanit({
	weight: ['100', '300', '400', '700', '900'],
	subsets: ['latin'],
	variable: '--font-kanit',
	style: ['normal', 'italic'],
})

const playpen_sans = Playpen_Sans({
	weight: ['200', '300', '400', '500', '600', '700', '800'],
	subsets: ['latin'],
	variable: '--font-playpen_sans',
	style: ['normal'],
})

// Chaque page de l'admin relit la session : rien n'est pré-rendu au build (aucune base ni secret à ce moment-là).
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
	title: 'Administration - ForMenu',
	description: "L'administration de ForMenu",
	// Pas de canonique : l'admin n'est pas indexée (l'ancienne `canonical: '/'` désignait l'accueil de formenu.fr).
	metadataBase: new URL(SITE),
	robots: { index: false, follow: false },
	...ICONES,
	openGraph: { type: 'website', locale: 'fr_FR', siteName: NOM, images: [IMAGE_OG] },
	twitter: { card: 'summary_large_image', images: [IMAGE_OG] },
}

export const viewport = VIEWPORT

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="fr" className={`${kanit.variable} ${playpen_sans.variable}`}>
			<body className={'flex min-h-screen w-full flex-col text-slate-950'}>
				<WrapHeroUiProvider>
					<StoreProvider>{children}</StoreProvider>
				</WrapHeroUiProvider>
				<BandeauDemo position="bas" />
			</body>
		</html>
	)
}
