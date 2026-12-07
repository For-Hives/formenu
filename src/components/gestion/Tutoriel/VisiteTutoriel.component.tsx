'use client'
/**
 * Visite guidée du tutoriel de l'admin : calque qui assombrit l'écran sauf l'élément expliqué (projecteur), bulle
 * posée à côté, navigation d'une page à l'autre de l'admin. Contenu : src/lib/gestion/tutoriel/chapitres.ts.
 *
 * Écrit ici plutôt qu'avec une bibliothèque (driver.js…) : la visite doit suivre la navigation de Next (attendre
 * qu'une page et son élément existent, reprendre après un rechargement), viser des éléments par `data-tuto`, et
 * rester dans le thème de l'admin.
 *
 * La visite ne modifie jamais de données : elle ne clique que sur des onglets (`ouvrir`), et les étapes « à
 * faire » attendent le clic de l'utilisateur (« Suivant » reste possible).
 */
import { usePathname, useRouter } from 'next/navigation'
import {
	type KeyboardEvent as KeyboardEventReact,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'react-toastify'
import { useStore } from 'zustand'
import { carteDuTutoriel } from '@/lib/gestion/actions'
import { chapitres } from '@/lib/gestion/tutoriel/chapitres'
import { carteDuChemin, cheminDeLEtape, demandeUneCarte, surLaPage } from '@/lib/gestion/tutoriel/chemins'
import {
	allerAEtape,
	chargerTutoriel,
	fermerVisite,
	lancerChapitre,
	chapitre as lireChapitre,
	marquerAtteinte,
	retenirCarte,
	storeTutoriel,
	terminerChapitre,
	type Visite as VisiteEnCours,
} from '@/lib/gestion/tutoriel/store'
import type { Etape } from '@/lib/gestion/tutoriel/types'

/** Délai au-delà duquel une cible absente est montrée au centre (la page est rendue, l'élément n'y est pas). */
const ATTENTE_CIBLE = 1500
/** Délai maximal (page lente à charger, compilation en développement). */
const ATTENTE_MAX = 15000
const MARGE = 16
const ECART = 14
const RETRAIT_TROU = 6
/** Hauteur de la barre du haut sur téléphone (sticky) : l'élément ne doit pas finir dessous. */
const BARRE_HAUT = 64

const SANS_CARTE = {
	titre: 'Il vous faut d’abord une carte',
	texte: 'Cette partie se fait sur une carte, et vous n’en avez pas encore. Créez-en une, puis revenez.',
}
/** Durée pendant laquelle la page affichée après la fermeture de la visite rend le focus au contenu. */
const RENDRE_FOCUS = 10_000

type Mode = 'attente' | 'trouvee' | 'repli' | 'centre'
type Rect = { top: number; left: number; width: number; height: number }

/** Premier élément `data-tuto` visible (la barre latérale cachée sur téléphone ne compte pas). */
function elementVisible(cle: string | undefined): HTMLElement | null {
	if (!cle) return null
	for (const el of document.querySelectorAll<HTMLElement>(`[data-tuto="${CSS.escape(cle)}"]`)) {
		if (el.closest('[hidden], [inert], [aria-hidden="true"]')) continue
		const r = el.getBoundingClientRect()
		if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el
	}
	return null
}

const mouvementReduit = () =>
	typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Amène l'élément à l'écran s'il n'y est pas entièrement (sous la barre du haut sur téléphone), y compris à
 * l'intérieur d'un tableau qui défile de côté (colonne « Actions » à 390 px : le calque empêche de la faire
 * défiler soi-même).
 */
function amenerALEcran(el: HTMLElement) {
	const r = el.getBoundingClientRect()
	const haut = window.innerWidth < 1024 ? BARRE_HAUT : MARGE
	const visibleX = r.left >= 0 && r.right <= window.innerWidth
	if (visibleX && r.top >= haut && r.bottom <= window.innerHeight - MARGE) return
	const grand = r.height > window.innerHeight * 0.5
	const behavior = mouvementReduit() ? 'auto' : 'smooth'
	if (!grand) {
		el.scrollIntoView({ block: 'center', inline: 'nearest', behavior })
		return
	}
	// Grand élément : son haut juste sous la barre, en un seul défilement (un scrollBy aussitôt après un
	// scrollIntoView fluide l'annulait : l'élément, la bulle et ses boutons restaient sous l'écran).
	if (!visibleX) el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
	window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - haut - 8, behavior })
}

/** Étape `index` du chapitre, ou la suivante (sens +1 / -1) qui ne demande pas de carte quand il n'y en a pas. */
function etapeAccessible(etapes: Etape[], index: number, sens: 1 | -1, sansCarte: boolean): number | null {
	for (let i = index; i >= 0 && i < etapes.length; i += sens) {
		if (!(sansCarte && demandeUneCarte(etapes[i].page))) return i
	}
	return null
}

export default function VisiteTutorielComponent({ compte }: { compte: string }) {
	useEffect(() => {
		chargerTutoriel(compte)
	}, [compte])
	const visite = useStore(storeTutoriel, e => (e.compte === compte ? e.visite : null))
	const fermeeA = useStore(storeTutoriel, e => e.fermeeA)
	// Visite fermée, souvent sur une autre page que celle où elle a commencé : l'élément qui avait le focus
	// n'existe plus. Le focus revient au contenu de la page (#contenu) au lieu de retomber sur <body>.
	useEffect(() => {
		if (visite || fermeeA === null || Date.now() - fermeeA > RENDRE_FOCUS) return
		const minuteur = window.setTimeout(() => {
			const actif = document.activeElement
			if (!actif || actif === document.body || !actif.isConnected) {
				document.getElementById('contenu')?.focus({ preventScroll: true })
			}
		}, 60)
		return () => window.clearTimeout(minuteur)
	}, [visite, fermeeA])
	if (!visite) return null
	return <Visite visite={visite} />
}

function Visite({ visite }: { visite: VisiteEnCours }) {
	const router = useRouter()
	const chemin = usePathname()
	const ch = lireChapitre(visite.chapitre)
	const etape = ch?.etapes[visite.etape]
	const cleEtape = `${visite.chapitre}:${visite.etape}`
	const indexChapitre = chapitres.findIndex(c => c.id === visite.chapitre)

	const [mode, setMode] = useState<Mode>('attente')
	const [element, setElement] = useState<HTMLElement | null>(null)
	const [rect, setRect] = useState<Rect | null>(null)
	const [tailleBulle, setTailleBulle] = useState<{ largeur: number; hauteur: number } | null>(null)
	const majTailleBulle = useCallback(
		(t: { largeur: number; hauteur: number }) =>
			setTailleBulle(avant => (avant && avant.largeur === t.largeur && avant.hauteur === t.hauteur ? avant : t)),
		[]
	)
	const pousse = useRef<string | null>(null)
	const focusAvant = useRef<Element | null>(null)

	// Carte de la visite : celle de la page, sinon la première du restaurant (Server Action), sinon aucune.
	const carteDeLaPage = carteDuChemin(chemin)
	const demandeCarte = !!etape && demandeUneCarte(etape.page)
	// Étape sur une carte, ou dont le texte change sans carte : il faut savoir si le restaurant en a une.
	const chercheCarte = demandeCarte || !!etape?.siPasDeCarte
	const pasDeCarte = carteDeLaPage === null && visite.carte === null
	const carteInconnue = carteDeLaPage === null && visite.carte === undefined
	const sansCarte = demandeCarte && pasDeCarte
	useEffect(() => {
		if (!chercheCarte || carteDeLaPage !== null || visite.carte !== undefined) return
		let annule = false
		carteDuTutoriel()
			.then(r => {
				if (!annule) retenirCarte(r?.ok ? r.data : null)
			})
			.catch(() => {
				if (!annule) retenirCarte(null)
			})
		return () => {
			annule = true
		}
	}, [chercheCarte, carteDeLaPage, visite.carte])

	// Focus d'avant la visite, rendu à la fermeture.
	useEffect(() => {
		focusAvant.current = document.activeElement
		return () => {
			const el = focusAvant.current
			if (el instanceof HTMLElement && el !== document.body && el.isConnected) el.focus({ preventScroll: true })
		}
	}, [])

	// Aller sur la page de l'étape, puis y chercher l'élément.
	useEffect(() => {
		if (!etape) return
		setElement(null)
		setRect(null)
		setMode('attente')
		if (sansCarte) {
			setMode('centre')
			return
		}
		if (etape.siPasDeCarte && carteInconnue) return // le texte dépend de la carte, en cours de recherche
		const cible = cheminDeLEtape(etape.page, chemin, visite.carte)
		if (cible === null) return // carte en cours de recherche
		if (!surLaPage(etape.page, chemin)) {
			// La page de l'étape était atteinte et le chemin a changé sans la visite (bouton Retour, adresse tapée,
			// lien suivi) : l'utilisateur est parti ailleurs. On ne le ramène pas de force, la visite s'arrête.
			const enCours = storeTutoriel.getState().visite
			// Visite déjà fermée ou passée à une autre étape (effet rejoué) : surtout ne pas naviguer.
			if (!enCours || `${enCours.chapitre}:${enCours.etape}` !== cleEtape) return
			if (enCours.atteinte) {
				fermerVisite()
				toast('Visite du tutoriel arrêtée. Reprenez-la depuis « Tutoriel ».', {
					type: 'info',
					toastId: 'tutoriel-quitte',
					autoClose: 5000,
				})
				return
			}
			const cle = `${cleEtape}|${cible}`
			if (pousse.current !== cle) {
				pousse.current = cle
				router.push(cible)
			}
			// Page qui n'arrive pas (carte supprimée entre-temps…) : la bulle s'affiche quand même, au centre.
			const delai = window.setTimeout(() => setMode('centre'), ATTENTE_MAX)
			return () => window.clearTimeout(delai)
		}
		marquerAtteinte()
		if (!etape.cible) {
			setMode('centre')
			return
		}
		const debut = Date.now()
		let ouvert = false
		const chercher = () => {
			const el = elementVisible(etape.cible)
			if (el) {
				setElement(el)
				setMode('trouvee')
				return true
			}
			// Onglet à ouvrir pour montrer la cible (jamais un bouton qui enregistre).
			if (etape.ouvrir && !ouvert) {
				const onglet = elementVisible(etape.ouvrir)
				if (onglet) {
					ouvert = true
					onglet.click()
					return false
				}
			}
			const ecoule = Date.now() - debut
			const repli = ecoule > 300 ? elementVisible(etape.cibleRepli) : null
			if (repli) {
				setElement(repli)
				setMode('repli')
				return true
			}
			// La page est rendue (un repère du tutoriel y est) mais pas l'élément : liste vide, pas de restaurant…
			const pageRendue = !!document.querySelector('#contenu [data-tuto]')
			if ((pageRendue && ecoule > ATTENTE_CIBLE) || ecoule > ATTENTE_MAX) {
				setMode('centre')
				return true
			}
			return false
		}
		if (chercher()) return
		const minuteur = window.setInterval(() => {
			if (chercher()) window.clearInterval(minuteur)
		}, 150)
		return () => window.clearInterval(minuteur)
	}, [etape, cleEtape, chemin, visite.carte, sansCarte, carteInconnue, router])

	// L'élément trouvé est amené à l'écran, puis suivi (défilement, redimensionnement, contenu qui bouge).
	useEffect(() => {
		if (!element) return
		amenerALEcran(element)
		const mesurer = () => {
			if (!element.isConnected) {
				setElement(null)
				setMode('attente')
				return
			}
			const r = element.getBoundingClientRect()
			setRect(avant =>
				avant &&
				Math.abs(avant.top - r.top) < 0.5 &&
				Math.abs(avant.left - r.left) < 0.5 &&
				Math.abs(avant.width - r.width) < 0.5 &&
				Math.abs(avant.height - r.height) < 0.5
					? avant
					: { top: r.top, left: r.left, width: r.width, height: r.height }
			)
		}
		mesurer()
		window.addEventListener('scroll', mesurer, true)
		window.addEventListener('resize', mesurer)
		const minuteur = window.setInterval(mesurer, 200)
		return () => {
			window.removeEventListener('scroll', mesurer, true)
			window.removeEventListener('resize', mesurer)
			window.clearInterval(minuteur)
		}
	}, [element])

	const etapes = ch?.etapes ?? []
	const sansCarteConnue = pasDeCarte
	// Sans carte, les étapes sur une carte sont sautées : le chapitre reste à faire.
	const complet = !(sansCarteConnue && etapes.some(e => demandeUneCarte(e.page)))

	const terminer = useCallback(() => {
		const titre = ch?.titre
		const suivant = terminerChapitre({ marquer: complet })
		const { termines } = storeTutoriel.getState()
		if (titre) {
			toast(
				complet
					? `« ${titre} » terminé (${termines.length}/${chapitres.length}).`
					: `« ${titre} » : à reprendre avec une carte.`,
				{ type: complet ? 'success' : 'info', toastId: `tutoriel-${visite.chapitre}`, autoClose: 4000 }
			)
		}
		if (!suivant) router.push('/admin/tutoriel')
	}, [ch?.titre, visite.chapitre, router, complet])

	const suivant = useCallback(() => {
		const i = etapeAccessible(etapes, visite.etape + 1, 1, sansCarteConnue)
		if (i === null) terminer()
		else allerAEtape(i)
	}, [etapes, visite.etape, sansCarteConnue, terminer])

	const precedent = useCallback(() => {
		const i = etapeAccessible(etapes, visite.etape - 1, -1, sansCarteConnue)
		if (i !== null) allerAEtape(i)
	}, [etapes, visite.etape, sansCarteConnue])

	// Étape à faire soi-même : un clic sur la cible fait avancer (le clic suit son cours normalement).
	useEffect(() => {
		if (!etape?.aFaire || mode !== 'trouvee' || !element) return
		const auClic = (e: MouseEvent) => {
			if (e.target instanceof Node && element.contains(e.target)) window.setTimeout(suivant, 0)
		}
		document.addEventListener('click', auClic, true)
		return () => document.removeEventListener('click', auClic, true)
	}, [etape?.aFaire, mode, element, suivant])

	if (!ch || !etape) return null

	const interactive = !!etape.aFaire && mode === 'trouvee'
	const blocSansCarte = mode === 'centre' && sansCarte
	const variante = pasDeCarte ? etape.siPasDeCarte : undefined
	const titre = blocSansCarte ? SANS_CARTE.titre : (variante?.titre ?? etape.titre)
	const texte = blocSansCarte
		? SANS_CARTE.texte
		: variante
			? variante.texte
			: mode === 'repli'
				? (etape.texteRepli ?? etape.texte)
				: mode === 'centre' && etape.cible
					? (etape.sansCible ?? etape.texte)
					: etape.texte
	const premier = etapeAccessible(etapes, visite.etape - 1, -1, sansCarteConnue) === null
	const dernier = etapeAccessible(etapes, visite.etape + 1, 1, sansCarteConnue) === null
	const libelleSuivant = !dernier
		? 'Suivant'
		: !complet
			? visite.parcours
				? 'Continuer'
				: 'Fermer'
			: visite.parcours
				? 'Chapitre terminé'
				: 'Terminer le chapitre'
	// Restaurant sans carte : la bulle propose de commencer par là (sauf dans le chapitre qui la crée).
	const proposerCarte = pasDeCarte && visite.chapitre !== 'creer-carte' && (blocSansCarte || !!variante)
	const trouBrut = (mode === 'trouvee' || mode === 'repli') && rect ? rectTrou(rect) : null
	const trou = trouBrut && tailleBulle ? ajusterTrou(trouBrut, tailleBulle.largeur, tailleBulle.hauteur) : trouBrut

	return createPortal(
		<>
			<Calque trou={trou} interactif={interactive} attente={mode === 'attente'} />
			<Bulle
				key={cleEtape}
				cle={cleEtape}
				mode={mode}
				trou={trou}
				chapitreTitre={ch.titre}
				chapitreIcone={ch.icone}
				numeroChapitre={indexChapitre + 1}
				etapeIndex={visite.etape}
				nbEtapes={etapes.length}
				aReprendre={blocSansCarte}
				titre={mode === 'attente' ? 'Un instant…' : titre}
				texte={mode === 'attente' ? 'Ouverture de la page.' : texte}
				aFaire={interactive ? etape.aFaire : undefined}
				premier={premier}
				dernier={dernier}
				libelleSuivant={libelleSuivant}
				onPrecedent={precedent}
				onSuivant={suivant}
				onFermer={fermerVisite}
				onCreerCarte={proposerCarte && mode !== 'attente' ? () => lancerChapitre('creer-carte') : undefined}
				onTaille={majTailleBulle}
			/>
		</>,
		document.body
	)
}

/** Zone éclairée : l'élément, un peu élargi, sans jamais sortir de l'écran. */
function rectTrou(r: Rect): Rect {
	const top = Math.max(r.top - RETRAIT_TROU, 4)
	const left = Math.max(r.left - RETRAIT_TROU, 4)
	const bas = Math.min(r.top + r.height + RETRAIT_TROU, window.innerHeight - 4)
	const droite = Math.min(r.left + r.width + RETRAIT_TROU, window.innerWidth - 4)
	return { top, left, width: Math.max(droite - left, 0), height: Math.max(bas - top, 0) }
}

/**
 * Calque : assombrit tout sauf le trou. Il bloque les clics (rien ne se passe en dehors de la bulle), sauf sur
 * l'élément d'une étape « à faire », laissé cliquable.
 */
function Calque({ trou, interactif, attente }: { trou: Rect | null; interactif: boolean; attente: boolean }) {
	if (!trou) {
		return (
			<div
				aria-hidden="true"
				className={`fixed inset-0 z-60 bg-sky-950/60 ${attente ? 'cursor-wait' : ''}`}
				data-tuto-calque=""
			/>
		)
	}
	const bloqueurs = interactif
		? [
				{ top: 0, left: 0, width: '100vw', height: trou.top },
				{ top: trou.top + trou.height, left: 0, width: '100vw', height: `calc(100vh - ${trou.top + trou.height}px)` },
				{ top: trou.top, left: 0, width: trou.left, height: trou.height },
				{
					top: trou.top,
					left: trou.left + trou.width,
					width: `calc(100vw - ${trou.left + trou.width}px)`,
					height: trou.height,
				},
			]
		: [{ top: 0, left: 0, width: '100vw', height: '100vh' }]
	return (
		<div aria-hidden="true" data-tuto-calque="">
			<div
				className="pointer-events-none fixed z-60 rounded-xl"
				style={{
					top: trou.top,
					left: trou.left,
					width: trou.width,
					height: trou.height,
					// Liseré clair (visible aussi sur la barre latérale foncée), puis tout le reste assombri.
					boxShadow: '0 0 0 3px #7dd3fc, 0 0 0 200vmax rgba(8, 47, 73, 0.6)',
				}}
			/>
			{bloqueurs.map((b, i) => (
				<div key={i} className="fixed z-60" style={b} />
			))}
		</div>
	)
}

type Position = {
	top: number
	left: number
	fleche: 'haut' | 'bas' | 'gauche' | 'droite' | null
	flecheX: number
	flecheY: number
}

/** Place la bulle sous l'élément, sinon au-dessus, sinon à côté (grand écran), sinon en bas de l'écran. */
function placer(trou: Rect | null, largeur: number, hauteur: number): Position {
	const vw = window.innerWidth
	const vh = window.innerHeight
	const haut = vw < 1024 ? BARRE_HAUT - 8 : MARGE
	const centreX = (vw - largeur) / 2
	if (!trou) return { top: Math.max(MARGE, (vh - hauteur) / 2), left: centreX, fleche: null, flecheX: 0, flecheY: 0 }
	const borneX = (x: number) => Math.min(Math.max(x, MARGE), vw - largeur - MARGE)
	const borneY = (y: number) => Math.min(Math.max(y, haut), vh - hauteur - MARGE)
	const milieuX = trou.left + trou.width / 2
	const dessous = vh - (trou.top + trou.height) - ECART - MARGE
	const dessus = trou.top - ECART - haut
	if (dessous >= hauteur) {
		const left = borneX(milieuX - largeur / 2)
		return { top: trou.top + trou.height + ECART, left, fleche: 'haut', flecheX: milieuX - left, flecheY: 0 }
	}
	if (dessus >= hauteur) {
		const left = borneX(milieuX - largeur / 2)
		return { top: trou.top - ECART - hauteur, left, fleche: 'bas', flecheX: milieuX - left, flecheY: 0 }
	}
	const milieuY = trou.top + trou.height / 2
	if (vw - (trou.left + trou.width) - ECART - MARGE >= largeur) {
		const top = borneY(milieuY - hauteur / 2)
		return { top, left: trou.left + trou.width + ECART, fleche: 'gauche', flecheX: 0, flecheY: milieuY - top }
	}
	if (trou.left - ECART - MARGE >= largeur) {
		const top = borneY(milieuY - hauteur / 2)
		return { top, left: trou.left - ECART - largeur, fleche: 'droite', flecheX: 0, flecheY: milieuY - top }
	}
	// Élément plus grand que la place libre (voir ajusterTrou) : la bulle se pose en haut ou en bas de l'écran,
	// du côté où elle cache le moins de l'élément.
	const enBas = vh - hauteur - MARGE
	const recouvre = (y: number) => Math.max(0, Math.min(y + hauteur, trou.top + trou.height) - Math.max(y, trou.top))
	const top = recouvre(haut) < recouvre(enBas) ? haut : enBas
	return { top, left: centreX, fleche: null, flecheX: 0, flecheY: 0 }
}

/**
 * Grand élément (tableau, formulaire) qui ne laisse la place à la bulle ni dessous, ni dessus, ni à côté : le
 * projecteur n'en éclaire que le haut, et la bulle se pose juste dessous, sans rien cacher de ce qui est éclairé.
 */
function ajusterTrou(trou: Rect, largeur: number, hauteur: number): Rect {
	const vw = window.innerWidth
	const vh = window.innerHeight
	const haut = vw < 1024 ? BARRE_HAUT - 8 : MARGE
	const place =
		vh - (trou.top + trou.height) - ECART - MARGE >= hauteur ||
		trou.top - ECART - haut >= hauteur ||
		vw - (trou.left + trou.width) - ECART - MARGE >= largeur ||
		trou.left - ECART - MARGE >= largeur
	if (place) return trou
	const reste = vh - MARGE - hauteur - ECART - trou.top
	return reste >= 64 ? { ...trou, height: reste } : trou
}

function Bulle(props: {
	cle: string
	mode: Mode
	trou: Rect | null
	chapitreTitre: string
	chapitreIcone: string
	numeroChapitre: number
	etapeIndex: number
	nbEtapes: number
	/** Passage sauté faute de carte : pas de compteur d'étapes, « À reprendre » à la place. */
	aReprendre: boolean
	titre: string
	texte: string
	aFaire?: string
	premier: boolean
	dernier: boolean
	libelleSuivant: string
	onPrecedent: () => void
	onSuivant: () => void
	onFermer: () => void
	onCreerCarte?: () => void
	onTaille: (taille: { largeur: number; hauteur: number }) => void
}) {
	const { mode, trou, onPrecedent, onSuivant, onFermer, onTaille } = props
	const id = useId()
	const bulle = useRef<HTMLDivElement>(null)
	const boutonSuivant = useRef<HTMLButtonElement>(null)
	const [position, setPosition] = useState<Position | null>(null)
	const largeur = typeof window === 'undefined' ? 360 : Math.min(380, window.innerWidth - 2 * MARGE)

	// Position calculée avec la vraie hauteur de la bulle, à chaque mouvement de l'élément.
	useLayoutEffect(() => {
		const el = bulle.current
		if (!el) return
		const calculer = () => {
			onTaille({ largeur: el.offsetWidth, hauteur: el.offsetHeight })
			setPosition(placer(mode === 'trouvee' || mode === 'repli' ? trou : null, el.offsetWidth, el.offsetHeight))
		}
		calculer()
		window.addEventListener('resize', calculer)
		return () => window.removeEventListener('resize', calculer)
	}, [mode, trou, onTaille, props.texte, props.aFaire])

	// Focus dans la bulle à chaque étape affichée, une fois posée (une bulle encore cachée ne prend pas le focus),
	// sans faire défiler la page.
	const posee = position !== null
	useEffect(() => {
		if (mode === 'attente' || !posee) return
		boutonSuivant.current?.focus({ preventScroll: true })
	}, [mode, posee])

	// Clavier : flèches pour avancer et reculer, Échap pour quitter. Pas quand on écrit ou qu'on déplace un
	// élément de l'éditeur (flèches du glisser-déposer, onglets).
	useEffect(() => {
		const touche = (e: KeyboardEvent) => {
			const cible = e.target as HTMLElement | null
			const dansBulle = !!cible && !!bulle.current?.contains(cible)
			const libre = !cible || cible === document.body || dansBulle
			if (!libre || e.altKey || e.ctrlKey || e.metaKey) return
			if (e.key === 'Escape') {
				e.preventDefault()
				onFermer()
			} else if (e.key === 'ArrowRight' && mode !== 'attente') {
				e.preventDefault()
				onSuivant()
			} else if (e.key === 'ArrowLeft' && mode !== 'attente') {
				e.preventDefault()
				onPrecedent()
			}
		}
		window.addEventListener('keydown', touche)
		return () => window.removeEventListener('keydown', touche)
	}, [mode, onFermer, onSuivant, onPrecedent])

	// Tab reste dans la bulle.
	const pieger = (e: KeyboardEventReact<HTMLDivElement>) => {
		if (e.key !== 'Tab' || !bulle.current) return
		const focusables = Array.from(bulle.current.querySelectorAll<HTMLElement>('button:not([disabled])'))
		if (focusables.length === 0) return
		const premier = focusables[0]
		const dernier = focusables[focusables.length - 1]
		if (e.shiftKey && document.activeElement === premier) {
			e.preventDefault()
			dernier.focus()
		} else if (!e.shiftKey && document.activeElement === dernier) {
			e.preventDefault()
			premier.focus()
		}
	}

	const progression = ((props.etapeIndex + 1) / props.nbEtapes) * 100
	const fleche = position?.fleche
	return (
		<div
			ref={bulle}
			role="dialog"
			aria-modal="false"
			aria-labelledby={`${id}-titre`}
			aria-describedby={`${id}-texte`}
			data-tuto-bulle=""
			data-etape={props.cle}
			data-cible={mode}
			onKeyDown={pieger}
			style={{
				width: largeur,
				top: position?.top ?? -9999,
				left: position?.left ?? -9999,
				visibility: position ? 'visible' : 'hidden',
			}}
			className="fixed z-61 flex flex-col gap-3 rounded-2xl border border-sky-900/10 bg-white p-5 text-slate-800 shadow-2xl"
		>
			{fleche && (
				<span
					aria-hidden="true"
					className={`absolute h-3.5 w-3.5 rotate-45 border-sky-900/10 bg-white ${
						fleche === 'haut'
							? 'top-[-8px] border-l border-t'
							: fleche === 'bas'
								? 'bottom-[-8px] border-b border-r'
								: fleche === 'gauche'
									? 'left-[-8px] border-b border-l'
									: 'right-[-8px] border-r border-t'
					}`}
					style={
						fleche === 'haut' || fleche === 'bas'
							? { left: Math.min(Math.max(position.flecheX - 7, 18), largeur - 32) }
							: { top: Math.min(Math.max(position.flecheY - 7, 18), 200) }
					}
				/>
			)}
			<div className="flex items-center justify-between gap-3 text-xs">
				<span className="flex min-w-0 items-center gap-2 font-medium text-sky-800">
					<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-900">
						<i aria-hidden="true" className={`fi ${props.chapitreIcone} flex text-[13px]`}></i>
					</span>
					<span className="truncate">
						Chapitre {props.numeroChapitre} · {props.chapitreTitre}
					</span>
				</span>
				{props.aReprendre ? (
					<span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">À reprendre</span>
				) : (
					<span className="shrink-0 tabular-nums text-slate-500">
						Étape {props.etapeIndex + 1} sur {props.nbEtapes}
					</span>
				)}
			</div>
			{!props.aReprendre && (
				<div
					className="h-1 w-full overflow-hidden rounded-full bg-sky-100"
					role="progressbar"
					aria-label="Avancement du chapitre"
					aria-valuemin={1}
					aria-valuemax={props.nbEtapes}
					aria-valuenow={props.etapeIndex + 1}
				>
					<div
						className="h-full rounded-full bg-sky-700 motion-safe:transition-[width] motion-safe:duration-300"
						style={{ width: `${progression}%` }}
					/>
				</div>
			)}
			<h2 id={`${id}-titre`} className="font-playpen_sans text-lg font-bold leading-snug text-sky-950">
				{props.titre}
			</h2>
			<p id={`${id}-texte`} className="text-sm leading-relaxed text-slate-700">
				{props.texte}
			</p>
			{props.aFaire && (
				<p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
					<i aria-hidden="true" className="fi fi-rr-cursor-finger mt-0.5 flex shrink-0"></i>
					<span>
						<strong className="font-medium">À vous :</strong> {props.aFaire}{' '}
						<span className="text-amber-900/80">(ou « Suivant »)</span>
					</span>
				</p>
			)}
			<div className="mt-1 flex flex-wrap items-center gap-2">
				<button
					type="button"
					onClick={onFermer}
					className="mr-auto rounded-md px-2 py-2 text-sm text-slate-600 underline-offset-2 hover:text-sky-900 hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700"
				>
					Passer
				</button>
				{!props.premier && (
					<button
						type="button"
						onClick={onPrecedent}
						disabled={mode === 'attente'}
						className="flex items-center gap-1 rounded-md border border-sky-900/20 px-3 py-2 text-sm text-sky-900 no-underline transition hover:bg-sky-50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700 disabled:opacity-50"
					>
						<i aria-hidden="true" className="fi fi-rr-arrow-small-left flex"></i>
						Précédent
					</button>
				)}
				{props.onCreerCarte && (
					<button
						type="button"
						onClick={props.onCreerCarte}
						className="flex items-center gap-1 rounded-md border border-sky-900/20 px-3 py-2 text-sm text-sky-900 no-underline transition hover:bg-sky-50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700"
					>
						<i aria-hidden="true" className="fi fi-rr-add-document flex"></i>
						Créer une carte
					</button>
				)}
				<button
					ref={boutonSuivant}
					type="button"
					onClick={onSuivant}
					disabled={mode === 'attente'}
					className="flex items-center gap-1 rounded-md bg-sky-900 px-4 py-2 text-sm font-medium text-white no-underline transition hover:bg-sky-700 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:cursor-wait disabled:opacity-60"
				>
					{props.libelleSuivant}
					<i aria-hidden="true" className={`fi ${props.dernier ? 'fi-rr-check' : 'fi-rr-arrow-small-right'} flex`}></i>
				</button>
			</div>
			<p className="hidden text-[11px] text-slate-500 sm:block">← → pour avancer ou reculer · Échap pour quitter</p>
			<p className="sr-only" aria-live="polite">
				{mode === 'attente'
					? ''
					: props.aReprendre
						? props.titre
						: `Étape ${props.etapeIndex + 1} sur ${props.nbEtapes} : ${props.titre}`}
			</p>
		</div>
	)
}
