// Tests d'intégration : base Postgres DÉDIÉE (jamais celle du développement), créée au besoin.
// DATABASE_URL_TEST, sinon la base `formenu_test` à côté de DATABASE_URL.
import dotenv from 'dotenv'

// @next/env ignore .env.local quand NODE_ENV=test : lecture directe.
dotenv.config({ path: '.env.local', quiet: true })

const base =
	process.env.DATABASE_URL_TEST || (process.env.DATABASE_URL || '').replace(/\/[^/?]+(\?|$)/, '/formenu_test$1')
if (!/formenu_test/.test(base)) throw new Error('les tests exigent une base dont le nom contient formenu_test')
process.env.DATABASE_URL = base
process.env.PAYLOAD_SECRET ||= 'secret-de-test-uniquement'
process.env.FORMENU_FICHIERS ||= '.tests-fichiers'
