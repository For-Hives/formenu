import type { CollectionConfig, Where } from 'payload'

import { validerSlug } from '../../lib/slugs'
import {
	champRestaurateurDuRestaurant,
	champSuperAdmin,
	estSuperAdmin,
	idDe,
	LISTE_PUBLIQUE,
	restaurantDe,
	superAdminSeulement,
	verifierRelations,
} from '../acces'
import { champsPolices } from '../champs'

/**
 * Restaurant : le « tenant » de ForMenu. Plus aucun abonnement : la carte est en ligne dès que
 * `activated` est vrai (les champs suscribe_date_* de Strapi ne sont pas repris).
 */
export const Companies: CollectionConfig = {
	slug: 'companies',
	labels: { singular: 'Restaurant', plural: 'Restaurants' },
	admin: { useAsTitle: 'name', defaultColumns: ['name', 'slug', 'activated', 'isDemo'] },
	defaultSort: 'id',
	access: {
		// Public : les restaurants activés (nom, adresse, slug, couleurs : ce que la carte affiche).
		// Les pages de la carte lisent par l'API locale, à l'adresse du restaurant (slug connu : QR code). L'API REST
		// (/api/companies, et les restaurants reliés aux plats, cartes ou médias lus par REST) ne donne au public que la
		// liste publique : sinon une seule requête listait le nom et l'adresse de tous les restaurants en ligne, y
		// compris ceux qui n'ont pas accepté d'apparaître dans la liste (`listePublique`).
		read: ({ req }) => {
			if (estSuperAdmin(req)) return true
			const visibles: Where = req.payloadAPI === 'local' ? { activated: { equals: true } } : LISTE_PUBLIQUE
			const cid = restaurantDe(req)
			if (cid !== null) return { or: [{ id: { equals: cid } }, visibles] }
			return visibles
		},
		// La création d'un restaurant passe par l'inscription (API locale, lot L8) ou par le super-admin.
		create: superAdminSeulement,
		update: ({ req }) => {
			if (estSuperAdmin(req)) return true
			const cid = restaurantDe(req)
			const sien: Where = { id: { equals: cid } }
			return cid === null ? false : sien
		},
		delete: superAdminSeulement,
	},
	hooks: {
		beforeChange: [
			async ({ data, originalDoc, req }) => {
				const id = idDe(originalDoc?.id ?? data.id)
				await verifierRelations({
					data,
					req,
					restaurantDuDocument: id,
					relations: [
						{ champ: 'content.homeImage', collection: 'media', communAccepte: true },
						{ champ: 'content.homeBackgroundImages', collection: 'media', communAccepte: true },
					],
				})
				return data
			},
		],
	},
	fields: [
		{ name: 'name', label: 'Nom', type: 'text', required: true },
		{ name: 'description', type: 'textarea' },
		{
			name: 'slug',
			label: 'Adresse de la carte',
			type: 'text',
			required: true,
			unique: true,
			index: true,
			validate: (valeur: unknown) => validerSlug(valeur),
			admin: { description: 'app.formenu.fr/<adresse>. Lettres minuscules, chiffres et tirets.' },
		},
		{ name: 'street', label: 'Rue', type: 'text' },
		// Texte et non nombre : un code postal peut commencer par 0.
		{ name: 'postcode', label: 'Code postal', type: 'text' },
		{ name: 'city', label: 'Ville', type: 'text' },
		{ name: 'country', label: 'Pays', type: 'text' },
		// Texte libre comme dans Strapi : la carte construit des classes `bg-${color}-950` (blue, cyan-500…).
		{ name: 'color', label: 'Couleur', type: 'text' },
		...champsPolices(),
		{
			name: 'content',
			label: "Page d'accueil de la carte",
			type: 'group',
			fields: [
				{ name: 'metadataTitle', label: 'Titre (métadonnées)', type: 'text' },
				{ name: 'metadataDescription', label: 'Description (métadonnées)', type: 'text' },
				{ name: 'homeTitle', label: 'Titre', type: 'text' },
				{ name: 'homeSubtitle', label: 'Sous-titre', type: 'text' },
				{ name: 'homeImage', label: 'Logo', type: 'upload', relationTo: 'media' },
				{ name: 'homeBackgroundImages', label: 'Images de fond', type: 'upload', relationTo: 'media', hasMany: true },
			],
		},
		{ name: 'activated', label: 'Carte en ligne', type: 'checkbox', defaultValue: false, index: true },
		{
			// Décision d'Andy (03/11/2026) : l'accueil de app.formenu.fr ne liste que le restaurant de démo et les
			// restaurants en ligne qui l'ont accepté. La carte d'un restaurant non listé reste ouverte à son adresse
			// (QR codes). Seul le restaurateur du restaurant (admin, onglet « Mon restaurant ») ou le super-admin le
			// change ; un restaurant naît toujours non listé (création réservée au super-admin).
			name: 'listePublique',
			label: 'Apparaître dans la liste publique de app.formenu.fr',
			type: 'checkbox',
			defaultValue: false,
			index: true,
			access: { create: champSuperAdmin, update: champRestaurateurDuRestaurant },
		},
		{
			name: 'isDemo',
			label: 'Restaurant de démonstration',
			type: 'checkbox',
			defaultValue: false,
			access: { create: champSuperAdmin, update: champSuperAdmin },
		},
	],
}
