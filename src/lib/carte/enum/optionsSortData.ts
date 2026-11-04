/** Option du menu de tri de la carte. */
export interface OptionTri {
	key: string
	title: string
}

export const optionsSortData: OptionTri[] = [
	{ key: 'default', title: 'Mis en avant (par défaut)' },
	{ key: 'priceAsc', title: 'Prix : Ordre croissant' },
	{ key: 'priceDesc', title: 'Prix : Ordre décroissant' },
	{ key: 'alphaAZ', title: 'Ordre alphabétique : A-Z' },
	{ key: 'alphaZA', title: 'Ordre alphabétique : Z-A' },
	{ key: 'dateAsc', title: "Date d'ajout : Ordre croissant" },
	{ key: 'dateDesc', title: "Date d'ajout : Ordre décroissant" },
]
