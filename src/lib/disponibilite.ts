/*
 * Fenêtre de disponibilité d'une carte, d'un plat, d'une option ou d'un ingrédient (« Disponible à partir du… »,
 * « … jusqu'au… »). Une seule règle pour la carte publique, appliquée côté serveur (cartes, lecture.ts) comme dans le
 * navigateur (plats et ingrédients, checkIfActivated.ts) :
 *
 * - chaque borne est facultative : début seul (« À partir du »), fin seule (« Jusqu'au »), les deux, ou aucune ;
 * - les bornes sont des JOURS du calendrier, incluses : une carte « jusqu'au 14 » reste visible tout le 14, jusqu'à
 *   minuit à Paris (l'ancienne comparaison `today <= new Date('AAAA-MM-JJ')` la retirait dès 00:00 UTC ce jour-là,
 *   soit 1 h ou 2 h du matin à Paris, et ignorait une borne posée seule) ;
 * - le jour d'une borne est celui qu'affiche l'admin (src/lib/gestion/periode.ts) : la partie date de la valeur
 *   enregistrée (l'admin enregistre le jour à midi UTC, voir jourPayload) ; une valeur illisible est ignorée ;
 * - « aujourd'hui » est le jour en cours à Paris, quel que soit le fuseau du serveur ou du téléphone du client.
 *
 * Module pur, sans import : testé dans tests/int/disponibilite.int.spec.ts.
 */

/** Ce que la fenêtre lit d'un document (format de la carte publique, hérité de Strapi). */
export interface Periode {
	available_date_start?: string | null
	available_date_end?: string | null
}

const JOUR_PARIS = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Europe/Paris',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
})

/** Jour en cours à Paris, « AAAA-MM-JJ ». */
export function jourAParis(maintenant: Date = new Date()): string {
	// en-CA formate déjà en AAAA-MM-JJ ; formatToParts protège d'un changement de format de la locale.
	const parties = Object.fromEntries(JOUR_PARIS.formatToParts(maintenant).map(p => [p.type, p.value]))
	return `${parties.year}-${parties.month}-${parties.day}`
}

/** Jour d'une borne (« AAAA-MM-JJ »), ou null si elle est vide ou illisible. */
export function jourDeBorne(valeur: unknown): string | null {
	if (typeof valeur !== 'string') return null
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valeur.trim())
	if (!m) return null
	const [, a, mo, j] = m
	const d = new Date(Date.UTC(Number(a), Number(mo) - 1, Number(j)))
	// 2026-02-31 n'existe pas : ignoré plutôt que décalé au 3 mars.
	if (d.getUTCFullYear() !== Number(a) || d.getUTCMonth() !== Number(mo) - 1 || d.getUTCDate() !== Number(j))
		return null
	return `${a}-${mo}-${j}`
}

/** Vrai si le jour en cours à Paris est dans la période (bornes incluses, chacune facultative). */
export function dansLaPeriode(periode: Periode | null | undefined, maintenant: Date = new Date()): boolean {
	const debut = jourDeBorne(periode?.available_date_start)
	const fin = jourDeBorne(periode?.available_date_end)
	if (!debut && !fin) return true
	const aujourdhui = jourAParis(maintenant)
	if (debut && aujourdhui < debut) return false
	if (fin && aujourdhui > fin) return false
	return true
}
