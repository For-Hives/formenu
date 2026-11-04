// Layout racine de la carte publique (ancien For-Hives/formenu, app.formenu.fr).
// Mêmes polices, même feuille et mêmes attributs que src/app/layout.js de l'ancienne carte.
import '@/styles/carte.css'

import { Fraunces, Lato } from 'next/font/google'
import Script from 'next/script'
import type { AvecEnfants } from '@/lib/carte/types'
import { payload } from '@/lib/payload'

// La carte lit la base à chaque requête : une modification dans l'admin est visible sans redéploiement.
export const dynamic = 'force-dynamic'

const lato = Lato({
	weight: ['100', '300', '400', '700', '900'],
	subsets: ['latin'],
	variable: '--font-lato',
	style: ['normal', 'italic'],
})

const fraunces = Fraunces({
	weight: ['100', '300', '400', '700', '900'],
	subsets: ['latin'],
	variable: '--font-fraunces',
	style: ['normal', 'italic'],
})

export async function generateMetadata() {
	const site = await (await payload()).findGlobal({ slug: 'site', depth: 0 }).catch(() => null)
	return {
		title: site?.metadataTitle || 'ForMenu la carte digitale pour les restaurateurs',
		description: site?.metadataDescription || "La carte qui s'adapte réellement à votre restaurant",
		metadataBase: new URL('https://app.formenu.fr'),
		alternates: { canonical: '/' },
	}
}

export default function RootLayout({ children }: AvecEnfants) {
	return (
		<html lang="fr" className={`bg-gray-50 ${lato.variable} ${fraunces.variable}`}>
			<Script
				async
				src="https://umami.wadefade.fr/script.js"
				strategy={'afterInteractive'}
				data-website-id="911083ce-df29-4499-a611-e43c70defd8b"
			/>
			<body className={'relative flex min-h-screen w-full flex-col text-gray-950'}>
				<main className={'h-full min-h-screen'}>{children}</main>
			</body>
		</html>
	)
}
