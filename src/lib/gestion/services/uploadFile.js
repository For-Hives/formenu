import { toast } from 'react-toastify'
import { envoyerImage } from '@/lib/gestion/actions'

export async function uploadFile(session, file) {
	const formData = new FormData()
	formData.append('files', file)

	const reponse = await envoyerImage(formData)
	if (!reponse?.ok) {
		toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
			type: 'error',
			icon: '⛔',
			toastId: 'toast-alert',
		})
	} else {
		toast('Image envoyée avec succès', {
			type: 'success',
			icon: '👌',
			toastId: 'toast-alert',
		})
	}
	return { data: reponse?.ok ? reponse.data : reponse, res: { ok: !!reponse?.ok } }
}
