'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleIngredientState } from '@/lib/gestion/services/switchElementsActivation'

/**
 * Interrupteur d'un ingrédient. Le même ingrédient affiché sous plusieurs plats partage son état (store des
 * activations) : plus besoin de relire toute la carte après chaque bascule, comme le faisait l'ancien admin.
 */
export default function ToggleIngredientComponent({
	id,
	activated,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
	/** Ancienne prop (relecture de la carte après bascule), plus utilisée. */
	menuId?: number | string
}) {
	const updateIngredient = async (id: number | null | undefined, checked: boolean) => {
		await toggleIngredientState(id as number, checked)
	}
	return (
		<ToggleComponent
			collection="ingredients"
			id={id}
			activated={activated}
			onUpdate={updateIngredient}
			label="Ingrédient activé"
		/>
	)
}
