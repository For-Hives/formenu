'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@nextui-org/react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { DishDetailsComponent } from '@/components/gestion/Dish/Base/DishDetails.component'
import { ModalBodyAllergensComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyAllergens.component'
import { ModalBodyIngredientsComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyIngredients.component'
import { ModalBodyMainContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalBodyMainContent.component'
import { ModalFooterMainContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalFooterMainContent.component'
import { ModalHeaderContentComponent } from '@/components/gestion/Dish/Base/ModalDish/ModalHeaderContent.component'
import { ModalFooterBackComponent } from '@/components/gestion/ModalFooterBack.component'
import { deleteDish } from '@/lib/gestion/services/dish/deleteDish'
import { postDishes } from '@/lib/gestion/services/dish/postDish'
import { putDishes } from '@/lib/gestion/services/dish/putDish'
import type { Option } from '@/lib/gestion/stores/menu.store'
import { useMenusStore } from '@/lib/gestion/stores/menu.store'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	CarteDetailleeStrapi,
	EntreeRest,
	FormulairePlat,
	IngredientStrapi,
	PlatEnEdition,
} from '@/lib/gestion/types'
import { useImageDuPlat } from '@/lib/gestion/useImageDuPlat'

const MESSAGE_CATEGORIE_REQUISE = "Choisissez une catégorie : sans elle, le plat n'apparaît pas sur la carte."

// Mêmes règles que la modale de /admin/plats (DishesModal).
const formSchema = z.object({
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

/** Écran d'une carte : ses catégories et leurs plats, et la modale d'un plat. */
export default function MenusDetails({
	menu,
	ingredients,
	allergens,
	diets,
	session,
	categories,
	categoryId,
	typeDishes,
}: {
	menu: CarteDetailleeStrapi
	ingredients: IngredientStrapi[]
	allergens: Option[]
	diets: Option[]
	session: unknown
	categories: EntreeRest<AttributsCategorie>[] | undefined
	categoryId: string
	typeDishes: EntreeRest<AttributsTypePlat>[] | undefined
}) {
	const lastDishClicked = useMenusStore(state => state.lastDishClicked)
	const sessionFromStore = useMenusStore(state => state.session)
	const setSession = useMenusStore(state => state.setSession)

	const {
		control,
		handleSubmit,
		formState: { errors },
		reset,
	} = useForm<FormulairePlat>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			name_dish: lastDishClicked?.name || '', // Ensure lastDishClicked is defined
			description_dish: lastDishClicked?.description || '',
			price_dish: lastDishClicked?.price?.toString() || '',
			category_dish: lastDishClicked?.category?.id?.toString() || '',
			type_dish: lastDishClicked?.type_dish?.id?.toString() || '',
			// Set default values for other fields if necessary
		},
	})
	const [isAddMode, setIsAddMode] = useState(false)

	// initials values
	// use the category params : categoryId & filter on the menu object , then set the new dish with the correct category ( and set it in the correct way in the store)
	const initialIngredients = useMenusStore(state => state.ingredients)
	const initialCategories = useMenusStore(state => state.categories)
	const initialTypeDishes = useMenusStore(state => state.typeDishes)
	const initialAllergens = useMenusStore(state => state.allergens)
	const initialDiets = useMenusStore(state => state.diets)
	const initialMenu = useMenusStore(state => state.menu)
	const initialLastDishClicked = useMenusStore(state => state.lastDishClicked)
	const initialSelectedKeys: string[] = []
	const initialInputValue = ''
	const initialIsIngredientsUpdateOpen = false

	// States
	const ingredientsFromStore = useMenusStore(state => state.ingredients)
	const categoriesFromStore = useMenusStore(state => state.categories)
	const allergensFromStore = useMenusStore(state => state.allergens)
	const typeDishesFromStore = useMenusStore(state => state.typeDishes)
	const dietsFromStore = useMenusStore(state => state.diets)
	const menuFromStore = useMenusStore(state => state.menu)
	// Setters
	const setIngredients = useMenusStore(state => state.setIngredients)
	const setCategories = useMenusStore(state => state.setCategories)
	const setAllergens = useMenusStore(state => state.setAllergens)
	const setTypeDishes = useMenusStore(state => state.setTypeDishes)
	const setDiets = useMenusStore(state => state.setDiets)
	const setStore = useMenusStore(state => state.setMenu)
	const setLastDishClicked = useMenusStore(state => state.setLastDishClicked)
	// Modal disclosure
	const { isOpen, onOpen, onOpenChange, onClose } = useDisclosure()

	// State to store the selected keys (IDs) and input value
	const [selectedIngredients, setSelectedIngredients] = useState<string[]>([])
	const [inputValue, setInputValue] = useState('')

	const [isIngredientsUpdateOpen, setIsIngredientsUpdateOpen] = useState(false)
	const [isAllergensUpdateOpen, setIsAllergensUpdateOpen] = useState(false)
	// Image envoyée pendant cette ouverture seulement (oubliée à chaque ouverture et fermeture, envoi lent compris).
	const { image: uploadedImage, commencerEnvoi, oublier: oublierImage } = useImageDuPlat(isOpen)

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
			// Sans nouvelle image, le plat garde la sienne, y compris dans la liste et à la prochaine ouverture (envoyer
			// null laissait l'image en base, mais l'aperçu disparaissait jusqu'au rechargement).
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

				// Efficiently update menuFromStore without deep cloning
				const updatedMenuFromStore = { ...menuFromStore }
				updatedMenuFromStore.categories = updatedMenuFromStore.categories!.map(category => {
					if (category.id === updatedLastDishClicked.category!.id) {
						return {
							...category,
							dishes: [...category.dishes, updatedLastDishClicked],
						}
					} else {
						return category
					}
				})

				setStore(updatedMenuFromStore)
				onClose()
			})
		} else {
			// Update the dish in the database and the store
			putDishes(updatedLastDishClicked.id!, updatedLastDishClicked, sessionFromStore).then(() => {
				setLastDishClicked(updatedLastDishClicked)

				// Le plat reste à sa place, ou passe dans sa nouvelle catégorie si elle a changé (hors de cette carte : il
				// n'y apparaît plus).
				const nouvelleCategorie = updatedLastDishClicked.category?.id
				const updatedMenuFromStore = { ...menuFromStore }
				updatedMenuFromStore.categories = updatedMenuFromStore.categories!.map(category => {
					const ici = category.dishes.some(dish => dish!.id === updatedLastDishClicked.id)
					if (ici && category.id === nouvelleCategorie) {
						return {
							...category,
							dishes: category.dishes.map(dish =>
								dish!.id === updatedLastDishClicked.id ? updatedLastDishClicked : dish
							),
						}
					}
					if (ici) {
						return { ...category, dishes: category.dishes.filter(dish => dish!.id !== updatedLastDishClicked.id) }
					}
					if (category.id === nouvelleCategorie) {
						return { ...category, dishes: [...category.dishes, updatedLastDishClicked] }
					}
					return category
				})

				// deep copy of the updatedMenuFromStore
				const copy = JSON.parse(JSON.stringify(updatedMenuFromStore))
				setStore(copy)
				onClose()
			})
		}
	}

	const onClickAddDish = () => {
		setIsAddMode(true)
		resetAll()
		setLastDishClicked({})
		onOpen()
	}

	/**
	 * Cancel & reset
	 */
	const resetAll = () => {
		setIngredients(initialIngredients)
		setCategories(initialCategories)
		setAllergens(initialAllergens)
		setDiets(initialDiets)
		setStore(initialMenu)
		setLastDishClicked(initialLastDishClicked)
		setTypeDishes(initialTypeDishes)
		oublierImage()
		setSelectedIngredients(initialSelectedKeys)
		setInputValue(initialInputValue)
		setIsIngredientsUpdateOpen(initialIsIngredientsUpdateOpen)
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

	const onOpendelete = (id: number | undefined) => {
		deleteDish(id!, sessionFromStore).then(() => {
			const updatedMenuFromStore = { ...menuFromStore }
			updatedMenuFromStore.categories = updatedMenuFromStore.categories!.map(category => ({
				...category,
				dishes: category.dishes.filter(dish => dish!.id !== id),
			}))

			// deep copy of the updatedMenuFromStore
			const copy = JSON.parse(JSON.stringify(updatedMenuFromStore))
			setStore(copy)
		})
	}

	useEffect(() => {
		if (menuFromStore.id !== menu.id) {
			setStore(menu)
		}
	}, [menu, menuFromStore, setStore])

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

	return (
		<>
			{!menuFromStore ? (
				<p className="text-sm text-gray-600">Chargement des plats…</p>
			) : (
				<>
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
							{onClose => (
								<>
									<ModalHeader className="flex flex-wrap items-center justify-between gap-2 pr-14">
										<ModalHeaderContentComponent
											allergensUpdateOpen={isAllergensUpdateOpen}
											ingredientsUpdateOpen={isIngredientsUpdateOpen}
											lastDishClicked={lastDishClicked}
											isAddMode={isAddMode}
										/>
									</ModalHeader>
									<ModalBody>
										<div className={'grid h-full w-full grid-cols-12 gap-6 p-0 sm:p-4 lg:gap-16 lg:p-8'}>
											{!isAllergensUpdateOpen ? (
												<>
													{!isIngredientsUpdateOpen ? (
														<ModalBodyMainContentComponent
															lastDishClicked={lastDishClicked}
															control={control}
															errors={errors}
															ingredientsFromStore={ingredientsFromStore}
															selectedKeys={selectedIngredients}
															ingredientSelected={isIngredientSelected}
															onSelectionChange={onSelectionChangeIngredients}
															onInputChange={onInputChange}
															inputValue={inputValue}
															openIngredientsUpdate={openIngredientsUpdate}
															closeIngredientsUpdate={closeIngredientsUpdate}
															session={sessionFromStore}
															uploadedImage={uploadedImage}
															commencerEnvoi={commencerEnvoi}
															lienCategories={`/admin/cartes/${menu.id}/modifier`}
															categoryId={categoryId}
															categoriesFromStore={categoriesFromStore}
															typeDishesFromStore={typeDishesFromStore}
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
								</>
							)}
						</ModalContent>
					</Modal>

					<div className="flex flex-wrap items-center justify-between gap-3">
						<h2 className="font-bold">Plats de la carte</h2>
						<Button
							data-tuto="fiches-ajouter"
							color="primary"
							className="!no-underline"
							startContent={<i aria-hidden="true" className="fi fi-rr-plus flex text-xs"></i>}
							onPress={() => onClickAddDish()}
						>
							Ajouter un plat
						</Button>
					</div>

					{/* Plats regroupés par catégorie, dans l'ordre de la carte */}
					<div className={'flex w-full flex-col gap-6'}>
						{(menuFromStore?.categories ?? []).every(c => !c?.dishes?.length) && (
							<p className="rounded-lg border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm text-gray-600">
								Aucun plat dans cette carte pour l&apos;instant. Ajoutez-en un, ou rangez des plats dans ses sections
								depuis « Sections, ordre et réglages ».
							</p>
						)}
						{menuFromStore?.categories
							?.filter(category => category?.dishes?.length)
							.map(category => (
								<section key={`category${category.id}`} className="flex flex-col gap-3">
									<h3 className="font-playpen_sans text-lg font-bold">
										{category.category?.name ? (
											<span className="font-normal text-gray-500">{category.category.name} · </span>
										) : null}
										{category.name}
									</h3>
									<ul className="flex flex-col gap-3">
										{category.dishes.map(dish => (
											<li key={`category${category.id}dish${dish!.id}`} className={'w-full'}>
												<DishDetailsComponent
													dish={dish!}
													menuId={menuFromStore?.id}
													onOpenModalEdit={() => {
														oublierImage()
														onOpen()
													}}
													setLastDishClicked={setLastDishClicked}
													setIsAddMode={setIsAddMode}
													onOpendelete={onOpendelete}
												/>
											</li>
										))}
									</ul>
								</section>
							))}
					</div>
				</>
			)}
		</>
	)
}
