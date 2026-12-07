import Link from 'next/link'
import { notFound } from 'next/navigation'
import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import MenusDetails from '@/components/gestion/Dish/Base/MenusDetails.component'
import { lienCartePublique } from '@/lib/gestion/lienCarte'
import { periode } from '@/lib/gestion/periode'
import {
	carteDetaillee,
	categoriesDeProfondeur,
	ingredientsDuRestaurant,
	carte as lireCarte,
	moi,
	typesDePlat,
} from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'
import { allergensList } from '@/lib/gestion/services/allergens/getAllergens'
import { dietsList } from '@/lib/gestion/services/diets/getDiets'

export default async function Page(props: { params: Promise<{ id: string }> }) {
	const params = await props.params
	const ctx = await exigerSession()
	// Plus de jeton dans le navigateur : les composants reçoivent une session vide, les Server Actions relisent le cookie.
	const session = null
	const idMenu = params.id
	// Carte inexistante ou d'un autre restaurant : même réponse, 404.
	const menu = await carteDetaillee(ctx, idMenu).catch(() => null)
	if (!menu) notFound()
	const [reglages, ingredients, typeDishes, categories, utilisateur] = await Promise.all([
		lireCarte(ctx, menu.id),
		ingredientsDuRestaurant(ctx),
		typesDePlat(ctx),
		categoriesDeProfondeur(ctx, 1),
		moi(ctx),
	])
	const lienPublic = lienCartePublique(utilisateur?.company?.slug)
	const nbPlats = menu.categories.reduce((n, c) => n + c.dishes.length, 0)
	const bouton =
		'flex items-center gap-2 rounded-md px-3 py-2 text-sm no-underline transition focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700'

	return (
		<CadreAdminComponent>
			<nav aria-label="Fil d'Ariane" className="text-sm">
				<Link href="/admin/cartes" className="text-sky-900">
					Mes cartes
				</Link>
				<span aria-hidden="true" className="px-2 text-gray-400">
					/
				</span>
				<span>{menu.title}</span>
			</nav>
			<header className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="wrap-break-word">{menu.title}</h1>
					<span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
						<span className="flex items-center gap-1">
							<i aria-hidden="true" className="fi fi-rr-calendar flex"></i>
							{periode(reglages.available_date_start, reglages.available_date_end)}
						</span>
						<span>{menu.activated ? 'En ligne' : 'Hors ligne'}</span>
						<span>
							{nbPlats} plat{nbPlats > 1 ? 's' : ''}
						</span>
					</span>
					<span className="text-sm" data-tuto="fiches-entete">
						Fiches complètes des plats : description, prix, ingrédients, allergènes et photo.
					</span>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					{lienPublic && (
						<a
							href={lienPublic}
							target="_blank"
							rel="noopener"
							className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
						>
							<i aria-hidden="true" className="fi fi-rr-eye flex"></i>
							Carte publique
						</a>
					)}
					<Link
						href={`/admin/cartes/${menu.id}/modifier`}
						className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}
					>
						<i aria-hidden="true" className="fi fi-rr-settings flex"></i>
						Sections, ordre et réglages
					</Link>
				</div>
			</header>
			<div className="flex w-full flex-col gap-8">
				<MenusDetails
					menu={menu}
					ingredients={ingredients}
					allergens={allergensList}
					diets={dietsList}
					session={session}
					categories={categories?.data}
					categoryId={params.id}
					typeDishes={typeDishes?.data}
				/>
			</div>
		</CadreAdminComponent>
	)
}
