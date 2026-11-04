import 'server-only'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { idDuSlug, lireContenuSite, lireRestaurant, lireRestaurants } from '@/lib/carte/services/lecture'
import { type CarteCategory, mapAllCompanyPayload, mapContentWebsitePayload } from '@/lib/carte/services/menuMappers'
import { payload } from '@/lib/payload'

/** Catégorie dont l'ordre et la profondeur sont renseignés (le cas de toutes les catégories lues ici). */
type CategorieOrdonnee = CarteCategory & { order: number; depth: number }

/*
 * SERVER-ONLY MODULE (v2 : Payload). Les fonctions publiques gardent les noms, les arguments et
 * les valeurs de retour de l'ancien getData.js (API Strapi) : les composants de la carte n'ont pas
 * changé.
 *
 * - Plus d'appel HTTP ni de jeton : l'API locale de Payload est lue directement, avec les droits
 *   du PUBLIC (`overrideAccess: false`, aucun utilisateur). La carte ne voit donc que ce que le
 *   contrôle d'accès des collections publie : restaurant activé, cartes et plats activés.
 * - `import 'server-only'` fait échouer le build si un composant 'use client' importe ce fichier.
 * - Une réponse brute ne sort jamais d'ici : tout passe par les mappers en liste blanche de
 *   menuMappers.ts, comme avant (lecture.ts lit Payload, payloadVersStrapi.ts reconstruit la
 *   réponse de Strapi).
 * - Lecture à chaque requête (pages dynamiques) : une modification dans l'admin est visible tout
 *   de suite, sans redéploiement. cache() partage les lectures d'un même rendu (layout, page, Nav).
 */

/**
 * Get all content-website (global `site` de Payload)
 * @private
 * @returns {Promise<any>}
 */
const getContentWebsite = cache(async () => lireContenuSite(await payload()))

/**
 * Get all content-website from API
 * @public
 * @returns {Promise<{home_title, metadata_description, home_background_images, metadata_title, home_image, home_subtitle}>}
 */
export async function getAllContentWebsite() {
	const data = await getContentWebsite()

	return mapContentWebsitePayload(data)
}

/**
 * Get all data, mapped to whitelisted objects.
 * cache() shares the result between the calls made, with the same arguments,
 * while one request is rendered.
 * @private
 * @param company_id
 * @returns {Promise<{companies: *[], dishes: *[], menus: *[], categories: *[]}>}
 */
const getMappedData = cache(async (company_id?: number) => {
	const p = await payload()
	const data = company_id ? await lireRestaurant(p, company_id) : await lireRestaurants(p)

	// companies, menus, categories, dishes: all of them, or those of company_id
	return mapAllCompanyPayload(data, company_id)
})

/**
 * Get all data
 * @public
 * @param company_id
 * @returns {Promise<{companies: *, dishes: *[], menus: *[], categories: *[]}>}
 */
export async function get_data_all(company_id?: number) {
	return getMappedData(company_id)
}

/**
 * Same as get_data_all: every page reads the database when it is rendered
 * (Strapi used to be asked without the cache of Next.js for these pages).
 * @private
 * @param company_id
 * @returns {Promise<{companies: *, dishes: *[], menus: *[], categories: *[]}>}
 */
async function get_fresh_data_all(company_id?: number) {
	return getMappedData(company_id)
}

/**
 * Get company id from slug for company. An unknown slug (or a restaurant that is
 * not activated) is a real 404 (the old app threw and displayed error.js).
 * @private
 * @param slug
 * @returns {Promise<*>}
 */
const getIdFromSlug = cache(async (slug: string) => {
	const id = await idDuSlug(await payload(), slug)
	if (id === null) notFound()
	return id
})

/**
 * Get all data categories with depth = 0 & sort by order
 * @public
 * @param company_slug
 * @returns {Promise<*[]>}
 */
export async function getAllData_CategoriesWith0DepthAndSortByOrder(company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_data_all(company_id)
	// check if data exist if not throw error
	if (!data.categories) {
		throw new Error('Categories not found')
	}
	// 	filter data.categories, to get all categories with depth = 0 & sort by order
	return data.categories.filter(category => category.depth === 0).sort((a, b) => a.order! - b.order!)
}

/**
 * all data from company, companies elements
 * @public
 * @param company_slug
 * @returns {Promise<*>}
 */
export async function getAllData_FromCompany(company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_data_all(company_id)
	// check if data exist if not throw error
	if (!data.companies) {
		throw new Error('Companies not found')
	}
	return data.companies[0]
}

/**
 * Get all categories from company (category pages: not cached, so that they
 * come from the same API response as the dishes displayed with them)
 * @public
 * @param company_slug
 * @returns {Promise<*[]>}
 */
export async function get_data_categories(company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_fresh_data_all(company_id)
	// check if data exist if not throw error
	if (!data.categories) {
		throw new Error('Categories not found')
	}
	return data.categories
}

/**
 * Get all data from company
 * @public
 * @param company_slug
 * @returns {Promise<*[]>}
 */
export async function get_data_menus(company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_data_all(company_id)
	// check if data exist if not throw error
	if (!data.menus) {
		throw new Error('Menus not found')
	}
	return data.menus
}

/**
 * Get all dishes from company (cart: not cached)
 * @public
 * @param company_slug
 * @returns {Promise<*[]>}
 */
export async function get_data_dishes(company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_fresh_data_all(company_id)
	// check if data exist if not throw error
	if (!data.dishes) {
		throw new Error('DishesComponents not found')
	}
	return data.dishes
}

/**
 * Get all companies
 * @public
 * @returns {Promise<*>}
 */
export async function get_data_companies() {
	const data = await get_data_all()
	// check if data exist if not throw error
	if (!data.companies) {
		throw new Error('Companies not found')
	}
	return data.companies
}

/**
 * Get all data dishes from category (dish list, search field: not cached)
 * @public
 * @param category
 * @param company_slug
 * @returns {Promise<*>}
 */
export async function getAllData_DishesFromCategory(category: string | number, company_slug: string) {
	const company_id = await getIdFromSlug(company_slug)
	const data = await get_fresh_data_all(company_id)
	const data_dishes = data.categories.filter(record => record.id.toString() === category.toString())
	// check if data exist if not throw error
	if (!data_dishes) {
		throw new Error('DishesComponents not found')
	}
	return data_dishes[0]
}

/**
 * Get all data categories from current category
 * @param categoryId
 * @param company_slug
 * @returns {Promise<*>}
 */
export async function getCurrentCategoryInfos(categoryId: string | number, company_slug: string) {
	const data = await get_data_categories(company_slug)
	const data_category = data.filter(record => record.id.toString() === categoryId.toString())
	// check if data exist if not throw error
	if (!data_category) {
		throw new Error('Category not found')
	}
	return data_category[0]
}

/**
 * Get all data categories from parent category
 * @public
 * @param current_category_data
 * @param company_slug
 * @returns {Promise<*[]>}
 */
export async function getCategoriesParent(current_category_data: CarteCategory | undefined, company_slug: string) {
	if (!current_category_data) return []
	const data = await get_data_categories(company_slug)
	// check if data exist if not throw error
	if (!data) {
		throw new Error('Categories not found')
	}
	// get the parent category (depth - 1) of current_category_data
	return data.filter(record => record.depth!.toString() === current_category_data.depth!.toString())
}

/**
 * Get all data categories from previous category
 * @public
 * @param current_category_data
 * @param company_slug
 * @returns {Promise<*>}
 */
export async function getPreviousCategoryInfos(current_category_data: CarteCategory | undefined, company_slug: string) {
	const data = await get_data_categories(company_slug)
	const previous_category = (() => {
		if ((current_category_data as CategorieOrdonnee | undefined)?.order.toString() === '0') return []

		return data.filter(
			record =>
				record.order!.toString() === ((current_category_data?.order as number) - 1).toString() &&
				record.depth!.toString() === (current_category_data as CategorieOrdonnee | undefined)?.depth.toString()
		)
	})()
	// check if data exist if not throw error
	if (!previous_category) {
		throw new Error('Category not found')
	}
	return previous_category[0]
}

/**
 * Get all data categories from next category
 * @public
 * @param current_category_data
 * @param company_slug
 * @returns {Promise<*>}
 */
export async function getNextCategoryInfos(current_category_data: CarteCategory | undefined, company_slug: string) {
	const data = await get_data_categories(company_slug)
	const next_category = (() => {
		if ((current_category_data as CategorieOrdonnee | undefined)?.order.toString() === (data.length - 1).toString())
			return []
		return data.filter(
			record =>
				record.order!.toString() === ((current_category_data?.order as number) + 1).toString() &&
				record.depth!.toString() === (current_category_data as CategorieOrdonnee | undefined)?.depth.toString()
		)
	})()
	// check if data exist if not throw error
	if (!next_category) {
		throw new Error('Category not found')
	}
	return next_category[0]
}
