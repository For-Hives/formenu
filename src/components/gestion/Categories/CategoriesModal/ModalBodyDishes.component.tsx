import { Checkbox } from '@nextui-org/react'
import type { PlatStrapi } from '@/lib/gestion/types'

export function ModalBodyDishesComponent({
	dishesFromStore,
	isDisheselected,
	onSelectionChange,
}: {
	dishesFromStore: PlatStrapi[]
	isDisheselected: (dishId: number) => boolean
	onSelectionChange: (dishId: number) => void
}) {
	return (
		<div className={'col-span-12 flex flex-col gap-3'}>
			<div className={'grid grid-cols-1 gap-4 sm:grid-cols-3'}>
				{dishesFromStore.map(dish => (
					<div key={dish.id}>
						<Checkbox isSelected={isDisheselected(dish.id)} onChange={() => onSelectionChange(dish.id)}>
							{dish.name}
						</Checkbox>
					</div>
				))}
			</div>
		</div>
	)
}
