'use client'
import { useState } from 'react'
import type { Control, FieldErrors } from 'react-hook-form'
import { ZoneImageComponent } from '@/components/gestion/Images/ZoneImage.component'
import { uploadFile } from '@/lib/gestion/services/uploadFile'
import type { FormulairePlat, MediaStrapi } from '@/lib/gestion/types'

export function InputDropzoneImageDishComponent({
	uploadedImage,
	imageActuelle,
	commencerEnvoi,
	session,
}: {
	control: Control<FormulairePlat>
	errors: FieldErrors<FormulairePlat>
	name: string
	uploadedImage: MediaStrapi | null
	/** Image déjà enregistrée du plat, affichée tant qu'aucune nouvelle n'est envoyée. */
	imageActuelle?: MediaStrapi | null
	/** Appelée au début d'un envoi : rend la fonction qui posera l'image, ignorée si la modale a changé de plat entre-temps. */
	commencerEnvoi: () => (image: MediaStrapi) => void
	session: unknown
}) {
	const [enCours, setEnCours] = useState(false)
	const image = uploadedImage ?? imageActuelle ?? null

	const envoyer = async (file: File) => {
		const poser = commencerEnvoi()
		setEnCours(true)
		try {
			const envoi = await uploadFile(
				session,
				file,
				'Image envoyée. Cliquez sur « Enregistrer & fermer » pour la poser sur le plat.'
			)
			if (envoi.res.ok && Array.isArray(envoi.data) && envoi.data[0]) poser(envoi.data[0])
		} finally {
			setEnCours(false)
		}
	}

	return (
		<div className={'flex flex-col gap-4'}>
			<div className={'flex flex-col gap-2'}>
				<h2 className={'font-kanit text-lg font-medium'}>Image de présentation du plat</h2>
				<p className={'text-sm italic'}>
					Vous pouvez présenter une image de votre plat, elle permettra à vos clients de se trouver plus simplement dans
					les choix qui lui sont proposés
				</p>
			</div>
			<div className="rounded-md border border-cyan-900/50 bg-cyan-900/10 p-4">
				<ZoneImageComponent
					apercu={image?.formats?.medium?.url ?? image?.url ?? null}
					alt={image?.alternativeText || 'Image du plat'}
					onFichier={envoyer}
					enCours={enCours}
					hauteur="h-64"
				/>
			</div>
		</div>
	)
}
