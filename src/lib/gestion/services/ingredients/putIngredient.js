import { majIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putIngredient(id, ingredient, _session) {
	return traiter(await majIngredient(id, ingredient), 'Ingredient modifié avec succès')
}
