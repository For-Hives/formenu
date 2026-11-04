'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleMenuState } from '@/lib/gestion/services/switchElementsActivation'

export default function ToggleMenuComponent({
	id,
	activated,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
}) {
	// Plus de session dans le navigateur : la Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const session = null
	const updateMenu = async (id: number | null | undefined, checked: boolean) => {
		await toggleMenuState(id as number, checked, session)
	}
	return <ToggleComponent id={id} activated={activated} onUpdate={updateMenu} />
}
