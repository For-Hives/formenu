import type { Payload } from 'payload'
import { getPayload } from 'payload'
import pg from 'pg'

let instance: Promise<Payload> | null = null

async function creerBaseSiAbsente(url: string) {
	const u = new URL(url)
	const nom = u.pathname.slice(1)
	u.pathname = '/postgres'
	const client = new pg.Client({ connectionString: u.toString() })
	await client.connect()
	try {
		const { rowCount } = await client.query('select 1 from pg_database where datname = $1', [nom])
		if (!rowCount) await client.query(`create database "${nom.replace(/"/g, '')}"`)
	} finally {
		await client.end()
	}
}

/** Payload sur la base de test (schéma poussé à l'initialisation, comme en développement). */
export function payloadDeTest(): Promise<Payload> {
	instance ??= (async () => {
		await creerBaseSiAbsente(process.env.DATABASE_URL as string)
		const { default: config } = await import('../../src/payload.config')
		return getPayload({ config })
	})()
	return instance
}

export type Monde = {
	payload: Payload
	A: { company: number; user: Record<string, unknown> & { id: number }; motDePasse: string }
	B: {
		company: number
		user: Record<string, unknown> & { id: number }
		motDePasse: string
		menu: number
		categorie: number
		platActif: number
		platInactif: number
		ingredient: number
		media: number
		avatar: number
	}
	superadmin: Record<string, unknown> & { id: number }
}

const o = { overrideAccess: true, depth: 0 } as const

/** PNG 1×1 valide, pour les médias de test. */
export const PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==',
	'base64'
)

/**
 * Deux restaurants : A = le restaurant de démo semé (id 1, activé), B = un second restaurant
 * (désactivé au départ) avec une carte, une catégorie, deux plats, un ingrédient, un média, un avatar.
 */
export async function preparerMonde(payload: Payload): Promise<Monde> {
	const { semer } = await import('../../scripts/seed/index')
	await semer(payload, { journal: () => {} })
	for (const email of ['a@test.formenu.localhost', 'b@test.formenu.localhost', 'super@test.formenu.localhost']) {
		await payload.delete({ collection: 'users', where: { email: { equals: email } }, ...o })
	}
	await payload.delete({ collection: 'avatars', where: {}, ...o })
	const anciens = await payload.find({ collection: 'companies', where: { slug: { equals: 'restaurant-b' } }, ...o })
	for (const c of anciens.docs) {
		for (const col of ['dishes', 'categories', 'ingredients', 'menus', 'media'] as const) {
			await payload.delete({ collection: col, where: { company: { equals: c.id } }, ...o })
		}
		await payload.delete({ collection: 'companies', id: c.id, ...o })
	}

	const motDePasse = 'Test-Formenu-2026!'
	const B = await payload.create({
		collection: 'companies',
		data: { name: 'Restaurant B', slug: 'restaurant-b', activated: false },
		...o,
	})
	const userA = await payload.create({
		collection: 'users',
		data: {
			email: 'a@test.formenu.localhost',
			password: motDePasse,
			role: 'restaurateur',
			company: 1,
			_verified: true,
			firstname: 'Alice',
		},
		disableVerificationEmail: true,
		...o,
	})
	const userB = await payload.create({
		collection: 'users',
		data: {
			email: 'b@test.formenu.localhost',
			password: motDePasse,
			role: 'restaurateur',
			company: B.id,
			_verified: true,
			firstname: 'Bob',
			phoneNumber: '0600000000',
		},
		disableVerificationEmail: true,
		...o,
	})
	const superadmin = await payload.create({
		collection: 'users',
		data: { email: 'super@test.formenu.localhost', password: motDePasse, role: 'superadmin', _verified: true },
		disableVerificationEmail: true,
		...o,
	})
	const media = await payload.create({
		collection: 'media',
		data: { company: B.id, alt: 'image [B]' },
		file: { data: PNG, mimetype: 'image/png', name: 'b-secret.png', size: PNG.length },
		...o,
	})
	const avatar = await payload.create({
		collection: 'avatars',
		data: { owner: userB.id },
		file: { data: PNG, mimetype: 'image/png', name: 'avatar-b.png', size: PNG.length },
		...o,
	})
	await payload.update({ collection: 'users', id: userB.id, data: { profilePicture: avatar.id }, ...o })
	const menu = await payload.create({
		collection: 'menus',
		data: { title: 'Carte [B]', activated: true, company: B.id },
		...o,
	})
	const categorie = await payload.create({
		collection: 'categories',
		data: { name: 'Catégorie [B]', order: 1, menu: menu.id, company: B.id },
		...o,
	})
	const ingredient = await payload.create({
		collection: 'ingredients',
		data: { name: 'Secret [B]', company: B.id },
		...o,
	})
	const platActif = await payload.create({
		collection: 'dishes',
		data: {
			name: 'Plat public [B]',
			price: 10,
			activated: true,
			category: categorie.id,
			ingredients: [ingredient.id],
			image: media.id,
			company: B.id,
		},
		...o,
	})
	const platInactif = await payload.create({
		collection: 'dishes',
		data: { name: 'Plat caché [B]', price: 12, activated: false, category: categorie.id, company: B.id },
		...o,
	})
	return {
		payload,
		A: { company: 1, user: { ...userA, collection: 'users' } as never, motDePasse },
		B: {
			company: B.id,
			user: { ...userB, collection: 'users' } as never,
			motDePasse,
			menu: menu.id,
			categorie: categorie.id,
			platActif: platActif.id,
			platInactif: platInactif.id,
			ingredient: ingredient.id,
			media: media.id,
			avatar: avatar.id,
		},
		superadmin: { ...superadmin, collection: 'users' } as never,
	}
}
