import { Input } from '@nextui-org/react'
import type { Control, FieldErrors } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { FormulaireIngredient } from '@/lib/gestion/types'

export function InputNameIngredientComponent({
	control,
	errors,
	name,
	value,
}: {
	control: Control<FormulaireIngredient>
	errors: FieldErrors<FormulaireIngredient>
	name: 'name'
	value?: string | null
}) {
	// Initialize directly with props, no need for separate state if just passing through
	// Removed useState hooks for nameInput and valueInput

	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quel est le nom de votre ingrédient ?</h2>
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
							placeholder="Nom de l'ingrédient..."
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
