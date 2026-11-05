'use client'
import { usePathname } from 'next/navigation'
import {
	createContext,
	type Dispatch,
	type ReactNode,
	type SetStateAction,
	useContext,
	useEffect,
	useState,
} from 'react'
import { oublierActivations } from '@/lib/gestion/stores/activations.store'

type Utilisateur = { firstname: string | null; lastname: string | null }

const StoreContext = createContext<{ user: Utilisateur; setUser: Dispatch<SetStateAction<Utilisateur>> } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<Utilisateur>({
		firstname: null,
		lastname: null,
	})
	const [_company, _setCompany] = useState()

	// Nouvelle page : les interrupteurs repartent des valeurs rendues par le serveur (une carte a pu être
	// modifiée ailleurs entre-temps). Sur une même page, le store garde la dernière bascule.
	const chemin = usePathname()
	useEffect(() => {
		oublierActivations(chemin)
	}, [chemin])

	return (
		<StoreContext.Provider
			value={{
				user,
				setUser,
			}}
		>
			{children}
		</StoreContext.Provider>
	)
}

export function useStore() {
	return useContext(StoreContext)
}
