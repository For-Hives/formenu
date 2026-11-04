'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@nextui-org/react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'

import { BoutonCompte, CadreCompte, LienCompte } from '@/components/gestion/Compte/CadreCompte.component'
import { sInscrire } from '@/lib/gestion/actions-compte'
import { schemaInscription } from '@/lib/gestion/regles-compte'

const reglagesChamp = { size: 'sm', radius: 'sm', variant: 'bordered', color: 'primary' }

export default function Inscription() {
	const [envoye, setEnvoye] = useState(false)
	const [enCours, setEnCours] = useState(false)
	const {
		register,
		handleSubmit,
		setError,
		formState: { errors },
	} = useForm({ resolver: zodResolver(schemaInscription) })

	const onSubmit = async data => {
		setEnCours(true)
		const site = document.getElementById('site')?.value || ''
		const r = await sInscrire({ ...data, site }).catch(() => ({ ok: false }))
		setEnCours(false)
		if (r.ok) {
			setEnvoye(true)
			return
		}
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

	if (envoye) {
		return (
			<CadreCompte
				titre="Vérifiez votre boîte mail"
				intro="Un email de confirmation vient de partir vers l'adresse indiquée (si elle n'a pas déjà un compte). Cliquez sur le lien qu'il contient pour activer votre compte et mettre votre carte en ligne."
			>
				<LienCompte href="/admin/connexion">Aller à la page de connexion</LienCompte>
			</CadreCompte>
		)
	}

	return (
		<CadreCompte
			titre="Créer mon compte"
			intro="ForMenu est gratuit et open source. Créez votre compte et votre restaurant en quelques secondes : vous confirmerez ensuite votre adresse email."
		>
			<form onSubmit={handleSubmit(onSubmit)} method="POST" className="space-y-6" noValidate>
				<div className="mt-2">
					<Input
						data-cy="restaurant-input"
						id="restaurant"
						type="text"
						label="Nom du restaurant"
						autoComplete="organization"
						{...reglagesChamp}
						isInvalid={!!errors.restaurant}
						errorMessage={errors.restaurant?.message}
						{...register('restaurant')}
					/>
				</div>
				<div className="mt-2">
					<Input
						data-cy="email-input"
						id="email"
						type="email"
						label="Email"
						autoComplete="email"
						{...reglagesChamp}
						isInvalid={!!errors.email}
						errorMessage={errors.email?.message}
						{...register('email')}
					/>
				</div>
				<div className="mt-2">
					<Input
						data-cy="password-input"
						id="password"
						type="password"
						label="Mot de passe"
						autoComplete="new-password"
						{...reglagesChamp}
						isInvalid={!!errors.password}
						errorMessage={errors.password?.message}
						{...register('password')}
					/>
				</div>
				{/* Champ piège pour les robots : invisible et hors du parcours au clavier. */}
				<input
					id="site"
					name="site"
					type="text"
					tabIndex={-1}
					autoComplete="off"
					aria-hidden="true"
					className="hidden"
				/>
				<BoutonCompte disabled={enCours}>Créer mon compte</BoutonCompte>
				<LienCompte href="/admin/connexion">{`J'ai déjà un compte`}</LienCompte>
			</form>
		</CadreCompte>
	)
}
