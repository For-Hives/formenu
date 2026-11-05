'use server'
/**
 * Server Actions des comptes (lot L8) : inscription, confirmation de l'email, mot de passe oublié,
 * réinitialisation, confirmation d'un changement d'adresse email. Chaque action est limitée en nombre de tentatives par adresse IP (serveur/limites.ts).
 * Les réponses ne disent jamais si un email est déjà inscrit.
 */
import { headers } from 'next/headers'

import { payload } from '@/lib/payload'

import { schemaMotDePasseOublie, schemaReinitialisation } from './regles-compte'
import { confirmerChangementEmail } from './serveur/changement-email'
import { confirmerEmail, demanderReinitialisation, inscrire, reinitialiserMotDePasse } from './serveur/compte'
import { ipDe, limiteur } from './serveur/limites'
import { utilisateurConnecte } from './serveur/session'

/** Réponse d'une action de compte : erreurs des champs du formulaire, ou message à afficher. */
export type ReponseCompte = { ok: boolean; trop?: boolean; message?: string; erreurs?: Record<string, string> }

const TROP: ReponseCompte = { ok: false, trop: true, message: 'Trop de tentatives. Réessayez dans une minute.' }

/** Champs envoyés par un formulaire de compte (vérifiés par les schémas de regles-compte.ts). */
type Donnees = Record<string, unknown> | null | undefined

async function ip() {
	return ipDe(await headers())
}

/** Inscription : { ok: true } (compte créé, ou email déjà inscrit : même réponse), ou les erreurs du formulaire. */
export async function sInscrire(donnees: Donnees): Promise<ReponseCompte> {
	const cle = await ip()
	if (!limiteur.tenter('inscription', cle) || !limiteur.tenter('inscriptionHeure', cle)) return TROP
	// Champ piège invisible : un robot qui le remplit reçoit la réponse d'une inscription réussie.
	if (donnees && typeof donnees === 'object' && donnees.site) return { ok: true }
	const { email, password, restaurant } = donnees && typeof donnees === 'object' ? donnees : {}
	try {
		const r = await inscrire(await payload(), { email, password, restaurant })
		return r.ok ? { ok: true } : { ok: false, erreurs: r.erreurs }
	} catch {
		return { ok: false, message: 'Une erreur est survenue, réessayez plus tard.' }
	}
}

/** Confirmation de l'email (bouton de la page /admin/verification). */
export async function confirmerMonEmail(jeton: unknown): Promise<ReponseCompte> {
	if (!limiteur.tenter('verification', await ip())) return TROP
	return { ok: await confirmerEmail(await payload(), jeton) }
}

/** Mot de passe oublié : toujours la même réponse. */
export async function motDePasseOublie(donnees: Donnees): Promise<ReponseCompte> {
	const cle = await ip()
	if (!limiteur.tenter('motDePasseOublie', cle)) return TROP
	const analyse = schemaMotDePasseOublie.safeParse(donnees)
	if (!analyse.success) return { ok: false, erreurs: { email: analyse.error.issues[0]?.message ?? 'Email invalide' } }
	const email = analyse.data.email.toLowerCase()
	// Pas plus de 3 emails par heure vers la même adresse, quelle que soit l'IP.
	if (limiteur.tenter('motDePasseOublieEmail', email)) await demanderReinitialisation(await payload(), email)
	return { ok: true }
}

/** Nouveau mot de passe (page /admin/reinitialiser, jeton reçu par email). */
export async function reinitialiser(jeton: unknown, donnees: Donnees): Promise<ReponseCompte> {
	if (!limiteur.tenter('reinitialisation', await ip())) return TROP
	const analyse = schemaReinitialisation.safeParse(donnees)
	if (!analyse.success) {
		const erreurs: Record<string, string> = {}
		for (const i of analyse.error.issues) erreurs[String(i.path[0])] ??= i.message
		return { ok: false, erreurs }
	}
	const ok = await reinitialiserMotDePasse(await payload(), jeton, analyse.data.password)
	return ok ? { ok: true } : { ok: false, message: 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.' }
}

/** Réponse de la page /admin/confirmer-email. */
export type ReponseChangementEmail = {
	statut: 'confirmee' | 'expiree' | 'invalide' | 'prise' | 'trop'
	email?: string
	/** Le navigateur qui confirme est connecté à ce compte (sa session reste ouverte). */
	connecte?: boolean
}

/**
 * Nouvelle adresse email confirmée (bouton de la page /admin/confirmer-email, lien reçu à la nouvelle adresse).
 * Fonctionne sans être connecté ; si ce navigateur l'est sur ce compte, sa session reste ouverte et les autres sont
 * fermées.
 */
export async function confirmerMonNouvelEmail(jeton: unknown): Promise<ReponseChangementEmail> {
	if (!limiteur.tenter('confirmationEmail', await ip())) return { statut: 'trop' }
	const session = (await utilisateurConnecte().catch(() => null)) as { id: unknown; _sid?: unknown } | null
	try {
		const r = await confirmerChangementEmail(
			await payload(),
			jeton,
			session ? { id: session.id, sid: session._sid } : null
		)
		if (r.statut !== 'confirmee') return { statut: r.statut }
		return { statut: 'confirmee', email: r.email, connecte: r.sessionGardee }
	} catch {
		return { statut: 'invalide' }
	}
}
