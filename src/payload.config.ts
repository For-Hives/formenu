import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { s3Storage } from '@payloadcms/storage-s3'
import { fr } from '@payloadcms/translations/languages/fr'
import type { EmailAdapter } from 'payload'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { migrations } from './migrations'
import { idImposeParLeServeur } from './payload/acces'
import { Avatars } from './payload/collections/Avatars'
import { BlogArticles } from './payload/collections/BlogArticles'
import { Categories } from './payload/collections/Categories'
import { Companies } from './payload/collections/Companies'
import { Dishes } from './payload/collections/Dishes'
import { Ingredients } from './payload/collections/Ingredients'
import { Media } from './payload/collections/Media'
import { Menus } from './payload/collections/Menus'
import { TypeDishes } from './payload/collections/TypeDishes'
import { Users } from './payload/collections/Users'
import { Site } from './payload/globals/Site'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Lu à l'exécution (une variable NEXT_PUBLIC_ serait figée au build).
const serverURL = process.env.SERVER_URL || 'http://localhost:3360'
const enProduction = process.env.NODE_ENV === 'production'

// Pendant `next build`, aucune requête ne touche Payload : le secret n'est exigé qu'à l'exécution.
const enConstruction = process.env.NEXT_PHASE === 'phase-production-build'
if (enProduction && !enConstruction && !process.env.PAYLOAD_SECRET) throw new Error('PAYLOAD_SECRET manquant')

/** Tests de bout en bout : chaque email est aussi ajouté (une ligne JSON) au fichier FORMENU_BOITE_EMAILS. */
const boiteEmails = process.env.FORMENU_BOITE_EMAILS

/** Emails en développement : écrits dans le journal du serveur, jamais envoyés. */
const emailConsole: EmailAdapter = ({ payload }) => ({
	name: 'console-formenu',
	defaultFromAddress: 'ne-pas-repondre@formenu.localhost',
	defaultFromName: 'ForMenu',
	sendEmail: async message => {
		payload.logger.info({ msg: `[email non envoyé] à ${String(message.to)} : ${message.subject}` })
		if (!enProduction && typeof message.html === 'string') payload.logger.info({ msg: message.html })
		if (boiteEmails) {
			appendFileSync(
				boiteEmails,
				`${JSON.stringify({
					to: message.to,
					subject: message.subject,
					html: message.html,
					date: new Date().toISOString(),
				})}\n`,
				{ mode: 0o600 }
			)
		}
	},
})

const email = process.env.RESEND_API_KEY
	? resendAdapter({
			apiKey: process.env.RESEND_API_KEY,
			defaultFromAddress: process.env.EMAIL_FROM_ADDRESS || 'ne-pas-repondre@andy-cinquin.com',
			defaultFromName: 'ForMenu',
		})
	: emailConsole

// Stockage : disque local en développement (dossier media/, ignoré par git), S3 compatible (R2) sinon.
// Le bucket doit rester PRIVÉ : les photos de profil (avatars) passent par le contrôle d'accès de Payload.
const stockage = s3Storage({
	// Désactivé sans S3_BUCKET : la carte d'import de Payload reste la même dans tous les environnements.
	enabled: Boolean(process.env.S3_BUCKET),
	// Colonnes `prefix` et `_objectKey` toujours présentes : le schéma (et donc les migrations, générées sans S3)
	// est le même avec ou sans S3. Sans cette option, une base migrée refuserait toute lecture de média dès que
	// S3_BUCKET est défini, c'est-à-dire en production (« column "prefix" does not exist »).
	alwaysInsertFields: true,
	collections: { media: { prefix: 'media' }, avatars: { prefix: 'avatars' } },
	bucket: process.env.S3_BUCKET || '',
	config: {
		endpoint: process.env.S3_ENDPOINT,
		region: process.env.S3_REGION || 'auto',
		forcePathStyle: true,
		credentials: {
			accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
			secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
		},
	},
})

export default buildConfig({
	serverURL,
	secret: process.env.PAYLOAD_SECRET || '',
	routes: {
		// /admin est l'administration des restaurateurs (au pixel près de l'ancienne) : Payload est sur /cms.
		admin: '/cms',
		api: '/api',
	},
	// /cms en français (<html lang="fr">, libellés de Payload) : c'est la seule langue du site et de son équipe.
	i18n: { supportedLanguages: { fr }, fallbackLanguage: 'fr' },
	admin: {
		user: Users.slug,
		meta: {
			titleSuffix: ' - ForMenu CMS',
			description: 'Administration technique de ForMenu (super-administrateur).',
			robots: { index: false, follow: false },
			openGraph: { locale: 'fr_FR', siteName: 'ForMenu CMS' },
		},
		importMap: { baseDir: path.resolve(dirname) },
	},
	// Seuls les sites de ForMenu peuvent envoyer des requêtes authentifiées par cookie.
	csrf: [serverURL, ...(process.env.FORMENU_ORIGINES || '').split(',').filter(Boolean)],
	graphQL: { disable: true },
	telemetry: false,
	// Verrouillage de documents désactivé partout : la collection payload-locked-documents, lisible par
	// tout compte connecté, révélerait aux restaurateurs les documents et comptes des autres restaurants.
	// /cms n'a qu'un utilisateur (le super-admin) : le verrouillage n'y sert à rien.
	// Et partout, l'id d'un document est choisi par le serveur (idImposeParLeServeur).
	collections: [Users, Avatars, Companies, Menus, Categories, Dishes, Ingredients, TypeDishes, Media, BlogArticles].map(
		c => ({
			...c,
			lockDocuments: false as const,
			hooks: { ...c.hooks, beforeOperation: [idImposeParLeServeur, ...(c.hooks?.beforeOperation ?? [])] },
		})
	),
	globals: [{ ...Site, lockDocuments: false as const }],
	upload: {
		// Plafond du serveur. La limite des restaurateurs (5 Mo, src/lib/regles-images.ts) est vérifiée par collection.
		limits: { fileSize: 10 * 1024 * 1024 },
	},
	email,
	typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
	db: postgresAdapter({
		pool: { connectionString: process.env.DATABASE_URL || '' },
		// Le seed garde les ids de Strapi (URL de catégorie imprimées en QR codes).
		allowIDOnCreate: true,
		migrationDir: path.resolve(dirname, 'migrations'),
		push: !enProduction && process.env.FORMENU_DB_PUSH !== '0',
		// Migrations au démarrage du serveur de production (image Docker, Coolify), seulement si
		// FORMENU_MIGRER_AU_DEMARRAGE=1 : sur une base de développement (schéma poussé), Payload demanderait
		// une confirmation et arrêterait le processus.
		prodMigrations: process.env.FORMENU_MIGRER_AU_DEMARRAGE === '1' && !enConstruction ? migrations : undefined,
	}),
	sharp,
	plugins: [stockage],
})
