import Image from 'next/image'
import { CardBackgroundComponents } from '@/components/carte/Background/CardBackground.components'
import { PanierDuRestaurantComponents } from '@/components/carte/ShoppingCartComponents/PanierDuRestaurant.components'
import { get_data_dishes, getAllData_FromCompany } from '@/lib/carte/services/getData'
import type { AvecEnfants, ParamsRestaurant } from '@/lib/carte/types'

export async function generateMetadata({ params }: { params: ParamsRestaurant }) {
	// fetch data
	const { company } = await params
	const content_website_from_company = await getAllData_FromCompany(company)

	return {
		title: content_website_from_company?.metadata_title || 'ForMenu la carte digitale pour les restaurateurs',
		description:
			content_website_from_company?.metadata_description || "La carte qui s'adapte réellement à votre restaurant",
		// Adresse publique de la carte du restaurant (`/<slug>` sur le domaine de la carte, voir metadataBase).
		alternates: { canonical: `/${encodeURIComponent(content_website_from_company?.slug || company)}` },
	}
}

/*
 * Pas de loading.tsx dans la carte (carte/, [company]/, [category]/, cart/) : une limite Suspense au-dessus de ce
 * layout ou des pages envoyait l'en-tête de la réponse (200) avant que `notFound()` ne soit appelé, et un slug
 * inconnu ou une section inconnue répondait 200 au lieu de 404.
 */
export default async function Layout({ params, children }: AvecEnfants & { params: ParamsRestaurant }) {
	const { company } = await params
	const content_website_from_company = await getAllData_FromCompany(company)
	// Plats encore à la carte (même lecture que la page, partagée par cache()) : le panier enregistré n'en garde pas d'autre.
	const plats = (await get_data_dishes(company)).flatMap(d => (typeof d?.id === 'number' ? [d.id] : []))

	return (
		<section className={`px-2 py-24 sm:px-4 sm:py-20 font-${content_website_from_company?.fonts} text-gray-950`}>
			<PanierDuRestaurantComponents restaurant={content_website_from_company?.slug || company} plats={plats} />
			<div className={'flex w-full items-center justify-center gap-4 sm:gap-8'}>
				<Image
					src={`${content_website_from_company?.home_image?.url ?? '/logo.svg'}`}
					width={50}
					height={50}
					alt={''}
					className={'h-8 w-8 sm:h-12 sm:w-12'}
				/>
				<div className={'flex flex-col gap-1 sm:gap-2'}>
					<h1 className={`formenu-h1 font-${content_website_from_company?.fonts_title}`}>
						{`${content_website_from_company?.home_title}`}
					</h1>
					<h2
						className={`ml-4 font-${content_website_from_company?.fonts_title}`}
					>{`${content_website_from_company?.home_subtitle}`}</h2>
				</div>
			</div>
			<div className={'pt-16 sm:pt-20'}>
				{content_website_from_company?.home_background_images &&
					content_website_from_company?.home_background_images.length > 0 && (
						<>
							<CardBackgroundComponents
								placementClassName={'-z-10 -right-40 -top-48 rotate-15'}
								src={`${content_website_from_company?.home_background_images[0]?.url}`}
							/>
							<CardBackgroundComponents
								placementClassName={'-z-10 -left-40 top-1/2 rotate-30 translate-y-[-50%]'}
								src={`${content_website_from_company?.home_background_images[1]?.url}`}
							/>
							<CardBackgroundComponents
								placementClassName={'-z-10 right-8 -bottom-48 -rotate-15'}
								src={`${content_website_from_company?.home_background_images[2]?.url}`}
							/>
						</>
					)}
				{children}
			</div>
		</section>
	)
}
