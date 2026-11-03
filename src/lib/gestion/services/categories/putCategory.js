import { majCategorie } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putCategory(id, category, _session) {
	return traiter(await majCategorie(id, category), 'Categorie modifié avec succès')
}
