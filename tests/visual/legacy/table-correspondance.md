| App | Capture | Ancienne URL | Connecté | URL v2 attendue |
|---|---|---|---|---|
| carte | `app-accueil` | `app.formenu.fr/` | non | app.formenu.fr/ (réécrit vers /carte) |
| carte | `resto-carte` | `app.formenu.fr/les-pieds-dans-l-eau` | non | app.formenu.fr/les-pieds-dans-l-eau |
| carte | `resto-categorie-10` | `app.formenu.fr/les-pieds-dans-l-eau/10` | non | app.formenu.fr/les-pieds-dans-l-eau/10 (même numéro, ou redirection) |
| carte | `resto-categorie-11` | `app.formenu.fr/les-pieds-dans-l-eau/11` | non | app.formenu.fr/les-pieds-dans-l-eau/11 (même numéro, ou redirection) |
| carte | `resto-categorie-12` | `app.formenu.fr/les-pieds-dans-l-eau/12` | non | app.formenu.fr/les-pieds-dans-l-eau/12 (même numéro, ou redirection) |
| carte | `resto-categorie-1` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 (même numéro, ou redirection) |
| carte | `resto-categorie-2` | `app.formenu.fr/les-pieds-dans-l-eau/2` | non | app.formenu.fr/les-pieds-dans-l-eau/2 (même numéro, ou redirection) |
| carte | `resto-categorie-3` | `app.formenu.fr/les-pieds-dans-l-eau/3` | non | app.formenu.fr/les-pieds-dans-l-eau/3 (même numéro, ou redirection) |
| carte | `resto-categorie-4` | `app.formenu.fr/les-pieds-dans-l-eau/4` | non | app.formenu.fr/les-pieds-dans-l-eau/4 (même numéro, ou redirection) |
| carte | `resto-panier` | `app.formenu.fr/les-pieds-dans-l-eau/cart` | non | app.formenu.fr/les-pieds-dans-l-eau/cart |
| carte | `app-404` | `app.formenu.fr/page-inexistante-reference` | non | app.formenu.fr/page-inexistante-reference (vrai 404 = écart voulu) |
| carte | `resto-categorie-inconnue` | `app.formenu.fr/les-pieds-dans-l-eau/999999` | non | app.formenu.fr/les-pieds-dans-l-eau/999999 |
| carte | `resto-plat-deplie` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-ouverts` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-tri-ouvert` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-filtres-selection` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-recherche` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-recherche-appliquee` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/1 |
| carte | `resto-panier-rempli` | `app.formenu.fr/les-pieds-dans-l-eau/1` | non | app.formenu.fr/les-pieds-dans-l-eau/cart |
| admin | `admin-connexion` | `admin.formenu.fr/auth/signin` | non | formenu.fr/admin/connexion (308 depuis /auth/signin) |
| admin | `admin-connexion-erreurs` | `admin.formenu.fr/auth/signin` | non | formenu.fr/admin/connexion |
| admin | `admin-404` | `admin.formenu.fr/page-inexistante-reference` | non | formenu.fr/admin/page-inexistante-reference |
| admin | `admin-deja-connecte` | `admin.formenu.fr/auth/signin` | oui | formenu.fr/admin/connexion (connecté) |
| admin | `admin-tableau-de-bord` | `admin.formenu.fr/` | oui | formenu.fr/admin |
| admin | `admin-cartes` | `admin.formenu.fr/cartes` | oui | formenu.fr/admin/cartes |
| admin | `admin-carte-detail` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id de « Menu de base »> |
| admin | `admin-carte-modale-plat` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (modale plat) |
| admin | `admin-carte-modale-plat-ingredients` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (sous-vue ingrédients) |
| admin | `admin-carte-modale-plat-allergenes` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (sous-vue allergènes) |
| admin | `admin-carte-modale-ajout` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (ajout de plat) |
| admin | `admin-carte-confirmation` | `admin.formenu.fr/cartes/5` | oui | formenu.fr/admin/cartes/<id> (confirmation de suppression) |
| admin | `admin-categories` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories |
| admin | `admin-categories-modale` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (modification) |
| admin | `admin-categories-modale-plats` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (sous-vue plats) |
| admin | `admin-categories-ajout` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (ajout) |
| admin | `admin-categories-confirmation` | `admin.formenu.fr/categories` | oui | formenu.fr/admin/categories (suppression) |
| admin | `admin-plats` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats |
| admin | `admin-plats-modale` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (modification) |
| admin | `admin-plats-ajout` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (ajout) |
| admin | `admin-plats-confirmation` | `admin.formenu.fr/plats` | oui | formenu.fr/admin/plats (suppression) |
| admin | `admin-ingredients` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients |
| admin | `admin-ingredients-page-2` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (page 2) |
| admin | `admin-ingredients-modale` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (modification) |
| admin | `admin-ingredients-ajout` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (ajout) |
| admin | `admin-ingredients-confirmation` | `admin.formenu.fr/ingredients` | oui | formenu.fr/admin/ingredients (suppression) |
| admin | `admin-profil` | `admin.formenu.fr/profil` | oui | formenu.fr/admin/profil |
| admin | `admin-profil-mot-de-passe` | `admin.formenu.fr/profil` | oui | formenu.fr/admin/profil (onglet mot de passe) |
| vitrine | `vitrine-accueil` | `formenu.fr/` | non | formenu.fr/ |
| vitrine | `vitrine-tarifs` | `formenu.fr/` | non | formenu.fr/#pricing (prix barrés, 0 € = écart voulu) |
| vitrine | `vitrine-faq` | `formenu.fr/` | non | formenu.fr/#faq |
| vitrine | `vitrine-blog` | `formenu.fr/blog` | non | formenu.fr/blog |
| vitrine | `vitrine-blog-formenu-presentation` | `formenu.fr/blog/formenu-presentation` | non | formenu.fr/blog/formenu-presentation |
| vitrine | `vitrine-blog-stage` | `formenu.fr/blog/stage` | non | formenu.fr/blog/stage |
| vitrine | `vitrine-programme-dapport-daffaires` | `formenu.fr/programme-dapport-daffaires` | non | formenu.fr/programme-dapport-daffaires (hors navigation) |
| vitrine | `vitrine-programme-mode-alternatif` | `formenu.fr/programme-dapport-daffaires` | non | formenu.fr/programme-dapport-daffaires |
| vitrine | `vitrine-404` | `formenu.fr/page-inexistante-reference` | non | formenu.fr/page-inexistante-reference |
| vitrine | `vitrine-menu-mobile` | `formenu.fr/` | non | formenu.fr/ (menu mobile ouvert) |
| vitrine | `vitrine-fonctionnalites-2-pratique` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-3-facile` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-4-intelligent` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-5-malin` | `formenu.fr/` | non | formenu.fr/#features |
| vitrine | `vitrine-fonctionnalites-6-legal` | `formenu.fr/` | non | formenu.fr/#features |
