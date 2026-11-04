import { Checkbox } from '@nextui-org/react'
import type { AttributsCategorie, EntreeRest } from '@/lib/gestion/types'

export function ModalBodyCategoriesComponent({
	categoriesFromStore,
	isCategorySelected,
	onSelectionChange,
}: {
	categoriesFromStore: EntreeRest<AttributsCategorie>[]
	isCategorySelected: (categoryId: string) => boolean
	onSelectionChange: (categoryId: number | null) => void
}) {
	return (
		<div className={'col-span-12 flex flex-col gap-3'}>
			<div className={'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
				{categoriesFromStore &&
					categoriesFromStore.length > 0 &&
					categoriesFromStore?.map(category => (
						<div key={category.id}>
							<Checkbox
								isSelected={isCategorySelected(category.id!.toString())}
								onChange={() => onSelectionChange(category.id)}
							>
								{category?.attributes?.name}
							</Checkbox>
						</div>
					))}
			</div>
		</div>
	)
}
