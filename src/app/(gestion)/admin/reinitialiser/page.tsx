import Reinitialiser from './Reinitialiser'

export const metadata = { title: 'Nouveau mot de passe - ForMenu' }

/** Lien de l'email « mot de passe oublié ». */
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
	const { token } = await searchParams
	return <Reinitialiser jeton={typeof token === 'string' ? token : ''} />
}
