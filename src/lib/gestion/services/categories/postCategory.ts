import { creerCategorie } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postCategory(category: Record<string, unknown>, _session?: unknown) {
	return traiter(await creerCategorie(category), 'Catégorie ajouté avec succès')
}
