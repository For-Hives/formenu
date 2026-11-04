'use client'
import { useStore } from 'zustand'
import ToggleDishComponent from '@/components/gestion/Toggle/ToggleDish.component'
import { cleActivation, storeActivations, valeurActivation } from '@/lib/gestion/stores/activations.store'
import type { PlatEnEdition } from '@/lib/gestion/types'

export function ModalHeaderContentComponent(props: {
	allergensUpdateOpen: boolean
	ingredientsUpdateOpen: boolean
	lastDishClicked: PlatEnEdition
	isAddMode: boolean
}) {
	// Même état que l'interrupteur (et que celui de la rangée du plat) : basculé ailleurs, le texte suit.
	const active = useStore(storeActivations, etat =>
		valeurActivation(cleActivation('dishes', props.lastDishClicked.id), props.lastDishClicked.activated, etat)
	)
	return (
		<>
			<h2 className={'font-semibold'}>
				{props.allergensUpdateOpen
					? `Modifier les allergènes${props.lastDishClicked.name ? ` : ${props.lastDishClicked.name}` : ''}`
					: props.ingredientsUpdateOpen
						? `Modifier les ingrédients${props.lastDishClicked.name ? ` : ${props.lastDishClicked.name}` : ''}`
						: `${
								props.lastDishClicked.name ? `Modifier le plat ${props.lastDishClicked.name}` : 'Créer un nouveau plat'
							} `}
			</h2>
			{!props.isAddMode && (
				<div className={'flex gap-4'}>
					<div>
						<div className={'flex items-center gap-4'}>
							{active ? (
								<span className={'whitespace-nowrap text-sm font-light'}>Plat activé !</span>
							) : (
								<span className={'whitespace-nowrap text-sm font-light'}>Plat désactivé !</span>
							)}
							<ToggleDishComponent
								id={props.lastDishClicked.id}
								activated={props.lastDishClicked.activated}
								nom={props.lastDishClicked.name}
							/>
						</div>
					</div>
				</div>
			)}
		</>
	)
}
