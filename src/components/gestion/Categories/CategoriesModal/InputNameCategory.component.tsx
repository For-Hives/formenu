import { Input } from '@nextui-org/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { FormulaireCategorie } from '@/lib/gestion/types'

export function InputNameCategoryComponent({
	control,
	errors,
	name,
	value,
}: {
	control: Control<FormulaireCategorie>
	errors: FieldErrors<FormulaireCategorie>
	name: Path<FormulaireCategorie>
	value?: string | null
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quel est le nom de votre catégorie&nbsp;?</h2>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={value ?? ''} // Use Controller's defaultValue for initial form value
					render={({ field }) => (
						<Input
							{...field}
							data-cy={name}
							id={name}
							type="text"
							size="sm"
							placeholder="Nom de la catégorie..."
							radius="sm"
							variant="bordered"
							color="primary"
							isInvalid={!!errors[name]}
							errorMessage={errors[name]?.message}
							classNames={customInput}
						/>
					)}
				/>
			</div>
		</div>
	)
}
