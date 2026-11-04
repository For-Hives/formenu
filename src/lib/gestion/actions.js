'use server'
/**
 * Server Actions de l'admin des restaurateurs : remplacent les appels HTTP de l'ancien admin vers Strapi
 * (avec le JWT de la session dans le navigateur). Ici, plus aucun jeton côté client : chaque action relit
 * l'utilisateur depuis le cookie HTTP-only, puis appelle l'opération avec ses droits (operations.ts).
 *
 * Réponse : { ok: true, data } ou { ok: false, statut, message } (jamais le détail d'une erreur interne).
 */
import { login as connexionPayload, logout as deconnexionPayload } from '@payloadcms/next/auth'
import config from '@payload-config'
import { headers } from 'next/headers'

import * as ops from './serveur/operations'
import { ipDe, limiteur } from './serveur/limites'
import { utilisateurConnecte } from './serveur/session'
import { payload } from '@/lib/payload'

async function executer(operation) {
	const user = await utilisateurConnecte()
	if (!user) return { ok: false, statut: 401, message: 'Session expirée, reconnectez-vous.' }
	try {
		return { ok: true, data: await operation({ payload: await payload(), user }) }
	} catch (e) {
		if (e instanceof ops.ErreurAdmin) return { ok: false, statut: e.statut, message: e.message }
		const statut = typeof e?.status === 'number' ? e.status : 500
		// Erreurs de Payload : accès refusé, validation (ex. document d'un autre restaurant), introuvable.
		const message = statut === 400 && typeof e?.message === 'string' && e.isPublic ? e.message : null
		return { ok: false, statut, message }
	}
}

/** Fichier d'un FormData (champ `files`, comme l'ancien POST /api/upload) → fichier Payload. */
async function fichierDe(formData, champ = 'files') {
	const f = formData?.get?.(champ)
	// Un champ fichier laissé vide arrive comme un fichier sans nom de 0 octet.
	if (!f || typeof f === 'string' || typeof f.arrayBuffer !== 'function' || !f.size) return null
	return { data: Buffer.from(await f.arrayBuffer()), mimetype: f.type, name: f.name || 'image', size: f.size }
}

// ━━ Session ━━

/** Connexion : email et mot de passe vérifiés par Payload, cookie de session HTTP-only posé par le serveur. */
export async function seConnecter(email, motDePasse) {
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
export const majListePublique = async valeur => executer(ctx => ops.majListePublique(ctx, valeur))

// ━━ Plats ━━
export const creerPlat = async plat => executer(ctx => ops.creerPlat(ctx, plat))
export const majPlat = async (id, plat) => executer(ctx => ops.majPlat(ctx, id, plat))
export const supprimerPlat = async id => executer(ctx => ops.supprimerPlat(ctx, id))
export const basculerPlat = async (id, active) => executer(ctx => ops.basculer(ctx, 'dishes', id, active))

// ━━ Cartes ━━
export const basculerCarte = async (id, active) => executer(ctx => ops.basculer(ctx, 'menus', id, active))
export const lireCarteDetaillee = async id => executer(ctx => ops.carteDetaillee(ctx, id))
export const creerCarte = async carte => executer(ctx => ops.creerCarte(ctx, carte))
export const majCarte = async (id, carte) => executer(ctx => ops.majCarte(ctx, id, carte))
export const supprimerCarte = async id => executer(ctx => ops.supprimerCarte(ctx, id))
export const deplacerCategorie = async (id, sens) => executer(ctx => ops.deplacer(ctx, 'categories', id, sens))
export const deplacerPlat = async (id, sens) => executer(ctx => ops.deplacer(ctx, 'dishes', id, sens))

// ━━ Catégories ━━
export const creerCategorie = async categorie => executer(ctx => ops.creerCategorie(ctx, categorie))
export const majCategorie = async (id, categorie) => executer(ctx => ops.majCategorie(ctx, id, categorie))
export const supprimerCategorie = async id => executer(ctx => ops.supprimerCategorie(ctx, id))

// ━━ Ingrédients ━━
export const creerIngredient = async ingredient => executer(ctx => ops.creerIngredient(ctx, ingredient))
export const majIngredient = async (id, ingredient) => executer(ctx => ops.majIngredient(ctx, id, ingredient))
export const supprimerIngredient = async id => executer(ctx => ops.supprimerIngredient(ctx, id))
export const basculerIngredient = async (id, active) => executer(ctx => ops.basculer(ctx, 'ingredients', id, active))

// ━━ Images ━━
export async function envoyerImage(formData) {
	const fichier = await fichierDe(formData)
	if (!fichier) return { ok: false, statut: 400, message: 'Aucun fichier.' }
	return executer(ctx => ops.envoyerImage(ctx, fichier))
}

// ━━ Compte ━━
export const changerMotDePasse = async donnees => executer(ctx => ops.changerMotDePasse(ctx, donnees ?? {}))

export async function majProfil(formData) {
	const champs = {}
	for (const cle of ['lastname', 'firstname', 'email', 'phone']) {
		const v = formData?.get?.(cle)
		if (typeof v === 'string') champs[cle] = v
	}
	const photo = await fichierDe(formData, 'photo')
	return executer(ctx => ops.majProfil(ctx, champs, photo))
}
