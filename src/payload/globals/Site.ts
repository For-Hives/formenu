import type { GlobalConfig } from 'payload'

import { superAdminSeulement, toutLeMonde } from '../acces'

/** Accueil de app.formenu.fr (Strapi : single type content-website). */
export const Site: GlobalConfig = {
	slug: 'site',
	label: 'Accueil de la carte',
	access: { read: toutLeMonde, update: superAdminSeulement },
	fields: [
		{
			name: 'metadataTitle',
			label: 'Titre (métadonnées)',
			type: 'text',
			// Depuis le 05/11/2026, le titre et la description de app.formenu.fr sont fixés dans src/lib/seo.ts.
			admin: { description: 'Non utilisé : titre et description de la page fixés par le code (src/lib/seo.ts).' },
		},
		{
			name: 'metadataDescription',
			label: 'Description (métadonnées)',
			type: 'text',
			// Depuis le 05/11/2026, le titre et la description de app.formenu.fr sont fixés dans src/lib/seo.ts.
			admin: { description: 'Non utilisé : titre et description de la page fixés par le code (src/lib/seo.ts).' },
		},
		{ name: 'homeTitle', label: 'Titre', type: 'text' },
		{ name: 'homeSubtitle', label: 'Sous-titre', type: 'text' },
		{ name: 'homeImage', label: 'Logo', type: 'upload', relationTo: 'media' },
		{ name: 'homeBackgroundImages', label: 'Images de fond', type: 'upload', relationTo: 'media', hasMany: true },
	],
}
