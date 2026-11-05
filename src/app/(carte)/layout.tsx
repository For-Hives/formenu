// Layout racine de la carte publique (ancien For-Hives/formenu, app.formenu.fr).
// Mêmes polices, même feuille et mêmes attributs que src/app/layout.js de l'ancienne carte.
import '@/styles/carte.css'

import { Fraunces, Lato } from 'next/font/google'
import Script from 'next/script'
import type { AvecEnfants } from '@/lib/carte/types'
import { baseCarte } from '@/lib/gestion/lienCarte'
import { payload } from '@/lib/payload'

// La carte lit la base à chaque requête : une modification dans l'admin est visible sans redéploiement.
export const dynamic = 'force-dynamic'

// Graisses réellement utilisées par la carte (font-light, normale, font-medium/semibold/bold -> 700) : chaque graisse
// et chaque style est un fichier préchargé. Avant : 5 graisses × 2 styles pour chaque police, 20 fichiers.
const lato = Lato({
	weight: ['300', '400', '700'],
	subsets: ['latin'],
	variable: '--font-lato',
	style: ['normal', 'italic'],
})

// Fraunces : titres seulement, jamais en italique. 300 pour les sous-titres `h2` (font-light, src/styles/carte.css).
const fraunces = Fraunces({
	weight: ['300', '400', '700'],
	subsets: ['latin'],
	variable: '--font-fraunces',
	style: ['normal'],
})

export async function generateMetadata() {
	const site = await (await payload()).findGlobal({ slug: 'site', depth: 0 }).catch(() => null)
	return {
		title: site?.metadataTitle || 'ForMenu la carte digitale pour les restaurateurs',
		description: site?.metadataDescription || "La carte qui s'adapte réellement à votre restaurant",
		// Domaine de la carte configuré (app.formenu.fr en production). Chaque page pose sa propre adresse canonique :
		// l'ancienne `canonical: '/'` posée ici était héritée par toutes les cartes et sections.
		metadataBase: new URL(baseCarte()),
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
