import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import Nav from '@/components/gestion/Nav/Nav.component'

const liens = [
	{ href: '/admin', texte: 'Accueil', icone: 'fi-rr-home' },
	{ href: '/admin/cartes', texte: 'Mes cartes', icone: 'fi-rr-folder-open' },
	{ href: '/admin/profil', texte: 'Profil', icone: 'fi-rr-user' },
]

/**
 * Cadre des pages des cartes : la navigation latérale (fixe, 250 px) à partir de `lg`, une barre compacte en
 * dessous (sur téléphone, la barre latérale couvrirait toute la page). Le contenu ne se décale que là où la barre
 * latérale est affichée.
 */
export default function CadreCartesComponent({ children }: { children: ReactNode }) {
	return (
		<>
			<div className="hidden lg:block">
				<Nav />
			</div>
			<header className="sticky top-0 z-30 flex items-center gap-3 bg-sky-950 px-4 py-2 lg:hidden">
				<Link href="/admin" className="flex shrink-0 items-center no-underline" aria-label="Accueil de l'admin">
					<Image alt="Logo ForMenu" width={36} height={36} src="/admin/menu_final.svg" />
				</Link>
				<nav aria-label="Navigation de l'admin" className="ml-auto flex items-center gap-1">
					{liens.map(({ href, texte, icone }) => (
						<Link
							key={href}
							href={href}
							className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-white no-underline transition hover:bg-sky-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
						>
							<i aria-hidden="true" className={`fi ${icone} flex`}></i>
							<span>{texte}</span>
						</Link>
					))}
				</nav>
			</header>
			<main className="flex min-h-screen w-full min-w-0 flex-col gap-6 overflow-hidden px-4 py-6 lg:py-8 lg:pl-[calc(250px+4rem)] lg:pr-16">
				{children}
			</main>
		</>
	)
}
