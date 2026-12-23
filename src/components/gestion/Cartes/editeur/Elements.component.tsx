'use client'
/** Petits éléments de l'éditeur de carte : boutons d'icône, poignée, nom modifiable en place, ajout rapide. */
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { Button, Input, Spinner } from '@heroui/react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'

export function BoutonIcone({
	icone,
	libelle,
	onClick,
	desactive,
	danger,
	className = '',
	tuto,
}: {
	icone: string
	libelle: string
	onClick: () => void
	desactive?: boolean
	danger?: boolean
	className?: string
	/** Repère du tutoriel (data-tuto). */
	tuto?: string
}) {
	// aria-disabled plutôt que disabled : un bouton désactivé perd le focus clavier (après « Monter », le premier
	// élément voit son bouton « Monter » se désactiver ; le focus resterait sinon sur <body>).
	return (
		<button
			type="button"
			title={libelle}
			aria-label={libelle}
			data-tuto={tuto}
			aria-disabled={desactive || undefined}
			onClick={() => {
				if (!desactive) onClick()
			}}
			className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md no-underline transition focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700 aria-disabled:cursor-not-allowed aria-disabled:opacity-25 ${
				danger ? 'text-red-600 hover:bg-red-50' : 'text-sky-900 hover:bg-sky-100'
			} ${className}`}
		>
			<i aria-hidden="true" className={`fi ${icone} flex text-base`}></i>
		</button>
	)
}

/** Poignée du glisser-déposer (souris, tactile, et clavier : Espace, flèches, Espace). */
export function Poignee({
	libelle,
	attributes,
	listeners,
	tuto,
}: {
	libelle: string
	attributes: DraggableAttributes
	listeners: DraggableSyntheticListeners
	tuto?: string
}) {
	// Pas d'attribut disabled pendant un enregistrement (le focus clavier serait perdu) : useSortable bloque le
	// glisser et pose aria-disabled.
	return (
		<button
			type="button"
			{...attributes}
			{...listeners}
			data-tuto={tuto}
			aria-label={`Déplacer ${libelle}`}
			title="Glisser pour déplacer (ou Espace puis flèches au clavier)"
			className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-sky-900/60 no-underline transition hover:bg-sky-100 hover:text-sky-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700 active:cursor-grabbing aria-disabled:cursor-wait aria-disabled:opacity-40"
		>
			<i aria-hidden="true" className="fi fi-rr-grip-dots-vertical flex text-lg"></i>
		</button>
	)
}

/** Monter / descendre (en plus du glisser-déposer). */
export function Fleches({
	libelle,
	premier,
	dernier,
	desactive,
	onMonter,
	onDescendre,
	tuto,
}: {
	libelle: string
	premier: boolean
	dernier: boolean
	desactive?: boolean
	onMonter: () => void
	onDescendre: () => void
	tuto?: string
}) {
	return (
		<div className="flex" data-tuto={tuto}>
			<BoutonIcone
				icone="fi-rr-angle-small-up"
				libelle={`Monter ${libelle}`}
				desactive={premier || desactive}
				onClick={onMonter}
			/>
			<BoutonIcone
				icone="fi-rr-angle-small-down"
				libelle={`Descendre ${libelle}`}
				desactive={dernier || desactive}
				onClick={onDescendre}
			/>
		</div>
	)
}

/** Nom affiché ; un clic (ou Entrée) le rend modifiable : Entrée enregistre, Échap annule. */
export function NomModifiable({
	nom,
	quoi,
	className = '',
	onRenommer,
	tuto,
}: {
	nom: string
	quoi: string
	className?: string
	onRenommer: (nom: string) => Promise<boolean>
	tuto?: string
}) {
	const [edition, setEdition] = useState(false)
	const [valeur, setValeur] = useState(nom)
	const [envoi, setEnvoi] = useState(false)
	const champ = useRef<HTMLInputElement>(null)
	useEffect(() => {
		if (!edition) setValeur(nom)
	}, [nom, edition])
	useEffect(() => {
		if (edition) champ.current?.select()
	}, [edition])

	const valider = async () => {
		const propre = valeur.trim()
		if (!propre || propre === nom) {
			setEdition(false)
			setValeur(nom)
			return
		}
		setEnvoi(true)
		const ok = await onRenommer(propre)
		setEnvoi(false)
		if (ok) setEdition(false)
	}

	if (!edition) {
		return (
			<button
				type="button"
				onClick={() => setEdition(true)}
				data-tuto={tuto}
				title={`Renommer ${quoi}`}
				aria-label={`Renommer ${quoi} « ${nom} »`}
				className={`group/nom flex min-w-0 items-center gap-2 rounded-md px-1 text-left no-underline hover:bg-sky-50 ${className}`}
			>
				<span className="truncate">{nom}</span>
				<i
					aria-hidden="true"
					className="fi fi-rr-pencil flex text-xs text-sky-900/40 opacity-0 transition group-hover/nom:opacity-100 group-focus-visible/nom:opacity-100"
				></i>
			</button>
		)
	}
	return (
		<span className="flex min-w-0 flex-1 items-center gap-2">
			<input
				ref={champ}
				aria-label={`Nouveau nom pour ${quoi}`}
				value={valeur}
				maxLength={300}
				disabled={envoi}
				onChange={e => setValeur(e.target.value)}
				onBlur={valider}
				onKeyDown={e => {
					if (e.key === 'Enter') {
						e.preventDefault()
						void valider()
					}
					if (e.key === 'Escape') {
						setValeur(nom)
						setEdition(false)
					}
				}}
				className="w-full min-w-0 rounded-md border border-sky-700 bg-white px-2 py-1 text-sm outline-hidden ring-2 ring-sky-100"
			/>
			{envoi && <Spinner size="sm" />}
		</span>
	)
}

/** Formulaire d'ajout en une ligne (nom, et prix pour un plat). */
export function AjoutRapide({
	libelle,
	placeholder,
	avecPrix,
	onAjouter,
	onFermer,
}: {
	libelle: string
	placeholder: string
	avecPrix?: boolean
	onAjouter: (nom: string, prix: number | null) => Promise<boolean>
	onFermer: () => void
}) {
	const [nom, setNom] = useState('')
	const [prix, setPrix] = useState('')
	const [envoi, setEnvoi] = useState(false)
	const [erreur, setErreur] = useState<string | null>(null)
	const champ = useRef<HTMLInputElement>(null)
	// Ouvert depuis le menu « + » : le menu rend le focus à son bouton en se fermant, après le montage du champ.
	// On le reprend une fois le menu fermé, pour taper le nom tout de suite.
	useEffect(() => {
		const t = setTimeout(() => {
			const actif = document.activeElement
			const rendu = actif === document.body || actif?.getAttribute('aria-haspopup') !== null
			if (champ.current && rendu && !champ.current.value) champ.current.focus()
		}, 350)
		return () => clearTimeout(t)
	}, [])
	const envoyer = async (event: FormEvent) => {
		event.preventDefault()
		if (!nom.trim()) {
			setErreur('Donnez un nom.')
			return
		}
		const valeurPrix = prix.trim() === '' ? null : Number(prix.replace(',', '.'))
		if (valeurPrix !== null && (!Number.isFinite(valeurPrix) || valeurPrix < 0)) {
			setErreur('Prix invalide.')
			return
		}
		setEnvoi(true)
		const ok = await onAjouter(nom.trim(), valeurPrix)
		setEnvoi(false)
		if (ok) {
			setNom('')
			setPrix('')
			setErreur(null)
		}
	}
	return (
		<form
			onSubmit={envoyer}
			onKeyDown={e => e.key === 'Escape' && onFermer()}
			className="flex w-full flex-wrap items-start gap-2 rounded-lg border border-dashed border-sky-900/30 bg-white p-2"
		>
			<Input
				ref={champ}
				aria-label={libelle}
				autoFocus
				size="sm"
				radius="sm"
				variant="bordered"
				color="primary"
				placeholder={placeholder}
				value={nom}
				isReadOnly={envoi}
				onValueChange={v => {
					setNom(v)
					setErreur(null)
				}}
				isInvalid={!!erreur}
				errorMessage={erreur}
				className="min-w-40 flex-1"
			/>
			{avecPrix && (
				<Input
					aria-label="Prix du nouveau plat"
					size="sm"
					radius="sm"
					variant="bordered"
					color="primary"
					placeholder="Prix"
					inputMode="decimal"
					value={prix}
					isReadOnly={envoi}
					onValueChange={setPrix}
					endContent={<span className="text-sm">€</span>}
					className="w-28"
				/>
			)}
			<Button type="submit" size="sm" color="primary" isLoading={envoi} className="h-8 no-underline!">
				Ajouter
			</Button>
			<Button type="button" size="sm" variant="light" color="primary" onPress={onFermer} className="h-8 no-underline!">
				Annuler
			</Button>
		</form>
	)
}

/** Bouton texte discret « + Ajouter … ». */
export function BoutonAjout({ children, onClick, tuto }: { children: ReactNode; onClick: () => void; tuto?: string }) {
	return (
		<button
			type="button"
			onClick={onClick}
			data-tuto={tuto}
			className="flex w-fit items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-sky-900 no-underline transition hover:bg-sky-100"
		>
			<i aria-hidden="true" className="fi fi-rr-plus flex text-xs"></i>
			{children}
		</button>
	)
}

/** Bouton « + » d'une ligne : petit menu d'ajout au-dessus ou en dessous (souris, tactile et clavier). */
export function MenuAjout({
	libelle,
	choix,
	tuto,
}: {
	libelle: string
	choix: Array<{ cle: string; texte: string; action: () => void }>
	tuto?: string
}) {
	const [ouvert, setOuvert] = useState(false)
	const racine = useRef<HTMLDivElement>(null)
	const bouton = useRef<HTMLButtonElement>(null)
	useEffect(() => {
		if (!ouvert) return
		const dehors = (e: PointerEvent) => {
			if (!racine.current?.contains(e.target as Node)) setOuvert(false)
		}
		document.addEventListener('pointerdown', dehors)
		return () => document.removeEventListener('pointerdown', dehors)
	}, [ouvert])
	return (
		<div
			ref={racine}
			data-tuto={tuto}
			className="relative"
			onKeyDown={e => {
				if (e.key === 'Escape' && ouvert) {
					e.stopPropagation()
					setOuvert(false)
					bouton.current?.focus()
				}
			}}
			onBlur={e => {
				if (!racine.current?.contains(e.relatedTarget as Node | null)) setOuvert(false)
			}}
		>
			<button
				ref={bouton}
				type="button"
				title={libelle}
				aria-label={libelle}
				aria-expanded={ouvert}
				onClick={() => setOuvert(o => !o)}
				className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sky-900 no-underline transition hover:bg-sky-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700 ${
					ouvert ? 'bg-sky-100' : ''
				}`}
			>
				<i aria-hidden="true" className="fi fi-rr-plus flex text-base"></i>
			</button>
			{ouvert && (
				<ul
					aria-label={libelle}
					className="absolute right-0 top-full z-40 mt-1 flex w-max flex-col rounded-lg border border-sky-900/10 bg-white p-1 shadow-lg"
				>
					{choix.map(c => (
						<li key={c.cle}>
							<button
								type="button"
								onClick={() => {
									setOuvert(false)
									c.action()
								}}
								className="flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-sky-950 no-underline transition hover:bg-sky-50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700"
							>
								<i
									aria-hidden="true"
									className={`fi ${c.cle === 'avant' ? 'fi-rr-arrow-small-up' : 'fi-rr-arrow-small-down'} flex`}
								></i>
								{c.texte}
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}
