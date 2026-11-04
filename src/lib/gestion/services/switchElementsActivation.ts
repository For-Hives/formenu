import { basculerCarte, basculerIngredient, basculerPlat, majPlat } from '@/lib/gestion/actions'
import { getMenu } from '@/lib/gestion/services/menu/getMenu'
import type { CarteEnEdition } from '@/lib/gestion/types'
import { traiter } from './reponse'

export async function toggleDishState(id: number | string, activated: boolean, _session?: unknown) {
	return traiter(await basculerPlat(id, activated), 'Plat modifié avec succès', { position: 'top-left' })
}

export async function toggleAllergensState(
	id: number | string,
	name_property: string,
	activated: boolean,
	_session?: unknown
) {
	return traiter(await majPlat(id, { [name_property]: activated }), 'Allergène modifié avec succès')
}

export async function toggleIngredientState(
	id: number | string,
	activated: boolean,
	session: unknown,
	menuId: number | string,
	setStore: (menu: CarteEnEdition) => void
) {
	traiter(await basculerIngredient(id, activated), 'Ingrédient modifié avec succès')
	const newMenu = await getMenu(menuId, session)
	setStore(newMenu)
}

export async function toggleMenuState(id: number | string, activated: boolean, _session?: unknown) {
	return traiter(await basculerCarte(id, activated), 'Menu modifié avec succès')
}
