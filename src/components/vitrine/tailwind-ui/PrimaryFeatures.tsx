'use client'

import { Tab } from '@headlessui/react'
import clsx from 'clsx'
import Image from 'next/image'
import Script from 'next/script'
import { useEffect, useState } from 'react'
import facile from '@/images/vitrine/1 - ForMenu - Facile.webp'
import intelligent from '@/images/vitrine/1 - ForMenu - Intelligent.webp'
import legal from '@/images/vitrine/1 - ForMenu - Legal.webp'
import malin from '@/images/vitrine/1 - ForMenu - Malin.webp'
import pratique from '@/images/vitrine/1 - ForMenu - Pratique.webp'
import surmesure from '@/images/vitrine/1 - ForMenu - Sur-Mesure.webp'
// Captures réelles de la v2 (restaurant fictif « Le Cormoran Bleu ») : scripts/demo/captures-vitrine.mjs.
import pratique_mobile from '@/images/vitrine/carte-mobile/admin-ingredient-desactive.webp'
import malin_mobile from '@/images/vitrine/carte-mobile/admin-qr-code.webp'
import surmesure_mobile from '@/images/vitrine/carte-mobile/carte-accueil.webp'
import facile_mobile from '@/images/vitrine/carte-mobile/carte-entrees.webp'
import intelligent_mobile from '@/images/vitrine/carte-mobile/carte-filtres.webp'
import legal_mobile from '@/images/vitrine/carte-mobile/carte-plat-allergenes.webp'

const features = [
	{
		title: 'Sur-mesure\u00A0!',
		description:
			"Votre identité visuelle est unique, votre menu doit l'être aussi\u00A0! Tout est prévu pour que vous puissiez créer un menu qui vous ressemble.",
		image: surmesure,
		imageMobile: surmesure_mobile,
	},
	{
		title: 'Pratique\u00A0!',
		description:
			"En cas de rupture de stock d'un aliment, plus besoin de prévenir chaque client, désactivez-le simplement dans vos ingrédients\u00A0! Vos clients n'auront plus accès aux plats utilisant ce dernier.",
		image: pratique,
		imageMobile: pratique_mobile,
	},
	{
		title: 'Facile\u00A0!',
		description:
			"Une prise en main rapide et intuitive, vous n'aurez pas besoin de formation pour utiliser ForMenu\u00A0! Tout a été pensé pour que vous puissiez vous concentrer sur votre activité.",
		image: facile,
		imageMobile: facile_mobile,
	},
	{
		title: 'Intelligent\u00A0!',
		description:
			"Un tutoriel intégré vous guide pas à pas dans chaque partie de l'administration, et vos clients filtrent la carte selon leur régime et leurs allergies.",
		image: intelligent,
		imageMobile: intelligent_mobile,
	},
	{
		title: 'Malin\u00A0!',
		description:
			"Faites des économies et gagnez du temps\u00A0! Le QR code de votre carte s'imprime une fois pour toutes\u00A0: vos modifications sont en ligne aussitôt, plus besoin de repasser chez l'imprimeur\u00A0!",
		image: malin,
		imageMobile: malin_mobile,
	},
	{
		title: 'Légal\u00A0!',
		description:
			'Saviez-vous que la loi vous oblige à informer vos clients des allergènes présents dans vos plats\u00A0? ForMenu vous permet de le faire facilement\u00A0!',
		image: legal,
		imageMobile: legal_mobile,
	},
]

export function PrimaryFeatures() {
	// L'orientation n'est plus lue (onglets à plat), mais le changement d'état est gardé : même rendu qu'avant.
	const [, setTabOrientation] = useState('horizontal')

	useEffect(() => {
		const lgMediaQuery = window.matchMedia('(min-width: 1024px)')

		function onMediaQueryChange({ matches }: { matches: boolean }) {
			setTabOrientation(matches ? 'vertical' : 'horizontal')
		}

		onMediaQueryChange(lgMediaQuery)
		lgMediaQuery.addEventListener('change', onMediaQueryChange)

		return () => {
			lgMediaQuery.removeEventListener('change', onMediaQueryChange)
		}
	}, [])

	return (
		<section
			id="features"
			aria-label="Tout ce dont vous avez besoin pour vous démarquer."
			className="relative overflow-hidden bg-formenu-indigo-600 pb-28 pt-20 sm:py-32"
		>
			<div className="relative mx-auto px-4 sm:px-6 lg:max-w-[100rem] lg:px-8 min-[1950px]:max-w-[120rem]">
				<div className="max-w-2xl md:mx-auto md:text-center xl:max-w-none">
					<h2 className="font-display text-3xl tracking-tight text-white sm:text-4xl md:text-5xl">
						Tout ce dont vous avez besoin pour vous démarquer.
					</h2>
					<p className="mt-6 text-lg tracking-tight text-formenu-indigo-100">
						Des fonctionnalités qui donneront un nouveau souffle à vos menus&nbsp;!
					</p>
				</div>
				<Tab.Group
					as="div"
					className="mt-16 grid grid-cols-1 items-center gap-y-2 pt-10 sm:gap-y-6 md:mt-20 lg:grid-cols-12 lg:pt-0"
				>
					{({ selectedIndex }) => (
						<>
							<div className="-mx-4 flex overflow-x-auto pb-4 sm:mx-0 sm:overflow-visible sm:pb-0 lg:col-span-4 min-[1950px]:col-span-4">
								<Tab.List
									id={'tablist'}
									className="relative z-10 flex gap-x-4 whitespace-nowrap px-4 sm:mx-auto sm:px-0 lg:mx-0 lg:block lg:gap-x-0 lg:gap-y-1 lg:whitespace-normal"
								>
									{features.map((feature, featureIndex) => (
										<div
											key={feature.title}
											className={clsx(
												'group relative rounded-xl px-4 py-1 lg:p-6',
												selectedIndex === featureIndex
													? 'bg-white lg:bg-white/10 lg:ring-1 lg:ring-inset lg:ring-white/10'
													: 'hover:bg-white/10 lg:hover:bg-white/5'
											)}
										>
											<h3>
												<Tab
													className={clsx(
														'font-display text-lg [&:not(:focus-visible)]:focus:outline-none',
														selectedIndex === featureIndex
															? 'text-formenu-indigo-600 lg:text-white'
															: 'text-formenu-indigo-100 hover:text-white lg:text-white'
													)}
												>
													<span className="absolute inset-0 rounded-full lg:rounded-l-xl lg:rounded-r-none" />
													{feature.title}
												</Tab>
											</h3>
											<p
												className={clsx(
													'mt-2 hidden text-sm lg:block',
													selectedIndex === featureIndex
														? 'text-white'
														: 'text-formenu-indigo-100 group-hover:text-white'
												)}
											>
												{feature.description}
											</p>
										</div>
									))}
								</Tab.List>
							</div>
							<div className={'hidden lg:col-span-1 lg:block'}></div>
							<Tab.Panels className="lg:col-span-7 min-[1950px]:col-span-7">
								{features.map(feature => (
									<Tab.Panel key={feature.title} unmount={false}>
										<div className="relative sm:px-6 lg:hidden">
											<div className="absolute -inset-x-4 bottom-[-4.25rem] top-[-6.5rem] bg-white/10 ring-1 ring-inset ring-white/10 sm:inset-x-0 " />
											<p className="relative mx-auto max-w-2xl text-base text-white sm:text-center">
												{feature.description}
											</p>
										</div>
										<div className="mt-10 block w-full overflow-hidden shadow-formenu-indigo-900/20 sm:hidden sm:w-auto lg:mt-0 lg:w-[67.8125rem]">
											<Image
												className="w-full"
												src={feature.imageMobile}
												alt="ForMenu mobile"
												sizes="(min-width: 1024px) 67.8125rem, (min-width: 640px) 100vw, 45rem"
												loading={'lazy'}
											/>
										</div>
										<div className="mt-10 hidden w-[45rem] overflow-hidden shadow-formenu-indigo-900/20 sm:block sm:w-auto lg:mt-0 lg:w-[67.8125rem]">
											<Image
												className="w-full"
												src={feature.image}
												alt="ForMenu"
												sizes="(min-width: 1024px) 67.8125rem, (min-width: 640px) 100vw, 45rem"
												loading={'lazy'}
											/>
										</div>
									</Tab.Panel>
								))}
							</Tab.Panels>
						</>
					)}
				</Tab.Group>
			</div>
			<Script
				id={'role'}
				dangerouslySetInnerHTML={{
					__html: `
                const tabElements = document.querySelectorAll("[role='tab'], [role='tablist']");

tabElements.forEach(element => {
  element.removeAttribute("role");
  element.removeAttribute("aria-selected");
    element.removeAttribute("aria-orientation");
    element.removeAttribute("aria-controls");
});
document.getElementById('tablist').removeAttribute('aria-orientation');
                `,
				}}
			/>
		</section>
	)
}
