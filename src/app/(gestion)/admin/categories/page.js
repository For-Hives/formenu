import Nav from '@/components/gestion/Nav/Nav.component'
import CategoriesWrapper from '@/components/gestion/Categories/CategoriesWrapper'
import { exigerSession } from '@/lib/gestion/serveur/session'
import { cartesDuRestaurant, categoriesDuRestaurant, platsDuRestaurant } from '@/lib/gestion/serveur/operations'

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
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full items-center justify-center overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<CategoriesWrapper
					categoriesBase={categoriesBase}
					session={session}
					dishes={dishes}
					menus={menus}
					categoriesFromParent={categories}
				/>
			</main>
		</>
	)
}
