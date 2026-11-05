import { Suspense } from 'react'
import { DishesComponents } from '@/components/carte/Dishes/Dishes.components'
import SkeletonDishComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonDish.components'
import { checkIfActivated } from '@/lib/carte/services/checkIfActivated'
import { getAllData_DishesFromCategory } from '@/lib/carte/services/getData'
import type { AvecRestaurant } from '@/lib/carte/types'

const DishesListStaticComponents = async ({
	category,
	company,
	content_website_from_company,
}: AvecRestaurant & { category: string; company: string }) => {
	const data = await getAllData_DishesFromCategory(category, company)

	return (
		<>
			{(data?.dishes.length as number) > 0 ? (
				<div className={`container-dishes`}>
					{data?.dishes.map(dish => {
						return (
							checkIfActivated(dish) && (
								<DishesComponents
									dish={dish}
									key={dish.id}
									content_website_from_company={content_website_from_company}
								/>
							)
						)
					})}
				</div>
			) : (
				<div className={`container-dishes`}>
					<Suspense fallback={<SkeletonDishComponents />} />
				</div>
			)}
		</>
	)
}

export default DishesListStaticComponents
