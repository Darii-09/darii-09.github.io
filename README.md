# La Table

Le menu de nos jeux entre amis : https://darii-09.github.io/

- **Infiltrés** : https://darii-09.github.io/infiltres/ (dépôt `infiltres`)
- **Loup-Garou**, avec ou sans narrateur : https://darii-09.github.io/loup-garou/ (dossier `loup-garou` de ce dépôt)
- **Pifomètre** : https://darii-09.github.io/pifometre/ (dossier `pifometre` de ce dépôt)

Pour ajouter un jeu au menu, on ajoute une `<li>` dans la liste `.jeux` de `index.html`. La case « J'ai un code » reconnaît le jeu au nombre de lettres : 4 pour Infiltrés, 5 pour le Loup-Garou, 6 pour Pifomètre.

## Loup-Garou

Avec un narrateur, son appareil fait tourner la partie, les joueurs ont leur carte et votent sur leur téléphone. Sans narrateur, tout se joue à distance : le téléphone de l'hôte, qui joue aussi, mène la partie (`sources/meneur.js`), et chaque joueur a ses actions (`sources/jouer.js`) et ses discussions (`sources/discussion.js`). `config.js` contient la configuration web Firebase, publique par nature : ce sont les règles de `loup-garou/sources/regles-firebase.json` (elles couvrent aussi Infiltrés et Pifomètre) qui protègent les parties.

`sources/gens.js` gère les photos, le retour d'un joueur sous le même prénom, les échanges de places, le changement d'hôte et les rôles proposés. `sources/morts.js` et `sources/minijeux.js` contiennent les mini-jeux des morts et leurs récompenses (barre, essais et liste en haut de `morts.js`).

Pour modifier le jeu : `cd loup-garou/sources && npm install && npm run build`.

Icônes : [game-icons.net](https://game-icons.net) (Lorc, Delapouite et contributeurs), licence CC BY 3.0.

## Pifomètre

Chacun reçoit une consigne et un pourcentage secret, puis les autres devinent son chiffre. Le téléphone de l'hôte fait tourner la partie (`sources/moteur.js`) et ne publie jamais un chiffre avant le reveal. Les consignes sont dans `sources/consignes.js` : une par ligne, « # » se remplace par le pourcentage. Les dessins (`sources/dessin.js`) voyagent en traits et les voix (`sources/voix.js`) en son compressé ; tout est effacé quand l'hôte ferme la partie.

Dans Tavlo (`?tavlo`), `sources/tavlo.js` reçoit le prénom, le chef et les réglages : la partie s'ouvre et se rejoint toute seule, sans code.

Pour modifier le jeu : `cd pifometre/sources && npm install && npm run build`.
