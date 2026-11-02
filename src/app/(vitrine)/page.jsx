// Socle (lot L2) : l'accueil de la vitrine est porté au lot L5. Cette page vérifie seulement le layout
// et la feuille de style du groupe (vitrine).
export default function Page() {
	return (
		<main className="font-display" data-groupe="vitrine">
			<h1 className="text-formenu-indigo-600 text-3xl">ForMenu</h1>
			<p>Gratuit et open source. La vitrine est en cours de portage.</p>
		</main>
	)
}
