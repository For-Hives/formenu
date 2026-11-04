import { CallToAction } from '@/components/vitrine/tailwind-ui/CallToAction'
import { Faqs } from '@/components/vitrine/tailwind-ui/Faqs'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { Hero } from '@/components/vitrine/tailwind-ui/Hero'
import { Pricing } from '@/components/vitrine/tailwind-ui/Pricing'
import { PrimaryFeatures } from '@/components/vitrine/tailwind-ui/PrimaryFeatures'

export const metadata = {
	title: { absolute: 'Le menu connecté et sur-mesure !' },
	description:
		"ForMenu est l'application révolutionnaire pour votre carte de restaurant qui vous permet de créer une expérience unique pour vos clients.",
	alternates: { canonical: 'https://formenu.fr/' },
}

export default function Home() {
	return (
		<>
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
