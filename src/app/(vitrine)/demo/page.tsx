import Image from 'next/image'

import { Button } from '@/components/vitrine/tailwind-ui/Button'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import carte from '@/images/vitrine/demo/carte.webp'
import plat from '@/images/vitrine/demo/plat.webp'
import reglagesCarte from '@/images/vitrine/demo/reglages-carte.webp'
import tableauDeBord from '@/images/vitrine/demo/tableau-de-bord.webp'
import { payload } from '@/lib/payload'
import { metaPage } from '@/lib/seo'

// Le restaurant de démonstration est lu à chaque requête (aucune base n'est nécessaire au build).
export const dynamic = 'force-dynamic'

const DEMO_PAR_DEFAUT = { slug: 'le-cormoran-bleu', nom: 'Le Cormoran Bleu' }

export const metadata = metaPage({
	titre: 'Démo de ForMenu : la carte du restaurant Le Cormoran Bleu',
	description:
		"Essayez ForMenu sur la carte du Cormoran Bleu, restaurant fictif : plats, allergènes et régimes, QR code et l'administration en images. Gratuit et open source.",
	chemin: '/demo',
})

/** Slug et nom du restaurant de démonstration activé (lecture avec les droits du public), ou ceux du seed. */
async function laDemo(): Promise<{ slug: string; nom: string }> {
	try {
		const p = await payload()
		const { docs } = await p.find({
			collection: 'companies',
			where: { and: [{ isDemo: { equals: true } }, { activated: { equals: true } }] },
			sort: 'id',
			limit: 1,
			depth: 0,
			overrideAccess: false,
			select: { slug: true, name: true },
		})
		const r = docs[0]
		return r?.slug ? { slug: r.slug, nom: r.name || DEMO_PAR_DEFAUT.nom } : DEMO_PAR_DEFAUT
	} catch {
		return DEMO_PAR_DEFAUT
	}
}

/** Adresse de la carte publique : FORMENU_URL_CARTE (lu à l'exécution), sinon NEXT_PUBLIC_URL, sinon app.formenu.fr. */
function urlCarte(slug: string) {
	const base = (process.env.FORMENU_URL_CARTE || process.env.NEXT_PUBLIC_URL || 'https://app.formenu.fr').replace(
		/\/+$/,
		''
	)
	return `${base}/${slug}`
}

const ECRANS = [
	{
		image: tableauDeBord,
		titre: 'Le tableau de bord',
		texte: 'Vos cartes en un clic : consultez celles qui existent ou créez-en une nouvelle.',
		alt: "Tableau de bord de l'administration ForMenu",
	},
	{
		image: carte,
		titre: 'Une carte et ses plats',
		texte: 'Activez ou désactivez un plat en un geste, ajoutez-en un nouveau, réglez ses dates de disponibilité.',
		alt: "Écran d'une carte dans l'administration ForMenu, avec ses plats",
	},
	{
		image: plat,
		titre: 'La fiche d’un plat',
		texte:
			'Nom, description, photo, ingrédients, prix, catégorie, allergènes et régimes : tout ce que vos clients voient.',
		alt: "Fiche d'un plat dans l'administration ForMenu",
	},
	{
		image: reglagesCarte,
		titre: 'Les réglages de la carte',
		texte: 'Titre, description, dates, image, fonds, couleur et polices : la carte est prête à être mise en ligne.',
		alt: "Réglages d'une carte dans l'administration ForMenu",
	},
]

export default async function Demo() {
	const demo = await laDemo()
	const lienCarte = urlCarte(demo.slug)
	return (
		<>
			<Header />
			<main>
				<Container className="mt-9">
					<div className="mx-auto max-w-2xl">
						<div className="text-sm text-slate-500">Démonstration</div>
						<h1 className="text-4xl font-bold tracking-tight text-slate-800 sm:text-5xl">Essayez ForMenu</h1>
						<p className="mt-6 text-base text-slate-600">
							Ouvrez la carte de « {demo.nom} », notre restaurant de démonstration (fictif), comme le ferait un client
							qui scanne le QR code sur sa table : filtres par régime et allergènes, recherche, panier.
						</p>
						<p className="mt-6 text-base text-slate-600">
							Le restaurateur, lui, gère tout depuis l&apos;administration présentée plus bas. ForMenu est gratuit et
							open source : créez votre compte et votre carte en quelques minutes.
						</p>
						<div className="mt-10 flex flex-wrap justify-start gap-x-6 gap-y-4">
							<Button href={lienCarte} color="blue" data-demo="carte">
								Voir la carte de démonstration
							</Button>
							<Button href="/admin/inscription" prefetch={false} variant="outline">
								Créer mon compte gratuitement
							</Button>
						</div>
					</div>
				</Container>
				<section aria-labelledby="administration" className="py-20 sm:py-32">
					<Container>
						<div className="mx-auto max-w-2xl md:text-center">
							<h2 id="administration" className="font-display text-3xl tracking-tight text-slate-900 sm:text-4xl">
								L&apos;administration en images
							</h2>
							<p className="mt-4 text-lg tracking-tight text-slate-700">
								Ces captures viennent de l&apos;administration de la démonstration. Vos cartes se gèrent de la même
								façon.
							</p>
						</div>
						<ul role="list" className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-2">
							{ECRANS.map(e => (
								<li key={e.titre}>
									<figure className="rounded-2xl bg-white p-4 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5">
										<Image
											src={e.image}
											alt={e.alt}
											sizes="(min-width: 1024px) 40rem, 100vw"
											className="w-full rounded-lg"
										/>
										<figcaption className="mt-4">
											<h3 className="font-display text-lg text-slate-900">{e.titre}</h3>
											<p className="mt-2 text-sm text-slate-700">{e.texte}</p>
										</figcaption>
									</figure>
								</li>
							))}
						</ul>
					</Container>
				</section>
			</main>
			<Footer />
		</>
	)
}
