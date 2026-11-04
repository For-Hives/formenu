import { redirect } from 'next/navigation'

import { utilisateurConnecte } from '@/lib/gestion/serveur/session'
import Inscription from './Inscription'

export const metadata = { title: 'Inscription - ForMenu' }

/** Inscription libre et gratuite (lot L8) : email, mot de passe, nom du restaurant. */
export default async function Page() {
	if (await utilisateurConnecte()) redirect('/admin')
	return <Inscription />
}
