/**
 * Parité des données : ce que le seed met dans Payload est exactement le jeu extrait de Strapi
 * (seed/demo/donnees.json) : mêmes ids, champs, relations, ordres et dates, mêmes fichiers.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import {
	lireDonnees,
	problemesProduction,
	reinitialisationDemandee,
	semer,
	supprimerTypesDeTest,
	TYPES_DE_TEST,
} from '../../scripts/seed/index'
import { ALLERGENES } from '../../src/payload/champs'
import { type Monde, payloadDeTest, preparerMonde } from './aide'

let payload: Payload
let m: Monde
const d = lireDonnees()
const o = { overrideAccess: true, depth: 0, pagination: false } as const
const u = { overrideAccess: true, depth: 0 } as const
const rel = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v ?? null))
const iso = (v: unknown) => new Date(v as string).toISOString()

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
})

describe('seed du restaurant de démo', () => {
	it('restaurant : mêmes champs que Strapi, sans abonnement, en ligne et marqué démo', async () => {
		const c = await payload.findByID({ collection: 'companies', id: d.restaurant.id, depth: 0, overrideAccess: true })
		const r = d.restaurant
		expect({ ...c, content: undefined }).toMatchObject({
			name: r.name,
			description: r.description,
			street: r.street,
			postcode: r.postcode,
			city: r.city,
			country: r.country,
			slug: r.slug,
			color: r.color,
			activated: true,
			isDemo: true,
		})
		expect(c.content).toMatchObject({ ...r.content })
		expect(iso(c.createdAt)).toBe(r.createdAt)
		expect(iso(c.updatedAt)).toBe(r.updatedAt)
		expect(Object.keys(c).some(k => k.startsWith('suscribe'))).toBe(false)
	})

	it('accueil du site (global)', async () => {
		const s = await payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true })
		expect(s).toMatchObject(d.site)
	})

	it('catégories : mêmes ids (URL des QR codes), parents, cartes, icônes, profondeurs et ordre', async () => {
		const { docs } = await payload.find({ collection: 'categories', where: { company: { equals: 1 } }, ...o })
		// Ordre par défaut : order puis id, comme Strapi.
		const attendu = [...d.categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id)
		expect(docs.map(c => c.id)).toEqual(attendu.map(c => c.id))
		for (const c of attendu) {
			const p = docs.find(x => x.id === c.id)!
			expect([p.name, p.order, p.depth, rel(p.parent), rel(p.menu), rel(p.icon)]).toEqual([
				c.name,
				c.order,
				c.depth,
				c.parent,
				c.menu,
				c.icon,
			])
			expect([iso(p.createdAt), iso(p.updatedAt)]).toEqual([c.createdAt, c.updatedAt])
		}
		expect(docs.map(c => c.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 10, 11, 12])
	})

	it('plats : prix inchangés, 14 allergènes et régimes identiques, relations, ordre des ingrédients, dates', async () => {
		const { docs } = await payload.find({ collection: 'dishes', where: { company: { equals: 1 } }, ...o })
		const attendu = [...d.dishes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id)
		expect(docs.map(p => p.id)).toEqual(attendu.map(p => p.id))
		for (const a of attendu) {
			const p = docs.find(x => x.id === a.id)!
			expect(p.price).toBe(a.price)
			expect([p.name, p.description, p.activated, p.order, p.isSideDish]).toEqual([
				a.name,
				a.description,
				a.activated,
				a.order,
				a.isSideDish,
			])
			for (const nom of ALLERGENES) expect(p.allergens?.[nom], `${a.id} ${nom}`).toBe(a.allergens[nom])
			expect(p.diet).toMatchObject(a.diet)
			expect([rel(p.category), rel(p.parentDish), rel(p.typeDish), rel(p.image)]).toEqual([
				a.category,
				a.parentDish,
				a.typeDish,
				a.image,
			])
			expect((p.ingredients ?? []).map(rel)).toEqual(a.ingredients)
			expect([iso(p.createdAt), iso(p.updatedAt)]).toEqual([a.createdAt, a.updatedAt])
		}
	})

	it('ingrédients, cartes et types de plat', async () => {
		const ing = await payload.find({ collection: 'ingredients', where: { company: { equals: 1 } }, ...o })
		expect(ing.docs.map(i => [i.id, i.name, i.activated, iso(i.createdAt)])).toEqual(
			d.ingredients.map(i => [i.id, i.name, i.activated, i.createdAt])
		)
		const menus = await payload.find({ collection: 'menus', where: { company: { equals: 1 } }, ...o })
		expect(menus.docs.map(x => [x.id, x.title, x.description, x.activated, iso(x.createdAt)])).toEqual(
			d.menus.map(x => [x.id, x.title, x.description, x.activated, x.createdAt])
		)
		// Types du jeu de démo seulement : le seed ne supprime aucun type commun, hormis les types de test de Strapi
		// inutilisés (TYPES_DE_TEST, test plus bas).
		const types = await payload.find({
			collection: 'type-dishes',
			where: { id: { in: d.typeDishes.map(t => t.id) } },
			...o,
		})
		expect(types.docs.map(t => [t.id, t.name, t.color, rel(t.icon)])).toEqual(
			d.typeDishes.map(t => [t.id, t.name, t.color, t.icon])
		)
	})

	it('médias : mêmes ids, octets identiques aux originaux R2, communs sans restaurant', async () => {
		const empreintes = JSON.parse(readFileSync(path.resolve('seed/demo/medias.sha256.json'), 'utf8'))
		const { docs } = await payload.find({ collection: 'media', where: { id: { in: d.files.map(f => f.id) } }, ...o })
		expect(docs.map(x => x.id)).toEqual(d.files.map(f => f.id))
		for (const f of d.files) {
			const doc = docs.find(x => x.id === f.id)!
			const nom = path.basename(new URL(f.url).pathname)
			expect(doc.filename).toBe(nom)
			expect(rel(doc.company)).toBe(f.commun ? null : 1)
			const octets = readFileSync(path.resolve(process.env.FORMENU_FICHIERS as string, 'media', nom))
			expect(createHash('sha256').update(octets).digest('hex')).toBe(empreintes[nom])
		}
	})

	it('articles de blog publiés, Markdown inchangé', async () => {
		const { docs } = await payload.find({ collection: 'blog-articles', ...o, overrideAccess: false })
		expect(docs.map(a => a.slug).sort()).toEqual(d.blogArticles.map(a => a.slug).sort())
		for (const a of d.blogArticles) expect(docs.find(x => x.slug === a.slug)!.content).toBe(a.content)
	})

	it('les séquences sont recalées : une nouvelle catégorie ne reprend aucun id existant', async () => {
		const c = await payload.create({
			collection: 'categories',
			data: { name: 'nouvelle', company: 1 },
			overrideAccess: true,
		})
		expect(c.id).toBeGreaterThan(12)
		await payload.delete({ collection: 'categories', id: c.id, overrideAccess: true })
	})

	it("relancé après d'autres inscriptions : types de plat, médias communs et comptes rattachés intacts", async () => {
		// Un autre restaurant (B) se sert d'un type de plat et d'une icône commune du jeu de démo.
		await payload.update({ collection: 'dishes', id: m.B.platActif, data: { typeDish: 2 }, ...u })
		await payload.update({ collection: 'categories', id: m.B.categorie, data: { icon: 3 }, ...u })
		await semer(payload, { journal: () => {} })
		const plat = await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...u })
		const categorie = await payload.findByID({ collection: 'categories', id: m.B.categorie, ...u })
		expect([rel(plat.typeDish), rel(plat.image), plat.price]).toEqual([2, m.B.media, 10])
		expect(rel(categorie.icon)).toBe(3)
		// Le compte rattaché au restaurant de démo l'est toujours, même sans FORMENU_DEMO_*.
		const a = await payload.findByID({ collection: 'users', id: m.A.user.id, ...u })
		expect(rel(a.company)).toBe(1)
		// Le jeu de démo est bien remis : types de plat et médias communs au complet.
		const types = await payload.find({
			collection: 'type-dishes',
			where: { id: { in: d.typeDishes.map(t => t.id) } },
			...u,
		})
		expect(types.docs.map(t => [t.id, t.name, rel(t.icon)])).toEqual(d.typeDishes.map(t => [t.id, t.name, t.icon]))
		expect(
			(
				await payload.count({
					collection: 'media',
					where: { id: { in: d.files.map(f => f.id) } },
					overrideAccess: true,
				})
			).totalDocs
		).toBe(d.files.length)
	})

	it('types de plat de test de Strapi : supprimés par le seed, sauf celui dont un plat se sert', async () => {
		// Base semée avant leur retrait du jeu de démo (beta) : les cinq types sont encore là.
		for (const t of TYPES_DE_TEST) {
			const existe = (
				await payload.count({ collection: 'type-dishes', where: { id: { equals: t.id } }, overrideAccess: true })
			).totalDocs
			if (!existe) await payload.create({ collection: 'type-dishes', data: { id: t.id, name: t.name } as never, ...u })
		}
		const avant = rel((await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...u })).typeDish)
		await payload.update({ collection: 'dishes', id: m.B.platActif, data: { typeDish: 7 }, ...u })
		const journal: string[] = []
		await semer(payload, { journal: x => journal.push(x) })
		const restants = async () =>
			(
				await payload.find({
					collection: 'type-dishes',
					where: { id: { in: TYPES_DE_TEST.map(t => t.id) } },
					...o,
				})
			).docs.map(t => t.id)
		expect(await restants()).toEqual([7])
		expect(rel((await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...u })).typeDish)).toBe(7)
		expect(journal.join('\n')).toMatch(/type de plat de test 7 .* gardé, 1 plat/)
		// Plus aucun plat ne s'en sert : le passage suivant le supprime.
		await payload.update({ collection: 'dishes', id: m.B.platActif, data: { typeDish: avant as number | null }, ...u })
		expect(await supprimerTypesDeTest(payload, () => {})).toEqual([7])
		expect(await restants()).toEqual([])
	})

	it('compte déjà créé : le seed relancé ne réécrit pas son mot de passe, sauf option explicite', async () => {
		const email = 'seed-compte@test.formenu.localhost'
		const connecte = async (password: string) =>
			payload.login({ collection: 'users', data: { email, password } }).then(
				r => Boolean(r.user),
				() => false
			)
		const avant = { email: process.env.FORMENU_DEMO_EMAIL, motDePasse: process.env.FORMENU_DEMO_PASSWORD }
		await payload.delete({ collection: 'users', where: { email: { equals: email } }, ...u })
		try {
			process.env.FORMENU_DEMO_EMAIL = email
			process.env.FORMENU_DEMO_PASSWORD = 'Premier-Mot-De-Passe-2026!'
			await semer(payload, { journal: () => {} })
			expect(await connecte('Premier-Mot-De-Passe-2026!')).toBe(true)

			// Relance avec une autre valeur dans l'environnement (ou la même, restée là après un changement dans /cms) :
			// le profil est remis, le mot de passe du compte ne bouge pas.
			process.env.FORMENU_DEMO_PASSWORD = 'Autre-Mot-De-Passe-2026!'
			await payload.update({
				collection: 'users',
				where: { email: { equals: email } },
				data: { firstname: 'Modifié', company: null },
				...u,
			})
			await semer(payload, { journal: () => {} })
			expect(await connecte('Autre-Mot-De-Passe-2026!')).toBe(false)
			expect(await connecte('Premier-Mot-De-Passe-2026!')).toBe(true)
			const { docs } = await payload.find({ collection: 'users', where: { email: { equals: email } }, ...u })
			expect([docs[0].role, rel(docs[0].company), docs[0].firstname ?? null]).toEqual(['restaurateur', 1, null])

			// Option explicite : le mot de passe est remis à la valeur de l'environnement.
			await semer(payload, { journal: () => {}, reinitialiserMotsDePasse: true })
			expect(await connecte('Autre-Mot-De-Passe-2026!')).toBe(true)
			expect(await connecte('Premier-Mot-De-Passe-2026!')).toBe(false)
		} finally {
			for (const [nom, valeur] of [
				['FORMENU_DEMO_EMAIL', avant.email],
				['FORMENU_DEMO_PASSWORD', avant.motDePasse],
			] as const) {
				if (valeur === undefined) delete process.env[nom]
				else process.env[nom] = valeur
			}
			await payload.delete({ collection: 'users', where: { email: { equals: email } }, ...u })
		}
	})

	it('--reinitialiser-mots-de-passe : option de la ligne de commande ou variable du compose, rien par défaut', () => {
		expect(reinitialisationDemandee(['node', 'seed', '--production'], {})).toBe(false)
		expect(reinitialisationDemandee(['node', 'seed', '--reinitialiser-mots-de-passe'], {})).toBe(true)
		expect(reinitialisationDemandee(['node', 'seed'], { FORMENU_SEED_REINITIALISER_MOTS_DE_PASSE: '1' })).toBe(true)
		expect(reinitialisationDemandee(['node', 'seed'], { FORMENU_SEED_REINITIALISER_MOTS_DE_PASSE: '0' })).toBe(false)
	})

	it('--production refuse sans S3, sans super-admin ou sur une base poussée', () => {
		const complet = {
			S3_BUCKET: 'b',
			S3_ENDPOINT: 'e',
			S3_ACCESS_KEY_ID: 'k',
			S3_SECRET_ACCESS_KEY: 's',
			FORMENU_SUPERADMIN_EMAIL: 'x',
			FORMENU_SUPERADMIN_PASSWORD: 'y',
			FORMENU_DB_PUSH: '0',
		}
		expect(problemesProduction(complet)).toEqual([])
		expect(problemesProduction({ ...complet, S3_BUCKET: undefined }).join()).toMatch(/S3_BUCKET/)
		expect(problemesProduction({ ...complet, FORMENU_SUPERADMIN_PASSWORD: '' }).join()).toMatch(/super-admin/)
		expect(problemesProduction({ ...complet, FORMENU_DB_PUSH: undefined }).join()).toMatch(/FORMENU_DB_PUSH/)
	})

	it('aucune donnée de compte dans le jeu de démo', () => {
		expect(readFileSync(path.resolve('seed/demo/donnees.json'), 'utf8')).not.toMatch(/@|password|hash|token|suscribe/i)
	})
})
