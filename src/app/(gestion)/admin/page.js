import Nav from '@/components/gestion/Nav/Nav.component'
import Image from 'next/image'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function Home() {
	await exigerSession()

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full items-center justify-center overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<div className="flex w-full flex-row items-center justify-around">
					<a
						href="/admin/cartes"
						className="flex flex-col items-center justify-center gap-6 no-underline"
					>
						<Image
							src="/icons/see_menu.svg"
							alt="Menu des cartes"
							width={250}
							height={250}
						/>
						<span className="text-xl font-bold">
							Voir les cartes existantes
						</span>
					</a>
					<a
						href="/admin/cartes/nouvelle"
						className="flex flex-col items-center justify-center gap-6 no-underline"
					>
						<Image
							src="/icons/add_menu.svg"
							alt="Menu ajout de carte"
							width={250}
							height={250}
						/>
						<span className="text-xl font-bold">Créer une nouvelle carte</span>
					</a>
				</div>
			</main>
		</>
	)
}
