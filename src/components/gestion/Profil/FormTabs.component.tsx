'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Tab, Tabs } from '@nextui-org/react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import * as zod from 'zod'
import { ZoneImageComponent } from '@/components/gestion/Images/ZoneImage.component'
import { majListePublique, majLogo, majProfil } from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK, idToast } from '@/lib/gestion/icones-toast'
import { preparerImage } from '@/lib/gestion/images'
import { changePassword } from '@/lib/gestion/services/auth/changePassword'
import { MESSAGE_SANS_REPONSE } from '@/lib/gestion/services/reponse'
import { MESSAGE_ENVOI_IMPOSSIBLE } from '@/lib/gestion/services/uploadFile'
import type { VisibiliteRestaurant } from '@/lib/gestion/types'

const erreur = (message: string | null | undefined) => {
	const texte = message || 'Une erreur est survenue, veuillez réessayer plus tard'
	toast(texte, { type: 'error', icon: ICONE_ERREUR, toastId: idToast('error', texte) })
}
const succes = (message: string) =>
	toast(message, { type: 'success', icon: ICONE_OK, toastId: idToast('success', message) })

const schema = zod
	.object({
		currentPassword: zod.string({
			error: probleme => (probleme.input === undefined ? 'Mot de passe est requis' : undefined),
		}),
		password: zod
			.string({ error: probleme => (probleme.input === undefined ? 'Mot de passe est requis' : undefined) })
			.regex(
				/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[a-zA-Z]).{8,}$/gm,
				'Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial'
			),
		passwordConfirmation: zod
			.string({ error: probleme => (probleme.input === undefined ? 'Mot de passe est requis' : undefined) })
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
	logo = null,
}: {
	user: {
		lastname: string | null
		firstname: string | null
		email: string | null
		phoneNumber: string | null
		profilePictureUrl?: string | null
	}
	restaurant?: VisibiliteRestaurant | null
	/** Logo actuel du restaurant (URL relative) et nom du restaurant. */
	logo?: { url: string | null; nom: string | null } | null
}) {
	const [activeTab, setActiveTab] = useState<string | number>('general-configuration')
	// Photo de profil choisie (réduite au besoin), envoyée avec le formulaire ; aperçu immédiat.
	const [photo, setPhoto] = useState<File | null>(null)
	const [apercuPhoto, setApercuPhoto] = useState<string | null>(user.profilePictureUrl ?? null)
	const [envoiProfil, setEnvoiProfil] = useState(false)
	const [logoUrl, setLogoUrl] = useState<string | null>(logo?.url ?? null)
	const [envoiLogo, setEnvoiLogo] = useState(false)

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

	const choisirPhoto = async (fichier: File) => {
		const preparee = await preparerImage(fichier)
		if (!preparee.ok) {
			erreur(preparee.message)
			return
		}
		setPhoto(preparee.fichier)
		setApercuPhoto(URL.createObjectURL(preparee.fichier))
	}

	// « Configuration générale » : l'ancien formulaire n'enregistrait rien (aucun gestionnaire d'envoi).
	const onSubmitGeneral = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const donnees = new FormData(event.currentTarget)
		donnees.delete('photo')
		if (photo) donnees.set('photo', photo)
		setEnvoiProfil(true)
		try {
			const reponse = await majProfil(donnees)
			if (reponse?.ok) {
				succes('Profil modifié avec succès')
				setPhoto(null)
				router.refresh()
			} else {
				erreur(reponse?.message)
			}
		} catch {
			erreur(photo ? MESSAGE_ENVOI_IMPOSSIBLE : MESSAGE_SANS_REPONSE)
		} finally {
			setEnvoiProfil(false)
		}
	}

	// « Mon restaurant » : logo, affiché dans la navigation de l'admin et sur l'accueil de la carte publique.
	const envoyerLogo = async (fichier: File | null) => {
		const donnees = new FormData()
		if (fichier) {
			const preparee = await preparerImage(fichier)
			if (!preparee.ok) {
				erreur(preparee.message)
				return
			}
			donnees.set('logo', preparee.fichier)
		} else {
			donnees.set('retirer', '1')
		}
		setEnvoiLogo(true)
		try {
			const reponse = await majLogo(donnees)
			if (reponse?.ok) {
				setLogoUrl(reponse.data.url)
				succes(fichier ? 'Logo enregistré' : 'Logo retiré')
				// La navigation (rendue par le serveur) affiche le nouveau logo sans rechargement.
				router.refresh()
			} else {
				erreur(reponse?.message)
			}
		} catch {
			erreur(fichier ? MESSAGE_ENVOI_IMPOSSIBLE : MESSAGE_SANS_REPONSE)
		} finally {
			setEnvoiLogo(false)
		}
	}

	// « Mon restaurant » : accord pour apparaître dans la liste publique de app.formenu.fr (décision du 03/11/2026).
	const onSubmitRestaurant = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const valeur = new FormData(event.currentTarget).get('listePublique') === 'on'
		try {
			const reponse = await majListePublique(valeur)
			if (reponse?.ok) {
				succes('Choix enregistré')
				router.refresh()
			} else {
				erreur(reponse?.message)
			}
		} catch {
			erreur(MESSAGE_SANS_REPONSE)
		}
	}

	return (
		<Tabs
			aria-label="Options"
			data-tuto="profil-onglets"
			selectedKey={activeTab}
			onSelectionChange={setActiveTab}
			className={'flex w-full'}
			// Sur téléphone, les onglets passent à la ligne au lieu d'une barre qui défile sans le montrer
			// (« Mon restaurant », où l'on change le logo, était coupé à 390 px).
			classNames={{ tabList: 'flex-wrap overflow-x-visible', tab: 'w-auto' }}
		>
			<Tab
				key="general-configuration"
				title="Configuration générale"
				data-tuto="profil-onglet-general"
				className={'text-base no-underline'}
			>
				<form className="flex flex-col gap-6" onSubmit={onSubmitGeneral} data-tuto="profil-general">
					<div className="flex flex-col gap-2">
						<span>Comment vous appelez-vous ?</span>
						<div className="flex w-full flex-col gap-4 sm:flex-row">
							<input
								type="text"
								name="lastname"
								placeholder="Nom"
								className="min-w-0 grow rounded-md border-sky-900 shadow-sm"
								defaultValue={user.lastname as string}
							/>
							<input
								type="text"
								name="firstname"
								placeholder="Prénom"
								className="min-w-0 grow rounded-md border-sky-900 shadow-sm"
								defaultValue={user.firstname as string}
							/>
						</div>
					</div>
					<div className="flex flex-col gap-2">
						<span>Quelle est votre adresse email ?</span>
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
					<div className="flex flex-col gap-2" data-tuto="profil-photo">
						<span>Image de profil</span>
						<ZoneImageComponent
							apercu={apercuPhoto}
							alt="Votre photo de profil"
							onFichier={choisirPhoto}
							ajustement="object-contain"
						>
							{photo && (
								<p className="mt-2 text-xs font-semibold text-sky-900">Nouvelle photo prête à être enregistrée</p>
							)}
						</ZoneImageComponent>
					</div>
					<div className="flex w-full justify-end">
						<button
							type="submit"
							disabled={envoiProfil}
							className="w-full rounded-md bg-sky-900 sm:w-[275px] p-2 text-white no-underline hover:bg-sky-700 disabled:cursor-wait disabled:opacity-60"
						>
							{envoiProfil ? 'Enregistrement…' : 'Enregistrer les changements'}
						</button>
					</div>
				</form>
			</Tab>
			<Tab
				key="password"
				title="Mot de passe"
				data-tuto="profil-onglet-mot-de-passe"
				className={'text-base no-underline'}
			>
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
							className="w-full rounded-md bg-sky-900 sm:w-[275px] p-2 text-white no-underline hover:bg-sky-700"
						>
							Changer mon mot de passe
						</button>
					</div>
				</form>
			</Tab>
			{restaurant && (
				<Tab
					key="restaurant"
					title="Mon restaurant"
					data-tuto="profil-onglet-restaurant"
					className={'text-base no-underline'}
				>
					<section className="mb-10 flex flex-col gap-3" aria-labelledby="titre-logo" data-tuto="profil-logo">
						<div className="flex flex-col gap-1">
							<span id="titre-logo">Logo de votre restaurant</span>
							<p className="text-sm text-gray-500">
								Il s'affiche en haut à gauche de votre administration et sur l'accueil de votre carte. Un logo carré ou
								sur fond transparent rend le mieux.
							</p>
						</div>
						<div className="flex flex-col gap-4 sm:flex-row sm:items-start">
							<div className="w-full sm:w-64">
								<ZoneImageComponent
									apercu={logoUrl}
									alt={`Logo de ${logo?.nom ?? 'votre restaurant'}`}
									onFichier={envoyerLogo}
									enCours={envoiLogo}
									ajustement="object-contain"
								/>
							</div>
							{logoUrl && (
								<button
									type="button"
									onClick={() => {
										// Le logo est aussi l'image d'accueil de la carte publique : on demande avant de le retirer.
										if (window.confirm("Retirer le logo ? Il disparaîtra aussi de l'accueil de votre carte.")) {
											void envoyerLogo(null)
										}
									}}
									disabled={envoiLogo}
									className="rounded-md border border-red-700 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
								>
									Retirer le logo
								</button>
							)}
						</div>
					</section>
					<form className="flex flex-col gap-6" onSubmit={onSubmitRestaurant} data-tuto="profil-liste-publique">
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
								className="w-full rounded-md bg-sky-900 sm:w-[275px] p-2 text-white no-underline hover:bg-sky-700"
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
