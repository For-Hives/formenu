'use client'
import Fuse from 'fuse.js'
import { type ChangeEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { fuze_config } from '@/lib/carte/config/fuze_config'
import { useFilterStore } from '@/lib/carte/providers/useFilterStore'
import { platsRecherches } from '@/lib/carte/recherche'
import type { AvecRestaurant, CarteDish } from '@/lib/carte/types'

/**
 * `dishes` are the dishes of the current category. They are loaded on the
 * server (see Nav.components.tsx): this component must not call the API itself.
 */
export function FuzzySearchFieldComponents({
	dishes,
	content_website_from_company,
}: AvecRestaurant & { dishes?: CarteDish[] }) {
	const searchRef = useRef<HTMLElement>(null)
	const [query, setQuery] = useState('')
	const [_active, setActive] = useState(false)
	const fuse = useMemo(() => (dishes ? new Fuse(dishes, fuze_config) : null), [dishes])
	const setDataStore = useFilterStore(state => state.setData)
	const setSearchTerms = useFilterStore(state => state.setSearchTerms)
	const searchTerms = useFilterStore(state => state.searchTerms)

	const onChange = (e: ChangeEvent<HTMLInputElement>) => {
		setQuery(e.target.value)
	}

	const onFocus = () => {
		setActive(true)
	}

	const onClick = (e: MouseEvent<HTMLInputElement>) => {
		if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
			setActive(false)
		}
	}

	/**
	 * Plats affichés : ceux que Fuse.js trouve (recherche floue), aucun si la recherche ne trouve rien, tous
	 * sans recherche.
	 */
	useEffect(() => {
		setDataStore(dishes ? platsRecherches(dishes, query, fuse ?? undefined) : dishes!)
		setSearchTerms(query)
	}, [query, dishes, fuse, setDataStore, setSearchTerms])

	useEffect(() => {
		setQuery(searchTerms)
	}, [searchTerms])

	return (
		<div className={'relative flex w-full max-w-lg items-center justify-end shadow-xl'}>
			<input
				className={`flex w-full items-center rounded-lg border border-${
					content_website_from_company?.color ?? 'blue'
				}-950 bg-gray-50 py-3 pl-12 text-sm`}
				placeholder={'Rechercher un plat avec un mot clé...'}
				aria-label={'Rechercher un plat'}
				onChange={onChange}
				onFocus={onFocus}
				onClick={onClick}
				value={query}
				type="text"
			/>
			<CustomSvgComponents
				url={'/icons/magnifying-glass.svg'}
				classNames={`ml-5 absolute top-1/2 transform -translate-y-1/2 left-0 h-[15px]! w-[15px]! bg-${
					content_website_from_company?.color ?? 'blue'
				}-950`}
			/>
		</div>
	)
}
