'use client'
import { useEffect } from 'react'
import { useCartStore } from '@/lib/carte/providers/useCartStore'

/**
 * Charge le panier enregistré de ce restaurant (sessionStorage, voir useCartStore.ts) et n'y garde que les plats encore
 * à la carte (`plats` : leurs ids, lus sur le serveur). N'affiche rien.
 */
export function PanierDuRestaurantComponents({ restaurant, plats }: { restaurant: string; plats: number[] }) {
	const choisirRestaurant = useCartStore(state => state.choisirRestaurant)
	const garderSeulement = useCartStore(state => state.garderSeulement)
	// Clé stable : un nouveau tableau à chaque rendu ne relance pas l'effet.
	const cle = plats.join(',')
	useEffect(() => {
		choisirRestaurant(restaurant)
		garderSeulement(cle ? cle.split(',').map(Number) : [])
	}, [choisirRestaurant, garderSeulement, restaurant, cle])
	return null
}
