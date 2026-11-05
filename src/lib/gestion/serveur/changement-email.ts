/**
 * Changement d'adresse email depuis /admin/profil (05/11/2026) : la nouvelle adresse ne remplace l'actuelle qu'après
 * confirmation par un lien envoyé à la NOUVELLE adresse. L'ancienne reçoit un avertissement.
 *
 * - Le compte garde, dans des champs cachés et fermés à l'API (collection Users) : l'adresse en attente, l'empreinte
 *   SHA-256 du jeton (jamais le jeton en clair) et la date d'expiration (24 heures).
 * - Le jeton est retrouvé par son empreinte, puis comparé en temps constant. Il ne sert qu'une fois : la confirmation
 *   vide les trois champs dans la même écriture que la nouvelle adresse.
 * - Demander une nouvelle adresse exige le mot de passe actuel (une session volée ne suffit pas).
 * - L'adresse est vérifiée libre à la demande ET à la confirmation (message neutre, comme l'inscription).
 * - La confirmation annule aussi un lien « mot de passe oublié » en cours (il a pu partir vers l'ancienne adresse).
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

/**
 * Vérification du mot de passe actuel, exigée pour demander une NOUVELLE adresse (une session volée ne suffit pas à
 * prendre le compte). Fournie par l'appelant, qui pose la limite des essais (Server Action).
 */
export type VerifierMotDePasse = (emailActuel: string) => Promise<'ok' | 'requis' | 'faux' | 'trop'>

export type RefusDemande = {
	ok: false
	raison: 'invalide' | 'prise' | 'trop' | 'envoi' | 'mot-de-passe-requis' | 'mot-de-passe' | 'essais'
}

export type DemandePreparee =
	| { ok: true; statut: 'inchangee' | 'deja-en-attente' }
	| { ok: true; statut: 'a-envoyer'; nouvelle: string; ancienne: string | null }
	| RefusDemande

export type ResultatDemande = { ok: true; statut: 'inchangee' | 'deja-en-attente' | 'envoyee' } | RefusDemande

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
 * Le mot de passe est-il le bon ? Vérifié par `payload.login` (verrouillage du compte après 5 essais compris). La
 * session que `login` ouvre est aussitôt retirée : sinon chaque demande en laissait une de plus sur le compte.
 */
export async function motDePasseCorrect(
	payload: Payload,
	id: number,
	email: string,
	motDePasse: string
): Promise<boolean> {
	let token: string | undefined
	try {
		;({ token } = await payload.login({ collection: 'users', data: { email, password: motDePasse } }))
	} catch {
		return false
	}
	let sid: unknown
	try {
		sid = JSON.parse(Buffer.from(String(token).split('.')[1] ?? '', 'base64url').toString('utf8'))?.sid
	} catch {
		sid = undefined
	}
	if (typeof sid === 'string') {
		const c = await payload.db.findOne<Compte>({ collection: 'users', where: { id: { equals: id } } })
		const sessions = (c?.sessions ?? []).filter(s => s.id !== sid)
		if (c && sessions.length !== (c.sessions ?? []).length) {
			await payload.db.updateOne({ collection: 'users', id, data: { sessions }, returning: false })
		}
	}
	return true
}

/**
 * Contrôles d'une demande de changement d'adresse, AVANT toute écriture (le profil n'est enregistré, et les emails
 * envoyés, que si l'adresse est acceptée). L'adresse actuelle (même écrite autrement) ne change rien ; l'adresse déjà
 * en attente non plus (chaque enregistrement du profil renvoie le champ email : pas un email de plus à chaque fois).
 * Sinon, dans cet ordre : mot de passe actuel, limite d'envoi, adresse libre. La limite passe avant le contrôle de
 * l'adresse : sinon une adresse déjà inscrite répondait sans rien compter, et un compte pouvait en tester des milliers.
 */
export async function preparerChangementEmail(
	payload: Payload,
	id: number,
	brut: unknown,
	verifier: VerifierMotDePasse,
	tenter: Tenter = tenterParDefaut
): Promise<DemandePreparee> {
	const nouvelle = normaliserEmail(brut)
	if (nouvelle.length > 320 || !EMAIL_VALIDE.test(nouvelle)) return { ok: false, raison: 'invalide' }
	const c = await compte(payload, id)
	if (nouvelle === normaliserEmail(c.email)) return { ok: true, statut: 'inchangee' }
	if (enCours(c) && c.emailEnAttente === nouvelle) return { ok: true, statut: 'deja-en-attente' }
	const mdp = await verifier(String(c.email ?? ''))
	if (mdp === 'requis') return { ok: false, raison: 'mot-de-passe-requis' }
	if (mdp === 'trop') return { ok: false, raison: 'essais' }
	if (mdp !== 'ok') return { ok: false, raison: 'mot-de-passe' }
	if (!tenter('changementEmail', String(id))) return { ok: false, raison: 'trop' }
	if (await adressePrise(payload, nouvelle, id)) return { ok: false, raison: 'prise' }
	if (!tenter('changementEmailAdresse', nouvelle)) return { ok: false, raison: 'trop' }
	return { ok: true, statut: 'a-envoyer', nouvelle, ancienne: c.email ?? null }
}

/** Demande acceptée par preparerChangementEmail : lien à la nouvelle adresse, avertissement à l'ancienne. */
export async function envoyerChangementEmail(
	payload: Payload,
	id: number,
	demande: { nouvelle: string; ancienne: string | null }
): Promise<ResultatDemande> {
	const { nouvelle, ancienne } = demande
	if (!(await envoyerLien(payload, id, nouvelle))) return { ok: false, raison: 'envoi' }
	if (ancienne) {
		await payload
			.sendEmail({
				to: ancienne,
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

/** Demande de changement d'adresse : contrôles, puis envoi. Rien n'est écrit dans `email`. */
export async function demanderChangementEmail(
	payload: Payload,
	id: number,
	brut: unknown,
	verifier: VerifierMotDePasse,
	tenter: Tenter = tenterParDefaut
): Promise<ResultatDemande> {
	const p = await preparerChangementEmail(payload, id, brut, verifier, tenter)
	if (!p.ok || p.statut !== 'a-envoyer') return p
	return envoyerChangementEmail(payload, id, p)
}

/** « Renvoyer l'email » : nouveau lien (l'ancien ne vaut plus rien), même limite que la demande. */
export async function renvoyerConfirmation(
	payload: Payload,
	id: number,
	tenter: Tenter = tenterParDefaut
): Promise<ResultatDemande | { ok: false; raison: 'aucune' }> {
	const c = await compte(payload, id)
	if (!enCours(c)) return { ok: false, raison: 'aucune' }
	// La limite avant le contrôle de l'adresse, comme pour la demande.
	if (!tenter('changementEmail', String(id))) return { ok: false, raison: 'trop' }
	if (await adressePrise(payload, c.emailEnAttente, id)) {
		await enregistrer(payload, id, AUCUNE_DEMANDE)
		return { ok: false, raison: 'prise' }
	}
	if (!tenter('changementEmailAdresse', c.emailEnAttente)) return { ok: false, raison: 'trop' }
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
		// Le lien « mot de passe oublié » éventuellement envoyé à l'ancienne adresse ne sert plus non plus : Payload
		// retrouve le compte par ce seul jeton, et quelqu'un qui lit encore l'ancienne boîte reprendrait le compte.
		const apres = await payload.db.findOne<Compte>({ collection: 'users', where: { id: { equals: c.id } }, req })
		const garder = session && String(session.id) === String(c.id) && session.sid ? String(session.sid) : null
		const sessions = (apres?.sessions ?? []).filter(s => garder !== null && s.id === garder)
		// Document complet réécrit, comme le fait Payload (resetPassword) : une écriture partielle des colonnes du
		// compte passe par un INSERT … ON CONFLICT que la colonne email (NOT NULL) refuse.
		if (apres) {
			await payload.db.updateOne({
				collection: 'users',
				id: c.id,
				data: { ...apres, sessions, resetPasswordToken: null, resetPasswordExpiration: null },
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
