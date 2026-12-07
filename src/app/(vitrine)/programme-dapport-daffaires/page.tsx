import Link from 'next/link'

import { BusinessReferralProgram } from '@/components/vitrine/tailwind-ui/BusinessReferralProgram'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { metaPage } from '@/lib/seo'

// Page gardée à l'identique mais retirée de la navigation : ForMenu est gratuit, il n'y a plus
// d'abonnement sur lequel verser une commission. Elle n'est plus indexée. Encart en tête (demande d'Andy, 07/12/2026) :
// le programme n'a plus cours depuis le passage au gratuit, fin 2026.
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
				<aside
					aria-label="Programme arrêté"
					className="mx-auto mt-8 max-w-3xl rounded-2xl bg-formenu-indigo-50 px-6 py-5 text-base leading-7 text-slate-900 ring-1 ring-formenu-indigo-200"
				>
					<p className="font-semibold text-formenu-indigo-700">Ce programme n&apos;a plus cours.</p>
					<p className="mt-1">
						ForMenu est devenu gratuit et open source fin 2026&nbsp;: plus d&apos;abonnement, donc plus de commission à
						verser. La page reste en ligne pour mémoire. Vous connaissez un restaurateur&nbsp;? Envoyez-lui simplement
						le lien de{' '}
						<Link href="/" className="font-semibold underline underline-offset-2 hover:no-underline">
							formenu.fr
						</Link>
						, c&apos;est gratuit.
					</p>
				</aside>
				<BusinessReferralProgram />
			</main>
			<Footer />
		</>
	)
}
