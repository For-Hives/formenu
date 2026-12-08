'use client'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { type ArticlePanier, useCartStore } from '@/lib/carte/providers/useCartStore'
import type { AvecRestaurant } from '@/lib/carte/types'

export function ShoppingCartButtonAddComponents({
	newItem,
	nom,
	content_website_from_company,
}: AvecRestaurant & { newItem: ArticlePanier; nom?: string | null }) {
	// Set the value received from the local storage to a local state
	const addItem = useCartStore(state => state.addItem)

	return (
		<button
			type="button"
			aria-label={nom ? `Ajouter « ${nom} » au panier` : 'Ajouter au panier'}
			className={`btn-nav relative -z-10 border-${content_website_from_company?.color ?? 'blue'}-950`}
			onClick={() => {
				addItem(newItem)
			}}
		>
			<CustomSvgComponents
				url={'/icons/shopping_add.svg'}
				classNames={`bg-${content_website_from_company?.color ?? 'blue'}-950 h-[20px]! w-[20px]!`}
			/>
		</button>
	)
}
