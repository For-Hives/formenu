'use client'

import { Suspense, useEffect, useState } from 'react'
import { DishesComponents } from '@/components/carte/Dishes/Dishes.components'
import SkeletonDishComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonDish.components'
import type { OptionTri } from '@/lib/carte/enum/optionsSortData'
import { type PlatFiltre, useFilterStore } from '@/lib/carte/providers/useFilterStore'
import { checkIfActivated } from '@/lib/carte/services/checkIfActivated'
import type { AvecRestaurant, CarteCategory } from '@/lib/carte/types'

const DishesListComponents = ({
	category,
	company,
	data,
	content_website_from_company,
}: AvecRestaurant & { category: string; company: string; data: CarteCategory | undefined }) => {
	const [filteredDishes, setFilteredDishes] = useState<PlatFiltre[] | null>(null)

	const checkDiet = useFilterStore(state => state.checkDiet)
	const checkAllergens = useFilterStore(state => state.checkAllergens)

	const dataStore = useFilterStore(state => state.data)
	const setData = useFilterStore(state => state.setData)

	const selectedDiet = useFilterStore(state => state.selectedDiet)
	const selectedAllergens = useFilterStore(state => state.selectedAllergens)
	const selectedOptionSort = useFilterStore(state => state.selectedOptionSort)
	const searchTerms = useFilterStore(state => state.searchTerms)

	useEffect(() => {
		if (!dataStore && searchTerms === '') {
			// 	get data
			setData(data!.dishes)
		}
		if (!dataStore) return

		const dishes = dataStore.filter(dish => {
			return checkDiet(dish, selectedDiet) && checkAllergens(dish, selectedAllergens)
		})

		switch ((selectedOptionSort as OptionTri).key) {
			case 'priceAsc':
				dishes.sort((a, b) => a.price! - b.price!)
				break
			case 'priceDesc':
				dishes.sort((a, b) => b.price! - a.price!)
				break
			case 'alphaAZ':
				dishes.sort((a, b) => a.name.localeCompare(b.name))
				break
			case 'alphaZA':
				dishes.sort((a, b) => b.name.localeCompare(a.name))
				break
			case 'dateAsc':
				dishes.sort(
					(a, b) => (new Date(a.createdAt) as unknown as number) - (new Date(b.createdAt) as unknown as number)
				)
				break
			case 'dateDesc':
				dishes.sort(
					(a, b) => (new Date(b.createdAt) as unknown as number) - (new Date(a.createdAt) as unknown as number)
				)
				break
			default:
				break
		}

		setFilteredDishes(dishes)
	}, [category, company, selectedDiet, selectedAllergens, selectedOptionSort, dataStore])

	return (
		<>
			{filteredDishes && filteredDishes?.length > 0 ? (
				<div className={`container-dishes`}>
					<Suspense fallback={<SkeletonDishComponents />}>
						{filteredDishes.map(
							dish =>
								checkIfActivated(dish) && (
									<DishesComponents
										dish={dish}
										key={dish.id}
										content_website_from_company={content_website_from_company}
									/>
								)
						)}
					</Suspense>
				</div>
			) : (
				<div className={`container-dishes`}>
					{/* Recherche sans résultat : le dire, plutôt qu'une page vide. */}
					{filteredDishes?.length === 0 && searchTerms.trim() !== '' ? (
						<p className={'w-full py-8 text-center text-sm text-gray-700'}>
							Aucun plat ne correspond à « {searchTerms.trim()} ».
						</p>
					) : (
						<Suspense fallback={<SkeletonDishComponents />} />
					)}
				</div>
			)}
		</>
	)
}

export default DishesListComponents
