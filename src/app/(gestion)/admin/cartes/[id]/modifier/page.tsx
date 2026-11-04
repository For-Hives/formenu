import Link from 'next/link'
import { notFound } from 'next/navigation'
import ArbreCategoriesComponent from '@/components/gestion/Cartes/ArbreCategories.component'
import FormulaireCarteComponent from '@/components/gestion/Cartes/FormulaireCarte.component'
import SuppressionCarteComponent from '@/components/gestion/Cartes/SuppressionCarte.component'
import Nav from '@/components/gestion/Nav/Nav.component'
import ToggleMenuComponent from '@/components/gestion/Toggle/ToggleMenu.component'
import { arbreDeLaCarte, carte as lireCarte } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

/** Lot L7 : réglages d'une carte, arborescence et ordre de ses catégories et de ses plats, suppression. */
export default async function Page(props: { params: Promise<{ id: string }> }) {
	const params = await props.params
	const ctx = await exigerSession()
	// Carte inexistante ou d'un autre restaurant : même réponse, 404.
	const carte = await lireCarte(ctx, params.id).catch(() => null)
	if (!carte) notFound()
	const arbre = await arbreDeLaCarte(ctx, carte.id)

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full flex-col gap-8 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<div className={'flex items-start justify-between gap-8'}>
					<div className={'flex flex-col gap-2'}>
						<h1>Réglages de la carte</h1>
						<span>
							<Link href="/admin/cartes" className="no-underline">
								←
							</Link>{' '}
							<span className={'font-playpen_sans font-black italic'}>&quot;{carte.title}&quot;</span>
						</span>
					</div>
					<div className={'flex items-center gap-6'}>
						<ToggleMenuComponent id={carte.id} activated={carte.activated} />
						<SuppressionCarteComponent id={carte.id} titre={carte.title} />
					</div>
				</div>
				<FormulaireCarteComponent key={carte.updatedAt} carte={carte} />
				<ArbreCategoriesComponent menuId={carte.id} arbre={arbre} />
			</main>
		</>
	)
}
