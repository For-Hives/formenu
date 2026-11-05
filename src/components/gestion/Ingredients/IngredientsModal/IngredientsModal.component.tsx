'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { PlusIcon } from '@/components/gestion/IconsJSX/PlusIcon'
import { InputActivatedIngredientComponent } from '@/components/gestion/Ingredients/IngredientsModal/InputActivatedIngredient.component'
import { InputDateIngredientComponent } from '@/components/gestion/Ingredients/IngredientsModal/InputDateIngredient.component'
import { InputNameIngredientComponent } from '@/components/gestion/Ingredients/IngredientsModal/InputNameIngredient.component'
import { postIngredient } from '@/lib/gestion/services/ingredients/postIngredient'
import { putIngredient } from '@/lib/gestion/services/ingredients/putIngredient'
import { useMenusStore } from '@/lib/gestion/stores/menu.store'
import type { FormulaireIngredient, IngredientStrapi } from '@/lib/gestion/types'

/** Commandes de la modale, par sa ref. */
export type CommandesModaleIngredient = { openModalWithIngredient: (ingredient: IngredientStrapi) => void }

const ingredientSchema = z.object({
	name: z.string().min(1, 'Le nom de l’ingrédient est requis'),
	activated: z.boolean(),
	available_date_start: z.string().optional(),
	available_date_end: z.string().optional(),
})

export const IngredientsModal = forwardRef<
	CommandesModaleIngredient,
	{ session: unknown; onChangeIngredients: (ingredient: IngredientStrapi, isEdit: boolean) => void }
>(({ session, onChangeIngredients }, ref) => {
	const { isOpen, onClose, onOpenChange, onOpen } = useDisclosure()

	const [ingredientToEdit, setIngredientToEdit] = useState<IngredientStrapi | null>(null)
	const [isAddMode, setIsAddMode] = useState(!ingredientToEdit)

	useImperativeHandle(ref, () => ({
		openModalWithIngredient(ingredient: IngredientStrapi) {
			setIngredientToEdit(ingredient)
			setValue('name', ingredient.name as string)
			setValue('activated', ingredient.activated === true)
			setValue('available_date_start', ingredient.available_date_start || '')
			setValue('available_date_end', ingredient.available_date_end || '')
			onOpen()
		},
	}))

	const {
		control,
		handleSubmit,
		formState: { errors },
		reset,
		setValue,
	} = useForm<FormulaireIngredient>({
		resolver: zodResolver(ingredientSchema),
		defaultValues: {
			name: '',
			activated: true,
			available_date_start: '',
			available_date_end: '',
		},
	})

	const sessionFromStore = useMenusStore(state => state.session)
	const setSession = useMenusStore(state => state.setSession)

	const onSubmit = (data: FormulaireIngredient) => {
		if (isAddMode) {
			postIngredient(data, sessionFromStore).then(res => {
				// Refresh your ingredients list or state here
				const newIngredient = { ...res.data!.attributes, id: res.data!.id }
				onChangeIngredients(newIngredient, false)
			})
		} else {
			putIngredient(ingredientToEdit!.id, data, sessionFromStore).then(res => {
				// Refresh your ingredients list or state here
				const newIngredient = { ...res.data!.attributes, id: res.data!.id }
				onChangeIngredients(newIngredient, true)
			})
		}
		reset(
			{
				name: '',
				activated: true,
				available_date_start: '',
				available_date_end: '',
			},
			{ keepValues: false }
		)
		onClose()
	}

	const openAdd = () => {
		setIngredientToEdit(null)
		onOpen()
	}

	useEffect(() => {
		setSession(session)
	}, [session, setSession])

	useEffect(() => {
		if (ingredientToEdit) {
			setIsAddMode(false)
		} else {
			setIsAddMode(true)
			reset(
				{
					name: '',
					activated: true,
					available_date_start: '',
					available_date_end: '',
				},
				{ keepValues: false }
			)
		}
	}, [ingredientToEdit, reset])

	return (
		<>
			<Button
				// @ts-expect-error prop de NextUI 1 recopiée de l'ancien admin, ignorée par NextUI 2
				auto
				color="primary"
				endContent={<PlusIcon />}
				onClick={() => {
					openAdd()
				}}
			>
				{`Ajout d'ingrédient`}
			</Button>

			<Modal
				onClose={onClose}
				isOpen={isOpen}
				onOpenChange={onOpenChange}
				scrollBehavior="inside"
				classNames={{
					base: '!w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] lg:!w-[70vw] lg:max-w-[70vw]',
					header: 'border-b-[1px] border-[#f0f9ff]',
					footer: 'border-t-[1px] border-[#f0f9ff]',
				}}
			>
				<ModalContent>
					<ModalHeader>
						{isAddMode ? 'Ajouter un nouvel ingrédient' : `Modifier l’ingrédient ${ingredientToEdit?.name ?? ''}`}
					</ModalHeader>
					<ModalBody>
						<div className={'grid h-full w-full grid-cols-12 gap-6 p-0 sm:p-4 lg:gap-16 lg:p-8'}>
							<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-7'}>
								<InputNameIngredientComponent
									control={control}
									errors={errors}
									name={'name'}
									value={ingredientToEdit?.name}
								/>
								<InputActivatedIngredientComponent
									control={control}
									errors={errors}
									name={'activated'}
									value={ingredientToEdit?.activated}
									isAddMode={isAddMode}
								/>
							</div>
							<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-5'}>
								<InputDateIngredientComponent
									control={control}
									errors={errors}
									name={'available_date_start'}
									value={ingredientToEdit?.available_date_start}
									title={"Date de début d'activation de l'ingrédient"}
								/>
								<InputDateIngredientComponent
									control={control}
									errors={errors}
									name={'available_date_end'}
									value={ingredientToEdit?.available_date_end}
									title={"Date de fin d'activation de l'ingrédient"}
								/>
							</div>
						</div>
					</ModalBody>
					<ModalFooter>
						{/* @ts-expect-error prop auto de NextUI 1 recopiée de l'ancien admin, ignorée par NextUI 2 */}
						<Button auto color="primary" onClick={handleSubmit(onSubmit)}>
							{isAddMode ? 'Ajouter' : 'Modifier'}
						</Button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	)
})

IngredientsModal.displayName = 'IngredientsModal'
