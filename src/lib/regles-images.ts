/**
 * Images envoyées par un restaurateur (photos de plat, logo, photo de profil) : mêmes règles dans le
 * navigateur (message avant l'envoi, réduction des photos trop lourdes) et sur le serveur (hooks de Media et
 * d'Avatars, qui seuls font foi). Le SVG, qui peut porter du script, est réservé au super-admin.
 */

/** 5 Mo : une photo de téléphone passe (1 Mo refusait la plupart d'entre elles). */
export const TAILLE_MAX_IMAGE = 5 * 1024 * 1024

export const FORMATS_IMAGE = ['image/png', 'image/jpeg', 'image/webp']

/** Attribut `accept` des champs fichier. */
export const ACCEPT_IMAGE = FORMATS_IMAGE.join(',')

export const TEXTE_FORMATS = 'PNG, JPG ou WEBP'

/** « 5 Mo », « 12,3 Mo », « 850 Ko ». */
export function tailleLisible(octets: number): string {
	if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} Ko`
	const mo = octets / (1024 * 1024)
	return `${(Math.round(mo * 10) / 10).toString().replace('.', ',').replace(/,0$/, '')} Mo`
}

export const MESSAGE_FORMAT = `Format non accepté : envoyez une image ${TEXTE_FORMATS}.`
export const MESSAGE_ILLISIBLE = `Image illisible (fichier abîmé ou incomplet) : envoyez une autre image ${TEXTE_FORMATS}.`
export const MESSAGE_TAILLE = `Image trop lourde : ${tailleLisible(TAILLE_MAX_IMAGE)} au maximum.`

/** Le fichier respecte-t-il les règles ? null si oui, sinon le message à afficher. */
export function erreurImage(fichier: { type?: string | null; size?: number | null }): string | null {
	if (!fichier.type || !FORMATS_IMAGE.includes(fichier.type)) return MESSAGE_FORMAT
	if ((fichier.size ?? 0) > TAILLE_MAX_IMAGE)
		return `Image trop lourde (${tailleLisible(fichier.size ?? 0)}) : ${tailleLisible(TAILLE_MAX_IMAGE)} au maximum.`
	return null
}
