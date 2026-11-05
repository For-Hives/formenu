// Horloge serveur décalée pour la référence ForMenu (remplace faketime, absent de la machine).
// Chargée par NODE_OPTIONS="--require <ce fichier>" dans Strapi et dans les trois Next.
// Le temps démarre à FORMENU_HEURE_FIXE (même instant que l'horloge figée du navigateur) puis avance
// normalement : un Date.now() figé bloquerait les délais des pools et des sessions, et les filtres
// de dates des cartes (available_date_*, suscribe_date_*) ne dépendent que du jour.
'use strict'
const fixe = Date.parse(process.env.FORMENU_HEURE_FIXE || '2026-11-02T12:00:00+01:00')
if (!Number.isNaN(fixe) && !globalThis.__horlogeFormenu) {
	globalThis.__horlogeFormenu = true
	const VraieDate = Date
	// Référence capturée une fois : une bibliothèque qui réaffecte Date.now ne doit pas créer de boucle.
	const vraiNow = VraieDate.now.bind(VraieDate)
	const depart = vraiNow()
	const maintenant = () => fixe + (vraiNow() - depart)
	// Proxy plutôt qu'une sous-classe : Date() appelé sans new doit rester possible.
	globalThis.Date = new Proxy(VraieDate, {
		construct: (cible, a, nouvelle) => Reflect.construct(cible, a.length ? a : [maintenant()], nouvelle),
		apply: () => new VraieDate(maintenant()).toString(),
		get: (cible, cle, r) => (cle === 'now' ? maintenant : Reflect.get(cible, cle, r)),
		set: (cible, cle, v) => (cle === 'now' ? true : Reflect.set(cible, cle, v)),
	})
}
