/*
 * Air Hockey Néon — duel à 2 (ou seul contre le robot).
 * La table est sur la télé. Sur le téléphone, un pavé représente SA moitié de table :
 * on glisse le doigt et la raquette suit (message {t:'pos', x, y} entre 0 et 1, voir afficherPalet dans js/manette.js).
 * Premier à 7 buts (réglable dans le code : BUTS). Après un but, le palet repart chez celui qui l'a encaissé.
 * Hooks de test : window.HOCKEY_IA = true fait jouer le robot à la place du joueur 2 (et du joueur 1 si HOCKEY_IA === 2) ;
 *                 window.HOCKEY_BUTS = n change le nombre de buts pour gagner.
 */
(function (F) {
  'use strict';
  var NUIT = '#070b1c', CREME = '#f4f1ff', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61';
  var FOND_TEL = 'linear-gradient(180deg,#141f45,#070b1c)';
  // Table dans l'espace virtuel 1600 × 900
  var X0 = 120, X1 = 1480, Y0 = 150, Y1 = 860, CX = 800, CY = 505;
  var COIN = 80, BUT = 270;        // rayon des coins arrondis, largeur de l'ouverture des buts
  var RP = 30, RM = 54;            // rayons du palet et des raquettes
  var VMAX_P = 2900, VMAX_M = 5200; // vitesses max (px/s)
  var REBOND = 0.92, FROTTEMENT = 0.22;
  var ROBOT = { nom: 'Robot', couleur: '#9aa4c7' };

  function creer(api) {
    F.viderAnims();
    var sonOn = function () { return api.params().son !== false; };
    F.sonActif = sonOn;
    var L = F.creerLien(api);
    var BUTS = window.HOCKEY_BUTS || 7;
    var S = {
      etat: 'compte', t0: 0, palet: null, raq: [], trainee: [], particules: new F.Particules(),
      secousse: 0, flash: null, dernier: -1, gagnant: -1, banniere: null, eclairs: [], pop: [0, 0]
    };
    var fondCache = null;

    L.stats = function (P) { var i = L.joueurs.indexOf(P); return { texte: '🏒 ' + P.score + ' – ' + L.joueurs[1 - i].score + ' · premier à ' + BUTS }; };

    // ---------- Joueurs (le robot complète s'il n'y a qu'un joueur) ----------
    L.initialiser({ score: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, score: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    if (L.joueurs[0].couleur === L.joueurs[1].couleur) L.joueurs[1].couleur = L.joueurs[1].couleur === MENTHE ? CORAIL : MENTHE;
    if (window.HOCKEY_IA) { L.joueurs[1].robot = true; if (window.HOCKEY_IA === 2) L.joueurs[0].robot = true; }
    function J(i) { return L.joueurs[i]; }

    function raquetteDepart(i) {
      var x = i === 0 ? X0 + 150 : X1 - 150;
      return { x: x, y: CY, cx: x, cy: CY, vx: 0, vy: 0, eclat: 0, ecrase: 0 };
    }
    S.raq = [raquetteDepart(0), raquetteDepart(1)];

    // ---------- Sons (synthèse maison, courts et secs) ----------
    var audio = null, sortie = null;
    function ac() {
      if (!sonOn()) return null;
      try {
        if (!audio) {
          audio = new (window.AudioContext || window.webkitAudioContext)();
          sortie = audio.createGain(); sortie.gain.value = 0.8; sortie.connect(audio.destination);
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
    var bruitBuf = null;
    function souffle(duree, vol, freq, q, debut) {
      var a = ac(); if (!a) return;
      if (!bruitBuf) {
        bruitBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
        var d = bruitBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      var t0 = a.currentTime + (debut || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = bruitBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      s.connect(f); f.connect(g); g.connect(sortie); s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.02);
    }
    var dernierSon = 0;
    var sons = {
      frappe: function (force) { // force 0..1
        var now = performance.now(); if (now - dernierSon < 35) return; dernierSon = now;
        bip(320 + 500 * force, 0.07, 'triangle', 0.18 + 0.25 * force, 120);
        souffle(0.05, 0.25 + 0.4 * force, 2500 + 2500 * force, 1.5);
        if (force > 0.7) bip(90, 0.18, 'sine', 0.3, 45);
      },
      bande: function (force) {
        var now = performance.now(); if (now - dernierSon < 35) return; dernierSon = now;
        bip(180 + 160 * force, 0.06, 'square', 0.05 + 0.08 * force, 90); souffle(0.04, 0.12 + 0.2 * force, 1400, 2);
      },
      but: function () {
        [0, 4, 7, 12].forEach(function (n, i) { bip(392 * Math.pow(2, n / 12), 0.35, 'sawtooth', 0.07, null, i * 0.07); });
        bip(784, 0.8, 'square', 0.06, 1568, 0.3); souffle(0.9, 0.35, 900, 0.6);
        bip(70, 0.5, 'sine', 0.5, 35);
      },
      encaisse: function () { bip(300, 0.45, 'sawtooth', 0.06, 110, 0.05); },
      compte: function (k) { bip(k ? 660 : 1320, k ? 0.12 : 0.35, 'square', 0.08); },
      victoire: function () {
        [[0, .14], [4, .14], [7, .14], [12, .3], [7, .14], [12, .6]].reduce(function (t, x) {
          bip(523 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'square', 0.07, null, t); bip(262 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'triangle', 0.1, null, t); return t + x[1];
        }, 0);
      }
    };

    // ---------- Téléphones ----------
    function majTelephones() {
      L.joueurs.forEach(function (P, i) {
        if (P.robot) return;
        var Q = J(1 - i);
        if (S.etat === 'fin') {
          var gagne = S.gagnant === i;
          L.demander(P, {
            emoji: gagne ? '🏆' : '😤', titre: gagne ? 'Victoire !' : Q.nom + ' gagne…',
            texte: P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom, fond: FOND_TEL,
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: MENTHE }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        L.ui(P, { palet: { cote: i === 0 ? 'gauche' : 'droite', couleur: P.couleur, aide: 'Glisse le doigt · ton but est ' + (i === 0 ? 'à gauche ⬅' : 'à droite ➡') }, fond: FOND_TEL });
      });
    }
    function vibre(P, ms) { if (P && !P.robot) { var j = L.jDe(P); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); } }

    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }

    // ---------- Déroulement ----------
    function nouvellePartie() {
      L.joueurs.forEach(function (P) { P.score = 0; });
      S.gagnant = -1; S.dernier = -1;
      S.raq = [raquetteDepart(0), raquetteDepart(1)];
      S.banniere = null; S.flash = null; S.particules = new F.Particules(); S.eclairs = [];
      // Engagement : le palet part dans le camp d'un joueur tiré au sort (au centre, personne ne peut frapper fort).
      engagement(Math.random() < 0.5 ? 0 : 1);
      majTelephones();
    }
    // Palet posé dans le camp de celui qui vient d'encaisser (ou tiré au sort au début).
    function engagement(camp) {
      var x = camp === 0 ? CX - 260 : camp === 1 ? CX + 260 : CX;
      S.palet = { x: x, y: CY, vx: 0, vy: 0, visible: true, apparition: F.t };
      S.trainee = [];
      S.etat = 'compte'; S.t0 = F.t; S.dernierCompte = 4;
    }

    function but(qui) { // qui = joueur qui marque
      var P = J(qui), Q = J(1 - qui);
      P.score++; S.pop[qui] = 1;
      S.etat = 'but'; S.t0 = F.t; S.palet.visible = false;
      S.secousse = 26; S.flash = { cote: qui === 0 ? 1 : 0, couleur: P.couleur, t0: F.t };
      var gx = qui === 0 ? X1 : X0;
      S.particules.gerbe(gx, S.palet.y, 70, { couleurs: [P.couleur, OR, CREME], vmin: 300, vmax: 1100, haut: 0, g: 600, vie: 1.4 });
      for (var k = 0; k < 40; k++) S.particules.ajouter(gx, CY + F.alea(-BUT / 2, BUT / 2), { vx: (qui === 0 ? -1 : 1) * F.alea(200, 900), vy: F.alea(-300, 300), g: 300, vie: F.alea(0.6, 1.6), taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, CREME]), forme: 'confetti' });
      sons.but(); setTimeout(sons.encaisse, 250);
      vibre(P, [60, 40, 120]); vibre(Q, 400);
      var fini = P.score >= BUTS;
      var balle = !fini && P.score === BUTS - 1 && Q.score === BUTS - 1;
      S.banniere = { texte: fini ? P.nom + ' gagne !' : 'BUT !', sous: fini ? P.score + ' – ' + Q.score : (balle ? 'Balle de match pour les deux !' : P.nom + ' marque'), couleur: P.couleur, t0: F.t, duree: fini ? 3 : 1.5 };
      if (fini) {
        S.gagnant = qui;
        setTimeout(function () { if (L.arrete) return; S.etat = 'fin'; S.t0 = F.t; sons.victoire(); majTelephones(); }, 1400);
      } else {
        majTelephones(); // le score du téléphone (en haut) change, le pavé reste
        setTimeout(function () { if (!L.arrete && S.etat === 'but') engagement(1 - qui); }, 1500);
      }
    }

    // ---------- Physique ----------
    function bornerRaquette(i, R) {
      var minX = i === 0 ? X0 + RM : CX + RM, maxX = i === 0 ? CX - RM : X1 - RM;
      R.x = F.borne(R.x, minX, maxX); R.y = F.borne(R.y, Y0 + RM, Y1 - RM);
    }

    function robot(i, dt) {
      var R = S.raq[i], p = S.palet, dir = i === 0 ? 1 : -1;
      var maison = i === 0 ? X0 + 110 : X1 - 110;
      var chezMoi = (p.x - CX) * dir < RP;
      var tx, ty;
      if (!p.visible) { tx = maison; ty = CY; }
      else if (chezMoi && (p.vx * dir > -900 || Math.abs(p.x - maison) < 250)) {
        // Attaque : se placer derrière le palet, dans l'axe du but adverse, puis foncer.
        var gx = i === 0 ? X1 : X0, ax = gx - p.x, ay = CY + (R.biais || 0) - p.y, d = Math.hypot(ax, ay) || 1;
        var derriere = (R.x - p.x) * dir < 0;
        if (derriere) { tx = p.x + ax / d * 40; ty = p.y + ay / d * 40; }
        else { tx = p.x - dir * (RM + RP + 30); ty = p.y + (R.y < p.y ? -70 : 70); }
      } else {
        // Défense : entre le palet et son but.
        tx = maison + dir * 40; ty = CY + (p.y - CY) * 0.6;
      }
      if (Math.random() < dt * 0.7) R.biais = F.alea(-90, 90);
      R.cx = tx; R.cy = ty; R.vmaxRobot = 1500;
    }

    function etape(h) {
      var p = S.palet;
      // Raquettes : elles filent vers le doigt, vite mais pas instantanément (ça donne de l'élan aux frappes).
      S.raq.forEach(function (R, i) {
        var ox = R.x, oy = R.y, dx = R.cx - R.x, dy = R.cy - R.y, d = Math.hypot(dx, dy);
        var vmax = R.vmaxRobot || VMAX_M, pas = Math.min(d * Math.min(1, 50 * h), vmax * h);
        if (d > 0.01) { R.x += dx / d * pas; R.y += dy / d * pas; }
        bornerRaquette(i, R);
        var nvx = (R.x - ox) / h, nvy = (R.y - oy) / h;
        R.vx = R.vx * 0.6 + nvx * 0.4; R.vy = R.vy * 0.6 + nvy * 0.4;
      });
      if (!p.visible) return;
      p.x += p.vx * h; p.y += p.vy * h;
      // Chocs avec les raquettes
      S.raq.forEach(function (R, i) {
        var dx = p.x - R.x, dy = p.y - R.y, d = Math.hypot(dx, dy), min = RP + RM;
        if (d >= min) return;
        if (d < 0.001) { dx = i === 0 ? 1 : -1; dy = 0; d = 1; }
        var nx = dx / d, ny = dy / d;
        p.x = R.x + nx * min; p.y = R.y + ny * min;
        var rvx = p.vx - R.vx, rvy = p.vy - R.vy, vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          p.vx -= (1 + REBOND) * vn * nx; p.vy -= (1 + REBOND) * vn * ny;
          var force = F.borne(-vn / 2600, 0, 1);
          if (force > 0.05) {
            sons.frappe(force);
            S.secousse = Math.max(S.secousse, 14 * force * force);
            R.eclat = 1; R.ecrase = force;
            var P = J(i);
            S.particules.gerbe(p.x - nx * RP, p.y - ny * RP, Math.round(6 + 22 * force), { couleurs: [P.couleur, CREME], vmin: 150, vmax: 300 + 900 * force, haut: 0, g: 0, vie: 0.5, tmin: 3, tmax: 8 });
            if (force > 0.55) S.eclairs.push({ x: p.x, y: p.y, t0: F.t, couleur: P.couleur, r: 60 + 120 * force });
            vibre(P, Math.round(15 + 35 * force));
          }
          S.dernier = i;
        }
      });
      // Vitesse max
      var v = Math.hypot(p.vx, p.vy);
      if (v > VMAX_P) { p.vx *= VMAX_P / v; p.vy *= VMAX_P / v; }
      // Bandes, coins arrondis et buts
      var dansBut = Math.abs(p.y - CY) < BUT / 2 - RP * 0.3;
      if (p.x < X0 + RP && !dansBut) { if (p.vx < 0) choc(Math.abs(p.vx)); p.x = X0 + RP; p.vx = Math.abs(p.vx) * REBOND; }
      if (p.x > X1 - RP && !dansBut) { if (p.vx > 0) choc(Math.abs(p.vx)); p.x = X1 - RP; p.vx = -Math.abs(p.vx) * REBOND; }
      if (p.y < Y0 + RP) { if (p.vy < 0) choc(Math.abs(p.vy)); p.y = Y0 + RP; p.vy = Math.abs(p.vy) * REBOND; }
      if (p.y > Y1 - RP) { if (p.vy > 0) choc(Math.abs(p.vy)); p.y = Y1 - RP; p.vy = -Math.abs(p.vy) * REBOND; }
      [[X0 + COIN, Y0 + COIN], [X1 - COIN, Y0 + COIN], [X0 + COIN, Y1 - COIN], [X1 - COIN, Y1 - COIN]].forEach(function (c) {
        var dx = p.x - c[0], dy = p.y - c[1];
        if ((dx * (c[0] < CX ? -1 : 1)) <= 0 || (dy * (c[1] < CY ? -1 : 1)) <= 0) return;
        var d = Math.hypot(dx, dy), max = COIN - RP;
        if (d <= max) return;
        var nx = dx / d, ny = dy / d, vn = p.vx * nx + p.vy * ny;
        p.x = c[0] + nx * max; p.y = c[1] + ny * max;
        if (vn > 0) { choc(vn); p.vx -= (1 + REBOND) * vn * nx; p.vy -= (1 + REBOND) * vn * ny; }
      });
      // Dans la bouche du but : les poteaux renvoient le palet en haut et en bas
      if (p.x < X0 || p.x > X1) {
        if (p.y < CY - BUT / 2 + RP) { p.y = CY - BUT / 2 + RP; p.vy = Math.abs(p.vy); }
        if (p.y > CY + BUT / 2 - RP) { p.y = CY + BUT / 2 - RP; p.vy = -Math.abs(p.vy); }
      }
      if (p.x < X0 - RP * 1.2) but(1);
      else if (p.x > X1 + RP * 1.2) but(0);
      // Le palet coincé contre une bande ne doit pas rester sous une raquette : on repousse la raquette.
      S.raq.forEach(function (R, i) {
        var dx = R.x - p.x, dy = R.y - p.y, d = Math.hypot(dx, dy), min = RP + RM;
        if (d < min && d > 0.001) { R.x = p.x + dx / d * min; R.y = p.y + dy / d * min; bornerRaquette(i, R); }
      });
    }
    function choc(v) {
      var f = F.borne(v / 2400, 0, 1);
      if (f < 0.04) return;
      sons.bande(f);
      if (f > 0.35) S.particules.gerbe(S.palet.x, S.palet.y, Math.round(4 + 10 * f), { couleurs: ['#7df9ff', CREME], vmin: 100, vmax: 400 * f + 100, haut: 0, g: 0, vie: 0.35, tmin: 2, tmax: 6 });
      S.secousse = Math.max(S.secousse, 5 * f);
    }

    function majPhysique(dt) {
      S.raq.forEach(function (R, i) { if (J(i).robot) robot(i, dt); });
      if (S.etat === 'compte') {
        var reste = 3 - (F.t - S.t0) * 1.6, k = Math.ceil(reste);
        if (k < S.dernierCompte && k >= 0) { S.dernierCompte = k; sons.compte(k); }
        if (reste <= 0) { S.etat = 'jeu'; }
      }
      // Pendant le compte à rebours, les raquettes bougent mais le palet est figé.
      var n = 10, h = dt / n, p = S.palet;
      var gel = S.etat !== 'jeu';
      for (var k2 = 0; k2 < n; k2++) {
        if (gel) { var vx = p.vx, vy = p.vy, px = p.x, py = p.y; p.vx = p.vy = 0; etape(h); p.x = px; p.y = py; p.vx = vx; p.vy = vy; }
        else etape(h);
        if (S.etat !== 'jeu' && !gel) break;
      }
      var fr = Math.max(0, 1 - FROTTEMENT * dt);
      p.vx *= fr; p.vy *= fr;
      if (p.visible && S.etat === 'jeu') {
        S.trainee.push({ x: p.x, y: p.y, v: Math.hypot(p.vx, p.vy) });
        if (S.trainee.length > 16) S.trainee.shift();
      } else S.trainee = [];
    }

    // ---------- Dessin ----------
    function dessinerFond(c) {
      // Fond du décor et table : dessinés une fois dans une image en cache.
      var g = c.createRadialGradient(CX, CY, 100, CX, CY, 1000);
      g.addColorStop(0, '#16224d'); g.addColorStop(1, NUIT);
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Cadre de la table
      c.fillStyle = '#1b2550'; F.rr(c, X0 - 34, Y0 - 34, X1 - X0 + 68, Y1 - Y0 + 68, COIN + 30); c.fill();
      c.fillStyle = '#0d1430'; F.rr(c, X0 - 14, Y0 - 14, X1 - X0 + 28, Y1 - Y0 + 28, COIN + 12); c.fill();
      // Surface
      var s = c.createLinearGradient(0, Y0, 0, Y1);
      s.addColorStop(0, '#13306b'); s.addColorStop(0.5, '#173a80'); s.addColorStop(1, '#112a5e');
      c.fillStyle = s; F.rr(c, X0, Y0, X1 - X0, Y1 - Y0, COIN); c.fill();
      // Petits trous d'air
      c.fillStyle = 'rgba(255,255,255,.07)';
      for (var x = X0 + 40; x < X1 - 20; x += 40) for (var y = Y0 + 40; y < Y1 - 20; y += 40) { c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fill(); }
      // Moitiés teintées aux couleurs des joueurs
      [0, 1].forEach(function (i) {
        var gr = c.createLinearGradient(i === 0 ? X0 : X1, 0, CX, 0);
        gr.addColorStop(0, hexA(J(i).couleur, 0.22)); gr.addColorStop(1, hexA(J(i).couleur, 0));
        c.fillStyle = gr; c.save(); F.rr(c, X0, Y0, X1 - X0, Y1 - Y0, COIN); c.clip();
        c.fillRect(i === 0 ? X0 : CX, Y0, CX - X0, Y1 - Y0); c.restore();
      });
      // Lignes néon
      c.save();
      c.lineWidth = 6; c.strokeStyle = 'rgba(125,249,255,.55)'; c.shadowColor = '#7df9ff'; c.shadowBlur = 18;
      c.beginPath(); c.moveTo(CX, Y0); c.lineTo(CX, Y1); c.stroke();
      c.beginPath(); c.arc(CX, CY, 120, 0, 7); c.stroke();
      c.fillStyle = 'rgba(125,249,255,.55)'; c.beginPath(); c.arc(CX, CY, 12, 0, 7); c.fill();
      [0, 1].forEach(function (i) {
        var col = J(i).couleur, gx = i === 0 ? X0 : X1;
        c.strokeStyle = col; c.shadowColor = col; c.lineWidth = 5;
        c.beginPath(); c.arc(gx, CY, BUT * 0.75, i === 0 ? -Math.PI / 2 : Math.PI / 2, i === 0 ? Math.PI / 2 : Math.PI * 1.5); c.stroke();
      });
      c.restore();
      // Bord lumineux
      c.save(); c.strokeStyle = 'rgba(200,220,255,.35)'; c.lineWidth = 4; F.rr(c, X0, Y0, X1 - X0, Y1 - Y0, COIN); c.stroke(); c.restore();
      // Buts (bouches sombres)
      [0, 1].forEach(function (i) {
        var gx = i === 0 ? X0 - 30 : X1;
        c.fillStyle = '#02040c'; c.fillRect(gx, CY - BUT / 2, 30, BUT);
        c.fillStyle = J(i).couleur; c.fillRect(i === 0 ? X0 - 36 : X1 + 30, CY - BUT / 2 - 10, 6, BUT + 20);
      });
    }
    function hexA(hex, a) {
      var h = hex.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
    }

    function raquette(c, R, couleur) {
      var s = 1 + 0.18 * R.eclat * R.ecrase;
      c.save(); c.translate(R.x, R.y); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(8, 12, RM, 0, 7); c.fill();
      if (R.eclat > 0) { c.fillStyle = hexA(couleur, 0.35 * R.eclat); c.beginPath(); c.arc(0, 0, RM + 26 * R.eclat, 0, 7); c.fill(); }
      c.fillStyle = couleur; c.beginPath(); c.arc(0, 0, RM, 0, 7); c.fill();
      c.fillStyle = F.assombrir(couleur, 0.3); c.beginPath(); c.arc(0, 0, RM * 0.72, 0, 7); c.fill();
      c.fillStyle = couleur; c.beginPath(); c.arc(0, 0, RM * 0.42, 0, 7); c.fill();
      c.fillStyle = F.eclaircir(couleur, 0.4); c.beginPath(); c.arc(-RM * 0.12, -RM * 0.14, RM * 0.3, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, RM - 3, 3.5, 5.3); c.stroke();
      c.restore();
    }

    function palet(c) {
      var p = S.palet;
      if (!p.visible) return;
      var coul = S.dernier >= 0 ? J(S.dernier).couleur : '#7df9ff';
      // Traînée
      for (var i = 1; i < S.trainee.length; i++) {
        var a = S.trainee[i - 1], b = S.trainee[i], f = i / S.trainee.length, vit = F.borne(b.v / 2200, 0, 1);
        if (vit < 0.12) continue;
        c.strokeStyle = hexA(coul, 0.55 * f * vit); c.lineWidth = RP * 2 * f; c.lineCap = 'round';
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
      var v = F.borne(Math.hypot(p.vx, p.vy) / 2200, 0, 1);
      var app = F.borne((F.t - p.apparition) * 3, 0, 1), s = F.ease.back ? F.ease.back(app) : app;
      c.save(); c.translate(p.x, p.y); c.scale(s, s);
      if (v > 0.2) { c.fillStyle = hexA(coul, 0.3 * v); c.beginPath(); c.arc(0, 0, RP + 22 * v, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(6, 9, RP, 0, 7); c.fill();
      c.fillStyle = '#20232e'; c.beginPath(); c.arc(0, 0, RP, 0, 7); c.fill();
      c.strokeStyle = coul; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, RP - 6, 0, 7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(-8, -9, 8, 0, 7); c.fill();
      c.restore();
    }

    function tableau(c) {
      // Scores en haut, au-dessus de la table
      [0, 1].forEach(function (i) {
        var P = J(i), x = i === 0 ? CX - 230 : CX + 230, pop = S.pop[i];
        S.pop[i] = Math.max(0, pop - 0.03);
        texteAjuste(c, P.nom + (P.robot ? ' 🤖' : ''), i === 0 ? CX - 330 : CX + 330, 72, 360, 36, CREME, i === 0 ? 'right' : 'left');
        c.save(); c.translate(x, 74); c.scale(1 + pop * 0.7, 1 + pop * 0.7);
        F.texte(c, String(P.score), 0, 0, 84, P.couleur, { contour: false });
        c.restore();
        if (!P.robot && !L.connecte(P)) F.texte(c, '📵 déconnecté', i === 0 ? CX - 330 : CX + 330, 118, 22, CORAIL, { contour: false, align: i === 0 ? 'right' : 'left' });
      });
      F.texte(c, '–', CX, 70, 56, 'rgba(244,241,255,.5)', { contour: false });
      F.texte(c, 'premier à ' + BUTS, CX, 120, 22, 'rgba(244,241,255,.55)', { contour: false, poids: 600 });
    }
    function texteAjuste(c, txt, x, y, largeur, taille, couleur, align) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, align: align });
    }

    function compteDessin(c) {
      if (S.etat !== 'compte') return;
      var reste = 3 - (F.t - S.t0) * 1.6, k = Math.ceil(reste);
      if (k > 3 || reste <= 0) return;
      var f = reste - Math.floor(reste);
      c.save(); c.globalAlpha = Math.min(1, f * 1.6); c.translate(CX, CY - 200);
      var s = 0.8 + 0.6 * f; c.scale(s, s);
      F.texte(c, String(k), 0, 0, 120, CREME, { contour: false });
      c.restore();
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.25), sortie2 = Math.max(0, (t - (b.duree - 0.3)) / 0.3);
      var s = F.ease.back ? F.ease.back(e) : e;
      c.save(); c.globalAlpha = 1 - sortie2; c.translate(CX, CY); c.rotate(-0.05); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -440, -84, 880, 180, 34); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -450, -96, 900, 180, 34); c.fill();
      texteAjuste(c, b.texte, 0, -24, 820, 92, NUIT);
      F.texte(c, b.sous, 0, 50, 34, NUIT, { contour: false, poids: 600 });
      c.restore();
    }

    function finDessin(c) {
      if (S.etat !== 'fin') return;
      var P = J(S.gagnant), a = Math.min(1, (F.t - S.t0) / 0.5);
      c.save(); c.globalAlpha = a * 0.75; c.fillStyle = NUIT; c.fillRect(0, 0, 1600, 900); c.restore();
      c.save(); c.globalAlpha = a;
      F.texte(c, '🏆', CX, 330, 150, CREME, { contour: false });
      texteAjuste(c, P.nom + ' gagne !', CX, 490, 1100, 100, P.couleur);
      F.texte(c, J(0).score + ' – ' + J(1).score, CX, 600, 70, CREME, { contour: false });
      F.texte(c, L.joueurs.some(function (Q) { return !Q.robot; }) ? 'Revanche ou menu sur le téléphone' : '', CX, 690, 30, 'rgba(244,241,255,.7)', { contour: false, poids: 600 });
      c.restore();
      if (Math.random() < 0.5) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 220), g: 120, vie: 6, taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, MENTHE, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      if (S.etat !== 'fin') majPhysique(dt);
      S.raq.forEach(function (R) { R.eclat = Math.max(0, R.eclat - dt * 4); });
      var sc = F.virtuel(c, W, H, NUIT);
      // Décor mis en cache à la taille de l'écran (gros gain sur le navigateur de la télé)
      if (!fondCache || fondCache.w !== W || fondCache.h !== H) {
        var off = document.createElement('canvas'); off.width = Math.round(1600 * sc); off.height = Math.round(900 * sc);
        var oc = off.getContext('2d'); oc.scale(sc, sc); dessinerFond(oc);
        fondCache = { w: W, h: H, img: off };
      }
      var sx = 0, sy = 0;
      if (S.secousse > 0.3) { sx = F.alea(-1, 1) * S.secousse; sy = F.alea(-1, 1) * S.secousse; }
      S.secousse *= Math.pow(0.002, dt);
      c.translate(sx, sy);
      c.drawImage(fondCache.img, 0, 0, 1600, 900);
      // Flash du but encaissé
      if (S.flash) {
        var ft = F.t - S.flash.t0;
        if (ft > 1.2) S.flash = null;
        else {
          var gx = S.flash.cote === 0 ? X0 : X1, gr = c.createRadialGradient(gx, CY, 10, gx, CY, 600);
          gr.addColorStop(0, hexA(S.flash.couleur, 0.7 * (1 - ft / 1.2))); gr.addColorStop(1, hexA(S.flash.couleur, 0));
          c.fillStyle = gr; c.fillRect(0, 0, 1600, 900);
        }
      }
      // Ondes de choc des grosses frappes
      for (var i = S.eclairs.length - 1; i >= 0; i--) {
        var e = S.eclairs[i], et = (F.t - e.t0) / 0.35;
        if (et >= 1) { S.eclairs.splice(i, 1); continue; }
        c.strokeStyle = hexA(e.couleur, 0.8 * (1 - et)); c.lineWidth = 10 * (1 - et);
        c.beginPath(); c.arc(e.x, e.y, RP + e.r * et, 0, 7); c.stroke();
      }
      palet(c);
      raquette(c, S.raq[0], J(0).couleur);
      raquette(c, S.raq[1], J(1).couleur);
      S.particules.dessiner(c);
      tableau(c);
      compteDessin(c);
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
        if (!P || P.robot || m.t !== 'pos') return;
        var i = L.joueurs.indexOf(P), R = S.raq[i];
        var x = F.borne(+m.x || 0, 0, 1), y = F.borne(+m.y || 0, 0, 1);
        var minX = i === 0 ? X0 + RM : CX + RM, maxX = i === 0 ? CX - RM : X1 - RM;
        R.cx = minX + x * (maxX - minX); R.cy = Y0 + RM + y * (Y1 - Y0 - 2 * RM);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) majTelephones();
        else L.arrivee(j, { emoji: '🍿', titre: 'Match en cours', texte: 'Regarde la télé ! Seuls deux joueurs s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); if (audio) { try { audio.close(); } catch (e) {} } }
    };
  }

  Console.ajouterJeu({
    id: 'hockey', nom: 'Air Hockey Néon', emoji: '🏒', fond: 'linear-gradient(135deg,#13306b,#ff2fa8)',
    description: 'Duel nerveux à deux : glisse ton doigt sur le téléphone pour bouger ta raquette, premier à 7 buts. Seul, tu affrontes le robot.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
