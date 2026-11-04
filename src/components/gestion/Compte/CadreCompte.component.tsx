// Cadre des pages de compte (inscription, confirmation de l'email, mot de passe oublié, réinitialisation, lot L8) :
// même mise en page et mêmes classes que la page de connexion (admin/connexion/Signin.tsx), illustration comprise.
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'

// Import statique (servi par /_next/static) : /admin/menu_final.svg passe derrière la protection de /admin et ne
// s'affiche pas sans session (c'est le cas, gardé à l'identique, de la page de connexion).
import logo from '@/images/gestion/menu_final.svg'

export function CadreCompte({ titre, intro, children }: { titre: string; intro?: ReactNode; children?: ReactNode }) {
	return (
		<div className="relative flex h-[95vh] max-h-screen overflow-hidden md:h-screen">
			<div className="flex flex-1 flex-col justify-center px-4 sm:px-6 md:py-12 md:pt-12 lg:flex-none lg:px-20 xl:px-24">
				<div className="mx-auto w-full max-w-sm xl:w-96">
					<div>
						<Link className="flex flex-row items-center no-underline" href={'/admin'}>
							<Image alt="Logo ForMenu" width={50} height={50} src={logo} />
						</Link>
						<h2 className="mt-6 text-3xl font-bold tracking-tight text-gray-900">{titre}</h2>
					</div>
					<div className="mt-8">
						{intro ? (
							<div>
								<p className="text-sm font-medium leading-6 text-gray-900">{intro}</p>
							</div>
						) : null}
						<div className="mt-6">{children}</div>
					</div>
				</div>
			</div>

			<div className="relative hidden w-full flex-1 translate-x-[15%] transform xl:block">
				<div className="flex h-full items-center justify-end">
					<Image
						src={'/assets/signin-assets/illustration.webp'}
						alt={'background formenu'}
						width={1300}
						height={750}
						className={'object-contain'}
					/>
				</div>
			</div>
		</div>
	)
}

/** Lien secondaire sous un formulaire (classes du lien « J'ai oublié mon mot de passe »). */
export function LienCompte({ href, children }: { href: string; children: ReactNode }) {
	return (
		<div className="flex items-center justify-start">
			<div className="text-sm">
				<Link href={href} className="font-medium text-slate-600 hover:text-blue-500">
					{children}
				</Link>
			</div>
		</div>
	)
}

/** Bouton principal (classes du bouton « Se connecter »). */
export function BoutonCompte({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
	return (
		<div className="flex w-full justify-center">
			<button
				type="submit"
				disabled={disabled}
				className="h-[40px] w-full rounded-md bg-sky-900 text-sm text-white no-underline"
			>
				{children}
			</button>
		</div>
	)
}
