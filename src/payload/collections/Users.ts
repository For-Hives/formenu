import type { CollectionConfig } from 'payload'

import { champSuperAdmin, estSuperAdmin, superAdminSeulement } from '../acces'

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
		// Confirmation de l'email obligatoire avant la première connexion.
		verify: true,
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
		// L'inscription publique (lot L8) passera par une Server Action et l'API locale.
		create: superAdminSeulement,
		update: soiOuSuperAdmin,
		delete: superAdminSeulement,
		unlock: superAdminSeulement,
	},
	fields: [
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
