'use client'
import { zodResolver } from '@hookform/resolvers/zod'
import { Input } from '@nextui-org/react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-toastify'
import type * as zod from 'zod'
import { BoutonCompte, CadreCompte, LienCompte } from '@/components/gestion/Compte/CadreCompte.component'
import { motDePasseOublie, type ReponseCompte } from '@/lib/gestion/actions-compte'
import { ICONE_ATTENTION } from '@/lib/gestion/icones-toast'
import { schemaMotDePasseOublie } from '@/lib/gestion/regles-compte'

export default function MotDePasseOublie() {
	const [envoye, setEnvoye] = useState(false)
	const [enCours, setEnCours] = useState(false)
	const {
		register,
		handleSubmit,
		setError,
		formState: { errors },
	} = useForm<zod.infer<typeof schemaMotDePasseOublie>>({ resolver: zodResolver(schemaMotDePasseOublie) })

	const onSubmit = async (data: zod.infer<typeof schemaMotDePasseOublie>) => {
		setEnCours(true)
		const r = await motDePasseOublie(data).catch((): ReponseCompte => ({ ok: false }))
		setEnCours(false)
		if (r.ok) return setEnvoye(true)
		if (r.erreurs?.email) return setError('email', { message: r.erreurs.email })
		toast(r.message || 'Une erreur est survenue, réessayez plus tard.', {
			icon: ICONE_ATTENTION,
			type: 'error',
			toastId: 'toast-alert',
		})
	}

	if (envoye) {
		return (
			<CadreCompte
				titre="Vérifiez votre boîte mail"
				intro="Si un compte existe avec cette adresse, un email vient de partir avec un lien pour choisir un nouveau mot de passe. Le lien est valable une heure."
			>
				<LienCompte href="/admin/connexion">Retour à la connexion</LienCompte>
			</CadreCompte>
		)
	}

	return (
		<CadreCompte
			titre="Mot de passe oublié"
			intro="Indiquez l'email de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe."
		>
			<form onSubmit={handleSubmit(onSubmit)} method="POST" className="space-y-6" noValidate>
				<div className="mt-2">
					<Input
						data-cy="email-input"
						id="email"
						type="email"
						size={'sm'}
						label="Email"
						autoComplete="email"
						radius={'sm'}
						variant={'bordered'}
						color={'primary'}
						isInvalid={!!errors.email}
						errorMessage={errors.email?.message}
						{...register('email')}
					/>
				</div>
				<BoutonCompte disabled={enCours}>Recevoir le lien</BoutonCompte>
				<LienCompte href="/admin/connexion">Retour à la connexion</LienCompte>
			</form>
		</CadreCompte>
	)
}
