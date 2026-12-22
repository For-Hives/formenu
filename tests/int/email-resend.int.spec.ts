/**
 * Emails par Resend, avec la vraie configuration de l'application (src/payload.config.ts). Les tests de bout en bout
 * écrivent les emails dans un fichier : sans celui-ci, une mise à jour de @payloadcms/email-resend qui casserait
 * l'envoi, donc l'inscription, ne serait vue qu'en production. `fetch` est simulé : aucun email ne part.
 */
import type { EmailAdapter, Payload } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const CLE = 'cle-factice-de-test'
const MESSAGE = {
	to: 'camille@test.formenu.localhost',
	subject: 'Confirmez votre adresse',
	html: '<p>Bonjour Camille</p>',
}

const reponse = vi.fn<typeof fetch>()

beforeEach(() => {
	reponse.mockReset()
	vi.stubGlobal('fetch', reponse)
	vi.stubEnv('RESEND_API_KEY', CLE)
	// Vide : l'expéditeur par défaut de l'application.
	vi.stubEnv('EMAIL_FROM_ADDRESS', '')
	vi.resetModules()
})
afterEach(() => {
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
	vi.resetModules()
})

async function adaptateur() {
	const config = await (await import('../../src/payload.config')).default
	return ((await config.email) as EmailAdapter)({ payload: {} as Payload })
}

describe('emails envoyés par Resend quand RESEND_API_KEY est posée', () => {
	it('envoie le message à l’API de Resend, avec l’expéditeur de ForMenu', async () => {
		reponse.mockResolvedValue(Response.json({ id: 'email-factice' }))
		const email = await adaptateur()
		expect(email.name).toBe('resend-rest')
		await email.sendEmail(MESSAGE)

		expect(reponse).toHaveBeenCalledTimes(1)
		const [adresse, requete] = reponse.mock.calls[0]
		expect(String(adresse)).toBe('https://api.resend.com/emails')
		expect(requete?.method).toBe('POST')
		expect(new Headers(requete?.headers).get('authorization')).toBe(`Bearer ${CLE}`)
		expect(JSON.parse(String(requete?.body))).toMatchObject({
			from: 'ForMenu <no-reply@andy-cinquin.com>',
			...MESSAGE,
		})
	})

	it('lève une exception quand Resend refuse l’envoi', async () => {
		reponse.mockResolvedValue(
			Response.json({ statusCode: 403, name: 'validation_error', message: 'domaine non vérifié' }, { status: 403 })
		)
		await expect((await adaptateur()).sendEmail(MESSAGE)).rejects.toThrow(/403.*domaine non vérifié/)
	})
})
