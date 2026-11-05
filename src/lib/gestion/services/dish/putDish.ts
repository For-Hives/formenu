import { majPlat } from '@/lib/gestion/actions'
import { appeler } from '../reponse'

/**
 * Enregistre la modale d'un plat. `activated` n'en part jamais : seul l'interrupteur le change. La modale
 * envoyait la valeur lue à son ouverture, et réactivait un plat désactivé entre-temps par son interrupteur.
 */
export async function putDishes(id: number | string, dish: Record<string, unknown>, _session?: unknown) {
	const { activated: _ignore, ...sansActivation } = dish
	return appeler(() => majPlat(id, sansActivation), 'Plat modifié avec succès')
}
