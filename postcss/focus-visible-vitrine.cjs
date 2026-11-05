// postcss-focus-visible, comme dans l'ancienne vitrine, mais appliqué à la seule feuille de la vitrine :
// la carte et l'admin n'utilisaient pas ce polyfill, leurs sélecteurs :focus-visible doivent rester intacts.
const focusVisible = require('postcss-focus-visible')

const creator = () => {
	const interne = focusVisible({ replaceWith: '[data-focus-visible-added]' })
	return {
		postcssPlugin: 'focus-visible-vitrine',
		prepare(result) {
			const fichier = result.root.source?.input?.file || ''
			if (!/[\\/]vitrine\.css$/.test(fichier)) return {}
			return interne.prepare(result)
		},
	}
}
creator.postcss = true
module.exports = creator
