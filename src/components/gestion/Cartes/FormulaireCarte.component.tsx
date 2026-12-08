'use client'
import { Input, Select, SelectItem, Textarea } from '@heroui/react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
/**
 * Lot L7 : création et réglages d'une carte (titre, description, dates, image, fonds, couleur, polices).
 * Écran nouveau, construit avec les composants et les classes de l'admin existant (HeroUI, customInput,
 * zone de dépôt du plat, boutons sky-900, notifications).
 */
import { type FormEvent, type ReactNode, useState } from 'react'
import { toast } from 'react-toastify'
import { creerCarte, majCarte } from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK } from '@/lib/gestion/icones-toast'
import { uploadFile } from '@/lib/gestion/services/uploadFile'
import { customInput, popoverAccessible } from '@/lib/gestion/styles/customConfHeroui'
import type { CarteReglages, MediaStrapi } from '@/lib/gestion/types'
import { ACCEPT_IMAGE, TAILLE_MAX_IMAGE, TEXTE_FORMATS, tailleLisible } from '@/lib/regles-images'

/** Couleurs que la carte publique sait afficher (safelist de tailwind.carte.config.cjs). */
export const COULEURS = ['blue', 'cyan', 'teal', 'indigo', 'purple', 'pink', 'red', 'yellow', 'stone', 'slate']

function Question({
	titre,
	aide,
	tuto,
	children,
}: {
	titre: string
	aide?: string
	/** Repère du tutoriel (data-tuto). */
	tuto?: string
	children: ReactNode
}) {
	return (
		<div className={'flex flex-col gap-3'} data-tuto={tuto}>
			<div className={'flex flex-col gap-1'}>
				<h2 className={'font-kanit text-lg font-medium'}>{titre}</h2>
				{aide && <p className={'text-sm italic'}>{aide}</p>}
			</div>
			<div>{children}</div>
		</div>
	)
}

function ZoneImage({
	id,
	libelle,
	onFichier,
}: {
	id: string
	libelle: string
	onFichier: (media: MediaStrapi) => void
}) {
	return (
		<label
			htmlFor={id}
			className="flex h-40 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100"
		>
			<div className="flex flex-col items-center justify-center pb-6 pt-5">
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
				<p className="mb-2 text-sm text-gray-500">
					<span className="font-semibold">Cliquez</span> {libelle}
				</p>
				{/* Même règle que le serveur (src/lib/regles-images.ts) : le texte suit la limite. */}
				<p className="text-xs text-gray-500">
					{TEXTE_FORMATS}, {tailleLisible(TAILLE_MAX_IMAGE)} au maximum (les photos lourdes sont réduites)
				</p>
			</div>
			<input
				id={id}
				type="file"
				accept={ACCEPT_IMAGE}
				className="hidden"
				onChange={async event => {
					const fichier = event.target.files?.[0]
					event.target.value = ''
					if (!fichier) return
					const { data, res } = await uploadFile(null, fichier)
					if (res.ok) onFichier((data as MediaStrapi[])[0])
				}}
			/>
		</label>
	)
}

function Apercu({ image, onRetirer }: { image: MediaStrapi; onRetirer: () => void }) {
	return (
		<div className="group relative h-24 w-24 overflow-hidden rounded-md border border-cyan-900/50 bg-gray-50">
			{image?.url && (
				<Image
					src={image.url}
					alt={image.alternativeText ?? 'image'}
					fill={true}
					sizes="96px"
					unoptimized
					className="object-cover"
				/>
			)}
			<button
				type="button"
				onClick={onRetirer}
				className="absolute right-1 top-1 rounded-sm bg-white/90 px-1 text-xs text-red-700 no-underline"
			>
				Retirer
			</button>
		</div>
	)
}

/** Carte existante (réglages) ou rien (création). */
export default function FormulaireCarteComponent({ carte = null }: { carte?: CarteReglages | null }) {
	const router = useRouter()
	const creation = !carte
	const [titre, setTitre] = useState(carte?.title ?? '')
	const [description, setDescription] = useState(carte?.description ?? '')
	const [debut, setDebut] = useState(carte?.available_date_start ?? '')
	const [fin, setFin] = useState(carte?.available_date_end ?? '')
	const [couleur, setCouleur] = useState(carte?.color ?? '')
	const [image, setImage] = useState<MediaStrapi | null>(carte?.image ?? null)
	const [fonds, setFonds] = useState<MediaStrapi[]>(carte?.background ?? [])
	const [envoi, setEnvoi] = useState(false)
	const [erreurs, setErreurs] = useState<{ titre?: string; fin?: string }>({})

	const enregistrer = async (event: FormEvent) => {
		event.preventDefault()
		const nouvellesErreurs: { titre?: string; fin?: string } = {}
		if (!titre.trim()) nouvellesErreurs.titre = 'Le titre de la carte est requis.'
		if (debut && fin && debut > fin) nouvellesErreurs.fin = 'La date de fin doit suivre la date de début.'
		setErreurs(nouvellesErreurs)
		if (Object.keys(nouvellesErreurs).length) return
		setEnvoi(true)
		const donnees = {
			title: titre,
			description,
			available_date_start: debut || null,
			available_date_end: fin || null,
			color: couleur || null,
			fonts: 'lato',
			fonts_title: 'fraunces',
			image: image?.id ?? null,
			background: fonds.map(f => f.id),
		}
		const reponse = creation ? await creerCarte(donnees) : await majCarte(carte.id as number, donnees)
		setEnvoi(false)
		if (!reponse?.ok) {
			toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
				type: 'error',
				icon: ICONE_ERREUR,
				toastId: 'toast-alert',
			})
			return
		}
		toast(creation ? 'Carte créée avec succès' : 'Carte modifiée avec succès', {
			type: 'success',
			icon: ICONE_OK,
			toastId: 'toast-alert',
		})
		if (creation) router.push(`/admin/cartes/${reponse.data.data!.id}/modifier`)
		else router.refresh()
	}

	return (
		<form
			onSubmit={enregistrer}
			className="grid w-full grid-cols-1 gap-10 rounded-lg bg-white p-6 shadow-md lg:grid-cols-12 lg:gap-16 lg:p-8 lg:px-16"
		>
			<div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
				<Question
					titre="Quel est le titre de votre carte ?"
					aide="Il apparaît dans la liste de vos cartes."
					tuto="carte-titre"
				>
					<Input
						aria-label="Titre de la carte"
						name="title"
						type="text"
						size="sm"
						placeholder="Menu du jour..."
						radius="sm"
						variant="bordered"
						color="primary"
						value={titre}
						onValueChange={setTitre}
						isInvalid={!!erreurs.titre}
						errorMessage={erreurs.titre}
						classNames={customInput}
					/>
				</Question>
				<Question
					titre="Quelle est la description de votre carte ?"
					aide="Quelques mots pour vous y retrouver."
					tuto="carte-description"
				>
					<Textarea
						aria-label="Description de la carte"
						name="description"
						size="sm"
						placeholder="Description..."
						radius="sm"
						variant="bordered"
						color="primary"
						value={description}
						onValueChange={setDescription}
						classNames={customInput}
					/>
				</Question>
				<Question
					titre="Quand votre carte est-elle disponible ?"
					tuto="carte-dates"
					aide="Laissez vide pour une carte toujours disponible. En dehors de ces dates, elle n'apparaît pas aux clients."
				>
					<div className="flex flex-wrap gap-4 sm:flex-nowrap">
						<Input
							aria-label="Disponible à partir du"
							label="Du"
							name="available_date_start"
							type="date"
							size="sm"
							radius="sm"
							variant="bordered"
							color="primary"
							value={debut}
							onValueChange={setDebut}
							classNames={customInput}
						/>
						<Input
							aria-label="Disponible jusqu'au"
							label="Au"
							name="available_date_end"
							type="date"
							size="sm"
							radius="sm"
							variant="bordered"
							color="primary"
							value={fin}
							onValueChange={setFin}
							isInvalid={!!erreurs.fin}
							errorMessage={erreurs.fin}
							classNames={customInput}
						/>
					</div>
				</Question>
			</div>
			<div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
				<Question titre="Image de la carte" aide="Elle illustre votre carte." tuto="carte-image">
					<div className="flex items-center gap-4">
						{image && <Apercu image={image} onRetirer={() => setImage(null)} />}
						<ZoneImage id="image-carte" libelle="pour choisir l'image" onFichier={setImage} />
					</div>
				</Question>
				<Question titre="Images de fond" aide="Elles défilent en fond de la carte." tuto="carte-fonds">
					<div className="flex flex-col gap-4">
						{fonds.length > 0 && (
							<div className="flex flex-wrap gap-2">
								{fonds.map(f => (
									<Apercu key={f.id} image={f} onRetirer={() => setFonds(fonds.filter(x => x.id !== f.id))} />
								))}
							</div>
						)}
						<ZoneImage id="fond-carte" libelle="pour ajouter un fond" onFichier={f => setFonds([...fonds, f])} />
					</div>
				</Question>
				<Question titre="Quelle couleur pour votre carte ?" tuto="carte-couleur">
					<Select
						popoverProps={popoverAccessible}
						aria-label="Couleur de la carte"
						size="sm"
						radius="sm"
						variant="bordered"
						color="primary"
						placeholder="Couleur par défaut"
						selectedKeys={couleur ? [couleur] : []}
						onSelectionChange={cles => setCouleur((Array.from(cles)[0] as string) ?? '')}
						classNames={customInput}
					>
						{COULEURS.map(c => (
							<SelectItem key={c}>{c}</SelectItem>
						))}
					</Select>
				</Question>
				<Question
					titre="Polices"
					aide="Lato pour le texte, Fraunces pour les titres (les seules proposées pour le moment)."
				>
					<div className="flex flex-wrap gap-4 sm:flex-nowrap">
						<Input
							aria-label="Police du texte"
							size="sm"
							radius="sm"
							variant="bordered"
							value="Lato"
							isReadOnly
							classNames={customInput}
						/>
						<Input
							aria-label="Police des titres"
							size="sm"
							radius="sm"
							variant="bordered"
							value="Fraunces"
							isReadOnly
							classNames={customInput}
						/>
					</div>
				</Question>
				<div className="flex w-full justify-end">
					<button
						type="submit"
						data-tuto="carte-enregistrer"
						disabled={envoi}
						className="w-full rounded-md bg-sky-900 p-2 sm:w-[275px] text-white no-underline hover:bg-sky-700 disabled:opacity-50"
					>
						{creation ? 'Créer la carte' : 'Enregistrer les changements'}
					</button>
				</div>
			</div>
		</form>
	)
}
