'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ModalBodyAllergensComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyAllergens.component'
import { ModalBodyIngredientsComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyIngredients.component'
import { ModalBodyMainContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyMainContent.component'
import { ModalFooterMainContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalFooterMainContent.component'
import { ModalHeaderContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalHeaderContent.component'
import { PlusIcon } from '@/components/gestion/IconsJSX/PlusIcon'
import { ModalFooterBackComponent } from '@/components/gestion/ModalFooterBack.component'
import { postDishes } from '@/lib/gestion/services/dish/postDish'
import { putDishes } from '@/lib/gestion/services/dish/putDish'
import type { Option } from '@/lib/gestion/stores/menu.store'
import { useMenusStore } from '@/lib/gestion/stores/menu.store'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	EntreeRest,
	FormulairePlat,
	IngredientStrapi,
	PlatEnEdition,
} from '@/lib/gestion/types'
import { useImageDuPlat } from '@/lib/gestion/useImageDuPlat'

const MESSAGE_CATEGORIE_REQUISE = "Choisissez une catégorie : sans elle, le plat n'apparaît pas sur la carte."

const dishschema = z.object({
	name_dish: z.string({ required_error: 'Le nom du plat est requis.' }).min(1, 'Le nom du plat est requis.'),
	description_dish: z
		.string({ required_error: 'La description du plat est requise.' })
		.min(1, 'La description du plat est requise.'),
	price_dish: z
		.string({ required_error: 'Le prix du plat est requis.' })
		.min(1, 'Le prix du plat est requis.')
		.regex(/^\d+(\.\d{1,2})?$/, 'Le prix est invalide (par exemple 12 ou 12.50).'),
	// Sans catégorie, le plat n'apparaît pas sur la carte publique : elle reste obligatoire (liste vide si le plat
	// n'en a pas encore, jamais celle du plat ouvert juste avant).
	category_dish: z.string({ required_error: MESSAGE_CATEGORIE_REQUISE }).min(1, MESSAGE_CATEGORIE_REQUISE),
	// Type facultatif (aucun effet sur la carte publique).
	type_dish: z.string(),
})

/** Commandes de la modale, par sa ref. */
export type CommandesModalePlat = { openModalWithDish: (dish: PlatEnEdition) => void }

export const DishesModal = forwardRef<
	CommandesModalePlat,
	{
		session: unknown
		onChangeDishes: (dish: PlatEnEdition, isEdit: boolean) => void
		ingredients: IngredientStrapi[]
		typeDishes: EntreeRest<AttributsTypePlat>[] | undefined
		diets: Option[]
		allergens: Option[]
		categories: EntreeRest<AttributsCategorie>[] | undefined
	}
>(({ session, onChangeDishes, ingredients, typeDishes, diets, allergens, categories }, ref) => {
	const lastDishClicked = useMenusStore(state => state.lastDishClicked)
	const sessionFromStore = useMenusStore(state => state.session)
	const setSession = useMenusStore(state => state.setSession)

	// initials values
	// use the category params : categoryId & filter on the menu object , then set the new dish with the correct category ( and set it in the correct way in the store)
	const initialIngredients = useMenusStore(state => state.ingredients)
	const initialCategories = useMenusStore(state => state.categories)
	const initialTypeDishes = useMenusStore(state => state.typeDishes)
	const initialAllergens = useMenusStore(state => state.allergens)
	const initialDiets = useMenusStore(state => state.diets)

	// States
	const ingredientsFromStore = useMenusStore(state => state.ingredients)
	const categoriesFromStore = useMenusStore(state => state.categories)
	const allergensFromStore = useMenusStore(state => state.allergens)
	const typeDishesFromStore = useMenusStore(state => state.typeDishes)
	const dietsFromStore = useMenusStore(state => state.diets)

	// Setters
	const setIngredients = useMenusStore(state => state.setIngredients)
	const setCategories = useMenusStore(state => state.setCategories)
	const setAllergens = useMenusStore(state => state.setAllergens)
	const setTypeDishes = useMenusStore(state => state.setTypeDishes)
	const setDiets = useMenusStore(state => state.setDiets)
	const setLastDishClicked = useMenusStore(state => state.setLastDishClicked)

	const { isOpen, onClose, onOpenChange, onOpen } = useDisclosure()
	// Image envoyée pendant cette ouverture seulement (oubliée à chaque ouverture et fermeture, envoi lent compris).
	const { image: uploadedImage, commencerEnvoi, oublier: oublierImage } = useImageDuPlat(isOpen)

	const [isAddMode, setIsAddMode] = useState(true)

	useImperativeHandle(ref, () => ({
		openModalWithDish(dish: PlatEnEdition) {
			const newDish = JSON.parse(JSON.stringify(dish))
			setLastDishClicked(newDish)

			setIsAddMode(false)
			// L'image envoyée dans un autre plat (puis abandonnée ou enregistrée) ne doit jamais passer à celui-ci.
			oublierImage()

			// Champs absents du formulaire (il attend name_dish…) : ces setValue de l'ancien admin n'ont aucun effet,
			// les valeurs arrivent par le reset() de l'effet plus bas. Gardés tels quels.
			// @ts-expect-error champ inconnu du formulaire
			setValue('name', newDish.name)
			// @ts-expect-error champ inconnu du formulaire
			setValue('description', newDish.description)
			// @ts-expect-error champ inconnu du formulaire
			setValue('price', newDish.price)
			// @ts-expect-error champ inconnu du formulaire
			setValue('category', newDish.category)
			// @ts-expect-error champ inconnu du formulaire
			setValue('type', newDish.type)

			onOpen()
		},
	}))

	const {
		control,
		handleSubmit,
		formState: { errors },
		reset,
		setValue,
	} = useForm<FormulairePlat>({
		resolver: zodResolver(dishschema),
		defaultValues: {
			name_dish: lastDishClicked.name || '',
			description_dish: lastDishClicked.description || '',
			price_dish: (lastDishClicked.price || '') as string,
			category_dish: (lastDishClicked.category || '') as string,
			type_dish: ((lastDishClicked as { type?: string }).type || '') as string,
		},
	})

	// State to store the selected keys (IDs) and input value
	const [selectedIngredients, setSelectedIngredients] = useState<string[]>([])
	const [inputValue, setInputValue] = useState('')

	const [isIngredientsUpdateOpen, setIsIngredientsUpdateOpen] = useState(false)
	const [isAllergensUpdateOpen, setIsAllergensUpdateOpen] = useState(false)

	const openIngredientsUpdate = () => setIsIngredientsUpdateOpen(true)
	const closeIngredientsUpdate = () => setIsIngredientsUpdateOpen(false)

	const openAllergensUpdate = () => setIsAllergensUpdateOpen(true)
	const closeAllergensUpdate = () => setIsAllergensUpdateOpen(false)

	const isIngredientSelected = (ingredientId: number | string) => {
		return selectedIngredients.includes(ingredientId.toString())
	}

	const isAllergensSelected = (allergensName: string) => {
		return (lastDishClicked as Record<string, unknown>)[allergensName]
	}

	const isDietSelected = (dietName: string) => {
		return (lastDishClicked as Record<string, unknown>)[dietName]
	}

	const onClickAllergens = (allergensName: string) => {
		const newLastDishClicked = JSON.parse(JSON.stringify(lastDishClicked))
		newLastDishClicked[allergensName] = !(lastDishClicked as Record<string, unknown>)[allergensName]
		setLastDishClicked(newLastDishClicked)
	}

	const onClickDiet = (dietName: string) => {
		const newLastDishClicked = JSON.parse(JSON.stringify(lastDishClicked))
		newLastDishClicked[dietName] = !(lastDishClicked as Record<string, unknown>)[dietName]
		setLastDishClicked(newLastDishClicked)
	}

	// Handle selection change
	const onSelectionChangeIngredients = (ingredientId: number | string | null) => {
		if (ingredientId == null) return

		const ingredientToAdd = ingredients.find(item => item.id.toString() === ingredientId.toString())

		// Ensure lastDishClicked.ingredients is initialized as an array if it's undefined
		const ingredientsList = lastDishClicked.ingredients || []

		const isIngredientInDish = ingredientsList.some(item => item.id.toString() === ingredientId.toString())

		if (!isIngredientInDish) {
			// Create a new array with the added ingredient
			const newIngredients = [...ingredientsList, ingredientToAdd as IngredientStrapi]

			// Deeply clone lastDishClicked and update its ingredients
			const newLastDishClicked = {
				...lastDishClicked,
				ingredients: newIngredients,
			}

			// Update the state with the new object
			setLastDishClicked(newLastDishClicked)
		} else {
			// Create a new array without the selected ingredient
			const newIngredients = ingredientsList.filter(item => item.id.toString() !== ingredientId.toString())

			// Deeply clone lastDishClicked and update its ingredients
			const newLastDishClicked = {
				...lastDishClicked,
				ingredients: newIngredients,
			}

			// Update the state with the new object
			setLastDishClicked(newLastDishClicked)
		}
	}

	// Handle input change
	const onInputChange = (value: string) => {
		setInputValue(value)
	}

	// Handle form submission
	const onSubmit = (data: FormulairePlat) => {
		// Update lastDishClicked directly since its reference is not used elsewhere before the update
		let updatedLastDishClicked: PlatEnEdition = {
			...lastDishClicked,
			name: data.name_dish,
			description: data.description_dish,
			price: parseFloat(data.price_dish),
			category: (categoriesFromStore as EntreeRest<AttributsCategorie>[]).find(
				category => category.id.toString() === data.category_dish.toString()
			),
			type_dish: (typeDishesFromStore as EntreeRest<AttributsTypePlat>[]).find(
				typeDish => typeDish.id.toString() === data.type_dish
			),
			// Sans nouvelle image, le plat garde la sienne (et le tableau aussi).
			image: uploadedImage ?? lastDishClicked.image ?? null,
		}

		// if isAddMode is true, then we are adding a new dish
		if (isAddMode) {
			// Add the new dish to the database and the store
			postDishes(updatedLastDishClicked, sessionFromStore).then(res => {
				// copy updatedLastDishClicked onto res, fusion of both objects
				updatedLastDishClicked = {
					...res.data!.attributes,
					...updatedLastDishClicked,
					id: res.data!.id,
				}

				setLastDishClicked(updatedLastDishClicked)

				onChangeDishes(updatedLastDishClicked, false)

				onClose()
			})
		} else {
			// Update the dish in the database and the store
			putDishes(updatedLastDishClicked.id!, updatedLastDishClicked, sessionFromStore).then(() => {
				setLastDishClicked(updatedLastDishClicked)
				onChangeDishes(updatedLastDishClicked, true)
				onClose()
			})
		}
	}

	/**
	 * Cancel & reset
	 */
	const resetAll = () => {
		setIngredients(initialIngredients)
		setCategories(initialCategories)
		setAllergens(initialAllergens)
		setDiets(initialDiets)
		setLastDishClicked({})
		setTypeDishes(initialTypeDishes)
		oublierImage()
		setSelectedIngredients([])
		setInputValue('')
		setIsIngredientsUpdateOpen(false)
		setIsAllergensUpdateOpen(false)
		reset(
			{
				name_dish: '',
				description_dish: '',
				price_dish: '',
				category_dish: '',
				type_dish: '',
			},
			{ keepValues: false }
		)
	}

	useEffect(() => {
		if (Object.keys(ingredientsFromStore).length === 0) {
			setIngredients(ingredients)
		}
	}, [ingredientsFromStore, ingredients, setIngredients])

	useEffect(() => {
		if (Object.keys(allergensFromStore).length === 0) {
			setAllergens(allergens)
		}
	}, [allergensFromStore, allergens, setAllergens])

	useEffect(() => {
		if (Object.keys(dietsFromStore).length === 0) {
			setDiets(diets)
		}
	}, [dietsFromStore, diets, setDiets])

	useEffect(() => {
		if (Object.keys(categoriesFromStore).length === 0 && categories !== undefined) {
			setCategories(categories)
		}
	}, [categoriesFromStore, categories, setCategories])

	useEffect(() => {
		if (Object.keys(typeDishesFromStore).length === 0 && typeDishes !== undefined) {
			setTypeDishes(typeDishes)
		}
	}, [typeDishesFromStore, typeDishes, setTypeDishes])

	useEffect(() => {
		if (Object.keys(lastDishClicked).length === 0) return
		setSelectedIngredients(lastDishClicked?.ingredients?.map(item => item.id.toString()) || [])
	}, [lastDishClicked])

	useEffect(() => {
		// When lastDishClicked updates, reset the form with new default values
		if (lastDishClicked && !isAddMode) {
			reset({
				name_dish: lastDishClicked.name as string,
				description_dish: lastDishClicked.description as string,
				price_dish: lastDishClicked.price?.toString() as string,
				// '' (liste vide) quand le plat n'a pas de catégorie ou de type : `undefined` gardait la valeur du plat
				// ouvert juste avant, affichée comme si c'était la sienne.
				category_dish: lastDishClicked.category?.id != null ? String(lastDishClicked.category.id) : '',
				type_dish: lastDishClicked.type_dish?.id != null ? String(lastDishClicked.type_dish.id) : '',
			})
		}
	}, [lastDishClicked, reset, isAddMode])

	useEffect(() => {
		setSession(session)
	}, [session, setSession])

	const openAdd = () => {
		setLastDishClicked({})
		resetAll()
		setIsAddMode(true)
		onOpen()
	}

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
				{`Ajout d'un plat`}
			</Button>

			<Modal
				isOpen={isOpen}
				onOpenChange={onOpenChange}
				scrollBehavior="inside"
				classNames={{
					base: '!w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] lg:!w-[90vw] lg:max-w-[90vw]',
					header: 'border-b-[1px] border-[#f0f9ff]',
					footer: 'border-t-[1px] border-[#f0f9ff]',
				}}
			>
				<ModalContent>
					<ModalHeader className="flex flex-wrap items-center justify-between gap-2 pr-14">
						<ModalHeaderContentComponent
							allergensUpdateOpen={isAllergensUpdateOpen}
							ingredientsUpdateOpen={isIngredientsUpdateOpen}
							lastDishClicked={isAddMode ? {} : lastDishClicked}
							isAddMode={isAddMode}
						/>
					</ModalHeader>
					<ModalBody>
						<div className={'grid h-full w-full grid-cols-12 gap-6 p-0 sm:p-4 lg:gap-16 lg:p-8'}>
							{!isAllergensUpdateOpen ? (
								<>
									{!isIngredientsUpdateOpen ? (
										<ModalBodyMainContentComponent
											control={control}
											errors={errors}
											ingredientsFromStore={ingredientsFromStore}
											ingredientSelected={isIngredientSelected}
											onInputChange={onInputChange}
											inputValue={inputValue}
											closeIngredientsUpdate={closeIngredientsUpdate}
											session={sessionFromStore}
											uploadedImage={uploadedImage}
											commencerEnvoi={commencerEnvoi}
											lienCategories="/admin/cartes"
											categoriesFromStore={categoriesFromStore}
											typeDishesFromStore={typeDishesFromStore}
											selectedKeys={selectedIngredients}
											lastDishClicked={lastDishClicked}
											onSelectionChange={onSelectionChangeIngredients}
											openIngredientsUpdate={openIngredientsUpdate}
										/>
									) : (
										// ************** INGREDIENTS **************
										<ModalBodyIngredientsComponent
											isIngredientSelected={isIngredientSelected}
											ingredientsFromStore={ingredientsFromStore}
											onSelectionChange={onSelectionChangeIngredients}
										/>
									)}
								</>
							) : (
								// ************** ALLERGENS **************
								<ModalBodyAllergensComponent
									allergensFromStore={allergensFromStore}
									isAllergensSelected={isAllergensSelected}
									onClickAllergens={onClickAllergens}
								/>
							)}
						</div>
					</ModalBody>
					<ModalFooter>
						<div className={'flex h-full w-full flex-wrap items-center justify-between gap-4'}>
							{
								// ************** FOOTER **************
								!isAllergensUpdateOpen ? (
									!isIngredientsUpdateOpen ? (
										<ModalFooterMainContentComponent
											handleSubmit={handleSubmit}
											onSubmit={onSubmit}
											onClose={onClose}
											resetAll={resetAll}
											dietsFromStore={dietsFromStore}
											isDietSelected={isDietSelected}
											onClickDiet={onClickDiet}
											openAllergensUpdate={openAllergensUpdate}
										/>
									) : (
										<ModalFooterBackComponent onPress={closeIngredientsUpdate} />
									)
								) : (
									<ModalFooterBackComponent onPress={closeAllergensUpdate} />
								)
							}
						</div>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	)
})

DishesModal.displayName = 'DishesModal'
