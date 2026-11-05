'use client'
import { type FormEvent, useState } from 'react'

import { BoutonCompte, CadreCompte, LienCompte } from '@/components/gestion/Compte/CadreCompte.component'
import { confirmerMonNouvelEmail, type ReponseChangementEmail } from '@/lib/gestion/actions-compte'

const VALIDE = /^[a-f0-9]{64}$/

export default function ConfirmerEmail({ jeton }: { jeton: string }) {
	const [etat, setEtat] = useState<'attente' | 'envoi' | ReponseChangementEmail['statut']>(
		VALIDE.test(jeton) ? 'attente' : 'invalide'
	)
	const [reponse, setReponse] = useState<ReponseChangementEmail | null>(null)

	const confirmer = async (e: FormEvent) => {
		e.preventDefault()
		setEtat('envoi')
		const r: ReponseChangementEmail = await confirmerMonNouvelEmail(jeton).catch(() => ({
			statut: 'invalide' as const,
		}))
		setReponse(r)
		setEtat(r.statut)
	}

	if (etat === 'confirmee') {
		return (
			<CadreCompte
				titre="Adresse modifiée"
				intro={`Votre adresse email est maintenant ${reponse?.email ?? 'confirmée'}. ${
					reponse?.connecte
						? 'Vos sessions ouvertes ailleurs ont été fermées.'
						: 'Vos sessions ouvertes ont été fermées : connectez-vous avec cette adresse.'
				}`}
			>
				{reponse?.connecte ? (
					<LienCompte href="/admin/profil">Revenir à mon profil</LienCompte>
				) : (
					<LienCompte href="/admin/connexion">Me connecter</LienCompte>
				)}
			</CadreCompte>
		)
	}
	if (etat === 'expiree') {
		return (
			<CadreCompte
				titre="Lien expiré"
				intro="Ce lien n'est valable que 24 heures. Votre adresse n'a pas changé : refaites la demande depuis votre profil."
			>
				<LienCompte href="/admin/profil">Aller à mon profil</LienCompte>
			</CadreCompte>
		)
	}
	if (etat === 'prise') {
		return (
			<CadreCompte
				titre="Adresse indisponible"
				intro="Cette adresse email ne peut pas être utilisée : votre adresse n'a pas changé. Choisissez-en une autre depuis votre profil."
			>
				<LienCompte href="/admin/profil">Aller à mon profil</LienCompte>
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
						: "Ce lien est invalide, a déjà servi ou a été remplacé par un plus récent. Votre adresse n'a pas changé par ce lien."
				}
			>
				<LienCompte href="/admin/connexion">Aller à la page de connexion</LienCompte>
			</CadreCompte>
		)
	}
	return (
		<CadreCompte
			titre="Confirmer ma nouvelle adresse"
			intro="Un dernier clic pour que cette adresse remplace l'actuelle sur votre compte ForMenu."
		>
			<form onSubmit={confirmer} method="POST" className="space-y-6">
				<BoutonCompte disabled={etat === 'envoi'}>Confirmer ma nouvelle adresse</BoutonCompte>
			</form>
		</CadreCompte>
	)
}
