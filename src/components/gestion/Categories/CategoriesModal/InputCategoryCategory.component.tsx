import { Select, SelectItem } from '@nextui-org/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { CategorieStrapi, FormulaireCategorie } from '@/lib/gestion/types'

export function InputCategoryCategoryComponent({
	control,
	errors,
	name,
	value,
	categories,
}: {
	control: Control<FormulaireCategorie>
	errors: FieldErrors<FormulaireCategorie>
	name: Path<FormulaireCategorie>
	/** Catégorie parente entière (ancien admin) : seul son toString() sert de valeur de départ. */
	value?: { toString(): string } | null
	categories: CategorieStrapi[]
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quel est le menu ?</h2>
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
							aria-label="Categorie"
							placeholder="Categorie..."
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
							{categories?.length > 0 &&
								categories.map(category => (
									<SelectItem key={category.id} value={category.id.toString()}>
										{category.name}
									</SelectItem>
								))}
						</Select>
					)}
				/>
			</div>
		</div>
	)
}
