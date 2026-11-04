import NavComponent from '@/components/gestion/Nav/Nav.component'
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
		<>
			<NavComponent />
			{session && (
				// +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar
				<main className="min-h-screen w-full overflow-hidden py-8 pl-[calc(250px+4rem)]">
					<div className="flex w-1/2 flex-col gap-8">
						<div className="flex w-full flex-col gap-8">
							<div className="flex flex-col">
								<h1 className="pb-2">Modification de votre profil</h1>
								<span>Configurez vos paramètres personnels</span>
							</div>
						</div>
						<FormTabsComponent user={user} restaurant={restaurant} logo={logo} />
					</div>
				</main>
			)}
		</>
	)
}
