import { supprimerCategorie } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteCategory(id: number | string, _session?: unknown) {
	return traiter(await supprimerCategorie(id), 'Category supprimé avec succès')
}
