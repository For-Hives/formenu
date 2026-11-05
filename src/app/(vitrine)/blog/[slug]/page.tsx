import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { JsonLd } from '@/components/JsonLd'
import { ContenuArticle } from '@/components/vitrine/ContenuArticle'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { payload } from '@/lib/payload'
import { articleBlog, dateIso, IMAGE_OG, metaPage, premiereImage, texteBrut } from '@/lib/seo'
import { lireArticle } from '@/lib/vitrine/blog'
import { convertToStringDate, processMarkdown } from '@/lib/vitrine/utils'

export const dynamic = 'force-dynamic'

const article = cache(async (slug: string) => lireArticle(await payload(), slug))

type ParamsArticle = Promise<{ slug: string }>

/** Description, image et date de l'article, pour les métadonnées et le JSON-LD. */
function resume(data: NonNullable<Awaited<ReturnType<typeof article>>>) {
	const { title, slug, date, excerpt, content } = data.attributes
	const image = premiereImage(content)
	return {
		titre: title,
		slug,
		date,
		description: texteBrut(excerpt || content),
		image: image ? { url: image, alt: title } : IMAGE_OG,
	}
}

export async function generateMetadata({ params }: { params: ParamsArticle }): Promise<Metadata> {
	const { slug } = await params
	const data = await article(slug)
	if (!data) return {}
	const r = resume(data)
	return metaPage({
		titre: r.titre,
		description: r.description,
		chemin: `/blog/${encodeURIComponent(r.slug)}`,
		type: 'article',
		image: r.image,
		publie: dateIso(r.date),
	})
}

export default async function Slug({ params }: { params: ParamsArticle }) {
	const { slug } = await params
	const articleData = await article(slug)
	// Ancienne vitrine : getStaticPaths avec fallback false, un slug inconnu répondait 404.
	if (!articleData) notFound()
	const contenu = await processMarkdown(articleData.attributes.content)
	const r = resume(articleData)

	return (
		<>
			<JsonLd donnees={articleBlog({ ...r, image: r.image.url })} />
			<Header></Header>
			<Container className="mt-9">
				<div className="mx-auto max-w-2xl">
					<div className="text-sm text-slate-500">{convertToStringDate(articleData.attributes.date)}</div>
					<h1 className="text-4xl font-bold tracking-tight text-slate-800 sm:text-5xl">
						{articleData.attributes.title}
					</h1>
					<div className={'flex flex-col'}>
						<div className={'prose my-8 xl:prose-lg'}>
							<ContenuArticle value={contenu} />
						</div>
					</div>
					<Footer alternativemode={true} />
				</div>
			</Container>
		</>
	)
}
