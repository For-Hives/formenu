import Verification from './Verification'

export const metadata = { title: 'Confirmation de votre adresse - ForMenu' }

/**
 * Lien de l'email de confirmation. Rien ne change à l'ouverture de la page (les messageries ouvrent
 * parfois les liens d'elles-mêmes) : la confirmation se fait par le bouton.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
	const { token } = await searchParams
	return <Verification jeton={typeof token === 'string' ? token : ''} />
}
