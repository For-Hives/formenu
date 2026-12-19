/**
 * Seed reproductible : recrée le restaurant de démonstration fictif « Le Cormoran Bleu » à partir de
 * seed/demo/donnees.json (extrait de Strapi par scripts/seed/extraire-strapi.mjs), plus les comptes
 * locaux définis dans l'environnement.
 *
 *   npm run seed                  base vide ou déjà semée : remet le jeu de démo à l'identique
 *   npm run seed -- --production  base de production : refuse sans stockage S3 (S3_*) ni super-admin (FORMENU_SUPERADMIN_*)
 *   npm run seed -- --reinitialiser-mots-de-passe  remet aussi le mot de passe des comptes du seed déjà créés
 *                                 (FORMENU_SUPERADMIN_PASSWORD, FORMENU_DEMO_PASSWORD) ; sans l'option, il n'est posé qu'à la création
 *
 * Garanties :
 * - mêmes ids que Strapi pour tous les documents (les URL de catégorie sont imprimées en QR codes) ; les plats et
 *   ingrédients ajoutés à la main après l'extraction prennent leurs ids à partir de 9001, hors de portée de ceux que
 *   les restaurants inscrits ont déjà reçus (vider() ne supprime que le restaurant de démo) ;
 * - mêmes createdAt / updatedAt (le tri « récent » de la carte s'en sert) et même ordre ;
 * - médias recopiés depuis leurs URL publiques R2 (cache local seed/medias-cache/, empreinte sha256) ;
 * - séquences Postgres recalées : le prochain document créé depuis l'admin ne heurte aucun id.
 * Relancer le seed supprime d'abord le restaurant de démo (restaurant 1 et ce qui lui appartient) puis le recrée.
 * Ce qui est commun à tous les restaurants (types de plat, médias communs : icônes de type de plat et de catégorie)
 * n'est JAMAIS supprimé : créé s'il manque, mis à jour sinon. Les plats et catégories des autres restaurants qui
 * les utilisent gardent donc leurs liens. Les comptes rattachés au restaurant de démo le restent.
 * Seule exception : les types de plat de test de Strapi (TYPES_DE_TEST), retirés du jeu de démo, sont supprimés
 * des bases déjà semées, et seulement si aucun plat (de n'importe quel restaurant) ne s'en sert.
 *
 * Les fichiers des médias vont dans le stockage configuré sur la machine qui lance le seed : S3 si S3_BUCKET est
 * défini, sinon le disque local (FORMENU_FICHIERS ou le dossier courant). En production, lancer avec --production
 * et les mêmes variables S3_* que l'application, sinon les fichiers resteraient sur la machine de l'opérateur.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import nextEnv from '@next/env'
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const RACINE = path.resolve(ICI, '..', '..')
nextEnv.loadEnvConfig(RACINE)

type Donnees = {
	restaurant: {
		id: number
		name: string
		description: string | null
		street: string | null
		postcode: string | null
		city: string | null
		country: string | null
		slug: string
		color: string | null
		fonts: string | null
		fontsTitle: string | null
		activated: boolean
		createdAt: string
		updatedAt: string
		content: {
			metadataTitle: string | null
			metadataDescription: string | null
			homeTitle: string | null
			homeSubtitle: string | null
			homeImage: number | null
			homeBackgroundImages: number[]
		}
	}
	site: Donnees['restaurant']['content']
	menus: Array<{
		id: number
		title: string
		description: string | null
		activated: boolean
		availableFrom: string | null
		availableTo: string | null
		color: string | null
		fonts: string | null
		fontsTitle: string | null
		image: number | null
		background: number[]
		createdAt: string
		updatedAt: string
	}>
	categories: Array<{
		id: number
		name: string
		order: number | null
		depth: number | null
		parent: number | null
		menu: number | null
		menuOrder?: number | null
		icon: number | null
		createdAt: string
		updatedAt: string
	}>
	ingredients: Array<{
		id: number
		name: string
		activated: boolean
		availableFrom: string | null
		availableTo: string | null
		createdAt: string
		updatedAt: string
	}>
	dishes: Array<{
		id: number
		name: string
		description: string | null
		price: number | null
		activated: boolean
		order: number | null
		availableFrom: string | null
		availableTo: string | null
		allergens: Record<string, boolean>
		diet: Record<string, boolean>
		isSideDish: boolean
		category: number | null
		parentDish: number | null
		typeDish: number | null
		ingredients: number[]
		image: number | null
		createdAt: string
		updatedAt: string
	}>
	typeDishes: Array<{
		id: number
		name: string
		color: string | null
		icon: number | null
		createdAt: string
		updatedAt: string
	}>
	blogArticles: Array<{
		id: number
		title: string
		slug: string
		date: string | null
		excerpt: string | null
		content: string | null
		createdAt: string
		updatedAt: string
		publishedAt: string
	}>
	files: Array<{
		id: number
		name: string
		alt: string | null
		url: string
		mime: string
		width: number | null
		height: number | null
		commun: boolean
		createdAt: string
		updatedAt: string
	}>
}

export const FICHIER_DONNEES = path.join(RACINE, 'seed', 'demo', 'donnees.json')
const CACHE = path.join(RACINE, 'seed', 'medias-cache')
const EMPREINTES = path.join(RACINE, 'seed', 'demo', 'medias.sha256.json')

export function lireDonnees(): Donnees {
	return JSON.parse(readFileSync(FICHIER_DONNEES, 'utf8')) as Donnees
}

/** Télécharge (ou relit en cache) l'original d'un média R2 et vérifie son empreinte. */
async function original(f: Donnees['files'][number], empreintes: Record<string, string>): Promise<Buffer> {
	const nom = path.basename(new URL(f.url).pathname)
	const local = path.join(CACHE, nom)
	let tampon: Buffer
	if (existsSync(local)) {
		tampon = readFileSync(local)
	} else {
		const rep = await fetch(f.url)
		if (!rep.ok) throw new Error(`média ${f.id} : ${f.url} a répondu ${rep.status}`)
		tampon = Buffer.from(await rep.arrayBuffer())
		mkdirSync(CACHE, { recursive: true })
		writeFileSync(local, tampon)
	}
	const sha = createHash('sha256').update(tampon).digest('hex')
	const attendu = empreintes[nom]
	if (attendu && attendu !== sha) throw new Error(`média ${nom} : empreinte ${sha} différente de ${attendu}`)
	empreintes[nom] = sha
	return tampon
}

/**
 * Supprime le restaurant de démo (restaurant 1 et tout ce qui lui appartient), ses médias propres et les articles
 * du blog de démo. Ni les types de plat ni les médias communs : d'autres restaurants s'en servent.
 */
async function vider(payload: Payload, d: Donnees) {
	const cid = d.restaurant.id
	const rien = { overrideAccess: true, depth: 0 } as const
	for (const collection of ['dishes', 'categories', 'ingredients', 'menus'] as const) {
		// Les enfants d'abord : sous-plats et sous-catégories référencent leur parent.
		if (collection === 'dishes')
			await payload.update({ collection, where: { company: { equals: cid } }, data: { parentDish: null }, ...rien })
		if (collection === 'categories')
			await payload.update({ collection, where: { company: { equals: cid } }, data: { parent: null }, ...rien })
		await payload.delete({ collection, where: { company: { equals: cid } }, ...rien })
	}
	await payload.update({ collection: 'users', where: { company: { equals: cid } }, data: { company: null }, ...rien })
	if (
		await payload
			.count({ collection: 'companies', where: { id: { equals: cid } }, overrideAccess: true })
			.then(r => r.totalDocs)
	) {
		await payload.update({
			collection: 'companies',
			id: cid,
			// Slug repris du jeu de démo : une base semée avant le renommage porte encore l'ancien slug
			// (les-pieds-dans-l-eau), désormais réservé, que la validation refuserait à cette mise à jour.
			data: { slug: d.restaurant.slug, content: { homeImage: null, homeBackgroundImages: [] } },
			...rien,
		})
	}
	// Médias propres au restaurant de démo seulement (le cloisonnement interdit aux autres restaurants de s'en servir).
	await payload.delete({
		collection: 'media',
		where: { id: { in: d.files.filter(f => !f.commun).map(f => f.id) } },
		...rien,
	})
	await payload.delete({ collection: 'companies', where: { id: { equals: cid } }, ...rien })
	await payload.delete({
		collection: 'blog-articles',
		where: { slug: { in: d.blogArticles.map(a => a.slug) } },
		...rien,
	})
}

/**
 * Types de plat créés pour tester l'ancien admin Strapi (mars 2024), retirés de seed/demo/donnees.json. Les bases
 * semées avant ce retrait (beta) les gardent, car le seed ne supprime jamais un type : on les supprime ici, id ET nom
 * vérifiés (un vrai type qui aurait repris l'un de ces ids reste), et seulement si aucun plat ne s'en sert.
 */
export const TYPES_DE_TEST: ReadonlyArray<{ id: number; name: string }> = [
	{ id: 6, name: 'Nouveau type custom' },
	{ id: 7, name: 'Nouveau type 2' },
	{ id: 8, name: 'Nouveau type 3' },
	{ id: 9, name: 'Type de plat de test' },
	{ id: 10, name: 'Quatrieme test de type' },
]

/** Supprime les types de plat de test encore présents et inutilisés ; garde (et signale) ceux qu'un plat utilise. */
export async function supprimerTypesDeTest(payload: Payload, journal: (m: string) => void = console.log) {
	const o = { overrideAccess: true, depth: 0 } as const
	const { docs } = await payload.find({
		collection: 'type-dishes',
		where: { id: { in: TYPES_DE_TEST.map(t => t.id) } },
		pagination: false,
		...o,
	})
	const supprimes: number[] = []
	for (const type of docs) {
		if (!TYPES_DE_TEST.some(t => t.id === type.id && t.name === type.name)) continue
		// Tous les restaurants, plats désactivés compris : un plat ne doit jamais perdre son type sans qu'on le voie.
		const { totalDocs } = await payload.count({
			collection: 'dishes',
			where: { typeDish: { equals: type.id } },
			overrideAccess: true,
		})
		if (totalDocs > 0) {
			journal(`seed : type de plat de test ${type.id} « ${type.name} » gardé, ${totalDocs} plat(s) s'en servent`)
			continue
		}
		await payload.delete({ collection: 'type-dishes', id: type.id, ...o })
		supprimes.push(type.id)
	}
	if (supprimes.length) journal(`seed : types de plat de test supprimés : ${supprimes.join(', ')}`)
	return supprimes
}

async function existe(payload: Payload, collection: 'media' | 'type-dishes', id: number): Promise<boolean> {
	const { totalDocs } = await payload.count({ collection, where: { id: { equals: id } }, overrideAccess: true })
	return totalDocs > 0
}

/**
 * Garde de `--production` : les fichiers doivent partir dans le stockage S3 de l'application (pas sur le disque de
 * la machine qui lance le seed) et le super-admin doit être créé. Renvoie la liste des problèmes (vide : on peut semer).
 */
export function problemesProduction(env: Record<string, string | undefined>): string[] {
	const manquantes = (noms: string[]) => noms.filter(n => !env[n])
	const p: string[] = []
	const s3 = manquantes(['S3_BUCKET', 'S3_ENDPOINT', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'])
	if (s3.length) p.push(`stockage S3 de l'application requis (${s3.join(', ')} manquant)`)
	const sa = manquantes(['FORMENU_SUPERADMIN_EMAIL', 'FORMENU_SUPERADMIN_PASSWORD'])
	if (sa.length) p.push(`super-admin requis (${sa.join(', ')} manquant)`)
	if (env.FORMENU_DB_PUSH !== '0') p.push('FORMENU_DB_PUSH=0 requis (base migrée, jamais poussée)')
	return p
}

/** Recale createdAt / updatedAt sur Strapi (Payload les fixe à l'instant de création). */
async function horodater(
	payload: Payload,
	table: string,
	lignes: Array<{ id: number; createdAt: string; updatedAt: string }>
) {
	for (const l of lignes) {
		await payload.db.drizzle.execute(
			sql`update ${sql.identifier(table)} set created_at = ${l.createdAt}::timestamptz, updated_at = ${l.updatedAt}::timestamptz where id = ${l.id}`
		)
	}
}

/** Séquence d'id au-delà du plus grand id (sinon le prochain document créé reprendrait l'id 1). */
async function recalerSequence(payload: Payload, table: string) {
	await payload.db.drizzle.execute(
		sql.raw(
			`select setval(pg_get_serial_sequence('"${table}"', 'id'), greatest((select coalesce(max(id), 0) from "${table}"), 1))`
		)
	)
}

/** Option `--reinitialiser-mots-de-passe` (ou FORMENU_SEED_REINITIALISER_MOTS_DE_PASSE=1, pour le service `seed` du compose). */
export function reinitialisationDemandee(
	args: string[] = process.argv,
	env: Record<string, string | undefined> = process.env
): boolean {
	return args.includes('--reinitialiser-mots-de-passe') || env.FORMENU_SEED_REINITIALISER_MOTS_DE_PASSE === '1'
}

/**
 * Compte du seed (super-admin, restaurateur de démo). Créé avec le mot de passe de l'environnement s'il n'existe pas.
 * S'il existe déjà, seul son profil est remis (rôle, restaurant, nom) : son mot de passe n'est PAS réécrit, sinon
 * chaque relance du seed (FORMENU_SEED resté à 1, rafraîchissement de la démo) annulerait un mot de passe changé depuis
 * dans /cms ou par « mot de passe oublié », et le remettrait à la valeur restée dans les variables du serveur.
 * `reinitialiserMotDePasse` (option explicite) garde le moyen de le remettre à la valeur de l'environnement.
 */
async function compte(
	payload: Payload,
	email: string | undefined,
	motDePasse: string | undefined,
	donnees: Record<string, unknown>,
	reinitialiserMotDePasse = false
) {
	if (!email || !motDePasse) return null
	const existant = await payload.find({
		collection: 'users',
		where: { email: { equals: email } },
		overrideAccess: true,
		depth: 0,
		limit: 1,
	})
	if (existant.docs[0]) {
		const data = { _verified: true, ...donnees, ...(reinitialiserMotDePasse ? { password: motDePasse } : {}) }
		await payload.update({ collection: 'users', id: existant.docs[0].id, data, overrideAccess: true, depth: 0 })
		return existant.docs[0].id
	}
	const cree = await payload.create({
		collection: 'users',
		data: { email, password: motDePasse, _verified: true, ...donnees } as never,
		overrideAccess: true,
		depth: 0,
		disableVerificationEmail: true,
	})
	return cree.id
}

export async function semer(
	payload: Payload,
	{
		journal = console.log,
		reinitialiserMotsDePasse = false,
	}: { journal?: (m: string) => void; reinitialiserMotsDePasse?: boolean } = {}
) {
	const d = lireDonnees()
	const empreintes: Record<string, string> = existsSync(EMPREINTES) ? JSON.parse(readFileSync(EMPREINTES, 'utf8')) : {}
	const o = { overrideAccess: true, depth: 0 } as const

	// Comptes rattachés au restaurant de démo : détachés le temps de le recréer, puis rattachés de nouveau.
	const rattaches = (
		await payload.find({
			collection: 'users',
			where: { company: { equals: d.restaurant.id } },
			...o,
			pagination: false,
			select: { email: true },
		})
	).docs.map(u => u.id)

	await vider(payload, d)

	const r = d.restaurant
	await payload.create({
		collection: 'companies',
		data: {
			id: r.id,
			name: r.name,
			description: r.description,
			street: r.street,
			postcode: r.postcode,
			city: r.city,
			country: r.country,
			slug: r.slug,
			color: r.color,
			fonts: (r.fonts as 'lato') ?? 'lato',
			fontsTitle: (r.fontsTitle as 'fraunces') ?? 'fraunces',
			activated: r.activated,
			isDemo: true,
			content: {
				metadataTitle: r.content.metadataTitle,
				metadataDescription: r.content.metadataDescription,
				homeTitle: r.content.homeTitle,
				homeSubtitle: r.content.homeSubtitle,
			},
		},
		...o,
	})

	for (const f of d.files) {
		if (f.commun && (await existe(payload, 'media', f.id))) {
			// Média commun déjà là (relance) : on garde le fichier et les liens des autres restaurants.
			await payload.update({ collection: 'media', id: f.id, data: { alt: f.alt ?? null, company: null }, ...o })
			continue
		}
		const tampon = await original(f, empreintes)
		await payload.create({
			collection: 'media',
			data: { id: f.id, alt: f.alt ?? null, company: f.commun ? null : r.id },
			file: { data: tampon, mimetype: f.mime, name: path.basename(new URL(f.url).pathname), size: tampon.length },
			...o,
		})
	}
	writeFileSync(EMPREINTES, `${JSON.stringify(Object.fromEntries(Object.entries(empreintes).sort()), null, '\t')}\n`)

	await payload.update({
		collection: 'companies',
		id: r.id,
		data: { content: { homeImage: r.content.homeImage, homeBackgroundImages: r.content.homeBackgroundImages } },
		...o,
	})
	await payload.updateGlobal({ slug: 'site', data: { ...d.site }, ...o })

	for (const t of d.typeDishes) {
		const data = { name: t.name, color: t.color, icon: t.icon }
		if (await existe(payload, 'type-dishes', t.id))
			await payload.update({ collection: 'type-dishes', id: t.id, data, ...o })
		else await payload.create({ collection: 'type-dishes', data: { id: t.id, ...data }, ...o })
	}
	await supprimerTypesDeTest(payload, journal)
	for (const m of d.menus) {
		await payload.create({
			collection: 'menus',
			data: {
				id: m.id,
				title: m.title,
				description: m.description,
				activated: m.activated,
				availableFrom: m.availableFrom,
				availableTo: m.availableTo,
				color: m.color,
				fonts: (m.fonts as 'lato' | null) ?? undefined,
				fontsTitle: (m.fontsTitle as 'fraunces' | null) ?? undefined,
				image: m.image,
				background: m.background,
				company: r.id,
			},
			...o,
		})
	}
	// Catégories : parents d'abord (la profondeur est calculée depuis le parent).
	const categories = [...d.categories].sort(
		(a, b) => (a.parent === null ? 0 : 1) - (b.parent === null ? 0 : 1) || a.id - b.id
	)
	for (const c of categories) {
		const cree = await payload.create({
			collection: 'categories',
			data: {
				id: c.id,
				name: c.name,
				order: c.order,
				menuOrder: c.menuOrder ?? null,
				icon: c.icon,
				menu: c.menu,
				parent: c.parent,
				company: r.id,
			},
			...o,
		})
		if (c.depth !== null && cree.depth !== c.depth)
			throw new Error(`catégorie ${c.id} : profondeur ${cree.depth} au lieu de ${c.depth}`)
	}
	for (const i of d.ingredients) {
		await payload.create({
			collection: 'ingredients',
			data: {
				id: i.id,
				name: i.name,
				activated: i.activated,
				availableFrom: i.availableFrom,
				availableTo: i.availableTo,
				company: r.id,
			},
			...o,
		})
	}
	// Plats : parents d'abord (aucun sous-plat dans les données actuelles, l'ordre reste correct sinon).
	const plats = [...d.dishes].sort(
		(a, b) => (a.parentDish === null ? 0 : 1) - (b.parentDish === null ? 0 : 1) || a.id - b.id
	)
	for (const p of plats) {
		await payload.create({
			collection: 'dishes',
			data: {
				id: p.id,
				name: p.name,
				description: p.description,
				price: p.price,
				activated: p.activated,
				order: p.order,
				availableFrom: p.availableFrom,
				availableTo: p.availableTo,
				allergens: p.allergens,
				diet: p.diet,
				isSideDish: p.isSideDish,
				image: p.image,
				typeDish: p.typeDish,
				category: p.category,
				parentDish: p.parentDish,
				ingredients: p.ingredients,
				company: r.id,
			},
			...o,
		})
	}
	for (const a of d.blogArticles) {
		const cree = await payload.create({
			collection: 'blog-articles',
			data: {
				title: a.title,
				slug: a.slug,
				date: a.date,
				excerpt: a.excerpt,
				content: a.content,
				_status: 'published',
			},
			...o,
		})
		await horodater(payload, 'blog_articles', [
			{ id: cree.id as number, createdAt: a.createdAt, updatedAt: a.updatedAt },
		])
	}

	await horodater(payload, 'companies', [r])
	await horodater(payload, 'media', d.files)
	await horodater(payload, 'type_dishes', d.typeDishes)
	await horodater(payload, 'menus', d.menus)
	await horodater(payload, 'categories', d.categories)
	await horodater(payload, 'ingredients', d.ingredients)
	await horodater(payload, 'dishes', d.dishes)
	for (const table of ['companies', 'media', 'type_dishes', 'menus', 'categories', 'ingredients', 'dishes']) {
		await recalerSequence(payload, table)
	}

	for (const id of rattaches) await payload.update({ collection: 'users', id, data: { company: r.id }, ...o })

	const superadmin = await compte(
		payload,
		process.env.FORMENU_SUPERADMIN_EMAIL,
		process.env.FORMENU_SUPERADMIN_PASSWORD,
		{
			role: 'superadmin',
			firstname: 'Super',
			lastname: 'Admin',
		},
		reinitialiserMotsDePasse
	)
	const demo = await compte(
		payload,
		process.env.FORMENU_DEMO_EMAIL,
		process.env.FORMENU_DEMO_PASSWORD,
		{
			role: 'restaurateur',
			company: r.id,
			firstname: process.env.FORMENU_DEMO_FIRSTNAME || null,
			lastname: process.env.FORMENU_DEMO_LASTNAME || null,
			username: process.env.FORMENU_DEMO_USERNAME || null,
		},
		reinitialiserMotsDePasse
	)

	journal(
		`seed : restaurant ${r.id} « ${r.name} », ${d.menus.length} carte(s), ${d.categories.length} catégories, ${d.dishes.length} plats, ` +
			`${d.ingredients.length} ingrédients, ${d.typeDishes.length} types de plat, ${d.files.length} médias, ${d.blogArticles.length} articles ; ` +
			`super-admin ${superadmin ? 'prêt' : 'absent (FORMENU_SUPERADMIN_* non défini)'}, restaurateur de démo ${demo ? 'prêt' : 'absent (FORMENU_DEMO_* non défini)'}`
	)
}

const lanceDirectement = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (lanceDirectement) {
	if (process.argv.includes('--production')) {
		const problemes = problemesProduction(process.env)
		if (problemes.length) {
			console.error(`seed --production refusé : ${problemes.join(' ; ')}. Voir docs/deploiement-coolify.md §5.`)
			process.exit(2)
		}
	} else if (!process.env.S3_BUCKET) {
		console.log(
			`seed : fichiers des médias écrits sur CETTE machine (${path.resolve(process.env.FORMENU_FICHIERS || process.cwd(), 'media')}). En production : --production et S3_*.`
		)
	}
	const { default: config } = await import('../../src/payload.config')
	const payload = await getPayload({ config })
	try {
		await semer(payload, { reinitialiserMotsDePasse: reinitialisationDemandee() })
	} finally {
		await payload.destroy()
	}
	process.exit(0)
}
