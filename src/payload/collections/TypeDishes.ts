import type { CollectionConfig } from 'payload'

import { superAdminSeulement, toutLeMonde } from '../acces'

/** Type de plat (poisson, viande…) : commun à tous les restaurants, géré par le super-admin. */
export const TypeDishes: CollectionConfig = {
	slug: 'type-dishes',
	labels: { singular: 'Type de plat', plural: 'Types de plat' },
	admin: { useAsTitle: 'name' },
	defaultSort: 'id',
	access: { read: toutLeMonde, create: superAdminSeulement, update: superAdminSeulement, delete: superAdminSeulement },
	fields: [
		{ name: 'name', label: 'Nom', type: 'text', required: true },
		// Texte libre comme dans Strapi (`cyan-500`, `red-500`…), utilisé tel quel dans `border-${color}`.
		{ name: 'color', label: 'Couleur', type: 'text' },
		{ name: 'icon', label: 'Icône', type: 'upload', relationTo: 'media' },
	],
}
