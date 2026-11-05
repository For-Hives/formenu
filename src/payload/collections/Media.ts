import type { CollectionConfig, Where } from 'payload'
import { APIError } from 'payload'
import { FORMATS_IMAGE, MESSAGE_FORMAT, MESSAGE_TAILLE, TAILLE_MAX_IMAGE } from '../../lib/regles-images'
import { creationCloisonnee, ecritureCloisonnee, estSuperAdmin, imposerRestaurant, restaurantDe } from '../acces'
import { champRestaurant } from '../champs'
import { dossierFichiers } from '../fichiers'

/** Taille maximale d'un fichier envoyé par un restaurateur (src/lib/regles-images.ts, 5 Mo). */
export const TAILLE_MAX_RESTAURATEUR = TAILLE_MAX_IMAGE

/** Formats acceptés pour un restaurateur. Le SVG (qui peut porter du script) est réservé au super-admin. */
export const FORMATS_RESTAURATEUR = FORMATS_IMAGE

const PUBLIC: Where = {
	or: [{ company: { exists: false } }, { 'company.activated': { equals: true } }],
}

/**
 * Images des cartes (plats, icônes de catégorie, fonds, logos).
 * `company` vide = média commun (icônes des types de plat, accueil de app.formenu.fr).
 * Les photos de profil ne sont PAS ici : elles sont dans `avatars`, jamais publiques.
 */
export const Media: CollectionConfig = {
	slug: 'media',
	labels: { singular: 'Média', plural: 'Médias' },
	defaultSort: 'id',
	access: {
		read: ({ req }) => {
			if (estSuperAdmin(req)) return true
			const cid = restaurantDe(req)
			return cid === null ? PUBLIC : { or: [{ company: { equals: cid } }, PUBLIC] }
		},
		create: creationCloisonnee,
		update: ecritureCloisonnee,
		delete: ecritureCloisonnee,
	},
	hooks: {
		beforeChange: [
			({ data, operation, originalDoc, req }) => {
				if (req.user && !estSuperAdmin(req)) {
					const fichier = req.file
					if (fichier) {
						if (!FORMATS_RESTAURATEUR.includes(fichier.mimetype)) {
							throw new APIError(MESSAGE_FORMAT, 400, undefined, true)
						}
						if (Math.max(fichier.size ?? 0, Number(data.filesize) || 0) > TAILLE_MAX_RESTAURATEUR) {
							throw new APIError(MESSAGE_TAILLE, 400, undefined, true)
						}
					}
					return imposerRestaurant({ data, operation: operation === 'create' ? 'create' : 'update', originalDoc, req })
				}
				// Super-admin ou API locale (seed) : `company` facultatif (média commun).
				return data
			},
		],
	},
	upload: {
		staticDir: dossierFichiers('media'),
		mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
		// Formats de Strapi (thumbnail, small, medium, large), sans agrandissement.
		imageSizes: [
			{ name: 'thumbnail', width: 245, height: 156, fit: 'inside', withoutEnlargement: true },
			{ name: 'small', width: 500, withoutEnlargement: true },
			{ name: 'medium', width: 750, withoutEnlargement: true },
			{ name: 'large', width: 1000, withoutEnlargement: true },
		],
	},
	fields: [
		{ name: 'alt', label: 'Texte alternatif', type: 'text' },
		{
			...champRestaurant(),
			admin: { position: 'sidebar', description: 'Vide : média commun à tous les restaurants.' },
		},
	],
}
