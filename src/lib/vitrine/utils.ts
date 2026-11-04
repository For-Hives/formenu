// Repris de l'ancienne vitrine (formenu-front, src/utils/utils.js) : même date et même rendu Markdown.
import { remark } from 'remark'
import html from 'remark-html'

export function convertToStringDate(date: string | number | Date | null | undefined) {
	// Date longue en français, ex. « 1 décembre 2023 » (fuseau du serveur : TZ=Europe/Paris).
	const dateObject = new Date(date as string)
	const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }
	return dateObject.toLocaleDateString('fr-FR', options)
}

/**
 * Process markdown content
 * @param markdownContent
 * @returns {Promise<string>}
 */
export async function processMarkdown(markdownContent: string) {
	const result = await remark().use(html).process(markdownContent)
	return result.toString()
}
