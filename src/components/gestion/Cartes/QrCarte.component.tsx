'use client'
import { Modal, ModalBody, ModalContent, ModalFooter, ModalHeader, useDisclosure } from '@heroui/react'
import { useState } from 'react'
import type { QrCarte } from '@/lib/gestion/qrCarte'

const bouton =
	'flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm no-underline transition focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700'

/**
 * QR code de la carte publique (liste « Mes cartes ») : à télécharger en PNG pour l'imprimer, ou en SVG. Il porte
 * l'adresse du restaurant, pas celle d'une carte : il reste bon quand les cartes changent.
 */
export default function QrCarteComponent({ qr, restaurant }: { qr: QrCarte; restaurant: string }) {
	const { isOpen, onOpen, onOpenChange } = useDisclosure()
	const [copie, setCopie] = useState(false)
	const fichier = `qr-code-${restaurant
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')}`

	const copier = async () => {
		try {
			await navigator.clipboard.writeText(qr.adresse)
			setCopie(true)
			window.setTimeout(() => setCopie(false), 2500)
		} catch {
			// Presse-papiers refusé : l'adresse reste affichée, à sélectionner à la main.
		}
	}

	return (
		<>
			<button
				type="button"
				onClick={onOpen}
				data-tuto="cartes-qr"
				className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
			>
				<i aria-hidden="true" className="fi fi-rr-qrcode flex"></i>
				QR code
			</button>
			<Modal isOpen={isOpen} onOpenChange={onOpenChange} placement="center" size="sm" scrollBehavior="inside">
				<ModalContent>
					<ModalHeader className="font-playpen_sans text-sky-950">Le QR code de votre carte</ModalHeader>
					<ModalBody className="items-center gap-4">
						{/* biome-ignore lint/performance/noImgElement: image en data URL calculée côté serveur */}
						<img
							src={qr.svg}
							alt={`QR code de la carte de ${restaurant}`}
							width={224}
							height={224}
							className="h-56 w-56 rounded-lg border border-sky-900/10"
						/>
						<p className="text-center text-sm text-slate-700">
							Un téléphone qui le scanne ouvre votre carte. Imprimez-le sur vos tables, en vitrine ou sur l’addition :
							il ne change pas quand vous modifiez vos cartes.
						</p>
						<p className="w-full break-all rounded-md bg-sky-50 px-3 py-2 text-center text-sm text-sky-950">
							{qr.adresse}
						</p>
					</ModalBody>
					<ModalFooter className="flex-col gap-2">
						<a href={qr.png} download={`${fichier}.png`} className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}>
							<i aria-hidden="true" className="fi fi-rr-download flex"></i>
							Télécharger en PNG
						</a>
						<a
							href={qr.svg}
							download={`${fichier}.svg`}
							className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
						>
							Télécharger en SVG
						</a>
						<button
							type="button"
							onClick={copier}
							className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
						>
							<i aria-hidden="true" className={`fi ${copie ? 'fi-rr-check' : 'fi-rr-copy'} flex`}></i>
							{copie ? 'Lien copié' : 'Copier le lien'}
						</button>
					</ModalFooter>
				</ModalContent>
			</Modal>
		</>
	)
}
