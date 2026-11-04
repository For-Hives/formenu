/** Réécriture d'hôte de la carte et slugs réservés (sans base de données). */
import { readdirSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { SLUGS_RESERVES, validerSlug } from '../../src/lib/slugs'
import { cheminCarte, estHoteCarte } from '../../src/proxy'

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
		expect(validerSlug('les-pieds-dans-l-eau')).toBe(true)
		for (const s of ['admin', 'logo.svg', 'Les-Pieds', 'a', '-x', 'x--y', 'é']) expect(validerSlug(s)).not.toBe(true)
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
		['/les-pieds-dans-l-eau', '/carte/les-pieds-dans-l-eau'],
		['/les-pieds-dans-l-eau/10', '/carte/les-pieds-dans-l-eau/10'],
		['/les-pieds-dans-l-eau/cart', '/carte/les-pieds-dans-l-eau/cart'],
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
