import Link from 'next/link'

import { idGtm } from '@/components/vitrine/Document'
import { PageTexte } from '@/components/vitrine/PageTexte'
import { metaPage } from '@/lib/seo'

export const metadata = metaPage({
	titre: 'Mentions légales de ForMenu',
	description:
		'Mentions légales de ForMenu (formenu.fr et app.formenu.fr) : éditeur, hébergement, stockage des données en Europe, propriété intellectuelle et contact.',
	chemin: '/mentions-legales',
})

/*
 * Mêmes informations que les mentions légales des autres sites d'Andy de la même pile (my-makeup.fr, même serveur
 * Coolify). Éditeur : fiche SIRENE de l'entreprise individuelle (recherche-entreprises.api.gouv.fr, relue le
 * 03/11/2026 : siège actif, SIRET 880 505 276 00035). Hébergeur : netcup GmbH, impressum de netcup.de relu le
 * 03/11/2026 (le serveur Coolify de formenu.fr est un serveur netcup en Allemagne : DNS inverse en goodsrv.de ; l'application
 * et sa base Postgres y tournent). Fichiers : Cloudflare R2, bucket « formenu-v2-media » à l'emplacement WEUR (Europe de
 * l'Ouest, vérifié le 05/11/2026), adresse tirée de la politique de confidentialité de Cloudflare (03/11/2026). Emails :
 * Resend (src/payload.config.ts, docs/deploiement-coolify.md). Même formulation que la FAQ « Et en termes de RGPD ? »
 * (src/components/vitrine/tailwind-ui/Faqs.tsx) : décision d'Andy du 05/11/2026, « toutes les données sont stockées en Europe ».
 */
export default function MentionsLegales() {
	return (
		<PageTexte titre="Mentions légales">
			<h2>Éditeur</h2>
			<p>
				Le site formenu.fr et la carte app.formenu.fr sont édités par Andy Cinquin, entreprise individuelle.
				<br />
				SIREN : 880 505 276
				<br />
				SIRET : 880 505 276 00035
				<br />
				Adresse : 1250 Chemin de la Renouillere, 74140 Sciez, France
				<br />
				Email :{' '}
				<Link href="mailto:contact@formenu.fr" className={'underline'}>
					contact@formenu.fr
				</Link>
				<br />
				Téléphone : +33 6 21 58 26 84
			</p>
			<h2>Directeur de la publication</h2>
			<p>Andy Cinquin.</p>
			<h2>Hébergement</h2>
			<p>
				netcup GmbH
				<br />
				Emmy-Noether-Straße 10, 76131 Karlsruhe, Allemagne
				<br />
				Téléphone : +49 721 7540755-0
				<br />
				<Link href="https://www.netcup.com" className={'underline'}>
					www.netcup.com
				</Link>
			</p>
			<p>L&apos;application et sa base de données sont hébergées sur ce serveur, en Allemagne.</p>
			<h2>Sous-traitants techniques</h2>
			<p>
				Toutes les données sont stockées en Europe. Les sous-traitants ci-dessous ne reçoivent que ce qui est nécessaire
				à leur service :
			</p>
			<ul>
				<li>
					hébergement de l&apos;application et de sa base de données : netcup GmbH (voir ci-dessus), en Allemagne ;
				</li>
				<li>
					stockage des images (photos des plats, logos, icônes) : Cloudflare R2, dans un espace situé en Europe de
					l&apos;Ouest, chez Cloudflare, Inc., 101 Townsend St, San Francisco, CA 94107, États-Unis (
					<Link href="https://www.cloudflare.com" className={'underline'}>
						www.cloudflare.com
					</Link>
					) ;
				</li>
				<li>
					envoi des emails du service (confirmation d&apos;adresse, mot de passe oublié) : Resend, depuis sa région
					Europe (Irlande), chez Resend, Inc., États-Unis (
					<Link href="https://resend.com" className={'underline'}>
						resend.com
					</Link>
					), qui reçoit l&apos;adresse du destinataire et le message pour l&apos;envoyer.
				</li>
			</ul>
			<h2>Données personnelles</h2>
			<p>
				Les clients d&apos;un restaurant consultent la carte sans compte. Le panier reste dans leur navigateur et
				n&apos;est jamais envoyé.
			</p>
			<p>
				Un compte restaurateur contient l&apos;adresse email, le nom et les informations du restaurant saisies par le
				restaurateur. Ces données servent seulement à faire fonctionner le service : elles ne sont ni revendues ni
				utilisées à des fins commerciales, et ne sont pas transmises à des tiers en dehors des sous-traitants techniques
				ci-dessus. Pour les consulter, les corriger ou les supprimer, écrivez à contact@formenu.fr.
			</p>
			<p>
				{idGtm()
					? "La mesure d'audience de ce site utilise Google Tag Manager et Umami."
					: "La mesure d'audience de ce site utilise Umami, sans cookie."}
			</p>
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
