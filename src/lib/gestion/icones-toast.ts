/*
 * Icônes des notifications de l'ancien admin. react-toastify 11 n'affiche pas une icône donnée en
 * texte (son type ne l'accepte plus) : c'est l'icône par défaut du type (succès, erreur…) qui
 * s'affiche, comme aujourd'hui. Les valeurs sont gardées telles quelles, pour ne rien changer au rendu.
 */
import type { ToastIcon } from 'react-toastify'

const icone = (texte: string) => texte as unknown as ToastIcon

export const ICONE_OK = icone('👌')
export const ICONE_ERREUR = icone('⛔')
export const ICONE_ATTENTION = icone('⚠️')
export const ICONE_SALUT = icone('👋')
