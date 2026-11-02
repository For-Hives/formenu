import { NavComponents } from '@/components/carte/Layout/Nav.components'
import { ShoppingCartItemsListComponents } from '@/components/carte/ShoppingCartComponents/ShoppingCartItemsList.components'
import { getAllData_FromCompany, get_data_dishes } from '@/lib/carte/services/getData'

export default async function Page({ params }) {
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
