'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MediaStrapi } from '@/lib/gestion/types'

/**
 * Image envoyée dans la modale d'un plat (MenusDetails, DishesModal), rattachée à l'ouverture où l'envoi a commencé.
 *
 * Chaque ouverture et chaque fermeture de la modale (et `oublier`) changent de jeton. Un envoi lancé sous un jeton
 * qui n'est plus le bon (modale fermée puis rouverte sur un autre plat pendant un envoi lent) est ignoré : sinon son
 * image se posait sur le plat ouvert ensuite, et « Enregistrer & fermer » l'écrivait en base.
 */
export function useImageDuPlat(isOpen: boolean) {
	const [image, setImage] = useState<MediaStrapi | null>(null)
	const jeton = useRef(0)

	const oublier = useCallback(() => {
		jeton.current += 1
		setImage(null)
	}, [])

	// Chaque changement d'isOpen (ouverture, fermeture) clôt l'ouverture précédente.
	useEffect(() => {
		oublier()
	}, [isOpen, oublier])

	/** À appeler au début d'un envoi : la fonction rendue ne pose l'image que si la modale n'a pas changé d'ouverture. */
	const commencerEnvoi = useCallback(() => {
		const auDepart = jeton.current
		return (envoyee: MediaStrapi) => {
			if (jeton.current === auDepart) setImage(envoyee)
		}
	}, [])

	return { image, commencerEnvoi, oublier }
}
