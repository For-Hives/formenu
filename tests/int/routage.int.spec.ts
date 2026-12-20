/** Réécriture d'hôte de la carte et slugs réservés (sans base de données). */
import { readdirSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { SLUGS_RESERVES, validerSlug } from '../../src/lib/slugs'
import {
	adminSansSession,
	adresseHorsCarte,
	adresseSansWww,
	cheminAncienSlug,
	cheminCarte,
	estHoteCarte,
	estMotDePasseOublieCms,
} from '../../src/proxy'

describe('slugs réservés', () => {
	it('couvrent chaque entrée de public/ (sinon /icons/... deviendrait une carte)', () => {
		for (const nom of readdirSync('public')) expect(SLUGS_RESERVES.has(nom.toLowerCase()), nom).toBe(true)
	})
	it('couvrent chaque premier segment de route de src/app', () => {
		const segments = new Set<string>()
		for (const groupe of readdirSync('src/app', { withFileTypes: true })) {
			if (!groupe.isDirectory()) continue
			const dossiers = groupe.name.startsWith('(')
				? readdirSync(`src/app/${groupe.name}`, { withFileTypes: true })
				: [groupe]
			for (const d of dossiers)
				if (d.isDirectory() && !d.name.startsWith('(') && !d.name.startsWith('[')) segments.add(d.name)
		}
		for (const s of segments) expect(SLUGS_RESERVES.has(s), s).toBe(true)
	})
	it('acceptent le slug de la démo, refusent les formes invalides', () => {
		expect(validerSlug('le-cormoran-bleu')).toBe(true)
		// Ancien slug du restaurant de démo : redirigé, donc réservé.
		expect(validerSlug('les-pieds-dans-l-eau')).not.toBe(true)
		for (const s of ['admin', 'logo.svg', 'Les-Pieds', 'a', '-x', 'x--y', 'é']) expect(validerSlug(s)).not.toBe(true)
	})
})

describe('admin sans session (proxy)', () => {
	it.each([
		['/admin/connexion', true],
		['/admin/inscription', true],
		['/admin/mot-de-passe-oublie', true],
		// Lien du changement d'adresse email : ouvert parfois sans être connecté.
		['/admin/confirmer-email', true],
		// Logo de la page de connexion : chemin exact seulement.
		['/admin/menu_final.svg', true],
		['/admin/menu_final.svg/x', false],
		['/admin/autre.svg', false],
		['/admin/menu_final.svgx', false],
		['/admin', false],
		['/admin/plats', false],
		['/admin/cartes/5', false],
	])('%s → %s', (chemin, attendu) => {
		expect(adminSansSession(chemin)).toBe(attendu)
	})
})

describe('admin et CMS hors du domaine de la carte (proxy)', () => {
	const serveur = 'https://formenu.fr'
	it('renvoie /admin et /cms de l’hôte de la carte vers le site principal, chemin et paramètres gardés', () => {
		expect(adresseHorsCarte('/admin', '', 'app.formenu.fr', serveur)).toBe('https://formenu.fr/admin')
		expect(adresseHorsCarte('/admin/plats', '?x=1', 'app.formenu.fr', serveur)).toBe(
			'https://formenu.fr/admin/plats?x=1'
		)
		expect(adresseHorsCarte('/cms', '', 'app.formenu.fr', serveur)).toBe('https://formenu.fr/cms')
		expect(adresseHorsCarte('/cms/collections/users', '', 'app.localhost:3360', serveur)).toBe(
			'https://formenu.fr/cms/collections/users'
		)
	})
	it('laisse passer le reste : site principal, API (images de la carte), cartes, slugs proches', () => {
		expect(adresseHorsCarte('/admin', '', 'formenu.fr', serveur)).toBeNull()
		expect(adresseHorsCarte('/api/media/file/x.png', '', 'app.formenu.fr', serveur)).toBeNull()
		expect(adresseHorsCarte('/le-cormoran-bleu', '', 'app.formenu.fr', serveur)).toBeNull()
		expect(adresseHorsCarte('/administration', '', 'app.formenu.fr', serveur)).toBeNull()
	})
	it('aucune boucle : SERVER_URL absente, illisible ou hôte de carte', () => {
		expect(adresseHorsCarte('/admin', '', 'app.formenu.fr', '')).toBeNull()
		expect(adresseHorsCarte('/admin', '', 'app.formenu.fr', 'pas une adresse')).toBeNull()
		expect(adresseHorsCarte('/admin', '', 'app.formenu.fr', 'https://app.formenu.fr')).toBeNull()
		expect(adresseHorsCarte('/admin', '', 'app.formenu.fr', 'javascript:alert(1)')).toBeNull()
		// Adresse locale (développement, tests) : Next rendrait le renvoi relatif, donc en boucle. /admin servi sur place.
		for (const local of ['http://localhost:3360', 'http://127.0.0.1:3363', 'http://0.0.0.0:3000', 'http://[::1]:3000'])
			expect(adresseHorsCarte('/admin', '', 'app.localhost:3360', local)).toBeNull()
	})
})

describe('réécriture app.formenu.fr', () => {
	it('reconnaît les hôtes de la carte', () => {
		expect(estHoteCarte('app.formenu.fr')).toBe(true)
		expect(estHoteCarte('app.localhost:3360')).toBe(true)
		expect(estHoteCarte('formenu.fr')).toBe(false)
		expect(estHoteCarte(null)).toBe(false)
	})
	it.each([
		['/', '/carte'],
		['/le-cormoran-bleu', '/carte/le-cormoran-bleu'],
		['/le-cormoran-bleu/10', '/carte/le-cormoran-bleu/10'],
		['/le-cormoran-bleu/cart', '/carte/le-cormoran-bleu/cart'],
		['/les-pieds-dans-l-eau', null],
		['/icons/magnifying-glass.svg', null],
		['/images/allergens/gluten.svg', null],
		['/logo.svg', null],
		['/site.webmanifest', null],
		['/robots.txt', null],
		['/favicon.ico', null],
		['/admin', null],
		['/cms', null],
		['/carte/x', null],
		['/%E0%A4%A', null],
	])('%s → %s', (entree, attendu) => {
		expect(cheminCarte(entree)).toBe(attendu)
	})
})

describe('ancien slug du restaurant de démo (redirection 308)', () => {
	it.each([
		// Hôte de la carte : forme publique et forme interne.
		['/les-pieds-dans-l-eau', true, '/le-cormoran-bleu'],
		['/les-pieds-dans-l-eau/10', true, '/le-cormoran-bleu/10'],
		['/les-pieds-dans-l-eau/cart', true, '/le-cormoran-bleu/cart'],
		['/Les-Pieds-Dans-L-Eau/1', true, '/le-cormoran-bleu/1'],
		['/carte/les-pieds-dans-l-eau', true, '/carte/le-cormoran-bleu'],
		// Autres hôtes : seule la forme /carte/<slug> est une carte.
		['/carte/les-pieds-dans-l-eau/12', false, '/carte/le-cormoran-bleu/12'],
		['/les-pieds-dans-l-eau', false, null],
		// Segment exact seulement.
		['/les-pieds-dans-l-eau-2', true, null],
		['/carte/les-pieds-dans-l-eau-2/1', false, null],
		['/le-cormoran-bleu/10', true, null],
		['/carte', true, null],
		['/', true, null],
		['/%E0%A4%A', true, null],
	])('%s (hôte carte : %s) → %s', (chemin, hoteCarte, attendu) => {
		expect(cheminAncienSlug(chemin, hoteCarte)).toBe(attendu)
	})
})

describe('www.formenu.fr', () => {
	const serveur = 'https://formenu.fr'
	it('renvoie vers le domaine principal en gardant chemin et paramètres', () => {
		expect(adresseSansWww('/', '', 'www.formenu.fr', serveur)).toBe('https://formenu.fr/')
		expect(adresseSansWww('/demo', '?a=1', 'WWW.formenu.fr', serveur)).toBe('https://formenu.fr/demo?a=1')
	})
	it('ne touche pas aux autres hôtes', () => {
		expect(adresseSansWww('/', '', 'formenu.fr', serveur)).toBeNull()
		expect(adresseSansWww('/', '', 'app.formenu.fr', serveur)).toBeNull()
		expect(adresseSansWww('/', '', 'www.exemple.com', serveur)).toBeNull()
		expect(adresseSansWww('/', '', 'www.formenu.fr', undefined)).toBeNull()
	})
})

describe('mot de passe oublié de Payload (proxy)', () => {
	it('/cms/forgot seulement, formes encodées comprises', () => {
		for (const c of ['/cms/forgot', '/cms/forgot/', '/cms/Forgot', '/cms/%66orgot', '/cms//forgot'])
			expect(estMotDePasseOublieCms(c), c).toBe(true)
		for (const c of ['/cms', '/cms/login', '/cms/forgot/x', '/cms/reset/abc', '/admin/mot-de-passe-oublie', '/forgot'])
			expect(estMotDePasseOublieCms(c), c).toBe(false)
	})
})
