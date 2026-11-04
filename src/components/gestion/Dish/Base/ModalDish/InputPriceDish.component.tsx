import { Input } from '@nextui-org/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { FormulairePlat } from '@/lib/gestion/types'

export function InputPriceDishComponent({
	control,
	errors,
	name,
	value,
}: {
	control: Control<FormulairePlat>
	errors: FieldErrors<FormulairePlat>
	name: Path<FormulairePlat>
	value?: number | null
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quel est le prix de votre plat ?</h2>
				<p className={'text-sm italic'}>
					Ici vous indiquez le prix du plat en question, laissez vide si vous voulez juste l’incorporer dans un menu !
				</p>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={(value ?? '') as string} // Use Controller's defaultValue to set initial value
					render={({ field }) => (
						<Input
							{...field}
							data-cy={name}
							id={name}
							name={name}
							type="number"
							size="sm"
							placeholder="Prix du plat..."
							radius="sm"
							variant="bordered"
							color="primary"
							classNames={customInput}
							isInvalid={!!errors[name]}
							errorMessage={errors[name]?.message}
						/>
					)}
				/>
			</div>
		</div>
	)
}
