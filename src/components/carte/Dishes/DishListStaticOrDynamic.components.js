'use client'
import { Suspense, useState } from 'react'
import DishesListComponents from '@/components/carte/Dishes/DishesList.components'
import SkeletonDishComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonDish.components'
import { optionsSortData } from '@/lib/carte/enum/optionsSortData'
import { useFilterStore } from '@/lib/carte/providers/useFilterStore'

export function DishListStaticOrDynamicComponents({
	category,
	company,
	DishesListStatic,
	data,
	content_website_from_company,
}) {
	const selectedDiet = useFilterStore(state => state.selectedDiet)
	const selectedAllergens = useFilterStore(state => state.selectedAllergens)
	const searchTerms = useFilterStore(state => state.searchTerms)
	const selectedOptionSort = useFilterStore(state => state.selectedOptionSort)

	return (
		<Suspense
			fallback={
				<div className={`container-dishes`}>
					<SkeletonDishComponents />
				</div>
			}
		>
			{selectedDiet === 'default' &&
			selectedAllergens.length === 0 &&
			searchTerms === '' &&
			selectedOptionSort === optionsSortData[0].key ? (
				DishesListStatic
			) : (
				<DishesListComponents
					category={category}
					company={company}
					data={data}
					content_website_from_company={content_website_from_company}
				/>
			)}
		</Suspense>
	)
}
