/**
 * Interrupteurs de l'admin (cartes, plats, ingrédients) : état partagé par objet, bascule optimiste,
 * verrou pendant l'envoi, retour arrière si l'enregistrement échoue. Sans base : seul le store est testé.
 */
import { beforeEach, describe, expect, it } from 'vitest'

import {
	basculerActivation,
	cleActivation,
	oublierActivations,
	reprendreDuServeur,
	storeActivations,
	valeurActivation,
} from '../../src/lib/gestion/stores/activations.store'

const PLAT = cleActivation('dishes', 7)

/** Promesse réglée à la main : l'envoi reste « en cours » tant qu'on ne la règle pas. */
function envoiEnAttente() {
	let regler!: () => void
	let echouer!: (e: Error) => void
	const promesse = new Promise<void>((ok, ko) => {
		regler = ok
		echouer = ko
	})
	return { promesse, regler, echouer }
}

describe('interrupteurs de l’admin', () => {
	beforeEach(() => storeActivations.setState({ valeurs: {}, enCours: {} }))

	it('sans valeur connue, l’état rendu par le serveur s’affiche (null = désactivé, sans état indéfini)', () => {
		expect(valeurActivation(PLAT, true)).toBe(true)
		expect(valeurActivation(PLAT, false)).toBe(false)
		expect(valeurActivation(PLAT, null)).toBe(false)
		expect(valeurActivation(PLAT, undefined)).toBe(false)
	})

	it('une bascule réussie vaut pour tous les interrupteurs du même objet, même montés avec une prop périmée', async () => {
		const envois: boolean[] = []
		await basculerActivation(PLAT, false, async v => void envois.push(v), true)
		expect(envois).toEqual([false])
		// La modale du plat, ouverte après coup, reçoit encore `activated: true` : c'est le store qui gagne.
		expect(valeurActivation(PLAT, true)).toBe(false)
		// Un autre plat n'est pas touché.
		expect(valeurActivation(cleActivation('dishes', 8), true)).toBe(true)
		expect(valeurActivation(cleActivation('menus', 7), true)).toBe(true)
	})

	it('optimiste et verrouillé pendant l’envoi : un second clic ne part pas', async () => {
		const envoi = envoiEnAttente()
		let appels = 0
		const premier = basculerActivation(
			PLAT,
			false,
			() => {
				appels++
				return envoi.promesse
			},
			true
		)
		expect(valeurActivation(PLAT, true)).toBe(false)
		expect(storeActivations.getState().enCours[PLAT]).toBe(true)
		// Double clic : ignoré, rend la valeur affichée.
		expect(await basculerActivation(PLAT, true, async () => void appels++, true)).toBe(false)
		expect(appels).toBe(1)
		envoi.regler()
		expect(await premier).toBe(false)
		expect(storeActivations.getState().enCours[PLAT]).toBe(false)
	})

	it('échec de l’enregistrement : retour à l’état d’avant, interrupteur déverrouillé', async () => {
		const envoi = envoiEnAttente()
		const bascule = basculerActivation(PLAT, false, () => envoi.promesse, true)
		expect(valeurActivation(PLAT, true)).toBe(false)
		envoi.echouer(new Error('refusé'))
		expect(await bascule).toBe(true)
		expect(valeurActivation(PLAT, true)).toBe(true)
		expect(storeActivations.getState().enCours[PLAT]).toBe(false)
	})

	it('une nouvelle valeur du serveur fait foi, sauf pendant un envoi', async () => {
		reprendreDuServeur(PLAT, false)
		expect(valeurActivation(PLAT, true)).toBe(false)
		const envoi = envoiEnAttente()
		const bascule = basculerActivation(PLAT, true, () => envoi.promesse, false)
		reprendreDuServeur(PLAT, false)
		expect(valeurActivation(PLAT, false)).toBe(true)
		envoi.regler()
		await bascule
		reprendreDuServeur(PLAT, null)
		expect(valeurActivation(PLAT, false)).toBe(true)
	})

	it('changement de page : les valeurs connues sont oubliées, sauf pendant un envoi', async () => {
		await basculerActivation(PLAT, false, async () => {}, true)
		const autre = cleActivation('menus', 5)
		const envoi = envoiEnAttente()
		const bascule = basculerActivation(autre, false, () => envoi.promesse, true)
		oublierActivations('/admin/cartes')
		expect(valeurActivation(PLAT, true)).toBe(true)
		expect(valeurActivation(autre, true)).toBe(false)
		envoi.regler()
		await bascule
	})
})
