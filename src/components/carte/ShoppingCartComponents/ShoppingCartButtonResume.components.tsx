'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { SpinnerComponents } from '@/components/carte/Spinner.components'
import { useCartStore } from '@/lib/carte/providers/useCartStore'
import type { AvecRestaurant } from '@/lib/carte/types'

export function ShoppingCartButtonResumeComponents({
	company_slug,
	content_website_from_company,
}: AvecRestaurant & { company_slug: string }) {
	const itemsInCart = useCartStore(state => state.itemsInCart)
	const countItemsInCart = useCartStore(state => state.countItemsInCart)
	const count = useCartStore(state => state.count)
	const [isLoading, setIsLoading] = useState(true)

	useEffect(() => {
		countItemsInCart()
		setIsLoading(false)
	}, [countItemsInCart, itemsInCart])

	return (
		<Link
			className={`btn-nav relative border-${content_website_from_company?.color ?? 'blue'}-950`}
			href={`/${company_slug}/cart`}
			aria-label={isLoading ? 'Voir le panier' : `Voir le panier (${count} ${count > 1 ? 'plats' : 'plat'})`}
		>
			{
				<>
					<h4
						className={`absolute -right-2 -top-2 z-30 flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold ${
							isLoading
								? 'scale-[0.85] transform'
								: `border border-${content_website_from_company?.color ?? 'blue'}-950 bg-white`
						}`}
					>
						{isLoading ? <SpinnerComponents size={'sm'} /> : <>{count}</>}
					</h4>
					<CustomSvgComponents
						url={'/icons/shopping.svg'}
						classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950`}
					/>
				</>
			}
		</Link>
	)
}
