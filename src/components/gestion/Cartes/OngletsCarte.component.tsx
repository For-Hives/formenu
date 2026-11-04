'use client'
/**
 * Onglets de l'écran de réglages d'une carte : structure (sections et plats) et informations de la carte.
 * Les deux panneaux restent montés (un formulaire en cours garde sa saisie quand on change d'onglet).
 */
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react'

type Onglet = 'structure' | 'informations'

export default function OngletsCarteComponent({
	structure,
	informations,
	nbSections,
}: {
	structure: ReactNode
	informations: ReactNode
	nbSections: number
}) {
	const [actif, setActif] = useState<Onglet>('structure')
	const boutons = useRef<Record<Onglet, HTMLButtonElement | null>>({ structure: null, informations: null })
	const onglets: Array<{ cle: Onglet; icone: string; titre: ReactNode }> = [
		{
			cle: 'structure',
			icone: 'fi-rr-list',
			titre: (
				<>
					Sections et plats
					<span className="rounded-full bg-sky-100 px-2 text-xs text-sky-900">{nbSections}</span>
				</>
			),
		},
		{
			cle: 'informations',
			icone: 'fi-rr-settings-sliders',
			titre: (
				<span>
					Informations<span className="hidden sm:inline"> et apparence</span>
				</span>
			),
		},
	]
	// Flèches gauche / droite entre les onglets (motif ARIA « tabs »).
	const clavier = (event: KeyboardEvent) => {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
		const suivant: Onglet = actif === 'structure' ? 'informations' : 'structure'
		setActif(suivant)
		boutons.current[suivant]?.focus()
	}
	return (
		<div className="flex w-full min-w-0 flex-col">
			<div role="tablist" aria-label="Réglages de la carte" className="flex gap-6 border-b border-sky-900/10">
				{onglets.map(o => (
					<button
						key={o.cle}
						ref={b => {
							boutons.current[o.cle] = b
						}}
						type="button"
						role="tab"
						id={`onglet-${o.cle}`}
						data-tuto={`onglet-${o.cle}`}
						aria-selected={actif === o.cle}
						aria-controls={`panneau-${o.cle}`}
						tabIndex={actif === o.cle ? 0 : -1}
						onClick={() => setActif(o.cle)}
						onKeyDown={clavier}
						className={`-mb-px flex h-11 items-center gap-2 border-b-2 text-sm font-medium no-underline transition ${
							actif === o.cle ? 'border-sky-900 text-sky-900' : 'border-transparent text-gray-500 hover:text-sky-900'
						}`}
					>
						<i aria-hidden="true" className={`fi ${o.icone} flex`}></i>
						{o.titre}
					</button>
				))}
			</div>
			<div
				role="tabpanel"
				id="panneau-structure"
				aria-labelledby="onglet-structure"
				hidden={actif !== 'structure'}
				className="pt-6"
			>
				{structure}
			</div>
			<div
				role="tabpanel"
				id="panneau-informations"
				aria-labelledby="onglet-informations"
				hidden={actif !== 'informations'}
				className="pt-6"
			>
				{informations}
			</div>
		</div>
	)
}
