import { createStore } from 'zustand/vanilla'

/**
 * État « activé / désactivé » des cartes, plats et ingrédients affichés dans l'admin, partagé par tous les
 * interrupteurs d'un même objet (la rangée d'un plat et l'en-tête de sa modale, par exemple).
 *
 * Avant, chaque interrupteur gardait son propre état, recopié de la prop rendue par le serveur à chaque
 * changement du store des cartes : basculer un plat puis ouvrir sa modale (ou modifier n'importe quoi dans la
 * carte) réaffichait l'ancien état. Ici, la valeur connue la plus récente est rangée sous `collection:id`.
 */
export type CollectionActivable = 'dishes' | 'menus' | 'ingredients' | 'listePublique'

export type EtatActivations = {
	/** Dernière valeur connue (confirmée par le serveur, ou optimiste pendant l'envoi). */
	valeurs: Record<string, boolean>
	/** Envoi en cours : l'interrupteur est désactivé, un second clic ne part pas. */
	enCours: Record<string, boolean>
}

export const cleActivation = (collection: CollectionActivable, id: number | string | null | undefined) =>
	`${collection}:${id ?? ''}`

export const storeActivations = createStore<EtatActivations>(() => ({ valeurs: {}, enCours: {} }))

/** Valeur affichée : celle du store si elle existe, sinon celle rendue par le serveur. */
export function valeurActivation(
	cle: string,
	parDefaut: boolean | null | undefined,
	etat = storeActivations.getState()
) {
	return cle in etat.valeurs ? etat.valeurs[cle] : parDefaut === true
}

/** Le serveur a rendu une nouvelle valeur (rechargement, router.refresh) : elle fait foi, sauf pendant un envoi. */
export function reprendreDuServeur(cle: string, valeur: boolean | null | undefined) {
	const etat = storeActivations.getState()
	if (etat.enCours[cle] || valeur === null || valeur === undefined) return
	if (etat.valeurs[cle] === valeur) return
	storeActivations.setState({ valeurs: { ...etat.valeurs, [cle]: valeur } })
}

const fixer = (cle: string, valeur: boolean, enCours: boolean) => {
	const etat = storeActivations.getState()
	storeActivations.setState({
		valeurs: { ...etat.valeurs, [cle]: valeur },
		enCours: { ...etat.enCours, [cle]: enCours },
	})
}

/**
 * Bascule optimiste : la nouvelle valeur s'affiche tout de suite, l'interrupteur est verrouillé pendant
 * l'envoi, et revient à la valeur d'avant si `enregistrer` échoue (l'erreur est notifiée par l'appelant).
 * Rend la valeur finale ; un clic pendant un envoi est ignoré (il rend la valeur affichée).
 */
export async function basculerActivation(
	cle: string,
	voulu: boolean,
	enregistrer: (valeur: boolean) => Promise<unknown>,
	parDefaut?: boolean | null
): Promise<boolean> {
	const etat = storeActivations.getState()
	const avant = valeurActivation(cle, parDefaut, etat)
	if (etat.enCours[cle]) return avant
	fixer(cle, voulu, true)
	try {
		await enregistrer(voulu)
		fixer(cle, voulu, false)
		return voulu
	} catch {
		fixer(cle, avant, false)
		return avant
	}
}

/** Oublie les valeurs connues (changement de page), sauf celles d'un envoi en cours. Le chemin ne sert qu'au déclenchement. */
export function oublierActivations(_chemin?: string) {
	const { valeurs, enCours } = storeActivations.getState()
	const gardees = Object.fromEntries(Object.entries(valeurs).filter(([cle]) => enCours[cle]))
	storeActivations.setState({ valeurs: gardees })
}
