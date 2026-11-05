'use client'

import { CategoriesTableComponent } from '@/components/gestion/Categories/CategoriesTable.component'
import ErrorBoundary from '@/components/gestion/ErrorBoundary'
import type { CarteCourteStrapi, CategorieStrapi, PlatStrapi } from '@/lib/gestion/types'

export default function CategoriesWrapper({
	categoriesBase,
	session,
	dishes,
	menus,
	categoriesFromParent,
}: {
	categoriesBase: CategorieStrapi[]
	session: unknown
	dishes: PlatStrapi[]
	menus: CarteCourteStrapi[]
	categoriesFromParent: CategorieStrapi[]
}) {
	console.log('🟡 CategoriesWrapper rendering with props:', {
		categoriesBaseLength: categoriesBase?.length,
		sessionExists: !!session,
		dishesLength: dishes?.length,
		menusLength: menus?.length,
		categoriesFromParentLength: categoriesFromParent?.length,
	})

	return (
		<ErrorBoundary>
			<CategoriesTableComponent
				categoriesBase={categoriesBase}
				session={session}
				dishes={dishes}
				menus={menus}
				categoriesFromParent={categoriesFromParent}
			/>
		</ErrorBoundary>
	)
}
