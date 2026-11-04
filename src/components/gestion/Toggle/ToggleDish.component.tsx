'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleDishState } from '@/lib/gestion/services/switchElementsActivation'

export default function ToggleDishComponent({
	id,
	activated,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
}) {
	// La Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const updateDish = async (id: number | null | undefined, checked: boolean) => {
		await toggleDishState(id as number, checked)
	}
	return <ToggleComponent collection="dishes" id={id} activated={activated} onUpdate={updateDish} label="Plat activé" />
}
