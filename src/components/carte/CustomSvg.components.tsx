export function CustomSvgComponents({ url, classNames }: { url: string | null | undefined; classNames?: string }) {
	return (
		<div
			className={`h-[20px] w-[20px] ${classNames}`}
			style={{
				maskImage: `url(${url})`,
				WebkitMaskImage: `url(${url})`,
				maskRepeat: 'no-repeat',
				WebkitMaskRepeat: 'no-repeat',
				maskPosition: 'center',
				WebkitMaskPosition: 'center',
				maskSize: 'contain',
				WebkitMaskSize: 'contain',
			}}
		/>
	)
}
