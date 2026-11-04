'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Tab, Tabs } from '@nextui-org/react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import * as zod from 'zod'
import { majListePublique, majProfil } from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK } from '@/lib/gestion/icones-toast'
import { changePassword } from '@/lib/gestion/services/auth/changePassword'
import type { VisibiliteRestaurant } from '@/lib/gestion/types'

const schema = zod
	.object({
		currentPassword: zod.string({ required_error: 'Mot de passe est requis' }),
		password: zod
			.string({ required_error: 'Mot de passe est requis' })
			.regex(
				/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[a-zA-Z]).{8,}$/gm,
				'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial'
			),
		passwordConfirmation: zod
			.string({ required_error: 'Mot de passe est requis' })
			.regex(
				/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[a-zA-Z]).{8,}$/gm,
				'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial'
			),
	})
	// @ts-expect-error clés absentes du schéma (ancien admin) : ce required() ne change rien, les trois champs sont déjà requis
	.required({ oldPassword: true, newPassword: true, confirmNewPassword: true })

export function FormTabsComponent({
	user,
	restaurant = null,
}: {
	user: { lastname: string | null; firstname: string | null; email: string | null; phoneNumber: string | null }
	restaurant?: VisibiliteRestaurant | null
}) {
	const [activeTab, setActiveTab] = useState<string | number>('general-configuration')

	// Plus de session dans le navigateur : les Server Actions relisent l'utilisateur depuis le cookie HTTP-only.
	const session = null
	const router = useRouter()

	const {
		register,
		handleSubmit,
		formState: { errors },
		reset,
	} = useForm<zod.infer<typeof schema>>({
		resolver: zodResolver(schema),
	})
	const onSubmit = (data: zod.infer<typeof schema>) => {
		changePassword(session, data).catch(() => {})
		reset()
	}

	// « Configuration générale » : l'ancien formulaire n'enregistrait rien (aucun gestionnaire d'envoi).
	const onSubmitGeneral = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const reponse = await majProfil(new FormData(event.currentTarget))
		if (reponse?.ok) {
			toast('Profil modifié avec succès', { type: 'success', icon: ICONE_OK, toastId: 'toast-alert' })
			router.refresh()
		} else {
			toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
				type: 'error',
				icon: ICONE_ERREUR,
				toastId: 'toast-alert',
			})
		}
	}

	// « Mon restaurant » : accord pour apparaître dans la liste publique de app.formenu.fr (décision du 03/11/2026).
	const onSubmitRestaurant = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const valeur = new FormData(event.currentTarget).get('listePublique') === 'on'
		const reponse = await majListePublique(valeur)
		if (reponse?.ok) {
			toast('Choix enregistré', { type: 'success', icon: ICONE_OK, toastId: 'toast-alert' })
			router.refresh()
		} else {
			toast(reponse?.message || 'Une erreur est survenue, veuillez réessayer plus tard', {
				type: 'error',
				icon: ICONE_ERREUR,
				toastId: 'toast-alert',
			})
		}
	}

	return (
		<Tabs aria-label="Options" selectedKey={activeTab} onSelectionChange={setActiveTab} className={'flex w-full'}>
			<Tab key="general-configuration" title="Configuration générale" className={'text-base no-underline'}>
				<form className="flex flex-col gap-6" onSubmit={onSubmitGeneral}>
					<div className="flex flex-col gap-2">
						<span>Comment vous appelez vous ?</span>
						<div className="flex w-full flex-row gap-4">
							<input
								type="text"
								name="lastname"
								placeholder="Nom"
								className="grow rounded-md border-sky-900 shadow-sm"
								defaultValue={user.lastname as string}
							/>
							<input
								type="text"
								name="firstname"
								placeholder="Prénom"
								className="grow rounded-md border-sky-900 shadow-sm"
								defaultValue={user.firstname as string}
							/>
						</div>
					</div>
					<div className="flex flex-col gap-2">
						<span>Quel est votre adresse email ?</span>
						<input
							type="email"
							name="email"
							placeholder="exemple@formenu.fr"
							className="rounded-md border-sky-900 shadow-sm"
							defaultValue={user.email as string}
						/>
					</div>
					<div className="flex flex-col gap-2">
						<span>Quel est votre numéro de téléphone ?</span>
						<input
							type="tel"
							name="phone"
							placeholder="+33 6 00 00 00 00"
							className="rounded-md border-sky-900 shadow-sm"
							defaultValue={user.phoneNumber as string}
						/>
					</div>
					<div className="flex flex-col gap-2">
						<span>Image de profil</span>
						<div className="flex w-full items-center justify-center">
							<label
								htmlFor="dropzone-file"
								className="dark:hover:bg-bray-800 flex h-48 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:hover:border-gray-500 dark:hover:bg-gray-600"
							>
								<div className="flex flex-col items-center justify-center pb-6 pt-5">
									<svg
										className="mb-4 h-8 w-8 text-gray-500 dark:text-gray-400"
										aria-hidden="true"
										xmlns="http://www.w3.org/2000/svg"
										fill="none"
										viewBox="0 0 20 16"
									>
										<path
											stroke="currentColor"
											strokeLinecap="round"
											strokeLinejoin="round"
											strokeWidth="2"
											d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"
										/>
									</svg>
									<p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
										<span className="font-semibold">Click to upload</span> or drag and drop
									</p>
									<p className="text-xs text-gray-500 dark:text-gray-400">SVG, PNG or JPG</p>
								</div>
								<input
									id="dropzone-file"
									name="photo"
									type="file"
									accept="image/png,image/jpeg,image/webp"
									className="hidden"
								/>
							</label>
						</div>
					</div>
					<div className="flex w-full justify-end">
						<button
							type="submit"
							className="w-[275px] rounded-md bg-sky-900 p-2 text-white no-underline hover:bg-sky-700"
						>
							Enregistrer les changements
						</button>
					</div>
				</form>
			</Tab>
			<Tab key="password" title="Mot de passe" className={'text-base no-underline'}>
				<form onSubmit={handleSubmit(onSubmit)} method="POST" className="flex flex-col gap-6">
					<div className="flex flex-col gap-2">
						<span>Quel est votre ancien mot de passe ?</span>
						<input
							type="password"
							{...register('currentPassword')}
							placeholder="************"
							className="rounded-md border-sky-900 shadow-sm"
						/>
						{errors.currentPassword && (
							<p className={'mt-2 text-xs text-red-500/80'}>{errors.currentPassword.message}</p>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<span>Nouveau mot de passe ?</span>
						<input
							type="password"
							{...register('password')}
							placeholder="************"
							className="rounded-md border-sky-900 shadow-sm"
						/>
						{errors.password && <p className={'mt-2 text-xs text-red-500/80'}>{errors.password.message}</p>}
					</div>
					<div className="flex flex-col gap-2">
						<span>Confirmation de votre nouveau mot de passe</span>
						<input
							type="password"
							{...register('passwordConfirmation')}
							placeholder="************"
							className="rounded-md border-sky-900 shadow-sm"
						/>
						{errors.passwordConfirmation && (
							<p className={'mt-2 text-xs text-red-500/80'}>{errors.passwordConfirmation.message}</p>
						)}
					</div>
					<div className="flex w-full justify-end">
						<button
							type="submit"
							className="w-[275px] rounded-md bg-sky-900 p-2 text-white no-underline hover:bg-sky-700"
						>
							Changer mon mot de passe
						</button>
					</div>
				</form>
			</Tab>
			{restaurant && (
				<Tab key="restaurant" title="Mon restaurant" className={'text-base no-underline'}>
					<form className="flex flex-col gap-6" onSubmit={onSubmitRestaurant}>
						<div className="flex flex-col gap-2">
							<span>Votre restaurant dans la liste publique</span>
							<p className="text-sm text-gray-500">
								{`La page d'accueil de app.formenu.fr présente le restaurant de démonstration et les restaurants qui l'acceptent. Que vous y apparaissiez ou non, votre carte reste ouverte à son adresse${restaurant.slug ? ` (app.formenu.fr/${restaurant.slug})` : ''} et par vos QR codes.`}
							</p>
						</div>
						<label className="flex flex-row items-center gap-4">
							<input
								type="checkbox"
								name="listePublique"
								defaultChecked={restaurant.listePublique}
								className="rounded-md border-sky-900 shadow-sm"
							/>
							<span>Faire apparaître mon restaurant dans la liste publique</span>
						</label>
						{!restaurant.enLigne && (
							<p className="text-sm text-gray-500">
								{`Votre carte n'est pas encore en ligne : elle n'apparaîtra dans la liste qu'une fois en ligne.`}
							</p>
						)}
						<div className="flex w-full justify-end">
							<button
								type="submit"
								className="w-[275px] rounded-md bg-sky-900 p-2 text-white no-underline hover:bg-sky-700"
							>
								Enregistrer les changements
							</button>
						</div>
					</form>
				</Tab>
			)}
		</Tabs>
	)
}

export default FormTabsComponent
