import { create } from 'zustand'
import { type OptionTri, optionsSortData } from '@/lib/carte/enum/optionsSortData'
import type { CarteDish, CarteSubDish, CleAllergene } from '@/lib/carte/services/menuMappers'

/** Plat ou option d'un plat (une option n'a pas d'options). */
export type PlatOuOption = CarteDish | (CarteSubDish & { dishes?: undefined })

/** Plat filtré : un plat de la carte, ou un résultat de recherche (avec son score Fuse). */
export type PlatFiltre = CarteDish & { score?: number }

interface EtatFiltre {
	data: PlatFiltre[]
	isFilterModalClosed: boolean
	selectedDiet: string
	selectedAllergens: CleAllergene[]
	searchTerms: string
	/**
	 * Clé de l'option au départ ('default'), puis l'option entière une fois choisie dans le tri
	 * (setSelectedOptionSort) : comportement de l'ancienne carte, gardé tel quel.
	 */
	selectedOptionSort: string | OptionTri
	setData: (data: PlatFiltre[]) => void
	setSearchTerms: (terms: string) => void
	setSelectedDiet: (diet: string) => void
	setSelectedOptionSort: (option: string) => void
	toggleAllergen: (key: CleAllergene) => void
	toggleFilterModal: () => void
	resetFilter: () => void
	checkDiet: (dish: PlatOuOption, diet: string) => boolean
	checkAllergens: (dish: PlatOuOption, selectedAllergens: CleAllergene[]) => boolean
}

const checkDietRecursive = (dish: PlatOuOption, diet: string): boolean => {
	// Check the diet for the current dish
	const isDietMatch =
		(diet === 'vegetarian' && dish.is_vegetarian) ||
		(diet === 'vegan' && dish.is_vegan) ||
		(diet === 'pescetarian' && dish.is_pescetarian) ||
		diet === 'omnivore'

	// If the diet does not match, return false
	if (!isDietMatch) return false

	// If the dish has subdishes, check the diet recursively for each subdish
	if (dish.dishes) {
		return dish.dishes.every(subdish => checkDietRecursive(subdish, diet))
	}

	// If there are no subdishes or if all subdishes match the diet, return true
	return true
}

const checkAllergensRecursive = (dish: PlatOuOption, selectedAllergens: CleAllergene[]): boolean => {
	// Check allergens for the current dish
	const hasAllergen = selectedAllergens.some(allergen => dish?.allergens[allergen])

	// If the dish has an allergen, return false
	if (hasAllergen) return false

	// If the dish has subdishes, check allergens recursively for each subdish
	if (dish.dishes) {
		return dish.dishes.every(subdish => checkAllergensRecursive(subdish, selectedAllergens))
	}

	// If there are no subdishes or if no subdishes have the allergens, return true
	return true
}

export const useFilterStore = create<EtatFiltre>(set => ({
	data: [],
	isFilterModalClosed: true,
	selectedDiet: 'omnivore',
	selectedAllergens: [],
	searchTerms: '',
	selectedOptionSort: optionsSortData[0].key,

	setData: data => {
		set({ data: data })
	},

	setSearchTerms: terms => {
		set({ searchTerms: terms })
	},

	setSelectedDiet: diet => {
		set({ selectedDiet: diet })
	},

	setSelectedOptionSort: option => {
		set(state => ({
			selectedOptionSort: optionsSortData.find(o => o.key === option) || state.selectedOptionSort,
		}))
	},

	toggleAllergen: key => {
		set(state => {
			const selectedAllergens = state.selectedAllergens.includes(key)
				? state.selectedAllergens.filter(item => item !== key)
				: [...state.selectedAllergens, key]

			return { selectedAllergens }
		})
	},

	toggleFilterModal: () => {
		set(state => ({
			isFilterModalClosed: !state.isFilterModalClosed,
		}))
	},

	resetFilter: () => {
		set({
			isFilterModalClosed: true,
			selectedDiet: 'omnivore',
			selectedAllergens: [],
			searchTerms: '',
		})
	},

	checkDiet: (dish, diet) => {
		return checkDietRecursive(dish, diet)
	},

	checkAllergens: (dish, selectedAllergens) => {
		if (selectedAllergens?.length === 0) return true
		return checkAllergensRecursive(dish, selectedAllergens)
	},
}))
