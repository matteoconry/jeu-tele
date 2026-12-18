/*
 * Bataille de serpents — duel nerveux à 2 joueurs.
 * Deux serpents néon dans une arène sur la télé. On tourne avec la croix du téléphone,
 * ⚡ (maintenu) donne un coup de turbo, 💣 pose une mine derrière soi.
 * Toucher un mur, un corps (le sien ou celui de l'autre) ou une mine = manche perdue.
 * Les serpents grandissent tout seuls et la zone se referme : les manches sont courtes.
 * Premier à 5 manches gagne le match.
 * Hooks de test : window.SERPENTS_IA = 1 (le joueur 2 joue seul) ou 2 (les deux jouent seuls),
 * window.SERPENTS_BUT = nombre de manches à gagner.
 */
(function (F) {
  'use strict';
  var COLS = 48, ROWS = 26, CASE = 30, X0 = 80, Y0 = 104;
  var NUIT = '#0b0820', CREME = '#f4f1ff', OR = '#ffc857', CORAIL = '#ff4d6d', GLACE = '#7fdcff', VIOLET = '#8a5cff';
  var HAUT = { x: 0, y: -1 }, BAS = { x: 0, y: 1 }, GAUCHE = { x: -1, y: 0 }, DROITE = { x: 1, y: 0 };
  var DEBUT_ZONE = 26, PAS_ZONE = 1.5;
  var OBJETS = {
    fruit: { couleur: '#ff5d73' },
    turbo: { couleur: '#ffd23f', nom: 'Turbo plein' },
    fantome: { couleur: '#e6e1ff', nom: 'Fantôme' },
    gel: { couleur: GLACE, nom: 'Gel' },
    bombe: { couleur: '#ff8c42', nom: '+3 mines' }
  };

  // ---------- Petits sons (synthé maison) ----------
  var audio = null;
  function ac() {
    if (!F.sonActif()) return null;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      return audio;
    } catch (e) { return null; }
  }
  function bip(freq, duree, type, vol, glisse, debut) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (debut || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
    if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t0 + duree);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + duree + 0.05);
  }
  function souffle(duree, vol, filtre, glisse) {
    var a = ac(); if (!a) return;
    var n = Math.floor(a.sampleRate * duree), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(filtre || 2000, a.currentTime);
    if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, a.currentTime + duree);
    var g = a.createGain(); g.gain.value = vol || 0.3;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  var SON = {
    miam: function (k) { var b = 520 * Math.pow(2, Math.min(k, 12) / 12); bip(b, 0.08, 'square', 0.07, b * 1.5); bip(b * 1.5, 0.1, 'triangle', 0.08, b * 2, 0.06); },
    bonus: function () { [0, 4, 7, 12, 16].forEach(function (n, i) { bip(660 * Math.pow(2, n / 12), 0.09, 'square', 0.06, null, i * 0.04); }); },
    turbo: function () { souffle(0.35, 0.25, 600, 4000); },
    mine: function () { bip(300, 0.12, 'square', 0.08, 150); },
    boum: function () { souffle(0.9, 0.7, 3000, 80); bip(160, 0.6, 'sawtooth', 0.14, 40); },
    zone: function () { bip(220, 0.25, 'sawtooth', 0.06, 180); },
    gel: function () { [0, 7, 12, 19].forEach(function (n, i) { bip(1200 * Math.pow(2, n / 12), 0.15, 'sine', 0.05, null, i * 0.05); }); }
  };

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var BUT = window.SERPENTS_BUT || 5;
    var S = {
      etat: 'compte', manche: 0, t: 0, tEtat: 0, serpents: [], objets: [], mines: {}, obstacles: {},
      anneau: 0, prochainAnneau: DEBUT_ZONE, prochainBonus: 6, particules: new F.Particules(),
      secousse: 0, flash: 0, banniere: null, gagnantMatch: null, dispositions: F.melanger([1, 2, 3, 4, 5]), explosions: []
    };
    var fondCache = null;

    L.stats = function (P) { var s = S.serpents[L.joueurs.indexOf(P)]; return { texte: '🏆 ' + P.score + '/' + BUT + (s && s.mines ? '   💣×' + s.mines : '') }; };

    function idx(x, y) { return y * COLS + x; }
    function mur(x, y) {
      if (x < S.anneau || y < S.anneau || x >= COLS - S.anneau || y >= ROWS - S.anneau) return true;
      return !!S.obstacles[idx(x, y)];
    }
    function px(x) { return X0 + (x + 0.5) * CASE; }
    function py(y) { return Y0 + (y + 0.5) * CASE; }

    // ---------- Arènes ----------
    function bloc(x0, y0, w, h) { for (var x = x0; x < x0 + w; x++) for (var y = y0; y < y0 + h; y++) S.obstacles[idx(x, y)] = 1; }
    function disposer(n) {
      S.obstacles = {};
      if (n === 1) { bloc(13, 5, 4, 4); bloc(31, 5, 4, 4); bloc(13, 17, 4, 4); bloc(31, 17, 4, 4); }
      else if (n === 2) { bloc(23, 3, 2, 8); bloc(23, 15, 2, 8); bloc(17, 12, 14, 2); }
      else if (n === 3) { for (var x = 14; x <= 32; x += 6) for (var y = 4; y <= 20; y += 5) bloc(x, y, 2, 2); }
      else if (n === 4) { bloc(12, 6, 24, 1); bloc(12, 19, 24, 1); bloc(5, 10, 1, 6); bloc(42, 10, 1, 6); }
      else if (n === 5) { bloc(18, 6, 1, 5); bloc(29, 6, 1, 5); bloc(18, 15, 1, 5); bloc(29, 15, 1, 5); bloc(21, 12, 6, 2); }
      // Les lignes de départ restent libres
      for (x = 3; x < 16; x++) { delete S.obstacles[idx(x, 13)]; delete S.obstacles[idx(COLS - 1 - x, 12)]; }
    }

    // ---------- Manches ----------
    function nouvelleManche() {
      S.manche++;
      S.t = 0; S.anneau = 0; S.prochainAnneau = DEBUT_ZONE; S.prochainBonus = F.alea(4, 6);
      S.objets = []; S.mines = {}; S.explosions = []; S.banniere = null;
      disposer(S.manche === 1 ? 0 : S.dispositions[(S.manche - 2) % S.dispositions.length]);
      S.serpents = L.joueurs.map(function (P, i) {
        var y = i === 0 ? 13 : 12, x = i === 0 ? 8 : COLS - 9, d = i === 0 ? DROITE : GAUCHE, corps = [];
        for (var k = 0; k < 5; k++) corps.push({ x: x - d.x * k, y: y });
        return { P: P, i: i, corps: corps, dir: d, file: [], acc: 0, pousse: 0, mort: false, jauge: 0.6, turbo: false,
          mines: 1, fantome: 0, gel: 0, miam: 0, croitT: 0, ia: !!window.SERPENTS_IA && (i === 1 || window.SERPENTS_IA >= 2) };
      });
      recompterOccupation();
      for (var k = 0; k < 3; k++) poserObjet('fruit');
      changerEtat('compte');
      majTelephones();
    }

    function recompterOccupation() {
      S.occ = new Uint8Array(COLS * ROWS);
      S.serpents.forEach(function (s) { s.corps.forEach(function (c) { S.occ[idx(c.x, c.y)]++; }); });
    }

    function changerEtat(e) { S.etat = e; S.tEtat = 0; }

    function caseLibre(marge) {
      for (var essai = 0; essai < 200; essai++) {
        var x = F.entier(S.anneau + 1, COLS - S.anneau - 2), y = F.entier(S.anneau + 1, ROWS - S.anneau - 2), k = idx(x, y);
        if (mur(x, y) || S.occ[k] || S.mines[k]) continue;
        if (S.objets.some(function (o) { return o.x === x && o.y === y; })) continue;
        if (S.serpents.some(function (s) { var h = s.corps[0]; return Math.abs(h.x - x) + Math.abs(h.y - y) < marge; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    function poserObjet(type) {
      var c = caseLibre(type === 'fruit' ? 3 : 6);
      if (c) S.objets.push({ x: c.x, y: c.y, type: type, t0: S.t, vie: type === 'fruit' ? 1e9 : 11 });
    }

    // ---------- Commandes ----------
    function opposes(a, b) { return a.x === -b.x && a.y === -b.y; }
    function memes(a, b) { return a.x === b.x && a.y === b.y; }
    function vouloir(s, x, y) {
      if (!s || s.mort || (!x && !y)) return;
      var ref = s.file.length ? s.file[s.file.length - 1] : s.dir, d;
      if (x && y) d = ref.x ? { x: 0, y: y } : { x: x, y: 0 }; // diagonale : on prend l'axe qui tourne
      else d = { x: x, y: y };
      if (memes(d, ref) || opposes(d, ref)) return;
      if (s.file.length < 3) s.file.push(d);
    }

    // ---------- IA (tests) ----------
    function espace(x0, y0, limite) {
      var vu = {}, pile = [[x0, y0]], n = 0;
      while (pile.length && n < limite) {
        var p = pile.pop(), x = p[0], y = p[1], k = idx(x, y);
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS || vu[k] || mur(x, y) || S.occ[k] || S.mines[k]) continue;
        vu[k] = 1; n++;
        pile.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      return n;
    }
    function penserIA(s) {
      var h = s.corps[0], cible = null, best = -1e9, choix = s.dir;
      S.objets.forEach(function (o) { var d = Math.abs(o.x - h.x) + Math.abs(o.y - h.y); if (!cible || d < cible.d) cible = { x: o.x, y: o.y, d: d }; });
      [HAUT, BAS, GAUCHE, DROITE].forEach(function (d) {
        if (opposes(d, s.dir)) return;
        var nx = h.x + d.x, ny = h.y + d.y, v = espace(nx, ny, 120);
        if (v === 0) v = -1000;
        if (cible) v += 8 - (Math.abs(cible.x - nx) + Math.abs(cible.y - ny)) * 0.3;
        if (memes(d, s.dir)) v += 0.5;
        if (v > best) { best = v; choix = d; }
      });
      s.file = [choix];
      s.turbo = Math.random() < 0.02 ? !s.turbo : s.turbo;
      if (s.mines && Math.random() < 0.01) poserMine(s);
    }

    // ---------- Simulation ----------
    function pasDe(s) {
      var p = Math.max(0.066, 0.105 - S.t * 0.0009);
      if (s.gel > 0) p *= 1.7;
      if (s.turbo && s.jauge > 0) p *= 0.55;
      return p;
    }

    function avancer(s) {
      if (s.ia) penserIA(s);
      while (s.file.length) {
        var d = s.file.shift();
        if (!opposes(d, s.dir) && !memes(d, s.dir)) { s.dir = d; break; }
      }
      var h = s.corps[0], nx = h.x + s.dir.x, ny = h.y + s.dir.y, k = idx(nx, ny);
      // La queue avance d'abord (on peut suivre sa propre queue)
      if (s.pousse > 0) s.pousse--;
      else { var q = s.corps.pop(); S.occ[idx(q.x, q.y)]--; s.queueAvant = q; }
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || mur(nx, ny)) return mourir(s, 'mur', nx, ny);
      if (S.mines[k]) { delete S.mines[k]; S.explosions.push({ x: px(nx), y: py(ny), t0: F.t }); return mourir(s, 'mine', nx, ny); }
      var autre = S.serpents[1 - s.i];
      if (autre && !autre.mort && autre.corps[0].x === nx && autre.corps[0].y === ny) { mourir(autre, 'choc', nx, ny); return mourir(s, 'choc', nx, ny); }
      if (S.occ[k] && s.fantome <= 0) return mourir(s, 'corps', nx, ny);
      s.corps.unshift({ x: nx, y: ny }); S.occ[k]++;
      // Objets
      for (var i = S.objets.length - 1; i >= 0; i--) {
        var o = S.objets[i];
        if (o.x !== nx || o.y !== ny) continue;
        S.objets.splice(i, 1);
        prendre(s, o);
      }
    }

    function prendre(s, o) {
      var x = px(o.x), y = py(o.y), col = OBJETS[o.type].couleur;
      S.particules.gerbe(x, y, 18, { couleurs: [col, CREME, s.P.couleur], vmin: 120, vmax: 420, haut: 0, g: 0, vie: 0.7, tmin: 3, tmax: 8 });
      S.anneaux = S.anneaux || [];
      S.anneaux.push({ x: x, y: y, t0: F.t, couleur: col });
      if (o.type === 'fruit') {
        s.pousse += 3; s.jauge = Math.min(1.5, s.jauge + 0.3); s.miam++;
        SON.miam(s.miam); poserObjet('fruit');
        texteFlottant(x, y, '+3', col);
        return;
      }
      SON.bonus(); vibre(s, 60);
      texteFlottant(x, y, OBJETS[o.type].nom, col);
      if (o.type === 'turbo') s.jauge = 1.5;
      else if (o.type === 'fantome') s.fantome = 4;
      else if (o.type === 'bombe') { s.mines += 3; majTelephones(); }
      else if (o.type === 'gel') {
        var a = S.serpents[1 - s.i];
        if (a) { a.gel = 3; SON.gel(); vibre(a, [80, 40, 80]); a.corps.forEach(function (c, j) { if (j % 3 === 0) S.particules.ajouter(px(c.x), py(c.y), { vx: F.alea(-40, 40), vy: F.alea(-80, -20), g: 0, vie: 0.9, taille: 6, couleur: GLACE }); }); }
      }
    }

    function poserMine(s) {
      if (S.etat !== 'jeu' || s.mort || s.mines <= 0) return;
      var q = s.corps[s.corps.length - 1], k = idx(q.x, q.y);
      if (S.mines[k]) return;
      S.mines[k] = { t0: S.t, qui: s.i };
      s.mines--; SON.mine(); majTelephones();
    }

    var flottants = [];
    function texteFlottant(x, y, txt, col) { flottants.push({ x: x, y: y, txt: txt, col: col, t0: F.t }); }

    function vibre(s, ms) { var j = L.jDe(s.P); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); }

    function mourir(s, cause, x, y) {
      if (s.mort) return;
      vibre(s, [300, 80, 300]);
      s.mort = true; s.cause = cause; s.tMort = F.t;
      s.choc = { x: px(F.borne(x, 0, COLS - 1)), y: py(F.borne(y, 0, ROWS - 1)) };
      S.secousse = 0.6; S.flash = 0.18;
      SON.boum();
      S.particules.gerbe(s.choc.x, s.choc.y, 50, { couleurs: [s.P.couleur, CREME, OR], vmin: 200, vmax: 900, haut: 0, g: 300, vie: 1.2, tmin: 4, tmax: 12 });
    }

    function finManche() {
      var morts = S.serpents.filter(function (s) { return s.mort; });
      var vivants = S.serpents.filter(function (s) { return !s.mort; });
      changerEtat('fin');
      F.musique(null);
      var gagnant = morts.length === 1 && vivants.length ? vivants[0] : null;
      var CAUSES = { mur: 's\'écrase contre un mur', corps: 'percute un serpent', mine: 'saute sur une mine', choc: 'choc frontal !' };
      if (gagnant) {
        gagnant.P.score++;
        S.banniere = { texte: gagnant.P.nom + ' gagne la manche !', sous: morts[0].P.nom + ' ' + CAUSES[morts[0].cause], couleur: gagnant.P.couleur };
        if (gagnant.P.score >= BUT) S.gagnantMatch = gagnant.P;
        setTimeout(function () { if (!L.arrete) F.son.gain(); }, 500);
      } else {
        S.banniere = { texte: 'Égalité !', sous: 'Choc frontal : personne ne marque', couleur: CREME };
        setTimeout(function () { if (!L.arrete) F.son.perte(); }, 500);
      }
      majTelephones();
    }

    function majJeu(dt) {
      S.t += dt;
      // Zone qui se referme
      var maxAnneau = Math.floor(ROWS / 2) - 3;
      if (S.t >= S.prochainAnneau && S.anneau < maxAnneau) {
        S.anneau++; S.prochainAnneau += PAS_ZONE; SON.zone(); S.secousse = Math.max(S.secousse, 0.12);
        S.objets = S.objets.filter(function (o) { return !mur(o.x, o.y); });
        Object.keys(S.mines).forEach(function (k) { if (mur(k % COLS, Math.floor(k / COLS))) delete S.mines[k]; });
        S.serpents.forEach(function (s) { var h = s.corps[0]; if (mur(h.x, h.y)) mourir(s, 'mur', h.x, h.y); });
        while (S.objets.filter(function (o) { return o.type === 'fruit'; }).length < 3 && caseLibre(3)) poserObjet('fruit');
      }
      // Bonus
      if (S.t >= S.prochainBonus) {
        S.prochainBonus = S.t + F.alea(4.5, 7.5);
        if (S.objets.length < 6) poserObjet(F.choisir(['turbo', 'fantome', 'gel', 'bombe', 'turbo', 'gel']));
      }
      S.objets = S.objets.filter(function (o) { return S.t - o.t0 < o.vie; });
      S.serpents.forEach(function (s) {
        if (s.mort) return;
        if (s.turbo && s.jauge > 0) {
          s.jauge = Math.max(0, s.jauge - dt);
          if (Math.random() < 0.7) { var q = s.corps[s.corps.length - 1]; S.particules.ajouter(px(q.x), py(q.y), { vx: F.alea(-60, 60), vy: F.alea(-60, 60), g: 0, vie: 0.45, taille: F.alea(4, 9), couleur: F.choisir([s.P.couleur, OR, CREME]) }); }
        }
        s.fantome = Math.max(0, s.fantome - dt); s.gel = Math.max(0, s.gel - dt);
        s.croitT += dt;
        if (s.croitT > 1.3) { s.croitT = 0; s.pousse++; }
        s.acc += dt;
        var garde = 0;
        while (!s.mort && s.acc >= pasDe(s) && garde++ < 4) { s.acc -= pasDe(s); avancer(s); }
      });
      if (S.serpents.some(function (s) { return s.mort; })) finManche();
    }

    // ---------- Téléphones ----------
    function majTelephones() {
      L.joueurs.forEach(function (P, i) {
        if (S.etat === 'match') {
          var gagne = S.gagnantMatch === P, Q = L.joueurs[1 - i];
          L.demander(P, {
            emoji: gagne ? '🏆' : '🐍', titre: gagne ? 'Tu remportes la bataille !' : Q.nom + ' remporte la bataille…',
            texte: 'Score : ' + P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom, fond: 'linear-gradient(180deg,#2a1260,#0b0820)',
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: '#3ec1a6' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        L.ui(P, { pad: true, boutons: [{ id: 'turbo', label: '⚡' }, { id: 'mine', label: '💣' }] });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      L.joueurs.forEach(function (P) { P.score = 0; });
      S.manche = 0; S.gagnantMatch = null; S.dispositions = F.melanger([1, 2, 3, 4, 5]);
      nouvelleManche();
    }

    function majEtat(dt) {
      S.tEtat += dt;
      if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7);
        if (n !== S.dernierCompte) { S.dernierCompte = n; if (n > 0) F.son.compte(); }
        if (S.tEtat >= 2.1) { changerEtat('jeu'); F.son.go(); F.musique('minijeu'); S.dernierCompte = null; S.go = F.t; }
      } else if (S.etat === 'jeu') {
        if (!L.joueurs.every(L.connecte)) return; // pause si un téléphone décroche
        majJeu(dt);
      } else if (S.etat === 'fin') {
        if (S.tEtat > 2.6) {
          if (S.gagnantMatch) { changerEtat('match'); F.son.fanfare(); majTelephones(); }
          else nouvelleManche();
        }
      }
    }

    // ---------- Dessin ----------
    function preparerFond() {
      fondCache = document.createElement('canvas'); fondCache.width = 1600; fondCache.height = 900;
      var c = fondCache.getContext('2d');
      var g = c.createRadialGradient(800, 480, 100, 800, 480, 1000);
      g.addColorStop(0, '#1d1150'); g.addColorStop(1, '#07051a');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Sol de l'arène
      c.fillStyle = 'rgba(10,6,30,.75)'; c.fillRect(X0, Y0, COLS * CASE, ROWS * CASE);
      c.fillStyle = 'rgba(140,110,255,.16)';
      for (var x = 0; x <= COLS; x++) for (var y = 0; y <= ROWS; y++) c.fillRect(X0 + x * CASE - 1.5, Y0 + y * CASE - 1.5, 3, 3);
      // Bord néon
      [[16, 'rgba(138,92,255,.10)'], [9, 'rgba(138,92,255,.25)'], [3, '#b49bff']].forEach(function (b) {
        c.strokeStyle = b[1]; c.lineWidth = b[0]; F.rr(c, X0 - 4, Y0 - 4, COLS * CASE + 8, ROWS * CASE + 8, 10); c.stroke();
      });
    }

    function dessinerMurs(c) {
      // Obstacles
      Object.keys(S.obstacles).forEach(function (k) {
        var x = k % COLS, y = Math.floor(k / COLS);
        c.fillStyle = '#3a2a7a'; c.fillRect(X0 + x * CASE + 1, Y0 + y * CASE + 1, CASE - 2, CASE - 2);
        c.fillStyle = '#5b45b8'; c.fillRect(X0 + x * CASE + 1, Y0 + y * CASE + 1, CASE - 2, 6);
      });
      // Zone refermée (cadre rouge) + avertissement
      var a = S.anneau, prochain = S.etat === 'jeu' && S.prochainAnneau - S.t < 2 && S.anneau < Math.floor(ROWS / 2) - 3;
      if (a > 0) {
        c.save(); c.fillStyle = 'rgba(120,10,40,.82)';
        c.beginPath(); c.rect(X0, Y0, COLS * CASE, ROWS * CASE);
        c.rect(X0 + a * CASE, Y0 + a * CASE, (COLS - 2 * a) * CASE, (ROWS - 2 * a) * CASE);
        c.fill('evenodd');
        c.strokeStyle = CORAIL; c.lineWidth = 3; c.strokeRect(X0 + a * CASE, Y0 + a * CASE, (COLS - 2 * a) * CASE, (ROWS - 2 * a) * CASE);
        c.restore();
      }
      if (prochain) {
        var b = a + 1;
        c.save(); c.globalAlpha = 0.25 + 0.25 * Math.sin(S.t * 18);
        c.strokeStyle = CORAIL; c.lineWidth = CASE;
        c.strokeRect(X0 + (b - 0.5) * CASE, Y0 + (b - 0.5) * CASE, (COLS - 2 * b + 1) * CASE, (ROWS - 2 * b + 1) * CASE);
        c.restore();
      }
    }

    function dessinerObjets(c) {
      S.objets.forEach(function (o) {
        var x = px(o.x), y = py(o.y), age = S.t - o.t0, reste = o.vie - age;
        if (reste < 3 && Math.floor(reste * 6) % 2) return; // clignote avant de disparaître
        var s = Math.min(1, age * 5), b = 1 + 0.12 * Math.sin(F.t * 7 + o.x);
        c.save(); c.translate(x, y); c.scale(s * b, s * b);
        var col = OBJETS[o.type].couleur;
        c.globalAlpha = 0.25; c.fillStyle = col; c.beginPath(); c.arc(0, 0, CASE * 0.85, 0, 7); c.fill(); c.globalAlpha = 1;
        if (o.type === 'fruit') {
          c.fillStyle = col; c.beginPath(); c.arc(0, 2, CASE * 0.42, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-4, -3, 3.5, 0, 7); c.fill();
          c.fillStyle = '#5be37d'; c.beginPath(); c.ellipse(5, -12, 6, 3, -0.6, 0, 7); c.fill();
        } else {
          c.fillStyle = '#140c34'; c.beginPath(); c.arc(0, 0, CASE * 0.55, 0, 7); c.fill();
          c.strokeStyle = col; c.lineWidth = 3; c.stroke();
          c.fillStyle = col; c.strokeStyle = col;
          if (o.type === 'turbo') { c.beginPath(); c.moveTo(3, -12); c.lineTo(-7, 2); c.lineTo(0, 2); c.lineTo(-3, 12); c.lineTo(7, -2); c.lineTo(0, -2); c.closePath(); c.fill(); }
          else if (o.type === 'fantome') {
            c.beginPath(); c.arc(0, -2, 9, Math.PI, 0); c.lineTo(9, 10); c.lineTo(5, 6); c.lineTo(0, 10); c.lineTo(-5, 6); c.lineTo(-9, 10); c.closePath(); c.fill();
            c.fillStyle = '#140c34'; c.fillRect(-5, -4, 3, 4); c.fillRect(2, -4, 3, 4);
          } else if (o.type === 'gel') {
            c.lineWidth = 2.5; c.lineCap = 'round';
            for (var k = 0; k < 3; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.moveTo(7, -4); c.lineTo(10, 0); c.lineTo(7, 4); c.moveTo(-7, -4); c.lineTo(-10, 0); c.lineTo(-7, 4); c.stroke(); }
          } else if (o.type === 'bombe') {
            c.fillStyle = '#2b2b3a'; c.beginPath(); c.arc(0, 3, 9, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
            c.beginPath(); c.moveTo(4, -5); c.quadraticCurveTo(8, -12, 12, -10); c.stroke();
            c.fillStyle = Math.sin(F.t * 30) > 0 ? OR : '#fff'; c.beginPath(); c.arc(12, -10, 3, 0, 7); c.fill();
          }
        }
        c.restore();
      });
      // Mines
      Object.keys(S.mines).forEach(function (k) {
        var m = S.mines[k], x = px(k % COLS), y = py(Math.floor(k / COLS)), p = Math.sin(F.t * 9 + +k) > 0.3;
        c.fillStyle = 'rgba(255,77,109,' + (p ? 0.28 : 0.12) + ')'; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
        c.fillStyle = '#1a1028'; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill();
        c.strokeStyle = S.serpents[m.qui] ? S.serpents[m.qui].P.couleur : CORAIL; c.lineWidth = 3;
        for (var a = 0; a < 4; a++) { var an = a * Math.PI / 2 + 0.78; c.beginPath(); c.moveTo(x + Math.cos(an) * 9, y + Math.sin(an) * 9); c.lineTo(x + Math.cos(an) * 14, y + Math.sin(an) * 14); c.stroke(); }
        c.beginPath(); c.arc(x, y, 10, 0, 7); c.stroke();
        c.fillStyle = p ? CORAIL : '#5a1020'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
      });
    }

    // Points du serpent, avec la tête et la queue interpolées pour un mouvement fluide.
    function points(s) {
      var pts = [], n = s.corps.length, f = s.mort || S.etat !== 'jeu' ? 0 : Math.min(1, s.acc / pasDe(s));
      var h = s.corps[0], d = s.dir;
      if (!s.mort && S.etat === 'jeu') {
        var nx = h.x + d.x, ny = h.y + d.y;
        if (!mur(nx, ny) && nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) pts.push([px(h.x + d.x * f), py(h.y + d.y * f)]);
      }
      for (var i = 0; i < n; i++) pts.push([px(s.corps[i].x), py(s.corps[i].y)]);
      if (s.pousse <= 0 && n > 1 && f > 0) {
        var a = s.corps[n - 1], b = s.corps[n - 2];
        pts[pts.length - 1] = [px(a.x + (b.x - a.x) * f), py(a.y + (b.y - a.y) * f)];
      }
      return pts;
    }
    function trace(c, pts) {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) {
        // Pas de trait si deux points sont loin (sécurité)
        c.lineTo(pts[i][0], pts[i][1]);
      }
    }

    function dessinerSerpent(c, s) {
      var pts = points(s), col = s.P.couleur;
      if (s.mort) {
        var tm = F.t - s.tMort;
        // Le corps s'éteint de la tête vers la queue
        var reste = Math.max(0, Math.floor(pts.length * (1 - tm / 0.7)));
        if (reste < pts.length) {
          for (var k = reste; k < Math.min(pts.length, reste + 3); k++) if (Math.random() < 0.5) S.particules.ajouter(pts[pts.length - 1 - k][0], pts[pts.length - 1 - k][1], { vx: F.alea(-200, 200), vy: F.alea(-200, 200), g: 200, vie: 0.6, taille: F.alea(4, 9), couleur: F.choisir([col, CREME]) });
        }
        pts = pts.slice(pts.length - reste);
        if (pts.length < 2) return;
        col = Math.floor(tm * 12) % 2 ? '#ffffff' : col;
      }
      c.save();
      c.lineCap = 'round'; c.lineJoin = 'round';
      var alpha = s.fantome > 0 ? 0.35 + 0.2 * Math.sin(F.t * 20) : 1;
      if (s.fantome > 0 && s.fantome < 1 && Math.floor(s.fantome * 10) % 2) alpha = 0.9;
      c.globalAlpha = alpha;
      trace(c, pts);
      c.strokeStyle = col; c.globalAlpha = alpha * 0.18; c.lineWidth = CASE * 1.4; c.stroke();
      c.globalAlpha = alpha * 0.35; c.lineWidth = CASE * 1.0; c.stroke();
      c.globalAlpha = alpha; c.lineWidth = CASE * 0.74; c.stroke();
      c.strokeStyle = s.gel > 0 ? GLACE : F.eclaircir(col, 0.45); c.lineWidth = CASE * 0.26;
      c.setLineDash([CASE * 0.5, CASE * 0.5]); c.lineDashOffset = s.mort ? 0 : -S.t * 120; c.stroke(); c.setLineDash([]);
      if (s.gel > 0) { c.strokeStyle = 'rgba(127,220,255,.45)'; c.lineWidth = CASE * 0.74; c.stroke(); }
      // Tête
      var hx = pts[0][0], hy = pts[0][1], d = s.dir;
      c.globalAlpha = alpha;
      c.fillStyle = col; c.beginPath(); c.arc(hx, hy, CASE * 0.56, 0, 7); c.fill();
      var ax = -d.y, ay = d.x;
      [-1, 1].forEach(function (cote) {
        var ex = hx + d.x * 4 + ax * 7 * cote, ey = hy + d.y * 4 + ay * 7 * cote;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 5.5, 0, 7); c.fill();
        c.fillStyle = s.mort ? '#000' : '#140c34'; c.beginPath(); c.arc(ex + d.x * 2, ey + d.y * 2, 2.8, 0, 7); c.fill();
      });
      // Langue qui sort de temps en temps
      if (!s.mort && Math.sin(F.t * 3 + s.i * 2) > 0.6) {
        c.strokeStyle = CORAIL; c.lineWidth = 2.5; c.beginPath();
        var lx = hx + d.x * 16, ly = hy + d.y * 16;
        c.moveTo(hx + d.x * 12, hy + d.y * 12); c.lineTo(lx, ly);
        c.lineTo(lx + d.x * 5 + ax * 4, ly + d.y * 5 + ay * 4); c.moveTo(lx, ly); c.lineTo(lx + d.x * 5 - ax * 4, ly + d.y * 5 - ay * 4); c.stroke();
      }
      c.restore();
    }

    function hud(c) {
      L.joueurs.forEach(function (P, i) {
        var s = S.serpents[i], gauche = i === 0, x = gauche ? X0 : X0 + COLS * CASE, al = gauche ? 'left' : 'right', sg = gauche ? 1 : -1;
        c.fillStyle = P.couleur; c.beginPath(); c.arc(x + sg * 18, 42, 16, 0, 7); c.fill();
        F.texte(c, P.nom, x + sg * 46, 42, 34, CREME, { align: al, contour: false });
        c.font = '700 34px ' + F.POLICE;
        var w = c.measureText(P.nom).width;
        // Pastilles de score
        for (var k = 0; k < BUT; k++) {
          var bx = x + sg * (70 + w + k * 30);
          c.beginPath(); c.arc(bx, 42, 10, 0, 7);
          if (k < P.score) { c.fillStyle = P.couleur; c.fill(); } else { c.strokeStyle = 'rgba(244,241,255,.35)'; c.lineWidth = 3; c.stroke(); }
        }
        if (!s) return;
        // Jauge turbo
        var jw = 180, jx = gauche ? x : x - jw;
        c.fillStyle = 'rgba(255,255,255,.12)'; F.rr(c, jx, 72, jw, 12, 6); c.fill();
        var jl = Math.max(12, jw * s.jauge / 1.5);
        if (s.jauge > 0.02) { c.fillStyle = s.turbo ? '#fff' : OR; F.rr(c, gauche ? jx : jx + jw - jl, 72, jl, 12, 6); c.fill(); }
        var info = '⚡  ' + (s.mines ? '💣×' + s.mines + '  ' : '') + (s.fantome > 0 ? '👻 ' + Math.ceil(s.fantome) + 's  ' : '') + (s.gel > 0 ? '❄ ' + Math.ceil(s.gel) + 's' : '');
        F.texte(c, info, gauche ? jx + jw + 12 : jx - 12, 78, 20, 'rgba(244,241,255,.8)', { align: al, contour: false, poids: 600 });
        if (!L.connecte(P)) F.texte(c, '📵 déconnecté', gauche ? x + 300 : x - 300, 78, 22, CORAIL, { align: al, contour: false });
      });
      F.texte(c, 'Manche ' + S.manche, 800, 34, 30, CREME, { contour: false });
      var sous = S.anneau > 0 ? '⚠ La zone se referme !' : (S.etat === 'jeu' ? 'Zone dans ' + Math.max(0, Math.ceil(DEBUT_ZONE - S.t)) + ' s' : 'Premier à ' + BUT + ' manches');
      F.texte(c, sous, 800, 72, 22, S.anneau > 0 ? CORAIL : 'rgba(244,241,255,.6)', { contour: false, poids: 600 });
    }

    function effets(c) {
      // Ondes quand on mange
      S.anneaux = (S.anneaux || []).filter(function (a) { return F.t - a.t0 < 0.5; });
      S.anneaux.forEach(function (a) {
        var p = (F.t - a.t0) / 0.5;
        c.globalAlpha = 1 - p; c.strokeStyle = a.couleur; c.lineWidth = 4 * (1 - p) + 1;
        c.beginPath(); c.arc(a.x, a.y, 10 + p * 50, 0, 7); c.stroke();
      });
      c.globalAlpha = 1;
      S.explosions = S.explosions.filter(function (e) { return F.t - e.t0 < 0.6; });
      S.explosions.forEach(function (e) {
        var p = (F.t - e.t0) / 0.6;
        c.globalAlpha = 1 - p; c.fillStyle = OR; c.beginPath(); c.arc(e.x, e.y, 20 + p * 90, 0, 7); c.fill();
      });
      c.globalAlpha = 1;
      flottants = flottants.filter(function (f) { return F.t - f.t0 < 0.9; });
      flottants.forEach(function (f) {
        var p = (F.t - f.t0) / 0.9;
        c.globalAlpha = 1 - p * p;
        F.texte(c, f.txt, f.x, f.y - 20 - p * 40, 26, f.col, { contour: 'rgba(0,0,0,.7)' });
      });
      c.globalAlpha = 1;
    }

    function surcouches(c) {
      if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7), p = (S.tEtat % 0.7) / 0.7;
        c.fillStyle = 'rgba(7,5,26,.35)'; c.fillRect(X0, Y0, COLS * CASE, ROWS * CASE);
        if (n > 0) {
          c.save(); c.translate(800, 470); var sc = 1.6 - 0.6 * F.ease.out(p); c.scale(sc, sc); c.globalAlpha = 1 - p * 0.6;
          F.texte(c, String(n), 0, 0, 160, CREME, { contour: 'rgba(0,0,0,.6)' }); c.restore();
        }
        if (S.manche === 1) {
          c.fillStyle = 'rgba(7,5,26,.85)'; F.rr(c, 360, 690, 880, 150, 24); c.fill();
          F.texte(c, 'Croix = tourner   ·   ⚡ maintenu = turbo   ·   💣 = poser une mine', 800, 730, 26, CREME, { contour: false });
          F.texte(c, 'Mangez les fruits pour grandir et recharger le turbo.', 800, 772, 22, 'rgba(244,241,255,.75)', { contour: false, poids: 600 });
          F.texte(c, 'Bonus : ⚡ turbo plein · 👻 traverse les corps · ❄ gèle l\'adversaire · 💣 +3 mines', 800, 808, 22, 'rgba(244,241,255,.75)', { contour: false, poids: 600 });
        } else {
          F.texte(c, 'Manche ' + S.manche, 800, 330, 48, OR, { contour: 'rgba(0,0,0,.6)' });
        }
      }
      if (S.etat === 'jeu' && S.go && F.t - S.go < 0.6) {
        var q = (F.t - S.go) / 0.6;
        c.save(); c.globalAlpha = 1 - q; c.translate(800, 470); c.scale(1 + q, 1 + q);
        F.texte(c, 'GO !', 0, 0, 140, OR, { contour: 'rgba(0,0,0,.6)' }); c.restore();
      }
      if (S.etat === 'jeu' && !L.joueurs.every(L.connecte)) {
        c.fillStyle = 'rgba(7,5,26,.7)'; c.fillRect(0, 0, 1600, 900);
        F.texte(c, '⏸ Pause : un téléphone s\'est déconnecté', 800, 450, 44, CREME, { contour: false });
      }
      if ((S.etat === 'fin' && S.tEtat > 0.7) || S.etat === 'match') {
        var b = S.etat === 'match'
          ? { texte: '🏆 ' + S.gagnantMatch.nom + ' remporte la bataille !', sous: L.joueurs[0].nom + ' ' + L.joueurs[0].score + ' – ' + L.joueurs[1].score + ' ' + L.joueurs[1].nom + '  ·  Revanche ou menu sur le téléphone', couleur: S.gagnantMatch.couleur }
          : S.banniere;
        var t = S.etat === 'match' ? 1 : Math.min(1, (S.tEtat - 0.7) / 0.3);
        c.save(); c.translate(800, 470); var e = F.ease.back(t); c.scale(e, e);
        c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -594, -86, 1200, 180, 30); c.fill();
        c.fillStyle = b.couleur; F.rr(c, -600, -96, 1200, 180, 30); c.fill();
        var taille = 60; c.font = '700 60px ' + F.POLICE; var w = c.measureText(b.texte).width; if (w > 1120) taille = 60 * 1120 / w;
        F.texte(c, b.texte, 0, -30, taille, NUIT, { contour: false });
        F.texte(c, b.sous, 0, 40, 30, NUIT, { contour: false, poids: 600 });
        c.restore();
        if (S.etat === 'match' && Math.random() < 0.4) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([S.gagnantMatch.couleur, OR, CREME, VIOLET]), forme: 'confetti' });
      }
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(0.05, dt) * F.V;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majEtat(dt);
      if (!fondCache) preparerFond();
      var s = Math.min(W / 1600, H / 900);
      c.fillStyle = NUIT; c.fillRect(0, 0, W, H);
      c.save();
      c.translate((W - 1600 * s) / 2, (H - 900 * s) / 2); c.scale(s, s);
      S.secousse = Math.max(0, S.secousse - dt);
      if (S.secousse > 0) { var a = S.secousse * 28; c.translate(F.alea(-a, a), F.alea(-a, a)); }
      c.drawImage(fondCache, 0, 0);
      dessinerMurs(c);
      dessinerObjets(c);
      S.serpents.forEach(function (sp) { if (sp.mort) dessinerSerpent(c, sp); });
      S.serpents.forEach(function (sp) { if (!sp.mort) dessinerSerpent(c, sp); });
      effets(c);
      S.particules.dessiner(c);
      hud(c);
      surcouches(c);
      if (S.flash > 0) { c.globalAlpha = S.flash / 0.18 * 0.6; c.fillStyle = '#fff'; c.fillRect(-50, -50, 1700, 1000); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
      c.restore();
    }

    L.initialiser({ score: 0 });
    nouvelleManche();
    if (window.SERPENTS_IA) window.SERPENTS_ETAT = function () { return { e: S.etat, t: S.t, te: S.tEtat, a: S.anneau, m: S.manche }; };

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P) return;
        var s = S.serpents[L.joueurs.indexOf(P)];
        if (!s || s.ia) return;
        if (m.t === 'dir') { if (S.etat === 'jeu' || S.etat === 'compte') vouloir(s, F.borne(+m.x || 0, -1, 1), F.borne(+m.y || 0, -1, 1)); }
        else if (m.t === 'bouton') {
          if (m.b === 'turbo') { if (m.appui && !s.turbo && s.jauge > 0.05 && S.etat === 'jeu') SON.turbo(); s.turbo = !!m.appui; }
          else if (m.b === 'mine' && m.appui) poserMine(s);
        }
      },
      // Télécommande / clavier : flèches pour le joueur 1, OK = mine (pratique pour tester).
      touche: function (k) {
        var s = S.serpents[0];
        if (!s || s.ia) return;
        if (k === 37) vouloir(s, -1, 0); else if (k === 39) vouloir(s, 1, 0);
        else if (k === 38) vouloir(s, 0, -1); else if (k === 40) vouloir(s, 0, 1);
        else if (k === 13) poserMine(s);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) majTelephones();
        else L.arrivee(j, { emoji: '🍿', titre: 'Bataille en cours', texte: 'Regarde la télé ! Seuls deux serpents s\'affrontent.', fond: 'linear-gradient(180deg,#2a1260,#0b0820)' });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'serpents', nom: 'Bataille de serpents', emoji: '🐍', fond: 'linear-gradient(135deg,#2a1260,#ff4d6d)',
    description: 'Duel nerveux : coupez-vous la route, mangez, posez des mines. Le dernier serpent en vie gagne la manche, premier à 5 !',
    min: 2, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
