/**
 * Changement d'adresse email depuis /admin/profil (05/11/2026) : la nouvelle adresse ne remplace l'actuelle qu'après
 * confirmation par le lien envoyé à la nouvelle adresse. Demande, jeton haché, expiration, usage unique, adresse prise
 * entre-temps, annulation, renvoi, limites, sessions, champs fermés à l'API.
 * Les emails partent dans une boîte locale (FORMENU_BOITE_EMAILS), jamais sur le réseau.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BOITE = path.resolve('.tests-fichiers', 'boite-emails.jsonl')
process.env.FORMENU_BOITE_EMAILS = BOITE
mkdirSync(path.dirname(BOITE), { recursive: true })
process.env.SERVER_URL = 'http://formenu.test'

import {
	confirmerChangementEmail,
	DUREE_LIEN_MS,
	demanderChangementEmail,
	emailEnAttenteDe,
	renvoyerConfirmation,
	type Tenter,
	type VerifierMotDePasse,
} from '../../src/lib/gestion/serveur/changement-email'
import { Limiteur } from '../../src/lib/gestion/serveur/limites'
import * as ops from '../../src/lib/gestion/serveur/operations'
import { payloadDeTest } from './aide'

const o = { overrideAccess: true, depth: 0 } as const
const SUFFIXE = Date.now().toString(36)
const MDP = 'Changement-Email-2026'
const adresse = (n: string) => `${n}-${SUFFIXE}@changement.formenu.localhost`
/** Sans limite : chaque test a ses propres comptes, la limite est testée à part. */
const libre: Tenter = () => true
/** Mot de passe actuel accepté (sa vérification est testée à part, par le profil). */
const mdpOk: VerifierMotDePasse = async () => 'ok'

type Email = { to: string; subject: string; html: string }
const emails = (): Email[] =>
	existsSync(BOITE)
		? readFileSync(BOITE, 'utf8')
				.trim()
				.split('\n')
				.filter(Boolean)
				.map(l => JSON.parse(l))
		: []
const emailsPour = (a: string) => emails().filter(e => String(e.to).includes(a))
const jetonPour = (a: string) =>
	emailsPour(a)
		.at(-1)
		?.html.match(/http:\/\/formenu\.test\/admin\/confirmer-email\?token=([a-f0-9]+)/)?.[1]

let payload: Payload
const crees: number[] = []

type Utilisateur = ops.Utilisateur & { id: number; email: string }

async function nouveauCompte(nom: string): Promise<Utilisateur> {
	const u = await payload.create({
		collection: 'users',
		data: { email: adresse(nom), password: MDP, role: 'restaurateur', _verified: true, firstname: nom },
		disableVerificationEmail: true,
		...o,
	})
	crees.push(u.id)
	return { ...u, collection: 'users' } as unknown as Utilisateur
}

const brut = async (id: number) =>
	(await payload.findByID({ collection: 'users', id, ...o, showHiddenFields: true })) as unknown as Record<
		string,
		unknown
	>

const sessionsDe = async (id: number) => ((await brut(id)).sessions as unknown[] | undefined)?.length ?? 0

const peutSeConnecter = (email: string) =>
	payload
		.login({ collection: 'users', data: { email, password: MDP } })
		.then(() => true)
		.catch(() => false)

beforeAll(async () => {
	payload = await payloadDeTest()
})

afterAll(async () => {
	if (crees.length) await payload.delete({ collection: 'users', where: { id: { in: crees } }, ...o })
})

describe('demande de changement', () => {
	it('n’écrit pas l’email, garde l’empreinte du jeton (jamais le jeton), prévient les deux adresses', async () => {
		const u = await nouveauCompte('demande')
		const nouvelle = adresse('demande-nouvelle')
		const r = await demanderChangementEmail(payload, u.id, ` ${nouvelle.toUpperCase()} `, mdpOk, libre)
		expect(r).toEqual({ ok: true, statut: 'envoyee' })

		const c = await brut(u.id)
		expect(c.email).toBe(u.email)
		expect(c.emailEnAttente).toBe(nouvelle)
		const jeton = jetonPour(nouvelle) as string
		expect(jeton).toMatch(/^[a-f0-9]{64}$/)
		expect(c.emailEnAttenteJeton).toBe(createHash('sha256').update(jeton).digest('hex'))
		expect(c.emailEnAttenteJeton).not.toBe(jeton)
		expect(JSON.stringify(c)).not.toContain(jeton)
		const reste = new Date(String(c.emailEnAttenteExpiration)).getTime() - Date.now()
		expect(reste).toBeGreaterThan(DUREE_LIEN_MS - 60_000)
		expect(reste).toBeLessThanOrEqual(DUREE_LIEN_MS)

		const [confirmation] = emailsPour(nouvelle)
		expect(confirmation.subject).toBe('Confirmez votre nouvelle adresse - ForMenu')
		const [avertissement] = emailsPour(u.email)
		expect(avertissement.subject).toBe("Demande de changement d'adresse - ForMenu")
		expect(avertissement.html).toContain('changez votre mot de passe')
		expect(avertissement.html).not.toContain('confirmer-email')
		// L'ancienne adresse marche toujours, la nouvelle pas encore.
		expect(await peutSeConnecter(u.email)).toBe(true)
		expect(await peutSeConnecter(nouvelle)).toBe(false)
	})

	it('profil : le reste s’enregistre, l’email attend la confirmation ; la même demande ne renvoie rien', async () => {
		const u = await nouveauCompte('profil')
		const ctx = { payload, user: u }
		const nouvelle = adresse('profil-nouvelle')
		const r = await ops.majProfil(ctx, {
			email: nouvelle,
			firstname: 'Prénom',
			phone: '0612345678',
			currentPassword: MDP,
		})
		expect(r.email).toBe(u.email)
		expect(r.firstname).toBe('Prénom')
		expect(r.phoneNumber).toBe('0612345678')
		expect(r.emailEnvoye).toBe(true)
		expect(r.emailEnAttente?.email).toBe(nouvelle)
		// Rien du jeton dans ce que reçoit le navigateur.
		expect(JSON.stringify(r)).not.toMatch(/Jeton|[a-f0-9]{64}/)

		// Enregistrer de nouveau avec la même adresse (le champ est renvoyé à chaque fois) : pas un email de plus.
		const avant = emailsPour(nouvelle).length
		const r2 = await ops.majProfil(ctx, { email: nouvelle, lastname: 'Nom' })
		expect(r2.emailEnvoye).toBe(false)
		expect(r2.lastname).toBe('Nom')
		expect(emailsPour(nouvelle).length).toBe(avant)
		// Son adresse actuelle : rien ne change, la demande reste.
		const r3 = await ops.majProfil(ctx, { email: u.email.toUpperCase() })
		expect(r3.emailEnvoye).toBe(false)
		expect(r3.emailEnAttente?.email).toBe(nouvelle)
	})

	it('adresse déjà utilisée par un autre compte : refus neutre, rien n’est écrit ni envoyé', async () => {
		const u = await nouveauCompte('prise')
		const autre = await nouveauCompte('prise-autre')
		const avant = emails().length
		await expect(
			ops.majProfil({ payload, user: u }, { email: autre.email, firstname: 'Changé', currentPassword: MDP })
		).rejects.toMatchObject({
			statut: 400,
			message: 'Cette adresse email ne peut pas être utilisée : choisissez-en une autre.',
		})
		const c = await brut(u.id)
		expect([c.email, c.firstname, c.emailEnAttente ?? null]).toEqual([u.email, 'prise', null])
		expect(emails().length).toBe(avant)
	})

	it('email invalide : refusé', async () => {
		const u = await nouveauCompte('invalide')
		await expect(ops.majProfil({ payload, user: u }, { email: 'pas-une-adresse' })).rejects.toMatchObject({
			statut: 400,
			message: 'Email invalide.',
		})
	})

	it('mot de passe actuel exigé pour une nouvelle adresse : absent ou faux, rien n’est écrit ni envoyé', async () => {
		const u = await nouveauCompte('mdp')
		const autre = await nouveauCompte('mdp-autre')
		const ctx = { payload, user: u }
		const avant = emails().length
		await expect(ops.majProfil(ctx, { email: adresse('mdp-nouvelle'), firstname: 'Changé' })).rejects.toMatchObject({
			statut: 400,
			message: "Saisissez votre mot de passe actuel pour changer d'adresse email.",
		})
		await expect(
			ops.majProfil(ctx, { email: adresse('mdp-nouvelle'), firstname: 'Changé', currentPassword: 'Faux-2026' })
		).rejects.toMatchObject({ statut: 400, message: 'Le mot de passe actuel est incorrect.' })
		// Adresse d'un autre compte avec un mauvais mot de passe : rien n'indique qu'elle est inscrite.
		await expect(ops.majProfil(ctx, { email: autre.email, currentPassword: 'Faux-2026' })).rejects.toMatchObject({
			statut: 400,
			message: 'Le mot de passe actuel est incorrect.',
		})
		// Essais limités (par compte dans la Server Action).
		await expect(
			ops.majProfil(ctx, { email: adresse('mdp-nouvelle'), currentPassword: MDP }, null, () => false)
		).rejects.toMatchObject({ statut: 429 })
		const c = await brut(u.id)
		expect([c.email, c.firstname, c.emailEnAttente ?? null]).toEqual([u.email, 'mdp', null])
		expect(emails().length).toBe(avant)
		// Les essais faux ne verrouillent pas le compte au-delà de la limite de Payload (5) : remis à zéro ici.
		await payload.update({ collection: 'users', id: u.id, data: { loginAttempts: 0, lockUntil: null } as never, ...o })

		// Bon mot de passe : accepté, et sa vérification ne laisse aucune session ouverte sur le compte.
		const sessions = await sessionsDe(u.id)
		const r = await ops.majProfil(ctx, { email: adresse('mdp-nouvelle'), currentPassword: MDP })
		expect(r.emailEnvoye).toBe(true)
		expect(await sessionsDe(u.id)).toBe(sessions)
	})

	it('enregistrement du profil refusé : aucun email ne part, aucune demande n’est posée', async () => {
		const u = await nouveauCompte('echec')
		const nouvelle = adresse('echec-nouvelle')
		const avant = emails().length
		const texte = Buffer.from('pas une image')
		await expect(
			ops.majProfil({ payload, user: u }, { email: nouvelle, currentPassword: MDP }, {
				data: texte,
				mimetype: 'text/plain',
				name: 'pas-une-image.txt',
				size: texte.length,
			} as never)
		).rejects.toBeTruthy()
		expect((await brut(u.id)).emailEnAttente ?? null).toBeNull()
		expect(emails().length).toBe(avant)
	})

	it('adresse déjà inscrite : la réponse compte dans la limite (pas d’énumération sans limite)', async () => {
		const l = new Limiteur(() => 0)
		const strict: Tenter = (nom, cle) => l.tenter(nom, cle, { max: 2, fenetreMs: 1000 })
		const u = await nouveauCompte('enum')
		const autre = await nouveauCompte('enum-autre')
		const r1 = await demanderChangementEmail(payload, u.id, autre.email, mdpOk, strict)
		const r2 = await demanderChangementEmail(payload, u.id, autre.email, mdpOk, strict)
		expect([r1, r2]).toEqual([
			{ ok: false, raison: 'prise' },
			{ ok: false, raison: 'prise' },
		])
		// Quota épuisé : même réponse pour une adresse inscrite ou libre.
		expect(await demanderChangementEmail(payload, u.id, autre.email, mdpOk, strict)).toEqual({
			ok: false,
			raison: 'trop',
		})
		expect(await demanderChangementEmail(payload, u.id, adresse('enum-libre'), mdpOk, strict)).toEqual({
			ok: false,
			raison: 'trop',
		})
	})

	it('limite : emails de changement par compte et vers une même adresse', async () => {
		let t = 0
		const l = new Limiteur(() => t)
		const strict: Tenter = (nom, cle) =>
			l.tenter(nom, cle, nom === 'changementEmail' ? { max: 2, fenetreMs: 1000 } : { max: 10, fenetreMs: 1000 })
		const u = await nouveauCompte('limite')
		expect((await demanderChangementEmail(payload, u.id, adresse('limite-1'), mdpOk, strict)).ok).toBe(true)
		expect((await renvoyerConfirmation(payload, u.id, strict)).ok).toBe(true)
		expect(await renvoyerConfirmation(payload, u.id, strict)).toEqual({ ok: false, raison: 'trop' })
		expect(await demanderChangementEmail(payload, u.id, adresse('limite-2'), mdpOk, strict)).toEqual({
			ok: false,
			raison: 'trop',
		})
		t += 1001
		expect((await renvoyerConfirmation(payload, u.id, strict)).ok).toBe(true)
		// Par adresse visée, quel que soit le compte.
		const parAdresse: Tenter = (nom, cle) =>
			nom === 'changementEmailAdresse' ? l.tenter(nom, cle, { max: 1, fenetreMs: 1000 }) : true
		const v = await nouveauCompte('limite-v')
		const w = await nouveauCompte('limite-w')
		expect((await demanderChangementEmail(payload, v.id, adresse('limite-cible'), mdpOk, parAdresse)).ok).toBe(true)
		expect(await demanderChangementEmail(payload, w.id, adresse('limite-cible'), mdpOk, parAdresse)).toEqual({
			ok: false,
			raison: 'trop',
		})
	})
})

describe('confirmation', () => {
	it('applique la nouvelle adresse, vide la demande, garde _verified, n’envoie pas d’autre email ; usage unique', async () => {
		const u = await nouveauCompte('confirme')
		const nouvelle = adresse('confirme-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const jeton = jetonPour(nouvelle) as string
		const avant = emails().length

		expect(await confirmerChangementEmail(payload, jeton)).toEqual({
			statut: 'confirmee',
			email: nouvelle,
			sessionGardee: false,
		})
		const c = await brut(u.id)
		expect(c.email).toBe(nouvelle)
		expect(c._verified).toBe(true)
		expect([c.emailEnAttente, c.emailEnAttenteJeton, c.emailEnAttenteExpiration]).toEqual([null, null, null])
		// Payload n'a pas renvoyé d'email de vérification (verify) pour la nouvelle adresse.
		expect(emails().length).toBe(avant)
		expect(await peutSeConnecter(nouvelle)).toBe(true)
		expect(await peutSeConnecter(u.email)).toBe(false)

		// Lien réutilisé : refusé, rien ne change.
		expect(await confirmerChangementEmail(payload, jeton)).toEqual({ statut: 'invalide' })
		expect((await brut(u.id)).email).toBe(nouvelle)
	})

	it('un lien « mot de passe oublié » envoyé avant la confirmation ne sert plus après', async () => {
		const u = await nouveauCompte('oubli')
		const temoin = await nouveauCompte('oubli-temoin')
		const nouvelle = adresse('oubli-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const jetonOubli = await payload.forgotPassword({
			collection: 'users',
			data: { email: u.email },
			disableEmail: true,
		})
		const jetonTemoin = await payload.forgotPassword({
			collection: 'users',
			data: { email: temoin.email },
			disableEmail: true,
		})
		expect(typeof jetonOubli).toBe('string')
		expect((await confirmerChangementEmail(payload, jetonPour(nouvelle))).statut).toBe('confirmee')

		const c = await payload.db.findOne<{ id: number; resetPasswordToken?: unknown; resetPasswordExpiration?: unknown }>(
			{
				collection: 'users',
				where: { id: { equals: u.id } },
			}
		)
		expect(c?.resetPasswordToken ?? null).toBeNull()
		expect(c?.resetPasswordExpiration ?? null).toBeNull()
		// Témoin : le jeton d'un autre compte, lui, marche toujours (le refus ci-dessous ne vient pas d'ailleurs).
		await payload.resetPassword({
			collection: 'users',
			data: { token: String(jetonTemoin), password: 'Temoin-Nouveau-2026' },
			overrideAccess: true,
		})
		await expect(
			payload.resetPassword({
				collection: 'users',
				data: { token: String(jetonOubli), password: 'Pris-Par-Autrui-2026' },
				overrideAccess: true,
			})
		).rejects.toBeTruthy()
		expect(await peutSeConnecter(nouvelle)).toBe(true)
	})

	it('jeton inconnu, mal formé ou absent : invalide', async () => {
		expect(await confirmerChangementEmail(payload, 'a'.repeat(64))).toEqual({ statut: 'invalide' })
		expect(await confirmerChangementEmail(payload, 'pas-un-jeton')).toEqual({ statut: 'invalide' })
		expect(await confirmerChangementEmail(payload, undefined)).toEqual({ statut: 'invalide' })
		// L'empreinte stockée n'est pas un jeton valable.
		const u = await nouveauCompte('empreinte')
		await demanderChangementEmail(payload, u.id, adresse('empreinte-nouvelle'), mdpOk, libre)
		const stockee = String((await brut(u.id)).emailEnAttenteJeton)
		expect(await confirmerChangementEmail(payload, stockee)).toEqual({ statut: 'invalide' })
	})

	it('lien expiré : refusé, la demande est effacée, l’adresse ne change pas', async () => {
		const u = await nouveauCompte('expire')
		const nouvelle = adresse('expire-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const jeton = jetonPour(nouvelle) as string
		await payload.update({
			collection: 'users',
			id: u.id,
			data: { emailEnAttenteExpiration: new Date(Date.now() - 1000).toISOString() },
			...o,
		})
		expect(await emailEnAttenteDe(payload, u.id)).toBeNull()
		expect(await confirmerChangementEmail(payload, jeton)).toEqual({ statut: 'expiree' })
		const c = await brut(u.id)
		expect([c.email, c.emailEnAttente]).toEqual([u.email, null])
		expect(await confirmerChangementEmail(payload, jeton)).toEqual({ statut: 'invalide' })
	})

	it('adresse prise entre la demande et la confirmation : refus, l’adresse ne change pas', async () => {
		const u = await nouveauCompte('course')
		const nouvelle = adresse('course-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const jeton = jetonPour(nouvelle) as string
		const intrus = await payload.create({
			collection: 'users',
			data: { email: nouvelle, password: MDP, role: 'restaurateur', _verified: true },
			disableVerificationEmail: true,
			...o,
		})
		crees.push(intrus.id)
		expect(await confirmerChangementEmail(payload, jeton)).toEqual({ statut: 'prise' })
		const c = await brut(u.id)
		expect([c.email, c.emailEnAttente]).toEqual([u.email, null])
	})

	it('annulation : le lien envoyé ne vaut plus rien', async () => {
		const u = await nouveauCompte('annule')
		const nouvelle = adresse('annule-nouvelle')
		await ops.majProfil({ payload, user: u }, { email: nouvelle, currentPassword: MDP })
		const jeton = jetonPour(nouvelle) as string
		expect(await ops.annulerConfirmationEmail({ payload, user: u })).toBeNull()
		expect(await ops.changementEmailEnCours({ payload, user: u })).toBeNull()
		expect(await confirmerChangementEmail(payload, jeton)).toEqual({ statut: 'invalide' })
		expect((await brut(u.id)).email).toBe(u.email)
		await expect(ops.renvoyerConfirmationEmail({ payload, user: u })).rejects.toMatchObject({ statut: 400 })
	})

	it('renvoi : nouveau lien, l’ancien ne vaut plus rien', async () => {
		const u = await nouveauCompte('renvoi')
		const nouvelle = adresse('renvoi-nouvelle')
		await ops.majProfil({ payload, user: u }, { email: nouvelle, currentPassword: MDP })
		const premier = jetonPour(nouvelle) as string
		expect((await ops.renvoyerConfirmationEmail({ payload, user: u }))?.email).toBe(nouvelle)
		const second = jetonPour(nouvelle) as string
		expect(second).not.toBe(premier)
		expect(await confirmerChangementEmail(payload, premier)).toEqual({ statut: 'invalide' })
		expect((await confirmerChangementEmail(payload, second)).statut).toBe('confirmee')
	})

	it('ferme les autres sessions et garde celle du navigateur qui confirme', async () => {
		const u = await nouveauCompte('sessions')
		const ici = await payload.login({ collection: 'users', data: { email: u.email, password: MDP } })
		const ailleurs = await payload.login({ collection: 'users', data: { email: u.email, password: MDP } })
		const lire = async (jeton: string | undefined) =>
			(await payload.auth({ headers: new Headers({ Authorization: `JWT ${jeton}` }) })).user as
				| (Record<string, unknown> & { id: number; _sid?: string })
				| null
		const moiIci = await lire(ici.token)
		expect(moiIci?._sid).toBeTruthy()

		const nouvelle = adresse('sessions-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const r = await confirmerChangementEmail(payload, jetonPour(nouvelle), { id: moiIci?.id, sid: moiIci?._sid })
		expect(r).toMatchObject({ statut: 'confirmee', sessionGardee: true })
		expect((await lire(ici.token))?.id).toBe(u.id)
		expect(await lire(ailleurs.token)).toBeNull()
		// Les autres champs du compte sont intacts.
		const c = await brut(u.id)
		expect([c.email, c.firstname, c._verified]).toEqual([nouvelle, 'sessions', true])

		// Confirmé depuis un navigateur non connecté (ou connecté à un autre compte) : toutes les sessions sont fermées.
		const v = await nouveauCompte('sessions-v')
		const sa = await payload.login({ collection: 'users', data: { email: v.email, password: MDP } })
		const nouvelleV = adresse('sessions-v-nouvelle')
		await demanderChangementEmail(payload, v.id, nouvelleV, mdpOk, libre)
		expect(
			await confirmerChangementEmail(payload, jetonPour(nouvelleV), { id: moiIci?.id, sid: moiIci?._sid })
		).toMatchObject({ statut: 'confirmee', sessionGardee: false })
		expect(await lire(sa.token)).toBeNull()
		expect((await lire(ici.token))?.id).toBe(u.id)
	})
})

describe('champs fermés à l’API', () => {
	it('un restaurateur ne change pas son email directement (API au nom du compte), le super-admin si', async () => {
		const u = await nouveauCompte('direct')
		await expect(
			payload.update({
				collection: 'users',
				id: u.id,
				data: { email: adresse('direct-nouvelle') },
				user: u as never,
				overrideAccess: false,
			})
		).rejects.toThrow()
		expect((await brut(u.id)).email).toBe(u.email)
		// Même adresse écrite autrement, avec un autre champ : accepté (rien ne change).
		await payload.update({
			collection: 'users',
			id: u.id,
			data: { email: u.email.toUpperCase(), firstname: 'Direct' },
			user: u as never,
			overrideAccess: false,
		})
		expect((await brut(u.id)).firstname).toBe('Direct')

		const sa = await payload.create({
			collection: 'users',
			data: { email: adresse('sa'), password: MDP, role: 'superadmin', _verified: true },
			disableVerificationEmail: true,
			...o,
		})
		crees.push(sa.id)
		await payload.update({
			collection: 'users',
			id: u.id,
			data: { email: adresse('direct-par-sa') },
			user: { ...sa, collection: 'users' } as never,
			overrideAccess: false,
		})
		expect((await brut(u.id)).email).toBe(adresse('direct-par-sa'))
	})

	it('ni lus, ni écrits, ni filtrables par l’API ; absents des réponses, même pour le super-admin', async () => {
		const u = await nouveauCompte('champs')
		const nouvelle = adresse('champs-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, mdpOk, libre)
		const stocke = await brut(u.id)

		const lu = (await payload.findByID({
			collection: 'users',
			id: u.id,
			depth: 0,
			user: u as never,
			overrideAccess: false,
		})) as unknown as Record<string, unknown>
		for (const champ of ['emailEnAttente', 'emailEnAttenteJeton', 'emailEnAttenteExpiration']) {
			expect(lu).not.toHaveProperty(champ)
		}
		const parLeSuperAdmin = await payload.findByID({ collection: 'users', id: u.id, depth: 0, overrideAccess: true })
		expect(parLeSuperAdmin).not.toHaveProperty('emailEnAttenteJeton')

		// Écriture au nom du compte : ignorée (accès de champ), la demande reste celle du serveur.
		await payload.update({
			collection: 'users',
			id: u.id,
			data: {
				emailEnAttente: adresse('pirate'),
				emailEnAttenteJeton: 'b'.repeat(64),
				emailEnAttenteExpiration: new Date(Date.now() + 10 * DUREE_LIEN_MS).toISOString(),
			},
			user: u as never,
			overrideAccess: false,
		})
		const apres = await brut(u.id)
		expect([apres.emailEnAttente, apres.emailEnAttenteJeton, apres.emailEnAttenteExpiration]).toEqual([
			stocke.emailEnAttente,
			stocke.emailEnAttenteJeton,
			stocke.emailEnAttenteExpiration,
		])

		// Filtre sur l'empreinte au nom du compte : refusé ou sans résultat, jamais un moyen de la deviner.
		const filtre = await payload
			.find({
				collection: 'users',
				where: { emailEnAttenteJeton: { equals: stocke.emailEnAttenteJeton as string } },
				user: u as never,
				overrideAccess: false,
			})
			.then(r => r.docs.length)
			.catch(() => 'refusé')
		expect([0, 'refusé']).toContain(filtre)
	})
})
