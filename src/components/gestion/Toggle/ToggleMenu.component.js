'use client'
import React from 'react'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import { toggleMenuState } from '@/lib/gestion/services/switchElementsActivation'

export default function ToggleMenuComponent({ id, activated }) {
	// Plus de session dans le navigateur : la Server Action relit l'utilisateur depuis le cookie HTTP-only.
	const session = null
	const updateMenu = async (id, checked) => {
		await toggleMenuState(id, checked, session)
	}
	return <ToggleComponent id={id} activated={activated} onUpdate={updateMenu} />
}
