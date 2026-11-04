import { Select, SelectItem } from '@nextui-org/react'
import Link from 'next/link'
import type { Control, FieldErrors, Path } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import type { AttributsCategorie, EntreeRest, FormulairePlat } from '@/lib/gestion/types'

export function InputCategoryDishComponent({
	control,
	errors,
	name,
	value,
	categories,
	lienCategories,
}: {
	control: Control<FormulairePlat>
	errors: FieldErrors<FormulairePlat>
	name: Path<FormulairePlat>
	value?: number | null
	categories: EntreeRest<AttributsCategorie>[] | Record<string, never>
	/** Écran où créer une catégorie, proposé quand la liste est vide (compte neuf). */
	lienCategories?: string
}) {
	const aucune = !Array.isArray(categories) || categories.length === 0
	return (
		<div className={'flex flex-col gap-3'}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>
					Quel est la catégorie de votre plat ? (&nbsp;entrée / plat / dessert ... ?&nbsp;)
				</h2>
				<p className={'text-sm italic'}>
					Ici vous pouvez choisir la catégorie de votre plat. Vous la retrouverez dans la carte directement ici !
				</p>
			</div>
			<div>
				<Controller
					name={name ?? ''}
					control={control}
					defaultValue={value ? value.toString() : ''}
					render={({ field }) => (
						<Select
							{...field}
							aria-label="Catégorie du plat"
							placeholder="Catégorie du plat..."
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
							{/* @ts-expect-error false quand la liste est vide : NextUI n'affiche rien, comme dans l'ancien admin */}
							{(categories?.length as number) > 0 &&
								(categories as EntreeRest<AttributsCategorie>[]).map(category => (
									<SelectItem key={category.id} value={category.id.toString()}>
										{category.attributes.name}
									</SelectItem>
								))}
						</Select>
					)}
				/>
				{aucune && (
					<p className="mt-2 text-sm text-gray-600" data-testid="aucune-categorie">
						Aucune catégorie pour l&apos;instant : créez d&apos;abord une section et une sous-section dans{' '}
						{lienCategories ? (
							<Link href={lienCategories} className="font-medium text-sky-900 underline">
								les réglages de la carte
							</Link>
						) : (
							'les réglages de la carte'
						)}
						.
					</p>
				)}
			</div>
		</div>
	)
}
