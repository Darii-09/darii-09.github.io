/* ===== Événements aléatoires : TOUS LES TEXTES SONT ICI =====
   Pour ajouter un événement « texte seulement », copie un bloc de la famille « fun » et change :
   - id    : un mot unique, sans espace ni accent (ex. 'chuchote')
   - family: 'fun', 'lune' ou 'chaos'
   - title : le titre affiché sur la carte
   - rule  : la règle courte (affichée sur tous les téléphones)
   - icon  : une icône déjà présente dans l'app (ex. 'card-random')
   - present: 1 si les joueurs doivent se voir (jamais tiré dans une partie sans narrateur)
   Les champs « mech » branchent une mécanique spéciale déjà programmée : ne les invente pas.
*/
const EVENT_FAMILIES = [
  { id: 'fun', name: 'Fun pur' },
  { id: 'lune', name: 'Cartes Nouvelle Lune' },
  { id: 'chaos', name: 'Chaos léger' },
];

const EVENTS = [
  // ----- Fun pur -----
  { id: 'chanson', family: 'fun', icon: 'microphone', title: 'Procès en chanson', present: 1,
    rule: 'Aujourd’hui, l’accusé doit se défendre en chantant.' },
  { id: 'mime', family: 'fun', icon: 'drama-masks', title: 'Le mime', present: 1,
    rule: 'L’accusé se défend uniquement par gestes, sans un mot.' },
  { id: 'zoo', family: 'fun', icon: 'cow', title: 'Le zoo', mech: 'zoo',
    rule: 'Chaque joueur fait le cri de son animal avant de parler.' },
  { id: 'compliment', family: 'fun', icon: 'hearts', title: 'Le compliment',
    rule: 'Avant d’accuser quelqu’un, on doit lui faire un compliment sincère.' },
  { id: 'theatral', family: 'fun', icon: 'shouting', title: 'Vote théâtral',
    rule: 'Chaque vote s’annonce avec une phrase dramatique.' },

  // ----- Cartes officielles Nouvelle Lune -----
  { id: 'piece', family: 'lune', icon: 'coinflip', title: 'Pile ou face', mech: 'piece',
    rule: 'Après le verdict du vote, une pièce décide du sort du condamné : gracié ou exécuté.' },
  { id: 'pacte', family: 'lune', icon: 'devil-mask', title: 'Pacte avec le Diable', mech: 'pacte',
    rule: 'Après le verdict, le condamné peut pactiser avec le Diable pour survivre. S’il finit dans le camp perdant, il est exclu de la partie suivante.' },
  { id: 'somnambule', family: 'lune', icon: 'sleepy', title: 'Somnambulisme', mech: 'somna', lasting: true,
    rule: 'Jusqu’à la fin de la partie, chaque matin, on annonce le rôle que la Voyante a vu, sans dire à qui il appartient.' },

  // ----- Chaos léger -----
  { id: 'eclair', family: 'chaos', icon: 'lightning-trio', title: 'Vote éclair', mech: 'eclair',
    rule: '30 secondes pour réfléchir, puis « 3… 2… 1… Votez ! » : tout le monde vote en même temps, en 12 secondes.' },
  { id: 'fete', family: 'chaos', icon: 'party-popper', title: 'Fête au village', mech: 'fete',
    rule: 'Deux votes aujourd’hui, donc deux éliminations.' },
  { id: 'potion', family: 'chaos', icon: 'standing-potion', title: 'La potion perdue', mech: 'potion',
    rule: 'Un joueur trouve une potion. Avant le vote, il la boit ou la donne à quelqu’un, qui doit la boire. Une pièce décide : Vie, il ne peut pas être éliminé aujourd’hui ; Mort, il meurt sur-le-champ.' },
];

// Animaux du zoo (au moins autant que de joueurs : 24 au maximum)
const ZOO_ANIMALS = ['Chat', 'Vache', 'Coq', 'Chèvre', 'Âne', 'Cochon', 'Mouton', 'Canard', 'Chien', 'Hibou', 'Lion', 'Singe',
  'Éléphant', 'Corbeau', 'Grenouille', 'Cheval', 'Dindon', 'Serpent', 'Phoque', 'Ours', 'Poule', 'Oie', 'Souris', 'Dauphin', 'Mouette'];
// Leurs cris, dans le même ordre : l'appli les ajoute devant chaque message, dans une partie sans narrateur
const ZOO_CRIS = ['Miaou', 'Meuh', 'Cocorico', 'Bêêê', 'Hi-han', 'Groin groin', 'Bêêê', 'Coin coin', 'Ouaf', 'Hou hou', 'Grrraou', 'Ou ou ah ah',
  'Pouêêêt', 'Croâ', 'Coâ coâ', 'Hiiii', 'Glouglou', 'Ssssss', 'Ark ark', 'Grrrr', 'Cot cot', 'Honk', 'Hiii hiii', 'Clic clic', 'Kiaaa'];

// Textes des pièces (face A / face B)
const COIN_FACES = { vote: ['Gracié', 'Exécuté'], potion: ['Vie', 'Mort'] };

const EVENT = Object.fromEntries(EVENTS.map(e => [e.id, e]));
