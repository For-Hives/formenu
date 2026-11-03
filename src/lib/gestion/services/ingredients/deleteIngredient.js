import { supprimerIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteIngredient(id, _session) {
	return traiter(await supprimerIngredient(id), 'Ingredient supprimé avec succès')
}
