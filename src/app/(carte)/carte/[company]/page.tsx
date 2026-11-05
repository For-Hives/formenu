import { LanguageSwitchComponents } from '@/components/carte/LanguageSwitch.components'
import { MenusLinksComponents } from '@/components/carte/MenusLinks.components'
import type { ParamsRestaurant } from '@/lib/carte/types'

export default async function Page({ params }: { params: ParamsRestaurant }) {
	const { company } = await params

	return (
		<div className={'container-menus'}>
			<nav className={'pointer-events-none fixed left-0 top-0 h-screen w-screen select-none pb-16 md:pb-0'}>
				<div className={'grid h-full w-full grid-cols-1'}>
					<div className={'col-span-1 flex flex-col items-end justify-between gap-32 p-4 md:p-8'}>
						<LanguageSwitchComponents />
					</div>
				</div>
			</nav>
			<MenusLinksComponents company_slug={company} />
		</div>
	)
}
