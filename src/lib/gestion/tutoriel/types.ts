/**
 * Forme des chapitres du tutoriel de l'admin (contenu : chapitres.ts).
 *
 * Une étape est une bulle posée à côté d'un élément de l'écran, repéré par son attribut `data-tuto` (jamais par
 * une classe CSS). Si l'élément n'est pas sur la page (liste vide, pas encore de carte…), la bulle s'affiche au
 * centre avec `sansCible`.
 */
export type Etape = {
	/**
	 * Page de l'admin où se trouve l'étape. `:carte` désigne une carte du restaurant : celle qui est affichée, sinon
	 * la première de « Mes cartes ». La visite change de page toute seule quand il le faut.
	 */
	page: string
	/** Valeur `data-tuto` de l'élément expliqué. Sans cible : bulle au centre de l'écran. */
	cible?: string
	/** Élément montré quand la cible est cachée (téléphone : les liens sont dans le menu ☰). */
	cibleRepli?: string
	/** Texte de la bulle quand c'est `cibleRepli` qui est montrée. */
	texteRepli?: string
	titre: string
	/** Texte court et concret : à quoi ça sert, comment s'en servir. */
	texte: string
	/** Texte quand la cible n'est pas sur la page (bulle au centre). Par défaut : `texte`. */
	sansCible?: string
	/**
	 * Titre et texte quand le restaurant n'a encore aucune carte (étape qui ne se passe pas sur une carte, mais
	 * dont le texte en suppose une : la conclusion, par exemple).
	 */
	siPasDeCarte?: { titre?: string; texte: string }
	/**
	 * Étape à faire soi-même (consigne affichée) : elle avance quand l'utilisateur clique sur la cible. « Suivant »
	 * reste toujours possible. Seulement un lien qui change de page ou un onglet : jamais un geste qui enregistre,
	 * ni un bouton qui ouvre un champ à remplir (le calque empêcherait de s'en servir).
	 */
	aFaire?: string
	/**
	 * Élément (`data-tuto`) cliqué par la visite avant l'étape quand la cible est cachée : un onglet seulement,
	 * jamais un bouton qui enregistre.
	 */
	ouvrir?: string
}

export type Chapitre = {
	/** Identifiant stable (gardé dans la progression du navigateur) : ne pas le changer une fois publié. */
	id: string
	titre: string
	/** Une phrase : ce qu'on saura faire à la fin du chapitre. */
	resume: string
	/** Icône Flaticon (classe fi-rr-…). */
	icone: string
	etapes: Etape[]
}
