import { supprimerCategorie } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteCategory(id, _session) {
	return traiter(await supprimerCategorie(id), 'Category supprimé avec succès')
}
