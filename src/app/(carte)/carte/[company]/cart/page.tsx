import { NavComponents } from '@/components/carte/Layout/Nav.components'
import { ShoppingCartItemsListComponents } from '@/components/carte/ShoppingCartComponents/ShoppingCartItemsList.components'
import { get_data_dishes, getAllData_FromCompany } from '@/lib/carte/services/getData'
import type { ParamsRestaurant } from '@/lib/carte/types'

// Le panier d'un client n'a rien à faire dans un moteur de recherche (adresse canonique : la carte, voir le layout).
export const metadata = { robots: { index: false, follow: true } }

export default async function Page({ params }: { params: ParamsRestaurant }) {
	const { company } = await params
	const content_website_from_company = await getAllData_FromCompany(company)
	const dishes = await get_data_dishes(company)

	return (
		<>
			<NavComponents company_slug={company} />
			<div className={'container-menu'}>
				<div className={`container-sub-menus`}>
					<ShoppingCartItemsListComponents
						dishes={dishes}
						content_website_from_company={content_website_from_company}
					/>
				</div>
			</div>
		</>
	)
}
