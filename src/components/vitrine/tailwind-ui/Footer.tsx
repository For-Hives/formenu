import { Logo } from '@/components/vitrine/Logo'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { NavLink } from '@/components/vitrine/tailwind-ui/NavLink'

export function Footer(props: { alternativemode?: boolean }) {
	const alternativemode = props.alternativemode

	return (
		<footer className={alternativemode ? 'bg-transparent' : 'bg-slate-50'}>
			<Container>
				<div className="py-16">
					<Logo className="mx-auto h-10 w-auto" />
					<nav className="mt-10 text-sm" aria-label="quick links">
						<div className="-my-1 flex flex-wrap justify-center gap-x-6">
							<NavLink href="/#features">Fonctionnalités</NavLink>
							<NavLink href="/#pricing">Prix</NavLink>
							<NavLink href="/blog">Blog</NavLink>
							<NavLink href="mailto:contact@formenu.fr">Contact</NavLink>
							{/* Le programme d'apport d'affaires (page gardée) n'est plus dans la navigation : ForMenu est gratuit.
							    Les deux liens qui le remplacent tiennent dans sa largeur : le pied de page garde le même nombre de lignes. */}
							<NavLink href="/open-source">Open source</NavLink>
							<NavLink href="/mentions-legales">Légal</NavLink>
						</div>
					</nav>
				</div>
				<div className="flex flex-col items-center border-t border-slate-400/10 py-10 sm:flex-row-reverse sm:justify-between">
					<p className="mt-6 text-sm text-slate-500 sm:mt-0">
						Copyright &copy; {new Date().getFullYear()} ForMenu. Tous droits réservés.
					</p>
				</div>
			</Container>
		</footer>
	)
}
