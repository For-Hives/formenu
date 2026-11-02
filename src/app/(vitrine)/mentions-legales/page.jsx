import Link from 'next/link'

import { PageTexte } from '@/components/vitrine/PageTexte'

export const metadata = {
	title: { absolute: 'Mentions légales - ForMenu' },
	description: 'Mentions légales du site ForMenu (formenu.fr et app.formenu.fr).',
	alternates: { canonical: 'https://formenu.fr/mentions-legales' },
}

// Les champs « à compléter » sont des informations qu'Andy doit fournir : elles ne sont pas inventées.
export default function MentionsLegales() {
	return (
		<PageTexte titre="Mentions légales">
			<h2>Éditeur</h2>
			<p>
				Le site formenu.fr et la carte app.formenu.fr sont édités par Andy Cinquin et For-Hives.
				<br />
				Statut et numéro d&apos;immatriculation (SIREN) : à compléter.
				<br />
				Adresse : à compléter.
				<br />
				Contact :{' '}
				<Link href="mailto:contact@formenu.fr" className={'underline'}>
					contact@formenu.fr
				</Link>
			</p>
			<h2>Directeur de la publication</h2>
			<p>Andy Cinquin.</p>
			<h2>Hébergement</h2>
			<p>Hébergeur (nom, adresse, téléphone) : à compléter.</p>
			<h2>Données personnelles</h2>
			<p>
				Les clients d&apos;un restaurant consultent la carte sans compte. Le panier reste dans leur navigateur et
				n&apos;est jamais envoyé.
			</p>
			<p>
				Un compte restaurateur contient l&apos;adresse email, le nom et les informations du restaurant saisies par le
				restaurateur. Ces données servent seulement à faire fonctionner le service et ne sont ni vendues ni
				partagées. Pour les consulter, les corriger ou les supprimer, écrivez à contact@formenu.fr.
			</p>
			<p>La mesure d&apos;audience de ce site utilise Google Tag Manager et Umami.</p>
			<h2>Propriété intellectuelle et licence</h2>
			<p>
				Le code de ForMenu est publié sous licence MIT (
				<Link href="/open-source" className={'underline'}>
					détails
				</Link>
				), à l&apos;exception des composants dérivés de Tailwind UI, qui restent sous la licence Tailwind UI. Les
				cartes, textes et photos des restaurants appartiennent à leurs auteurs.
			</p>
		</PageTexte>
	)
}
