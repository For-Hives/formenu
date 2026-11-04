import { toast } from 'react-toastify'
import { envoyerImage } from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK, idToast } from '@/lib/gestion/icones-toast'
import { preparerImage } from '@/lib/gestion/images'
import type { MediaStrapi, ReponseAction } from '@/lib/gestion/types'
import { TAILLE_MAX_IMAGE, tailleLisible } from '@/lib/regles-images'

/** Médias envoyés si res.ok, sinon la réponse en erreur de la Server Action. */
export type ResultatEnvoi =
	| { data: MediaStrapi[]; res: { ok: true } }
	| { data: Exclude<ReponseAction<MediaStrapi[]>, { ok: true }>; res: { ok: false } }

/** L'action n'a pas répondu : corps refusé par Next (trop lourd) ou réseau coupé. */
export const MESSAGE_ENVOI_IMPOSSIBLE = `L'image n'a pas pu être envoyée (connexion coupée, ou fichier de plus de ${tailleLisible(TAILLE_MAX_IMAGE)}). Réessayez.`

function erreur(message: string): ResultatEnvoi {
	toast(message, { type: 'error', icon: ICONE_ERREUR, toastId: idToast('error', message) })
	return { data: { ok: false, statut: 400, message }, res: { ok: false } }
}

/**
 * Envoie une image du restaurant (plat, carte, logo) : vérifiée et réduite dans le navigateur, puis créée
 * par la Server Action. Chaque échec est notifié en français ; rien ne lève. `messageSucces` : quand l'image
 * n'est rattachée qu'à un enregistrement ultérieur (modale d'un plat), le dire plutôt que « succès ».
 */
export async function uploadFile(
	_session: unknown,
	file: File,
	messageSucces = 'Image envoyée avec succès'
): Promise<ResultatEnvoi> {
	const preparee = await preparerImage(file)
	if (!preparee.ok) return erreur(preparee.message)

	const formData = new FormData()
	formData.append('files', preparee.fichier)

	let reponse: ReponseAction<MediaStrapi[]>
	try {
		reponse = await envoyerImage(formData)
	} catch {
		return erreur(MESSAGE_ENVOI_IMPOSSIBLE)
	}
	if (!reponse?.ok) return erreur(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard')
	toast(messageSucces, { type: 'success', icon: ICONE_OK, toastId: idToast('success', 'image') })
	return { data: reponse.data, res: { ok: true } }
}
