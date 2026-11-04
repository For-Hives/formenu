'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleDishState } from '@/lib/gestion/services/switchElementsActivation'

export default function ToggleDishComponent({
	id,
	activated,
	nom,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
	/** Nom du plat, pour le lecteur d'écran (une liste de plats a un interrupteur par plat). */
	nom?: string | null
}) {
	// La Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const updateDish = async (id: number | null | undefined, checked: boolean) => {
		await toggleDishState(id as number, checked)
	}
	return (
		<ToggleComponent
			collection="dishes"
			id={id}
			activated={activated}
			onUpdate={updateDish}
			label={nom ? `Activer le plat ${nom}` : 'Plat activé'}
		/>
	)
}
