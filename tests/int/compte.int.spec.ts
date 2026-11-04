/**
 * Comptes des restaurateurs (lot L8) : inscription atomique, champs fixés par le serveur, adresse de carte,
 * confirmation de l'email (et mise en ligne du restaurant), mot de passe oublié, limitation des tentatives.
 * Les emails partent dans une boîte locale (FORMENU_BOITE_EMAILS), jamais sur le réseau.
 */
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { createLocalReq } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const BOITE = path.resolve('.tests-fichiers', 'boite-emails.jsonl')
process.env.FORMENU_BOITE_EMAILS = BOITE
process.env.SERVER_URL = 'http://formenu.test'

import {
	confirmerEmail,
	demanderReinitialisation,
	inscrire,
	reinitialiserMotDePasse,
	slugDepuisNom,
	slugLibre,
} from '../../src/lib/gestion/serveur/compte'
import { ipDe, Limiteur, regle } from '../../src/lib/gestion/serveur/limites'
import { estRouteCompteFermee } from '../../src/proxy'
import { payloadDeTest } from './aide'

const o = { overrideAccess: true, depth: 0 } as const
const SUFFIXE = Date.now().toString(36)
const email = (n: string) => `${n}-${SUFFIXE}@inscription.formenu.localhost`
const MDP = 'Inscription-2026'

type Email = { to: string; subject: string; html: string }
const emails = (): Email[] =>
	existsSync(BOITE)
		? readFileSync(BOITE, 'utf8')
				.trim()
				.split('\n')
				.filter(Boolean)
				.map(l => JSON.parse(l))
		: []
const dernierEmailPour = (adresse: string) =>
	emails()
		.filter(e => String(e.to).includes(adresse))
		.at(-1)
const jetonDe = (e: Email | undefined, page: string) => {
	const m = e?.html.match(new RegExp(`http://formenu\\.test/admin/${page}\\?token=([a-f0-9]+)`))
	return m?.[1]
}

let payload: Payload

async function compte(adresse: string) {
	const { docs } = await payload.find({
		collection: 'users',
		where: { email: { equals: adresse } },
		...o,
		showHiddenFields: true,
	})
	return docs[0] as unknown as
		| (Record<string, unknown> & { id: number; company: number; _verified?: boolean })
		| undefined
}

beforeAll(async () => {
	rmSync(BOITE, { force: true })
	payload = await payloadDeTest()
})

afterAll(async () => {
	const { docs } = await payload.find({
		collection: 'users',
		where: { email: { like: `-${SUFFIXE}@inscription.formenu.localhost` } },
		...o,
		limit: 100,
	})
	for (const u of docs) {
		await payload.delete({ collection: 'users', id: u.id, ...o })
		if (u.company) await payload.delete({ collection: 'companies', id: u.company as number, ...o }).catch(() => {})
	}
	const restes = await payload.find({
		collection: 'companies',
		where: { name: { like: `Essai ${SUFFIXE}` } },
		...o,
		limit: 100,
	})
	for (const c of restes.docs) await payload.delete({ collection: 'companies', id: c.id, ...o })
})

describe('adresse de carte proposée', () => {
	it.each([
		['Le Cormoran Bleu !', 'le-cormoran-bleu'],
		['  Café  Œuf & Cie ', 'cafe-oeuf-cie'],
		['Admin', 'restaurant'],
		['!!', 'restaurant'],
		['x'.repeat(90), 'x'.repeat(56)],
	])('%s → %s', (nom, slug) => expect(slugDepuisNom(nom)).toBe(slug))

	it('ajoute -2, -3… à une adresse prise', async () => {
		expect(await slugLibre(payload, 'le-cormoran-bleu')).toBe('le-cormoran-bleu-2')
	})

	it('ne redonne jamais un ancien slug redirigé (ancien nom du restaurant de démo)', async () => {
		// Comme un nom réservé (« Admin ») : l'adresse proposée retombe sur « restaurant ».
		expect(slugDepuisNom("Les Pieds dans l'Eau !")).toBe('restaurant')
		expect(await slugLibre(payload, 'les-pieds-dans-l-eau')).toBe('les-pieds-dans-l-eau-2')
	})
})

describe('inscription', () => {
	it('crée le restaurant (hors ligne) et le compte restaurateur non vérifié, et envoie le lien de confirmation', async () => {
		const adresse = email('alice')
		const r = await inscrire(payload, {
			email: adresse.toUpperCase(),
			password: MDP,
			restaurant: `Essai ${SUFFIXE} Chez Alice`,
		})
		expect(r).toEqual({ ok: true, statut: 'cree' })
		const u = await compte(adresse)
		expect(u?.role).toBe('restaurateur')
		expect(u?._verified).toBe(false)
		const c = await payload.findByID({ collection: 'companies', id: u!.company, ...o })
		expect(c).toMatchObject({
			name: `Essai ${SUFFIXE} Chez Alice`,
			slug: `essai-${SUFFIXE}-chez-alice`,
			activated: false,
			isDemo: false,
			color: 'blue',
		})
		expect(c.content).toMatchObject({ homeTitle: `Essai ${SUFFIXE} Chez Alice`, homeSubtitle: '' })
		const e = dernierEmailPour(adresse)
		expect(e?.subject).toBe('Confirmez votre adresse email - ForMenu')
		expect(e?.html).not.toContain('/cms/')
		expect(jetonDe(e, 'verification')).toMatch(/^[a-f0-9]{20,}$/)
	})

	it('ignore tout champ autre que email, mot de passe et nom du restaurant', async () => {
		const adresse = email('mallory')
		await inscrire(payload, {
			email: adresse,
			password: MDP,
			restaurant: `Essai ${SUFFIXE} Mallory`,
			role: 'superadmin',
			company: 1,
			id: 999999,
			_verified: true,
			isDemo: true,
			activated: true,
			slug: 'le-cormoran-bleu',
		})
		const u = await compte(adresse)
		expect(u?.role).toBe('restaurateur')
		expect(u?._verified).toBe(false)
		expect(u?.id).not.toBe(999999)
		expect(u?.company).not.toBe(1)
		const c = await payload.findByID({ collection: 'companies', id: u!.company, ...o })
		expect(c).toMatchObject({ isDemo: false, activated: false, slug: `essai-${SUFFIXE}-mallory` })
	})

	it('donne la même réponse pour un email déjà inscrit, sans rien créer ni envoyer', async () => {
		const adresse = email('alice')
		const avant = (await payload.count({ collection: 'companies', ...o })).totalDocs
		const nbEmails = emails().length
		const r = await inscrire(payload, { email: adresse, password: MDP, restaurant: `Essai ${SUFFIXE} Doublon` })
		expect(r).toEqual({ ok: true, statut: 'deja-inscrit' })
		expect((await payload.count({ collection: 'companies', ...o })).totalDocs).toBe(avant)
		expect(emails().length).toBe(nbEmails)
	})

	it('deux restaurants de même nom ont deux adresses', async () => {
		await inscrire(payload, { email: email('bob1'), password: MDP, restaurant: `Essai ${SUFFIXE} Bistro` })
		await inscrire(payload, { email: email('bob2'), password: MDP, restaurant: `Essai ${SUFFIXE} Bistro` })
		const slugs = await Promise.all(
			['bob1', 'bob2'].map(
				async n =>
					(await payload.findByID({ collection: 'companies', id: (await compte(email(n)))!.company, ...o })).slug
			)
		)
		expect(slugs).toEqual([`essai-${SUFFIXE}-bistro`, `essai-${SUFFIXE}-bistro-2`])
	})

	it('est atomique : si le compte ne peut pas être créé, le restaurant non plus', async () => {
		const create = payload.create.bind(payload)
		const nom = `Essai ${SUFFIXE} Atomique`
		;(payload as { create: unknown }).create = async (args: { collection: string }) => {
			if (args.collection === 'users') throw new Error('panne simulée')
			return create(args as never)
		}
		try {
			await expect(inscrire(payload, { email: email('atomique'), password: MDP, restaurant: nom })).rejects.toThrow(
				'panne simulée'
			)
		} finally {
			;(payload as { create: unknown }).create = create
		}
		expect((await payload.find({ collection: 'companies', where: { name: { equals: nom } }, ...o })).totalDocs).toBe(0)
	})

	it('refuse un formulaire invalide, champ par champ', async () => {
		const r = await inscrire(payload, { email: 'pas-un-email', password: 'court', restaurant: 'x' })
		expect(r.ok).toBe(false)
		if (!r.ok) expect(Object.keys(r.erreurs).sort()).toEqual(['email', 'password', 'restaurant'])
	})
})

describe("confirmation de l'email", () => {
	it('connexion refusée avant, compte vérifié et restaurant en ligne après, lien à usage unique', async () => {
		const adresse = email('alice')
		await expect(payload.login({ collection: 'users', data: { email: adresse, password: MDP } })).rejects.toThrow()
		const jeton = jetonDe(dernierEmailPour(adresse), 'verification')
		expect(await confirmerEmail(payload, jeton)).toBe(true)
		const u = await compte(adresse)
		expect(u?._verified).toBe(true)
		expect((await payload.findByID({ collection: 'companies', id: u!.company, ...o })).activated).toBe(true)
		const { user } = await payload.login({ collection: 'users', data: { email: adresse, password: MDP } })
		expect(user?.id).toBe(u!.id)
		expect(await confirmerEmail(payload, jeton)).toBe(false)
	})

	it('refuse un jeton inconnu ou mal formé', async () => {
		expect(await confirmerEmail(payload, 'a'.repeat(40))).toBe(false)
		expect(await confirmerEmail(payload, "' or 1=1 --")).toBe(false)
		expect(await confirmerEmail(payload, undefined)).toBe(false)
	})
})

describe('mot de passe oublié', () => {
	it('envoie un lien vers /admin/reinitialiser, qui change le mot de passe une seule fois', async () => {
		const adresse = email('alice')
		await demanderReinitialisation(payload, adresse)
		const e = dernierEmailPour(adresse)
		expect(e?.subject).toBe('Réinitialisez votre mot de passe - ForMenu')
		const jeton = jetonDe(e, 'reinitialiser')
		expect(jeton).toBeTruthy()
		expect(await reinitialiserMotDePasse(payload, jeton, 'Nouveau-Mdp-2026')).toBe(true)
		await expect(payload.login({ collection: 'users', data: { email: adresse, password: MDP } })).rejects.toThrow()
		expect(
			(await payload.login({ collection: 'users', data: { email: adresse, password: 'Nouveau-Mdp-2026' } })).user
		).toBeTruthy()
		expect(await reinitialiserMotDePasse(payload, jeton, 'Encore-Mdp-2026')).toBe(false)
	})

	it('confirme un compte jamais confirmé (email de confirmation perdu) et met son restaurant en ligne', async () => {
		const adresse = email('perdu')
		await inscrire(payload, { email: adresse, password: MDP, restaurant: `Essai ${SUFFIXE} Perdu` })
		await demanderReinitialisation(payload, adresse)
		expect(
			await reinitialiserMotDePasse(payload, jetonDe(dernierEmailPour(adresse), 'reinitialiser'), 'Retrouve-Mdp-2026')
		).toBe(true)
		const u = await compte(adresse)
		expect(u?._verified).toBe(true)
		expect((await payload.findByID({ collection: 'companies', id: u!.company, ...o })).activated).toBe(true)
		expect(
			(await payload.login({ collection: 'users', data: { email: adresse, password: 'Retrouve-Mdp-2026' } })).user
		).toBeTruthy()
	})

	it("n'envoie rien pour une adresse inconnue, sans erreur", async () => {
		const n = emails().length
		await expect(demanderReinitialisation(payload, email('personne'))).resolves.toBeUndefined()
		expect(emails().length).toBe(n)
	})
})

describe('limitation des tentatives', () => {
	it('5 inscriptions par minute et par IP, la 6e est refusée, puis la fenêtre glisse', () => {
		let t = 0
		const l = new Limiteur(() => t)
		for (let i = 0; i < 5; i++) expect(l.tenter('inscription', '1.2.3.4')).toBe(true)
		expect(l.tenter('inscription', '1.2.3.4')).toBe(false)
		expect(l.tenter('inscription', '5.6.7.8')).toBe(true)
		t = 60_001
		expect(l.tenter('inscription', '1.2.3.4')).toBe(true)
	})
	it('se règle par variable (FORMENU_LIMITE_INSCRIPTION=max/secondes)', () => {
		expect(regle('inscription', { FORMENU_LIMITE_INSCRIPTION: '2/30' })).toEqual({ max: 2, fenetreMs: 30_000 })
		expect(regle('motDePasseOublieEmail', { FORMENU_LIMITE_MOT_DE_PASSE_OUBLIE_EMAIL: '1/10' })).toEqual({
			max: 1,
			fenetreMs: 10_000,
		})
		expect(regle('inscription', { FORMENU_LIMITE_INSCRIPTION: 'n/importe' })).toEqual({ max: 5, fenetreMs: 60_000 })
	})
	it("lit l'IP dans l'entête choisie", () => {
		const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null })
		expect(ipDe(h({ 'x-real-ip': '9.9.9.9', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }), {})).toBe('9.9.9.9')
		expect(ipDe(h({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }), {})).toBe('1.1.1.1')
		expect(
			ipDe(h({ 'cf-connecting-ip': '3.3.3.3', 'x-real-ip': '4.4.4.4' }), { FORMENU_ENTETE_IP: 'cf-connecting-ip' })
		).toBe('3.3.3.3')
		expect(ipDe(h({}), {})).toBe('inconnue')
	})
	it('ferme les routes REST de Payload pour ces parcours', () => {
		for (const c of [
			'/api/users/forgot-password',
			'/api/users/reset-password',
			'/api/users/verify/abc',
			'/api/users/first-register',
			'/cms/create-first-user',
		])
			expect(estRouteCompteFermee(c)).toBe(true)
		for (const c of ['/api/users/login', '/api/users/me', '/api/companies', '/cms', '/cms/login'])
			expect(estRouteCompteFermee(c)).toBe(false)
		// Chemins encodés ou doublés : décodés avant le contrôle.
		for (const c of [
			'/api/users/%66irst-register',
			'/api/users/%46irst-register',
			'/api/users/first%2Dregister',
			'/api/users/%66orgot-password',
			'/api//users/reset-password',
			'/cms/%63reate-first-user',
			'/api/users/%zz',
		])
			expect(estRouteCompteFermee(c), c).toBe(true)
	})
	it('Users : routes de compte de Payload remplacées par des 404, déclarées avant celles de Payload', () => {
		const eps = payload.collections.users.config.endpoints || []
		for (const chemin of ['/first-register', '/forgot-password', '/reset-password', '/verify/:id']) {
			const premiere = eps.find(e => e.method === 'post' && e.path === chemin)
			const toutes = eps.filter(e => e.method === 'post' && e.path === chemin)
			expect(toutes.length, chemin).toBe(2)
			expect(premiere, chemin).toBe(toutes[0])
			expect(eps.indexOf(premiere!), chemin).toBeLessThan(eps.indexOf(toutes[1]))
		}
	})
	it('Users : ni création de compte ni mot de passe oublié hors API locale (REST, GraphQL), même avec overrideAccess', async () => {
		const adresse = email('rest')
		for (const api of ['REST', 'GraphQL'] as const) {
			const req = await createLocalReq({}, payload)
			req.payloadAPI = api
			await expect(
				payload.create({
					collection: 'users',
					data: { email: adresse, password: MDP, role: 'superadmin' } as never,
					overrideAccess: true,
					req,
					disableVerificationEmail: true,
				})
			).rejects.toThrow('Introuvable')
			const req2 = await createLocalReq({}, payload)
			req2.payloadAPI = api
			await expect(
				payload.forgotPassword({ collection: 'users', data: { email: adresse }, req: req2 })
			).rejects.toThrow('Introuvable')
			const req3 = await createLocalReq({}, payload)
			req3.payloadAPI = api
			await expect(
				payload.resetPassword({
					collection: 'users',
					data: { token: 'x', password: MDP },
					overrideAccess: true,
					req: req3,
				})
			).rejects.toThrow('Introuvable')
		}
		expect(await compte(adresse)).toBeUndefined()
	})
})
