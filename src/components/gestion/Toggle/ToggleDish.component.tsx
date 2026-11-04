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
	// const setStore = useMenusStore(state => state.setMenu)
	// const menu = useMenusStore(state => state.menu)

	// Plus de session dans le navigateur : la Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const session = null
	const updateDish = async (id: number | null | undefined, checked: boolean) => {
		await toggleDishState(id as number, checked, session)
	}
	return <ToggleComponent id={id} activated={!!activated} onUpdate={updateDish} />
}
