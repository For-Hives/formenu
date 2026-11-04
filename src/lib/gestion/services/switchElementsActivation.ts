import { basculerCarte, basculerIngredient, basculerPlat, majPlat } from '@/lib/gestion/actions'
import { appeler } from './reponse'

export async function toggleDishState(id: number | string, activated: boolean, _session?: unknown) {
	return appeler(() => basculerPlat(id, activated), 'Plat modifié avec succès', { position: 'top-left' })
}

export async function toggleAllergensState(
	id: number | string,
	name_property: string,
	activated: boolean,
	_session?: unknown
) {
	return appeler(() => majPlat(id, { [name_property]: activated }), 'Allergène modifié avec succès')
}

export async function toggleIngredientState(id: number | string, activated: boolean, _session?: unknown) {
	return appeler(() => basculerIngredient(id, activated), 'Ingrédient modifié avec succès')
}

export async function toggleMenuState(id: number | string, activated: boolean, _session?: unknown) {
	return appeler(() => basculerCarte(id, activated), 'Menu modifié avec succès')
}
