'use client'
import { Switch } from '@nextui-org/react'
import { useState } from 'react'
import type { Control, FieldErrors } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import type { FormulaireIngredient } from '@/lib/gestion/types'

export function InputActivatedIngredientComponent({
	control,
	name,
	value,
	isAddMode,
}: {
	control: Control<FormulaireIngredient>
	errors: FieldErrors<FormulaireIngredient>
	name: 'activated'
	value?: boolean | null
	isAddMode: boolean
}) {
	// Initialize directly with props, no need for separate state if just passing through
	// Removed useState hooks for nameInput and valueInput
	const [isSelected, setIsSelected] = useState(!!value)

	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>{`L'ingrédient est il activé ?`}</h2>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={(value ?? '') as boolean} // Use Controller's defaultValue for initial form value
					render={({ field }) => (
						<div className="flex flex-col gap-2">
							{/* @ts-expect-error value booléen du formulaire transmis tel quel au Switch, comme dans l'ancien admin */}
							<Switch
								{...field}
								isDisabled={isAddMode}
								data-cy={name}
								id={name}
								isSelected={isSelected}
								onValueChange={setIsSelected}
							>
								<p className="text-small text-default-500">Activé: {isSelected ? 'oui' : 'non'}</p>
							</Switch>
						</div>
					)}
				/>
			</div>
		</div>
	)
}
