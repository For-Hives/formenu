/**
 * Panier du client conservé dans le sessionStorage (src/lib/carte/providers/useCartStore.ts) : un panier par
 * restaurant, valeur trafiquée ignorée, plats disparus retirés. Sans base de données ni navigateur : le sessionStorage
 * est une Map posée sur `window` avant le chargement du store (l'enregistrement ne s'abonne que dans un navigateur).
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { useCartStore as Store } from '../../src/lib/carte/providers/useCartStore'

const stockage = new Map<string, string>()
const sessionStorage = {
	getItem: (k: string) => stockage.get(k) ?? null,
	setItem: (k: string, v: string) => void stockage.set(k, String(v)),
	removeItem: (k: string) => void stockage.delete(k),
}

let panier: typeof Store
const etat = () => panier.getState()
const lu = (restaurant: string) => JSON.parse(stockage.get(`formenu-panier:${restaurant}`) ?? 'null')

beforeAll(async () => {
	;(globalThis as { window?: unknown }).window = { sessionStorage }
	panier = (await import('../../src/lib/carte/providers/useCartStore')).useCartStore
})

beforeEach(() => {
	stockage.clear()
	panier.setState({ restaurant: null, itemsInCart: [], count: 0 })
})

describe('panier conservé', () => {
	it('enregistre le panier de chaque restaurant à part et le retrouve', () => {
		etat().choisirRestaurant('a')
		etat().addItem({ id: 1, quantity: 1 })
		etat().addItem({ id: 1, quantity: 1 })
		expect(lu('a')).toEqual([{ id: 1, quantity: 2 }])

		etat().choisirRestaurant('b')
		expect(etat().itemsInCart).toEqual([])
		// Changer de restaurant n'écrit rien : le panier de A reste, B n'a pas de clé.
		expect(lu('a')).toEqual([{ id: 1, quantity: 2 }])
		expect(stockage.has('formenu-panier:b')).toBe(false)
		etat().addItem({ id: 7, quantity: 1 })

		etat().choisirRestaurant('a')
		expect(etat().itemsInCart).toEqual([{ id: 1, quantity: 2 }])
		expect(lu('b')).toEqual([{ id: 7, quantity: 1 }])
	})

	it('un panier vidé efface sa clé', () => {
		etat().choisirRestaurant('a')
		etat().addItem({ id: 1, quantity: 1 })
		etat().resetCart()
		expect(stockage.has('formenu-panier:a')).toBe(false)
		etat().addItem({ id: 2, quantity: 1 })
		etat().decreaseQuantity({ id: 2, quantity: 1 })
		expect(stockage.has('formenu-panier:a')).toBe(false)
	})

	it('ignore une valeur illisible ou trafiquée', () => {
		for (const [restaurant, brut] of [
			['r1', '{"id":1,"quantity":1}'],
			['r2', 'pas du json'],
			['r3', '[{"id":"x","quantity":1},{"id":2,"quantity":-1},{"id":3,"quantity":1.5},{"id":4,"quantity":5000}]'],
		] as const) {
			stockage.set(`formenu-panier:${restaurant}`, brut)
			etat().choisirRestaurant(restaurant)
			expect(etat().itemsInCart).toEqual([])
		}
		stockage.set('formenu-panier:r4', '[{"id":5,"quantity":2,"autre":"<script>"},null]')
		etat().choisirRestaurant('r4')
		expect(etat().itemsInCart).toEqual([{ id: 5, quantity: 2 }])
	})

	it('retire les plats qui ne sont plus à la carte, et les compte plus', () => {
		stockage.set('formenu-panier:a', '[{"id":1,"quantity":2},{"id":9,"quantity":1}]')
		etat().choisirRestaurant('a')
		etat().garderSeulement([1, 2, 3])
		expect(etat().itemsInCart).toEqual([{ id: 1, quantity: 2 }])
		expect(lu('a')).toEqual([{ id: 1, quantity: 2 }])
		etat().countItemsInCart()
		expect(etat().count).toBe(2)
		// Rien à retirer : même tableau, pas de réécriture.
		const avant = etat().itemsInCart
		etat().garderSeulement([1])
		expect(etat().itemsInCart).toBe(avant)
	})
})
