/**
 * Fenêtre de disponibilité (src/lib/disponibilite.ts), commune aux cartes, plats, options et ingrédients, et
 * recherche de la carte insensible aux accents. Sans base de données.
 */
import Fuse from 'fuse.js'
import { describe, expect, it } from 'vitest'

import { fuze_config } from '../../src/lib/carte/config/fuze_config'
import { platsRecherches } from '../../src/lib/carte/recherche'
import { checkIfActivated } from '../../src/lib/carte/services/checkIfActivated'
import { dansLaPeriode, jourAParis, jourDeBorne } from '../../src/lib/disponibilite'

/** Bornes telles que l'admin les enregistre (jourPayload : le jour à midi UTC). */
const midi = (jour: string) => `${jour}T12:00:00.000Z`

describe('jour à Paris', () => {
	it('suit l’heure de Paris, été comme hiver', () => {
		// Hiver (UTC+1) : 23:00 UTC le 14 est déjà le 15 à Paris.
		expect(jourAParis(new Date('2026-01-14T22:59:00Z'))).toBe('2026-01-14')
		expect(jourAParis(new Date('2026-01-14T23:00:00Z'))).toBe('2026-01-15')
		// Été (UTC+2) : 22:00 UTC le 14 est déjà le 15 à Paris.
		expect(jourAParis(new Date('2026-07-14T21:59:00Z'))).toBe('2026-07-14')
		expect(jourAParis(new Date('2026-07-14T22:00:00Z'))).toBe('2026-07-15')
	})

	it('lit le jour d’une borne comme l’admin l’affiche, ignore une valeur illisible', () => {
		expect(jourDeBorne(midi('2026-03-09'))).toBe('2026-03-09')
		expect(jourDeBorne('2026-03-09')).toBe('2026-03-09')
		for (const v of [null, undefined, '', 'demain', '2026-02-31', 42]) expect(jourDeBorne(v)).toBeNull()
	})
})

describe('dansLaPeriode', () => {
	const p = { available_date_start: midi('2026-12-01'), available_date_end: midi('2026-12-14') }

	it('sans borne : toujours', () => {
		expect(dansLaPeriode({}, new Date('2000-01-01T00:00:00Z'))).toBe(true)
		expect(dansLaPeriode({ available_date_start: null, available_date_end: null })).toBe(true)
		expect(dansLaPeriode(null)).toBe(true)
	})

	it('bornes incluses en jours de Paris : le dernier jour compte jusqu’à minuit à Paris', () => {
		expect(dansLaPeriode(p, new Date('2026-11-30T22:59:59Z'))).toBe(false) // 30/11 23:59 à Paris
		expect(dansLaPeriode(p, new Date('2026-11-30T23:00:00Z'))).toBe(true) // 01/12 00:00 à Paris
		// L'ancienne règle retirait le plat à 00:00 UTC le 14 (01:00 à Paris).
		expect(dansLaPeriode(p, new Date('2026-12-14T00:30:00Z'))).toBe(true)
		expect(dansLaPeriode(p, new Date('2026-12-14T22:59:59Z'))).toBe(true) // 14/12 23:59 à Paris
		expect(dansLaPeriode(p, new Date('2026-12-14T23:00:00Z'))).toBe(false) // 15/12 00:00 à Paris
	})

	it('une seule borne suffit (« À partir du… », « Jusqu’au… »)', () => {
		const debut = { available_date_start: midi('2026-12-01'), available_date_end: null }
		expect(dansLaPeriode(debut, new Date('2026-11-15T12:00:00Z'))).toBe(false)
		expect(dansLaPeriode(debut, new Date('2030-01-01T12:00:00Z'))).toBe(true)
		const fin = { available_date_start: null, available_date_end: midi('2026-12-14') }
		expect(dansLaPeriode(fin, new Date('2020-01-01T12:00:00Z'))).toBe(true)
		expect(dansLaPeriode(fin, new Date('2026-12-15T12:00:00Z'))).toBe(false)
	})

	it('en heure d’été et le jour du changement d’heure', () => {
		// Été (UTC+2) : le dernier jour compte jusqu'à 23:59 à Paris, soit 21:59 UTC.
		const ete = { available_date_start: null, available_date_end: midi('2026-07-14') }
		expect(dansLaPeriode(ete, new Date('2026-07-14T21:30:00Z'))).toBe(true) // 14/07 23:30 à Paris
		expect(dansLaPeriode(ete, new Date('2026-07-14T22:00:00Z'))).toBe(false) // 15/07 00:00 à Paris
		// Passage à l'heure d'été le 29/03/2026 (02:00 -> 03:00) : borne de début posée ce jour-là.
		const printemps = { available_date_start: midi('2026-03-29'), available_date_end: null }
		expect(dansLaPeriode(printemps, new Date('2026-03-28T22:59:00Z'))).toBe(false) // 28/03 23:59 à Paris
		expect(dansLaPeriode(printemps, new Date('2026-03-28T23:00:00Z'))).toBe(true) // 29/03 00:00 à Paris
		// Retour à l'heure d'hiver le 25/10/2026 (03:00 -> 02:00) : borne de fin posée ce jour-là.
		const automne = { available_date_start: null, available_date_end: midi('2026-10-25') }
		expect(dansLaPeriode(automne, new Date('2026-10-25T22:59:00Z'))).toBe(true) // 25/10 23:59 à Paris (UTC+1)
		expect(dansLaPeriode(automne, new Date('2026-10-25T23:00:00Z'))).toBe(false) // 26/10 00:00 à Paris
	})
})

describe('checkIfActivated (plats, options, ingrédients)', () => {
	const plat = (extra = {}) => ({
		activated: true,
		available_date_start: null,
		available_date_end: null,
		ingredients: [],
		dishes: [],
		...extra,
	})
	const le = (jour: string) => new Date(`${jour}T10:00:00Z`)

	it('désactivé : jamais', () => {
		expect(checkIfActivated(plat({ activated: false }))).toBe(false)
		expect(checkIfActivated(plat({ activated: null }))).toBe(false)
		expect(checkIfActivated(null)).toBe(false)
	})

	it('applique la période d’un plat posée sur une seule borne', () => {
		const p = plat({ available_date_start: midi('2026-12-01') })
		expect(checkIfActivated(p, le('2026-11-30'))).toBe(false)
		expect(checkIfActivated(p, le('2026-12-01'))).toBe(true)
	})

	it('un ingrédient ou une option hors période masque le plat', () => {
		const ingredient = { activated: true, available_date_start: null, available_date_end: midi('2026-12-14') }
		const p = plat({ ingredients: [ingredient] })
		expect(checkIfActivated(p, le('2026-12-14'))).toBe(true)
		expect(checkIfActivated(p, le('2026-12-15'))).toBe(false)
		const option = plat({ available_date_start: midi('2027-01-01') })
		expect(checkIfActivated(plat({ dishes: [option] }), le('2026-12-15'))).toBe(false)
	})
})

describe('recherche de la carte', () => {
	it('ignore les accents : « huitres » trouve « Huîtres », « creme brulee » trouve « Crème brûlée »', () => {
		const plats = [
			{ id: 1, name: 'Huîtres de Cancale', description: 'Six huîtres creuses' },
			{ id: 2, name: 'Crème brûlée', description: 'Vanille' },
			{ id: 3, name: 'Tagliatelles', description: 'Pâtes fraîches' },
		]
		const fuse = new Fuse(plats, fuze_config)
		expect(fuse.search('huitres')[0]?.item.id).toBe(1)
		expect(fuse.search('creme brulee')[0]?.item.id).toBe(2)
		expect(fuse.search('HUÎTRES')[0]?.item.id).toBe(1)
	})

	it('« foie gra » ne garde que le foie gras ; une recherche sans résultat ne montre aucun plat, pas toute la carte', () => {
		const plats = [
			{ id: 1, name: "Demi-douzaine d'huîtres", description: 'Huîtres creuses de Bretagne' },
			{ id: 7, name: 'Foie gras poêlé aux pommes caramélisées', description: 'Escalopes de foie gras' },
			{ id: 8, name: 'Œuf parfait aux pleurotes', description: 'Œuf mollet' },
		]
		expect(platsRecherches(plats, 'foie gra').map(p => p.id)).toEqual([7])
		expect(platsRecherches(plats, 'chocolat')).toEqual([])
		expect(platsRecherches(plats, '')).toBe(plats)
		expect(platsRecherches(plats, '   ')).toBe(plats)
	})
})
