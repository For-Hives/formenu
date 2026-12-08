import Image from 'next/image'
import Link from 'next/link'
import LiensNavComponent from '@/components/gestion/Nav/LiensNav.component'
import LogoutButtonComponent from '@/components/gestion/Nav/LogoutButton.component'
import NavMobileComponent from '@/components/gestion/Nav/NavMobile.component'
import ProfilComponent, { type ProfilNav } from '@/components/gestion/Nav/Profil.component'
import logoForMenu from '@/images/gestion/menu_final.svg'
import type { LogoDuRestaurant } from '@/lib/gestion/serveur/operations'

/** Logo du restaurant (onglet « Mon restaurant » du profil), sinon celui de ForMenu. */
export function LogoNav({ logo, taille, testId }: { logo: LogoDuRestaurant; taille: number; testId?: string }) {
	return (
		<Link
			href="/admin"
			className="flex min-w-0 flex-row items-center gap-3 no-underline"
			data-testid={testId}
			data-tuto="logo"
			aria-label={testId ? undefined : "Accueil de l'admin"}
		>
			{logo.url ? (
				<>
					<span
						style={{ width: taille, height: taille }}
						className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-sm"
					>
						{/* biome-ignore lint/performance/noImgElement: média du restaurant servi par Payload avec la session (l'optimiseur de next/image le lirait sans cookie) */}
						<img
							alt={`Logo de ${logo.nom ?? 'votre restaurant'}`}
							src={logo.url}
							width={taille}
							height={taille}
							className="h-full w-full object-contain"
						/>
					</span>
					{logo.nom && <span className="line-clamp-2 text-sm font-medium text-white">{logo.nom}</span>}
				</>
			) : (
				<Image alt="Logo ForMenu" width={taille - 6} height={taille - 6} src={logoForMenu} />
			)}
		</Link>
	)
}

/**
 * Navigation de l'admin : barre latérale fixe (250 px) à partir de `lg`, barre du haut avec un menu en dessous
 * (sur téléphone, la barre latérale couvrirait la page). Mêmes liens partout (src/lib/gestion/navigation.ts).
 */
export default function NavComponent({ logo, profil }: { logo: LogoDuRestaurant; profil: ProfilNav }) {
	return (
		<>
			<nav
				aria-label="Navigation de l'admin"
				className="fixed left-0 top-0 z-30 hidden h-full min-h-screen w-[250px] flex-col justify-between gap-8 overflow-y-auto bg-sky-950 p-6 lg:flex"
			>
				<div className="flex w-full flex-col gap-12">
					<LogoNav logo={logo} taille={56} testId="logo-nav" />
					<LiensNavComponent />
				</div>
				<div className="flex w-full flex-col gap-6">
					<ProfilComponent profil={profil} />
					<LogoutButtonComponent />
				</div>
			</nav>
			<NavMobileComponent
				logo={<LogoNav logo={logo} taille={40} />}
				profil={profil}
				deconnexion={<LogoutButtonComponent />}
			/>
		</>
	)
}
