# Sources des anciennes applications, en attente de portage

`legacy/carte/` contient le code de l'ancienne carte publique (For-Hives/formenu, Next 14), tel qu'il était sur `main`
au commit `9bd9974`. Il n'est ni construit ni testé : il sert de matière au lot L4, qui le porte dans
`src/app/(carte)/` et `src/components/carte/` sur l'API locale de Payload (plus aucun appel HTTP à Strapi).

L'admin et la vitrine sont dans leurs dépôts d'origine (For-Hives/admin-formenu, For-Hives/formenu-front) ;
leurs références visuelles et la table de correspondance des URL sont dans `tests/visual/legacy/`.
