/**
 * Images choisies dans l'admin, préparées DANS LE NAVIGATEUR avant l'envoi : format vérifié (message clair
 * avant tout envoi), et photo lourde réduite (2000 px de côté au plus, WEBP ou JPEG) pour qu'une photo de
 * téléphone passe sans attendre. Le serveur revérifie tout (hooks de Media et d'Avatars).
 */
import { erreurImage, FORMATS_IMAGE, MESSAGE_FORMAT } from '@/lib/regles-images'

/** Au-delà, la photo est réduite avant l'envoi. */
export const TAILLE_A_REDUIRE = 1024 * 1024
export const COTE_MAX = 2000

export type ImagePreparee = { ok: true; fichier: File } | { ok: false; message: string }

function versBlob(canvas: HTMLCanvasElement, type: string, qualite: number): Promise<Blob | null> {
	return new Promise(resolve => canvas.toBlob(resolve, type, qualite))
}

/** Réduit l'image ; null si le navigateur ne sait pas la décoder ou l'encoder. */
async function reduire(fichier: File): Promise<File | null> {
	if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return null
	let image: ImageBitmap
	try {
		image = await createImageBitmap(fichier)
	} catch {
		return null
	}
	const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height))
	const canvas = document.createElement('canvas')
	canvas.width = Math.max(1, Math.round(image.width * echelle))
	canvas.height = Math.max(1, Math.round(image.height * echelle))
	const ctx = canvas.getContext('2d')
	if (!ctx) return null
	ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
	image.close?.()
	// WEBP garde la transparence ; un navigateur qui ne l'encode pas rend du PNG : on passe alors au JPEG,
	// sauf pour un PNG (logo transparent), qui reste en PNG.
	let blob = await versBlob(canvas, 'image/webp', 0.85)
	if (blob?.type !== 'image/webp') {
		blob = await versBlob(canvas, fichier.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85)
	}
	if (!blob || !FORMATS_IMAGE.includes(blob.type)) return null
	const extension = blob.type.split('/')[1].replace('jpeg', 'jpg')
	const nom = `${fichier.name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`
	return new File([blob], nom, { type: blob.type, lastModified: Date.now() })
}

export async function preparerImage(fichier: File): Promise<ImagePreparee> {
	if (!FORMATS_IMAGE.includes(fichier.type)) return { ok: false, message: MESSAGE_FORMAT }
	if (fichier.size <= TAILLE_A_REDUIRE) return { ok: true, fichier }
	const reduite = await reduire(fichier)
	const choisie = reduite && reduite.size < fichier.size ? reduite : fichier
	const erreur = erreurImage(choisie)
	// Message sur la taille d'origine : c'est celle que le restaurateur voit dans ses fichiers.
	return erreur ? { ok: false, message: erreurImage(fichier) ?? erreur } : { ok: true, fichier: choisie }
}
