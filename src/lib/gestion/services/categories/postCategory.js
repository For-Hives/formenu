import { creerCategorie } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postCategory(category, _session) {
	return traiter(await creerCategorie(category), 'Catégorie ajouté avec succès')
}
