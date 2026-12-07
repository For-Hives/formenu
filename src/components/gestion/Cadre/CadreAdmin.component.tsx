import type { ReactNode } from 'react'
import Nav from '@/components/gestion/Nav/Nav.component'
import VisiteTutorielComponent from '@/components/gestion/Tutoriel/VisiteTutoriel.component'
import { logoDuRestaurant, moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

/**
 * Cadre commun des pages de l'admin (une fois connecté) : navigation (barre latérale à partir de `lg`, barre du
 * haut et menu en dessous), contenu, et la visite guidée du tutoriel. Le contenu ne se décale que là où la barre
 * latérale est affichée.
 */
export default async function CadreAdminComponent({
	children,
	className = '',
}: {
	children: ReactNode
	/** Classes ajoutées au <main> (alignement propre à une page). */
	className?: string
}) {
	const ctx = await exigerSession()
	const [logo, utilisateur] = await Promise.all([
		logoDuRestaurant(ctx).catch(() => ({ nom: null, url: null })),
		moi(ctx).catch(() => null),
	])
	const nom = [utilisateur?.lastname?.toUpperCase(), utilisateur?.firstname].filter(Boolean).join(' ')
	return (
		<>
			<Nav
				logo={logo}
				profil={{
					nom: nom || 'Mon profil',
					restaurant: utilisateur?.company?.name ?? null,
					photo: utilisateur?.profilePictureUrl ?? null,
				}}
			/>
			<main
				id="contenu"
				tabIndex={-1}
				className={`flex min-h-screen w-full min-w-0 flex-col gap-6 px-4 py-6 outline-hidden lg:py-8 lg:pl-[calc(250px+4rem)] lg:pr-16 ${className}`}
			>
				{children}
			</main>
			<VisiteTutorielComponent compte={String(ctx.user.id)} />
		</>
	)
}
