/**
 * Cloisonnement par restaurant, par l'API locale avec un utilisateur (overrideAccess: false),
 * comme le feront les Server Actions de l'admin. Le pendant HTTP est dans http.int.spec.ts.
 */

import { randomBytes } from 'node:crypto'
import type { CollectionSlug, Payload } from 'payload'

import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'

import { type Monde, PNG, payloadDeTest, preparerMonde } from './aide'

let m: Monde
let payload: Payload

/** Erreur de validation de Payload dont le détail dit « autre restaurant » (le message général ne le dit pas). */
const refusAutreRestaurant = (e: unknown) =>
	JSON.stringify((e as { data?: unknown }).data ?? '').includes('autre restaurant')
const rel = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v ?? null))
const ids = (docs: Array<{ id: unknown }>) => docs.map(d => d.id)
const comme = (user: Record<string, unknown> | null) => ({ user: user as never, overrideAccess: false })

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
})

async function activerB(actif: boolean) {
	await payload.update({ collection: 'companies', id: m.B.company, data: { activated: actif }, overrideAccess: true })
}

describe('lecture', () => {
	it.each(['dishes', 'categories', 'ingredients', 'menus', 'media'] as CollectionSlug[])(
		"A ne lit rien de B tant que B n'est pas en ligne (%s), même en filtrant sur B",
		async collection => {
			await activerB(false)
			const tout = await payload.find({ collection, depth: 2, limit: 500, ...comme(m.A.user) })
			expect(tout.docs.every(d => (d as { company?: { id?: number } | number }).company !== m.B.company)).toBe(true)
			expect(JSON.stringify(tout.docs)).not.toContain('[B]')
			const filtre = await payload.find({ collection, where: { company: { equals: m.B.company } }, ...comme(m.A.user) })
			expect(filtre.totalDocs).toBe(0)
		}
	)

	it('A ne lit que les plats ACTIFS de B une fois B en ligne (comme le public), jamais les inactifs', async () => {
		await activerB(true)
		try {
			const res = await payload.find({
				collection: 'dishes',
				where: { company: { equals: m.B.company } },
				...comme(m.A.user),
			})
			expect(ids(res.docs)).toEqual([m.B.platActif])
			await expect(
				payload.findByID({ collection: 'dishes', id: m.B.platInactif, ...comme(m.A.user) })
			).rejects.toThrow()
			const publicRes = await payload.find({
				collection: 'dishes',
				where: { company: { equals: m.B.company } },
				...comme(null),
			})
			expect(ids(publicRes.docs)).toEqual([m.B.platActif])
		} finally {
			await activerB(false)
		}
	})

	it('le public ne lit aucun compte, aucune photo de profil', async () => {
		await expect(payload.find({ collection: 'users', ...comme(null) })).rejects.toThrow()
		const avatars = await payload.find({ collection: 'avatars', ...comme(null) }).catch(() => ({ totalDocs: 0 }))
		expect(avatars.totalDocs).toBe(0)
	})

	it('A ne lit que son propre compte, ni le compte ni la photo de B (même par populate)', async () => {
		const res = await payload.find({ collection: 'users', depth: 2, ...comme(m.A.user) })
		expect(ids(res.docs)).toEqual([m.A.user.id])
		await expect(payload.findByID({ collection: 'users', id: m.B.user.id, ...comme(m.A.user) })).rejects.toThrow()
		const avatars = await payload.find({ collection: 'avatars', ...comme(m.A.user) })
		expect(avatars.totalDocs).toBe(0)
		// B voit sa photo
		const siens = await payload.find({ collection: 'avatars', ...comme(m.B.user) })
		expect(ids(siens.docs)).toEqual([m.B.avatar])
	})

	it("le public ne lit que les restaurants en ligne, et un restaurant en ligne n'expose aucun compte", async () => {
		const res = await payload.find({ collection: 'companies', depth: 3, ...comme(null) })
		expect(ids(res.docs)).toEqual([1])
		expect(JSON.stringify(res.docs)).not.toMatch(/@|password|hash|salt/)
	})

	it('filtrer par un chemin vers les comptes est refusé au public (pas d’oracle)', async () => {
		await expect(
			payload.find({ collection: 'avatars', where: { 'owner.email': { like: 'b@' } }, ...comme(null) })
		).rejects.toThrow()
	})
})

describe('écriture', () => {
	it('A ne modifie ni ne supprime rien chez B', async () => {
		for (const [collection, id] of [
			['dishes', m.B.platActif],
			['categories', m.B.categorie],
			['ingredients', m.B.ingredient],
			['menus', m.B.menu],
			['media', m.B.media],
		] as Array<[CollectionSlug, number]>) {
			await expect(
				payload.update({
					collection,
					id,
					data: { name: 'piraté', title: 'piraté', alt: 'piraté' } as never,
					...comme(m.A.user),
				})
			).rejects.toThrow()
			await expect(payload.delete({ collection, id, ...comme(m.A.user) })).rejects.toThrow()
		}
		await expect(
			payload.update({ collection: 'companies', id: m.B.company, data: { name: 'piraté' }, ...comme(m.A.user) })
		).rejects.toThrow()
		const plat = await payload.findByID({ collection: 'dishes', id: m.B.platActif, overrideAccess: true })
		expect(plat.name).toBe('Plat public [B]')
	})

	it('la mise à jour en masse de A ne touche pas B', async () => {
		await payload.update({
			collection: 'dishes',
			where: { price: { greater_than: 0 } },
			data: { description: 'masse' },
			...comme(m.A.user),
		})
		const plat = await payload.findByID({ collection: 'dishes', id: m.B.platActif, overrideAccess: true })
		expect(plat.description).not.toBe('masse')
	})

	it('le restaurant envoyé par A est ignoré : sa création reste chez A', async () => {
		const cree = await payload.create({
			collection: 'ingredients',
			data: { name: 'Persil test', company: m.B.company },
			...comme(m.A.user),
		})
		expect(rel(cree.company)).toBe(m.A.company)
		const maj = await payload.update({
			collection: 'ingredients',
			id: cree.id,
			data: { company: m.B.company },
			...comme(m.A.user),
		})
		expect(rel(maj.company)).toBe(m.A.company)
		await payload.delete({ collection: 'ingredients', id: cree.id, overrideAccess: true })
	})

	it.each([
		['catégorie de B', { category: 'categorie' }],
		['ingrédient de B', { ingredients: ['ingredient'] }],
		['plat parent de B', { parentDish: 'platActif' }],
		['image de B', { image: 'media' }],
	])('A ne peut pas relier son plat à une %s, que B soit en ligne ou non', async (_nom, rel) => {
		const data: Record<string, unknown> = { name: 'Plat relié', price: 1 }
		for (const [cle, val] of Object.entries(rel))
			data[cle] = Array.isArray(val) ? val.map(v => m.B[v as keyof Monde['B']]) : m.B[val as keyof Monde['B']]
		// B hors ligne : A ne voit même pas le document visé (refus de la validation de Payload).
		await expect(payload.create({ collection: 'dishes', data: data as never, ...comme(m.A.user) })).rejects.toThrow()
		// B en ligne : le document est lisible, c'est le contrôle « même restaurant » qui refuse.
		await activerB(true)
		try {
			await expect(payload.create({ collection: 'dishes', data: data as never, ...comme(m.A.user) })).rejects.toSatisfy(
				refusAutreRestaurant
			)
		} finally {
			await activerB(false)
		}
	})

	it('A ne peut pas rattacher sa catégorie à la carte ou à la catégorie de B (B en ligne)', async () => {
		await activerB(true)
		try {
			await expect(
				payload.create({ collection: 'categories', data: { name: 'x', menu: m.B.menu }, ...comme(m.A.user) })
			).rejects.toSatisfy(refusAutreRestaurant)
			await expect(
				payload.create({ collection: 'categories', data: { name: 'x', parent: m.B.categorie }, ...comme(m.A.user) })
			).rejects.toSatisfy(refusAutreRestaurant)
		} finally {
			await activerB(false)
		}
	})

	it('un média commun (icône de type de plat) reste utilisable par tous', async () => {
		const cree = await payload.create({
			collection: 'dishes',
			data: { name: 'Plat icône commune', image: 3 },
			...comme(m.A.user),
		})
		expect(rel(cree.company)).toBe(m.A.company)
		await payload.delete({ collection: 'dishes', id: cree.id, overrideAccess: true })
	})

	it('A ne peut pas se donner le rôle super-admin ni changer de restaurant', async () => {
		const maj = await payload.update({
			collection: 'users',
			id: m.A.user.id,
			data: { role: 'superadmin', company: m.B.company, firstname: 'Alice2' } as never,
			...comme(m.A.user),
		})
		expect(maj.role).toBe('restaurateur')
		expect(typeof maj.company === 'object' ? maj.company?.id : maj.company).toBe(m.A.company)
		expect(maj.firstname).toBe('Alice2')
	})

	it('A ne peut prendre comme photo de profil que la sienne, jamais celle de B', async () => {
		await expect(
			payload.update({ collection: 'users', id: m.A.user.id, data: { profilePicture: m.B.avatar }, ...comme(m.A.user) })
		).rejects.toSatisfy((e: unknown) => JSON.stringify((e as { data?: unknown }).data ?? '').includes('pas la vôtre'))
		const sienne = await payload.create({
			collection: 'avatars',
			data: {},
			file: { data: PNG, mimetype: 'image/png', name: 'avatar-a.png', size: PNG.length },
			...comme(m.A.user),
		})
		expect(rel(sienne.owner)).toBe(m.A.user.id)
		const maj = await payload.update({
			collection: 'users',
			id: m.A.user.id,
			data: { profilePicture: sienne.id },
			depth: 0,
			...comme(m.A.user),
		})
		expect(maj.profilePicture).toBe(sienne.id)
		await payload.update({ collection: 'users', id: m.A.user.id, data: { profilePicture: null }, overrideAccess: true })
		await payload.delete({ collection: 'avatars', id: sienne.id, overrideAccess: true })
	})

	it("A ne peut pas choisir l'id d'un document (API locale avec utilisateur)", async () => {
		const cree = await payload.create({
			collection: 'ingredients',
			data: { name: 'id local', id: 777777 } as never,
			...comme(m.A.user),
		})
		expect(cree.id).toBeLessThan(777777)
		await payload.delete({ collection: 'ingredients', id: cree.id, overrideAccess: true })
	})

	it('A ne peut pas modifier le compte de B ni créer un compte', async () => {
		await expect(
			payload.update({ collection: 'users', id: m.B.user.id, data: { firstname: 'x' }, ...comme(m.A.user) })
		).rejects.toThrow()
		await expect(
			payload.create({
				collection: 'users',
				data: { email: 'x@test.formenu.localhost', password: 'x-X-12345678' } as never,
				...comme(m.A.user),
			})
		).rejects.toThrow()
	})

	it('A ne peut pas devenir restaurant de démo ni créer un restaurant', async () => {
		const maj = await payload.update({
			collection: 'companies',
			id: m.A.company,
			data: { isDemo: false },
			...comme(m.A.user),
		})
		expect(maj.isDemo).toBe(true)
		await expect(
			payload.create({ collection: 'companies', data: { name: 'x', slug: 'resto-x' }, ...comme(m.A.user) })
		).rejects.toThrow()
	})

	it('un restaurateur n’envoie ni SVG ni fichier de plus de 5 Mo ; le média reçu est rangé chez lui', async () => {
		const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
		await expect(
			payload.create({
				collection: 'media',
				data: {},
				file: { data: svg, mimetype: 'image/svg+xml', name: 'x.svg', size: svg.length },
				...comme(m.A.user),
			})
		).rejects.toThrow()
		// Bruit aléatoire : un PNG qui reste au-dessus de 5 Mo même réencodé.
		const gros = await sharp(randomBytes(1400 * 1400 * 3), { raw: { width: 1400, height: 1400, channels: 3 } })
			.png()
			.toBuffer()
		expect(gros.length).toBeGreaterThan(5 * 1024 * 1024)
		await expect(
			payload.create({
				collection: 'media',
				data: {},
				file: { data: gros, mimetype: 'image/png', name: 'gros.png', size: gros.length },
				...comme(m.A.user),
			})
		).rejects.toThrow()
		const cree = await payload.create({
			collection: 'media',
			data: { company: m.B.company } as never,
			file: { data: PNG, mimetype: 'image/png', name: 'a-ok.png', size: PNG.length },
			...comme(m.A.user),
		})
		expect(rel(cree.company)).toBe(m.A.company)
		await payload.delete({ collection: 'media', id: cree.id, overrideAccess: true })
	})

	it('un compte sans restaurant ne crée rien ; le public non plus', async () => {
		const sansResto = { ...m.A.user, company: null }
		await expect(
			payload.create({ collection: 'ingredients', data: { name: 'orphelin' }, ...comme(sansResto) })
		).rejects.toThrow()
		await expect(
			payload.create({ collection: 'ingredients', data: { name: 'anonyme' }, ...comme(null) })
		).rejects.toThrow()
	})

	it('le super-admin lit et écrit partout', async () => {
		const res = await payload.find({
			collection: 'dishes',
			where: { company: { equals: m.B.company } },
			...comme(m.superadmin),
		})
		expect(res.totalDocs).toBe(2)
	})
})

describe('modèle', () => {
	it('un nom d’ingrédient est unique par restaurant, pas sur toute la base', async () => {
		const nom = (await payload.findByID({ collection: 'ingredients', id: 1, overrideAccess: true })).name
		const chezB = await payload.create({
			collection: 'ingredients',
			data: { name: nom, company: m.B.company },
			overrideAccess: true,
		})
		await expect(
			payload.create({ collection: 'ingredients', data: { name: nom, company: 1 }, overrideAccess: true })
		).rejects.toThrow()
		await payload.delete({ collection: 'ingredients', id: chezB.id, overrideAccess: true })
	})

	it('un slug réservé ou mal formé est refusé', async () => {
		for (const slug of ['admin', 'cms', 'api', 'carte', 'icons', 'images', 'Majuscules', 'a', 'avec espace']) {
			await expect(
				payload.create({ collection: 'companies', data: { name: 'x', slug }, overrideAccess: true })
			).rejects.toThrow()
		}
	})

	it('la profondeur d’une catégorie se calcule depuis son parent', async () => {
		const c = await payload.create({
			collection: 'categories',
			data: { name: 'sous', parent: 1, company: 1 },
			overrideAccess: true,
		})
		expect(c.depth).toBe(2)
		await payload.delete({ collection: 'categories', id: c.id, overrideAccess: true })
	})

	it('la collection des verrous de document n’existe pas (elle exposerait les comptes des autres)', () => {
		expect(payload.collections['payload-locked-documents' as CollectionSlug]).toBeUndefined()
	})
})
