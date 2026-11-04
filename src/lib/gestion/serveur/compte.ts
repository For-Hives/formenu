/**
 * Comptes des restaurateurs (lot L8) : inscription, confirmation de l'email, mot de passe oublié.
 *
 * Appelé par les Server Actions de src/lib/gestion/actions-compte.js, testable sans Next.
 * L'API locale est appelée avec overrideAccess : la création d'un compte et d'un restaurant est
 * fermée à tout le monde (super-admin excepté) dans les règles d'accès de Payload. C'est donc ICI que
 * tout est décidé : seuls l'email, le mot de passe et le nom du restaurant viennent du formulaire ;
 * le rôle, le restaurant, l'id, la vérification et le statut de démo sont fixés par le serveur.
 */
import type { Payload, PayloadRequest } from 'payload'
import { commitTransaction, createLocalReq, initTransaction, killTransaction } from 'payload'

import { FORME_SLUG, validerSlug } from '../../slugs'
import { schemaInscription } from '../regles-compte'

const RACINE_PAR_DEFAUT = 'restaurant'

/** Adresse de carte proposée depuis le nom du restaurant (« Les Pieds dans l'Eau ! » → les-pieds-dans-l-eau). */
export function slugDepuisNom(nom: string): string {
	const base = String(nom ?? '')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/œ/g, 'oe')
		.replace(/æ/g, 'ae')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 56)
		.replace(/-+$/g, '')
	return validerSlug(base) === true ? base : RACINE_PAR_DEFAUT
}

/** Premier slug libre parmi base, base-2, base-3… (tous restaurants confondus, activés ou non). */
export async function slugLibre(payload: Payload, base: string, req?: Partial<PayloadRequest>): Promise<string> {
	const { docs } = await payload.find({
		collection: 'companies',
		where: { or: [{ slug: { equals: base } }, { slug: { like: `${base}-` } }] },
		select: { slug: true },
		pagination: false,
		depth: 0,
		overrideAccess: true,
		req,
	})
	const pris = new Set(docs.map(d => d.slug))
	for (let i = 1; i < 1000; i++) {
		const candidat = i === 1 ? base : `${base}-${i}`
		if (!pris.has(candidat) && validerSlug(candidat) === true && FORME_SLUG.test(candidat)) return candidat
	}
	return `${base}-${Date.now().toString(36)}`
}

export type ResultatInscription =
	| { ok: true; statut: 'cree' | 'deja-inscrit' }
	| { ok: false; erreurs: Record<string, string> }

function estConflitUnicite(e: unknown): boolean {
	const texte =
		String((e as { message?: string })?.message ?? '') + String((e as { cause?: { code?: string } })?.cause?.code ?? '')
	return /23505|unique|already|déjà|duplicate/i.test(texte)
}

/**
 * Inscription : crée en une transaction le restaurant (désactivé jusqu'à la confirmation de l'email) et le
 * compte restaurateur (non vérifié). Payload envoie l'email de confirmation pendant la création du compte.
 * Un email déjà inscrit donne la même réponse qu'une inscription réussie, sans rien créer ni envoyer.
 */
export async function inscrire(payload: Payload, brut: unknown): Promise<ResultatInscription> {
	const analyse = schemaInscription.safeParse(brut)
	if (!analyse.success) {
		const erreurs: Record<string, string> = {}
		for (const i of analyse.error.issues) erreurs[String(i.path[0] ?? 'formulaire')] ??= i.message
		return { ok: false, erreurs }
	}
	const email = analyse.data.email.toLowerCase()
	const { password, restaurant } = analyse.data

	const existant = await payload.find({
		collection: 'users',
		where: { email: { equals: email } },
		limit: 1,
		depth: 0,
		overrideAccess: true,
		select: { email: true },
	})
	if (existant.docs.length > 0) return { ok: true, statut: 'deja-inscrit' }

	for (let essai = 0; essai < 3; essai++) {
		const req = await createLocalReq({}, payload)
		await initTransaction(req)
		try {
			const slug = await slugLibre(payload, slugDepuisNom(restaurant), req)
			const company = await payload.create({
				collection: 'companies',
				data: {
					name: restaurant,
					slug,
					color: 'blue',
					activated: false,
					isDemo: false,
					// Textes de l'accueil de la carte : la carte affiche ces champs tels quels (« null » s'ils manquent).
					content: {
						metadataTitle: restaurant,
						metadataDescription: `La carte de ${restaurant}`,
						homeTitle: restaurant,
						homeSubtitle: '',
					},
				},
				overrideAccess: true,
				depth: 0,
				req,
			})
			await payload.create({
				collection: 'users',
				data: { email, password, role: 'restaurateur', company: company.id, _verified: false },
				overrideAccess: true,
				depth: 0,
				req,
			})
			await commitTransaction(req)
			return { ok: true, statut: 'cree' }
		} catch (e) {
			await killTransaction(req)
			if (!estConflitUnicite(e)) throw e
			// Même email inscrit au même instant : réponse identique. Même adresse de carte : on recommence.
			const deja = await payload.find({
				collection: 'users',
				where: { email: { equals: email } },
				limit: 1,
				depth: 0,
				overrideAccess: true,
			})
			if (deja.docs.length > 0) return { ok: true, statut: 'deja-inscrit' }
		}
	}
	throw new Error("Inscription impossible : conflit d'adresse de carte répété.")
}

/**
 * Confirmation de l'email (lien reçu par email) : le compte est vérifié et son restaurant mis en ligne,
 * dans la même transaction. false si le jeton est inconnu ou déjà utilisé.
 */
export async function confirmerEmail(payload: Payload, jeton: unknown): Promise<boolean> {
	if (typeof jeton !== 'string' || !/^[a-f0-9]{20,128}$/i.test(jeton)) return false
	const req = await createLocalReq({}, payload)
	await initTransaction(req)
	try {
		const user = await payload.db.findOne<{ id: number; company?: number | { id: number } | null; role?: string }>({
			collection: 'users',
			where: { _verificationToken: { equals: jeton } },
			req,
		})
		if (!user) {
			await killTransaction(req)
			return false
		}
		await payload.verifyEmail({ collection: 'users', token: jeton, req })
		const cid = typeof user.company === 'object' && user.company ? user.company.id : user.company
		if (user.role === 'restaurateur' && cid) {
			await payload.update({
				collection: 'companies',
				id: cid,
				data: { activated: true },
				overrideAccess: true,
				depth: 0,
				req,
			})
		}
		await commitTransaction(req)
		return true
	} catch {
		await killTransaction(req)
		return false
	}
}

/** Mot de passe oublié : même réponse que le compte existe ou non (Payload n'envoie rien pour un inconnu). */
export async function demanderReinitialisation(payload: Payload, email: string): Promise<void> {
	try {
		await payload.forgotPassword({ collection: 'users', data: { email: email.trim().toLowerCase() } })
	} catch (e) {
		// Demande trop rapprochée pour le même compte (minRequestInterval) : on ne le dit pas.
		payload.logger.warn({ msg: `mot de passe oublié : demande non traitée (${(e as Error)?.message ?? 'erreur'})` })
	}
}

/**
 * Nouveau mot de passe depuis le lien reçu par email. false si le lien est invalide ou expiré.
 * Le lien prouve que la personne lit cette boîte : un compte jamais confirmé (email de confirmation perdu) est
 * confirmé et son restaurant mis en ligne, comme par confirmerEmail. Sinon il resterait bloqué pour toujours.
 */
export async function reinitialiserMotDePasse(payload: Payload, jeton: unknown, motDePasse: string): Promise<boolean> {
	if (typeof jeton !== 'string' || !/^[a-f0-9]{20,128}$/i.test(jeton)) return false
	let id: number | string | null = null
	try {
		const r = await payload.resetPassword({
			collection: 'users',
			data: { token: jeton, password: motDePasse },
			overrideAccess: true,
		})
		id = (r?.user as { id?: number | string } | undefined)?.id ?? null
	} catch {
		return false
	}
	if (id !== null) {
		const complet = await payload.findByID({
			collection: 'users',
			id,
			depth: 0,
			overrideAccess: true,
			showHiddenFields: true,
		})
		if (!(complet as { _verified?: boolean })._verified) {
			await payload.update({
				collection: 'users',
				id,
				data: { _verified: true, _verificationToken: null } as never,
				overrideAccess: true,
				depth: 0,
			})
			const cid = complet.company && typeof complet.company === 'object' ? complet.company.id : complet.company
			if (complet.role === 'restaurateur' && cid) {
				await payload.update({
					collection: 'companies',
					id: cid,
					data: { activated: true },
					overrideAccess: true,
					depth: 0,
				})
			}
		}
	}
	return true
}
