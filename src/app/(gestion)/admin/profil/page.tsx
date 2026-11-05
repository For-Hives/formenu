import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import FormTabsComponent from '@/components/gestion/Profil/FormTabs.component'
import { logoDuRestaurant, moi, visibiliteDuRestaurant } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function Profile() {
	const session = await exigerSession()

	// Ancien GET /api/users/me : seulement ce que le formulaire affiche.
	const { lastname, firstname, email, phoneNumber, profilePictureUrl } = await moi(session)
	const user = { lastname, firstname, email, phoneNumber, profilePictureUrl }
	// Onglet « Mon restaurant » : seulement pour un compte rattaché à un restaurant.
	const restaurant = await visibiliteDuRestaurant(session).catch(() => null)
	const logo = restaurant ? await logoDuRestaurant(session) : null

	return (
		<CadreAdminComponent>
			<div className="flex w-full max-w-3xl flex-col gap-8">
				<div className="flex flex-col" data-tuto="profil-entete">
					<h1 className="pb-2">Modification de votre profil</h1>
					<span>Configurez vos paramètres personnels et ceux de votre restaurant.</span>
				</div>
				<FormTabsComponent user={user} restaurant={restaurant} logo={logo} />
			</div>
		</CadreAdminComponent>
	)
}
