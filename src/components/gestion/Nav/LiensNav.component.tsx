'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useStore } from 'zustand'
import { lienActif, liensNav } from '@/lib/gestion/navigation'
import { storeTutoriel } from '@/lib/gestion/tutoriel/store'

/**
 * Liens de la navigation (barre latérale et menu du téléphone) : la page affichée est marquée
 * (aria-current), les entrées pas encore disponibles restent grisées, sans lien.
 */
export default function LiensNavComponent({
	onNaviguer,
}: {
	/** Menu du téléphone : refermé dès qu'un lien est choisi. */
	onNaviguer?: () => void
}) {
	const chemin = usePathname()
	// Pastille « Nouveau » sur le lien du tutoriel tant que l'invitation n'est ni fermée ni suivie.
	const badgeTutoriel = useStore(
		storeTutoriel,
		e => e.compte !== null && !e.invitationFermee && e.termines.length === 0
	)
	return (
		<ul className="flex w-full flex-col items-start justify-center gap-2" data-tuto="nav-liens">
			{liensNav.map(({ href, icone, texte, actif, tuto }) => {
				const courant = actif && lienActif(href, chemin)
				const contenu = (
					<span
						className={`flex w-full items-center justify-start gap-3 rounded-lg px-4 py-2 transition-all ${
							courant ? 'bg-sky-800' : 'group-hover:bg-sky-900'
						}`}
					>
						<i aria-hidden="true" className={`fi ${icone} icon flex group-hover:text-sky-50`}></i>
						<span className="text-white transition-all group-hover:text-sky-50">{texte}</span>
						{href === '/admin/tutoriel' && badgeTutoriel && (
							<span className="ml-auto rounded-full bg-amber-300 px-2 py-0.5 text-[11px] font-medium text-sky-950">
								Nouveau
							</span>
						)}
					</span>
				)
				return (
					<li key={href} className="w-full">
						{actif ? (
							<Link
								href={href}
								data-tuto={tuto}
								aria-current={courant ? 'page' : undefined}
								onClick={onNaviguer}
								className="group flex w-full flex-row items-center gap-3 no-underline focus-visible:rounded-lg focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-white"
							>
								{contenu}
							</Link>
						) : (
							<span
								aria-disabled="true"
								title="Bientôt disponible"
								className="group flex w-full cursor-not-allowed flex-row items-center gap-3 opacity-25"
							>
								{contenu}
								<span className="sr-only"> (bientôt disponible)</span>
							</span>
						)}
					</li>
				)
			})}
		</ul>
	)
}
