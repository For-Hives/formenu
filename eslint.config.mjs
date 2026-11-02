import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier'

const config = [
	{
		ignores: [
			'.next/**',
			'node_modules/**',
			'legacy/**',
			'tests/visual/**',
			'media/**',
			'avatars/**',
			'.tests-fichiers/**',
			'src/payload-types.ts',
			'src/migrations/**',
			'src/app/(payload)/**',
			'next-env.d.ts',
		],
	},
	...nextVitals,
	...nextTs,
	prettier,
	{
		rules: {
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
		},
	},
	{
		// Carte publique recopiée à l'identique de l'ancienne app (lot L4, ESLint 8 sans ces règles) :
		// on ne réécrit pas son JSX pour le linter, le rendu doit rester le même au pixel près.
		files: ['src/components/carte/**', 'src/app/(carte)/carte/**'],
		rules: {
			'react-hooks/set-state-in-effect': 'off',
			'react-hooks/exhaustive-deps': 'off',
			'@typescript-eslint/no-unused-vars': 'off',
		},
	},
	{
		files: ['**/*.cjs'],
		rules: { '@typescript-eslint/no-require-imports': 'off' },
	},
]

export default config
