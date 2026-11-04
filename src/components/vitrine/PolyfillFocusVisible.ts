'use client'
// Ancienne vitrine : `import 'focus-visible'` dans _app.jsx. Le polyfill ajoute js-focus-visible sur <html>
// et data-focus-visible-added sur l'élément focalisé au clavier (sélecteurs réécrits par postcss-focus-visible).
import 'focus-visible'

export default function PolyfillFocusVisible() {
	return null
}
