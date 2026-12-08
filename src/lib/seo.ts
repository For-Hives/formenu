/*
 * Référencement et partage (05/11/2026, lancement de la v2 gratuite et open source).
 *
 * - metaPage() : métadonnées COMPLÈTES d'une page (title, description, canonique, Open Graph, Twitter). Next fusionne
 *   les métadonnées des segments en surface : un `openGraph` posé par une page remplace tout celui du layout (image,
 *   site_name, locale compris), et og:title n'est jamais déduit de `title`. Chaque page passe donc par cette fonction.
 * - Données structurées JSON-LD (schema.org) : Organization, WebSite, SoftwareApplication (accueil), BlogPosting
 *   (articles). Rendues par src/components/JsonLd.tsx.
 *
 * Domaine de la vitrine : SITE (https://formenu.fr), fixe. Les pages statiques (/, /open-source, /mentions-legales)
 * sont rendues au build, où SERVER_URL n'existe pas (Dockerfile) : une adresse lue dans l'environnement y serait
 * figée au hasard du build. La préproduction (beta.formenu.fr) est en noindex (src/lib/indexation.ts) : ses
 * canoniques vers formenu.fr ne gênent pas. Domaine de la carte : baseCarte() (FORMENU_URL_CARTE), lu à chaque
 * requête, la carte étant toujours rendue à la demande.
 */
import type { Metadata, Viewport } from 'next'

/** Adresse canonique de la vitrine (et de l'admin), sans `/` final. */
export const SITE = 'https://formenu.fr'
export const NOM = 'ForMenu'
export const DEPOT = 'https://github.com/For-Hives/formenu'
const AUTEUR = { nom: 'Andy Cinquin', url: 'https://andy-cinquin.com' }

/** Image de partage par défaut (scripts/demo/image-og.mjs). Nom nouveau : les réseaux gardent l'ancienne en cache. */
export const IMAGE_OG = {
	url: '/images/og-formenu-v2.png',
	width: 1200,
	height: 630,
	alt: 'ForMenu, la carte digitale gratuite et open source pour les restaurants',
	type: 'image/png',
} as const

/** Logo carré en PNG (les moteurs ne prennent pas le SVG pour le logo d'une organisation). */
const LOGO_PNG = '/android-chrome-512x512.png'

/** Accueil de la vitrine : titre et description de référence (ils servent aussi au JSON-LD). */
export const TITRE_ACCUEIL = 'ForMenu : carte de restaurant gratuite et open source'
export const DESCRIPTION_ACCUEIL =
	'ForMenu, la carte digitale gratuite et open source des restaurants : QR code, allergènes et régimes, mise à jour instantanée et tutoriel guidé pour démarrer.'

/** Icônes, manifeste : communs aux trois layouts racines (vitrine, carte, admin) et à la 404. */
export const ICONES: Pick<Metadata, 'icons' | 'manifest'> = {
	icons: {
		icon: [
			{ url: '/favicon.ico', sizes: 'any' },
			{ url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
			{ url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
		],
		apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
	},
	manifest: '/site.webmanifest',
}

/** Viewport commun (theme-color : même blanc que public/site.webmanifest et que le fond des pages). */
export const VIEWPORT: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' }

type Image = { url: string; width?: number; height?: number; alt?: string; type?: string }

export interface OptionsPage {
	titre: string
	description: string
	/** Chemin de la page (`/blog/x`), résolu sur le metadataBase du layout : og:url, et canonique si indexable. */
	chemin: string
	type?: 'website' | 'article'
	image?: Image
	/** Article : date de publication (ISO 8601). */
	publie?: string | null
	/** Page à ne pas indexer : pas de canonique, `robots` posé. */
	noindex?: boolean
	/** Carte Twitter : `summary` pour une image carrée (logo d'un restaurant). */
	carteTwitter?: 'summary' | 'summary_large_image'
}

/** Métadonnées complètes d'une page (voir l'en-tête du fichier). */
export function metaPage({
	titre,
	description,
	chemin,
	type = 'website',
	image = IMAGE_OG,
	publie,
	noindex,
	carteTwitter = 'summary_large_image',
}: OptionsPage): Metadata {
	const images = [image]
	const commun = { url: chemin, title: titre, description, siteName: NOM, locale: 'fr_FR', images }
	return {
		title: { absolute: titre },
		description,
		...(noindex ? { robots: { index: false, follow: true } } : { alternates: { canonical: chemin } }),
		openGraph:
			type === 'article'
				? {
						...commun,
						type: 'article',
						...(publie ? { publishedTime: publie } : {}),
						authors: [AUTEUR.url],
					}
				: { ...commun, type: 'website' },
		twitter: { card: carteTwitter, title: titre, description, images },
	}
}

/** Texte brut d'un extrait Markdown (gras, liens, titres…), coupé à `max` caractères sur un mot. */
export function texteBrut(markdown: string | null | undefined, max = 160): string {
	const t = (markdown ?? '')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`#>~]+/g, '')
		.replace(/\s+/g, ' ')
		.trim()
	if (t.length <= max) return t
	const coupe = t.slice(0, max - 1)
	return `${coupe.slice(0, Math.max(coupe.lastIndexOf(' '), 0) || coupe.length).replace(/[\s,;:.]+$/, '')}…`
}

/** Première image d'un contenu Markdown (`![...](url)`), ou null. */
export function premiereImage(markdown: string | null | undefined): string | null {
	return /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?[^)]*\)/.exec(markdown ?? '')?.[1] ?? null
}

/** Date ISO 8601 complète, ou null si illisible. */
export function dateIso(date: string | null | undefined): string | null {
	if (!date) return null
	const d = new Date(date)
	return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

// ─── Carte publique (app.formenu.fr) ──────────────────────────────────────────────────────────────────────────────

/** Accueil du domaine de la carte (le global `site` ne porte plus ses métadonnées : fixées ici). */
export const TITRE_CARTE = 'ForMenu : les cartes en ligne des restaurants'
export const DESCRIPTION_CARTE =
	'Les cartes en ligne des restaurants sur ForMenu, la carte digitale gratuite et open source : plats, allergènes et régimes alimentaires, toujours à jour.'

/** Titre de la carte d'un restaurant : « <Restaurant> — carte ». */
export function titreRestaurant(nom: string): string {
	return `${nom} — carte`
}

/**
 * Description de la carte d'un restaurant. `accroche` : description saisie par le restaurateur (sauf celle posée
 * d'office à l'inscription, « La carte de <nom> », src/lib/gestion/serveur/compte.ts), sinon son sous-titre.
 */
export function descriptionRestaurant(nom: string, description?: string | null, sousTitre?: string | null): string {
	const saisie = description?.trim() && description.trim() !== `La carte de ${nom}` ? description.trim() : ''
	const accroche = (saisie || sousTitre?.trim() || '').replace(/[\s.!;:,]+$/, '')
	if (accroche.length > 100) return texteBrut(accroche)
	const suite = 'carte en ligne : plats, allergènes et régimes alimentaires, toujours à jour.'
	return accroche ? `${nom} — ${accroche}. Consultez la ${suite}` : `${nom} : consultez la ${suite}`
}

type MediaCarte = { url?: string | null } | null | undefined

/** Image de partage d'un restaurant : sa première image de fond, sinon son logo, sinon l'image de ForMenu. */
export function imageRestaurant(
	r: { home_background_images?: MediaCarte[] | null; home_image?: MediaCarte } | null | undefined,
	nom: string
): Pick<OptionsPage, 'image' | 'carteTwitter'> {
	const fond = r?.home_background_images?.find(i => i?.url)?.url
	if (fond) return { image: { url: fond, alt: `${nom} : la carte` } }
	const logo = r?.home_image?.url
	if (logo) return { image: { url: logo, alt: `Logo de ${nom}` }, carteTwitter: 'summary' }
	return { image: IMAGE_OG }
}

// ─── JSON-LD ──────────────────────────────────────────────────────────────────────────────────────────────────────

const ID_ORGANISATION = `${SITE}/#organisation`
const ID_SITE = `${SITE}/#site`

const absolue = (u: string) => new URL(u, SITE).toString()

export function organisation() {
	return {
		'@type': 'Organization',
		'@id': ID_ORGANISATION,
		name: NOM,
		url: `${SITE}/`,
		logo: { '@type': 'ImageObject', url: absolue(LOGO_PNG), width: 512, height: 512 },
		email: 'contact@formenu.fr',
		sameAs: [DEPOT, 'https://www.instagram.com/formenu.fr/', 'https://www.linkedin.com/company/formenu/'],
	}
}

export function siteWeb() {
	return {
		'@type': 'WebSite',
		'@id': ID_SITE,
		name: NOM,
		url: `${SITE}/`,
		inLanguage: 'fr-FR',
		publisher: { '@id': ID_ORGANISATION },
	}
}

export function application() {
	return {
		'@type': 'SoftwareApplication',
		name: NOM,
		url: `${SITE}/`,
		description: DESCRIPTION_ACCUEIL,
		applicationCategory: 'BusinessApplication',
		operatingSystem: 'Web',
		inLanguage: 'fr-FR',
		image: absolue(IMAGE_OG.url),
		isAccessibleForFree: true,
		license: 'https://opensource.org/licenses/MIT',
		offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
		publisher: { '@id': ID_ORGANISATION },
	}
}

/** Graphe JSON-LD de l'accueil de la vitrine. */
export function grapheAccueil() {
	return { '@context': 'https://schema.org', '@graph': [organisation(), siteWeb(), application()] }
}

export function articleBlog(a: {
	titre: string
	description: string
	slug: string
	date: string | null
	image?: string | null
}) {
	const url = `${SITE}/blog/${encodeURIComponent(a.slug)}`
	const publie = dateIso(a.date)
	return {
		'@context': 'https://schema.org',
		'@type': 'BlogPosting',
		headline: a.titre,
		description: a.description,
		url,
		mainEntityOfPage: { '@type': 'WebPage', '@id': url },
		...(publie ? { datePublished: publie } : {}),
		image: absolue(a.image || IMAGE_OG.url),
		inLanguage: 'fr-FR',
		author: { '@type': 'Person', name: AUTEUR.nom, url: AUTEUR.url },
		publisher: organisation(),
	}
}

/** JSON sûr dans un <script> : `<` échappé (les titres viennent de la base). */
export function jsonLdSur(donnees: unknown): string {
	return JSON.stringify(donnees).replace(/</g, '\\u003c')
}
