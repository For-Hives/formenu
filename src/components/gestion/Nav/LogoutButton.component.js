'use client'
import React from 'react'
import { seDeconnecter } from '@/lib/gestion/actions'
import { CustomSvgComponent } from '@/components/gestion/CustomSvg.component'

async function signOut() {
	await seDeconnecter()
	// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet voulu : la session a changé, rien du client précédent ne doit rester
	window.location.assign('/admin/connexion')
}

function LogoutButtonComponent() {
	return (
		<button
			onClick={signOut}
			className="flex h-[40px] w-full items-center justify-start gap-2 rounded-lg border-2 border-sky-700 no-underline transition hover:bg-sky-700"
		>
			<CustomSvgComponent
				url="/assets/navbar/logout_icon.svg"
				classNames="bg-white ml-2 w-[20px] h-[20px]"
			/>
			<span className="text-white">Déconnexion</span>
		</button>
	)
}

export default LogoutButtonComponent
