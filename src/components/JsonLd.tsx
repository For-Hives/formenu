import { jsonLdSur } from '@/lib/seo'

/** Données structurées schema.org (voir src/lib/seo.ts), en <script type="application/ld+json">. */
export function JsonLd({ donnees }: { donnees: unknown }) {
	// JSON sérialisé avec `<` échappé (jsonLdSur), pas du HTML.
	return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdSur(donnees) }} />
}
