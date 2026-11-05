'use client'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { useCartStore } from '@/lib/carte/providers/useCartStore'
import type { AvecRestaurant } from '@/lib/carte/types'

export function ShoppingCartButtonClearComponents({ content_website_from_company }: AvecRestaurant) {
	const resetCart = useCartStore(state => state.resetCart)

	return (
		<button
			type="button"
			aria-label={'Vider le panier'}
			className={`btn-nav relative z-30 border-${content_website_from_company?.color ?? 'blue'}-950`}
			onClick={() => resetCart()}
		>
			<CustomSvgComponents
				url={'/icons/shopping_clear.svg'}
				classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950`}
			/>
		</button>
	)
}
