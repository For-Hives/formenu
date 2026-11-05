import type { Control, FieldErrors } from 'react-hook-form'
import { InputCategoryDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputCategoryDish.component'
import { InputDescriptionDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputDescriptionDish.component'
import { InputDropzoneImageDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputDropzoneImageDish.component'
import { InputIngredientsDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputIngredientsDish.component'
import { InputNameDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputNameDish.component'
import { InputPriceDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputPriceDish.component'
import { InputTypeDishComponent } from '@/components/gestion/Dish/Base/ModalDish/InputTypeDishComponent'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	EntreeRest,
	FormulairePlat,
	IngredientStrapi,
	MediaStrapi,
	PlatEnEdition,
} from '@/lib/gestion/types'

/** Contenu principal de la modale d'un plat (MenusDetails, DishesModal). Certaines props ne sont pas lues. */
export function ModalBodyMainContentComponent(props: {
	lastDishClicked: PlatEnEdition
	control: Control<FormulairePlat>
	errors: FieldErrors<FormulairePlat>
	ingredientsFromStore: IngredientStrapi[] | Record<string, never>
	selectedKeys: string[]
	ingredientSelected: (ingredientId: number | string) => boolean
	onSelectionChange: (ingredientId: string | number) => void
	onInputChange: (value: string) => void
	inputValue: string
	openIngredientsUpdate: () => void
	closeIngredientsUpdate: () => void
	session: unknown
	uploadedImage: MediaStrapi | null
	commencerEnvoi: () => (image: MediaStrapi) => void
	/** Lien vers l'écran où créer une catégorie, montré quand la liste est vide. */
	lienCategories?: string
	categoryId?: string | number
	categoriesFromStore: EntreeRest<AttributsCategorie>[] | Record<string, never>
	typeDishesFromStore: EntreeRest<AttributsTypePlat>[] | Record<string, never>
}) {
	return (
		<>
			<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-6'}>
				<InputNameDishComponent
					value={props.lastDishClicked.name}
					control={props.control}
					errors={props.errors}
					name={'name_dish'}
				/>
				<InputDescriptionDishComponent
					value={props.lastDishClicked.description}
					control={props.control}
					errors={props.errors}
					name={'description_dish'}
				/>
				<InputDropzoneImageDishComponent
					control={props.control}
					errors={props.errors}
					name={'image_dish'}
					session={props.session}
					uploadedImage={props.uploadedImage}
					imageActuelle={props.lastDishClicked.image ?? null}
					commencerEnvoi={props.commencerEnvoi}
				/>
			</div>
			<div className={'col-span-12 flex min-w-0 flex-col gap-6 lg:col-span-6'}>
				<InputIngredientsDishComponent
					selectedKeys={props.selectedKeys}
					lastDishClicked={props.lastDishClicked}
					onSelectionChange={props.onSelectionChange}
					openIngredientsUpdate={props.openIngredientsUpdate}
				/>
				<InputPriceDishComponent
					value={props.lastDishClicked?.price}
					control={props.control}
					errors={props.errors}
					name={'price_dish'}
				/>
				<InputCategoryDishComponent
					value={props.lastDishClicked?.category?.id}
					control={props.control}
					errors={props.errors}
					name={'category_dish'}
					categories={props.categoriesFromStore}
					lienCategories={props.lienCategories}
				/>
				<InputTypeDishComponent
					value={props.lastDishClicked?.type_dish?.id}
					control={props.control}
					errors={props.errors}
					name={'type_dish'}
					typeDish={props.typeDishesFromStore}
				/>
			</div>
		</>
	)
}
