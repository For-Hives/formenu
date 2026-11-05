/**
 * Page /admin/profil (05/11/2026) : règles du formulaire de mot de passe (le module plantait au chargement depuis
 * zod 4), sessions après un changement de mot de passe, email déjà utilisé, photos de profil remplacées.
 */
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { MESSAGE_MOT_DE_PASSE, schemaChangementMotDePasse } from '../../src/lib/gestion/regles-compte'
import * as ops from '../../src/lib/gestion/serveur/operations'
import { type Monde, PNG, payloadDeTest, preparerMonde } from './aide'

let payload: Payload
let m: Monde
const o = { overrideAccess: true, depth: 0 } as const
const EMAIL_B = 'b@test.formenu.localhost'

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
})

afterAll(async () => {
	// Le jeu de démo est resemé par le prochain fichier de tests (preparerMonde) : rien à remettre ici.
})

/** Utilisateur d'une session, tel que les Server Actions le lisent depuis le cookie (avec son `_sid`). */
async function utilisateurDuJeton(jeton: string | undefined) {
	const { user } = await payload.auth({ headers: new Headers({ Authorization: `JWT ${jeton}` }) })
	return user as unknown as (ops.Utilisateur & { _sid?: string }) | null
}

async function connexion(email: string, password: string) {
	const { token } = await payload.login({ collection: 'users', data: { email, password } })
	return token
}

describe('formulaire « Mot de passe »', () => {
	const valide = { currentPassword: 'Ancien-2026', password: 'Nouveau-2026', passwordConfirmation: 'Nouveau-2026' }
	const erreurs = (donnees: Record<string, unknown>) => {
		const r = schemaChangementMotDePasse.safeParse(donnees)
		return r.success ? {} : Object.fromEntries(r.error.issues.map(i => [String(i.path[0]), i.message]))
	}

	it('le schéma se construit et accepte un changement valide (zod 4 levait « Unrecognized key » au chargement)', () => {
		expect(schemaChangementMotDePasse.safeParse(valide).success).toBe(true)
	})

	it('ancien mot de passe vide : signalé (le champ envoie une chaîne vide, pas undefined)', () => {
		expect(erreurs({ ...valide, currentPassword: '' })).toEqual({ currentPassword: 'L’ancien mot de passe est requis' })
	})

	it('confirmation différente : signalée sur la confirmation, avant tout envoi', () => {
		expect(erreurs({ ...valide, passwordConfirmation: 'Nouveau-2027' })).toEqual({
			passwordConfirmation: 'La confirmation ne correspond pas au nouveau mot de passe',
		})
	})

	it('nouveau mot de passe faible : même message que le serveur, sans caractère spécial exigé', () => {
		expect(erreurs({ ...valide, password: 'abcdefgh', passwordConfirmation: 'abcdefgh' })).toEqual({
			password: MESSAGE_MOT_DE_PASSE,
		})
		expect(MESSAGE_MOT_DE_PASSE).not.toMatch(/spécial/)
		// Pas de caractère spécial : accepté, comme par le serveur.
		expect(
			schemaChangementMotDePasse.safeParse({ ...valide, password: 'Abcdefg1', passwordConfirmation: 'Abcdefg1' })
				.success
		).toBe(true)
	})
})

describe('changement de mot de passe et sessions', () => {
	it('les autres sessions sont fermées, celle qui change le mot de passe reste ouverte', async () => {
		const jetonCourant = await connexion(EMAIL_B, m.B.motDePasse)
		const jetonAutre = await connexion(EMAIL_B, m.B.motDePasse)
		const courant = await utilisateurDuJeton(jetonCourant)
		expect(courant?._sid).toBeTruthy()
		expect((await utilisateurDuJeton(jetonAutre))?.id).toBe(m.B.user.id)

		await ops.changerMotDePasse(
			{ payload, user: courant as ops.Utilisateur },
			{ currentPassword: m.B.motDePasse, password: 'Sessions-2026', passwordConfirmation: 'Sessions-2026' }
		)

		expect(await utilisateurDuJeton(jetonAutre)).toBeNull()
		expect((await utilisateurDuJeton(jetonCourant))?.id).toBe(m.B.user.id)
		// La vérification de l'ancien mot de passe ne laisse pas de session ouverte derrière elle.
		const u = await payload.findByID({ collection: 'users', id: m.B.user.id, ...o, showHiddenFields: true })
		expect(((u as { sessions?: unknown[] }).sessions ?? []).length).toBe(1)

		await payload.update({ collection: 'users', id: m.B.user.id, data: { password: m.B.motDePasse }, ...o })
	})
})

describe('onglet « Configuration générale »', () => {
	const ctxB = () => ({ payload, user: m.B.user as ops.Utilisateur })

	it('email déjà utilisé par un autre compte : message sur l’email, rien n’est changé', async () => {
		await expect(
			ops.majProfil(ctxB(), {
				email: 'A@test.formenu.localhost',
				firstname: 'Bobette',
				currentPassword: m.B.motDePasse,
			})
		).rejects.toMatchObject({
			statut: 400,
			message: 'Cette adresse email ne peut pas être utilisée : choisissez-en une autre.',
		})
		const u = await payload.findByID({ collection: 'users', id: m.B.user.id, ...o })
		expect([u.email, u.firstname]).toEqual([EMAIL_B, 'Bob'])
		// Sa propre adresse, même écrite autrement : acceptée.
		await ops.majProfil(ctxB(), { email: ' B@Test.formenu.localhost ' })
	})

	it('une nouvelle photo remplace l’ancienne, qui est supprimée', async () => {
		const photo = (nom: string) => ({ data: PNG, mimetype: 'image/png', name: nom, size: PNG.length })
		const avatarsDeB = async () =>
			(await payload.find({ collection: 'avatars', where: { owner: { equals: m.B.user.id } }, ...o, limit: 10 })).docs
		const avant = (await avatarsDeB()).map(a => a.id)

		await ops.majProfil(ctxB(), {}, photo('profil-1.png'))
		const [premiere] = (await avatarsDeB()).filter(a => !avant.includes(a.id))
		expect(premiere).toBeTruthy()
		await ops.majProfil(ctxB(), {}, photo('profil-2.png'))

		const restants = await avatarsDeB()
		expect(restants).toHaveLength(1)
		expect(restants[0].id).not.toBe(premiere.id)
		const u = await payload.findByID({ collection: 'users', id: m.B.user.id, ...o })
		expect(u.profilePicture).toBe(restants[0].id)

		// Enregistrer sans nouvelle photo la garde.
		await ops.majProfil(ctxB(), { firstname: 'Bob' })
		expect((await payload.findByID({ collection: 'users', id: m.B.user.id, ...o })).profilePicture).toBe(restants[0].id)
	})
})
