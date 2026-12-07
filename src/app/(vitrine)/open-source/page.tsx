import Link from 'next/link'

import { PageTexte } from '@/components/vitrine/PageTexte'
import { metaPage } from '@/lib/seo'

const DEPOT = 'https://github.com/For-Hives/formenu'

export const metadata = metaPage({
	titre: 'ForMenu est gratuit et open source (licence MIT)',
	description:
		'ForMenu, la carte digitale des restaurants, est gratuit et open source sous licence MIT : carte publique, administration et site réunis dans un seul dépôt.',
	chemin: '/open-source',
})

export default function OpenSource() {
	return (
		<PageTexte surtitre="Licence MIT" titre="Gratuit et open source">
			<p>
				ForMenu est désormais <strong>gratuit</strong> pour tous les restaurants : plus d&apos;abonnement, plus de
				formule, plus de paiement. Les anciennes formules (Commis, Second et Chef) sont toutes à 0&nbsp;€, avec les
				mêmes fonctionnalités. Les prix de vos plats restent bien sûr ceux que vous fixez.
			</p>
			<h2>Le code est ouvert</h2>
			<p>
				Tout le code de ForMenu est publié sous licence MIT dans un seul dépôt :{' '}
				<Link href={DEPOT} className={'underline'}>
					For-Hives/formenu
				</Link>
				. Il contient la carte publique (app.formenu.fr), l&apos;administration des restaurateurs et ce site.
			</p>
			<ul>
				<li>Vous pouvez lire le code, l&apos;installer chez vous, le modifier et le redistribuer.</li>
				<li>La licence MIT demande seulement de garder la mention de copyright et le texte de la licence.</li>
				<li>Le logiciel est fourni tel quel, sans garantie.</li>
			</ul>
			<h2>Une exception : les composants Tailwind UI</h2>
			<p>
				Certaines sections de ce site (accueil, tarifs, blog) sont dérivées de modèles Tailwind UI. Elles restent sous
				la licence Tailwind UI, pas sous MIT, et sont rangées à part dans le dépôt (
				<code>src/components/vitrine/tailwind-ui/</code>, licence dans <code>licenses/tailwind-ui.md</code>). Pour les
				réutiliser ailleurs, il faut votre propre licence Tailwind UI.
			</p>
			<h2>Commencer</h2>
			<p>
				Créez votre compte et votre restaurant en quelques secondes depuis la{' '}
				<Link href="/admin/inscription" className={'underline'}>
					page d&apos;inscription
				</Link>
				, ou écrivez-nous à{' '}
				<Link href="mailto:contact@formenu.fr" className={'underline'}>
					contact@formenu.fr
				</Link>
				. Les suggestions et corrections sont les bienvenues sur{' '}
				<Link href={`${DEPOT}/issues`} className={'underline'}>
					GitHub
				</Link>
				.
			</p>
		</PageTexte>
	)
}
