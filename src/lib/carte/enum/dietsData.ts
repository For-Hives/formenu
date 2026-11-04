/** Régime alimentaire du filtre de la carte. */
export interface Regime {
	key: string
	url: string
	title: string
	alt: string
}

export const diets: Regime[] = [
	{
		key: 'omnivore',
		url: '/icons/omnivore.svg',
		title: 'Omnivore',
		alt: 'omnivore',
	},
	{
		key: 'vegetarian',
		url: '/icons/vege.svg',
		title: 'Végétarien',
		alt: 'vegetarian',
	},
	{
		key: 'vegan',
		url: '/icons/vegan.svg',
		title: 'Végan',
		alt: 'vegan',
	},
	{
		key: 'pescetarian',
		url: '/icons/pescetarian.svg',
		title: 'Péscétarien',
		alt: 'pescetarian',
	},
]
