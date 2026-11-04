import QRCode from 'qrcode'
import { adresseCarteAbsolue } from './lienCarte'

export type QrCarte = {
	/** Adresse portée par le QR code. */
	adresse: string
	/** Image SVG (data URL) : nette à toutes les tailles, pour un graphiste ou un document. */
	svg: string
	/** Image PNG (data URL) de 1024 px : prête à imprimer. */
	png: string
}

const OPTIONS = { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#082f49', light: '#ffffff' } } as const

/** QR code de la carte publique d'un restaurant (calculé côté serveur, sans service extérieur). Null sans slug. */
export async function qrDeLaCarte(slug: string | null | undefined): Promise<QrCarte | null> {
	const adresse = adresseCarteAbsolue(slug)
	if (!adresse) return null
	const [svg, png] = await Promise.all([
		QRCode.toString(adresse, { ...OPTIONS, type: 'svg' }),
		QRCode.toDataURL(adresse, { ...OPTIONS, type: 'image/png', width: 1024 }),
	])
	return { adresse, svg: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, png }
}
