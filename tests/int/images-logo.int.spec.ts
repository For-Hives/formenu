/**
 * Envois d'images de l'admin et logo du restaurant (04/11/2026) :
 * - URL des médias rendues relatives (même origine, `?prefix=` de S3 gardé) : l'aperçu ne casse plus ;
 * - 5 Mo et PNG/JPG/WEBP pour un restaurateur, messages clairs ;
 * - logo (`content.homeImage`) changé par son seul restaurateur, sans toucher au reste de l'accueil de la carte.
 */
import { randomBytes } from 'node:crypto'

import type { Payload } from 'payload'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'

import * as ops from '../../src/lib/gestion/serveur/operations'
import { urlMemeOrigine } from '../../src/lib/gestion/serveur/strapi'
import {
	erreurImage,
	MESSAGE_FORMAT,
	MESSAGE_TAILLE,
	TAILLE_MAX_IMAGE,
	tailleLisible,
} from '../../src/lib/regles-images'
import { type Monde, PNG, payloadDeTest, preparerMonde } from './aide'

let m: Monde
let payload: Payload
const o = { overrideAccess: true, depth: 0 } as const
const ctx = (user: Record<string, unknown>) => ({ payload, user: user as ops.Utilisateur })
const png = (nom: string) => ({ data: PNG, mimetype: 'image/png', name: nom, size: PNG.length })

/** JPEG de bruit : ne se compresse pas, sa taille suit ses dimensions. */
async function jpegDeBruit(cote: number) {
	return sharp(randomBytes(cote * cote * 3), { raw: { width: cote, height: cote, channels: 3 } })
		.jpeg({ quality: 95 })
		.toBuffer()
}

beforeAll(async () => {
	payload = await payloadDeTest()
	m = await preparerMonde(payload)
})

describe('règles des images', () => {
	it('URL de média rendue relative, paramètres gardés ; URL externe inchangée', () => {
		expect(urlMemeOrigine('http://localhost:3360/api/media/file/plat.webp')).toBe('/api/media/file/plat.webp')
		expect(urlMemeOrigine('https://beta.formenu.fr/api/media/file/plat-500x400.webp?prefix=media')).toBe(
			'/api/media/file/plat-500x400.webp?prefix=media'
		)
		expect(urlMemeOrigine('https://beta.formenu.fr/api/avatars/file/moi.png')).toBe('/api/avatars/file/moi.png')
		expect(urlMemeOrigine('https://r2.andy-cinquin.fr/vieux.png')).toBe('https://r2.andy-cinquin.fr/vieux.png')
		expect(urlMemeOrigine(null)).toBeNull()
	})

	it('messages en français : format et taille maximale', () => {
		expect(TAILLE_MAX_IMAGE).toBe(5 * 1024 * 1024)
		expect(tailleLisible(TAILLE_MAX_IMAGE)).toBe('5 Mo')
		expect(tailleLisible(12.34 * 1024 * 1024)).toBe('12,3 Mo')
		expect(erreurImage({ type: 'image/png', size: 1000 })).toBeNull()
		expect(erreurImage({ type: 'image/gif', size: 1000 })).toBe(MESSAGE_FORMAT)
		expect(erreurImage({ type: 'image/heic', size: 1000 })).toBe(MESSAGE_FORMAT)
		expect(erreurImage({ type: 'image/jpeg', size: 6 * 1024 * 1024 })).toBe(
			'Image trop lourde (6 Mo) : 5 Mo au maximum.'
		)
	})
})

describe('envoi d’une image de plat', () => {
	it('une photo de 3 Mo passe (1 Mo la refusait), rangée chez le restaurateur, URL relative', async () => {
		const photo = await jpegDeBruit(1700)
		expect(photo.length).toBeGreaterThan(2.5 * 1024 * 1024)
		expect(photo.length).toBeLessThan(TAILLE_MAX_IMAGE)
		const [img] = await ops.envoyerImage(ctx(m.B.user), {
			data: photo,
			mimetype: 'image/jpeg',
			name: 'photo-telephone.jpg',
			size: photo.length,
		})
		expect(img.url).toMatch(/^\/api\/media\/file\/photo-telephone/)
		for (const format of Object.values(img.formats ?? {})) expect(format.url).toMatch(/^\/api\/media\/file\//)
		const doc = await payload.findByID({ collection: 'media', id: img.id, ...o })
		expect(doc.company).toBe(m.B.company)
		await payload.delete({ collection: 'media', id: img.id, ...o })
	})

	it('au-delà de 5 Mo ou hors PNG/JPG/WEBP : refusé avec le message clair', async () => {
		const grosse = await jpegDeBruit(2600)
		expect(grosse.length).toBeGreaterThan(TAILLE_MAX_IMAGE)
		await expect(
			ops.envoyerImage(ctx(m.B.user), { data: grosse, mimetype: 'image/jpeg', name: 'g.jpg', size: grosse.length })
		).rejects.toMatchObject({ message: MESSAGE_TAILLE })
		const gif = Buffer.from('R0lGODlhAQABAAAAACw=', 'base64')
		await expect(
			ops.envoyerImage(ctx(m.B.user), { data: gif, mimetype: 'image/gif', name: 'x.gif', size: gif.length })
		).rejects.toBeTruthy()
	})
})

describe('logo du restaurant', () => {
	it('sans logo : rien (la navigation garde celui de ForMenu) ; super-admin : rien', async () => {
		await payload.update({ collection: 'companies', id: m.B.company, data: { content: { homeImage: null } }, ...o })
		expect(await ops.logoDuRestaurant(ctx(m.B.user))).toEqual({ nom: 'Restaurant B', url: null })
		expect(await ops.logoDuRestaurant(ctx(m.superadmin))).toEqual({ nom: null, url: null })
	})

	it('changé par le restaurateur : seul le logo change, le reste de l’accueil de la carte est gardé', async () => {
		const fond = await payload.create({
			collection: 'media',
			data: { company: m.B.company },
			file: png('fond-b.png'),
			...o,
		})
		await payload.update({
			collection: 'companies',
			id: m.B.company,
			data: { content: { homeTitle: 'Titre B', homeSubtitle: 'Sous-titre B', homeBackgroundImages: [fond.id] } },
			...o,
		})
		const logo = await ops.majLogoRestaurant(ctx(m.B.user), png('logo-b.png'))
		expect(logo.nom).toBe('Restaurant B')
		expect(logo.url).toMatch(/^\/api\/media\/file\/logo-b/)

		const r = (await payload.findByID({ collection: 'companies', id: m.B.company, ...o })) as unknown as {
			content: { homeImage: number; homeTitle: string; homeSubtitle: string; homeBackgroundImages: number[] }
		}
		expect(r.content.homeTitle).toBe('Titre B')
		expect(r.content.homeSubtitle).toBe('Sous-titre B')
		expect(r.content.homeBackgroundImages).toEqual([fond.id])
		const media = await payload.findByID({ collection: 'media', id: r.content.homeImage, ...o })
		expect(media.company).toBe(m.B.company)
		expect(await ops.logoDuRestaurant(ctx(m.B.user))).toEqual(logo)

		// Retiré : plus de logo, le reste toujours là.
		expect((await ops.majLogoRestaurant(ctx(m.B.user), null)).url).toBeNull()
		const apres = (await payload.findByID({ collection: 'companies', id: m.B.company, ...o })) as unknown as {
			content: { homeImage: number | null; homeTitle: string }
		}
		expect(apres.content.homeImage ?? null).toBeNull()
		expect(apres.content.homeTitle).toBe('Titre B')
	})

	it('le restaurant est lu de la session : A ne change que le sien', async () => {
		const avantB = (await payload.findByID({ collection: 'companies', id: m.B.company, ...o })) as unknown as {
			content?: { homeImage?: unknown }
		}
		const logoA = await ops.majLogoRestaurant(ctx(m.A.user), png('logo-a.png'))
		expect(logoA.url).toMatch(/^\/api\/media\/file\/logo-a/)
		const apresB = (await payload.findByID({ collection: 'companies', id: m.B.company, ...o })) as unknown as {
			content?: { homeImage?: unknown }
		}
		expect(apresB.content?.homeImage ?? null).toEqual(avantB.content?.homeImage ?? null)
		await expect(ops.majLogoRestaurant(ctx(m.superadmin), png('x.png'))).rejects.toBeInstanceOf(ops.ErreurAdmin)
	})
})
