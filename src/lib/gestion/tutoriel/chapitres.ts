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
		resume: 'Où trouver chaque chose.',
		icone: 'fi-rr-compass-alt',
		etapes: [
			{
				page: '/admin',
				titre: 'Bienvenue',
				texte: 'Quelques bulles pour trouver chaque chose. Rien n’est modifié à votre place.',
			},
			{
				page: '/admin',
				cible: 'nav-liens',
				cibleRepli: 'bouton-menu',
				titre: 'Le menu',
				texte: 'Vos cartes, catégories, ingrédients et plats : tout part d’ici.',
				texteRepli: 'Sur téléphone, tous les liens de l’admin sont dans ce menu.',
			},
			{
				page: '/admin',
				cible: 'nav-profil',
				cibleRepli: 'bouton-menu',
				titre: 'Votre profil',
				texte: 'Compte, mot de passe, logo du restaurant, et déconnexion.',
				texteRepli: 'Profil et déconnexion sont en bas de ce menu.',
			},
			{
				page: '/admin',
				cible: 'nav-tutoriel',
				cibleRepli: 'bouton-menu',
				titre: 'Ce tutoriel',
				texte: 'Relancez n’importe quel chapitre d’ici, quand vous voulez.',
				texteRepli: 'Le tutoriel reste dans ce menu, chapitre par chapitre.',
			},
		],
	},
	{
		id: 'restaurant',
		titre: 'Mon restaurant et le logo',
		resume: 'Coordonnées, logo, liste publique.',
		icone: 'fi-rr-store-alt',
		etapes: [
			{
				page: '/admin/profil',
				cible: 'profil-general',
				ouvrir: 'profil-onglet-general',
				titre: 'Vos coordonnées',
				texte: 'Pour vous joindre, jamais montrées aux clients. Rien ne change sans « Enregistrer ».',
			},
			{
				page: '/admin/profil',
				cible: 'profil-onglet-restaurant',
				titre: 'Mon restaurant',
				texte: 'Le logo et la visibilité publique du restaurant.',
				aFaire: 'Cliquez sur l’onglet « Mon restaurant ».',
				sansCible: 'Votre compte n’est rattaché à aucun restaurant : écrivez-nous.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-logo',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'Le logo',
				texte: 'Enregistré aussitôt, affiché dans l’admin et sur votre carte. Carré, idéalement.',
				sansCible: 'Le logo se règle dans l’onglet « Mon restaurant » du profil.',
			},
			{
				page: '/admin/profil',
				cible: 'profil-liste-publique',
				ouvrir: 'profil-onglet-restaurant',
				titre: 'La liste publique',
				texte: 'Cochez et enregistrez pour apparaître sur app.formenu.fr.',
				sansCible: 'La liste publique se règle dans l’onglet « Mon restaurant » du profil.',
			},
		],
	},
	{
		id: 'creer-carte',
		titre: 'Créer une carte',
		resume: 'Titre, dates, apparence.',
		icone: 'fi-rr-add-document',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-entete',
				titre: 'Mes cartes',
				texte: 'Midi, vins, fêtes… chaque carte a ses plats et s’active à part.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-nouvelle',
				titre: 'Nouvelle carte',
				texte: 'Un formulaire court : seul le titre est obligatoire.',
				aFaire: 'Cliquez sur « Nouvelle carte ».',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-titre',
				titre: 'Le titre',
				texte: 'Vos clients le voient en haut de la carte.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-dates',
				titre: 'Les dates',
				texte: 'Facultatives : la carte n’apparaît qu’entre ces dates.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-image',
				titre: 'L’apparence',
				texte: 'Image, fonds et couleur, modifiables plus tard.',
			},
			{
				page: '/admin/cartes/nouvelle',
				cible: 'carte-enregistrer',
				titre: 'Créer la carte',
				texte: 'Rien n’est créé avant ce clic. L’éditeur s’ouvre ensuite.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-sections',
				titre: 'Sections et réglages',
				texte: 'Ouvre l’éditeur de la carte : sections, plats, ordre.',
				sansCible: 'L’éditeur de chaque carte s’ouvrira d’ici, dès que vous en aurez créé une.',
			},
		],
	},
	{
		id: 'sections',
		titre: 'Sections et sous-sections',
		resume: 'Organiser une carte par glisser-déposer.',
		icone: 'fi-rr-list',
		etapes: [
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'onglet-structure',
				titre: 'L’éditeur',
				texte: 'Structure ici ; titre, dates et apparence dans « Informations ».',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-section',
				ouvrir: 'onglet-structure',
				cibleRepli: 'editeur-vide',
				titre: 'Une section',
				texte: 'Entrées, Plats, Desserts… dans l’ordre vu par vos clients.',
				texteRepli: 'Carte vide : cliquez une suggestion ou « Ajouter une section ».',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-poignee-section',
				ouvrir: 'onglet-structure',
				titre: 'Glisser-déposer',
				texte: 'Glissez la poignée ⋮⋮ ou utilisez les flèches. Enregistré aussitôt.',
				sansCible: 'Chaque section se range par sa poignée ⋮⋮ ou ses flèches.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-renommer',
				ouvrir: 'onglet-structure',
				titre: 'Renommer',
				texte: 'Cliquez sur un nom. Entrée valide, Échap annule.',
				sansCible: 'Un clic sur un nom le renomme. Entrée valide, Échap annule.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-sous-section',
				ouvrir: 'onglet-structure',
				titre: 'Sous-sections',
				texte: 'Découpent une section : « Entrées froides », « Vins rouges »…',
				sansCible: '« Ajouter une sous-section », sous une section, en crée une.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-menu-ajout',
				ouvrir: 'onglet-structure',
				titre: 'Ajouter',
				texte: 'Le « + » d’une ligne ajoute un élément au-dessus ou en dessous.',
				sansCible: 'Le « + » de chaque ligne ajoute un élément au-dessus ou en dessous.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-supprimer',
				ouvrir: 'onglet-structure',
				titre: 'Supprimer',
				texte: 'Toujours confirmé. Les plats de la section sont gardés.',
				sansCible: 'La corbeille d’une ligne supprime, toujours après confirmation.',
			},
		],
	},
	{
		id: 'plats',
		titre: 'Ajouter et ranger des plats',
		resume: 'Créer, ranger et compléter un plat.',
		icone: 'fi-rr-room-service',
		etapes: [
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-plat',
				ouvrir: 'onglet-structure',
				titre: 'Un plat',
				texte: 'Glissez-le par sa poignée ⋮⋮ vers une autre section.',
				sansCible: 'Pas encore de plat : « Ajouter un plat », sous une section.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-ajout-plat',
				ouvrir: 'onglet-structure',
				titre: 'Ajout rapide',
				texte: 'Un nom et un prix suffisent ; le reste va dans la fiche.',
				sansCible: 'Sous chaque section, « Ajouter un plat » demande juste un nom et un prix.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-non-ranges',
				ouvrir: 'onglet-structure',
				titre: 'Plats non rangés',
				texte: 'Invisibles pour vos clients : glissez-les dans une section.',
				sansCible: 'Un plat sans section attend en bas, invisible, jusqu’à ce que vous le rangiez.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-fiches',
				titre: 'Fiches des plats',
				texte: 'Description, photo, ingrédients, allergènes de chaque plat.',
				aFaire: 'Cliquez sur « Fiches des plats ».',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Modifier une fiche',
				texte: 'Le crayon ouvre la fiche ; « Enregistrer & fermer » valide.',
				sansCible: 'Le crayon d’un plat ouvre sa fiche complète.',
			},
			{
				page: '/admin/plats',
				cible: 'plats-actions',
				titre: 'Mes plats',
				texte: 'Les plats de toutes vos cartes : crayon pour modifier, corbeille pour supprimer.',
				sansCible: 'Les plats de toutes vos cartes s’afficheront ici.',
			},
		],
	},
	{
		id: 'interrupteurs',
		titre: 'En ligne, hors ligne',
		resume: 'Cacher sans rien effacer.',
		icone: 'fi-rr-toggle-on',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-interrupteur',
				titre: 'Carte en ligne',
				texte: 'Désactivée, la carte est cachée à vos clients, sans rien perdre.',
				sansCible: 'Chaque carte a son interrupteur : désactivée, elle est cachée.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-plat-interrupteur',
				ouvrir: 'onglet-structure',
				titre: 'Plat épuisé',
				texte: 'Désactivez-le : il quitte la carte et revient d’un clic.',
				sansCible: 'Chaque plat a son interrupteur : désactivé, il quitte la carte.',
			},
			{
				page: '/admin/ingredients',
				cible: 'ingredients-actions',
				titre: 'Ingrédient en rupture',
				texte: 'Crayon, puis « Activé » sur non : ses plats sont cachés.',
				sansCible: 'Le crayon d’un ingrédient permet de le mettre en rupture.',
			},
		],
	},
	{
		id: 'images',
		titre: 'Les images',
		resume: 'Photos des plats, icônes, images de la carte.',
		icone: 'fi-rr-picture',
		etapes: [
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Photo d’un plat',
				texte: 'Dans sa fiche (crayon). Une photo de téléphone suffit.',
				sansCible: 'La photo d’un plat se met dans sa fiche (crayon).',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'editeur-icone',
				ouvrir: 'onglet-structure',
				titre: 'Icône de section',
				texte: 'Cliquez sur le carré. Une image sur fond transparent rend le mieux.',
				sansCible: 'Chaque section peut avoir une icône, choisie dans l’éditeur.',
			},
			{
				page: '/admin/cartes/:carte/modifier',
				cible: 'carte-image',
				ouvrir: 'onglet-informations',
				titre: 'Image et fonds',
				texte: 'Illustrent la carte. La croix retire une image, puis enregistrez.',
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
				cible: 'categories-niveau',
				titre: 'Mes catégories',
				texte: 'Sections et sous-sections de toutes vos cartes, avec leur ordre.',
				sansCible: 'Les sections de toutes vos cartes s’afficheront ici.',
			},
			{
				page: '/admin/categories',
				cible: 'categories-ajout',
				titre: 'Ajouter',
				texte: 'Possible ici, mais l’éditeur de la carte est plus simple.',
			},
		],
	},
	{
		id: 'ingredients',
		titre: 'Ingrédients et allergènes',
		resume: 'Ingrédients, ruptures, allergènes, régimes.',
		icone: 'fi-rr-wheat',
		etapes: [
			{
				page: '/admin/ingredients',
				cible: 'ingredients-ajout',
				titre: 'Mes ingrédients',
				texte: 'Créés une fois, choisis dans chaque fiche. Période facultative pour la saison.',
			},
			{
				page: '/admin/ingredients',
				cible: 'ingredients-active',
				titre: 'Activé ou non',
				texte: 'Oui ou Non d’un coup d’œil, pour suivre ruptures et saisons.',
				sansCible: 'Un ingrédient désactivé cache tous les plats qui le contiennent.',
			},
			{
				page: '/admin/cartes/:carte',
				cible: 'fiche-plat-modifier',
				titre: 'Allergènes et régimes',
				texte: 'Dans la fiche : ingrédients, 14 allergènes, régimes. Vos clients filtrent avec.',
				sansCible: 'Ingrédients, allergènes et régimes se cochent dans la fiche du plat.',
			},
		],
	},
	{
		id: 'partager',
		titre: 'Partager sa carte et le QR code',
		resume: 'Voir sa carte, imprimer son QR code.',
		icone: 'fi-rr-share',
		etapes: [
			{
				page: '/admin/cartes',
				cible: 'cartes-publique',
				titre: 'Votre carte en ligne',
				texte: 'Ouvre la carte comme vos clients la voient. Partagez cette adresse.',
				sansCible: 'Le lien de votre carte publique apparaîtra ici.',
			},
			{
				page: '/admin/cartes',
				cible: 'cartes-qr',
				titre: 'Le QR code',
				texte: 'À imprimer pour vos tables (PNG) ou un graphiste (SVG). Toujours valable.',
				sansCible: 'Le bouton « QR code » apparaîtra ici.',
			},
			{
				page: '/admin/cartes',
				titre: 'Vous êtes prêt',
				texte: 'Votre restaurant est sur ForMenu. Le tutoriel reste dans le menu.',
				siPasDeCarte: {
					titre: 'Reste votre première carte',
					texte: 'Créez-la, ajoutez sections et plats, puis mettez-la en ligne.',
				},
			},
		],
	},
]
