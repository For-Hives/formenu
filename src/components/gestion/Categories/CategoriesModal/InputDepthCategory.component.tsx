import { Input } from '@nextui-org/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { FormulaireCategorie } from '@/lib/gestion/types'

export function InputDepthCategoryComponent({
	control,
	errors,
	name,
	value,
}: {
	control: Control<FormulaireCategorie>
	errors: FieldErrors<FormulaireCategorie>
	name: Path<FormulaireCategorie>
	value?: string | number | null
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>{`Quelle est la profondeur de votre catégorie\u00A0?`}</h2>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={(value ?? '') as string}
					render={({ field }) => (
						<Input
							{...field}
							data-cy={name}
							id={name}
							type="number"
							size="sm"
							placeholder="Profondeur de la catégorie..."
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
