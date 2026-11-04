import { majIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putIngredient(id: number | string, ingredient: Record<string, unknown>, _session?: unknown) {
	return traiter(await majIngredient(id, ingredient), 'Ingredient modifié avec succès')
}
