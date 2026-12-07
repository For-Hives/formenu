'use client'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { useFilterStore } from '@/lib/carte/providers/useFilterStore'
import type { AvecRestaurant } from '@/lib/carte/types'

export function ButtonFilterComponents({ content_website_from_company }: AvecRestaurant) {
	const toggleFilterModal = useFilterStore(state => state.toggleFilterModal)

	return (
		<button
			type="button"
			aria-label={'Rechercher, filtrer et trier les plats'}
			className={`btn-nav border-${content_website_from_company?.color ?? 'blue'}-950`}
			onClick={() => {
				toggleFilterModal()
				// 	scroll to top
				window.scrollTo(0, 0)
			}}
		>
			<CustomSvgComponents
				url={'/icons/magnifying-glass.svg'}
				classNames={`h-[15px]! w-[15px]! bg-${content_website_from_company?.color ?? 'blue'}-950`}
			/>
		</button>
	)
}
