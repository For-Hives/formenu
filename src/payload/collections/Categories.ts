import type { CollectionConfig } from 'payload'

import { idDe } from '../acces'
import { champRestaurant } from '../champs'
import { cloisonner } from '../cloisonnement'

const cloison = cloisonner({
	slug: 'categories',
	// Pas de drapeau « activée » sur une catégorie : elle est publique si son restaurant l'est.
	publicWhere: null,
	relations: [
		{ champ: 'menu', collection: 'menus' },
		{ champ: 'parent', collection: 'categories' },
		{ champ: 'icon', collection: 'media', communAccepte: true },
	],
})

/**
 * Catégorie d'une carte, en arbre (`parent`). Les ids sont ceux des URL publiques de la carte
 * (app.formenu.fr/<slug>/<id de catégorie>), imprimées en QR codes : le seed garde ceux de Strapi.
 * Tri : `order`, puis id (Strapi départageait les ex aequo par id).
 */
export const Categories: CollectionConfig = {
	slug: 'categories',
	labels: { singular: 'Catégorie', plural: 'Catégories' },
	admin: { useAsTitle: 'name', defaultColumns: ['name', 'order', 'depth', 'parent', 'menu'] },
	defaultSort: ['order', 'id'],
	access: cloison.access,
	hooks: {
		beforeChange: [
			cloison.beforeChange,
			// Profondeur calculée depuis le parent (0 pour une catégorie racine).
			async ({ data, originalDoc, req }) => {
				const parent = data.parent !== undefined ? data.parent : originalDoc?.parent
				const idParent = idDe(parent)
				if (idParent === null) {
					data.depth = 0
					return data
				}
				const doc = await req.payload.findByID({
					collection: 'categories',
					id: idParent,
					depth: 0,
					overrideAccess: true,
					req,
				})
				data.depth = (typeof doc.depth === 'number' ? doc.depth : 0) + 1
				return data
			},
		],
	},
	fields: [
		{ name: 'name', label: 'Nom', type: 'text', required: true },
		{ name: 'order', label: 'Ordre', type: 'number', index: true },
		{ name: 'depth', label: 'Profondeur', type: 'number', admin: { readOnly: true } },
		{ name: 'icon', label: 'Icône', type: 'upload', relationTo: 'media' },
		{ name: 'menu', label: 'Carte', type: 'relationship', relationTo: 'menus', index: true },
		{
			// Rang de la catégorie dans la liste de sa carte, dans l'admin des restaurateurs (Strapi : ordre de la
			// relation menu → catégories). La carte publique, elle, suit `order`. Vide : après les autres.
			name: 'menuOrder',
			label: 'Rang dans la carte (admin)',
			type: 'number',
			admin: { position: 'sidebar' },
		},
		{ name: 'parent', label: 'Catégorie parente', type: 'relationship', relationTo: 'categories', index: true },
		champRestaurant(),
	],
}
