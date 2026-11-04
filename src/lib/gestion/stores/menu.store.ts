import { create } from 'zustand'
import type {
	AttributsCategorie,
	AttributsTypePlat,
	CarteEnEdition,
	EntreeRest,
	IngredientStrapi,
	PlatEnEdition,
} from '@/lib/gestion/types'

/** Objet vide de départ : l'ancien admin initialisait chaque valeur à {} avant de la remplir. */
type Vide = Record<string, never>

/** Allergène ou régime proposé dans la modale d'un plat (getAllergens.ts, getDiets.ts). */
export type Option = { key: string; name: string }

interface EtatMenus {
	session: unknown
	setSession: (session: unknown) => void
	menu: CarteEnEdition
	setMenu: (menu: CarteEnEdition) => void
	lastDishClicked: PlatEnEdition
	setLastDishClicked: (lastDishClicked: PlatEnEdition) => void
	ingredients: IngredientStrapi[] | Vide
	setIngredients: (ingredients: IngredientStrapi[] | Vide) => void
	allergens: Option[] | Vide
	setAllergens: (allergens: Option[] | Vide) => void
	diets: Option[] | Vide
	setDiets: (diets: Option[] | Vide) => void
	category: unknown
	setCategory: (category: unknown) => void
	categories: EntreeRest<AttributsCategorie>[] | Vide
	setCategories: (categories: EntreeRest<AttributsCategorie>[] | Vide) => void
	typeDishes: EntreeRest<AttributsTypePlat>[] | Vide
	setTypeDishes: (typeDishes: EntreeRest<AttributsTypePlat>[] | Vide) => void
}

export const useMenusStore = create<EtatMenus>(set => ({
	session: {},
	setSession: session => set({ session: session }),

	menu: {},
	setMenu: menu => set({ menu: menu }),

	// for the modal on the update section (cartes/[id]/page.tsx)
	lastDishClicked: {},
	setLastDishClicked: lastDishClicked => set({ lastDishClicked: lastDishClicked }),

	// ingredients list
	ingredients: {},
	setIngredients: ingredients => set({ ingredients: ingredients }),

	// allergens list
	allergens: {},
	setAllergens: allergens => set({ allergens: allergens }),

	// diet list
	diets: {},
	setDiets: diets => set({ diets: diets }),

	// category
	category: {},
	setCategory: category => set({ category: category }),

	// categories
	categories: {},
	setCategories: categories => set({ categories: categories }),

	// type_dish
	typeDishes: {},
	setTypeDishes: typeDishes => set({ typeDishes: typeDishes }),
}))
