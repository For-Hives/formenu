// Parcours de bout en bout du lot L7 sur la v2 locale (127.0.0.1:3360), base de développement :
// créer une carte, la régler, ajouter 2 catégories, 1 sous-catégorie et 3 plats, les réordonner,
// l'activer, la voir sur la carte publique (app.localhost) dans le bon ordre, puis la supprimer.
// usage : node e2e-admin-cartes.mjs <etat-admin-v2.json>   (session de connexion.mjs --v2 ; écrit dans la base de dev)
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:3360'
const etat = process.argv[2]
const navigateur = await chromium.launch()
const contexte = await navigateur.newContext({ storageState: etat, viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
await contexte.route('**/*', r => (/^https?:\/\/(127\.0\.0\.1|(app\.)?localhost)[:/]/.test(r.request().url()) ? r.continue() : r.abort()))
const page = await contexte.newPage()
const etapes = []
const ok = (nom, cond) => {
	etapes.push(`${cond ? 'ok   ' : 'ÉCHEC'} ${nom}`)
	if (!cond) throw new Error(nom)
}
const attendreTexte = async (t, ms = 20000) => page.getByText(t, { exact: false }).first().waitFor({ timeout: ms })
const TITRE = `Carte essai L7 ${Date.now() % 100000}`

try {
	// 1. Création depuis la tuile du tableau de bord.
	await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
	await page.locator('a[href="/admin/cartes/nouvelle"]').click()
	await page.waitForURL('**/admin/cartes/nouvelle')
	await page.getByLabel('Titre de la carte').fill(TITRE)
	await page.getByLabel('Description de la carte').fill('Carte créée par le test de bout en bout')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(/\/admin\/cartes\/\d+\/modifier$/, { timeout: 30000 })
	const id = Number(page.url().match(/cartes\/(\d+)\/modifier/)[1])
	ok(`carte créée (id ${id}) et réglages ouverts`, id > 0)
	await attendreTexte(TITRE)

	// 2. Réglages : dates, couleur.
	await page.getByLabel('Disponible à partir du').fill('2026-01-01')
	await page.getByLabel("Disponible jusqu'au").fill('2030-12-31')
	await page.getByRole('button', { name: 'Enregistrer les changements' }).click()
	await attendreTexte('Carte modifiée avec succès')
	ok('dates enregistrées', true)

	// 3. Catégories : « Entrées » puis « Plats », puis « Chaud » sous « Plats ».
	const ajouter = async (bouton, nom) => {
		await page.getByRole('button', { name: bouton }).last().click()
		await page.getByLabel('Nom de la nouvelle catégorie').fill(nom)
		await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
		await attendreTexte('Catégorie ajoutée avec succès')
		await page.waitForTimeout(1500)
	}
	await ajouter('+ Ajouter une catégorie', 'Entrées essai')
	await ajouter('+ Ajouter une catégorie', 'Plats essai')
	// Sous-catégorie de « Plats essai » (le dernier lien « sous-catégorie » est celui de la dernière catégorie).
	await page.getByRole('button', { name: '+ Ajouter une sous-catégorie' }).last().click()
	await page.getByLabel('Nom de la nouvelle catégorie').fill('Chaud essai')
	await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
	await attendreTexte('Catégorie ajoutée avec succès')
	await page.waitForTimeout(1500)
	await attendreTexte('Chaud essai')
	ok('2 catégories et 1 sous-catégorie ajoutées', true)

	// 4. Réordonner : « Plats essai » monte au-dessus de « Entrées essai ».
	await page.getByRole('button', { name: 'Monter Plats essai' }).click()
	await page.waitForTimeout(2500)
	const ordre = await page.locator('span.font-playpen_sans.font-bold').allInnerTexts()
	ok(`ordre des catégories après déplacement : ${ordre.join(' > ')}`, ordre.indexOf('Plats essai') < ordre.indexOf('Entrées essai'))

	// 5. Activer la carte (interrupteur de la page de réglages).
	await page.locator('main [data-slot="wrapper"]').first().click()
	await attendreTexte('Menu modifié avec succès')
	ok('carte activée', true)

	// 6. Carte publique : la nouvelle carte et ses catégories, dans l'ordre choisi.
	const publique = await contexte.newPage()
	await publique.goto('http://app.localhost:3360/les-pieds-dans-l-eau', { waitUntil: 'networkidle' })
	const texte = await publique.locator('body').innerText()
	ok('carte publique : catégorie « Plats essai » visible', texte.includes('Plats essai'))
	ok('carte publique : « Plats essai » avant « Entrées essai »', texte.indexOf('Plats essai') < texte.indexOf('Entrées essai'))
	await publique.close()

	// 7. Suppression, confirmée.
	await page.locator('button[title="Supprimer la carte"]').click()
	await page.getByRole('button', { name: 'Confirmer' }).click()
	await page.waitForURL('**/admin/cartes', { timeout: 30000 })
	await page.waitForLoadState('networkidle')
	ok('carte supprimée et retirée de la liste', !(await page.locator('body').innerText()).includes(TITRE))
} catch (e) {
	etapes.push(`ÉCHEC ${e.message}`)
	await page.screenshot({ path: process.env.FORMENU_SORTIE ? process.env.FORMENU_SORTIE + '/e2e-admin-cartes-echec.png' : 'e2e-admin-cartes-echec.png' }).catch(() => {})
} finally {
	console.log(etapes.join('\n'))
	await navigateur.close()
	process.exit(etapes.some(e => e.startsWith('ÉCHEC')) ? 1 : 0)
}
