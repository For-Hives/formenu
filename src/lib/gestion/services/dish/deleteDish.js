import { supprimerPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteDish(id, _session) {
	return traiter(await supprimerPlat(id), 'Plat supprimé avec succès')
}
