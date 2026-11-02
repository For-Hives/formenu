import type { CollectionConfig } from 'payload'

import { champRestaurant, champsDisponibilite } from '../champs'
import { cloisonner } from '../cloisonnement'

const cloison = cloisonner({ slug: 'ingredients', publicWhere: null, relations: [] })

/**
 * Ingrédient d'un restaurant. Le nom est unique PAR restaurant (dans Strapi il l'était sur toute
 * la base, ce qui empêchait deux restaurants d'avoir un « Citron »).
 * Lecture publique : tous les ingrédients d'un restaurant activé, actifs ou non : la carte masque
 * un plat dont un ingrédient est désactivé, elle a donc besoin de connaître cet état.
 */
export const Ingredients: CollectionConfig = {
	slug: 'ingredients',
	labels: { singular: 'Ingrédient', plural: 'Ingrédients' },
	admin: { useAsTitle: 'name', defaultColumns: ['name', 'activated', 'company'] },
	defaultSort: 'id',
	indexes: [{ fields: ['company', 'name'], unique: true }],
	access: cloison.access,
	hooks: { beforeChange: [cloison.beforeChange] },
	fields: [
		{ name: 'name', label: 'Nom', type: 'text', required: true },
		{ name: 'activated', label: 'Activé', type: 'checkbox', defaultValue: true },
		...champsDisponibilite(),
		champRestaurant(),
	],
}
