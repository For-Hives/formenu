'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Tab, Tabs } from '@nextui-org/react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import type * as zod from 'zod'
import { ZoneImageComponent } from '@/components/gestion/Images/ZoneImage.component'
import {
	annulerChangementEmail,
	majListePublique,
	majLogo,
	majProfil,
	renvoyerEmailConfirmation,
} from '@/lib/gestion/actions'
import { ICONE_ERREUR, ICONE_OK, idToast } from '@/lib/gestion/icones-toast'
import { preparerImage } from '@/lib/gestion/images'
import { schemaChangementMotDePasse } from '@/lib/gestion/regles-compte'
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

// Champs de texte : bordure visible (la classe `border` manquait, seule une ombre légère dessinait le champ) et marge
// intérieure.
const CHAMP = 'min-w-0 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm focus:border-sky-700'
const ERREUR_CHAMP = 'mt-1 text-xs text-red-600'
const BOUTON =
	'w-full rounded-md bg-sky-900 sm:w-[275px] p-2 text-white no-underline hover:bg-sky-700 disabled:cursor-wait disabled:opacity-60'

type DonneesMotDePasse = zod.infer<typeof schemaChangementMotDePasse>

export function FormTabsComponent({
	user,
	restaurant = null,
	logo = null,
	emailEnAttente = null,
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
	/** Nouvelle adresse email en attente de confirmation (lien envoyé à cette adresse), ou null. */
	emailEnAttente?: { email: string } | null
}) {
	const [activeTab, setActiveTab] = useState<string | number>('general-configuration')
	// Photo de profil choisie (réduite au besoin), envoyée avec le formulaire ; aperçu immédiat.
	const [photo, setPhoto] = useState<File | null>(null)
	const [apercuPhoto, setApercuPhoto] = useState<string | null>(user.profilePictureUrl ?? null)
	const [envoiProfil, setEnvoiProfil] = useState(false)
	const [logoUrl, setLogoUrl] = useState<string | null>(logo?.url ?? null)
	const [envoiLogo, setEnvoiLogo] = useState(false)
	const [envoiMotDePasse, setEnvoiMotDePasse] = useState(false)
	const [envoiRestaurant, setEnvoiRestaurant] = useState(false)
	const [envoiDemandeEmail, setEnvoiDemandeEmail] = useState(false)
	// Champ email suivi : le mot de passe actuel n'est demandé que pour une adresse nouvelle (ni l'actuelle, ni celle
	// déjà en attente). Remis à l'adresse en service après un enregistrement ou une annulation, et quand elle change.
	const [emailSaisi, setEmailSaisi] = useState(user.email ?? '')
	const [emailConnu, setEmailConnu] = useState(user.email)
	if (emailConnu !== user.email) {
		setEmailConnu(user.email)
		setEmailSaisi(user.email ?? '')
	}
	const [motDePasseEmail, setMotDePasseEmail] = useState('')
	const normaliser = (v: string | null | undefined) => (v ?? '').trim().toLowerCase()
	const adresseNouvelle =
		normaliser(emailSaisi) !== normaliser(user.email) && normaliser(emailSaisi) !== normaliser(emailEnAttente?.email)
	// Identifiants des champs, reliés à leurs libellés (les questions étaient de simples <span>).
	const id = useId()

	// Plus de session dans le navigateur : les Server Actions relisent l'utilisateur depuis le cookie HTTP-only.
	const session = null
	const router = useRouter()

	const {
		register,
		handleSubmit,
		formState: { errors },
		reset,
	} = useForm<DonneesMotDePasse>({
		resolver: zodResolver(schemaChangementMotDePasse),
	})
	// Les champs ne sont vidés qu'une fois le mot de passe changé : ils l'étaient avant la réponse du serveur, et
	// après un refus (ancien mot de passe incorrect…) tout était à retaper.
	const onSubmit = async (data: DonneesMotDePasse) => {
		setEnvoiMotDePasse(true)
		try {
			await changePassword(session, data)
			reset()
		} catch {
			// Refus ou absence de réponse : déjà notifiés par changePassword, les champs restent remplis.
		} finally {
			setEnvoiMotDePasse(false)
		}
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
				// Nouvelle adresse : rien n'est changé avant la confirmation, le bloc sous le champ le dit.
				succes(
					reponse.data.emailEnvoye
						? 'Profil enregistré : confirmez votre nouvelle adresse avec le lien reçu.'
						: 'Profil modifié avec succès'
				)
				setPhoto(null)
				// Le champ montre l'adresse réellement en service : la nouvelle attend sa confirmation (bloc en dessous).
				setEmailSaisi(user.email ?? '')
				setMotDePasseEmail('')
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

	// Changement d'email en attente : renvoi du lien (nouveau lien, limité) ou abandon de la demande.
	const agirSurDemandeEmail = async (geste: 'renvoyer' | 'annuler') => {
		setEnvoiDemandeEmail(true)
		try {
			const reponse = geste === 'renvoyer' ? await renvoyerEmailConfirmation() : await annulerChangementEmail()
			if (reponse?.ok) {
				succes(geste === 'renvoyer' ? 'Email de confirmation renvoyé' : 'Demande de changement d’adresse annulée')
				// Annulation : seul le champ email revient à l'adresse en service ; le reste de la saisie est gardé.
				if (geste === 'annuler') setEmailSaisi(user.email ?? '')
				router.refresh()
			} else {
				erreur(reponse?.message)
				router.refresh()
			}
		} catch {
			erreur(MESSAGE_SANS_REPONSE)
		} finally {
			setEnvoiDemandeEmail(false)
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
		setEnvoiRestaurant(true)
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
		} finally {
			setEnvoiRestaurant(false)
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
			// (« Mon restaurant », où l'on change le logo, était coupé à 390 px). Les onglets s'élargissent pour remplir
			// chaque ligne : « Mon restaurant », seul sur la seconde, ne flotte plus dans un grand bloc gris.
			classNames={{ tabList: 'flex-wrap overflow-x-visible', tab: 'w-auto grow sm:grow-0' }}
		>
			<Tab
				key="general-configuration"
				title="Configuration générale"
				data-tuto="profil-onglet-general"
				className={'text-base no-underline'}
			>
				{/* Remonté seulement quand l'adresse en service change (confirmée ailleurs) : une demande annulée ne fait plus
				    perdre le nom ou le téléphone en cours de saisie. */}
				<form
					key={user.email ?? ''}
					className="flex flex-col gap-6"
					onSubmit={onSubmitGeneral}
					data-tuto="profil-general"
				>
					<fieldset className="flex flex-col gap-2">
						<legend className="mb-2">Comment vous appelez-vous ?</legend>
						<div className="flex w-full flex-col gap-4 sm:flex-row">
							<input
								type="text"
								name="lastname"
								aria-label="Nom"
								autoComplete="family-name"
								placeholder="Nom"
								className={`grow ${CHAMP}`}
								defaultValue={user.lastname as string}
							/>
							<input
								type="text"
								name="firstname"
								aria-label="Prénom"
								autoComplete="given-name"
								placeholder="Prénom"
								className={`grow ${CHAMP}`}
								defaultValue={user.firstname as string}
							/>
						</div>
					</fieldset>
					<div className="flex flex-col gap-2">
						<label htmlFor={`${id}-email`}>Quelle est votre adresse email ?</label>
						<input
							id={`${id}-email`}
							type="email"
							name="email"
							autoComplete="email"
							placeholder="exemple@formenu.fr"
							className={CHAMP}
							value={emailSaisi}
							onChange={e => setEmailSaisi(e.target.value)}
						/>
						{adresseNouvelle && (
							<div className="flex flex-col gap-2">
								<label htmlFor={`${id}-mdp-email`}>Votre mot de passe actuel, pour changer d&apos;adresse email</label>
								<input
									id={`${id}-mdp-email`}
									type="password"
									name="currentPassword"
									autoComplete="current-password"
									required
									className={CHAMP}
									value={motDePasseEmail}
									onChange={e => setMotDePasseEmail(e.target.value)}
								/>
							</div>
						)}
						{emailEnAttente && (
							<div
								role="status"
								data-testid="email-en-attente"
								className="flex flex-col gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-gray-900"
							>
								<p>
									Un email de confirmation a été envoyé à <strong className="break-all">{emailEnAttente.email}</strong>{' '}
									; votre adresse actuelle reste <strong className="break-all">{user.email}</strong> jusqu&apos;à la
									confirmation. Le lien est valable 24 heures.
								</p>
								<div className="flex flex-col gap-2 sm:flex-row">
									<button
										type="button"
										onClick={() => void agirSurDemandeEmail('renvoyer')}
										disabled={envoiDemandeEmail}
										className="rounded-md border border-sky-900 bg-white px-4 py-2 text-sky-900 no-underline hover:bg-sky-50 disabled:cursor-wait disabled:opacity-60"
									>
										Renvoyer l&apos;email
									</button>
									<button
										type="button"
										onClick={() => void agirSurDemandeEmail('annuler')}
										disabled={envoiDemandeEmail}
										className="rounded-md border border-red-700 bg-white px-4 py-2 text-red-700 no-underline hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
									>
										Annuler la demande
									</button>
								</div>
							</div>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<label htmlFor={`${id}-telephone`}>Quel est votre numéro de téléphone ?</label>
						<input
							id={`${id}-telephone`}
							type="tel"
							name="phone"
							autoComplete="tel"
							placeholder="+33 6 00 00 00 00"
							className={CHAMP}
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
						/>
						{/* Sous la zone et non dedans : l'intérieur de la zone est masqué tant qu'une image est affichée (il
						    n'apparaît qu'au survol), le message restait invisible, et jamais visible au toucher. */}
						{photo ? (
							<p className="text-sm font-semibold text-sky-900" role="status">
								Nouvelle photo prête : cliquez sur « Enregistrer les changements » pour la garder.
							</p>
						) : (
							apercuPhoto && (
								<p className="text-sm text-gray-500">
									Cliquez sur l&apos;image ou déposez-en une autre pour la remplacer.
								</p>
							)
						)}
					</div>
					<div className="flex w-full justify-end">
						<button type="submit" disabled={envoiProfil} className={BOUTON}>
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
				<form onSubmit={handleSubmit(onSubmit)} method="POST" className="flex flex-col gap-6" noValidate>
					<div className="flex flex-col gap-2">
						<label htmlFor={`${id}-ancien`}>Quel est votre ancien mot de passe ?</label>
						<input
							id={`${id}-ancien`}
							type="password"
							autoComplete="current-password"
							{...register('currentPassword')}
							placeholder="************"
							aria-invalid={Boolean(errors.currentPassword)}
							aria-describedby={errors.currentPassword ? `${id}-ancien-erreur` : undefined}
							className={CHAMP}
						/>
						{errors.currentPassword && (
							<p id={`${id}-ancien-erreur`} className={ERREUR_CHAMP}>
								{errors.currentPassword.message}
							</p>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<label htmlFor={`${id}-nouveau`}>Nouveau mot de passe ?</label>
						<input
							id={`${id}-nouveau`}
							type="password"
							autoComplete="new-password"
							{...register('password')}
							placeholder="************"
							aria-invalid={Boolean(errors.password)}
							aria-describedby={errors.password ? `${id}-nouveau-erreur` : undefined}
							className={CHAMP}
						/>
						{errors.password && (
							<p id={`${id}-nouveau-erreur`} className={ERREUR_CHAMP}>
								{errors.password.message}
							</p>
						)}
					</div>
					<div className="flex flex-col gap-2">
						<label htmlFor={`${id}-confirmation`}>Confirmation de votre nouveau mot de passe</label>
						<input
							id={`${id}-confirmation`}
							type="password"
							autoComplete="new-password"
							{...register('passwordConfirmation')}
							placeholder="************"
							aria-invalid={Boolean(errors.passwordConfirmation)}
							aria-describedby={errors.passwordConfirmation ? `${id}-confirmation-erreur` : undefined}
							className={CHAMP}
						/>
						{errors.passwordConfirmation && (
							<p id={`${id}-confirmation-erreur`} className={ERREUR_CHAMP}>
								{errors.passwordConfirmation.message}
							</p>
						)}
					</div>
					<div className="flex w-full justify-end">
						<button type="submit" disabled={envoiMotDePasse} className={BOUTON}>
							{envoiMotDePasse ? 'Modification…' : 'Changer mon mot de passe'}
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
								{logoUrl && !envoiLogo && (
									// Au toucher, rien d'autre ne dit que la zone change le logo (son texte n'apparaît qu'au survol).
									<p className="mt-2 text-sm text-gray-500">
										Cliquez sur le logo ou déposez-en un autre pour le remplacer.
									</p>
								)}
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
									className="rounded-md border border-red-700 px-4 py-2 text-sm text-red-700 no-underline hover:bg-red-50 disabled:opacity-60"
								>
									Retirer le logo
								</button>
							)}
						</div>
					</section>
					<form className="flex flex-col gap-6" onSubmit={onSubmitRestaurant} data-tuto="profil-liste-publique">
						<div className="flex flex-col gap-2">
							<span id={`${id}-liste`}>Votre restaurant dans la liste publique</span>
							<p className="text-sm text-gray-500">
								{`La page d'accueil de app.formenu.fr présente le restaurant de démonstration et les restaurants qui l'acceptent. Que vous y apparaissiez ou non, votre carte reste ouverte à son adresse${restaurant.slug ? ` (app.formenu.fr/${restaurant.slug})` : ''} et par vos QR codes.`}
							</p>
						</div>
						<label className="flex cursor-pointer flex-row items-center gap-4 py-2">
							<input
								type="checkbox"
								name="listePublique"
								defaultChecked={restaurant.listePublique}
								aria-describedby={`${id}-liste`}
								className="h-6 w-6 shrink-0 cursor-pointer rounded border-gray-300 text-sky-900 shadow-sm"
							/>
							<span>Faire apparaître mon restaurant dans la liste publique</span>
						</label>
						{!restaurant.enLigne && (
							<p className="text-sm text-gray-500">
								{`Votre carte n'est pas encore en ligne : elle n'apparaîtra dans la liste qu'une fois en ligne.`}
							</p>
						)}
						<div className="flex w-full justify-end">
							<button type="submit" disabled={envoiRestaurant} className={BOUTON}>
								{envoiRestaurant ? 'Enregistrement…' : 'Enregistrer les changements'}
							</button>
						</div>
					</form>
				</Tab>
			)}
		</Tabs>
	)
}

export default FormTabsComponent
