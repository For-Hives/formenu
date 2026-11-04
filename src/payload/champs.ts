import type { Field, RelationshipField } from 'payload'

import { champSuperAdmin } from './acces'

/**
 * Champ `company` des collections cloisonnées : obligatoire, indexé, fixé par le serveur.
 * Seul le super-admin peut le choisir ou le changer (les autres valeurs sont ignorées puis
 * remplacées par le restaurant de l'utilisateur, voir `imposerRestaurant`).
 */
export const champRestaurant = (): RelationshipField => ({
	name: 'company',
	label: 'Restaurant',
	type: 'relationship',
	relationTo: 'companies',
	index: true,
	// La valeur est imposée par le hook beforeChange : la validation de présence se fait là.
	required: false,
	access: { create: champSuperAdmin, update: champSuperAdmin },
	admin: { position: 'sidebar' },
})

/** Période de disponibilité (Strapi : available_date_start / available_date_end). */
export const champsDisponibilite = (): Field[] => [
	{
		name: 'availableFrom',
		label: 'Disponible à partir du',
		type: 'date',
		admin: { date: { pickerAppearance: 'dayOnly' } },
	},
	{ name: 'availableTo', label: "Disponible jusqu'au", type: 'date', admin: { date: { pickerAppearance: 'dayOnly' } } },
]

/** Polices proposées aux restaurants (Strapi : enums `lato` et `fraunces`). */
export const champsPolices = (): Field[] => [
	{ name: 'fonts', label: 'Police du texte', type: 'select', options: ['lato'], defaultValue: 'lato' },
	{ name: 'fontsTitle', label: 'Police des titres', type: 'select', options: ['fraunces'], defaultValue: 'fraunces' },
]

/** Les 14 allergènes réglementaires, mêmes noms que dans Strapi sans le préfixe `is_allergen_`. */
export const ALLERGENES = [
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
] as const

export const LIBELLES_ALLERGENES: Record<(typeof ALLERGENES)[number], string> = {
	gluten: 'Gluten',
	shellfishes: 'Crustacés',
	eggs: 'Œufs',
	fishes: 'Poissons',
	peanuts: 'Arachides',
	soybeans: 'Soja',
	milk: 'Lait',
	nuts: 'Fruits à coque',
	celery: 'Céleri',
	mustard: 'Moutarde',
	sesams: 'Sésame',
	sulphurous_anhydre: 'Anhydride sulfureux et sulfites',
	lupins: 'Lupin',
	mollusks: 'Mollusques',
}

export const REGIMES = ['vegetarian', 'vegan', 'pescetarian'] as const
