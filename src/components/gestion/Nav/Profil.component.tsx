import Image from 'next/image'
import Link from 'next/link'
import { moi } from '@/lib/gestion/serveur/operations'
import { exigerSession } from '@/lib/gestion/serveur/session'

export default async function ProfilComponent() {
	// Session revérifiée côté serveur (cookie HTTP-only de Payload) ; sans session, renvoi vers la connexion.
	const user = await moi(await exigerSession())

	return (
		<div className={'group flex flex-col gap-2 no-underline'}>
			<span className="italic text-white">Profil</span>
			<Link
				href={'/admin/profil'}
				className="flex w-full flex-row items-center justify-between rounded-lg p-2 no-underline transition hover:bg-sky-900"
			>
				<Image
					alt="photo profil"
					src={user?.profilePictureUrl || '/assets/navbar/pp.png'}
					unoptimized={!!user?.profilePictureUrl}
					width={35}
					height={35}
					className="h-[35px] w-[35px] shrink-0 rounded-full object-cover"
				/>
				<div className="flex flex-col">
					<span className="text-sm text-slate-50">
						{user?.lastname?.toUpperCase()} {user?.firstname}
					</span>
					<span className="text-xs text-slate-50/80">{user?.company?.name}</span>
				</div>
				{/* @ts-expect-error href sur un div, recopié de l'ancien admin (sans effet) */}
				<div href="/admin/profil">
					<i className="fi fi-rr-menu-dots-vertical icon text-lg"></i>
				</div>
			</Link>
		</div>
	)
}
