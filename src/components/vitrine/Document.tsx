// Équivalent App Router de _document.jsx et _app.jsx de l'ancienne vitrine (Pages Router) :
// mêmes classes sur <html> et <body>, même enveloppe #__next (la feuille lui donne min-height:100%),
// mêmes scripts (Umami ; GTM seulement si NEXT_PUBLIC_GTM_ID est posée, voir idGtm). Les polices Inter et Lexend étaient demandées par <Script rel="stylesheet">,
// ce qui ne charge rien : la police réellement affichée était celle de repli. On garde ce rendu
// (bascule vers next/font à valider à l'œil, plus tard).
// Icônes Material : importées par vitrine.css, dans une couche sous celles de Tailwind.
import '@/styles/vitrine.css'

import Script from 'next/script'
import type { ReactNode } from 'react'
import BandeauDemo from '@/components/BandeauDemo'
import { VIEWPORT } from '@/lib/seo'
import PolyfillFocusVisible from './PolyfillFocusVisible'

/**
 * Identifiant Google Tag Manager de la vitrine, ou null. Désactivé par défaut (05/11/2026) : l'ancien GTM-MBJGCRP était
 * écrit en dur et se chargeait partout, préproduction comprise, sans bandeau de consentement. Il ne se charge plus que
 * si NEXT_PUBLIC_GTM_ID est posée au build (variable NEXT_PUBLIC_ : figée dans le code, il faut reconstruire l'image).
 * Les mentions légales lisent la même fonction.
 */
export function idGtm(): string | null {
	const id = (process.env.NEXT_PUBLIC_GTM_ID || '').trim()
	return /^GTM-[A-Z0-9]+$/.test(id) ? id : null
}

export const viewport = VIEWPORT

export default function Document({ children }: { children: ReactNode }) {
	const gtm = idGtm()
	return (
		// suppressHydrationWarning : le polyfill focus-visible (chargé avant l'hydratation) ajoute js-focus-visible et
		// data-js-focus-visible à <html>, ce que React signalait comme une erreur d'hydratation. Ne vaut que pour les
		// attributs de <html>, pas pour ses enfants.
		<html
			className="h-full scroll-smooth bg-white antialiased font-features-['ss01']"
			lang="fr"
			suppressHydrationWarning
		>
			<body className="flex flex-col">
				<BandeauDemo />
				<div id="__next">{children}</div>
				<PolyfillFocusVisible />
				{gtm && (
					<Script id="google-tag-manager" strategy="afterInteractive">
						{`
        (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
        new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
        j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
        'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
        })(window,document,'script','dataLayer','${gtm}');
      `}
					</Script>
				)}
				<Script
					async
					src="https://umami.wadefade.fr/script.js"
					strategy={'afterInteractive'}
					data-website-id="911083ce-df29-4499-a611-e43c70defd8b"
				/>
				{gtm && (
					<noscript
						dangerouslySetInnerHTML={{
							__html: `<iframe src="https://www.googletagmanager.com/ns.html?id=${gtm}" height="0" width="0" style="display: none; visibility: hidden;" />`,
						}}
					/>
				)}
			</body>
		</html>
	)
}
