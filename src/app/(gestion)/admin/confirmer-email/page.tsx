import ConfirmerEmail from './ConfirmerEmail'

export const metadata = { title: 'Confirmation de votre nouvelle adresse - ForMenu' }

/**
 * Lien de l'email « Confirmez votre nouvelle adresse » (changement d'email depuis le profil). Rien ne change à
 * l'ouverture de la page (les messageries ouvrent parfois les liens d'elles-mêmes) : la confirmation se fait par le
 * bouton. Page publique : le lien peut être ouvert sur un autre appareil, sans être connecté.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
	const { token } = await searchParams
	return <ConfirmerEmail jeton={typeof token === 'string' ? token : ''} />
}
