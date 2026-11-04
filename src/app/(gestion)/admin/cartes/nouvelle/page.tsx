import Link from 'next/link'
import CadreCartesComponent from '@/components/gestion/Cartes/CadreCartes.component'
import FormulaireCarteComponent from '@/components/gestion/Cartes/FormulaireCarte.component'
import { moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

/** Lot L7 : création d'une carte (tuile « Créer une nouvelle carte » du tableau de bord). */
export default async function Page() {
	const user = await moi(await exigerSession())

	return (
		<CadreCartesComponent>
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
		</CadreCartesComponent>
	)
}
