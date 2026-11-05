// Contenu d'un article du blog (HTML issu de remark), repris de l'ancienne vitrine (src/components/Layout.jsx) :
// les images passent par next/image, les liens par next/link.
import parse, { type DOMNode, domToReact, type Element, type HTMLReactParserOptions } from 'html-react-parser'
import Image from 'next/image'
import Link from 'next/link'

const options: HTMLReactParserOptions = {
	replace: domNode => {
		if (domNode?.type === 'tag') {
			const { name, attribs } = domNode as Element

			if (name === 'img') {
				const { src, alt } = attribs
				return <Image src={src} alt={alt} width={500} height={500} />
			}

			if (name === 'a') {
				const { href } = attribs
				return (
					<Link href={href} className={'underline'}>
						{domToReact((domNode as Element).children as DOMNode[], options)}
					</Link>
				)
			}
		}

		return domNode
	},
}

export function ContenuArticle({ className, value }: { className?: string; value: string }) {
	const parsedContent = parse(value, options)

	return <div className={`${className ?? ''} layout-custom`}>{parsedContent}</div>
}
