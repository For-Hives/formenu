import Image from 'next/image'
import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import InvitationTutorielComponent from '@/components/gestion/Tutoriel/InvitationTutoriel.component'

export default async function Home() {
	return (
		<CadreAdminComponent>
			<InvitationTutorielComponent />
			<div className="flex w-full flex-1 flex-col items-center justify-center gap-12 sm:flex-row sm:justify-around">
				<a
					href="/admin/cartes"
					data-tuto="accueil-cartes"
					className="flex flex-col items-center justify-center gap-6 no-underline"
				>
					<Image
						src="/icons/see_menu.svg"
						alt="Menu des cartes"
						width={250}
						height={250}
						className="h-40 w-40 sm:h-[250px] sm:w-[250px]"
					/>
					<span className="text-xl font-bold">Voir les cartes existantes</span>
				</a>
				<a
					href="/admin/cartes/nouvelle"
					data-tuto="accueil-nouvelle-carte"
					className="flex flex-col items-center justify-center gap-6 no-underline"
				>
					<Image
						src="/icons/add_menu.svg"
						alt="Menu ajout de carte"
						width={250}
						height={250}
						className="h-40 w-40 sm:h-[250px] sm:w-[250px]"
					/>
					<span className="text-xl font-bold">Créer une nouvelle carte</span>
				</a>
			</div>
		</CadreAdminComponent>
	)
}
