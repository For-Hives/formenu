import { basculerCarte, basculerIngredient, basculerPlat, majPlat } from '@/lib/gestion/actions'
import { getMenu } from '@/lib/gestion/services/menu/getMenu'
import { traiter } from './reponse'

export async function toggleDishState(id, activated, _session) {
	return traiter(await basculerPlat(id, activated), 'Plat modifié avec succès', { position: 'top-left' })
}

export async function toggleAllergensState(id, name_property, activated, _session) {
	return traiter(await majPlat(id, { [name_property]: activated }), 'Allergène modifié avec succès')
}

export async function toggleIngredientState(id, activated, session, menuId, setStore) {
	traiter(await basculerIngredient(id, activated), 'Ingrédient modifié avec succès')
	const newMenu = await getMenu(menuId, session)
	setStore(newMenu)
}

export async function toggleMenuState(id, activated, _session) {
	return traiter(await basculerCarte(id, activated), 'Menu modifié avec succès')
}
