/* ═════════ Les consignes ═════════
   Une par ligne. « # » se remplace par le pourcentage (« un chat fâché à # » → « Dessine un chat fâché à 60 % »).
   Pour deviner, le jeu lit la même phrase : « Un chat fâché à combien ? ».
   Deux niveaux : p (tout public) et a (entre amis, plus fou, jamais sexuel). Rien sur les ex, les couples,
   l'argent, le physique ou les vraies histoires du groupe. */
const L_ = t => t.trim().split('\n').map(x => x.trim()).filter(Boolean);
const CONSIGNES = {
  dessin: { p: L_(`
un chat fâché à #
un robot déguisé en humain, réussi à #
une maison hantée à #
un gâteau d’anniversaire raté à #
un dragon fatigué à #
un bonhomme de neige fondu à #
une voiture de course rapide à #
un poisson surpris à #
un cactus gentil à #
un château fort solide à #
un extraterrestre perdu à #
une licorne élégante à #
un pirate courageux à #
un hamster musclé à #
un arbre bizarre à #
un fantôme qui fait peur à #
un burger trop garni à #
un lit confortable à #
un volcan prêt à exploser à #
une chaise dangereuse à #
un chien fier de lui à #
un orage violent à #
un clown triste à #
une grenouille royale à #
un vélo pratique à #
une plante oubliée depuis longtemps, morte à #
un monstre mignon à #
un parapluie utile à #
un sandwich appétissant à #
un canard en colère à #
une île déserte vraiment déserte à #
un vampire en vacances, bronzé à #
un superhéros utile à #
une coiffure compliquée à #
un bateau qui coule à #
un éléphant discret à #
un ours endormi à #
une pizza équilibrée à #
un chapeau ridicule à #
un camping tranquille à #
un escargot pressé à #
une souris intelligente à #
un sapin trop décoré à #
un cheval de course motivé à #
un feu d’artifice réussi à #
une banane qui se prend au sérieux à #
un pont rassurant à #
un moustique énervant à #
un dinosaure amical à #
un café fort à #
une poule inquiète à #
un nuage méchant à #
un roi qui s’ennuie à #
un aspirateur vivant à #
un magicien doué à #
une patate héroïque à #
un sous-marin étanche à #
un réveil cruel à #
`), a: L_(`
un colocataire propre à #
un lendemain de fête difficile à #
un tatouage regretté à #
un étudiant prêt pour son examen à #
un frigo d’étudiant rempli à #
une soirée qui dégénère à #
quelqu’un qui fait semblant d’écouter, crédible à #
un karaoké catastrophique à #
un videur de boîte sympathique à #
un prof à bout de nerfs à #
un déménagement bien organisé à #
un DJ qui assure à #
un buffet dévalisé à #
un kebab de trois heures du matin, digne à #
une photo de permis de conduire ratée à #
un groupe WhatsApp en panique à #
un chat qui juge tes choix de vie à #
un vendeur louche à #
une réunion inutile à #
un barbecue sous contrôle à #
un lundi matin supportable à #
un costume d’Halloween fait en deux minutes, réussi à #
un voisin bruyant à #
un selfie de groupe réussi à #
un repas de micro-ondes raffiné à #
`) },
  texte: { p: L_(`
une excuse crédible à # pour un retard
une bonne nouvelle, bonne à #
un conseil utile à #
un slogan vendeur à # pour de l’eau tiède
un proverbe sage à #
une menace qui fait peur à #
un nom de super-héros impressionnant à #
un titre de film excitant à #
une invention utile à #
une raison valable à # de ne pas faire la vaisselle
un compliment sincère à #
une phrase de méchant de film, terrifiante à #
un nom de restaurant appétissant à #
un secret choquant à #
une dernière volonté raisonnable à #
une règle de vie stricte à #
une prédiction pour demain, probable à #
un cadeau d’anniversaire généreux à #
un métier dangereux à #
un super-pouvoir pratique à #
une phobie compréhensible à #
une recette appétissante à #
un nom de chien noble à #
une insulte polie à #
une chose bruyante à #
un record du monde impressionnant à #
une nouvelle loi juste à #
une carte postale de vacances réussies à #
une plainte au gérant, justifiée à #
un message d’extraterrestre rassurant à #
une activité du dimanche reposante à #
une question embarrassante à #
un bruit suspect à #
une devinette difficile à #
une promesse de politicien, tenable à #
`), a: L_(`
un compliment qui est en fait une insulte à #
un message vocal trop long, supportable à #
une excuse crédible à # pour annuler une soirée
une chose à ne pas dire à un prof, grave à #
un texto envoyé à la mauvaise personne, gênant à #
une première phrase bizarre à # dans un ascenseur
une raison de se faire sortir d’un magasin, honorable à #
une phrase que dirait un colocataire insupportable à #
un nom de groupe de discussion chaotique à #
un achat de trois heures du matin, utile à #
un talent inutile à # à montrer en soirée
une réponse d’examen, assumée à #
une critique d’hôtel méchante à #
un discours de mariage gênant à #
une phrase louche à # à dire à la douane
une découverte dégoûtante à # au fond du frigo
une raison de quitter un appel, polie à #
un défi idiot à #
un plan infaillible à # pour ne pas aller en cours
une menace passive-agressive à # laissée dans la cuisine
une théorie du complot convaincante à #
un mensonge sur un CV, risqué à #
`) },
  emoji: { p: L_(`
une fête réussie à #
des vacances ratées à #
un repas épicé à #
une journée d’école ennuyeuse à #
un film d’horreur effrayant à #
une météo agréable à #
un voyage en avion mouvementé à #
une histoire d’amitié touchante à #
un réveil difficile à #
une aventure en forêt dangereuse à #
un anniversaire surprenant à #
un match serré à #
une randonnée épuisante à #
un zoo calme à #
une journée à la plage parfaite à #
une cuisine en feu à #
un mariage chic à #
un rêve étrange à #
une chasse au trésor réussie à #
un hiver froid à #
une rencontre avec un ours, détendue à #
un pique-nique envahi par les fourmis à #
une visite chez le dentiste, douloureuse à #
un concert bruyant à #
`), a: L_(`
une soirée dont on se souvient à #
une session d’examens stressante à #
un trajet en bus bizarre à #
un lendemain de fête productif à #
une colocation harmonieuse à #
un repas de famille tendu à #
un entretien d’embauche raté à #
une panne de téléphone dramatique à #
un groupe de projet efficace à #
un régime de janvier tenu à #
un karaoké mémorable à #
une nuit blanche regrettée à #
`) },
  imite: { p: L_(`
un pirate qui commande au service à l’auto, réussi à #
un vampire qui vend de l’assurance, convaincant à #
un cow-boy qui a perdu son cheval, crédible à #
un robot qui apprend à rire, humain à #
un commentateur sportif qui décrit quelqu’un qui dort, excité à #
une sorcière qui fait une critique de restaurant, méchante à #
un GPS qui en a marre, patient à #
un chevalier au téléphone avec sa mère, courageux à #
un fantôme débutant, effrayant à #
un prof de yoga en retard, zen à #
un extraterrestre qui découvre le fromage, ému à #
un pilote d’avion qui annonce des turbulences, rassurant à #
un chat qui demande à manger, digne à #
un roi qui cherche ses clés, royal à #
une bande-annonce de film sur une patate, épique à #
un détective qui enquête sur un yaourt volé, sérieux à #
un bébé qui donne un cours de maths, savant à #
un méchant de film qui fait la vaisselle, terrifiant à #
un vendeur de tapis en panique, convaincant à #
un présentateur météo qui a froid, professionnel à #
`), a: L_(`
un DJ qui anime un enterrement de poisson rouge, respectueux à #
un colocataire qui n’a pas fini les chips, honnête à #
un serveur qui a renversé la soupe, désolé à #
un influenceur qui vend du gravier, sincère à #
un prof qui lit les pires copies, calme à #
un livreur poursuivi par une oie, professionnel à #
un agent de sécurité devant un bac à sable, autoritaire à #
un ami qui a dit « j’arrive » il y a une heure, crédible à #
`) },
  emotion: { p: L_(`
« Il reste du lait dans le frigo », jaloux à #
« Le bus est encore en retard », heureux à #
« J’ai trouvé une chaussette », ému à #
« Qui a laissé la lumière allumée ? », en colère à #
« C’est vraiment gentil, merci », sincère à #
« Il y a du brocoli ce soir », terrifié à #
« Je vais juste vérifier un truc », louche à #
« On est mardi », surpris à #
« J’adore ta plante », jaloux à #
« Le micro-ondes a sonné », dramatique à #
« Tu as vu mes clés ? », paniqué à #
« Bon appétit », menaçant à #
« J’ai gagné au Monopoly », modeste à #
« Il pleut », amoureux à #
« Je suis arrivé en premier », fier à #
« Le chat dort sur le clavier », épuisé à #
« Ferme la porte », mystérieux à #
« Deux croissants, s’il vous plaît », désespéré à #
`), a: L_(`
« Non mais ça va, je te jure », convaincant à #
« C’est la dernière fois que je vous invite », sérieux à #
« Je n’ai pas étudié », inquiet à #
« Qui a fini le gâteau ? », dangereux à #
« Je rentre tôt ce soir », crédible à #
« On devrait faire ça plus souvent », enthousiaste à #
`) },
  baratin: { p: L_(`
les volcans, en ayant l’air expert à #
pourquoi le ciel est bleu, en ayant l’air sûr de toi à #
la recette des crêpes, en ayant l’air chef étoilé à #
les règles d’un sport que tu inventes, clair à #
comment dresser une girafe, en ayant l’air expert à #
la vie secrète des pigeons, passionnant à #
comment marche Internet, en ayant l’air savant à #
pourquoi les chaussettes disparaissent, scientifique à #
le meilleur moyen de traverser un désert, rassurant à #
l’histoire de l’inventeur de la fourchette, crédible à #
comment parler aux dauphins, en ayant l’air expert à #
les dangers cachés des trampolines, alarmant à #
`), a: L_(`
comment survivre à une réunion, en ayant l’air expert à #
pourquoi tu n’as pas répondu au message, crédible à #
l’art de faire la sieste en cours, inspirant à #
comment vivre uniquement de céréales, optimiste à #
pourquoi il ne faut jamais faire confiance à une oie, sérieux à #
`) },
  // § = le prénom de la personne
  nous: { p: L_(`
survivrait à une attaque de zombies
ferait un bon pirate
pourrait gagner contre une oie très en colère
se perdrait dans un magasin de meubles
deviendrait ami avec un extraterrestre
réussirait à garder une plante en vie sur la Lune
gagnerait un concours de regard contre un hibou
ferait un bon roi des pingouins
tiendrait une journée entière sans parler
pourrait être un robot sans que personne le sache
réussirait à dresser un dragon
ferait paniquer un fantôme
survivrait à une semaine dans un jeu vidéo
pourrait vivre dans une cabane dans les arbres
gagnerait une course de caddies
serait utile sur un bateau qui coule
ferait un bon méchant de dessin animé
réussirait à faire rire un garde royal
aurait survécu avec les dinosaures
pourrait cacher un éléphant chez soi
ferait un bon capitaine de vaisseau spatial
gagnerait une bataille de boules de neige contre dix enfants
serait un bon détective privé
pourrait dormir debout dans un zoo
serait élu maire d’un village de moutons
saurait quoi faire avec une baguette magique
gagnerait un combat de sabres en mousse
réussirait à vendre du sable dans le désert
ferait un bon Père Noël
trouverait la sortie d’un labyrinthe sans tricher
serait choisi en premier pour un voyage dans le temps
résisterait à un marshmallow posé sur la table
`), a: L_(`
survivrait à une émission de téléréalité
pourrait diriger une secte de canards
ferait un bon agent secret en pyjama
gagnerait un débat contre une porte
oublierait son propre vaisseau spatial sur un parking
convaincrait un ours de faire du covoiturage
ferait un bon gourou du fromage
serait le premier à toucher le gros bouton rouge
tiendrait une heure dans un escape game rempli de clowns
ferait un discours émouvant à une poubelle
réussirait à cambrioler une boulangerie en étant très poli
serait banni d’un buffet à volonté
`) },
  // Manche finale : deux choses à mélanger
  mots: L_(`
un requin
un grille-pain
une girafe
une guitare
un cactus
un avion
une pieuvre
un parapluie
un château
un hamburger
une chaussure
un hibou
un camion
un sapin
une théière
un crocodile
un vélo
un fantôme
une baignoire
un robot
un escargot
une fusée
un canard
un canapé
une licorne
un marteau
un pingouin
un croissant
une montgolfière
un hérisson
un piano
un dinosaure
une banane
un phare
un homard
un lampadaire
un mouton
un aspirateur
une tortue
un trône
un ananas
un sous-marin
`),
};
const VERBE = { dessin: 'Dessine', texte: 'Écris', emoji: 'Raconte en émojis', imite: 'Imite', emotion: 'Dis', baratin: 'Explique' };
const maj1 = t => t.replace(/^(« )?(.)/, (_, g, c) => (g || '') + c.toUpperCase());
/* La consigne complète, avec le chiffre (pour l'auteur) ou sans (pour deviner) */
function phrase(it, nom, avec) {
  if (it.ty === 'nous') return `À quel point ${nom} ${it.ph} ?`;
  if (it.b) return avec ? `Dessine un mélange : ${it.p} % ${sansArticle(it.a)} et ${100 - it.p} % ${sansArticle(it.b)}` : `Plutôt ${sansArticle(it.a)} ou plutôt ${sansArticle(it.b)} ?`;
  return avec ? `${VERBE[it.g || it.ty]} ${it.ph.replace('#', it.p + ' %')}` : maj1(it.ph.replace('#', 'combien')) + ' ?';
}
const sansArticle = t => t.replace(/^(un|une) /, '');
