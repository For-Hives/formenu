'use client'
import { type ChangeEvent, type DragEvent, type ReactNode, useId, useState } from 'react'
import { ACCEPT_IMAGE, TAILLE_MAX_IMAGE, TEXTE_FORMATS, tailleLisible } from '@/lib/regles-images'

/**
 * Zone d'envoi d'une image de l'admin : clic OU glisser-déposer (l'ancienne zone annonçait le glisser-déposer
 * mais le navigateur ouvrait l'image déposée à la place), aperçu de l'image actuelle, état « envoi en cours ».
 * `onFichier` reçoit le fichier choisi ; c'est lui qui vérifie, envoie et notifie.
 */
export function ZoneImageComponent({
	apercu,
	alt,
	onFichier,
	enCours = false,
	hauteur = 'h-48',
	ajustement = 'object-cover',
	nom,
	children,
}: {
	/** URL de l'image actuelle (même origine), ou null. */
	apercu?: string | null
	alt: string
	onFichier: (fichier: File) => void | Promise<void>
	enCours?: boolean
	hauteur?: string
	ajustement?: 'object-cover' | 'object-contain'
	/** Nom du champ, pour un formulaire classique. */
	nom?: string
	children?: ReactNode
}) {
	const id = useId()
	const [survol, setSurvol] = useState(false)

	const choisir = (fichier: File | undefined | null) => {
		if (!fichier || enCours) return
		void onFichier(fichier)
	}

	const surChangement = (event: ChangeEvent<HTMLInputElement>) => {
		choisir(event.target.files?.[0])
		// Le même fichier peut être choisi de nouveau (après une erreur, par exemple).
		event.target.value = ''
	}

	const surDepot = (event: DragEvent<HTMLLabelElement>) => {
		event.preventDefault()
		setSurvol(false)
		choisir(event.dataTransfer.files?.[0])
	}

	return (
		<label
			htmlFor={id}
			onDragOver={event => {
				event.preventDefault()
				if (!survol) setSurvol(true)
			}}
			onDragLeave={() => setSurvol(false)}
			onDrop={surDepot}
			aria-busy={enCours}
			data-testid="zone-image"
			className={`group relative flex ${hauteur} w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed transition focus-within:ring-2 focus-within:ring-sky-700 focus-within:ring-offset-2 ${
				survol ? 'border-sky-700 bg-sky-50' : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
			} ${enCours ? 'cursor-wait' : ''}`}
		>
			{apercu && (
				// biome-ignore lint/performance/noImgElement: image privée du restaurant servie par Payload avec la session (l'optimiseur de next/image la lirait sans cookie)
				<img
					src={apercu}
					alt={alt}
					className={`pointer-events-none absolute inset-0 h-full w-full ${ajustement} p-1 transition ${
						enCours ? 'opacity-30' : 'opacity-100 group-hover:opacity-20'
					}`}
				/>
			)}
			<div
				className={`relative z-10 flex flex-col items-center justify-center px-4 pb-6 pt-5 text-center transition ${
					apercu && !enCours ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
				}`}
			>
				{enCours ? (
					<span className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-sky-200 border-t-sky-800" />
				) : (
					<svg
						className="mb-4 h-8 w-8 text-gray-500"
						aria-hidden="true"
						xmlns="http://www.w3.org/2000/svg"
						fill="none"
						viewBox="0 0 20 16"
					>
						<path
							stroke="currentColor"
							strokeLinecap="round"
							strokeLinejoin="round"
							strokeWidth="2"
							d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"
						/>
					</svg>
				)}
				<p className="mb-2 text-sm text-gray-600">
					{enCours ? (
						'Envoi en cours…'
					) : (
						<>
							<span className="font-semibold">Cliquez</span> ou glissez-déposez une image ici
						</>
					)}
				</p>
				<p className="text-xs text-gray-500">
					{TEXTE_FORMATS}, {tailleLisible(TAILLE_MAX_IMAGE)} au maximum (les photos lourdes sont réduites)
				</p>
				{children}
			</div>
			<input
				id={id}
				name={nom}
				type="file"
				accept={ACCEPT_IMAGE}
				className="sr-only"
				disabled={enCours}
				onChange={surChangement}
			/>
		</label>
	)
}
