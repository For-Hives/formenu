#!/usr/bin/env node
/**
 * Extrait de la base Strapi 4 (ancienne API ForMenu) les données du restaurant de démonstration
 * (restaurant 1 de la v1, slug SLUG ci-dessous) et les écrit dans seed/demo/donnees.json, la source unique du seed.
 *
 * ATTENTION : dans Strapi, ce restaurant porte encore le nom, l'adresse et les plats d'un VRAI restaurant.
 * seed/demo/donnees.json a été rendu fictif à la main (« Le Cormoran Bleu », plats renommés, adresse fictive ; le
 * 04/11/2026 : plats ajoutés à partir de l'id 9001, allergènes et régimes corrigés, types de plat de test retirés) :
 * réextraire écraserait ce travail. Ne relancer que vers un autre fichier (premier argument), puis reporter
 * à la main ce qui doit l'être.
 *
 * Lecture seule : une seule requête SELECT, lancée par la commande psql donnée dans FORMENU_PSQL
 * (par défaut `psql`, avec les variables PG* habituelles). Pour la base de prod, passer le wrapper
 * qui lit les identifiants dans Coolify sans les afficher et force default_transaction_read_only :
 *
 *   FORMENU_PSQL=/chemin/formenu-psql.sh node scripts/seed/extraire-strapi.mjs
 *
 * Ce qui est extrait : le restaurant (sans les dates d'abonnement, supprimées en v2), son unique
 * carte, ses catégories (mêmes ids : ils sont dans les URL imprimées en QR codes), ses plats et
 * ingrédients, tous les types de plat, le contenu de l'accueil de app.formenu.fr, les articles de
 * blog publiés en français, et la description des médias (URL publiques R2).
 * Ce qui ne l'est PAS : aucun compte, aucun email, aucun hachage, aucun jeton.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))
const SORTIE = process.argv[2] ?? join(ICI, '..', '..', 'seed', 'demo', 'donnees.json')
// Slug du restaurant dans la base Strapi (v1) : celui de la v2 est devenu le-cormoran-bleu (voir ANCIENS_SLUGS).
const SLUG = 'les-pieds-dans-l-eau'

// Médias reliés (table polymorphe files_related_morphs), dans l'ordre Strapi.
const medias = (type, id, champ) => `coalesce((
	select json_agg(m.file_id order by m."order", m.id) from files_related_morphs m
	where m.related_type = '${type}' and m.related_id = ${id} and m.field = '${champ}'), '[]'::json)`

const ts = col => `to_char(${col}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`

const SQL = `
with resto as (select * from companies where slug = '${SLUG}' and locale = 'fr'),
contenu_resto as (
	select c.* from components_content_website_content_websites c
	join companies_components cc on cc.component_id = c.id and cc.field = 'content' and cc.component_type = 'content-website.content-website'
	where cc.entity_id = (select id from resto)),
contenu_site as (
	select c.* from components_content_website_content_websites c
	join content_websites_components cc on cc.component_id = c.id and cc.field = 'content' and cc.component_type = 'content-website.content-website'
	join content_websites w on w.id = cc.entity_id and w.locale = 'fr'),
menus_r as (select m.* from menus m join menus_company_links l on l.menu_id = m.id where l.company_id = (select id from resto)),
categories_r as (select c.* from categories c join categories_company_links l on l.category_id = c.id where l.company_id = (select id from resto)),
plats_r as (select d.* from dishes d join dishes_company_links l on l.dish_id = d.id where l.company_id = (select id from resto)),
ingredients_r as (select i.* from ingredients i join ingredients_company_links l on l.ingredient_id = i.id where l.company_id = (select id from resto))
select json_build_object(
	'source', 'strapi',
	'restaurant', (select json_build_object(
		'id', r.id, 'name', r.name, 'description', r.description, 'street', r.street,
		'postcode', r.postcode::text, 'city', r.city, 'country', r.country, 'slug', r.slug,
		'color', r.color, 'fonts', r.fonts, 'fontsTitle', r.fonts_title, 'activated', coalesce(r.activated, false),
		'createdAt', ${ts('r.created_at')}, 'updatedAt', ${ts('r.updated_at')},
		'content', (select json_build_object(
			'metadataTitle', c.metadata_title, 'metadataDescription', c.metadata_description,
			'homeTitle', c.home_title, 'homeSubtitle', c.home_subtitle,
			'homeImage', ${medias('content-website.content-website', 'c.id', 'home_image')},
			'homeBackgroundImages', ${medias('content-website.content-website', 'c.id', 'home_background_images')}
		) from contenu_resto c)
	) from resto r),
	'site', (select json_build_object(
		'metadataTitle', c.metadata_title, 'metadataDescription', c.metadata_description,
		'homeTitle', c.home_title, 'homeSubtitle', c.home_subtitle,
		'homeImage', ${medias('content-website.content-website', 'c.id', 'home_image')},
		'homeBackgroundImages', ${medias('content-website.content-website', 'c.id', 'home_background_images')}
	) from contenu_site c),
	'menus', coalesce((select json_agg(json_build_object(
		'id', m.id, 'title', m.title, 'description', m.description, 'activated', coalesce(m.activated, false),
		'availableFrom', m.available_date_start, 'availableTo', m.available_date_end,
		'color', m.color, 'fonts', m.fonts, 'fontsTitle', m.fonts_title,
		'image', ${medias('api::menu.menu', 'm.id', 'image')},
		'background', ${medias('api::menu.menu', 'm.id', 'background')},
		'createdAt', ${ts('m.created_at')}, 'updatedAt', ${ts('m.updated_at')}
	) order by m.id) from menus_r m), '[]'::json),
	'categories', coalesce((select json_agg(json_build_object(
		'id', c.id, 'name', c.name, 'order', c."order", 'depth', c.depth,
		'parent', (select l.inv_category_id from categories_category_links l where l.category_id = c.id limit 1),
		'menu', (select l.menu_id from categories_menu_links l where l.category_id = c.id limit 1),
		-- Rang de la catégorie dans sa carte (ordre de la relation Strapi), suivi par l'écran de la carte dans l'admin.
		'menuOrder', (select l.category_order from categories_menu_links l where l.category_id = c.id limit 1),
		'icon', ${medias('api::category.category', 'c.id', 'icon')},
		'createdAt', ${ts('c.created_at')}, 'updatedAt', ${ts('c.updated_at')}
	) order by c.id) from categories_r c), '[]'::json),
	'ingredients', coalesce((select json_agg(json_build_object(
		'id', i.id, 'name', i.name, 'activated', coalesce(i.activated, false),
		'availableFrom', i.available_date_start, 'availableTo', i.available_date_end,
		'createdAt', ${ts('i.created_at')}, 'updatedAt', ${ts('i.updated_at')}
	) order by i.id) from ingredients_r i), '[]'::json),
	'dishes', coalesce((select json_agg(json_build_object(
		'id', d.id, 'name', d.name, 'description', d.description, 'price', d.price,
		'activated', coalesce(d.activated, false), 'order', d."order",
		'availableFrom', d.available_date_start, 'availableTo', d.available_date_end,
		'allergens', json_build_object(
			'gluten', coalesce(d.is_allergen_gluten, false), 'shellfishes', coalesce(d.is_allergen_shellfishes, false),
			'eggs', coalesce(d.is_allergen_eggs, false), 'fishes', coalesce(d.is_allergen_fishes, false),
			'peanuts', coalesce(d.is_allergen_peanuts, false), 'soybeans', coalesce(d.is_allergen_soybeans, false),
			'milk', coalesce(d.is_allergen_milk, false), 'nuts', coalesce(d.is_allergen_nuts, false),
			'celery', coalesce(d.is_allergen_celery, false), 'mustard', coalesce(d.is_allergen_mustard, false),
			'sesams', coalesce(d.is_allergen_sesams, false), 'sulphurous_anhydre', coalesce(d.is_allergen_sulphurous_anhydre, false),
			'lupins', coalesce(d.is_allergen_lupins, false), 'mollusks', coalesce(d.is_allergen_mollusks, false)),
		'diet', json_build_object(
			'vegetarian', coalesce(d.is_vegetarian, false), 'vegan', coalesce(d.is_vegan, false),
			'pescetarian', coalesce(d.is_pescetarian, false)),
		'isSideDish', coalesce(d.is_sidedish, false),
		'category', (select l.category_id from dishes_category_links l where l.dish_id = d.id limit 1),
		'parentDish', (select l.inv_dish_id from dishes_dishes_2_links l where l.dish_id = d.id limit 1),
		'typeDish', (select l.type_dish_id from dishes_type_dish_links l where l.dish_id = d.id limit 1),
		'ingredients', coalesce((select json_agg(l.ingredient_id order by l.ingredient_order, l.id)
			from ingredients_dishes_links l where l.dish_id = d.id), '[]'::json),
		'image', ${medias('api::dish.dish', 'd.id', 'image')},
		'createdAt', ${ts('d.created_at')}, 'updatedAt', ${ts('d.updated_at')}
	) order by d.id) from plats_r d), '[]'::json),
	'typeDishes', coalesce((select json_agg(json_build_object(
		'id', t.id, 'name', t.name, 'color', t.color,
		'icon', ${medias('api::type-dish.type-dish', 't.id', 'icon')},
		'createdAt', ${ts('t.created_at')}, 'updatedAt', ${ts('t.updated_at')}
	) order by t.id) from type_dishes t), '[]'::json),
	'blogArticles', coalesce((select json_agg(json_build_object(
		'id', a.id, 'title', a.title, 'slug', a.slug, 'date', a.date, 'excerpt', a.excerpt, 'content', a.content,
		'createdAt', ${ts('a.created_at')}, 'updatedAt', ${ts('a.updated_at')}, 'publishedAt', ${ts('a.published_at')}
	) order by a.id) from landing_blog_articles a where a.locale = 'fr' and a.published_at is not null), '[]'::json),
	'files', coalesce((select json_agg(json_build_object(
		'id', f.id, 'name', f.name, 'alt', f.alternative_text, 'url', f.url, 'mime', f.mime,
		'width', f.width, 'height', f.height, 'size', f.size,
		'createdAt', ${ts('f.created_at')}, 'updatedAt', ${ts('f.updated_at')}
	) order by f.id) from files f), '[]'::json)
)`

const psql = process.env.FORMENU_PSQL || 'psql'
const res = spawnSync(psql, ['-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', SQL], {
	encoding: 'utf8',
	maxBuffer: 64 * 1024 * 1024,
	env: {
		...process.env,
		PGOPTIONS: [process.env.PGOPTIONS, '-c default_transaction_read_only=on'].filter(Boolean).join(' '),
	},
})
if (res.status !== 0) {
	process.stderr.write(res.stderr)
	process.exit(res.status ?? 1)
}
const donnees = JSON.parse(res.stdout)

// Seuls les médias réellement utilisés par le jeu de démo sont gardés.
const utilises = new Set()
const ajouter = v =>
	(Array.isArray(v) ? v : [v]).forEach(id => {
		if (id != null) utilises.add(id)
	})
const r = donnees.restaurant
if (!r) throw new Error(`restaurant ${SLUG} introuvable`)
ajouter(r.content?.homeImage ?? [])
ajouter(r.content?.homeBackgroundImages ?? [])
ajouter(donnees.site?.homeImage ?? [])
ajouter(donnees.site?.homeBackgroundImages ?? [])
for (const m of donnees.menus) {
	ajouter(m.image)
	ajouter(m.background)
}
for (const c of donnees.categories) ajouter(c.icon)
for (const d of donnees.dishes) ajouter(d.image)
for (const t of donnees.typeDishes) ajouter(t.icon)
donnees.files = donnees.files.filter(f => utilises.has(f.id))

// Un média est « commun » (sans restaurant) s'il sert aux types de plat ou à l'accueil du site.
const communs = new Set()
for (const t of donnees.typeDishes) for (const id of t.icon) communs.add(id)
for (const id of [...(donnees.site?.homeImage ?? []), ...(donnees.site?.homeBackgroundImages ?? [])]) communs.add(id)
for (const f of donnees.files) f.commun = communs.has(f.id)

// Une relation simple (image, icône) est un tableau d'un élément au plus côté Strapi.
const unique = v => (Array.isArray(v) ? (v[0] ?? null) : v)
r.content.homeImage = unique(r.content.homeImage)
if (donnees.site) donnees.site.homeImage = unique(donnees.site.homeImage)
for (const m of donnees.menus) m.image = unique(m.image)
for (const c of donnees.categories) c.icon = unique(c.icon)
for (const d of donnees.dishes) {
	d.image = unique(d.image)
	d.price = d.price === null ? null : Number(d.price)
}
for (const t of donnees.typeDishes) t.icon = unique(t.icon)

mkdirSync(dirname(SORTIE), { recursive: true })
writeFileSync(SORTIE, `${JSON.stringify(donnees, null, '\t')}\n`)
console.log(
	`${SORTIE} : 1 restaurant, ${donnees.menus.length} cartes, ${donnees.categories.length} catégories, ` +
		`${donnees.dishes.length} plats, ${donnees.ingredients.length} ingrédients, ${donnees.typeDishes.length} types de plat, ` +
		`${donnees.blogArticles.length} articles, ${donnees.files.length} médias`
)
