import Link from 'next/link'
import { Fragment } from 'react'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { getSectionsByMenu } from '@/lib/carte/services/getData'

export async function MenusLinksComponents({ company_slug }: { company_slug: string }) {
	const groupes = await getSectionsByMenu(company_slug)
	// v2 : un restaurant à plusieurs cartes voit ses sections carte par carte, sous le titre de chaque carte. Avec une
	// seule carte, rien ne change (aucun titre, mêmes liens).
	const titres = groupes.length > 1

	return (
		<>
			{groupes.map(({ carte, sections }) => (
				<Fragment key={carte.id}>
					{titres && carte.title && (
						<h2 className={'mt-4 max-w-sm text-center text-lg font-semibold text-blue-950 first:mt-0'}>
							{carte.title}
						</h2>
					)}
					{sections.map(record => (
						<Link
							className={`btn-alt-primary border-blue-950 text-blue-950`}
							key={record.id}
							href={`/${company_slug}/${record.id}`}
						>
							{/* Une catégorie sans icône (possible depuis l'admin, lot L7) faisait planter la carte. */}
							{record.icon?.url && <CustomSvgComponents url={record.icon.url} classNames={'bg-blue-950'} />}
							<span className={'font-medium'}>{record.name}</span>
						</Link>
					))}
				</Fragment>
			))}
		</>
	)
}
