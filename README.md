# Jeu télé

Une petite « console » de jeux pour la télé, avec les téléphones comme manettes. Rien à installer.

- **Télé** : ouvrir `https://matteoconry.github.io/jeu-tele/`. Menu avec QR code, joueurs connectés, catalogue de jeux et réglages.
- **Téléphones** : scanner le QR code. On choisit son pseudo et sa couleur, puis on lance un jeu depuis l'onglet 🎮 Jeux.
  Pendant un jeu, le bouton ⏸ Menu ramène tout le monde au catalogue.
- **Télécommande** : flèches + OK pour choisir un jeu, Retour pour quitter un jeu.

## Jeux du catalogue
- **Trois Manches** (2 à 16 téléphones, jeu d'équipes original pour les grandes tablées) : un même paquet de cartes joué trois fois.
  Manche 1 « Raconte » (autant de mots qu'on veut, impossible de passer), manche 2 « Un seul mot » (une seule proposition, on peut passer),
  manche 3 « Mime » (mimes et bruitages). Chaque équipe joue à son tour : l'orateur voit la carte sur son téléphone et fait deviner un maximum
  de cartes avant la fin du sablier ; les adversaires voient la carte pour surveiller (bouton 🚫 Faute : la carte retourne dans la pile).
  Ceux qui devinent n'ont pas besoin de téléphone. À la fin du sablier, l'orateur dit si la dernière carte a été trouvée juste à temps.
  2 à 4 équipes (Renards 🦊, Hiboux 🦉, Loups 🐺, Ours 🐻), 20 à 60 cartes, 30 à 90 s par tour, cartes du jeu (623, sans répétition
  d'une partie à l'autre), écrites par les joueurs, ou moitié-moitié. Le premier téléphone est le meneur (réglages, suite, passer un tour).
  Fichiers : `jeux/manches/cartes.js` (cartes, faciles à enrichir), `jeux/manches/manches.js` (télé), `js/manches-tel.js` (téléphone).
  Hooks de test : `MANCHES_VITESSE`, `MANCHES_DUREE`, `MANCHES_NB`, `MANCHES_MANCHE`, `MANCHES_ETAT()`.
- **Le Fort des Brumes** (2 à 12 joueurs, pensé pour 9, jeu d'aventure original) : deux équipes rivales, les Faucons 🦅 et les Dragons 🐉.
  Chaque épreuve en duel oppose un champion de chaque équipe (chacun son tour) : le gagnant rapporte une clé 🗝️, les autres parient sur le vainqueur
  (+1 s de trésor par bon pari) et encouragent leur champion. Les épreuves d'équipe font jouer tout le monde en même temps (moyenne de l'équipe) :
  une clé et 2 indices 📜 au gagnant, 1 indice au perdant. 12 épreuves : la Herse (cadran), les Tonneaux (alterner gauche/droite), les Oubliettes
  (labyrinthe dans le noir), les Runes (mémoire), l'Arbalète, la Cave aux rats, le Pont suspendu (équilibre), le Coffre du Geôlier (molette chaud/froid),
  le Sablier caché, la Poulie (maintenir/lâcher), les Boulets de canon (esquive), la Paroi (escalade en couleurs). La Gargouille pose des énigmes
  (la moitié de l'équipe doit trouver : +1 indice). Puis la salle du trésor (20 s + 5 s par clé, pièces à taper sur le téléphone, ×2 les 10 dernières secondes),
  le mot de passe à trouver avec ses indices secrets (sinon la moitié du trésor reste au fort) et la pesée finale. L'équipe la plus petite voit son or
  multiplié pour rester juste. Grande aventure (14 étapes, ≈ 20 min) ou courte (8 étapes, ≈ 12 min). Un robot tient une équipe vide.
  Fichiers `jeux/fort/` : `contenu.js` (énigmes, mots de passe : facile à modifier), `dessin.js` (décor et sons synthétisés), `epreuves.js`, `fort.js`.
  Hooks de test : `FORT_VITESSE`, `FORT_ROBOTS`, `FORT_EPREUVE` + `FORT_MODE`, `FORT_TRESOR`, `FortJeu.etat()`.
- **Le Réveillon Fou** (1 à 6 joueurs, jeu de Noël original) : une longue soirée qui enchaîne 11 défis pendant qu'une pendule
  avance de 20 h à 7 h : concours de grimaces (photo prise avec le téléphone, qui sert ensuite d'avatar), grand quiz en duos, dessine et devine 3v3, juste prix (prix réels sourcés),
  passage du Père Noël à minuit (paquets bonus/malus), duels d'adresse avec paris, « Tu me connais ? » (chacun répond en secret, les autres devinent), mimes,
  émojis mystère (retrouver un film très connu à partir d'émojis), le Mot Mystère en 3v3 (trouver un mot lettre par lettre, 3 manches gagnantes), montée du sapin, puis les
  cadeaux de 7 h et le podium annoncé par le Père Noël. Des lutins-robots tiennent les places vides et on peut rejoindre
  à tout moment. Le premier téléphone connecté est l'animateur (pause, passer, aller à un défi, joueurs à aider). Au lancement, il choisit la soirée complète ou la version courte (moins de questions, d'objets, de tours et de manches dans chaque défi). Le grand quiz pioche des questions du Grand Quiz et de La Roue du Savoir jamais posées sur cette télé. Fichiers
  `jeux/reveillon/` : `contenu.js` (questions, mots, prix, histoires : facile à modifier), `musique.js`, `decor.js`,
  `reveillon.js` (moteur), `defis1.js`, `defis2.js`, `motus.js`, `grimaces.js` (+ téléphone `js/grimace-tel.js`), `jeu.js`. Voix du Père Noël : `voix/*.mp3` (règles avant chaque défi, petit mot au bilan, finale). Hooks de test : `REVEILLON_VITESSE`, `REVEILLON_DEFI`,
  `reveillonEtat()`.
- **Fiesta Royale** (2 à 4 joueurs) : jeu de plateau autour d'un château, dans une prairie entourée de forêt. Dé de 1 à 10,
  cases bonus (+3), pièges (−3), surprises, duels, étoiles à acheter (20 pièces d'or), un raccourci par le château, un mini-jeu
  à la fin de chaque tour, bonus et podium final. 17 mini-jeux : bloc à pièces, drapeau réflexe, cloches qui chantent,
  course en sac, chasse aux pièces, pluie de pièces, sablier caché, lancer d'anneau, couleurs farceuses, plateau glissant,
  bombe farceuse, trouve l'intrus, calcul du roi, tour du château, ballon qui gonfle, saut à la corde, compte les moutons
  (17 au total, tirés dans une pioche pour ne pas revoir le même trop tôt ; `jeux/fiesta/minijeux.js` et `minijeux2.js`).
  Fichiers dans `jeux/fiesta/`. Décor et personnages en modèles 3D Kenney, sons synthétisés.
- **Le Grand Quiz** (1 à 4 joueurs) : culture générale, plus de 1 600 questions : celles de `jeux/quiz/questions*.js` (14 thèmes, facile à enrichir) plus celles de La Roue du Savoir. La télé retient les questions déjà posées pour ne pas les reposer avant d'avoir fait le tour.
  Réponse secrète sur le téléphone, 15 s par question, points selon la rapidité et bonus de série.
- **La Roue du Savoir** (1 à 6 joueurs) : quiz-plateau de culture générale sur une roue (anneau de 42 cases, 6 rayons, un centre).
  On lance le dé depuis son téléphone, on choisit sa case d'arrivée (lettres affichées sur la télé) et on répond en secret à la
  question de sa couleur : Géographie, Divertissement, Histoire, Arts et littérature, Sciences et nature, Sports et loisirs
  (4 réponses, 30 s). Bonne réponse = on rejoue, mauvaise = la main passe. Les 6 quartiers généraux donnent une part de leur
  couleur ; cases 🎲 = on relance ; au centre on choisit la catégorie. Avec toutes ses parts, on revient au centre au compte
  exact : l'adversaire choisit la catégorie de la question finale. Partie classique (6 parts), moyenne (4) ou rapide (3).
  Les autres joueurs peuvent deviner en secret pendant ce temps. 735 questions (`jeux/savoir/questions.js` et `questions2.js`, faciles à enrichir),
  sans répétition d'une partie à l'autre tant qu'il en reste. Fichier `jeux/savoir/savoir.js`
  (hooks `SAVOIR_PARTS`, `SAVOIR_DE`, `SAVOIR_ETAT`).
- **Dino Sprint** (1 à 4 joueurs) : course sans fin, un couloir par joueur, mêmes obstacles pour tous.
  Sauter (garder appuyé = plus haut), se baisser, ramasser les œufs dorés, 3 vies. Record sauvegardé sur la télé.
- **Magnats de la Ville** (2 à 4 joueurs) : jeu de plateau original dans une petite ville. On achète des rues et des stations de tram, on construit des étages puis des gratte-ciel, on encaisse les loyers. Enveloppes surprises, embouteillage, fontaine aux vœux, faillite. Fin après 12 ou 20 tours, ou jusqu'à la ruine.
- **Duel d'Archers** (1 ou 2 joueurs) : duel de stickmen à l'arc, chacun son tour, avec le vent. 5 cartes avec obstacles, tir à la tête = gros dégâts, 2 manches gagnantes. Seul, on affronte Robin le robot (3 niveaux).
- **Poker** (2 à 4 joueurs) : Texas Hold'em avec des jetons pour rire. Cartes cachées sur le téléphone, blindes qui doublent toutes les 6 mains, relances, tapis, pots partagés.
- **Turbo Karts** (1 à 4 joueurs) : course en vraie 3D (three.js + modèles Kenney), écran partagé, 6 pilotes (l'ordinateur complète). 3 circuits en tuiles (Forêt des Pins, Centre-Ville, Arène Antique), objets (turbo, huile, missile, bouclier), plaques turbo, Grand Prix. La qualité baisse toute seule si la télé rame. Fichiers `jeux/kart/kart.js` (règles) et `jeux/kart/rendu3d.js` (affichage).
- **Le Défi Dessin** (2 à 8 joueurs) : un mot, tout le monde le dessine sur son téléphone en 60 s, les dessins sont dévoilés à la télé et chacun vote pour le meilleur (pas le sien). Au-delà de 4, passer « Joueurs max » dans les réglages.
- **Le Petit Bac** (2 à 8 joueurs) : une lettre (sans K, Q, W, X, Y, Z) et 6 catégories tirées au hasard parmi 42. Chacun remplit
  sa liste en secret sur son téléphone (✅ dès que le mot commence par la bonne lettre). Le premier qui a tout rempli appuie sur
  STOP : les autres ont encore 10 secondes. Si personne n'y arrive, chacun peut appuyer sur « Je sèche ». Ensuite la télé dévoile
  les copies et chacun peut refuser les mots des autres (refusé si plus de la moitié des autres joueurs dit 👎).
  2 points pour un mot unique, 1 point si quelqu'un a le même (accents et majuscules ignorés), 0 sinon. 3, 5 ou 10 manches.
  Fichier `jeux/bac/bac.js`. Pour jouer à plus de 4, passer « Joueurs max » à 5, 6, 7 ou 8 dans les réglages.
- **HexGL** (solo) : le vrai jeu libre de course futuriste de Thibaut « BKcore » Despoulain, intégré tel quel (`jeux/hexgl/`).
  Le téléphone sert de volant : on le tient en paysage et on le penche pour tourner (ou boutons ◀ ▶), gaz automatique, aérofreins
  pour les virages serrés. 3 qualités d'image (Fluide pour la télé, Très belle pour un ordi en HDMI), 2 niveaux, record sauvegardé.
  Code télé : `jeux/hexgl.js` ; volant du téléphone : `js/volant.js`.
- **Quatre d'affilée** (2 joueurs) : duel de jetons sur un plateau de 7 colonnes × 6 rangées. Chacun son tour, on déplace son
  jeton avec ◀ ▶ sur le téléphone et on le lâche avec ⬇ ; le premier qui en aligne 4 (ligne, colonne ou diagonale) gagne la manche.
  Le perdant commence la suivante, le score des manches reste affiché. Fichier `jeux/quatre/quatre.js`.
- **Mots en duel** (2 joueurs) : duel de mots croisés sur un plateau 15 × 15 à nous (cases lettre ×2, lettre ×3, mot ×2,
  mot ×3). Chacun a 7 lettres SECRÈTES sur son téléphone : on les touche dans l'ordre, on touche la case de départ sur le petit
  plateau (toucher deux fois = changer de sens →/↓), et la télé montre le mot en direct avec ses points, ou l'erreur. Les mots
  sont vérifiés dans un dictionnaire français libre de 311 000 mots (conjugaisons et pluriels compris, sans accents). 2 jokers,
  « Carton plein » +50 si on pose ses 7 lettres, échange de lettres, sablier de 1, 2 ou 3 minutes (ou sans limite).
  Fin quand le sac est vide et qu'un joueur a tout posé, ou après 6 tours sans points. Fichiers `jeux/mots/mots.js` (télé),
  `js/lettres.js` (chevalet du téléphone), `jeux/mots/mots.txt` (dictionnaire, refait avec `jeux/mots/fabriquer-dico.js`).
- **Désamorçage** (2 à 4 joueurs, en équipe) : une bombe s'affiche sur la télé avec un compte à rebours et 3 à 6 modules
  (fils, interrupteurs, code, cadran). Le démineur agit depuis son téléphone et voit seul l'étiquette cachée (numéro de série,
  piles) ; les autres ont le manuel secret à onglets sur leur téléphone. Il faut se parler ! 3 erreurs ou la fin du temps = BOUM.
  Facile, Normal ou Difficile ; le rôle de démineur tourne à chaque bombe. Fichier `jeux/desamorcage/desamorcage.js`.
- **Enquête** (2 à 4 joueurs, en équipe) : un meurtre dans un manoir, un train de nuit, un théâtre, un hôtel bloqué par la neige
  ou un musée. Chaque joueur reçoit des indices SECRETS sur son téléphone (constatations sur la scène du crime, témoignages,
  traces, empreintes). Personne ne peut trouver seul : il faut se parler, ou toucher un indice pour l'afficher sur la télé.
  On peut rayer des suspects depuis le téléphone. Pour accuser, tout le monde doit désigner la même personne ; 3 accusations par
  affaire (⭐⭐⭐ du premier coup). La télé explique ensuite la solution. 3 difficultés (5, 6 ou 7 suspects). Chaque affaire est tirée
  au hasard puis vérifiée (un seul coupable possible avec tous les indices, et chaque joueur est indispensable).
  Fichiers `jeux/enquete/enquete.js` (règles, télé, téléphones) et `jeux/enquete/donnees.js` (suspects, lieux, phrases, facile à enrichir).
- **Cuisine à deux** (2 joueurs, en équipe) : les commandes s'accrochent en haut de la télé, et chaque téléphone ne montre que
  sa réserve (6 ingrédients sur 12) : il faut se parler pour remplir les assiettes à temps. On touche un ingrédient pour l'envoyer
  sur l'assiette choisie (la sienne ou celle de l'autre, bouton 🍽), 🛎 sert, 🗑 vide. Une assiette servie doit correspondre
  exactement à une commande (sinon −3 €), un client qui attend trop s'en va (−5 €). Trois services : le midi (plats à 2
  ingrédients), le soir (plus de monde, clients VIP qui paient double) et la carte secrète (chacun ne connaît que la moitié des
  recettes, sur son téléphone). 1 à 3 étoiles par service, record gardé sur la télé. Fichier `jeux/cuisine/cuisine.js`.
- **Air Hockey Néon** (2 joueurs, ou seul contre le robot) : table néon sur la télé, chaque téléphone devient un pavé qui
  représente sa moitié de table : on glisse le doigt et la raquette suit (position envoyée à chaque mouvement, sans attente).
  Frappes avec élan, rebonds sur les bandes et les coins arrondis, traînée, étincelles, secousses, vibrations et sons.
  Premier à 7 buts, revanche depuis le téléphone. Fichier `jeux/hockey/hockey.js` ; pavé du téléphone : `afficherPalet` dans `js/manette.js`.
- **Bataille de serpents** (2 joueurs) : deux serpents néon dans une arène sur la télé. Croix du téléphone pour tourner,
  ⚡ maintenu pour le turbo, 💣 pour poser une mine derrière soi. Mur, corps ou mine = manche perdue ; les serpents
  grandissent tout seuls et la zone se referme après 26 s. Bonus : turbo plein, fantôme (traverse les corps), gel de
  l'adversaire, +3 mines. Premier à 5 manches. Fichier `jeux/serpents/serpents.js` (hooks `SERPENTS_IA`, `SERPENTS_BUT`).
- **Guerre de peinture** (2 joueurs) : chacun est une boule de peinture néon et repeint l'arène à sa couleur en 60 s,
  y compris la peinture de l'autre. On file sur sa couleur et on rame sur celle de l'adversaire. Croix pour bouger,
  💨 ruée (percuter l'autre le sonne et l'éclabousse à sa couleur), 💣 bombe de peinture (se recharge en peignant).
  Bonus : rouleau géant, gel de l'adversaire, bombe pleine. Décompte animé, premier à 2 manches. Fichier
  `jeux/peinture/peinture.js` (hooks `PEINTURE_IA`, `PEINTURE_DUREE`, `PEINTURE_BUT`).
- **Duel de cow-boys** (1 ou 2 joueurs) : deux cow-boys face à face au coucher du soleil, le téléphone est un gros bouton
  TIRER. On dégaine au signal, tirer trop tôt fait perdre la manche. Le temps de réaction s'affiche au millième. Chaque manche
  change de règle : duel classique, faux signaux (FOU, JEU, FEUILLE…), la lanterne verte, nuit d'orage (les éclairs ne comptent
  pas), les bouteilles (5 cibles, tir dans le vide = arme enrayée). Premier à 5. Seul, contre le robot. Fichier
  `jeux/cowboys/cowboys.js` (hooks `COWBOY_IA`, `COWBOY_POINTS`, `COWBOY_MODE`, `COWBOY_DEBUG`).
- **Guerre des Châteaux** (1 ou 2 joueurs) : duel médiéval sur une route entre deux châteaux. L'or rentre tout seul ; sur
  le téléphone on envoie soldats, archers, piquiers (forts contre la cavalerie), chevaliers, catapultes (font mal aux murs) et
  champions, on améliore sa tour (qui tire seule) et sa mine d'or, et on se défend avec la pluie de flèches, l'huile bouillante
  et la réparation. Assaut final après 4 min (or ×2). Seul, contre le robot. Fichier `jeux/chateaux/chateaux.js`
  (hooks `CHATEAUX_IA`, `CHATEAUX_OR`, `CHATEAUX_PV`, `CHATEAUX_DEBUG`).
- **Mini-golf fou** (1 ou 2 joueurs) : les deux balles jouent en même temps sur le même parcours, le premier dans le trou
  gagne le trou. Le téléphone est une fronde : on tire en arrière et on lâche (visée en direct sur la télé). 8 trous : moulins,
  tremplins, trous qui bougent, bumpers, pistons, eau, sable, boosts ; on peut dégommer la balle de l'autre. Le trou grossit
  si ça traîne. Premier à 5 trous. Fichier `jeux/golf/golf.js` ; fronde : `afficherFronde` dans `js/manette.js`
  (hooks `GOLF_IA`, `GOLF_GAGNE`, `GOLF_TROU`).
- **Sabres juteux** (1 ou 2 joueurs) : duel de tranche-fruits. Chacun a son sabre de couleur sur la télé ; le téléphone est
  un pavé tactile (comme celui d'un ordinateur portable) : le sabre suit le doigt et tranche quand on glisse vite. Les fruits
  sont lancés pour les deux, il faut les couper avant l'autre. Plusieurs d'un seul geste = combo. Spéciaux : ❄ glaçon (gèle le
  sabre de l'autre), 🌀 tourbillon (inverse ses commandes), 🌶 piment (points ×2), ⭐ fruit doré (à frapper 5 fois), 💣 bombe
  (−10 et sabre sonné). Les 10 dernières secondes : frénésie, points ×2. Meilleur score en 60 s, revanche depuis le téléphone.
  Seul, contre Robo-Lame. Fichier `jeux/sabres/sabres.js` ; pavé : `afficherPave` dans `js/manette.js`
  (hooks `SABRES_IA`, `SABRES_DUREE`, `SABRES_ETAT`).
- **Mystère au Manoir** (2 à 6 joueurs) : le grand jeu de déduction, avec un manoir à nous. Le comte de Corvol a été tué :
  un suspect, une arme et une pièce sont cachés dans le dossier secret, les autres cartes sont distribuées (celles qui restent
  sont visibles par tous). Chacun choisit son personnage (Duchesse Grenat, Capitaine Safran, Madame Ivoire, Docteur Sauge,
  Baronne Azur, Abbé Lilas) ; la Duchesse commence. À son tour : deux dés, on choisit sa destination sur le téléphone (le chemin
  s'affiche sur la télé), ou on prend un passage secret d'un coin à l'autre. Dans une pièce, on soupçonne un suspect avec une arme :
  le pion et l'arme y sont amenés, puis les joueurs suivants doivent montrer EN SECRET une de ces cartes (sur le téléphone).
  À tout moment de son tour, on peut accuser : juste = victoire, faux = éliminé (on montre encore ses cartes). Le téléphone a
  4 onglets : Jouer, Fiche (fiche de détective à cocher, gardée dans le téléphone), Cartes et Journal.
  Fichiers `jeux/manoir/donnees.js` (suspects, armes, pièces, plan), `jeux/manoir/manoir.js` (règles et télé),
  `js/fiche-manoir.js` (téléphone). Hooks `MANOIR_DES`, `MANOIR_SOLUTION`, `Fiesta.manoirEtat()`.
- **Duel de Riffs** (1 ou 2 joueurs) : duel de guitare rythmique. Sur la télé, une piste par joueur où descendent des médiators
  de 4 couleurs ; le téléphone affiche 4 grands pavés de la même couleur, on tape au moment où la note touche la ligne
  (notes longues : garder appuyé). Parfait / Bien / OK, multiplicateur ×2 ×3 ×4 si on ne rate rien, vu-mètre du public.
  La musique est générée dans le navigateur (batterie, basse, guitares) et la guitare solo n'existe que si on joue : le
  joueur 1 fait la mélodie, le joueur 2 l'harmonie. Chaque morceau : couplet, refrain (phrases ★ qui chargent l'ampli ⚡),
  duel (l'un lance un riff, l'autre le rejoue), solo final ×2, dernier accord. L'ampli ⚡ déchaîné double ses points et piège
  l'autre (brouillard, miroir ou turbo). 3 morceaux originaux (Néon Boulevard, Riff du Volcan, Tempête Électrique), 3 difficultés.
  Le téléphone envoie l'heure exacte de chaque appui : la télé corrige le décalage du réseau et se cale toute seule (calage gardé).
  Seul, contre Robo-Riff. Fichier `jeux/riffs/riffs.js` ; pavés : `afficherFrettes` dans `js/manette.js`
  (hooks `RIFFS_IA`, `RIFFS_MORCEAU`, `RIFFS_DIFF`, `RIFFS_SAUT`, `RIFFS_ETAT`).
- **Mots Espions** (2 à 8 joueurs) : le jeu d'indices, avec une liste de 446 mots à nous. 25 mots sur la télé ; derrière chacun
  se cache un agent, un passant ou le traître ☠. On donne UN mot et un nombre (« CHAUD 3 ») depuis son téléphone pour faire
  deviner plusieurs mots ; les autres touchent les mots sur leur téléphone (proposer, puis valider). Un mot de la grille est
  refusé comme indice. **Duo coopératif** (à 2, ou deux côtés à 3+) : chacun voit SA carte secrète (9 agents, 3 traîtres),
  différente de celle de l'autre ; on se donne les indices à tour de rôle et il faut trouver les 15 agents en 9 tours
  (passant = tour fini, traître = mission ratée, puis mort subite sans indice). **Équipes** (4 à 8) : Braise contre Glacier,
  un chef par équipe voit la carte sur son téléphone, nombre + 1 essais, l'équipe qui commence a 9 agents, le chef change à
  chaque manche. Fichiers `jeux/indices/indices.js` (règles et télé), `jeux/indices/mots.js` (mots, facile à enrichir),
  `js/indices.js` (téléphone). Hooks `INDICES_MODE`, `INDICES_JETONS`, `Fiesta.indicesEtat()`.
- **Traque dans la foule** (1 ou 2 joueurs, robot si seul) : cherche-et-trouve en duel. La télé montre une foule énorme de
  passants dessinés à la main (chapeaux, rayures, pois, ballons, parapluies…) ; chacun a une cible secrète dont le portrait et
  la description sont sur son téléphone. Le téléphone est un pavé tactile qui déplace sa loupe sur la télé (lent = précis),
  « C'est lui ! » attrape le passant sous la croix : le premier qui attrape SA cible gagne la manche, une erreur bloque la loupe.
  Un brouillage de chaque par manche contre l'autre : 💨 fumée, 🔻 mini-loupe, 💥 bousculade (la foule autour de lui s'agite).
  Indices sur le téléphone au tiers et aux deux tiers du temps (75 s). 5 manches : la grande place, la fête foraine de nuit
  (seule la loupe éclaire), la gare (tout le monde marche), le concert (ça saute, plein de sosies), finale au carnaval (même
  cible pour les deux, 2 points) ; mort subite en cas d'égalité. Fichiers `jeux/traque/perso.js` (passants, partagé avec le
  téléphone), `jeux/traque/traque.js` (télé), `js/traque-tel.js` (téléphone). Hooks `TRAQUE_IA`, `TRAQUE_MANCHE`,
  `TRAQUE_DUREE`, `TRAQUE_TRICHE`, `TRAQUE_ETAT`.
- **Test des manettes** : chacun déplace son carré.

## Organisation des fichiers
- `index.html`, `js/console.js`, `css/console.css` : la console télé (salle PeerJS, joueurs, menu, réglages).
- `manette.html`, `js/manette.js`, `css/manette.css` : la manette téléphone.
- `jeux/` : un fichier par jeu. `jeux/test-manettes.js` sert de modèle.
- `lib/` : PeerJS 1.5.4, qrcode-generator 1.4.4 et three.js r147, copiés ici pour ne pas dépendre d'un CDN.
- `assets/` : modèles 3D libres (Kenney, CC0) et vignettes du menu. Crédits et licences dans `CREDITS.md`.

## Ajouter un jeu
1. Créer `jeux/mon-jeu.js` avec `Console.ajouterJeu({ id, nom, emoji, description, min, max, boutons, creer(api) })`
   (voir le commentaire en haut de `jeux/test-manettes.js`).
2. Ajouter `<script src="jeux/mon-jeu.js"></script>` dans `index.html`.

La connexion passe par PeerJS (WebRTC) et son serveur public gratuit. Tous les liens sont relatifs,
donc le site marche sous `matteoconry.github.io/jeu-tele/`.
