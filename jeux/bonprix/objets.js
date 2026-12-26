/*
 * Le Bon Prix : objets et vrais prix, relevés chez le vendeur officiel (ou une source sérieuse) en décembre 2026.
 * groupe : deux objets du même groupe ne tombent jamais dans la même partie.
 * Pour en ajouter : nom, detail (une phrase courte), emoji, prix (en euros), source, date.
 */
window.BONPRIX_OBJETS = [
  // Déjà joués au Réveillon Fou (ils passent après les nouveaux)
  { nom: 'Thermomix TM7', detail: 'Le robot cuiseur dernier modèle', emoji: '🍲', prix: 1599, source: 'Vorwerk (vorwerk.com)', date: '23/12/2026' },
  { nom: 'LEGO Titanic', detail: 'La maquette de 9 090 pièces, 1,35 m de long', emoji: '🚢', prix: 679.99, source: 'LEGO (lego.com)', date: '23/12/2026', groupe: 'lego' },
  { nom: 'PlayStation 5 Pro', detail: 'La console de Sony, 2 To', emoji: '🎮', prix: 899.99, source: 'PlayStation Direct', date: 'octobre 2026', groupe: 'console' },
  { nom: 'Nintendo Switch 2', detail: 'La console seule, sans jeu', emoji: '🕹️', prix: 449.99, source: 'Cdiscount', date: 'décembre 2026', groupe: 'console' },
  { nom: 'AirPods Pro 3', detail: 'Les écouteurs sans fil d\'Apple', emoji: '🎧', prix: 249, source: 'Apple (apple.com/fr)', date: '20/12/2026' },
  { nom: 'Bûche glacée Poudlard Express', detail: 'La bûche de Noël Harry Potter, 8 parts', emoji: '🍰', prix: 24.99, source: 'Picard', date: 'novembre 2026' },
  { nom: 'Peluche requin BLÅHAJ', detail: 'Le grand requin en peluche de 100 cm', emoji: '🦈', prix: 24.99, source: 'IKEA France (ikea.com/fr)', date: 'octobre 2026', groupe: 'ikea' },
  { nom: 'Un timbre Lettre verte', detail: 'Pour une lettre jusqu\'à 20 g, en France', emoji: '✉️', prix: 1.52, source: 'La Poste (laposte.fr)', date: 'tarif 2026' },
  { nom: 'Un passe Navigo d\'un mois', detail: 'Métro, bus et RER à volonté en Île-de-France', emoji: '🚇', prix: 90.80, source: 'Île-de-France Mobilités', date: 'tarif 2026', groupe: 'navigo' },
  // Nouveaux (Noël 2026)
  { nom: 'iPhone 17 Pro', detail: 'Le dernier iPhone, version 256 Go', emoji: '📱', prix: 1329, source: 'prix Apple France (TechRadar)', date: '2026', groupe: 'iphone' },
  { nom: 'iPhone 17', detail: 'L\'iPhone « normal », version 256 Go', emoji: '🍏', prix: 969, source: 'prix Apple France (TechRadar)', date: '2026', groupe: 'iphone' },
  { nom: 'Tour Eiffel : le sommet', detail: 'Un billet adulte jusqu\'en haut, en ascenseur', emoji: '🗼', prix: 36.70, source: 'tarifs officiels 2026 (tarifs.org)', date: 'décembre 2026', groupe: 'eiffel' },
  { nom: 'Tour Eiffel à pied', detail: 'Un billet adulte jusqu\'au 2e étage, par les escaliers', emoji: '🪜', prix: 14.80, source: 'tarifs officiels 2026 (tarifs.org)', date: 'décembre 2026', groupe: 'eiffel' },
  { nom: 'Un ticket de métro parisien', detail: 'Un seul trajet, plein tarif', emoji: '🎫', prix: 2.55, source: 'Île-de-France Mobilités', date: 'tarif 2026', groupe: 'navigo' },
  { nom: 'Le musée du Louvre', detail: 'Un billet adulte, pour un Français ou un Européen', emoji: '🖼️', prix: 22, source: 'Musée du Louvre (tarifs.org)', date: 'tarif 2026' },
  { nom: 'Renault Clio neuve', detail: 'La nouvelle Clio 6, version de base', emoji: '🚗', prix: 19900, source: 'Renault (actu-automobile.com)', date: '2026', groupe: 'voiture' },
  { nom: 'Tesla Model Y', detail: 'La version d\'entrée de gamme, neuve, avant les aides', emoji: '⚡', prix: 40990, source: 'configurateur Tesla France (tesla-mag.com)', date: '20/11/2026', groupe: 'voiture' },
  { nom: 'Netflix sans pub', detail: 'Un mois d\'abonnement Standard', emoji: '🍿', prix: 14.99, source: 'Netflix (selectra.info)', date: '08/12/2026', groupe: 'abonnement' },
  { nom: 'Spotify Premium', detail: 'Un mois d\'abonnement Personnel, après l\'essai gratuit', emoji: '🎵', prix: 12.14, source: 'Spotify (spotify.com/fr)', date: 'octobre 2026', groupe: 'abonnement' },
  { nom: 'Un passeport', detail: 'Le timbre fiscal pour un passeport d\'adulte, photo fournie', emoji: '🛂', prix: 86, source: 'service-public.gouv.fr', date: 'août 2026' },
  { nom: 'Petit excès de vitesse', detail: 'L\'amende pour moins de 20 km/h de trop, sur la route (hors ville)', emoji: '🚓', prix: 68, source: 'service-public.gouv.fr', date: 'décembre 2026', groupe: 'amende' },
  { nom: 'Petit excès de vitesse en ville', detail: 'L\'amende pour moins de 20 km/h de trop, en agglomération', emoji: '🚨', prix: 135, source: 'service-public.gouv.fr', date: 'décembre 2026', groupe: 'amende' },
  { nom: 'Bibliothèque BILLY', detail: 'La célèbre bibliothèque IKEA, blanche, 2,02 m de haut', emoji: '📚', prix: 59.99, source: 'IKEA France (ikea.com/fr)', date: 'décembre 2026', groupe: 'ikea' },
  { nom: 'Étagère KALLAX', detail: 'Le cube IKEA à 4 cases, blanc, 77 × 77 cm', emoji: '🗄️', prix: 34.99, source: 'IKEA France (ikea.com/fr)', date: 'décembre 2026', groupe: 'ikea' },
  { nom: 'LEGO Faucon Millenium', detail: 'Le grand vaisseau Star Wars de 7 541 pièces', emoji: '🚀', prix: 849.99, source: 'LEGO (lego.com)', date: '25/12/2026', groupe: 'lego' },
  { nom: 'Astérix en Lusitanie', detail: 'Le dernier album d\'Astérix, en librairie', emoji: '📖', prix: 10.99, source: 'Fnac', date: '2025' },
  { nom: 'Tesla Model 3', detail: 'La berline électrique, version de base, avant les aides', emoji: '🔋', prix: 36990, source: 'configurateur Tesla France (tesla-mag.com)', date: '20/11/2026', groupe: 'voiture' },
  { nom: 'Navigo à la semaine', detail: 'Métro, bus et RER à volonté pendant une semaine', emoji: '🚌', prix: 32.40, source: 'Île-de-France Mobilités', date: 'tarif 2026', groupe: 'navigo' }
];
