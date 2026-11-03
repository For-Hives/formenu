// Parcours de bout en bout du lot L6 sur la v2 locale (127.0.0.1:3360, base de développement) : chaque écriture de
// l'admin passe par le composant d'origine, le service, la Server Action et l'API locale, puis est vérifiée dans la
// base après rechargement. À lancer sur une base semée (npm run seed), puis resemer : le parcours modifie le profil
// et le mot de passe du compte de démo.
// usage : node e2e-admin.mjs <etat-admin-v2.json>   (session de connexion.mjs --v2 ; serveur lancé avec
//         FORMENU_ORIGINES=http://127.0.0.1:3360 ; conteneur formenu-v2-db)
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ICI = dirname(fileURLToPath(import.meta.url))
const BASE = 'http://127.0.0.1:3360'
const env = Object.fromEntries(readFileSync(join(ICI, '.env.local'), 'utf8').split('\n').filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]))
const sql = requete => execFileSync('docker', ['exec', 'formenu-v2-db', 'psql', '-U', 'formenu', '-d', 'formenu', '-At', '-c', requete], { encoding: 'utf8' }).trim()
// PNG 1×1 valide.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64')

const navigateur = await chromium.launch()
const contexte = await navigateur.newContext({ storageState: process.argv[2], viewport: { width: 1440, height: 900 }, locale: 'fr-FR' })
await contexte.route('**/*', r => (/^https?:\/\/(127\.0\.0\.1|(app\.)?localhost)[:/]/.test(r.request().url()) ? r.continue() : r.abort()))
const page = await contexte.newPage()
const etapes = []
const ok = (nom, cond) => {
	etapes.push(`${cond ? 'ok   ' : 'ÉCHEC'} ${nom}`)
	if (!cond) throw new Error(nom)
}
const fermerNotifications = () => page.evaluate(() => document.querySelectorAll('.Toastify__close-button').forEach(b => b.click()))
/** Un geste qui déclenche une Server Action (POST), attendue jusqu'à sa réponse. */
const action = async (nom, geste) => {
	const reponse = page.waitForResponse(r => r.request().method() === 'POST', { timeout: 30000 })
	await geste()
	const statut = (await reponse).status()
	await page.waitForTimeout(1200)
	ok(`${nom} : Server Action ${statut}`, statut === 200)
	await fermerNotifications()
}
const aller = async chemin => {
	await page.goto(BASE + chemin, { waitUntil: 'networkidle' })
	await page.waitForTimeout(800)
}

try {
	// ━━ Plat, écran de la carte ━━
	await aller('/admin/cartes/5')
	await page.locator('a:has(img[src="/icons/change.svg"])').first().evaluate(e => e.click())
	await page.locator('#price_dish').waitFor()
	await page.locator('#price_dish').fill('29')
	await page.locator('#dropzone-file').setInputFiles({ name: 'plat.png', mimeType: 'image/png', buffer: PNG })
	await page.waitForTimeout(2500)
	const image = sql('select image_id from dishes where id = 2')
	await action('plat modifié avec une nouvelle image', () => page.getByRole('button', { name: 'Enregistrer & fermer' }).click())
	const apres = sql('select price, image_id from dishes where id = 2').split('|')
	ok(`plat 2 : prix 29 et image envoyée (image ${image || 'vide'} → ${apres[1]})`, apres[0] === '29' && apres[1] !== '' && apres[1] !== image)
	await aller('/admin/cartes/5')
	await page.locator('a:has(img[src="/icons/change.svg"])').first().evaluate(e => e.click())
	await page.locator('#price_dish').waitFor()
	await page.locator('#price_dish').fill('28')
	await action('plat remodifié sans image', () => page.getByRole('button', { name: 'Enregistrer & fermer' }).click())
	ok('image conservée quand on modifie sans renvoyer d’image', sql('select price, image_id from dishes where id = 2') === `28|${apres[1]}`)

	await aller('/admin/cartes/5')
	await action('plat désactivé par l’interrupteur', () => page.locator('main label:has(input[role="switch"])').first().click())
	ok('plat 2 désactivé en base', sql('select activated from dishes where id = 2') === 'f')
	await aller('/admin/cartes/5')
	ok('interrupteur relu désactivé après rechargement', !(await page.locator('main input[role="switch"]').first().isChecked()))
	await action('plat réactivé', () => page.locator('main label:has(input[role="switch"])').first().click())
	ok('plat 2 réactivé en base', sql('select activated from dishes where id = 2') === 't')

	await page.locator('a:has(img[src="/icons/add.svg"])').first().evaluate(e => e.click())
	await page.locator('#name_dish').waitFor()
	await page.locator('#name_dish').fill('Plat e2e')
	await page.locator('#description_dish').fill('Créé par le parcours de bout en bout')
	await page.locator('#price_dish').fill('12.5')
	await action('plat créé', () => page.getByRole('button', { name: 'Enregistrer & fermer' }).click())
	const cree = sql("select id, company_id, price, activated from dishes where name = 'Plat e2e'").split('|')
	ok(`plat créé chez le restaurant 1, inactif, prix 12.5 (${cree.join(' ')})`, cree[1] === '1' && cree[2] === '12.5' && cree[3] === 'f')

	// ━━ Plats (tableau) : suppression du plat créé ━━
	await aller('/admin/plats')
	await page.getByPlaceholder('Rechercher un ingrédient...').fill('Plat e2e')
	await page.waitForTimeout(800)
	await page.locator('span[title="Supprimer le plat"]').first().evaluate(e => e.click())
	await action('plat supprimé', () => page.getByRole('button', { name: 'Confirmer' }).click())
	ok('plat supprimé en base', sql("select count(*) from dishes where name = 'Plat e2e'") === '0')

	// ━━ Catégories ━━
	await aller('/admin/categories')
	await page.getByRole('button', { name: "Ajout d'une catégorie" }).click()
	await page.locator('#name').waitFor()
	await page.locator('#name').fill('Catégorie e2e')
	await page.locator('#order').fill('7')
	await page.locator('#depth').fill('0')
	await action('catégorie créée', () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
	const cat = sql("select id, company_id, \"order\", depth from categories where name = 'Catégorie e2e'").split('|')
	ok(`catégorie créée chez le restaurant 1 (${cat.join(' ')})`, cat[1] === '1' && cat[2] === '7' && cat[3] === '0')
	await aller('/admin/categories')
	await page.getByPlaceholder('Rechercher un ingrédient...').fill('Catégorie e2e')
	await page.waitForTimeout(800)
	await page.locator('span[title="Modifier la categorie"]').first().evaluate(e => e.click())
	await page.locator('#name').waitFor()
	await page.locator('#name').fill('Catégorie e2e bis')
	await action('catégorie modifiée', () => page.getByRole('button', { name: 'Modifier', exact: true }).click())
	ok('catégorie renommée en base', sql(`select name from categories where id = ${cat[0]}`) === 'Catégorie e2e bis')
	await aller('/admin/categories')
	await page.getByPlaceholder('Rechercher un ingrédient...').fill('Catégorie e2e bis')
	await page.waitForTimeout(800)
	await page.locator('span[title="Supprimer la categorie"]').first().evaluate(e => e.click())
	await action('catégorie supprimée', () => page.getByRole('button', { name: 'Confirmer' }).click())
	ok('catégorie supprimée en base', sql(`select count(*) from categories where id = ${cat[0]}`) === '0')

	// ━━ Ingrédients ━━
	await aller('/admin/ingredients')
	await page.getByRole('button', { name: "Ajout d'ingrédient" }).click()
	await page.locator('#name').waitFor()
	await page.locator('#name').fill('Ingrédient e2e')
	await page.locator('#available_date_start').fill('2026-11-03')
	await page.locator('#available_date_end').fill('2026-12-31')
	await action('ingrédient créé', () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
	const ing = sql("select id, company_id, to_char(available_from, 'YYYY-MM-DD'), to_char(available_to, 'YYYY-MM-DD') from ingredients where name = 'Ingrédient e2e'").split('|')
	ok(`ingrédient créé avec ses dates (${ing.slice(1).join(' ')})`, ing[1] === '1' && ing[2] === '2026-11-03' && ing[3] === '2026-12-31')
	await aller('/admin/ingredients')
	await page.getByPlaceholder('Rechercher un ingrédient...').fill('Ingrédient e2e')
	await page.waitForTimeout(800)
	await page.locator('span[title="Supprimer ingredient"]').first().evaluate(e => e.click())
	await action('ingrédient supprimé', () => page.getByRole('button', { name: 'Confirmer' }).click())
	ok('ingrédient supprimé en base', sql(`select count(*) from ingredients where id = ${ing[0]}`) === '0')

	// ━━ Profil et mot de passe ━━
	await aller('/admin/profil')
	await page.locator('input[name="firstname"]').fill('Prénom e2e')
	await action('profil enregistré', () => page.getByRole('button', { name: 'Enregistrer les changements' }).click())
	await aller('/admin/profil')
	ok('nom du profil changé dans la barre latérale', (await page.locator('nav').innerText()).includes('Prénom e2e'))
	await page.getByRole('tab', { name: 'Mot de passe' }).click()
	await page.locator('input[name="currentPassword"]').fill(env.FORMENU_TEST_PASSWORD)
	await page.locator('input[name="password"]').fill('Nouveau-e2e-2026')
	await page.locator('input[name="passwordConfirmation"]').fill('Nouveau-e2e-2026')
	await action('mot de passe changé', () => page.getByRole('button', { name: 'Changer mon mot de passe' }).click())

	// ━━ Déconnexion ━━
	await page.getByRole('button', { name: 'Déconnexion' }).click()
	await page.waitForURL('**/admin/connexion', { timeout: 30000 })
	await aller('/admin/cartes')
	ok('déconnecté : /admin/cartes renvoie vers la connexion', page.url().endsWith('/admin/connexion'))

	// ━━ Reconnexion avec le nouveau mot de passe (formulaire d'origine) ━━
	await page.locator('input[name="email"]').fill(env.FORMENU_TEST_EMAIL)
	await page.locator('input[name="password"]').fill('Nouveau-e2e-2026')
	await page.locator('button[type="submit"]').click()
	await page.waitForURL(u => !u.pathname.startsWith('/admin/connexion'), { timeout: 30000 })
	ok('reconnecté avec le nouveau mot de passe', page.url().endsWith('/admin'))
} catch (e) {
	etapes.push(`ÉCHEC ${e.message.split('\n')[0]}`)
	await page.screenshot({ path: process.env.FORMENU_SORTIE ? process.env.FORMENU_SORTIE + '/e2e-admin-echec.png' : 'e2e-admin-echec.png' }).catch(() => {})
} finally {
	console.log(etapes.join('\n'))
	await navigateur.close()
	process.exit(etapes.some(e => e.startsWith('ÉCHEC')) ? 1 : 0)
}
