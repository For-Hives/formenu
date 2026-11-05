/**
 * Changement d'adresse email depuis /admin/profil (05/11/2026) : la nouvelle adresse ne remplace l'actuelle qu'après
 * confirmation par un lien envoyé à la NOUVELLE adresse. L'ancienne reçoit un avertissement.
 *
 * - Le compte garde, dans des champs cachés et fermés à l'API (collection Users) : l'adresse en attente, l'empreinte
 *   SHA-256 du jeton (jamais le jeton en clair) et la date d'expiration (24 heures).
 * - Le jeton est retrouvé par son empreinte, puis comparé en temps constant. Il ne sert qu'une fois : la confirmation
 *   vide les trois champs dans la même écriture que la nouvelle adresse.
 * - L'adresse est vérifiée libre à la demande ET à la confirmation (message neutre, comme l'inscription).
 * - La confirmation se fait par l'API locale SANS utilisateur : la garde de la collection Users refuse tout autre
 *   changement d'email (REST, API locale au nom du restaurateur).
 *
 * Appelé par operations.ts (demande, renvoi, annulation, au nom de l'utilisateur connecté) et par les Server Actions
 * des comptes (confirmation, page publique /admin/confirmer-email). Testable sans Next.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

import type { Payload } from 'payload'
import { commitTransaction, createLocalReq, initTransaction, killTransaction } from 'payload'

import { emailAvertissementChangement, emailConfirmationChangement } from '../../../payload/emails'
import { limiteur, type NomLimite } from './limites'

/** Durée de validité du lien de confirmation. */
export const DUREE_LIEN_MS = 24 * 60 * 60 * 1000

/** Demande en cours, telle que la page du profil l'affiche. */
export type EmailEnAttente = { email: string; expiration: string }

/** Limiteur des emails envoyés (remplaçable dans les tests). */
export type Tenter = (nom: NomLimite, cle: string) => boolean
const tenterParDefaut: Tenter = (nom, cle) => limiteur.tenter(nom, cle)

type Compte = {
	id: number
	email?: string | null
	emailEnAttente?: string | null
	emailEnAttenteJeton?: string | null
	emailEnAttenteExpiration?: string | null
	sessions?: Array<{ id: string; createdAt?: unknown; expiresAt?: unknown }> | null
}

const o = { overrideAccess: true, depth: 0 } as const

const AUCUNE_DEMANDE = { emailEnAttente: null, emailEnAttenteJeton: null, emailEnAttenteExpiration: null }

export const empreinte = (jeton: string) => createHash('sha256').update(jeton, 'utf8').digest('hex')

export const normaliserEmail = (email: unknown) =>
	String(email ?? '')
		.trim()
		.toLowerCase()

export const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

async function compte(payload: Payload, id: number): Promise<Compte> {
	return (await payload.findByID({ collection: 'users', id, ...o, showHiddenFields: true })) as unknown as Compte
}

const enCours = (c: Compte, maintenant = Date.now()): c is Compte & { emailEnAttente: string } =>
	Boolean(c.emailEnAttente && c.emailEnAttenteJeton && c.emailEnAttenteExpiration) &&
	new Date(String(c.emailEnAttenteExpiration)).getTime() > maintenant

/** Une autre compte utilise-t-il déjà cette adresse ? */
async function adressePrise(payload: Payload, email: string, id: number, req?: Parameters<Payload['count']>[0]['req']) {
	const { totalDocs } = await payload.count({
		collection: 'users',
		where: { and: [{ email: { equals: email } }, { id: { not_equals: id } }] },
		overrideAccess: true,
		req,
	})
	return totalDocs > 0
}

async function enregistrer(payload: Payload, id: number, data: Record<string, unknown>) {
	// API locale sans utilisateur : les champs cachés sont fermés à tout autre appel.
	await payload.update({ collection: 'users', id, data: data as never, ...o })
}

/** Demande en cours (non expirée) du compte, ou null. */
export async function emailEnAttenteDe(payload: Payload, id: number): Promise<EmailEnAttente | null> {
	const c = await compte(payload, id)
	return enCours(c) ? { email: c.emailEnAttente, expiration: String(c.emailEnAttenteExpiration) } : null
}

export type ResultatDemande =
	| { ok: true; statut: 'inchangee' | 'deja-en-attente' | 'envoyee' }
	| { ok: false; raison: 'invalide' | 'prise' | 'trop' | 'envoi' }

/** Nouveau jeton enregistré (empreinte et expiration) et email de confirmation envoyé à la nouvelle adresse. */
async function envoyerLien(payload: Payload, id: number, nouvelle: string): Promise<boolean> {
	const jeton = randomBytes(32).toString('hex')
	await enregistrer(payload, id, {
		emailEnAttente: nouvelle,
		emailEnAttenteJeton: empreinte(jeton),
		emailEnAttenteExpiration: new Date(Date.now() + DUREE_LIEN_MS).toISOString(),
	})
	try {
		await payload.sendEmail({
			to: nouvelle,
			subject: emailConfirmationChangement.sujet,
			html: emailConfirmationChangement.html({ jeton, nouvelle }),
		})
		return true
	} catch (e) {
		payload.logger.error({ msg: `changement d'email : envoi impossible (${(e as Error)?.message ?? 'erreur'})` })
		await enregistrer(payload, id, AUCUNE_DEMANDE)
		return false
	}
}

/**
 * Demande de changement d'adresse : rien n'est écrit dans `email`. L'adresse actuelle (même écrite autrement) ne
 * change rien ; l'adresse déjà en attente non plus (chaque enregistrement du profil renvoie le champ email : pas un
 * email de plus à chaque fois). Sinon : adresse libre, limite d'envoi, lien à la nouvelle adresse, avertissement à
 * l'ancienne.
 */
export async function demanderChangementEmail(
	payload: Payload,
	id: number,
	brut: unknown,
	tenter: Tenter = tenterParDefaut
): Promise<ResultatDemande> {
	const nouvelle = normaliserEmail(brut)
	if (nouvelle.length > 320 || !EMAIL_VALIDE.test(nouvelle)) return { ok: false, raison: 'invalide' }
	const c = await compte(payload, id)
	if (nouvelle === normaliserEmail(c.email)) return { ok: true, statut: 'inchangee' }
	if (enCours(c) && c.emailEnAttente === nouvelle) return { ok: true, statut: 'deja-en-attente' }
	if (await adressePrise(payload, nouvelle, id)) return { ok: false, raison: 'prise' }
	if (!tenter('changementEmail', String(id)) || !tenter('changementEmailAdresse', nouvelle)) {
		return { ok: false, raison: 'trop' }
	}
	if (!(await envoyerLien(payload, id, nouvelle))) return { ok: false, raison: 'envoi' }
	if (c.email) {
		await payload
			.sendEmail({
				to: c.email,
				subject: emailAvertissementChangement.sujet,
				html: emailAvertissementChangement.html({ nouvelle }),
			})
			.catch((e: unknown) =>
				payload.logger.error({
					msg: `changement d'email : avertissement non envoyé (${(e as Error)?.message ?? 'erreur'})`,
				})
			)
	}
	return { ok: true, statut: 'envoyee' }
}

/** « Renvoyer l'email » : nouveau lien (l'ancien ne vaut plus rien), même limite que la demande. */
export async function renvoyerConfirmation(
	payload: Payload,
	id: number,
	tenter: Tenter = tenterParDefaut
): Promise<ResultatDemande | { ok: false; raison: 'aucune' }> {
	const c = await compte(payload, id)
	if (!enCours(c)) return { ok: false, raison: 'aucune' }
	if (await adressePrise(payload, c.emailEnAttente, id)) {
		await enregistrer(payload, id, AUCUNE_DEMANDE)
		return { ok: false, raison: 'prise' }
	}
	if (!tenter('changementEmail', String(id)) || !tenter('changementEmailAdresse', c.emailEnAttente)) {
		return { ok: false, raison: 'trop' }
	}
	return (await envoyerLien(payload, id, c.emailEnAttente))
		? { ok: true, statut: 'envoyee' }
		: { ok: false, raison: 'envoi' }
}

/** « Annuler la demande » : le lien envoyé ne vaut plus rien. */
export async function annulerChangementEmail(payload: Payload, id: number): Promise<void> {
	await enregistrer(payload, id, AUCUNE_DEMANDE)
}

export type ResultatConfirmation =
	| { statut: 'confirmee'; email: string; sessionGardee: boolean }
	| { statut: 'expiree' | 'invalide' | 'prise'; email?: undefined }

const conflitUnicite = (e: unknown) =>
	/23505|unique|duplicate/i.test(
		String((e as { message?: string })?.message ?? '') + String((e as { cause?: { code?: string } })?.cause?.code ?? '')
	)

/**
 * Lien reçu à la nouvelle adresse (bouton de /admin/confirmer-email). Fonctionne sans être connecté.
 * Les autres sessions du compte sont fermées ; `session` (le navigateur qui confirme, s'il est connecté à CE compte)
 * reste ouverte.
 */
export async function confirmerChangementEmail(
	payload: Payload,
	jeton: unknown,
	session?: { id: unknown; sid?: unknown } | null
): Promise<ResultatConfirmation> {
	if (typeof jeton !== 'string' || !/^[a-f0-9]{64}$/.test(jeton)) return { statut: 'invalide' }
	const hache = empreinte(jeton)
	const req = await createLocalReq({}, payload)
	await initTransaction(req)
	try {
		const c = await payload.db.findOne<Compte>({
			collection: 'users',
			where: { emailEnAttenteJeton: { equals: hache } },
			req,
		})
		// Retrouvé par l'empreinte (un index), puis comparé en temps constant.
		const connu =
			c?.emailEnAttenteJeton &&
			c.emailEnAttenteJeton.length === hache.length &&
			timingSafeEqual(Buffer.from(c.emailEnAttenteJeton, 'hex'), Buffer.from(hache, 'hex'))
		if (!c || !connu || !c.emailEnAttente) {
			await killTransaction(req)
			return { statut: 'invalide' }
		}
		if (!enCours(c)) {
			await payload.update({ collection: 'users', id: c.id, data: AUCUNE_DEMANDE as never, ...o, req })
			await commitTransaction(req)
			return { statut: 'expiree' }
		}
		const nouvelle = c.emailEnAttente
		if (await adressePrise(payload, nouvelle, c.id, req)) {
			await payload.update({ collection: 'users', id: c.id, data: AUCUNE_DEMANDE as never, ...o, req })
			await commitTransaction(req)
			return { statut: 'prise' }
		}
		// Nouvelle adresse et fin de la demande dans la même écriture : le lien ne sert qu'une fois. `_verified` n'est
		// pas touché (le compte reste confirmé).
		await payload.update({
			collection: 'users',
			id: c.id,
			data: { email: nouvelle, ...AUCUNE_DEMANDE } as never,
			...o,
			req,
		})
		// Un changement d'email ne ferme aucune session dans Payload (un changement de mot de passe, si) : on le fait
		// comme Payload (revokeSession), en gardant seulement celle du navigateur qui confirme.
		const apres = await payload.db.findOne<Compte>({ collection: 'users', where: { id: { equals: c.id } }, req })
		const garder = session && String(session.id) === String(c.id) && session.sid ? String(session.sid) : null
		const sessions = (apres?.sessions ?? []).filter(s => garder !== null && s.id === garder)
		if ((apres?.sessions ?? []).length !== sessions.length) {
			await payload.db.updateOne({
				collection: 'users',
				id: c.id,
				data: { sessions },
				req,
				returning: false,
			})
		}
		await commitTransaction(req)
		return { statut: 'confirmee', email: nouvelle, sessionGardee: sessions.length > 0 }
	} catch (e) {
		await killTransaction(req)
		if (!conflitUnicite(e)) throw e
		// Adresse prise au même instant par un autre compte : la demande s'arrête là.
		const c = await payload.db.findOne<Compte>({
			collection: 'users',
			where: { emailEnAttenteJeton: { equals: hache } },
		})
		if (c) await enregistrer(payload, c.id, AUCUNE_DEMANDE)
		return { statut: 'prise' }
	}
}
