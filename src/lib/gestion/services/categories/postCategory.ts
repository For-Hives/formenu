import { creerCategorieDuTableau } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postCategory(category: Record<string, unknown>, _session?: unknown) {
	return traiter(await creerCategorieDuTableau(category), 'Catégorie ajouté avec succès')
}
