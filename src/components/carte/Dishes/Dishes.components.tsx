'use client'
import Image from 'next/image'
import { Suspense, useEffect, useState } from 'react'
import { AllergensComponents } from '@/components/carte/Dishes/Allergens.components'
import { ShoppingCartButtonAddComponents } from '@/components/carte/ShoppingCartComponents/ShoppingCartButtonAdd.components'
import SkeletonDishComponents from '@/components/carte/Skeletons/SkeletonComponent/SkeletonDish.components'
import type { AvecRestaurant, CarteDish } from '@/lib/carte/types'
import { formaterPrix } from '@/lib/prix'

export function DishesComponents({
	dish,
	cartView = false,
	content_website_from_company,
}: AvecRestaurant & { dish: CarteDish | undefined; cartView?: boolean }) {
	const [isExpanded, setIsExpanded] = useState(false)
	const [isClient, setIsClient] = useState(false)

	const image = dish?.type_dish?.icon?.url
	const photo = dish?.image?.url

	useEffect(() => {
		setIsClient(true)
	}, [])

	if (dish?.is_sidedish === true) {
		return null
	}

	return (
		<Suspense fallback={<SkeletonDishComponents />}>
			{/* is diet selected correspond to dish && allergens present */}
			{isClient && (
				<div
					className={`relative my-2 flex w-full items-center justify-center rounded-lg border-l-3 bg-gray-50 p-4 shadow-xl border-${dish?.type_dish?.color}`}
				>
					{!cartView && (
						<div className={'absolute -right-2 -top-2 z-10'}>
							<ShoppingCartButtonAddComponents
								content_website_from_company={content_website_from_company}
								newItem={{ id: dish?.id, quantity: 1, cartView: cartView }}
								nom={dish?.name}
							/>
						</div>
					)}

					<button
						key={dish?.id}
						type="button"
						aria-expanded={isExpanded}
						onClick={() => {
							//	expand this dish
							setIsExpanded(!isExpanded)
						}}
						className={`flex h-full w-full flex-col gap-4`}
					>
						<div className={`flex w-full items-center justify-start gap-4 ${cartView ? '' : 'pr-8'}`}>
							{image && <Image alt={''} src={image as string} width={25} height={25} className={'object-cover'} />}
							<h3 className={`font-bold text-gray-800 font-${content_website_from_company?.fonts_title}`}>
								{dish?.name}
							</h3>
						</div>
						{/* Photo et prix dépliés même sans description (ils n'apparaissaient qu'avec elle). */}
						{isExpanded && (dish?.description || photo || typeof dish?.price === 'number') && (
							<div className={`relative flex h-full w-full justify-between gap-6 ${photo ? 'min-h-32' : ''}`}>
								{/* Plat sans photo : pas d'image cassée, la description prend toute la largeur. */}
								{photo && (
									<>
										<div className={'absolute left-0 top-0 h-full w-full'}>
											<div className={'relative h-full w-5/12 gap-4'}>
												<Image
													src={photo}
													fill={true}
													sizes={'(max-width: 640px) 40vw, 320px'}
													alt={dish?.name ?? ''}
													className={'object-cover'}
												/>
											</div>
										</div>
										<div className={'w-5/12'} />
									</>
								)}
								<div className={`h-full ${photo ? 'w-7/12' : 'w-full'}`}>
									{dish?.description && <p className={'text-start text-sm text-gray-600'}>{dish.description}</p>}
									{typeof dish?.price === 'number' && (
										<p className={'text-end text-xs italic text-gray-700'}>{formaterPrix(dish.price)}</p>
									)}
								</div>
							</div>
						)}

						<div className={`flex h-full w-full items-end justify-between gap-8 pl-4 ${isExpanded ? 'py-4' : ''}`}>
							{(dish?.ingredients?.length as number) > 0 && (
								<div className={'w-full'}>
									<p
										className={`${
											isExpanded
												? 'text-center text-sm font-semibold text-gray-700'
												: 'text-start text-sm text-gray-700'
										} `}
									>
										{dish?.ingredients?.map((ingredient, index) => {
											return (
												<span key={ingredient.id}>
													{ingredient?.name}
													{index !== (dish?.ingredients?.length as number) - 1 && ', '}
												</span>
											)
										})}
									</p>
								</div>
							)}
							{!isExpanded && typeof dish?.price === 'number' && (
								<div className={'flex h-full flex-col items-end justify-end'}>
									<p className={'text-xs italic text-gray-700'}>{formaterPrix(dish.price)}</p>
								</div>
							)}
						</div>

						{isExpanded && dish?.dishes && dish.dishes.length > 0 && (
							<div className={'flex h-full w-full flex-col gap-2'}>
								<p className={'flex text-sm text-gray-700'}>Options possibles :</p>
								<ul className="flex flex-wrap gap-4">
									{dish.dishes.map(subDish => (
										<li key={subDish.id} className="rounded-sm bg-gray-100 px-3 py-1 italic">
											{subDish.name}
										</li>
									))}
								</ul>
							</div>
						)}

						{isExpanded && (
							<div className={'flex flex-col gap-2'}>
								<p className={'text-start text-sm text-gray-700'}>Allergènes présents dans le plat :</p>
								<div className={'flex flex-wrap justify-evenly gap-2'}>
									<AllergensComponents dish={dish!} />
								</div>
							</div>
						)}
					</button>
				</div>
			)}
		</Suspense>
	)
}
