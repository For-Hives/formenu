/**
 * Liste publique de app.formenu.fr (décision du 03/11/2026) : l'accueil de la carte ne liste que le restaurant
 * de démo et les restaurants en ligne qui l'ont accepté (`listePublique`). Seul le restaurateur du restaurant,
 * ou le super-admin, change ce choix ; la carte d'un restaurant non listé reste ouverte à son adresse.
 */
import type { Payload } from 'payload'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { idDuSlug, lireRestaurant, lireRestaurants } from '../../src/lib/carte/services/lecture'
import * as ops from '../../src/lib/gestion/serveur/operations'
import { type Monde, payloadDeTest, preparerMonde } from './aide'

let m: Monde
let payload: Payload
const o = { overrideAccess: true, depth: 0 } as const
const comme = (user: Record<string, unknown> | null) => ({ user: user as never, overrideAccess: false as const })
const slugsListes = async () => (await lireRestaurants(payload)).map((r: { slug: string }) => r.slug)
const etatB = async () =>
	(await payload.findByID({ collection: 'companies', id: m.B.company, ...o })) as unknown as {
		listePublique?: boolean
		activated?: boolean
	}
const etatA = async () =>
	(await payload.findByID({ collection: 'companies', id: m.A.company, ...o })) as unknown as { listePublique?: boolean }

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
})

afterEach(async () => {
	await payload.update({
		collection: 'companies',
		id: m.B.company,
		data: { activated: false, listePublique: false },
		...o,
	})
	await payload.update({ collection: 'companies', id: m.A.company, data: { listePublique: false }, ...o })
	await payload.update({
		collection: 'menus',
		id: m.B.menu,
		data: { activated: true, availableFrom: null, availableTo: null },
		...o,
	})
})

describe('accueil de la carte', () => {
	it('un restaurant naît non listé', async () => {
		expect((await etatB()).listePublique).toBe(false)
	})

	it('le restaurant de démo est listé sans accord', async () => {
		expect((await etatA()).listePublique).toBe(false)
		expect(await slugsListes()).toEqual(['le-cormoran-bleu'])
	})

	it('en ligne sans accord : ouvert à son adresse, absent de la liste', async () => {
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, ...o })
		expect(await idDuSlug(payload, 'restaurant-b')).toBe(m.B.company)
		expect(await lireRestaurant(payload, m.B.company)).toHaveLength(1)
		expect(await slugsListes()).toEqual(['le-cormoran-bleu'])
	})

	it('en ligne avec accord : listé', async () => {
		await payload.update({
			collection: 'companies',
			id: m.B.company,
			data: { activated: true, listePublique: true },
			...o,
		})
		expect(await slugsListes()).toEqual(['le-cormoran-bleu', 'restaurant-b'])
	})

	it('sans carte disponible aujourd’hui : absent de la liste, toujours ouvert à son adresse', async () => {
		await payload.update({
			collection: 'companies',
			id: m.B.company,
			data: { activated: true, listePublique: true },
			...o,
		})
		// Sa seule carte désactivée.
		await payload.update({ collection: 'menus', id: m.B.menu, data: { activated: false }, ...o })
		expect(await slugsListes()).toEqual(['le-cormoran-bleu'])
		expect(await idDuSlug(payload, 'restaurant-b')).toBe(m.B.company)

		// Activée, mais hors de ses dates (jours inclus, heure de Paris).
		await payload.update({
			collection: 'menus',
			id: m.B.menu,
			data: { activated: true, availableFrom: '2026-12-01T12:00:00.000Z', availableTo: '2026-12-31T12:00:00.000Z' },
			...o,
		})
		const avant = new Date('2026-11-30T22:59:00Z') // 23 h 59 le 30 novembre à Paris
		const premierJour = new Date('2026-11-30T23:00:00Z') // minuit le 1er décembre à Paris
		const apres = new Date('2027-01-01T00:00:00Z') // 1 h le 1er janvier à Paris
		const slugs = async (maintenant: Date) =>
			(await lireRestaurants(payload, maintenant)).map((r: { slug: string }) => r.slug)
		expect(await slugs(avant)).toEqual(['le-cormoran-bleu'])
		expect(await slugs(premierJour)).toEqual(['le-cormoran-bleu', 'restaurant-b'])
		expect(await slugs(new Date('2026-12-31T22:59:00Z'))).toEqual(['le-cormoran-bleu', 'restaurant-b'])
		expect(await slugs(apres)).toEqual(['le-cormoran-bleu'])
	})

	it('accord sans être en ligne : toujours absent', async () => {
		await payload.update({
			collection: 'companies',
			id: m.B.company,
			data: { activated: false, listePublique: true },
			...o,
		})
		expect(await slugsListes()).toEqual(['le-cormoran-bleu'])
		expect(await idDuSlug(payload, 'restaurant-b')).toBeNull()
	})
})

describe('qui peut changer le choix', () => {
	it('le restaurateur de B, par l’admin (opération), et seulement chez lui', async () => {
		const ctxB = { payload, user: m.B.user as ops.Utilisateur }
		expect(await ops.visibiliteDuRestaurant(ctxB)).toEqual({
			listePublique: false,
			enLigne: false,
			slug: 'restaurant-b',
		})
		expect(await ops.majListePublique(ctxB, true)).toEqual({
			listePublique: true,
			enLigne: false,
			slug: 'restaurant-b',
		})
		expect((await etatB()).listePublique).toBe(true)
		expect((await etatA()).listePublique).toBe(false)
		await ops.majListePublique(ctxB, false)
		expect((await etatB()).listePublique).toBe(false)
	})

	it('une valeur qui n’est pas un booléen est refusée', async () => {
		const ctxB = { payload, user: m.B.user as ops.Utilisateur }
		for (const v of ['true', 1, null, undefined, { id: m.A.company }]) {
			await expect(ops.majListePublique(ctxB, v)).rejects.toBeInstanceOf(ops.ErreurAdmin)
		}
		expect((await etatB()).listePublique).toBe(false)
	})

	it('le super-admin sans restaurant n’a pas d’onglet (aucun restaurant)', async () => {
		await expect(ops.visibiliteDuRestaurant({ payload, user: m.superadmin as ops.Utilisateur })).rejects.toBeInstanceOf(
			ops.ErreurAdmin
		)
	})

	it('A ne change pas le choix de B (API locale avec ses droits)', async () => {
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, ...o })
		await expect(
			payload.update({ collection: 'companies', id: m.B.company, data: { listePublique: true }, ...comme(m.A.user) })
		).rejects.toBeTruthy()
		// Mise à jour en masse filtrée sur B : aucun document modifiable.
		const masse = await payload.update({
			collection: 'companies',
			where: { id: { equals: m.B.company } },
			data: { listePublique: true },
			...comme(m.A.user),
		})
		expect(masse.docs).toHaveLength(0)
		expect((await etatB()).listePublique).toBe(false)
	})

	it('le public ne change rien', async () => {
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, ...o })
		await expect(
			payload.update({ collection: 'companies', id: m.B.company, data: { listePublique: true }, ...comme(null) })
		).rejects.toBeTruthy()
		expect((await etatB()).listePublique).toBe(false)
	})

	it('à la création, le champ est ignoré pour tout autre que le super-admin (accès du champ)', async () => {
		const champ = (await import('../../src/payload/collections/Companies')).Companies.fields.find(
			f => 'name' in f && f.name === 'listePublique'
		) as { access?: { create?: (a: unknown) => boolean; update?: (a: unknown) => boolean } }
		const req = (user: unknown) => ({ user }) as never
		expect(champ.access?.create?.({ req: req(m.B.user) })).toBe(false)
		expect(champ.access?.create?.({ req: req(m.superadmin) })).toBe(true)
		expect(champ.access?.update?.({ req: req(m.B.user), id: m.B.company, doc: { id: m.B.company } })).toBe(true)
		expect(champ.access?.update?.({ req: req(m.B.user), id: m.A.company, doc: { id: m.A.company } })).toBe(false)
		expect(champ.access?.update?.({ req: req(m.B.user) })).toBe(false)
		expect(champ.access?.update?.({ req: req(null), id: m.B.company, doc: { id: m.B.company } })).toBe(false)
		expect(champ.access?.update?.({ req: req(m.superadmin), id: m.A.company, doc: { id: m.A.company } })).toBe(true)
	})

	it('le super-admin peut changer le choix (API locale avec ses droits)', async () => {
		await payload.update({
			collection: 'companies',
			id: m.B.company,
			data: { listePublique: true },
			...comme(m.superadmin),
		})
		expect((await etatB()).listePublique).toBe(true)
	})
})
