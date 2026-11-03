import Nav from '@/components/gestion/Nav/Nav.component'
import { DishTableComponent } from '@/components/gestion/Dish/Table/DishTable.component'
import { allergensList } from '@/lib/gestion/services/allergens/getAllergens'
import { dietsList } from '@/lib/gestion/services/diets/getDiets'
import { exigerSession } from '@/lib/gestion/serveur/session'
import {
	categoriesDeProfondeur,
	ingredientsDuRestaurant,
	platsDuRestaurant,
	typesDePlat,
} from '@/lib/gestion/serveur/operations'

export default async function Page() {
	const ctx = await exigerSession()
	const session = null

	const dishes = await platsDuRestaurant(ctx)
	const ingredients = await ingredientsDuRestaurant(ctx)
	const typeDishes = await typesDePlat(ctx)
	const categories = await categoriesDeProfondeur(ctx, 1)

	return (
		<>
			<Nav />
			<main className="flex min-h-screen w-full items-center justify-center overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<DishTableComponent
					dishBase={dishes}
					ingredients={ingredients}
					allergens={allergensList}
					diets={dietsList}
					session={session}
					categories={categories?.data}
					typeDishes={typeDishes?.data}
				/>
			</main>
		</>
	)
}
