import { creerIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postIngredient(ingredient, _session) {
	return traiter(await creerIngredient(ingredient), 'Ingrédient ajouté avec succès')
}
