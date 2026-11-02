import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

/** Instance Payload pour les composants serveur et les Server Actions (API locale, sans HTTP ni jeton). */
export const payload = () => getPayload({ config })
