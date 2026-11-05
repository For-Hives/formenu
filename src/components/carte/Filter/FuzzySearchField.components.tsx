'use client'
import Fuse, { type FuseResult } from 'fuse.js'
import { type ChangeEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { CustomSvgComponents } from '@/components/carte/CustomSvg.components'
import { fuze_config } from '@/lib/carte/config/fuze_config'
import { useFilterStore } from '@/lib/carte/providers/useFilterStore'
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
	const [results, setResults] = useState<FuseResult<CarteDish>[]>([])
	const fuse = useMemo(() => (dishes ? new Fuse(dishes, fuze_config) : null), [dishes])
	const setDataStore = useFilterStore(state => state.setData)
	const setSearchTerms = useFilterStore(state => state.setSearchTerms)
	const searchTerms = useFilterStore(state => state.searchTerms)

	const onChange = (e: ChangeEvent<HTMLInputElement>) => {
		const query = e.target.value
		setQuery(query)
		if (query.length) {
			if (!fuse) return
			const results = fuse.search(query)
			setResults(results)
		} else {
			setDataStore(dishes!)
			setResults([])
		}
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
	 * Update data store when data is updated (filter dishes via Fuse.js (fuzzy search))
	 */
	useEffect(() => {
		if (query.length > 0 && results.length > 0) {
			// Only process the search results if there is a query and there are results
			const scoredData = results
				.map(result => ({
					...result.item,
					score: result.score,
				}))
				.sort((a, b) => a.score! - b.score!) // SortComponents by score

			setDataStore(scoredData)
		} else {
			// If the query is empty, reset the data store to the full list of dishes
			setDataStore(dishes!)
		}
		setSearchTerms(query) // This might be redundant if `setQuery` already updates the search terms in the store
	}, [results, query, dishes, setDataStore, setSearchTerms])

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
				classNames={`ml-5 absolute top-1/2 transform -translate-y-1/2 left-0 !h-[15px] !w-[15px] bg-${
					content_website_from_company?.color ?? 'blue'
				}-950`}
			/>
		</div>
	)
}
