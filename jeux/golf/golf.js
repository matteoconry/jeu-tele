/*
 * Mini-golf fou — duel à 2 sur le même parcours, en même temps (ou seul contre le robot).
 * Chaque joueur tire sa balle dès qu'elle est arrêtée, sans attendre l'autre : le premier dans le trou gagne le trou.
 * Moulins, tremplins, trous qui bougent, bumpers, pistons, eau, sable… et on peut dégommer la balle de l'autre.
 * Téléphone : fronde (ui.fronde, voir afficherFronde dans js/manette.js) → {t:'vise', a, f} pendant la visée, {t:'tir', a, f} au lâcher.
 * Hooks de test : window.GOLF_IA = true (robot à la place du joueur 2) ou 2 (les deux) ;
 *                 window.GOLF_GAGNE = n trous pour gagner (5 par défaut) ; window.GOLF_TROU = indice du premier trou.
 */
(function (F) {
  'use strict';
  var NUIT = '#1a0f2e', CREME = '#fff7e8', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61';
  var FOND_TEL = 'linear-gradient(180deg,#24124a,#120a24)';
  var RB = 14, RT0 = 25;                 // rayons balle et trou
  var FR_A = 230, FR_B = 0.85;            // frottement : dv/dt = -(A + B·v)
  var VMIN = 140, VMAX = 2500, VCAPT = 1150;
  var GZ = 2500;                          // gravité des sauts
  var ROBOT = { nom: 'Robot', couleur: '#9aa4c7' };
  var RAD = Math.PI / 180;

  // ---------- Parcours ----------
  function rect(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  var BORD = rect(140, 190, 1320, 640);
  var TROUS = [
    { nom: 'Le Moulin', tee: [300, 510], trou: { x: 1310, y: 510 }, bord: BORD,
      moulins: [{ x: 800, y: 510, l: 205, n: 4, w: 1.6 }],
      murs: [{ x: 780, y: 190, w: 40, h: 108 }, { x: 780, y: 722, w: 40, h: 108 }],
      sable: [{ x: 1080, y: 250, w: 170, h: 110 }, { x: 1080, y: 660, w: 170, h: 110 }],
      bumpers: [{ x: 1150, y: 510, r: 34 }] },
    { nom: 'Le Grand Saut', tee: [280, 510], trou: { x: 1290, y: 510, ay: 210, w: 1.1 }, bord: BORD,
      eau: [{ x: 680, y: 245, w: 260, h: 585 }],
      tremplins: [{ x: 480, y: 420, w: 120, h: 180, a: 0 }],
      boost: [{ x: 300, y: 205, w: 300, h: 70, a: 0 }],
      ia: [{ x: 540, y: 510, f: 0.75 }] },
    { nom: 'Le Flipper', tee: [260, 700], trou: { x: 1270, y: 330 }, bord: [[140, 190], [1300, 190], [1460, 330], [1460, 830], [300, 830], [140, 690]],
      bumpers: [{ x: 480, y: 400, r: 42 }, { x: 700, y: 620, r: 42 }, { x: 760, y: 330, r: 34 }, { x: 980, y: 480, r: 48 }, { x: 1200, y: 640, r: 38 }, { x: 1180, y: 330, r: 30 }, { x: 1000, y: 250, r: 26 }],
      boost: [{ x: 1250, y: 470, w: 160, h: 60, a: -90 }] },
    { nom: 'Le Serpent', tee: [290, 740], trou: { x: 1370, y: 740 }, bord: BORD,
      murs: [{ x: 480, y: 190, w: 40, h: 470 }, { x: 860, y: 360, w: 40, h: 470 }, { x: 1240, y: 190, w: 40, h: 470 }],
      boost: [{ x: 600, y: 430, w: 180, h: 110, a: -90 }, { x: 980, y: 470, w: 180, h: 110, a: 90 }],
      tremplins: [{ x: 330, y: 380, w: 100, h: 130, a: 0 }],
      sable: [{ x: 1300, y: 300, w: 140, h: 180 }],
      ia: [{ x: 500, y: 745 }, { x: 690, y: 275 }, { x: 880, y: 275 }, { x: 1070, y: 745 }, { x: 1260, y: 745 }] },
    { nom: 'Double Moulin', tee: [250, 510], trou: { x: 1340, y: 510, ay: 150, w: 1.4 }, bord: BORD,
      moulins: [{ x: 560, y: 510, l: 200, n: 3, w: 2.0 }, { x: 1040, y: 510, l: 200, n: 3, w: -2.5 }],
      murs: [{ x: 540, y: 190, w: 40, h: 108 }, { x: 540, y: 722, w: 40, h: 108 }, { x: 1020, y: 190, w: 40, h: 108 }, { x: 1020, y: 722, w: 40, h: 108 }],
      sable: [{ x: 750, y: 190, w: 100, h: 190 }, { x: 750, y: 640, w: 100, h: 190 }] },
    { nom: 'Le Trou Fou', tee: [250, 510], trou: { x: 800, y: 510, r: 240, w: 0.9 },
      bord: [[300, 190], [1300, 190], [1460, 350], [1460, 670], [1300, 830], [300, 830], [140, 670], [140, 350]],
      bumpers: [{ x: 800, y: 510, r: 62 }, { x: 520, y: 300, r: 30 }, { x: 1080, y: 300, r: 30 }, { x: 520, y: 720, r: 30 }, { x: 1080, y: 720, r: 30 }],
      boost: [{ x: 1250, y: 470, w: 150, h: 80, a: 180 }] },
    { nom: 'Les Pistons', tee: [270, 510], trou: { x: 1350, y: 510 }, bord: BORD,
      pistons: [{ x: 470, w: 60, h: 300, ph: 0 }, { x: 770, w: 60, h: 300, ph: 2.1 }, { x: 1070, w: 60, h: 300, ph: 4.2 }],
      sable: [{ x: 1220, y: 190, w: 110, h: 200 }, { x: 1220, y: 630, w: 110, h: 200 }] },
    { nom: 'La Rampe Infernale', tee: [260, 510], trou: { x: 1350, y: 510, ay: 220, w: 1.2 }, bord: BORD,
      eau: [{ x: 560, y: 300, w: 230, h: 420 }, { x: 1120, y: 190, w: 110, h: 220 }, { x: 1120, y: 610, w: 110, h: 220 }],
      tremplins: [{ x: 420, y: 440, w: 100, h: 140, a: 0 }, { x: 830, y: 390, w: 100, h: 240, a: 0 }],
      murs: [{ x: 970, y: 190, w: 40, h: 640 }],
      ia: [{ x: 470, y: 510, f: 0.62 }, { x: 880, y: 510, f: 0.8 }] }
  ];

  function creer(api) {
    F.viderAnims();
    var sonOn = function () { return api.params().son !== false; };
    F.sonActif = sonOn;
    var L = F.creerLien(api);
    var GAGNE = window.GOLF_GAGNE || 5;
    var S = {
      etat: 'intro', t0: 0, iTrou: (window.GOLF_TROU || 0) % TROUS.length, trou: null, balles: [], vise: [null, null],
      particules: new F.Particules(), secousse: 0, banniere: null, gagnant: -1, gagnantTrou: -1, flottants: [], ondes: [],
      tJeu: 0, rayonTrou: RT0, annonceGros: false, pop: [0, 0], flashB: {}
    };
    var fondCache = null;

    L.stats = function (P) { var i = L.joueurs.indexOf(P); return { texte: '⛳ ' + P.trous + ' – ' + L.joueurs[1 - i].trous + ' · premier à ' + GAGNE }; };
    L.initialiser({ trous: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, trous: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    if (L.joueurs[0].couleur === L.joueurs[1].couleur) L.joueurs[1].couleur = L.joueurs[1].couleur === MENTHE ? CORAIL : MENTHE;
    if (window.GOLF_IA) { L.joueurs[1].robot = true; if (window.GOLF_IA === 2) L.joueurs[0].robot = true; }
    function J(i) { return L.joueurs[i]; }

    // ---------- Sons ----------
    var audio = null, sortie = null, bruitBuf = null;
    function ac() {
      if (!sonOn()) return null;
      try {
        if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); sortie = audio.createGain(); sortie.gain.value = 0.8; sortie.connect(audio.destination); }
        if (audio.state === 'suspended') audio.resume();
        return audio;
      } catch (e) { return null; }
    }
    function bip(f, duree, type, vol, f2, debut) {
      var a = ac(); if (!a) return;
      var t0 = a.currentTime + (debut || 0), o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + duree);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      o.connect(g); g.connect(sortie); o.start(t0); o.stop(t0 + duree + 0.03);
    }
    function souffle(duree, vol, freq, q, debut, freq2) {
      var a = ac(); if (!a) return;
      if (!bruitBuf) { bruitBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); var d = bruitBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      var t0 = a.currentTime + (debut || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = bruitBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q || 1;
      if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t0 + duree);
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      s.connect(f); f.connect(g); g.connect(sortie); s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.02);
    }
    var derniers = {};
    function limite(nom, ms) { var n = performance.now(); if (n - (derniers[nom] || 0) < ms) return false; derniers[nom] = n; return true; }
    var sons = {
      tir: function (f) { souffle(0.06, 0.4 + 0.4 * f, 3200, 2); bip(180 + 200 * f, 0.08, 'triangle', 0.25, 80); if (f > 0.8) bip(70, 0.2, 'sine', 0.35, 40); },
      mur: function (f) { if (!limite('mur', 40)) return; bip(240 + 120 * f, 0.05, 'square', 0.04 + 0.08 * f, 120); souffle(0.04, 0.1 + 0.25 * f, 1500, 2); },
      bumper: function () { if (!limite('bump', 50)) return; bip(880, 0.12, 'square', 0.08, 1760); bip(1320, 0.18, 'triangle', 0.1, 660, 0.03); },
      moulin: function () { if (!limite('moulin', 60)) return; bip(150, 0.12, 'sawtooth', 0.1, 70); souffle(0.08, 0.35, 700, 1.5); },
      boing: function () { bip(200, 0.35, 'sine', 0.3, 700); bip(400, 0.25, 'triangle', 0.1, 1200, 0.02); },
      atterrit: function () { if (!limite('att', 80)) return; bip(90, 0.15, 'sine', 0.35, 45); souffle(0.1, 0.25, 500, 1); },
      plouf: function () { souffle(0.5, 0.5, 900, 0.8, 0, 250); bip(500, 0.25, 'sine', 0.15, 120); bip(900, 0.12, 'sine', 0.08, 1400, 0.15); },
      boost: function () { if (!limite('boost', 200)) return; souffle(0.4, 0.3, 400, 3, 0, 3000); bip(300, 0.3, 'sawtooth', 0.04, 1200); },
      boum: function (f) { bip(110, 0.25, 'square', 0.2 * f + 0.1, 50); souffle(0.15, 0.6 * f + 0.2, 1800, 1); bip(600, 0.08, 'triangle', 0.15, 300); },
      trou: function () {
        bip(1600, 0.08, 'triangle', 0.12); bip(1200, 0.1, 'triangle', 0.12, null, 0.06); bip(900, 0.12, 'triangle', 0.1, null, 0.12);
        [0, 4, 7, 12, 16].forEach(function (n, i) { bip(523 * Math.pow(2, n / 12), 0.3, 'square', 0.06, null, 0.25 + i * 0.07); });
      },
      rate: function () { bip(300, 0.5, 'sawtooth', 0.06, 100, 0.2); },
      levre: function () { if (!limite('levre', 150)) return; bip(1400, 0.05, 'triangle', 0.08); bip(1100, 0.05, 'triangle', 0.06, null, 0.05); },
      intro: function () { bip(660, 0.12, 'square', 0.06); bip(990, 0.25, 'square', 0.06, null, 0.12); },
      gros: function () { bip(200, 0.6, 'sawtooth', 0.06, 600); },
      victoire: function () {
        [[0, .14], [4, .14], [7, .14], [12, .3], [7, .14], [12, .6]].reduce(function (t, x) {
          bip(523 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'square', 0.07, null, t); bip(262 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'triangle', 0.1, null, t); return t + x[1];
        }, 0);
      }
    };

    // ---------- Téléphones ----------
    function vibre(i, ms) { var P = J(i); if (P && !P.robot) { var j = L.jDe(P); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); } }
    function prete(i) {
      var b = S.balles[i];
      return S.etat === 'jeu' && b && !b.dedans && !b.noye && b.z === 0 && Math.hypot(b.vx, b.vy) < 45;
    }
    function majTelephones(force) {
      L.joueurs.forEach(function (P, i) {
        if (P.robot) return;
        var Q = J(1 - i);
        if (S.etat === 'fin') {
          var gagne = S.gagnant === i;
          L.demander(P, {
            emoji: gagne ? '🏆' : '😤', titre: gagne ? 'Victoire !' : Q.nom + ' gagne…',
            texte: P.nom + ' ' + P.trous + ' – ' + Q.trous + ' ' + Q.nom, fond: FOND_TEL,
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: MENTHE }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        var pret = prete(i);
        if (!force && P.pretEnvoye === pret) return;
        P.pretEnvoye = pret;
        var aide = S.etat === 'intro' ? 'Prépare ta visée…' : S.etat === 'trou' ? (S.gagnantTrou === i ? '⛳ Dans le trou !' : '😤 Trop tard…') : null;
        L.ui(P, { fronde: { couleur: P.couleur, pret: pret, aide: aide }, fond: FOND_TEL });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }

    // ---------- Déroulement ----------
    function nouvellePartie() {
      L.joueurs.forEach(function (P) { P.trous = 0; });
      S.gagnant = -1; S.iTrou = (window.GOLF_TROU || 0) % TROUS.length;
      chargerTrou();
    }
    function chargerTrou() {
      var T = TROUS[S.iTrou];
      S.trou = T; fondCache = null;
      S.balles = [0, 1].map(function (i) {
        var x = T.tee[0], y = T.tee[1] + (i === 0 ? -26 : 26);
        return { x: x, y: y, vx: 0, vy: 0, z: 0, vz: 0, px: x, py: y, coups: 0, dedans: false, noye: false, surBoost: false, surTremplin: false, echelle: 1, trainee: [], ia: { t: F.alea(0.8, 1.6), etape: 0 } };
      });
      S.vise = [null, null]; S.flottants = []; S.ondes = []; S.particules = new F.Particules();
      S.gagnantTrou = -1; S.tJeu = 0; S.rayonTrou = RT0; S.annonceGros = false;
      S.etat = 'intro'; S.t0 = F.t; S.banniere = null;
      sons.intro();
      L.joueurs.forEach(function (P) { P.pretEnvoye = null; });
      majTelephones(true);
    }
    function trouDedans(i) {
      var P = J(i), Q = J(1 - i), b = S.balles[i];
      b.dedans = true; b.vx = b.vy = 0; b.tDedans = F.t;
      if (S.etat !== 'jeu') return;
      P.trous++; S.pop[i] = 1;
      S.gagnantTrou = i; S.etat = 'trou'; S.t0 = F.t;
      var h = trouPos();
      S.particules.gerbe(h.x, h.y, 60, { couleurs: [P.couleur, OR, CREME], vmin: 300, vmax: 900, haut: 300, g: 900, vie: 1.4, forme: 'confetti' });
      S.ondes.push({ x: h.x, y: h.y, t0: F.t, couleur: P.couleur, r: 220 });
      S.secousse = 14;
      sons.trou(); setTimeout(sons.rate, 300);
      vibre(i, [60, 40, 160]); vibre(1 - i, 350);
      var fini = P.trous >= GAGNE;
      S.banniere = { texte: fini ? P.nom + ' gagne !' : 'DANS LE TROU !', sous: fini ? P.trous + ' – ' + Q.trous : P.nom + ' en ' + b.coups + ' coup' + (b.coups > 1 ? 's' : '') + (b.coups === 1 ? ' · TROU EN UN !' : ''), couleur: P.couleur, t0: F.t, duree: fini ? 3 : 2 };
      majTelephones(true);
      setTimeout(function () {
        if (L.arrete) return;
        if (fini) { S.gagnant = i; S.etat = 'fin'; S.t0 = F.t; sons.victoire(); majTelephones(true); }
        else { S.iTrou = (S.iTrou + 1) % TROUS.length; chargerTrou(); }
      }, fini ? 1600 : 2300);
    }

    function tirer(i, a, f) {
      if (!prete(i)) return;
      f = F.borne(+f || 0, 0, 1); a = +a || 0;
      var b = S.balles[i], v = VMIN + (VMAX - VMIN) * Math.pow(f, 1.25);
      b.vx = Math.cos(a) * v; b.vy = -Math.sin(a) * v; b.px = b.x; b.py = b.y; b.coups++;
      S.vise[i] = null;
      sons.tir(f);
      S.particules.gerbe(b.x, b.y, Math.round(5 + 14 * f), { couleurs: [CREME, J(i).couleur], vmin: 60, vmax: 200 + 400 * f, haut: 0, g: 0, vie: 0.4, tmin: 2, tmax: 6 });
      if (f > 0.85) { S.secousse = Math.max(S.secousse, 6); S.ondes.push({ x: b.x, y: b.y, t0: F.t, couleur: J(i).couleur, r: 70 }); }
      majTelephones();
    }

    // ---------- Géométrie mobile ----------
    function trouPos() {
      var T = S.trou.trou, t = S.tJeu;
      if (T.r) return { x: T.x + Math.cos(t * T.w) * T.r, y: T.y + Math.sin(t * T.w) * T.r };
      if (T.ay) return { x: T.x, y: T.y + Math.sin(t * T.w) * T.ay };
      return { x: T.x, y: T.y };
    }
    function pistonY(p, t) { return 230 + 130 * (1 + Math.sin(t * 1.5 + p.ph)); } // haut du piston : 230 → 490
    function dedansRect(r, x, y) { return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h; }

    // ---------- Collisions ----------
    // Repousse la balle hors d'un point de contact q (avec normale n), en tenant compte de la vitesse de la surface.
    function resoudre(b, qx, qy, nx, ny, epais, svx, svy, e) {
      b.x = qx + nx * (RB + epais); b.y = qy + ny * (RB + epais);
      var rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
      if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; return -vn; }
      return 0;
    }
    function segment(b, ax, ay, bx, by, epais, svx, svy, e) {
      var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      var t = F.borne(((b.x - ax) * dx + (b.y - ay) * dy) / l2, 0, 1), qx = ax + dx * t, qy = ay + dy * t;
      var ex = b.x - qx, ey = b.y - qy, d = Math.hypot(ex, ey);
      if (d >= RB + epais) return -1;
      if (d < 0.001) { ex = -dy; ey = dx; d = Math.hypot(ex, ey) || 1; }
      return resoudre(b, qx, qy, ex / d, ey / d, epais, svx ? svx(qx, qy) : 0, svy ? svy(qx, qy) : 0, e);
    }
    function boite(b, r, svx, svy, e) {
      var qx = F.borne(b.x, r.x, r.x + r.w), qy = F.borne(b.y, r.y, r.y + r.h), dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
      if (d >= RB) return -1;
      var nx, ny;
      if (d < 0.001) { // centre dedans : on sort par le côté le plus proche
        var g = b.x - r.x, dr = r.x + r.w - b.x, h = b.y - r.y, bs = r.y + r.h - b.y, m = Math.min(g, dr, h, bs);
        if (m === g) { nx = -1; ny = 0; qx = r.x; } else if (m === dr) { nx = 1; ny = 0; qx = r.x + r.w; } else if (m === h) { nx = 0; ny = -1; qy = r.y; } else { nx = 0; ny = 1; qy = r.y + r.h; }
      } else { nx = dx / d; ny = dy / d; }
      return resoudre(b, qx, qy, nx, ny, 0, svx || 0, svy || 0, e);
    }
    function impactMur(b, v) {
      if (v < 120) return;
      var f = F.borne(v / 2000, 0, 1);
      sons.mur(f);
      if (f > 0.3) { S.particules.gerbe(b.x, b.y, Math.round(3 + 8 * f), { couleurs: [CREME, '#ffe08a'], vmin: 60, vmax: 300 * f + 60, haut: 0, g: 0, vie: 0.3, tmin: 2, tmax: 5 }); S.secousse = Math.max(S.secousse, 4 * f); }
    }

    function etapeBalle(i, h, t) {
      var b = S.balles[i], T = S.trou;
      if (b.dedans || b.noye) return;
      b.x += b.vx * h; b.y += b.vy * h;
      if (b.z > 0 || b.vz > 0) {
        b.z += b.vz * h; b.vz -= GZ * h;
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -350) { b.vz = -b.vz * 0.28; sons.atterrit(); S.particules.gerbe(b.x, b.y, 8, { couleurs: ['#c9f2a7', '#8fd46b'], vmin: 40, vmax: 180, haut: 0, g: 0, vie: 0.4, tmin: 2, tmax: 5 }); }
          else b.vz = 0;
        }
      }
      var sol = b.z < 6;
      // Bords du parcours (toujours)
      var bord = T.bord;
      for (var k = 0; k < bord.length; k++) {
        var p = bord[k], q = bord[(k + 1) % bord.length];
        impactMur(b, segment(b, p[0], p[1], q[0], q[1], 0, null, null, 0.8));
      }
      if (!sol) return;
      (T.murs || []).forEach(function (r) { impactMur(b, boite(b, r, 0, 0, 0.75)); });
      (T.pistons || []).forEach(function (p) {
        var y = pistonY(p, t), vy = 130 * 1.5 * Math.cos(t * 1.5 + p.ph);
        var v = boite(b, { x: p.x, y: y, w: p.w, h: p.h }, 0, vy, 0.7);
        if (v > 0) impactMur(b, v + 200);
      });
      (T.bumpers || []).forEach(function (u, k2) {
        var dx = b.x - u.x, dy = b.y - u.y, d = Math.hypot(dx, dy);
        if (d >= u.r + RB) return;
        var nx = dx / (d || 1), ny = dy / (d || 1);
        resoudre(b, u.x + nx * u.r, u.y + ny * u.r, nx, ny, 0, 0, 0, 0.9);
        b.vx += nx * 420; b.vy += ny * 420;
        S.flashB[S.iTrou + ':' + k2] = F.t;
        sons.bumper(); vibre(i, 25);
        S.particules.gerbe(u.x + nx * u.r, u.y + ny * u.r, 10, { couleurs: ['#ff4fd8', OR, CREME], vmin: 100, vmax: 400, haut: 0, g: 0, vie: 0.35, tmin: 2, tmax: 6 });
      });
      (T.moulins || []).forEach(function (m) {
        var d0 = Math.hypot(b.x - m.x, b.y - m.y);
        if (d0 > m.l + RB + 12) return;
        // moyeu
        if (d0 < 28 + RB) { var nx = (b.x - m.x) / (d0 || 1), ny = (b.y - m.y) / (d0 || 1); impactMur(b, resoudre(b, m.x + nx * 28, m.y + ny * 28, nx, ny, 0, 0, 0, 0.6)); }
        for (var n = 0; n < m.n; n++) {
          var a = t * m.w + n * Math.PI * 2 / m.n;
          var v = segment(b, m.x, m.y, m.x + Math.cos(a) * m.l, m.y + Math.sin(a) * m.l, 10,
            function (qx, qy) { return -m.w * (qy - m.y); }, function (qx) { return m.w * (qx - m.x); }, 0.6);
          if (v > 60) { sons.moulin(); S.secousse = Math.max(S.secousse, 3); vibre(i, 30); }
        }
      });
    }

    function effetsSol(i, dt) {
      var b = S.balles[i], T = S.trou;
      if (b.dedans || b.noye) return;
      var v = Math.hypot(b.vx, b.vy);
      if (b.z > 0) return; // en l'air : pas de frottement ni de pièges
      // Eau
      if ((T.eau || []).some(function (r) { return dedansRect(r, b.x, b.y); })) {
        b.noye = true; b.tNoye = F.t; b.vx = b.vy = 0;
        sons.plouf(); vibre(i, [80, 60, 80]);
        for (var k = 0; k < 26; k++) S.particules.ajouter(b.x, b.y, { vx: F.alea(-220, 220), vy: F.alea(-520, -150), g: 1300, vie: F.alea(0.5, 0.9), taille: F.alea(5, 10), couleur: F.choisir(['#9fe7ff', '#e8fbff', '#4fc3f7']) });
        S.ondes.push({ x: b.x, y: b.y, t0: F.t, couleur: '#bff3ff', r: 60 });
        flottant(b.x, b.y - 30, 'PLOUF ! +1', '#9fe7ff');
        b.coups++;
        return;
      }
      // Trou : aspiration près du bord, chute si pas trop rapide
      var h = trouPos(), dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy), R = S.rayonTrou;
      if (d < R * 1.7 && d > 0.01) {
        if (d < R) {
          if (v < VCAPT) { trouDedans(i); return; }
          sons.levre(); // trop vite : la balle saute par-dessus en déviant un peu
          b.vx += dx / d * 300 * dt * 60 * 0.05; b.vy += dy / d * 300 * dt * 60 * 0.05;
        } else { b.vx += dx / d * 1100 * dt; b.vy += dy / d * 1100 * dt; }
      }
      // Boost
      var surB = null;
      (T.boost || []).forEach(function (r) { if (dedansRect(r, b.x, b.y)) surB = r; });
      if (surB) {
        if (!b.surBoost) { sons.boost(); vibre(i, 40); }
        b.vx += Math.cos(surB.a * RAD) * 5200 * dt; b.vy += Math.sin(surB.a * RAD) * 5200 * dt;
        v = Math.hypot(b.vx, b.vy); if (v > 2600) { b.vx *= 2600 / v; b.vy *= 2600 / v; }
        if (Math.random() < 0.6) S.particules.ajouter(b.x, b.y, { vx: -b.vx * 0.15 + F.alea(-40, 40), vy: -b.vy * 0.15 + F.alea(-40, 40), g: 0, vie: 0.35, taille: 6, couleur: F.choisir(['#7df9ff', '#ffffff', OR]) });
      }
      b.surBoost = !!surB;
      // Tremplin
      var surT = null;
      (T.tremplins || []).forEach(function (r) { if (dedansRect(r, b.x, b.y)) surT = r; });
      if (surT && !b.surTremplin && v > 200) {
        b.vz = Math.min(820, 0.36 * v + 120); b.z = 0.01; b.vx *= 1.12; b.vy *= 1.12;
        sons.boing(); vibre(i, [20, 20, 40]);
        flottant(b.x, b.y - 40, 'HOP !', OR);
      }
      b.surTremplin = !!surT;
      // Frottement (beaucoup plus fort dans le sable)
      var sable = (T.sable || []).some(function (r) { return dedansRect(r, b.x, b.y); });
      var A = sable ? FR_A * 6 : FR_A, B = sable ? FR_B * 3.5 : FR_B;
      v = Math.hypot(b.vx, b.vy);
      if (v > 0) {
        if (sable && v > 200 && Math.random() < 0.5) S.particules.ajouter(b.x, b.y, { vx: F.alea(-80, 80), vy: F.alea(-120, -20), g: 400, vie: 0.4, taille: 4, couleur: '#e9cf8f' });
        var nv = v - (A + B * v) * dt;
        if (nv < 12 && !surB) { b.vx = b.vy = 0; }
        else { b.vx *= nv / v; b.vy *= nv / v; }
      }
    }

    function chocBalles() {
      var a = S.balles[0], b = S.balles[1];
      if (a.dedans || b.dedans || a.noye || b.noye || Math.abs(a.z - b.z) > 18) return;
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= RB * 2 || d < 0.001) return;
      var nx = dx / d, ny = dy / d, rec = (RB * 2 - d) / 2;
      a.x -= nx * rec; a.y -= ny * rec; b.x += nx * rec; b.y += ny * rec;
      var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn >= 0) return;
      var j = -(1 + 0.95) * vn / 2;
      a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
      var f = F.borne(-vn / 1800, 0, 1);
      if (f > 0.12) {
        sons.boum(f);
        S.secousse = Math.max(S.secousse, 6 + 14 * f);
        var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        S.particules.gerbe(mx, my, Math.round(10 + 24 * f), { couleurs: [J(0).couleur, J(1).couleur, OR, CREME], vmin: 120, vmax: 300 + 700 * f, haut: 0, g: 0, vie: 0.5, tmin: 3, tmax: 8, forme: 'etoile' });
        S.ondes.push({ x: mx, y: my, t0: F.t, couleur: OR, r: 80 + 100 * f });
        if (f > 0.3) flottant(mx, my - 40, F.choisir(['BOUM !', 'BAM !', 'DÉGAGE !', 'PAF !']), OR, 1 + f);
        vibre(0, Math.round(40 + 120 * f)); vibre(1, Math.round(40 + 120 * f));
      }
    }
    function flottant(x, y, txt, couleur, taille) { S.flottants.push({ x: x, y: y, txt: txt, couleur: couleur, t0: F.t, s: taille || 1 }); }

    // ---------- Robot ----------
    function distanceArret(v0) { var d = 0, v = v0, h = 1 / 120; while (v > 12) { d += v * h; v -= (FR_A + FR_B * v) * h; } return d; }
    var tableArret = [];
    for (var kf = 0; kf <= 40; kf++) { var ff = kf / 40; tableArret.push(distanceArret(VMIN + (VMAX - VMIN) * Math.pow(ff, 1.25))); }
    function forcePour(d) { for (var k = 0; k <= 40; k++) if (tableArret[k] >= d) return k / 40; return 1; }
    function robot(i, dt) {
      var b = S.balles[i], ia = b.ia, T = S.trou;
      if (!prete(i)) return;
      ia.t -= dt;
      if (ia.t > 0) return;
      var chemin = T.ia || [], cible = null, force = null;
      while (ia.etape < chemin.length) {
        var w = chemin[ia.etape];
        if (Math.hypot(w.x - b.x, w.y - b.y) < 110 || (w.x < b.x - 40)) { ia.etape++; continue; }
        cible = w; force = w.f; break;
      }
      if (!cible) cible = trouPos();
      var dx = cible.x - b.x, dy = cible.y - b.y, d = Math.hypot(dx, dy);
      var bruit = 0.05 + Math.min(0.4, b.coups * 0.04);
      var a = Math.atan2(-dy, dx) + F.alea(-bruit, bruit);
      var f = force || F.borne(forcePour(d * (chemin.length > ia.etape ? 0.9 : 1.05)) * F.alea(0.9, 1.15), 0.08, 1);
      S.vise[i] = { a: a, f: f, t: F.t };
      setTimeout(function () { if (!L.arrete) tirer(i, a, f); }, 350);
      ia.t = F.alea(1.0, 2.0);
    }

    function majPhysique(dt) {
      var T = S.trou;
      if (S.etat === 'intro' && F.t - S.t0 > 1.8) { S.etat = 'jeu'; majTelephones(true); }
      if (S.etat === 'jeu' || S.etat === 'trou') S.tJeu += dt;
      // Le trou grossit si ça traîne (mort subite douce)
      if (S.etat === 'jeu' && S.tJeu > 40) {
        S.rayonTrou = RT0 * (1 + Math.min(1.3, (S.tJeu - 40) / 35));
        if (!S.annonceGros) { S.annonceGros = true; sons.gros(); S.banniere = { texte: 'LE TROU GROSSIT !', sous: 'Dépêchez-vous', couleur: OR, t0: F.t, duree: 1.4 }; }
      }
      L.joueurs.forEach(function (P, i) { if (P.robot) robot(i, dt); });
      var n = 8, h = dt / n;
      for (var k = 0; k < n; k++) {
        var t = S.tJeu - dt + h * (k + 1);
        etapeBalle(0, h, t); etapeBalle(1, h, t); chocBalles();
      }
      effetsSol(0, dt); effetsSol(1, dt);
      S.balles.forEach(function (b, i) {
        if (b.noye && F.t - b.tNoye > 0.9) { b.noye = false; b.x = b.px; b.y = b.py; b.vx = b.vy = 0; b.z = 0; b.vz = 0; b.apparition = F.t; }
        var v = Math.hypot(b.vx, b.vy);
        if (!b.dedans && !b.noye && v > 300) { b.trainee.push({ x: b.x, y: b.y - b.z }); if (b.trainee.length > 12) b.trainee.shift(); }
        else if (b.trainee.length) b.trainee.shift();
      });
      majTelephones();
    }

    // ---------- Dessin ----------
    function hexA(hex, a) {
      var h = hex.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
    }
    function chemin(c, pts) { c.beginPath(); pts.forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
    function dessinerFond(c) {
      var T = S.trou;
      // Ciel de fête foraine au crépuscule
      var g = c.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#2b1458'); g.addColorStop(0.6, '#5a1f6e'); g.addColorStop(1, '#8a2d5f');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (var x = 0; x < 1600; x += 46) for (var y = (x / 46) % 2 ? 23 : 0; y < 900; y += 46) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      // Socle (ombre portée) puis bordure
      c.save(); c.translate(10, 16); chemin(c, T.bord); c.fillStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 56; c.strokeStyle = 'rgba(0,0,0,.4)'; c.fill(); c.stroke(); c.restore();
      chemin(c, T.bord); c.lineJoin = 'round'; c.lineWidth = 52; c.strokeStyle = '#e8e0cf'; c.stroke();
      chemin(c, T.bord); c.lineWidth = 52; c.setLineDash([46, 46]); c.strokeStyle = '#e2403f'; c.stroke(); c.setLineDash([]);
      chemin(c, T.bord); c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
      // Gazon à bandes
      c.save(); chemin(c, T.bord); c.clip();
      c.fillStyle = '#3fa34d'; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = '#4bb45a';
      for (var s = -900; s < 1600; s += 120) { c.beginPath(); c.moveTo(s, 900); c.lineTo(s + 60, 900); c.lineTo(s + 960, 0); c.lineTo(s + 900, 0); c.closePath(); c.fill(); }
      var v = c.createRadialGradient(800, 510, 200, 800, 510, 900); v.addColorStop(0, 'rgba(255,255,200,.08)'); v.addColorStop(1, 'rgba(0,0,0,.25)');
      c.fillStyle = v; c.fillRect(0, 0, 1600, 900);
      // Sable
      (T.sable || []).forEach(function (r) {
        c.fillStyle = '#e3c27d'; F.rr(c, r.x, r.y, r.w, r.h, 30); c.fill();
        c.fillStyle = 'rgba(160,120,60,.35)';
        for (var k = 0; k < r.w * r.h / 300; k++) { c.beginPath(); c.arc(r.x + 10 + Math.random() * (r.w - 20), r.y + 10 + Math.random() * (r.h - 20), 1.8, 0, 7); c.fill(); }
        c.strokeStyle = 'rgba(120,80,30,.35)'; c.lineWidth = 4; F.rr(c, r.x, r.y, r.w, r.h, 30); c.stroke();
      });
      // Eau (fond)
      (T.eau || []).forEach(function (r) {
        c.fillStyle = '#1f6fb2'; F.rr(c, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 22); c.fill();
        var ge = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h); ge.addColorStop(0, '#36a3e8'); ge.addColorStop(1, '#1b5ea8');
        c.fillStyle = ge; F.rr(c, r.x, r.y, r.w, r.h, 18); c.fill();
      });
      // Tremplins
      (T.tremplins || []).forEach(function (r) {
        c.save(); c.translate(r.x + r.w / 2, r.y + r.h / 2); c.rotate(r.a * RAD);
        var w = r.a % 180 === 0 ? r.w : r.h, hh = r.a % 180 === 0 ? r.h : r.w;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(-w / 2 + 6, -hh / 2 + 8, w, hh);
        var gt = c.createLinearGradient(-w / 2, 0, w / 2, 0); gt.addColorStop(0, '#d97a1f'); gt.addColorStop(1, '#ffd166');
        c.fillStyle = gt; c.fillRect(-w / 2, -hh / 2, w, hh);
        c.save(); c.beginPath(); c.rect(-w / 2, -hh / 2, w, hh); c.clip();
        c.fillStyle = 'rgba(40,20,0,.25)'; for (var k = -hh; k < w + hh; k += 26) { c.beginPath(); c.moveTo(-w / 2 + k, -hh / 2); c.lineTo(-w / 2 + k + 13, -hh / 2); c.lineTo(-w / 2 + k + 13 - hh, hh / 2); c.lineTo(-w / 2 + k - hh, hh / 2); c.fill(); }
        c.restore();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - 10, 0); c.lineTo(-w / 2 + 22, -hh * 0.3); c.lineTo(-w / 2 + 22, hh * 0.3); c.closePath(); c.globalAlpha = 0.75; c.fill(); c.globalAlpha = 1;
        c.fillStyle = '#7a3d00'; c.fillRect(w / 2 - 8, -hh / 2, 8, hh);
        c.restore();
      });
      // Murs bas (briques)
      (T.murs || []).forEach(function (r) { brique(c, r.x, r.y, r.w, r.h); });
      // Départ
      c.fillStyle = 'rgba(255,255,255,.18)'; F.rr(c, T.tee[0] - 40, T.tee[1] - 70, 80, 140, 16); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; F.rr(c, T.tee[0] - 40, T.tee[1] - 70, 80, 140, 16); c.stroke();
      c.restore();
      // Guirlande lumineuse en haut
      for (var gx = 40; gx < 1600; gx += 60) {
        var gy = 28 + 14 * Math.sin(gx / 1600 * Math.PI * 6);
        c.fillStyle = ['#ffd166', '#ff6f91', '#7df9ff', '#9bff8a'][(gx / 60) % 4 | 0];
        c.beginPath(); c.arc(gx, gy + 132, 5, 0, 7); c.fill();
      }
    }
    function brique(c, x, y, w, h) {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 6, y + 9, w, h);
      c.fillStyle = '#b8452f'; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(70,20,10,.45)'; c.lineWidth = 2;
      var horiz = w < h;
      for (var k = 0; k < (horiz ? h : w); k += 22) {
        c.beginPath();
        if (horiz) { c.moveTo(x, y + k); c.lineTo(x + w, y + k); c.moveTo(x + w / 2, y + k); c.lineTo(x + w / 2, y + k + 11); }
        else { c.moveTo(x + k, y); c.lineTo(x + k, y + h); }
        c.stroke();
      }
      c.fillStyle = 'rgba(255,220,190,.35)'; c.fillRect(x, y, w, 4); c.fillRect(x, y, 4, h);
    }

    function dessinerDynamique(c) {
      var T = S.trou, t = S.tJeu;
      // Reflets de l'eau
      (T.eau || []).forEach(function (r) {
        c.save(); F.rr(c, r.x, r.y, r.w, r.h, 18); c.clip();
        c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 3;
        for (var y = r.y + 20; y < r.y + r.h; y += 34) {
          c.beginPath();
          for (var x = r.x; x <= r.x + r.w; x += 20) { var yy = y + Math.sin(x / 30 + F.t * 2 + y) * 5; if (x === r.x) c.moveTo(x, yy); else c.lineTo(x, yy); }
          c.stroke();
        }
        c.restore();
      });
      // Boosts (chevrons qui défilent)
      (T.boost || []).forEach(function (r) {
        c.save(); c.translate(r.x + r.w / 2, r.y + r.h / 2); c.rotate(r.a * RAD);
        var vert = Math.abs(Math.sin(r.a * RAD)) > 0.5, w = vert ? r.h : r.w, h = vert ? r.w : r.h;
        c.fillStyle = '#1b1f3a'; F.rr(c, -w / 2, -h / 2, w, h, 12); c.fill();
        c.beginPath(); c.rect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8); c.clip();
        var dec = (F.t * 160) % 50;
        for (var x = -w / 2 - 50 + dec; x < w / 2 + 50; x += 50) {
          var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(F.t * 8 - x / 30));
          c.strokeStyle = 'rgba(125,249,255,' + a + ')'; c.lineWidth = 8; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x - 12, -h * 0.28); c.lineTo(x + 8, 0); c.lineTo(x - 12, h * 0.28); c.stroke();
        }
        c.restore();
      });
      // Pistons
      (T.pistons || []).forEach(function (p) {
        var y = pistonY(p, t);
        c.fillStyle = '#555c78'; c.fillRect(p.x + p.w / 2 - 8, 190, 16, y - 190);
        brique(c, p.x, y, p.w, p.h);
        c.fillStyle = '#ffd166'; c.fillRect(p.x, y + p.h - 10, p.w, 10);
        c.fillStyle = '#1b1f3a'; for (var k = 0; k < p.w; k += 20) c.fillRect(p.x + k, y + p.h - 10, 10, 10);
      });
      // Bumpers
      (T.bumpers || []).forEach(function (u, k) {
        var fl = F.t - (S.flashB[S.iTrou + ':' + k] || -9), e = Math.max(0, 1 - fl * 5), r = u.r * (1 + 0.15 * e);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(u.x + 6, u.y + 10, r, 0, 7); c.fill();
        if (e > 0) { c.fillStyle = 'rgba(255,79,216,' + 0.4 * e + ')'; c.beginPath(); c.arc(u.x, u.y, r + 22 * e, 0, 7); c.fill(); }
        c.fillStyle = e > 0.3 ? '#fff' : '#ff4fd8'; c.beginPath(); c.arc(u.x, u.y, r, 0, 7); c.fill();
        c.fillStyle = '#8f1f7a'; c.beginPath(); c.arc(u.x, u.y, r * 0.68, 0, 7); c.fill();
        c.fillStyle = OR; c.beginPath(); c.arc(u.x, u.y, r * 0.42, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(u.x - r * 0.25, u.y - r * 0.3, r * 0.2, 0, 7); c.fill();
      });
      // Trou + drapeau
      var hp = trouPos(), R = S.rayonTrou;
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(hp.x, hp.y, R + 6, (R + 6) * 0.9, 0, 0, 7); c.fill();
      c.fillStyle = '#0b0b10'; c.beginPath(); c.ellipse(hp.x, hp.y, R, R * 0.9, 0, 0, 7); c.fill();
      c.fillStyle = '#2a2a33'; c.beginPath(); c.ellipse(hp.x, hp.y + R * 0.35, R * 0.8, R * 0.45, 0, 0, 7); c.fill();
      if (S.rayonTrou > RT0 * 1.05) { c.strokeStyle = 'rgba(255,200,87,' + (0.5 + 0.5 * Math.sin(F.t * 10)) + ')'; c.lineWidth = 4; c.beginPath(); c.arc(hp.x, hp.y, R + 14, 0, 7); c.stroke(); }
      c.strokeStyle = '#ddd'; c.lineWidth = 5; c.beginPath(); c.moveTo(hp.x, hp.y); c.lineTo(hp.x, hp.y - 110); c.stroke();
      var fl2 = Math.sin(F.t * 7) * 8;
      c.fillStyle = S.gagnantTrou >= 0 ? J(S.gagnantTrou).couleur : '#ff3b3b';
      c.beginPath(); c.moveTo(hp.x, hp.y - 110); c.quadraticCurveTo(hp.x + 30, hp.y - 100 + fl2, hp.x + 62, hp.y - 92 + fl2 * 0.5); c.quadraticCurveTo(hp.x + 30, hp.y - 82 + fl2, hp.x, hp.y - 72); c.fill();
    }

    function dessinerMoulins(c) {
      var T = S.trou, t = S.tJeu;
      (T.moulins || []).forEach(function (m) {
        // ombre des pales
        for (var pass = 0; pass < 2; pass++) {
          for (var n = 0; n < m.n; n++) {
            var a = t * m.w + n * Math.PI * 2 / m.n;
            c.save(); c.translate(m.x + (pass ? 0 : 10), m.y + (pass ? 0 : 16)); c.rotate(a);
            c.fillStyle = pass ? '#f4ecd8' : 'rgba(0,0,0,.3)'; F.rr(c, 20, -11, m.l - 20, 22, 8); c.fill();
            if (pass) {
              c.fillStyle = '#c0392b'; F.rr(c, 50, -11, m.l - 60, 22, 6); c.fill();
              c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
              for (var k = 60; k < m.l - 10; k += 24) { c.beginPath(); c.moveTo(k, -11); c.lineTo(k, 11); c.stroke(); }
            }
            c.restore();
          }
        }
        // moyeu (petite maison ronde)
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(m.x + 6, m.y + 10, 30, 0, 7); c.fill();
        c.fillStyle = '#6d4c8f'; c.beginPath(); c.arc(m.x, m.y, 30, 0, 7); c.fill();
        c.fillStyle = OR; c.beginPath(); c.arc(m.x, m.y, 12, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(m.x, m.y, 30, 0, 7); c.stroke();
      });
    }

    function dessinerBalle(c, i) {
      var b = S.balles[i], P = J(i);
      if (b.noye) return;
      var s = 1;
      if (b.dedans) { s = Math.max(0, 1 - (F.t - b.tDedans) * 4); if (s <= 0) return; }
      if (b.apparition && F.t - b.apparition < 0.35) s = F.ease.back(Math.min(1, (F.t - b.apparition) / 0.35));
      // traînée
      for (var k = 1; k < b.trainee.length; k++) {
        var a = b.trainee[k - 1], q = b.trainee[k], f = k / b.trainee.length;
        c.strokeStyle = hexA(P.couleur, 0.5 * f); c.lineWidth = RB * 2 * f; c.lineCap = 'round';
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(q.x, q.y); c.stroke();
      }
      var z = b.z, sz = 1 + z / 160;
      c.fillStyle = 'rgba(0,0,0,' + (0.35 - Math.min(0.2, z / 800)) + ')'; c.beginPath(); c.ellipse(b.x + 4 + z * 0.15, b.y + 6 + z * 0.25, RB * s * (1 + z / 400), RB * 0.8 * s, 0, 0, 7); c.fill();
      c.save(); c.translate(b.x, b.y - z); c.scale(s * sz, s * sz);
      c.fillStyle = hexA(P.couleur, 0.35); c.beginPath(); c.arc(0, 0, RB + 9, 0, 7); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, RB, 0, 7); c.fill();
      c.strokeStyle = P.couleur; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, RB - 2.5, 0, 7); c.stroke();
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(3, 3, RB * 0.6, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(-4, -5, 4, 0, 7); c.fill();
      c.restore();
      // Repère « prête »
      if (prete(i) && !P.robot) {
        var pulse = 0.5 + 0.5 * Math.sin(F.t * 6);
        c.strokeStyle = hexA(P.couleur, 0.5 + 0.4 * pulse); c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, RB + 12 + 4 * pulse, 0, 7); c.stroke();
      }
    }

    function dessinerVisee(c, i) {
      var v = S.vise[i], b = S.balles[i];
      if (!v || v.f <= 0 || F.t - v.t > 0.6 || b.dedans || b.noye) return;
      var P = J(i), L2 = 60 + 380 * v.f, dx = Math.cos(v.a), dy = -Math.sin(v.a);
      var col = v.f < 0.5 ? '#ffd166' : v.f < 0.85 ? '#ff9f43' : '#ff4d4d';
      for (var k = 1; k <= 10; k++) {
        var f = k / 10, x = b.x + dx * (RB + 10 + L2 * f), y = b.y + dy * (RB + 10 + L2 * f);
        c.fillStyle = k % 2 ? P.couleur : col; c.globalAlpha = 1 - f * 0.6;
        c.beginPath(); c.arc(x, y, 7 - f * 3, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      var ex = b.x + dx * (RB + 22 + L2), ey = b.y + dy * (RB + 22 + L2), a = Math.atan2(dy, dx);
      c.fillStyle = col; c.beginPath(); c.moveTo(ex + Math.cos(a) * 20, ey + Math.sin(a) * 20); c.lineTo(ex + Math.cos(a + 2.4) * 16, ey + Math.sin(a + 2.4) * 16); c.lineTo(ex + Math.cos(a - 2.4) * 16, ey + Math.sin(a - 2.4) * 16); c.fill();
      // jauge sous la balle
      c.fillStyle = 'rgba(0,0,0,.5)'; F.rr(c, b.x - 40, b.y + 30, 80, 12, 6); c.fill();
      c.fillStyle = col; F.rr(c, b.x - 40, b.y + 30, 80 * v.f, 12, 6); c.fill();
    }

    function texteAjuste(c, txt, x, y, largeur, taille, couleur, align) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, align: align });
    }
    function tableau(c) {
      var CX = 800;
      [0, 1].forEach(function (i) {
        var P = J(i), cote = i === 0 ? -1 : 1, pop = S.pop[i];
        S.pop[i] = Math.max(0, pop - 0.03);
        texteAjuste(c, P.nom + (P.robot ? ' 🤖' : ''), CX + cote * 250, 50, 330, 34, CREME, i === 0 ? 'right' : 'left');
        // pastilles de trous gagnés
        for (var k = 0; k < GAGNE; k++) {
          var px = i === 0 ? CX - 250 - 14 - k * 34 : CX + 250 + 14 + k * 34;
          var plein = k < P.trous, s = plein && k === P.trous - 1 ? 1 + pop * 0.8 : 1;
          c.fillStyle = plein ? P.couleur : 'rgba(255,255,255,.15)';
          c.beginPath(); c.arc(px, 98, 12 * s, 0, 7); c.fill();
        }
        var b = S.balles[i];
        F.texte(c, b.coups + ' coup' + (b.coups > 1 ? 's' : ''), CX + cote * 170, 98, 22, 'rgba(255,247,232,.7)', { contour: false, poids: 600 });
        if (!P.robot && !L.connecte(P)) F.texte(c, '📵', CX + cote * 170, 60, 26, CORAIL, { contour: false });
      });
      F.texte(c, '⛳ Trou ' + (S.iTrou + 1), CX, 44, 30, OR, { contour: false });
      texteAjuste(c, S.trou.nom, CX, 84, 220, 24, CREME);
    }
    function introDessin(c) {
      if (S.etat !== 'intro') return;
      var t = F.t - S.t0, e = F.ease.back(Math.min(1, t / 0.35)), sortie = Math.max(0, (t - 1.45) / 0.35);
      c.save(); c.globalAlpha = 1 - sortie; c.translate(800, 510); c.scale(e, e); c.rotate(-0.04);
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -420, -84, 840, 180, 34); c.fill();
      c.fillStyle = OR; F.rr(c, -430, -96, 860, 180, 34); c.fill();
      F.texte(c, 'TROU ' + (S.iTrou + 1), 0, -36, 44, NUIT, { contour: false });
      texteAjuste(c, S.trou.nom, 0, 28, 780, 74, NUIT);
      c.restore();
    }
    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.25), so = Math.max(0, (t - (b.duree - 0.3)) / 0.3), s = F.ease.back(e);
      c.save(); c.globalAlpha = 1 - so; c.translate(800, 510); c.rotate(-0.05); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -440, -84, 880, 180, 34); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -450, -96, 900, 180, 34); c.fill();
      texteAjuste(c, b.texte, 0, -24, 820, 84, NUIT);
      texteAjuste(c, b.sous, 0, 50, 820, 34, NUIT);
      c.restore();
    }
    function flottantsDessin(c) {
      for (var k = S.flottants.length - 1; k >= 0; k--) {
        var f = S.flottants[k], t = F.t - f.t0;
        if (t > 1) { S.flottants.splice(k, 1); continue; }
        var s = F.ease.back(Math.min(1, t / 0.2)) * f.s;
        c.save(); c.globalAlpha = 1 - Math.max(0, (t - 0.6) / 0.4); c.translate(f.x, f.y - t * 60); c.scale(s, s); c.rotate(-0.08);
        F.texte(c, f.txt, 0, 0, 40, f.couleur, { contour: 'rgba(26,15,46,.9)', epaisseur: 8 });
        c.restore();
      }
    }
    function finDessin(c) {
      if (S.etat !== 'fin') return;
      var P = J(S.gagnant), a = Math.min(1, (F.t - S.t0) / 0.5);
      c.save(); c.globalAlpha = a * 0.78; c.fillStyle = NUIT; c.fillRect(0, 0, 1600, 900); c.restore();
      c.save(); c.globalAlpha = a;
      F.texte(c, '🏆', 800, 330, 150, CREME, { contour: false });
      texteAjuste(c, P.nom + ' gagne !', 800, 490, 1100, 100, P.couleur);
      F.texte(c, J(0).trous + ' – ' + J(1).trous, 800, 600, 70, CREME, { contour: false });
      F.texte(c, 'Revanche ou menu sur le téléphone', 800, 690, 30, 'rgba(255,247,232,.7)', { contour: false, poids: 600 });
      c.restore();
      if (Math.random() < 0.5) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 220), g: 120, vie: 6, taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, MENTHE, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(dt, 0.05);
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      if (S.etat !== 'fin') majPhysique(dt);
      var sc = F.virtuel(c, W, H, NUIT);
      if (!fondCache || fondCache.w !== W || fondCache.h !== H || fondCache.trou !== S.trou) {
        var off = document.createElement('canvas'); off.width = Math.round(1600 * sc); off.height = Math.round(900 * sc);
        var oc = off.getContext('2d'); oc.scale(sc, sc); dessinerFond(oc);
        fondCache = { w: W, h: H, img: off, trou: S.trou };
      }
      var sx = 0, sy = 0;
      if (S.secousse > 0.3) { sx = F.alea(-1, 1) * S.secousse; sy = F.alea(-1, 1) * S.secousse; }
      S.secousse *= Math.pow(0.003, dt);
      c.translate(sx, sy);
      c.drawImage(fondCache.img, 0, 0, 1600, 900);
      dessinerDynamique(c);
      // balles au sol sous les moulins, balles en l'air par-dessus
      [0, 1].forEach(function (i) { if (S.balles[i].z < 6) dessinerBalle(c, i); });
      dessinerMoulins(c);
      [0, 1].forEach(function (i) { if (S.balles[i].z >= 6) dessinerBalle(c, i); });
      dessinerVisee(c, 0); dessinerVisee(c, 1);
      for (var k = S.ondes.length - 1; k >= 0; k--) {
        var o = S.ondes[k], ot = (F.t - o.t0) / 0.45;
        if (ot >= 1) { S.ondes.splice(k, 1); continue; }
        c.strokeStyle = hexA(o.couleur, 0.85 * (1 - ot)); c.lineWidth = 10 * (1 - ot);
        c.beginPath(); c.arc(o.x, o.y, 10 + o.r * F.ease.out(ot), 0, 7); c.stroke();
      }
      S.particules.dessiner(c);
      flottantsDessin(c);
      tableau(c);
      introDessin(c);
      banniereDessin(c);
      finDessin(c);
      c.restore();
    }

    nouvellePartie();

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || P.robot) return;
        var i = L.joueurs.indexOf(P);
        if (m.t === 'vise') S.vise[i] = { a: +m.a || 0, f: F.borne(+m.f || 0, 0, 1), t: F.t };
        else if (m.t === 'tir') tirer(i, m.a, m.f);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) { P.pretEnvoye = null; majTelephones(true); }
        else L.arrivee(j, { emoji: '🍿', titre: 'Match en cours', texte: 'Regarde la télé ! Seuls deux joueurs s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); if (audio) { try { audio.close(); } catch (e) {} } }
    };
  }

  Console.ajouterJeu({
    id: 'golf', nom: 'Mini-golf fou', emoji: '⛳', fond: 'linear-gradient(135deg,#3fa34d,#5a1f6e)',
    description: 'Duel en même temps sur le même parcours : tire ta balle comme une fronde, dégomme celle de l\'autre ! Moulins, tremplins, trous qui bougent… Premier à 5 trous.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
