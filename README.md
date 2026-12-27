# La Table

Le menu de nos jeux entre amis : https://darii-09.github.io/

- **Infiltrés** : https://darii-09.github.io/infiltres/ (dépôt `infiltres`)
- **Loup-Garou**, avec un narrateur : https://darii-09.github.io/loup-garou/ (dossier `loup-garou` de ce dépôt)

Pour ajouter un jeu au menu, on ajoute une `<li>` dans la liste `.jeux` de `index.html`. La case « J'ai un code » reconnaît le jeu au nombre de lettres : 4 pour Infiltrés, 5 pour le Loup-Garou.

## Loup-Garou

L'appareil du narrateur fait tourner la partie, les joueurs ont leur carte et votent sur leur téléphone. `config.js` contient la configuration web Firebase, publique par nature : ce sont les règles de `loup-garou/sources/regles-firebase.json` (elles couvrent aussi Infiltrés) qui protègent les parties.

Pour modifier le jeu : `cd loup-garou/sources && npm install && npm run build`.

Icônes : [game-icons.net](https://game-icons.net) (Lorc, Delapouite et contributeurs), licence CC BY 3.0.
