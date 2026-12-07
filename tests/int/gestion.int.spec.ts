/**
 * Admin des restaurateurs (lots L6-L7) : les opérations appelées par les Server Actions.
 *
 * 1. Les données remises au format de l'ancienne API sont celles que l'ancien Strapi renvoyait au compte
 *    de test (réponses enregistrées dans fixtures/strapi-admin), sur tout ce que l'écran affiche. Réponses
 *    réalignées le 04/11/2026 sur seed/demo/donnees.json (plats fictifs ajoutés, allergènes corrigés, types de test retirés),
 *    puis le 05/11/2026 (orthographe et typographie des noms et descriptions).
 * 2. Cloisonnement : le restaurateur A ne lit, ne crée, ne modifie ni ne supprime rien chez B.
 * 3. Corrections de l'ancien admin : image conservée, dates d'ingrédient, plats d'une catégorie, mot de passe.
 * 4. Gestion des cartes (L7) : création, réglages, ordre des catégories et des plats, suppression.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lireRestaurant } from '../../src/lib/carte/services/lecture'
import * as ops from '../../src/lib/gestion/serveur/operations'
import { type Monde, PNG, payloadDeTest, preparerMonde } from './aide'

type Doc = Record<string, unknown>
const fixture = (nom: string) =>
	JSON.parse(readFileSync(path.join(__dirname, 'fixtures', 'strapi-admin', `${nom}.json`), 'utf8'))

let payload: Payload
let m: Monde
let A: ops.Ctx
let B: ops.Ctx
const o = { overrideAccess: true, depth: 0 } as const

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
	A = { payload, user: m.A.user as ops.Utilisateur }
	B = { payload, user: m.B.user as ops.Utilisateur }
})

afterAll(async () => {
	// Le jeu de démo est resemé par le prochain fichier de tests (preparerMonde) : rien à remettre ici.
})

const ALLERGENES = [
	'gluten',
	'shellfishes',
	'eggs',
	'fishes',
	'peanuts',
	'soybeans',
	'milk',
	'nuts',
	'celery',
	'mustard',
	'sesams',
	'sulphurous_anhydre',
	'lupins',
	'mollusks',
]

/** Ce que l'écran lit d'un plat (les booléens nuls de Strapi valent faux à l'affichage). */
const vuePlat = (d: Doc) => ({
	id: d.id,
	name: d.name,
	description: d.description,
	activated: !!d.activated,
	price: d.price,
	order: d.order,
	is_sidedish: !!d.is_sidedish,
	is_vegan: !!d.is_vegan,
	is_vegetarian: !!d.is_vegetarian,
	is_pescetarian: !!d.is_pescetarian,
	allergenes: ALLERGENES.map(a => !!d[`is_allergen_${a}`]),
	available: [d.available_date_start ?? null, d.available_date_end ?? null],
	...('category' in d ? { category: (d.category as Doc | null)?.id ?? null } : {}),
	...('ingredients' in d ? { ingredients: (d.ingredients as Doc[]).map(i => [i.id, i.name, !!i.activated]) } : {}),
	...('image' in d ? { image: d.image ? true : null } : {}),
	...('type_dish' in d
		? { type: d.type_dish ? [(d.type_dish as Doc).id, (d.type_dish as Doc).name, (d.type_dish as Doc).color] : null }
		: {}),
})

const vueCategorie = (c: Doc) => ({
	id: c.id,
	name: c.name,
	order: c.order,
	depth: c.depth,
	parent: (c.category as Doc | null)?.id ?? null,
	enfants: ((c.categories as Doc[]) ?? []).map(e => e.id),
	icone: c.icon ? true : null,
	plats: ((c.dishes as Doc[]) ?? []).map(d => d.id),
	...('menu' in c ? { menu: (c.menu as Doc | null)?.id ?? null } : {}),
})

describe('données au format de l’ancienne API (compte de test, restaurant de démo)', () => {
	it('écran de la carte (menu-deep) : catégories dans le même ordre, mêmes plats, ingrédients dans le même ordre', async () => {
		const ancien = fixture('menu-deep-5')
		const v2 = await ops.carteDetaillee(A, 5)
		expect([v2.id, v2.title, v2.description, v2.activated]).toEqual([
			ancien.id,
			ancien.title,
			ancien.description,
			ancien.activated,
		])
		// Sous-catégories (jamais affichées ici) : ordre des liens Strapi d'un côté, `order` de l'autre.
		const tri = (c: ReturnType<typeof vueCategorie>) => ({ ...c, enfants: [...c.enfants].sort() })
		expect((v2.categories as Doc[]).map(vueCategorie).map(tri)).toEqual(
			(ancien.categories as Doc[]).map(vueCategorie).map(tri)
		)
		expect((v2.categories as Doc[]).flatMap(c => (c.dishes as Doc[]).map(vuePlat))).toEqual(
			(ancien.categories as Doc[]).flatMap(c => (c.dishes as Doc[]).map(vuePlat))
		)
	})

	it('plats (my-dish), catégories (my-categories), ingrédients, types, catégories de profondeur 1, cartes', async () => {
		expect((await ops.platsDuRestaurant(A)).map(vuePlat)).toEqual(fixture('my-dish').map(vuePlat))
		// Sous-catégories : Strapi les rendait dans l'ordre de ses liens (4, 1, 2, 3), jamais affiché ; la v2 suit `order`.
		const enfantsTries = (c: ReturnType<typeof vueCategorie>) => ({ ...c, enfants: [...c.enfants].sort() })
		expect((await ops.categoriesDuRestaurant(A)).map(vueCategorie).map(enfantsTries)).toEqual(
			fixture('my-categories').map(vueCategorie).map(enfantsTries)
		)
		const ing = (i: Doc) => [i.id, i.name, i.activated, i.available_date_start, i.available_date_end]
		expect((await ops.ingredientsDuRestaurant(A)).map(ing)).toEqual(fixture('my-ingredients').map(ing))
		const rest = (r: Doc) =>
			(r.data as Doc[]).map(x => [
				x.id,
				(x.attributes as Doc).name,
				(x.attributes as Doc).color ?? null,
				(x.attributes as Doc).order ?? null,
				(x.attributes as Doc).depth ?? null,
			])
		// Strapi rendait les types dans l'ordre physique de la table (3, 5, 2…) ; la v2 les trie par id (liste déroulante).
		const parId = (l: unknown[][]) => [...l].sort((a, b) => (a[0] as number) - (b[0] as number))
		// Types du jeu de démo seulement : une base plus ancienne garde des types de test que le seed ne supprime pas.
		const idsTypes = new Set(rest(fixture('type-dishes')).map(t => t[0]))
		expect(rest(await ops.typesDePlat(A)).filter(t => idsTypes.has(t[0]))).toEqual(parId(rest(fixture('type-dishes'))))
		expect(rest(await ops.categoriesDeProfondeur(A, 1))).toEqual(rest(fixture('categories-depth1')))
		const carte = (c: Doc) => [c.id, c.title, c.description, c.activated, c.fonts, c.fonts_title]
		expect((await ops.cartesDuRestaurant(A)).map(carte)).toEqual(fixture('my-menus').map(carte))
	})

	it('aucune donnée de compte ni d’un autre restaurant dans ce que les pages transmettent au navigateur', async () => {
		const tout = JSON.stringify([
			await ops.moi(A),
			await ops.platsDuRestaurant(A),
			await ops.categoriesDuRestaurant(A),
			await ops.ingredientsDuRestaurant(A),
			await ops.carteDetaillee(A, 5),
		])
		for (const interdit of [
			'"hash":"',
			'"salt"',
			'"sessions"',
			'loginAttempts',
			'_verified',
			'resetPassword',
			'b@test',
			'[B]',
		]) {
			expect(tout).not.toContain(interdit)
		}
		const moi = await ops.moi(A)
		expect(Object.keys(moi).sort()).toEqual([
			'company',
			'email',
			'firstname',
			'id',
			'lastname',
			'phoneNumber',
			'profilePicture',
			'profilePictureUrl',
			'username',
		])
	})
})

describe('cloisonnement : A n’agit jamais chez B', () => {
	const refuse = async (p: Promise<unknown>) => {
		await expect(p).rejects.toBeTruthy()
	}

	it('lectures : rien de B dans les listes de A, et la carte de B est introuvable', async () => {
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, ...o })
		try {
			const tout = JSON.stringify([
				await ops.platsDuRestaurant(A),
				await ops.categoriesDuRestaurant(A),
				await ops.ingredientsDuRestaurant(A),
				await ops.cartesDuRestaurant(A),
				await ops.categoriesDeProfondeur(A, 0),
			])
			expect(tout).not.toContain('[B]')
			await expect(ops.carteDetaillee(A, m.B.menu)).rejects.toMatchObject({ statut: 404 })
			await expect(ops.carte(A, m.B.menu)).rejects.toMatchObject({ statut: 404 })
			await expect(ops.arbreDeLaCarte(A, m.B.menu)).rejects.toMatchObject({ statut: 404 })
		} finally {
			await payload.update({ collection: 'companies', id: m.B.company, data: { activated: false }, ...o })
		}
	})

	it('modifier, basculer, supprimer, déplacer un document de B : refusé, et B est intact', async () => {
		await refuse(ops.majPlat(A, m.B.platActif, { name: 'pirate' }))
		await refuse(ops.supprimerPlat(A, m.B.platActif))
		await refuse(ops.basculer(A, 'dishes', m.B.platActif, false))
		await refuse(ops.basculer(A, 'menus', m.B.menu, false))
		await refuse(ops.basculer(A, 'ingredients', m.B.ingredient, false))
		await refuse(ops.majCategorie(A, m.B.categorie, { name: 'pirate' }))
		await refuse(ops.supprimerCategorie(A, m.B.categorie))
		await refuse(ops.majIngredient(A, m.B.ingredient, { name: 'pirate' }))
		await refuse(ops.supprimerIngredient(A, m.B.ingredient))
		await refuse(ops.majCarte(A, m.B.menu, { title: 'pirate' }))
		await refuse(ops.supprimerCarte(A, m.B.menu))
		await refuse(ops.deplacer(A, 'categories', m.B.categorie, 'haut'))
		await refuse(ops.deplacer(A, 'dishes', m.B.platActif, 'bas'))
		const plat = await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...o })
		expect([plat.name, plat.activated]).toEqual(['Plat public [B]', true])
		expect((await payload.findByID({ collection: 'menus', id: m.B.menu, ...o })).title).toBe('Carte [B]')
		expect((await payload.findByID({ collection: 'ingredients', id: m.B.ingredient, ...o })).name).toBe('Secret [B]')
		expect((await payload.findByID({ collection: 'categories', id: m.B.categorie, ...o })).name).toBe('Catégorie [B]')
	})

	it('créer chez soi en citant un document de B (catégorie, ingrédient, image, carte, parent) : refusé', async () => {
		await refuse(ops.creerPlat(A, { name: 'x', category: m.B.categorie }))
		await refuse(ops.creerPlat(A, { name: 'x', ingredients: [{ id: m.B.ingredient }] }))
		await refuse(ops.creerPlat(A, { name: 'x', image: { id: m.B.media } }))
		await refuse(ops.creerCategorie(A, { name: 'x', menu: m.B.menu }))
		await refuse(ops.creerCategorie(A, { name: 'x', category: m.B.categorie }))
		await refuse(ops.creerCategorie(A, { name: 'x', dishes: [m.B.platActif] }))
		await refuse(ops.majCarte(A, 5, { image: m.B.media }))
		expect((await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...o })).category).toBe(m.B.categorie)
	})

	it('le restaurant d’un document créé est toujours celui de l’utilisateur, quoi qu’envoie le client', async () => {
		const res = await ops.creerPlat(A, { name: 'Plat test A', company: m.B.company, price: '12.5' } as Doc)
		const id = (res.data as Doc).id as number
		const doc = await payload.findByID({ collection: 'dishes', id, ...o })
		expect([doc.company, doc.price, doc.activated]).toEqual([1, 12.5, false])
		await ops.supprimerPlat(A, id)
	})

	it('un compte sans restaurant (ou super-admin) ne voit et ne crée rien dans cet admin', async () => {
		const S: ops.Ctx = { payload, user: m.superadmin as ops.Utilisateur }
		expect(await ops.platsDuRestaurant(S)).toEqual([])
		expect(await ops.cartesDuRestaurant(S)).toEqual([])
		await expect(ops.creerPlat(S, { name: 'x' })).rejects.toMatchObject({ statut: 403 })
		await expect(ops.carteDetaillee(S, 5)).rejects.toMatchObject({ statut: 403 })
	})

	it('le profil ne change ni le rôle ni le restaurant', async () => {
		await ops.majProfil(B, { firstname: 'Bobby', role: 'superadmin', company: 1 } as Doc)
		const u = await payload.findByID({ collection: 'users', id: m.B.user.id, ...o })
		expect([u.firstname, u.role, u.company]).toEqual(['Bobby', 'restaurateur', m.B.company])
	})
})

describe('corrections de l’ancien admin', () => {
	it('modifier un plat sans renvoyer d’image garde son image (l’ancien admin l’effaçait)', async () => {
		const avant = await payload.findByID({ collection: 'dishes', id: 1, ...o })
		expect(avant.image).not.toBeNull()
		await ops.majPlat(A, 1, { ...fixture('my-dish')[0], image: null, name: "Demi-douzaine d'huîtres" })
		expect((await payload.findByID({ collection: 'dishes', id: 1, ...o })).image).toBe(avant.image)
	})

	it('le bouton « Pescétarien » (clé is_pescatarian) enregistre le régime pescétarien', async () => {
		await ops.majPlat(A, 3, { is_pescatarian: true })
		expect((await payload.findByID({ collection: 'dishes', id: 3, ...o })).diet?.pescetarian).toBe(true)
		await ops.majPlat(A, 3, { is_pescatarian: false })
		expect((await payload.findByID({ collection: 'dishes', id: 3, ...o })).diet?.pescetarian).toBe(false)
	})

	it('les dates d’un ingrédient sont enregistrées (l’ancien admin envoyait l’objet entier)', async () => {
		const res = await ops.creerIngredient(A, {
			name: 'Ingrédient daté',
			activated: true,
			available_date_start: '2026-11-03',
			available_date_end: '2026-12-31',
		})
		const attrs = (res.data as Doc).attributes as Doc
		expect([attrs.available_date_start, attrs.available_date_end]).toEqual(['2026-11-03', '2026-12-31'])
		await expect(ops.creerIngredient(A, { name: 'Ingrédient daté' })).rejects.toMatchObject({ statut: 400 })
		await ops.supprimerIngredient(A, (res.data as Doc).id)
	})

	it('les plats cochés dans une catégorie y passent, les décochés la quittent ; la profondeur suit le parent', async () => {
		const res = await ops.creerCategorie(A, {
			name: 'Catégorie test',
			order: '9',
			depth: '5',
			menu: '5',
			category: '10',
			dishes: ['9'],
		})
		const id = (res.data as Doc).id as number
		const attrs = (res.data as Doc).attributes as Doc
		expect([attrs.depth, ((attrs.dishes as Doc).data as Doc[]).map(d => d.id)]).toEqual([1, [9]])
		await ops.majCategorie(A, id, { name: 'Catégorie test', order: '9', menu: '5', category: '', dishes: ['10'] })
		expect((await payload.findByID({ collection: 'dishes', id: 9, ...o })).category).toBeNull()
		expect((await payload.findByID({ collection: 'dishes', id: 10, ...o })).category).toBe(id)
		expect((await payload.findByID({ collection: 'categories', id, ...o })).depth).toBe(0)
		await ops.supprimerCategorie(A, id)
		expect((await payload.findByID({ collection: 'dishes', id: 10, ...o })).category).toBeNull()
	})

	it('une catégorie créée sans ordre se range après ses voisines (la carte publique exige un ordre)', async () => {
		const res = await ops.creerCategorie(A, { name: 'Sans ordre', order: '', menu: 5, category: 10 })
		const id = (res.data as Doc).id as number
		expect((await payload.findByID({ collection: 'categories', id, ...o })).order).toBe(5)
		await ops.supprimerCategorie(A, id)
	})

	it('supprimer un ingrédient le retire des plats qui le citent', async () => {
		const res = await ops.creerIngredient(A, { name: 'Ingrédient éphémère', activated: true })
		const ing = (res.data as Doc).id as number
		await ops.majPlat(A, 10, {
			ingredients: [...((await payload.findByID({ collection: 'dishes', id: 10, ...o })).ingredients as number[]), ing],
		})
		await ops.supprimerIngredient(A, ing)
		expect((await payload.findByID({ collection: 'dishes', id: 10, ...o })).ingredients).not.toContain(ing)
	})

	it('mot de passe : ancien vérifié, confirmation identique, règle de complexité', async () => {
		await expect(
			ops.changerMotDePasse(B, {
				currentPassword: 'faux',
				password: 'Nouveau-2026',
				passwordConfirmation: 'Nouveau-2026',
			})
		).rejects.toMatchObject({ statut: 400 })
		await expect(
			ops.changerMotDePasse(B, {
				currentPassword: m.B.motDePasse,
				password: 'Nouveau-2026',
				passwordConfirmation: 'Autre-2026',
			})
		).rejects.toThrow(/confirmation/)
		await expect(
			ops.changerMotDePasse(B, { currentPassword: m.B.motDePasse, password: 'court', passwordConfirmation: 'court' })
		).rejects.toMatchObject({ statut: 400 })
		await ops.changerMotDePasse(B, {
			currentPassword: m.B.motDePasse,
			password: 'Nouveau-2026',
			passwordConfirmation: 'Nouveau-2026',
		})
		const ok = await payload.login({
			collection: 'users',
			data: { email: 'b@test.formenu.localhost', password: 'Nouveau-2026' },
		})
		expect(ok.user?.id).toBe(m.B.user.id)
	})

	it('image : PNG de 5 Mo au plus, rattachée au restaurant de l’utilisateur', async () => {
		const [img] = await ops.envoyerImage(A, { data: PNG, mimetype: 'image/png', name: 'plat.png', size: PNG.length })
		const doc = await payload.findByID({ collection: 'media', id: img.id as number, ...o })
		expect(doc.company).toBe(1)
		await expect(
			ops.envoyerImage(A, { data: Buffer.from('<svg/>'), mimetype: 'image/svg+xml', name: 'x.svg', size: 6 })
		).rejects.toBeTruthy()
		await payload.delete({ collection: 'media', id: img.id as number, ...o })
	})
})

describe('gestion des cartes (L7)', () => {
	it('créer, régler, ordonner, supprimer une carte', async () => {
		const creee = await ops.creerCarte(A, {
			title: 'Carte du midi',
			description: 'Le midi',
			available_date_start: '2026-11-01',
			available_date_end: '2026-12-01',
			color: 'cyan-500',
		})
		const id = (creee.data as Doc).id as number
		const lue = await ops.carte(A, id)
		expect([lue.title, lue.activated, lue.available_date_start, lue.available_date_end, lue.color]).toEqual([
			'Carte du midi',
			false,
			'2026-11-01',
			'2026-12-01',
			'cyan-500',
		])
		await expect(
			ops.majCarte(A, id, { available_date_start: '2026-12-02', available_date_end: '2026-12-01' })
		).rejects.toMatchObject({ statut: 400 })
		await expect(ops.majCarte(A, id, { color: 'red;background:url(x)' })).rejects.toMatchObject({ statut: 400 })
		await ops.majCarte(A, id, { title: 'Carte du soir', activated: true })

		const entrees = ((await ops.creerCategorie(A, { name: 'Entrées', order: 1, menu: id })).data as Doc).id as number
		const plats = ((await ops.creerCategorie(A, { name: 'Plats', order: 2, menu: id })).data as Doc).id as number
		const chaud = ((await ops.creerCategorie(A, { name: 'Chaud', order: 1, menu: id, category: plats })).data as Doc)
			.id as number
		const p1 = ((await ops.creerPlat(A, { name: 'Soupe', order: 1, category: entrees })).data as Doc).id as number
		const p2 = ((await ops.creerPlat(A, { name: 'Salade', order: 2, category: entrees })).data as Doc).id as number

		let arbre = await ops.arbreDeLaCarte(A, id)
		expect(arbre.map(c => [c.name, c.categories.map(e => e.name), c.dishes.map(d => d.name)])).toEqual([
			['Entrées', [], ['Soupe', 'Salade']],
			['Plats', ['Chaud'], []],
		])
		await ops.deplacer(A, 'categories', plats, 'haut')
		await ops.deplacer(A, 'dishes', p2, 'haut')
		arbre = await ops.arbreDeLaCarte(A, id)
		expect(arbre.map(c => [c.name, c.order, c.dishes.map(d => d.name)])).toEqual([
			['Plats', 1, []],
			['Entrées', 2, ['Salade', 'Soupe']],
		])
		expect((await payload.findByID({ collection: 'categories', id: chaud, ...o })).depth).toBe(1)

		await ops.supprimerCarte(A, id)
		await expect(ops.carte(A, id)).rejects.toMatchObject({ statut: 404 })
		// Les catégories et les plats restent, sans carte.
		expect((await payload.findByID({ collection: 'categories', id: entrees, ...o })).menu).toBeNull()
		for (const p of [p1, p2]) await ops.supprimerPlat(A, p)
		for (const c of [chaud, plats, entrees]) await ops.supprimerCategorie(A, c)
	})
})

describe('ordre d’une carte par glisser-déposer', () => {
	type Arbre = Awaited<ReturnType<typeof ops.arbreDeLaCarte>>
	const vue = (arbre: Arbre) =>
		arbre.map(s => [s.name, s.categories.map(e => [e.name, e.dishes.map(d => d.name)])] as const)
	const idDe = (r: { data: unknown }) => ((r.data as Doc).id ?? ((r.data as Doc).data as Doc)?.id) as number
	let carte: number
	const c: Record<string, number> = {}
	const p: Record<string, number> = {}

	beforeAll(async () => {
		carte = idDe(await ops.creerCarte(A, { title: 'Carte glisser-déposer', activated: true }))
		await ops.majCarte(A, carte, { activated: true })
		await ops.basculer(A, 'menus', carte, true)
		for (const nom of ['S1', 'S2']) c[nom] = idDe(await ops.creerCategorie(A, { name: nom, menu: carte }))
		for (const [nom, parent] of [
			['S1a', 'S1'],
			['S1b', 'S1'],
			['S2a', 'S2'],
		] as const)
			c[nom] = idDe(await ops.creerCategorie(A, { name: nom, menu: carte, category: c[parent] }))
		for (const nom of ['d1', 'd2', 'd3'])
			p[nom] = idDe(await ops.creerPlat(A, { name: nom, price: 5, activated: true, category: c.S1a }))
		p.u = idDe(await ops.creerPlat(A, { name: 'u', price: 5, activated: true }))
	})

	afterAll(async () => {
		for (const id of Object.values(p)) await ops.supprimerPlat(A, id).catch(() => null)
		for (const id of [c.S1a, c.S1b, c.S2a, c.S1, c.S2]) await ops.supprimerCategorie(A, id).catch(() => null)
		await ops.supprimerCarte(A, carte).catch(() => null)
	})

	it('sections, sous-sections et plats se réordonnent ; la numérotation suit l’ordre de lecture', async () => {
		expect(vue(await ops.arbreDeLaCarte(A, carte))).toEqual([
			[
				'S1',
				[
					['S1a', ['d1', 'd2', 'd3']],
					['S1b', []],
				],
			],
			['S2', [['S2a', []]]],
		])
		await ops.ordonnerCategories(A, carte, null, [c.S2, c.S1], [c.S1, c.S2])
		await ops.ordonnerCategories(A, carte, c.S1, [c.S1b, c.S1a], [c.S1a, c.S1b])
		await ops.ordonnerPlats(A, carte, c.S1a, [p.d3, p.d1, p.d2], [p.d1, p.d2, p.d3])
		expect(vue(await ops.arbreDeLaCarte(A, carte))).toEqual([
			['S2', [['S2a', []]]],
			[
				'S1',
				[
					['S1b', []],
					['S1a', ['d3', 'd1', 'd2']],
				],
			],
		])
		// `order` continu par profondeur sur la carte (précédent / suivant de la carte publique), `menuOrder` en
		// profondeur d'abord (écran « voir la carte »).
		const cats = await Promise.all(
			['S2', 'S2a', 'S1', 'S1b', 'S1a'].map(n => payload.findByID({ collection: 'categories', id: c[n], ...o }))
		)
		expect(cats.map(x => [x.name, x.depth, x.order, x.menuOrder])).toEqual([
			['S2', 0, 1, 1],
			['S2a', 1, 1, 2],
			['S1', 0, 2, 3],
			['S1b', 1, 2, 4],
			['S1a', 1, 3, 5],
		])
	})

	it('une sous-section change de section, un plat change de sous-section ou y entre depuis les non rangés', async () => {
		await ops.deplacerSousCategorie(A, carte, c.S1a, c.S2, 0)
		await ops.rangerPlat(A, carte, p.d1, c.S2a, 0)
		await ops.rangerPlat(A, carte, p.u, c.S1b, 5)
		expect(vue(await ops.arbreDeLaCarte(A, carte))).toEqual([
			[
				'S2',
				[
					['S1a', ['d3', 'd2']],
					['S2a', ['d1']],
				],
			],
			['S1', [['S1b', ['u']]]],
		])
		expect((await payload.findByID({ collection: 'categories', id: c.S1a, ...o })).depth).toBe(1)
		expect((await ops.platsNonRanges(A)).map(d => d.id)).not.toContain(p.u)
		// Deux niveaux seulement : pas de sous-section dans une sous-section, pas de section déplacée.
		await expect(ops.deplacerSousCategorie(A, carte, c.S1b, c.S1a, 0)).rejects.toMatchObject({ statut: 400 })
		await expect(ops.deplacerSousCategorie(A, carte, c.S1, c.S2, 0)).rejects.toMatchObject({ statut: 400 })
		await expect(ops.deplacerSousCategorie(A, carte, c.S1b, c.S1b, 0)).rejects.toMatchObject({ statut: 400 })
		// Liste périmée (un élément en moins ou en trop) : rien n'est écrit.
		await expect(ops.ordonnerCategories(A, carte, null, [c.S1], [c.S2, c.S1])).rejects.toMatchObject({ statut: 409 })
		await expect(ops.ordonnerPlats(A, carte, c.S1a, [p.d3], [p.d3, p.d2])).rejects.toMatchObject({ statut: 409 })
		await expect(ops.ordonnerCategories(A, carte, null, [c.S1, c.S1], [c.S2, c.S1])).rejects.toMatchObject({
			statut: 400,
		})
		// Onglet périmé : mêmes éléments, mais l'ordre de départ vu par la page n'est plus l'ordre enregistré.
		await expect(ops.ordonnerCategories(A, carte, null, [c.S1, c.S2], [c.S1, c.S2])).rejects.toMatchObject({
			statut: 409,
		})
		await expect(ops.ordonnerPlats(A, carte, c.S1a, [p.d2, p.d3], [p.d2, p.d3])).rejects.toMatchObject({
			statut: 409,
		})
		expect(vue(await ops.arbreDeLaCarte(A, carte)).map(x => x[0])).toEqual(['S2', 'S1'])
	})

	it('la carte publique suit le nouvel ordre', async () => {
		const [restaurant] = (await lireRestaurant(payload, 1)) as Array<{
			menus: Array<{ id: number; categories: Array<{ name: string; categories: Array<{ name: string }> }> }>
			categories?: unknown
		}>
		const publique = restaurant.menus.find(x => x.id === carte)
		expect(publique?.categories.filter(x => ['S1', 'S2'].includes(x.name)).map(x => x.name)).toEqual(['S2', 'S1'])
		expect(publique?.categories.find(x => x.name === 'S2')?.categories.map(x => x.name)).toEqual(['S1a', 'S2a'])
		const plats = (
			await payload.find({ collection: 'dishes', where: { category: { equals: c.S1a } }, sort: ['order', 'id'], ...o })
		).docs
		expect(plats.map(d => d.name)).toEqual(['d3', 'd2'])
	})

	it('cloisonnement : A ne réordonne ni ne déplace rien de B, et B est intact', async () => {
		const avant = await payload.findByID({ collection: 'categories', id: m.B.categorie, ...o })
		const platAvant = await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...o })
		await expect(ops.ordonnerCategories(A, m.B.menu, null, [m.B.categorie], [m.B.categorie])).rejects.toMatchObject({
			statut: 404,
		})
		await expect(ops.ordonnerPlats(A, m.B.menu, m.B.categorie, [m.B.platActif], [m.B.platActif])).rejects.toMatchObject(
			{
				statut: 404,
			}
		)
		await expect(
			ops.ordonnerCategories(A, carte, null, [c.S2, c.S1, m.B.categorie], [c.S2, c.S1])
		).rejects.toMatchObject({
			statut: 409,
		})
		await expect(ops.ordonnerCategories(A, carte, m.B.categorie, [], [])).rejects.toMatchObject({ statut: 404 })
		await expect(ops.deplacerSousCategorie(A, carte, c.S1b, m.B.categorie, 0)).rejects.toMatchObject({
			statut: 404,
		})
		await expect(ops.deplacerSousCategorie(A, carte, m.B.categorie, c.S1, 0)).rejects.toMatchObject({
			statut: 404,
		})
		await expect(ops.ordonnerPlats(A, carte, c.S1b, [p.u, m.B.platActif], [p.u])).rejects.toMatchObject({ statut: 409 })
		await expect(ops.rangerPlat(A, carte, m.B.platActif, c.S1b, 0)).rejects.toMatchObject({ statut: 404 })
		await expect(ops.rangerPlat(A, carte, p.u, m.B.categorie, 0)).rejects.toMatchObject({ statut: 404 })
		// B ne touche pas non plus à la carte de A.
		await expect(ops.ordonnerCategories(B, carte, null, [c.S2, c.S1], [c.S2, c.S1])).rejects.toMatchObject({
			statut: 404,
		})
		await expect(ops.rangerPlat(B, carte, p.u, c.S2a, 0)).rejects.toMatchObject({ statut: 404 })
		const apres = await payload.findByID({ collection: 'categories', id: m.B.categorie, ...o })
		const platApres = await payload.findByID({ collection: 'dishes', id: m.B.platActif, ...o })
		expect([apres.parent, apres.order, apres.menu, apres.depth]).toEqual([
			avant.parent,
			avant.order,
			avant.menu,
			avant.depth,
		])
		expect([platApres.category, platApres.order]).toEqual([platAvant.category, platAvant.order])
		expect(vue(await ops.arbreDeLaCarte(A, carte))[0][0]).toBe('S2')
		await expect(ops.creerCategorieA(A, carte, m.B.categorie, 'x', 0)).rejects.toMatchObject({ statut: 404 })
		await expect(ops.creerCategorieA(A, m.B.menu, null, 'x', 0)).rejects.toMatchObject({ statut: 404 })
		await expect(ops.creerPlatA(A, carte, m.B.categorie, { name: 'x' }, 0)).rejects.toMatchObject({ statut: 404 })
		await expect(ops.creerPlatA(B, carte, c.S1b, { name: 'x' }, 0)).rejects.toMatchObject({ statut: 404 })
	})

	it('ajout à l’endroit voulu : section, sous-section et plat insérés à la position demandée', async () => {
		const nouvelles: number[] = []
		const plats: number[] = []
		try {
			nouvelles.push((await ops.creerCategorieA(A, carte, null, 'Entre deux', 1)).id)
			nouvelles.push((await ops.creerCategorieA(A, carte, c.S1, 'En tête', 0)).id)
			plats.push((await ops.creerPlatA(A, carte, c.S1a, { name: 'milieu', price: 4 }, 1)).id)
			const v = vue(await ops.arbreDeLaCarte(A, carte))
			expect(v.map(x => x[0])).toEqual(['S2', 'Entre deux', 'S1'])
			expect(v[2][1].map(x => x[0])).toEqual(['En tête', 'S1b'])
			expect(v[0][1].find(x => x[0] === 'S1a')?.[1]).toEqual(['d3', 'milieu', 'd2'])
			expect((await payload.findByID({ collection: 'dishes', id: plats[0], ...o })).activated).toBe(false)
			// Pas de sous-section dans une sous-section.
			await expect(ops.creerCategorieA(A, carte, c.S1b, 'trop profond', 0)).rejects.toMatchObject({ statut: 400 })
		} finally {
			for (const id of plats) await ops.supprimerPlat(A, id).catch(() => null)
			for (const id of nouvelles) await ops.supprimerCategorie(A, id).catch(() => null)
		}
	})

	it('supprimer une section : ses sous-sections prennent sa place, dans leur ordre', async () => {
		const ids: Record<string, number> = {}
		const carte2 = idDe(await ops.creerCarte(A, { title: 'Carte suppression', activated: true }))
		try {
			for (const nom of ['Classique', 'Jour', 'Soir'])
				ids[nom] = idDe(await ops.creerCategorie(A, { name: nom, menu: carte2 }))
			for (const nom of ['Mer', 'Entrées', 'Plats'])
				ids[nom] = idDe(await ops.creerCategorie(A, { name: nom, menu: carte2, category: ids.Classique }))
			ids.Soupes = idDe(await ops.creerCategorie(A, { name: 'Soupes', menu: carte2, category: ids.Soir }))
			await ops.supprimerCategorie(A, ids.Classique)
			const v = vue(await ops.arbreDeLaCarte(A, carte2))
			expect(v.map(x => x[0])).toEqual(['Mer', 'Entrées', 'Plats', 'Jour', 'Soir'])
			expect(v[4][1].map(x => x[0])).toEqual(['Soupes'])
			const cats = await Promise.all(
				['Mer', 'Entrées', 'Plats', 'Jour', 'Soir', 'Soupes'].map(n =>
					payload.findByID({ collection: 'categories', id: ids[n], ...o })
				)
			)
			expect(cats.map(x => [x.name, x.depth, x.order])).toEqual([
				['Mer', 0, 1],
				['Entrées', 0, 2],
				['Plats', 0, 3],
				['Jour', 0, 4],
				['Soir', 0, 5],
				['Soupes', 1, 1],
			])
		} finally {
			for (const id of Object.values(ids)) await ops.supprimerCategorie(A, id).catch(() => null)
			await ops.supprimerCarte(A, carte2).catch(() => null)
		}
	})
})

describe('feuille de l’admin', () => {
	// customConfHeroui.js (styles des champs HeroUI) n'est pas lu par Tailwind, comme dans l'ancien admin : ces classes
	// n'existaient pas dans sa feuille. Les écrire dans un composant ou une page les ferait naître et changerait le
	// rendu de tous les champs (constaté : bordure des champs plus foncée avec border-cyan-900/25).
	it('aucune classe de customConfHeroui absente de l’ancienne feuille n’est écrite dans un fichier lu par Tailwind', () => {
		const interdites = [
			'text-gray-700',
			'text-gray-700/90',
			'placeholder:text-gray-700/25',
			'border-cyan-900/25',
			'group-data-[focused=true]:bg-gray-200',
			'!cursor-text',
		]
		const fichiers = (dossier: string): string[] =>
			readdirSync(dossier).flatMap(n => {
				const c = path.join(dossier, n)
				return statSync(c).isDirectory() ? fichiers(c) : /\.(jsx?|tsx?|mdx)$/.test(n) ? [c] : []
			})
		const racine = path.join(__dirname, '..', '..', 'src')
		const trouvees = [
			...fichiers(path.join(racine, 'components', 'gestion')),
			...fichiers(path.join(racine, 'app', '(gestion)')),
		].flatMap(f => {
			const jetons = readFileSync(f, 'utf8').split(/[\s"'`{}]+/)
			return interdites.filter(c => jetons.includes(c)).map(c => `${path.relative(racine, f)} : ${c}`)
		})
		expect(trouvees).toEqual([])
	})
})
