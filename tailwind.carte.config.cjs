/** @type {import('tailwindcss').Config} */
module.exports = {
	content: ['./src/components/carte/**/*.{js,ts,jsx,tsx,mdx}', './src/app/(carte)/**/*.{js,ts,jsx,tsx,mdx}'],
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
			// Chargement : reflet des blocs gris (Skeleton) et rotation des deux arcs (Spinner).
			animation: {
				shimmer: 'shimmer 2s infinite',
				'spinner-ease': 'spinner 0.8s ease infinite',
				'spinner-linear': 'spinner 0.8s linear infinite',
			},
			keyframes: {
				shimmer: { to: { transform: 'translateX(200%)' } },
				spinner: { to: { transform: 'rotate(360deg)' } },
			},
		},
	},
	darkMode: 'class',
	plugins: [require('@tailwindcss/forms'), require('@tailwindcss/typography')],
}
