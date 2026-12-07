'use client'
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'
import LiensNavComponent from '@/components/gestion/Nav/LiensNav.component'
import ProfilComponent, { type ProfilNav } from '@/components/gestion/Nav/Profil.component'

/**
 * Barre du haut de l'admin en dessous de `lg` : logo du restaurant et bouton « Menu », qui ouvre un tiroir avec
 * tous les liens de la barre latérale (focus gardé dans le tiroir, Échap ou un lien le referme).
 */
export default function NavMobileComponent({
	logo,
	profil,
	deconnexion,
}: {
	logo: ReactNode
	profil: ProfilNav
	deconnexion: ReactNode
}) {
	const [ouvert, setOuvert] = useState(false)
	const chemin = usePathname()
	// Nouvelle page : le tiroir se referme (lien suivi, retour arrière…).
	useEffect(() => {
		setOuvert(false)
	}, [chemin])

	// Barre fixe plutôt que « sticky » : html et body ont overflow-x: hidden (gestion.css), le body devient alors
	// le conteneur de défilement de référence et une barre sticky partirait avec la page.
	return (
		<>
			<div aria-hidden="true" className="h-14 shrink-0 lg:hidden" />
			<header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-sky-950 px-4 shadow-md lg:hidden">
				<div className="min-w-0 flex-1">{logo}</div>
				<button
					type="button"
					data-tuto="bouton-menu"
					aria-expanded={ouvert}
					aria-controls="menu-admin"
					onClick={() => setOuvert(true)}
					className="flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm text-white no-underline transition hover:bg-sky-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-white"
				>
					<i aria-hidden="true" className="fi fi-rr-menu-burger flex text-lg"></i>
					Menu
				</button>
				<Dialog open={ouvert} onClose={setOuvert} className="relative z-50 lg:hidden">
					<DialogBackdrop
						transition
						className="fixed inset-0 bg-sky-950/60 transition-opacity duration-200 data-closed:opacity-0 motion-reduce:transition-none"
					/>
					<DialogPanel
						id="menu-admin"
						transition
						className="fixed inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col justify-between gap-8 overflow-y-auto bg-sky-950 p-6 shadow-2xl transition-transform duration-200 data-closed:-translate-x-full motion-reduce:transition-none"
					>
						<div className="flex flex-col gap-8">
							<div className="flex items-center justify-between gap-3">
								<DialogTitle className="font-kanit text-base font-medium text-white">Menu de l&apos;admin</DialogTitle>
								<button
									type="button"
									onClick={() => setOuvert(false)}
									aria-label="Fermer le menu"
									className="flex h-10 w-10 items-center justify-center rounded-lg text-white no-underline transition hover:bg-sky-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-white"
								>
									<i aria-hidden="true" className="fi fi-rr-cross-small flex text-xl"></i>
								</button>
							</div>
							<nav aria-label="Navigation de l'admin (menu)">
								<LiensNavComponent onNaviguer={() => setOuvert(false)} />
							</nav>
						</div>
						<div className="flex w-full flex-col gap-6">
							<ProfilComponent profil={profil} onNaviguer={() => setOuvert(false)} />
							{deconnexion}
						</div>
					</DialogPanel>
				</Dialog>
			</header>
		</>
	)
}
