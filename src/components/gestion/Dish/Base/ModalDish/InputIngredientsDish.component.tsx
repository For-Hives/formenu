import { Button, Chip } from '@nextui-org/react'
import type { PlatEnEdition } from '@/lib/gestion/types'

export function InputIngredientsDishComponent({
	selectedKeys,
	lastDishClicked,
	onSelectionChange,
	openIngredientsUpdate,
}: {
	selectedKeys: string[]
	lastDishClicked: PlatEnEdition
	onSelectionChange: (ingredientId: string | number) => void
	openIngredientsUpdate: () => void
}) {
	return (
		<div className={'flex flex-col gap-3 [&>*]:!transition-none [&>*]:!duration-0'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Ingrédients</h2>
				<p className={'text-sm italic'}>
					Ajoutez les ingrédients qui composent votre plat : ils permettront à vos clients de chercher et de retrouver
					facilement les plats en question.
				</p>
			</div>
			<div className={'flex w-full flex-wrap gap-2'}>
				{selectedKeys.length === 0 && (
					<p className={'text-sm italic'}> {`Aucun ingrédient n'est sélectionné pour le moment.`}</p>
				)}
				{selectedKeys.map(key => {
					const ingredient = lastDishClicked.ingredients?.find(item => item.id.toString() === key)
					return (
						<Chip key={key} onClose={() => onSelectionChange(key)} variant="flat">
							{ingredient?.name}
						</Chip>
					)
				})}
			</div>
			<div className={'flex w-full justify-start'}>
				<Button
					onClick={openIngredientsUpdate}
					color={'primary'}
					className={'no-underline'}
					startContent={<i className={`fi fi-sr-file-edit icon`}></i>}
				>
					Modifier les ingrédients
				</Button>
			</div>
		</div>
	)
}
