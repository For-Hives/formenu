import { creerPlat } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function postDishes(dish: Record<string, unknown>, _session?: unknown) {
	return traiter(await creerPlat(dish), 'Plat ajouté avec succès')
}
