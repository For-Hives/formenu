import { notFound } from 'next/navigation'
import { cache } from 'react'

import { ContenuArticle } from '@/components/vitrine/ContenuArticle'
import { Container } from '@/components/vitrine/tailwind-ui/Container'
import { Footer } from '@/components/vitrine/tailwind-ui/Footer'
import { Header } from '@/components/vitrine/tailwind-ui/Header'
import { payload } from '@/lib/payload'
import { lireArticle } from '@/lib/vitrine/blog'
import { convertToStringDate, processMarkdown } from '@/lib/vitrine/utils'

export const dynamic = 'force-dynamic'

const article = cache(async (slug: string) => lireArticle(await payload(), slug))

type ParamsArticle = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: ParamsArticle }) {
	const { slug } = await params
	const data = await article(slug)
	if (!data) return {}
	return {
		title: { absolute: data.attributes.title },
		description: data.attributes.excerpt || undefined,
		alternates: { canonical: `https://formenu.fr/blog/${data.attributes.slug}` },
	}
}

export default async function Slug({ params }: { params: ParamsArticle }) {
	const { slug } = await params
	const articleData = await article(slug)
	// Ancienne vitrine : getStaticPaths avec fallback false, un slug inconnu répondait 404.
	if (!articleData) notFound()
	const contenu = await processMarkdown(articleData.attributes.content)

	return (
		<>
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
