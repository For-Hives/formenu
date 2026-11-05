import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import { DishTableComponent } from '@/components/gestion/Dish/Table/DishTable.component'
import {
	categoriesDeProfondeur,
	ingredientsDuRestaurant,
	platsDuRestaurant,
	typesDePlat,
} from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'
import { allergensList } from '@/lib/gestion/services/allergens/getAllergens'
import { dietsList } from '@/lib/gestion/services/diets/getDiets'

export default async function Page() {
	const ctx = await exigerSession()
	const session = null

	const dishes = await platsDuRestaurant(ctx)
	const ingredients = await ingredientsDuRestaurant(ctx)
	const typeDishes = await typesDePlat(ctx)
	const categories = await categoriesDeProfondeur(ctx, 1)

	return (
		<CadreAdminComponent>
			<div className="flex flex-col gap-2" data-tuto="plats-entete">
				<h1>Mes plats</h1>
				<span className="text-sm sm:text-base">
					Tous les plats de votre restaurant, toutes cartes confondues : recherchez, modifiez ou ajoutez un plat.
				</span>
			</div>
			<DishTableComponent
				dishBase={dishes}
				ingredients={ingredients}
				allergens={allergensList}
				diets={dietsList}
				session={session}
				categories={categories?.data}
				typeDishes={typeDishes?.data}
			/>
		</CadreAdminComponent>
	)
}
