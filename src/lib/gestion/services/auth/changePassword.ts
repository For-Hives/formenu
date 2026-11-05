import { changerMotDePasse } from '@/lib/gestion/actions'
import { appeler } from '../reponse'

/** Une action qui ne répond pas (réseau, serveur arrêté) est notifiée elle aussi : `traiter` seul la laissait muette. */
export async function changePassword(_session: unknown, data: Record<string, unknown>) {
	return appeler(() => changerMotDePasse(data), 'Mot de passe modifié avec succès')
}
