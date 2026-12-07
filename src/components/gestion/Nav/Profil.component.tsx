import Image from 'next/image'
import Link from 'next/link'

export type ProfilNav = {
	nom: string
	restaurant: string | null
	photo: string | null
}

/** Lien vers le profil, en bas de la navigation (barre latérale et menu du téléphone). */
export default function ProfilComponent({ profil, onNaviguer }: { profil: ProfilNav; onNaviguer?: () => void }) {
	return (
		<div className={'group flex flex-col gap-2 no-underline'}>
			<span className="italic text-white">Profil</span>
			<Link
				href={'/admin/profil'}
				data-tuto="nav-profil"
				onClick={onNaviguer}
				className="flex w-full flex-row items-center justify-between gap-2 rounded-lg p-2 no-underline transition hover:bg-sky-900 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-white"
			>
				<Image
					alt="photo profil"
					src={profil.photo || '/assets/navbar/pp.png'}
					unoptimized={!!profil.photo}
					width={35}
					height={35}
					className="h-[35px] w-[35px] shrink-0 rounded-full object-cover"
				/>
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="truncate text-sm text-slate-50">{profil.nom}</span>
					{profil.restaurant && <span className="truncate text-xs text-slate-50/80">{profil.restaurant}</span>}
				</div>
				<i aria-hidden="true" className="fi fi-rr-menu-dots-vertical icon text-lg"></i>
			</Link>
		</div>
	)
}
