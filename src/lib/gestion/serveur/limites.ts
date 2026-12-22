/**
 * Limitation simple du nombre de tentatives (inscription, mot de passe oublié, connexion, changement d'email).
 *
 * Fenêtre glissante en mémoire, par clé (adresse IP, ou adresse email). Suffisant pour une seule
 * instance de l'application (un conteneur Coolify) ; les compteurs repartent de zéro au redémarrage.
 * La connexion a en plus le verrouillage de compte de Payload (5 essais, 10 minutes).
 */

export type Regle = { max: number; fenetreMs: number }

/** Limites par défaut. FORMENU_LIMITE_<NOM>=max/secondes les remplace (ex. FORMENU_LIMITE_INSCRIPTION=5/60). */
const DEFAUTS = {
	inscription: { max: 5, fenetreMs: 60_000 },
	inscriptionHeure: { max: 20, fenetreMs: 3_600_000 },
	motDePasseOublie: { max: 5, fenetreMs: 60_000 },
	motDePasseOublieEmail: { max: 3, fenetreMs: 3_600_000 },
	reinitialisation: { max: 10, fenetreMs: 60_000 },
	verification: { max: 10, fenetreMs: 60_000 },
	connexion: { max: 10, fenetreMs: 60_000 },
	// Changement d'adresse email depuis le profil : emails envoyés (demande et renvoi) par compte, et vers une même
	// nouvelle adresse ; confirmation (bouton du lien reçu) par IP.
	changementEmail: { max: 5, fenetreMs: 3_600_000 },
	changementEmailAdresse: { max: 3, fenetreMs: 3_600_000 },
	confirmationEmail: { max: 10, fenetreMs: 60_000 },
} satisfies Record<string, Regle>

export type NomLimite = keyof typeof DEFAUTS

export function regle(nom: NomLimite, env: Record<string, string | undefined> = process.env): Regle {
	const brut = env[`FORMENU_LIMITE_${nom.replace(/[A-Z]/g, c => `_${c}`).toUpperCase()}`]
	const m = brut?.match(/^(\d+)\/(\d+)$/)
	if (m && Number(m[1]) > 0 && Number(m[2]) > 0) return { max: Number(m[1]), fenetreMs: Number(m[2]) * 1000 }
	return DEFAUTS[nom]
}

export class Limiteur {
	private essais = new Map<string, number[]>()

	constructor(private maintenant: () => number = Date.now) {}

	/** Enregistre une tentative ; false si la limite est déjà atteinte (la tentative n'est alors pas comptée). */
	tenter(nom: NomLimite, cle: string, r: Regle = regle(nom)): boolean {
		const t = this.maintenant()
		const k = `${nom}:${cle}`
		const recents = (this.essais.get(k) ?? []).filter(x => t - x < r.fenetreMs)
		if (recents.length >= r.max) {
			this.essais.set(k, recents)
			return false
		}
		recents.push(t)
		this.essais.set(k, recents)
		if (this.essais.size > 10_000) this.nettoyer()
		return true
	}

	private nettoyer() {
		const t = this.maintenant()
		for (const [k, v] of this.essais) {
			if (v.every(x => t - x > 3_600_000)) this.essais.delete(k)
		}
	}
}

const globale = globalThis as typeof globalThis & { __formenuLimiteur?: Limiteur }
/** Limiteur partagé par le processus (survit au rechargement des modules en développement). */
globale.__formenuLimiteur ??= new Limiteur()
export const limiteur: Limiteur = globale.__formenuLimiteur

/**
 * Adresse IP du client.
 * En production (Coolify), Traefik remplace X-Real-Ip par l'adresse qui lui a ouvert la connexion : garder x-real-ip
 * tant que formenu.fr arrive en direct sur le serveur. cf-connecting-ip y serait fourni par le visiteur, qui
 * contournerait toutes les limites. Ne poser FORMENU_ENTETE_IP=cf-connecting-ip que si tous les domaines passent par le
 * proxy Cloudflare et que le serveur refuse les accès directs. Contrepartie de x-real-ip : pour un domaine derrière
 * Cloudflare, l'adresse comptée est celle de Cloudflare.
 * Une entête envoyée par le client lui-même n'est fiable que si le proxy l'écrase : ne pas exposer
 * l'application sans proxy devant.
 */
export function ipDe(
	entetes: { get(nom: string): string | null },
	env: Record<string, string | undefined> = process.env
): string {
	const nom = (env.FORMENU_ENTETE_IP || 'x-real-ip').toLowerCase()
	const brut = entetes.get(nom) ?? entetes.get('x-forwarded-for')?.split(',')[0] ?? null
	const ip = brut?.trim().slice(0, 64)
	return ip || 'inconnue'
}
