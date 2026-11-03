import { lireCarteDetaillee } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function getMenu(id, _session) {
	return traiter(await lireCarteDetaillee(id))
}
