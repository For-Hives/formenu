'use client'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleMenuState } from '@/lib/gestion/services/switchElementsActivation'

export default function ToggleMenuComponent({
	id,
	activated,
	titre,
}: {
	id: number | null | undefined
	activated: boolean | null | undefined
	/** Titre de la carte, pour le lecteur d'écran (à passer depuis les pages /admin/cartes). */
	titre?: string | null
}) {
	// La Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const updateMenu = async (id: number | null | undefined, checked: boolean) => {
		await toggleMenuState(id as number, checked)
	}
	return (
		<ToggleComponent
			collection="menus"
			id={id}
			activated={activated}
			onUpdate={updateMenu}
			label={titre ? `Mettre en ligne la carte ${titre}` : 'Carte en ligne'}
		/>
	)
}
