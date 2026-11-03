import Nav from '@/components/gestion/Nav/Nav.component'
import { IngredientsTableComponent } from '@/components/gestion/Ingredients/IngredientsTable.component'
import { exigerSession } from '@/lib/gestion/serveur/session'
import { ingredientsDuRestaurant } from '@/lib/gestion/serveur/operations'

export default async function Home() {
	const ctx = await exigerSession()
	const session = null

	const ingredients = await ingredientsDuRestaurant(ctx)

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full items-center justify-center overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<IngredientsTableComponent
					ingredientsBase={ingredients}
					session={session}
				/>
			</main>
		</>
	)
}
