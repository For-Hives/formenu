'use client'
import { cn, Switch } from '@nextui-org/react'
import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import {
	basculerActivation,
	type CollectionActivable,
	cleActivation,
	reprendreDuServeur,
	storeActivations,
	valeurActivation,
} from '@/lib/gestion/stores/activations.store'

/**
 * Interrupteur activé/désactivé de l'admin. L'état est partagé par tous les interrupteurs du même objet
 * (store des activations) ; `onUpdate` enregistre et rejette en cas d'échec (erreur déjà notifiée) :
 * l'interrupteur revient alors à son état d'avant. Verrouillé pendant l'envoi.
 */
function ToggleComponent({
	collection,
	id,
	activated,
	onUpdate,
	label,
}: {
	collection: CollectionActivable
	id: number | null | undefined
	activated: boolean | null | undefined
	onUpdate?: (id: number | null | undefined, checked: boolean) => Promise<void>
	label?: string
}) {
	const cle = cleActivation(collection, id)
	const isSelected = useStore(storeActivations, etat => valeurActivation(cle, activated, etat))
	const enCours = useStore(storeActivations, etat => etat.enCours[cle] === true)

	// Une NOUVELLE valeur rendue par le serveur (rechargement des données) fait foi. Au montage, rien n'est
	// écrit : un second interrupteur du même objet monté avec une prop périmée (modale ouverte après une
	// bascule) affiche la valeur du store, pas sa prop.
	const propPrecedente = useRef(activated)
	useEffect(() => {
		if (propPrecedente.current === activated) return
		propPrecedente.current = activated
		reprendreDuServeur(cle, activated)
	}, [cle, activated])

	const handleChange = (checked: boolean) => {
		if (!onUpdate || id === null || id === undefined) return
		void basculerActivation(cle, checked, valeur => onUpdate(id, valeur), activated)
	}

	return (
		<Switch
			onValueChange={handleChange}
			isSelected={isSelected}
			// Sans id (plat pas encore créé), rien à enregistrer : l'interrupteur est grisé au lieu de ne rien faire.
			isDisabled={enCours || id === null || id === undefined}
			aria-label={label ?? (isSelected ? 'Activé' : 'Désactivé')}
			aria-busy={enCours}
			size="sm"
			color="primary"
			classNames={{
				base: cn('data-[disabled=true]:opacity-70 data-[disabled=true]:cursor-wait'),
				wrapper: cn('w-[95px] relative inline-flex cursor-pointer items-center p-2 h-[30px] rounded'),
				// `ms-` (et non `ml-`) : NextUI 2.6 pose `group-data-[selected=true]:ms-4` sur le rond, qui l'emportait sur
				// `ml-[59px]` (rond arrêté à 16 px, posé sur « activé »). tailwind-merge remplace ms-4 par celui-ci, et le ml-3
				// de l'appui (rond qui reculait) par ml-[55px].
				thumb: cn(
					'rounded h-[20px] w-[20px] bg-white',
					'group-data-[selected=true]:ms-[59px] group-data-[selected]:group-data-[pressed]:ml-[55px]'
				),
			}}
			startContent={<span>&nbsp;&nbsp;&nbsp;activé</span>}
			endContent={<span>désactivé&nbsp;</span>}
		/>
	)
}

export default ToggleComponent
