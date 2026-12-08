/** @type {import('tailwindcss').Config} */
const { heroui } = require('@heroui/react')
module.exports = {
	content: [
		'./src/components/carte/**/*.{js,ts,jsx,tsx,mdx}',
		'./src/app/(carte)/**/*.{js,ts,jsx,tsx,mdx}',
		'./node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}',
	],
	// safelist : déplacé en @source inline(...) dans la feuille (Tailwind 4 l'ignore ici).
	theme: {
		extend: {
			backgroundImage: {
				'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
				'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
			},
			rotate: {
				15: '15deg',
				30: '30deg',
			},
			borderWidth: {
				3: '3px',
			},
			fontFamily: {
				lato: 'var(--font-lato)',
				fraunces: 'var(--font-fraunces)',
			},
		},
	},
	darkMode: 'class',
	plugins: [
		require('@tailwindcss/forms'),
		require('@tailwindcss/typography'),
		heroui({
			themes: {
				dark: {
					colors: {
						primary: {
							DEFAULT: '#172554',
							foreground: '#000000',
						},
						focus: '#172554',
					},
				},
				light: {
					colors: {
						primary: {
							DEFAULT: '#172554',
							foreground: '#000000',
						},
						focus: '#172554',
					},
				},
			},
		}),
	],
}
