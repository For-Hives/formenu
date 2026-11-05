import type { CollectionConfig } from 'payload'
import { APIError } from 'payload'
import { MESSAGE_FORMAT, MESSAGE_TAILLE } from '../../lib/regles-images'
import { estSuperAdmin, idDe } from '../acces'
import { dossierFichiers } from '../fichiers'
import { FORMATS_RESTAURATEUR, TAILLE_MAX_RESTAURATEUR } from './Media'

/**
 * Photos de profil : donnée de compte, jamais publique. Chacun ne voit que la sienne
 * (le fichier lui-même est servi par Payload, qui applique le même contrôle d'accès).
 */
export const Avatars: CollectionConfig = {
	slug: 'avatars',
	labels: { singular: 'Photo de profil', plural: 'Photos de profil' },
	admin: { hidden: ({ user }) => (user as { role?: string } | null)?.role !== 'superadmin' },
	access: {
		read: ({ req }) => (estSuperAdmin(req) ? true : req.user ? { owner: { equals: req.user.id } } : false),
		create: ({ req }) => Boolean(req.user),
		update: ({ req }) => (estSuperAdmin(req) ? true : req.user ? { owner: { equals: req.user.id } } : false),
		delete: ({ req }) => (estSuperAdmin(req) ? true : req.user ? { owner: { equals: req.user.id } } : false),
	},
	hooks: {
		beforeChange: [
			({ data, operation, originalDoc, req }) => {
				if (estSuperAdmin(req) || !req.user) return data
				const fichier = req.file
				if (fichier && !FORMATS_RESTAURATEUR.includes(fichier.mimetype))
					throw new APIError(MESSAGE_FORMAT, 400, undefined, true)
				if (fichier && Math.max(fichier.size ?? 0, Number(data.filesize) || 0) > TAILLE_MAX_RESTAURATEUR)
					throw new APIError(MESSAGE_TAILLE, 400, undefined, true)
				if (operation === 'update' && idDe(originalDoc?.owner) !== idDe(req.user.id))
					throw new APIError('Interdit', 403)
				data.owner = req.user.id
				return data
			},
		],
	},
	upload: {
		staticDir: dossierFichiers('avatars'),
		mimeTypes: FORMATS_RESTAURATEUR,
		imageSizes: [{ name: 'thumbnail', width: 245, height: 245, fit: 'cover', withoutEnlargement: true }],
	},
	fields: [
		{
			name: 'owner',
			label: 'Propriétaire',
			type: 'relationship',
			relationTo: 'users',
			index: true,
			access: { create: ({ req }) => estSuperAdmin(req), update: ({ req }) => estSuperAdmin(req) },
		},
	],
}
