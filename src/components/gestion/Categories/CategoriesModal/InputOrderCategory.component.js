import { Input } from '@nextui-org/react'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import { Controller } from 'react-hook-form'

export function InputOrderCategoryComponent({ control, errors, name, value }) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>
					{`Quel est l'ordre de votre categorie ?`}
				</h2>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={value ?? ''}
					render={({ field }) => (
						<Input
							{...field}
							data-cy={name}
							id={name}
							type="number"
							size="sm"
							placeholder="ordre de la categorie..."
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
