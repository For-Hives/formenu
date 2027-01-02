import { supprimerCategorieDuTableau } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteCategory(id: number | string, _session?: unknown) {
	return traiter(await supprimerCategorieDuTableau(id), 'Category supprimé avec succès')
}
