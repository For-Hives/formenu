'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleIngredientState } from '@/lib/gestion/services/switchElementsActivation'
import { useMenusStore } from '@/lib/gestion/stores/menu.store'

export default function ToggleIngredientComponent({
	id,
	activated,
	menuId,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
	menuId: number | string
}) {
	// Plus de session dans le navigateur : la Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const session = null
	// set store to update other same ingredients accross the page, not only the one we are updating
	const setStore = useMenusStore(state => state.setMenu)

	const updateIngredient = async (id: number | null | undefined, checked: boolean) => {
		await toggleIngredientState(id as number, checked, session, menuId, setStore)
	}

	return <ToggleComponent id={id} activated={activated} onUpdate={updateIngredient} />
}
