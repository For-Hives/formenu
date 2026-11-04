import Image from 'next/image'
import { CardBackgroundComponents } from '@/components/carte/Background/CardBackground.components'
import { getAllData_FromCompany } from '@/lib/carte/services/getData'
import type { AvecEnfants, ParamsRestaurant } from '@/lib/carte/types'

export async function generateMetadata({ params }: { params: ParamsRestaurant }) {
	// fetch data
	const content_website_from_company = await getAllData_FromCompany((await params).company)

	return {
		title: content_website_from_company?.metadata_title || 'ForMenu la carte digitale pour les restaurateurs',
		description:
			content_website_from_company?.metadata_description || "La carte qui s'adapte réellement à votre restaurant",
	}
}

export default async function Layout({ params, children }: AvecEnfants & { params: ParamsRestaurant }) {
	const content_website_from_company = await getAllData_FromCompany((await params).company)

	return (
		<section className={`px-2 py-24 sm:px-4 sm:py-20 font-${content_website_from_company?.fonts} text-gray-950`}>
			<div className={'flex w-full items-center justify-center gap-4 sm:gap-8'}>
				<Image
					src={`${content_website_from_company?.home_image?.url ?? '/logo.svg'}`}
					width={50}
					height={50}
					alt={'logo_restaurant'}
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
								alt={'Background restaurant'}
							/>
							<CardBackgroundComponents
								placementClassName={'-z-10 -left-40 top-1/2 rotate-30 translate-y-[-50%]'}
								src={`${content_website_from_company?.home_background_images[1]?.url}`}
								alt={'Background restaurant 2'}
							/>
							<CardBackgroundComponents
								placementClassName={'-z-10 right-8 -bottom-48 -rotate-15'}
								src={`${content_website_from_company?.home_background_images[2]?.url}`}
								alt={'Background restaurant 3'}
							/>
						</>
					)}
				{children}
			</div>
		</section>
	)
}
