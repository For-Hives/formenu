import Image from 'next/image'

export function CardBackgroundComponents({
	placementClassName,
	src,
}: {
	placementClassName?: string
	src?: string | null
}) {
	return (
		<div
			className={`fixed -z-10 h-[75vw] w-[50vw] transform md:h-[50vw] md:w-[33vw] lg:h-[40vw] lg:w-[25vw] xl:h-[35vw] xl:w-[25vw] 2xl:h-[30vw] 2xl:w-[20vw] ${placementClassName} opacity-10 grayscale`}
		>
			<div className={'relative h-full w-full'}>
				<Image
					className={'rounded-xl object-cover object-center'}
					src={src ?? '/images/bg_1.jpg'}
					fill
					// Décor grisé à 10 % d'opacité : taille de son cadre (50vw, 33vw puis 25vw et 20vw), pas plus.
					sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
					alt={''}
				/>
			</div>
			<div className={'absolute left-6 top-6 -z-10 h-full w-full rounded-xl border-2 border-gray-950/75'} />
		</div>
	)
}
