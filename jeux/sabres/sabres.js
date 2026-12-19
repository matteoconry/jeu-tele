/*
 * Sabres juteux — duel de tranche-fruits à 2 (ou seul contre le robot).
 * Chaque joueur a son sabre de couleur sur la télé. Le téléphone est un pavé tactile : le sabre bouge comme le doigt,
 * et il tranche quand on glisse vite. Les fruits sont lancés pour les deux : il faut les couper avant l'autre.
 * Spéciaux : ❄ glaçon (gèle le sabre de l'autre), 🌶 piment (points ×2), 🌀 tourbillon (inverse les commandes de l'autre),
 * ⭐ fruit doré (à frapper plusieurs fois), 💣 bombe (−10 et sabre sonné). Combos si on enchaîne dans le même geste.
 * Les 10 dernières secondes : frénésie (pluie de fruits, points doublés). Meilleur score en 60 s.
 * Hooks de test : window.SABRES_IA = 1 (robot à la place du joueur 2) ou 2 (les deux), window.SABRES_DUREE (s),
 * window.SABRES_ETAT() pour lire l'état.
 */
(function (F) {
  'use strict';
  var NUIT = '#0d0b24', CREME = '#fff6e8', OR = '#ffc857', CORAIL = '#ff4d6d', GLACE = '#8fe3ff', VIOLET = '#b07bff', PIMENT = '#ff5a36';
  var G = 1150, W0 = 1600, H0 = 900;
  var ROBOT = { nom: 'Robo-Lame', couleur: '#ff9f1c' };

  var FRUITS = {
    pomme: { r: 40, peau: '#ef3b44', peau2: '#8f1420', chair: '#fff3cf', jus: '#ffe7a3', pepins: '#5a3210', tige: true, feuille: '#5cbf4a' },
    orange: { r: 42, peau: '#ffa024', peau2: '#c25c08', chair: '#ffb84d', jus: '#ffa21f', quartiers: '#ffe0a3', points: true },
    pasteque: { r: 62, peau: '#33a64a', peau2: '#155a22', rayures: true, chair: '#ff4d5e', ecorce: '#d4f5b0', jus: '#ff3b4e', pepins: '#1b1b1b' },
    citron: { r: 35, peau: '#c9ea3c', peau2: '#77a010', chair: '#eaff9e', jus: '#d7f75a', quartiers: '#f8ffd9', points: true },
    kiwi: { r: 34, peau: '#94632f', peau2: '#5a3a18', chair: '#7ad03a', coeur: '#f4f7d0', jus: '#8be04a', pepins: '#1b1b1b', poilu: true },
    prune: { r: 29, peau: '#8f3fd8', peau2: '#3e1270', chair: '#ffd166', jus: '#c77dff', noyau: '#8a4b1f', pts: 2 },
    fraise: { r: 30, peau: '#ff2e55', peau2: '#a5072b', chair: '#ff8aa0', jus: '#ff2e55', graines: true, feuille: '#38b000', pts: 2 }
  };
  var LISTE_FRUITS = ['pomme', 'pomme', 'orange', 'orange', 'pasteque', 'citron', 'kiwi', 'prune', 'fraise'];
  var SPECIAUX = {
    glacon: { r: 36, nom: '❄ GEL !', couleur: GLACE },
    piment: { r: 32, nom: '🌶 POINTS ×2 !', couleur: PIMENT },
    tourbi: { r: 34, nom: '🌀 TOURNIS !', couleur: VIOLET },
    dore: { r: 46, nom: '⭐ FRUIT DORÉ', couleur: OR },
    bombe: { r: 36, nom: '💣 −10', couleur: CORAIL }
  };

  // ---------- Sons (synthé maison) ----------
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
  var dernierWhoosh = [0, 0];
  var SON = {
    whoosh: function (i) { var a = ac(); if (!a || a.currentTime - dernierWhoosh[i] < 0.22) return; dernierWhoosh[i] = a.currentTime; souffle(0.16, 0.16, 900, 4200, 'bandpass'); },
    tranche: function (k) {
      souffle(0.09, 0.35, 5000, 1200, 'highpass');
      souffle(0.22, 0.4, 900, 180);
      bip(F.alea(300, 420) + k * 40, 0.12, 'sine', 0.12, F.alea(90, 130));
    },
    combo: function (n) { for (var k = 0; k < Math.min(n, 6); k++) bip(520 * Math.pow(2, (k * 2) / 12), 0.09, 'square', 0.06, null, k * 0.05); },
    bombe: function () { souffle(1.1, 0.9, 2400, 70); bip(80, 0.7, 'sawtooth', 0.18, 30); bip(160, 0.3, 'square', 0.1, 40, 0.02); },
    meche: function () { souffle(0.25, 0.05, 6000, 3000, 'highpass'); },
    lancer: function () { bip(F.alea(160, 220), 0.12, 'triangle', 0.05, F.alea(380, 520)); },
    gel: function () { [0, 7, 12, 19, 24].forEach(function (n, i) { bip(1300 * Math.pow(2, n / 12), 0.18, 'sine', 0.05, null, i * 0.045); }); souffle(0.4, 0.15, 7000, 2000, 'highpass'); },
    piment: function () { bip(300, 0.35, 'sawtooth', 0.08, 900); souffle(0.35, 0.2, 1500, 6000, 'bandpass'); },
    tourbi: function () { for (var k = 0; k < 6; k++) bip(500 + 200 * Math.sin(k), 0.1, 'triangle', 0.06, 300 + 300 * Math.cos(k), k * 0.06); },
    dore: function (k) { bip(880 * Math.pow(2, k * 3 / 12), 0.15, 'triangle', 0.1); bip(1760 * Math.pow(2, k * 3 / 12), 0.1, 'sine', 0.05, null, 0.03); },
    doreFin: function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (n, i) { bip(660 * Math.pow(2, n / 12), 0.12, 'square', 0.06, null, i * 0.045); }); },
    tic: function (k) { bip(k ? 1500 : 1000, 0.07, 'square', 0.07); },
    gong: function () { bip(220, 1.2, 'triangle', 0.18, 110); souffle(0.8, 0.3, 4000, 300); },
    frenesie: function () { [0, 3, 7, 10, 12, 15].forEach(function (n, i) { bip(330 * Math.pow(2, n / 12), 0.14, 'sawtooth', 0.06, null, i * 0.06); }); },
    roule: function (p) { bip(300 + p * 700, 0.04, 'square', 0.035); }
  };

  // ---------- Dessin des fruits ----------
  function peau(c, d, r) {
    var g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, F.eclaircir(d.peau, 0.25)); g.addColorStop(0.6, d.peau); g.addColorStop(1, d.peau2);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  }
  function dessinerFruit(c, type, r) {
    var d = FRUITS[type];
    if (type === 'fraise') {
      var g = c.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, 0, r * 1.1);
      g.addColorStop(0, F.eclaircir(d.peau, 0.2)); g.addColorStop(1, d.peau2);
      c.fillStyle = g; c.beginPath(); c.moveTo(0, r * 1.15); c.bezierCurveTo(-r * 1.3, r * 0.2, -r * 1.1, -r * 0.9, 0, -r * 0.75);
      c.bezierCurveTo(r * 1.1, -r * 0.9, r * 1.3, r * 0.2, 0, r * 1.15); c.fill();
      c.fillStyle = '#ffe27a';
      for (var k = 0; k < 12; k++) { var a = k * 2.4, rr = r * (0.25 + 0.55 * ((k * 7) % 10) / 10); c.beginPath(); c.ellipse(Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 0.8 + r * 0.1, 2.2, 3.4, a, 0, 7); c.fill(); }
      c.fillStyle = d.feuille;
      for (var f = 0; f < 5; f++) { c.save(); c.translate(0, -r * 0.75); c.rotate(-1.2 + f * 0.6); c.beginPath(); c.ellipse(0, -r * 0.18, r * 0.13, r * 0.34, 0, 0, 7); c.fill(); c.restore(); }
      return;
    }
    peau(c, d, r);
    if (d.rayures) {
      c.strokeStyle = d.peau2; c.lineWidth = r * 0.13; c.globalAlpha = 0.75;
      for (var s = -2; s <= 2; s++) { c.beginPath(); c.ellipse(0, 0, Math.abs(s) * r * 0.3 + r * 0.08, r * 0.98, 0, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }
    if (d.points) { c.fillStyle = 'rgba(0,0,0,.12)'; for (var p = 0; p < 16; p++) { var ap = p * 2.39, rp = r * (0.2 + 0.7 * ((p * 3) % 7) / 7); c.beginPath(); c.arc(Math.cos(ap) * rp, Math.sin(ap) * rp, 1.6, 0, 7); c.fill(); } }
    if (d.poilu) { c.strokeStyle = 'rgba(40,20,0,.35)'; c.lineWidth = 1.5; for (var h = 0; h < 20; h++) { var ah = h * 0.314; c.beginPath(); c.moveTo(Math.cos(ah) * r * 0.97, Math.sin(ah) * r * 0.97); c.lineTo(Math.cos(ah) * r * 1.1, Math.sin(ah) * r * 1.1); c.stroke(); } }
    // Reflet
    c.fillStyle = 'rgba(255,255,255,.32)'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.42, r * 0.28, r * 0.16, -0.6, 0, 7); c.fill();
    if (d.tige) {
      c.strokeStyle = '#5a3210'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -r * 0.8); c.quadraticCurveTo(2, -r * 1.1, 6, -r * 1.25); c.stroke();
      c.fillStyle = d.feuille; c.beginPath(); c.ellipse(r * 0.3, -r * 1.05, r * 0.3, r * 0.12, -0.5, 0, 7); c.fill();
    }
    if (type === 'citron') { c.fillStyle = d.peau2; c.beginPath(); c.ellipse(r * 0.98, 0, 5, 4, 0, 0, 7); c.fill(); }
  }
  // Coupe transversale (vue de l'intérieur), disque complet. Le demi-fruit est découpé par un clip.
  function dessinerCoupe(c, type, r) {
    var d = FRUITS[type];
    c.fillStyle = d.peau2; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    if (d.ecorce) { c.fillStyle = d.ecorce; c.beginPath(); c.arc(0, 0, r * 0.9, 0, 7); c.fill(); }
    c.fillStyle = d.chair; c.beginPath(); c.arc(0, 0, r * (d.ecorce ? 0.8 : 0.88), 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(-r * 0.15, -r * 0.15, r * 0.55, 0, 7); c.fill();
    if (d.quartiers) {
      c.strokeStyle = d.quartiers; c.lineWidth = 2.5;
      for (var q = 0; q < 8; q++) { var a = q * Math.PI / 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84); c.stroke(); }
      c.fillStyle = d.quartiers; c.beginPath(); c.arc(0, 0, r * 0.1, 0, 7); c.fill();
    }
    if (d.coeur) {
      c.fillStyle = d.coeur; c.beginPath(); c.arc(0, 0, r * 0.3, 0, 7); c.fill();
      c.fillStyle = d.pepins; for (var k = 0; k < 14; k++) { var ak = k * 0.449; c.beginPath(); c.ellipse(Math.cos(ak) * r * 0.42, Math.sin(ak) * r * 0.42, 1.8, 3.6, ak, 0, 7); c.fill(); }
    } else if (d.pepins && type === 'pasteque') {
      c.fillStyle = d.pepins; for (var s = 0; s < 12; s++) { var as = s * 0.524 + 0.2, rs = r * (s % 2 ? 0.42 : 0.6); c.beginPath(); c.ellipse(Math.cos(as) * rs, Math.sin(as) * rs, 2.6, 4.6, as, 0, 7); c.fill(); }
    } else if (d.pepins) {
      c.fillStyle = d.pepins; for (var p = 0; p < 5; p++) { var ap = p * 1.2566; c.beginPath(); c.ellipse(Math.cos(ap) * r * 0.22, Math.sin(ap) * r * 0.22, 2.4, 4.6, ap, 0, 7); c.fill(); }
    }
    if (d.noyau) { c.fillStyle = d.noyau; c.beginPath(); c.ellipse(0, 0, r * 0.3, r * 0.42, 0, 0, 7); c.fill(); }
    if (d.graines) { c.fillStyle = '#fff2f5'; c.beginPath(); c.ellipse(0, 0, r * 0.25, r * 0.55, 0, 0, 7); c.fill(); }
  }
  function dessinerSpecial(c, o, t) {
    var r = o.r;
    if (o.type === 'bombe') {
      c.fillStyle = 'rgba(255,60,80,' + (0.25 + 0.2 * Math.sin(t * 14)) + ')'; c.beginPath(); c.arc(0, 0, r * 1.45, 0, 7); c.fill();
      var g = c.createRadialGradient(-r * 0.3, -r * 0.35, 2, 0, 0, r);
      g.addColorStop(0, '#5b5f78'); g.addColorStop(1, '#13141f');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = CORAIL; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 2, 0, 7); c.stroke();
      c.fillStyle = '#2a2c3d'; c.fillRect(-8, -r - 8, 16, 11);
      c.strokeStyle = '#c9a26b'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, -r - 8); c.quadraticCurveTo(10, -r - 22, 18, -r - 18); c.stroke();
      c.fillStyle = Math.sin(t * 40) > 0 ? OR : '#fff'; c.beginPath(); c.arc(18, -r - 18, 5 + 2 * Math.sin(t * 33), 0, 7); c.fill();
      F.texte(c, '!', 0, 3, r * 1.1, CORAIL, { contour: false });
    } else if (o.type === 'glacon') {
      c.fillStyle = 'rgba(143,227,255,.25)'; c.beginPath(); c.arc(0, 0, r * 1.4, 0, 7); c.fill();
      c.fillStyle = 'rgba(190,240,255,.85)'; F.rr(c, -r, -r, 2 * r, 2 * r, 12); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; F.rr(c, -r, -r, 2 * r, 2 * r, 12); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; F.rr(c, -r + 7, -r + 7, r * 0.7, r * 0.35, 6); c.fill();
      c.strokeStyle = '#2a8fbf'; c.lineWidth = 3; c.lineCap = 'round';
      for (var k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.moveTo(-r * 0.55, 0); c.lineTo(r * 0.55, 0); c.stroke(); c.restore(); }
    } else if (o.type === 'piment') {
      c.fillStyle = 'rgba(255,90,54,.25)'; c.beginPath(); c.arc(0, 0, r * 1.5, 0, 7); c.fill();
      var gp = c.createLinearGradient(-r, 0, r, 0); gp.addColorStop(0, '#ff7b4a'); gp.addColorStop(1, '#b3120a');
      c.fillStyle = gp; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.35); c.bezierCurveTo(-r * 0.2, -r * 0.7, r * 0.8, -r * 0.3, r * 1.1, r * 0.9);
      c.bezierCurveTo(r * 0.3, r * 0.3, -r * 0.4, r * 0.3, -r * 0.9, r * 0.25); c.closePath(); c.fill();
      c.fillStyle = '#3fa34d'; c.beginPath(); c.ellipse(-r * 0.95, -r * 0.05, r * 0.18, r * 0.35, 0.2, 0, 7); c.fill();
      c.strokeStyle = '#2d7a37'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r * 1.05, -r * 0.1); c.quadraticCurveTo(-r * 1.4, -r * 0.3, -r * 1.3, -r * 0.7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-r * 0.1, -r * 0.25, r * 0.35, r * 0.08, 0.1, 0, 7); c.fill();
    } else if (o.type === 'tourbi') {
      c.fillStyle = 'rgba(176,123,255,.28)'; c.beginPath(); c.arc(0, 0, r * 1.45, 0, 7); c.fill();
      var gt = c.createRadialGradient(0, 0, 2, 0, 0, r); gt.addColorStop(0, '#f1e4ff'); gt.addColorStop(1, '#5a1fb8');
      c.fillStyle = gt; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath();
      for (var a = 0; a < 12; a += 0.2) { var rr = a / 12 * r * 0.85, x = Math.cos(a - t * 6) * rr, y = Math.sin(a - t * 6) * rr; if (a === 0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
    } else if (o.type === 'dore') {
      c.fillStyle = 'rgba(255,200,87,' + (0.3 + 0.15 * Math.sin(t * 9)) + ')'; c.beginPath(); c.arc(0, 0, r * 1.5, 0, 7); c.fill();
      var gd = c.createRadialGradient(-r * 0.35, -r * 0.4, 3, 0, 0, r);
      gd.addColorStop(0, '#fff7cf'); gd.addColorStop(0.5, '#ffc857'); gd.addColorStop(1, '#a8670b');
      c.fillStyle = gd; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      F.etoile(c, 0, 0, r * 0.5, t * 2);
      for (var p = 0; p < o.pv; p++) { var ax = (p - (o.pv - 1) / 2) * 16; c.fillStyle = '#fff'; c.beginPath(); c.arc(ax, r + 14, 5, 0, 7); c.fill(); }
    }
  }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var DUREE = window.SABRES_DUREE || 60, FRENESIE = Math.min(10, DUREE / 3);
    var S = {
      etat: 'intro', tEtat: 0, t: 0, joueurs: [], objets: [], moities: [], particules: new F.Particules(), flottants: [], ondes: [],
      prochaine: 1, prochainSpecial: 5, secousse: 0, flash: 0, flashCouleur: '#fff', partie: 0, dernierTic: null, frenesie: false
    };
    var fondCache = null, taches = null, tc = null, tFondu = 0;

    L.stats = function (P) {
      var i = L.joueurs.indexOf(P), j = S.joueurs[i];
      var Q = L.joueurs[1 - i];
      return { texte: '🍉 ' + (j ? j.score : 0) + ' pts' + (Q ? '  ·  ' + Q.nom + ' ' + (S.joueurs[1 - i] ? S.joueurs[1 - i].score : 0) : '') };
    };
    L.initialiser({ victoires: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, victoires: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    // Deux sabres bien différents : le robot (ou un joueur à la même couleur) prend la teinte la plus éloignée.
    function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function ecart(a, b) { var x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
    if (L.joueurs[1].robot || ecart(L.joueurs[0].couleur, L.joueurs[1].couleur) < 60) {
      L.joueurs[1].couleur = ['#ff9f1c', '#3ec1a6', '#4cc9f0', '#b07bff', '#ff4d6d'].sort(function (a, b) { return ecart(b, L.joueurs[0].couleur) - ecart(a, L.joueurs[0].couleur); })[0];
    }
    if (window.SABRES_IA) { L.joueurs[1].robot = true; if (window.SABRES_IA === 2) L.joueurs[0].robot = true; }

    function vibre(j, ms) { if (j.P.robot) return; var jj = L.jDe(j.P); if (jj) api.envoyer(jj, { t: 'vibre', ms: ms }); }
    function texteFlottant(x, y, txt, col, gros) { S.flottants.push({ x: x, y: y, txt: txt, col: col, t0: F.t, gros: gros }); }

    // ---------- Partie ----------
    function nouvellePartie() {
      S.partie++;
      S.t = 0; S.objets = []; S.moities = []; S.flottants = []; S.ondes = []; S.prochaine = 0.6; S.prochainSpecial = F.alea(4, 6);
      S.frenesie = false; S.dernierTic = null; S.resultat = null; S.nbDores = 0;
      S.joueurs = L.joueurs.map(function (P, i) {
        return {
          P: P, i: i, x: i === 0 ? 560 : 1040, y: 560, bas: false, chemin: [], trace: [], vit: 0, score: 0, affiche: 0,
          gel: 0, inverse: 0, sonne: 0, piment: 0, combo: null, coupeDore: 0, etatEnvoye: null, scoreEnvoye: -1, tEnvoi: 0,
          stats: { fruits: 0, bombes: 0, combo: 0, speciaux: 0 }, ia: { cible: null, pause: 0.6 }
        };
      });
      if (taches) tc.clearRect(0, 0, W0, H0);
      changerEtat(S.partie === 1 ? 'intro' : 'compte');
      majTelephones(true);
    }
    function changerEtat(e) { S.etat = e; S.tEtat = 0; }

    // ---------- Lancers ----------
    function lancer(type, x0, y0, vx, vy) {
      var sp = SPECIAUX[type], o = {
        type: type, special: !!sp, x: x0, y: y0, vx: vx, vy: vy, rot: F.alea(0, 6), vr: F.alea(-3, 3),
        r: sp ? sp.r : FRUITS[type].r, pv: type === 'dore' ? 5 : 1, coups: [0, 0], t0: F.t, frappe: 0
      };
      S.objets.push(o);
      return o;
    }
    function lancerDepuisBas(type, x0, apex) {
      var y0 = 980, h = y0 - apex, vy = -Math.sqrt(2 * G * h), T = 2 * Math.sqrt(2 * h / G);
      var cible = F.alea(350, 1250), vx = (cible - x0) / T;
      return lancer(type, x0, y0, vx, vy);
    }
    function typeAuHasard(pBombe) { return Math.random() < pBombe ? 'bombe' : F.choisir(LISTE_FRUITS); }
    function salve() {
      var t = S.t, pBombe = t < 6 ? 0 : S.frenesie ? 0.16 : 0.13 + t / DUREE * 0.06;
      var motif = S.frenesie ? F.choisir(['gerbe', 'gerbe', 'ligne', 'cotes', 'eventail']) : t < 8 ? 'gerbe' : F.choisir(['gerbe', 'gerbe', 'gerbe', 'ligne', 'eventail', 'cotes']);
      var n = S.frenesie ? F.entier(3, 6) : t < 10 ? F.entier(1, 3) : F.entier(2, 4);
      var types = [];
      for (var k = 0; k < n; k++) types.push(typeAuHasard(n === 1 ? 0 : pBombe));
      if (types.filter(function (x) { return x === 'bombe'; }).length >= n) types[0] = F.choisir(LISTE_FRUITS);
      if (S.t >= S.prochainSpecial) {
        S.prochainSpecial = S.t + F.alea(4.5, 7);
        var choix = ['glacon', 'glacon', 'piment', 'tourbi', 'tourbi'];
        if (S.nbDores < 2 && S.t > 12) choix.push('dore', 'dore');
        var sp = F.choisir(choix); if (sp === 'dore') S.nbDores++;
        types[F.entier(0, types.length - 1)] = sp;
      }
      if (motif === 'ligne') {
        var ap = F.alea(180, 320);
        types.forEach(function (ty, k) { var x = 250 + (k + 0.5) * 1100 / types.length; var o = lancerDepuisBas(ty, x, ap); o.vx = F.alea(-40, 40); });
      } else if (motif === 'eventail') {
        var gauche = Math.random() < 0.5, x0 = gauche ? 240 : 1360;
        types.forEach(function (ty, k) {
          var o = lancerDepuisBas(ty, x0 + F.alea(-30, 30), F.alea(150, 380));
          o.vx = (gauche ? 1 : -1) * (120 + k * 110);
        });
      } else if (motif === 'cotes') {
        types.forEach(function (ty, k) {
          var g2 = k % 2 === 0;
          lancer(ty, g2 ? -60 : W0 + 60, F.alea(520, 760), (g2 ? 1 : -1) * F.alea(520, 760), -F.alea(620, 820));
        });
      } else {
        types.forEach(function (ty) { lancerDepuisBas(ty, F.alea(200, 1400), F.alea(130, 420)); });
      }
      SON.lancer();
      if (types.indexOf('bombe') >= 0) SON.meche();
      S.prochaine = S.t + (S.frenesie ? F.alea(0.55, 0.85) : S.t < 10 ? F.alea(1.1, 1.5) : F.alea(0.85, 1.25));
    }

    // ---------- Coupes ----------
    function tache(x, y, couleur, taille) {
      if (!tc) return;
      tc.fillStyle = couleur; tc.globalAlpha = 0.45;
      tc.beginPath(); tc.arc(x, y, taille, 0, 7); tc.fill();
      for (var k = 0; k < 9; k++) {
        var a = F.alea(0, 6.3), d = taille * F.alea(0.8, 2.2), rr = taille * F.alea(0.12, 0.35);
        tc.beginPath(); tc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 7); tc.fill();
      }
      // coulures
      for (var c2 = 0; c2 < 3; c2++) { var dx = F.alea(-taille, taille); tc.fillRect(x + dx - 3, y, 6, taille * F.alea(0.8, 2.4)); }
      tc.globalAlpha = 1;
    }
    function multiplicateur(j) { return (j.piment > 0 ? 2 : 1) * (S.frenesie ? 2 : 1); }
    function gagner(j, pts, x, y, txt) {
      j.score += pts;
      texteFlottant(x, y, txt || ('+' + pts), j.P.couleur, pts >= 4);
    }
    function compterCombo(j, x, y) {
      if (!j.combo || F.t - j.combo.t > 0.35) { finirCombo(j); j.combo = { n: 0, t: F.t, x: x, y: y }; }
      j.combo.n++; j.combo.t = F.t; j.combo.x = x; j.combo.y = y;
    }
    function finirCombo(j) {
      var c = j.combo; j.combo = null;
      if (!c || c.n < 3) return;
      var bonus = c.n * multiplicateur(j);
      j.score += bonus; j.stats.combo = Math.max(j.stats.combo, c.n);
      texteFlottant(F.borne(c.x, 200, 1400), F.borne(c.y - 60, 160, 800), 'COMBO ×' + c.n + '  +' + bonus, OR, true);
      SON.combo(c.n); vibre(j, [30, 30, 30, 30, 60]);
      S.ondes.push({ x: c.x, y: c.y, t0: F.t, couleur: OR, r: 160, epais: true });
    }
    function trancher(j, o, ax, ay) {
      var ang = Math.atan2(ay, ax);
      var i = S.objets.indexOf(o); if (i >= 0) S.objets.splice(i, 1);
      var nx = -Math.sin(ang), ny = Math.cos(ang);
      [-1, 1].forEach(function (k) {
        S.moities.push({ type: o.type, x: o.x + nx * k * 4, y: o.y + ny * k * 4, vx: o.vx * 0.6 + nx * k * F.alea(140, 230) + ax * 0.08, vy: Math.min(o.vy, 0) * 0.3 + ny * k * F.alea(140, 230) - 120,
          rot: ang, vr: k * F.alea(2, 5), k: k, r: o.r, t0: F.t });
      });
      var d = FRUITS[o.type] || { jus: OR, chair: OR };
      S.particules.gerbe(o.x, o.y, 26, { couleurs: [d.jus, d.chair, F.eclaircir(d.jus, 0.3)], vmin: 120, vmax: 620, haut: 120, g: 1300, vie: 0.9, tmin: 4, tmax: 11 });
      for (var k2 = 0; k2 < 10; k2++) S.particules.ajouter(o.x, o.y, { vx: Math.cos(ang) * F.alea(300, 900) + F.alea(-80, 80), vy: Math.sin(ang) * F.alea(300, 900) + F.alea(-80, 80), g: 900, vie: 0.5, taille: F.alea(3, 6), couleur: d.jus });
      tache(o.x, o.y, d.jus, o.r * 0.7);
      S.ondes.push({ x: o.x, y: o.y, t0: F.t, couleur: j.P.couleur, r: 70 });
    }
    function frapper(j, o, ax, ay) {
      var x = o.x, y = o.y;
      if (o.type === 'bombe') {
        var i = S.objets.indexOf(o); if (i >= 0) S.objets.splice(i, 1);
        j.score -= 10; j.stats.bombes++; j.sonne = 1.1; j.combo = null;
        SON.bombe(); vibre(j, [300, 80, 300]);
        S.secousse = 0.6; S.flash = 0.22; S.flashCouleur = '#fff';
        S.ondes.push({ x: x, y: y, t0: F.t, couleur: CORAIL, r: 320, epais: true }, { x: x, y: y, t0: F.t + 0.06, couleur: OR, r: 220, epais: true });
        S.particules.gerbe(x, y, 70, { couleurs: [OR, CORAIL, '#fff', '#555'], vmin: 250, vmax: 1100, haut: 100, g: 600, vie: 1.1, tmin: 5, tmax: 16 });
        tache(x, y, 'rgba(20,20,30,1)', 46);
        texteFlottant(x, y - 20, '💥 −10', CORAIL, true);
        majTelephones();
        return;
      }
      if (o.type === 'dore') {
        if (F.t - o.coups[j.i] < 0.16) return;
        o.coups[j.i] = F.t; o.pv--; o.frappe = F.t;
        var pts = 2 * multiplicateur(j);
        o.vy = Math.min(o.vy, 0) - 260; o.vx += ax * 0.05; o.vr += F.alea(-6, 6);
        S.particules.gerbe(x, y, 16, { couleurs: [OR, '#fff', j.P.couleur], vmin: 150, vmax: 500, haut: 50, g: 500, vie: 0.7, tmin: 4, tmax: 9, forme: 'etoile' });
        SON.dore(5 - o.pv); vibre(j, 40);
        if (o.pv <= 0) {
          pts += 5 * multiplicateur(j);
          trancher(j, o, ax, ay); SON.doreFin(); S.flash = 0.12; S.flashCouleur = OR; j.stats.speciaux++;
          gagner(j, pts, x, y - 30, '⭐ +' + pts);
        } else gagner(j, pts, x, y - 30);
        return;
      }
      trancher(j, o, ax, ay);
      SON.tranche(j.combo ? j.combo.n : 0); vibre(j, 18);
      if (o.special) {
        var a = S.joueurs[1 - j.i], sp = SPECIAUX[o.type];
        j.stats.speciaux++;
        texteFlottant(x, y - 40, sp.nom, sp.couleur, true);
        S.ondes.push({ x: x, y: y, t0: F.t, couleur: sp.couleur, r: 200, epais: true });
        if (o.type === 'glacon') {
          SON.gel(); a.gel = 3; vibre(a, [80, 40, 80]);
          for (var k = 0; k < 24; k++) S.particules.ajouter(a.x, a.y, { vx: F.alea(-260, 260), vy: F.alea(-300, 100), g: 500, vie: 0.9, taille: F.alea(4, 9), couleur: F.choisir([GLACE, '#fff']) });
          texteFlottant(a.x, a.y - 50, '❄ gelé !', GLACE);
        } else if (o.type === 'piment') {
          SON.piment(); j.piment = 6;
        } else if (o.type === 'tourbi') {
          SON.tourbi(); a.inverse = 4; vibre(a, [60, 40, 60, 40, 60]);
          texteFlottant(a.x, a.y - 50, '🌀 inversé !', VIOLET);
        }
        majTelephones();
        return;
      }
      var d = FRUITS[o.type], p = (d.pts || 1) * multiplicateur(j);
      j.stats.fruits++;
      compterCombo(j, x, y);
      gagner(j, p, x, y - 30);
    }
    function distSegment(px, py, ax, ay, bx, by) {
      var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? F.borne(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
      return Math.hypot(px - ax - t * dx, py - ay - t * dy);
    }
    function peutCouper(j) { return j.bas && j.gel <= 0 && j.sonne <= 0 && S.etat === 'jeu'; }

    // ---------- Sabres ----------
    function deplacer(j, dx, dy) {
      if (j.inverse > 0) { dx = -dx; dy = -dy; }
      if (j.gel > 0) { dx *= 0.35; dy *= 0.35; }
      j.x = F.borne(j.x + dx, 0, W0); j.y = F.borne(j.y + dy, 0, H0);
      j.chemin.push({ x: j.x, y: j.y });
      j.trace.push({ x: j.x, y: j.y, t: F.t });
    }
    function majSabre(j, dt) {
      j.gel = Math.max(0, j.gel - dt); j.inverse = Math.max(0, j.inverse - dt); j.sonne = Math.max(0, j.sonne - dt); j.piment = Math.max(0, j.piment - dt);
      if (j.piment > 0 && Math.random() < 0.5) S.particules.ajouter(j.x + F.alea(-8, 8), j.y, { vx: F.alea(-30, 30), vy: F.alea(-160, -60), g: -100, vie: 0.45, taille: F.alea(4, 9), couleur: F.choisir([PIMENT, OR, '#ff9f1c']) });
      if (j.P.robot && (S.etat === 'jeu')) penserRobot(j, dt);
      // Vitesse du sabre (lissée) et coupes le long du chemin reçu depuis l'image précédente
      var pts = j.chemin, long = 0, prec = j.precedent || { x: j.x, y: j.y };
      var segs = [];
      for (var k = 0; k < pts.length; k++) { var q = pts[k]; long += Math.hypot(q.x - prec.x, q.y - prec.y); segs.push([prec.x, prec.y, q.x, q.y]); prec = q; }
      j.chemin = []; j.precedent = { x: j.x, y: j.y };
      j.vit = j.vit * 0.55 + (long / Math.max(dt, 0.008)) * 0.45;
      if (j.bas && j.vit > 900 && j.gel <= 0) SON.whoosh(j.i);
      if (peutCouper(j) && j.vit > 420) {
        segs.forEach(function (s) {
          var ax = s[2] - s[0], ay = s[3] - s[1];
          if (Math.abs(ax) + Math.abs(ay) < 0.5) return;
          for (var n = S.objets.length - 1; n >= 0; n--) {
            var o = S.objets[n];
            if (!o || o.y > H0 + 30) continue;
            if (distSegment(o.x, o.y, s[0], s[1], s[2], s[3]) < o.r * 1.05) { frapper(j, o, ax / Math.max(dt, 0.008), ay / Math.max(dt, 0.008)); if (!peutCouper(j)) return; }
          }
        });
      }
      if (j.combo && F.t - j.combo.t > 0.35) finirCombo(j);
      j.trace = j.trace.filter(function (p) { return F.t - p.t < 0.16; });
      if (!j.bas) j.trace = j.trace.filter(function (p) { return F.t - p.t < 0.05; });
    }

    // ---------- Robot ----------
    function penserRobot(j, dt) {
      var ia = j.ia;
      ia.pause -= dt;
      if (j.sonne > 0) { j.bas = false; return; }
      if (ia.cible && S.objets.indexOf(ia.cible) < 0) { ia.cible = null; ia.pause = F.alea(0.4, 0.9); }
      if (!ia.cible && ia.pause <= 0) {
        var best = null, bv = -1e9;
        S.objets.forEach(function (o) {
          if (o.type === 'bombe' || o.y > 860 || o.y < 40 || o.x < 30 || o.x > W0 - 30) return;
          var v = -Math.hypot(o.x - j.x, o.y - j.y) / 300 + (o.special ? 1.6 : 0) + (o.vy < 0 ? 0.6 : 0) + F.alea(0, 1.2);
          if (v > bv) { bv = v; best = o; }
        });
        ia.cible = best;
      }
      var o = ia.cible;
      if (!o) { j.bas = false; return; }
      var tx = o.x + o.vx * 0.08, ty = o.y + o.vy * 0.08, dx = tx - j.x, dy = ty - j.y, d = Math.hypot(dx, dy) || 1;
      var aim = { x: tx + dx / d * 130, y: ty + dy / d * 130 };
      var ex = aim.x - j.x, ey = aim.y - j.y, e = Math.hypot(ex, ey) || 1;
      var v = (j.inverse > 0 ? 400 : 820) * dt, pas = Math.min(e, v);
      var mx = ex / e * pas, my = ey / e * pas;
      if (j.inverse > 0) { mx = -mx + F.alea(-10, 10); my = -my + F.alea(-10, 10); }
      // Évite les bombes : lève le sabre si une bombe est sur le passage
      var danger = S.objets.some(function (b) { return b.type === 'bombe' && distSegment(b.x, b.y, j.x, j.y, j.x + mx * 6, j.y + my * 6) < b.r + 30; });
      j.bas = d < 240 && !danger;
      if (j.inverse > 0) { mx = -mx; my = -my; }
      deplacer(j, mx, my);
      if (d > 600 && Math.random() < 0.01) ia.cible = null;
    }

    // ---------- Boucle ----------
    function majJeu(dt) {
      S.t += dt;
      if (!S.frenesie && DUREE - S.t <= FRENESIE) {
        S.frenesie = true; SON.frenesie(); texteFlottant(800, 450, 'FRÉNÉSIE ! POINTS ×2', OR, 'geant');
        S.joueurs.forEach(function (j) { vibre(j, [60, 40, 60]); });
        majTelephones();
      }
      if (S.t >= S.prochaine) salve();
      var reste = Math.ceil(DUREE - S.t);
      if (reste <= 5 && reste !== S.dernierTic && reste > 0) { S.dernierTic = reste; SON.tic(reste <= 3); }
      if (S.t >= DUREE) finPartie();
    }
    function majObjets(dt) {
      for (var n = S.objets.length - 1; n >= 0; n--) {
        var o = S.objets[n];
        o.vy += G * dt * (o.type === 'dore' ? 0.8 : 1); o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
        if ((o.y > H0 + 120 && o.vy > 0) || o.x < -200 || o.x > W0 + 200) S.objets.splice(n, 1);
      }
      for (var m = S.moities.length - 1; m >= 0; m--) {
        var h = S.moities[m];
        h.vy += G * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt;
        if (h.y > H0 + 150) S.moities.splice(m, 1);
        else if (Math.random() < 0.25 && FRUITS[h.type]) S.particules.ajouter(h.x, h.y, { vx: F.alea(-30, 30), vy: F.alea(-20, 40), g: 900, vie: 0.5, taille: F.alea(2, 5), couleur: FRUITS[h.type].jus });
      }
    }
    function majEtat(dt) {
      S.tEtat += dt;
      if (S.etat === 'intro') {
        if (S.tEtat > 5) changerEtat('compte');
      } else if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7);
        if (n !== S.dernierCompte) { S.dernierCompte = n; if (n > 0) F.son.compte(); }
        if (S.tEtat >= 2.1) { changerEtat('jeu'); F.son.go(); F.musique('minijeu'); S.dernierCompte = null; S.go = F.t; }
      } else if (S.etat === 'jeu') {
        if (!tousConnectes()) return;
        majJeu(dt);
      } else if (S.etat === 'temps') {
        if (S.tEtat > 2) { changerEtat('resultats'); annoncer(); }
      } else if (S.etat === 'resultats') {
        var p = Math.min(1, S.tEtat / 1.6);
        if (p < 1 && Math.floor(p * 16) !== S.dernierRoule) { S.dernierRoule = Math.floor(p * 16); SON.roule(p); }
      }
    }
    function tousConnectes() { return window.SABRES_IA === 2 || L.joueurs.every(function (P) { return P.robot || L.connecte(P); }); }
    function finPartie() {
      changerEtat('temps'); F.musique(null); SON.gong();
      S.joueurs.forEach(function (j) { finirCombo(j); j.bas = false; vibre(j, 250); });
      majTelephones();
    }
    function annoncer() {
      var a = S.joueurs[0], b = S.joueurs[1];
      var g = a.score === b.score ? null : (a.score > b.score ? a : b);
      S.resultat = { g: g };
      if (g) {
        g.P.victoires++;
        F.son.gain();
        for (var k = 0; k < 90; k++) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 260), g: 160, vie: 4.5, taille: F.alea(8, 16), couleur: F.choisir([g.P.couleur, OR, CREME]), forme: 'confetti' });
      } else F.son.perte();
      majTelephones();
    }

    // ---------- Téléphones ----------
    function etatTel(j) { return S.etat !== 'jeu' ? '' : j.sonne > 0 ? 'sonne' : j.gel > 0 ? 'gel' : j.inverse > 0 ? 'inverse' : ''; }
    function majTelephones(force) {
      if (S.etat === 'resultats') {
        L.joueurs.forEach(function (P, i) {
          if (P.robot) return;
          var j = S.joueurs[i], Q = S.joueurs[1 - i], g = S.resultat.g;
          L.demander(P, {
            emoji: g === j ? '🏆' : g ? '🍉' : '🤝', titre: g === j ? 'Tu as tout tranché !' : g ? Q.P.nom + ' gagne…' : 'Égalité parfaite !',
            texte: j.score + ' pts contre ' + Q.score + '  ·  Victoires ' + P.victoires + ' – ' + Q.P.victoires, fond: 'linear-gradient(180deg,#2a1450,#0d0b24)',
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: '#3ec1a6' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
        });
        return;
      }
      S.joueurs.forEach(function (j) {
        if (j.P.robot) return;
        var et = etatTel(j), bonus = j.piment > 0 ? '🌶 Points ×2 !' : S.frenesie && S.etat === 'jeu' ? '🔥 Frénésie : points ×2' : '';
        var aide = S.etat === 'intro' || S.etat === 'compte' ? 'Glisse le doigt : ton sabre suit ! Entraîne-toi.' : S.etat === 'temps' ? 'Temps écoulé !' : '';
        var cle = et + '|' + bonus + '|' + aide;
        if (!force && cle === j.etatEnvoye && j.score === j.scoreEnvoye) return;
        if (!force && cle === j.etatEnvoye && F.t - j.tEnvoi < 0.4) return; // le score seul : pas plus de ~2 fois par seconde
        j.etatEnvoye = cle; j.scoreEnvoye = j.score; j.tEnvoi = F.t;
        L.ui(j.P, { pave: { couleur: j.P.couleur, etat: et, bonus: bonus, aide: aide }, fond: 'linear-gradient(180deg,#221a4a,#0d0b24)' });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }

    // ---------- Dessin ----------
    function preparerFond() {
      fondCache = document.createElement('canvas'); fondCache.width = W0; fondCache.height = H0;
      var c = fondCache.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, H0);
      g.addColorStop(0, '#120c33'); g.addColorStop(0.55, '#2a1650'); g.addColorStop(1, '#4a1f4f');
      c.fillStyle = g; c.fillRect(0, 0, W0, H0);
      for (var k = 0; k < 140; k++) { c.globalAlpha = F.alea(0.2, 0.9); c.fillStyle = '#fff'; var s = F.alea(1, 2.6); c.fillRect(F.alea(0, W0), F.alea(0, 560), s, s); }
      c.globalAlpha = 1;
      // Lune en croissant
      var lx = 1260, ly = 230;
      var gl = c.createRadialGradient(lx, ly, 20, lx, ly, 260); gl.addColorStop(0, 'rgba(255,230,190,.35)'); gl.addColorStop(1, 'rgba(255,230,190,0)');
      c.fillStyle = gl; c.fillRect(lx - 260, ly - 260, 520, 520);
      c.fillStyle = '#ffe9c4'; c.beginPath(); c.arc(lx, ly, 84, 0, 7); c.fill();
      c.fillStyle = '#251448'; c.beginPath(); c.arc(lx + 38, ly - 22, 76, 0, 7); c.fill();
      // Toits de la ville
      var x = -20;
      while (x < W0) {
        var w = F.alea(70, 160), h = F.alea(70, 230), y = H0 - h;
        c.fillStyle = '#160d2c'; c.fillRect(x, y, w, h);
        if (Math.random() < 0.35) { c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + w / 2, y - F.alea(30, 60)); c.lineTo(x + w + 6, y); c.fill(); }
        for (var fy = y + 18; fy < H0 - 14; fy += 30) for (var fx = x + 12; fx < x + w - 16; fx += 26) {
          if (Math.random() < 0.28) { c.fillStyle = F.choisir(['#ffcf6b', '#ffb347', '#ffe39a']); c.globalAlpha = F.alea(0.5, 0.9); c.fillRect(fx, fy, 10, 14); c.globalAlpha = 1; }
        }
        x += w + F.alea(-10, 14);
      }
      // Vignette
      var v = c.createRadialGradient(800, 450, 300, 800, 450, 950); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
      c.fillStyle = v; c.fillRect(0, 0, W0, H0);
      taches = document.createElement('canvas'); taches.width = W0; taches.height = H0; tc = taches.getContext('2d');
    }
    function dessinerObjets(c) {
      S.objets.forEach(function (o) {
        c.save(); c.translate(o.x, o.y);
        // ombre portée douce
        if (o.frappe && F.t - o.frappe < 0.12) c.scale(1.18, 0.86);
        c.rotate(o.rot);
        if (o.special) dessinerSpecial(c, o, F.t); else dessinerFruit(c, o.type, o.r);
        c.restore();
      });
      S.moities.forEach(function (h) {
        c.save(); c.translate(h.x, h.y); c.rotate(h.rot);
        c.beginPath(); c.rect(-h.r * 1.6, h.k > 0 ? 0 : -h.r * 1.6, h.r * 3.2, h.r * 1.6); c.clip();
        if (FRUITS[h.type]) { dessinerFruit(c, h.type, h.r); c.globalAlpha = 1; dessinerCoupe(c, h.type, h.r * 0.98); }
        else { c.fillStyle = h.type === 'dore' ? OR : h.type === 'glacon' ? GLACE : h.type === 'piment' ? PIMENT : VIOLET; c.beginPath(); c.arc(0, 0, h.r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(0, 0, h.r * 0.7, 0, 7); c.fill(); }
        c.restore();
      });
    }
    function dessinerSabre(c, j) {
      var col = j.gel > 0 ? GLACE : j.sonne > 0 ? '#888' : j.P.couleur, tr = j.trace;
      if (tr.length > 1) {
        [[30, 0.18], [16, 0.55], [6, 1]].forEach(function (pass, pi) {
          for (var k = 1; k < tr.length; k++) {
            var a = tr[k - 1], b = tr[k], age = (F.t - b.t) / 0.16, w = pass[0] * Math.max(0.05, 1 - age);
            c.strokeStyle = pi === 2 ? '#fff' : col; c.globalAlpha = pass[1] * Math.max(0, 1 - age * 0.8);
            c.lineWidth = w; c.lineCap = 'round';
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
          }
        });
        c.globalAlpha = 1;
      }
      // Pointe / curseur
      var pulse = 1 + 0.12 * Math.sin(F.t * 8 + j.i);
      c.globalAlpha = j.bas ? 1 : 0.75;
      c.fillStyle = col; c.beginPath(); c.arc(j.x, j.y, (j.bas ? 9 : 13) * pulse, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(j.x, j.y, (j.bas ? 9 : 13) * pulse, 0, 7); c.stroke();
      if (!j.bas) { c.strokeStyle = col; c.lineWidth = 2; c.globalAlpha = 0.5; c.beginPath(); c.arc(j.x, j.y, 24 * pulse, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
      F.texte(c, j.P.nom, j.x, j.y + 34, 20, col, { contour: 'rgba(0,0,0,.7)' });
      if (j.gel > 0) { for (var k2 = 0; k2 < 6; k2++) { var a2 = k2 * 1.047 + F.t; c.fillStyle = '#e6faff'; c.beginPath(); c.moveTo(j.x + Math.cos(a2) * 18, j.y + Math.sin(a2) * 18); c.lineTo(j.x + Math.cos(a2 + 0.2) * 34, j.y + Math.sin(a2 + 0.2) * 34); c.lineTo(j.x + Math.cos(a2 - 0.2) * 34, j.y + Math.sin(a2 - 0.2) * 34); c.fill(); } }
      if (j.inverse > 0) F.texte(c, '🌀', j.x + Math.cos(F.t * 5) * 30, j.y - 30 + Math.sin(F.t * 5) * 8, 26, VIOLET, { contour: false });
      if (j.sonne > 0) for (var s = 0; s < 3; s++) { var as = F.t * 6 + s * 2.1; F.texte(c, '★', j.x + Math.cos(as) * 28, j.y - 28 + Math.sin(as) * 8, 20, OR, { contour: false }); }
    }
    function hud(c) {
      S.joueurs.forEach(function (j, i) {
        var g = i === 0, x = g ? 40 : W0 - 40, al = g ? 'left' : 'right', sg = g ? 1 : -1;
        j.affiche += (j.score - j.affiche) * 0.25; if (Math.abs(j.score - j.affiche) < 0.5) j.affiche = j.score;
        c.fillStyle = 'rgba(10,6,30,.55)'; F.rr(c, g ? 20 : W0 - 340, 16, 320, 112, 22); c.fill();
        c.strokeStyle = j.P.couleur; c.lineWidth = 3; F.rr(c, g ? 20 : W0 - 340, 16, 320, 112, 22); c.stroke();
        c.fillStyle = j.P.couleur; c.beginPath(); c.arc(x + sg * 16, 46, 12, 0, 7); c.fill();
        F.texte(c, j.P.nom + (j.P.robot ? ' 🤖' : ''), x + sg * 38, 46, 26, CREME, { align: al, contour: false });
        F.texte(c, String(Math.round(j.affiche)), x + sg * 4, 94, 54, j.score < 0 ? CORAIL : j.P.couleur, { align: al, contour: 'rgba(0,0,0,.5)' });
        var icones = (j.piment > 0 ? '🌶×2 ' : '') + (j.gel > 0 ? '❄ ' : '') + (j.inverse > 0 ? '🌀 ' : '') + (j.P.victoires ? '🏆' + j.P.victoires : '');
        F.texte(c, icones, x + sg * 150, 96, 26, CREME, { align: al, contour: false });
        if (!j.P.robot && !L.connecte(j.P) && !window.SABRES_IA) F.texte(c, '📵', x + sg * 290, 46, 24, CORAIL, { contour: false, align: al });
      });
      // Chrono circulaire
      var reste = Math.max(0, DUREE - S.t), p = reste / DUREE, urgent = S.frenesie && S.etat === 'jeu';
      var sc = urgent ? 1 + 0.12 * Math.max(0, 1 - (reste % 1) * 3) : 1;
      c.save(); c.translate(800, 70); c.scale(sc, sc);
      c.fillStyle = 'rgba(10,6,30,.6)'; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fill();
      c.strokeStyle = urgent ? CORAIL : OR; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke();
      F.texte(c, String(Math.ceil(reste)), 0, 2, 40, urgent ? CORAIL : CREME, { contour: false });
      c.restore();
      if (S.frenesie && S.etat === 'jeu') { c.globalAlpha = 0.6 + 0.4 * Math.sin(F.t * 10); F.texte(c, '🔥 FRÉNÉSIE ×2', 800, 142, 28, OR, { contour: 'rgba(0,0,0,.6)' }); c.globalAlpha = 1; }
    }
    function effets(c) {
      S.ondes = S.ondes.filter(function (o) { return F.t - o.t0 < 0.5; });
      S.ondes.forEach(function (o) {
        var p = (F.t - o.t0) / 0.5; if (p < 0) return;
        c.globalAlpha = 1 - p; c.strokeStyle = o.couleur; c.lineWidth = (o.epais ? 14 : 5) * (1 - p) + 1;
        c.beginPath(); c.arc(o.x, o.y, 10 + F.ease.out(p) * o.r, 0, 7); c.stroke();
      });
      c.globalAlpha = 1;
      S.flottants = S.flottants.filter(function (f) { return F.t - f.t0 < (f.gros === 'geant' ? 1.6 : 0.9); });
      S.flottants.forEach(function (f) {
        var duree = f.gros === 'geant' ? 1.6 : 0.9, p = (F.t - f.t0) / duree, pop = F.ease.back(Math.min(1, p * 5));
        c.save(); c.globalAlpha = 1 - Math.pow(p, 3); c.translate(f.x, f.y - p * 50); c.scale(pop, pop);
        F.texte(c, f.txt, 0, 0, f.gros === 'geant' ? 96 : f.gros ? 42 : 32, f.col, { contour: 'rgba(0,0,0,.75)' });
        c.restore();
      });
      c.globalAlpha = 1;
    }
    function surcouches(c) {
      if (S.etat === 'intro') {
        var a = Math.min(1, S.tEtat * 3);
        c.globalAlpha = a;
        c.fillStyle = 'rgba(10,6,30,.82)'; F.rr(c, 220, 200, 1160, 520, 34); c.fill();
        c.strokeStyle = OR; c.lineWidth = 4; F.rr(c, 220, 200, 1160, 520, 34); c.stroke();
        F.texte(c, '🍉 Sabres juteux', 800, 270, 64, OR, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, 'Ton téléphone est un pavé tactile : ton sabre suit ton doigt. Glisse VITE pour trancher !', 800, 345, 27, CREME, { contour: false });
        F.texte(c, 'Les fruits sont pour les deux : coupe-les avant l\'autre. Plusieurs d\'un coup = COMBO.', 800, 390, 25, 'rgba(255,246,232,.85)', { contour: false, poids: 600 });
        var lignes = [['❄', 'Glaçon : gèle le sabre de l\'autre', GLACE], ['🌀', 'Tourbillon : inverse ses commandes', VIOLET], ['🌶', 'Piment : tes points comptent double', PIMENT], ['⭐', 'Fruit doré : frappe-le encore et encore', OR], ['💣', 'Bombe : −10 points et sabre sonné !', CORAIL]];
        lignes.forEach(function (l, k) {
          var col = k < 3 ? 0 : 1, row = k < 3 ? k : k - 3, x = col ? 860 : 300, y = 460 + row * 56;
          F.texte(c, l[0], x, y, 34, l[2], { contour: false }); F.texte(c, l[1], x + 36, y, 25, l[2], { contour: false, align: 'left', poids: 600 });
        });
        F.texte(c, 'Meilleur score en ' + DUREE + ' secondes. Les 10 dernières : frénésie, points ×2 !', 800, 680, 24, OR, { contour: false });
        c.globalAlpha = 1;
      }
      if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7), p = (S.tEtat % 0.7) / 0.7;
        if (n > 0) {
          c.save(); c.translate(800, 460); var sc = 1.6 - 0.6 * F.ease.out(p); c.scale(sc, sc); c.globalAlpha = 1 - p * 0.6;
          F.texte(c, String(n), 0, 0, 170, CREME, { contour: 'rgba(0,0,0,.6)' }); c.restore();
        }
      }
      if (S.etat === 'jeu' && S.go && F.t - S.go < 0.7) {
        var q = (F.t - S.go) / 0.7;
        c.save(); c.globalAlpha = 1 - q; c.translate(800, 460); c.scale(1 + q, 1 + q);
        F.texte(c, 'TRANCHEZ !', 0, 0, 130, OR, { contour: 'rgba(0,0,0,.6)' }); c.restore();
      }
      if (S.etat === 'jeu' && !tousConnectes()) {
        c.fillStyle = 'rgba(7,5,26,.7)'; c.fillRect(0, 0, W0, H0);
        F.texte(c, '⏸ Pause : un téléphone s\'est déconnecté', 800, 450, 44, CREME, { contour: false });
      }
      if (S.etat === 'temps') {
        c.save(); c.globalAlpha = Math.min(1, S.tEtat * 3); c.translate(800, 460); var e = F.ease.back(Math.min(1, S.tEtat * 2.5)); c.scale(e, e);
        F.texte(c, 'TEMPS !', 0, 0, 140, CREME, { contour: 'rgba(0,0,0,.7)' }); c.restore();
      }
      if (S.etat === 'resultats') resultats(c);
    }
    function resultats(c) {
      var t = Math.min(1, S.tEtat / 0.4), p = Math.min(1, S.tEtat / 1.6), g = S.resultat.g;
      c.fillStyle = 'rgba(7,5,26,' + 0.6 * t + ')'; c.fillRect(0, 0, W0, H0);
      c.save(); c.translate(800, 470); var e = F.ease.back(t); c.scale(e, e);
      c.fillStyle = 'rgba(16,10,40,.95)'; F.rr(c, -620, -300, 1240, 600, 34); c.fill();
      c.strokeStyle = g ? g.P.couleur : CREME; c.lineWidth = 5; F.rr(c, -620, -300, 1240, 600, 34); c.stroke();
      var titre = S.tEtat < 1.6 ? '…' : g ? '🏆 ' + g.P.nom + ' gagne !' : '🤝 Égalité parfaite !';
      F.texte(c, titre, 0, -238, 62, g && S.tEtat >= 1.6 ? g.P.couleur : CREME, { contour: 'rgba(0,0,0,.6)' });
      S.joueurs.forEach(function (j, i) {
        var x = i === 0 ? -300 : 300, gagne = g === j && S.tEtat >= 1.6;
        if (gagne) { c.fillStyle = j.P.couleur; c.globalAlpha = 0.14; F.rr(c, x - 270, -170, 540, 420, 26); c.fill(); c.globalAlpha = 1; }
        F.texte(c, (gagne ? '👑 ' : '') + j.P.nom, x, -130, 40, j.P.couleur, { contour: false });
        F.texte(c, String(Math.round(j.score * F.ease.out(p))), x, -40, 110, gagne ? OR : CREME, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, 'points', x, 30, 24, 'rgba(255,246,232,.7)', { contour: false, poids: 600 });
        var st = j.stats;
        [['🍎 Fruits tranchés', st.fruits], ['⚡ Meilleur combo', st.combo ? '×' + st.combo : '—'], ['✨ Spéciaux', st.speciaux], ['💣 Bombes touchées', st.bombes]].forEach(function (l, k) {
          F.texte(c, l[0], x - 200, 88 + k * 40, 24, CREME, { contour: false, align: 'left', poids: 600 });
          F.texte(c, String(l[1]), x + 200, 88 + k * 40, 26, OR, { contour: false, align: 'right' });
        });
      });
      F.texte(c, 'Victoires ' + L.joueurs[0].victoires + ' – ' + L.joueurs[1].victoires + '   ·   Revanche ou menu sur le téléphone', 0, 272, 24, 'rgba(255,246,232,.75)', { contour: false, poids: 600 });
      c.restore();
      if (g && S.tEtat >= 1.6 && Math.random() < 0.35) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([g.P.couleur, OR, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(0.05, dt) * F.V;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majEtat(dt);
      var enJeu = S.etat !== 'jeu' || tousConnectes();
      if (enJeu) majObjets(dt);
      S.joueurs.forEach(function (j) { majSabre(j, enJeu ? dt : 0); });
      if (S.etat === 'jeu' || S.etat === 'temps') majTelephones();
      if (!fondCache) preparerFond();
      // Les taches de jus s'effacent doucement
      tFondu += dt;
      if (tFondu > 0.25) { tFondu = 0; tc.globalCompositeOperation = 'destination-out'; tc.fillStyle = 'rgba(0,0,0,.07)'; tc.fillRect(0, 0, W0, H0); tc.globalCompositeOperation = 'source-over'; }
      var s = Math.min(W / W0, H / H0);
      c.fillStyle = NUIT; c.fillRect(0, 0, W, H);
      c.save();
      c.translate((W - W0 * s) / 2, (H - H0 * s) / 2); c.scale(s, s);
      c.beginPath(); c.rect(0, 0, W0, H0); c.clip();
      S.secousse = Math.max(0, S.secousse - dt);
      if (S.secousse > 0) { var a = S.secousse * 30; c.translate(F.alea(-a, a), F.alea(-a, a)); }
      c.drawImage(fondCache, 0, 0);
      c.drawImage(taches, 0, 0);
      dessinerObjets(c);
      S.particules.dessiner(c);
      S.joueurs.forEach(function (j) { dessinerSabre(c, j); });
      effets(c);
      hud(c);
      surcouches(c);
      if (S.flash > 0) { c.globalAlpha = Math.min(1, S.flash / 0.22) * 0.55; c.fillStyle = S.flashCouleur; c.fillRect(-50, -50, W0 + 100, H0 + 100); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
      c.restore();
    }

    nouvellePartie();
    window.SABRES_ETAT = function () {
      return { e: S.etat, t: S.t, objets: S.objets.length, scores: S.joueurs.map(function (j) { return j.score; }), stats: S.joueurs.map(function (j) { return j.stats; }), v: L.joueurs.map(function (P) { return P.victoires; }) };
    };

    function joueurDe(jj) { var P = L.PDe(jj); return P ? S.joueurs[L.joueurs.indexOf(P)] : null; }
    return {
      image: image,
      message: function (jj, m) {
        if (L.recevoir(jj, m)) return;
        var j = joueurDe(jj);
        if (!j || j.P.robot) return;
        if (m.t === 'glisse') {
          var dx = +m.dx || 0, dy = +m.dy || 0;
          if (!isFinite(dx) || !isFinite(dy)) return;
          dx = F.borne(dx, -1, 1); dy = F.borne(dy, -1, 1);
          // Comme un pavé tactile d'ordinateur : plus on glisse vite, plus le sabre va loin.
          var gain = 1.5 + Math.min(1.2, Math.hypot(dx, dy) * 9);
          if (j.sonne > 0) gain *= 0.5;
          deplacer(j, dx * W0 * gain, dy * W0 * gain);
        } else if (m.t === 'doigt') {
          j.bas = !!m.bas;
          if (!j.bas) { finirCombo(j); }
          j.precedent = { x: j.x, y: j.y }; if (j.bas) j.chemin = [];
        }
      },
      arrivee: function (jj) {
        var P = L.PDe(jj);
        if (P) { var j = joueurDe(jj); if (j) j.etatEnvoye = null; if (S.etat === 'resultats') { if (P.ui) L.ui(P, P.ui); } else majTelephones(true); }
        else L.arrivee(jj, { emoji: '🍿', titre: 'Duel en cours', texte: 'Regarde la télé ! Seuls deux sabres s\'affrontent.', fond: 'linear-gradient(180deg,#2a1450,#0d0b24)' });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); delete window.SABRES_ETAT; }
    };
  }

  Console.ajouterJeu({
    id: 'sabres', nom: 'Sabres juteux', emoji: '🍉', fond: 'linear-gradient(135deg,#ff3b4e,#4a1f8f)',
    description: 'Duel de tranche-fruits : ton téléphone devient un pavé tactile, glisse vite pour trancher avant l\'autre. Glaçon, tourbillon, piment, fruit doré… et gare aux bombes ! Meilleur score en 60 s.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
