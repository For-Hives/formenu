/**
 * Emails des comptes (lot L8). Les liens mènent aux pages de l'admin des restaurateurs, jamais à /cms
 * (réservé au super-admin). SERVER_URL est lu à l'exécution.
 */

const urlDuSite = () => (process.env.SERVER_URL || 'http://localhost:3360').replace(/\/+$/, '')

const echapper = (t: string) =>
	t.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** Jeton de Payload : hexadécimal. Tout autre caractère est retiré avant d'entrer dans une URL. */
const jetonSur = (jeton: unknown) => String(jeton ?? '').replace(/[^a-zA-Z0-9]/g, '')

function gabarit({
	titre,
	texte,
	lien,
	bouton,
	apres,
}: {
	titre: string
	texte: string
	lien: string
	bouton: string
	apres: string
}) {
	const l = echapper(lien)
	return `<!doctype html>
<html lang="fr"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:8px;padding:32px">
<tr><td style="font-size:22px;font-weight:bold;padding-bottom:16px">${echapper(titre)}</td></tr>
<tr><td style="font-size:15px;line-height:22px;padding-bottom:24px">${echapper(texte)}</td></tr>
<tr><td style="padding-bottom:24px"><a href="${l}" style="display:inline-block;background:#0c4a6e;color:#ffffff;text-decoration:none;border-radius:6px;padding:12px 20px;font-size:15px">${echapper(bouton)}</a></td></tr>
<tr><td style="font-size:13px;line-height:20px;color:#475569">${echapper(apres)}<br><a href="${l}" style="color:#475569;word-break:break-all">${l}</a></td></tr>
</table>
<p style="font-size:12px;color:#94a3b8;padding-top:16px">ForMenu, la carte de restaurant en ligne, gratuite et open source.</p>
</td></tr></table></body></html>`
}

export const lienVerification = (jeton: unknown) => `${urlDuSite()}/admin/verification?token=${jetonSur(jeton)}`
export const lienReinitialisation = (jeton: unknown) => `${urlDuSite()}/admin/reinitialiser?token=${jetonSur(jeton)}`

export const emailVerification = {
	generateEmailSubject: () => 'Confirmez votre adresse email - ForMenu',
	generateEmailHTML: ({ token }: { token: string }) =>
		gabarit({
			titre: 'Bienvenue sur ForMenu !',
			texte:
				'Votre compte et votre restaurant sont créés. Confirmez votre adresse email pour vous connecter et mettre votre carte en ligne.',
			lien: lienVerification(token),
			bouton: 'Confirmer mon adresse',
			apres: "Si vous n'êtes pas à l'origine de cette inscription, ignorez cet email. Le lien :",
		}),
}

export const emailReinitialisation = {
	// Une heure, comme Payload par défaut.
	expiration: 60 * 60 * 1000,
	generateEmailSubject: () => 'Réinitialisez votre mot de passe - ForMenu',
	generateEmailHTML: (args?: { token?: string }) =>
		gabarit({
			titre: 'Mot de passe oublié',
			texte: 'Vous avez demandé à changer le mot de passe de votre compte ForMenu. Ce lien est valable une heure.',
			lien: lienReinitialisation(args?.token),
			bouton: 'Choisir un nouveau mot de passe',
			apres: "Si vous n'avez rien demandé, ignorez cet email : votre mot de passe ne change pas. Le lien :",
		}),
}

// ━━ Changement d'adresse email depuis le profil (src/lib/gestion/serveur/changement-email.ts) ━━

export const lienChangementEmail = (jeton: unknown) => `${urlDuSite()}/admin/confirmer-email?token=${jetonSur(jeton)}`

/** Envoyé à la NOUVELLE adresse : le lien qui applique le changement. */
export const emailConfirmationChangement = {
	sujet: 'Confirmez votre nouvelle adresse - ForMenu',
	html: ({ jeton, nouvelle }: { jeton: string; nouvelle: string }) =>
		gabarit({
			titre: 'Confirmez votre nouvelle adresse',
			texte: `Vous avez demandé à utiliser ${nouvelle} pour votre compte ForMenu. Confirmez-la pour qu'elle remplace votre adresse actuelle. Ce lien est valable 24 heures.`,
			lien: lienChangementEmail(jeton),
			bouton: 'Confirmer ma nouvelle adresse',
			apres: "Si vous n'avez rien demandé, ignorez cet email : votre compte ne change pas. Le lien :",
		}),
}

/** Envoyé à l'ANCIENNE adresse : avertissement, sans lien de confirmation. */
export const emailAvertissementChangement = {
	sujet: "Demande de changement d'adresse - ForMenu",
	html: ({ nouvelle }: { nouvelle: string }) =>
		gabarit({
			titre: "Demande de changement d'adresse",
			texte: `Une demande de changement d'adresse email a été faite sur votre compte ForMenu, vers ${nouvelle}. Votre adresse actuelle reste valable tant que la nouvelle n'est pas confirmée. Si ce n'est pas vous, changez votre mot de passe.`,
			lien: `${urlDuSite()}/admin/mot-de-passe-oublie`,
			bouton: 'Changer mon mot de passe',
			apres: "Si c'est bien vous, vous n'avez rien à faire ici. La page pour changer de mot de passe :",
		}),
}
