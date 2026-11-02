import { BusinessReferralProgram } from '@/components/vitrine/tailwind-ui/BusinessReferralProgram'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'

// Page gardée à l'identique mais retirée de la navigation : ForMenu est gratuit, il n'y a plus
// d'abonnement sur lequel verser une commission. Elle n'est plus indexée.
export const metadata = {
	title: { absolute: "Recevez de l'argent simplement grâce au programme d'apport d'affaire !" },
	description:
		"Un programme simple et efficace pour vous permettre de gagner de l'argent en faisant découvrir ForMenu",
	alternates: { canonical: 'https://formenu.fr/programme-dapport-daffaires' },
	robots: { index: false, follow: true },
}

export default function ProgrammeDapportDaffaires() {
	return (
		<>
			<Header />
			<main>
				<BusinessReferralProgram />
			</main>
			<Footer />
		</>
	)
}
