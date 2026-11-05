/**
 * Prix d'un plat à la française, sur la carte publique comme dans l'admin : « 28 € », « 8,50 € ».
 * Deux décimales seulement quand le prix a des centimes (jamais « 8,5 € » ni « 28,00 € »).
 */
export function formaterPrix(prix: number): string {
	const centimes = !Number.isInteger(prix)
	return `${prix.toLocaleString('fr-FR', {
		minimumFractionDigits: centimes ? 2 : 0,
		maximumFractionDigits: 2,
	})} €`
}
