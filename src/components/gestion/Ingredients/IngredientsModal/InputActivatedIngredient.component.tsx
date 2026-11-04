'use client'
import { Switch } from '@nextui-org/react'
import type { Control, FieldErrors } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import type { FormulaireIngredient } from '@/lib/gestion/types'

/**
 * Interrupteur « activé » de la modale d'un ingrédient. Lié directement au champ du formulaire : l'ancien
 * gardait un état local à côté (recopié une seule fois), et était verrouillé à la création, si bien qu'un
 * nouvel ingrédient naissait toujours désactivé.
 */
export function InputActivatedIngredientComponent({
	control,
	name,
}: {
	control: Control<FormulaireIngredient>
	errors: FieldErrors<FormulaireIngredient>
	name: 'activated'
	value?: boolean | null
	isAddMode: boolean
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>{`L'ingrédient est-il activé ?`}</h2>
			</div>
			<Controller
				name={name}
				control={control}
				render={({ field }) => (
					<Switch
						data-cy={name}
						id={name}
						name={field.name}
						ref={field.ref}
						isSelected={field.value === true}
						onValueChange={field.onChange}
						onBlur={field.onBlur}
					>
						<p className="text-small text-default-500">Activé : {field.value === true ? 'oui' : 'non'}</p>
					</Switch>
				)}
			/>
		</div>
	)
}
