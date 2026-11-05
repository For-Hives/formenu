import type { GlobalConfig } from 'payload'

import { superAdminSeulement, toutLeMonde } from '../acces'

/** Accueil de app.formenu.fr (Strapi : single type content-website). */
export const Site: GlobalConfig = {
	slug: 'site',
	label: 'Accueil de la carte',
	access: { read: toutLeMonde, update: superAdminSeulement },
	fields: [
		{ name: 'metadataTitle', label: 'Titre (métadonnées)', type: 'text' },
		{ name: 'metadataDescription', label: 'Description (métadonnées)', type: 'text' },
		{ name: 'homeTitle', label: 'Titre', type: 'text' },
		{ name: 'homeSubtitle', label: 'Sous-titre', type: 'text' },
		{ name: 'homeImage', label: 'Logo', type: 'upload', relationTo: 'media' },
		{ name: 'homeBackgroundImages', label: 'Images de fond', type: 'upload', relationTo: 'media', hasMany: true },
	],
}
