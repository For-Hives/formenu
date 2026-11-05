import { dansLaPeriode, type Periode } from '@/lib/disponibilite'

/** Plat, option ou ingrédient : ce que checkIfActivated lit. */
interface Activable extends Periode {
	activated?: boolean | null
	ingredients?: Activable[]
	dishes?: Activable[]
}

/**
 * Un plat (ou une option, un ingrédient) est affiché s'il est activé, dans sa période de disponibilité
 * (src/lib/disponibilite.ts : bornes facultatives, jours inclus, heure de Paris), et si tous ses ingrédients et
 * toutes ses options le sont aussi.
 */
export function checkIfActivated(dish: Activable | null | undefined, maintenant: Date = new Date()): boolean {
	if (!dish || dish.activated === null || dish.activated === false) return false
	if (!dansLaPeriode(dish, maintenant)) return false

	for (const ingredient of dish.ingredients ?? []) {
		if (!checkIfActivated(ingredient, maintenant)) return false
	}
	for (const option of dish.dishes ?? []) {
		if (!checkIfActivated(option, maintenant)) return false
	}
	return true
}
