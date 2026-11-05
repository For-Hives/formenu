// Règles des formulaires de compte (inscription, réinitialisation), partagées par le navigateur et le serveur.
import * as zod from 'zod'

/** Même règle que la page de connexion : sans elle, un compte créé ne pourrait pas passer le formulaire de connexion. */
export const REGLE_MOT_DE_PASSE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,200}$/
export const MESSAGE_MOT_DE_PASSE =
	'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule et un chiffre'

export const champEmail = zod
	.string({ error: probleme => (probleme.input === undefined ? 'Email est requis' : undefined) })
	.trim()
	.max(254, 'Email trop long')
	.email('Email invalide')

export const champMotDePasse = zod
	.string({ error: probleme => (probleme.input === undefined ? 'Mot de passe est requis' : undefined) })
	.regex(REGLE_MOT_DE_PASSE, MESSAGE_MOT_DE_PASSE)

export const schemaInscription = zod.object({
	email: champEmail,
	password: champMotDePasse,
	restaurant: zod
		.string({ error: probleme => (probleme.input === undefined ? 'Le nom du restaurant est requis' : undefined) })
		.trim()
		.min(2, 'Le nom du restaurant doit faire au moins 2 caractères')
		.max(80, 'Le nom du restaurant doit faire au plus 80 caractères'),
})

export const schemaMotDePasseOublie = zod.object({ email: champEmail })

export const schemaReinitialisation = zod
	.object({ password: champMotDePasse, confirmation: zod.string() })
	.refine(d => d.password === d.confirmation, {
		message: 'Les deux mots de passe sont différents',
		path: ['confirmation'],
	})

/**
 * Onglet « Mot de passe » du profil. Les noms de champs sont ceux que lit `changerMotDePasse` côté serveur, qui
 * applique les mêmes règles (et vérifie l'ancien mot de passe).
 */
export const schemaChangementMotDePasse = zod
	.object({
		currentPassword: zod.string().min(1, 'L’ancien mot de passe est requis'),
		password: champMotDePasse,
		passwordConfirmation: zod.string(),
	})
	.refine(d => d.password === d.passwordConfirmation, {
		message: 'La confirmation ne correspond pas au nouveau mot de passe',
		path: ['passwordConfirmation'],
	})
