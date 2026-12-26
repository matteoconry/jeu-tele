/*
 * Trois Manches : les cartes à faire deviner (facile à enrichir).
 * Une carte = 'Texte|petite aide' (l'aide est facultative, elle s'affiche en petit sous le mot, seulement pour celui qui fait deviner).
 * Rangées par famille : la famille donne l'emoji et le nom affichés sur la carte.
 */
var MANCHES_CARTES = {
  familles: {
    star:    { emoji: '⭐', nom: 'Célébrité' },
    perso:   { emoji: '🧙', nom: 'Personnage' },
    titre:   { emoji: '🎬', nom: 'Film, série, livre' },
    animal:  { emoji: '🐾', nom: 'Animal' },
    objet:   { emoji: '🧸', nom: 'Objet' },
    lieu:    { emoji: '📍', nom: 'Lieu' },
    metier:  { emoji: '👷', nom: 'Métier' },
    action:  { emoji: '🏃', nom: 'Action' },
    manger:  { emoji: '🍽️', nom: 'À manger' }
  },
  cartes: {
    star: [
      'Zinédine Zidane|footballeur', 'Kylian Mbappé|footballeur', 'Teddy Riner|judoka', 'Léon Marchand|nageur', 'Antoine Dupont|rugbyman',
      'Usain Bolt|sprinteur', 'Roger Federer|tennisman', 'Rafael Nadal|tennisman', 'Serena Williams|tenniswoman', 'Lionel Messi|footballeur',
      'Cristiano Ronaldo|footballeur', 'Tony Parker|basketteur', 'Michael Jordan|basketteur', 'Thomas Pesquet|astronaute',
      'Napoléon|empereur', 'Jeanne d\'Arc|héroïne', 'Louis XIV|le Roi-Soleil', 'Charles de Gaulle|général et président', 'Cléopâtre|reine d\'Égypte',
      'Jules César|empereur romain', 'Marie Curie|scientifique', 'Albert Einstein|scientifique', 'Léonard de Vinci|peintre et inventeur',
      'Pablo Picasso|peintre', 'Vincent van Gogh|peintre', 'Mozart|compositeur', 'Victor Hugo|écrivain', 'Molière|auteur de théâtre',
      'Jean de La Fontaine|fables', 'Charlie Chaplin|acteur muet', 'Louis de Funès|acteur', 'Jean-Paul Belmondo|acteur', 'Omar Sy|acteur',
      'Jean Dujardin|acteur', 'Gérard Depardieu|acteur', 'Christian Clavier|acteur', 'Dany Boon|acteur', 'Kev Adams|humoriste',
      'Jamel Debbouze|humoriste', 'Gad Elmaleh|humoriste', 'Florence Foresti|humoriste', 'Marion Cotillard|actrice', 'Audrey Tautou|actrice',
      'Brad Pitt|acteur', 'Leonardo DiCaprio|acteur', 'Tom Cruise|acteur', 'Johnny Depp|acteur', 'Arnold Schwarzenegger|acteur',
      'Johnny Hallyday|chanteur', 'Édith Piaf|chanteuse', 'Céline Dion|chanteuse', 'Michael Jackson|chanteur', 'Elvis Presley|chanteur',
      'Madonna|chanteuse', 'Beyoncé|chanteuse', 'Rihanna|chanteuse', 'Shakira|chanteuse', 'Taylor Swift|chanteuse', 'Stromae|chanteur',
      'Aya Nakamura|chanteuse', 'Angèle|chanteuse', 'Mylène Farmer|chanteuse', 'Jean-Jacques Goldman|chanteur', 'Renaud|chanteur',
      'Claude François|chanteur', 'Les Beatles|groupe', 'Freddie Mercury|chanteur de Queen', 'Mister V|youtubeur', 'Squeezie|youtubeur',
      'Cyril Hanouna|animateur télé', 'Nagui|animateur télé', 'Jean-Pierre Pernaut|présentateur du JT', 'Cyril Lignac|chef cuisinier',
      'Philippe Etchebest|chef cuisinier', 'Mère Teresa|religieuse', 'Gandhi|non-violence', 'Nelson Mandela|président sud-africain',
      'Barack Obama|président américain', 'Elon Musk|milliardaire', 'Walt Disney|créateur de dessins animés', 'Coco Chanel|couturière',
      'Christophe Colomb|navigateur', 'Neil Armstrong|premier sur la Lune', 'Gustave Eiffel|ingénieur', 'Louis Pasteur|vaccin',
      'Thomas Edison|ampoule', 'Marie-Antoinette|reine', 'Vercingétorix|chef gaulois', 'Charlemagne|empereur', 'Zlatan Ibrahimović|footballeur'
    ],
    perso: [
      'Harry Potter', 'Hermione', 'Dumbledore', 'Voldemort', 'Gandalf', 'Gollum', 'Dark Vador', 'Yoda', 'Spider-Man', 'Batman',
      'Superman', 'Wonder Woman', 'Hulk', 'Iron Man', 'Le Joker', 'Astérix', 'Obélix', 'Idéfix', 'Tintin', 'Milou', 'Le capitaine Haddock',
      'Lucky Luke', 'Les Schtroumpfs', 'Gargamel', 'Mickey', 'Minnie', 'Donald', 'Picsou', 'Dingo', 'Winnie l\'ourson', 'Bambi', 'Dumbo',
      'Simba', 'Le Roi lion', 'Blanche-Neige', 'Cendrillon', 'La Belle au bois dormant', 'Raiponce', 'La Petite Sirène', 'Aladdin',
      'Le génie de la lampe', 'Peter Pan', 'La fée Clochette', 'Le capitaine Crochet', 'Pinocchio', 'Shrek', 'L\'âne de Shrek', 'Le Chat botté',
      'Elsa', 'Olaf', 'Buzz l\'Éclair', 'Woody', 'Nemo', 'Dory', 'Ratatouille', 'Les Minions', 'Bob l\'éponge', 'Homer Simpson',
      'Bart Simpson', 'Pikachu', 'Sangoku', 'Naruto', 'Mario', 'Luigi', 'Sonic', 'Pac-Man', 'Zorro', 'Robin des bois', 'Le Petit Prince',
      'Le Petit Chaperon rouge', 'Le grand méchant loup', 'Les trois petits cochons', 'Le Père Noël', 'La petite souris', 'Le lapin de Pâques',
      'Dracula', 'Frankenstein', 'Une momie', 'Un zombie', 'Un vampire', 'Une sorcière', 'Un fantôme', 'Un pirate', 'Un chevalier',
      'Un dragon', 'Une licorne', 'Un extraterrestre', 'Un robot', 'Un ninja', 'Un cow-boy', 'Sherlock Holmes', 'James Bond', 'Indiana Jones',
      'Tarzan', 'King Kong', 'Godzilla', 'E.T.', 'Le Grinch', 'Mary Poppins', 'Willy Wonka', 'Jack Sparrow', 'Rocky', 'Terminator', 'Chewbacca',
      'Le Marsupilami', 'Titeuf', 'Gaston Lagaffe', 'Les Dalton', 'Casimir', 'Babar', 'Petit Ours Brun', 'T\'choupi', 'Peppa Pig', 'Oui-Oui'
    ],
    titre: [
      'Titanic', 'Les Visiteurs', 'Bienvenue chez les Ch\'tis', 'Intouchables', 'Le Dîner de cons', 'La Grande Vadrouille', 'Les Bronzés font du ski',
      'Le Fabuleux Destin d\'Amélie Poulain', 'Star Wars', 'Jurassic Park', 'Le Seigneur des anneaux', 'Retour vers le futur', 'Les Dents de la mer',
      'Avatar', 'Le Parrain', 'Matrix', 'Rocky', 'Ghostbusters', 'Kung Fu Panda', 'L\'Âge de glace', 'Toy Story', 'Le Livre de la jungle',
      'La Reine des neiges', 'Les 101 Dalmatiens', 'Mamma Mia', 'Grease', 'Les Choristes', 'Taxi', 'Fast and Furious', 'Mission impossible',
      'Pirates des Caraïbes', 'Les Tuche', 'Qu\'est-ce qu\'on a fait au Bon Dieu ?', 'Squid Game', 'Game of Thrones', 'Friends', 'Stranger Things',
      'Kaamelott', 'Plus belle la vie', 'Fort Boyard', 'Koh-Lanta', 'Qui veut gagner des millions ?', 'Les Misérables', 'Le Petit Prince',
      'Les Trois Mousquetaires', 'Le Tour du monde en 80 jours', 'Vingt mille lieues sous les mers', 'Le Petit Nicolas', 'Alice au pays des merveilles',
      'Les Aventures de Rabbi Jacob', 'Le Corniaud', 'La Guerre des boutons', 'Les Gendarmes de Saint-Tropez', 'OSS 117', 'Le Roi lion', 'Coco',
      'Les Indestructibles', 'Cars', 'Moi, moche et méchant', 'Madagascar', 'Hôtel Transylvanie', 'Le Grand Bleu', 'Harry Potter à l\'école des sorciers'
    ],
    animal: [
      'Girafe', 'Éléphant', 'Kangourou', 'Pingouin', 'Manchot', 'Crocodile', 'Serpent', 'Tortue', 'Escargot', 'Grenouille', 'Singe', 'Gorille',
      'Lion', 'Tigre', 'Panda', 'Koala', 'Ours polaire', 'Chameau', 'Dromadaire', 'Zèbre', 'Hippopotame', 'Rhinocéros', 'Requin', 'Baleine',
      'Dauphin', 'Pieuvre', 'Méduse', 'Crabe', 'Homard', 'Hérisson', 'Écureuil', 'Castor', 'Taupe', 'Chauve-souris', 'Hibou', 'Perroquet',
      'Paon', 'Flamant rose', 'Autruche', 'Poule', 'Coq', 'Dindon', 'Canard', 'Cochon', 'Vache', 'Mouton', 'Chèvre', 'Âne', 'Cheval',
      'Lapin', 'Hamster', 'Chat', 'Chien', 'Moustique', 'Abeille', 'Papillon', 'Araignée', 'Fourmi', 'Coccinelle', 'Sauterelle', 'Lama',
      'Paresseux', 'Caméléon', 'Mouffette', 'Phoque', 'Morse', 'Loup', 'Renard', 'Cerf', 'Sanglier', 'Dinosaure', 'Mammouth'
    ],
    objet: [
      'Parapluie', 'Brosse à dents', 'Sèche-cheveux', 'Aspirateur', 'Machine à laver', 'Grille-pain', 'Micro-ondes', 'Réfrigérateur', 'Télécommande',
      'Téléphone', 'Ordinateur', 'Appareil photo', 'Lunettes', 'Montre', 'Réveil', 'Ciseaux', 'Agrafeuse', 'Marteau', 'Tournevis', 'Perceuse',
      'Échelle', 'Brouette', 'Arrosoir', 'Tondeuse', 'Bougie', 'Ampoule', 'Lampe de poche', 'Boussole', 'Sac à dos', 'Valise', 'Clé', 'Cadenas',
      'Trompette', 'Guitare', 'Piano', 'Batterie', 'Violon', 'Accordéon', 'Harmonica', 'Ballon', 'Trottinette', 'Vélo', 'Skateboard', 'Patins à roulettes',
      'Cerf-volant', 'Yo-yo', 'Toupie', 'Raquette', 'Haltères', 'Masque de plongée', 'Palmes', 'Parachute', 'Montgolfière', 'Hélicoptère', 'Fusée',
      'Sous-marin', 'Tracteur', 'Ambulance', 'Camion de pompiers', 'Train', 'Avion', 'Bateau', 'Bouée', 'Couronne', 'Baguette magique', 'Balai',
      'Chaussette', 'Cravate', 'Écharpe', 'Bonnet', 'Talons hauts', 'Pyjama', 'Peigne', 'Rouge à lèvres', 'Miroir', 'Oreiller', 'Hamac', 'Canapé',
      'Baignoire', 'Pommeau de douche', 'Poubelle', 'Ventilateur', 'Radiateur', 'Boule à neige', 'Sapin de Noël', 'Bonhomme de neige', 'Feu d\'artifice'
    ],
    lieu: [
      'La tour Eiffel', 'L\'Arc de triomphe', 'Le Mont-Saint-Michel', 'Le château de Versailles', 'Notre-Dame de Paris', 'Le Louvre', 'Disneyland',
      'Les pyramides d\'Égypte', 'La statue de la Liberté', 'La Grande Muraille de Chine', 'Le Colisée', 'La tour de Pise', 'Big Ben', 'Le Sahara',
      'L\'Everest', 'Le pôle Nord', 'La Lune', 'L\'Amazonie', 'Venise', 'New York', 'Las Vegas', 'Hollywood', 'Marseille', 'La Bretagne', 'La Corse',
      'Une boulangerie', 'Un supermarché', 'Une piscine', 'Un cinéma', 'Un zoo', 'Un cirque', 'Un hôpital', 'Une école', 'Une bibliothèque', 'Un aéroport',
      'Une gare', 'Un camping', 'Une station de ski', 'Une ferme', 'Un château fort', 'Une grotte', 'Un volcan', 'Une île déserte', 'Un igloo',
      'Un phare', 'Une prison', 'Un musée', 'Un stade de foot', 'Un parc d\'attractions', 'Une fête foraine', 'Un ascenseur', 'Un embouteillage'
    ],
    metier: [
      'Pompier', 'Policier', 'Médecin', 'Dentiste', 'Infirmière', 'Vétérinaire', 'Boulanger', 'Boucher', 'Coiffeur', 'Facteur', 'Plombier', 'Électricien',
      'Maçon', 'Jardinier', 'Agriculteur', 'Pilote d\'avion', 'Hôtesse de l\'air', 'Chauffeur de taxi', 'Serveur', 'Cuisinier', 'Professeur', 'Maîtresse d\'école',
      'Magicien', 'Clown', 'Jongleur', 'Dompteur', 'Astronaute', 'Plongeur', 'Photographe', 'Journaliste', 'Présentateur météo', 'Chanteur d\'opéra',
      'Chef d\'orchestre', 'Danseuse étoile', 'Peintre', 'Sculpteur', 'Détective', 'Juge', 'Avocat', 'Arbitre', 'Maître-nageur', 'Moniteur de ski',
      'Garagiste', 'Caissière', 'Bûcheron', 'Pêcheur', 'Apiculteur', 'Archéologue', 'Mannequin', 'Youtubeur'
    ],
    action: [
      'Faire du vélo', 'Nager', 'Plonger', 'Skier', 'Faire du surf', 'Jouer au tennis', 'Jouer au bowling', 'Faire du yoga', 'Faire de la boxe', 'Escalader',
      'Danser le rock', 'Faire la vaisselle', 'Repasser', 'Passer l\'aspirateur', 'Se brosser les dents', 'Se raser', 'Se maquiller', 'Prendre une douche',
      'Éternuer', 'Bâiller', 'Ronfler', 'Avoir le hoquet', 'Se moucher', 'Faire un selfie', 'Faire un bonhomme de neige', 'Faire une bataille de boules de neige',
      'Ouvrir un cadeau', 'Souffler les bougies', 'Faire la queue', 'Changer une couche', 'Traire une vache', 'Monter à cheval', 'Pêcher', 'Planter un clou',
      'Gonfler un ballon', 'Faire du karaoké', 'Jouer aux échecs', 'Faire un puzzle', 'Promener le chien', 'Rater le bus', 'Glisser sur une peau de banane',
      'Chercher ses clés', 'Marcher sur un Lego', 'Faire une crêpe', 'Monter une tente', 'Jongler', 'Faire du trampoline', 'Tricoter'
    ],
    manger: [
      'Pizza', 'Hamburger', 'Frites', 'Croissant', 'Baguette', 'Crêpe', 'Raclette', 'Fondue', 'Choucroute', 'Couscous', 'Sushi', 'Spaghetti',
      'Lasagnes', 'Hot-dog', 'Kebab', 'Croque-monsieur', 'Quiche lorraine', 'Ratatouille', 'Pot-au-feu', 'Escargots', 'Huîtres', 'Foie gras',
      'Bûche de Noël', 'Galette des rois', 'Tarte aux pommes', 'Éclair au chocolat', 'Macaron', 'Barbe à papa', 'Pop-corn', 'Glace', 'Chewing-gum',
      'Banane', 'Ananas', 'Pastèque', 'Citron', 'Fraise', 'Noix de coco', 'Avocat', 'Carotte', 'Brocoli', 'Oignon', 'Champignon', 'Camembert',
      'Œuf à la coque', 'Omelette', 'Nutella', 'Bonbon', 'Sucette', 'Chocolat chaud', 'Champagne', 'Café', 'Soupe'
    ]
  }
};
