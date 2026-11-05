import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import FormTabsComponent from '@/components/gestion/Profil/FormTabs.component'
import { changementEmailEnCours, logoDuRestaurant, moi, visibiliteDuRestaurant } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function Profile() {
	const session = await exigerSession()

	// Ancien GET /api/users/me : seulement ce que le formulaire affiche.
	const { lastname, firstname, email, phoneNumber, profilePictureUrl } = await moi(session)
	const user = { lastname, firstname, email, phoneNumber, profilePictureUrl }
	// Onglet « Mon restaurant » : seulement pour un compte rattaché à un restaurant.
	const restaurant = await visibiliteDuRestaurant(session).catch(() => null)
	const logo = restaurant ? await logoDuRestaurant(session) : null
	// Changement d'email en attente de confirmation : seulement la nouvelle adresse (jamais le jeton).
	const enAttente = await changementEmailEnCours(session)
	const emailEnAttente = enAttente ? { email: enAttente.email } : null

	return (
		<CadreAdminComponent>
			<div className="flex w-full max-w-3xl flex-col gap-6">
				{/* En-tête comme les autres pages de l'admin (Mes catégories…) : le sous-titre ne dépasse plus le titre sur mobile. */}
				<div className="flex flex-col gap-2" data-tuto="profil-entete">
					<h1>Modification de votre profil</h1>
					<span className="text-sm sm:text-base">
						Configurez vos paramètres personnels et ceux de votre restaurant.
					</span>
				</div>
				<FormTabsComponent user={user} restaurant={restaurant} logo={logo} emailEnAttente={emailEnAttente} />
			</div>
		</CadreAdminComponent>
	)
}
