'use client'
import { createContext, type Dispatch, type ReactNode, type SetStateAction, useContext, useState } from 'react'

type Utilisateur = { firstname: string | null; lastname: string | null }

const StoreContext = createContext<{ user: Utilisateur; setUser: Dispatch<SetStateAction<Utilisateur>> } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<Utilisateur>({
		firstname: null,
		lastname: null,
	})
	const [_company, _setCompany] = useState()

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
