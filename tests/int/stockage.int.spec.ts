/**
 * Le schéma est le même avec ou sans S3. Les migrations sont générées sans S3, mais la production tourne avec S3
 * (R2). Si le plugin n'ajoutait ses colonnes (`prefix`, `_objectKey`) qu'avec S3_BUCKET, une base migrée refuserait
 * toute lecture de média en production (« column "prefix" does not exist »), comme le seed --production du 03/11.
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const COLLECTIONS = ['media', 'avatars'] as const

describe('stockage : colonnes du plugin S3 présentes sans S3', () => {
	it('la configuration chargée sans S3_BUCKET déclare prefix et _objectKey sur media et avatars', async () => {
		expect(process.env.S3_BUCKET ?? '').toBe('')
		const config = await (await import('../../src/payload.config')).default
		for (const slug of COLLECTIONS) {
			const collection = config.collections.find(c => c.slug === slug)
			const noms = (collection?.fields ?? []).map(f => ('name' in f ? f.name : null))
			expect(noms, slug).toContain('prefix')
			expect(noms, slug).toContain('_objectKey')
		}
	})

	it('les migrations créent ces colonnes', () => {
		const dossier = path.resolve(__dirname, '../../src/migrations')
		const sql = readdirSync(dossier)
			.filter(f => /^\d{8}_\d{6}_.*\.ts$/.test(f))
			.map(f => readFileSync(path.join(dossier, f), 'utf8'))
			.join('\n')
		for (const slug of COLLECTIONS) {
			expect(sql).toMatch(new RegExp(`ALTER TABLE "${slug}" ADD COLUMN "prefix"`))
			expect(sql).toMatch(new RegExp(`ALTER TABLE "${slug}" ADD COLUMN "_objectkey"`))
		}
	})
})
