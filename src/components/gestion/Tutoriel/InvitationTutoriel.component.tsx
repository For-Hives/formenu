'use client'
import Link from 'next/link'
import { useStore } from 'zustand'
import { chapitres } from '@/lib/gestion/tutoriel/chapitres'
import { fermerInvitation, lancerParcours, storeTutoriel } from '@/lib/gestion/tutoriel/store'

/**
 * Invitation discrète au tutoriel, en tête du tableau de bord : tant qu'aucun chapitre n'est commencé ni
 * l'invitation fermée (par compte, dans ce navigateur). Fermée une fois, elle ne revient pas.
 */
export default function InvitationTutorielComponent() {
	const visible = useStore(
		storeTutoriel,
		e => e.compte !== null && !e.invitationFermee && e.termines.length === 0 && e.visite === null
	)
	if (!visible) return null
	return (
		<section
			aria-labelledby="titre-invitation-tutoriel"
			data-testid="invitation-tutoriel"
			className="flex w-full flex-col gap-4 rounded-2xl border border-sky-900/10 bg-white p-5 shadow-md sm:flex-row sm:items-center"
		>
			<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-900">
				<i aria-hidden="true" className="fi fi-rr-graduation-cap flex text-2xl"></i>
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<h2 id="titre-invitation-tutoriel" className="font-playpen_sans text-base font-bold text-sky-950">
					Première visite ? Laissez-vous guider.
				</h2>
				<p className="text-sm text-slate-600">
					Le tutoriel vous montre chaque partie de l&apos;admin, pas à pas, directement sur l&apos;écran (
					{chapitres.length} courts chapitres, à votre rythme).
				</p>
			</div>
			<div className="flex shrink-0 flex-wrap items-center gap-2">
				<button
					type="button"
					onClick={lancerParcours}
					className="flex items-center gap-2 rounded-md bg-sky-900 px-4 py-2 text-sm font-medium text-white no-underline transition hover:bg-sky-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
				>
					<i aria-hidden="true" className="fi fi-rr-play flex text-xs"></i>
					Voir le tutoriel
				</button>
				<Link
					href="/admin/tutoriel"
					className="rounded-md px-3 py-2 text-sm text-sky-900 no-underline transition hover:bg-sky-50"
				>
					Les chapitres
				</Link>
				<button
					type="button"
					onClick={fermerInvitation}
					aria-label="Fermer l'invitation au tutoriel"
					title="Fermer"
					className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 no-underline transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700"
				>
					<i aria-hidden="true" className="fi fi-rr-cross-small flex text-lg"></i>
				</button>
			</div>
		</section>
	)
}
