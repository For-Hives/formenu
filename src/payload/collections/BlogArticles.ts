import type { CollectionConfig } from 'payload'

import { estSuperAdmin, superAdminSeulement } from '../acces'

/**
 * Article du blog de la vitrine. Le contenu reste en Markdown (même rendu remark que l'ancienne
 * vitrine), pas en Lexical : le HTML produit doit rester identique.
 */
export const BlogArticles: CollectionConfig = {
	slug: 'blog-articles',
	labels: { singular: 'Article', plural: 'Articles du blog' },
	admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'date', '_status'] },
	defaultSort: '-date',
	versions: { drafts: true },
	access: {
		read: ({ req }) => (estSuperAdmin(req) ? true : { _status: { equals: 'published' } }),
		create: superAdminSeulement,
		update: superAdminSeulement,
		delete: superAdminSeulement,
	},
	fields: [
		{ name: 'title', label: 'Titre', type: 'text', required: true },
		{ name: 'slug', type: 'text', required: true, unique: true, index: true },
		{ name: 'date', type: 'date', admin: { date: { pickerAppearance: 'dayOnly' } } },
		{ name: 'excerpt', label: 'Extrait (Markdown)', type: 'textarea' },
		{ name: 'content', label: 'Contenu (Markdown)', type: 'textarea' },
	],
}
