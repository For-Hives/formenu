'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { DishesCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/DishesCategory.component'
import { InputCategoryCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/InputCategoryCategory.component'
import { InputDepthCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/InputDepthCategory.component'
import { InputMenuCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/InputMenuCategory.component'
import { InputNameCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/InputNameCategory.component'
import { InputOrderCategoryComponent } from '@/components/gestion/Categories/CategoriesModal/InputOrderCategory.component'
import { ModalBodyDishesComponent } from '@/components/gestion/Categories/CategoriesModal/ModalBodyDishes.component'
import { PlusIcon } from '@/components/gestion/IconsJSX/PlusIcon'
import { ModalFooterBackComponent } from '@/components/gestion/ModalFooterBack.component'
import { postCategory } from '@/lib/gestion/services/categories/postCategory'
import { putCategory } from '@/lib/gestion/services/categories/putCategory'
import { useMenusStore } from '@/lib/gestion/stores/menu.store'
import type {
	CarteCourteStrapi,
	CategorieCourteStrapi,
	CategorieEnEdition,
	CategorieStrapi,
	FormulaireCategorie,
	PlatCourtStrapi,
	PlatStrapi,
} from '@/lib/gestion/types'

const categorieschema = z.object({
	name: z.string().min(1, 'Le nom de la categorie est requise'),
	order: z.string().min(0, "L'ordre de la categorie est requise"),
	depth: z.string().min(0, 'La profondeur de la categorie est requise'),
	menu: z.string().min(0, 'Le menu de la categorie est requise'),
	category: z.string().min(0, 'La categorie de la categorie est requise'),
})

/** Commandes de la modale, par sa ref. */
export type CommandesModaleCategorie = { openModalWithCategory: (category: CategorieEnEdition) => void }

export const CategoriesModal = forwardRef<
	CommandesModaleCategorie,
	{
		session: unknown
		onChangeCategories: (category: CategorieEnEdition, isEdit: boolean) => void
		dishes: PlatStrapi[]
		menus: CarteCourteStrapi[]
		categories: CategorieStrapi[]
	}
>(({ session, onChangeCategories, dishes, menus, categories }, ref) => {
	const { isOpen, onClose, onOpenChange, onOpen } = useDisclosure()

	const [selectedDishes, setSelectedDishes] = useState<string[]>([])
	const [isDishesModalOpen, setIsDishesModalOpen] = useState(false)

	const [categoryToEdit, setCategoryToEdit] = useState<CategorieEnEdition | null>(null)
	const [isAddMode, setIsAddMode] = useState(!categoryToEdit)

	const openDishesUpdate = () => {
		setIsDishesModalOpen(true)
	}
	const closeDishesUpdate = () => {
		setIsDishesModalOpen(false)
	}

	const isDishesSelected = (dishId: number | string) => {
		return selectedDishes.includes(dishId.toString())
	}

	const onSelectionChangeDish = (dishId: number | string | null) => {
		if (dishId == null) return

		const dishToAdd = dishes.find(item => item.id.toString() === dishId.toString())

		const dishList = (categoryToEdit?.dishes || []) as (PlatCourtStrapi | PlatStrapi)[]

		const isDishInCategory = dishList.some(item => item.id.toString() === dishId.toString())

		if (!isDishInCategory) {
			// Create a new array with the added dish
			const newDishes = [...dishList, dishToAdd]

			// Deeply clone categoryToEdit and update its dishes
			const newCategoryToEdit = {
				...categoryToEdit,
				dishes: newDishes,
			}

			// Update the state with the new object
			setCategoryToEdit(newCategoryToEdit)
		} else {
			// Create a new array without the selected dish
			const newDishes = dishList.filter(item => item.id.toString() !== dishId.toString())

			// Deeply clone categoryToEdit and update its dishes
			const newCategoryToEdit = {
				...categoryToEdit,
				dishes: newDishes,
			}

			// Update the state with the new object
			setCategoryToEdit(newCategoryToEdit)
		}
	}

	useImperativeHandle(ref, () => ({
		openModalWithCategory(category: CategorieEnEdition) {
			setCategoryToEdit(category)
			setValue('name', category.name!.toString())
			setValue('order', category.order!.toString())
			setValue('depth', category.depth!.toString())
			setValue('menu', (category.menu as CarteCourteStrapi | null)?.id.toString() as string)
			setValue('category', (category.category as CategorieCourteStrapi | null)?.id.toString() as string)
			onOpen()
		},
	}))

	const {
		control,
		handleSubmit,
		formState: { errors },
		reset,
		setValue,
	} = useForm<FormulaireCategorie>({
		resolver: zodResolver(categorieschema),
		defaultValues: {
			name: '',
			order: '',
			depth: '',
			menu: '',
			category: '',
		},
	})

	const sessionFromStore = useMenusStore(state => state.session)
	const setSession = useMenusStore(state => state.setSession)

	const onSubmit = (formulaire: FormulaireCategorie) => {
		const data = {
			...formulaire,
			dishes: selectedDishes,
		}
		if (isAddMode || categoryToEdit?.id === undefined) {
			postCategory(data, sessionFromStore).then(res => {
				// Refresh your categories list or state here
				const newCategory = { ...res.data.attributes, id: res.data.id }
				onChangeCategories(newCategory, false)
			})
		} else {
			putCategory(categoryToEdit!.id!, data, sessionFromStore).then(res => {
				// Refresh your categories list or state here
				const newCategory = {
					...res.data.attributes,
					id: res.data.id,
					// Correctif (lot L13) : une catégorie sans parent ou sans carte répond { data: null } ; l'ancien
					// code lisait null.attributes et la mise à jour du tableau échouait après l'enregistrement.
					category: {
						...res.data.attributes.category?.data?.attributes,
						id: res.data.attributes.category?.data?.id,
					},
					menu: {
						...res.data.attributes.menu?.data?.attributes,
						id: res.data.attributes.menu?.data?.id,
					},
					dishes: res.data.attributes.dishes?.data.map(dish => {
						return {
							...dish!.attributes,
							id: dish!.id,
						}
					}),
				}

				onChangeCategories(newCategory, true)
			})
		}
		reset(
			{
				name: '',
				order: '',
				depth: '',
				menu: '',
				category: '',
			},
			{ keepValues: false }
		)
		setCategoryToEdit(null)
		setSelectedDishes([])
		onClose()
	}

	const openAdd = () => {
		setCategoryToEdit(null)
		onOpen()
	}

	useEffect(() => {
		setSession(session)
	}, [session, setSession])

	useEffect(() => {
		if (categoryToEdit) {
			setIsAddMode(false)
		} else {
			setIsAddMode(true)
			reset(
				{
					name: '',
					order: '',
					depth: '',
					menu: '',
					category: '',
				},
				{ keepValues: false }
			)
		}
	}, [categoryToEdit, reset])

	useEffect(() => {
		// @ts-expect-error categoryToEdit est un objet : length toujours undefined (test de l'ancien admin, gardé tel quel)
		if (categoryToEdit?.length === 0) return
		setSelectedDishes(
			(categoryToEdit?.dishes as (PlatCourtStrapi | PlatStrapi)[] | undefined)?.map(item => item.id.toString()) || []
		)
	}, [categoryToEdit])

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
				{`Ajout d'une catégorie`}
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
						{isAddMode || categoryToEdit?.id === undefined
							? 'Ajouter une nouvelle categorie'
							: `Modifier la catégorie ${categoryToEdit?.id}`}
					</ModalHeader>
					<ModalBody>
						{!isDishesModalOpen ? (
							<div className={'grid h-full w-full grid-cols-12 gap-6 p-0 sm:p-4 lg:gap-16 lg:p-8'}>
								<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-7'}>
									<InputNameCategoryComponent
										control={control}
										errors={errors}
										name={'name'}
										value={categoryToEdit?.name}
									/>
									<InputOrderCategoryComponent
										control={control}
										errors={errors}
										name={'order'}
										value={categoryToEdit?.order}
									/>
									<InputDepthCategoryComponent
										control={control}
										errors={errors}
										name={'depth'}
										value={categoryToEdit?.depth}
									/>
								</div>
								<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-5'}>
									<DishesCategoryComponent
										selectedDishes={selectedDishes}
										categoryToEdit={categoryToEdit}
										onSelectionChangeDish={onSelectionChangeDish}
										openDishesUpdate={openDishesUpdate}
									/>
									<InputCategoryCategoryComponent
										value={categoryToEdit?.category}
										control={control}
										errors={errors}
										name={'category'}
										categories={categories}
									/>
									<InputMenuCategoryComponent
										value={categoryToEdit?.menu}
										control={control}
										errors={errors}
										name={'menu'}
										menus={menus}
									/>
								</div>
							</div>
						) : (
							//********** Dishes Modal **********
							<ModalBodyDishesComponent
								isDisheselected={isDishesSelected}
								dishesFromStore={dishes}
								onSelectionChange={onSelectionChangeDish}
							/>
						)}
					</ModalBody>
					<ModalFooter>
						{/* ****************** FOOTER **********************/}
						{!isDishesModalOpen ? (
							<Button
								// @ts-expect-error prop de NextUI 1 recopiée de l'ancien admin, ignorée par NextUI 2
								auto
								color="primary"
								onClick={handleSubmit(onSubmit)}
							>
								{isAddMode || categoryToEdit?.id === undefined ? 'Ajouter' : 'Modifier'}
							</Button>
						) : (
							<ModalFooterBackComponent onPress={closeDishesUpdate} />
						)}
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	)
})

CategoriesModal.displayName = 'CategoriesModal'
