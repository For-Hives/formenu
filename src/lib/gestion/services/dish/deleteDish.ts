import { supprimerPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function deleteDish(id: number | string, _session?: unknown) {
	return traiter(await supprimerPlat(id), 'Plat supprimé avec succès')
}
