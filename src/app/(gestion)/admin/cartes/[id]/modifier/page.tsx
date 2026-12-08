import Link from 'next/link'
import { notFound } from 'next/navigation'
import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import ArbreCategoriesComponent from '@/components/gestion/Cartes/ArbreCategories.component'
import FormulaireCarteComponent from '@/components/gestion/Cartes/FormulaireCarte.component'
import OngletsCarteComponent from '@/components/gestion/Cartes/OngletsCarte.component'
import SuppressionCarteComponent from '@/components/gestion/Cartes/SuppressionCarte.component'
import ToggleMenuComponent from '@/components/gestion/Toggle/ToggleMenu.component'
import { lienCartePublique } from '@/lib/gestion/lienCarte'
import { arbreDeLaCarte, carte as lireCarte, moi, platsNonRanges } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

/** Réglages d'une carte : sections, sous-sections et plats (glisser-déposer), informations, mise en ligne, suppression. */
export default async function Page(props: { params: Promise<{ id: string }> }) {
	const params = await props.params
	const ctx = await exigerSession()
	// Carte inexistante ou d'un autre restaurant : même réponse, 404.
	const carte = await lireCarte(ctx, params.id).catch(() => null)
	if (!carte) notFound()
	const [arbre, nonRanges, utilisateur] = await Promise.all([
		arbreDeLaCarte(ctx, carte.id),
		platsNonRanges(ctx),
		moi(ctx),
	])
	const lienPublic = lienCartePublique(utilisateur?.company?.slug)

	return (
		<CadreAdminComponent>
			<nav aria-label="Fil d'Ariane" className="text-sm">
				<Link href="/admin/cartes" className="text-sky-900">
					Mes cartes
				</Link>
				<span aria-hidden="true" className="px-2 text-gray-400">
					/
				</span>
				<span>{carte.title}</span>
			</nav>
			<header className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="wrap-break-word">{carte.title}</h1>
					<span className="text-sm text-gray-600">
						{carte.activated
							? 'En ligne : vos clients voient cette carte.'
							: 'Hors ligne : vos clients ne la voient pas.'}
					</span>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					<span data-tuto="carte-interrupteur" className="flex">
						<ToggleMenuComponent id={carte.id} activated={carte.activated} titre={carte.title} />
					</span>
					{lienPublic && (
						<a
							href={lienPublic}
							target="_blank"
							rel="noopener"
							className="flex items-center gap-2 rounded-md border border-sky-900/30 bg-white px-3 py-2 text-sm text-sky-900 no-underline transition hover:bg-sky-50"
						>
							<i aria-hidden="true" className="fi fi-rr-eye flex"></i>
							Voir la carte publique
						</a>
					)}
					<Link
						href={`/admin/cartes/${carte.id}`}
						data-tuto="carte-fiches"
						className="flex items-center gap-2 rounded-md bg-sky-900 px-3 py-2 text-sm text-white no-underline transition hover:bg-sky-700"
					>
						<i aria-hidden="true" className="fi fi-rr-utensils flex"></i>
						Fiches des plats
					</Link>
					<span data-tuto="carte-supprimer" className="flex">
						<SuppressionCarteComponent id={carte.id} titre={carte.title} />
					</span>
				</div>
			</header>
			<OngletsCarteComponent
				nbSections={arbre.length}
				structure={<ArbreCategoriesComponent menuId={carte.id as number} arbre={arbre} nonRanges={nonRanges} />}
				informations={<FormulaireCarteComponent key={carte.updatedAt} carte={carte} />}
			/>
		</CadreAdminComponent>
	)
}
