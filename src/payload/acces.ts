/**
 * Cloisonnement par restaurant (« company »).
 *
 * Règles, appliquées à chaque collection qui porte un champ `company` :
 * - le super-admin voit et modifie tout ;
 * - un restaurateur ne lit, ne crée, ne modifie et ne supprime que les documents de SON restaurant.
 *   Le champ `company` est imposé côté serveur (hook `imposerRestaurant`) : la valeur envoyée par le
 *   client est ignorée, et un document ne change jamais de restaurant ;
 * - le public (et un restaurateur, pour les autres restaurants) ne lit que ce que la carte affiche :
 *   les documents publiés d'un restaurant activé. Aucune donnée de compte n'est lisible publiquement.
 *
 * Toute relation vers un document qui porte un `company` est vérifiée (hook `verifierRelations`) :
 * on ne peut pas rattacher à son plat la catégorie, l'ingrédient ou l'image d'un autre restaurant.
 */
import type { Access, CollectionBeforeOperationHook, PayloadRequest, Where } from 'payload'
import { Forbidden, ValidationError } from 'payload'

export type Role = 'superadmin' | 'restaurateur'

type UtilisateurConnecte = {
	id: number | string
	collection?: string
	role?: Role | null
	company?: unknown
}

/** Identifiant d'une relation, qu'elle soit peuplée (objet) ou non (id). */
export function idDe(valeur: unknown): number | null {
	if (valeur === null || valeur === undefined || valeur === '') return null
	if (typeof valeur === 'number') return valeur
	if (typeof valeur === 'string') {
		const n = Number(valeur)
		return Number.isInteger(n) ? n : null
	}
	if (typeof valeur === 'object' && 'id' in (valeur as Record<string, unknown>)) {
		return idDe((valeur as { id: unknown }).id)
	}
	return null
}

function utilisateur(req: PayloadRequest): UtilisateurConnecte | null {
	const u = req.user as UtilisateurConnecte | null | undefined
	if (u?.collection !== 'users') return null
	return u
}

export function estSuperAdmin(req: PayloadRequest): boolean {
	return utilisateur(req)?.role === 'superadmin'
}

/** Restaurant de l'utilisateur connecté (null pour le public, le super-admin sans restaurant, ou un compte non rattaché). */
export function restaurantDe(req: PayloadRequest): number | null {
	const u = utilisateur(req)
	if (u?.role !== 'restaurateur') return null
	return idDe(u.company)
}

export const superAdminSeulement: Access = ({ req }) => estSuperAdmin(req)

/**
 * Restaurants de la liste publique : en ligne, et soit le restaurant de démo, soit un restaurant dont le restaurateur
 * a accepté d'apparaître dans la liste (`listePublique`, décision du 03/11/2026). C'est la liste de l'accueil de
 * app.formenu.fr (src/lib/carte/services/lecture.ts) et la seule que l'API REST donne au public (collection Companies).
 */
export const LISTE_PUBLIQUE: Where = {
	and: [{ activated: { equals: true } }, { or: [{ isDemo: { equals: true } }, { listePublique: { equals: true } }] }],
}

export const toutLeMonde: Access = () => true

/**
 * Lecture d'une collection cloisonnée.
 * @param publicWhere ce que le public peut lire (conditions de publication), ou false si rien.
 */
export function lectureCloisonnee(publicWhere: Where | false): Access {
	return ({ req }) => {
		if (estSuperAdmin(req)) return true
		const cid = restaurantDe(req)
		if (cid !== null) {
			const siens: Where = { company: { equals: cid } }
			return publicWhere ? { or: [siens, publicWhere] } : siens
		}
		return publicWhere
	}
}

/** Création : super-admin, ou restaurateur rattaché à un restaurant (le restaurant est imposé par hook). */
export const creationCloisonnee: Access = ({ req }) => estSuperAdmin(req) || restaurantDe(req) !== null

/** Modification et suppression : seulement les documents de son restaurant. */
export const ecritureCloisonnee: Access = ({ req }) => {
	if (estSuperAdmin(req)) return true
	const cid = restaurantDe(req)
	if (cid === null) return false
	return { company: { equals: cid } }
}

/** Accès de champ : seul le super-admin peut fixer ou changer ce champ. */
export const champSuperAdmin = ({ req }: { req: PayloadRequest }) => estSuperAdmin(req)

/**
 * Accès à un champ d'un restaurant (collection `companies`) : le super-admin, ou le restaurateur de CE restaurant.
 * L'id vient du document enregistré (jamais des données envoyées) ; sans document connu, refus.
 */
export const champRestaurateurDuRestaurant = ({
	req,
	id,
	doc,
}: {
	req: PayloadRequest
	id?: number | string
	doc?: { id?: unknown }
}) => {
	if (estSuperAdmin(req)) return true
	const cid = restaurantDe(req)
	const cible = idDe(doc?.id ?? id)
	return cid !== null && cible !== null && cid === cible
}

/**
 * Hook beforeChange : impose `company`.
 * - restaurateur : toujours son restaurant ; un document d'un autre restaurant ne peut pas être modifié ;
 * - super-admin, ou API locale sans utilisateur (seed, scripts) : la valeur fournie, obligatoire.
 */
export function imposerRestaurant({
	data,
	operation,
	originalDoc,
	req,
}: {
	data: Record<string, unknown>
	operation: 'create' | 'update'
	originalDoc?: Record<string, unknown>
	req: PayloadRequest
}) {
	const u = utilisateur(req)
	if (u && !estSuperAdmin(req)) {
		const cid = restaurantDe(req)
		if (cid === null) throw new Forbidden(req.t)
		if (operation === 'update' && idDe(originalDoc?.company) !== cid) throw new Forbidden(req.t)
		data.company = cid
		return data
	}
	if (operation === 'update' && data.company === undefined) data.company = originalDoc?.company
	if (idDe(data.company) === null) {
		throw new ValidationError({
			errors: [{ message: 'Le restaurant est obligatoire.', path: 'company' }],
		})
	}
	return data
}

export type RelationAVerifier = {
	/** Chemin du champ dans `data` (un niveau de groupe accepté : `content.homeImage`). */
	champ: string
	/** Collection visée. */
	collection: 'categories' | 'dishes' | 'ingredients' | 'media' | 'menus'
	/** Les médias sans restaurant (icônes et images communes) sont acceptés. */
	communAccepte?: boolean
}

function lire(data: Record<string, unknown>, chemin: string): unknown {
	return chemin
		.split('.')
		.reduce<unknown>((o, cle) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[cle] : undefined), data)
}

/**
 * Hook beforeChange : chaque document relié doit appartenir au même restaurant que le document modifié.
 * S'applique à tout le monde, super-admin compris (cohérence des données), sauf la relation vers soi-même.
 * @param restaurantDuDocument restaurant du document après modification
 */
export async function verifierRelations({
	data,
	relations,
	req,
	restaurantDuDocument,
	idDocument,
	collectionDocument,
}: {
	data: Record<string, unknown>
	relations: RelationAVerifier[]
	req: PayloadRequest
	restaurantDuDocument: number | null
	idDocument?: number | null
	collectionDocument?: string
}) {
	for (const { champ, collection, communAccepte } of relations) {
		const valeur = lire(data, champ)
		if (valeur === undefined || valeur === null) continue
		const ids = (Array.isArray(valeur) ? valeur : [valeur]).map(idDe).filter((v): v is number => v !== null)
		if (ids.length === 0) continue
		if (collection === collectionDocument && idDocument != null && ids.includes(idDocument)) {
			throw new ValidationError({
				errors: [{ message: 'Un document ne peut pas se référencer lui-même.', path: champ }],
			})
		}
		const { docs } = await req.payload.find({
			collection,
			where: { id: { in: ids } },
			depth: 0,
			limit: ids.length,
			pagination: false,
			overrideAccess: true,
			req,
			select: { company: true },
		})
		const trouves = new Map(docs.map(d => [idDe(d.id), idDe((d as { company?: unknown }).company)]))
		for (const id of ids) {
			if (!trouves.has(id)) {
				throw new ValidationError({ errors: [{ message: `Document introuvable (${collection} ${id}).`, path: champ }] })
			}
			const proprietaire = trouves.get(id) ?? null
			if (proprietaire === null && communAccepte) continue
			if (proprietaire !== restaurantDuDocument) {
				throw new ValidationError({
					errors: [{ message: 'Ce document appartient à un autre restaurant.', path: champ }],
				})
			}
		}
	}
}

/**
 * Hook beforeOperation commun à toutes les collections : un client ne choisit jamais l'id d'un document.
 * L'adaptateur Postgres accepte un id fourni (allowIDOnCreate, nécessaire au seed qui garde les ids
 * de Strapi) ; sans ce hook, un restaurateur pourrait réserver par REST des ids en avance de la
 * séquence et faire échouer les créations des autres restaurants.
 * Seule l'API locale sans utilisateur (seed, scripts du serveur) garde l'id fourni.
 */
export const idImposeParLeServeur: CollectionBeforeOperationHook = ({ args, operation, req }) => {
	if (operation !== 'create' && operation !== 'update') return args
	const data = (args as { data?: unknown }).data
	const liste = Array.isArray(data) ? data : data && typeof data === 'object' ? [data] : []
	if (!(req.payloadAPI === 'local' && !req.user)) {
		for (const d of liste as Array<Record<string, unknown>>) delete d.id
	}
	return args
}
