import { majPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putDishes(id, dish, _session) {
	return traiter(await majPlat(id, dish), 'Plat modifié avec succès')
}
