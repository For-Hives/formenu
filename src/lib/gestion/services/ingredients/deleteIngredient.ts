import { supprimerIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteIngredient(id: number | string, _session?: unknown) {
	return traiter(await supprimerIngredient(id), 'Ingredient supprimé avec succès')
}
