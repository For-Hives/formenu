import { utilisateurConnecte } from '@/lib/gestion/serveur/session'
import { metaPage } from '@/lib/seo'
import Signin from './Signin'

export const metadata = metaPage({
	titre: 'Connexion à ForMenu',
	description:
		"Connectez-vous à l'administration de ForMenu pour modifier la carte de votre restaurant : plats, allergènes, sections et QR code.",
	chemin: '/admin/connexion',
	noindex: true,
})

/** Connexion à l'admin (ancienne /auth/signin, qui redirige ici en 308). */
export default async function Page() {
	const user = await utilisateurConnecte()
	// Seuls le nom d'utilisateur et l'email partent dans la page (« Bonjour … »), comme la session next-auth.
	const session = user
		? { user: { name: (user.username as string | undefined) || null, email: user.email || null } }
		: null
	return <Signin session={session} />
}
