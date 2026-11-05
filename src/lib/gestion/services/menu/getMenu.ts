import { lireCarteDetaillee } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function getMenu(id: number | string, _session?: unknown) {
	return traiter(await lireCarteDetaillee(id))
}
