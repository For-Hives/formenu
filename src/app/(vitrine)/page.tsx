import { JsonLd } from '@/components/JsonLd'
import { CallToAction } from '@/components/vitrine/tailwind-ui/CallToAction'
import { Faqs } from '@/components/vitrine/tailwind-ui/Faqs'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { Hero } from '@/components/vitrine/tailwind-ui/Hero'
import { Pricing } from '@/components/vitrine/tailwind-ui/Pricing'
import { PrimaryFeatures } from '@/components/vitrine/tailwind-ui/PrimaryFeatures'
import { DESCRIPTION_ACCUEIL, grapheAccueil, metaPage, TITRE_ACCUEIL } from '@/lib/seo'

export const metadata = metaPage({ titre: TITRE_ACCUEIL, description: DESCRIPTION_ACCUEIL, chemin: '/' })

export default function Home() {
	return (
		<>
			<JsonLd donnees={grapheAccueil()} />
			<Header />
			<main>
				<Hero />
				<PrimaryFeatures />
				<CallToAction />
				<Pricing />
				<Faqs />
			</main>
			<Footer />
		</>
	)
}
