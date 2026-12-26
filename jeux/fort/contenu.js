/*
 * Le Fort des Brumes : textes du jeu (énigmes de la Gargouille, mots de passe et leurs indices).
 * Facile à modifier : une énigme = {q, rep (la bonne), faux: [3 mauvaises]}.
 * Mots de passe : {mot, ok: [orthographes acceptées], indices: [10 mots, du plus flou au plus clair]}.
 */
var FORT_CONTENU = {
  enigmes: [
    { q: 'Je commence la nuit et je finis le matin. Qui suis-je ?', rep: 'La lettre N', faux: ['Le hibou', 'La lune', 'Un rêve'] },
    { q: 'Plus on m\'enlève de terre, plus je deviens grand. Qui suis-je ?', rep: 'Un trou', faux: ['Un arbre', 'Une montagne', 'Un puits de pétrole'] },
    { q: 'J\'ai des dents mais je ne mords jamais. Qui suis-je ?', rep: 'Un peigne', faux: ['Une fourchette', 'Un dentier', 'Une scie'] },
    { q: 'Je suis plein de trous, mais je retiens l\'eau. Qui suis-je ?', rep: 'Une éponge', faux: ['Une passoire', 'Un filet', 'Un gruyère'] },
    { q: 'Je monte et je descends, mais je ne bouge jamais. Qui suis-je ?', rep: 'Un escalier', faux: ['Un ascenseur', 'Un yo-yo', 'La marée'] },
    { q: 'Je cours sans jambes et j\'ai un lit où je ne dors jamais. Qui suis-je ?', rep: 'Une rivière', faux: ['Le vent', 'Un train', 'Une horloge'] },
    { q: 'Je suis à toi, mais les autres m\'utilisent bien plus que toi. Qui suis-je ?', rep: 'Ton prénom', faux: ['Ta brosse à dents', 'Ton téléphone', 'Ton ombre'] },
    { q: 'Je réponds dans toutes les langues sans en avoir appris aucune. Qui suis-je ?', rep: 'L\'écho', faux: ['Un perroquet', 'Un dictionnaire', 'Un traducteur'] },
    { q: 'J\'ai des aiguilles mais je ne couds jamais. Qui suis-je ?', rep: 'Une horloge', faux: ['Une couturière', 'Un hérisson', 'Une boussole'] },
    { q: 'Il suffit de dire mon nom pour me briser. Qui suis-je ?', rep: 'Le silence', faux: ['Un secret', 'Une promesse', 'Le verre'] },
    { q: 'J\'ai une tête et une queue, mais pas de corps. Qui suis-je ?', rep: 'Une pièce de monnaie', faux: ['Un serpent', 'Une comète', 'Un têtard'] },
    { q: 'Plus je travaille, plus je raccourcis. Qui suis-je ?', rep: 'Une bougie', faux: ['Un élastique', 'Une journée', 'Un marteau'] },
    { q: 'J\'ai des touches et des clés, mais je n\'ouvre aucune porte. Qui suis-je ?', rep: 'Un piano', faux: ['Un serrurier', 'Un coffre', 'Un trousseau'] },
    { q: 'Je suis toujours devant toi, mais tu ne me vois jamais. Qui suis-je ?', rep: 'L\'avenir', faux: ['Ton nez', 'Le vent', 'Ton ombre'] },
    { q: 'Je remplis toute une pièce sans prendre aucune place. Qui suis-je ?', rep: 'La lumière', faux: ['L\'air', 'Un tapis', 'Un parfum'] },
    { q: 'Plus je sèche, plus je suis mouillée. Qui suis-je ?', rep: 'Une serviette', faux: ['Une éponge', 'La pluie', 'Une flaque'] },
    { q: 'On me voit une fois dans une minute, deux fois dans un moment, jamais en cent ans. Qui suis-je ?', rep: 'La lettre M', faux: ['La seconde', 'Une étoile filante', 'Le chiffre 1'] },
    { q: 'Je fais le tour du monde en restant toujours dans mon coin. Qui suis-je ?', rep: 'Un timbre', faux: ['Une boussole', 'Un globe', 'Un pigeon'] },
    { q: 'Je suis l\'animal le plus heureux du fort, car ma femme est… Qui suis-je ?', rep: 'Le hibou (elle est chouette)', faux: ['Le chat (elle est chatte)', 'Le loup (elle est louve)', 'Le coq (elle est poule)'] },
    { q: 'Je n\'ai qu\'un œil, mais je ne vois rien du tout. Qui suis-je ?', rep: 'Une aiguille', faux: ['Un cyclope', 'Un pirate', 'Une serrure'] },
    { q: 'Je tombe sans jamais me faire mal. Qui suis-je ?', rep: 'La nuit', faux: ['Un chat', 'Une plume', 'Un parachutiste'] },
    { q: 'Plus il y en a, moins on voit. Qui suis-je ?', rep: 'Le brouillard', faux: ['Les lunettes', 'Les étoiles', 'Les bougies'] }
  ],
  motsDePasse: [
    { mot: 'LUNE', ok: ['lune', 'la lune'], indices: ['argent', 'loup', 'quartier', 'marée', 'miel', 'rêve', 'croissant', 'pleine', 'astronaute', 'nuit'] },
    { mot: 'FANTÔME', ok: ['fantome', 'fantomes', 'un fantome', 'le fantome'], indices: ['grenier', 'minuit', 'chaîne', 'château', 'transparent', 'drap blanc', 'hanté', 'bouh', 'esprit', 'revenant'] },
    { mot: 'MIROIR', ok: ['miroir', 'miroirs', 'glace'], indices: ['sept ans', 'salle de bain', 'sorcière', 'verre', 'vampire', 'Blanche-Neige', 'image', 'réflexion', 'reflet', 'se regarder'] },
    { mot: 'HORLOGE', ok: ['horloge', 'pendule', 'montre', 'l horloge'], indices: ['coucou', 'clocher', 'grand-père', 'tic-tac', 'minuit', 'heure', 'balancier', 'cadran', 'temps', 'aiguilles'] },
    { mot: 'NEIGE', ok: ['neige', 'la neige'], indices: ['silence', 'blanc', 'carotte', 'montagne', 'hiver', 'luge', 'boule', 'bonhomme', 'flocon', 'ski'] },
    { mot: 'SERPENT', ok: ['serpent', 'serpents', 'cobra', 'vipere'], indices: ['pomme', 'charmeur', 'mue', 'venin', 'jungle', 'sonnette', 'sifflement', 'écailles', 'python', 'ramper'] },
    { mot: 'VAMPIRE', ok: ['vampire', 'vampires', 'dracula'], indices: ['cape', 'Transylvanie', 'cercueil', 'chauve-souris', 'pâle', 'ail', 'nuit', 'canines', 'sang', 'mordre'] },
    { mot: 'PIRATE', ok: ['pirate', 'pirates', 'corsaire', 'flibustier'], indices: ['perroquet', 'jambe de bois', 'rhum', 'crochet', 'abordage', 'drapeau noir', 'cache-œil', 'trésor', 'bateau', 'capitaine'] },
    { mot: 'VOLCAN', ok: ['volcan', 'volcans'], indices: ['Islande', 'cendres', 'Vésuve', 'cratère', 'Pompéi', 'fumée', 'éruption', 'magma', 'lave', 'montagne de feu'] },
    { mot: 'ARAIGNÉE', ok: ['araignee', 'araignees', 'une araignee'], indices: ['grenier', 'peur', 'huit', 'veuve noire', 'Spider-Man', 'mouche', 'pattes', 'tisser', 'mygale', 'toile'] },
    { mot: 'COURONNE', ok: ['couronne', 'couronnes', 'diademe'], indices: ['galette', 'dents', 'or', 'Angleterre', 'fève', 'joyaux', 'princesse', 'tête', 'roi', 'reine'] },
    { mot: 'BALEINE', ok: ['baleine', 'baleines', 'cachalot'], indices: ['Pinocchio', 'Moby Dick', 'plancton', 'jet d\'eau', 'chant', 'géant', 'bleue', 'océan', 'mammifère', 'nageoire'] },
    { mot: 'CHEVALIER', ok: ['chevalier', 'chevaliers'], indices: ['table ronde', 'tournoi', 'écuyer', 'dragon', 'heaume', 'épée', 'armure', 'cheval', 'Moyen Âge', 'princesse'] },
    { mot: 'BOUSSOLE', ok: ['boussole', 'boussoles', 'compas'], indices: ['aimant', 'explorateur', 'perdu', 'aiguille', 'carte', 'randonnée', 'cadran', 'direction', 'est-ouest', 'nord'] }
  ]
};
