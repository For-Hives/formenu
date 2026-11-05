// 404 de toute URL inconnue (option experimental.globalNotFound : il n'y a pas de layout racine commun).
// Rendu identique à la 404 de l'ancienne vitrine (page _error par défaut de Next en Pages Router,
// dans le _document de la vitrine) : même DOM, mêmes styles en ligne, même feuille.
import type { CSSProperties } from 'react'
import Document, { viewport } from '@/components/vitrine/Document'

export { viewport }

export const metadata = { title: '404: This page could not be found' }

const styles: Record<string, CSSProperties> = {
	error: {
		fontFamily: 'system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"',
		height: '100vh',
		textAlign: 'center',
		display: 'flex',
		flexDirection: 'column',
		alignItems: 'center',
		justifyContent: 'center',
	},
	desc: { lineHeight: '48px' },
	h1: {
		display: 'inline-block',
		margin: '0 20px 0 0',
		paddingRight: 23,
		fontSize: 24,
		fontWeight: 500,
		verticalAlign: 'top',
	},
	h2: { fontSize: 14, fontWeight: 400, lineHeight: '28px' },
	wrap: { display: 'inline-block' },
}

export default function GlobalNotFound() {
	return (
		<Document>
			<div style={styles.error}>
				<div style={styles.desc}>
					<style
						dangerouslySetInnerHTML={{
							__html:
								'body{color:#000;background:#fff;margin:0}.next-error-h1{border-right:1px solid rgba(0,0,0,.3)}@media (prefers-color-scheme:dark){body{color:#fff;background:#000}.next-error-h1{border-right:1px solid rgba(255,255,255,.3)}}',
						}}
					/>
					<h1 className="next-error-h1" style={styles.h1}>
						404
					</h1>
					<div style={styles.wrap}>
						{/* Deux nœuds de texte comme l'original (« found » puis « . ») : la mise en forme du texte en dépend. */}
						<h2 style={styles.h2}>
							{'This page could not be found'}
							{'.'}
						</h2>
					</div>
				</div>
			</div>
		</Document>
	)
}
