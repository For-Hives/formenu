import { type ToastOptions, toast } from 'react-toastify'
import { ICONE_ERREUR, ICONE_OK, idToast } from '@/lib/gestion/icones-toast'
import type { ReponseAction } from '@/lib/gestion/types'

/**
 * Réponse d'une Server Action de l'admin, avec les notifications de l'ancien admin.
 * En cas d'erreur, la promesse est rejetée : l'appelant ne met pas à jour l'écran comme si
 * l'enregistrement avait réussi (l'ancien admin le faisait, l'API renvoyait une erreur en JSON).
 */
export function traiter<T>(reponse: ReponseAction<T>, messageSucces?: string, options: ToastOptions = {}): T {
	if (!reponse?.ok) {
		const message = reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard'
		toast(message, { type: 'error', icon: ICONE_ERREUR, toastId: idToast('error', message) })
		// Rechargement complet voulu : la session a changé, rien du client précédent ne doit rester.
		if (reponse?.statut === 401) window.location.assign('/admin/connexion')
		throw new Error(reponse?.message || `Erreur ${reponse?.statut ?? ''}`)
	}
	if (messageSucces) {
		toast(messageSucces, { type: 'success', icon: ICONE_OK, toastId: idToast('success', messageSucces), ...options })
	}
	return reponse.data
}

/** Message quand la Server Action n'a pas répondu (réseau coupé, serveur arrêté, corps refusé). */
export const MESSAGE_SANS_REPONSE = 'Le serveur ne répond pas : vérifiez votre connexion puis réessayez.'

/**
 * Appelle une Server Action puis `traiter`. Une action qui lève (réseau, serveur) est notifiée elle aussi :
 * sans cela, l'erreur restait dans la console et l'écran ne disait rien.
 */
export async function appeler<T>(
	action: () => Promise<ReponseAction<T>>,
	messageSucces?: string,
	options: ToastOptions = {}
): Promise<T> {
	let reponse: ReponseAction<T>
	try {
		reponse = await action()
	} catch (e) {
		toast(MESSAGE_SANS_REPONSE, { type: 'error', icon: ICONE_ERREUR, toastId: idToast('error', MESSAGE_SANS_REPONSE) })
		throw e
	}
	return traiter(reponse, messageSucces, options)
}
