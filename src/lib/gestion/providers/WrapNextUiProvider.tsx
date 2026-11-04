'use client'
import { NextUIProvider } from '@nextui-org/react'
import { type ReactNode, useEffect, useState } from 'react'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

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
			    modale d'un plat (et la fermeture), à droite de l'en-tête. */}
			<ToastContainer position="top-center" />
		</>
	)
}

export default WrapNextUiProvider
