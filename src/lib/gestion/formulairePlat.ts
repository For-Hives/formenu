import { zodResolver } from '@hookform/resolvers/zod'
import type { FieldErrors, Resolver } from 'react-hook-form'
import { z } from 'zod'
import type { FormulairePlat, PlatEnEdition } from '@/lib/gestion/types'

const MESSAGE_CATEGORIE_REQUISE = "Choisissez une catégorie : sans elle, le plat n'apparaît pas sur la carte."

/** `null` ou absent (plat de l'ajout rapide de l'éditeur, sans description ni type) devient une chaîne vide. */
const texteFacultatif = z.preprocess(valeur => valeur ?? '', z.string({ error: 'Ce champ doit être un texte.' }))

/**
 * Règles du formulaire d'un plat, communes aux deux modales (/admin/plats et fiches des plats de l'éditeur).
 * La description et le type sont facultatifs : la collection Payload ne les exige pas, et l'ajout rapide de
 * l'éditeur crée des plats qui n'ont que leur nom et leur prix. Tous les messages sont en français.
 */
export const schemaFormulairePlat = z.object({
	name_dish: z.string({ error: 'Le nom du plat est requis.' }).trim().min(1, 'Le nom du plat est requis.'),
	description_dish: texteFacultatif,
	price_dish: z.preprocess(
		valeur => (valeur == null ? '' : String(valeur)),
		z
			.string()
			.min(1, 'Le prix du plat est requis.')
			.regex(/^\d+(\.\d{1,2})?$/, 'Le prix est invalide (par exemple 12 ou 12.50).')
	),
	// Sans catégorie, le plat n'apparaît pas sur la carte publique : elle reste obligatoire (liste vide si le plat
	// n'en a pas encore, jamais celle du plat ouvert juste avant).
	category_dish: z.preprocess(valeur => valeur ?? '', z.string().min(1, MESSAGE_CATEGORIE_REQUISE)),
	// Type facultatif (aucun effet sur la carte publique).
	type_dish: texteFacultatif,
})

/**
 * Résolveur react-hook-form des deux modales. Zod 4 type en `unknown` l'entrée des champs prétraités
 * (`z.preprocess`) ; le formulaire, lui, ne manipule que des chaînes : on le type donc sur `FormulairePlat`.
 */
export const resolveurFormulairePlat = zodResolver(schemaFormulairePlat) as unknown as Resolver<FormulairePlat>

const LIBELLES: Record<keyof FormulairePlat, string> = {
	name_dish: 'nom',
	description_dish: 'description',
	price_dish: 'prix',
	category_dish: 'catégorie',
	type_dish: 'type',
}

/** Message du toast quand « Enregistrer » est refusé : le champ en cause, visible près du bouton. */
export function messageFormulairePlatInvalide(erreurs: FieldErrors<FormulairePlat>): string {
	const champs = (Object.keys(LIBELLES) as (keyof FormulairePlat)[]).filter(champ => erreurs[champ])
	const premier = champs[0]
	if (!premier) return 'Le plat n’est pas enregistré : vérifiez le formulaire.'
	const detail = erreurs[premier]?.message
	return `Le plat n’est pas enregistré (${LIBELLES[premier]}) : ${detail ?? 'champ à vérifier.'}`
}

/** Valeurs du formulaire pour le plat qu'on ouvre ('' quand le plat n'a pas de catégorie ou de type). */
export function valeursFormulairePlat(plat: PlatEnEdition): FormulairePlat {
	return {
		name_dish: plat.name ?? '',
		description_dish: plat.description ?? '',
		price_dish: plat.price?.toString() ?? '',
		// '' (liste vide) quand le plat n'a pas de catégorie ou de type : `undefined` gardait la valeur du plat
		// ouvert juste avant, affichée comme si c'était la sienne.
		category_dish: plat.category?.id != null ? String(plat.category.id) : '',
		type_dish: plat.type_dish?.id != null ? String(plat.type_dish.id) : '',
	}
}

/**
 * Catégorie enregistrée avec le plat. La liste de la modale ne propose que les sous-sections : un plat rangé
 * directement dans une section (carte sans sous-sections) n'y figure pas. Il garde alors sa catégorie, au lieu
 * de repartir sans (il disparaissait de la liste des fiches jusqu'au rechargement).
 */
export function categorieDuPlat<C extends { id: number | string }>(
	proposees: C[],
	choisie: string,
	actuelle: PlatEnEdition['category']
): C | PlatEnEdition['category'] {
	const trouvee = proposees.find(categorie => String(categorie.id) === String(choisie))
	if (trouvee) return trouvee
	return actuelle != null && String(actuelle.id) === String(choisie) ? actuelle : undefined
}
