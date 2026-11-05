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
		const r = await demanderChangementEmail(payload, u.id, ` ${nouvelle.toUpperCase()} `, libre)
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
		const r = await ops.majProfil(ctx, { email: nouvelle, firstname: 'Prénom', phone: '0612345678' })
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
			ops.majProfil({ payload, user: u }, { email: autre.email, firstname: 'Changé' })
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

	it('limite : emails de changement par compte et vers une même adresse', async () => {
		let t = 0
		const l = new Limiteur(() => t)
		const strict: Tenter = (nom, cle) =>
			l.tenter(nom, cle, nom === 'changementEmail' ? { max: 2, fenetreMs: 1000 } : { max: 10, fenetreMs: 1000 })
		const u = await nouveauCompte('limite')
		expect((await demanderChangementEmail(payload, u.id, adresse('limite-1'), strict)).ok).toBe(true)
		expect((await renvoyerConfirmation(payload, u.id, strict)).ok).toBe(true)
		expect(await renvoyerConfirmation(payload, u.id, strict)).toEqual({ ok: false, raison: 'trop' })
		expect(await demanderChangementEmail(payload, u.id, adresse('limite-2'), strict)).toEqual({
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
		expect((await demanderChangementEmail(payload, v.id, adresse('limite-cible'), parAdresse)).ok).toBe(true)
		expect(await demanderChangementEmail(payload, w.id, adresse('limite-cible'), parAdresse)).toEqual({
			ok: false,
			raison: 'trop',
		})
	})
})

describe('confirmation', () => {
	it('applique la nouvelle adresse, vide la demande, garde _verified, n’envoie pas d’autre email ; usage unique', async () => {
		const u = await nouveauCompte('confirme')
		const nouvelle = adresse('confirme-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, libre)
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

	it('jeton inconnu, mal formé ou absent : invalide', async () => {
		expect(await confirmerChangementEmail(payload, 'a'.repeat(64))).toEqual({ statut: 'invalide' })
		expect(await confirmerChangementEmail(payload, 'pas-un-jeton')).toEqual({ statut: 'invalide' })
		expect(await confirmerChangementEmail(payload, undefined)).toEqual({ statut: 'invalide' })
		// L'empreinte stockée n'est pas un jeton valable.
		const u = await nouveauCompte('empreinte')
		await demanderChangementEmail(payload, u.id, adresse('empreinte-nouvelle'), libre)
		const stockee = String((await brut(u.id)).emailEnAttenteJeton)
		expect(await confirmerChangementEmail(payload, stockee)).toEqual({ statut: 'invalide' })
	})

	it('lien expiré : refusé, la demande est effacée, l’adresse ne change pas', async () => {
		const u = await nouveauCompte('expire')
		const nouvelle = adresse('expire-nouvelle')
		await demanderChangementEmail(payload, u.id, nouvelle, libre)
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
		await demanderChangementEmail(payload, u.id, nouvelle, libre)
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
		await ops.majProfil({ payload, user: u }, { email: nouvelle })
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
		await ops.majProfil({ payload, user: u }, { email: nouvelle })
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
		await demanderChangementEmail(payload, u.id, nouvelle, libre)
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
		await demanderChangementEmail(payload, v.id, nouvelleV, libre)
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
		await demanderChangementEmail(payload, u.id, nouvelle, libre)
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
