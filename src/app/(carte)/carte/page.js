// Socle (lot L2) : l'accueil de la carte est porté au lot L4. Cette page vérifie seulement le layout,
// les polices et la feuille de style du groupe (carte).
export const dynamic = 'force-dynamic'

export default function Page() {
	return (
		<div className="container-menus font-lato" data-groupe="carte">
			<h1 className="font-fraunces text-3xl">ForMenu</h1>
			<p>La carte publique est en cours de portage.</p>
		</div>
	)
}
