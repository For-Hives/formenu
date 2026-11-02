// Une seule chaîne PostCSS pour les trois feuilles : chaque feuille choisit sa configuration Tailwind
// par la directive @config (src/styles/carte.css, gestion.css, vitrine.css).
module.exports = {
	plugins: {
		tailwindcss: {},
		'./postcss/focus-visible-vitrine.cjs': {},
		autoprefixer: {},
	},
}
