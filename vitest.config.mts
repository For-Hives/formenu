import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

export default defineConfig({
	plugins: [tsconfigPaths()],
	test: {
		environment: 'node',
		include: ['tests/int/**/*.int.spec.ts'],
		setupFiles: ['./tests/int/environnement.ts'],
		// Une seule base de test partagée : les fichiers passent l'un après l'autre.
		fileParallelism: false,
		testTimeout: 60_000,
		hookTimeout: 300_000,
	},
})
