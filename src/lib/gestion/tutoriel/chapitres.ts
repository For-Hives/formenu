import type { Chapitre } from './types'

/**
 * Contenu du tutoriel de l'admin : un chapitre par sujet, une bulle par étape. À relire et modifier ici.
 *
 * - `page` : la page de l'étape (`:carte` = une carte du restaurant). La visite y va toute seule.
 * - `cible` : l'élément expliqué, repéré par son attribut `data-tuto="…"` dans les composants de l'admin
 *   (tests/int/tutoriel.int.spec.ts vérifie que chaque cible existe). Sans cible : bulle au centre.
 * - `cibleRepli` / `texteRepli` : ce qui est montré quand la cible est cachée (téléphone : menu ☰ ; carte vide).
 * - `sansCible` : texte affiché au centre quand l'élément n'est pas sur la page (liste vide…).
 * - `aFaire` : consigne d'une étape à faire soi-même ; elle avance au clic sur la cible. Jamais un geste qui
 *   enregistre : la visite ne modifie aucune donnée, et « Suivant » reste toujours possible.
 * - `ouvrir` : onglet cliqué par la visite pour afficher la cible (rien d'autre).
 *
 * Ne pas changer l'`id` d'un chapitre publié : il sert à retenir les chapitres terminés.
 */
export const chapitres: Chapitre[] = [
	{
		id: 'decouvrir',
		titre: "Découvrir l'admin",
		resume: 'Où trouver chaque chose, et comment se déplacer dans votre espace.',
		icone: 'fi-rr-compass-alt',
		etapes: [
			{
				page: '/admin',
				titre: 'Bienvenue dans votre admin',
				texte:
					'Ce chapitre vous montre où se trouve chaque chose. Avancez avec « Suivant » (ou la flèche →), revenez avec « Précédent », quittez à tout moment avec Échap.',
			},
			{
				page: '/admin',
				cible: 'logo',
				titre: 'Votre restaurant',
				texte:
					"Votre logo (celui de ForMenu tant que vous n'avez pas mis le vôtre). Un clic dessus ramène au tableau de bord, depuis n'importe quelle page.",
			},
			{
				page: '/admin',
				cible: 'nav-liens',
				cibleRepli: 'bouton-menu',
				titre: 'Le menu',
				texte:
					'« Mes menus » : vos cartes, le cœur de l’admin. « Mes catégories », « Mes ingrédients », « Mes plats » : les mêmes données en tableaux. « Tutoriel » : ce guide.',
				texteRepli:
					'Sur téléphone, tous les liens de l’admin sont dans ce menu : « Mes menus » pour vos cartes, puis vos catégories, ingrédients et plats, et ce tutoriel.',
			},
			{
				page: '/admin',
				cible: 'accueil-cartes',
				titre: 'Le tableau de bord',
				texte: 'Premier raccourci : « Voir les cartes existantes » ouvre la liste de vos cartes (« Mes menus »).',
			},
			{
				page: '/admin',
				cible: 'accueil-nouvelle-carte',
				titre: 'Une nouvelle carte',
				texte:
					'Second raccourci : « Créer une nouvelle carte » ouvre directement son formulaire. Le reste se trouve dans le menu.',
			},
			{
				page: '/admin',
				cible: 'nav-profil',
				cibleRepli: 'bouton-menu',
				titre: 'Votre profil',
				texte:
					'Vos coordonnées, votre mot de passe, et l’onglet « Mon restaurant » (logo, liste publique). La déconnexion est juste en dessous.',
				texteRepli:
					'Votre profil et la déconnexion sont en bas de ce menu : coordonnées, mot de passe, et l’onglet « Mon restaurant » (logo, liste publique).',
			},
			{
				page: '/admin',
				cible: 'nav-tutoriel',
				cibleRepli: 'bouton-menu',
				titre: 'Revenir au tutoriel',
				texte:
					'Chaque chapitre se relance quand vous voulez depuis « Tutoriel ». Les chapitres terminés y sont cochés.',
				texteRepli:
					'Chaque chapitre se relance quand vous voulez depuis « Tutoriel », dans ce menu. Les chapitres terminés y sont cochés.',
			},
		],
	},
	{
		id: 'restaurant',
		titre: 'Mon restaurant et le logo',
		resume: 'Vos coordonnées, votre mot de passe, le logo et la liste publique.',
		icone: 'fi-rr-store-alt',
		etapes: [
			{
				page: '/admin/profil',
				cible: 'profil-entete',
				titre: 'Votre profil',
				texte:
					'Ici se règlent votre compte et votre restaurant, en trois onglets. Rien ne change sans un clic sur « Enregistrer ».',
			},
			{
				page: '/admin/profil',
				cible: 'profil-general',
				ouvrir: 'profil-onglet-general',
				titre: 'Vos coordonnées',
				texte:
					'Nom, prénom, email et téléphone : ils servent à vous joindre, vos clients ne les voient jamais. « Enregistrer les changements » les garde.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-photo',
				ouvrir: 'profil-onglet-general',
				titre: 'Votre photo',
				texte:
					'Cliquez ou glissez une image (PNG, JPG ou WEBP) : elle s’affiche en bas du menu. Une photo de téléphone trop lourde est réduite avant l’envoi.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-onglet-mot-de-passe',
				titre: 'Le mot de passe',
				texte:
					'Pour le changer : l’ancien, puis le nouveau deux fois (8 caractères au moins, avec une majuscule, une minuscule et un chiffre).',
			},
			{
				page: '/admin/profil',
				cible: 'profil-onglet-restaurant',
				titre: 'L’onglet « Mon restaurant »',
				texte: 'Les réglages de votre restaurant : son logo et sa place dans la liste publique.',
				aFaire: 'Cliquez sur l’onglet « Mon restaurant ».',
				sansCible:
					'Votre compte n’est rattaché à aucun restaurant : l’onglet « Mon restaurant » n’apparaît pas. Écrivez-nous pour le rattacher.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-logo',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'Le logo',
				texte:
					'Envoyez-le ici (PNG, JPG ou WEBP) : il est enregistré aussitôt et s’affiche en haut à gauche de l’admin et sur l’accueil de votre carte. Un logo carré ou sur fond transparent rend le mieux.',
				sansCible: 'Le logo se règle dans l’onglet « Mon restaurant », réservé aux comptes rattachés à un restaurant.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-liste-publique',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'La liste publique',
				texte:
					'Cochez la case puis enregistrez pour apparaître sur l’accueil de app.formenu.fr. Décochée, votre carte reste ouverte à son adresse et par vos QR codes.',
				sansCible:
					'La liste publique se règle dans l’onglet « Mon restaurant », réservé aux comptes rattachés à un restaurant.',
			},
		],
	},
	{
		id: 'creer-carte',
		titre: 'Créer une carte',
		resume: 'Une nouvelle carte : son titre, ses dates, son apparence.',
		icone: 'fi-rr-add-document',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-entete',
				titre: 'Mes cartes',
				texte:
					'Toutes vos cartes : carte du midi, des vins, menu de fêtes… Chacune a ses sections, ses plats, et se met en ligne séparément.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-nouvelle',
				titre: 'Nouvelle carte',
				texte: 'Tout commence par ce bouton : il ouvre le formulaire d’une nouvelle carte.',
				aFaire: 'Cliquez sur « Nouvelle carte ».',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-titre',
				titre: 'Le titre',
				texte: 'Le seul champ obligatoire. Vos clients le voient pour choisir la carte, et vous dans votre liste.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-description',
				titre: 'La description',
				texte: 'Facultative : quelques mots pour vous y retrouver (« servie le midi en semaine »).',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-dates',
				titre: 'Les dates',
				texte:
					'Facultatives. Une carte de saison ou d’événement n’apparaît qu’entre ces deux dates ; laissées vides, elle est toujours disponible.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-image',
				titre: 'Les images',
				texte:
					'Une image qui illustre la carte, et des images de fond qui défilent derrière. Tout se change plus tard, dans l’onglet « Informations ».',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-couleur',
				titre: 'La couleur',
				texte: 'La couleur de la carte de vos clients. Les polices sont fixées pour le moment.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-enregistrer',
				titre: 'Créer la carte',
				texte:
					'Rien n’est créé avant ce clic : le tutoriel ne crée rien à votre place. Ensuite, l’éditeur de la carte s’ouvre pour y ajouter sections et plats.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-element',
				titre: 'Une carte de la liste',
				texte: 'Son titre, sa description et sa période. Un clic sur le titre ouvre ses réglages.',
				sansCible: 'Vos cartes s’afficheront ici, une par ligne, dès que vous en aurez créé une.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-sections',
				titre: 'Sections et réglages',
				texte:
					'Ouvre l’éditeur de la carte : sections, sous-sections, plats et leur ordre, puis les informations de la carte.',
				sansCible: '« Sections et réglages » ouvre l’éditeur d’une carte : il apparaît sur chaque carte de la liste.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-fiches',
				titre: 'Fiches des plats',
				texte: 'Les fiches complètes des plats de la carte : description, prix, photo, ingrédients, allergènes.',
				sansCible:
					'« Fiches des plats » ouvre les fiches complètes des plats d’une carte, sur chaque ligne de la liste.',
			},
		],
	},
	{
		id: 'sections',
		titre: 'Sections et sous-sections',
		resume: 'Organiser une carte par glisser-déposer : sections, sous-sections, ordre.',
		icone: 'fi-rr-list',
		etapes: [
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'onglet-structure',
				titre: 'L’éditeur de la carte',
				texte:
					'Deux onglets : « Sections et plats » pour la structure de la carte, « Informations » pour son titre, ses dates et son apparence.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-section',
				ouvrir: 'onglet-structure',
				cibleRepli: 'editeur-vide',
				titre: 'Une section',
				texte:
					'Une grande partie de la carte : Entrées, Plats, Desserts, Boissons… Vos clients les voient dans cet ordre.',
				texteRepli:
					'Votre carte est encore vide : un clic sur une suggestion (Entrées, Plats…) crée la section, ou « Ajouter une section » pour un autre nom.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-poignee-section',
				ouvrir: 'onglet-structure',
				titre: 'Glisser-déposer',
				texte:
					'Attrapez la poignée et glissez la section à sa place. Au clavier : Espace pour saisir, flèches pour déplacer, Espace pour déposer. C’est enregistré aussitôt.',
				sansCible: 'Dès qu’une section existe, sa poignée ⋮⋮ permet de la glisser à sa place.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-fleches',
				ouvrir: 'onglet-structure',
				titre: 'Monter, descendre',
				texte: 'Les flèches font la même chose, d’un cran à la fois : pratique sur téléphone.',
				sansCible: 'Chaque section a aussi des flèches pour monter ou descendre d’un cran.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-renommer',
				ouvrir: 'onglet-structure',
				titre: 'Renommer',
				texte: 'Cliquez sur un nom pour le modifier : Entrée valide, Échap annule.',
				sansCible: 'Le nom d’une section se modifie d’un clic dessus : Entrée valide, Échap annule.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-icone',
				ouvrir: 'onglet-structure',
				titre: 'L’icône',
				texte:
					'Une petite image pour la section, affichée à côté de son nom sur la carte. Cliquez pour en choisir une (PNG, JPG ou WEBP).',
				sansCible: 'Chaque section peut avoir une petite icône, affichée à côté de son nom sur la carte.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-sous-section',
				ouvrir: 'onglet-structure',
				titre: 'Les sous-sections',
				texte:
					'Pour découper une section : « Entrées froides », « Vins rouges »… Une sous-section se glisse d’une section à une autre.',
				sansCible:
					'Pas encore de sous-section : « Ajouter une sous-section », sous une section, en crée une (« Entrées froides », « Vins rouges »…).',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-ajout-sous-section',
				ouvrir: 'onglet-structure',
				titre: 'Ajouter une sous-section',
				texte:
					'Après la visite, un clic ici ouvre un champ : tapez le nom, Entrée pour l’ajouter, Échap pour renoncer. Rien n’est créé tant que vous ne validez pas.',
				sansCible: 'Sous chaque section, « Ajouter une sous-section » ouvre un champ pour la nommer.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-menu-ajout',
				ouvrir: 'onglet-structure',
				titre: 'Ajouter à un endroit précis',
				texte: 'Le « + » d’une ligne ajoute un élément juste au-dessus ou juste en dessous.',
				sansCible: 'Le « + » de chaque ligne ajoute un élément juste au-dessus ou en dessous.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-ajout-section',
				ouvrir: 'onglet-structure',
				titre: 'Ajouter une section',
				texte: 'En bas de la liste : une nouvelle grande partie de la carte.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-entete',
				ouvrir: 'onglet-structure',
				titre: 'Enregistré tout seul',
				texte:
					'Chaque changement part tout de suite : « Enregistré » le confirme ici. « Tout replier » resserre une longue carte.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-supprimer',
				ouvrir: 'onglet-structure',
				titre: 'Supprimer',
				texte:
					'La corbeille demande toujours confirmation. Supprimer une section ne supprime aucun plat : ses sous-sections deviennent des sections.',
				sansCible: 'La corbeille d’une ligne supprime l’élément, toujours après confirmation.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'onglet-informations',
				titre: 'Les informations',
				texte: 'Titre, description, dates, images et couleur se modifient ici, comme à la création.',
				aFaire: 'Cliquez sur l’onglet « Informations ».',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-supprimer',
				titre: 'Supprimer la carte',
				texte:
					'En dernier recours : ses catégories et ses plats sont gardés, mais la carte ne revient pas. Pour la cacher sans rien perdre, mettez-la hors ligne.',
			},
		],
	},
	{
		id: 'plats',
		titre: 'Ajouter et ranger des plats',
		resume: 'Créer un plat, le ranger dans la carte, compléter sa fiche.',
		icone: 'fi-rr-room-service',
		etapes: [
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-plat',
				ouvrir: 'onglet-structure',
				titre: 'Un plat dans la carte',
				texte: 'Son nom, son prix et son interrupteur. Un clic sur le nom le renomme.',
				sansCible: 'Pas encore de plat dans cette carte : « Ajouter un plat », sous une section, en crée un.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-poignee-plat',
				ouvrir: 'onglet-structure',
				titre: 'Ranger un plat',
				texte: 'Glissez-le par sa poignée : plus haut, plus bas, ou dans une autre section ou sous-section.',
				sansCible: 'Chaque plat a une poignée ⋮⋮ pour le glisser ailleurs dans la carte.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-ajout-plat',
				ouvrir: 'onglet-structure',
				titre: 'Ajout rapide',
				texte:
					'Un nom et un prix suffisent pour créer un plat à cet endroit. Le reste (description, photo, allergènes) se complète dans sa fiche.',
				sansCible: 'Sous chaque section, « Ajouter un plat » crée un plat avec juste son nom et son prix.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-non-ranges',
				ouvrir: 'onglet-structure',
				titre: 'Plats non rangés',
				texte:
					'Les plats sans section n’apparaissent pas sur la carte de vos clients. Glissez-les dans une section pour les afficher.',
				sansCible:
					'Un plat qui n’a plus de section (sous-section supprimée…) attend en bas, dans « Plats non rangés », jusqu’à ce que vous le rangiez.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-fiches',
				titre: 'Les fiches des plats',
				texte: 'Pour tout ce qui ne tient pas sur une ligne : la fiche complète de chaque plat.',
				aFaire: 'Cliquez sur « Fiches des plats ».',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiches-ajouter',
				titre: 'Ajouter un plat',
				texte:
					'Ouvre une fiche vide. Nom, description, prix et catégorie sont demandés : la catégorie est la section où le plat apparaît.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat',
				titre: 'Une fiche',
				texte: 'Les plats sont regroupés par section, dans l’ordre de la carte.',
				sansCible: 'Les plats de la carte s’afficheront ici, regroupés par section.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Modifier la fiche',
				texte:
					'Le crayon ouvre la fiche : texte, prix, section, type, photo, ingrédients, allergènes, régimes. « Enregistrer & fermer » valide, « Annuler & fermer » abandonne.',
				sansCible: 'Le crayon d’un plat ouvre sa fiche complète, à enregistrer avec « Enregistrer & fermer ».',
			},
			{
				page: '/admin/plats',
				cible: 'plats-recherche',
				titre: 'Tous vos plats',
				texte: '« Mes plats » réunit les plats de toutes vos cartes : cherchez-en un par son nom.',
			},
			{
				page: '/admin/plats',
				cible: 'plats-actions',
				titre: 'Modifier ou supprimer',
				texte:
					'Dans la colonne « Actions » de chaque ligne : le crayon ouvre la fiche du plat, la corbeille le supprime (après confirmation). Un clic sur un en-tête trie le tableau.',
				sansCible: 'Vos plats s’afficheront ici. Sur chaque ligne, le crayon ouvre la fiche, la corbeille supprime.',
			},
		],
	},
	{
		id: 'interrupteurs',
		titre: 'En ligne, hors ligne',
		resume: 'Montrer ou cacher une carte, un plat ou un ingrédient, sans rien effacer.',
		icone: 'fi-rr-toggle-on',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-interrupteur',
				titre: 'Une carte en ligne',
				texte:
					'« activé » : vos clients voient la carte. « désactivé » : elle disparaît de votre page, sans rien perdre. Le changement est immédiat.',
				sansCible:
					'Chaque carte de la liste a son interrupteur : activée, vos clients la voient ; désactivée, elle est cachée.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-interrupteur',
				titre: 'Le même, dans l’éditeur',
				texte: 'C’est le même interrupteur que dans la liste : basculez l’un, l’autre suit.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-plat-interrupteur',
				ouvrir: 'onglet-structure',
				titre: 'Un plat épuisé',
				texte:
					'Plat épuisé ou hors saison ? Désactivez-le : il quitte la carte de vos clients et revient d’un clic, fiche intacte.',
				sansCible: 'Chaque plat a aussi son interrupteur : désactivé, il quitte la carte sans être effacé.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-interrupteur',
				titre: 'Partout le même état',
				texte: 'L’interrupteur d’un plat est le même ici, dans l’éditeur et dans sa fiche : un seul geste suffit.',
				sansCible: 'L’interrupteur d’un plat est le même partout : éditeur, liste des fiches et fiche.',
			},
			{
				page: '/admin/ingredients',
				cible: 'ingredients-actions',
				titre: 'Un ingrédient en rupture',
				texte:
					'Le crayon de l’ingrédient ouvre sa fiche : basculez « Activé » sur non, puis « Modifier ». Tous les plats qui le contiennent quittent la carte d’un coup, et reviennent quand vous le réactivez.',
				sansCible:
					'Vos ingrédients s’afficheront ici. Le crayon d’un ingrédient ouvre sa fiche, où « Activé » le met en rupture.',
			},
		],
	},
	{
		id: 'images',
		titre: 'Les images',
		resume: 'Photo des plats, icônes des sections, images de la carte et logo.',
		icone: 'fi-rr-picture',
		etapes: [
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'La photo d’un plat',
				texte:
					'Dans la fiche du plat (crayon), cliquez ou glissez une photo PNG, JPG ou WEBP, même prise au téléphone. Vos clients la voient en ouvrant le plat.',
				sansCible: 'La photo d’un plat se met dans sa fiche (le crayon) : PNG, JPG ou WEBP, même prise au téléphone.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-icone',
				ouvrir: 'onglet-structure',
				titre: 'L’icône d’une section',
				texte:
					'Un clic sur ce carré pour choisir l’icône de la section ; une image simple, sur fond transparent, rend le mieux.',
				sansCible: 'Chaque section peut avoir une petite icône, à choisir d’un clic dans l’éditeur.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-image',
				ouvrir: 'onglet-informations',
				titre: 'L’image de la carte',
				texte:
					'Elle illustre la carte. La croix d’une image la retire ; « Enregistrer les changements » garde le tout.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-fonds',
				ouvrir: 'onglet-informations',
				titre: 'Les images de fond',
				texte: 'Elles défilent derrière la carte. Ajoutez-en plusieurs : des photos de la salle, de la terrasse…',
			},
			{
				page: '/admin/profil',
				cible: 'profil-logo',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'Le logo',
				texte:
					'Dans l’onglet « Mon restaurant » du profil : il apparaît en haut de l’admin et sur l’accueil de votre carte.',
				sansCible: 'Le logo se règle dans l’onglet « Mon restaurant » du profil.',
			},
			{
				page: '/admin/profil',
				titre: 'De bonnes photos',
				texte:
					'Nettes, à la lumière du jour, cadrées sur l’assiette. Les photos lourdes sont réduites avant l’envoi : inutile de les retoucher.',
			},
		],
	},
	{
		id: 'categories',
		titre: 'Les catégories',
		resume: 'Les sections de toutes vos cartes, en tableau.',
		icone: 'fi-rr-folder-tree',
		etapes: [
			{
				page: '/admin/categories',
				cible: 'categories-entete',
				titre: 'Mes catégories',
				texte: 'Les sections et sous-sections de toutes vos cartes, réunies dans un seul tableau.',
			},
			{
				page: '/admin/categories',
				cible: 'categories-niveau',
				titre: 'Le tableau',
				texte:
					'La colonne « Niveau » dit si c’est une section ou une sous-section. « Ordre » fixe sa place dans la carte, « Plats » compte ses plats.',
				sansCible:
					'Vos sections s’afficheront ici : « Niveau » (section ou sous-section), « Ordre » (sa place) et « Plats » (combien elle en contient).',
			},
			{
				page: '/admin/categories',
				cible: 'categories-ajout',
				titre: 'Ajouter une catégorie',
				texte:
					'Le formulaire demande le nom, l’ordre, la profondeur (0 : section, 1 : sous-section), la carte (ou la section parente pour une sous-section) et ses plats.',
			},
			{
				page: '/admin/categories',
				titre: 'Le plus simple',
				texte:
					'Pour organiser une carte, préférez son éditeur (Mes menus, « Sections et réglages ») : glisser-déposer et ajout en place. Le tableau sert à retrouver et vérifier.',
			},
		],
	},
	{
		id: 'ingredients',
		titre: 'Ingrédients et allergènes',
		resume: 'Vos ingrédients, leurs ruptures, les allergènes et régimes des plats.',
		icone: 'fi-rr-wheat',
		etapes: [
			{
				page: '/admin/ingredients',
				cible: 'ingredients-entete',
				titre: 'Mes ingrédients',
				texte: 'La liste de vos ingrédients, partagée par tous vos plats : créé une fois, choisi dans chaque fiche.',
			},
			{
				page: '/admin/ingredients',
				cible: 'ingredients-ajout',
				titre: 'Ajouter un ingrédient',
				texte:
					'Un nom et, pour un produit de saison, une période : en dehors, il est indisponible et ses plats sont cachés.',
			},
			{
				page: '/admin/ingredients',
				cible: 'ingredients-active',
				titre: 'Activé ou non',
				texte:
					'La colonne « Activé » : « Non » cache sur la carte tous les plats qui contiennent l’ingrédient. Pour changer, crayon de la ligne, interrupteur « Activé », puis « Modifier ».',
				sansCible:
					'Pour chaque ingrédient, la colonne « Activé » dit s’il est disponible ; le crayon de la ligne le change.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Les ingrédients d’un plat',
				texte:
					'Dans la fiche d’un plat (crayon), choisissez ses ingrédients dans votre liste : vos clients les lisent sous le plat.',
				sansCible: 'Dans la fiche d’un plat (crayon), choisissez ses ingrédients dans votre liste.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Allergènes et régimes',
				texte:
					'Dans la même fiche : « Modifier les allergènes » coche les 14 allergènes à déclarer, et les pastilles végan, végétarien, pescétarien indiquent les régimes. Vos clients filtrent la carte avec.',
				sansCible:
					'Dans la fiche d’un plat : « Modifier les allergènes » pour les 14 allergènes à déclarer, et les pastilles des régimes (végan, végétarien, pescétarien).',
			},
		],
	},
	{
		id: 'partager',
		titre: 'Partager sa carte et le QR code',
		resume: 'Voir la carte comme vos clients, imprimer son QR code, la faire connaître.',
		icone: 'fi-rr-share',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-publique',
				titre: 'Votre carte en ligne',
				texte:
					'Ouvre votre carte comme la voient vos clients, dans un nouvel onglet. Son adresse est celle à partager : site, réseaux, ou QR code imprimé sur vos tables.',
				sansCible: 'Le lien « Voir la carte publique » apparaît ici dès que votre restaurant a son adresse.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-qr',
				titre: 'Le QR code',
				texte:
					'Il ouvre votre carte d’un coup de téléphone. Téléchargez-le en PNG pour l’imprimer (chevalets, vitrine, addition), ou en SVG pour un graphiste. Il reste valable quand vos cartes changent : elles se mettent à jour derrière.',
				sansCible: 'Le bouton « QR code » apparaît ici dès que votre restaurant a son adresse.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-interrupteur',
				titre: 'Ce que voient vos clients',
				texte:
					'Seulement les cartes et les plats activés, et dans leurs dates. Vérifiez d’un coup d’œil avant de partager.',
				sansCible: 'Vos clients ne voient que les cartes et les plats activés, dans leurs dates.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-liste-publique',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'Être trouvé',
				texte:
					'Cochez « Faire apparaître mon restaurant dans la liste publique » et enregistrez : il figure alors sur l’accueil de app.formenu.fr.',
				sansCible: 'La liste publique se règle dans l’onglet « Mon restaurant » du profil.',
			},
			{
				page: '/admin/profil',
				titre: 'Vous êtes prêt',
				texte:
					'Carte créée, plats rangés, en ligne : votre restaurant est sur ForMenu. Le tutoriel reste dans le menu, pour revoir un chapitre au besoin.',
				siPasDeCarte: {
					titre: 'Il reste votre première carte',
					texte:
						'Vous savez où tout se trouve ; il manque une carte à vos clients. Créez-la, ajoutez-y sections et plats, puis mettez-la en ligne : les chapitres sautés vous attendent ensuite dans « Tutoriel ».',
				},
			},
		],
	},
]
