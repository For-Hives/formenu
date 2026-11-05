import type { CollectionConfig, Endpoint } from 'payload'

import { APIError, ValidationError } from 'payload'

import { champSuperAdmin, estSuperAdmin, idDe, superAdminSeulement } from '../acces'
import { emailReinitialisation, emailVerification } from '../emails'

const soiOuSuperAdmin = ({ req }: { req: Parameters<typeof estSuperAdmin>[0] }) =>
	estSuperAdmin(req) ? true : req.user ? { id: { equals: req.user.id } } : false

/**
 * Routes REST d'authentification de Payload fermées. Elles sont déclarées AVANT celles de Payload (qui les ajoute
 * après les nôtres) et la première qui correspond répond : un chemin encodé (`/api/users/%66irst-register`) passe par
 * le même décodage et tombe donc ici aussi, quel que soit le proxy.
 * - `first-register` : sur une base sans compte, Payload crée le premier compte avec overrideAccess et le rôle choisi
 *   par le visiteur. Le super-admin ne vient que du seed.
 * - `forgot-password`, `reset-password`, `verify` : ces parcours passent par les pages de l'admin et leurs Server
 *   Actions (API locale), limitées en nombre de tentatives (lot L8).
 */
const fermee = (path: string): Endpoint => ({
	method: 'post',
	path,
	handler: () => Response.json({ message: 'Introuvable.' }, { status: 404 }),
})
export const ROUTES_COMPTE_FERMEES = ['/first-register', '/forgot-password', '/reset-password', '/verify/:id']

/** Opérations réservées à l'API locale (Server Actions, seed), en renfort des routes fermées ci-dessus. */
const OPERATIONS_LOCALES = new Set(['forgotPassword', 'resetPassword'])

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
	endpoints: ROUTES_COMPTE_FERMEES.map(fermee),
	hooks: {
		beforeOperation: [
			// Ni création de compte hors super-admin, ni mot de passe oublié / réinitialisation, par REST ou GraphQL.
			// registerFirstUser appelle payload.create avec la requête REST : cette garde s'y applique aussi.
			({ args, operation, req }) => {
				if (req.payloadAPI === 'local') return args
				if (OPERATIONS_LOCALES.has(operation) || (operation === 'create' && !estSuperAdmin(req))) {
					throw new APIError('Introuvable.', 404)
				}
				return args
			},
		],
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
					throw new ValidationError({
						errors: [{ message: "Cette photo n'est pas la vôtre.", path: 'profilePicture' }],
					})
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
