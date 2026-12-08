import { defineConfig } from 'vitest/config'

export default defineConfig({
	// Alias @/ et @payload-config du tsconfig, résolus par Vite 8 lui-même (plus de plugin vite-tsconfig-paths).
	resolve: { tsconfigPaths: true },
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
