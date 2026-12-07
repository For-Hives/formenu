import Link from 'next/link'
import Photos from '@/components/vitrine/tailwind-ui/blog/Photos'
import Resume from '@/components/vitrine/tailwind-ui/blog/Resume'
import SocialLink from '@/components/vitrine/tailwind-ui/blog/SocialLink'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { InstagramIcon, LinkedInIcon } from '@/components/vitrine/tailwind-ui/SocialIcons'
import { payload } from '@/lib/payload'
import { metaPage } from '@/lib/seo'
import { lireArticles } from '@/lib/vitrine/blog'
import { convertToStringDate } from '@/lib/vitrine/utils'

// Lu à chaque requête, comme l'ancien getServerSideProps : un article publié dans /cms apparaît aussitôt.
export const dynamic = 'force-dynamic'

const TITRE = 'Le blog de ForMenu, la carte digitale gratuite et open source'

export const metadata = metaPage({
	titre: 'Blog ForMenu : nouveautés, conseils et coulisses du projet',
	description:
		'Les nouvelles de ForMenu, la carte digitale gratuite et open source des restaurants : lancement de la v2, conseils pour votre carte, coulisses du projet.',
	chemin: '/blog',
})

/**
 * Blog page
 */
export default async function Blog() {
	const articles = await lireArticles(await payload())
	return (
		<>
			<Header />
			<Container className="mt-9">
				<div className="max-w-2xl">
					<h1 className="text-4xl font-bold tracking-tight text-slate-800 sm:text-5xl">{TITRE}</h1>
					<p className="mt-6 text-base text-slate-600">
						Nous sommes l’équipe de ForMenu, une équipe de jeune entrepreneur passionnés, basés à Nantes, dans ce blog
						nous vous donnerons des conseils et nous parlerons de nos dernières actualités, ainsi que de nos derniers
						changelogs et notre Roadmap générale !
					</p>
					<div className="mt-6 flex gap-6">
						<SocialLink
							href="https://www.instagram.com/formenu.fr/"
							aria-label="Suivez ForMenu sur Instagram"
							icon={InstagramIcon}
						/>

						<SocialLink
							href="https://www.linkedin.com/company/formenu/"
							aria-label="Suivez ForMenu on LinkedIn"
							icon={LinkedInIcon}
						/>
					</div>
				</div>
			</Container>
			<Photos />
			<Container className="mt-24 md:mt-28">
				<div className="mx-auto grid max-w-xl grid-cols-1 gap-y-20 lg:max-w-none lg:grid-cols-2">
					<div className="flex flex-col gap-16">
						{articles.map(article => (
							<div key={article.id}>
								<h2 className="text-sm text-slate-500">{convertToStringDate(article.attributes.date)}</h2>
								<h3 className="text-sm text-slate-500">{article.attributes.title}</h3>
								{/* L'extrait est affiché tel qu'il est saisi, comme dans l'ancienne vitrine (seul le
								    super-admin écrit le blog). */}
								<div
									dangerouslySetInnerHTML={{
										__html: article.attributes.excerpt,
									}}
								/>
								<Link
									className={'flex items-center text-sm font-medium text-indigo-900'}
									href={`/blog/${article.attributes.slug}`}
								>
									{"Lire l'article"}
									<span className="material-icons-round mt-1 text-base text-indigo-900">chevron_right</span>
								</Link>
							</div>
						))}
					</div>
					<div className="space-y-10 lg:pl-16 xl:pl-24">
						<Resume />
					</div>
				</div>
				<div className="flex w-full justify-center">
					<Footer alternativemode={true} />
				</div>
			</Container>
		</>
	)
}
