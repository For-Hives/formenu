import Image from 'next/image'
import Link from 'next/link'
import Nav from '@/components/gestion/Nav/Nav.component'
import ToggleMenuComponent from '@/components/gestion/Toggle/ToggleMenu.component'
import { lienCartePublique } from '@/lib/gestion/lienCarte'
import { cartesDuRestaurant, moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const jour = (d: string) => JOUR.format(new Date(`${d}T00:00:00Z`))

/** Période de disponibilité d'une carte, en clair (dates « AAAA-MM-JJ » ou vides). */
function periode(debut: string | null, fin: string | null): string {
	if (debut && fin) return `Du ${jour(debut)} au ${jour(fin)}`
	if (debut) return `À partir du ${jour(debut)}`
	if (fin) return `Jusqu'au ${jour(fin)}`
	return 'Toujours disponible'
}

const bouton =
	'flex items-center gap-2 rounded-md px-3 py-2 text-sm no-underline transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-700'

export default async function Cartes() {
	const ctx = await exigerSession()

	// Get user's company from their profile instead of hardcoding ID=1
	const userData = await moi(ctx)
	const companySlug = userData?.company?.slug

	if (!companySlug) {
		return (
			<>
				<Nav />
				<main className="flex min-h-screen w-full flex-col gap-6 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
					<div className="rounded border border-yellow-400 bg-yellow-100 p-4">
						<h2 className="font-bold text-yellow-800">Aucune entreprise associée</h2>
						<p>Votre compte n&apos;est pas associé à une entreprise. Contactez un administrateur.</p>
					</div>
				</main>
			</>
		)
	}

	const companie_data = await cartesDuRestaurant(ctx)
	const companie_menus = companie_data.filter(data => data.company.slug === companySlug)
	const lienPublic = lienCartePublique(companySlug)

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full flex-col gap-6 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<div className="flex flex-wrap items-end justify-between gap-4">
					<div className={'flex min-w-0 flex-col gap-2'}>
						<h1>Mes cartes</h1>
						<span>
							Créez vos cartes, mettez-les en ligne ou hors ligne, et organisez leurs sections et leurs plats.
						</span>
					</div>
					<div className="flex flex-wrap gap-3">
						{lienPublic && (
							<a
								href={lienPublic}
								target="_blank"
								rel="noopener"
								className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
							>
								<i aria-hidden="true" className="fi fi-rr-eye flex"></i>
								Voir la carte publique
							</a>
						)}
						<Link href="/admin/cartes/nouvelle" className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}>
							<i aria-hidden="true" className="fi fi-rr-plus flex text-xs"></i>
							Nouvelle carte
						</Link>
					</div>
				</div>
				{companie_menus.length === 0 && (
					<div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-sky-900/20 bg-white px-6 py-12 text-center">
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
							className="flex w-full flex-wrap items-center gap-6 rounded-lg bg-white p-6 shadow-md transition-shadow hover:shadow-xl lg:px-10"
						>
							<Image src="/icons/menu_icon_carte.svg" alt="" width={64} height={64} className="shrink-0" />
							<div className="flex min-w-[12rem] flex-1 flex-col gap-1">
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
								<ToggleMenuComponent id={menu.id} activated={menu.activated} />
								<Link
									href={`/admin/cartes/${menu.id}/modifier`}
									title="Réglages de la carte"
									className={`${bouton} bg-sky-900 text-white hover:bg-sky-700`}
								>
									<i aria-hidden="true" className="fi fi-rr-settings-sliders flex"></i>
									Sections et réglages
								</Link>
								<Link
									href={`/admin/cartes/${menu.id}`}
									className={`${bouton} border border-sky-900/30 bg-white text-sky-900 hover:bg-sky-50`}
								>
									<i aria-hidden="true" className="fi fi-rr-utensils flex"></i>
									Fiches des plats
								</Link>
							</div>
						</li>
					))}
				</ul>
			</main>
		</>
	)
}
