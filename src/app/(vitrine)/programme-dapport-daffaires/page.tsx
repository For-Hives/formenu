import { BusinessReferralProgram } from '@/components/vitrine/tailwind-ui/BusinessReferralProgram'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { metaPage } from '@/lib/seo'

// Page gardée à l'identique mais retirée de la navigation : ForMenu est gratuit, il n'y a plus
// d'abonnement sur lequel verser une commission. Elle n'est plus indexée.
export const metadata = metaPage({
	titre: "Programme d'apport d'affaires de ForMenu",
	description:
		"Le programme d'apport d'affaires de ForMenu : faites découvrir la carte digitale ForMenu aux restaurateurs.",
	chemin: '/programme-dapport-daffaires',
	noindex: true,
})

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
