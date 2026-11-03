import type { CollectionConfig } from 'payload'

import { ValidationError } from 'payload'

import { champSuperAdmin, estSuperAdmin, idDe, superAdminSeulement } from '../acces'
import { emailReinitialisation, emailVerification } from '../emails'

const soiOuSuperAdmin = ({ req }: { req: Parameters<typeof estSuperAdmin>[0] }) =>
	estSuperAdmin(req) ? true : req.user ? { id: { equals: req.user.id } } : false

/**
 * Comptes. Deux rôles : `superadmin` (Andy, seul à entrer dans /cms) et `restaurateur`
 * (rattaché à UN restaurant, gère sa carte dans /admin). Le rôle et le restaurant ne se
 * changent que par le super-admin. Personne ne lit le compte d'un autre.
 */
export const Users: CollectionConfig = {
	slug: 'users',
	labels: { singular: 'Compte', plural: 'Comptes' },
	admin: { useAsTitle: 'email', defaultColumns: ['email', 'role', 'company'] },
	auth: {
		// Confirmation de l'email obligatoire avant la première connexion. Les liens des emails mènent aux
		// pages de l'admin (/admin/verification, /admin/reinitialiser), pas à /cms.
		verify: emailVerification,
		forgotPassword: emailReinitialisation,
		maxLoginAttempts: 5,
		lockTime: 10 * 60 * 1000,
		tokenExpiration: 8 * 60 * 60,
		useSessions: true,
		cookies: {
			sameSite: 'Lax',
			secure: process.env.NODE_ENV === 'production',
		},
	},
	access: {
		// /cms : super-admin seulement.
		admin: ({ req }) => estSuperAdmin(req),
		read: soiOuSuperAdmin,
		// L'inscription publique (lot L8) passe par une Server Action et l'API locale (src/lib/gestion/serveur/compte.ts).
		create: superAdminSeulement,
		update: soiOuSuperAdmin,
		delete: superAdminSeulement,
		unlock: superAdminSeulement,
	},
	hooks: {
		beforeChange: [
			// La photo de profil d'un compte est forcément une photo envoyée par ce compte.
			async ({ data, originalDoc, req }) => {
				if (estSuperAdmin(req) || data.profilePicture === undefined) return data
				const photo = idDe(data.profilePicture)
				if (photo === null) return data
				const avatar = await req.payload
					.findByID({ collection: 'avatars', id: photo, depth: 0, overrideAccess: true, req })
					.catch(() => null)
				const compte = idDe(originalDoc?.id ?? data.id)
				if (!avatar || idDe(avatar.owner) !== compte || compte === null) {
					throw new ValidationError({ errors: [{ message: "Cette photo n'est pas la vôtre.", path: 'profilePicture' }] })
				}
				return data
			},
		],
	},
	fields: [
		// Nom d'utilisateur de l'ancienne API (Strapi), affiché par la page de connexion (« Bonjour … »).
		{ name: 'username', label: "Nom d'utilisateur", type: 'text' },
		{ name: 'firstname', label: 'Prénom', type: 'text' },
		{ name: 'lastname', label: 'Nom', type: 'text' },
		{ name: 'phoneNumber', label: 'Téléphone', type: 'text' },
		{
			name: 'role',
			label: 'Rôle',
			type: 'select',
			required: true,
			defaultValue: 'restaurateur',
			options: [
				{ label: 'Super-admin', value: 'superadmin' },
				{ label: 'Restaurateur', value: 'restaurateur' },
			],
			saveToJWT: true,
			access: { create: champSuperAdmin, update: champSuperAdmin },
		},
		{
			name: 'company',
			label: 'Restaurant',
			type: 'relationship',
			relationTo: 'companies',
			index: true,
			saveToJWT: true,
			access: { create: champSuperAdmin, update: champSuperAdmin },
		},
		{ name: 'profilePicture', label: 'Photo de profil', type: 'upload', relationTo: 'avatars' },
	],
}
