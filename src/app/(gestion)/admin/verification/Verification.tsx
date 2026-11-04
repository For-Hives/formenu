'use client'
import { type FormEvent, useState } from 'react'

import { BoutonCompte, CadreCompte, LienCompte } from '@/components/gestion/Compte/CadreCompte.component'
import { confirmerMonEmail, type ReponseCompte } from '@/lib/gestion/actions-compte'

export default function Verification({ jeton }: { jeton: string }) {
	const [etat, setEtat] = useState(jeton ? 'attente' : 'invalide')

	const confirmer = async (e: FormEvent) => {
		e.preventDefault()
		setEtat('envoi')
		const r: ReponseCompte = await confirmerMonEmail(jeton).catch(() => ({ ok: false }))
		setEtat(r.ok ? 'confirme' : r.trop ? 'trop' : 'invalide')
	}

	if (etat === 'confirme') {
		return (
			<CadreCompte
				titre="Adresse confirmée"
				intro="Votre compte est actif et votre carte est en ligne. Connectez-vous pour la remplir."
			>
				<LienCompte href="/admin/connexion">Me connecter</LienCompte>
			</CadreCompte>
		)
	}
	if (etat === 'invalide' || etat === 'trop') {
		return (
			<CadreCompte
				titre="Lien invalide"
				intro={
					etat === 'trop'
						? 'Trop de tentatives. Réessayez dans une minute.'
						: 'Ce lien de confirmation est invalide ou a déjà servi. Si votre adresse est déjà confirmée, vous pouvez vous connecter.'
				}
			>
				<LienCompte href="/admin/connexion">Aller à la page de connexion</LienCompte>
			</CadreCompte>
		)
	}
	return (
		<CadreCompte
			titre="Confirmer mon adresse"
			intro="Un dernier clic pour activer votre compte ForMenu et mettre votre carte en ligne."
		>
			<form onSubmit={confirmer} method="POST" className="space-y-6">
				<BoutonCompte disabled={etat === 'envoi'}>Confirmer mon adresse</BoutonCompte>
			</form>
		</CadreCompte>
	)
}
