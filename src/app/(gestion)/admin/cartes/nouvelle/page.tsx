import Link from 'next/link'
import FormulaireCarteComponent from '@/components/gestion/Cartes/FormulaireCarte.component'
import Nav from '@/components/gestion/Nav/Nav.component'
import { moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

/** Lot L7 : création d'une carte (tuile « Créer une nouvelle carte » du tableau de bord). */
export default async function Page() {
	const user = await moi(await exigerSession())

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full flex-col gap-6 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<nav aria-label="Fil d'Ariane" className="text-sm">
					<Link href="/admin/cartes" className="text-sky-900">
						Mes cartes
					</Link>
					<span aria-hidden="true" className="px-2 text-gray-400">
						/
					</span>
					<span>Nouvelle carte</span>
				</nav>
				<div className={'flex flex-col gap-2'}>
					<h1>Création d&apos;une carte</h1>
					<span>
						Donnez un titre à votre carte : à l&apos;étape suivante, vous y ajouterez ses sections, ses sous-sections et
						ses plats.
					</span>
				</div>
				{user?.company ? (
					<FormulaireCarteComponent />
				) : (
					<div className="rounded border border-yellow-400 bg-yellow-100 p-4">
						<h2 className="font-bold text-yellow-800">Aucune entreprise associée</h2>
						<p>Votre compte n&apos;est pas associé à une entreprise. Contactez un administrateur.</p>
					</div>
				)}
			</main>
		</>
	)
}
