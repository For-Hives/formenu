/**
 * Cloisonnement vu de l'extérieur : l'API REST (/api) et /cms d'un serveur lancé sur la base de test.
 * Lancer le serveur construit avec la même base que les tests, puis :
 *   FORMENU_TEST_URL=http://127.0.0.1:3361 npm run test:int
 * Sans FORMENU_TEST_URL, ces tests sont sautés.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import path from 'node:path'

import type { Payload } from 'payload'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'

import { type Monde, PNG, payloadDeTest, preparerMonde } from './aide'

const URL_TEST = process.env.FORMENU_TEST_URL
let m: Monde
let payload: Payload
let cookieA = ''

async function api(chemin: string, init: RequestInit & { cookie?: string } = {}) {
	const headers = new Headers(init.headers)
	if (init.cookie) headers.set('cookie', init.cookie)
	if (init.body && typeof init.body === 'string') headers.set('content-type', 'application/json')
	// Requête « même origine », comme depuis le navigateur sur le site.
	headers.set('origin', URL_TEST as string)
	return fetch(`${URL_TEST}${chemin}`, { ...init, headers, redirect: 'manual' })
}

/** GET avec un en-tête Host choisi (fetch ne permet pas de le changer). */
function getAvecHote(
	chemin: string,
	hote: string
): Promise<{ status: number; type: string; corps: string; location: string }> {
	const u = new URL(chemin, URL_TEST)
	return new Promise((ok, ko) => {
		const req = request({ hostname: u.hostname, port: u.port, path: u.pathname, headers: { host: hote } }, rep => {
			let corps = ''
			rep.setEncoding('utf8')
			rep.on('data', b => (corps += b))
			rep.on('end', () =>
				ok({
					status: rep.statusCode ?? 0,
					type: String(rep.headers['content-type'] ?? ''),
					corps,
					location: String(rep.headers.location ?? ''),
				})
			)
		})
		req.on('error', ko)
		req.end()
	})
}

async function connexion(email: string, motDePasse: string) {
	const rep = await api('/api/users/login', { method: 'POST', body: JSON.stringify({ email, password: motDePasse }) })
	expect(rep.status).toBe(200)
	const cookie = rep.headers.getSetCookie().find(c => c.startsWith('payload-token='))
	expect(cookie).toBeTruthy()
	return cookie!.split(';')[0]
}

describe.skipIf(!URL_TEST)('API REST et /cms', () => {
	beforeAll(async () => {
		payload = await payloadDeTest()
		m = await preparerMonde(payload)
		cookieA = await connexion(m.A.user.email as string, m.A.motDePasse)
	})

	it('public : aucun compte, aucune photo de profil, aucun document de B hors ligne', async () => {
		expect((await api('/api/users')).status).toBe(403)
		const avatars = await (await api('/api/avatars')).json()
		expect(avatars.totalDocs ?? 0).toBe(0)
		for (const col of ['dishes', 'categories', 'ingredients', 'menus', 'media']) {
			const rep = await (await api(`/api/${col}?depth=2&limit=500&where[company][equals]=${m.B.company}`)).json()
			expect(rep.totalDocs, col).toBe(0)
		}
		const companies = await (await api('/api/companies?depth=3')).json()
		expect(companies.docs.map((c: { id: number }) => c.id)).toEqual([1])
		expect(JSON.stringify(companies)).not.toMatch(/@|password|hash|salt/)
	})

	it('public : les fichiers de B (média, photo de profil) ne sont pas servis', async () => {
		const media = await payload.findByID({ collection: 'media', id: m.B.media, overrideAccess: true })
		expect((await api(`/api/media/file/${media.filename}`)).status).toBeGreaterThanOrEqual(400)
		const avatar = await payload.findByID({ collection: 'avatars', id: m.B.avatar, overrideAccess: true })
		expect((await api(`/api/avatars/file/${avatar.filename}`)).status).toBeGreaterThanOrEqual(400)
		// Un média commun reste servi.
		const commun = await payload.findByID({ collection: 'media', id: 3, overrideAccess: true })
		expect((await api(`/api/media/file/${commun.filename}`)).status).toBe(200)
	})

	it('A connecté : rien de B, même avec depth=2 et filtres, ni compte ni photo', async () => {
		for (const col of ['dishes', 'categories', 'ingredients', 'menus', 'media']) {
			const rep = await (await api(`/api/${col}?depth=2&limit=500`, { cookie: cookieA })).json()
			expect(JSON.stringify(rep), col).not.toContain('[B]')
		}
		const users = await (await api('/api/users?depth=2', { cookie: cookieA })).json()
		expect(users.docs.map((u: { id: number }) => u.id)).toEqual([m.A.user.id])
		expect((await api(`/api/users/${m.B.user.id}`, { cookie: cookieA })).status).toBe(404)
		const avatar = await payload.findByID({ collection: 'avatars', id: m.B.avatar, overrideAccess: true })
		expect((await api(`/api/avatars/file/${avatar.filename}`, { cookie: cookieA })).status).toBeGreaterThanOrEqual(400)
	})

	it('A connecté : PATCH de son compte avec rôle et restaurant ignorés ; PATCH chez B refusé', async () => {
		const rep = await api(`/api/users/${m.A.user.id}`, {
			method: 'PATCH',
			cookie: cookieA,
			body: JSON.stringify({ role: 'superadmin', company: m.B.company }),
		})
		expect(rep.status).toBe(200)
		const moi = await payload.findByID({ collection: 'users', id: m.A.user.id, depth: 0, overrideAccess: true })
		expect([moi.role, moi.company]).toEqual(['restaurateur', m.A.company])
		const chezB = await api(`/api/dishes/${m.B.platActif}`, {
			method: 'PATCH',
			cookie: cookieA,
			body: JSON.stringify({ name: 'piraté' }),
		})
		expect(chezB.status).toBeGreaterThanOrEqual(400)
		const suppr = await api(`/api/dishes/${m.B.platActif}`, { method: 'DELETE', cookie: cookieA })
		expect(suppr.status).toBeGreaterThanOrEqual(400)
		expect((await payload.findByID({ collection: 'dishes', id: m.B.platActif, overrideAccess: true })).name).toBe(
			'Plat public [B]'
		)
	})

	it('liste publique : A ne la change que chez lui ; ni B ni le public par REST', async () => {
		const lire = async (id: number) =>
			(await payload.findByID({ collection: 'companies', id, depth: 0, overrideAccess: true })).listePublique
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, overrideAccess: true })
		try {
			const chezB = await api(`/api/companies/${m.B.company}`, {
				method: 'PATCH',
				cookie: cookieA,
				body: JSON.stringify({ listePublique: true }),
			})
			expect(chezB.status).toBeGreaterThanOrEqual(400)
			const masse = await api(`/api/companies?where[id][equals]=${m.B.company}`, {
				method: 'PATCH',
				cookie: cookieA,
				body: JSON.stringify({ listePublique: true }),
			})
			expect((await masse.json()).docs ?? []).toHaveLength(0)
			const anonyme = await api(`/api/companies/${m.B.company}`, {
				method: 'PATCH',
				body: JSON.stringify({ listePublique: true }),
			})
			expect(anonyme.status).toBeGreaterThanOrEqual(400)
			expect(await lire(m.B.company)).toBe(false)
			const chezA = await api(`/api/companies/${m.A.company}`, {
				method: 'PATCH',
				cookie: cookieA,
				body: JSON.stringify({ listePublique: true }),
			})
			expect(chezA.status).toBe(200)
			expect(await lire(m.A.company)).toBe(true)
		} finally {
			await payload.update({
				collection: 'companies',
				id: m.B.company,
				data: { activated: false },
				overrideAccess: true,
			})
			await payload.update({
				collection: 'companies',
				id: m.A.company,
				data: { listePublique: false },
				overrideAccess: true,
			})
		}
	})

	it('restaurant en ligne non listé : absent de /api/companies pour le public, ses images toujours servies', async () => {
		const o = { overrideAccess: true, depth: 0 } as const
		const media = await payload.findByID({ collection: 'media', id: m.B.media, ...o })
		const idsListes = async (requete = '', cookie?: string) =>
			((await (await api(`/api/companies?limit=500${requete}`, { cookie })).json()).docs ?? []).map(
				(c: { id: number }) => c.id
			)
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, ...o })
		try {
			// En ligne, sans accord pour la liste publique : ni liste, ni filtre, ni lecture par id ou par relation.
			expect(await idsListes()).toEqual([1])
			// (Le restaurant de démo est listé sans accord : c'est le seul que ce filtre renvoie encore.)
			expect(await idsListes('&where[listePublique][equals]=false')).toEqual([1])
			expect(await idsListes('&where[slug][equals]=restaurant-b')).toEqual([])
			expect((await api(`/api/companies/${m.B.company}`)).status).toBe(404)
			const plats = await (await api(`/api/dishes?depth=2&where[company][equals]=${m.B.company}`)).json()
			expect(plats.totalDocs).toBeGreaterThan(0)
			expect(JSON.stringify(plats)).not.toMatch(/Restaurant B|restaurant-b/)
			// Un autre restaurateur connecté n'en voit pas plus que le public ; le sien reste lisible.
			expect(await idsListes('', cookieA)).toEqual([1])
			// La carte du restaurant (API locale, slug connu) et ses images (servies par /api/media/file) ne changent pas.
			expect((await api(`/api/media/file/${media.filename}`)).status).toBe(200)
			const carte = await getAvecHote('/restaurant-b', 'app.localhost')
			expect(carte.status).toBe(200)
			expect(carte.corps).toContain('Restaurant B')
			// Avec son accord, il est listé.
			await payload.update({ collection: 'companies', id: m.B.company, data: { listePublique: true }, ...o })
			expect(await idsListes()).toEqual([1, m.B.company])
			expect((await api(`/api/companies/${m.B.company}`)).status).toBe(200)
		} finally {
			await payload.update({
				collection: 'companies',
				id: m.B.company,
				data: { activated: false, listePublique: false },
				...o,
			})
		}
	})

	it('/cms/forgot : renvoyé vers le mot de passe oublié de l’admin (la route de Payload est fermée)', async () => {
		const rep = await api('/cms/forgot')
		expect(rep.status).toBe(307)
		expect(new URL(rep.headers.get('location') ?? '', URL_TEST).pathname).toBe('/admin/mot-de-passe-oublie')
		expect((await api('/cms/login')).status).toBe(200)
	})

	it('A connecté : POST avec le restaurant de B → créé chez A ; relation vers B refusée', async () => {
		const rep = await api('/api/ingredients', {
			method: 'POST',
			cookie: cookieA,
			body: JSON.stringify({ name: 'Ciboulette http', company: m.B.company }),
		})
		expect(rep.status).toBe(201)
		const { doc } = await rep.json()
		const cree = await payload.findByID({ collection: 'ingredients', id: doc.id, depth: 0, overrideAccess: true })
		expect(cree.company).toBe(m.A.company)
		await payload.delete({ collection: 'ingredients', id: doc.id, overrideAccess: true })
		const relie = await api('/api/dishes', {
			method: 'POST',
			cookie: cookieA,
			body: JSON.stringify({ name: 'x', ingredients: [m.B.ingredient] }),
		})
		expect(relie.status).toBe(400)
	})

	it('A connecté : envoi de fichier rangé chez A, SVG refusé', async () => {
		const form = new FormData()
		form.append('file', new Blob([PNG], { type: 'image/png' }), 'envoi-a.png')
		form.append('_payload', JSON.stringify({ company: m.B.company }))
		const rep = await api('/api/media', { method: 'POST', cookie: cookieA, body: form })
		expect(rep.status).toBe(201)
		const { doc } = await rep.json()
		expect(typeof doc.company === 'object' ? doc.company.id : doc.company).toBe(m.A.company)
		await payload.delete({ collection: 'media', id: doc.id, overrideAccess: true })
		const svg = new FormData()
		svg.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), 'x.svg')
		expect((await api('/api/media', { method: 'POST', cookie: cookieA, body: svg })).status).toBe(400)
	})

	it("A connecté : impossible de choisir l'id d'un document (création ou modification)", async () => {
		const rep = await api('/api/ingredients', {
			method: 'POST',
			cookie: cookieA,
			body: JSON.stringify({ name: 'id forcé', id: 999999 }),
		})
		expect(rep.status).toBe(201)
		const { doc } = await rep.json()
		expect(doc.id).toBeLessThan(999999)
		const patch = await api(`/api/ingredients/${doc.id}`, {
			method: 'PATCH',
			cookie: cookieA,
			body: JSON.stringify({ id: 888888, name: 'id forcé 2' }),
		})
		expect(patch.status).toBe(200)
		expect(
			await payload.count({
				collection: 'ingredients',
				where: { id: { greater_than_equal: 888888 } },
				overrideAccess: true,
			})
		).toEqual({ totalDocs: 0 })
		expect((await payload.findByID({ collection: 'ingredients', id: doc.id, overrideAccess: true })).name).toBe(
			'id forcé 2'
		)
		await payload.delete({ collection: 'ingredients', id: doc.id, overrideAccess: true })
	})

	it("A connecté : un fichier du même nom que celui de B ne l'écrase pas et ne donne pas accès à son contenu", async () => {
		const mediaB = await payload.findByID({ collection: 'media', id: m.B.media, overrideAccess: true })
		const cheminB = path.resolve(process.env.FORMENU_FICHIERS as string, 'media', mediaB.filename as string)
		const avant = createHash('sha256').update(readFileSync(cheminB)).digest('hex')
		const autre = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#ff0000' } })
			.png()
			.toBuffer()
		const form = new FormData()
		form.append('file', new Blob([autre], { type: 'image/png' }), mediaB.filename as string)
		const rep = await api('/api/media', { method: 'POST', cookie: cookieA, body: form })
		expect(rep.status).toBe(201)
		const { doc } = await rep.json()
		expect(doc.filename).not.toBe(mediaB.filename)
		expect(createHash('sha256').update(readFileSync(cheminB)).digest('hex')).toBe(avant)
		// Renommer son média vers le fichier de B ne doit ni réussir à le pointer, ni l'exposer.
		await api(`/api/media/${doc.id}`, {
			method: 'PATCH',
			cookie: cookieA,
			body: JSON.stringify({ filename: mediaB.filename, url: `/api/media/file/${mediaB.filename}` }),
		})
		const apres = await payload.findByID({ collection: 'media', id: doc.id, depth: 0, overrideAccess: true })
		expect(apres.filename).not.toBe(mediaB.filename)
		expect((await api(`/api/media/file/${mediaB.filename}`, { cookie: cookieA })).status).toBeGreaterThanOrEqual(400)
		expect(createHash('sha256').update(readFileSync(cheminB)).digest('hex')).toBe(avant)
		await payload.delete({ collection: 'media', id: doc.id, overrideAccess: true })
	})

	it('/cms : refusé à un restaurateur, ouvert au super-admin', async () => {
		const rep = await api('/cms', { cookie: cookieA })
		const html = rep.status === 200 ? await rep.text() : ''
		// Payload renvoie vers sa page « non autorisé » (ou la connexion) au lieu du tableau de bord.
		expect(rep.status === 307 || rep.status === 302 || /unauthorized|non autoris/i.test(html)).toBe(true)
		expect(html).not.toMatch(/collections\/dishes/)
		const cookieSuper = await connexion('super@test.formenu.localhost', m.A.motDePasse)
		const accueil = await api('/cms', { cookie: cookieSuper })
		expect(accueil.status).toBe(200)
		expect(await accueil.text()).toMatch(/collections\/dishes/)
	})

	it("l'inscription du premier compte est fermée dès qu'un compte existe", async () => {
		const rep = await api('/api/users/first-register', {
			method: 'POST',
			body: JSON.stringify({ email: 'intrus@test.formenu.localhost', password: 'Intrus-12345678', role: 'superadmin' }),
		})
		expect(rep.status).toBeGreaterThanOrEqual(400)
	})

	it('routes de compte de Payload fermées, chemins encodés compris (premier compte, mot de passe oublié, réinitialisation, vérification)', async () => {
		const intrus = 'intrus-encode@test.formenu.localhost'
		// 404 (route remplacée) et non 403 (route de Payload, qui refuse parce qu'un compte existe) : la fermeture tient
		// aussi sur une base sans compte.
		for (const chemin of [
			'first-register',
			'%66irst-register',
			'%46irst-register',
			'first%2Dregister',
			'%66irst%2Dregister',
		]) {
			const rep = await api(`/api/users/${chemin}`, {
				method: 'POST',
				body: JSON.stringify({ email: intrus, password: 'Intrus-12345678', role: 'superadmin' }),
			})
			expect(rep.status, chemin).toBe(404)
		}
		expect(
			(await payload.find({ collection: 'users', where: { email: { equals: intrus } }, overrideAccess: true }))
				.totalDocs
		).toBe(0)
		const avant = await payload.findByID({
			collection: 'users',
			id: m.A.user.id,
			overrideAccess: true,
			showHiddenFields: true,
		})
		for (const chemin of ['forgot-password', '%66orgot-password', '%46orgot-password', 'forgot%2Dpassword']) {
			const rep = await api(`/api/users/${chemin}`, { method: 'POST', body: JSON.stringify({ email: m.A.user.email }) })
			expect(rep.status, chemin).toBe(404)
		}
		const apres = await payload.findByID({
			collection: 'users',
			id: m.A.user.id,
			overrideAccess: true,
			showHiddenFields: true,
		})
		expect(apres.resetPasswordToken ?? null).toBe(avant.resetPasswordToken ?? null)
		for (const chemin of ['reset-password', '%72eset-password', 'reset%2Dpassword', 'verify/abc', '%76erify/abc']) {
			const rep = await api(`/api/users/${chemin}`, {
				method: 'POST',
				body: JSON.stringify({ token: 'abc', password: 'Intrus-12345678' }),
			})
			expect(rep.status, chemin).toBe(404)
		}
		for (const chemin of ['/cms/create-first-user', '/cms/%63reate-first-user'])
			expect((await api(chemin)).status, chemin).toBe(404)
		// Pas de GraphQL : ses mutations de compte contourneraient ces fermetures.
		expect(
			(await api('/api/graphql', { method: 'POST', body: JSON.stringify({ query: '{ __typename }' }) })).status
		).toBeGreaterThanOrEqual(400)
	})

	it('route de santé : 200 sans session, sur le site comme sur l’hôte de la carte, sans détail interne', async () => {
		const rep = await api('/api/health')
		expect(rep.status).toBe(200)
		expect(rep.headers.get('cache-control')).toBe('no-store')
		expect(await rep.json()).toEqual({ ok: true })
		const carte = await getAvecHote('/api/health', 'app.localhost')
		expect([carte.status, carte.corps]).toEqual([200, '{"ok":true}'])
	})

	it('aucune collection de verrous de document exposée', async () => {
		expect((await api('/api/payload-locked-documents?depth=2', { cookie: cookieA })).status).toBe(404)
	})

	it('hôte de la carte : /<slug>/<catégorie> réécrit vers /carte, ressources de public/ intactes', async () => {
		// Accueil de la carte (lot L4) : liste des restaurants, liens /<slug> sur l'hôte de la carte.
		const carte = await getAvecHote('/', 'app.localhost')
		expect(carte.corps).toContain('href="/le-cormoran-bleu"')
		const categorie = await getAvecHote('/le-cormoran-bleu/1', 'app.localhost')
		expect(categorie.status).toBe(200)
		expect(categorie.corps).toContain('Plateau du Mousse')
		expect(categorie.corps).not.toMatch(/test\.formenu\.localhost|Bearer|"password"/)
		// Ancien slug du restaurant de démo : redirection permanente, sous les deux formes d'URL.
		for (const [chemin, hote, cible] of [
			['/les-pieds-dans-l-eau/10', 'app.localhost', '/le-cormoran-bleu/10'],
			['/carte/les-pieds-dans-l-eau', '127.0.0.1', '/carte/le-cormoran-bleu'],
		]) {
			const r = await getAvecHote(chemin, hote)
			expect(r.status).toBe(308)
			expect(new URL(r.location, URL_TEST).pathname).toBe(cible)
		}
		// Slug ou section inconnus : écran 404 de la carte, jamais indexé, avec un vrai statut 404 (plus de loading.tsx
		// qui envoyait 200 avant notFound()).
		const inconnu = await getAvecHote('/slug-inexistant-l4', 'app.localhost')
		expect(inconnu.status).toBe(404)
		expect(inconnu.corps).toContain('noindex')
		for (const chemin of ['/le-cormoran-bleu/999999', '/le-cormoran-bleu/abc', '/slug-inconnu/cart']) {
			expect((await getAvecHote(chemin, 'app.localhost')).status, chemin).toBe(404)
		}
		expect((await getAvecHote('/carte/slug-inconnu', '127.0.0.1')).status).toBe(404)
		// /admin et /cms sur l'hôte de la carte : renvoyés vers SERVER_URL en production (adresseHorsCarte, src/proxy.ts).
		// Ici SERVER_URL est locale : aucun renvoi (ni relatif vers soi-même, en boucle, ni 302/308), la page est servie.
		// Le renvoi réel vers une SERVER_URL publique est vérifié par routage.int.spec.ts (adresseHorsCarte).
		for (const chemin of ['/admin', '/cms']) {
			const r = await getAvecHote(chemin, 'app.localhost')
			expect([r.status, r.location], chemin).toEqual([200, ''])
		}
		// Sur l'hôte de la vitrine, la même adresse sert la vitrine.
		// (Le témoin data-groupe de la page de socle a disparu avec la vraie vitrine, lot L5 : l'enveloppe #__next la signe.)
		expect((await getAvecHote('/', '127.0.0.1')).corps).toContain('id="__next"')
		const icone = await getAvecHote('/icons/magnifying-glass.svg', 'app.localhost')
		expect([icone.status, icone.type]).toEqual([200, 'image/svg+xml'])
		const ancienne = await fetch(`${URL_TEST}/auth/signin`, { redirect: 'manual' })
		expect(ancienne.status).toBe(308)
		expect(new URL(ancienne.headers.get('location') ?? '', URL_TEST).pathname).toBe('/admin/connexion')
		const admin = await fetch(`${URL_TEST}/admin`, { redirect: 'manual' })
		expect(admin.status).toBe(307)
		expect(new URL(admin.headers.get('location') ?? '', URL_TEST).pathname).toBe('/admin/connexion')
	})

	it('admin (lot L6) : pages relues côté serveur, rien d’un autre restaurant, aucun jeton dans la page', async () => {
		// Sans session : la page de connexion ; le logo de l'admin (affiché sur la page de connexion) reste servi.
		expect((await api('/admin/cartes')).status).toBe(307)
		const logo = await api('/admin/menu_final.svg')
		// Adresse relative : derrière le proxy, req.url vaut http://0.0.0.0:3000 (logo cassé sur la préproduction).
		expect(logo.headers.get('location')).toMatch(/^\/_next\/static\/media\//)
		expect(new URL(logo.headers.get('location') ?? '', URL_TEST).pathname).toMatch(
			/^\/_next\/static\/media\/menu_final\.[0-9a-f]+\.svg$/
		)
		expect(new URL((await api('/admin/menu_final.svg/x')).headers.get('location') ?? '', URL_TEST).pathname).toBe(
			'/admin/connexion'
		)
		// Un cookie quelconque passe le proxy, pas la page : elle relit la session et renvoie vers la connexion.
		// Le loading.js de l'admin (gardé de l'ancien) ouvre le flux avant : statut 200 et redirection dans le flux.
		const faux = await api('/admin/cartes', { cookie: 'payload-token=faux' })
		const corpsFaux = await faux.text()
		expect(corpsFaux).toContain('NEXT_REDIRECT;replace;/admin/connexion;307')
		expect(corpsFaux).not.toMatch(/Menu de base|Le Cormoran Bleu/)

		const logoConnecte = await api('/admin/menu_final.svg', { cookie: cookieA })
		expect(new URL(logoConnecte.headers.get('location') ?? '', URL_TEST).pathname).toMatch(
			/^\/_next\/static\/media\/menu_final\.[0-9a-f]+\.svg$/
		)
		for (const chemin of [
			'/admin',
			'/admin/cartes',
			'/admin/cartes/5',
			'/admin/cartes/5/modifier',
			'/admin/plats',
			'/admin/categories',
			'/admin/ingredients',
			'/admin/profil',
		]) {
			const rep = await api(chemin, { cookie: cookieA })
			expect([chemin, rep.status]).toEqual([chemin, 200])
			const corps = await rep.text()
			expect(corps).not.toMatch(/\[B\]|b@test\.formenu|salt|loginAttempts|Bearer|eyJ[A-Za-z0-9_-]{10,}\./)
			expect(corps).not.toContain(cookieA.split('=')[1])
		}
		// La carte de B, vue par A : 404, comme une carte qui n'existe pas.
		await payload.update({ collection: 'companies', id: m.B.company, data: { activated: true }, overrideAccess: true })
		try {
			for (const chemin of [
				`/admin/cartes/${m.B.menu}`,
				`/admin/cartes/${m.B.menu}/modifier`,
				'/admin/cartes/999999',
			]) {
				const rep = await api(chemin, { cookie: cookieA })
				const corps = await rep.text()
				// La page 404 de l'admin est un composant client : le flux porte l'erreur 404, pas son texte.
				expect(corps).toContain('NEXT_HTTP_ERROR_FALLBACK;404')
				expect(corps).not.toContain('[B]')
			}
		} finally {
			await payload.update({
				collection: 'companies',
				id: m.B.company,
				data: { activated: false },
				overrideAccess: true,
			})
		}
	})

	// En dernier : ce test épuise le compteur de connexion de son adresse.
	it('connexion par REST : limitée par adresse IP comme la page de connexion (429 au-delà)', async () => {
		const max = Number(/^(\d+)\/\d+$/.exec(process.env.FORMENU_LIMITE_CONNEXION ?? '')?.[1] ?? 10)
		// Adresses propres à ce lancement (en-tête x-real-ip, celui que lit ipDe) : le compteur du serveur garde une minute
		// celles d'un lancement précédent, et celui des autres tests (sans en-tête) n'est pas touché.
		const [ip, autre, neuve] = ['a', 'b', 'c'].map(s => `test-${Date.now()}-${s}`)
		const essai = (adresse: string, email: string, password: string) =>
			api('/api/users/login', {
				method: 'POST',
				headers: { 'x-real-ip': adresse },
				body: JSON.stringify({ email, password }),
			})
		// Comptes inconnus : aucun verrouillage de compte ne joue, seule la limite par adresse.
		for (let i = 0; i < max; i++) {
			const rep = await essai(ip, `inconnu-${i}@test.formenu.localhost`, 'Mauvais-12345678')
			expect(rep.status, `essai ${i + 1}`).toBe(401)
		}
		expect((await essai(ip, 'inconnu@test.formenu.localhost', 'Mauvais-12345678')).status).toBe(429)
		// Même un bon mot de passe est refusé depuis cette adresse ; une autre adresse n'est pas touchée.
		expect((await essai(ip, m.A.user.email as string, m.A.motDePasse)).status).toBe(429)
		expect((await essai(autre, 'inconnu@test.formenu.localhost', 'Mauvais-12345678')).status).toBe(401)
		expect((await essai(neuve, m.A.user.email as string, m.A.motDePasse)).status).toBe(200)
	})
})
