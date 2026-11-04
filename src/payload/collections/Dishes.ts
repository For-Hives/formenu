import type { CollectionConfig } from 'payload'

import { ALLERGENES, LIBELLES_ALLERGENES, champRestaurant, champsDisponibilite } from '../champs'
import { cloisonner } from '../cloisonnement'

const cloison = cloisonner({
	slug: 'dishes',
	publicWhere: { activated: { equals: true } },
	relations: [
		{ champ: 'category', collection: 'categories' },
		{ champ: 'parentDish', collection: 'dishes' },
		{ champ: 'ingredients', collection: 'ingredients' },
		{ champ: 'image', collection: 'media', communAccepte: true },
	],
})

/**
 * Plat. Les prix ne sont jamais modifiés par la migration (ForMenu devient gratuit, pas les restaurants).
 * Allergènes : 14 cases aux noms Strapi, régimes : végétarien, végan, pescétarien.
 */
export const Dishes: CollectionConfig = {
	slug: 'dishes',
	labels: { singular: 'Plat', plural: 'Plats' },
	admin: { useAsTitle: 'name', defaultColumns: ['name', 'price', 'category', 'activated'] },
	defaultSort: ['order', 'id'],
	access: cloison.access,
	hooks: { beforeChange: [cloison.beforeChange] },
	fields: [
		{ name: 'name', label: 'Nom', type: 'text', required: true },
		{ name: 'description', type: 'textarea' },
		{ name: 'price', label: 'Prix (€)', type: 'number', min: 0 },
		{ name: 'activated', label: 'Activé', type: 'checkbox', defaultValue: true, index: true },
		...champsDisponibilite(),
		{
			name: 'allergens',
			label: 'Allergènes',
			type: 'group',
			fields: ALLERGENES.map(nom => ({
				name: nom,
				label: LIBELLES_ALLERGENES[nom],
				type: 'checkbox' as const,
				defaultValue: false,
			})),
		},
		{
			name: 'diet',
			label: 'Régimes',
			type: 'group',
			fields: [
				{ name: 'vegetarian', label: 'Végétarien', type: 'checkbox', defaultValue: false },
				{ name: 'vegan', label: 'Végan', type: 'checkbox', defaultValue: false },
				{ name: 'pescetarian', label: 'Pescétarien', type: 'checkbox', defaultValue: false },
			],
		},
		{ name: 'isSideDish', label: 'Accompagnement', type: 'checkbox', defaultValue: false },
		{ name: 'order', label: 'Ordre', type: 'number', index: true },
		{ name: 'image', type: 'upload', relationTo: 'media' },
		{ name: 'typeDish', label: 'Type de plat', type: 'relationship', relationTo: 'type-dishes' },
		{ name: 'category', label: 'Catégorie', type: 'relationship', relationTo: 'categories', index: true },
		{ name: 'parentDish', label: 'Plat parent (option)', type: 'relationship', relationTo: 'dishes', index: true },
		{ name: 'ingredients', label: 'Ingrédients', type: 'relationship', relationTo: 'ingredients', hasMany: true },
		champRestaurant(),
	],
}
