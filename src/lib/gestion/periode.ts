const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const jour = (d: string) => JOUR.format(new Date(`${d}T00:00:00Z`))

/** Période de disponibilité d'une carte, en clair (dates « AAAA-MM-JJ » ou vides). */
export function periode(debut: string | null | undefined, fin: string | null | undefined): string {
	if (debut && fin) return `Du ${jour(debut)} au ${jour(fin)}`
	if (debut) return `À partir du ${jour(debut)}`
	if (fin) return `Jusqu'au ${jour(fin)}`
	return 'Toujours disponible'
}
