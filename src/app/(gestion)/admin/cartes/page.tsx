import Image from 'next/image'
import Link from 'next/link'
import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import QrCarteComponent from '@/components/gestion/Cartes/QrCarte.component'
import ToggleMenuComponent from '@/components/gestion/Toggle/ToggleMenu.component'
import { lienCartePublique } from '@/lib/gestion/lienCarte'
import { periode } from '@/lib/gestion/periode'
import { qrDeLaCarte } from '@/lib/gestion/qrCarte'
import { cartesDuRestaurant, moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

const bouton =
	'flex items-center gap-2 rounded-md px-3 py-2 text-sm no-underline transition focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-sky-700'

export default async function Cartes() {
	const ctx = await exigerSession()

	// Get user's company from their profile instead of hardcoding ID=1
	const userData = await moi(ctx)
	const companySlug = userData?.company?.slug

	if (!companySlug) {
		return (
			<CadreAdminComponent>
				<div className="rounded-sm border border-yellow-400 bg-yellow-100 p-4">
					<h2 className="font-bold text-yellow-800">Aucune entreprise associée</h2>
					<p>Votre compte n&apos;est pas associé à une entreprise. Contactez un administrateur.</p>
				</div>
			</CadreAdminComponent>
		)
	}

	const companie_data = await cartesDuRestaurant(ctx)
	const companie_menus = companie_data.filter(data => data.company.slug === companySlug)
	const lienPublic = lienCartePublique(companySlug)
	const qr = await qrDeLaCarte(companySlug).catch(() => null)

	return (
		<CadreAdminComponent>
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className={'flex min-w-0 flex-col gap-2'} data-tuto="cartes-entete">
					<h1>Mes cartes</h1>
					<span>Créez vos cartes, mettez-les en ligne ou hors ligne, et organisez leurs sections et leurs plats.</span>
				</div>
				<div className="flex flex-wrap gap-3">
					{lienPublic && (
						<a
							href={lienPublic}
							target="_blank"
							rel="noopener"
							data-tuto="cartes-publique"
							className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
						>
							<i aria-hidden="true" className="fi fi-rr-eye flex"></i>
							Voir la carte publique
						</a>
					)}
					{qr && <QrCarteComponent qr={qr} restaurant={userData?.company?.name || companySlug} />}
					<Link
						href="/admin/cartes/nouvelle"
						data-tuto="cartes-nouvelle"
						className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}
					>
						<i aria-hidden="true" className="fi fi-rr-plus flex text-xs"></i>
						Nouvelle carte
					</Link>
				</div>
			</div>
			{companie_menus.length === 0 && (
				<div
					data-tuto="cartes-vide"
					className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-sky-900/20 bg-white px-6 py-12 text-center"
				>
					<Image src="/icons/menu_icon_carte.svg" alt="" width={64} height={64} />
					<div className="flex flex-col gap-1">
						<h2 className="font-bold">Pas encore de carte</h2>
						<p className="text-sm text-gray-600">
							Créez votre première carte, puis ajoutez-y vos sections et vos plats.
						</p>
					</div>
					<Link href="/admin/cartes/nouvelle" className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}>
						Créer ma première carte
					</Link>
				</div>
			)}
			<ul className="flex w-full flex-col gap-6">
				{companie_menus.map(menu => (
					<li
						key={menu.id}
						data-tuto="cartes-element"
						className="flex w-full flex-wrap items-center gap-6 rounded-lg bg-white p-6 shadow-md transition-shadow hover:shadow-xl lg:px-10"
					>
						<Image src="/icons/menu_icon_carte.svg" alt="" width={64} height={64} className="shrink-0" />
						<div className="flex min-w-48 flex-1 flex-col gap-1">
							<h2 className={'font-bold'}>
								<Link href={`/admin/cartes/${menu.id}/modifier`} className="no-underline hover:underline">
									{menu.title}
								</Link>
							</h2>
							{menu.description && <p className={'line-clamp-2 font-light'}>{menu.description}</p>}
							<span className="flex items-center gap-2 text-sm text-gray-600">
								<Image src="/icons/calendar_menu.svg" alt="" width={18} height={18} />
								{periode(menu.available_date_start, menu.available_date_end)}
							</span>
						</div>
						<div className="flex flex-wrap items-center gap-3">
							<span data-tuto="cartes-interrupteur" className="flex">
								<ToggleMenuComponent id={menu.id} activated={menu.activated} titre={menu.title} />
							</span>
							<Link
								href={`/admin/cartes/${menu.id}/modifier`}
								title="Réglages de la carte"
								data-tuto="cartes-sections"
								className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}
							>
								<i aria-hidden="true" className="fi fi-rr-settings-sliders flex"></i>
								Sections et réglages
							</Link>
							<Link
								href={`/admin/cartes/${menu.id}`}
								data-tuto="cartes-fiches"
								className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
							>
								<i aria-hidden="true" className="fi fi-rr-utensils flex"></i>
								Fiches des plats
							</Link>
						</div>
					</li>
				))}
			</ul>
		</CadreAdminComponent>
	)
}
