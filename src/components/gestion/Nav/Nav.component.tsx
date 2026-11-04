import Image from 'next/image'
import Link from 'next/link'
import LogoutButtonComponent from '@/components/gestion/Nav/LogoutButton.component'
import ProfilComponent from '@/components/gestion/Nav/Profil.component'
import { logoDuRestaurant } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

const menuItems = [
	{
		href: '/admin',
		flaticon: 'fi fi-rr-apps',
		text: 'Tableau de bord',
		enabled: true,
	},
	{
		href: '/admin/cartes',
		flaticon: 'fi fi-rr-folder-open',
		text: 'Mes menus',
		// Les cartes se gèrent dans /admin/cartes (lot L7) : le lien n'était resté grisé que par l'ancien admin.
		enabled: true,
	},
	{
		href: '/admin/categories',
		flaticon: 'fi fi-rr-folder-tree',
		text: 'Mes catégories',
		enabled: true,
	},
	{
		href: '/admin/ingredients',
		flaticon: 'fi fi-rr-pan-frying',
		text: 'Mes ingrédients',
		enabled: true,
	},
	{
		href: '/admin/plats',
		flaticon: 'fi fi-rr-room-service',
		text: 'Mes plats',
		enabled: true,
	},
	{
		href: '/admin/mes-stats',
		flaticon: 'fi fi-rr-chart-pie-alt',
		text: 'Mes stats',
		enabled: false,
	},
	{
		href: '/admin/exporter',
		flaticon: 'fi fi-rr-file-export',
		text: 'Exporter',
		enabled: false,
	},
	{
		href: '/admin/mes-parametres',
		flaticon: 'fi fi-rr-settings-sliders',
		text: 'Mes paramètres',
		enabled: false,
	},
]

async function NavComponent() {
	// Logo du restaurant (onglet « Mon restaurant » du profil), sinon celui de ForMenu.
	const logo = await logoDuRestaurant(await exigerSession()).catch(() => ({ nom: null, url: null }))
	return (
		<nav className="fixed left-0 top-0 flex h-full min-h-screen w-[250px] flex-col justify-between bg-sky-950 p-6">
			<div className="h-full w-full flex-col">
				<div className="flex w-full flex-col gap-16">
					<Link href="/admin" className="flex flex-row items-center gap-3 no-underline" data-testid="logo-nav">
						{logo.url ? (
							<>
								<span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow">
									{/* biome-ignore lint/performance/noImgElement: média du restaurant servi par Payload avec la session (l'optimiseur de next/image le lirait sans cookie) */}
									<img
										alt={`Logo de ${logo.nom ?? 'votre restaurant'}`}
										src={logo.url}
										width={56}
										height={56}
										className="h-full w-full object-contain"
									/>
								</span>
								{logo.nom && <span className="line-clamp-2 text-sm font-medium text-white">{logo.nom}</span>}
							</>
						) : (
							<Image alt="Logo ForMenu" width={50} height={50} src="/admin/menu_final.svg" />
						)}
					</Link>
					<ul className="flex w-full flex-col items-start justify-center gap-8">
						{menuItems.map(({ href, flaticon, text, enabled }) => (
							<li key={href} className={'w-full'}>
								<Link
									// @ts-expect-error attribut de l'ancien admin transmis tel quel à <a> (sans effet sur un lien)
									disabled={!enabled}
									href={href}
									className={`group flex w-full flex-row items-center gap-3 no-underline ${
										!enabled ? 'pointer-events-none opacity-25' : 'opacity-100'
									}`}
								>
									<div className="flex w-full items-center justify-start gap-3 rounded-lg px-4 py-2 transition-all group-hover:bg-sky-900">
										<i className={`${flaticon} icon group-hover:text-sky-50`}></i>
										<p className="text-white transition-all group-hover:text-sky-50">{text}</p>
									</div>
								</Link>
							</li>
						))}
					</ul>
				</div>
			</div>
			<div className="flex w-full flex-col gap-6">
				<ProfilComponent />
				<LogoutButtonComponent />
			</div>
		</nav>
	)
}

export default NavComponent
