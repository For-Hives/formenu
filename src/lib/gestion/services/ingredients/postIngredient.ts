import { creerIngredient } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postIngredient(ingredient: Record<string, unknown>, _session?: unknown) {
	return traiter(await creerIngredient(ingredient), 'Ingrédient ajouté avec succès')
}
