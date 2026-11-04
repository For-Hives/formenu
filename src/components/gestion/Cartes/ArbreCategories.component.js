'use client'
/**
 * Lot L7 : arborescence des catégories d'une carte et ordre des catégories et des plats.
 * Chaque niveau s'affiche dans l'ordre de la carte publique ; les flèches échangent un élément avec son
 * voisin (le serveur renumérote 1, 2, 3…). Ajout d'une catégorie (à la racine ou sous une autre),
 * icône de catégorie, suppression confirmée. Les plats se modifient dans l'écran de la carte.
 */
import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Button, Input } from '@nextui-org/react'
import { toast } from 'react-toastify'
import ConfirmationModal from '@/components/gestion/ConfirmationModal.component'
import { PlusIcon } from '@/components/gestion/IconsJSX/PlusIcon'
import { customInput } from '@/lib/gestion/styles/customConfNextui'
import {
	creerCategorie,
	deplacerCategorie,
	deplacerPlat,
	majCategorie,
	supprimerCategorie,
} from '@/lib/gestion/actions'
import { uploadFile } from '@/lib/gestion/services/uploadFile'

function notifier(reponse, succes) {
	if (reponse?.ok) {
		if (succes) toast(succes, { type: 'success', icon: '👌', toastId: 'toast-alert' })
		return true
	}
	toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
		type: 'error',
		icon: '⛔',
		toastId: 'toast-alert',
	})
	return false
}

function Fleches({ libelle, premier, dernier, onMonter, onDescendre }) {
	return (
		<div className="flex gap-1">
			<button
				type="button"
				title={`Monter ${libelle}`}
				aria-label={`Monter ${libelle}`}
				disabled={premier}
				onClick={onMonter}
				className="flex h-[30px] w-[30px] items-center justify-center rounded bg-sky-900 text-white no-underline transition hover:bg-sky-700 disabled:opacity-25"
			>
				<i className="fi fi-rr-angle-small-up icon-button"></i>
			</button>
			<button
				type="button"
				title={`Descendre ${libelle}`}
				aria-label={`Descendre ${libelle}`}
				disabled={dernier}
				onClick={onDescendre}
				className="flex h-[30px] w-[30px] items-center justify-center rounded bg-sky-900 text-white no-underline transition hover:bg-sky-700 disabled:opacity-25"
			>
				<i className="fi fi-rr-angle-small-down icon-button"></i>
			</button>
		</div>
	)
}

function AjoutCategorie({ menuId, parent, ordre, onAjout }) {
	const [nom, setNom] = useState('')
	const [ouvert, setOuvert] = useState(false)
	if (!ouvert) {
		return (
			<button
				type="button"
				onClick={() => setOuvert(true)}
				className="w-fit text-sm text-sky-900 no-underline hover:underline"
			>
				+ {parent ? 'Ajouter une sous-catégorie' : 'Ajouter une catégorie'}
			</button>
		)
	}
	return (
		<form
			className="flex items-center gap-3"
			onSubmit={async event => {
				event.preventDefault()
				if (!nom.trim()) return
				const reponse = await creerCategorie({ name: nom.trim(), menu: menuId, category: parent ?? null, order: ordre })
				if (notifier(reponse, 'Catégorie ajoutée avec succès')) {
					setNom('')
					setOuvert(false)
					onAjout()
				}
			}}
		>
			<Input
				aria-label="Nom de la nouvelle catégorie"
				autoFocus
				size="sm"
				radius="sm"
				variant="bordered"
				color="primary"
				placeholder="Nom de la categorie..."
				value={nom}
				onValueChange={setNom}
				classNames={customInput}
				className="max-w-xs"
			/>
			<Button type="submit" size="sm" color="primary">
				Ajouter
			</Button>
			<Button type="button" size="sm" variant="light" color="primary" onPress={() => setOuvert(false)}>
				Annuler
			</Button>
		</form>
	)
}

function Noeud({ noeud, menuId, rang, total, onChange, onSupprimer }) {
	const envoyerIcone = async event => {
		const fichier = event.target.files?.[0]
		event.target.value = ''
		if (!fichier) return
		const { data, res } = await uploadFile(null, fichier)
		if (!res.ok) return
		if (notifier(await majCategorie(noeud.id, { icon: data[0].id }), 'Icône modifiée avec succès')) onChange()
	}
	const deplacer = async sens => {
		if (notifier(await deplacerCategorie(noeud.id, sens))) onChange()
	}
	return (
		<li className="flex w-full flex-col gap-3">
			<div className="flex w-full items-center justify-between gap-4 rounded-lg bg-white p-4 px-8 shadow-md">
				<div className="flex items-center gap-4">
					<label
						title="Changer l'icône"
						className="relative flex h-[40px] w-[40px] cursor-pointer items-center justify-center overflow-hidden rounded border border-cyan-900/50 bg-gray-50"
					>
						{noeud.icon?.url ? (
							<Image src={noeud.icon.url} alt={noeud.name ?? 'icône'} width={30} height={30} unoptimized />
						) : (
							<i className="fi fi-rr-picture text-gray-500"></i>
						)}
						<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={envoyerIcone} />
					</label>
					<div className="flex flex-col">
						<span className="font-playpen_sans font-bold">{noeud.name}</span>
						<span className="text-xs text-gray-500">
							{noeud.dishes.length} plat{noeud.dishes.length > 1 ? 's' : ''}
							{noeud.categories.length > 0 &&
								` · ${noeud.categories.length} sous-catégorie${noeud.categories.length > 1 ? 's' : ''}`}
						</span>
					</div>
				</div>
				<div className="flex items-center gap-4">
					<Fleches
						libelle={noeud.name}
						premier={rang === 0}
						dernier={rang === total - 1}
						onMonter={() => deplacer('haut')}
						onDescendre={() => deplacer('bas')}
					/>
					<button
						type="button"
						title={`Supprimer ${noeud.name}`}
						onClick={() => onSupprimer(noeud)}
						className="relative flex h-[30px] w-[30px] items-center justify-center no-underline"
					>
						<Image src="/icons/delete.svg" alt="icone delete" width={30} height={30} />
					</button>
				</div>
			</div>
			{noeud.dishes.length > 0 && (
				<ul className="ml-12 flex flex-col gap-2">
					{noeud.dishes.map((plat, i) => (
						<li key={plat.id} className="flex items-center justify-between gap-4 rounded-md bg-gray-50 px-6 py-2">
							<span className={plat.activated ? '' : 'text-gray-500 line-through'}>
								{plat.name}
								{plat.price !== null && <span className="ml-2 text-sm font-light">{plat.price} €</span>}
							</span>
							<Fleches
								libelle={plat.name}
								premier={i === 0}
								dernier={i === noeud.dishes.length - 1}
								onMonter={async () => notifier(await deplacerPlat(plat.id, 'haut')) && onChange()}
								onDescendre={async () => notifier(await deplacerPlat(plat.id, 'bas')) && onChange()}
							/>
						</li>
					))}
				</ul>
			)}
			<ul className="ml-12 flex flex-col gap-3">
				{noeud.categories.map((enfant, i) => (
					<Noeud
						key={enfant.id}
						noeud={enfant}
						menuId={menuId}
						rang={i}
						total={noeud.categories.length}
						onChange={onChange}
						onSupprimer={onSupprimer}
					/>
				))}
				<li>
					<AjoutCategorie menuId={menuId} parent={noeud.id} ordre={noeud.categories.length + 1} onAjout={onChange} />
				</li>
			</ul>
		</li>
	)
}

/**
 * @param {{ menuId: number, arbre: Array<Record<string, any>> }} props
 */
export default function ArbreCategoriesComponent({ menuId, arbre }) {
	const router = useRouter()
	const confirmation = useRef(null)
	const [aSupprimer, setASupprimer] = useState(null)
	const rafraichir = () => router.refresh()

	return (
		<div className="flex w-full flex-col gap-6">
			<div className="flex items-end justify-between">
				<div className="flex flex-col gap-2">
					<h2 className="font-bold">Catégories et plats de la carte</h2>
					<span className="text-sm">
						L&apos;ordre ci-dessous est celui de la carte vue par vos clients. Les plats se modifient dans{' '}
						<Link href={`/admin/cartes/${menuId}`} className="text-sky-900">
							l&apos;écran de la carte
						</Link>
						.
					</span>
				</div>
				<Button
					as={Link}
					href={`/admin/cartes/${menuId}`}
					color="primary"
					endContent={<PlusIcon />}
					className="no-underline"
				>
					Gérer les plats
				</Button>
			</div>
			<ConfirmationModal
				ref={confirmation}
				message={`Supprimer la catégorie « ${aSupprimer?.name ?? ''} » ? Ses plats et sous-catégories sont gardés, sans cette catégorie.`}
				onConfirm={async () => {
					if (notifier(await supprimerCategorie(aSupprimer.id), 'Catégorie supprimée avec succès')) rafraichir()
				}}
			/>
			<ul className="flex w-full flex-col gap-3">
				{arbre.map((noeud, i) => (
					<Noeud
						key={noeud.id}
						noeud={noeud}
						menuId={menuId}
						rang={i}
						total={arbre.length}
						onChange={rafraichir}
						onSupprimer={n => {
							setASupprimer(n)
							confirmation.current?.open()
						}}
					/>
				))}
				<li>
					<AjoutCategorie menuId={menuId} parent={null} ordre={arbre.length + 1} onAjout={rafraichir} />
				</li>
			</ul>
		</div>
	)
}
