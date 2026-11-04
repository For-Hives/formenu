/**
 * Tutoriel de l'admin (04/11/2026) : contenu (src/lib/gestion/tutoriel/chapitres.ts), pages des étapes, carte
 * montrée, progression gardée par navigateur.
 *
 * 1. Chaque cible d'une étape existe en `data-tuto` dans les composants de l'admin (une faute de frappe dans
 *    chapitres.ts se voit ici, sans navigateur).
 * 2. Pages et cartes : `:carte` reprend la carte affichée, sinon celle de la visite ; la carte montrée est la
 *    première du restaurant, jamais celle d'un autre.
 * 3. Progression : relue par compte, sans planter quand le stockage est absent ou bloqué.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import type { Payload } from 'payload'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import * as ops from '../../src/lib/gestion/serveur/operations'
import { chapitres } from '../../src/lib/gestion/tutoriel/chapitres'
import {
	carteAMontrer,
	carteDuChemin,
	cheminDeLEtape,
	demandeUneCarte,
	surLaPage,
} from '../../src/lib/gestion/tutoriel/chemins'
import { type Monde, payloadDeTest, preparerMonde } from './aide'

const RACINE = path.resolve(__dirname, '../../src')

function fichiers(dossier: string): string[] {
	return readdirSync(dossier).flatMap(nom => {
		const chemin = path.join(dossier, nom)
		if (statSync(chemin).isDirectory()) return fichiers(chemin)
		return /\.(tsx?|jsx?)$/.test(nom) ? [chemin] : []
	})
}

/** Repères `data-tuto` écrits dans les sources : data-tuto="x", tuto="x" (props), tuto: 'x' (listes), data-tuto={… 'x' …}. */
function reperesDesSources(): { exacts: Set<string>; prefixes: string[] } {
	const exacts = new Set<string>()
	const prefixes: string[] = []
	for (const f of fichiers(RACINE)) {
		const source = readFileSync(f, 'utf8')
		for (const m of source.matchAll(/(?:data-tuto|\btuto)=["']([^"']+)["']/g)) exacts.add(m[1])
		for (const m of source.matchAll(/\btuto: '([^']+)'/g)) exacts.add(m[1])
		for (const m of source.matchAll(/data-tuto=\{([^}]*)\}/g)) {
			for (const s of m[1].matchAll(/'([^']+)'/g)) exacts.add(s[1])
			for (const t of m[1].matchAll(/`([^`$]+)\$\{/g)) prefixes.push(t[1])
		}
	}
	return { exacts, prefixes }
}

describe('contenu du tutoriel', () => {
	const { exacts, prefixes } = reperesDesSources()
	const existe = (cle: string) => exacts.has(cle) || prefixes.some(p => cle.startsWith(p))
	const etapes = chapitres.flatMap(c => c.etapes.map((e, i) => ({ ...e, ou: `${c.id}:${i}` })))

	it('des chapitres aux identifiants uniques, chacun avec ses étapes', () => {
		const ids = chapitres.map(c => c.id)
		expect(new Set(ids).size).toBe(ids.length)
		expect(chapitres.length).toBeGreaterThanOrEqual(8)
		for (const c of chapitres) {
			expect(c.etapes.length, c.id).toBeGreaterThan(0)
			expect(c.titre.trim(), c.id).not.toBe('')
			expect(c.icone, c.id).toMatch(/^fi-rr-/)
		}
	})

	it('chaque cible, repli et onglet à ouvrir existe en data-tuto dans les composants', () => {
		const manquants = etapes.flatMap(e =>
			[e.cible, e.cibleRepli, e.ouvrir].filter((c): c is string => !!c && !existe(c)).map(c => `${e.ou} → ${c}`)
		)
		expect(manquants).toEqual([])
	})

	it('des étapes sur des pages de l’admin, avec un titre et un texte', () => {
		const pages = new Set([
			'/admin',
			'/admin/profil',
			'/admin/cartes',
			'/admin/cartes/nouvelle',
			'/admin/cartes/:carte',
			'/admin/cartes/:carte/modifier',
			'/admin/categories',
			'/admin/ingredients',
			'/admin/plats',
		])
		for (const e of etapes) {
			expect(pages.has(e.page), `${e.ou} : ${e.page}`).toBe(true)
			expect(e.titre.trim(), e.ou).not.toBe('')
			expect(e.texte.trim().length, e.ou).toBeGreaterThan(20)
		}
	})

	it('une étape « à faire » vise un élément ; la visite n’ouvre que des onglets', () => {
		for (const e of etapes) {
			if (e.aFaire) expect(e.cible, e.ou).toBeTruthy()
			if (e.texteRepli) expect(e.cibleRepli, e.ou).toBeTruthy()
			if (e.ouvrir) expect(e.ouvrir, e.ou).toMatch(/^(profil-)?onglet-/)
		}
		// Jamais un geste qui enregistre : ni interrupteur, ni bouton d'enregistrement ou de suppression.
		const interdits = /interrupteur|enregistrer|supprimer|ajout-plat$|fiches-ajouter/
		expect(etapes.filter(e => e.aFaire && interdits.test(e.cible ?? '')).map(e => e.ou)).toEqual([])
		// Ni un bouton qui ouvre un champ à remplir (« Ajouter une sous-section » : le calque bloquait le champ
		// ouvert, laissé ensuite à l'abandon) : seulement un lien qui change de page, ou un onglet.
		const permis = /^(cartes-nouvelle|carte-fiches|(profil-)?onglet-[a-z-]+)$/
		expect(etapes.filter(e => e.aFaire && !permis.test(e.cible ?? '')).map(e => `${e.ou} → ${e.cible}`)).toEqual([])
	})

	it('les textes citent les libellés réellement affichés (tableaux en français)', async () => {
		const { columnsCategories } = await import('../../src/components/gestion/Categories/data')
		const { columnsIngredients } = await import('../../src/components/gestion/Ingredients/data')
		const { columnsDish } = await import('../../src/components/gestion/Dish/Table/data')
		const entetes = [...columnsCategories, ...columnsIngredients, ...columnsDish].map(c => c.name)
		for (const nom of entetes) {
			expect(nom, 'en-tête en anglais ou mal recopié').not.toMatch(/^(ID|NAME|ORDER|DEPTH|DISHES|ACTIONS|PRIX)\b|\s$/)
		}
		// Une colonne citée entre guillemets dans une étape d'un tableau existe vraiment.
		const tableaux = etapes.filter(e => ['/admin/categories', '/admin/ingredients', '/admin/plats'].includes(e.page))
		for (const e of tableaux) {
			for (const m of e.texte.matchAll(/colonne « ([^»]+) »/g)) expect(entetes, e.ou).toContain(m[1])
		}
		// Plus de « un seul geste » promis sans interrupteur dans le tableau des ingrédients.
		expect(etapes.filter(e => /un seul geste/.test(e.texte) && e.page === '/admin/ingredients')).toEqual([])
	})

	it('les étapes des tableaux visent une cellule ou un bouton, pas le tableau entier', () => {
		expect(etapes.filter(e => /-tableau$/.test(e.cible ?? '')).map(e => e.ou)).toEqual([])
	})

	it('un texte « sans carte » seulement pour une étape hors carte, et le QR code est montré', () => {
		for (const e of etapes) if (e.siPasDeCarte) expect(demandeUneCarte(e.page), e.ou).toBe(false)
		const partager = chapitres.find(c => c.id === 'partager')
		expect(partager?.etapes.some(e => e.cible === 'cartes-qr')).toBe(true)
		expect(partager?.etapes.at(-1)?.siPasDeCarte?.texte).toBeTruthy()
	})
})

describe('pages des étapes', () => {
	it('reconnaît la page d’une étape, pour n’importe quelle carte', () => {
		expect(surLaPage('/admin/cartes', '/admin/cartes')).toBe(true)
		expect(surLaPage('/admin/cartes', '/admin/cartes/nouvelle')).toBe(false)
		expect(surLaPage('/admin/cartes/:carte/modifier', '/admin/cartes/12/modifier')).toBe(true)
		expect(surLaPage('/admin/cartes/:carte/modifier', '/admin/cartes/12')).toBe(false)
		expect(surLaPage('/admin/cartes/:carte', '/admin/cartes/nouvelle')).toBe(false)
		expect(surLaPage('/admin', null)).toBe(false)
	})

	it('reprend la carte affichée avant celle de la visite', () => {
		expect(demandeUneCarte('/admin/cartes/:carte')).toBe(true)
		expect(carteDuChemin('/admin/cartes/7/modifier')).toBe(7)
		expect(carteDuChemin('/admin/cartes/nouvelle')).toBeNull()
		expect(cheminDeLEtape('/admin/cartes/:carte', '/admin/cartes/7/modifier', 3)).toBe('/admin/cartes/7')
		expect(cheminDeLEtape('/admin/cartes/:carte/modifier', '/admin/plats', 3)).toBe('/admin/cartes/3/modifier')
		expect(cheminDeLEtape('/admin/cartes/:carte', '/admin', undefined)).toBeNull()
		expect(cheminDeLEtape('/admin/cartes/:carte', '/admin', null)).toBeNull()
		expect(cheminDeLEtape('/admin/profil', '/admin', null)).toBe('/admin/profil')
	})

	it('carte montrée : la première du restaurant, aucune sans carte', () => {
		expect(carteAMontrer([{ id: 9 }, { id: 4 }])).toBe(9)
		expect(carteAMontrer([])).toBeNull()
		expect(carteAMontrer([{ id: 'x' }])).toBeNull()
	})
})

describe('carte montrée, depuis la base', () => {
	let payload: Payload
	let m: Monde
	beforeAll(async () => {
		payload = await payloadDeTest()
		m = await preparerMonde(payload)
	})

	it('celle du restaurant connecté, jamais celle d’un autre', async () => {
		const B: ops.Ctx = { payload, user: m.B.user as ops.Utilisateur }
		expect(carteAMontrer(await ops.cartesDuRestaurant(B))).toBe(m.B.menu)
		const A: ops.Ctx = { payload, user: m.A.user as ops.Utilisateur }
		const carteA = carteAMontrer(await ops.cartesDuRestaurant(A))
		expect(carteA).not.toBeNull()
		expect(carteA).not.toBe(m.B.menu)
	})

	it('aucune pour un compte sans restaurant', async () => {
		const sansRestaurant: ops.Ctx = { payload, user: m.superadmin as ops.Utilisateur }
		expect(carteAMontrer(await ops.cartesDuRestaurant(sansRestaurant))).toBeNull()
	})
})

describe('progression gardée par navigateur', () => {
	const globale = globalThis as { window?: unknown }
	afterEach(() => {
		delete globale.window
	})

	function stockage() {
		const donnees = new Map<string, string>()
		return {
			getItem: (c: string) => donnees.get(c) ?? null,
			setItem: (c: string, v: string) => void donnees.set(c, v),
			removeItem: (c: string) => void donnees.delete(c),
			donnees,
		}
	}

	it('chapitres terminés relus par compte ; visite reprise dans l’onglet', async () => {
		const local = stockage()
		const session = stockage()
		globale.window = { localStorage: local, sessionStorage: session }
		const s = await import('../../src/lib/gestion/tutoriel/store')
		s.chargerTutoriel('1')
		s.lancerChapitre('creer-carte')
		s.allerAEtape(2)
		expect(s.storeTutoriel.getState().visite).toMatchObject({ chapitre: 'creer-carte', etape: 2 })
		s.allerAEtape(10)
		expect(s.terminerChapitre()).toBeNull()
		expect(s.storeTutoriel.getState().termines).toEqual(['creer-carte'])
		expect(s.storeTutoriel.getState().invitationFermee).toBe(true)

		// Un autre compte dans le même navigateur repart de zéro.
		s.chargerTutoriel('2')
		expect(s.storeTutoriel.getState().termines).toEqual([])
		s.lancerParcours()
		expect(s.storeTutoriel.getState().visite).toMatchObject({ chapitre: chapitres[0].id, parcours: true })

		// Retour du premier compte : sa progression ; une visite en cours se reprend (rechargement).
		s.chargerTutoriel('1')
		expect(s.storeTutoriel.getState().termines).toEqual(['creer-carte'])
		s.lancerParcours()
		expect(s.storeTutoriel.getState().visite?.chapitre).toBe(chapitres[0].id)
		s.chargerTutoriel('2')
		s.chargerTutoriel('1')
		expect(s.storeTutoriel.getState().visite?.chapitre).toBe(chapitres[0].id)

		// Parcours : un chapitre fini passe au suivant pas encore terminé (creer-carte est sauté), toujours en avant.
		const avant = chapitres.findIndex(c => c.id === 'creer-carte') - 1
		s.storeTutoriel.setState({ visite: { chapitre: chapitres[avant].id, etape: 0, parcours: true } })
		expect(s.terminerChapitre()).toBe(chapitres[avant + 2].id)
		// Dernier chapitre : le parcours s'arrête (pas de retour en arrière sur un chapitre laissé de côté).
		s.storeTutoriel.setState({ visite: { chapitre: chapitres.at(-1)!.id, etape: 0, parcours: true } })
		expect(s.terminerChapitre()).toBeNull()
		// Vu en partie (pas de carte) : pas coché.
		const avantFin = s.storeTutoriel.getState().termines
		s.storeTutoriel.setState({ visite: { chapitre: 'sections', etape: 0, parcours: false } })
		expect(s.terminerChapitre({ marquer: false })).toBeNull()
		expect(s.storeTutoriel.getState().termines).toEqual(avantFin)
		expect(avantFin).not.toContain('sections')

		// Page atteinte : gardée avec la visite (le cadre est remonté à chaque page), oubliée à l'étape suivante.
		s.lancerChapitre('creer-carte')
		s.marquerAtteinte()
		expect(s.storeTutoriel.getState().visite?.atteinte).toBe(true)
		expect(JSON.parse(session.donnees.get('formenu:tutoriel:v1:visite:1') ?? '{}').atteinte).toBe(true)
		s.allerAEtape(1)
		expect(s.storeTutoriel.getState().visite?.atteinte).toBe(false)
		// Fermeture : moment retenu pour rendre le focus au contenu de la page suivante.
		s.storeTutoriel.setState({ fermeeA: null })
		s.fermerVisite()
		expect(s.storeTutoriel.getState().fermeeA).toBeGreaterThan(0)

		// Données abîmées ou d'une ancienne version : ignorées.
		session.donnees.set('formenu:tutoriel:v1:visite:3', JSON.stringify({ chapitre: 'inconnu', etape: 0 }))
		local.donnees.set('formenu:tutoriel:v1:3', '{pas du json')
		s.chargerTutoriel('3')
		expect(s.storeTutoriel.getState()).toMatchObject({ termines: [], visite: null, invitationFermee: false })
	})

	it('sans stockage (navigation privée, bloqué) : rien ne plante', async () => {
		const bloque = {
			getItem: () => {
				throw new Error('bloqué')
			},
			setItem: () => {
				throw new Error('bloqué')
			},
			removeItem: () => {
				throw new Error('bloqué')
			},
		}
		globale.window = { localStorage: bloque, sessionStorage: bloque }
		const s = await import('../../src/lib/gestion/tutoriel/store')
		s.chargerTutoriel('4')
		s.lancerChapitre('decouvrir')
		expect(s.storeTutoriel.getState().visite?.chapitre).toBe('decouvrir')
		s.fermerInvitation()
		s.fermerVisite()
		expect(s.storeTutoriel.getState().visite).toBeNull()
	})
})
