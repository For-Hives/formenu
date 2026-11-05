import { Select, SelectItem } from '@nextui-org/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { CarteCourteStrapi, FormulaireCategorie } from '@/lib/gestion/types'

export function InputMenuCategoryComponent({
	control,
	errors,
	name,
	value,
	menus,
}: {
	control: Control<FormulaireCategorie>
	errors: FieldErrors<FormulaireCategorie>
	name: Path<FormulaireCategorie>
	/** Carte entière (ancien admin) : seul son toString() sert de valeur de départ. */
	value?: { toString(): string } | null
	menus: CarteCourteStrapi[]
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quelle est la carte de la catégorie&nbsp;?</h2>
				<p className={'text-sm italic'}>{`Cela permettra de savoir à quel menu appartient cette catégorie.`}</p>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={value ? value.toString() : ''}
					render={({ field }) => (
						<Select
							{...field}
							aria-label="Menu"
							placeholder="Menu..."
							classNames={customInput}
							color="primary"
							variant="bordered"
							selectionMode={'single'}
							selectedKeys={[field.value.toString()]}
							radius="sm"
							data-cy={name}
							id={name}
							name={name}
							size="sm"
							isInvalid={!!errors[name]}
							errorMessage={errors[name]?.message}
						>
							{/* @ts-expect-error false quand la liste est vide : NextUI n'affiche rien, comme dans l'ancien admin */}
							{menus?.length > 0 &&
								menus.map(menu => (
									<SelectItem key={menu.id} value={menu.id.toString()}>
										{menu.title}
									</SelectItem>
								))}
						</Select>
					)}
				/>
			</div>
		</div>
	)
}
