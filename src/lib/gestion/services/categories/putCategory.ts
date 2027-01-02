import { majCategorieDuTableau } from '@/lib/gestion/actions'
import { traiter } from '../reponse'

export async function putCategory(id: number | string, category: Record<string, unknown>, _session?: unknown) {
	return traiter(await majCategorieDuTableau(id, category), 'Categorie modifié avec succès')
}
