import { redirect } from 'next/navigation'

import { utilisateurConnecte } from '@/lib/gestion/serveur/session'
import { metaPage } from '@/lib/seo'
import Inscription from './Inscription'

export const metadata = metaPage({
	titre: 'Créer la carte de votre restaurant gratuitement | ForMenu',
	description:
		'Inscrivez-vous gratuitement sur ForMenu et créez la carte digitale de votre restaurant : QR code, allergènes et régimes, tutoriel guidé pour démarrer.',
	chemin: '/admin/inscription',
	noindex: true,
})

/** Inscription libre et gratuite (lot L8) : email, mot de passe, nom du restaurant. */
export default async function Page() {
	if (await utilisateurConnecte()) redirect('/admin')
	return <Inscription />
}
