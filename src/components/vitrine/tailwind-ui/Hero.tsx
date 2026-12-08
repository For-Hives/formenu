import Image from 'next/image'
import Link from 'next/link'

import { Button } from '@/components/vitrine/tailwind-ui/Button'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import illustration from '@/images/vitrine/Ilustration.webp'

export function Hero() {
	return (
		<Container className="mx-auto min-h-[calc((100vh-7.5rem))] max-w-7xl flex-col px-6 py-8 xl:flex xl:flex-row xl:items-center xl:gap-x-10 xl:px-8 min-[1850px]:max-w-full min-[1850px]:pl-64 min-[1850px]:pr-16">
			<div className="mx-auto max-w-2xl xl:mx-0 xl:flex-auto xl:gap-8">
				<div className={'flex w-full flex-col justify-center'}>
					<h1 className="relative mx-auto max-w-4xl text-center font-display text-3xl font-medium tracking-tight text-slate-900 sm:text-left sm:text-7xl">
						Un menu{' '}
						<span className="relative whitespace-nowrap text-formenu-indigo-600">
							<svg
								aria-hidden="true"
								viewBox="0 0 418 42"
								className="absolute left-0 top-2/3 h-[0.58em] w-full fill-formenu-indigo-300/70"
								preserveAspectRatio="none"
							>
								<path d="M203.371.916c-26.013-2.078-76.686 1.963-124.73 9.946L67.3 12.749C35.421 18.062 18.2 21.766 6.004 25.934 1.244 27.561.828 27.778.874 28.61c.07 1.214.828 1.121 9.595-1.176 9.072-2.377 17.15-3.92 39.246-7.496C123.565 7.986 157.869 4.492 195.942 5.046c7.461.108 19.25 1.696 19.17 2.582-.107 1.183-7.874 4.31-25.75 10.366-21.992 7.45-35.43 12.534-36.701 13.884-2.173 2.308-.202 4.407 4.442 4.734 2.654.187 3.263.157 15.593-.78 35.401-2.686 57.944-3.488 88.365-3.143 46.327.526 75.721 2.23 130.788 7.584 19.787 1.924 20.814 1.98 24.557 1.332l.066-.011c1.201-.203 1.53-1.825.399-2.335-2.911-1.31-4.893-1.604-22.048-3.261-57.509-5.556-87.871-7.36-132.059-7.842-23.239-.254-33.617-.116-50.627.674-11.629.54-42.371 2.494-46.696 2.967-2.359.259 8.133-3.625 26.504-9.81 23.239-7.825 27.934-10.149 28.304-14.005.417-4.348-3.529-6-16.878-7.066Z" />
							</svg>
							<span className="relative">numérique</span>
						</span>{' '}
						pour&nbsp;une&nbsp;toute nouvelle expérience&nbsp;!
					</h1>
					<div>
						<p className="sm:text-md mx-auto mt-6 max-w-2xl text-left text-sm tracking-tight text-slate-700">
							Vous voulez apporter quelque chose de nouveau à votre restaurant&nbsp;? Vous voulez gagner du temps&nbsp;?
						</p>
						<p className="sm:text-md mx-auto max-w-2xl text-left text-sm tracking-tight text-slate-700">
							Cette application est faite pour vous&nbsp;!
							<br />
							{/* apostrophe droite gardée telle quelle (texte de l'ancienne vitrine) */}
							L'expérience utilisateur est au cœur de votre application&nbsp;!
						</p>
					</div>
					<div className="mt-10 flex justify-start gap-x-6">
						{/* Page de démonstration de la v2 (lot L9) : carte du restaurant de démo et captures de l'admin. */}
						<Button href="/demo">Je veux une démo</Button>
						<Button href="mailto:contact@formenu.fr" variant="outline">
							Nous contacter
						</Button>
					</div>
				</div>
			</div>
			<div className="relative mt-16 sm:mt-24 xl:mt-0 min-[1850px]:pl-32">
				<Image src={illustration} alt={'Exemple application ForMenu carte de restaurant sur mesure'}></Image>
				{/* Badge posé dans la zone vide de l'écran d'admin (en bas à droite) : il ne masque ni la carte ni les boutons. */}
				<Link
					href="/open-source"
					className="group absolute bottom-[1%] right-[3%] sm:bottom-[12%] sm:right-[4%] inline-flex items-center gap-x-2 rounded-full bg-white py-1.5 pl-1.5 pr-3 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5 transition hover:ring-formenu-indigo-300 focus:outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-formenu-indigo-600 sm:gap-x-3 sm:py-2 sm:pl-2 sm:pr-5"
				>
					<span
						aria-hidden="true"
						className="flex h-6 w-6 items-center justify-center rounded-full bg-formenu-indigo-600 text-white sm:h-9 sm:w-9"
					>
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
							className="h-3.5 w-3.5 sm:h-5 sm:w-5"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="m17.25 6.75 5.25 5.25-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5"
							/>
						</svg>
					</span>
					<span className="flex flex-col text-left leading-tight">
						<span className="font-display text-xs font-medium text-slate-900 sm:text-base">
							<span className="text-formenu-indigo-600">Gratuit</span> et open source
						</span>
						<span className="hidden text-xs text-slate-700 group-hover:text-slate-900 sm:block">
							Licence MIT, code sur GitHub
						</span>
					</span>
				</Link>
			</div>
		</Container>
	)
}
