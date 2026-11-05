import { create } from 'zustand'

/*
 * Panier du client (05/11/2026) : conservé dans le sessionStorage du navigateur, un panier par restaurant
 * (`formenu-panier:<slug>`), pour qu'un rechargement de la page ou un retour sur la carte ne le vide plus. Rien n'est
 * envoyé au serveur (mentions légales). sessionStorage : le panier disparaît avec l'onglet, comme une commande en cours.
 *
 * Le rendu serveur et le premier rendu du navigateur voient un panier vide (pas d'écart d'hydratation) :
 * PanierDuRestaurant (layout du restaurant) appelle ensuite choisirRestaurant(slug), qui charge le panier enregistré,
 * puis garderSeulement(ids des plats de la carte) : un plat retiré depuis (désactivé, supprimé, carte hors période) sort
 * du panier au lieu d'y rester compté sans pouvoir être enlevé.
 */
const cle = (restaurant: string) => `formenu-panier:${restaurant}`

/** Panier enregistré pour ce restaurant ; une valeur illisible ou trafiquée donne un panier vide. */
function lirePanier(restaurant: string): ArticlePanier[] {
	try {
		const brut: unknown = JSON.parse(window.sessionStorage.getItem(cle(restaurant)) ?? '[]')
		if (!Array.isArray(brut)) return []
		return brut
			.filter(
				(a): a is ArticlePanier =>
					typeof a?.id === 'number' && Number.isInteger(a.quantity) && a.quantity > 0 && a.quantity < 1000
			)
			.map(a => ({ id: a.id, quantity: a.quantity }))
	} catch {
		return []
	}
}

function ecrirePanier(restaurant: string, articles: ArticlePanier[]) {
	try {
		const valeur = articles.map(a => ({ id: a.id, quantity: a.quantity }))
		if (valeur.length) window.sessionStorage.setItem(cle(restaurant), JSON.stringify(valeur))
		else window.sessionStorage.removeItem(cle(restaurant))
	} catch {
		// Navigation privée sans stockage, quota plein : le panier reste en mémoire, comme avant.
	}
}

/** Plat dans le panier : l'id du plat et sa quantité (Dishes.components.tsx). */
export interface ArticlePanier {
	id: number | undefined
	quantity: number
	cartView?: boolean
}

interface EtatPanier {
	/** Slug du restaurant dont le panier est chargé (null avant le premier choisirRestaurant). */
	restaurant: string | null
	choisirRestaurant: (restaurant: string) => void
	/** Retire du panier les plats absents de `ids` (plats encore à la carte). */
	garderSeulement: (ids: number[]) => void
	itemsInCart: ArticlePanier[]
	count: number
	decreaseQuantity: (item: ArticlePanier) => void
	increaseQuantity: (item: ArticlePanier) => void
	addItem: (item: ArticlePanier) => void
	resetCart: () => void
	countItemsInCart: () => void
}

export const useCartStore = create<EtatPanier>(set => ({
	restaurant: null,
	choisirRestaurant: restaurant => {
		set(state => (state.restaurant === restaurant ? {} : { restaurant, itemsInCart: lirePanier(restaurant) }))
	},
	garderSeulement: ids => {
		const disponibles = new Set(ids)
		set(state => {
			const gardes = state.itemsInCart.filter(a => a.id !== undefined && disponibles.has(a.id))
			// Même tableau si rien ne change : pas d'écriture inutile dans le sessionStorage.
			return gardes.length === state.itemsInCart.length ? {} : { itemsInCart: gardes }
		})
	},
	itemsInCart: [],
	count: 0,

	decreaseQuantity: item => {
		set(state => {
			const updatedItems = state.itemsInCart.map(itemInCart => {
				if (itemInCart?.id === item?.id) {
					if (itemInCart?.quantity === 1) {
						return null
					}
					return {
						...itemInCart,
						quantity: itemInCart?.quantity - 1,
					}
				}
				return itemInCart
			})

			// Filtrer les éléments null du tableau
			const filteredItems = updatedItems.filter(item => item !== null) as ArticlePanier[]

			return {
				itemsInCart: filteredItems,
			}
		})
	},

	increaseQuantity: item => {
		set(state => ({
			itemsInCart: state.itemsInCart.map(itemInCart => {
				if (itemInCart?.id === item?.id) {
					return {
						...itemInCart,
						quantity: itemInCart?.quantity + 1,
					}
				}
				return itemInCart
			}),
		}))
	},

	addItem: item => {
		set(state => {
			const itemInCart = state.itemsInCart.find(itemInCart => itemInCart.id === item.id)
			if (itemInCart) {
				return {
					itemsInCart: state.itemsInCart.map(itemInCart => {
						if (itemInCart.id === item.id) {
							return {
								...itemInCart,
								quantity: itemInCart?.quantity + 1,
							}
						}
						return itemInCart
					}),
				}
			}
			return {
				itemsInCart: [...state.itemsInCart, item],
			}
		})
	},

	resetCart: () => {
		set({ itemsInCart: [] })
	},

	countItemsInCart: () => {
		set(state => ({
			count:
				state.itemsInCart.length > 0 ? state.itemsInCart.reduce((count, item) => count + (item?.quantity || 0), 0) : 0,
		}))
	},
}))

// Enregistrement à chaque changement du panier du même restaurant (pas au changement de restaurant : le panier chargé
// vient d'être lu). Dans le navigateur seulement.
if (typeof window !== 'undefined') {
	useCartStore.subscribe((etat, avant) => {
		if (etat.restaurant && etat.restaurant === avant.restaurant && etat.itemsInCart !== avant.itemsInCart) {
			ecrirePanier(etat.restaurant, etat.itemsInCart)
		}
	})
}
