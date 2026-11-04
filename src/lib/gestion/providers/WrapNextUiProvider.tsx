'use client'
import { NextUIProvider } from '@nextui-org/react'
import { type ReactNode, useEffect, useState } from 'react'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

/** Le mousedown sur une notification ne déplace pas le focus (le clic, lui, a bien lieu). */
function garderLeFocus(couche: HTMLDivElement | null) {
	if (!couche) return
	const empecher = (e: MouseEvent) => e.preventDefault()
	couche.addEventListener('mousedown', empecher)
	return () => couche.removeEventListener('mousedown', empecher)
}

const WrapNextUiProvider = ({ children }: { children: ReactNode }) => {
	const [mounted, setMounted] = useState(false)

	useEffect(() => {
		setMounted(true)
	}, [])

	// Don't render NextUI components until client-side mount is complete
	// This prevents ResizeObserver errors from @react-aria
	if (!mounted) {
		return null
	}

	return (
		<>
			<NextUIProvider>{children}</NextUIProvider>
			{/* En haut au centre : en haut à droite, les notifications cachaient l'interrupteur de l'en-tête de la
			    modale d'un plat (et la fermeture), à droite de l'en-tête.
			    data-react-aria-top-layer : pour les modales NextUI (react-aria), les notifications sont une couche
			    au-dessus d'elles, pas « l'extérieur ». Sans lui, fermer une notification d'un clic fermait la modale
			    ouverte (modifications perdues), et ses notifications étaient masquées aux lecteurs d'écran.
			    garderLeFocus : un clic sur une notification ne lui donne pas le focus, qui reste dans la modale ouverte
			    (sinon Échap ne la fermait plus une fois la notification disparue). */}
			<div data-react-aria-top-layer="true" ref={garderLeFocus}>
				<ToastContainer position="top-center" />
			</div>
		</>
	)
}

export default WrapNextUiProvider
