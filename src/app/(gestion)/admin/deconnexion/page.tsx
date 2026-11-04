'use client'

import { useEffect } from 'react'
// admin/deconnexion (ancienne auth/signout/page.js) : session révoquée côté serveur, puis retour à la connexion.
import { LoaderComponent } from '@/components/gestion/Loaders/Loader.component'
import { seDeconnecter } from '@/lib/gestion/actions'

function Signout() {
	useEffect(() => {
		// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet voulu : la session a changé, rien du client précédent ne doit rester
		seDeconnecter().finally(() => window.location.assign('/admin/connexion'))
	}, [])

	// Display a loader while the sign-out process is in progress
	return <LoaderComponent />
}

export default Signout
