import { Checkbox } from '@nextui-org/react'
import type { IngredientStrapi } from '@/lib/gestion/types'

export function ModalBodyIngredientsComponent({
	ingredientsFromStore,
	isIngredientSelected,
	onSelectionChange,
}: {
	ingredientsFromStore: IngredientStrapi[] | Record<string, never>
	isIngredientSelected: (ingredientId: number | string) => boolean
	onSelectionChange: (ingredientId: number | string) => void
}) {
	return (
		<div className={'col-span-12 flex flex-col gap-3'}>
			<div className={'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
				{(ingredientsFromStore as IngredientStrapi[]).map(ingredient => (
					<div key={ingredient.id}>
						<Checkbox
							isSelected={isIngredientSelected(ingredient.id)}
							onChange={() => onSelectionChange(ingredient.id)}
						>
							{ingredient.name}
						</Checkbox>
					</div>
				))}
			</div>
		</div>
	)
}
