import path from 'node:path'

/**
 * Dossier des fichiers envoyés quand le stockage S3 n'est pas configuré (développement, tests).
 * FORMENU_FICHIERS change la racine : les tests utilisent la leur, pour ne jamais toucher aux
 * fichiers de la base de développement.
 */
export function dossierFichiers(collection: string): string {
	return path.resolve(process.env.FORMENU_FICHIERS || process.cwd(), collection)
}
