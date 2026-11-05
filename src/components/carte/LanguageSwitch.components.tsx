'use client'
import Image from 'next/image'
import Link from 'next/link'
// get current language in this state
import { useRouter } from 'next/navigation'

export function LanguageSwitchComponents() {
	// useRouter() de next/navigation n'a pas de `locale` : toujours undefined, comme dans l'ancienne carte.
	const { locale } = useRouter() as ReturnType<typeof useRouter> & { locale?: string }
	return (
		<Link
			href={`${locale === 'FR' ? process.env.NEXT_PUBLIC_URL_ALT : process.env.NEXT_PUBLIC_URL}`}
			className={`btn-nav border-blue-950`}
		>
			<Image
				src={`${locale === 'FR' ? '/icons/flag_united-kingdom.svg' : '/icons/flag_france.svg'}`}
				alt={`${locale === 'FR' ? 'Passer la carte en anglais' : 'Carte en français'}`}
				width={30}
				height={30}
			/>
		</Link>
	)
}
