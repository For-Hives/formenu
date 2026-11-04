import { toast } from 'react-toastify'
import { envoyerImage } from '@/lib/gestion/actions'
import type { MediaStrapi, ReponseAction } from '@/lib/gestion/types'

/** Médias envoyés si res.ok, sinon la réponse en erreur de la Server Action. */
export type ResultatEnvoi =
	| { data: MediaStrapi[]; res: { ok: true } }
	| { data: Exclude<ReponseAction<MediaStrapi[]>, { ok: true }>; res: { ok: false } }

import { ICONE_ERREUR, ICONE_OK } from '@/lib/gestion/icones-toast'

export async function uploadFile(_session: unknown, file: File): Promise<ResultatEnvoi> {
	const formData = new FormData()
	formData.append('files', file)

	const reponse = await envoyerImage(formData)
	if (!reponse?.ok) {
		toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
			type: 'error',
			icon: ICONE_ERREUR,
			toastId: 'toast-alert',
		})
	} else {
		toast('Image envoyée avec succès', {
			type: 'success',
			icon: ICONE_OK,
			toastId: 'toast-alert',
		})
	}
	return { data: reponse?.ok ? reponse.data : reponse, res: { ok: !!reponse?.ok } } as ResultatEnvoi
}
