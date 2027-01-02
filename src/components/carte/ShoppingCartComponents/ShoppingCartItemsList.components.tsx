'use client'
import { useEffect, useState } from 'react'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { DishesComponents } from '@/components/carte/Dishes/Dishes.components'
import { SpinnerComponents } from '@/components/carte/Spinner.components'

import { useCartStore } from '@/lib/carte/providers/useCartStore'
import type { AvecRestaurant, CarteDish } from '@/lib/carte/types'

/**
 * `dishes` are all the dishes of the company. They are loaded on the server
 * (see app/(carte)/carte/[company]/cart/page.tsx): this component must not call the API itself.
 */
export function ShoppingCartItemsListComponents({
	dishes,
	content_website_from_company,
}: AvecRestaurant & { dishes: CarteDish[] }) {
	const countItemsInCart = useCartStore(state => state.countItemsInCart)
	const count = useCartStore(state => state.count)
	const increaseQuantity = useCartStore(state => state.increaseQuantity)
	const decreaseQuantity = useCartStore(state => state.decreaseQuantity)
	const itemsInCart = useCartStore(state => state.itemsInCart)
	const [_isLoading, setIsLoading] = useState(true)

	const itemInfo = (item: number | undefined) => {
		if (!dishes?.length) return
		return dishes.find(dish => dish?.id?.toString() === item?.toString())
	}

	useEffect(() => {
		countItemsInCart()
		setIsLoading(false)
	}, [countItemsInCart, itemsInCart])

	return (
		<div className={'flex w-full flex-col gap-6'}>
			<h2 className={'font-bold'}>Les plats dans votre panier ({count})</h2>
			{dishes?.length ? (
				<>
					{itemsInCart?.length ? (
						itemsInCart.map((item, index) => {
							return (
								<div key={index} className={`${itemInfo(item?.id) ? 'block' : 'hidden'}`}>
									<div className={'relative flex w-full items-center justify-start'}>
										<DishesComponents
											dish={itemInfo(item?.id)}
											cartView={true}
											content_website_from_company={content_website_from_company}
										/>
										{/* third possibility */}
										<div
											className={
												'absolute -right-2 -top-2 flex h-8 items-center justify-center gap-4 rounded-lg border border-gray-300 bg-white shadow-sm'
											}
										>
											<button
												type="button"
												aria-label={
													item?.quantity === 1
														? `Retirer « ${itemInfo(item?.id)?.name ?? 'ce plat'} » du panier`
														: `Enlever un « ${itemInfo(item?.id)?.name ?? 'plat'} »`
												}
												className={
													'flex h-full items-center justify-center rounded-l-lg bg-gray-200/50 px-3 py-2 text-xs'
												}
												onClick={() => {
													decreaseQuantity(item)
												}}
											>
												<div className={'flex h-full w-full items-center justify-center'}>
													{item?.quantity === 1 ? (
														<CustomSvgComponents
															url={'/icons/bin.svg'}
															classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950 h-[14px]! w-[14px]!`}
														/>
													) : (
														<CustomSvgComponents
															url={'/icons/minus.svg'}
															classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950 h-[14px]! w-[14px]!`}
														/>
													)}
												</div>
											</button>
											<div className={'flex items-center justify-center'}>
												<p className={`text-xs font-bold text-${content_website_from_company?.color ?? 'blue'}-950`}>
													{item?.quantity}
												</p>
											</div>
											<button
												type="button"
												aria-label={`Ajouter un « ${itemInfo(item?.id)?.name ?? 'plat'} »`}
												className={
													'flex h-full items-center justify-center rounded-r-lg bg-gray-200/50 px-3 py-2 text-xs'
												}
												onClick={() => {
													increaseQuantity(item)
												}}
											>
												<div className={'flex h-full w-full items-center justify-center'}>
													<CustomSvgComponents
														url={'/icons/plus.svg'}
														classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950 h-[14px]! w-[14px]!`}
													/>
												</div>
											</button>
										</div>
									</div>
								</div>
							)
						})
					) : (
						<div className={'flex w-full items-center justify-start'}>
							<p className={'text-xs italic'}>{`Il n'y a rien dans votre panier !`}</p>
						</div>
					)}
				</>
			) : (
				<>
					<SpinnerComponents />
				</>
			)}
		</div>
	)
}
