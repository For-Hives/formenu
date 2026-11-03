import React from 'react'
import Nav from '@/components/gestion/Nav/Nav.component'
import Image from 'next/image'
import ToggleMenuComponent from '@/components/gestion/Toggle/ToggleMenu.component'
import Link from 'next/link'
import { exigerSession } from '@/lib/gestion/serveur/session'
import { cartesDuRestaurant, moi } from '@/lib/gestion/serveur/operations'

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
						<h2 className="font-bold text-yellow-800">
							Aucune entreprise associée
						</h2>
						<p>
							Votre compte n&apos;est pas associé à une entreprise. Contactez un
							administrateur.
						</p>
					</div>
				</main>
			</>
		)
	}

	const companie_data = await cartesDuRestaurant(ctx)
	const companie_menus = companie_data.filter(
		data => data.company.slug === companySlug
	)

	return (
		<>
			<Nav />
			{/* +4rem -> equivalent of pr-16 / pl-16, space to don't be under the nav bar  */}
			<main className="flex min-h-screen w-full flex-col gap-6 overflow-hidden py-8 pl-[calc(250px+4rem)] pr-16">
				<div className={'flex flex-col gap-2'}>
					<h1>Visualisation des cartes</h1>
					<span>
						Vous pouvez modifier, activer et désactiver des cartes, ingrédients
						ou plat à la volée ici !
					</span>
				</div>
				<div className="flex w-full flex-col gap-8">
					{companie_menus.map(menu => {
						return (
							<div
								key={menu.id}
								className="group relative grid w-full grid-cols-12 items-center gap-8 rounded-lg bg-white p-8 px-16 shadow-md transition-all hover:shadow-xl"
							>
								<Image
									src="/icons/menu_icon_carte.svg"
									alt={menu.title}
									width={80}
									height={80}
									className="col-span-1"
								/>
								<div className="col-span-7 flex h-full flex-col">
									<h2 className={'font-bold'}>{menu.title}</h2>
									<p className={'font-light'}>{menu.description}</p>
								</div>
								{/*	TODO ajout date d'activation de la carte*/}
								<div className="col-span-2 flex h-full flex-col items-center justify-center">
									<div className={'flex gap-3'}>
										<Image
											src="/icons/calendar_menu.svg"
											alt="icone calendrier"
											width={25}
											height={25}
										/>
										<span className={'text-sm'}>01 Février - 24 Avril</span>
									</div>
								</div>
								<div className="col-span-2 flex h-full items-center justify-end">
									<ToggleMenuComponent
										id={menu.id}
										activated={menu.activated}
									/>
								</div>

								{/* Lot L7 : réglages et suppression de la carte, révélés au survol comme le crayon (invisibles au repos). */}
								<Link
									href={`/admin/cartes/${menu.id}/modifier`}
									title="Réglages de la carte"
									className="absolute right-[60px] top-0 p-[10px]"
								>
									<div
										className={
											'relative flex h-[60px] w-[60px] items-center justify-center overflow-hidden'
										}
									>
										<i
											aria-hidden="true"
											className={
												'fi fi-rr-settings-sliders absolute left-[100px] top-1/2 flex h-[40px] w-[40px] -translate-x-1/2 items-center justify-center ' +
												'-translate-y-1/2 transform text-3xl text-sky-900 transition-all hover:text-sky-700 group-hover:left-1/2'
											}
										></i>
									</div>
								</Link>
								<Link
									href={`/admin/cartes/${menu.id}`}
									className="absolute right-0 top-0 p-[10px]"
								>
									<div
										className={
											'relative flex h-[60px] w-[60px] items-center justify-center overflow-hidden'
										}
									>
										<Image
											src="/icons/change.svg"
											alt="icone crayon"
											width={40}
											height={40}
											className={
												'absolute left-[100px] top-1/2 h-[40px] w-[40px] -translate-x-1/2 ' +
												'-translate-y-1/2 transform transition-all hover:brightness-110 hover:saturate-150 group-hover:left-1/2'
											}
										/>
									</div>
								</Link>
							</div>
						)
					})}
				</div>
			</main>
		</>
	)
}
