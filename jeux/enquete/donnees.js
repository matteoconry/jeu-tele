/*
 * Enquête — les données : suspects, lieux des affaires, traces et empreintes, et les phrases des indices.
 * Tout est original. Pour enrichir le jeu, il suffit d'ajouter des lignes ici.
 * Dans les phrases : {X} = prénom du suspect, {Y} = prénom d'un autre suspect,
 * {e} = « e » si le suspect est une femme, {d} = « dans la serre », « au foyer »…
 */
var Fiesta = window.Fiesta || {};
(function (F) {
  'use strict';
  function lieu(court, d, e) { return { court: court, d: d, e: e }; }

  F.ENQUETE = {
    SUSPECTS: [
      { p: 'Agathe', n: 'Dumoulin', e: '👩‍🦳', r: 'la tante fortunée', f: 1 },
      { p: 'Basile', n: 'Ferrand', e: '👨‍🍳', r: 'le chef cuisinier' },
      { p: 'Céleste', n: 'Morin', e: '👩‍🎨', r: 'la peintre', f: 1 },
      { p: 'Désiré', n: 'Lacombe', e: '👨‍🌾', r: 'le jardinier' },
      { p: 'Éloïse', n: 'Vasseur', e: '👩‍💼', r: 'la notaire', f: 1 },
      { p: 'Firmin', n: 'Rochard', e: '🤵', r: 'le majordome' },
      { p: 'Gisèle', n: 'Arnoux', e: '👵', r: 'la gouvernante', f: 1 },
      { p: 'Hector', n: 'Valade', e: '👴', r: 'le colonel en retraite' },
      { p: 'Jules', n: 'Perrin', e: '🧑‍🎤', r: 'le neveu musicien' },
      { p: 'Louise', n: 'Carmant', e: '👩‍🔬', r: 'la chimiste', f: 1 },
      { p: 'Maxence', n: 'Doré', e: '🧑‍💼', r: "l'associé ruiné" },
      { p: 'Noémie', n: 'Sabatier', e: '💃', r: 'la danseuse étoile', f: 1 },
      { p: 'Octave', n: 'Brune', e: '👨‍🏫', r: 'le vieux professeur' },
      { p: 'Rose', n: 'Lemaire', e: '👩‍⚕️', r: 'la médecin de famille', f: 1 }
    ],

    DECORS: [
      {
        titre: 'Le Manoir de Valombre', teinte: '#5e1f2c',
        recit: "Le baron Edmond de Valombre a été retrouvé sans vie pendant sa fête d'anniversaire.",
        lieux: [lieu('Bibliothèque', 'dans la bibliothèque', '📚'), lieu('Serre', 'dans la serre', '🪴'),
          lieu('Cuisine', 'dans la cuisine', '🍳'), lieu('Salon de musique', 'dans le salon de musique', '🎹'),
          lieu('Cave à vin', 'dans la cave à vin', '🍷'), lieu('Observatoire', "dans l'observatoire", '🔭'),
          lieu('Salle de billard', 'dans la salle de billard', '🎱')]
      },
      {
        titre: "Le Train de nuit Étoile Polaire", teinte: '#1f3a5e',
        recit: 'Le banquier Rodolphe Kessel a été retrouvé sans vie en pleine nuit, entre deux gares.',
        lieux: [lieu('Wagon-restaurant', 'dans le wagon-restaurant', '🍽️'), lieu('Voiture-bar', 'dans la voiture-bar', '🍸'),
          lieu('Salon panoramique', 'dans le salon panoramique', '🌌'), lieu('Fourgon à bagages', 'dans le fourgon à bagages', '🧳'),
          lieu('Compartiment n° 7', 'dans le compartiment n° 7', '🛏️'), lieu('Locomotive', 'dans la locomotive', '🚂'),
          lieu('Salon de jeux', 'dans le salon de jeux', '🃏')]
      },
      {
        titre: 'Le Théâtre des Lumières', teinte: '#5e3a1f',
        recit: 'La cantatrice Olympe Saint-Clair a été retrouvée sans vie le soir de la première.',
        lieux: [lieu('Loge de la star', 'dans la loge de la star', '💄'), lieu('Coulisses', 'dans les coulisses', '🎭'),
          lieu("Fosse d'orchestre", "dans la fosse d'orchestre", '🎻'), lieu('Balcon', 'sur le balcon', '🎟️'),
          lieu('Atelier des costumes', "dans l'atelier des costumes", '🧵'), lieu('Foyer', 'au foyer', '🥂'),
          lieu('Passerelle des cintres', 'sur la passerelle des cintres', '🪢')]
      },
      {
        titre: "L'Hôtel des Cimes", teinte: '#1f4a55',
        recit: "Le promoteur Gaspard Lenoir a été retrouvé sans vie, alors que la neige bloquait l'hôtel.",
        lieux: [lieu('Hall', 'dans le hall', '🛎️'), lieu('Spa', 'au spa', '♨️'), lieu('Local à skis', 'dans le local à skis', '🎿'),
          lieu('Bar du sommet', 'au bar du sommet', '🍹'), lieu('Chaufferie', 'dans la chaufferie', '🔥'),
          lieu('Terrasse enneigée', 'sur la terrasse enneigée', '❄️'), lieu('Salle des trophées', 'dans la salle des trophées', '🏆')]
      },
      {
        titre: 'Le Musée de minuit', teinte: '#3d2a5e',
        recit: 'Le conservateur Anatole Vigier a été retrouvé sans vie après la fermeture du musée.',
        lieux: [lieu('Salle égyptienne', 'dans la salle égyptienne', '🏺'), lieu('Galerie des tableaux', 'dans la galerie des tableaux', '🖼️'),
          lieu('Salle des armures', 'dans la salle des armures', '🛡️'), lieu('Réserve', 'dans la réserve', '📦'),
          lieu('Salle des fossiles', 'dans la salle des fossiles', '🦴'), lieu('Café du musée', 'au café du musée', '☕'),
          lieu('Toit-terrasse', 'sur le toit-terrasse', '🌙')]
      }
    ],

    // Ce que les joueurs doivent découvrir.
    CATEGORIES: {
      lieu: { e: '📍', nom: 'le lieu du crime' },
      trace: { e: '🔍', nom: 'la trace laissée' },
      pas: { e: '👣', nom: "l'empreinte de pas" }
    },

    TRACES: [
      { crime: 'Une odeur de tabac à pipe flotte encore autour du corps.', eq: '{X} fume la pipe à longueur de journée.', neq: "{X} ne supporte pas l'odeur du tabac." },
      { crime: 'Le col de la victime sent le parfum à la rose.', eq: '{X} se parfume toujours à la rose.', neq: '{X} est allergique à tous les parfums.' },
      { crime: 'Il y a de la peinture bleue fraîche sur la poignée de la porte.', eq: '{X} a les doigts tachés de peinture bleue.', neq: "{X} n'a pas touché un pinceau depuis des années." },
      { crime: 'Des traces de terre fraîche salissent le tapis près du corps.', eq: '{X} a rempoté des plantes : ses mains sont pleines de terre.', neq: "{X} a les mains impeccables, sans un grain de terre." },
      { crime: 'Une fine poussière de farine recouvre la table près du corps.', eq: '{X} a les manches couvertes de farine.', neq: "{X} n'a pas approché un sac de farine de la soirée." },
      { crime: 'Des gouttes de cire rouge tachent le parquet.', eq: '{X} se promenait avec un bougeoir à bougies rouges.', neq: "{X} n'avait pas de bougie, seulement une lampe de poche." },
      { crime: "Une tache d'encre violette marque la manche de la victime.", eq: "{X} a les doigts tachés d'encre violette.", neq: "{X} n'écrit qu'au crayon, jamais à l'encre." }
    ],

    PAS: [
      { crime: 'Une empreinte de grosse botte à crampons a été relevée près du corps.', eq: '{X} porte de grosses bottes à crampons.', neq: '{X} ne porte jamais de bottes.' },
      { crime: 'Une empreinte de talon aiguille a été relevée près du corps.', eq: '{X} porte des talons aiguilles ce soir.', neq: '{X} ne porte jamais de talons.' },
      { crime: 'La trace d\'un chausson en laine a été relevée près du corps.', eq: '{X} se promène en chaussons de laine.', neq: "{X} n'a pas de chaussons dans ses bagages." },
      { crime: 'Une empreinte de chaussure vernie à semelle lisse a été relevée près du corps.', eq: '{X} porte des chaussures vernies toutes neuves.', neq: "{X} n'a jamais porté de chaussures vernies." },
      { crime: 'Une empreinte de basket à petits losanges a été relevée près du corps.', eq: '{X} porte des baskets à semelle à petits losanges.', neq: "{X} n'a pas emporté de baskets." }
    ],

    CRIME_LIEU: ['Le corps a été découvert {d}. Il n\'a pas été déplacé.', "D'après le médecin, le crime a eu lieu {d}."],
    EQ_LIEU: ['{X} est resté{e} {d} toute la soirée.', 'Un témoin a vu {X} {d} au moment du crime.',
      '{X} jure être resté{e} {d}, et un témoin le confirme.', 'On a entendu {X} discuter {d} à l\'heure du crime.'],
    NEQ_LIEU: ["{X} n'a pas mis les pieds {d} de toute la soirée.", "{X} n'a jamais pu entrer {d} : on lui avait refusé la clé."],
    MEME: ["{X} n'a pas quitté {Y} d'une semelle de toute la soirée.", '{X} a passé toute la soirée à bavarder avec {Y}, sans bouger.']
  };
})(Fiesta);
