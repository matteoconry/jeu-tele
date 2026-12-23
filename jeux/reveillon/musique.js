/*
 * Le Réveillon Fou : musique et bruitages, tout est synthétisé dans le navigateur (aucun fichier).
 * Les airs sont des mélodies du domaine public (chants de Noël anciens, musique classique, comptines).
 * Notation : "NOTE+OCTAVE:DURÉE" en temps (1 = une noire), "R:1" = silence. Ex. "C#4:0.5".
 */
var RF_AIRS = {
  // Musique de fond (boîte à musique) : ces airs ne tombent jamais au blind test.
  fond: [
    { titre: 'Vive le vent', tempo: 190, notes: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4' },
    { titre: 'Douce nuit', tempo: 120, notes: 'G4:1.5 A4:0.5 G4:1 E4:3 G4:1.5 A4:0.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:0.5 A4:1 G4:1.5 A4:0.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:0.5 A4:1 G4:1.5 A4:0.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:0.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:0.5 D4:1 C4:6' },
    { titre: 'Mon beau sapin', tempo: 110, notes: 'G3:1 C4:0.75 C4:0.25 C4:1.5 D4:0.5 E4:0.75 E4:0.25 E4:1.5 E4:0.5 D4:0.5 E4:0.5 F4:1 B3:1 D4:1 C4:2 G4:0.5 G4:0.5 E4:0.5 A4:1.5 G4:0.5 G4:0.5 F4:0.5 F4:1.5 F4:0.5 F4:0.5 D4:0.5 G4:1.5 F4:0.5 F4:0.5 E4:0.5 E4:2 G3:1 C4:0.75 C4:0.25 C4:1.5 D4:0.5 E4:0.75 E4:0.25 E4:1.5 E4:0.5 D4:0.5 E4:0.5 F4:1 B3:1 D4:1 C4:3' },
    { titre: 'We Wish You a Merry Christmas', tempo: 170, notes: 'D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1 E4:1 A4:1 A4:0.5 B4:0.5 A4:0.5 G4:0.5 F#4:1 D4:1 D4:1 B4:1 B4:0.5 C5:0.5 B4:0.5 A4:0.5 G4:1 E4:1 D4:0.5 D4:0.5 E4:1 A4:1 F#4:1 G4:3' }
  ],
  // Blind test : cat = noel | classique | populaire
  blind: [
    { cat: 'noel', titre: 'Deck the Halls', info: 'Chant de Noël gallois, XVIIIe siècle', tempo: 150, notes: 'G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2 G4:1.5 F4:0.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4:1 B3:1 C4:2' },
    { cat: 'noel', titre: 'Joy to the World', info: 'Chant de Noël anglais, 1839', tempo: 150, notes: 'C5:2 B4:1.5 A4:0.5 G4:3 F4:1 E4:2 D4:2 C4:3 G4:1 A4:3 A4:1 B4:3 B4:1 C5:6' },
    { cat: 'noel', titre: 'Peuple fidèle (Adeste Fideles)', info: 'Chant de Noël, XVIIIe siècle', tempo: 140, notes: 'G4:1 G4:2 D4:1 G4:1 A4:2 D4:2 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 G4:1 G4:2 F#4:1 E4:1 F#4:1 G4:1 A4:1 B4:1 F#4:2 E4:1.5 D4:0.5 D4:4' },
    { cat: 'classique', titre: 'L\'Hymne à la joie', info: 'Beethoven, 9e symphonie, 1824', tempo: 150, notes: 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2' },
    { cat: 'classique', titre: 'La Lettre à Élise', info: 'Beethoven, vers 1810', tempo: 120, notes: 'E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 G#4:0.5 B4:0.5 C5:1.5 E4:0.5 E5:0.5 D#5:0.5 E5:0.5 D#5:0.5 E5:0.5 B4:0.5 D5:0.5 C5:0.5 A4:1.5 C4:0.5 E4:0.5 A4:0.5 B4:1.5 E4:0.5 C5:0.5 B4:0.5 A4:2' },
    { cat: 'classique', titre: 'La Marche turque', info: 'Mozart, vers 1783', tempo: 100, notes: 'B4:0.25 A4:0.25 G#4:0.25 A4:0.25 C5:1 D5:0.25 C5:0.25 B4:0.25 C5:0.25 E5:1 F5:0.25 E5:0.25 D#5:0.25 E5:0.25 B5:0.25 A5:0.25 G#5:0.25 A5:0.25 B5:0.25 A5:0.25 G#5:0.25 A5:0.25 C6:2 A5:0.5 C6:0.5 B5:0.5 A5:0.5 G5:0.5 A5:0.5 B5:0.5 A5:0.5 G5:0.5 A5:0.5 B5:0.5 A5:0.5 G5:0.5 F#5:0.5 E5:1' },
    { cat: 'classique', titre: 'Une petite musique de nuit', info: 'Mozart, 1787', tempo: 130, notes: 'G4:1 R:0.5 D4:0.5 G4:1 R:0.5 D4:0.5 G4:0.5 D4:0.5 G4:0.5 B4:0.5 D5:2 C5:1 R:0.5 A4:0.5 C5:1 R:0.5 A4:0.5 C5:0.5 A4:0.5 F#4:0.5 A4:0.5 D4:2' },
    { cat: 'classique', titre: 'Le Beau Danube bleu', info: 'Johann Strauss fils, 1867', tempo: 170, notes: 'C4:1 C4:1 E4:1 G4:1 G4:2 G5:1 G5:2 E5:1 E5:2 C4:1 C4:1 E4:1 G4:1 G4:2 G5:1 G5:2 F5:1 F5:2 B3:1 B3:1 D4:1 A4:1 A4:2 A5:1 A5:2 F5:1 F5:2' },
    { cat: 'classique', titre: 'Le Lac des cygnes', info: 'Tchaïkovski, 1877', tempo: 100, notes: 'B4:3 E4:0.5 F#4:0.5 G4:0.5 A4:0.5 B4:1.5 G4:0.5 B4:1.5 G4:0.5 B4:1.5 E4:0.5 G4:0.5 E4:0.5 C4:0.5 G4:0.5 E4:3' },
    { cat: 'classique', titre: 'Carmen : l\'Habanera', info: 'Bizet, 1875', tempo: 100, notes: 'D5:1.5 C#5:0.5 C5:1 C5:1 B4:0.75 A#4:0.25 A4:1 G#4:1 G4:1 F4:0.75 E4:0.25 F4:1 E4:2 D5:1.5 C#5:0.5 C5:1 C5:1 B4:0.75 A#4:0.25 A4:1 G#4:1 G4:1 F4:0.75 E4:0.25 F4:1 E4:2' },
    { cat: 'classique', titre: 'Carmen : l\'air du Toréador', info: 'Bizet, 1875', tempo: 110, notes: 'C5:1 D5:0.75 C5:0.25 A4:1 A4:1 A4:0.75 G4:0.25 A4:0.75 A#4:0.25 A4:2 A#4:1 G4:0.75 C5:0.25 A4:2 F4:1 D4:0.75 G4:0.25 C4:2' },
    { cat: 'classique', titre: 'Le Printemps (Les Quatre Saisons)', info: 'Vivaldi, 1725', tempo: 110, notes: 'E4:1 G#4:0.5 G#4:0.5 G#4:0.5 F#4:0.25 E4:0.25 B4:2 B4:0.25 A4:0.25 G#4:0.5 G#4:0.5 G#4:0.5 F#4:0.25 E4:0.25 B4:2 B4:0.25 A4:0.25 G#4:0.5 A4:0.5 B4:0.5 A4:0.5 G#4:1 F#4:1' },
    { cat: 'classique', titre: 'La Berceuse de Brahms', info: 'Brahms, 1868', tempo: 120, notes: 'E4:0.5 E4:0.5 G4:2 E4:0.5 E4:0.5 G4:2 E4:0.5 G4:0.5 C5:1 B4:1.5 A4:0.5 A4:1 G4:1 D4:0.5 E4:0.5 F4:1 D4:1 D4:0.5 E4:0.5 F4:2 D4:0.5 F4:0.5 B4:0.5 A4:0.5 G4:1 B4:1 C5:2' },
    { cat: 'classique', titre: 'Dans l\'antre du roi de la montagne', info: 'Grieg, Peer Gynt, 1875', tempo: 140, notes: 'A3:0.5 B3:0.5 C4:0.5 D4:0.5 E4:0.5 C4:0.5 E4:1 D#4:0.5 B3:0.5 D#4:1 D4:0.5 A#3:0.5 D4:1 A3:0.5 B3:0.5 C4:0.5 D4:0.5 E4:0.5 C4:0.5 E4:0.5 A4:0.5 G4:0.5 E4:0.5 C4:0.5 E4:0.5 G4:2' },
    { cat: 'classique', titre: 'Ainsi parlait Zarathoustra', info: 'Richard Strauss, 1896 (le film 2001)', tempo: 70, notes: 'C4:3 G4:3 C5:3 E5:0.75 D#5:4' },
    { cat: 'classique', titre: 'Le Canon de Pachelbel', info: 'Pachelbel, vers 1680', tempo: 90, notes: 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:1 C#5:1 B4:1 C#5:1 F#5:1 A5:1 B5:1 G5:1' },
    { cat: 'classique', titre: 'Greensleeves', info: 'Chanson anglaise, XVIe siècle', tempo: 150, notes: 'A4:1 C5:2 D5:1 E5:1.5 F5:0.5 E5:1 D5:2 B4:1 G4:1.5 A4:0.5 B4:1 C5:2 A4:1 A4:1.5 G#4:0.5 A4:1 B4:2 G#4:1 E4:2' },
    { cat: 'populaire', titre: 'Frère Jacques', info: 'Comptine, XVIIIe siècle', tempo: 140, notes: 'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4:1 C4:1 C4:1 G3:1 C4:2' },
    { cat: 'populaire', titre: 'Au clair de la lune', info: 'Chanson populaire, XVIIIe siècle', tempo: 120, notes: 'C4:1 C4:1 C4:1 D4:1 E4:2 D4:2 C4:1 E4:1 D4:1 D4:1 C4:4' },
    { cat: 'populaire', titre: 'Joyeux anniversaire', info: 'Chanson américaine, 1893', tempo: 120, notes: 'G4:0.75 G4:0.25 A4:1 G4:1 C5:1 B4:2 G4:0.75 G4:0.25 A4:1 G4:1 D5:1 C5:2 G4:0.75 G4:0.25 G5:1 E5:1 C5:1 B4:1 A4:1 F5:0.75 F5:0.25 E5:1 C5:1 D5:1 C5:2' },
    { cat: 'populaire', titre: 'La Marseillaise', info: 'Rouget de Lisle, 1792', tempo: 110, notes: 'D4:0.75 D4:0.25 D4:0.5 G4:1 G4:1 A4:1 A4:1 D5:1.5 B4:0.5 G4:0.75 G4:0.25 B4:0.75 G4:0.25 E4:1 C5:2 A4:0.75 F#4:0.25 G4:2' },
    { cat: 'populaire', titre: 'La Cucaracha', info: 'Chanson mexicaine traditionnelle', tempo: 150, notes: 'C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1 C4:0.5 C4:0.5 C4:0.5 F4:1.5 A4:1 F4:0.5 F4:0.5 E4:0.5 E4:0.5 D4:0.5 D4:0.5 C4:2' },
    { cat: 'populaire', titre: 'Oh When the Saints', info: 'Chant traditionnel américain', tempo: 170, notes: 'C4:1 E4:1 F4:1 G4:4 C4:1 E4:1 F4:1 G4:4 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:4' },
    { cat: 'populaire', titre: 'Ah ! vous dirai-je, maman', info: 'Comptine, XVIIIe siècle', tempo: 130, notes: 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2' },
    { cat: 'populaire', titre: 'Bella ciao', info: 'Chant populaire italien', tempo: 150, notes: 'E4:0.5 A4:0.5 B4:0.5 C5:0.5 A4:2 E4:0.5 A4:0.5 B4:0.5 C5:0.5 A4:2 E4:0.5 A4:0.5 B4:0.5 C5:1 B4:0.5 A4:0.5 C5:1 B4:0.5 A4:0.5 E5:1 E5:1 E5:0.5 D5:0.5 E5:0.5 F5:0.5 F5:2' },
    { cat: 'populaire', titre: 'Korobeïniki (la musique de Tetris)', info: 'Chanson populaire russe, 1861', tempo: 150, notes: 'E5:1 B4:0.5 C5:0.5 D5:1 C5:0.5 B4:0.5 A4:1 A4:0.5 C5:0.5 E5:1 D5:0.5 C5:0.5 B4:1.5 C5:0.5 D5:1 E5:1 C5:1 A4:1 A4:2' }
  ]
};

var RF_SON = (function () {
  'use strict';
  var ctx = null, maitre = null, echo = null, bruit = null;
  var actif = function () { return true; };
  var fondEnCours = null, fondVolume = 1, fondCoupe = false, airEnCours = null;

  function demarrer() {
    if (ctx) { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); return ctx; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    maitre = ctx.createGain(); maitre.gain.value = 0.9; maitre.connect(ctx.destination);
    // Petit écho chaleureux (pas de réverbération lourde : la télé doit rester fluide).
    echo = ctx.createDelay(1); echo.delayTime.value = 0.27;
    var retour = ctx.createGain(); retour.gain.value = 0.22;
    var mouille = ctx.createGain(); mouille.gain.value = 0.18;
    echo.connect(retour); retour.connect(echo); echo.connect(mouille); mouille.connect(maitre);
    var n = ctx.sampleRate;
    bruit = ctx.createBuffer(1, n, n);
    var d = bruit.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { if (ctx && ctx.state === 'suspended') ctx.resume(); }); });

  var NOMS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(n) {
    var m = /^([A-G])([#b]?)(\d)$/.exec(n);
    if (!m) return 0;
    var midi = 12 * (+m[3] + 1) + NOMS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  function lire(air) {
    if (air._notes) return air._notes;
    var t = 0, l = [];
    air.notes.split(/\s+/).forEach(function (tok) {
      var p = tok.split(':'), d = parseFloat(p[1]) || 1;
      if (p[0] !== 'R') l.push({ f: freq(p[0]), t: t, d: d });
      t += d;
    });
    air._notes = l; air._duree = t;
    return l;
  }

  // Une note : timbre piano (triangle + harmonique) ou boîte à musique (sinus brillant, plus aigu).
  function note(sortie, f, t0, d, vol, timbre) {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    var boite = timbre === 'boite';
    o1.type = boite ? 'sine' : 'triangle';
    o2.type = 'sine';
    o1.frequency.value = boite ? f * 2 : f;
    o2.frequency.value = boite ? f * 6 : f * 2;
    g2.gain.value = boite ? 0.12 : 0.28;
    var fin = t0 + Math.min(boite ? 1.6 : d * 1.3 + 0.35, 2.6);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(vol * (boite ? 0.3 : 0.55), t0 + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, fin);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(sortie);
    o1.start(t0); o2.start(t0); o1.stop(fin + 0.05); o2.stop(fin + 0.05);
    return [o1, o2];
  }

  // Joue un air. Renvoie {arreter(), duree}.
  function jouerAir(air, opts) {
    opts = opts || {};
    if (!actif() || !demarrer()) return { arreter: function () {}, duree: 0 };
    var notes = lire(air), noire = 60 / (air.tempo || 120) * (opts.vitesse || 1);
    var sortie = ctx.createGain(); sortie.gain.value = 1;
    sortie.connect(maitre); sortie.connect(echo);
    var t0 = ctx.currentTime + 0.08, oscs = [];
    var vol = opts.volume || 0.22;
    notes.forEach(function (n) { oscs = oscs.concat(note(sortie, n.f, t0 + n.t * noire, n.d * noire, vol, opts.timbre)); });
    // Basse discrète sur les temps forts (sauf boîte à musique).
    if (opts.timbre !== 'boite') {
      notes.forEach(function (n, i) {
        if (n.d >= 1 || i % 4 === 0) {
          var b = n.f; while (b > 140) b /= 2;
          oscs = oscs.concat(note(sortie, b, t0 + n.t * noire, n.d * noire, vol * 0.35, 'piano'));
        }
      });
    }
    var h = {
      duree: air._duree * noire,
      arreter: function () {
        try {
          sortie.gain.setValueAtTime(sortie.gain.value, ctx.currentTime);
          sortie.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
        } catch (e) {}
        setTimeout(function () { oscs.forEach(function (o) { try { o.stop(); } catch (e) {} }); try { sortie.disconnect(); } catch (e) {} }, 320);
      }
    };
    return h;
  }

  // ---------- Musique de fond ----------
  var fondIndex = Math.floor(Math.random() * 4), fondMinuteur = null;
  function fondSuivant() {
    clearTimeout(fondMinuteur);
    if (!fondEnCours) return;
    if (fondCoupe || !actif()) { fondMinuteur = setTimeout(fondSuivant, 1500); return; }
    var air = RF_AIRS.fond[fondIndex++ % RF_AIRS.fond.length];
    airEnCours = jouerAir(air, { timbre: 'boite', volume: 0.05 * fondVolume, vitesse: 1.15 });
    fondMinuteur = setTimeout(fondSuivant, (airEnCours.duree + 2.5) * 1000);
  }
  function fond(oui) {
    if (oui && !fondEnCours) { fondEnCours = true; fondMinuteur = setTimeout(fondSuivant, 600); }
    if (!oui && fondEnCours) { fondEnCours = false; clearTimeout(fondMinuteur); if (airEnCours) airEnCours.arreter(); airEnCours = null; }
  }
  // Coupe la musique de fond (blind test, Père Noël) puis la reprend.
  function couperFond(oui) {
    if (oui === fondCoupe) return;
    fondCoupe = oui;
    if (oui && airEnCours) { airEnCours.arreter(); airEnCours = null; }
    if (!oui && fondEnCours) { clearTimeout(fondMinuteur); fondMinuteur = setTimeout(fondSuivant, 1200); }
  }

  // ---------- Bruitages ----------
  function osc(type, f, t0, d, vol, f2) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(maitre); o.start(t0); o.stop(t0 + d + 0.02);
  }
  function souffle(t0, d, vol, filtre, f1, f2) {
    var s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter();
    s.buffer = bruit; s.loop = true;
    b.type = filtre || 'lowpass'; b.frequency.setValueAtTime(f1 || 1200, t0);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(b); b.connect(g); g.connect(maitre);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.02);
  }
  function cloche(f, t0, vol, d) {
    [1, 2.0, 3.01, 4.2].forEach(function (k, i) { osc('sine', f * k, t0, d / (1 + i * 0.6), vol / (1 + i * 1.3)); });
  }

  var SONS = {
    ding: function (t) { osc('sine', 988, t, 0.25, 0.2); osc('sine', 1319, t + 0.09, 0.45, 0.2); },
    bon: function (t) { [523, 659, 784, 1047].forEach(function (f, i) { osc('triangle', f, t + i * 0.08, 0.35, 0.16); }); },
    faux: function (t) { osc('sawtooth', 160, t, 0.35, 0.09, 110); osc('square', 120, t + 0.05, 0.3, 0.05, 90); },
    tic: function (t) { osc('square', 1600, t, 0.03, 0.05); },
    toc: function (t) { osc('sine', 700, t, 0.08, 0.15); },
    pop: function (t) { souffle(t, 0.25, 0.5, 'lowpass', 4000, 300); osc('sine', 180, t, 0.15, 0.3, 60); },
    pan: function (t) { souffle(t, 0.45, 0.7, 'lowpass', 6000, 200); osc('square', 90, t, 0.12, 0.25, 40); },
    souffle: function (t) { souffle(t, 0.5, 0.15, 'bandpass', 600, 1500); },
    whoosh: function (t) { souffle(t, 0.7, 0.18, 'bandpass', 300, 3000); },
    clic: function (t) { osc('sine', 1200, t, 0.05, 0.12); },
    pendule: function (t) { cloche(392, t, 0.2, 3); cloche(523, t + 0.9, 0.17, 3); },
    cloche: function (t) { cloche(660, t, 0.16, 2.2); },
    grelots: function (t) { for (var i = 0; i < 16; i++) souffle(t + i * 0.13 + Math.random() * 0.03, 0.09, 0.12, 'highpass', 7000); },
    tambour: function (t) {
      for (var i = 0; i < 30; i++) souffle(t + i * 0.07, 0.07, 0.05 + i * 0.006, 'bandpass', 900);
      souffle(t + 2.15, 1.6, 0.4, 'highpass', 4000); osc('sine', 110, t + 2.1, 0.5, 0.4, 50);
    },
    fanfare: function (t) {
      [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45], [784, 0.75], [1047, 0.9]].forEach(function (n) { osc('triangle', n[0], t + n[1], 0.5, 0.15); osc('square', n[0], t + n[1], 0.18, 0.03); });
      [523, 659, 784, 1047].forEach(function (f) { osc('triangle', f, t + 1.1, 1.8, 0.12); });
    },
    applaudir: function (t) { for (var i = 0; i < 60; i++) souffle(t + Math.random() * 2.2, 0.04, 0.08 + Math.random() * 0.08, 'bandpass', 1500 + Math.random() * 2500); },
    ouvrir: function (t) { souffle(t, 0.4, 0.2, 'bandpass', 500, 4000); [784, 988, 1175, 1568].forEach(function (f, i) { osc('sine', f, t + 0.25 + i * 0.07, 0.6, 0.12); }); },
    hoho: function (t) { [0, 0.32, 0.64].forEach(function (d) { osc('sawtooth', 150, t + d, 0.25, 0.08, 120); osc('sine', 150, t + d, 0.25, 0.25, 110); }); },
    pret: function (t) { osc('sine', 660, t, 0.12, 0.12); osc('sine', 880, t + 0.07, 0.15, 0.1); },
    compte: function (t) { osc('sine', 660, t, 0.15, 0.2); },
    go: function (t) { osc('sine', 1320, t, 0.4, 0.22); osc('triangle', 660, t, 0.4, 0.12); }
  };
  function jouer(nom) {
    if (!actif() || !demarrer() || !SONS[nom]) return;
    try { SONS[nom](ctx.currentTime + 0.01); } catch (e) {}
  }

  // ---------- Voix du Père Noël (fichiers jeux/reveillon/voix/<cle>.mp3, joués à la suite) ----------
  var voixCache = {}, voixFile = [], voixSource = null, voixCoupeFond = false, voixFin = 0;
  function chargerVoix(cle) {
    if (voixCache[cle]) return voixCache[cle];
    if (!demarrer() || !window.fetch) return Promise.reject(new Error('pas de son'));
    voixCache[cle] = fetch('jeux/reveillon/voix/' + cle + '.mp3').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(function (a) { return new Promise(function (ok, ko) { ctx.decodeAudioData(a, ok, ko); }); });
    voixCache[cle].catch(function () { delete voixCache[cle]; });
    return voixCache[cle];
  }
  function voixSuivante() {
    if (voixSource || !voixFile.length) {
      if (!voixSource && !voixFile.length && voixCoupeFond) { voixCoupeFond = false; couperFond(false); }
      return;
    }
    var cle = voixFile.shift();
    if (!ctx || ctx.state !== 'running') { voixSuivante.saute = (voixSuivante.saute || 0) + 1; if (voixFile.length) voixSuivante(); else if (voixCoupeFond) { voixCoupeFond = false; couperFond(false); } return; }
    voixSource = { attente: true };
    var moi = voixSource;
    chargerVoix(cle).then(function (buf) {
      if (voixSource !== moi) return;
      if (!fondCoupe) { voixCoupeFond = true; couperFond(true); }
      var src = ctx.createBufferSource(), g = ctx.createGain();
      g.gain.value = 1.0; src.buffer = buf; src.connect(g); g.connect(ctx.destination);
      src.onended = function () { if (voixSource === moi) { voixSource = null; voixSuivante(); } };
      moi.src = src; voixFin = ctx.currentTime + buf.duration;
      src.start();
    }).catch(function () { if (voixSource === moi) { voixSource = null; voixSuivante(); } });
  }
  // Voix coupée tant qu'on n'a pas une voix qui plaît (window.RF_VOIX = true pour la réactiver).
  function voix(cle, oPas) {
    if (!actif() || !window.RF_VOIX) return;
    if (oPas && oPas.seule) arreterVoix();
    voixFile.push(cle); voixSuivante();
  }
  function arreterVoix() {
    voixFile = [];
    var v = voixSource; voixSource = null;
    if (v && v.src) { try { v.src.stop(); } catch (e) {} }
    if (voixCoupeFond) { voixCoupeFond = false; couperFond(false); }
  }

  return {
    voix: voix,
    arreterVoix: arreterVoix,
    prechargerVoix: function (cle) { if (actif() && window.RF_VOIX) chargerVoix(cle).catch(function () {}); },
    voixEnCours: function () { return !!voixSource || voixFile.length > 0; },
    regler: function (fn) { actif = fn; },
    jouer: jouer,
    jouerAir: jouerAir,
    fond: fond,
    couperFond: couperFond,
    demarrer: demarrer
  };
})();
