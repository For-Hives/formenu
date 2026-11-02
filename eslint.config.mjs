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
		files: ['**/*.cjs'],
		rules: { '@typescript-eslint/no-require-imports': 'off' },
	},
]

export default config
