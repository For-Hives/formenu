import { changerMotDePasse } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function changePassword(_session: unknown, data: Record<string, unknown>) {
	return traiter(await changerMotDePasse(data), 'Mot de passe modifié avec succès')
}
