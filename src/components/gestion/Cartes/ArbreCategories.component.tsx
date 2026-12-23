'use client'
import {
	type Announcements,
	type CollisionDetection,
	closestCenter,
	DndContext,
	type DragEndEvent,
	DragOverlay,
	type DragStartEvent,
	KeyboardSensor,
	MeasuringStrategy,
	MouseSensor,
	pointerWithin,
	TouchSensor,
	useDroppable,
	useSensor,
	useSensors,
} from '@dnd-kit/core'
import {
	arrayMove,
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button, Chip, Spinner } from '@heroui/react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
	type ChangeEvent,
	createContext,
	Fragment,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from 'react'
import { toast } from 'react-toastify'
import ConfirmationModal, { type CommandesConfirmation } from '@/components/gestion/ConfirmationModal.component'
import ToggleComponent from '@/components/gestion/Toggle/Toggle.component'
import {
	basculerPlat,
	creerCategorieA,
	creerPlatA,
	deplacerCategorie,
	deplacerPlat,
	deplacerSousCategorie,
	majCategorie,
	majPlat as majPlatAction,
	ordonnerCategories,
	ordonnerPlats,
	rangerPlat,
	supprimerCategorie,
	supprimerPlat,
} from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK } from '@/lib/gestion/icones-toast'
import type { NoeudCategorie, PlatDeNoeud } from '@/lib/gestion/serveur/operations'
import { uploadFile } from '@/lib/gestion/services/uploadFile'
import type { MediaStrapi, ReponseAction } from '@/lib/gestion/types'
/**
 * Éditeur de la structure d'une carte : sections → sous-sections → plats, dans l'ordre de la carte publique.
 *
 * - Glisser-déposer (@dnd-kit) à la souris, au doigt (appui long sur la poignée) et au clavier (poignée, Espace,
 *   flèches, Espace ; Échap annule) : sections entre elles, sous-sections dans leur section ou vers une autre,
 *   plats dans leur sous-section, vers une autre, ou depuis les « plats non rangés ».
 * - L'écran change tout de suite (état optimiste) ; le serveur vérifie et enregistre (Server Actions cloisonnées
 *   par restaurant), et en cas d'échec l'écran revient à l'état d'avant. Un seul enregistrement à la fois.
 * - Renommer en place, ajouter une section, une sous-section ou un plat à l'endroit voulu, activer ou désactiver
 *   un plat, supprimer avec confirmation, icône de catégorie.
 */
import { formaterPrix } from '@/lib/prix'
import {
	avecPlats,
	cle,
	conteneurDuPlat,
	deplacerPlatVers,
	deplacerSousVers,
	type Etat,
	type Genre,
	lireCle,
	majCategorie as majCategorieEtat,
	majPlat,
	NON_RANGES,
	nomDe,
	platsDe,
	sectionDe,
} from './editeur/arbre'
import {
	AjoutRapide,
	BoutonAjout,
	BoutonIcone,
	Fleches,
	MenuAjout,
	NomModifiable,
	Poignee,
} from './editeur/Elements.component'

function notifier(reponse: ReponseAction<unknown> | undefined, succes?: string) {
	if (reponse?.ok) {
		if (succes) toast(succes, { type: 'success', icon: ICONE_OK, toastId: 'toast-alert' })
		return true
	}
	toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
		type: 'error',
		icon: ICONE_ERREUR,
		toastId: 'toast-alert',
	})
	return false
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

type Suppression =
	| { genre: 'section'; noeud: NoeudCategorie }
	| { genre: 'sous'; noeud: NoeudCategorie }
	| { genre: 'plat'; plat: PlatDeNoeud }

/**
 * Formulaire d'ajout ouvert : quoi, dans quel parent (null : les sections), devant quel élément (null : à la fin).
 * L'id de l'élément plutôt qu'un numéro de position : un ajout enregistré entre-temps décalerait les numéros, et le
 * formulaire serait remonté ailleurs, vide.
 */
type Insertion = { genre: 'section' | 'sous' | 'plat'; parent: number | null; avant: number | null }

const memeInsertion = (a: Insertion | null, b: Insertion) =>
	!!a && a.genre === b.genre && a.parent === b.parent && a.avant === b.avant

type Editeur = {
	etat: Etat
	menuId: number
	/** genre de l'élément en cours de glisser */
	actif: Genre | null
	/** conteneur d'origine de l'élément glissé (section d'une sous-section, catégorie d'un plat) */
	origine: number | null
	/** un enregistrement est en cours : glisser et flèches attendent */
	enCours: boolean
	replies: Set<number>
	basculerRepli: (id: number) => void
	renommerCategorie: (id: number, nom: string) => Promise<boolean>
	renommerPlat: (id: number, nom: string) => Promise<boolean>
	activerPlat: (id: number, actif: boolean) => Promise<void>
	changerIcone: (id: number, event: ChangeEvent<HTMLInputElement>) => Promise<void>
	ajouterCategorie: (nom: string, parent: number | null, position: number) => Promise<boolean>
	ajouterPlat: (nom: string, prix: number | null, categorie: number, position: number) => Promise<boolean>
	insertion: Insertion | null
	inserer: (i: Insertion | null) => void
	/** Ferme ce formulaire, sauf si un autre a été ouvert entre-temps. */
	fermerInsertion: (i: Insertion | null) => void
	monter: (genre: 'categorie' | 'plat', id: number, sens: 'haut' | 'bas') => Promise<void>
	supprimer: (cible: Suppression) => void
}

const ContexteEditeur = createContext<Editeur | null>(null)
const useEditeur = () => useContext(ContexteEditeur) as Editeur

/**
 * Élément triable : poignée, styles pendant le glisser, droppable seulement pour le même genre.
 * `conteneur` : section (sous-section) ou catégorie (plat) qui le contient. Survolé par un élément venu d'un
 * autre conteneur, il porte un trait : l'élément sera déposé à sa place (lui et les suivants descendent).
 */
function useTriable(genre: Genre, id: number, conteneur: number | null, desactiveDepot = false) {
	const { actif, enCours, origine } = useEditeur()
	const triable = useSortable({
		id: cle[genre](id),
		data: { genre },
		disabled: { draggable: enCours, droppable: desactiveDepot || (actif !== null && actif !== genre) },
	})
	const style = {
		transform: CSS.Translate.toString(triable.transform),
		transition: triable.transition,
	}
	const depotIci = triable.isOver && !triable.isDragging && actif === genre && origine !== conteneur
	return { ...triable, style, depotIci }
}

const TRAIT_DEPOT = 'shadow-[0_-4px_0_0_#0369a1]'

/** Zone de dépôt d'un conteneur vide ou replié. */
function ZoneDepot({
	id,
	genre,
	active,
	children,
	className = '',
}: {
	id: string
	genre: Genre
	active: boolean
	children: ReactNode
	className?: string
}) {
	const { actif } = useEditeur()
	const { setNodeRef, isOver } = useDroppable({ id, data: { genre }, disabled: !active || actif !== genre })
	return (
		<div
			ref={setNodeRef}
			className={`${className} ${actif === genre && active ? 'rounded-lg outline-dashed outline-2 outline-sky-300' : ''} ${
				isOver ? 'bg-sky-100 outline-sky-600' : ''
			}`}
		>
			{children}
		</div>
	)
}

function Icone({ noeud }: { noeud: NoeudCategorie }) {
	const { changerIcone } = useEditeur()
	return (
		<label
			title="Changer l'icône"
			data-tuto="editeur-icone"
			className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-sky-900/20 bg-gray-50 transition hover:border-sky-700"
		>
			{noeud.icon?.url ? (
				<Image src={noeud.icon.url} alt="" width={26} height={26} unoptimized />
			) : (
				<i aria-hidden="true" className="fi fi-rr-picture flex text-gray-500"></i>
			)}
			<span className="sr-only">Changer l&apos;icône de « {noeud.name} »</span>
			<input
				type="file"
				accept="image/png,image/jpeg,image/webp"
				className="sr-only"
				onChange={e => changerIcone(noeud.id, e)}
			/>
		</label>
	)
}

/** Formulaire d'ajout, affiché à l'endroit demandé (`ou`) d'une liste. */
function FormulaireInsertion({ ou, position }: { ou: Insertion; position: number }) {
	const ed = useEditeur()
	if (!memeInsertion(ed.insertion, ou)) return null
	const textes = {
		section: { libelle: 'Nom de la nouvelle section', placeholder: 'Nom de la section (ex. Desserts)' },
		sous: { libelle: 'Nom de la nouvelle sous-section', placeholder: 'Nom de la sous-section (ex. Entrées froides)' },
		plat: { libelle: 'Nom du nouveau plat', placeholder: 'Nom du plat (ex. Tartare de saumon)' },
	}[ou.genre]
	return (
		<li className="list-none" data-insertion={ou.genre}>
			{ou.avant !== null && (
				<span className="mb-1 block px-1 text-xs font-medium text-sky-800">
					Nouvel élément inséré ici (position {position + 1})
				</span>
			)}
			<AjoutRapide
				libelle={textes.libelle}
				placeholder={textes.placeholder}
				avecPrix={ou.genre === 'plat'}
				onFermer={() => ed.inserer(null)}
				onAjouter={async (nom, prix) => {
					const envoyee = ed.insertion
					const ok =
						ou.genre === 'plat'
							? await ed.ajouterPlat(nom, prix, ou.parent as number, position)
							: await ed.ajouterCategorie(nom, ou.parent, position)
					if (ok) ed.fermerInsertion(envoyee)
					return ok
				}}
			/>
		</li>
	)
}

/** Choix « au-dessus / en dessous » d'une ligne. */
function choixInsertion(
	ed: Editeur,
	genre: Insertion['genre'],
	parent: number | null,
	id: number,
	suivant: number | null,
	mot: string
) {
	return [
		{ cle: 'avant', texte: `Ajouter ${mot} au-dessus`, action: () => ed.inserer({ genre, parent, avant: id }) },
		{
			cle: 'apres',
			texte: `Ajouter ${mot} en dessous`,
			action: () => ed.inserer({ genre, parent, avant: suivant }),
		},
	]
}

// ━━ Plats ━━

function LignePlat({
	plat,
	index,
	total,
	suivant = null,
	horsCarte = false,
	categorie = null,
}: {
	plat: PlatDeNoeud
	index: number
	total: number
	/** id de l'élément d'après dans la liste (null : dernier) */
	suivant?: number | null
	horsCarte?: boolean
	categorie?: number | null
}) {
	const ed = useEditeur()
	const { setNodeRef, attributes, listeners, style, isDragging, depotIci } = useTriable(
		'plat',
		plat.id,
		horsCarte ? NON_RANGES : categorie,
		horsCarte
	)
	const nom = plat.name ?? 'Sans nom'
	return (
		<li
			ref={setNodeRef}
			style={style}
			data-tuto={horsCarte ? 'editeur-plat-non-range' : 'editeur-plat'}
			className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border bg-white py-1 pl-1 pr-2 transition ${
				isDragging ? 'border-dashed border-sky-400 opacity-40' : 'border-gray-200 hover:border-sky-200'
			} ${depotIci ? TRAIT_DEPOT : ''}`}
		>
			<Poignee
				libelle={`le plat « ${nom} »`}
				attributes={attributes}
				listeners={listeners}
				tuto="editeur-poignee-plat"
			/>
			<div className="flex min-w-36 flex-1 items-center gap-2">
				<NomModifiable
					nom={nom}
					quoi="le plat"
					className={`text-sm ${plat.activated ? '' : 'text-gray-500'}`}
					onRenommer={n => ed.renommerPlat(plat.id, n)}
				/>
				{!plat.activated && (
					<Chip size="sm" variant="flat" className="h-5 shrink-0 text-[11px]">
						hors ligne
					</Chip>
				)}
				{plat.accompagnement && (
					<Chip size="sm" variant="flat" color="warning" className="h-5 shrink-0 text-[11px]">
						accompagnement
					</Chip>
				)}
				{plat.option && (
					<Chip size="sm" variant="flat" color="secondary" className="h-5 shrink-0 text-[11px]">
						option
					</Chip>
				)}
			</div>
			<div className="ml-auto flex items-center gap-1">
				{plat.price !== null && (
					<span className="mr-2 whitespace-nowrap text-sm font-medium tabular-nums">{formaterPrix(plat.price)}</span>
				)}
				{!horsCarte && (
					<>
						<span data-tuto="editeur-plat-interrupteur" className="flex">
							<ToggleComponent
								collection="dishes"
								id={plat.id}
								activated={plat.activated}
								onUpdate={async (id, coche) => ed.activerPlat(id as number, coche)}
								label={`Activer le plat ${nom}`}
							/>
						</span>
						<Fleches
							libelle={nom}
							premier={index === 0}
							dernier={index === total - 1}
							desactive={ed.enCours}
							onMonter={() => ed.monter('plat', plat.id, 'haut')}
							onDescendre={() => ed.monter('plat', plat.id, 'bas')}
						/>
						{categorie !== null && (
							<MenuAjout
								libelle={`Ajouter un plat à côté de ${nom}`}
								choix={choixInsertion(ed, 'plat', categorie, plat.id, suivant, 'un plat')}
							/>
						)}
					</>
				)}
				<BoutonIcone
					icone="fi-rr-trash"
					libelle={`Supprimer le plat ${nom}`}
					danger
					onClick={() => ed.supprimer({ genre: 'plat', plat })}
				/>
			</div>
		</li>
	)
}

/** Liste des plats d'une catégorie, triable, avec sa zone de dépôt et l'ajout d'un plat (où l'on veut). */
function ListePlats({ categorie, plats, vide }: { categorie: number; plats: PlatDeNoeud[]; vide?: string }) {
	const ed = useEditeur()
	const fin: Insertion = { genre: 'plat', parent: categorie, avant: null }
	return (
		<div className="flex flex-col gap-2">
			<SortableContext items={plats.map(p => cle.plat(p.id))} strategy={verticalListSortingStrategy}>
				{/* Zone pendant le glisser d'un plat venu d'ailleurs : déposé entre deux plats ou sous le dernier, il va à la
				    fin. Pas sur sa propre liste : là, la place la plus proche l'emporte. */}
				<ZoneDepot
					id={cle.zonePlats(categorie)}
					genre="plat"
					active={plats.length === 0 || (ed.actif === 'plat' && ed.origine !== categorie)}
				>
					{plats.length > 0 ? (
						<ul className="flex flex-col gap-1">
							{plats.map((p, i) => (
								<Fragment key={p.id}>
									<FormulaireInsertion ou={{ genre: 'plat', parent: categorie, avant: p.id }} position={i} />
									<LignePlat plat={p} index={i} total={plats.length} suivant={plats[i + 1]?.id} categorie={categorie} />
								</Fragment>
							))}
						</ul>
					) : (
						<p className="rounded-lg border border-dashed border-gray-300 px-3 py-3 text-center text-xs text-gray-500">
							{vide ?? 'Aucun plat ici. Glissez un plat dans ce cadre, ou ajoutez-en un.'}
						</p>
					)}
				</ZoneDepot>
			</SortableContext>
			{memeInsertion(ed.insertion, fin) ? (
				<ul>
					<FormulaireInsertion ou={fin} position={plats.length} />
				</ul>
			) : (
				<BoutonAjout onClick={() => ed.inserer(fin)} tuto="editeur-ajout-plat">
					Ajouter un plat
				</BoutonAjout>
			)}
		</div>
	)
}

// ━━ Sous-sections ━━

function CarteSousSection({
	noeud,
	index,
	total,
	suivant = null,
	section,
}: {
	noeud: NoeudCategorie
	index: number
	total: number
	suivant?: number | null
	section: number
}) {
	const ed = useEditeur()
	const { setNodeRef, attributes, listeners, style, isDragging, depotIci } = useTriable('sous', noeud.id, section)
	const replie = ed.replies.has(noeud.id) || ed.actif === 'sous'
	const nom = noeud.name ?? 'Sans nom'
	return (
		<li
			ref={setNodeRef}
			style={style}
			data-tuto="editeur-sous-section"
			className={`rounded-lg border transition ${
				isDragging ? 'border-dashed border-sky-400 bg-sky-50 opacity-40' : 'border-sky-900/10 bg-sky-50/60'
			} ${depotIci ? TRAIT_DEPOT : ''}`}
		>
			<ZoneDepot id={cle.zonePlats(noeud.id)} genre="plat" active={replie}>
				<div className="flex flex-wrap items-center gap-2 p-2">
					<Poignee
						libelle={`la sous-section « ${nom} »`}
						attributes={attributes}
						listeners={listeners}
						tuto="editeur-poignee-sous-section"
					/>
					<BoutonIcone
						icone={replie ? 'fi-rr-angle-small-right' : 'fi-rr-angle-small-down'}
						libelle={replie ? `Déplier ${nom}` : `Replier ${nom}`}
						onClick={() => ed.basculerRepli(noeud.id)}
					/>
					<Icone noeud={noeud} />
					<div className="flex min-w-32 flex-1 flex-col">
						<NomModifiable
							nom={nom}
							quoi="la sous-section"
							className="font-playpen_sans font-bold"
							onRenommer={n => ed.renommerCategorie(noeud.id, n)}
						/>
						<span className="px-1 text-xs text-gray-500">{pluriel(noeud.dishes.length, 'plat')}</span>
					</div>
					<div className="ml-auto flex items-center">
						<Fleches
							libelle={nom}
							premier={index === 0}
							dernier={index === total - 1}
							desactive={ed.enCours}
							onMonter={() => ed.monter('categorie', noeud.id, 'haut')}
							onDescendre={() => ed.monter('categorie', noeud.id, 'bas')}
						/>
						<MenuAjout
							libelle={`Ajouter une sous-section à côté de ${nom}`}
							choix={choixInsertion(ed, 'sous', section, noeud.id, suivant, 'une sous-section')}
						/>
						<BoutonIcone
							icone="fi-rr-trash"
							libelle={`Supprimer la sous-section ${nom}`}
							danger
							onClick={() => ed.supprimer({ genre: 'sous', noeud })}
						/>
					</div>
				</div>
			</ZoneDepot>
			{!replie && (
				<div className="px-2 pb-2 sm:pl-12">
					<ListePlats categorie={noeud.id} plats={noeud.dishes} />
					{noeud.categories.length > 0 && (
						<p className="mt-2 text-xs text-amber-700">
							Sous-catégories plus profondes ({noeud.categories.map(c => c.name).join(', ')}) : la carte publique ne les
							affiche pas.
						</p>
					)}
				</div>
			)}
		</li>
	)
}

// ━━ Sections ━━

function CarteSection({
	noeud,
	index,
	total,
	suivant = null,
}: {
	noeud: NoeudCategorie
	index: number
	total: number
	suivant?: number | null
}) {
	const ed = useEditeur()
	const { setNodeRef, attributes, listeners, style, isDragging } = useTriable('section', noeud.id, null)
	const sansSous = noeud.categories.length === 0
	const finSous: Insertion = { genre: 'sous', parent: noeud.id, avant: null }
	const replie = ed.replies.has(noeud.id) || ed.actif === 'section'
	const nom = noeud.name ?? 'Sans nom'
	const nbPlats = noeud.dishes.length + noeud.categories.reduce((n, c) => n + c.dishes.length, 0)
	return (
		<li
			ref={setNodeRef}
			style={style}
			data-section={noeud.id}
			data-tuto="editeur-section"
			className={`rounded-xl border-l-4 bg-white shadow-md transition ${
				isDragging ? 'border-dashed border-sky-400 opacity-40' : 'border-sky-900'
			}`}
		>
			{/* En-tête : zone de dépôt d'une sous-section glissée (elle va à la fin de cette section). */}
			<ZoneDepot
				id={cle.zoneSous(noeud.id)}
				genre="sous"
				// Pas sur sa propre section : un dépôt un peu trop haut sur l'en-tête la remettrait à la fin, au lieu de
				// la place la plus proche (première) que donne la détection par défaut.
				active={replie || noeud.categories.length === 0 || (ed.actif === 'sous' && ed.origine !== noeud.id)}
			>
				<div className="flex flex-wrap items-center gap-2 p-3">
					<Poignee
						libelle={`la section « ${nom} »`}
						attributes={attributes}
						listeners={listeners}
						tuto="editeur-poignee-section"
					/>
					<BoutonIcone
						icone={replie ? 'fi-rr-angle-small-right' : 'fi-rr-angle-small-down'}
						libelle={replie ? `Déplier ${nom}` : `Replier ${nom}`}
						onClick={() => ed.basculerRepli(noeud.id)}
					/>
					<Icone noeud={noeud} />
					<div className="flex min-w-32 flex-1 flex-col">
						<NomModifiable
							nom={nom}
							quoi="la section"
							tuto="editeur-renommer"
							className="font-playpen_sans text-lg font-bold"
							onRenommer={n => ed.renommerCategorie(noeud.id, n)}
						/>
						<span className="px-1 text-xs text-gray-500">
							{pluriel(noeud.categories.length, 'sous-section')} · {pluriel(nbPlats, 'plat')}
						</span>
					</div>
					<div className="ml-auto flex items-center">
						<Fleches
							libelle={nom}
							premier={index === 0}
							dernier={index === total - 1}
							desactive={ed.enCours}
							onMonter={() => ed.monter('categorie', noeud.id, 'haut')}
							onDescendre={() => ed.monter('categorie', noeud.id, 'bas')}
							tuto="editeur-fleches"
						/>
						<MenuAjout
							tuto="editeur-menu-ajout"
							libelle={`Ajouter une section à côté de ${nom}`}
							choix={choixInsertion(ed, 'section', null, noeud.id, suivant, 'une section')}
						/>
						<BoutonIcone
							icone="fi-rr-trash"
							libelle={`Supprimer la section ${nom}`}
							tuto="editeur-supprimer"
							danger
							onClick={() => ed.supprimer({ genre: 'section', noeud })}
						/>
					</div>
				</div>
			</ZoneDepot>
			{!replie && (
				<div className="flex flex-col gap-3 px-3 pb-3 sm:pl-12">
					{sansSous ? (
						// Section sans sous-section : la carte publique affiche ses plats directement.
						<ListePlats
							categorie={noeud.id}
							plats={noeud.dishes}
							vide="Aucun plat ici. Ajoutez vos plats directement dans cette section, ou créez des sous-sections (ex. « Entrées froides », « Vins rouges »)."
						/>
					) : (
						noeud.dishes.length > 0 && (
							<div className="flex flex-col gap-1">
								<p className="text-xs text-amber-700">
									Plats rangés directement dans la section : comme elle a des sous-sections, la carte publique ne les
									affiche pas. Glissez-les dans une sous-section.
								</p>
								<ListePlats categorie={noeud.id} plats={noeud.dishes} />
							</div>
						)
					)}
					{!sansSous && (
						<SortableContext items={noeud.categories.map(c => cle.sous(c.id))} strategy={verticalListSortingStrategy}>
							<ul className="flex flex-col gap-2">
								{noeud.categories.map((c, i) => (
									<Fragment key={c.id}>
										<FormulaireInsertion ou={{ genre: 'sous', parent: noeud.id, avant: c.id }} position={i} />
										<CarteSousSection
											noeud={c}
											index={i}
											total={noeud.categories.length}
											suivant={noeud.categories[i + 1]?.id}
											section={noeud.id}
										/>
									</Fragment>
								))}
							</ul>
						</SortableContext>
					)}
					{memeInsertion(ed.insertion, finSous) ? (
						<ul>
							<FormulaireInsertion ou={finSous} position={noeud.categories.length} />
						</ul>
					) : (
						<BoutonAjout onClick={() => ed.inserer(finSous)} tuto="editeur-ajout-sous-section">
							Ajouter une sous-section
						</BoutonAjout>
					)}
				</div>
			)}
		</li>
	)
}

/** Aperçu de l'élément glissé, sous le pointeur. */
function Apercu({ id }: { id: string }) {
	const { etat } = useEditeur()
	const k = lireCle(id)
	const libelle = nomDe(etat, id).replace(/^.*« /, '').replace(/ »$/, '')
	const sousTitre = k?.genre === 'plat' ? 'Plat' : k?.genre === 'section' ? 'Section' : 'Sous-section'
	return (
		<div className="flex cursor-grabbing items-center gap-3 rounded-lg border border-sky-700 bg-white px-3 py-2 shadow-2xl ring-4 ring-sky-100">
			<i aria-hidden="true" className="fi fi-rr-grip-dots-vertical flex text-lg text-sky-900"></i>
			<div className="flex flex-col">
				<span className="text-[10px] uppercase tracking-wide text-sky-700">{sousTitre}</span>
				<span className="font-playpen_sans font-bold">{libelle}</span>
			</div>
		</div>
	)
}

const SUGGESTIONS = ['Entrées', 'Plats', 'Desserts', 'Boissons']

export default function ArbreCategoriesComponent({
	menuId,
	arbre,
	nonRanges = [],
}: {
	menuId: number
	arbre: NoeudCategorie[]
	nonRanges?: PlatDeNoeud[]
}) {
	const router = useRouter()
	const confirmation = useRef<CommandesConfirmation>(null)
	const [etat, setEtat] = useState<Etat>({ sections: arbre, nonRanges })
	const [actifId, setActifId] = useState<string | null>(null)
	const [enCours, setEnCours] = useState(false)
	const [statut, setStatut] = useState<'enregistre' | 'erreur' | null>(null)
	const [replies, setReplies] = useState<Set<number>>(new Set())
	const [aSupprimer, setASupprimer] = useState<Suppression | null>(null)
	const [insertion, setInsertion] = useState<Insertion | null>(null)
	const [voirNonRanges, setVoirNonRanges] = useState(false)
	const avantGlisser = useRef<Etat | null>(null)
	const etatRef = useRef(etat)
	etatRef.current = etat

	// Après un enregistrement (router.refresh), le serveur fait foi, sauf pendant un glisser.
	useEffect(() => {
		if (avantGlisser.current === null) setEtat({ sections: arbre, nonRanges })
	}, [arbre, nonRanges])

	const actif = actifId ? (lireCle(actifId)?.genre as Genre) : null

	/** Enregistre (un seul à la fois) ; en cas d'échec, l'écran revient à `retour`. */
	const occupe = useRef(false)
	const enregistrer = async (appel: () => Promise<ReponseAction<unknown>>, retour: Etat | null, succes?: string) => {
		// Un seul enregistrement à la fois : le suivant attendrait une page déjà périmée.
		if (occupe.current) {
			if (retour) setEtat(retour)
			toast('Un enregistrement est en cours, réessayez dans un instant.', { type: 'info', toastId: 'toast-alert' })
			return false
		}
		occupe.current = true
		setEnCours(true)
		setStatut(null)
		let reponse: ReponseAction<unknown> | undefined
		try {
			reponse = await appel()
		} catch {
			reponse = undefined
		}
		occupe.current = false
		setEnCours(false)
		if (!notifier(reponse, succes)) {
			if (retour) setEtat(retour)
			setStatut('erreur')
			if (reponse && !reponse.ok && reponse.statut === 409) router.refresh()
			return false
		}
		setStatut('enregistre')
		router.refresh()
		return true
	}

	const sensors = useSensors(
		useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
		useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
	)

	/** Seuls les éléments (et zones) du même genre que l'élément glissé comptent ; un élément l'emporte sur une zone. */
	const collisions: CollisionDetection = args => {
		const genre = args.active.data.current?.genre
		const memes = args.droppableContainers.filter(d => d.data.current?.genre === genre)
		const a = { ...args, droppableContainers: memes }
		const sous = pointerWithin(a)
		if (sous.length) {
			const elements = sous.filter(c => !String(c.id).startsWith('z'))
			return elements.length ? elements : sous
		}
		return closestCenter(a)
	}

	/** Conteneur visé par `over` pour un plat (catégorie) ou une sous-section (section), lu dans l'état `e`. */
	const conteneurVise = (e: Etat, genre: Genre, overId: string | number): number | null => {
		const k = lireCle(overId)
		if (!k) return null
		if (genre === 'plat') {
			if (k.genre === 'plat') return conteneurDuPlat(e, k.id)
			if (k.genre === 'zonePlats') return k.id
		}
		if (genre === 'sous') {
			if (k.genre === 'sous') return sectionDe(e, k.id)
			if (k.genre === 'zoneSous') return k.id
		}
		return null
	}

	const [origine, setOrigine] = useState<number | null>(null)

	const onDragStart = ({ active }: DragStartEvent) => {
		const e = etatRef.current
		avantGlisser.current = e
		const k = lireCle(active.id)
		setOrigine(k?.genre === 'sous' ? sectionDe(e, k.id) : k?.genre === 'plat' ? conteneurDuPlat(e, k.id) : null)
		setActifId(String(active.id))
		setStatut(null)
	}

	// Pas de changement de conteneur pendant le glisser : déplacer la sous-section (ou le plat) à chaque survol
	// change la mise en page, la collision bascule et la boucle repart (« Maximum update depth exceeded »). Le
	// conteneur visé est marqué (trait, zone surlignée) et tout se décide au dépôt, d'après l'état d'avant.
	const terminer = () => {
		setActifId(null)
		setOrigine(null)
		avantGlisser.current = null
	}

	const onDragCancel = () => {
		if (avantGlisser.current) setEtat(avantGlisser.current)
		terminer()
	}

	const onDragEnd = async ({ active, over }: DragEndEvent) => {
		const avant = avantGlisser.current
		const k = lireCle(active.id)
		terminer()
		if (!avant || !k || !over) return
		const ko = lireCle(over.id)

		if (k.genre === 'section') {
			const de = avant.sections.findIndex(s => s.id === k.id)
			const vers = ko?.genre === 'section' ? avant.sections.findIndex(s => s.id === ko.id) : -1
			if (de < 0 || vers < 0 || de === vers) return
			const e = { ...avant, sections: arrayMove(avant.sections, de, vers) }
			setEtat(e)
			const ids = e.sections.map(s => s.id)
			const depart = avant.sections.map(s => s.id)
			await enregistrer(() => ordonnerCategories(menuId, null, ids, depart), avant)
			return
		}

		if (k.genre === 'sous') {
			const source = sectionDe(avant, k.id)
			const dest = conteneurVise(avant, 'sous', over.id)
			if (source === null || dest === null) return
			const cible = avant.sections.find(s => s.id === dest)
			const liste = cible?.categories ?? []
			if (dest === source) {
				const de = liste.findIndex(c => c.id === k.id)
				// Sur l'en-tête de sa propre section : à la fin.
				const vers = ko?.genre === 'sous' ? liste.findIndex(c => c.id === ko.id) : liste.length - 1
				if (de < 0 || vers < 0 || de === vers) return
				const finale = arrayMove(liste, de, vers)
				setEtat({ ...avant, sections: avant.sections.map(s => (s.id === dest ? { ...s, categories: finale } : s)) })
				const ids = finale.map(c => c.id)
				await enregistrer(
					() =>
						ordonnerCategories(
							menuId,
							dest,
							ids,
							liste.map(c => c.id)
						),
					avant
				)
				return
			}
			// Autre section : à la place de la sous-section survolée, sinon à la fin.
			const trouve = ko?.genre === 'sous' ? liste.findIndex(c => c.id === ko.id) : -1
			const index = trouve < 0 ? liste.length : trouve
			setEtat(deplacerSousVers(avant, k.id, dest, index))
			const ok = await enregistrer(() => deplacerSousCategorie(menuId, k.id, dest, index), avant)
			if (ok && cible && liste.length === 0 && cible.dishes.length > 0) {
				toast(
					`« ${cible.name ?? 'La section'} » a maintenant une sous-section : ${
						cible.dishes.length === 1
							? 'son plat rangé directement n’apparaît plus sur la carte publique. Glissez-le'
							: `ses ${cible.dishes.length} plats rangés directement n’apparaissent plus sur la carte publique. Glissez-les`
					} dans une sous-section.`,
					{ type: 'warning', toastId: 'plats-directs-masques', autoClose: 10_000 }
				)
			}
			return
		}

		if (k.genre === 'plat') {
			const source = conteneurDuPlat(avant, k.id)
			const dest = conteneurVise(avant, 'plat', over.id)
			if (source === null || dest === null || dest === NON_RANGES) return
			const liste = platsDe(avant, dest)
			if (dest === source) {
				const de = liste.findIndex(p => p.id === k.id)
				// Sur la zone de sa propre liste (sous le dernier plat) : à la fin.
				const vers = ko?.genre === 'plat' ? liste.findIndex(p => p.id === ko.id) : liste.length - 1
				if (de < 0 || vers < 0 || de === vers) return
				const finale = arrayMove(liste, de, vers)
				setEtat(avecPlats(avant, dest, finale))
				await enregistrer(
					() =>
						ordonnerPlats(
							menuId,
							dest,
							finale.map(p => p.id),
							liste.map(p => p.id)
						),
					avant
				)
				return
			}
			// Autre catégorie : à la place du plat survolé, sinon à la fin.
			const trouve = ko?.genre === 'plat' ? liste.findIndex(p => p.id === ko.id) : -1
			const index = trouve < 0 ? liste.length : trouve
			setEtat(deplacerPlatVers(avant, k.id, dest, index))
			await enregistrer(() => rangerPlat(menuId, k.id, dest, index), avant)
		}
	}

	const annonces: Announcements = {
		onDragStart: ({ active }) =>
			`${nomDe(etatRef.current, active.id)} est saisi. Flèches pour le déplacer, Espace pour le déposer, Échap pour annuler.`,
		onDragOver: ({ active, over }) =>
			over
				? `${nomDe(etatRef.current, active.id)} est au niveau de ${nomDe(etatRef.current, over.id)}.`
				: `${nomDe(etatRef.current, active.id)} n'est au-dessus d'aucune place.`,
		onDragEnd: ({ active, over }) =>
			over
				? `${nomDe(etatRef.current, active.id)} est déposé à la place de ${nomDe(etatRef.current, over.id)}.`
				: `${nomDe(etatRef.current, active.id)} est relâché.`,
		onDragCancel: ({ active }) => `Déplacement annulé : ${nomDe(etatRef.current, active.id)} reprend sa place.`,
	}

	const editeur: Editeur = {
		etat,
		menuId,
		actif,
		origine,
		enCours,
		replies,
		basculerRepli: id =>
			setReplies(r => {
				const n = new Set(r)
				if (n.has(id)) n.delete(id)
				else n.add(id)
				return n
			}),
		renommerCategorie: async (id, nom) => {
			const avant = etatRef.current
			setEtat(majCategorieEtat(avant, id, c => ({ ...c, name: nom })))
			return enregistrer(() => majCategorie(id, { name: nom }), avant, 'Nom enregistré')
		},
		renommerPlat: async (id, nom) => {
			const avant = etatRef.current
			setEtat(majPlat(avant, id, { name: nom }))
			return enregistrer(() => majPlatAction(id, { name: nom }), avant, 'Nom enregistré')
		},
		activerPlat: async (id, coche) => {
			const avant = etatRef.current
			setEtat(majPlat(avant, id, { activated: coche }))
			const ok = await enregistrer(
				() => basculerPlat(id, coche),
				avant,
				coche ? 'Plat en ligne sur la carte' : 'Plat retiré de la carte'
			)
			// L'interrupteur revient à son état réel si l'enregistrement échoue.
			if (!ok) throw new Error('échec')
		},
		changerIcone: async (id, event) => {
			const fichier = event.target.files?.[0]
			event.target.value = ''
			if (!fichier) return
			const { data, res } = await uploadFile(null, fichier)
			if (!res.ok) return
			await enregistrer(() => majCategorie(id, { icon: (data as MediaStrapi[])[0].id }), null, 'Icône modifiée')
		},
		ajouterCategorie: async (nom, parent, position) =>
			enregistrer(
				() => creerCategorieA(menuId, parent, nom, position),
				null,
				parent ? 'Sous-section ajoutée' : 'Section ajoutée'
			),
		ajouterPlat: async (nom, prix, categorie, position) =>
			enregistrer(
				() => creerPlatA(menuId, categorie, { name: nom, price: prix }, position),
				null,
				'Plat ajouté, hors ligne : activez-le quand il est prêt'
			),
		insertion,
		inserer: setInsertion,
		fermerInsertion: envoyee => setInsertion(i => (i === envoyee ? null : i)),
		monter: async (genre, id, sens) => {
			await enregistrer(() => (genre === 'plat' ? deplacerPlat(id, sens) : deplacerCategorie(id, sens)), null)
		},
		supprimer: cible => {
			setASupprimer(cible)
			confirmation.current?.open()
		},
	}

	const messageSuppression = (() => {
		if (!aSupprimer) return ''
		if (aSupprimer.genre === 'plat')
			return `Supprimer définitivement le plat « ${aSupprimer.plat.name} » ? Cette action est irréversible.`
		const n = aSupprimer.noeud
		if (aSupprimer.genre === 'sous')
			return `Supprimer la sous-section « ${n.name} » ? Ses plats ne sont pas supprimés : ils passent dans « Plats non rangés ».`
		return `Supprimer la section « ${n.name} » ? ${
			n.categories.length ? 'Ses sous-sections deviennent des sections, avec leurs plats. ' : ''
		}Aucun plat n'est supprimé.`
	})()

	const finSections: Insertion = { genre: 'section', parent: null, avant: null }
	const toutesReplies = etat.sections.length > 0 && etat.sections.every(s => replies.has(s.id))

	return (
		<ContexteEditeur.Provider value={editeur}>
			<section aria-labelledby="titre-structure" data-tuto="editeur" className="flex w-full min-w-0 flex-col gap-4">
				<div className="flex flex-wrap items-end justify-between gap-4" data-tuto="editeur-entete">
					<div className="flex min-w-0 flex-col gap-1">
						<h2 id="titre-structure" className="font-bold">
							Sections et plats de la carte
						</h2>
						<p className="text-sm">
							L&apos;ordre ci-dessous est celui que voient vos clients. Glissez la poignée{' '}
							<i aria-hidden="true" className="fi fi-rr-grip-dots-vertical inline-flex align-middle"></i> pour
							réordonner, cliquez sur un nom pour le renommer.
						</p>
					</div>
					<div className="flex items-center gap-3">
						<span aria-live="polite" data-tuto="editeur-statut" className="flex items-center gap-2 text-sm">
							{enCours && (
								<>
									<Spinner size="sm" /> Enregistrement…
								</>
							)}
							{!enCours && statut === 'enregistre' && (
								<span className="flex items-center gap-1 text-green-700">
									<i aria-hidden="true" className="fi fi-rr-check flex"></i> Enregistré
								</span>
							)}
							{!enCours && statut === 'erreur' && <span className="text-red-600">Non enregistré</span>}
						</span>
						{etat.sections.length > 0 && (
							<Button
								size="sm"
								variant="bordered"
								color="primary"
								className="no-underline!"
								onPress={() => setReplies(toutesReplies ? new Set() : new Set(etat.sections.map(s => s.id)))}
							>
								{toutesReplies ? 'Tout déplier' : 'Tout replier'}
							</Button>
						)}
					</div>
				</div>

				<ConfirmationModal
					ref={confirmation}
					message={messageSuppression}
					onConfirm={async () => {
						const cible = aSupprimer
						if (!cible) return
						await enregistrer(
							() => (cible.genre === 'plat' ? supprimerPlat(cible.plat.id) : supprimerCategorie(cible.noeud.id)),
							null,
							cible.genre === 'plat'
								? 'Plat supprimé'
								: cible.genre === 'sous'
									? 'Sous-section supprimée'
									: 'Section supprimée'
						)
					}}
				/>

				<DndContext
					id="editeur-carte"
					sensors={sensors}
					collisionDetection={collisions}
					measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
					onDragStart={onDragStart}
					onDragEnd={onDragEnd}
					onDragCancel={onDragCancel}
					accessibility={{
						announcements: annonces,
						screenReaderInstructions: {
							draggable:
								'Pour déplacer cet élément : Espace ou Entrée pour le saisir, flèches pour le déplacer, Espace ou Entrée pour le déposer, Échap pour annuler.',
						},
					}}
				>
					{etat.sections.length === 0 ? (
						<div
							data-tuto="editeur-vide"
							className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-sky-900/20 bg-white px-6 py-10 text-center"
						>
							<i aria-hidden="true" className="fi fi-rr-list flex text-4xl text-sky-900/50"></i>
							<div className="flex flex-col gap-1">
								<h3 className="font-playpen_sans text-lg font-bold">Votre carte est vide</h3>
								<p className="max-w-md text-sm text-gray-600">
									Commencez par les grandes sections (Entrées, Plats…), ajoutez-y des sous-sections, puis vos plats.
								</p>
							</div>
							<div className="flex flex-wrap justify-center gap-2">
								{SUGGESTIONS.map(s => (
									<Button
										key={s}
										size="sm"
										variant="flat"
										color="primary"
										className="no-underline!"
										isDisabled={enCours}
										onPress={() => editeur.ajouterCategorie(s, null, etat.sections.length)}
									>
										+ {s}
									</Button>
								))}
							</div>
						</div>
					) : (
						<SortableContext items={etat.sections.map(s => cle.section(s.id))} strategy={verticalListSortingStrategy}>
							<ul className="flex flex-col gap-4">
								{etat.sections.map((s, i) => (
									<Fragment key={s.id}>
										<FormulaireInsertion ou={{ genre: 'section', parent: null, avant: s.id }} position={i} />
										<CarteSection noeud={s} index={i} total={etat.sections.length} suivant={etat.sections[i + 1]?.id} />
									</Fragment>
								))}
							</ul>
						</SortableContext>
					)}

					{memeInsertion(insertion, finSections) ? (
						<ul>
							<FormulaireInsertion ou={finSections} position={etat.sections.length} />
						</ul>
					) : (
						<Button
							color="primary"
							variant="bordered"
							data-tuto="editeur-ajout-section"
							className="w-full border-dashed no-underline! sm:w-fit"
							startContent={<i aria-hidden="true" className="fi fi-rr-plus flex text-xs"></i>}
							onPress={() => setInsertion(finSections)}
						>
							Ajouter une section
						</Button>
					)}

					{etat.nonRanges.length > 0 && (
						<div data-tuto="editeur-non-ranges" className="rounded-xl border border-gray-200 bg-white/80 p-3">
							<button
								type="button"
								onClick={() => setVoirNonRanges(v => !v)}
								aria-expanded={voirNonRanges}
								className="flex w-full flex-wrap items-center gap-2 text-left no-underline"
							>
								<i
									aria-hidden="true"
									className={`fi ${voirNonRanges ? 'fi-rr-angle-small-down' : 'fi-rr-angle-small-right'} flex`}
								></i>
								<i aria-hidden="true" className="fi fi-rr-box-open flex text-sky-900/60"></i>
								<span className="font-medium">Plats non rangés</span>
								<Chip size="sm" variant="flat">
									{etat.nonRanges.length}
								</Chip>
								<span className="text-xs text-gray-500 sm:ml-auto">
									Absents de la carte : glissez-les dans une section ou une sous-section
								</span>
							</button>
							{voirNonRanges && (
								<SortableContext items={etat.nonRanges.map(p => cle.plat(p.id))} strategy={verticalListSortingStrategy}>
									<ul className="mt-3 flex flex-col gap-1">
										{etat.nonRanges.map((p, i) => (
											<LignePlat key={p.id} plat={p} index={i} total={etat.nonRanges.length} horsCarte />
										))}
									</ul>
								</SortableContext>
							)}
						</div>
					)}

					<DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
						{actifId ? <Apercu id={actifId} /> : null}
					</DragOverlay>
				</DndContext>

				<p className="text-xs text-gray-500">
					Au clavier : Tab jusqu&apos;à une poignée, Espace pour saisir, flèches pour déplacer, Espace pour déposer
					(Échap annule). La fiche complète d&apos;un plat (description, allergènes, photo) se modifie dans{' '}
					<Link href={`/admin/cartes/${menuId}`} className="text-sky-900">
						la liste des plats de la carte
					</Link>
					.
				</p>
			</section>
		</ContexteEditeur.Provider>
	)
}
