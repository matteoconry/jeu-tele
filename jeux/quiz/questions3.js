/*
 * Encore des questions du Grand Quiz (ajoutées à la suite de questions2.js).
 * Même format : [thème, question, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3]
 */
(function (Q) {
  function ajouter(theme, liste) {
    liste.forEach(function (l) { Q.push([theme].concat(l)); });
  }

  // ---------- Nature et animaux ----------
  ajouter('Nature', [
    ["Comment appelle-t-on le petit du cerf ?", "Le faon", "Le marcassin", "Le levraut", "Le chevreau"],
    ["Comment appelle-t-on le petit du sanglier ?", "Le marcassin", "Le porcelet", "Le faon", "Le louveteau"],
    ["Comment appelle-t-on le petit de la grenouille ?", "Le têtard", "L'alevin", "La larve", "Le grenouillon"],
    ["Comment appelle-t-on la femelle du lièvre ?", "La hase", "La lapine", "La biche", "La laie"],
    ["Quel est le cri du corbeau ?", "Il croasse", "Il coasse", "Il jacasse", "Il roucoule"],
    ["Quel animal coasse ?", "La grenouille", "Le corbeau", "Le canard", "Le hibou"],
    ["Quel animal brame ?", "Le cerf", "Le loup", "L'âne", "Le taureau"],
    ["Quel animal barrit ?", "L'éléphant", "Le rhinocéros", "Le lion", "L'hippopotame"],
    ["Quel oiseau ne vole pas et vit en Nouvelle-Zélande ?", "Le kiwi", "Le toucan", "Le perroquet", "Le flamant rose"],
    ["Pourquoi les flamants roses sont-ils roses ?", "À cause de leur nourriture", "À cause du soleil", "C'est leur couleur à la naissance", "À cause de l'eau salée"],
    ["Quel animal dort la tête en bas ?", "La chauve-souris", "Le hibou", "Le paresseux", "Le koala"],
    ["De quoi se nourrit principalement le koala ?", "De feuilles d'eucalyptus", "De bambou", "D'insectes", "De fruits"],
    ["Dans quel pays vit le kangourou à l'état sauvage ?", "L'Australie", "L'Afrique du Sud", "Le Brésil", "L'Inde"],
    ["Quel animal a la plus longue langue par rapport à son corps ?", "Le caméléon", "La girafe", "Le chien", "Le serpent"],
    ["Quel animal a le cou le plus long ?", "La girafe", "Le chameau", "L'autruche", "Le cygne"],
    ["Quel animal produit de la soie ?", "Le ver à soie", "L'abeille", "La fourmi", "La coccinelle"],
    ["Quel animal marin a huit bras ?", "La pieuvre", "Le calmar", "La méduse", "L'étoile de mer"],
    ["Un hippocampe, c'est…", "Un poisson", "Un mammifère", "Un crustacé", "Un mollusque"],
    ["Chez l'hippocampe, qui porte les petits ?", "Le mâle", "La femelle", "Les deux", "Personne, les œufs flottent"],
    ["Quel animal hiberne tout l'hiver dans les Alpes ?", "La marmotte", "Le chamois", "Le bouquetin", "Le renard"],
    ["Quel serpent est capable de « cracher » son venin ?", "Le cobra cracheur", "Le python", "La couleuvre", "Le boa"],
    ["Comment appelle-t-on un groupe de loups ?", "Une meute", "Un troupeau", "Une harde", "Un essaim"],
    ["Comment appelle-t-on un groupe d'abeilles qui quitte la ruche ?", "Un essaim", "Une colonie", "Une nuée", "Une meute"],
    ["Quel arbre a des aiguilles et reste vert toute l'année ?", "Le sapin", "Le chêne", "Le bouleau", "Le hêtre"],
    ["Quelle fleur est le symbole de l'amour ?", "La rose", "La tulipe", "Le lys", "La marguerite"],
    ["Quelle plante carnivore se referme sur les insectes ?", "La dionée attrape-mouche", "Le cactus", "L'ortie", "Le lierre"],
    ["Quelle plante pique quand on la touche ?", "L'ortie", "Le trèfle", "La menthe", "Le basilic"],
    ["Quel fruit pousse sur un palmier ?", "La noix de coco", "La pomme", "La poire", "La cerise"],
    ["Le champignon est-il une plante ?", "Non, les champignons forment un règne à part", "Oui, une plante à fleurs", "Oui, une algue", "Non, c'est un animal"],
    ["Quel est l'animal le plus venimeux du monde selon de nombreux classements ?", "La méduse-boîte", "Le cobra royal", "Le scorpion", "La veuve noire"],
    ["Quel animal est le meilleur ami de l'homme selon l'expression ?", "Le chien", "Le chat", "Le cheval", "Le perroquet"],
    ["Combien de temps vit environ une tortue géante des Galápagos ?", "Plus de 100 ans", "20 ans", "40 ans", "10 ans"],
    ["Quel oiseau est connu pour imiter la voix humaine ?", "Le perroquet", "Le pigeon", "Le hibou", "Le moineau"],
    ["Quel rapace chasse la nuit ?", "La chouette", "L'aigle", "Le faucon", "Le vautour"],
    ["Quel animal est rayé noir et blanc ?", "Le zèbre", "Le tigre", "Le léopard", "Le guépard"],
    ["Quelle est la principale nourriture des baleines bleues ?", "Le krill", "Les phoques", "Les requins", "Les algues"]
  ]);

  // ---------- Arts et littérature ----------
  ajouter('Arts', [
    ["Qui a écrit les contes du « Petit Chaperon rouge » et de « Cendrillon » en France ?", "Charles Perrault", "Les frères Grimm", "Andersen", "Jean de La Fontaine"],
    ["Quel détective belge a été créé par Agatha Christie ?", "Hercule Poirot", "Maigret", "Sherlock Holmes", "Rouletabille"],
    ["Quel commissaire a été créé par Georges Simenon ?", "Maigret", "Poirot", "Columbo", "Navarro"],
    ["Qui a dessiné les aventures de Tintin ?", "Hergé", "Goscinny", "Uderzo", "Franquin"],
    ["Qui a peint « Les Tournesols » ?", "Vincent van Gogh", "Paul Gauguin", "Claude Monet", "Paul Cézanne"],
    ["Quel peintre surréaliste est célèbre pour ses montres molles ?", "Salvador Dalí", "René Magritte", "Joan Miró", "Max Ernst"]
  ]);

  // ---------- Cinéma, musique et télé ----------
  ajouter('Cinéma & musique', [
    ["Quel réalisateur a créé la saga « Star Wars » ?", "George Lucas", "Steven Spielberg", "James Cameron", "Ridley Scott"],
    ["Comment s'appelle le petit maître Jedi vert ?", "Yoda", "Chewbacca", "R2-D2", "Jabba"],
    ["Quel film d'animation raconte l'histoire d'un poisson-clown qui cherche son fils ?", "Le Monde de Nemo", "Le Roi lion", "Shark Tale", "La Petite Sirène"],
    ["Comment s'appelle le lionceau du « Roi lion » ?", "Simba", "Mufasa", "Nala", "Scar"],
    ["Quel studio a produit « Toy Story », premier long métrage entièrement en images de synthèse ?", "Pixar", "DreamWorks", "Ghibli", "Illumination"],
    ["Quel ogre vert est le héros d'un film d'animation de DreamWorks ?", "Shrek", "Hulk", "Grinch", "Fiona"],
    ["Quel studio japonais a réalisé « Le Voyage de Chihiro » ?", "Le studio Ghibli", "Pixar", "Toei Animation", "Sunrise"],
    ["Quel réalisateur japonais a fait « Mon voisin Totoro » ?", "Hayao Miyazaki", "Akira Kurosawa", "Isao Takahata", "Makoto Shinkai"],
    ["Quel agent secret a le matricule 007 ?", "James Bond", "Ethan Hunt", "Jason Bourne", "OSS 117"],
    ["Comment s'appelle le sorcier qui accompagne Frodon dans « Le Seigneur des anneaux » ?", "Gandalf", "Dumbledore", "Merlin", "Saroumane"],
    ["Dans quelle maison de Poudlard est Harry Potter ?", "Gryffondor", "Serpentard", "Serdaigle", "Poufsouffle"],
    ["Quel acteur a joué Obélix dans plusieurs films d'Astérix ?", "Gérard Depardieu", "Christian Clavier", "Jean Reno", "Gérard Jugnot"],
    ["Quel super-héros est surnommé « l'homme d'acier » ?", "Superman", "Iron Man", "Batman", "Captain America"],
    ["Quel super-héros a été piqué par une araignée ?", "Spider-Man", "Ant-Man", "Batman", "Daredevil"],
    ["Quel groupe de musique a chanté « Bohemian Rhapsody » ?", "Queen", "Les Beatles", "ABBA", "The Rolling Stones"],
    ["Quel duo français a sorti l'album « Random Access Memories » ?", "Daft Punk", "Justice", "Air", "Cassius"],
    ["Quel chanteur français était surnommé « l'idole des jeunes » ?", "Johnny Hallyday", "Eddy Mitchell", "Claude François", "Michel Sardou"],
    ["Quelle chanteuse a chanté « Je veux » en 2010 ?", "Zaz", "Indila", "Louane", "Vianney"],
    ["Quel est le plus grave des instruments de la famille du violon ?", "La contrebasse", "Le violoncelle", "L'alto", "Le violon"],
    ["Combien de notes compte la gamme de do majeur (sans répéter le do) ?", "7", "8", "5", "12"],
    ["Quelle est la note entre ré et fa ?", "Mi", "Sol", "Do", "La"],
    ["Quel instrument est associé à l'Écosse ?", "La cornemuse", "L'accordéon", "Le banjo", "La harpe"],
    ["Quelle émission télé française présentait des épreuves dans un fort au large de La Rochelle ?", "Fort Boyard", "Intervilles", "Koh-Lanta", "La Carte aux trésors"],
    ["Quel jeu télévisé demande de trouver des mots et des calculs avec des lettres et des chiffres ?", "Des chiffres et des lettres", "Questions pour un champion", "Le Maillon faible", "Pyramide"],
    ["Quelle famille jaune vit à Springfield ?", "Les Simpson", "Les Griffin", "Les Pierrafeu", "Les Bob"],
    ["Quel est le prénom du fils turbulent des Simpson ?", "Bart", "Homer", "Lisa", "Milhouse"],
    ["Quelle série suit des amis dans un café new-yorkais nommé Central Perk ?", "Friends", "How I Met Your Mother", "Seinfeld", "The Office"],
    ["Quelle série met en scène les familles de Westeros et le Trône de fer ?", "Game of Thrones", "The Witcher", "Vikings", "Le Seigneur des anneaux"],
    ["Quelle chanson de Noël commence par « Jingle bells, jingle bells » ?", "Jingle Bells", "Last Christmas", "Silent Night", "White Christmas"],
    ["Quel chanteur a sorti « Thriller » en 1982 ?", "Michael Jackson", "Prince", "Stevie Wonder", "Lionel Richie"]
  ]);

  // ---------- Sport ----------
  ajouter('Sport', [
    ["Combien de temps dure un match de rugby, sans prolongations ?", "80 minutes", "90 minutes", "70 minutes", "60 minutes"],
    ["Comment appelle-t-on un trou réussi en un seul coup au golf ?", "Un trou en un", "Un birdie", "Un eagle", "Un par"],
    ["Dans quel sport fait-on glisser des pierres sur la glace en balayant devant ?", "Le curling", "Le hockey", "Le patinage", "Le biathlon"],
    ["Quelles sont les trois épreuves du triathlon ?", "Natation, vélo, course à pied", "Natation, aviron, course", "Vélo, ski, course", "Tir, natation, escrime"],
    ["Avec quelle arme pratique-t-on l'escrime, entre autres ?", "Le fleuret", "La lance", "L'arc", "La hache"],
    ["Quel est le record du monde du 100 m d'Usain Bolt ?", "9,58 secondes", "9,69 secondes", "9,81 secondes", "10,02 secondes"],
    ["Quel joueur de football argentin a gagné la Coupe du monde 2022 ?", "Lionel Messi", "Diego Maradona", "Sergio Agüero", "Ángel Di María"],
    ["Quel attaquant français a joué au PSG puis au Real Madrid à partir de 2024 ?", "Kylian Mbappé", "Karim Benzema", "Antoine Griezmann", "Olivier Giroud"],
    ["Quel basketteur français a été choisi en premier à la draft NBA 2023 ?", "Victor Wembanyama", "Tony Parker", "Rudy Gobert", "Evan Fournier"],
    ["Quel basketteur américain est surnommé « His Airness » ?", "Michael Jordan", "LeBron James", "Kobe Bryant", "Magic Johnson"],
    ["Quel biathlète français a gagné 5 médailles d'or olympiques ?", "Martin Fourcade", "Quentin Fillon Maillet", "Raphaël Poirée", "Simon Fourcade"],
    ["Quel est le nom du tournoi de rugby annuel entre six nations européennes ?", "Le Tournoi des Six Nations", "La Coupe d'Europe", "Le Super Rugby", "Le Grand Chelem"],
    ["Comment appelle-t-on l'équipe de France de rugby ?", "Le XV de France", "Les Bleus du ballon", "Les Coqs", "Le Onze tricolore"],
    ["Quel sport pratique-t-on dans un vélodrome ?", "Le cyclisme sur piste", "La course à pied", "Le patinage", "Le motocross"],
    ["Quel sport se pratique avec un cheval et des obstacles ?", "Le saut d'obstacles (équitation)", "Le polo", "Le rodéo", "Le steeple"],
    ["Où se sont déroulés les Jeux olympiques d'hiver de 1992 en France ?", "Albertville", "Grenoble", "Chamonix", "Annecy"],
    ["Quel pays organise la Coupe du monde de football 2026 avec le Canada et le Mexique ?", "Les États-Unis", "Le Brésil", "L'Espagne", "Le Maroc"],
    ["Quel sport se joue avec un palet sur la glace ?", "Le hockey sur glace", "Le curling", "Le patinage", "La luge"],
    ["Quel jeu de boules est très populaire dans le sud de la France ?", "La pétanque", "Le bowling", "Le croquet", "Le golf"]
  ]);

  // ---------- Cuisine ----------
  ajouter('Cuisine', [
    ["Quel fromage est à la base de la fondue savoyarde, avec le comté et l'emmental ?", "Le beaufort", "Le camembert", "Le roquefort", "Le brie"],
    ["De quelle région vient le camembert ?", "La Normandie", "La Bretagne", "La Savoie", "L'Auvergne"],
    ["Avec quel lait fait-on le roquefort ?", "Le lait de brebis", "Le lait de vache", "Le lait de chèvre", "Le lait de bufflonne"],
    ["Quel fromage italien utilise-t-on pour la pizza margherita ?", "La mozzarella", "Le parmesan", "Le gorgonzola", "La ricotta"],
    ["Quelle ville est célèbre pour sa moutarde ?", "Dijon", "Lyon", "Reims", "Nancy"],
    ["Quel pays est à l'origine de la paella ?", "L'Espagne", "Le Portugal", "Le Mexique", "L'Italie"],
    ["De quel pays viennent les tacos ?", "Le Mexique", "L'Espagne", "Le Brésil", "Les États-Unis"],
    ["Quel plat breton est une galette de sarrasin ?", "La galette complète", "La crêpe Suzette", "Le kouign-amann", "Le far"],
    ["Quel gâteau breton est très riche en beurre ?", "Le kouign-amann", "Le clafoutis", "La tarte Tatin", "Le paris-brest"],
    ["Quel dessert est une tarte aux pommes renversée ?", "La tarte Tatin", "Le clafoutis", "Le crumble", "La charlotte"],
    ["Quel fruit met-on traditionnellement dans le clafoutis ?", "Les cerises", "Les pommes", "Les fraises", "Les poires"],
    ["Quelle pâtisserie a la forme d'une roue de vélo en hommage à une course ?", "Le paris-brest", "L'éclair", "Le saint-honoré", "Le mille-feuille"],
    ["Quel ingrédient principal compose la ratatouille, avec les tomates et poivrons ?", "Les courgettes et aubergines", "Les pommes de terre", "Les carottes", "Les petits pois"],
    ["Quel plat alsacien est fait de chou fermenté ?", "La choucroute", "Le baeckeoffe", "La flammekueche", "Le kouglof"],
    ["Quel plat marseillais est une soupe de poissons ?", "La bouillabaisse", "La ratatouille", "La pissaladière", "L'aïoli"],
    ["Quelle viande est dans le bœuf bourguignon ?", "Le bœuf", "Le porc", "L'agneau", "Le poulet"],
    ["Quel légume est l'ingrédient principal des frites ?", "La pomme de terre", "La patate douce", "Le panais", "La carotte"],
    ["Quel féculent est utilisé pour faire un risotto ?", "Le riz", "Les pâtes", "Le blé", "La semoule"],
    ["De quel pays vient le houmous ?", "Du Proche-Orient", "De l'Inde", "De la Grèce seulement", "Du Mexique"],
    ["Avec quoi est fait le houmous ?", "Des pois chiches", "Des lentilles", "Des haricots rouges", "Des fèves"],
    ["Quel épice donne sa couleur jaune au curry ?", "Le curcuma", "Le safran", "Le paprika", "Le cumin"],
    ["Quelle épice est la plus chère du monde ?", "Le safran", "La vanille", "La cannelle", "Le poivre"],
    ["De quelle plante obtient-on le chocolat ?", "Du cacaoyer", "Du caféier", "De la canne à sucre", "Du vanillier"],
    ["Quel fruit est utilisé dans la tarte au citron meringuée ?", "Le citron", "L'orange", "Le pamplemousse", "La lime seulement"],
    ["Comment appelle-t-on des œufs battus cuits à la poêle et repliés ?", "Une omelette", "Des œufs brouillés", "Un œuf au plat", "Un œuf poché"],
    ["Combien de temps cuit environ un œuf à la coque ?", "3 minutes", "10 minutes", "30 secondes", "20 minutes"],
    ["Quelle boisson chaude est faite avec des feuilles infusées ?", "Le thé", "Le café", "Le chocolat", "Le lait"],
    ["Quelle céréale sert à faire la bière, le plus souvent ?", "L'orge", "Le riz", "Le maïs", "Le seigle"],
    ["Quel petit gâteau en forme de coquillage est associé à Commercy ?", "La madeleine", "Le financier", "Le macaron", "La tuile"],
    ["Quel pays est célèbre pour son thé à la menthe ?", "Le Maroc", "L'Inde", "Le Japon", "L'Angleterre"],
    ["Quelle galette mange-t-on pour l'Épiphanie en janvier ?", "La galette des rois", "La galette bretonne", "La crêpe", "Le pain d'épices"],
    ["Que cache-t-on dans la galette des rois ?", "Une fève", "Une pièce", "Une bague", "Un dé"],
    ["Quel gâteau de Noël a la forme d'un tronc d'arbre ?", "La bûche", "Le panettone", "Le stollen", "Le pudding"]
  ]);

  // ---------- Langue française ----------
  ajouter('Langue française', [
    ["Quel est le pluriel de « cheval » ?", "Chevaux", "Chevals", "Chevaus", "Chevales"],
    ["Quel est le pluriel de « bijou » ?", "Bijoux", "Bijous", "Bijou", "Bijeaux"],
    ["Quel est le pluriel de « œil » ?", "Yeux", "Œils", "Œux", "Oeilles"],
    ["Quel est le contraire de « généreux » ?", "Avare", "Gentil", "Riche", "Pauvre"],
    ["Quel est le synonyme de « rapide » ?", "Véloce", "Lent", "Lourd", "Calme"],
    ["Que signifie l'expression « poser un lapin » ?", "Ne pas venir à un rendez-vous", "Faire un cadeau", "Mentir", "Partir très vite"],
    ["Que signifie « avoir le cafard » ?", "Être triste", "Avoir peur", "Être malade", "Avoir faim"],
    ["Que signifie « coûter les yeux de la tête » ?", "Être très cher", "Faire mal aux yeux", "Être gratuit", "Être introuvable"],
    ["Que signifie « tomber dans les pommes » ?", "S'évanouir", "Tomber amoureux", "Faire une chute", "Avoir de la chance"],
    ["Que signifie « avoir un poil dans la main » ?", "Être paresseux", "Être poilu", "Être maladroit", "Être généreux"],
    ["Que signifie « mettre les pieds dans le plat » ?", "Aborder un sujet gênant sans délicatesse", "Faire la cuisine", "Être maladroit à table", "Arriver en retard"],
    ["Que signifie « donner sa langue au chat » ?", "Renoncer à deviner", "Garder un secret", "Dire un mensonge", "Parler trop"],
    ["Que signifie « avoir la chair de poule » ?", "Avoir des frissons", "Avoir faim", "Avoir de la fièvre", "Être fatigué"],
    ["Que signifie « être dans la lune » ?", "Être distrait, rêveur", "Être très heureux", "Être astronaute", "Être fatigué"],
    ["Que signifie « casser les pieds » à quelqu'un ?", "L'ennuyer, l'agacer", "Le blesser", "Le faire danser", "Le battre à la course"],
    ["Comment appelle-t-on un mot qui se lit pareil dans les deux sens, comme « kayak » ?", "Un palindrome", "Un anagramme", "Un homonyme", "Un acronyme"],
    ["Comment appelle-t-on des mots qui se prononcent pareil mais s'écrivent différemment, comme « vert » et « verre » ?", "Des homophones", "Des synonymes", "Des antonymes", "Des palindromes"],
    ["Quel mot est un anagramme de « chien » ?", "Niche", "Chêne", "Chaîne", "Échine"],
    ["Combien de voyelles compte l'alphabet français (y compris le y) ?", "6", "5", "7", "4"],
    ["Quelle est la lettre la plus utilisée en français ?", "Le e", "Le a", "Le s", "Le i"],
    ["Quel est le féminin de « loup » ?", "Louve", "Loupe", "Louvette", "Loupine"],
    ["Quel est le féminin de « canard » ?", "Cane", "Canarde", "Canette seulement", "Canardine"],
    ["Que veut dire « SVP » ?", "S'il vous plaît", "Sans vos parents", "Salut vous partez", "Sur votre place"],
    ["Comment se conjugue « aller » à la 1re personne du singulier au présent ?", "Je vais", "J'alle", "J'allons", "Je va"]
  ]);

  // ---------- Mythologie ----------
  ajouter('Mythologie', [
    ["Qui est le roi des dieux dans la mythologie grecque ?", "Zeus", "Poséidon", "Hadès", "Apollon"],
    ["Quel dieu grec règne sur les mers ?", "Poséidon", "Zeus", "Arès", "Hermès"],
    ["Quel dieu grec règne sur les Enfers ?", "Hadès", "Zeus", "Dionysos", "Héphaïstos"],
    ["Quelle déesse grecque est celle de la sagesse ?", "Athéna", "Aphrodite", "Héra", "Artémis"],
    ["Quelle déesse grecque est celle de l'amour ?", "Aphrodite", "Athéna", "Déméter", "Perséphone"],
    ["Quel est le nom romain de Zeus ?", "Jupiter", "Mars", "Neptune", "Mercure"],
    ["Quel est le nom romain d'Arès, dieu de la guerre ?", "Mars", "Jupiter", "Vulcain", "Pluton"],
    ["Quel dieu messager a des sandales ailées ?", "Hermès", "Apollon", "Éros", "Arès"],
    ["Quel héros grec a accompli douze travaux ?", "Héraclès (Hercule)", "Achille", "Ulysse", "Persée"],
    ["Quel héros a coupé la tête de Méduse ?", "Persée", "Thésée", "Jason", "Héraclès"],
    ["Que devenait-on en croisant le regard de Méduse ?", "Une statue de pierre", "Un animal", "Invisible", "Fou"],
    ["Quel monstre mi-homme mi-taureau vivait dans un labyrinthe ?", "Le Minotaure", "Le centaure", "Le cyclope", "La chimère"],
    ["Quel héros a tué le Minotaure ?", "Thésée", "Persée", "Achille", "Ulysse"],
    ["Quelle partie du corps était le point faible d'Achille ?", "Le talon", "Le genou", "Le cou", "L'épaule"],
    ["Quel monstre n'avait qu'un seul œil ?", "Le cyclope", "Le Minotaure", "L'hydre", "Le sphinx"],
    ["Qui a volé le feu aux dieux pour le donner aux hommes ?", "Prométhée", "Icare", "Atlas", "Héphaïstos"],
    ["Pourquoi Icare est-il tombé ?", "Ses ailes en cire ont fondu au soleil", "Il a été frappé par la foudre", "Un oiseau l'a attaqué", "Il s'est endormi"],
    ["Qui a ouvert une boîte libérant tous les malheurs du monde ?", "Pandore", "Héra", "Méduse", "Hélène"],
    ["Quel dieu nordique est le dieu de la ruse ?", "Loki", "Thor", "Odin", "Freyr"],
    ["Quel dieu égyptien a une tête de chacal ?", "Anubis", "Râ", "Horus", "Osiris"],
    ["Quel est le dieu du soleil dans l'Égypte antique ?", "Râ", "Anubis", "Seth", "Thot"]
  ]);

  // ---------- Jeux et dessins animés ----------
  ajouter('Jeux & dessins animés', [
    ["Comment s'appelle la fin d'une partie d'échecs quand le roi ne peut plus s'échapper ?", "Échec et mat", "Pat", "Roque", "Prise en passant"],
    ["Combien de cartes compte un jeu de cartes classique sans jokers ?", "52", "32", "54", "48"],
    ["Combien de points a la face opposée au 6 sur un dé classique ?", "1", "2", "3", "5"],
    ["Quel jeu de grille japonais consiste à placer les chiffres de 1 à 9 ?", "Le sudoku", "Le kakuro", "Le go", "Le mahjong"],
    ["Quel jeu de blocs qui tombent a été créé en URSS en 1984 ?", "Tetris", "Pac-Man", "Space Invaders", "Pong"],
    ["Quel jeu de bataille royale de 2017 est célèbre pour ses danses ?", "Fortnite", "Minecraft", "Among Us", "Overwatch"],
    ["Dans quel jeu les « imposteurs » sabotent-ils un vaisseau spatial ?", "Among Us", "Fall Guys", "Valorant", "Portal"],
    ["Quelle éponge vit dans un ananas sous la mer ?", "Bob l'éponge", "Patrick", "Carlo", "Gary"],
    ["Comment s'appelle l'étoile de mer meilleure amie de Bob l'éponge ?", "Patrick", "Sandy", "Plankton", "Carlo"],
    ["Quelle souris est la mascotte de Disney ?", "Mickey", "Jerry", "Speedy Gonzales", "Stuart Little"],
    ["Comment s'appelle le canard colérique ami de Mickey ?", "Donald", "Daffy", "Picsou", "Riri"],
    ["Comment s'appelle le chat qui poursuit Jerry ?", "Tom", "Garfield", "Sylvestre", "Grosminet"],
    ["Quel chat orange adore les lasagnes et déteste les lundis ?", "Garfield", "Tom", "Félix", "Le Chat botté"],
    ["Quels petits personnages jaunes à lunettes servent Gru ?", "Les Minions", "Les Schtroumpfs", "Les Lapins crétins", "Les Oompa-Loompa"],
    ["Comment s'appelle le jeune garçon au chapeau de paille du manga « One Piece » ?", "Luffy", "Naruto", "Goku", "Ichigo"],
    ["Quel héros de manga cherche les sept boules de cristal ?", "Son Goku", "Naruto", "Luffy", "Astro"]
  ]);

  // ---------- Divers ----------
  ajouter('Divers', [
    ["Combien de jours y a-t-il en février lors d'une année normale ?", "28", "29", "30", "31"],
    ["Combien de secondes y a-t-il dans une heure ?", "3 600", "360", "6 000", "1 200"],
    ["Combien d'heures y a-t-il dans une semaine ?", "168", "144", "180", "120"],
    ["Combien de mois ont 31 jours ?", "7", "6", "5", "8"],
    ["Quel est le premier mois de l'année à n'avoir que 30 jours ?", "Avril", "Février", "Juin", "Septembre"],
    ["Quel jour est la Saint-Valentin ?", "Le 14 février", "Le 14 mars", "Le 1er avril", "Le 21 février"],
    ["Que fait-on traditionnellement le 1er avril ?", "Des poissons d'avril (blagues)", "On offre du muguet", "On danse dans la rue", "On mange de la galette"],
    ["Quelle fleur offre-t-on le 1er mai en France ?", "Le muguet", "La rose", "Le lys", "La tulipe"],
    ["Quel anniversaire de mariage correspond aux noces d'or ?", "50 ans", "25 ans", "40 ans", "60 ans"],
    ["Quel anniversaire de mariage correspond aux noces d'argent ?", "25 ans", "10 ans", "50 ans", "30 ans"],
    ["Quel est le symbole chimique, et le nom, du sel de cuisine ?", "NaCl, le chlorure de sodium", "H₂O, l'eau", "CO₂, le dioxyde de carbone", "KCl, le chlorure de potassium"],
    ["Quelle est la monnaie des États-Unis ?", "Le dollar", "L'euro", "La livre", "Le peso"],
    ["Quelle est la monnaie de la Suisse ?", "Le franc suisse", "L'euro", "La couronne", "Le mark"],
    ["Combien de couleurs a le drapeau français ?", "3", "2", "4", "5"],
    ["Quelle est la devise de la République française ?", "Liberté, Égalité, Fraternité", "Travail, Famille, Patrie", "Un pour tous, tous pour un", "Paix et Unité"],
    ["Comment s'appelle l'hymne national français ?", "La Marseillaise", "Le Chant du départ", "La Parisienne", "L'Internationale"],
    ["Quel personnage symbolise la République française ?", "Marianne", "Jeanne", "Gavroche", "Clémence"],
    ["Combien de pattes a un trépied ?", "3", "4", "2", "5"],
    ["Comment s'appelle une figure à trois côtés ?", "Un triangle", "Un carré", "Un pentagone", "Un losange"],
    ["Quelle est la couleur du cheval blanc d'Henri IV ?", "Blanc", "Noir", "Gris", "Marron"],
    ["Combien de joueurs faut-il au minimum pour jouer aux échecs ?", "2", "1", "3", "4"],
    ["Quel objet indique le nord grâce à une aiguille aimantée ?", "La boussole", "Le sextant", "Le baromètre", "Le sablier"],
    ["Quel objet mesure le temps avec du sable ?", "Le sablier", "Le cadran solaire", "La clepsydre", "Le métronome"],
    ["Dans quel pays se trouve le siège de l'ONU ?", "Les États-Unis (New York)", "La Suisse (Genève)", "La France (Paris)", "La Belgique (Bruxelles)"],
    ["Quelle ville accueille les principales institutions de l'Union européenne ?", "Bruxelles", "Strasbourg seulement", "Luxembourg", "Genève"],
    ["Combien de pays membres compte l'Union européenne depuis 2020 ?", "27", "28", "25", "30"],
    ["Quelle entreprise fabrique l'iPhone ?", "Apple", "Samsung", "Google", "Microsoft"],
    ["Qui a cofondé Microsoft avec Paul Allen ?", "Bill Gates", "Steve Jobs", "Mark Zuckerberg", "Elon Musk"],
    ["Quel réseau social a été créé par Mark Zuckerberg ?", "Facebook", "Twitter", "Instagram", "Snapchat"],
    ["De quel pays vient la marque Samsung ?", "La Corée du Sud", "Le Japon", "La Chine", "Taïwan"],
    ["De quel pays vient la marque IKEA ?", "La Suède", "La Norvège", "Le Danemark", "La Finlande"],
    ["Quelle marque de jouets fabrique des briques à emboîter ?", "Lego", "Playmobil", "Mattel", "Hasbro"],
    ["Combien de zéros a un milliard ?", "9", "6", "12", "10"],
    ["Quel est le résultat de 1 + 2 + 3 + 4 + 5 ?", "15", "12", "14", "20"],
    ["Combien de côtés ont, au total, deux carrés et un triangle ?", "11", "10", "12", "9"],
    ["Quel animal figure sur le logo de la marque Lacoste ?", "Un crocodile", "Un lézard", "Un serpent", "Un dragon"],
    ["Quel constructeur automobile a pour logo un lion ?", "Peugeot", "Renault", "Citroën", "Alpine"],
    ["Quel constructeur automobile a pour logo deux chevrons ?", "Citroën", "Peugeot", "Renault", "Dacia"],
    ["Quel constructeur italien a pour logo un cheval cabré ?", "Ferrari", "Lamborghini", "Maserati", "Fiat"]
  ]);
})(QUIZ_QUESTIONS);
