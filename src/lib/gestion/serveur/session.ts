import 'server-only'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { payload } from '@/lib/payload'

import type { Ctx, Utilisateur } from './operations'

/**
 * Utilisateur connecté à l'admin, lu à chaque requête depuis le cookie de session de Payload
 * (HTTP-only, jamais lisible par le JavaScript du navigateur). null s'il n'y en a pas.
 */
export async function utilisateurConnecte(): Promise<Utilisateur | null> {
	const p = await payload()
	const { user } = await p.auth({ headers: await headers() })
	if (!user || (user as { collection?: string }).collection !== 'users') return null
	return user as unknown as Utilisateur
}

/** Contexte des opérations de l'admin, ou renvoi vers la page de connexion (ancien `redirect('/auth/signin')`). */
export async function exigerSession(): Promise<Ctx> {
	const user = await utilisateurConnecte()
	if (!user) redirect('/admin/connexion')
	return { payload: await payload(), user }
}
