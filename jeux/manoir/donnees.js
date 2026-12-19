/*
 * Mystère au Manoir — les données : suspects, armes, pièces et plan du manoir.
 * Tout est original (noms, personnages, plan). Les règles sont celles du grand classique du jeu de déduction.
 */
var Fiesta = window.Fiesta || {};
(function (F) {
  'use strict';

  // Le plan : 24 colonnes × 25 rangées. Chaque pièce est un rectangle [x, y, largeur, hauteur].
  // portes : [x, y] d'une case de la pièce, et la case de couloir devant elle [x, y].
  F.MANOIR = {
    LARG: 24, HAUT: 25,
    VICTIME: 'le comte Ambroise de Corvol',

    SUSPECTS: [
      { nom: 'Duchesse Grenat', court: 'Grenat', e: '👑', c: '#d62839', depart: [7, 0] },
      { nom: 'Capitaine Safran', court: 'Safran', e: '🎖️', c: '#f4b400', depart: [16, 0] },
      { nom: 'Madame Ivoire', court: 'Ivoire', e: '🦢', c: '#efe8d8', depart: [23, 13] },
      { nom: 'Docteur Sauge', court: 'Sauge', e: '🩺', c: '#2e9e55', depart: [16, 24] },
      { nom: 'Baronne Azur', court: 'Azur', e: '💎', c: '#2f6fd6', depart: [7, 24] },
      { nom: 'Abbé Lilas', court: 'Lilas', e: '📿', c: '#9b59c9', depart: [0, 7] }
    ],

    ARMES: [
      { nom: 'Dague', avec: 'la dague', e: '🗡️' },
      { nom: 'Fiole de poison', avec: 'la fiole de poison', e: '🧪' },
      { nom: 'Pistolet de duel', avec: 'le pistolet de duel', e: '🔫' },
      { nom: 'Buste en marbre', avec: 'le buste en marbre', e: '🗿' },
      { nom: 'Cordon de rideau', avec: 'le cordon de rideau', e: '🪢' },
      { nom: 'Hache ancienne', avec: 'la hache ancienne', e: '🪓' }
    ],

    // sol : couleur du parquet / carrelage ; motif : 'damier' | 'lames' | 'tapis' | 'dalles'
    PIECES: [
      { nom: 'Cuisine', d: 'dans la cuisine', e: '🍳', r: [0, 0, 6, 6], sol: '#c9c2b0', sol2: '#a99f88', motif: 'damier',
        portes: [[5, 4, 6, 4], [3, 5, 3, 6]], passage: 8 },
      { nom: 'Salle de musique', d: 'dans la salle de musique', e: '🎹', r: [8, 0, 8, 7], sol: '#8a5a3b', sol2: '#744a30', motif: 'lames',
        portes: [[8, 3, 7, 3], [15, 3, 16, 3], [11, 6, 11, 7], [12, 6, 12, 7]] },
      { nom: 'Orangerie', d: "dans l'orangerie", e: '🍊', r: [18, 0, 6, 6], sol: '#9bbf7a', sol2: '#86ab66', motif: 'dalles',
        portes: [[18, 4, 17, 4], [20, 5, 20, 6]], passage: 6 },
      { nom: 'Galerie des portraits', d: 'dans la galerie des portraits', e: '🖼️', r: [0, 9, 6, 6], sol: '#7b2d3b', sol2: '#692533', motif: 'tapis',
        portes: [[2, 9, 2, 8], [5, 10, 6, 10], [5, 13, 6, 13]] },
      { nom: 'Fumoir', d: 'dans le fumoir', e: '🚬', r: [18, 8, 6, 5], sol: '#5b4636', sol2: '#4d3b2d', motif: 'lames',
        portes: [[18, 9, 17, 9], [20, 12, 20, 13]] },
      { nom: "Salle d'armes", d: "dans la salle d'armes", e: '🛡️', r: [18, 14, 6, 5], sol: '#8e8e8e', sol2: '#7a7a7a', motif: 'dalles',
        portes: [[21, 14, 21, 13], [18, 16, 17, 16]] },
      { nom: 'Chapelle', d: 'dans la chapelle', e: '⛪', r: [0, 18, 6, 7], sol: '#5b6b8c', sol2: '#4c5a78', motif: 'damier',
        portes: [[2, 18, 2, 17], [5, 20, 6, 20]], passage: 2 },
      { nom: 'Bibliothèque', d: 'dans la bibliothèque', e: '📚', r: [8, 18, 8, 7], sol: '#6b4a2b', sol2: '#5a3d22', motif: 'lames',
        portes: [[11, 18, 11, 17], [12, 18, 12, 17], [8, 21, 7, 21], [15, 21, 16, 21]] },
      { nom: 'Observatoire', d: "dans l'observatoire", e: '🔭', r: [18, 20, 6, 5], sol: '#27315a', sol2: '#1f2749', motif: 'tapis',
        portes: [[18, 22, 17, 22], [21, 20, 21, 19]], passage: 0 }
    ],

    // Le grand escalier au centre (on ne peut pas y aller), avec le dossier secret.
    CENTRE: [9, 9, 6, 7],
    // Cases du bord qui ne sont pas du couloir.
    VIDES: [[6, 0], [17, 0], [0, 6], [0, 8], [0, 15], [0, 17], [23, 6], [23, 7], [23, 19], [6, 24], [17, 24], [8, 7], [15, 7], [8, 17], [15, 17]]
  };
})(Fiesta);
