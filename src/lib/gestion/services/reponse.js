import { toast } from 'react-toastify'

/**
 * Réponse d'une Server Action de l'admin, avec les notifications de l'ancien admin.
 * En cas d'erreur, la promesse est rejetée : l'appelant ne met pas à jour l'écran comme si
 * l'enregistrement avait réussi (l'ancien admin le faisait, l'API renvoyait une erreur en JSON).
 */
export function traiter(reponse, messageSucces, options = {}) {
	if (!reponse?.ok) {
		toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
			type: 'error',
			icon: '⛔',
			toastId: 'toast-alert',
		})
		// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- rechargement complet voulu : la session a changé, rien du client précédent ne doit rester
		if (reponse?.statut === 401) window.location.assign('/admin/connexion')
		throw new Error(reponse?.message || 'Erreur ' + (reponse?.statut ?? ''))
	}
	if (messageSucces) {
		toast(messageSucces, {
			type: 'success',
			icon: '👌',
			toastId: 'toast-alert',
			...options,
		})
	}
	return reponse.data
}
