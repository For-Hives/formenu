import type { CollectionBeforeChangeHook, CollectionConfig, Where } from 'payload'

import {
	type RelationAVerifier,
	creationCloisonnee,
	ecritureCloisonnee,
	idDe,
	imposerRestaurant,
	lectureCloisonnee,
	verifierRelations,
} from './acces'

/** Restaurant activé : condition commune à toute lecture publique. */
export const RESTAURANT_ACTIVE: Where = { 'company.activated': { equals: true } }

/**
 * Accès et hooks d'une collection appartenant à un restaurant.
 * @param publicWhere ce que le public lit en plus du restaurant activé (ex. `activated: true`)
 * @param relations relations à vérifier (même restaurant que le document)
 */
export function cloisonner({
	slug,
	publicWhere,
	relations,
}: {
	slug: string
	publicWhere: Where | null
	relations: RelationAVerifier[]
}): Pick<CollectionConfig, 'access'> & { beforeChange: CollectionBeforeChangeHook } {
	const lecturePublique: Where = publicWhere ? { and: [publicWhere, RESTAURANT_ACTIVE] } : RESTAURANT_ACTIVE
	return {
		access: {
			read: lectureCloisonnee(lecturePublique),
			create: creationCloisonnee,
			update: ecritureCloisonnee,
			delete: ecritureCloisonnee,
		},
		beforeChange: async ({ data, operation, originalDoc, req }) => {
			const resultat = imposerRestaurant({
				data,
				operation: operation === 'create' ? 'create' : 'update',
				originalDoc,
				req,
			})
			await verifierRelations({
				data: resultat,
				relations,
				req,
				restaurantDuDocument: idDe(resultat.company),
				idDocument: idDe(originalDoc?.id ?? data.id),
				collectionDocument: slug,
			})
			return resultat
		},
	}
}
