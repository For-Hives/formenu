import CadreAdminComponent from '@/components/gestion/Cadre/CadreAdmin.component'
import PageTutorielComponent from '@/components/gestion/Tutoriel/PageTutoriel.component'

export const metadata = { title: 'Tutoriel - ForMenu' }

/** Tutoriel de l'admin : chapitres de la visite guidée (src/lib/gestion/tutoriel/chapitres.ts). */
export default function Page() {
	return (
		<CadreAdminComponent>
			<PageTutorielComponent />
		</CadreAdminComponent>
	)
}
