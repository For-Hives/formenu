import { changerMotDePasse } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function changePassword(session, data) {
	return traiter(await changerMotDePasse(data), 'Mot de passe modifié avec succès')
}
