/*
 * Traque dans la foule — duel de cherche-et-trouve (1 ou 2 joueurs, robot si seul).
 * La télé montre une foule énorme. Chacun a une cible secrète : son portrait est sur son téléphone.
 * Le téléphone est un pavé tactile qui déplace sa loupe sur la télé ; « C'est lui ! » attrape le passant sous la croix.
 * Le premier qui attrape SA cible gagne la manche. Se tromper = loupe bloquée un moment.
 * Brouillages (un de chaque par manche) : 💨 fumée sur la loupe de l'autre, 🔻 mini-loupe, 💥 bousculade autour de lui.
 * 5 manches qui changent les règles : place (classique), fête foraine de nuit (la loupe éclaire), gare (tout le monde
 * marche), concert (ça saute et plein de sosies), finale au carnaval (même cible pour les deux, 2 points).
 * Égalité à la fin : mort subite.
 * Hooks de test : window.TRAQUE_IA = 1 (robot joueur 2) ou 2 (les deux), TRAQUE_MANCHE (index de départ),
 * TRAQUE_DUREE (s), TRAQUE_TRICHE (cibles entourées), window.TRAQUE_ETAT().
 */
(function (F, TP) {
  'use strict';
  var W0 = 1600, H0 = 900, CREME = '#fff6e8', OR = '#ffc857', CORAIL = '#ff4d6d', VERT = '#3ec1a6';
  var ROBOT = { nom: 'Inspecteur Robo', couleur: '#ff9f1c' };
  var NOMS = ['Gaston', 'Mireille', 'Firmin', 'Odette', 'Barnabé', 'Josette', 'Hector', 'Ginette', 'Léon', 'Paulette', 'Marcel', 'Simone',
    'Anatole', 'Huguette', 'Basile', 'Lucienne', 'Edmond', 'Yvonne', 'Félix', 'Colette', 'Gustave', 'Rosalie', 'Eugène', 'Margot'];
  var MANCHES = [
    { id: 'place', nom: 'La grande place', sous: 'Classique : trouve ta cible avant l\'autre !', n: 430, sosies: 5 },
    { id: 'foire', nom: 'La fête foraine de nuit', sous: 'Il fait noir : seule ta loupe éclaire !', n: 400, sosies: 5, nuit: true },
    { id: 'gare', nom: 'La gare à l\'heure de pointe', sous: 'Tout le monde marche : ta cible aussi !', n: 300, sosies: 5, bouge: 'marche' },
    { id: 'concert', nom: 'Le concert', sous: 'Ça saute dans tous les sens… et plein de sosies !', n: 420, sosies: 12, bouge: 'saute' },
    { id: 'carnaval', nom: 'Finale au carnaval', sous: 'Même cible pour les deux · la manche vaut 2 points !', n: 360, sosies: 9, bouge: 'flane', commune: true, points: 2 }
  ];
  var ZONE = { x0: 50, x1: 1550, y0: 262, y1: 885 };
  var R_LOUPE = 128, ZOOM = 2.6, R_MINI = 58, ZOOM_MINI = 1.35;
  var SC = 1.25, HB = 48; // résolution des sprites : un passant est pré-dessiné à hauteur HB × SC

  function hDe(y) { return 27 + 21 * F.borne((y - ZONE.y0) / (ZONE.y1 - ZONE.y0), 0, 1); }

  // ---------- Sons ----------
  var audio = null, sortie = null;
  function ac() {
    if (!F.sonActif()) return null;
    try {
      if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); sortie = audio.createGain(); sortie.gain.value = 0.85; sortie.connect(audio.destination); }
      if (audio.state === 'suspended') audio.resume();
      return audio;
    } catch (e) { return null; }
  }
  function bip(freq, duree, type, vol, glisse, debut) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (debut || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
    if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t0 + duree);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    o.connect(g); g.connect(sortie); o.start(t0); o.stop(t0 + duree + 0.05);
  }
  function souffle(duree, vol, filtre, glisse, type, debut) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (debut || 0);
    var n = Math.floor(a.sampleRate * duree), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(filtre || 2000, t0);
    if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, t0 + duree);
    var g = a.createGain(); g.gain.value = vol || 0.3;
    s.connect(f); f.connect(g); g.connect(sortie); s.start(t0);
  }
  var SON = {
    trouve: function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { bip(523 * Math.pow(2, n / 12), 0.16, 'square', 0.07, null, i * 0.055); }); souffle(0.6, 0.25, 6000, 1500, 'highpass', 0.1); },
    rate: function () { bip(150, 0.32, 'sawtooth', 0.13, 70); bip(110, 0.3, 'square', 0.06, 60, 0.05); },
    fumee: function () { souffle(1.1, 0.5, 600, 3000, 'bandpass'); bip(200, 0.4, 'triangle', 0.06, 90); },
    mini: function () { bip(900, 0.35, 'sine', 0.1, 180); bip(1200, 0.2, 'square', 0.04, 300, 0.05); },
    bouscule: function () { souffle(0.6, 0.6, 1200, 200); for (var k = 0; k < 6; k++) bip(F.alea(200, 500), 0.08, 'square', 0.05, F.alea(100, 300), k * 0.06); },
    indice: function () { bip(1320, 0.12, 'sine', 0.08); bip(1760, 0.2, 'sine', 0.07, null, 0.1); },
    tic: function (k) { bip(k ? 1500 : 1000, 0.07, 'square', 0.07); },
    gong: function () { bip(220, 1.2, 'triangle', 0.18, 110); souffle(0.8, 0.3, 4000, 300); },
    sifflet: function () { bip(2400, 0.18, 'sine', 0.12, 2600); bip(2400, 0.4, 'sine', 0.12, 2200, 0.22); }
  };

  // ---------- Décors (dessinés une fois dans un canvas) ----------
  function ciel(c, h, haut, bas) { var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, haut); g.addColorStop(1, bas); c.fillStyle = g; c.fillRect(0, 0, W0, h); }
  function sol(c, couleur, ligne, pas) {
    c.fillStyle = couleur; c.fillRect(0, 230, W0, H0 - 230);
    c.strokeStyle = ligne; c.lineWidth = 1.5;
    for (var y = 240, k = 0; y < H0; y += pas * (0.6 + 0.4 * (y - 230) / 670), k++) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(W0, y); c.stroke();
      var e = 40 + (y - 230) * 0.08;
      for (var x = (k % 2) * e / 2; x < W0; x += e) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, Math.min(H0, y + pas * (0.6 + 0.4 * (y - 230) / 670))); c.stroke(); }
    }
  }
  function fenetres(c, x, y, w, h, couleur, alea) {
    for (var fy = y + 14; fy < y + h - 20; fy += 30) for (var fx = x + 10; fx < x + w - 18; fx += 24) {
      c.fillStyle = alea && Math.random() < alea ? '#ffd88a' : couleur; c.fillRect(fx, fy, 12, 17);
    }
  }
  function decorPlace(c) {
    ciel(c, 240, '#8fd3ff', '#d9f1ff');
    var x = -10, teintes = ['#e8a87c', '#f3d6a4', '#c38d9e', '#9fb8ad', '#f0c987', '#d98f6a', '#b9c7e3'];
    while (x < W0) {
      var w = F.alea(110, 190), h = F.alea(150, 230);
      c.fillStyle = F.choisir(teintes); c.fillRect(x, 240 - h, w, h);
      c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + w - 8, 240 - h, 8, h);
      c.fillStyle = '#8a4b3a'; c.beginPath(); c.moveTo(x - 8, 240 - h); c.lineTo(x + w / 2, 240 - h - F.alea(20, 45)); c.lineTo(x + w + 8, 240 - h); c.fill();
      fenetres(c, x, 240 - h, w, h - 20, '#5a7fa8');
      if (Math.random() < 0.6) { var cs = F.choisir(['#e63946', '#2a9d4b', '#1d6fd6', '#ff8c1a']); for (var s = 0; s < w - 10; s += 16) { c.fillStyle = (s / 16) % 2 ? '#fff' : cs; c.fillRect(x + 5 + s, 205, 16, 14); } }
      x += w + 4;
    }
    sol(c, '#d8c8a8', 'rgba(120,95,60,.25)', 26);
    // Fontaine au milieu (derrière la foule)
    c.fillStyle = '#b8b2a7'; c.beginPath(); c.ellipse(800, 262, 120, 26, 0, 0, 7); c.fill();
    c.fillStyle = '#6cc4e8'; c.beginPath(); c.ellipse(800, 258, 104, 19, 0, 0, 7); c.fill();
    c.fillStyle = '#a49e94'; c.fillRect(790, 190, 20, 66); c.fillStyle = '#9fdcff'; c.beginPath(); c.ellipse(800, 186, 34, 10, 0, 0, 7); c.fill();
  }
  function decorFoire(c) {
    ciel(c, 240, '#090a24', '#2a1848');
    for (var k = 0; k < 90; k++) { c.fillStyle = 'rgba(255,255,255,' + F.alea(0.3, 0.9) + ')'; c.fillRect(F.alea(0, W0), F.alea(0, 160), 2, 2); }
    // Grande roue
    var rx = 1200, ry = 130, R = 118;
    c.strokeStyle = '#5a4a8a'; c.lineWidth = 4; c.beginPath(); c.arc(rx, ry, R, 0, 7); c.stroke();
    for (var a = 0; a < 12; a++) {
      var an = a * Math.PI / 6; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(an) * R, ry + Math.sin(an) * R); c.stroke();
      c.fillStyle = F.choisir(['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99']); c.beginPath(); c.arc(rx + Math.cos(an) * R, ry + Math.sin(an) * R, 7, 0, 7); c.fill();
    }
    c.beginPath(); c.moveTo(rx - 60, 240); c.lineTo(rx, ry); c.lineTo(rx + 60, 240); c.stroke();
    // Chapiteaux rayés
    [[180, 130], [520, 110], [860, 140]].forEach(function (t) {
      var x = t[0], w = 230, h = t[1];
      for (var s = 0; s < 8; s++) { c.fillStyle = s % 2 ? '#f4f1e8' : '#d1283f'; c.beginPath(); c.moveTo(x + w / 2, 240 - h - 40); c.lineTo(x + s * w / 8, 240 - h + 30); c.lineTo(x + (s + 1) * w / 8, 240 - h + 30); c.fill(); c.fillRect(x + s * w / 8, 240 - h + 30, w / 8, h - 30); }
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x + w / 2, 240 - h - 42, 6, 0, 7); c.fill();
    });
    sol(c, '#4a3c30', 'rgba(0,0,0,.25)', 30);
    // Guirlandes
    for (var g = 0; g < 3; g++) {
      var y0 = 236 + g * 4;
      for (var x = 0; x < W0; x += 22) { c.fillStyle = ['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99'][(x / 22 + g) % 4]; c.beginPath(); c.arc(x, y0 + Math.sin(x / 90) * 8, 4, 0, 7); c.fill(); }
    }
  }
  function decorGare(c) {
    ciel(c, 240, '#cfd8e3', '#eef2f6');
    c.fillStyle = '#7a8594';
    for (var x = 0; x < W0; x += 200) { c.beginPath(); c.moveTo(x, 240); c.lineTo(x, 60); c.quadraticCurveTo(x + 100, -30, x + 200, 60); c.lineTo(x + 200, 240); c.lineTo(x + 188, 240); c.lineTo(x + 188, 64); c.quadraticCurveTo(x + 100, -12, x + 12, 64); c.lineTo(x + 12, 240); c.fill(); }
    c.fillStyle = 'rgba(160,200,230,.35)'; for (var v = 0; v < W0; v += 200) c.fillRect(v + 12, 70, 176, 170);
    // Horloge et panneau des départs
    c.fillStyle = '#fff'; c.beginPath(); c.arc(800, 100, 44, 0, 7); c.fill(); c.strokeStyle = '#2b2b33'; c.lineWidth = 5; c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(800, 100); c.lineTo(800, 70); c.moveTo(800, 100); c.lineTo(822, 108); c.stroke();
    c.fillStyle = '#1b2433'; c.fillRect(300, 150, 300, 70); c.fillRect(1000, 150, 300, 70);
    c.fillStyle = '#ffd166'; c.font = '700 17px monospace'; c.textAlign = 'left'; c.textBaseline = 'top';
    ['08:12  LYON   V3', '08:15  BREST  V7', '08:21  NICE   V1'].forEach(function (l, i) { c.fillText(l, 312, 156 + i * 20); });
    ['08:24  METZ   V5', '08:30  PAU    V2', '08:33  TOURS  V8'].forEach(function (l, i) { c.fillText(l, 1012, 156 + i * 20); });
    sol(c, '#b9b4aa', 'rgba(60,60,60,.18)', 34);
    c.fillStyle = '#e9c46a'; c.fillRect(0, 244, W0, 6);
  }
  function decorConcert(c) {
    ciel(c, 240, '#120a26', '#28104a');
    c.fillStyle = '#1b1b24'; c.fillRect(260, 60, 1080, 180);
    c.fillStyle = '#2d2d3a'; c.fillRect(240, 200, 1120, 44);
    // Enceintes, batterie, écran
    [[270, 70], [1250, 70]].forEach(function (e) { c.fillStyle = '#0c0c12'; c.fillRect(e[0], e[1], 80, 130); c.fillStyle = '#333'; c.beginPath(); c.arc(e[0] + 40, e[1] + 40, 22, 0, 7); c.arc(e[0] + 40, e[1] + 98, 26, 0, 7); c.fill(); });
    var g = c.createLinearGradient(500, 70, 1100, 180); g.addColorStop(0, '#ff4d6d'); g.addColorStop(1, '#4cc9f0');
    c.fillStyle = g; c.fillRect(520, 72, 560, 100);
    c.fillStyle = '#fff'; c.font = '800 56px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LES PASSANTS', 800, 122);
    c.fillStyle = '#c0392b'; c.beginPath(); c.arc(800, 196, 24, 0, 7); c.fill(); c.fillStyle = '#ddd'; c.beginPath(); c.ellipse(760, 186, 16, 5, 0, 0, 7); c.ellipse(840, 186, 16, 5, 0, 0, 7); c.fill();
    sol(c, '#2b2236', 'rgba(255,255,255,.05)', 30);
  }
  function decorCarnaval(c) {
    ciel(c, 240, '#ffb3c7', '#ffe9b0');
    var x = -10, teintes = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff', '#ff9f1c'];
    while (x < W0) {
      var w = F.alea(120, 180), h = F.alea(140, 210);
      c.fillStyle = F.choisir(teintes); c.fillRect(x, 240 - h, w, h);
      fenetres(c, x, 240 - h, w, h - 20, 'rgba(255,255,255,.55)');
      x += w + 4;
    }
    // Fanions
    for (var f = 0; f < 2; f++) for (var k = 0; k < W0; k += 34) {
      var y = 40 + f * 70 + Math.sin(k / 160) * 14;
      c.fillStyle = teintes[(k / 34 + f) % teintes.length]; c.beginPath(); c.moveTo(k, y); c.lineTo(k + 28, y); c.lineTo(k + 14, y + 26); c.fill();
    }
    sol(c, '#e9d8c4', 'rgba(140,100,70,.2)', 26);
    for (var cf = 0; cf < 500; cf++) { c.fillStyle = F.choisir(teintes); c.globalAlpha = 0.6; c.fillRect(F.alea(0, W0), F.alea(250, H0), 4, 3); }
    c.globalAlpha = 1;
  }
  var DECORS = { place: decorPlace, foire: decorFoire, gare: decorGare, concert: decorConcert, carnaval: decorCarnaval };
  var LAMPES_FOIRE = [[150, 330], [520, 300], [900, 340], [1300, 310], [330, 620], [760, 700], [1180, 620], [1500, 760], [80, 820], [1000, 860]];

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var DUREE = window.TRAQUE_DUREE || 75;
    var S = {
      etat: 'intro', tEtat: 0, t: 0, manche: -1, num: 0, gens: [], joueurs: [], particules: new F.Particules(), flottants: [], ondes: [],
      fond: null, nuit: null, secousse: 0, flash: 0, partie: 0, mortSubite: false, resultat: null, dernierTic: null, gagnantManche: null
    };

    L.stats = function (P) {
      var i = L.joueurs.indexOf(P), Q = L.joueurs[1 - i];
      return { texte: '🔍 ' + (S.joueurs[i] ? S.joueurs[i].score : 0) + (Q ? '  ·  ' + Q.nom + ' ' + (S.joueurs[1 - i] ? S.joueurs[1 - i].score : 0) : '') };
    };
    L.initialiser({ victoires: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, victoires: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function ecart(a, b) { var x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
    if (L.joueurs[1].robot || ecart(L.joueurs[0].couleur, L.joueurs[1].couleur) < 60) {
      L.joueurs[1].couleur = ['#ff9f1c', '#3ec1a6', '#4cc9f0', '#b07bff', '#ff4d6d'].sort(function (a, b) { return ecart(b, L.joueurs[0].couleur) - ecart(a, L.joueurs[0].couleur); })[0];
    }
    if (window.TRAQUE_IA) { L.joueurs[1].robot = true; if (window.TRAQUE_IA === 2) L.joueurs[0].robot = true; }

    function vibre(j, ms) { if (j.P.robot) return; var jj = L.jDe(j.P); if (jj) api.envoyer(jj, { t: 'vibre', ms: ms }); }
    function texteFlottant(x, y, txt, col, gros) { S.flottants.push({ x: x, y: y, txt: txt, col: col, t0: F.t, gros: gros }); }
    function changerEtat(e) { S.etat = e; S.tEtat = 0; }

    // ---------- Partie ----------
    function nouvellePartie() {
      S.partie++; S.num = 0; S.mortSubite = false; S.resultat = null;
      S.joueurs = L.joueurs.map(function (P, i) {
        return { P: P, i: i, score: 0, x: 0, y: 0, stun: 0, fumee: 0, mini: 0, jams: {}, cible: null, nomCible: '', envoye: null, rayon: R_LOUPE,
          stats: { trouves: 0, rates: 0, brouillages: 0, meilleur: null }, ia: {} };
      });
      S.manche = (window.TRAQUE_MANCHE || 0) - 1;
      if (S.partie === 1) { changerEtat('intro'); preparerManche(MANCHES[0]); }
      else mancheSuivante();
      majTelephones(true);
    }
    function mancheSuivante() {
      var a = S.joueurs[0].score, b = S.joueurs[1].score;
      if (S.manche >= MANCHES.length - 1 && !S.mortSubite) {
        if (a === b) { S.mortSubite = true; }
        else return finPartie();
      } else if (S.mortSubite) {
        if (a !== b) return finPartie();
      }
      S.num++;
      var M;
      if (S.mortSubite) {
        var base = F.choisir(MANCHES.slice(0, 4));
        M = {}; for (var k in base) M[k] = base[k];
        M.nom = 'Mort subite : ' + base.nom.charAt(0).toLowerCase() + base.nom.slice(1); M.sous = 'Égalité ! Le prochain qui trouve gagne la partie.'; M.points = 1;
      } else { S.manche++; M = MANCHES[S.manche]; S.num = S.manche + 1; }
      preparerManche(M);
      changerEtat('annonce'); F.son.banniere();
      majTelephones(true);
    }

    // ---------- Foule ----------
    function nouvelleCible(exclus) {
      for (var k = 0; k < 50; k++) {
        var p = TP.aleatoire();
        // Une cible a toujours au moins deux détails qui se voient de loin.
        var voyant = (p.chap ? 1 : 0) + (p.acc ? 1 : 0) + (p.motif !== 'uni' ? 1 : 0) + (p.chev === 'bleu' || p.chev === 'rose' || p.chev === 'roux' ? 1 : 0);
        if (voyant < 2) continue;
        if (exclus.some(function (e) { return TP.egal(e, p); })) continue;
        return p;
      }
      return TP.aleatoire();
    }
    function sprite(p, pas) {
      var cv = document.createElement('canvas');
      cv.width = Math.ceil(1.2 * HB * SC); cv.height = Math.ceil(1.75 * HB * SC);
      var c = cv.getContext('2d'); c.scale(SC, SC);
      TP.dessiner(c, p, 0.6 * HB, 1.62 * HB, HB, { pas: pas });
      return cv;
    }
    function preparerManche(M) {
      S.M = M; S.t = 0; S.gagnantManche = null; S.dernierTic = null; S.indices = 0; S.flottants = []; S.ondes = [];
      S.fond = document.createElement('canvas'); S.fond.width = W0; S.fond.height = H0;
      DECORS[M.id](S.fond.getContext('2d'));
      // Cibles
      var ca = nouvelleCible([]), cb = M.commune ? ca : nouvelleCible([ca]);
      var cibles = M.commune ? [ca] : [ca, cb];
      // Places : on lance des fléchettes en évitant les gros chevauchements.
      var places = [];
      for (var essai = 0; essai < M.n * 30 && places.length < M.n; essai++) {
        var y = F.alea(ZONE.y0, ZONE.y1), x = F.alea(ZONE.x0, ZONE.x1), h = hDe(y);
        var ok = true;
        for (var q = 0; q < places.length; q++) { var o = places[q]; if (Math.abs(o.x - x) < h * 0.42 && Math.abs(o.y - y) < h * 0.2) { ok = false; break; } }
        if (ok) places.push({ x: x, y: y });
      }
      var gens = places.map(function (pl) {
        var p; do { p = TP.aleatoire(); } while (cibles.some(function (c) { return TP.egal(c, p); }));
        return { p: p, x: pl.x, y: pl.y };
      });
      F.melanger(gens);
      // Les cibles et leurs sosies prennent les places de passants au hasard (pas collées au bord ni sous le score).
      var k = 0;
      function placer(p, role) {
        while (k < gens.length) {
          var g = gens[k++];
          if (g.x < 110 || g.x > 1490 || (role && g.y < ZONE.y0 + 30)) continue;
          g.p = p; g.role = role; return g;
        }
      }
      S.cibles = cibles.map(function (c) { return placer(c, 'cible'); });
      cibles.forEach(function (c) { for (var s = 0; s < M.sosies; s++) { var so = TP.sosie(c); if (!cibles.some(function (x) { return TP.egal(x, so); })) placer(so, null); } });
      // Personne ne se tient juste devant une cible : on la voit toujours en entier.
      gens = gens.filter(function (g) {
        return !S.cibles.some(function (t) { var h = hDe(t.y); return g !== t && g.y > t.y && g.y - t.y < h * 0.95 && Math.abs(g.x - t.x) < h * 0.5; });
      });
      var ph = 0;
      gens.forEach(function (g) {
        g.x0 = g.x; g.y0 = g.y; g.ph = (ph += 2.399) % 6.283;
        g.spr = [sprite(g.p, 0)];
        if (M.bouge === 'marche') { g.spr.push(sprite(g.p, 0.25), sprite(g.p, 0.75)); g.vx = (Math.random() < 0.5 ? -1 : 1) * F.alea(26, 70); g.vy = 0; }
        else if (M.bouge === 'flane') { var a = F.alea(0, 6.28), v = F.alea(6, 18); g.vx = Math.cos(a) * v; g.vy = Math.sin(a) * v * 0.5; }
        else { g.vx = 0; g.vy = 0; }
        g.saut = M.bouge === 'saute' && Math.random() < 0.75 ? F.alea(0.12, 0.26) : 0;
      });
      S.gens = gens;
      S.joueurs.forEach(function (j, i) {
        j.cible = S.cibles[M.commune ? 0 : i]; j.nomCible = F.choisir(NOMS);
        if (S.joueurs[1 - i] && S.joueurs[1 - i].nomCible === j.nomCible) j.nomCible = NOMS[(NOMS.indexOf(j.nomCible) + 5) % NOMS.length];
        j.x = i === 0 ? 520 : 1080; j.y = 560; j.stun = 0; j.fumee = 0; j.mini = 0; j.rayon = R_LOUPE;
        j.jams = { fumee: true, mini: true, bouscule: true }; j.indice = null; j.envoye = null; j.rate = null;
        j.ia = { but: null, pause: F.alea(0.3, 1), verrou: null, attente: 0, jam: F.alea(9, 30) };
      });
      if (M.commune) S.joueurs[1].nomCible = S.joueurs[0].nomCible;
      S.nuit = null;
      if (M.nuit) {
        S.nuit = document.createElement('canvas'); S.nuit.width = W0 / 4; S.nuit.height = H0 / 4;
        var n = S.nuit.getContext('2d');
        n.fillStyle = 'rgba(4,4,20,.93)'; n.fillRect(0, 0, W0 / 4, H0 / 4);
        n.globalCompositeOperation = 'destination-out';
        LAMPES_FOIRE.forEach(function (l) {
          var g2 = n.createRadialGradient(l[0] / 4, l[1] / 4, 0, l[0] / 4, l[1] / 4, 30); g2.addColorStop(0, 'rgba(0,0,0,.75)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
          n.fillStyle = g2; n.fillRect(l[0] / 4 - 30, l[1] / 4 - 30, 60, 60);
        });
        n.fillStyle = 'rgba(0,0,0,.35)'; n.fillRect(0, 0, W0 / 4, 60);
      }
    }
    function posGens(dt) {
      var M = S.M;
      S.gens.forEach(function (g) {
        if (g.tw) {
          var p = Math.min(1, (F.t - g.tw.t0) / 0.7), e = F.ease.out(p);
          g.x = F.lerp(g.tw.x0, g.tw.x1, e); g.y = F.lerp(g.tw.y0, g.tw.y1, e) - Math.sin(p * Math.PI) * 26;
          if (p >= 1) { g.x = g.tw.x1; g.y = g.tw.y1; g.tw = null; }
          return;
        }
        if (!dt) return;
        if (M.bouge === 'marche') {
          g.x += g.vx * dt;
          if (g.x < ZONE.x0 - 60) g.x = ZONE.x1 + 50; else if (g.x > ZONE.x1 + 60) g.x = ZONE.x0 - 50;
        } else if (M.bouge === 'flane') {
          g.x += g.vx * dt; g.y += g.vy * dt;
          if (g.x < ZONE.x0 + 30 || g.x > ZONE.x1 - 30) g.vx = -g.vx;
          if (g.y < ZONE.y0 + 10 || g.y > ZONE.y1 - 5) g.vy = -g.vy;
          g.x = F.borne(g.x, ZONE.x0 + 29, ZONE.x1 - 29); g.y = F.borne(g.y, ZONE.y0 + 9, ZONE.y1 - 4);
        }
      });
      S.gens.sort(function (a, b) { return a.y - b.y; });
    }
    function dy(g) { return g.saut ? -Math.max(0, Math.sin(S.t * 7 + g.ph)) * hDe(g.y) * g.saut : 0; }
    function pasDe(g) { return S.M.bouge === 'marche' ? Math.floor((S.t * 4 + g.ph) % 4) : 0; }
    function dessinerFoule(c) {
      for (var i = 0; i < S.gens.length; i++) {
        var g = S.gens[i], h = hDe(g.y), s = h / HB, sp = g.spr, f = sp.length > 1 ? [0, 1, 0, 2][pasDe(g)] : 0;
        c.drawImage(sp[f], g.x - 0.6 * HB * s, g.y + dy(g) - 1.62 * HB * s, 1.2 * HB * s, 1.75 * HB * s);
      }
    }
    // Dans la loupe, les passants proches sont redessinés en vrai (net, même grossi).
    function dessinerFouleNette(c, cx, cy, r) {
      for (var i = 0; i < S.gens.length; i++) {
        var g = S.gens[i], h = hDe(g.y);
        if (Math.abs(g.x - cx) > r + h * 0.6 || g.y < cy - r - 5 || g.y - 2.2 * h > cy + r) continue;
        TP.dessiner(c, g.p, g.x, g.y + dy(g), h, { pas: S.M.bouge === 'marche' ? [0, 0.25, 0, 0.75][pasDe(g)] : 0 });
      }
    }
    function sousLaCroix(x, y) {
      for (var i = S.gens.length - 1; i >= 0; i--) { var g = S.gens[i]; if (TP.contient(g.x, g.y + dy(g), x, y, hDe(g.y))) return g; }
      return null;
    }

    // ---------- Actions ----------
    function attraper(j) {
      if (S.etat !== 'jeu' || j.stun > 0) return;
      var g = sousLaCroix(j.x, j.y);
      if (g && g === j.cible) return gagnerManche(j);
      j.stun = g ? 1.6 : 0.9; j.stats.rates++;
      j.rate = { x: j.x, y: j.y, t0: F.t };
      var autre = S.joueurs[1 - j.i];
      texteFlottant(j.x, j.y - 150, g ? (g === autre.cible ? '❌ C\'est la cible de ' + autre.P.nom + ' !' : '❌ Raté !') : '❌ Personne !', CORAIL);
      SON.rate(); vibre(j, [200, 60, 200]); S.secousse = Math.max(S.secousse, 0.15);
      majTelephones();
    }
    function brouiller(j, type) {
      if (S.etat !== 'jeu' || !j.jams[type] || j.stun > 0) return;
      var a = S.joueurs[1 - j.i];
      j.jams[type] = false; j.stats.brouillages++;
      if (type === 'fumee') { a.fumee = 4.5; SON.fumee(); texteFlottant(a.x, a.y - 150, '💨 Fumée !', '#c8c8d8', true); }
      else if (type === 'mini') { a.mini = 5; SON.mini(); texteFlottant(a.x, a.y - 150, '🔻 Mini-loupe !', '#ff9fd0', true); }
      else if (type === 'bouscule') {
        SON.bouscule(); S.secousse = 0.4;
        var proches = S.gens.filter(function (g) { return !g.tw && Math.hypot(g.x - a.x, g.y - a.y) < 260; });
        var cibles = proches.map(function (g) { return { x: g.x, y: g.y }; });
        F.melanger(cibles).forEach(function (pos, k) { var g = proches[k]; g.tw = { x0: g.x, y0: g.y, x1: pos.x, y1: pos.y, t0: F.t }; });
        // Sa cible, si elle était là, file plus loin.
        var t = a.cible;
        if (proches.indexOf(t) >= 0 && S.M.bouge !== 'marche') {
          var far = F.choisir(S.gens.filter(function (g) { return !g.tw && Math.hypot(g.x - a.x, g.y - a.y) > 420 && g.x > 110 && g.x < 1490 && g.y > ZONE.y0 + 30 && S.cibles.indexOf(g) < 0; }));
          if (far) { var tx = t.tw.x1, ty = t.tw.y1; t.tw.x1 = far.x; t.tw.y1 = far.y; far.tw = { x0: far.x, y0: far.y, x1: tx, y1: ty, t0: F.t }; }
        }
        a.x = F.borne(a.x + F.alea(-200, 200), 80, 1520); a.y = F.borne(a.y + F.alea(-120, 120), 200, 860);
        a.ia.verrou = null; a.ia.but = null;
        texteFlottant(a.x, a.y - 150, '💥 Bousculade !', OR, true);
        S.ondes.push({ x: a.x, y: a.y, t0: F.t, couleur: OR, r: 280, epais: true });
      }
      vibre(a, [80, 40, 80, 40, 80]); vibre(j, 30);
      majTelephones();
    }
    function gagnerManche(j) {
      var pts = S.M.points || 1;
      j.score += pts; j.stats.trouves++;
      if (j.stats.meilleur === null || S.t < j.stats.meilleur) j.stats.meilleur = S.t;
      S.gagnantManche = j; S.tempsManche = S.t;
      changerEtat('trouve'); F.musique(null); SON.trouve(); S.flash = 0.25;
      vibre(j, [60, 40, 60, 40, 200]); vibre(S.joueurs[1 - j.i], 400);
      var t = j.cible;
      S.particules.gerbe(t.x, t.y - 30, 60, { couleurs: [j.P.couleur, OR, CREME], vmin: 200, vmax: 700, haut: 200, g: 700, vie: 1.4, tmin: 5, tmax: 12, forme: 'confetti' });
      majTelephones(true);
    }
    function tempsEcoule() {
      S.gagnantManche = null; changerEtat('trouve'); F.musique(null); SON.gong();
      S.joueurs.forEach(function (j) { vibre(j, 300); });
      majTelephones(true);
    }
    function donnerIndice() {
      S.indices++;
      var div = S.indices === 1 ? 2 : 3.2;
      S.joueurs.forEach(function (j) {
        var t = j.cible, w = (ZONE.x1 - ZONE.x0) / div, h = (ZONE.y1 - ZONE.y0 + 60) / div;
        var x0 = F.borne(t.x - F.alea(0.2, 0.8) * w, ZONE.x0, ZONE.x1 - w), y0 = F.borne(t.y - 20 - F.alea(0.25, 0.75) * h, ZONE.y0 - 60, ZONE.y1 - h);
        if (S.M.bouge === 'marche') { x0 = ZONE.x0; w = ZONE.x1 - ZONE.x0; }
        j.indice = { x0: x0, y0: y0, x1: x0 + w, y1: y0 + h };
        vibre(j, [40, 40, 40]);
      });
      SON.indice();
      texteFlottant(800, 200, S.indices === 1 ? '📍 Indice sur vos téléphones !' : '📍 Indice plus précis !', OR, true);
      majTelephones(true);
    }

    // ---------- Robot ----------
    function penserRobot(j, dt) {
      var ia = j.ia, t = j.cible;
      if (j.stun > 0) return;
      ia.jam -= dt;
      if (ia.jam <= 0) {
        var dispo = Object.keys(j.jams).filter(function (k) { return j.jams[k]; });
        if (dispo.length) brouiller(j, F.choisir(dispo));
        ia.jam = F.alea(8, 20);
      }
      var gene = (j.fumee > 0 ? 0.25 : 1) * (j.mini > 0 ? 0.4 : 1) * (S.M.nuit ? 0.7 : 1);
      if (ia.verrou) {
        var v = ia.verrou, vy = v.y + dy(v) - hDe(v.y) * 0.55;
        var ex = v.x - j.x, ey = vy - j.y, e = Math.hypot(ex, ey);
        var pas = Math.min(e, 520 * dt);
        if (e > 0.5) { j.x += ex / e * pas; j.y += ey / e * pas; }
        if (e < 6) { ia.attente += dt; if (ia.attente > 0.35) { ia.attente = 0; ia.verrou = null; attraper(j); ia.pause = 0.6; } }
        return;
      }
      ia.pause -= dt;
      if (!ia.but || Math.hypot(ia.but.x - j.x, ia.but.y - j.y) < 20) {
        var z = j.indice || { x0: ZONE.x0, y0: ZONE.y0 - 30, x1: ZONE.x1, y1: ZONE.y1 - 20 };
        ia.but = { x: F.alea(z.x0 + 30, z.x1 - 30), y: F.alea(z.y0 + 30, z.y1 - 10) };
      }
      var bx = ia.but.x - j.x, by = ia.but.y - j.y, b = Math.hypot(bx, by) || 1, vit = 300 * dt;
      j.x += bx / b * Math.min(b, vit); j.y += by / b * Math.min(b, vit);
      if (ia.pause > 0) return;
      // Repère-t-il quelqu'un qui ressemble à sa cible ?
      var chance = (0.2 + S.t / 60) * gene * dt * 3;
      var rr = j.rayon / ZOOM * 1.1;
      if (Math.hypot(t.x - j.x, t.y - 30 - j.y) < rr && Math.random() < chance) { ia.verrou = t; return; }
      if (Math.random() < 0.6 * dt) {
        var sos = S.gens.filter(function (g) { return g !== t && Math.hypot(g.x - j.x, g.y - 30 - j.y) < rr && TP.cle(g.p).split('|').filter(function (v, k) { return v === TP.cle(t.p).split('|')[k]; }).length >= 8; });
        if (sos.length && Math.random() < 0.35) ia.verrou = sos[0];
      }
    }

    // ---------- Boucle ----------
    function tousConnectes() { return window.TRAQUE_IA === 2 || L.joueurs.every(function (P) { return P.robot || L.connecte(P); }); }
    function majEtat(dt) {
      S.tEtat += dt;
      if (S.etat === 'intro') {
        if (S.tEtat > 7) { S.num = 0; S.manche = (window.TRAQUE_MANCHE || 0) - 1; mancheSuivante(); }
      } else if (S.etat === 'annonce') {
        if (S.tEtat > 4.5) { changerEtat('compte'); majTelephones(true); }
      } else if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7);
        if (n !== S.dernierCompte) { S.dernierCompte = n; if (n > 0) F.son.compte(); }
        if (S.tEtat >= 2.1) { changerEtat('jeu'); F.son.go(); F.musique('minijeu'); S.dernierCompte = null; S.go = F.t; majTelephones(true); }
      } else if (S.etat === 'jeu') {
        if (!tousConnectes()) return;
        S.t += dt;
        if (S.indices === 0 && S.t >= DUREE / 3) donnerIndice();
        else if (S.indices === 1 && S.t >= DUREE * 2 / 3) donnerIndice();
        var reste = Math.ceil(DUREE - S.t);
        if (reste <= 5 && reste > 0 && reste !== S.dernierTic) { S.dernierTic = reste; SON.tic(reste <= 3); }
        S.joueurs.forEach(function (j) {
          var avant = (j.stun > 0) + '|' + (j.fumee > 0) + '|' + (j.mini > 0);
          j.stun = Math.max(0, j.stun - dt); j.fumee = Math.max(0, j.fumee - dt); j.mini = Math.max(0, j.mini - dt);
          if (avant !== (j.stun > 0) + '|' + (j.fumee > 0) + '|' + (j.mini > 0)) majTelephones();
          if (j.P.robot) penserRobot(j, dt);
        });
        if (S.etat === 'jeu' && S.t >= DUREE) tempsEcoule();
      } else if (S.etat === 'trouve') {
        if (S.tEtat > 5) mancheSuivante();
      }
      S.joueurs.forEach(function (j) { j.rayon += ((j.mini > 0 ? R_MINI : R_LOUPE) - j.rayon) * Math.min(1, dt * 10); });
    }
    function finPartie() {
      var a = S.joueurs[0], b = S.joueurs[1], g = a.score === b.score ? null : (a.score > b.score ? a : b);
      S.resultat = { g: g };
      if (g) g.P.victoires++;
      changerEtat('resultats'); F.musique(null);
      if (g) { F.son.gain(); for (var k = 0; k < 90; k++) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 260), g: 160, vie: 4.5, taille: F.alea(8, 16), couleur: F.choisir([g.P.couleur, OR, CREME]), forme: 'confetti' }); }
      else F.son.perte();
      majTelephones(true);
    }

    // ---------- Téléphones ----------
    function etatTel(j) {
      if (S.etat === 'jeu') return j.stun > 0 ? 'rate' : j.fumee > 0 ? 'fumee' : j.mini > 0 ? 'mini' : 'jeu';
      return S.etat === 'compte' ? 'compte' : 'attente';
    }
    function majTelephones(force) {
      if (S.etat === 'resultats') {
        L.joueurs.forEach(function (P, i) {
          if (P.robot) return;
          var j = S.joueurs[i], Q = S.joueurs[1 - i], g = S.resultat.g;
          L.demander(P, {
            emoji: g === j ? '🏆' : g ? '🔍' : '🤝', titre: g === j ? 'Meilleur détective !' : g ? Q.P.nom + ' gagne…' : 'Égalité !',
            texte: j.score + ' à ' + Q.score + '  ·  Victoires ' + P.victoires + ' – ' + Q.P.victoires, fond: 'linear-gradient(180deg,#123a4a,#0b1420)',
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: VERT }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
        });
        return;
      }
      S.joueurs.forEach(function (j) {
        if (j.P.robot) return;
        var et = etatTel(j), M = S.M, Q = S.joueurs[1 - j.i];
        var titre = '', texte = '';
        if (S.etat === 'intro') { titre = 'Bienvenue, détective !'; texte = 'Mémorise ta cible. Glisse le doigt pour bouger ta loupe.'; }
        else if (S.etat === 'annonce' || S.etat === 'compte') { titre = 'Manche ' + S.num + ' · ' + M.nom; texte = 'Mémorise bien ta cible !'; }
        else if (S.etat === 'trouve') {
          var g = S.gagnantManche;
          titre = !g ? '⏱ Temps écoulé !' : g === j ? '🎉 Trouvé ! +' + (M.points || 1) : '😱 ' + g.P.nom + ' a trouvé sa cible';
          texte = 'Score : ' + j.score + ' – ' + Q.score;
        }
        var cle = et + '|' + S.etat + '|' + S.num + '|' + titre + '|' + JSON.stringify(j.jams) + '|' + (j.indice ? S.indices : 0);
        if (!force && cle === j.envoye) return;
        j.envoye = cle;
        var i = j.indice;
        L.ui(j.P, {
          traque: {
            partie: S.partie + '-' + S.num, couleur: j.P.couleur, cible: j.cible ? j.cible.p : null, nom: j.nomCible, desc: j.cible ? TP.decrire(j.cible.p) : [],
            etat: et, titre: titre, texte: texte, jams: j.jams, commune: !!M.commune,
            indice: i ? { x0: (i.x0 - ZONE.x0) / (ZONE.x1 - ZONE.x0), x1: (i.x1 - ZONE.x0) / (ZONE.x1 - ZONE.x0), y0: (i.y0 - ZONE.y0 + 60) / (ZONE.y1 - ZONE.y0 + 60), y1: (i.y1 - ZONE.y0 + 60) / (ZONE.y1 - ZONE.y0 + 60) } : null
          },
          fond: 'linear-gradient(180deg,#123a4a,#0b1420)'
        });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }

    // ---------- Dessin ----------
    function loupe(c, j) {
      var R = j.rayon, Z = j.mini > 0 ? ZOOM_MINI : ZOOM, x = j.x, y = j.y, col = j.stun > 0 ? CORAIL : j.P.couleur;
      // Manche
      c.save(); c.translate(x, y); c.rotate(0.75);
      c.fillStyle = '#3b2a1e'; F.rr(c, R - 4, -13, R * 0.75, 26, 11); c.fill();
      c.fillStyle = col; F.rr(c, R - 6, -9, 18, 18, 4); c.fill();
      c.restore();
      // Verre
      c.save();
      c.beginPath(); c.arc(x, y, R, 0, 7); c.clip();
      c.translate(x, y); c.scale(Z, Z); c.translate(-x, -y);
      var rv = R / Z + 4, sx = Math.max(0, x - rv), sy = Math.max(0, y - rv), sw = Math.min(W0, x + rv) - sx, sh = Math.min(H0, y + rv) - sy;
      if (sw > 0 && sh > 0) c.drawImage(S.fond, sx, sy, sw, sh, sx, sy, sw, sh);
      dessinerFouleNette(c, x, y, R / Z);
      if (S.M.nuit) { c.fillStyle = 'rgba(255,210,120,.08)'; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
      if (window.TRAQUE_TRICHE) S.cibles.forEach(function (t) { c.strokeStyle = '#0f0'; c.lineWidth = 2 / Z; c.strokeRect(t.x - 12, t.y - 45, 24, 46); });
      c.restore();
      c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.clip();
      if (j.fumee > 0) {
        var a = Math.min(1, j.fumee * 2);
        for (var k = 0; k < 9; k++) {
          var an = k * 0.7 + F.t * (k % 2 ? 0.8 : -0.6), d = R * (0.25 + 0.45 * ((k * 37) % 10) / 10);
          c.globalAlpha = 0.75 * a; c.fillStyle = k % 3 ? '#d7d7e2' : '#a9a9ba';
          c.beginPath(); c.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, R * 0.55, 0, 7); c.fill();
        }
        c.globalAlpha = 1;
      }
      if (j.stun > 0) { c.fillStyle = 'rgba(255,60,80,.28)'; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
      // Reflet
      var g = c.createRadialGradient(x - R * 0.4, y - R * 0.45, 2, x - R * 0.4, y - R * 0.45, R * 0.7);
      g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R);
      c.restore();
      // Cadre + croix
      c.strokeStyle = '#2a2a33'; c.lineWidth = 12; c.beginPath(); c.arc(x, y, R + 3, 0, 7); c.stroke();
      c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(x, y, R + 3, 0, 7); c.stroke();
      c.strokeStyle = col; c.lineWidth = 2.5; c.globalAlpha = 0.9;
      c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x - 5, y); c.moveTo(x + 5, y); c.lineTo(x + 14, y); c.moveTo(x, y - 14); c.lineTo(x, y - 5); c.moveTo(x, y + 5); c.lineTo(x, y + 14); c.stroke();
      c.globalAlpha = 1;
      F.texte(c, j.P.nom + (j.P.robot ? ' 🤖' : ''), x, y - R - 22, 22, col, { contour: 'rgba(0,0,0,.75)' });
      if (j.stun > 0) F.texte(c, '✖', x, y, 60, CORAIL, { contour: 'rgba(0,0,0,.6)' });
    }
    function eclairageConcert(c) {
      c.save(); c.globalCompositeOperation = 'lighter';
      [['rgba(255,77,109,.10)', 420, 0.9], ['rgba(76,201,240,.10)', 800, -1.1], ['rgba(255,209,102,.09)', 1180, 0.7]].forEach(function (s, k) {
        var a = Math.sin(F.t * s[2] + k) * 0.6, x = s[1], y = 70, L2 = 1000, l = 140;
        c.fillStyle = s[0]; c.beginPath(); c.moveTo(x, y);
        c.lineTo(x + Math.sin(a) * L2 - l, y + Math.cos(a) * L2); c.lineTo(x + Math.sin(a) * L2 + l, y + Math.cos(a) * L2); c.fill();
      });
      c.restore();
    }
    function hud(c) {
      S.joueurs.forEach(function (j, i) {
        var g = i === 0, x = g ? 40 : W0 - 40, al = g ? 'left' : 'right', sg = g ? 1 : -1;
        c.fillStyle = 'rgba(10,16,30,.72)'; F.rr(c, g ? 20 : W0 - 360, 14, 340, 96, 20); c.fill();
        c.strokeStyle = j.P.couleur; c.lineWidth = 3; F.rr(c, g ? 20 : W0 - 360, 14, 340, 96, 20); c.stroke();
        F.texte(c, j.P.nom + (j.P.robot ? ' 🤖' : ''), x + sg * 4, 40, 24, CREME, { align: al, contour: false });
        F.texte(c, String(j.score), x + sg * 4, 82, 44, j.P.couleur, { align: al, contour: 'rgba(0,0,0,.5)' });
        var ic = (j.jams.fumee ? '💨' : '') + (j.jams.mini ? '🔻' : '') + (j.jams.bouscule ? '💥' : '');
        F.texte(c, ic, x + sg * 70, 84, 24, CREME, { align: al, contour: false });
        if (j.P.victoires) F.texte(c, '🏆' + j.P.victoires, x + sg * 290, 40, 20, OR, { align: al, contour: false });
        if (!j.P.robot && !L.connecte(j.P) && !window.TRAQUE_IA) F.texte(c, '📵', x + sg * 290, 82, 24, CORAIL, { contour: false, align: al });
      });
      // Manche + chrono
      var M = S.M, reste = Math.max(0, DUREE - S.t), p = reste / DUREE, urgent = reste <= 10 && S.etat === 'jeu';
      c.fillStyle = 'rgba(10,16,30,.72)'; F.rr(c, 530, 14, 540, 60, 18); c.fill();
      F.texte(c, (S.mortSubite ? '⚡ ' : 'Manche ' + Math.max(1, S.num) + '/5 · ') + (M.points === 2 ? 'FINALE ×2' : M.nom), 800, 44, 22, CREME, { contour: false });
      c.save(); c.translate(800, 108);
      var sc = urgent ? 1 + 0.12 * Math.max(0, 1 - (reste % 1) * 3) : 1; c.scale(sc, sc);
      c.fillStyle = 'rgba(10,16,30,.72)'; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill();
      c.strokeStyle = urgent ? CORAIL : OR; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke();
      F.texte(c, String(Math.ceil(reste)), 0, 1, 26, urgent ? CORAIL : CREME, { contour: false });
      c.restore();
    }
    function effets(c) {
      S.ondes = S.ondes.filter(function (o) { return F.t - o.t0 < 0.6; });
      S.ondes.forEach(function (o) {
        var p = (F.t - o.t0) / 0.6; if (p < 0) return;
        c.globalAlpha = 1 - p; c.strokeStyle = o.couleur; c.lineWidth = (o.epais ? 14 : 5) * (1 - p) + 1;
        c.beginPath(); c.arc(o.x, o.y, 10 + F.ease.out(p) * o.r, 0, 7); c.stroke();
      });
      c.globalAlpha = 1;
      S.flottants = S.flottants.filter(function (f) { return F.t - f.t0 < 1.4; });
      S.flottants.forEach(function (f) {
        var p = (F.t - f.t0) / 1.4, pop = F.ease.back(Math.min(1, p * 5));
        c.save(); c.globalAlpha = 1 - Math.pow(p, 3); c.translate(F.borne(f.x, 220, 1380), Math.max(150, f.y) - p * 40); c.scale(pop, pop);
        F.texte(c, f.txt, 0, 0, f.gros ? 40 : 32, f.col, { contour: 'rgba(0,0,0,.8)' });
        c.restore();
      });
      c.globalAlpha = 1;
    }
    function carte(c, x, y, w, h, bord) {
      c.fillStyle = 'rgba(8,14,28,.9)'; F.rr(c, x, y, w, h, 30); c.fill();
      c.strokeStyle = bord || OR; c.lineWidth = 4; F.rr(c, x, y, w, h, 30); c.stroke();
    }
    function portrait(c, j, x, y, taille, legende) {
      c.fillStyle = '#f3ead8'; F.rr(c, x - taille * 0.55, y - taille * 1.25, taille * 1.1, taille * 1.45, 14); c.fill();
      c.strokeStyle = j.P.couleur; c.lineWidth = 5; F.rr(c, x - taille * 0.55, y - taille * 1.25, taille * 1.1, taille * 1.45, 14); c.stroke();
      TP.dessiner(c, j.cible.p, x, y + taille * 0.08, taille * 0.78);
      if (legende) F.texte(c, legende, x, y + taille * 0.42, 22, j.P.couleur, { contour: 'rgba(0,0,0,.7)' });
    }
    function surcouches(c) {
      if (S.etat === 'intro') {
        c.globalAlpha = Math.min(1, S.tEtat * 3);
        carte(c, 200, 180, 1200, 560);
        F.texte(c, '🔍 Traque dans la foule', 800, 250, 66, OR, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, 'Chacun a une cible secrète : son portrait est sur ton téléphone.', 800, 330, 28, CREME, { contour: false });
        F.texte(c, 'Glisse le doigt pour bouger ta loupe, puis « C\'est lui ! » quand la croix est dessus.', 800, 374, 25, 'rgba(255,246,232,.85)', { contour: false, poids: 600 });
        F.texte(c, 'Le premier qui attrape SA cible gagne la manche. Une erreur bloque ta loupe !', 800, 414, 25, 'rgba(255,246,232,.85)', { contour: false, poids: 600 });
        [['💨', 'Fumée sur la loupe de l\'autre', '#c8c8d8'], ['🔻', 'Mini-loupe pour l\'autre', '#ff9fd0'], ['💥', 'Bousculade : la foule autour de lui s\'agite', OR]].forEach(function (l, k) {
          F.texte(c, l[0], 380, 480 + k * 52, 34, l[2], { contour: false }); F.texte(c, l[1], 420, 480 + k * 52, 26, l[2], { contour: false, align: 'left', poids: 600 });
        });
        F.texte(c, 'Un brouillage de chaque par manche. 5 manches, la finale vaut 2 points !', 800, 680, 24, OR, { contour: false });
        c.globalAlpha = 1;
      }
      if (S.etat === 'annonce') {
        var e = F.ease.back(Math.min(1, S.tEtat * 2.5));
        c.fillStyle = 'rgba(5,8,20,' + Math.min(0.55, S.tEtat) + ')'; c.fillRect(0, 0, W0, H0);
        c.save(); c.translate(800, 450); c.scale(e, e);
        carte(c, -560, -190, 1120, 380, S.mortSubite ? CORAIL : OR);
        F.texte(c, S.mortSubite ? '⚡ MORT SUBITE' : 'Manche ' + S.num + ' / 5', 0, -130, 34, S.mortSubite ? CORAIL : OR, { contour: false });
        F.texte(c, S.M.nom, 0, -62, 60, CREME, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, S.M.sous, 0, 10, 30, OR, { contour: false, poids: 600 });
        F.texte(c, '📱 Regarde ta cible sur ton téléphone et mémorise-la !', 0, 110, 28, 'rgba(255,246,232,.85)', { contour: false, poids: 600 });
        c.restore();
      }
      if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7), p = (S.tEtat % 0.7) / 0.7;
        if (n > 0) { c.save(); c.translate(800, 470); var sc = 1.6 - 0.6 * F.ease.out(p); c.scale(sc, sc); c.globalAlpha = 1 - p * 0.6; F.texte(c, String(n), 0, 0, 170, CREME, { contour: 'rgba(0,0,0,.6)' }); c.restore(); }
      }
      if (S.etat === 'jeu' && S.go && F.t - S.go < 0.8) {
        var q = (F.t - S.go) / 0.8;
        c.save(); c.globalAlpha = 1 - q; c.translate(800, 470); c.scale(1 + q, 1 + q); F.texte(c, 'CHERCHEZ !', 0, 0, 130, OR, { contour: 'rgba(0,0,0,.6)' }); c.restore();
      }
      if (S.etat === 'jeu' && !tousConnectes()) {
        c.fillStyle = 'rgba(7,5,26,.7)'; c.fillRect(0, 0, W0, H0);
        F.texte(c, '⏸ Pause : un téléphone s\'est déconnecté', 800, 450, 44, CREME, { contour: false });
      }
      if (S.etat === 'trouve') revelation(c);
      if (S.etat === 'resultats') resultats(c);
    }
    // Vue grossie de la foule autour de (tx, ty), affichée dans un cercle centré en (cx, cy).
    function vueZoom(c, cx, cy, R, Z, tx, ty) {
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
      c.translate(cx, cy); c.scale(Z, Z); c.translate(-tx, -ty);
      c.drawImage(S.fond, 0, 0);
      dessinerFouleNette(c, tx, ty, R / Z);
      c.restore();
    }
    function revelation(c) {
      var g = S.gagnantManche, a = Math.min(1, S.tEtat * 2);
      c.fillStyle = 'rgba(3,5,15,' + 0.72 * a + ')'; c.fillRect(0, 0, W0, H0);
      var vus = S.M.commune ? [S.joueurs[0]] : S.joueurs;
      vus.forEach(function (j) {
        var t = j.cible, h = hDe(t.y), ty = t.y - h * 0.5, R = 30 + 80 * F.ease.back(a), pulse = 1 + 0.04 * Math.sin(F.t * 8);
        var cx = F.borne(t.x, R + 20, W0 - R - 20), cy = F.borne(ty, R + 130, 740 - R);
        vueZoom(c, cx, cy, R, 2.8, t.x, ty);
        var col = S.M.commune ? (g ? g.P.couleur : OR) : j.P.couleur;
        c.strokeStyle = '#1b1b24'; c.lineWidth = 12; c.beginPath(); c.arc(cx, cy, R * pulse + 3, 0, 7); c.stroke();
        c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R * pulse + 3, 0, 7); c.stroke();
        var lab = S.M.commune ? j.nomCible : (j === g ? '✔ ' : '') + j.P.nom + ' cherchait ' + j.nomCible;
        F.texte(c, lab, F.borne(cx, 220, 1380), cy - R - 26, 26, col, { contour: 'rgba(0,0,0,.85)' });
      });
      var titre = !g ? '⏱ Temps écoulé !' : '🔍 ' + g.P.nom + ' a trouvé ' + g.nomCible + ' !';
      var e = F.ease.back(Math.min(1, S.tEtat * 2.5));
      c.save(); c.translate(800, 820); c.scale(e, e);
      carte(c, -460, -52, 920, 104, g ? g.P.couleur : CREME);
      F.texte(c, titre, 0, -10, 40, g ? g.P.couleur : CREME, { contour: false });
      F.texte(c, g ? 'en ' + S.tempsManche.toFixed(1) + ' s  ·  +' + (S.M.points || 1) + (S.M.points === 2 ? ' points' : ' point') : 'Personne ne marque', 0, 30, 22, 'rgba(255,246,232,.8)', { contour: false, poids: 600 });
      c.restore();
    }
    function resultats(c) {
      var t = Math.min(1, S.tEtat / 0.4), g = S.resultat.g;
      c.fillStyle = 'rgba(5,8,20,' + 0.7 * t + ')'; c.fillRect(0, 0, W0, H0);
      c.save(); c.translate(800, 470); var e = F.ease.back(t); c.scale(e, e);
      carte(c, -620, -300, 1240, 600, g ? g.P.couleur : CREME);
      F.texte(c, g ? '🏆 ' + g.P.nom + ' est le meilleur détective !' : '🤝 Égalité parfaite !', 0, -238, 52, g ? g.P.couleur : CREME, { contour: 'rgba(0,0,0,.6)' });
      S.joueurs.forEach(function (j, i) {
        var x = i === 0 ? -300 : 300, gagne = g === j;
        if (gagne) { c.fillStyle = j.P.couleur; c.globalAlpha = 0.14; F.rr(c, x - 270, -170, 540, 420, 26); c.fill(); c.globalAlpha = 1; }
        F.texte(c, (gagne ? '👑 ' : '') + j.P.nom, x, -130, 40, j.P.couleur, { contour: false });
        F.texte(c, String(j.score), x, -40, 110, gagne ? OR : CREME, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, j.score > 1 ? 'points' : 'point', x, 30, 24, 'rgba(255,246,232,.7)', { contour: false, poids: 600 });
        var st = j.stats;
        [['🔍 Cibles trouvées', st.trouves], ['⚡ Plus rapide', st.meilleur === null ? '—' : st.meilleur.toFixed(1) + ' s'], ['❌ Erreurs', st.rates], ['💥 Brouillages', st.brouillages]].forEach(function (l, k) {
          F.texte(c, l[0], x - 200, 88 + k * 40, 24, CREME, { contour: false, align: 'left', poids: 600 });
          F.texte(c, String(l[1]), x + 200, 88 + k * 40, 26, OR, { contour: false, align: 'right' });
        });
      });
      F.texte(c, 'Victoires ' + L.joueurs[0].victoires + ' – ' + L.joueurs[1].victoires + '   ·   Revanche ou menu sur le téléphone', 0, 272, 24, 'rgba(255,246,232,.75)', { contour: false, poids: 600 });
      c.restore();
      if (g && Math.random() < 0.35) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([g.P.couleur, OR, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(0.05, dt) * F.V;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majEtat(dt);
      var bouge = S.etat === 'jeu' && tousConnectes();
      posGens(bouge ? dt : 0);
      var s = Math.min(W / W0, H / H0);
      c.fillStyle = '#05070f'; c.fillRect(0, 0, W, H);
      c.save();
      c.translate((W - W0 * s) / 2, (H - H0 * s) / 2); c.scale(s, s);
      c.beginPath(); c.rect(0, 0, W0, H0); c.clip();
      S.secousse = Math.max(0, S.secousse - dt);
      if (S.secousse > 0) { var a = S.secousse * 25; c.translate(F.alea(-a, a), F.alea(-a, a)); }
      c.drawImage(S.fond, 0, 0);
      dessinerFoule(c);
      if (S.M.id === 'concert') eclairageConcert(c);
      if (S.nuit) c.drawImage(S.nuit, 0, 0, W0, H0);
      if (S.etat === 'jeu' || S.etat === 'compte') S.joueurs.forEach(function (j) { loupe(c, j); });
      S.particules.dessiner(c);
      effets(c);
      if (S.etat !== 'intro') hud(c);
      surcouches(c);
      if (S.flash > 0) { c.globalAlpha = Math.min(1, S.flash / 0.25) * 0.5; c.fillStyle = '#fff'; c.fillRect(-50, -50, W0 + 100, H0 + 100); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
      c.restore();
    }

    nouvellePartie();
    window.TRAQUE_ETAT = function () {
      return {
        e: S.etat, manche: S.M && S.M.id, num: S.num, t: S.t, gens: S.gens.length, scores: S.joueurs.map(function (j) { return j.score; }),
        loupes: S.joueurs.map(function (j) { return { x: j.x, y: j.y, stun: j.stun }; }),
        cibles: S.joueurs.map(function (j) { return { x: j.cible.x, y: j.cible.y - hDe(j.cible.y) * 0.55 }; }),
        stats: S.joueurs.map(function (j) { return j.stats; }), v: L.joueurs.map(function (P) { return P.victoires; })
      };
    };

    function joueurDe(jj) { var P = L.PDe(jj); return P ? S.joueurs[L.joueurs.indexOf(P)] : null; }
    return {
      image: image,
      message: function (jj, m) {
        if (L.recevoir(jj, m)) return;
        var j = joueurDe(jj);
        if (!j || j.P.robot) return;
        if (m.t === 'glisse') {
          var dx = +m.dx || 0, dyy = +m.dy || 0;
          if (!isFinite(dx) || !isFinite(dyy) || j.stun > 0 || (S.etat !== 'jeu' && S.etat !== 'compte')) return;
          dx = F.borne(dx, -1, 1); dyy = F.borne(dyy, -1, 1);
          // Lent = précis, rapide = traverse l'écran.
          var gain = 0.55 + Math.min(1.6, Math.hypot(dx, dyy) * 14);
          j.x = F.borne(j.x + dx * W0 * gain, 20, W0 - 20); j.y = F.borne(j.y + dyy * W0 * gain, 150, H0 - 10);
        } else if (m.t === 'tq') {
          if (m.a === 'attraper') attraper(j);
          else if (m.a === 'fumee' || m.a === 'mini' || m.a === 'bouscule') brouiller(j, m.a);
        }
      },
      arrivee: function (jj) {
        var P = L.PDe(jj);
        if (P) { var j = joueurDe(jj); if (j) j.envoye = null; if (S.etat === 'resultats') { if (P.ui) L.ui(P, P.ui); } else majTelephones(true); }
        else L.arrivee(jj, { emoji: '🍿', titre: 'Traque en cours', texte: 'Regarde la télé ! Seuls deux détectives s\'affrontent.', fond: 'linear-gradient(180deg,#123a4a,#0b1420)' });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); delete window.TRAQUE_ETAT; }
    };
  }

  Console.ajouterJeu({
    id: 'traque', nom: 'Traque dans la foule', emoji: '🔍', fond: 'linear-gradient(135deg,#1d6fd6,#ff8c1a)',
    description: 'Cherche et trouve en duel : une foule énorme, une cible secrète chacun (portrait sur ton téléphone) et une loupe à piloter du doigt. Le premier qui l\'attrape marque ! Fumée, mini-loupe, bousculade… 5 manches.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta, TraquePerso);
