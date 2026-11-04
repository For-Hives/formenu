import { type ToastOptions, toast } from 'react-toastify'
import { ICONE_ERREUR, ICONE_OK } from '@/lib/gestion/icones-toast'
import type { ReponseAction } from '@/lib/gestion/types'

/**
 * Réponse d'une Server Action de l'admin, avec les notifications de l'ancien admin.
 * En cas d'erreur, la promesse est rejetée : l'appelant ne met pas à jour l'écran comme si
 * l'enregistrement avait réussi (l'ancien admin le faisait, l'API renvoyait une erreur en JSON).
 */
export function traiter<T>(reponse: ReponseAction<T>, messageSucces?: string, options: ToastOptions = {}): T {
	if (!reponse?.ok) {
		toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
			type: 'error',
			icon: ICONE_ERREUR,
			toastId: 'toast-alert',
		})
		// Rechargement complet voulu : la session a changé, rien du client précédent ne doit rester.
		if (reponse?.statut === 401) window.location.assign('/admin/connexion')
		throw new Error(reponse?.message || `Erreur ${reponse?.statut ?? ''}`)
	}
	if (messageSucces) {
		toast(messageSucces, {
			type: 'success',
			icon: ICONE_OK,
			toastId: 'toast-alert',
			...options,
		})
	}
	return reponse.data
}
