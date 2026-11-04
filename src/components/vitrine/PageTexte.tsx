// Page de texte de la vitrine (open source, mentions légales) : même mise en page qu'un article du blog
// (en-tête, colonne max-w-2xl, typographie prose, pied de page transparent).

import type { ReactNode } from 'react'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'

export function PageTexte({
	surtitre,
	titre,
	children,
}: {
	surtitre?: ReactNode
	titre: ReactNode
	children: ReactNode
}) {
	return (
		<>
			<Header />
			<Container className="mt-9">
				<div className="mx-auto max-w-2xl">
					{surtitre ? <div className="text-sm text-slate-500">{surtitre}</div> : null}
					<h1 className="text-4xl font-bold tracking-tight text-slate-800 sm:text-5xl">{titre}</h1>
					<div className={'flex flex-col'}>
						<div className={'prose my-8 xl:prose-lg'}>
							<div className="layout-custom">{children}</div>
						</div>
					</div>
					<Footer alternativemode={true} />
				</div>
			</Container>
		</>
	)
}
