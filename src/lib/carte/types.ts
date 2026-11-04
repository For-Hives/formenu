/*
 * Types partagés par les composants de la carte publique (recopiés de l'ancienne carte).
 * Les données sont celles des mappers en liste blanche (menuMappers.ts).
 */
import type { ReactNode } from 'react'
import type { CarteCompany } from '@/lib/carte/services/menuMappers'

export type {
	CarteCategory,
	CarteChildCategory,
	CarteCompany,
	CarteDish,
	CarteIngredient,
	CarteMenu,
	CarteSubDish,
} from '@/lib/carte/services/menuMappers'

/** Restaurant passé aux composants pour sa couleur (`content_website_from_company`), absent hors d'un restaurant. */
export interface AvecRestaurant {
	content_website_from_company?: CarteCompany
}

/** Paramètres de route d'une page de restaurant. */
export type ParamsRestaurant = Promise<{ company: string }>
/** Paramètres de route d'une page de catégorie. */
export type ParamsCategorie = Promise<{ company: string; category: string }>

export interface AvecEnfants {
	children: ReactNode
}
