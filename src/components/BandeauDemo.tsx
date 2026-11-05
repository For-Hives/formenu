// Bandeau « démo publique » (05/11/2026, demande d'Andy) : ForMenu tourne en démonstration publique, les données
// saisies ne sont pas forcément conservées, et le projet est ouvert aux offres de rachat.
// Vitrine : en haut de page, dans le flux. Administration : barre fixe en bas d'écran, car la navigation y est déjà
// fixée en haut (Nav, NavMobile) ; un espaceur de même hauteur évite qu'elle masque la fin des pages.

const CONTACT = 'contact@formenu.fr'

function Texte() {
	return (
		<p className="mx-auto max-w-5xl">
			<strong className="font-semibold">Démo publique&nbsp;:</strong> les données saisies ne seront pas forcément
			conservées. Le projet est ouvert aux offres de rachat&nbsp;:{' '}
			<a className="font-semibold underline underline-offset-2 hover:no-underline" href={`mailto:${CONTACT}`}>
				{CONTACT}
			</a>
		</p>
	)
}

const STYLE = 'bg-indigo-600 px-4 py-2 text-center text-sm leading-snug text-white'

export default function BandeauDemo({ position = 'haut' }: { position?: 'haut' | 'bas' }) {
	if (position === 'haut') {
		return (
			<aside aria-label="Démo publique" className={STYLE}>
				<Texte />
			</aside>
		)
	}
	return (
		<>
			<div aria-hidden="true" className="h-16 shrink-0 sm:h-10" />
			<aside aria-label="Démo publique" className={`fixed inset-x-0 bottom-0 z-40 shadow-lg ${STYLE}`}>
				<Texte />
			</aside>
		</>
	)
}
