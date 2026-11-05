import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import CategoriesWrapper from '@/components/gestion/Categories/CategoriesWrapper'
import { cartesDuRestaurant, categoriesDuRestaurant, platsDuRestaurant } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function Home() {
	const ctx = await exigerSession()
	const session = null

	const categoriesBase = await categoriesDuRestaurant(ctx)

	let categories = await categoriesDuRestaurant(ctx)
	categories = categories.filter(category => category.depth === 0)

	const dishes = await platsDuRestaurant(ctx)

	// Ancien GET /api/my-menus : les cartes du restaurant, sans relations.
	const menus = (await cartesDuRestaurant(ctx)).map(({ company, ...menu }) => menu)

	return (
		<CadreAdminComponent>
			<div className="flex flex-col gap-2" data-tuto="categories-entete">
				<h1>Mes catégories</h1>
				<span className="text-sm sm:text-base">
					Les sections et sous-sections de toutes vos cartes, réunies dans un tableau. Pour les ranger dans une carte,
					l&apos;éditeur de la carte (Mes cartes, « Sections et réglages ») est plus simple.
				</span>
			</div>
			<CategoriesWrapper
				categoriesBase={categoriesBase}
				session={session}
				dishes={dishes}
				menus={menus}
				categoriesFromParent={categories}
			/>
		</CadreAdminComponent>
	)
}
