import { creerPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postDishes(dish, _session) {
	return traiter(await creerPlat(dish), 'Plat ajouté avec succès')
}
