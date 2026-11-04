'use client'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
/** Lot L7 : suppression d'une carte, après confirmation (ses catégories et ses plats sont gardés). */
import { useRef } from 'react'
import { toast } from 'react-toastify'
import ConfirmationModal from '@/components/gestion/ConfirmationModal.component'
import { supprimerCarte } from '@/lib/gestion/actions'

export default function SuppressionCarteComponent({ id, titre }) {
	const router = useRouter()
	const confirmation = useRef(null)
	return (
		<>
			<ConfirmationModal
				ref={confirmation}
				message={`Supprimer la carte « ${titre} » ? Ses catégories et ses plats sont gardés (sans carte). ⚠️ Cette action est irréversible.`}
				onConfirm={async () => {
					const reponse = await supprimerCarte(id)
					if (reponse?.ok) {
						toast('Carte supprimée avec succès', { type: 'success', icon: '👌', toastId: 'toast-alert' })
						router.push('/admin/cartes')
						router.refresh()
					} else {
						toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
							type: 'error',
							icon: '⛔',
							toastId: 'toast-alert',
						})
					}
				}}
			/>
			<button
				type="button"
				title="Supprimer la carte"
				onClick={() => confirmation.current?.open()}
				className="relative flex h-[40px] w-[40px] items-center justify-center no-underline"
			>
				<Image src="/icons/delete.svg" alt="icone delete" width={40} height={40} />
			</button>
		</>
	)
}
