/**
 * Gestion d'une carte de bout en bout (lots L7-L8), par un restaurateur tout juste inscrit :
 * créer la carte, deux catégories, trois plats, réordonner, activer, la voir sur la carte publique dans
 * le bon ordre, désactiver un plat, puis supprimer la carte.
 */
import { expect, type Page, test } from '@playwright/test'

import { action, adresseUnique, CARTE, fermerNotifications, ipDeTest, lienRecu, seConnecter } from './aide'

test.use({ extraHTTPHeaders: { 'x-real-ip': ipDeTest() } })

const MDP = 'Gestion-E2e-2026'

async function nouveauRestaurateur(page: Page) {
	const email = adresseUnique('gestion')
	const nom = `Gestion E2E ${Date.now().toString(36)}`
	await page.goto('/admin/inscription')
	await page.locator('#restaurant').fill(nom)
	await page.locator('#email').fill(email)
	await page.locator('#password').fill(MDP)
	await page.getByRole('button', { name: 'Créer mon compte' }).click()
	await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible()
	await page.goto(await lienRecu(email, 'verification'))
	await page.getByRole('button', { name: 'Confirmer mon adresse' }).click()
	await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
	await seConnecter(page, email, MDP)
	return { slug: nom.toLowerCase().replace(/[^a-z0-9]+/g, '-') }
}

/** Sélection NextUI (react-aria) : ouverture au clavier, plus sûre qu'un clic pendant l'animation de la modale. */
async function choisir(page: Page, declencheur: RegExp, option?: string) {
	const bouton = page.locator('[role="dialog"]').first().getByRole('button', { name: declencheur })
	await bouton.focus()
	await page.keyboard.press('Enter')
	const choix = option ? page.getByRole('option', { name: option, exact: true }) : page.getByRole('option').first()
	await expect(choix).toBeVisible()
	await choix.click()
	// Le déclencheur garde son texte d'attente quand l'id a plusieurs chiffres (selectedKeys reçoit une chaîne,
	// code repris tel quel de l'ancien admin) : la valeur du formulaire est bien prise, vérifié sur la carte publique.
	await expect(choix).toBeHidden()
}

async function ajouterPlat(page: Page, nom: string, prix: string, categorie: string) {
	await page.getByRole('button', { name: 'Ajouter un plat', exact: true }).click()
	const modale = page.locator('[role="dialog"]').first()
	await expect(modale).toBeVisible()
	await modale.getByPlaceholder('Nom du plat...').fill(nom)
	await modale.getByPlaceholder('Description du plat...').fill(`${nom}, plat du test de bout en bout`)
	await modale.getByPlaceholder('Prix du plat...').fill(prix)
	await choisir(page, /Catégorie du plat/, categorie)
	await choisir(page, /Type du plat/)
	await action(page, () => modale.getByRole('button', { name: 'Enregistrer & fermer' }).click())
	await expect(page.getByText(nom).first()).toBeVisible()
}

test('carte créée, remplie, réordonnée, activée, visible en public, puis supprimée', async ({ page, context }) => {
	const { slug } = await nouveauRestaurateur(page)
	const TITRE = `Carte E2E ${Date.now() % 100000}`

	// 1. Création depuis le tableau de bord.
	await page.locator('a[href="/admin/cartes/nouvelle"]').click()
	await page.waitForURL('**/admin/cartes/nouvelle')
	await page.getByLabel('Titre de la carte').fill(TITRE)
	await page.getByLabel('Description de la carte').fill('Carte créée par le test de bout en bout')
	await page.getByRole('button', { name: 'Créer la carte' }).click()
	await page.waitForURL(/\/admin\/cartes\/\d+\/modifier$/, { timeout: 30_000 })
	const id = Number(page.url().match(/cartes\/(\d+)\/modifier/)?.[1])
	expect(id).toBeGreaterThan(0)

	// 2. Deux sections, chacune avec une sous-section (les plats se rangent dans les sous-sections, comme dans
	//    l'ancienne API : profondeur 0 = rubrique de la carte, profondeur 1 = liste de plats).
	const ajouterSection = async (nom: string) => {
		await page.getByRole('button', { name: 'Ajouter une section', exact: true }).click()
		await page.getByLabel('Nom de la nouvelle section').fill(nom)
		await action(page, () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
		await expect(page.getByRole('button', { name: `Renommer la section « ${nom} »` })).toBeVisible()
	}
	const ajouterSousSection = async (section: string, nom: string) => {
		await page
			.locator('li[data-section]', { has: page.getByRole('button', { name: `Renommer la section « ${section} »` }) })
			.getByRole('button', { name: 'Ajouter une sous-section', exact: true })
			.click()
		await page.getByLabel('Nom de la nouvelle sous-section').fill(nom)
		await action(page, () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
		await expect(page.getByRole('button', { name: `Renommer la sous-section « ${nom} »` })).toBeVisible()
	}
	await ajouterSection('Entrées E2E')
	await ajouterSousSection('Entrées E2E', 'Froides E2E')
	await ajouterSection('Plats E2E')
	await ajouterSousSection('Plats E2E', 'Chauds E2E')

	// 3. « Plats » remonte au-dessus de « Entrées » par glisser-déposer au clavier (poignée, Espace, flèche, Espace).
	const sections = () => page.locator('li[data-section] button[aria-label^="Renommer la section"]').allInnerTexts()
	await page.getByRole('button', { name: 'Tout replier' }).click()
	await page.getByRole('button', { name: 'Déplacer la section « Plats E2E »' }).focus()
	// Pauses : dnd-kit mesure les positions entre deux touches.
	await page.keyboard.press('Space')
	await page.waitForTimeout(300)
	await page.keyboard.press('ArrowUp')
	await page.waitForTimeout(300)
	await action(page, () => page.keyboard.press('Space'))
	await expect.poll(sections).toEqual(['Plats E2E', 'Entrées E2E'])
	await page.reload()
	await expect.poll(sections).toEqual(['Plats E2E', 'Entrées E2E'])

	// 3 bis. Ajout à l'endroit voulu (menu « + » d'une ligne), puis suppression avec confirmation.
	await page.getByRole('button', { name: 'Ajouter une section à côté de Entrées E2E' }).click()
	await page.getByRole('button', { name: 'Ajouter une section au-dessus' }).click()
	await page.getByLabel('Nom de la nouvelle section').fill('Milieu E2E')
	await action(page, () => page.getByRole('button', { name: 'Ajouter', exact: true }).click())
	await expect.poll(sections).toEqual(['Plats E2E', 'Milieu E2E', 'Entrées E2E'])
	await page.getByRole('button', { name: 'Supprimer la section Milieu E2E' }).click()
	await action(page, () => page.getByRole('button', { name: 'Confirmer' }).click())
	await expect.poll(sections).toEqual(['Plats E2E', 'Entrées E2E'])

	// 4. Activation de la carte.
	await action(page, () => page.locator('main label:has(input[role="switch"])').first().click())

	// 5. Trois plats depuis l'écran de la carte.
	await page.goto(`/admin/cartes/${id}`)
	await ajouterPlat(page, 'Salade E2E', '9', 'Froides E2E')
	await ajouterPlat(page, 'Burger E2E', '18', 'Chauds E2E')
	await ajouterPlat(page, 'Risotto E2E', '16', 'Chauds E2E')

	// Un plat créé depuis l'écran de la carte est désactivé : on les active un par un (interrupteur de chaque plat).
	const interrupteur = (nom: string) =>
		page
			.locator('div', { has: page.getByText(nom) })
			.filter({ has: page.locator('input[role="switch"]') })
			.last()
			.locator('label:has(input[role="switch"])')
			.first()
	// Clic par le DOM : la zone (invisible) des boutons « modifier / supprimer » de la fiche recouvre l'interrupteur.
	const basculer = (nom: string) => interrupteur(nom).evaluate(e => (e as HTMLElement).click())
	for (const nom of ['Salade E2E', 'Burger E2E', 'Risotto E2E']) {
		await fermerNotifications(page)
		await action(page, () => basculer(nom))
	}

	// 6. Carte publique : rubriques dans l'ordre choisi, plats visibles dans leur sous-catégorie.
	const publique = await context.newPage()
	await publique.goto(`${CARTE}/${slug}`)
	await expect(publique.getByRole('link', { name: 'Plats E2E' })).toBeVisible()
	const texte = await publique.locator('main').innerText()
	expect(texte.indexOf('Plats E2E')).toBeLessThan(texte.indexOf('Entrées E2E'))
	await publique.getByRole('link', { name: 'Plats E2E' }).click()
	await expect(publique.getByText('Chauds E2E').first()).toBeVisible()
	await publique.getByText('Chauds E2E').first().click()
	await expect(publique.getByText('Burger E2E').first()).toBeVisible()
	await expect(publique.getByText('Risotto E2E').first()).toBeVisible()
	const pageChauds = publique.url()
	await publique.goto(`${CARTE}/${slug}`)
	await publique.getByRole('link', { name: 'Entrées E2E' }).click()
	await publique.getByText('Froides E2E').first().click()
	await expect(publique.getByText('Salade E2E').first()).toBeVisible()

	// Un plat désactivé dans l'admin disparaît de la carte publique.
	await fermerNotifications(page)
	await action(page, () => basculer('Risotto E2E'))
	await publique.goto(pageChauds)
	await expect(publique.getByText('Burger E2E').first()).toBeVisible()
	await expect(publique.getByText('Risotto E2E')).toHaveCount(0)
	await publique.close()

	// 7. Suppression confirmée : la carte disparaît de la liste et de la carte publique.
	await page.goto(`/admin/cartes/${id}/modifier`)
	await fermerNotifications(page)
	await page.locator('button[title="Supprimer la carte"]').click()
	await page.getByRole('button', { name: 'Confirmer' }).click()
	await page.waitForURL('**/admin/cartes', { timeout: 30_000 })
	await expect(page.getByText(TITRE)).toHaveCount(0)
	const apres = await context.newPage()
	await apres.goto(`${CARTE}/${slug}`)
	await expect(apres.getByText('Plats E2E')).toHaveCount(0)
	await apres.close()
})
