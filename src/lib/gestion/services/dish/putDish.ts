import { majPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putDishes(id: number | string, dish: Record<string, unknown>, _session?: unknown) {
	return traiter(await majPlat(id, dish), 'Plat modifié avec succès')
}
