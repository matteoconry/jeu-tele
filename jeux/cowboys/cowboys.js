/*
 * Duel de cow-boys — 1 contre 1 (ou seul contre le robot).
 * La télé montre deux cow-boys face à face au coucher du soleil. Le téléphone n'est qu'un énorme bouton TIRER
 * (mode manette : le message part dès que le doigt touche l'écran).
 * Chaque manche change de règle : duel classique, faux signaux, la lanterne verte, nuit d'orage, les bouteilles.
 * Tirer avant le signal = manche perdue. Premier à 5 manches.
 * Hooks de test : window.COWBOY_IA = true (robot en joueur 2) ou 2 (deux robots) ;
 *                 window.COWBOY_POINTS = n ; window.COWBOY_MODE = 'classique'|'faux'|'lampe'|'nuit'|'rafale'.
 */
(function (F) {
  'use strict';
  var NUIT = '#1a0f24', CREME = '#fff4e0', OR = '#ffc857', ROUGE = '#ff3b30', MENTHE = '#3ec1a6', CORAIL = '#ff6f61';
  var FOND_TEL = 'linear-gradient(180deg,#5a2a3a,#1a0f24)';
  var SOL = 770, XG = 380, XD = 1220;
  var ROBOT = { nom: 'Robot', couleur: '#9aa4c7' };
  var MODES = {
    classique: { nom: 'Duel classique', regle: 'Tirez dès que « FEU ! » apparaît', emoji: '🤠' },
    faux: { nom: 'Faux signaux', regle: 'Seul « FEU ! » compte. Pas FOU, pas JEU…', emoji: '🙃' },
    lampe: { nom: 'La lanterne', regle: 'Tirez quand la lanterne devient VERTE', emoji: '🏮' },
    nuit: { nom: 'Nuit d\'orage', regle: 'Les éclairs ne comptent pas : attendez « FEU ! »', emoji: '⛈️' },
    rafale: { nom: 'Les bouteilles', regle: '5 bouteilles : la première touchée est à vous. Tir dans le vide = arme enrayée', emoji: '🍾' }
  };
  var LEURRES = ['FOU !', 'JEU !', 'PEU !', 'FEUILLE', 'BLEU !', 'FÉE !', 'FEUTRE', 'FÊTE !', 'FEU…TRE', 'DEUX !', 'NEUF !'];
  var COULEURS_LAMPE = ['#ff3b30', '#ff9f1c', '#3a86ff', '#c77dff', '#ffd60a', '#ff70a6', '#ffffff'];

  function creer(api) {
    F.viderAnims();
    var sonOn = function () { return api.params().son !== false; };
    F.sonActif = sonOn;
    var L = F.creerLien(api);
    var POINTS = window.COWBOY_POINTS || 5;
    var S = {
      etat: 'intro', t0: 0, manche: 0, mode: 'classique', sac: [], particules: new F.Particules(),
      secousse: 0, flash: null, banniere: null, signalT: 0, signalPerf: 0, finAttente: 0, leurres: [], leurre: null,
      lampe: '#ff3b30', robotTir: [null, null], dernierTir: [0, 0], cow: [], gagnant: -1, chrono: null,
      battement: 0, virevoltant: null, raf: null, eclair: 0, gel: 0
    };
    var fondCache = null;
    if (window.COWBOY_DEBUG) window.COWBOY_S = S;

    L.stats = function (P) { var i = L.joueurs.indexOf(P); return { texte: '🤠 ' + P.score + ' – ' + L.joueurs[1 - i].score + ' · premier à ' + POINTS }; };

    // ---------- Joueurs ----------
    L.initialiser({ score: 0, meilleur: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, score: 0, meilleur: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    if (L.joueurs[0].couleur === L.joueurs[1].couleur) L.joueurs[1].couleur = L.joueurs[1].couleur === MENTHE ? CORAIL : MENTHE;
    if (window.COWBOY_IA) { L.joueurs[1].robot = true; if (window.COWBOY_IA === 2) L.joueurs[0].robot = true; }
    function J(i) { return L.joueurs[i]; }
    function cowNeuf() { return { bras: 0, tirT: -9, chute: 0, chuteT0: -1, chapeau: null, saut: 0, enraye: 0, hop: -9 }; }

    // ---------- Sons ----------
    var audio = null, sortie = null, bruitBuf = null;
    function ac() {
      if (!sonOn()) return null;
      try {
        if (!audio) {
          audio = new (window.AudioContext || window.webkitAudioContext)();
          sortie = audio.createGain(); sortie.gain.value = 0.85; sortie.connect(audio.destination);
        }
        if (audio.state === 'suspended') audio.resume();
        return audio;
      } catch (e) { return null; }
    }
    function bip(f, duree, type, vol, f2, debut) {
      var a = ac(); if (!a) return;
      var t0 = a.currentTime + (debut || 0), o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + duree);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      o.connect(g); g.connect(sortie); o.start(t0); o.stop(t0 + duree + 0.03);
    }
    function souffle(duree, vol, freq, q, debut, type) {
      var a = ac(); if (!a) return;
      if (!bruitBuf) {
        bruitBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
        var d = bruitBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      var t0 = a.currentTime + (debut || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = bruitBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      s.connect(f); f.connect(g); g.connect(sortie); s.start(t0, Math.random()); s.stop(t0 + duree + 0.02);
    }
    function cloche(f, vol, debut) {
      [1, 2.76, 5.4, 8.93].forEach(function (k, i) { bip(f * k, 1.4 / (i + 1), 'sine', vol / (i + 1), null, debut); });
    }
    var sons = {
      coeur: function () { bip(58, 0.14, 'sine', 0.55, 40); bip(52, 0.12, 'sine', 0.4, 38, 0.17); },
      vent: function () { souffle(2.2, 0.1, 500, 0.7, 0, 'lowpass'); },
      signal: function () { cloche(880, 0.35); souffle(0.15, 0.2, 3000, 0.8); },
      leurre: function () { cloche(620, 0.18); },
      lampe: function (vert) { if (vert) { bip(1320, 0.3, 'square', 0.1); bip(1760, 0.4, 'square', 0.08, null, 0.08); } else bip(220 + Math.random() * 200, 0.08, 'triangle', 0.12); },
      tonnerre: function () { souffle(1.6, 0.6, 140, 0.5, 0.05, 'lowpass'); bip(45, 1, 'sine', 0.4, 28, 0.05); },
      bang: function (fort) {
        souffle(0.35, fort ? 0.9 : 0.6, 1600, 0.4); souffle(0.6, 0.5, 300, 0.6, 0.01, 'lowpass');
        bip(140, 0.35, 'sine', 0.7, 35); if (fort) souffle(1.2, 0.15, 2200, 2, 0.12);
      },
      ricochet: function () { bip(2600, 0.35, 'sine', 0.1, 700, 0.05); },
      verre: function () { for (var k = 0; k < 6; k++) bip(2500 + Math.random() * 3000, 0.12, 'triangle', 0.06, null, k * 0.025); },
      clic: function () { bip(1800, 0.03, 'square', 0.12); bip(900, 0.03, 'square', 0.08, null, 0.05); },
      tropTot: function () { sons.bang(false); [0, 1, 2, 3].forEach(function (k) { bip(330 - k * 30, k === 3 ? 0.6 : 0.22, 'sawtooth', 0.07, k === 3 ? 180 : null, 0.35 + k * 0.24); }); },
      victoire: function () {
        [[0, .14], [4, .14], [7, .14], [12, .3], [7, .14], [12, .6]].reduce(function (t, x) {
          bip(523 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'square', 0.07, null, t); bip(262 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'triangle', 0.1, null, t); return t + x[1];
        }, 0);
      },
      manche: function () { bip(392, 0.12, 'square', 0.06); bip(523, 0.2, 'square', 0.06, null, 0.12); }
    };

    // ---------- Téléphones ----------
    function vibre(P, ms) { if (P && !P.robot) { var j = L.jDe(P); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); } }
    function majTelephones() {
      L.joueurs.forEach(function (P, i) {
        if (P.robot) return;
        var Q = J(1 - i);
        if (S.etat === 'fin') {
          var gagne = S.gagnant === i;
          L.demander(P, {
            emoji: gagne ? '🏆' : '⚰️', titre: gagne ? 'Plus rapide de l\'Ouest !' : Q.nom + ' gagne…',
            texte: P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom + (P.meilleur ? ' · ton record : ' + ms(P.meilleur) : ''), fond: FOND_TEL,
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: MENTHE }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        var m = MODES[S.mode];
        L.ui(P, {
          texte: m.emoji + ' ' + m.nom + ' — ' + m.regle, mode: 'manette', disposition: 'geant', fond: FOND_TEL,
          boutons: [{ id: 'tir', label: '💥 TIRER', couleur: P.couleur }]
        });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }
    function ms(v) { return (v / 1000).toFixed(3).replace('.', ',') + ' s'; }

    // ---------- Déroulement ----------
    function nouvellePartie() {
      L.joueurs.forEach(function (P) { P.score = 0; P.meilleur = 0; });
      S.manche = 0; S.sac = []; S.gagnant = -1; S.particules = new F.Particules(); S.banniere = null;
      mancheSuivante();
    }
    function piocherMode() {
      if (window.COWBOY_MODE && MODES[window.COWBOY_MODE]) return window.COWBOY_MODE;
      if (S.manche === 1) return 'classique';
      if (!S.sac.length) {
        S.sac = F.melanger(['faux', 'lampe', 'nuit', 'rafale', 'classique']);
        if (S.sac[S.sac.length - 1] === S.mode) S.sac.unshift(S.sac.pop());
      }
      return S.sac.pop();
    }
    function mancheSuivante(rejouer) {
      if (!rejouer) { S.manche++; S.mode = piocherMode(); }
      S.cow = [cowNeuf(), cowNeuf()];
      S.etat = 'intro'; S.t0 = F.t; S.leurre = null; S.chrono = null; S.raf = null; S.eclair = 0;
      S.robotTir = [null, null]; S.lampe = '#ff3b30'; S.flash = null;
      sons.manche();
      majTelephones();
    }
    function debutAttente() {
      S.etat = 'attente'; S.t0 = F.t; S.battement = F.t + 0.4;
      if (S.mode === 'rafale') { S.etat = 'rafale'; S.raf = { restantes: 5, compte: [0, 0], b: null, prochaine: F.t + F.alea(1.2, 2.4), tirs: [] }; return; }
      var court = S.mode === 'classique';
      S.finAttente = F.t + (court ? F.alea(1.6, 5) : F.alea(3.5, 7.5));
      S.leurres = [];
      if (!court) {
        var t = F.t + F.alea(0.8, 1.6);
        while (t < S.finAttente - 0.6) { S.leurres.push(t); t += F.alea(0.6, 1.5); }
      }
      if (Math.random() < 0.6) S.virevoltant = { t0: F.t, sens: Math.random() < 0.5 ? 1 : -1, v: F.alea(260, 420) };
      if (Math.random() < 0.5) sons.vent();
    }
    function declencherLeurre() {
      if (S.mode === 'faux') { S.leurre = { texte: F.choisir(LEURRES), t0: F.t }; sons.leurre(); }
      else if (S.mode === 'lampe') { var c; do { c = F.choisir(COULEURS_LAMPE); } while (c === S.lampe); S.lampe = c; S.leurre = { t0: F.t }; sons.lampe(false); }
      else if (S.mode === 'nuit') { S.eclair = 1; S.leurre = { t0: F.t }; sons.tonnerre(); S.secousse = 8; }
      // Le robot se fait parfois avoir
      L.joueurs.forEach(function (P, i) { if (P.robot && Math.random() < 0.07) S.robotTir[i] = F.t + F.alea(0.18, 0.3); });
    }
    function signal() {
      S.etat = 'signal'; S.signalT = F.t; S.signalPerf = performance.now(); S.leurre = null;
      if (S.mode === 'lampe') { S.lampe = '#2bd96b'; sons.lampe(true); S.flash = { t0: F.t, couleur: '#2bd96b', duree: 0.15 }; }
      else { sons.signal(); S.flash = { t0: F.t, couleur: '#fff', duree: 0.18 }; }
      S.secousse = 6;
      L.joueurs.forEach(function (P, i) { if (P.robot) S.robotTir[i] = F.t + F.alea(0.24, 0.45); });
    }

    function tirer(i, perf) {
      if (perf - S.dernierTir[i] < 120) return;
      S.dernierTir[i] = perf;
      var C = S.cow[i];
      if (S.etat === 'attente') return tropTot(i);
      if (S.etat === 'signal') return touche(i, perf - S.signalPerf);
      if (S.etat === 'rafale') return tirRafale(i, perf);
      if (S.etat === 'resultat' && S.chrono && S.chrono.gagnant === 1 - i && S.chrono.ecart === undefined && F.t - S.t0 < 1.2) {
        // Le perdant a tiré quand même : on montre l'écart, sa balle part dans le ciel.
        S.chrono.ecart = perf - S.chrono.perf; C.bras = 1; C.tirT = F.t; sons.ricochet();
      }
    }
    function tropTot(i) {
      var C = S.cow[i], P = J(i), Q = J(1 - i);
      C.bras = 0.35; C.tirT = F.t; C.hop = F.t;
      var x = i === 0 ? XG + 60 : XD - 60;
      S.particules.gerbe(x, SOL, 26, { couleurs: ['#c98a4b', '#8a5a33', '#e0b07a'], vmin: 80, vmax: 380, haut: 260, g: 900, vie: 1, tmin: 4, tmax: 10 });
      sons.tropTot(); S.secousse = 14;
      vibre(P, 300);
      Q.score++;
      var fini = Q.score >= POINTS;
      S.banniere = { texte: 'TROP TÔT !', sous: P.nom + ' a dégainé avant le signal · point pour ' + Q.nom, couleur: P.couleur, t0: F.t, duree: 2.4 };
      finManche(1 - i, fini, 2.6);
    }
    function touche(i, delai) {
      var C = S.cow[i], D = S.cow[1 - i], P = J(i), Q = J(1 - i);
      C.bras = 1; C.tirT = F.t; S.gel = 0.12;
      D.chuteT0 = F.t + 0.06;
      var dir = i === 0 ? 1 : -1, xh = i === 0 ? XD : XG;
      D.chapeau = { x: xh, y: SOL - 300, vx: dir * F.alea(250, 420), vy: -F.alea(700, 900), rot: 0, vr: dir * F.alea(8, 14) };
      S.particules.gerbe(xh, SOL - 200, 24, { couleurs: [Q.couleur, CREME, OR], vmin: 150, vmax: 600, haut: 120, g: 900, vie: 0.9, tmin: 3, tmax: 8 });
      sons.bang(true); S.secousse = 30; S.flash = { t0: F.t, couleur: OR, duree: 0.3 };
      vibre(P, [40, 30, 60]); vibre(Q, 500);
      P.score++;
      if (!P.meilleur || delai < P.meilleur) P.meilleur = delai;
      S.chrono = { gagnant: i, delai: delai, perf: performance.now(), t0: F.t };
      var fini = P.score >= POINTS;
      S.banniere = null;
      finManche(i, fini, 2.8);
    }
    function finManche(g, fini, duree) {
      S.etat = 'resultat'; S.t0 = F.t; S.robotTir = [null, null];
      majTelephones(); // le score en haut du téléphone change
      if (fini) {
        S.gagnant = g;
        setTimeout(function () { if (L.arrete) return; S.etat = 'fin'; S.t0 = F.t; sons.victoire(); majTelephones(); }, duree * 1000);
      } else setTimeout(function () { if (!L.arrete && S.etat === 'resultat') mancheSuivante(); }, duree * 1000);
    }

    // ---------- Manche des bouteilles ----------
    function tirRafale(i, perf) {
      var R = S.raf, C = S.cow[i], P = J(i);
      if (C.enraye > F.t) { sons.clic(); return; }
      C.bras = 1; C.tirT = F.t;
      if (R.b && !R.b.casse) {
        R.compte[i]++; R.b.casse = true;
        var d = perf - R.b.perf;
        if (!P.meilleur || d < P.meilleur) P.meilleur = d;
        R.tirs.push({ i: i, t0: F.t, x: R.b.x, texte: ms(d) });
        sons.bang(false); setTimeout(sons.verre, 40);
        S.particules.gerbe(R.b.x, R.b.y, 34, { couleurs: ['#7bd88f', '#c7ffd8', '#3e8e5a', CREME], vmin: 200, vmax: 700, haut: 300, g: 1300, vie: 1, tmin: 3, tmax: 9, forme: 'confetti' });
        S.secousse = 12; vibre(P, 40);
        R.b = null; R.prochaine = F.t + F.alea(0.7, 2.2);
      } else {
        C.enraye = F.t + 1.2; sons.bang(false); sons.ricochet(); vibre(P, 200);
        R.tirs.push({ i: i, t0: F.t, x: i === 0 ? XG + 200 : XD - 200, texte: 'enrayé !', rate: true });
      }
    }
    function majRafale() {
      var R = S.raf;
      if (!R.b && R.restantes > 0 && F.t >= R.prochaine) {
        R.restantes--;
        R.b = { x: F.alea(600, 1000), y: 618, t0: F.t, perf: performance.now() };
        bip(1046, 0.06, 'square', 0.06);
        L.joueurs.forEach(function (P, i) { if (P.robot) S.robotTir[i] = F.t + F.alea(0.26, 0.5); });
      }
      if (R.b && F.t - R.b.t0 > 1.8) { R.b = null; R.prochaine = F.t + F.alea(0.6, 1.6); }
      if (!R.b && R.restantes === 0 && F.t > R.prochaine - 0.2) {
        var a = R.compte[0], b = R.compte[1];
        if (a === b) {
          S.banniere = { texte: 'ÉGALITÉ', sous: a + ' bouteilles chacun · on rejoue !', couleur: OR, t0: F.t, duree: 2 };
          S.etat = 'resultat'; S.t0 = F.t;
          setTimeout(function () { if (!L.arrete) mancheSuivante(true); }, 2200);
          return;
        }
        var g = a > b ? 0 : 1, P = J(g);
        P.score++;
        S.banniere = { texte: P.nom + ' !', sous: Math.max(a, b) + ' bouteilles à ' + Math.min(a, b), couleur: P.couleur, t0: F.t, duree: 2.2 };
        sons.victoire(); vibre(P, [40, 30, 60]);
        finManche(g, P.score >= POINTS, 2.4);
      }
    }

    // ---------- Logique par image ----------
    function maj(dt) {
      // Robots
      S.robotTir.forEach(function (t, i) {
        if (t === null || F.t < t) return;
        S.robotTir[i] = null;
        if (S.etat === 'rafale' && !(S.raf.b && !S.raf.b.casse)) return;
        tirer(i, performance.now());
      });
      if (S.etat === 'intro' && F.t - S.t0 > 2.6) debutAttente();
      if (S.etat === 'attente' || S.etat === 'rafale') {
        if (F.t >= S.battement) { sons.coeur(); S.battement = F.t + Math.max(0.45, 0.95 - (F.t - S.t0) * 0.08); }
      }
      if (S.etat === 'attente') {
        while (S.leurres.length && F.t >= S.leurres[0]) { S.leurres.shift(); declencherLeurre(); }
        if (F.t >= S.finAttente) signal();
      } else if (S.etat === 'signal' && F.t - S.signalT > 3) {
        S.banniere = { texte: 'Personne ?!', sous: 'On rejoue la manche', couleur: OR, t0: F.t, duree: 1.6 };
        S.etat = 'resultat'; S.t0 = F.t;
        setTimeout(function () { if (!L.arrete) mancheSuivante(true); }, 1800);
      } else if (S.etat === 'rafale') majRafale();
      // Cow-boys
      S.cow.forEach(function (C) {
        if (C.chuteT0 > 0 && F.t >= C.chuteT0) C.chute = Math.min(1, (F.t - C.chuteT0) / 0.55);
        if (F.t - C.tirT > 0.9 && S.etat !== 'resultat' && S.etat !== 'fin') C.bras = Math.max(0, C.bras - dt * 2);
        var h = C.chapeau;
        if (h) { h.vy += 2000 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; if (h.y > SOL - 12) { h.y = SOL - 12; h.vy *= -0.3; h.vx *= 0.6; h.vr *= 0.5; } }
      });
      if (S.eclair > 0) S.eclair = Math.max(0, S.eclair - dt * 3.5);
    }

    // ---------- Dessin ----------
    function dessinerFond(c) {
      var g = c.createLinearGradient(0, 0, 0, SOL);
      g.addColorStop(0, '#2a1846'); g.addColorStop(0.45, '#8c2f5a'); g.addColorStop(0.75, '#ff7b54'); g.addColorStop(1, '#ffc46b');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Soleil
      var s = c.createRadialGradient(800, SOL - 120, 20, 800, SOL - 120, 420);
      s.addColorStop(0, 'rgba(255,240,180,.9)'); s.addColorStop(0.25, 'rgba(255,200,120,.5)'); s.addColorStop(1, 'rgba(255,150,90,0)');
      c.fillStyle = s; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = '#ffe6a0'; c.beginPath(); c.arc(800, SOL - 120, 120, 0, 7); c.fill();
      // Mesas
      c.fillStyle = '#6b2c47';
      c.beginPath(); c.moveTo(0, SOL - 140); c.lineTo(90, SOL - 150); c.lineTo(130, SOL - 260); c.lineTo(360, SOL - 265); c.lineTo(400, SOL - 150);
      c.lineTo(560, SOL - 140); c.lineTo(600, SOL - 190); c.lineTo(700, SOL - 192); c.lineTo(730, SOL - 120);
      c.lineTo(1000, SOL - 110); c.lineTo(1040, SOL - 230); c.lineTo(1120, SOL - 300); c.lineTo(1330, SOL - 300); c.lineTo(1370, SOL - 220); c.lineTo(1420, SOL - 150); c.lineTo(1600, SOL - 160);
      c.lineTo(1600, SOL); c.lineTo(0, SOL); c.closePath(); c.fill();
      c.fillStyle = '#4a1f36';
      c.beginPath(); c.moveTo(0, SOL - 60); for (var x = 0; x <= 1600; x += 80) c.lineTo(x, SOL - 60 - 18 * Math.sin(x * 0.011) - 10 * Math.sin(x * 0.037)); c.lineTo(1600, SOL); c.lineTo(0, SOL); c.fill();
      // Sol
      var gs = c.createLinearGradient(0, SOL, 0, 900);
      gs.addColorStop(0, '#d8894b'); gs.addColorStop(1, '#7a3b26');
      c.fillStyle = gs; c.fillRect(0, SOL, 1600, 900 - SOL);
      c.fillStyle = 'rgba(80,30,20,.25)';
      for (var k = 0; k < 60; k++) { c.beginPath(); c.ellipse((k * 337) % 1600, SOL + 15 + (k * 53) % 120, 14 + (k % 5) * 6, 3, 0, 0, 7); c.fill(); }
      // Cactus
      [[120, 1.1], [1490, 0.9], [560, 0.6], [1060, 0.55]].forEach(function (q) { cactus(c, q[0], SOL + (q[1] > 0.8 ? 10 : -4), q[1]); });
    }
    function cactus(c, x, y, s) {
      c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#2f4a2a';
      F.rr(c, -18, -200, 36, 200, 18); c.fill();
      F.rr(c, -70, -140, 26, 70, 13); c.fill(); F.rr(c, -70, -82, 60, 24, 12); c.fill();
      F.rr(c, 44, -170, 26, 80, 13); c.fill(); F.rr(c, 10, -104, 60, 24, 12); c.fill();
      c.restore();
    }

    function cowboy(c, i) {
      var C = S.cow[i], P = J(i), dir = i === 0 ? 1 : -1, x = i === 0 ? XG : XD;
      var hop = F.t - C.hop < 0.5 ? Math.sin((F.t - C.hop) / 0.5 * Math.PI) * 50 : 0;
      var rec = F.t - C.tirT < 0.15 ? (1 - (F.t - C.tirT) / 0.15) * 12 : 0;
      c.save(); c.translate(x - dir * rec, SOL - hop); c.scale(dir, 1);
      // Ombre
      c.fillStyle = 'rgba(40,10,20,.35)'; c.beginPath(); c.ellipse(-30 * C.chute, 4, 70 + 70 * C.chute, 12, 0, 0, 7); c.fill();
      // Chute en arrière
      if (C.chute > 0) { var e = F.ease.rebond(C.chute); c.translate(-10, 0); c.rotate(-e * 1.45); c.translate(10, 0); }
      var peau = '#e8a878', jean = '#2d3a5c', fonce = '#24151e', col = P.couleur;
      var respire = Math.sin(F.t * 2.2 + i) * 2;
      // Jambes
      c.fillStyle = jean;
      c.beginPath(); c.moveTo(-26, -120); c.lineTo(-38, -6); c.lineTo(-14, -6); c.lineTo(-4, -110); c.fill();
      c.beginPath(); c.moveTo(4, -110); c.lineTo(18, -6); c.lineTo(42, -6); c.lineTo(26, -120); c.fill();
      c.fillStyle = fonce; F.rr(c, -44, -12, 36, 14, 6); c.fill(); F.rr(c, 12, -12, 40, 14, 6); c.fill();
      // Corps
      c.save(); c.translate(0, respire);
      c.fillStyle = '#f1e3c8'; F.rr(c, -34, -232, 68, 120, 18); c.fill();
      c.fillStyle = F.assombrir(col, 0.25); F.rr(c, -36, -230, 26, 116, 12); c.fill(); F.rr(c, 10, -230, 26, 116, 12); c.fill();
      c.fillStyle = fonce; c.fillRect(-36, -126, 72, 14);
      c.fillStyle = OR; c.fillRect(-8, -126, 16, 14);
      // Étui
      c.fillStyle = '#6a3b22'; F.rr(c, 22, -122, 20, 50, 6); c.fill();
      // Bras arrière
      c.strokeStyle = F.assombrir(col, 0.4); c.lineWidth = 20; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-26, -216); c.lineTo(-38, -150); c.stroke();
      // Tête
      c.fillStyle = peau; F.rr(c, -10, -252, 20, 24, 6); c.fill();
      c.beginPath(); c.arc(4, -276, 30, 0, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.moveTo(-22, -252); c.lineTo(26, -252); c.lineTo(8, -222); c.fill();
      c.fillStyle = fonce; c.beginPath(); c.arc(18, -280, 4, 0, 7); c.fill();
      c.fillRect(8, -292, 18, 4);
      c.fillStyle = '#5b3420'; F.rr(c, 6, -262, 26, 6, 3); c.fill(); // moustache
      // Chapeau (s'il est encore sur la tête)
      if (!C.chapeau) chapeau(c, 2, -300, col, 0);
      // Bras armé
      var levee = F.ease.out(Math.min(1, C.bras));
      var ang = F.lerp(1.35, -0.05, levee) + (S.etat === 'attente' ? Math.sin(F.t * 31) * 0.02 : 0);
      c.save(); c.translate(24, -214); c.rotate(ang);
      c.strokeStyle = F.assombrir(col, 0.15); c.lineWidth = 20; c.beginPath(); c.moveTo(0, 0); c.lineTo(70, 0); c.stroke();
      c.fillStyle = peau; c.beginPath(); c.arc(76, 0, 11, 0, 7); c.fill();
      c.fillStyle = '#3a3a44'; F.rr(c, 74, -14, 56, 12, 3); c.fill(); F.rr(c, 76, -6, 14, 22, 4); c.fill();
      c.fillStyle = '#6a3b22'; F.rr(c, 70, -4, 14, 24, 4); c.fill();
      if (F.t - C.tirT < 0.09) {
        c.fillStyle = '#fff6c0'; c.beginPath(); c.moveTo(130, -8); c.lineTo(200, -30); c.lineTo(180, -8); c.lineTo(215, 8); c.lineTo(130, 0); c.fill();
        c.fillStyle = 'rgba(255,200,80,.6)'; c.beginPath(); c.arc(140, -6, 34, 0, 7); c.fill();
      } else if (F.t - C.tirT < 1) {
        var k = (F.t - C.tirT); c.fillStyle = 'rgba(230,230,230,' + (0.5 * (1 - k)) + ')';
        c.beginPath(); c.arc(140 + k * 30, -14 - k * 60, 10 + k * 26, 0, 7); c.fill();
      }
      c.restore();
      c.restore();
      c.restore();
      // Chapeau envolé (repère du monde)
      if (C.chapeau) { var h = C.chapeau; c.save(); c.translate(h.x, h.y); c.rotate(h.rot); chapeau(c, 0, 0, col, 0); c.restore(); }
      // Arme enrayée
      if (C.enraye > F.t) F.texte(c, '🔧 enrayé', x, SOL - 380, 34, CREME, { contour: 'rgba(0,0,0,.6)' });
    }
    function chapeau(c, x, y, col, rot) {
      c.save(); c.translate(x, y); c.rotate(rot);
      c.fillStyle = F.assombrir(col, 0.2); c.beginPath(); c.ellipse(0, 0, 62, 12, 0, 0, 7); c.fill();
      c.fillStyle = col; F.rr(c, -32, -44, 64, 46, 16); c.fill();
      c.fillStyle = F.assombrir(col, 0.45); c.fillRect(-32, -12, 64, 9);
      c.fillStyle = 'rgba(255,255,255,.25)'; F.rr(c, -24, -40, 14, 26, 7); c.fill();
      c.restore();
    }

    function virevoltant(c) {
      var v = S.virevoltant; if (!v) return;
      var t = F.t - v.t0, x = v.sens > 0 ? -80 + t * v.v : 1680 - t * v.v;
      if (x < -120 || x > 1720) { S.virevoltant = null; return; }
      var y = SOL - 30 - Math.abs(Math.sin(t * 4)) * 50;
      c.save(); c.translate(x, y); c.rotate(t * 6 * v.sens);
      c.strokeStyle = '#a0703c'; c.lineWidth = 3;
      for (var k = 0; k < 7; k++) { c.beginPath(); c.arc(k % 3 * 4 - 4, k % 2 * 4 - 2, 30 - k * 2, k, k + 4.5); c.stroke(); }
      c.restore();
    }

    function tableau(c) {
      [0, 1].forEach(function (i) {
        var P = J(i), x = i === 0 ? 60 : 1540, al = i === 0 ? 'left' : 'right';
        texteAjuste(c, P.nom + (P.robot ? ' 🤖' : ''), x, 60, 520, 44, CREME, al);
        for (var k = 0; k < POINTS; k++) {
          var px = i === 0 ? x + 22 + k * 48 : x - 22 - k * 48;
          c.fillStyle = k < P.score ? P.couleur : 'rgba(255,255,255,.18)';
          etoileSherif(c, px, 118, 18);
        }
        if (!P.robot && !L.connecte(P)) F.texte(c, '📵 déconnecté', x, 160, 24, CORAIL, { contour: false, align: al });
      });
      F.texte(c, 'Manche ' + S.manche, 800, 54, 30, 'rgba(255,244,224,.75)', { contour: false, poids: 600 });
      F.texte(c, MODES[S.mode].emoji + ' ' + MODES[S.mode].nom, 800, 96, 30, CREME, { contour: false });
    }
    function etoileSherif(c, x, y, r) {
      c.beginPath();
      for (var k = 0; k < 12; k++) { var a = -Math.PI / 2 + k * Math.PI / 6, rr = k % 2 ? r * 0.5 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      c.closePath(); c.fill();
    }
    function texteAjuste(c, txt, x, y, largeur, taille, couleur, align) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: 'rgba(0,0,0,.45)', align: align });
    }

    function introDessin(c) {
      if (S.etat !== 'intro') return;
      var t = F.t - S.t0, m = MODES[S.mode];
      var e = F.ease.back(Math.min(1, t / 0.35)), sortie = Math.max(0, (t - 2.2) / 0.4);
      c.save(); c.globalAlpha = 1 - sortie; c.translate(800, 380); c.scale(e, e);
      c.fillStyle = 'rgba(26,15,36,.82)'; F.rr(c, -520, -150, 1040, 300, 36); c.fill();
      c.strokeStyle = OR; c.lineWidth = 5; F.rr(c, -520, -150, 1040, 300, 36); c.stroke();
      F.texte(c, 'MANCHE ' + S.manche, 0, -95, 34, OR, { contour: false });
      texteAjuste(c, m.emoji + ' ' + m.nom, 0, -20, 960, 80, CREME, 'center');
      F.texteMultiligne(c, m.regle, 0, 64, 940, 36, 'rgba(255,244,224,.85)', { poids: 600, centrerV: true });
      c.restore();
    }

    function attenteDessin(c) {
      if (S.etat === 'attente') {
        var t = F.t - S.t0;
        c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
        F.texte(c, 'Prêts…', 800, 866, 40, CREME, { contour: false });
        c.restore();
      }
      // Leurres (faux signaux)
      if (S.leurre && S.mode === 'faux' && S.etat === 'attente') {
        var lt = F.t - S.leurre.t0;
        if (lt < 0.55) motGeant(c, S.leurre.texte, lt, ROUGE);
      }
      if (S.etat === 'signal' && S.mode !== 'lampe') motGeant(c, 'FEU !', F.t - S.signalT, ROUGE);
    }
    function motGeant(c, mot, t, coul) {
      var s = t < 0.12 ? F.lerp(2.2, 1, t / 0.12) : 1 + 0.03 * Math.sin(t * 30);
      c.save(); c.translate(800, 400); c.scale(s, s); c.rotate(-0.04);
      F.texte(c, mot, 0, 0, 200, coul, { contour: '#fff', epaisseur: 18 });
      c.restore();
    }
    function lanterne(c) {
      if (S.mode !== 'lampe' || (S.etat !== 'attente' && S.etat !== 'signal' && S.etat !== 'intro' && S.etat !== 'resultat')) return;
      var x = 800, y = 300, col = S.lampe, bal = Math.sin(F.t * 1.6) * 0.06;
      c.save(); c.translate(x, 0); c.rotate(bal);
      c.strokeStyle = '#2b1a20'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y - 90); c.stroke();
      var halo = c.createRadialGradient(0, y, 10, 0, y, 260);
      halo.addColorStop(0, col); halo.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.55; c.fillStyle = halo; c.fillRect(-260, y - 260, 520, 520); c.globalAlpha = 1;
      c.fillStyle = '#2b1a20'; F.rr(c, -50, y - 96, 100, 22, 8); c.fill(); F.rr(c, -56, y + 70, 112, 22, 8); c.fill();
      c.fillStyle = col; F.rr(c, -44, y - 76, 88, 148, 22); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; F.rr(c, -30, y - 62, 18, 110, 9); c.fill();
      c.strokeStyle = '#2b1a20'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, y - 76); c.lineTo(0, y + 72); c.stroke();
      c.restore();
    }
    function rafaleDessin(c) {
      if (!S.raf) return;
      var R = S.raf;
      // Clôture
      c.fillStyle = '#6a3b22';
      c.fillRect(560, 640, 480, 16); c.fillRect(560, 690, 480, 14);
      for (var x = 570; x <= 1030; x += 92) { F.rr(c, x - 9, 620, 18, 150, 4); c.fill(); }
      if (R.b) {
        var t = F.t - R.b.t0, s = F.ease.back(Math.min(1, t / 0.15)), clign = t > 1.3 && Math.sin(t * 40) > 0;
        if (!clign) {
          c.save(); c.translate(R.b.x, 640); c.scale(s, s);
          c.fillStyle = 'rgba(255,255,200,.25)'; c.beginPath(); c.arc(0, -40, 60, 0, 7); c.fill();
          c.fillStyle = '#3e8e5a'; F.rr(c, -18, -60, 36, 60, 10); c.fill(); F.rr(c, -7, -92, 14, 36, 4); c.fill();
          c.fillStyle = '#f1e3c8'; c.fillRect(-18, -42, 36, 20);
          c.fillStyle = 'rgba(255,255,255,.45)'; F.rr(c, -12, -56, 7, 48, 3); c.fill();
          c.restore();
        }
      }
      // Compteurs
      [0, 1].forEach(function (i) {
        var x = i === 0 ? XG : XD;
        F.texte(c, '🍾 × ' + R.compte[i], x, SOL - 420, 46, CREME, { contour: 'rgba(0,0,0,.6)' });
      });
      F.texte(c, 'Encore ' + (R.restantes + (R.b ? 1 : 0)), 800, 560, 30, 'rgba(255,244,224,.85)', { contour: 'rgba(0,0,0,.4)' });
      for (var k = R.tirs.length - 1; k >= 0; k--) {
        var q = R.tirs[k], qt = F.t - q.t0;
        if (qt > 1) { R.tirs.splice(k, 1); continue; }
        c.save(); c.globalAlpha = 1 - qt;
        F.texte(c, q.texte, q.x, 540 - qt * 80, 38, q.rate ? CORAIL : J(q.i).couleur, { contour: 'rgba(0,0,0,.6)' });
        c.restore();
      }
    }
    function chronoDessin(c) {
      var k = S.chrono; if (!k) return;
      var t = F.t - k.t0, P = J(k.gagnant), x = k.gagnant === 0 ? XG : XD;
      var e = F.ease.back(Math.min(1, t / 0.3));
      c.save(); c.translate(800, 300); c.scale(e, e);
      c.fillStyle = 'rgba(26,15,36,.8)'; F.rr(c, -440, -110, 880, k.ecart !== undefined ? 250 : 200, 30); c.fill();
      texteAjuste(c, P.nom + ' dégaine !', 0, -50, 820, 64, P.couleur, 'center');
      F.texte(c, ms(k.delai), 0, 40, 76, CREME, { contour: false });
      if (k.ecart !== undefined) F.texte(c, J(1 - k.gagnant).nom + ' trop lent de ' + Math.round(k.ecart) + ' ms', 0, 108, 30, 'rgba(255,244,224,.75)', { contour: false, poids: 600 });
      c.restore();
      if (t < 0.6) { c.save(); c.globalAlpha = 1 - t / 0.6; F.texte(c, 'BANG !', x, SOL - 440 - t * 60, 90, OR, { contour: '#fff', epaisseur: 10 }); c.restore(); }
    }
    function banniereDessin(c) {
      var b = S.banniere; if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.25), sortie = Math.max(0, (t - (b.duree - 0.3)) / 0.3), s = F.ease.back(e);
      c.save(); c.globalAlpha = 1 - sortie; c.translate(800, 380); c.rotate(-0.04); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -490, -84, 980, 180, 34); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -500, -96, 1000, 180, 34); c.fill();
      texteAjuste(c, b.texte, 0, -26, 920, 92, NUIT, 'center');
      texteAjuste(c, b.sous, 0, 48, 920, 32, NUIT, 'center');
      c.restore();
    }
    function finDessin(c) {
      if (S.etat !== 'fin') return;
      var P = J(S.gagnant), a = Math.min(1, (F.t - S.t0) / 0.5);
      c.save(); c.globalAlpha = a * 0.78; c.fillStyle = NUIT; c.fillRect(0, 0, 1600, 900); c.restore();
      c.save(); c.globalAlpha = a;
      c.fillStyle = OR; etoileSherif(c, 800, 260, 110);
      F.texte(c, '★', 800, 262, 70, NUIT, { contour: false });
      texteAjuste(c, P.nom + ', plus rapide de l\'Ouest !', 800, 440, 1300, 84, P.couleur, 'center');
      F.texte(c, J(0).score + ' – ' + J(1).score, 800, 540, 64, CREME, { contour: false });
      var rec = [0, 1].map(function (i) { return J(i).nom + ' : ' + (J(i).meilleur ? ms(J(i).meilleur) : '—'); }).join('    ·    ');
      F.texte(c, '⏱ Meilleurs temps  ' + rec, 800, 620, 32, 'rgba(255,244,224,.85)', { contour: false, poids: 600 });
      F.texte(c, L.joueurs.some(function (Q) { return !Q.robot; }) ? 'Revanche ou menu sur le téléphone' : '', 800, 700, 30, 'rgba(255,244,224,.7)', { contour: false, poids: 600 });
      c.restore();
      if (Math.random() < 0.5) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 220), g: 120, vie: 6, taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      // Arrêt sur image d'une fraction de seconde au coup de feu gagnant
      var dtJeu = dt;
      if (S.gel > 0) { S.gel -= dt; dtJeu = dt * 0.15; }
      F.majAnims(dtJeu); L.verifier(dt); S.particules.maj(dtJeu);
      if (S.etat !== 'fin') maj(dtJeu);
      var sc = F.virtuel(c, W, H, NUIT);
      if (!fondCache || fondCache.w !== W || fondCache.h !== H) {
        var off = document.createElement('canvas'); off.width = Math.round(1600 * sc); off.height = Math.round(900 * sc);
        var oc = off.getContext('2d'); oc.scale(sc, sc); dessinerFond(oc);
        fondCache = { w: W, h: H, img: off };
      }
      var sx = 0, sy = 0;
      if (S.secousse > 0.3) { sx = F.alea(-1, 1) * S.secousse; sy = F.alea(-1, 1) * S.secousse; }
      S.secousse *= Math.pow(0.004, dt);
      // Léger zoom de tension pendant l'attente
      var zoom = 1;
      if (S.etat === 'attente') zoom = 1 + Math.min(0.06, (F.t - S.t0) * 0.012);
      else if (S.etat === 'signal' || (S.etat === 'resultat' && S.chrono)) zoom = 1.06;
      c.translate(800 + sx, 450 + sy); c.scale(zoom, zoom); c.translate(-800, -450);
      c.drawImage(fondCache.img, 0, 0, 1600, 900);
      // Nuit d'orage : tout est sombre sauf les éclairs
      var nuit = S.mode === 'nuit' && S.etat !== 'fin';
      if (nuit) { c.fillStyle = 'rgba(8,10,30,.82)'; c.fillRect(-100, -100, 1800, 1100); c.fillStyle = '#e8ecff'; c.beginPath(); c.arc(1280, 160, 40, 0, 7); c.fill(); }
      virevoltant(c);
      lanterne(c);
      rafaleDessin(c);
      cowboy(c, 0); cowboy(c, 1);
      if (nuit && S.eclair > 0) {
        c.fillStyle = 'rgba(230,235,255,' + (0.85 * S.eclair) + ')'; c.fillRect(-100, -100, 1800, 1100);
        c.strokeStyle = 'rgba(255,255,255,' + S.eclair + ')'; c.lineWidth = 8; c.beginPath();
        var ex = 300 + ((S.leurre && S.leurre.t0 * 997) % 1000); c.moveTo(ex, 0);
        for (var k = 1; k < 7; k++) c.lineTo(ex + (k % 2 ? 50 : -40), k * 80);
        c.stroke();
      }
      S.particules.dessiner(c);
      if (S.flash) {
        var ft = F.t - S.flash.t0;
        if (ft > S.flash.duree) S.flash = null;
        else { c.globalAlpha = 0.75 * (1 - ft / S.flash.duree); c.fillStyle = S.flash.couleur; c.fillRect(-100, -100, 1800, 1100); c.globalAlpha = 1; }
      }
      c.restore(); F.virtuel(c, W, H);
      // Bandes de cinéma pendant la tension
      if (S.etat === 'attente' || S.etat === 'signal') {
        var bh = Math.min(70, (F.t - S.t0) * 140);
        c.fillStyle = '#000'; c.fillRect(0, 0, 1600, bh); c.fillRect(0, 900 - bh, 1600, bh);
      }
      tableau(c);
      introDessin(c);
      attenteDessin(c);
      chronoDessin(c);
      banniereDessin(c);
      finDessin(c);
      c.restore();
    }

    nouvellePartie();

    return {
      image: image,
      message: function (j, m) {
        var recu = performance.now();
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || P.robot || m.t !== 'bouton' || !m.appui) return;
        tirer(L.joueurs.indexOf(P), recu);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) majTelephones();
        else L.arrivee(j, { emoji: '🍿', titre: 'Duel en cours', texte: 'Regarde la télé ! Seuls deux cow-boys s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); if (audio) { try { audio.close(); } catch (e) {} } }
    };
  }

  Console.ajouterJeu({
    id: 'cowboys', nom: 'Duel de cow-boys', emoji: '🤠', fond: 'linear-gradient(135deg,#ff7b54,#2a1846)',
    description: 'Attends le signal et dégaine le premier, sans tirer trop tôt ! Faux signaux, lanterne, nuit d\'orage, bouteilles… Premier à 5 manches.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
