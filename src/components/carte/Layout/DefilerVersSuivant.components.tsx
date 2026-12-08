'use client'

/**
 * Issue #34 : arrivé sous les plats d'une catégorie, continuer à faire défiler passe à la catégorie suivante.
 *
 * Une fois en bas de la page, le défilement « en trop » (molette, pavé tactile, doigt qui remonte) remplit une jauge ;
 * pleine, on ouvre la catégorie suivante. Pour ne pas changer de page par mégarde :
 * - l'élan qui amène en bas ne compte pas : la molette ne compte qu'après une pause, le doigt qu'à un nouveau geste
 *   commencé en bas de page ;
 * - la jauge se vide si l'on s'arrête un instant ou si l'on remonte ;
 * - rien ne compte quand le panneau des filtres est ouvert.
 * Le lien « Suivant » juste au-dessus reste le chemin au clavier et aux lecteurs d'écran : la jauge est décorative.
 */
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useFilterStore } from '@/lib/carte/providers/useFilterStore'

/** Défilement à cumuler en bas de page, en pixels (environ trois crans de molette, un bon tiers d'écran au doigt). */
const SEUIL = 300
/** Sans nouveau défilement pendant ce temps, la jauge se vide. */
const OUBLI_MS = 800
/** Pause de la molette qui sépare l'élan d'arrivée d'un nouveau geste. */
const PAUSE_MS = 250

function enBasDePage(): boolean {
	return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
}

export function DefilerVersSuivantComponents({ href, nom, couleur }: { href: string; nom: string; couleur: string }) {
	const router = useRouter()
	const [progres, setProgres] = useState(0)
	const filtresFermes = useFilterStore(state => state.isFilterModalClosed)
	const filtresFermesRef = useRef(filtresFermes)
	filtresFermesRef.current = filtresFermes

	useEffect(() => {
		router.prefetch(href)
		let cumul = 0
		let parti = false
		let minuterie: number | undefined
		// Molette : l'élan d'arrivée en bas ne compte pas, seulement ce qui suit une pause.
		let molettePrete = false
		let derniereMolette = 0
		// Doigt : seul un geste commencé en bas de page compte.
		let toucheY: number | null = null

		const vider = () => {
			cumul = 0
			setProgres(0)
		}
		const ajouter = (delta: number) => {
			if (parti) return
			if (delta < 0) return vider()
			if (delta === 0) return
			cumul = Math.min(SEUIL, cumul + delta)
			setProgres(cumul / SEUIL)
			window.clearTimeout(minuterie)
			if (cumul >= SEUIL) {
				parti = true
				router.push(href)
				return
			}
			minuterie = window.setTimeout(vider, OUBLI_MS)
		}

		const surDefilement = () => {
			// La page bouge encore : on n'est pas (ou plus) en train de pousser contre le bas.
			molettePrete = false
			if (!enBasDePage() && cumul > 0) vider()
		}
		const surMolette = (e: WheelEvent) => {
			const maintenant = performance.now()
			const pause = maintenant - derniereMolette
			derniereMolette = maintenant
			if (!filtresFermesRef.current || e.ctrlKey) return
			if (e.deltaY < 0) return vider()
			if (!enBasDePage()) return
			if (!molettePrete) {
				if (pause < PAUSE_MS) return
				molettePrete = true
			}
			const unite = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1
			ajouter(e.deltaY * unite)
		}
		const surDebutToucher = (e: TouchEvent) => {
			toucheY = e.touches.length === 1 && enBasDePage() ? e.touches[0].clientY : null
		}
		const surToucher = (e: TouchEvent) => {
			if (toucheY === null || !filtresFermesRef.current) return
			const y = e.touches[0].clientY
			ajouter(toucheY - y)
			toucheY = y
		}
		const surFinToucher = () => {
			toucheY = null
		}

		window.addEventListener('scroll', surDefilement, { passive: true })
		window.addEventListener('wheel', surMolette, { passive: true })
		window.addEventListener('touchstart', surDebutToucher, { passive: true })
		window.addEventListener('touchmove', surToucher, { passive: true })
		window.addEventListener('touchend', surFinToucher, { passive: true })
		window.addEventListener('touchcancel', surFinToucher, { passive: true })
		return () => {
			window.clearTimeout(minuterie)
			window.removeEventListener('scroll', surDefilement)
			window.removeEventListener('wheel', surMolette)
			window.removeEventListener('touchstart', surDebutToucher)
			window.removeEventListener('touchmove', surToucher)
			window.removeEventListener('touchend', surFinToucher)
			window.removeEventListener('touchcancel', surFinToucher)
		}
	}, [href, router])

	return (
		<div
			aria-hidden
			data-testid={'defiler-vers-suivant'}
			data-progres={Math.round(progres * 100)}
			className={'flex w-full flex-col items-center gap-2 pb-4 pt-2 text-center text-sm text-gray-700'}
		>
			<div className={`h-1 w-40 overflow-hidden rounded-full bg-${couleur}-100`}>
				<div
					className={`h-full w-full origin-left bg-${couleur}-950 transition-transform duration-150 motion-reduce:transition-none`}
					style={{ transform: `scaleX(${progres})` }}
				/>
			</div>
			<p>Continuez à faire défiler pour passer à «&nbsp;{nom}&nbsp;»</p>
		</div>
	)
}
