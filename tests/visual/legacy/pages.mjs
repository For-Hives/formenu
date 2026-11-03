// Écrans à capturer pour la référence ForMenu L1, par application.
// Chaque entrée : nom (fichier), chemin (relatif à la base de la cible), et en option :
//   auth: true       -> contexte connecté (storageState de l'admin)
//   actions(page, o) -> interactions avant la capture (o.avancer, o.repos, o.pause)
//   decoupe: 'css'   -> la capture est recadrée sur cet élément (en plus d'aucune autre)
//   v2: chemin attendu dans la v2 (table de correspondance du README)
// Les noms de la carte sont ceux de references/formenu/passage-1 (prod), pour que comparer.mjs les apparie.

const RESTO = '/les-pieds-dans-l-eau'
const CATEGORIES = [10, 11, 12, 1, 2, 3, 4]

// Un bouton de la carte se reconnaît à l'icône qu'il masque (CustomSvgComponents : mask-image: url(/icons/…)).
const parIcone = icone => `[style*="/icons/${icone}"]`
const cliquerIcone = async (page, icone, rang = 0) => {
	const cible = page.locator(`button:has(${parIcone(icone)}), a:has(${parIcone(icone)})`).nth(rang)
	await cible.evaluate(e => e.click())
}
const attendreUrl = async (page, fin) => {
	for (let i = 0; i < 80 && !page.url().endsWith(fin); i++) await page.waitForTimeout(100)
}

export const CARTE = [
	{ nom: 'app-accueil', chemin: '/', v2: 'app.formenu.fr/ (réécrit vers /carte)' },
	{ nom: 'resto-carte', chemin: RESTO, v2: `app.formenu.fr${RESTO}` },
	...CATEGORIES.map(id => ({ nom: `resto-categorie-${id}`, chemin: `${RESTO}/${id}`, v2: `app.formenu.fr${RESTO}/${id} (même numéro, ou redirection)` })),
	{ nom: 'resto-panier', chemin: `${RESTO}/cart`, v2: `app.formenu.fr${RESTO}/cart` },
	// La prod répond 200 avec error.js (« Oups ! ») pour un slug inconnu : c'est ce rendu qui est figé.
	{ nom: 'app-404', chemin: '/page-inexistante-reference', v2: 'app.formenu.fr/page-inexistante-reference (vrai 404 = écart voulu)' },
	{ nom: 'resto-categorie-inconnue', chemin: `${RESTO}/999999`, v2: `app.formenu.fr${RESTO}/999999` },
	{
		nom: 'resto-plat-deplie', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await page.locator('button:has-text("Plateau du Matelot")').first().evaluate(e => e.click())
			await o.avancer(8)
		},
	},
	{
		nom: 'resto-filtres-ouverts', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'magnifying-glass.svg')
			await o.avancer(8)
		},
	},
	{
		nom: 'resto-filtres-tri-ouvert', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'magnifying-glass.svg')
			await o.avancer(8)
			// Headless UI 2 ouvre le menu au clavier de façon déterministe (le clic souris dépend du pointeur).
			await page.locator('button[id^="headlessui-menu-button"]').first().focus()
			await page.keyboard.press('Enter')
			await o.avancer(8)
			await o.pause(800)
		},
	},
	{
		nom: 'resto-filtres-selection', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'magnifying-glass.svg')
			await o.avancer(8)
			// Régime « Végétarien » (2e bouton) et allergène « Crustacés » (6e bouton : 4 régimes puis Gluten, Crustacés).
			const boutons = page.locator('button.diet-button, button.diet-button-selected')
			await boutons.nth(1).evaluate(e => e.click())
			await boutons.nth(5).evaluate(e => e.click())
			await o.avancer(8)
		},
	},
	{
		nom: 'resto-recherche', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'magnifying-glass.svg')
			await o.avancer(8)
			const champ = page.locator('input[placeholder^="Rechercher un plat"]').first()
			await champ.evaluate(e => e.focus())
			await page.keyboard.type('royal')
			await o.avancer(8)
		},
	},
	{
		nom: 'resto-recherche-appliquee', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/1`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'magnifying-glass.svg')
			await o.avancer(8)
			const champ = page.locator('input[placeholder^="Rechercher un plat"]').first()
			await champ.evaluate(e => e.focus())
			await page.keyboard.type('royal')
			await o.avancer(8)
			await page.locator('button:has-text("Appliquer")').first().evaluate(e => e.click())
			await o.avancer(8)
		},
	},
	{
		// Panier rempli : deux plats ajoutés depuis la catégorie 1, puis navigation côté client (le panier n'est pas persisté).
		nom: 'resto-panier-rempli', chemin: `${RESTO}/1`, v2: `app.formenu.fr${RESTO}/cart`,
		actions: async (page, o) => {
			await cliquerIcone(page, 'shopping_add.svg', 0)
			await cliquerIcone(page, 'shopping_add.svg', 1)
			await cliquerIcone(page, 'shopping_add.svg', 1)
			await o.avancer(4)
			await page.locator(`a[href="${RESTO}/cart"]`).first().evaluate(e => e.click())
			await attendreUrl(page, '/cart')
			await o.repos()
			await o.avancer(8)
		},
	},
]

// Admin restaurateur (admin-formenu). Bureau d'abord : l'interface n'a pas de points de rupture mobile.
const ouvrirPremier = async (page, selecteur, o) => {
	await page.locator(selecteur).first().evaluate(e => e.click())
	await o.avancer(12)
	await o.pause(600)
}
const clic = async (page, selecteur, o, rang = 0) => {
	// Attendre l'élément visible : un clic sur une sous-vue avant l'ouverture de la modale serait perdu.
	const cible = page.locator(selecteur).filter({ visible: true }).nth(rang)
	for (let i = 0; i < 60 && !(await cible.count()); i++) { await o.avancer(1); await o.pause(150) }
	await cible.evaluate(e => e.click())
	await o.avancer(12)
	await o.pause(700)
}
const texte = t => `button:has-text("${t}"), a:has-text("${t}"), span:has-text("${t}")`
const MODIFIER_PLAT_CARTE = 'a:has(img[src="/icons/change.svg"])'
const SUPPRIMER_PLAT_CARTE = 'a:has(img[src="/icons/delete.svg"])'
const AJOUTER_PLAT_CARTE = 'a:has(img[src="/icons/add.svg"]), button:has(img[src="/icons/add.svg"])'
const modale = (nom, chemin, v2, etapes) => ({
	nom, chemin, auth: true, v2,
	actions: async (page, o) => {
		for (const [sel, rang] of etapes) await clic(page, sel, o, rang ?? 0)
		// Les zones de texte NextUI (react-textarea-autosize) mesurent leur hauteur à l'ouverture, parfois avant
		// l'application de Kanit : un événement resize, polices prêtes, refait la mesure à coup sûr.
		await page.evaluate(() => document.fonts.ready.then(() => window.dispatchEvent(new Event('resize'))))
		await o.avancer(8)
		await o.pause(400)
	},
})
export const ADMIN = [
	{ nom: 'admin-connexion', chemin: '/auth/signin', v2: 'formenu.fr/admin/connexion (308 depuis /auth/signin)' },
	{ nom: 'admin-connexion-erreurs', chemin: '/auth/signin', v2: 'formenu.fr/admin/connexion',
		actions: async (page, o) => {
			await page.locator('input[type="email"], input[name="email"]').first().fill('pas-un-email')
			await page.locator('input[type="password"], input[name="password"]').first().fill('court')
			await page.locator('button[type="submit"]').first().evaluate(e => e.click())
			await o.avancer(8)
			await o.pause(500)
		},
	},
	{ nom: 'admin-404', chemin: '/page-inexistante-reference', v2: 'formenu.fr/admin/page-inexistante-reference' },
	{ nom: 'admin-deja-connecte', chemin: '/auth/signin', auth: true, v2: 'formenu.fr/admin/connexion (connecté)' },
	{ nom: 'admin-tableau-de-bord', chemin: '/', auth: true, v2: 'formenu.fr/admin' },
	{ nom: 'admin-cartes', chemin: '/cartes', auth: true, v2: 'formenu.fr/admin/cartes' },
	{ nom: 'admin-carte-detail', chemin: '/cartes/5', auth: true, v2: 'formenu.fr/admin/cartes/<id de « Menu de base »>' },
	modale('admin-carte-modale-plat', '/cartes/5', 'formenu.fr/admin/cartes/<id> (modale plat)', [[MODIFIER_PLAT_CARTE]]),
	modale('admin-carte-modale-plat-ingredients', '/cartes/5', 'formenu.fr/admin/cartes/<id> (sous-vue ingrédients)', [[MODIFIER_PLAT_CARTE], [texte('Modifier les Ingrédients')]]),
	modale('admin-carte-modale-plat-allergenes', '/cartes/5', 'formenu.fr/admin/cartes/<id> (sous-vue allergènes)', [[MODIFIER_PLAT_CARTE], [texte('Modifier les allergènes')]]),
	modale('admin-carte-modale-ajout', '/cartes/5', 'formenu.fr/admin/cartes/<id> (ajout de plat)', [[AJOUTER_PLAT_CARTE]]),
	modale('admin-carte-confirmation', '/cartes/5', 'formenu.fr/admin/cartes/<id> (confirmation de suppression)', [[SUPPRIMER_PLAT_CARTE]]),
	{ nom: 'admin-categories', chemin: '/categories', auth: true, v2: 'formenu.fr/admin/categories' },
	modale('admin-categories-modale', '/categories', 'formenu.fr/admin/categories (modification)', [['span[title="Modifier la categorie"]', 3]]),
	modale('admin-categories-modale-plats', '/categories', 'formenu.fr/admin/categories (sous-vue plats)', [['span[title="Modifier la categorie"]', 3], [texte('Modifier les plats')]]),
	modale('admin-categories-ajout', '/categories', 'formenu.fr/admin/categories (ajout)', [[texte("Ajout d'une catégorie")]]),
	modale('admin-categories-confirmation', '/categories', 'formenu.fr/admin/categories (suppression)', [['span[title="Supprimer la categorie"]', 3]]),
	{ nom: 'admin-plats', chemin: '/plats', auth: true, v2: 'formenu.fr/admin/plats' },
	modale('admin-plats-modale', '/plats', 'formenu.fr/admin/plats (modification)', [['span[title="Modifier le plat"]', 0]]),
	modale('admin-plats-ajout', '/plats', 'formenu.fr/admin/plats (ajout)', [[texte("Ajout d'un plat")]]),
	modale('admin-plats-confirmation', '/plats', 'formenu.fr/admin/plats (suppression)', [['span[title="Supprimer le plat"]', 0]]),
	{ nom: 'admin-ingredients', chemin: '/ingredients', auth: true, v2: 'formenu.fr/admin/ingredients' },
	{ nom: 'admin-ingredients-page-2', chemin: '/ingredients', auth: true, v2: 'formenu.fr/admin/ingredients (page 2)',
		actions: async (page, o) => clic(page, 'li[aria-label="pagination item 2"]', o) },
	modale('admin-ingredients-modale', '/ingredients', 'formenu.fr/admin/ingredients (modification)', [['span[title^="Modifier"]', 0]]),
	modale('admin-ingredients-ajout', '/ingredients', 'formenu.fr/admin/ingredients (ajout)', [[texte("Ajout d'ingrédient")]]),
	modale('admin-ingredients-confirmation', '/ingredients', 'formenu.fr/admin/ingredients (suppression)', [['span[title^="Supprimer"]', 0]]),
	{ nom: 'admin-profil', chemin: '/profil', auth: true, v2: 'formenu.fr/admin/profil' },
	modale('admin-profil-mot-de-passe', '/profil', 'formenu.fr/admin/profil (onglet mot de passe)', [[texte('Mot de passe')]]),
]

// Lot L7 : écrans nouveaux de l'admin v2 (gestion des cartes), sans ancienne référence. Ils sont figés par
// deux passages identiques de la v2 (référence v2, à valider par Andy). Chemins v2 directement.
export const ADMIN_NOUVEAUX = [
	{ nom: 'admin-carte-nouvelle', chemin: '/admin/cartes/nouvelle', auth: true },
	{ nom: 'admin-carte-reglages', chemin: '/admin/cartes/5/modifier', auth: true },
	modale('admin-carte-reglages-suppression', '/admin/cartes/5/modifier', null, [['button[title="Supprimer la carte"]']]),
	modale('admin-carte-reglages-ajout-categorie', '/admin/cartes/5/modifier', null, [[texte('Ajouter une catégorie')]]),
	{
		// Survol d'une carte de la liste : le crayon (plats) et les réglages apparaissent.
		nom: 'admin-cartes-survol', chemin: '/admin/cartes', auth: true,
		actions: async (page, o) => {
			await page.locator('main .group').first().hover()
			await o.avancer(8)
			await o.pause(600)
		},
	},
	// 03/11/2026 : onglet « Mon restaurant » du profil (accord pour la liste publique de app.formenu.fr).
	modale('admin-profil-restaurant', '/admin/profil', null, [[texte('Mon restaurant')]]),
]

// Lots L8-L9 : écrans nouveaux des comptes (admin, déconnecté) et page /demo de la vitrine, sans ancienne référence.
// Figés par deux passages identiques de la v2 (référence v2, à valider par Andy). Un jeton factice suffit pour
// afficher les formulaires de confirmation et de réinitialisation : rien n'est envoyé pendant la capture.
const JETON_FACTICE = 'a'.repeat(40)
const remplirInscription = async (page, o) => {
	await page.locator('#restaurant').fill('x')
	await page.locator('#email').fill('pas-un-email')
	await page.locator('#password').fill('court')
	await page.locator('button[type="submit"]').first().evaluate(e => e.click())
	await o.avancer(8)
	await o.pause(500)
}
export const COMPTE_NOUVEAUX = [
	{ nom: 'admin-inscription', chemin: '/admin/inscription' },
	{ nom: 'admin-inscription-erreurs', chemin: '/admin/inscription', actions: remplirInscription },
	{ nom: 'admin-mot-de-passe-oublie', chemin: '/admin/mot-de-passe-oublie' },
	{ nom: 'admin-reinitialiser', chemin: `/admin/reinitialiser?token=${JETON_FACTICE}` },
	{ nom: 'admin-reinitialiser-sans-jeton', chemin: '/admin/reinitialiser' },
	{ nom: 'admin-verification', chemin: `/admin/verification?token=${JETON_FACTICE}` },
	{ nom: 'admin-verification-sans-jeton', chemin: '/admin/verification' },
]
export const VITRINE_NOUVEAUX = [
	{ nom: 'vitrine-demo', chemin: '/demo', v2: 'formenu.fr/demo' },
	// 03/11/2026 : mentions légales remplies (éditeur, hébergeur, stockage des fichiers).
	{ nom: 'vitrine-mentions-legales', chemin: '/mentions-legales', v2: 'formenu.fr/mentions-legales' },
]

// Vitrine (formenu-front, Pages Router).
const ongletFonctionnalite = (n, nom) => ({
	nom: `vitrine-fonctionnalites-${n}-${nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`, chemin: '/', decoupe: '#features', v2: 'formenu.fr/#features',
	actions: async (page, o) => {
		await page.locator('#features [id^="headlessui-tabs-tab-"]').filter({ hasText: nom }).first().evaluate(e => e.click())
		await o.avancer(8)
		// Le contour :focus-visible de l'onglet cliqué apparaissait une fois sur deux (heuristique de Chromium) :
		// on capture l'onglet sélectionné sans le focus, au repos.
		await page.evaluate(() => document.activeElement?.blur())
		await o.avancer(4)
	},
})
export const VITRINE = [
	{ nom: 'vitrine-accueil', chemin: '/', v2: 'formenu.fr/' },
	{ nom: 'vitrine-tarifs', chemin: '/', decoupe: '#pricing', v2: 'formenu.fr/#pricing (prix barrés, 0 € = écart voulu)' },
	{ nom: 'vitrine-faq', chemin: '/', decoupe: '#faq', v2: 'formenu.fr/#faq' },
	{ nom: 'vitrine-blog', chemin: '/blog', v2: 'formenu.fr/blog' },
	{ nom: 'vitrine-blog-formenu-presentation', chemin: '/blog/formenu-presentation', v2: 'formenu.fr/blog/formenu-presentation' },
	{ nom: 'vitrine-blog-stage', chemin: '/blog/stage', v2: 'formenu.fr/blog/stage' },
	{ nom: 'vitrine-programme-dapport-daffaires', chemin: '/programme-dapport-daffaires', v2: 'formenu.fr/programme-dapport-daffaires (hors navigation)' },
	{ nom: 'vitrine-programme-mode-alternatif', chemin: '/programme-dapport-daffaires', v2: 'formenu.fr/programme-dapport-daffaires',
		actions: async (page, o) => {
			await page.locator('button[role="switch"]').first().evaluate(e => e.click())
			await o.avancer(8)
		},
	},
	{ nom: 'vitrine-404', chemin: '/page-inexistante-reference', v2: 'formenu.fr/page-inexistante-reference' },
	{ nom: 'vitrine-menu-mobile', chemin: '/', v2: 'formenu.fr/ (menu mobile ouvert)',
		actions: async (page, o) => {
			const bouton = page.locator('button[aria-label="Toggle Navigation"]').first()
			if (await bouton.isVisible()) { await bouton.click({ force: true }); await o.avancer(12) }
		},
	},
]
// Onglets de la section « Fonctionnalités » (le premier est déjà visible sur l'accueil).
export const ONGLETS_VITRINE = ['Pratique', 'Facile', 'Intelligent', 'Malin', 'Légal']
VITRINE.push(...ONGLETS_VITRINE.map((nom, i) => ongletFonctionnalite(i + 2, nom)))

// Écrans de la v2 déjà portés, par application (lot L2 : la 404 globale, rendue comme celle de l'ancienne vitrine).
// Lot L4 : toute la carte, servie sur l'hôte de la carte (app.localhost, réécrit vers /carte comme app.formenu.fr).
// Lot L5 : toute la vitrine (accueil, onglets, tarifs, FAQ, blog, programme d'apport d'affaires, 404).
// Lot L6 : tout l'admin, sous /admin (connexion par Payload, compte de test semé avec les mêmes valeurs).
export const PORTES_V2 = {
	vitrine: VITRINE.map(p => p.nom),
	carte: CARTE.map(p => p.nom),
	admin: ADMIN.map(p => p.nom),
}

// Chemins de l'admin dans la v2 : tout passe sous /admin, /auth/signin devient /admin/connexion (308 depuis l'ancienne).
const cheminAdminV2 = chemin => (chemin === '/auth/signin' ? '/admin/connexion' : chemin === '/' ? '/admin' : `/admin${chemin}`)

export const CIBLES = {
	// base par défaut : ports locaux du README
	carte: { base: 'http://127.0.0.1:3341', pages: CARTE },
	'carte-prod': { base: 'http://127.0.0.1:3351', pages: CARTE },
	// vueSeule : capture sans captureBeyondViewport quand la page tient dans la vue (capturer.mjs, lots L6-L7).
	admin: { base: 'http://127.0.0.1:3342', pages: ADMIN, vueSeule: true },
	// figerImages : srcset figé avant la capture (onglets « Fonctionnalités », voir capturer.mjs).
	vitrine: { base: 'http://127.0.0.1:3343', pages: VITRINE, figerImages: true },
	// v2 (Next 16 + Payload, http://127.0.0.1:3360) : mêmes noms de capture que la référence, pour comparer.mjs.
	// Chaque lot ajoute ici les écrans qu'il a portés (PORTES_V2).
	'v2-vitrine': { base: 'http://127.0.0.1:3360', pages: VITRINE.filter(p => PORTES_V2.vitrine.includes(p.nom)), figerImages: true },
	// Hôte de la carte : mêmes URL publiques qu'app.formenu.fr (liens /<slug>/<id> inchangés).
	'v2-carte': { base: 'http://app.localhost:3360', pages: CARTE.filter(p => PORTES_V2.carte.includes(p.nom)) },
	// Admin : mêmes noms et mêmes interactions, chemins sous /admin. Session : connexion.mjs --v2.
	'v2-admin': {
		base: 'http://127.0.0.1:3360',
		pages: ADMIN.filter(p => PORTES_V2.admin.includes(p.nom)).map(p => ({ ...p, chemin: cheminAdminV2(p.chemin) })),
		vueSeule: true,
	},
	'v2-admin-nouveaux': { base: 'http://127.0.0.1:3360', pages: ADMIN_NOUVEAUX, vueSeule: true },
	'v2-compte-nouveaux': { base: 'http://127.0.0.1:3360', pages: COMPTE_NOUVEAUX, vueSeule: true },
	'v2-vitrine-nouveaux': { base: 'http://127.0.0.1:3360', pages: VITRINE_NOUVEAUX, figerImages: true },
}
