import Nav from '@/components/gestion/Nav/Nav.component'
import React from 'react'
import { notFound } from 'next/navigation'

import MenusDetails from '@/components/gestion/Dish/Base/MenusDetails.component'
import { allergensList } from '@/lib/gestion/services/allergens/getAllergens'
import { dietsList } from '@/lib/gestion/services/diets/getDiets'
import { exigerSession } from '@/lib/gestion/serveur/session'
import {
	carteDetaillee,
	categoriesDeProfondeur,
	ingredientsDuRestaurant,
	typesDePlat,
} from '@/lib/gestion/serveur/operations'

export default async function Page(props) {
	const params = await props.params
	const ctx = await exigerSession()
	// Plus de jeton dans le navigateur : les composants reçoivent une session vide, les Server Actions relisent le cookie.
	const session = null
	const idMenu = params.id
	// Carte inexistante ou d'un autre restaurant : même réponse, 404.
	const menu = await carteDetaillee(ctx, idMenu).catch(() => null)
	if (!menu) notFound()
	const ingredients = await ingredientsDuRestaurant(ctx)
	const typeDishes = await typesDePlat(ctx)
	const categories = await categoriesDeProfondeur(ctx, 1)

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full flex-col gap-6 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<div className={'flex flex-col gap-2'}>
					<h1>Modification de la carte</h1>
					<span>
						Vous pouvez modifier, activer et désactiver des cartes, ingrédients
						ou plat à la volée ici !
					</span>
				</div>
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
			</main>
		</>
	)
}
