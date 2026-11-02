// Layout racine de l'administration des restaurateurs (ancien For-Hives/admin-formenu).
// Mêmes polices et mêmes attributs ; les fournisseurs (NextUI, notifications) arrivent avec les écrans (lot L6).
import '@/styles/gestion.css'

import { Kanit, Playpen_Sans } from 'next/font/google'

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

export const metadata = {
	title: 'Administration - ForMenu',
	description: "L'administration de ForMenu",
	metadataBase: new URL('https://formenu.fr/admin'),
	alternates: { canonical: '/' },
	robots: { index: false, follow: false },
}

export default function RootLayout({ children }) {
	return (
		<html lang="fr" className={`${kanit.variable} ${playpen_sans.variable}`}>
			<body className={'flex min-h-screen w-full flex-col text-slate-950'}>{children}</body>
		</html>
	)
}
