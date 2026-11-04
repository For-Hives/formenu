'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@nextui-org/react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'

import { BoutonCompte, CadreCompte, LienCompte } from '@/components/gestion/Compte/CadreCompte.component'
import { reinitialiser } from '@/lib/gestion/actions-compte'
import { schemaReinitialisation } from '@/lib/gestion/regles-compte'

const reglagesChamp = { size: 'sm', radius: 'sm', variant: 'bordered', color: 'primary' }

export default function Reinitialiser({ jeton }) {
	const [fait, setFait] = useState(false)
	const [enCours, setEnCours] = useState(false)
	const {
		register,
		handleSubmit,
		setError,
		formState: { errors },
	} = useForm({ resolver: zodResolver(schemaReinitialisation) })

	if (!jeton) {
		return (
			<CadreCompte
				titre="Lien invalide"
				intro="Ce lien est incomplet. Demandez un nouveau lien depuis la page « mot de passe oublié »."
			>
				<LienCompte href="/admin/mot-de-passe-oublie">{`J'ai oublié mon mot de passe`}</LienCompte>
			</CadreCompte>
		)
	}

	if (fait) {
		return (
			<CadreCompte
				titre="Mot de passe changé"
				intro="Votre nouveau mot de passe est enregistré. Vous pouvez vous connecter."
			>
				<LienCompte href="/admin/connexion">Me connecter</LienCompte>
			</CadreCompte>
		)
	}

	const onSubmit = async data => {
		setEnCours(true)
		const r = await reinitialiser(jeton, data).catch(() => ({ ok: false }))
		setEnCours(false)
		if (r.ok) return setFait(true)
		if (r.erreurs) {
			for (const [champ, message] of Object.entries(r.erreurs)) setError(champ, { message })
			return
		}
		toast(r.message || 'Une erreur est survenue, réessayez plus tard.', {
			icon: '⚠️',
			type: 'error',
			toastId: 'toast-alert',
		})
	}

	return (
		<CadreCompte
			titre="Nouveau mot de passe"
			intro="Choisissez votre nouveau mot de passe : au moins 8 caractères, une majuscule, une minuscule et un chiffre."
		>
			<form onSubmit={handleSubmit(onSubmit)} method="POST" className="space-y-6" noValidate>
				<div className="mt-2">
					<Input
						data-cy="password-input"
						id="password"
						type="password"
						label="Nouveau mot de passe"
						autoComplete="new-password"
						{...reglagesChamp}
						isInvalid={!!errors.password}
						errorMessage={errors.password?.message}
						{...register('password')}
					/>
				</div>
				<div className="mt-2">
					<Input
						data-cy="confirmation-input"
						id="confirmation"
						type="password"
						label="Confirmation"
						autoComplete="new-password"
						{...reglagesChamp}
						isInvalid={!!errors.confirmation}
						errorMessage={errors.confirmation?.message}
						{...register('confirmation')}
					/>
				</div>
				<BoutonCompte disabled={enCours}>Enregistrer</BoutonCompte>
				<LienCompte href="/admin/connexion">Retour à la connexion</LienCompte>
			</form>
		</CadreCompte>
	)
}
