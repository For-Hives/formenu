import { createStore } from 'zustand/vanilla'
import { chapitres } from './chapitres'

/**
 * État du tutoriel de l'admin, gardé par navigateur et par compte :
 * - progression (chapitres terminés, invitation fermée) dans localStorage, pour toujours ;
 * - visite en cours (chapitre, étape, carte montrée) dans sessionStorage : elle reprend après un rechargement
 *   de l'onglet, mais ne revient pas d'elle-même des jours plus tard dans un nouvel onglet.
 * Chaque lecture et écriture est protégée (navigation privée, stockage bloqué) : sans stockage, le tutoriel
 * marche quand même, il oublie seulement la progression.
 */
export type Visite = {
	chapitre: string
	etape: number
	/** Lancée par « Voir le tutoriel » : enchaîne les chapitres pas encore terminés. */
	parcours: boolean
	/** Carte montrée par les étapes `:carte` (undefined : pas encore cherchée ; null : le restaurant n'en a pas). */
	carte?: number | null
	/**
	 * La page de l'étape a été atteinte. Si le chemin en change ensuite sans que la visite l'ait demandé (bouton
	 * Retour, adresse tapée, lien suivi), c'est l'utilisateur qui est parti : la visite s'arrête au lieu de le
	 * ramener de force. Gardé avec la visite car le cadre de l'admin est remonté à chaque page.
	 */
	atteinte?: boolean
}

export type EtatTutoriel = {
	/** Compte connecté (clé du stockage) ; null tant que le cadre de l'admin ne l'a pas donné. */
	compte: string | null
	termines: string[]
	invitationFermee: boolean
	visite: Visite | null
	/** Dernier chapitre terminé (mis en avant sur la page du tutoriel). */
	dernierTermine: string | null
	/** Moment où la visite s'est fermée : la page affichée ensuite rend le focus au contenu (pas gardé). */
	fermeeA: number | null
}

const VERSION = 'v1'
const cleProgression = (compte: string) => `formenu:tutoriel:${VERSION}:${compte}`
const cleVisite = (compte: string) => `formenu:tutoriel:${VERSION}:visite:${compte}`

export const storeTutoriel = createStore<EtatTutoriel>(() => ({
	compte: null,
	termines: [],
	invitationFermee: false,
	visite: null,
	dernierTermine: null,
	fermeeA: null,
}))

function lire(stockage: () => Storage, cle: string): unknown {
	try {
		const brut = stockage().getItem(cle)
		return brut ? JSON.parse(brut) : null
	} catch {
		return null
	}
}

function ecrire(stockage: () => Storage, cle: string, valeur: unknown) {
	try {
		if (valeur === null) stockage().removeItem(cle)
		else stockage().setItem(cle, JSON.stringify(valeur))
	} catch {
		// Stockage plein ou bloqué : la progression n'est simplement pas gardée.
	}
}

const local = () => window.localStorage
const session = () => window.sessionStorage
const idsChapitres = new Set(chapitres.map(c => c.id))

/** Visite relue du stockage, gardée seulement si elle désigne encore un chapitre et une étape qui existent. */
function visiteValide(v: unknown): Visite | null {
	if (!v || typeof v !== 'object') return null
	const { chapitre, etape, parcours, carte, atteinte } = v as Record<string, unknown>
	const ch = chapitres.find(c => c.id === chapitre)
	if (!ch || typeof etape !== 'number' || !Number.isInteger(etape) || etape < 0 || etape >= ch.etapes.length)
		return null
	return {
		chapitre: ch.id,
		etape,
		parcours: parcours === true,
		carte: typeof carte === 'number' || carte === null ? carte : undefined,
		atteinte: atteinte === true,
	}
}

/** Appelé par le cadre de l'admin avec le compte connecté : relit la progression de ce compte. */
export function chargerTutoriel(compte: string) {
	if (storeTutoriel.getState().compte === compte) return
	const progression = lire(local, cleProgression(compte)) as {
		termines?: unknown
		invitationFermee?: unknown
	} | null
	const termines = Array.isArray(progression?.termines)
		? progression.termines.filter((id): id is string => typeof id === 'string' && idsChapitres.has(id))
		: []
	storeTutoriel.setState({
		compte,
		termines,
		invitationFermee: progression?.invitationFermee === true,
		visite: visiteValide(lire(session, cleVisite(compte))),
		dernierTermine: null,
	})
}

function maj(partiel: Partial<EtatTutoriel>) {
	const ouverte = !!storeTutoriel.getState().visite
	if ('visite' in partiel && ouverte && !partiel.visite) partiel = { ...partiel, fermeeA: Date.now() }
	storeTutoriel.setState(partiel)
	const { compte, termines, invitationFermee, visite } = storeTutoriel.getState()
	if (!compte) return
	if ('termines' in partiel || 'invitationFermee' in partiel) {
		ecrire(local, cleProgression(compte), { termines, invitationFermee })
	}
	if ('visite' in partiel) ecrire(session, cleVisite(compte), visite)
}

export const chapitre = (id: string) => chapitres.find(c => c.id === id) ?? null

/** Premier chapitre pas encore terminé (dans l'ordre du tutoriel), sinon null. */
export function prochainChapitre(termines: string[], apres?: string): string | null {
	const debut = apres ? chapitres.findIndex(c => c.id === apres) + 1 : 0
	return chapitres.slice(debut).find(c => !termines.includes(c.id))?.id ?? null
}

/** Lance un chapitre seul (bouton du chapitre), depuis sa première étape. */
export function lancerChapitre(id: string) {
	if (!chapitre(id)) return
	maj({ visite: { chapitre: id, etape: 0, parcours: false }, invitationFermee: true })
}

/** « Voir le tutoriel » : le premier chapitre pas encore terminé, puis les suivants (tout depuis le début s'ils le sont tous). */
export function lancerParcours() {
	const { termines } = storeTutoriel.getState()
	const id = prochainChapitre(termines) ?? chapitres[0].id
	maj({ visite: { chapitre: id, etape: 0, parcours: true }, invitationFermee: true })
}

export function allerAEtape(etape: number) {
	const { visite } = storeTutoriel.getState()
	if (!visite) return
	const ch = chapitre(visite.chapitre)
	if (!ch || etape < 0 || etape >= ch.etapes.length) return
	maj({ visite: { ...visite, etape, atteinte: false } })
}

/** La page de l'étape affichée est atteinte (voir `Visite.atteinte`). */
export function marquerAtteinte() {
	const { visite } = storeTutoriel.getState()
	if (visite && !visite.atteinte) maj({ visite: { ...visite, atteinte: true } })
}

export function retenirCarte(carte: number | null) {
	const { visite } = storeTutoriel.getState()
	if (visite) maj({ visite: { ...visite, carte } })
}

export function fermerVisite() {
	maj({ visite: null })
}

/**
 * Fin du chapitre affiché : il est marqué terminé (sauf `marquer: false`, chapitre vu en partie faute de carte).
 * En parcours, la visite passe au chapitre suivant pas encore terminé, toujours en avant (« Voir le tutoriel »
 * part du premier chapitre à faire) ; sinon elle s'arrête. Rend l'id du chapitre suivant (ou null).
 */
export function terminerChapitre({ marquer = true }: { marquer?: boolean } = {}): string | null {
	const { visite, termines } = storeTutoriel.getState()
	if (!visite) return null
	const nouveaux = !marquer || termines.includes(visite.chapitre) ? termines : [...termines, visite.chapitre]
	const suivant = visite.parcours ? prochainChapitre(nouveaux, visite.chapitre) : null
	maj({
		termines: nouveaux,
		dernierTermine: marquer ? visite.chapitre : null,
		visite: suivant ? { chapitre: suivant, etape: 0, parcours: true, carte: visite.carte } : null,
	})
	return suivant
}

export function fermerInvitation() {
	maj({ invitationFermee: true })
}

/** « Recommencer à zéro » : plus aucun chapitre terminé (l'invitation reste fermée). */
export function reinitialiserTutoriel() {
	maj({ termines: [], visite: null, dernierTermine: null })
}
