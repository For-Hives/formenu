/**
 * Formulaire d'un plat (modales de /admin/plats et des fiches des plats) : un plat créé par l'ajout rapide de
 * l'éditeur n'a ni description ni type (null). Il doit pouvoir être enregistré tel quel (photo ajoutée par
 * exemple), et un refus se dit en français.
 */
import { describe, expect, it } from 'vitest'

import {
	categorieDuPlat,
	messageFormulairePlatInvalide,
	schemaFormulairePlat,
	valeursFormulairePlat,
} from '@/lib/gestion/formulairePlat'

const platAjoutRapide = {
	name_dish: 'Tartare de daurade',
	description_dish: null,
	price_dish: '12',
	category_dish: '14',
	type_dish: undefined,
}

describe('schéma du formulaire d’un plat', () => {
	it('accepte un plat sans description ni type (ajout rapide de l’éditeur)', () => {
		const r = schemaFormulairePlat.safeParse(platAjoutRapide)
		expect(r.success).toBe(true)
		expect(r.data).toEqual({ ...platAjoutRapide, description_dish: '', type_dish: '' })
	})

	it('accepte un prix numérique (12) comme une chaîne', () => {
		expect(schemaFormulairePlat.safeParse({ ...platAjoutRapide, price_dish: 12.5 }).success).toBe(true)
	})

	it('refuse en français un nom vide, un prix invalide ou une catégorie absente', () => {
		const r = schemaFormulairePlat.safeParse({ name_dish: '  ', price_dish: '12,50', category_dish: null })
		expect(r.success).toBe(false)
		const messages = Object.fromEntries((r.error?.issues ?? []).map(i => [i.path[0], i.message]))
		expect(messages).toEqual({
			name_dish: 'Le nom du plat est requis.',
			price_dish: 'Le prix est invalide (par exemple 12 ou 12.50).',
			category_dish: "Choisissez une catégorie : sans elle, le plat n'apparaît pas sur la carte.",
		})
		for (const m of Object.values(messages)) expect(m).not.toMatch(/Expected|received|Required/)
	})

	it('le toast d’un refus nomme le premier champ en cause', () => {
		expect(
			messageFormulairePlatInvalide({
				price_dish: { type: 'regex', message: 'Le prix est invalide (par exemple 12 ou 12.50).' },
				category_dish: { type: 'too_small', message: 'Choisissez une catégorie.' },
			})
		).toBe('Le plat n’est pas enregistré (prix) : Le prix est invalide (par exemple 12 ou 12.50).')
		expect(messageFormulairePlatInvalide({})).toBe('Le plat n’est pas enregistré : vérifiez le formulaire.')
	})
})

describe('ouverture d’un plat dans la modale', () => {
	it('remplit le formulaire avec le plat ouvert, liste vide quand il n’a ni catégorie ni type', () => {
		expect(
			valeursFormulairePlat({ name: 'Foie gras', description: null, price: 22, category: { id: 2 } as never })
		).toEqual({ name_dish: 'Foie gras', description_dish: '', price_dish: '22', category_dish: '2', type_dish: '' })
		expect(valeursFormulairePlat({})).toEqual({
			name_dish: '',
			description_dish: '',
			price_dish: '',
			category_dish: '',
			type_dish: '',
		})
	})
})

describe('catégorie enregistrée avec le plat', () => {
	const sousSections = [{ id: 2 }, { id: 4 }]

	it('prend la sous-section choisie dans la liste', () => {
		expect(categorieDuPlat(sousSections, '4', { id: 2 } as never)).toEqual({ id: 4 })
	})

	it('garde la section du plat quand elle n’est pas proposée (carte sans sous-sections)', () => {
		const section = { id: 13, name: 'Plats' } as never
		expect(categorieDuPlat(sousSections, '13', section)).toBe(section)
	})

	it('ne prend jamais une catégorie qui n’est ni proposée ni celle du plat', () => {
		expect(categorieDuPlat(sousSections, '99', { id: 13 } as never)).toBeUndefined()
	})
})
