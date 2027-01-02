/** Deux arcs superposés qui tournent ensemble, l'un plein, l'autre en pointillés. */
export function SpinnerComponents({ size = 'md' }: { size?: 'sm' | 'md' }) {
	const arc = `absolute h-full w-full rounded-full border-transparent border-b-blue-950 ${size === 'sm' ? 'border-2' : 'border-3'}`

	return (
		<div role="status" aria-label={'Chargement'} className={'flex items-center justify-center'}>
			<div className={`relative ${size === 'sm' ? 'h-5 w-5' : 'h-8 w-8'}`}>
				<i className={`${arc} animate-spinner-ease`} />
				<i className={`${arc} animate-spinner-linear border-dotted opacity-75`} />
			</div>
		</div>
	)
}
