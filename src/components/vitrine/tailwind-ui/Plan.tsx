import clsx from 'clsx'
import { Button } from '@/components/vitrine/tailwind-ui/Button'
import { CheckIcon } from '@/components/vitrine/tailwind-ui/CheckIcon'

/** Ligne d'un plan : une fonctionnalité qui existe, ou une promesse pas encore faite (badge « bientôt »). */
export type Fonctionnalite = string | { texte: string; bientot: true }

export function Plan({
	name,
	description,
	href,
	features,
	featured = false,
}: {
	name: string
	/** Ancien prix (2023), plus affiché depuis le 05/11/2026. */
	price?: string
	description: string
	href: string
	features: Fonctionnalite[]
	featured?: boolean
}) {
	return (
		<section
			className={clsx(
				'flex flex-col rounded-3xl px-6 py-8 sm:px-8',
				featured
					? ' bg-formenu-indigo-600 py-8 lg:order-none'
					: 'border border-2 border-formenu-indigo-600 lg:border-none lg:bg-transparent lg:py-8'
			)}
		>
			<h3 className="mt-5 font-display text-lg text-white">{name}</h3>
			<p className={clsx('mt-2 text-base', featured ? 'text-white' : 'text-slate-400')}>{description}</p>
			<ul
				role="list"
				className={clsx('order-last mt-10 flex flex-col gap-y-3 text-sm', featured ? 'text-white' : 'text-slate-200')}
			>
				{features.map(feature => {
					const texte = typeof feature === 'string' ? feature : feature.texte
					const bientot = typeof feature !== 'string'
					return (
						<li key={texte} className="flex">
							{/* Coche estompée : la fonctionnalité n'est pas encore dans ForMenu. */}
							<CheckIcon className={clsx(featured ? 'text-white' : 'text-slate-400', bientot && 'opacity-40')} />
							<span className="ml-4">
								{texte}
								{bientot && (
									<>
										<span className="sr-only">, </span>{' '}
										<span
											className={clsx(
												'ml-1 inline-block whitespace-nowrap rounded-full px-2 align-middle text-xs font-medium ring-1 ring-inset',
												featured
													? 'bg-formenu-indigo-800 text-white ring-white/30'
													: 'bg-formenu-indigo-400/10 text-formenu-indigo-200 ring-formenu-indigo-400/40'
											)}
										>
											bientôt
										</span>
									</>
								)}
							</span>
						</li>
					)
				})}
			</ul>
			<Button
				href={href}
				prefetch={false}
				id={`pricing-${name}`}
				variant={featured ? 'solid' : 'outline'}
				color="white"
				className={`mt-8${featured ? '' : ' bg-formenu-indigo-600 lg:bg-transparent'}`}
				aria-label={`Créer un compte, formule ${name}`}
			>
				{"ça m'intéresse\u00A0!"}
			</Button>
		</section>
	)
}
