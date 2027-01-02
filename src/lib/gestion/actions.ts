'use server'
import config from '@payload-config'
/**
 * Server Actions de l'admin des restaurateurs : remplacent les appels HTTP de l'ancien admin vers Strapi
 * (avec le JWT de la session dans le navigateur). Ici, plus aucun jeton côté client : chaque action relit
 * l'utilisateur depuis le cookie HTTP-only, puis appelle l'opération avec ses droits (operations.ts).
 *
 * Réponse : { ok: true, data } ou { ok: false, statut, message } (jamais le détail d'une erreur interne).
 */
import { login as connexionPayload, logout as deconnexionPayload } from '@payloadcms/next/auth'
import { refresh, revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { payload } from '@/lib/payload'
import { reponseErreurPayload } from './serveur/erreurs'
import { ipDe, limiteur } from './serveur/limites'
import * as ops from './serveur/operations'
import { utilisateurConnecte } from './serveur/session'
import { carteAMontrer } from './tutoriel/chemins'
import type { ReponseAction } from './types'

/** Données envoyées par un formulaire de l'admin (format de l'ancienne API) : relues en liste blanche par operations.ts. */
type Donnees = Record<string, unknown>
/** Identifiant envoyé par le navigateur, vérifié par operations.ts. */
type Id = number | string
async function executer<T>(operation: (ctx: ops.Ctx) => Promise<T>): Promise<ReponseAction<T>> {
	const user = await utilisateurConnecte()
	if (!user) return { ok: false, statut: 401, message: 'Session expirée, reconnectez-vous.' }
	try {
		return { ok: true, data: await operation({ payload: await payload(), user }) }
	} catch (e) {
		if (e instanceof ops.ErreurAdmin) return { ok: false, statut: e.statut, message: e.message }
		// Erreurs de Payload : accès refusé, validation (ex. fichier qui n'est pas une image), introuvable.
		const { statut, message } = reponseErreurPayload(e)
		return { ok: false, statut, message }
	}
}

/** Fichier d'un FormData (champ `files`, comme l'ancien POST /api/upload) → fichier Payload. */
async function fichierDe(formData: FormData | null | undefined, champ = 'files'): Promise<ops.Fichier | null> {
	const f = formData?.get?.(champ)
	// Un champ fichier laissé vide arrive comme un fichier sans nom de 0 octet.
	if (!f || typeof f === 'string' || typeof f.arrayBuffer !== 'function' || !f.size) return null
	return { data: Buffer.from(await f.arrayBuffer()), mimetype: f.type, name: f.name || 'image', size: f.size }
}

// ━━ Session ━━

/** Connexion : email et mot de passe vérifiés par Payload, cookie de session HTTP-only posé par le serveur. */
export async function seConnecter(email: unknown, motDePasse: unknown): Promise<{ ok: boolean }> {
	if (typeof email !== 'string' || typeof motDePasse !== 'string' || email.length > 320 || motDePasse.length > 200) {
		return { ok: false }
	}
	// Au plus 10 essais par minute depuis une même adresse IP (en plus du verrouillage de compte de Payload).
	if (!limiteur.tenter('connexion', ipDe(await headers()))) return { ok: false }
	try {
		const res = await connexionPayload({
			collection: 'users',
			config,
			email: email.trim().toLowerCase(),
			password: motDePasse,
		})
		return { ok: Boolean(res?.user) }
	} catch {
		// Même réponse pour un compte inconnu, un mauvais mot de passe, un email non vérifié ou un compte verrouillé.
		return { ok: false }
	}
}

/** Déconnexion : la session est révoquée côté serveur (useSessions) et le cookie effacé. */
export async function seDeconnecter() {
	try {
		await deconnexionPayload({ config, allSessions: false })
	} catch {
		// Session déjà expirée : rien à révoquer.
	}
	return { ok: true }
}

// ━━ Mon restaurant ━━
export const majListePublique = async (valeur: unknown) => executer(ctx => ops.majListePublique(ctx, valeur))

/** Logo du restaurant : champ fichier `logo` ; `retirer=1` sans fichier l'enlève. Navigation revalidée. */
export async function majLogo(formData: FormData) {
	const fichier = await fichierDe(formData, 'logo')
	if (!fichier && formData?.get?.('retirer') !== '1') {
		return { ok: false, statut: 400, message: 'Aucun fichier.' } as const
	}
	const reponse = await executer(ctx => ops.majLogoRestaurant(ctx, fichier))
	// Toutes les pages de l'admin affichent le logo dans leur navigation.
	if (reponse.ok) revalidatePath('/admin', 'layout')
	return reponse
}

// ━━ Plats ━━
export const creerPlat = async (plat: Donnees) => executer(ctx => ops.creerPlat(ctx, plat))
export const majPlat = async (id: Id, plat: Donnees) => executer(ctx => ops.majPlat(ctx, id, plat))
export const supprimerPlat = async (id: Id) => executer(ctx => ops.supprimerPlat(ctx, id))
export const basculerPlat = async (id: Id, active: boolean) => executer(ctx => ops.basculer(ctx, 'dishes', id, active))

// ━━ Cartes ━━
export const basculerCarte = async (id: Id, active: boolean) => executer(ctx => ops.basculer(ctx, 'menus', id, active))
export const lireCarteDetaillee = async (id: Id) => executer(ctx => ops.carteDetaillee(ctx, id))
/** Tutoriel : la carte que montrent les étapes sur une carte (la première de « Mes cartes »), ou null. */
export const carteDuTutoriel = async () => executer(async ctx => carteAMontrer(await ops.cartesDuRestaurant(ctx)))
export const creerCarte = async (carte: Donnees) => executer(ctx => ops.creerCarte(ctx, carte))
export const majCarte = async (id: Id, carte: Donnees) => executer(ctx => ops.majCarte(ctx, id, carte))
export const supprimerCarte = async (id: Id) => executer(ctx => ops.supprimerCarte(ctx, id))
export const deplacerCategorie = async (id: Id, sens: 'haut' | 'bas') =>
	executer(ctx => ops.deplacer(ctx, 'categories', id, sens))
export const deplacerPlat = async (id: Id, sens: 'haut' | 'bas') =>
	executer(ctx => ops.deplacer(ctx, 'dishes', id, sens))
/** Glisser-déposer de l'écran de réglages : ordre des sections (parent null) ou des sous-sections d'une section. */
export const ordonnerCategories = async (menu: Id, parent: Id | null, ids: Id[], depart: Id[]) =>
	executer(ctx => ops.ordonnerCategories(ctx, menu, parent, ids, depart))
export const deplacerSousCategorie = async (menu: Id, id: Id, parent: Id, position: number) =>
	executer(ctx => ops.deplacerSousCategorie(ctx, menu, id, parent, position))
export const ordonnerPlats = async (menu: Id, categorie: Id, ids: Id[], depart: Id[]) =>
	executer(ctx => ops.ordonnerPlats(ctx, menu, categorie, ids, depart))
export const rangerPlat = async (menu: Id, plat: Id, categorie: Id, position: number) =>
	executer(ctx => ops.rangerPlat(ctx, menu, plat, categorie, position))
/** Ajout à l'endroit voulu : section (parent null) ou sous-section, et plat, à la position donnée. */
export const creerCategorieA = async (menu: Id, parent: Id | null, nom: string, position: number) =>
	executer(ctx => ops.creerCategorieA(ctx, menu, parent, nom, position))
export const creerPlatA = async (menu: Id, categorie: Id, plat: Donnees, position: number) =>
	executer(ctx => ops.creerPlatA(ctx, menu, categorie, plat, position))

// ━━ Catégories ━━
export const creerCategorie = async (categorie: Donnees) => executer(ctx => ops.creerCategorie(ctx, categorie))
export const majCategorie = async (id: Id, categorie: Donnees) => executer(ctx => ops.majCategorie(ctx, id, categorie))
export const supprimerCategorie = async (id: Id) => executer(ctx => ops.supprimerCategorie(ctx, id))

/**
 * Tableau des catégories : la réponse rapporte aussi la page relue. Enregistrer ou supprimer une catégorie renumérote
 * ses voisines et déplace des plats, et rouvrir une catégorie doit montrer ce qui vient d'être enregistré.
 */
async function puisRelirePage<T>(operation: Promise<ReponseAction<T>>): Promise<ReponseAction<T>> {
	const reponse = await operation
	if (reponse.ok) refresh()
	return reponse
}
export const creerCategorieDuTableau = async (categorie: Donnees) => puisRelirePage(creerCategorie(categorie))
export const majCategorieDuTableau = async (id: Id, categorie: Donnees) => puisRelirePage(majCategorie(id, categorie))
export const supprimerCategorieDuTableau = async (id: Id) => puisRelirePage(supprimerCategorie(id))

// ━━ Ingrédients ━━
export const creerIngredient = async (ingredient: Donnees) => executer(ctx => ops.creerIngredient(ctx, ingredient))
export const majIngredient = async (id: Id, ingredient: Donnees) =>
	executer(ctx => ops.majIngredient(ctx, id, ingredient))
export const supprimerIngredient = async (id: Id) => executer(ctx => ops.supprimerIngredient(ctx, id))
export const basculerIngredient = async (id: Id, active: boolean) =>
	executer(ctx => ops.basculer(ctx, 'ingredients', id, active))

// ━━ Images ━━
export async function envoyerImage(formData: FormData) {
	const fichier = await fichierDe(formData)
	if (!fichier) return { ok: false, statut: 400, message: 'Aucun fichier.' } as const
	return executer(ctx => ops.envoyerImage(ctx, fichier))
}

// ━━ Compte ━━
export const changerMotDePasse = async (donnees: Donnees | null | undefined) =>
	executer(ctx => ops.changerMotDePasse(ctx, donnees ?? {}))

export async function majProfil(formData: FormData) {
	const champs: Record<string, string> = {}
	for (const cle of ['lastname', 'firstname', 'email', 'phone', 'currentPassword']) {
		const v = formData?.get?.(cle)
		if (typeof v === 'string') champs[cle] = v
	}
	const photo = await fichierDe(formData, 'photo')
	// Mot de passe actuel (exigé pour une nouvelle adresse) : essais limités par compte, avec la règle de la
	// connexion (en plus du verrouillage de Payload après 5 essais faux). Compté seulement quand il est vérifié.
	return executer(ctx =>
		ops.majProfil(ctx, champs, photo, () => limiteur.tenter('connexion', `profil-compte:${ctx.user.id}`))
	)
}

/** Changement d'email en attente de confirmation : nouveau lien envoyé à la nouvelle adresse (limité). */
export const renvoyerEmailConfirmation = async () => executer(ctx => ops.renvoyerConfirmationEmail(ctx))
/** Changement d'email en attente de confirmation : abandonné, l'adresse actuelle reste. */
export const annulerChangementEmail = async () => executer(ctx => ops.annulerConfirmationEmail(ctx))
