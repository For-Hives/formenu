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

/**
 * Identifiant d'une notification : un même message ne s'empile pas, mais deux messages différents s'affichent
 * tous les deux. L'ancien admin donnait à toutes l'identifiant `toast-alert` : tant qu'un « Plat modifié avec
 * succès » restait affiché, l'erreur suivante (bascule refusée, image trop lourde) était ignorée sans un mot.
 */
export const idToast = (type: 'success' | 'error', message: string) => `${type}:${message}`
