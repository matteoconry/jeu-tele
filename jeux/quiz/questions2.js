/*
 * Questions supplémentaires du Grand Quiz (ajoutées à la suite de questions.js).
 * Même format : [thème, question, bonne réponse, mauvaise 1, mauvaise 2, mauvaise 3]
 */
(function (Q) {
  function ajouter(theme, liste) {
    liste.forEach(function (l) { Q.push([theme].concat(l)); });
  }

  // ---------- Géographie ----------
  ajouter('Géographie', [
    ["Dans quel pays se trouve la ville de Venise ?", "L'Italie", "La Croatie", "La Grèce", "Malte"],
    ["Quelle ville est traversée par la Garonne ?", "Bordeaux", "Nantes", "Lyon", "Strasbourg"],
    ["Quelle ville française est au confluent du Rhône et de la Saône ?", "Lyon", "Valence", "Avignon", "Mâcon"],
    ["Quelle est la plus grande île de la mer Méditerranée ?", "La Sicile", "La Corse", "La Sardaigne", "Chypre"],
    ["Dans quel pays se trouve la ville de Saint-Pétersbourg ?", "La Russie", "La Pologne", "L'Ukraine", "La Finlande"],
    ["Quelle ville américaine est célèbre pour ses casinos dans le désert ?", "Las Vegas", "Phoenix", "Houston", "Denver"],
    ["Sur quel continent se trouve le désert du Sahara ?", "L'Afrique", "L'Asie", "L'Amérique du Sud", "L'Océanie"],
    ["Quel pays a pour capitale Athènes ?", "La Grèce", "Chypre", "La Turquie", "L'Albanie"],
    ["Quelle mer borde la ville de Marseille ?", "La mer Méditerranée", "La mer du Nord", "La Manche", "La mer Noire"],
    ["Quelle est la langue officielle du Mexique ?", "L'espagnol", "Le portugais", "L'anglais", "Le mexicain"],
    ["Dans quel pays se trouvent les chutes Victoria ?", "Entre la Zambie et le Zimbabwe", "Au Kenya", "En Afrique du Sud", "En Égypte"],
    ["Quelle ville française accueille le Parlement européen ?", "Strasbourg", "Lille", "Metz", "Lyon"],
    ["Quel pays a un drapeau rouge avec une feuille d'érable ?", "Le Canada", "La Suisse", "Le Danemark", "Le Japon"],
    ["Quel pays a un drapeau blanc avec un disque rouge au centre ?", "Le Japon", "La Corée du Sud", "Le Bangladesh", "La Chine"],
    ["Quelles sont les trois couleurs du drapeau italien ?", "Vert, blanc, rouge", "Bleu, blanc, rouge", "Noir, rouge, jaune", "Rouge, jaune, vert"],
    ["Quelles couleurs a le drapeau allemand ?", "Noir, rouge, or", "Bleu, blanc, rouge", "Rouge, blanc, rouge", "Vert, blanc, rouge"],
    ["Dans quel département se trouve la ville de Nice ?", "Les Alpes-Maritimes", "Le Var", "Les Bouches-du-Rhône", "La Savoie"],
    ["Quelle île française de l'océan Indien a pour chef-lieu Saint-Denis ?", "La Réunion", "Mayotte", "La Martinique", "La Guadeloupe"],
    ["Quel territoire français se trouve en Amérique du Sud ?", "La Guyane", "La Martinique", "La Polynésie", "La Nouvelle-Calédonie"],
    ["Quelle ville est surnommée « la Venise du Nord » ?", "Amsterdam", "Bruxelles", "Copenhague", "Hambourg"],
    ["Quel volcan a détruit la ville de Pompéi en 79 ?", "Le Vésuve", "L'Etna", "Le Stromboli", "Le Krakatoa"],
    ["Dans quel pays se trouve le lac Titicaca ?", "Entre le Pérou et la Bolivie", "Au Chili", "En Argentine", "En Colombie"],
    ["Quelle est la capitale des Pays-Bas ?", "Amsterdam", "Rotterdam", "La Haye", "Utrecht"],
    ["Quelle mer intérieure est en réalité le plus grand lac du monde ?", "La mer Caspienne", "La mer Morte", "La mer d'Aral", "La mer Noire"],
    ["Quelle région française est célèbre pour ses champs de lavande ?", "La Provence", "L'Alsace", "La Bretagne", "La Normandie"],
    ["Dans quelle région française produit-on le champagne ?", "Le Grand Est (Champagne)", "La Bourgogne", "Le Bordelais", "La Loire"],
    ["Quel pays d'Europe est surnommé « le plat pays » dans une chanson de Jacques Brel ?", "La Belgique", "Les Pays-Bas", "Le Danemark", "Le Luxembourg"],
    ["Quel canal relie l'océan Atlantique à l'océan Pacifique ?", "Le canal de Panama", "Le canal de Suez", "Le canal de Kiel", "Le détroit de Béring"],
    ["Quelle ville française est célèbre pour ses calissons ?", "Aix-en-Provence", "Montélimar", "Nancy", "Cambrai"],
    ["Dans quelle ville se trouve la tour de Pise ?", "Pise", "Florence", "Sienne", "Rome"],
    ["Quel pays est traversé par l'équateur et porte son nom ?", "L'Équateur", "Le Pérou", "La Colombie", "Le Venezuela"]
  ]);

  // ---------- Histoire ----------
  ajouter('Histoire', [
    ["En quelle année Charlemagne a-t-il été couronné empereur ?", "800", "732", "987", "1066"],
    ["Quelle bataille de 1066 a permis à Guillaume le Conquérant de prendre l'Angleterre ?", "Hastings", "Azincourt", "Crécy", "Bouvines"],
    ["Combien de temps a duré la guerre de Cent Ans ?", "Plus de 100 ans (116 ans)", "Exactement 100 ans", "99 ans", "80 ans"],
    ["Quel roi a fait construire le château de Versailles tel qu'on le connaît ?", "Louis XIV", "Louis XIII", "Louis XV", "Henri IV"],
    ["En quelle année Napoléon Bonaparte a-t-il été sacré empereur ?", "1804", "1799", "1815", "1789"],
    ["Quelle date marque l'armistice de la Première Guerre mondiale ?", "Le 11 novembre 1918", "Le 8 mai 1918", "Le 14 juillet 1919", "Le 6 juin 1918"],
    ["Quel jour a eu lieu le débarquement en Normandie ?", "Le 6 juin 1944", "Le 8 mai 1945", "Le 18 juin 1940", "Le 25 août 1944"],
    ["Quel discours célèbre le général de Gaulle a-t-il prononcé à la radio de Londres ?", "L'appel du 18 juin", "Le discours de Bayeux", "Je vous ai compris", "Vive le Québec libre"],
    ["Quelle grande muraille a été construite pour protéger un empire d'Asie ?", "La Grande Muraille de Chine", "Le mur d'Hadrien", "La muraille de Babylone", "Le mur des Lamentations"],
    ["Quel mur romain traversait le nord de l'Angleterre ?", "Le mur d'Hadrien", "Le mur de Berlin", "Le limes du Rhin", "Le mur d'Auguste"],
    ["Quel peuple scandinave pillait les côtes européennes au Moyen Âge ?", "Les Vikings", "Les Huns", "Les Wisigoths", "Les Celtes"],
    ["Quel conquérant a fondé la ville d'Alexandrie en Égypte ?", "Alexandre le Grand", "Jules César", "Ramsès II", "Hannibal"],
    ["Qui était le pharaon dont le tombeau intact a été découvert en 1922 ?", "Toutânkhamon", "Ramsès II", "Khéops", "Akhenaton"],
    ["Quelle pierre a permis de déchiffrer les hiéroglyphes ?", "La pierre de Rosette", "La pierre philosophale", "La pierre de Gizeh", "La table d'émeraude"],
    ["Quel homme a été président de l'Afrique du Sud après 27 ans de prison ?", "Nelson Mandela", "Desmond Tutu", "Frederik de Klerk", "Thabo Mbeki"],
    ["Quel leader indien a prôné la non-violence pour l'indépendance de l'Inde ?", "Gandhi", "Nehru", "Bouddha", "Indira Gandhi"],
    ["En quelle année a eu lieu la révolution russe ?", "1917", "1905", "1921", "1939"],
    ["Quelle expédition a réalisé le premier tour du monde en bateau ?", "Celle de Magellan", "Celle de Christophe Colomb", "Celle de James Cook", "Celle de Jacques Cartier"],
    ["Quel explorateur français a exploré le Saint-Laurent au Canada ?", "Jacques Cartier", "Samuel de Champlain", "La Pérouse", "Bougainville"],
    ["Quelle femme a été la première à recevoir un prix Nobel ?", "Marie Curie", "Rosalind Franklin", "Irène Joliot-Curie", "Simone Veil"],
    ["Quelle loi de 1975 portée par Simone Veil concerne les femmes ?", "La dépénalisation de l'IVG", "Le droit de vote", "Le divorce", "L'égalité des salaires"],
    ["Quel président a fait abolir la peine de mort en France en 1981 ?", "François Mitterrand", "Valéry Giscard d'Estaing", "Jacques Chirac", "Charles de Gaulle"],
    ["Qui a été le premier homme à atteindre le pôle Sud ?", "Roald Amundsen", "Robert Scott", "Ernest Shackleton", "Paul-Émile Victor"],
    ["Quel événement a eu lieu le 11 septembre 2001 à New York ?", "Des attentats contre les tours jumelles", "Un tremblement de terre", "Une panne géante d'électricité", "Un ouragan"],
    ["Quelle chienne soviétique a été le premier animal mis en orbite ?", "Laïka", "Belka", "Strelka", "Lassie"],
    ["Quel roi de France a été fait prisonnier à la bataille de Pavie en 1525 ?", "François Ier", "Henri II", "Louis XII", "Charles VIII"],
    ["En quelle année a été inventée l'imprimerie de Gutenberg, environ ?", "Vers 1450", "Vers 1200", "Vers 1600", "Vers 1050"],
    ["Quel siège célèbre a duré 10 ans selon la légende grecque ?", "Le siège de Troie", "Le siège d'Alésia", "Le siège de Carthage", "Le siège d'Orléans"],
    ["Quelle ruse a permis aux Grecs d'entrer dans Troie ?", "Un cheval de bois", "Un tunnel", "Un faux traité", "Des échelles géantes"],
    ["Quel empereur romain aurait joué de la lyre pendant l'incendie de Rome ?", "Néron", "Caligula", "Auguste", "Trajan"],
    ["Quel chevalier sans peur et sans reproche est un héros français de la Renaissance ?", "Bayard", "Du Guesclin", "Roland", "Lancelot"],
    ["Quel peuple a construit la cité de Machu Picchu ?", "Les Incas", "Les Aztèques", "Les Mayas", "Les Olmèques"],
    ["Quelle était la capitale des Aztèques ?", "Tenochtitlan", "Cuzco", "Chichén Itzá", "Teotihuacan"],
    ["Comment s'appelait la période de tension entre les États-Unis et l'URSS après 1945 ?", "La guerre froide", "La guerre sainte", "La Grande Guerre", "La guerre éclair"],
    ["Quel traité a mis fin à la Première Guerre mondiale avec l'Allemagne ?", "Le traité de Versailles", "Le traité de Rome", "Le traité de Paris", "Le traité de Vienne"],
    ["Quel monument parisien abrite le tombeau de Napoléon ?", "Les Invalides", "Le Panthéon", "Notre-Dame", "L'Arc de triomphe"],
    ["Qui repose sous l'Arc de triomphe à Paris ?", "Le Soldat inconnu", "Napoléon", "Victor Hugo", "Charles de Gaulle"],
    ["Quelle cathédrale parisienne a brûlé en avril 2019 ?", "Notre-Dame de Paris", "Le Sacré-Cœur", "La Sainte-Chapelle", "Saint-Denis"],
    ["Quelle reine a régné sur le Royaume-Uni de 1952 à 2022 ?", "Élisabeth II", "Victoria", "Marie Stuart", "Anne"],
    ["Quel pays a offert la statue de la Liberté aux États-Unis ?", "La France", "Le Royaume-Uni", "L'Espagne", "L'Italie"]
  ]);

  // ---------- Sciences ----------
  ajouter('Sciences', [
    ["Quel scientifique a proposé la théorie de l'évolution des espèces ?", "Charles Darwin", "Gregor Mendel", "Jean-Baptiste Lamarck", "Louis Pasteur"],
    ["Combien font 12 × 12 ?", "144", "124", "132", "156"],
    ["Quelle est la racine carrée de 81 ?", "9", "8", "7", "11"],
    ["Combien de degrés fait la somme des angles d'un triangle ?", "180°", "360°", "90°", "270°"],
    ["Comment appelle-t-on un angle de 90 degrés ?", "Un angle droit", "Un angle plat", "Un angle aigu", "Un angle obtus"],
    ["Combien y a-t-il de centimètres dans un mètre ?", "100", "10", "1 000", "50"],
    ["Combien de grammes dans un kilogramme ?", "1 000", "100", "10 000", "500"],
    ["Quel est le nombre premier pair ?", "2", "4", "0", "1"],
    ["Combien font 15 % de 200 ?", "30", "15", "20", "45"],
    ["Quel est le chiffre romain pour 50 ?", "L", "C", "D", "V"],
    ["Que vaut le chiffre romain M ?", "1 000", "500", "100", "10 000"],
    ["Qu'est-ce qui voyage le plus vite ?", "La lumière", "Le son", "Un avion supersonique", "Une balle de fusil"],
    ["Quelle unité mesure le courant électrique ?", "L'ampère", "Le volt", "Le watt", "L'ohm"],
    ["Quel appareil permet d'observer les très petites choses ?", "Le microscope", "Le télescope", "Le périscope", "Le stéthoscope"],
    ["Qui a inventé l'ampoule électrique pratique et durable ?", "Thomas Edison", "Nikola Tesla", "Benjamin Franklin", "Alessandro Volta"],
    ["Qui a inventé le téléphone (brevet de 1876) ?", "Graham Bell", "Thomas Edison", "Guglielmo Marconi", "Samuel Morse"],
    ["Quels frères américains ont réalisé le premier vol en avion motorisé ?", "Les frères Wright", "Les frères Lumière", "Les frères Montgolfier", "Les frères Ford"],
    ["Que mesure un thermomètre ?", "La température", "La pression", "L'humidité", "Le vent"],
    ["Quelle force nous retient au sol ?", "La gravité", "Le magnétisme", "La force centrifuge", "La friction"],
    ["Quelle est la pierre précieuse la plus dure ?", "Le diamant", "Le rubis", "L'émeraude", "Le saphir"],
    ["De quoi le diamant est-il composé ?", "De carbone", "De silicium", "De quartz", "De fer"],
    ["Comment s'appelle le passage de l'état solide à l'état liquide ?", "La fusion", "L'évaporation", "La condensation", "La sublimation"],
    ["Quel est l'état de l'eau sous forme de vapeur ?", "Gazeux", "Solide", "Liquide", "Plasma"],
    ["Combien de bits y a-t-il dans un octet ?", "8", "4", "10", "16"],
    ["Que signifie le « www » dans les adresses web ?", "World Wide Web", "World Web Wide", "Wide World Web", "Web World Wide"]
  ]);

  // ---------- Espace ----------
  ajouter('Espace', [
    ["Quel astre a été déclassé en « planète naine » en 2006 ?", "Pluton", "Cérès", "La Lune", "Mercure"],
    ["Combien de temps met la Terre pour tourner sur elle-même ?", "Environ 24 heures", "Environ 12 heures", "Environ 365 jours", "Environ 1 semaine"],
    ["Qu'est-ce que le Soleil ?", "Une étoile", "Une planète", "Une comète", "Une galaxie"],
    ["Comment appelle-t-on une étoile filante ?", "Un météore", "Une comète", "Une supernova", "Un quasar"],
    ["Quel phénomène se produit quand la Lune cache le Soleil ?", "Une éclipse solaire", "Une éclipse lunaire", "Un solstice", "Un équinoxe"],
    ["Quelle constellation contient la casserole bien connue ?", "La Grande Ourse", "Orion", "Cassiopée", "Le Scorpion"],
    ["Quelle étoile indique le nord dans le ciel ?", "L'étoile Polaire", "Sirius", "Véga", "Bételgeuse"],
    ["Quelle agence spatiale américaine a mené les missions Apollo ?", "La NASA", "L'ESA", "Roscosmos", "Le CNES"],
    ["Quelle est la plus grande lune de Jupiter ?", "Ganymède", "Io", "Europe", "Titan"],
    ["Comment s'appelle le robot de la NASA qui a atterri sur Mars en 2021 ?", "Perseverance", "Curiosity", "Spirit", "Voyager"],
    ["Que forme une étoile très massive qui s'effondre sur elle-même ?", "Un trou noir", "Une comète", "Un astéroïde", "Une lune"]
  ]);

  // ---------- Corps humain ----------
  ajouter('Corps humain', [
    ["Où se trouve le plus petit os du corps humain ?", "Dans l'oreille", "Dans le pied", "Dans la main", "Dans le nez"],
    ["Quel muscle est le plus puissant par rapport à sa taille ?", "Le masséter (mâchoire)", "Le biceps", "Le cœur", "Le mollet"],
    ["Combien de poumons avons-nous ?", "2", "1", "3", "4"],
    ["Quelle vitamine trouve-t-on beaucoup dans les oranges ?", "La vitamine C", "La vitamine D", "La vitamine K", "La vitamine E"],
    ["Quelle est la température normale du corps humain ?", "Environ 37 °C", "Environ 35 °C", "Environ 39 °C", "Environ 33 °C"],
    ["Combien de sens l'être humain a-t-il traditionnellement ?", "5", "4", "6", "7"],
    ["Comment s'appelle l'os du crâne qui protège le cerveau ?", "La boîte crânienne", "Le sternum", "Le bassin", "L'omoplate"],
    ["Comment s'appelle l'os plat au milieu de la poitrine ?", "Le sternum", "La clavicule", "L'omoplate", "La rotule"],
    ["Comment s'appelle l'os du genou ?", "La rotule", "Le fémur", "Le péroné", "Le talon"],
    ["Que transportent les globules rouges ?", "L'oxygène", "Les microbes", "Le sucre", "L'insuline"],
    ["À quoi servent surtout les globules blancs ?", "À défendre le corps contre les microbes", "À transporter l'oxygène", "À coaguler le sang", "À digérer"],
    ["Combien de vertèbres a environ la colonne vertébrale humaine ?", "33", "12", "50", "70"],
    ["Où se trouvent les papilles gustatives ?", "Sur la langue", "Dans le nez", "Dans les oreilles", "Sur les lèvres"],
    ["Quel organe est le plus gros organe interne du corps ?", "Le foie", "Le cerveau", "Le cœur", "L'estomac"]
  ]);
})(QUIZ_QUESTIONS);
