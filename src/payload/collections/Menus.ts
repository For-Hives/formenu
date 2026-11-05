import type { CollectionConfig } from 'payload'

import { champRestaurant, champsDisponibilite, champsPolices } from '../champs'
import { cloisonner } from '../cloisonnement'

const cloison = cloisonner({
	slug: 'menus',
	publicWhere: { activated: { equals: true } },
	relations: [
		{ champ: 'image', collection: 'media', communAccepte: true },
		{ champ: 'background', collection: 'media', communAccepte: true },
	],
})

/** Carte d'un restaurant (Strapi : menu). */
export const Menus: CollectionConfig = {
	slug: 'menus',
	labels: { singular: 'Carte', plural: 'Cartes' },
	admin: { useAsTitle: 'title', defaultColumns: ['title', 'activated', 'company'] },
	defaultSort: 'id',
	access: cloison.access,
	hooks: { beforeChange: [cloison.beforeChange] },
	fields: [
		{ name: 'title', label: 'Titre', type: 'text', required: true },
		{ name: 'description', type: 'textarea' },
		{ name: 'activated', label: 'Activée', type: 'checkbox', defaultValue: false, index: true },
		...champsDisponibilite(),
		{ name: 'color', label: 'Couleur', type: 'text' },
		...champsPolices(),
		{ name: 'image', type: 'upload', relationTo: 'media' },
		{ name: 'background', label: 'Fonds', type: 'upload', relationTo: 'media', hasMany: true },
		champRestaurant(),
	],
}
