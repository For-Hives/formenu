import Link from 'next/link'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { get_data_companies } from '@/lib/carte/services/getData'

export async function CompaniesLinksComponents() {
	const data = await get_data_companies()

	return (
		<>
			{data?.map(record => {
				return (
					<Link
						className={`btn-alt-primary border-blue-950 text-blue-950`}
						key={record.id}
						href={`/${record.slug}`}
					>
						{/* Restaurant sans logo (liste publique) : même place, sans masque vers « /undefined ». */}
						{record?.home_image?.url ? (
							<CustomSvgComponents
								url={record.home_image.url}
								classNames={'bg-blue-950'}
							/>
						) : (
							<div className={'h-[20px] w-[20px]'} />
						)}
						<span className={'font-medium'}>{record.name}</span>
					</Link>
				)
			})}
		</>
	)
}
