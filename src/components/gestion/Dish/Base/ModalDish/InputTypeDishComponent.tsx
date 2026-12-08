import { Select, SelectItem } from '@heroui/react'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput, popoverAccessible } from '@/lib/gestion/styles/customConfHeroui'
import type { AttributsTypePlat, EntreeRest, FormulairePlat } from '@/lib/gestion/types'

export function InputTypeDishComponent({
	control,
	errors,
	name,
	value,
	typeDish,
}: {
	control: Control<FormulairePlat>
	errors: FieldErrors<FormulairePlat>
	name: Path<FormulairePlat>
	value?: number | null
	typeDish: EntreeRest<AttributsTypePlat>[] | Record<string, never>
}) {
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>Quel est le type de plat&nbsp;? (viande, poisson, œufs…)</h2>
				<p className={'text-sm italic'}>
					{`Cela permettra de classer votre plat, et de l'afficher correctement dans l'application.`}
				</p>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={value ? value.toString() : ''}
					render={({ field }) => (
						<Select
							popoverProps={popoverAccessible}
							{...field}
							aria-label="Type du plat"
							placeholder="Type du plat..."
							classNames={customInput}
							color="primary"
							variant="bordered"
							// Un ensemble de clés : une chaîne était parcourue caractère par caractère ("12" sélectionnait 1 et 2).
							selectedKeys={field.value ? [String(field.value)] : []}
							radius="sm"
							data-cy={name}
							id={name}
							name={name}
							size="sm"
							isInvalid={!!errors[name]}
							errorMessage={errors[name]?.message}
						>
							{/* @ts-expect-error false quand la liste est vide : HeroUI n'affiche rien, comme dans l'ancien admin */}
							{(typeDish?.length as number) > 0 &&
								(typeDish as EntreeRest<AttributsTypePlat>[]).map(type_dish => (
									<SelectItem key={type_dish.id}>{type_dish.attributes.name}</SelectItem>
								))}
						</Select>
					)}
				/>
			</div>
		</div>
	)
}
