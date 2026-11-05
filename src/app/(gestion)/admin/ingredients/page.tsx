import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import { IngredientsTableComponent } from '@/components/gestion/Ingredients/IngredientsTable.component'
import { ingredientsDuRestaurant } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function Home() {
	const ctx = await exigerSession()
	const session = null

	const ingredients = await ingredientsDuRestaurant(ctx)

	return (
		<CadreAdminComponent>
			<div className="flex flex-col gap-2" data-tuto="ingredients-entete">
				<h1>Mes ingrédients</h1>
				<span className="text-sm sm:text-base">
					Les ingrédients de vos plats. Un ingrédient désactivé (rupture, saison terminée) masque sur la carte les plats
					qui le contiennent.
				</span>
			</div>
			<IngredientsTableComponent ingredientsBase={ingredients} session={session} />
		</CadreAdminComponent>
	)
}
