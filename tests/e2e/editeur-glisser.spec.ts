/**
 * Éditeur de carte d'un restaurateur tout juste inscrit, au pointeur (souris et doigt) et non au clavier :
 * - une sous-section passe d'une section à l'autre (la seule de sa section, vers une section qui n'a que des plats
 *   rangés directement : le cas qui bouclait en « Maximum update depth exceeded ») ;
 * - un plat passe d'une sous-section à une autre ;
 * - les plats de l'ajout rapide (sans description) s'affichent dans « Mes plats » ;
 * - la fiche d'un tel plat s'enregistre avec une photo, sans description ni type.
 */
import path from 'node:path'

import { type BrowserContext, expect, type Page, test } from '@playwright/test'

import { action, adresseUnique, ipDeTest, lienRecu, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const MDP = 'Glisser-E2e-2026'

async function nouveauRestaurateur(page: Page) {
	const email = adresseUnique('glisser')
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(`Glisser E2E ${Date.now().toString(36)}`)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, MDP)
}

const section = (page: Page, nom: string) =>
	page.locator('li[data-section]', { has: page.getByRole('button', { name: `Renommer la section « ${nom} »` }) })
const sousSection = (page: Page, nom: string) =>
	page.locator('li[data-tuto="editeur-sous-section"]', {
		has: page.getByRole('button', { name: `Renommer la sous-section « ${nom} »` }),
	})

/** Structure lue à l'écran : sections → sous-sections → plats. */
async function structure(page: Page) {
	const r: Record<string, Record<string, string[]>> = {}
	for (const s of await page.locator('li[data-section]').all()) {
		const nom = await s.locator('button[aria-label^="Renommer la section"]').innerText()
		r[nom] = {}
		for (const c of await s.locator('li[data-tuto="editeur-sous-section"]').all()) {
			const sous = await c.locator('button[aria-label^="Renommer la sous-section"]').innerText()
			r[nom][sous] = await c.locator('button[aria-label^="Renommer le plat"]').allInnerTexts()
		}
	}
	return r
}

/** Erreurs de rendu React relevées dans la console (la boucle de mises à jour en était une). */
function surveiller(page: Page) {
	const erreurs: string[] = []
	page.on('console', m => {
		if (m.type() === 'error' && /Maximum update depth|Minified React error/.test(m.text())) erreurs.push(m.text())
	})
	page.on('pageerror', e => erreurs.push(e.message))
	return erreurs
}

/** Centre d'un élément, mesuré à l'instant (la mise en page change au début du glisser). */
async function centre(page: Page, nom: string) {
	const b = await page.getByRole('button', { name: nom, exact: true }).boundingBox()
	if (!b) throw new Error(`${nom} : introuvable à l'écran`)
	return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

/**
 * Source et cible au milieu de l'écran : près d'un bord, la page défile pendant le glisser (défilement automatique
 * de dnd-kit) et le dépôt tombe plus loin que la cible.
 */
async function cadrer(page: Page, poignee: string, cible: string) {
	const a = await centre(page, `Déplacer ${poignee}`)
	const b = await centre(page, cible)
	const hauteur = page.viewportSize()?.height ?? 900
	await page.evaluate(dy => window.scrollBy(0, dy), (a.y + b.y) / 2 - hauteur / 2)
	await page.waitForTimeout(300)
}

/** Glisser à la souris, de la poignée `poignee` jusqu'au bouton `cible`, puis attente de l'enregistrement. */
async function glisserSouris(page: Page, poignee: string, cible: string) {
	await cadrer(page, poignee, cible)
	const a = await centre(page, `Déplacer ${poignee}`)
	await page.mouse.move(a.x, a.y)
	await page.mouse.down()
	await page.mouse.move(a.x, a.y + 10, { steps: 3 })
	await page.waitForTimeout(300)
	const b = await centre(page, cible)
	await page.mouse.move(b.x, b.y, { steps: 20 })
	await page.waitForTimeout(300)
	await action(page, () => page.mouse.up())
}

/** Même geste au doigt (événements tactiles CDP) ; appui maintenu au-delà du délai du capteur tactile (150 ms). */
async function glisserDoigt(page: Page, context: BrowserContext, poignee: string, cible: string) {
	const cdp = await context.newCDPSession(page)
	const toucher = (type: string, x: number, y: number) =>
		cdp.send('Input.dispatchTouchEvent', {
			type: type as 'touchStart',
			touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
		})
	const a = await centre(page, `Déplacer ${poignee}`)
	await toucher('touchStart', a.x, a.y)
	await page.waitForTimeout(350)
	await toucher('touchMove', a.x, a.y + 10)
	await page.waitForTimeout(300)
	const b = await centre(page, cible)
	for (let i = 1; i <= 20; i++) {
		await toucher('touchMove', a.x + ((b.x - a.x) * i) / 20, a.y + 10 + ((b.y - a.y - 10) * i) / 20)
		await page.waitForTimeout(20)
	}
	await page.waitForTimeout(300)
	await action(page, () => toucher('touchEnd', b.x, b.y))
}

test('glisser-déposer au pointeur entre sections, « Mes plats » et photo d’un plat de l’ajout rapide', async ({
	page,
	browser,
}) => {
	const erreurs = surveiller(page)
	await nouveauRestaurateur(page)

	await page.locator('a[href="/admin/cartes/nouvelle"]').click()
	await page.getByLabel('Titre de la carte').fill('Carte glisser E2E')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(/\/admin\/cartes\/\d+\/modifier$/, { timeout: 30_000 })
	const editeur = page.url()
	const id = Number(editeur.match(/cartes\/(\d+)\/modifier/)?.[1])

	const ajouter = async (bouton: ReturnType<Page['getByRole']>, libelle: string, nom: string, prix?: string) => {
		await bouton.click()
		await page.getByLabel(libelle).fill(nom)
		if (prix) await page.getByLabel('Prix du nouveau plat').fill(prix)
		await action(page, () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
		// Attendre l'élément à l'écran avant le geste suivant.
		await expect(page.getByRole('button', { name: new RegExp(`^Déplacer .* « ${nom} »$`) })).toBeVisible()
	}
	const ajoutSection = () => page.getByRole('button', { name: 'Ajouter une section', exact: true })
	await ajouter(ajoutSection(), 'Nom de la nouvelle section', 'Entrées')
	await ajouter(ajoutSection(), 'Nom de la nouvelle section', 'Desserts')
	const ajoutSous = (s: string) =>
		section(page, s).getByRole('button', { name: 'Ajouter une sous-section', exact: true })
	await ajouter(ajoutSous('Entrées'), 'Nom de la nouvelle sous-section', 'Froides')
	await ajouter(ajoutSous('Entrées'), 'Nom de la nouvelle sous-section', 'Chaudes')
	const ajoutPlat = (loc: ReturnType<typeof section>) =>
		loc.getByRole('button', { name: 'Ajouter un plat', exact: true }).last()
	await ajouter(ajoutPlat(sousSection(page, 'Froides')), 'Nom du nouveau plat', 'Tartare', '12')
	await ajouter(ajoutPlat(sousSection(page, 'Chaudes')), 'Nom du nouveau plat', 'Soupe', '9')
	await ajouter(ajoutPlat(section(page, 'Desserts')), 'Nom du nouveau plat', 'Far breton', '7')
	await expect
		.poll(() => structure(page))
		.toEqual({ Entrées: { Froides: ['Tartare'], Chaudes: ['Soupe'] }, Desserts: {} })

	// 1. Souris : « Chaudes » sur l'en-tête de « Desserts » (section sans sous-section, avec un plat direct).
	await glisserSouris(page, 'la sous-section « Chaudes »', 'Renommer la section « Desserts »')
	await expect(page.locator('.Toastify__toast', { hasText: 'n’apparaît plus sur la carte publique' })).toBeVisible()
	await page.reload()
	await expect
		.poll(() => structure(page))
		.toEqual({ Entrées: { Froides: ['Tartare'] }, Desserts: { Chaudes: ['Soupe'] } })

	// 2. Souris : un plat passe d'une sous-section à l'autre, à la place du plat visé.
	await glisserSouris(page, 'le plat « Tartare »', 'Déplacer le plat « Soupe »')
	await page.reload()
	await expect
		.poll(() => structure(page))
		.toEqual({ Entrées: { Froides: [] }, Desserts: { Chaudes: ['Tartare', 'Soupe'] } })

	// 3. Doigt, sur téléphone : « Froides » (seule sous-section de « Entrées ») sur l'en-tête de « Desserts ».
	const telephone = await browser.newContext({
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
		storageState: await page.context().storageState(),
	})
	const mobile = await telephone.newPage()
	const erreursMobile = surveiller(mobile)
	await mobile.goto(editeur)
	await glisserDoigt(mobile, telephone, 'la sous-section « Froides »', 'Renommer la section « Desserts »')
	await mobile.reload()
	await expect
		.poll(() => structure(mobile))
		.toEqual({ Entrées: {}, Desserts: { Chaudes: ['Tartare', 'Soupe'], Froides: [] } })
	await expect(mobile.getByText('Une erreur est survenue')).toHaveCount(0)
	expect(erreursMobile).toEqual([])
	await telephone.close()

	// 3 bis. Dans son propre conteneur : « Froides » remonte en tête, même lâchée un peu trop haut (sur l'en-tête de
	//        sa section) ; « Soupe » passe devant « Tartare ».
	await page.reload()
	await glisserSouris(page, 'la sous-section « Froides »', 'Renommer la section « Desserts »')
	await glisserSouris(page, 'le plat « Soupe »', 'Déplacer le plat « Tartare »')
	await page.reload()
	await expect
		.poll(() => structure(page))
		.toEqual({ Entrées: {}, Desserts: { Froides: [], Chaudes: ['Soupe', 'Tartare'] } })

	// 4. « Mes plats » : les plats de l'ajout rapide (sans description) s'affichent.
	await page.goto('/admin/plats')
	await expect(page.getByRole('gridcell', { name: 'Tartare', exact: true })).toBeVisible()
	await expect(page.getByRole('gridcell', { name: 'Far breton', exact: true })).toBeVisible()
	await expect(page.getByText('Une erreur est survenue')).toHaveCount(0)

	// 5. Fiche d'un plat de l'ajout rapide : photo enregistrée sans description ni type.
	await page.goto(`/admin/cartes/${id}`)
	await page.getByRole('button', { name: 'Modifier le plat Tartare' }).click()
	const modale = page.locator('[role="dialog"]').first()
	await modale.locator('input[type="file"]').setInputFiles(path.resolve('public/android-chrome-512x512.png'))
	await expect(page.locator('.Toastify__toast', { hasText: 'Image envoyée' })).toBeVisible()
	await action(page, () => modale.getByRole('button', { name: 'Enregistrer & fermer' }).click())
	await expect(page.locator('[role="dialog"]')).toHaveCount(0)
	await page.reload()
	const fiche = page.locator('[data-tuto="fiche-plat"]', { hasText: 'Tartare' })
	await expect(fiche.locator('img[src*="/api/media/"]')).toHaveCount(1)

	// Refus en français, près du bouton (toast), quand le nom est vidé.
	await fiche.getByRole('button', { name: 'Modifier le plat Tartare' }).click()
	await modale.getByPlaceholder('Nom du plat...').fill('')
	await modale.getByRole('button', { name: 'Enregistrer & fermer' }).click()
	await expect(page.locator('.Toastify__toast', { hasText: 'Le plat n’est pas enregistré (nom)' })).toBeVisible()

	expect(erreurs).toEqual([])
})

test('nom tapé pendant l’enregistrement de l’ajout précédent : gardé, puis ajouté à la suite', async ({ page }) => {
	await nouveauRestaurateur(page)
	await page.locator('a[href="/admin/cartes/nouvelle"]').click()
	await page.getByLabel('Titre de la carte').fill('Carte ajout rapide E2E')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(/\/admin\/cartes\/\d+\/modifier$/, { timeout: 30_000 })

	// Le premier enregistrement reste en attente jusqu'à liberer().
	let liberer = () => {}
	const attente = new Promise<void>(r => {
		liberer = r
	})
	await page.route(/\/modifier$/, async route => {
		if (route.request().method() === 'POST') await attente
		await route.continue()
	})

	const ouvrir = page.getByRole('button', { name: 'Ajouter une section', exact: true })
	const champ = page.getByLabel('Nom de la nouvelle section')
	const valider = page.getByRole('button', { name: 'Ajouter', exact: true })
	await ouvrir.click()
	await champ.fill('Entrées')
	await valider.click()
	await expect(page.getByText('Enregistrement…')).toBeVisible()
	await page.getByRole('button', { name: 'Annuler', exact: true }).click()
	await ouvrir.click()
	await champ.fill('Desserts')

	liberer()
	await expect(section(page, 'Entrées')).toBeVisible()
	await page.waitForLoadState('networkidle')
	await expect(champ).toHaveValue('Desserts')

	await action(page, () => valider.click())
	await expect(section(page, 'Desserts')).toBeVisible()
	await page.reload()
	await expect.poll(async () => Object.keys(await structure(page))).toEqual(['Entrées', 'Desserts'])
})
