import { MESSAGE_FORMAT, MESSAGE_ILLISIBLE } from '../../regles-images'

/** Erreur levée par Payload (accès refusé, validation, introuvable). */
type ErreurPayload =
	| {
			name?: unknown
			status?: unknown
			message?: unknown
			isPublic?: unknown
			data?: { errors?: unknown }
	  }
	| null
	| undefined

/** Champs refusés par une ValidationError de Payload. */
function champsInvalides(err: ErreurPayload): string[] {
	const erreurs = err?.data?.errors
	if (!Array.isArray(erreurs)) return []
	return erreurs
		.map(e => (e && typeof e === 'object' && typeof (e as { path?: unknown }).path === 'string' ? e.path : null))
		.filter((p): p is string => p !== null)
}

/**
 * Erreur de Payload → statut et message montrés au restaurateur (jamais le détail d'une erreur interne).
 * Les ValidationError de Payload sont en anglais (« The following field is invalid: file ») : un fichier refusé
 * (contenu qui n'est pas une image, malgré son type déclaré) devient le message des formats acceptés, une image
 * illisible (FileUploadError) un message en français.
 */
export function reponseErreurPayload(e: unknown): { statut: number; message: string | null } {
	const err = e as ErreurPayload
	const statut = typeof err?.status === 'number' ? err.status : 500
	if (err?.name === 'ValidationError') {
		const champs = champsInvalides(err)
		if (champs.includes('file')) return { statut: 400, message: MESSAGE_FORMAT }
		return { statut: 400, message: 'Certaines valeurs sont invalides, vérifiez le formulaire.' }
	}
	// Fichier qui se dit image mais que sharp ne sait pas lire (PNG tronqué…) : message anglais de Payload
	// (« There was a problem while uploading the file. »).
	if (err?.name === 'FileUploadError' || err?.name === 'FileRetrievalError')
		return { statut: 400, message: MESSAGE_ILLISIBLE }
	// Autres erreurs publiques de Payload (APIError des collections, déjà en français) : leur message est gardé.
	const message = statut === 400 && typeof err?.message === 'string' && err.isPublic ? err.message : null
	return { statut, message }
}
