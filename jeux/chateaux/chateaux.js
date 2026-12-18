/*
 * Guerre des Châteaux — duel médiéval à 2 (ou seul contre le robot).
 * Chaque joueur a un château avec une tour qui tire toute seule. On gagne de l'or en continu,
 * on envoie des troupes sur la route, et on défend son château avec des pouvoirs.
 * Le téléphone : une grille de boutons (troupes en haut, défense en bas) avec le prix de chaque chose.
 * Hooks de test : window.CHATEAUX_IA = true (robot en joueur 2) ou 2 (deux robots) ;
 *                 window.CHATEAUX_OR = n (or de départ) ; window.CHATEAUX_PV = n (points de vie des châteaux) ;
 *                 window.CHATEAUX_DEBUG = true expose l'état dans window.CHATEAUX_S.
 */
(function (F) {
  'use strict';
  var NUIT = '#14182b', CREME = '#fff7e6', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61';
  var FOND_TEL = 'linear-gradient(180deg,#2c3e6b,#14182b)';
  var SOL = 735, FACE = [222, 1378], MAX_UNITES = 30;
  var ROBOT = { nom: 'Robot', couleur: '#9aa4c7' };

  // pv, dégâts, cadence (s), portée, vitesse (px/s), coût
  var TROUPES = {
    soldat: { nom: 'Soldat', emoji: '🗡️', pv: 120, deg: 15, cad: 0.8, portee: 34, vit: 58, cout: 50 },
    archer: { nom: 'Archer', emoji: '🏹', pv: 65, deg: 12, cad: 1.1, portee: 270, vit: 52, cout: 70, tir: 'fleche' },
    piquier: { nom: 'Piquier', emoji: '🔱', pv: 180, deg: 13, cad: 1.0, portee: 52, vit: 46, cout: 90, contre: { chevalier: 2.6, champion: 1.8 } },
    chevalier: { nom: 'Chevalier', emoji: '🐎', pv: 280, deg: 30, cad: 1.0, portee: 40, vit: 125, cout: 150, contre: { archer: 1.8, catapulte: 1.8 } },
    catapulte: { nom: 'Catapulte', emoji: '🪨', pv: 160, deg: 45, cad: 3.2, portee: 430, vit: 30, cout: 220, tir: 'pierre', zone: 70, chateau: 3 },
    champion: { nom: 'Champion', emoji: '👑', pv: 750, deg: 46, cad: 1.05, portee: 46, vit: 44, cout: 400, zone: 45 }
  };
  var ORDRE = ['soldat', 'archer', 'piquier', 'chevalier', 'catapulte', 'champion'];
  var TOUR = [null, { deg: 14, cad: 1.0, portee: 380 }, { deg: 22, cad: 0.8, portee: 430, prix: 200 }, { deg: 30, cad: 0.6, portee: 480, prix: 350, double: true }];
  var MINE = [0, 0, 150, 250, 400]; // prix pour passer au niveau n
  var POUVOIRS = {
    pluie: { nom: 'Pluie de flèches', emoji: '☔', cout: 120, recharge: 14 },
    huile: { nom: 'Huile bouillante', emoji: '🔥', cout: 100, recharge: 18 },
    reparer: { nom: 'Réparer', emoji: '🔨', cout: 150, recharge: 22 }
  };

  function creer(api) {
    F.viderAnims();
    var sonOn = function () { return api.params().son !== false; };
    F.sonActif = sonOn;
    var L = F.creerLien(api);
    var PV = window.CHATEAUX_PV || 3000;
    var S = {
      etat: 'compte', t0: 0, unites: [], tirs: [], particules: new F.Particules(), textes: [], secousse: 0,
      gagnant: -1, idSuiv: 1, banniere: null, assaut: false, duree: 0, nuages: []
    };
    if (window.CHATEAUX_DEBUG) window.CHATEAUX_S = S;
    var fondCache = null;
    for (var n = 0; n < 6; n++) S.nuages.push({ x: F.alea(0, 1600), y: F.alea(170, 380), s: F.alea(0.6, 1.3), v: F.alea(8, 22) });

    // ---------- Joueurs ----------
    L.initialiser({});
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    if (L.joueurs[0].couleur === L.joueurs[1].couleur) L.joueurs[1].couleur = L.joueurs[1].couleur === MENTHE ? CORAIL : MENTHE;
    if (window.CHATEAUX_IA) { L.joueurs[1].robot = true; if (window.CHATEAUX_IA === 2) L.joueurs[0].robot = true; }
    function J(i) { return L.joueurs[i]; }
    L.stats = function (P) { return { texte: '💰 ' + Math.floor(P.or) + ' · 🏰 ' + Math.ceil(P.pv) + ' PV' }; };

    // ---------- Sons ----------
    var audio = null, sortie = null, bruitBuf = null, derniers = {};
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
    function souffle(duree, vol, freq, q, debut, type) {
      var a = ac(); if (!a) return;
      if (!bruitBuf) { bruitBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); var d = bruitBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      var t0 = a.currentTime + (debut || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = bruitBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
      s.connect(f); f.connect(g); g.connect(sortie); s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.02);
    }
    function limite(nom, ms) { var now = performance.now(); if (now - (derniers[nom] || 0) < ms) return false; derniers[nom] = now; return true; }
    var sons = {
      epee: function () { if (!limite('epee', 70)) return; bip(1800 + Math.random() * 1400, 0.08, 'triangle', 0.05); souffle(0.06, 0.12, 4000, 3); },
      fleche: function () { if (!limite('fleche', 60)) return; souffle(0.18, 0.08, 2500, 2); },
      pierre: function () { souffle(0.5, 0.45, 200, 0.7, 0, 'lowpass'); bip(70, 0.35, 'sine', 0.4, 35); },
      impact: function () { if (!limite('impact', 120)) return; souffle(0.25, 0.3, 300, 0.8, 0, 'lowpass'); bip(90, 0.2, 'sine', 0.25, 45); },
      cor: function (i) { var f = i ? 233 : 262; bip(f, 0.22, 'sawtooth', 0.06); bip(f * 1.5, 0.3, 'sawtooth', 0.06, null, 0.16); },
      piece: function () { if (!limite('piece', 90)) return; bip(1568, 0.06, 'square', 0.04); bip(2093, 0.12, 'square', 0.04, null, 0.06); },
      refus: function () { bip(180, 0.15, 'square', 0.06); },
      mort: function () { if (!limite('mort', 90)) return; bip(300, 0.2, 'triangle', 0.06, 120); },
      pluie: function () { for (var k = 0; k < 8; k++) souffle(0.25, 0.1, 2800, 2, k * 0.06); },
      huile: function () { souffle(1.2, 0.35, 900, 0.5); bip(120, 0.6, 'sawtooth', 0.05, 60); },
      reparer: function () { [0, 0.15, 0.3].forEach(function (d) { bip(900, 0.05, 'square', 0.08, null, d); souffle(0.05, 0.15, 3000, 3, d); }); },
      amelio: function () { [0, 4, 7, 12].forEach(function (n, i) { bip(523 * Math.pow(2, n / 12), 0.18, 'square', 0.06, null, i * 0.08); }); },
      ecroulement: function () { souffle(2.5, 0.7, 180, 0.5, 0, 'lowpass'); bip(50, 1.5, 'sine', 0.5, 25); },
      victoire: function () {
        [[0, .14], [4, .14], [7, .14], [12, .3], [7, .14], [12, .6]].reduce(function (t, x) {
          bip(523 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'square', 0.07, null, t); bip(262 * Math.pow(2, x[0] / 12), x[1] + 0.1, 'triangle', 0.1, null, t); return t + x[1];
        }, 0);
      },
      compte: function (k) { bip(k ? 660 : 1320, k ? 0.12 : 0.35, 'square', 0.08); }
    };

    // ---------- Téléphones ----------
    function vibre(P, ms) { if (P && !P.robot) { var j = L.jDe(P); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); } }
    function listeBoutons(P) {
      var b = ORDRE.map(function (id) {
        var T = TROUPES[id];
        return { id: id, label: T.emoji, sous: T.nom + ' · ' + T.cout, desactive: P.or < T.cout };
      });
      var tl = P.tour + 1;
      b.push(TOUR[tl] ? { id: 'tour', label: '🗼', sous: 'Tour niv.' + tl + ' · ' + TOUR[tl].prix, desactive: P.or < TOUR[tl].prix, couleur: OR } : { id: 'tour', label: '🗼', sous: 'Tour max', desactive: true });
      var ml = P.mine + 1;
      b.push(MINE[ml] ? { id: 'mine', label: '⛏️', sous: 'Mine niv.' + ml + ' · ' + MINE[ml], desactive: P.or < MINE[ml], couleur: OR } : { id: 'mine', label: '⛏️', sous: 'Mine max', desactive: true });
      Object.keys(POUVOIRS).forEach(function (id) {
        var W = POUVOIRS[id], r = Math.ceil(P.recharge[id] - F.t);
        b.push({ id: id, couleur: '#a99bff', label: W.emoji, sous: r > 0 ? W.nom + ' · ' + r + ' s' : W.nom + ' · ' + W.cout, desactive: r > 0 || P.or < W.cout || (id === 'reparer' && P.pv >= PV) });
      });
      return b;
    }
    function signature(P) {
      return listeBoutons(P).map(function (b) { return b.desactive ? 0 : 1; }).join('') + P.tour + P.mine + Math.floor(P.or / 25) +
        Object.keys(POUVOIRS).map(function (id) { return Math.max(0, Math.ceil((P.recharge[id] - F.t) / 3)); }).join(',');
    }
    function majTelephones(force) {
      L.joueurs.forEach(function (P, i) {
        if (P.robot) return;
        var Q = J(1 - i);
        if (S.etat === 'fin') {
          if (P.finEnvoyee) return;
          P.finEnvoyee = true;
          var gagne = S.gagnant === i;
          L.demander(P, {
            emoji: gagne ? '🏆' : '🏚️', titre: gagne ? 'Victoire !' : Q.nom + ' a pris ton château…', fond: FOND_TEL,
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: MENTHE }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        var sig = signature(P);
        if (!force && (sig === P.sig || F.t - (P.envoi || 0) < 0.35)) return;
        P.sig = sig; P.envoi = F.t;
        L.ui(P, {
          texte: '💰 ' + Math.floor(P.or) + ' or  (+' + revenu(P) + '/s)', mode: 'manette', disposition: 'grille cuisine', fond: FOND_TEL,
          boutons: listeBoutons(P)
        });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvellePartie();
    }

    // ---------- Partie ----------
    function revenu(P) { return (12 + 6 * (P.mine - 1)) * (S.assaut ? 2 : 1); }
    function nouvellePartie() {
      L.joueurs.forEach(function (P) {
        P.or = window.CHATEAUX_OR || 150; P.pv = PV; P.tour = 1; P.mine = 1; P.recharge = { pluie: 0, huile: 0, reparer: 0 };
        P.tourT = 0; P.coup = 0; P.finEnvoyee = false; P.tues = 0; P.envoyes = 0; P.sig = null; P.iaT = 0; P.plan = null; P.dernierEnvoi = 0;
      });
      S.unites = []; S.tirs = []; S.textes = []; S.particules = new F.Particules(); S.gagnant = -1; S.banniere = null; S.assaut = false; S.duree = 0;
      S.etat = 'compte'; S.t0 = F.t; S.dernierCompte = 4;
      majTelephones(true);
    }
    function texteFlottant(x, y, txt, coul, taille) { S.textes.push({ x: x, y: y, txt: txt, coul: coul, t0: F.t, taille: taille || 30 }); }

    function action(i, id) {
      var P = J(i);
      if (S.etat !== 'jeu') return;
      var T = TROUPES[id], ok = false, x = FACE[i];
      if (T) {
        var nb = S.unites.filter(function (u) { return u.camp === i && !u.mort; }).length;
        if (P.or >= T.cout && nb < MAX_UNITES) {
          P.or -= T.cout; ok = true; P.envoyes++;
          S.unites.push({ id: S.idSuiv++, type: id, T: T, camp: i, x: x + (i ? 10 : -10), dy: F.alea(-14, 14), pv: T.pv, max: T.pv, cd: 0.3, anim: Math.random() * 6, frappe: -9, mort: false, mortT: 0 });
          sons.cor(i);
        } else if (nb >= MAX_UNITES) texteFlottant(x, SOL - 300, 'Armée au complet', CREME, 26);
      } else if (id === 'tour') {
        var tl = TOUR[P.tour + 1];
        if (tl && P.or >= tl.prix) { P.or -= tl.prix; P.tour++; ok = true; sons.amelio(); texteFlottant(i ? 1470 : 130, SOL - 420, 'Tour niveau ' + P.tour + ' !', OR, 34); S.particules.gerbe(i ? 1470 : 130, SOL - 400, 30, { couleurs: [OR, CREME, P.couleur], vmin: 100, vmax: 400, haut: 200, g: 500, vie: 1, forme: 'etoile', tmin: 5, tmax: 10 }); }
      } else if (id === 'mine') {
        var pm = MINE[P.mine + 1];
        if (pm && P.or >= pm) { P.or -= pm; P.mine++; ok = true; sons.amelio(); texteFlottant(i ? 1470 : 130, SOL - 250, '⛏️ +' + revenu(P) + ' or/s', OR, 32); }
      } else if (POUVOIRS[id]) {
        var W = POUVOIRS[id];
        if (P.or >= W.cout && F.t >= P.recharge[id] && !(id === 'reparer' && P.pv >= PV)) {
          P.or -= W.cout; P.recharge[id] = F.t + W.recharge; ok = true;
          pouvoir(i, id);
        }
      }
      if (!ok) { sons.refus(); vibre(P, 60); }
      else vibre(P, 25);
      majTelephones(true);
    }

    function pouvoir(i, id) {
      var P = J(i), dir = i ? -1 : 1;
      if (id === 'pluie') {
        // Vise le groupe d'ennemis le plus dense
        var ennemis = S.unites.filter(function (u) { return u.camp !== i && !u.mort; }), cible = 800, best = -1;
        ennemis.forEach(function (u) { var n = ennemis.filter(function (v) { return Math.abs(v.x - u.x) < 160; }).length; if (n > best) { best = n; cible = u.x; } });
        if (!ennemis.length) cible = 800 + dir * 200;
        for (var k = 0; k < 34; k++) S.tirs.push({ type: 'pluie', x0: cible + F.alea(-170, 170), y0: -40 - k * 12, x1: cible + F.alea(-170, 170), y1: SOL + F.alea(-10, 10), t0: F.t + k * 0.02, duree: 0.7, camp: i });
        setTimeout(function () {
          if (L.arrete) return;
          S.unites.forEach(function (u) { if (u.camp !== i && !u.mort && Math.abs(u.x - cible) < 180) blesser(u, 75, i); });
        }, 800);
        sons.pluie();
        texteFlottant(cible, SOL - 320, '☔ Pluie de flèches !', P.couleur, 36);
      } else if (id === 'huile') {
        var x0 = FACE[i];
        for (var q = 0; q < 70; q++) S.particules.ajouter(x0 + dir * F.alea(0, 300), SOL - F.alea(200, 300), { vx: dir * F.alea(20, 120), vy: F.alea(100, 300), g: 900, vie: F.alea(0.6, 1.2), taille: F.alea(8, 18), couleur: F.choisir(['#ff9f1c', '#ffd166', '#e85d04', '#5c3d1e']) });
        setTimeout(function () {
          if (L.arrete) return;
          S.unites.forEach(function (u) { if (u.camp !== i && !u.mort && Math.abs(u.x - x0) < 320) blesser(u, 140, i); });
          S.secousse = 10;
        }, 450);
        sons.huile();
        texteFlottant(x0 + dir * 150, SOL - 350, '🔥 Huile bouillante !', P.couleur, 36);
      } else if (id === 'reparer') {
        P.pv = Math.min(PV, P.pv + 350);
        sons.reparer();
        texteFlottant(i ? 1470 : 130, SOL - 330, '🔨 +350 PV', MENTHE, 36);
        S.particules.gerbe(i ? 1470 : 130, SOL - 200, 24, { couleurs: [MENTHE, CREME], vmin: 80, vmax: 300, haut: 200, g: 300, vie: 1, forme: 'etoile' });
      }
    }

    // ---------- Combats ----------
    function blesser(u, deg, parCamp) {
      if (u.mort) return;
      u.pv -= deg; u.touche = F.t;
      if (u.pv <= 0) {
        u.mort = true; u.mortT = F.t;
        var P = J(parCamp), prime = Math.round(u.T.cout * 0.4);
        P.or += prime; P.tues++;
        texteFlottant(u.x, SOL - 150, '+' + prime, OR, 28);
        S.particules.gerbe(u.x, SOL - 50, 10, { couleurs: [J(u.camp).couleur, '#ddd'], vmin: 60, vmax: 260, haut: 200, g: 900, vie: 0.8, tmin: 3, tmax: 7 });
        sons.mort(); sons.piece();
      }
    }
    function blesserChateau(c, deg, parCamp) {
      var P = J(c);
      if (P.pv <= 0) return;
      P.pv -= deg; P.coup = F.t;
      S.secousse = Math.max(S.secousse, Math.min(10, deg / 6));
      sons.impact();
      S.particules.gerbe(FACE[c] + (c ? 20 : -20), SOL - F.alea(60, 240), 6, { couleurs: ['#8d8d99', '#b8b8c4', '#5a5a66'], vmin: 80, vmax: 300, haut: 150, g: 900, vie: 0.8, tmin: 4, tmax: 9 });
      if (P.pv <= 0) { P.pv = 0; victoire(1 - c); }
    }
    function multiplicateur(attaquant, cible) { return (attaquant.T.contre && attaquant.T.contre[cible.type]) || 1; }

    function majUnites(dt) {
      var vivants = S.unites.filter(function (u) { return !u.mort; });
      vivants.forEach(function (u) {
        var dir = u.camp ? -1 : 1, T = u.T, cible = null, dmin = 1e9;
        vivants.forEach(function (e) {
          if (e.camp === u.camp || e.mort) return;
          var d = (e.x - u.x) * dir;
          if (d > -12 && d < dmin) { dmin = d; cible = e; }
        });
        var dChateau = (FACE[1 - u.camp] - u.x) * dir;
        u.cd -= dt;
        var portee = T.portee;
        // La catapulte préfère le château quand elle peut l'atteindre
        var visee = null;
        if (T.chateau && dChateau <= portee) visee = 'chateau';
        else if (cible && dmin <= portee) visee = cible;
        else if (dChateau <= portee) visee = 'chateau';
        if (visee) {
          if (u.cd <= 0) {
            u.cd = T.cad; u.frappe = F.t;
            var mult = visee === 'chateau' ? (T.chateau || 1) : multiplicateur(u, visee);
            var deg = T.deg * mult;
            if (T.tir) {
              var x1 = visee === 'chateau' ? FACE[1 - u.camp] + dir * 30 : visee.x, y1 = visee === 'chateau' ? SOL - F.alea(80, 200) : SOL - 50;
              S.tirs.push({ type: T.tir, x0: u.x + dir * 20, y0: SOL - (T.tir === 'pierre' ? 110 : 70), x1: x1, y1: y1, t0: F.t, duree: T.tir === 'pierre' ? 1.1 : Math.max(0.25, Math.abs(x1 - u.x) / 900), cible: visee, deg: deg, camp: u.camp, zone: T.zone });
              if (T.tir === 'fleche') sons.fleche(); else souffle(0.3, 0.2, 400, 1);
            } else {
              if (visee === 'chateau') blesserChateau(1 - u.camp, deg, u.camp);
              else {
                blesser(visee, deg, u.camp);
                if (T.zone) vivants.forEach(function (e) { if (e !== visee && e.camp !== u.camp && !e.mort && Math.abs(e.x - visee.x) < T.zone) blesser(e, deg * 0.5, u.camp); });
                if (mult > 1) texteFlottant(visee.x, SOL - 170, 'Efficace !', OR, 24);
              }
              sons.epee();
            }
          }
        } else {
          // Avance, sauf si un ennemi proche bloque (corps à corps)
          var stop = cible && dmin < 26;
          if (!stop) { u.x += dir * T.vit * dt; u.anim += dt * T.vit / 9; }
        }
      });
      // Nettoyage des morts (après une petite animation)
      S.unites = S.unites.filter(function (u) { return !u.mort || F.t - u.mortT < 1; });
    }

    function majTours(dt) {
      [0, 1].forEach(function (i) {
        var P = J(i), N = TOUR[P.tour], dir = i ? -1 : 1, tx = i ? 1470 : 130;
        if (F.t < P.tourT) return;
        var cibles = S.unites.filter(function (u) { return u.camp !== i && !u.mort && (u.x - FACE[i]) * dir < N.portee; })
          .sort(function (a, b) { return (a.x - b.x) * dir; });
        if (!cibles.length) return;
        P.tourT = F.t + N.cad;
        cibles.slice(0, N.double ? 2 : 1).forEach(function (c) {
          S.tirs.push({ type: 'fleche', x0: tx, y0: SOL - 400, x1: c.x, y1: SOL - 50, t0: F.t, duree: 0.45, cible: c, deg: N.deg, camp: i, tour: true });
        });
        sons.fleche();
      });
    }

    function majTirs() {
      for (var k = S.tirs.length - 1; k >= 0; k--) {
        var p = S.tirs[k], t = (F.t - p.t0) / p.duree;
        if (t < 1) continue;
        S.tirs.splice(k, 1);
        if (p.type === 'pluie') { S.particules.gerbe(p.x1, p.y1, 2, { couleur: '#c9a36b', vmin: 30, vmax: 90, haut: 80, g: 600, vie: 0.4, tmin: 2, tmax: 4 }); continue; }
        if (p.type === 'pierre') {
          sons.pierre(); S.secousse = Math.max(S.secousse, 7);
          S.particules.gerbe(p.x1, p.y1, 16, { couleurs: ['#8a7f73', '#5d544b', '#c2a77f'], vmin: 100, vmax: 420, haut: 250, g: 1000, vie: 0.9, tmin: 4, tmax: 10 });
          if (p.cible === 'chateau') blesserChateau(1 - p.camp, p.deg, p.camp);
          else S.unites.forEach(function (u) { if (u.camp !== p.camp && !u.mort && Math.abs(u.x - p.x1) < p.zone) blesser(u, p.deg, p.camp); });
          continue;
        }
        if (p.cible === 'chateau') blesserChateau(1 - p.camp, p.deg, p.camp);
        else if (p.cible && !p.cible.mort) blesser(p.cible, p.deg, p.camp);
      }
    }

    function victoire(g) {
      if (S.etat !== 'jeu') return;
      S.etat = 'chute'; S.t0 = F.t; S.gagnant = g;
      sons.ecroulement(); S.secousse = 30;
      var x = g ? 130 : 1470;
      for (var k = 0; k < 90; k++) S.particules.ajouter(x + F.alea(-110, 110), SOL - F.alea(0, 420), { vx: F.alea(-300, 300), vy: F.alea(-500, 0), g: 900, vie: F.alea(1, 2.2), taille: F.alea(8, 22), couleur: F.choisir(['#8d8d99', '#b8b8c4', '#5a5a66', J(1 - g).couleur]) });
      vibre(J(g), [60, 40, 160]); vibre(J(1 - g), 700);
      S.banniere = { texte: J(g).nom + ' prend le château !', couleur: J(g).couleur, t0: F.t, duree: 2.6 };
      setTimeout(function () { if (L.arrete) return; S.etat = 'fin'; S.t0 = F.t; sons.victoire(); majTelephones(true); }, 2800);
    }

    // ---------- Robot ----------
    function robot(i) {
      var P = J(i), Q = J(1 - i), dir = i ? -1 : 1;
      if (F.t < P.iaT) return;
      P.iaT = F.t + F.alea(0.6, 1.2);
      var ennemis = S.unites.filter(function (u) { return u.camp !== i && !u.mort; });
      var proches = ennemis.filter(function (u) { return (u.x - FACE[i]) * dir < 330; });
      if (proches.length >= 3 && F.t >= P.recharge.huile && P.or >= 100) return action(i, 'huile');
      if (ennemis.length >= 4 && F.t >= P.recharge.pluie && P.or >= 120 && Math.random() < 0.5) return action(i, 'pluie');
      if (P.pv < PV * 0.5 && F.t >= P.recharge.reparer && P.or >= 150) return action(i, 'reparer');
      var miens = S.unites.filter(function (u) { return u.camp === i && !u.mort; }).length;
      if (P.mine < 4 && P.or >= MINE[P.mine + 1] && S.duree > 15 && miens >= 2 && Math.random() < 0.35) return action(i, 'mine');
      if (TOUR[P.tour + 1] && P.or >= TOUR[P.tour + 1].prix + 60 && (S.duree > 45 || proches.length >= 2) && Math.random() < 0.25) return action(i, 'tour');
      if (!P.plan) {
        var cav = ennemis.filter(function (u) { return u.type === 'chevalier' || u.type === 'champion'; }).length;
        P.plan = cav >= 2 ? 'piquier' : F.choisir(['soldat', 'soldat', 'archer', 'archer', 'piquier', 'chevalier', 'chevalier', 'catapulte', 'champion']);
      }
      if (P.or >= TROUPES[P.plan].cout) { var p = P.plan; P.plan = null; action(i, p); }
    }

    // ---------- Boucle ----------
    function maj(dt) {
      if (S.etat === 'compte') {
        var reste = 3 - (F.t - S.t0), k = Math.ceil(reste);
        if (k < S.dernierCompte && k >= 0) { S.dernierCompte = k; sons.compte(k); }
        if (reste <= 0) { S.etat = 'jeu'; S.banniere = { texte: 'Aux armes !', couleur: OR, t0: F.t, duree: 1.2 }; }
        return;
      }
      if (S.etat !== 'jeu' && S.etat !== 'chute') return;
      if (S.etat === 'jeu') {
        S.duree += dt;
        if (!S.assaut && S.duree > 240) { S.assaut = true; S.banniere = { texte: 'Assaut final !', sous: 'L\'or rentre deux fois plus vite', couleur: CORAIL, t0: F.t, duree: 2.2 }; sons.cor(0); sons.cor(1); }
        L.joueurs.forEach(function (P, i) { P.or += revenu(P) * dt; if (P.robot) robot(i); });
      }
      majUnites(dt); majTours(dt); majTirs();
      majTelephones(false);
    }

    // ---------- Dessin ----------
    function dessinerFond(c) {
      var g = c.createLinearGradient(0, 0, 0, SOL);
      g.addColorStop(0, '#3d6fb6'); g.addColorStop(0.6, '#8ec5e8'); g.addColorStop(1, '#d8eef5');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = 'rgba(255,250,220,.9)'; c.beginPath(); c.arc(1180, 230, 60, 0, 7); c.fill();
      // Collines lointaines
      c.fillStyle = '#7aa88a';
      c.beginPath(); c.moveTo(0, SOL - 120);
      for (var x = 0; x <= 1600; x += 40) c.lineTo(x, SOL - 140 - 50 * Math.sin(x * 0.004 + 1) - 25 * Math.sin(x * 0.013));
      c.lineTo(1600, SOL); c.lineTo(0, SOL); c.fill();
      // Petit village au loin
      [[560, 0.7], [640, 0.6], [980, 0.65], [1050, 0.55]].forEach(function (m) {
        var mx = m[0], s = m[1], y = SOL - 150 - 40 * Math.sin(mx * 0.004 + 1);
        c.fillStyle = '#e8dcc5'; c.fillRect(mx, y - 40 * s, 50 * s, 40 * s);
        c.fillStyle = '#b5543c'; c.beginPath(); c.moveTo(mx - 6 * s, y - 40 * s); c.lineTo(mx + 25 * s, y - 70 * s); c.lineTo(mx + 56 * s, y - 40 * s); c.fill();
      });
      c.fillStyle = '#5f9a5c';
      c.beginPath(); c.moveTo(0, SOL - 50);
      for (var x2 = 0; x2 <= 1600; x2 += 40) c.lineTo(x2, SOL - 60 - 22 * Math.sin(x2 * 0.007) - 10 * Math.sin(x2 * 0.03));
      c.lineTo(1600, SOL); c.lineTo(0, SOL); c.fill();
      // Arbres
      for (var a = 0; a < 14; a++) {
        var ax = 280 + a * 80 + (a * 37) % 30, ay = SOL - 45 - (a * 13) % 20;
        c.fillStyle = '#6b4a2b'; c.fillRect(ax - 4, ay - 10, 8, 22);
        c.fillStyle = a % 2 ? '#3f7d45' : '#4c8c4f'; c.beginPath(); c.arc(ax, ay - 26, 22, 0, 7); c.fill();
      }
      // Route
      var gs = c.createLinearGradient(0, SOL, 0, 900);
      gs.addColorStop(0, '#6aa84f'); gs.addColorStop(1, '#3f6e31');
      c.fillStyle = gs; c.fillRect(0, SOL - 10, 1600, 900 - SOL + 10);
      c.fillStyle = '#c9a76b'; c.fillRect(0, SOL - 6, 1600, 40);
      c.fillStyle = 'rgba(120,90,50,.25)';
      for (var p = 0; p < 50; p++) { c.beginPath(); c.ellipse((p * 331) % 1600, SOL + 4 + (p * 17) % 26, 8 + p % 4 * 3, 2.5, 0, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.08)';
      for (var h = 0; h < 120; h++) c.fillRect((h * 211) % 1600, SOL + 44 + (h * 29) % 110, 3, 8);
    }

    function chateau(c, i) {
      var P = J(i), x = i ? 1470 : 130, dir = i ? -1 : 1, col = P.couleur;
      var effondre = S.etat !== 'jeu' && S.etat !== 'compte' && S.gagnant === 1 - i ? Math.min(1, (F.t - S.t0) / 1.6) : 0;
      var choc = F.t - P.coup < 0.15 ? 4 : 0;
      c.save(); c.translate(x + F.alea(-choc, choc), SOL + effondre * 260);
      if (effondre) c.rotate(dir * -effondre * 0.15);
      var pierre = '#a9a9b6', ombre = '#7c7c8c';
      // Muraille
      c.fillStyle = pierre; c.fillRect(-90, -200, 180, 200);
      c.fillStyle = ombre; c.fillRect(-90, -200, 180, 14);
      for (var k = -90; k < 90; k += 30) { c.fillStyle = pierre; c.fillRect(k, -222, 18, 24); }
      // Porte
      c.fillStyle = '#4a2f1a'; c.beginPath(); c.moveTo(dir * 40, 0); c.lineTo(dir * 40, -70); c.arc(dir * 70, -70, 30, Math.PI, 0); c.lineTo(dir * 100, 0); c.fill();
      // Donjon (tour qui tire)
      var niv = P.tour, th = 400 + (niv - 1) * 30;
      c.fillStyle = pierre; c.fillRect(-55, -th, 110, th);
      c.fillStyle = ombre; c.fillRect(25, -th, 30, th);
      for (var q = -55; q < 55; q += 27) { c.fillStyle = pierre; c.fillRect(q, -th - 26, 17, 28); }
      // Joints de pierres
      c.strokeStyle = 'rgba(70,70,85,.35)'; c.lineWidth = 2;
      for (var r = 20; r < th; r += 28) { c.beginPath(); c.moveTo(-55, -r); c.lineTo(55, -r); c.stroke(); }
      // Meurtrière et fenêtre
      c.fillStyle = '#2b2b38'; F.rr(c, -10, -th + 50, 20, 44, 8); c.fill(); F.rr(c, -8, -th / 2, 16, 34, 6); c.fill();
      // Étoiles de niveau
      for (var s = 0; s < niv; s++) { c.fillStyle = OR; F.etoile ? F.etoile(c, -20 + s * 20, -th + 120, 8, 0) : c.fillRect(-24 + s * 20, -th + 112, 12, 12); }
      // Drapeau
      c.strokeStyle = '#4a2f1a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -th - 26); c.lineTo(0, -th - 110); c.stroke();
      var ond = Math.sin(F.t * 6 + i) * 6;
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -th - 108); c.quadraticCurveTo(dir * 40, -th - 100 + ond, dir * 80, -th - 92); c.lineTo(0, -th - 70); c.fill();
      // Bannière sur la muraille
      c.fillStyle = col; c.fillRect(-20, -186, 40, 70); c.beginPath(); c.moveTo(-20, -116); c.lineTo(0, -100); c.lineTo(20, -116); c.fill();
      // Fissures quand il est abîmé
      var abime = 1 - P.pv / PV;
      if (abime > 0.3) { c.strokeStyle = '#3a3a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -th + 160); c.lineTo(-10, -th + 200); c.lineTo(-25, -th + 240); c.stroke(); }
      if (abime > 0.6) { c.beginPath(); c.moveTo(30, -150); c.lineTo(50, -110); c.lineTo(35, -70); c.stroke(); c.beginPath(); c.moveTo(-70, -190); c.lineTo(-50, -150); c.stroke(); }
      c.restore();
      if (abime > 0.6 && Math.random() < 0.3 && !effondre) S.particules.ajouter(x + F.alea(-40, 40), SOL - 300, { vx: F.alea(-10, 10), vy: -F.alea(40, 90), g: -20, vie: 2, taille: F.alea(10, 20), couleur: 'rgba(80,80,90,.5)' });
    }

    function unite(c, u) {
      var col = J(u.camp).couleur, dir = u.camp ? -1 : 1, T = u.T;
      var a = u.mort ? Math.max(0, 1 - (F.t - u.mortT)) : 1;
      var pas = Math.sin(u.anim), frappe = F.t - u.frappe < 0.25 ? Math.sin((F.t - u.frappe) / 0.25 * Math.PI) : 0;
      var blanc = u.touche && F.t - u.touche < 0.08;
      c.save(); c.globalAlpha = a; c.translate(u.x, SOL + u.dy * 0.4); c.scale(dir, 1);
      if (u.mort) { c.rotate(-(F.t - u.mortT) * 3 > -1.4 ? -(F.t - u.mortT) * 3 : -1.4); }
      c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 2, u.type === 'chevalier' || u.type === 'catapulte' ? 46 : 22, 6, 0, 0, 7); c.fill();
      var peau = '#f0c08a', metal = '#c7ccd6', fonce = '#3b2b22';
      if (u.type === 'catapulte') {
        c.fillStyle = '#7a4e2a'; c.fillRect(-44, -30, 88, 14);
        c.fillStyle = '#4a2f1a'; [-30, 30].forEach(function (rx) { c.beginPath(); c.arc(rx, -10, 14, 0, 7); c.fill(); });
        c.fillStyle = '#8a5a30'; c.fillRect(-6, -70, 12, 44);
        var bras = -1.1 + frappe * 1.6;
        c.save(); c.translate(0, -60); c.rotate(bras); c.fillStyle = '#a06a38'; c.fillRect(-70, -5, 80, 10); c.fillStyle = '#5d544b'; c.beginPath(); c.arc(-68, -8, 12, 0, 7); c.fill(); c.restore();
        c.fillStyle = col; c.fillRect(-44, -36, 88, 6);
        // Servant
        c.fillStyle = col; F.rr(c, -62, -52, 18, 32, 6); c.fill(); c.fillStyle = peau; c.beginPath(); c.arc(-53, -60, 9, 0, 7); c.fill();
      } else {
        var grand = u.type === 'champion' ? 1.45 : 1;
        c.scale(grand, grand);
        if (u.type === 'chevalier') {
          // Cheval
          c.fillStyle = '#e9e2d0';
          F.rr(c, -36, -58, 70, 30, 14); c.fill();
          c.save(); c.translate(30, -54); c.rotate(-0.6); F.rr(c, 0, -10, 30, 16, 8); c.fill(); c.restore();
          c.beginPath(); c.arc(56, -74, 11, 0, 7); c.fill();
          c.fillStyle = '#d8cfb8';
          [-28, -16, 18, 28].forEach(function (lx, k) { c.save(); c.translate(lx, -32); c.rotate(Math.sin(u.anim + k * 1.6) * 0.5); c.fillRect(-3, 0, 7, 32); c.restore(); });
          c.fillStyle = col; c.fillRect(-30, -60, 46, 22);
          c.translate(0, -42);
        } else {
          // Jambes
          c.strokeStyle = fonce; c.lineWidth = 7; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-4, -28); c.lineTo(-4 + pas * 8, -2); c.moveTo(4, -28); c.lineTo(4 - pas * 8, -2); c.stroke();
        }
        // Corps
        c.fillStyle = blanc ? '#fff' : col; F.rr(c, -14, -62, 28, 36, 8); c.fill();
        c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-14, -34, 28, 6);
        // Tête et casque
        c.fillStyle = peau; c.beginPath(); c.arc(2, -74, 12, 0, 7); c.fill();
        c.fillStyle = u.type === 'archer' ? F.assombrir(col, 0.3) : metal;
        c.beginPath(); c.arc(2, -78, 13, Math.PI, 0); c.fill();
        if (u.type === 'champion') { c.fillStyle = OR; c.beginPath(); c.moveTo(-10, -88); c.lineTo(-8, -100); c.lineTo(-2, -92); c.lineTo(2, -102); c.lineTo(6, -92); c.lineTo(12, -100); c.lineTo(14, -88); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(-14, -60); c.lineTo(-28, -20); c.lineTo(-8, -28); c.fill(); }
        c.fillStyle = '#222'; c.beginPath(); c.arc(8, -75, 2, 0, 7); c.fill();
        // Arme
        c.save(); c.translate(10, -50);
        if (u.type === 'archer') {
          c.strokeStyle = '#7a4e2a'; c.lineWidth = 4; c.beginPath(); c.arc(8, 0, 20, -1.3, 1.3); c.stroke();
          c.strokeStyle = '#eee'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(8 + 20 * Math.cos(-1.3), 20 * Math.sin(-1.3)); c.lineTo(8 - frappe * 10, 0); c.lineTo(8 + 20 * Math.cos(1.3), 20 * Math.sin(1.3)); c.stroke();
        } else if (u.type === 'piquier' || u.type === 'chevalier') {
          c.rotate(u.type === 'chevalier' ? 0.05 : -0.25 + frappe * 0.35);
          c.translate(frappe * 14, 0);
          c.fillStyle = '#7a4e2a'; c.fillRect(-16, -3, u.type === 'chevalier' ? 80 : 70, 6);
          c.fillStyle = metal; c.beginPath(); var bout = u.type === 'chevalier' ? 64 : 54; c.moveTo(bout, -6); c.lineTo(bout + 16, 0); c.lineTo(bout, 6); c.fill();
        } else {
          c.rotate(-1.2 + frappe * 1.9);
          c.fillStyle = '#7a4e2a'; c.fillRect(-2, -4, 10, 8);
          c.fillStyle = metal; c.fillRect(8, -3, u.type === 'champion' ? 44 : 32, 6);
          c.fillStyle = OR; c.fillRect(6, -8, 4, 16);
        }
        c.restore();
        // Bouclier
        if (u.type === 'soldat' || u.type === 'piquier' || u.type === 'champion') { c.fillStyle = F.assombrir(col, 0.25); F.rr(c, -22, -60, 16, 28, 6); c.fill(); c.fillStyle = OR; c.beginPath(); c.arc(-14, -46, 3, 0, 7); c.fill(); }
      }
      c.restore();
      // Barre de vie
      if (!u.mort && u.pv < u.max) {
        var w = u.type === 'champion' || u.type === 'chevalier' || u.type === 'catapulte' ? 60 : 36, h = u.type === 'champion' ? 160 : u.type === 'chevalier' ? 140 : 104;
        c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(u.x - w / 2, SOL - h, w, 6);
        c.fillStyle = J(u.camp).couleur; c.fillRect(u.x - w / 2, SOL - h, w * Math.max(0, u.pv / u.max), 6);
      }
    }

    function tirsDessin(c) {
      S.tirs.forEach(function (p) {
        var t = (F.t - p.t0) / p.duree;
        if (t < 0 || t > 1) return;
        var haut = p.type === 'pierre' ? 260 : p.type === 'pluie' ? 0 : 70 + Math.abs(p.x1 - p.x0) * 0.12;
        var x = F.lerp(p.x0, p.x1, t), y = F.lerp(p.y0, p.y1, t) - Math.sin(t * Math.PI) * haut;
        var t2 = Math.min(1, t + 0.03), x2 = F.lerp(p.x0, p.x1, t2), y2 = F.lerp(p.y0, p.y1, t2) - Math.sin(t2 * Math.PI) * haut;
        if (p.type === 'pierre') {
          c.fillStyle = '#6d645a'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(x - 4, y - 4, 5, 0, 7); c.fill();
        } else {
          var ang = Math.atan2(y2 - y, x2 - x);
          c.save(); c.translate(x, y); c.rotate(ang);
          c.strokeStyle = '#5a3d22'; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, 0); c.lineTo(10, 0); c.stroke();
          c.fillStyle = '#ddd'; c.beginPath(); c.moveTo(10, -4); c.lineTo(18, 0); c.lineTo(10, 4); c.fill();
          c.fillStyle = J(p.camp).couleur; c.fillRect(-20, -3, 6, 6);
          c.restore();
        }
      });
    }

    function hud(c) {
      [0, 1].forEach(function (i) {
        var P = J(i), x = i ? 1560 : 40, al = i ? 'right' : 'left', dir = i ? -1 : 1;
        texteAjuste(c, P.nom + (P.robot ? ' 🤖' : ''), x, 46, 420, 40, CREME, al);
        // Barre de vie du château
        var bw = 520, bx = i ? x - bw : x, f = P.pv / PV;
        c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, bx, 76, bw, 26, 13); c.fill();
        c.fillStyle = f > 0.5 ? P.couleur : f > 0.25 ? OR : CORAIL;
        if (f > 0) { F.rr(c, i ? bx + bw * (1 - f) : bx, 76, bw * f, 26, 13); c.fill(); }
        F.texte(c, '🏰 ' + Math.ceil(P.pv), bx + bw / 2, 90, 20, CREME, { contour: 'rgba(0,0,0,.6)', epaisseur: 4 });
        F.texte(c, '💰 ' + Math.floor(P.or), x, 136, 40, OR, { contour: 'rgba(0,0,0,.55)', align: al });
        F.texte(c, '+' + revenu(P) + '/s', x + dir * 170, 140, 24, CREME, { contour: 'rgba(0,0,0,.5)', align: al, poids: 600 });
        var nb = S.unites.filter(function (u) { return u.camp === i && !u.mort; }).length;
        F.texte(c, '⚔️ ' + nb, x + dir * 280, 140, 24, CREME, { contour: 'rgba(0,0,0,.5)', align: al, poids: 600 });
        if (!P.robot && !L.connecte(P)) F.texte(c, '📵 déconnecté', x, 180, 22, CORAIL, { contour: false, align: al });
      });
      var m = Math.floor(S.duree / 60), s = Math.floor(S.duree % 60);
      F.texte(c, m + ':' + (s < 10 ? '0' : '') + s, 800, 50, 34, CREME, { contour: 'rgba(0,0,0,.45)' });
      if (S.assaut) F.texte(c, '⚔️ Assaut final', 800, 92, 24, CORAIL, { contour: 'rgba(0,0,0,.5)' });
    }
    function texteAjuste(c, txt, x, y, largeur, taille, couleur, align) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: 'rgba(0,0,0,.45)', align: align });
    }
    function textesDessin(c, dt) {
      for (var k = S.textes.length - 1; k >= 0; k--) {
        var q = S.textes[k], t = F.t - q.t0;
        if (t > 1.3) { S.textes.splice(k, 1); continue; }
        c.save(); c.globalAlpha = Math.min(1, (1.3 - t) * 2);
        F.texte(c, q.txt, q.x, q.y - t * 60, q.taille, q.coul, { contour: 'rgba(0,0,0,.6)' });
        c.restore();
      }
    }
    function compteDessin(c) {
      if (S.etat !== 'compte') return;
      var reste = 3 - (F.t - S.t0), k = Math.ceil(reste);
      if (k > 3 || reste <= 0) return;
      var f = reste - Math.floor(reste);
      c.save(); c.globalAlpha = Math.min(1, f * 1.6); c.translate(800, 380); var s = 0.8 + 0.6 * f; c.scale(s, s);
      F.texte(c, String(k), 0, 0, 140, CREME, { contour: 'rgba(0,0,0,.5)' });
      c.restore();
      F.texte(c, 'Envoie tes troupes depuis le téléphone, défends ta tour !', 800, 520, 34, CREME, { contour: 'rgba(0,0,0,.6)' });
    }
    function banniereDessin(c) {
      var b = S.banniere; if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.25), sortie2 = Math.max(0, (t - (b.duree - 0.3)) / 0.3), s = F.ease.back(e);
      c.save(); c.globalAlpha = 1 - sortie2; c.translate(800, 360); c.rotate(-0.03); c.scale(s, s);
      c.fillStyle = 'rgba(0,0,0,.4)'; F.rr(c, -470, -74, 940, b.sous ? 160 : 130, 30); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -480, -86, 940, b.sous ? 160 : 130, 30); c.fill();
      texteAjuste(c, b.texte, -10, b.sous ? -24 : -22, 860, 76, NUIT, 'center');
      if (b.sous) texteAjuste(c, b.sous, -10, 42, 860, 30, NUIT, 'center');
      c.restore();
    }
    function finDessin(c) {
      if (S.etat !== 'fin') return;
      var P = J(S.gagnant), Q = J(1 - S.gagnant), a = Math.min(1, (F.t - S.t0) / 0.5);
      c.save(); c.globalAlpha = a * 0.78; c.fillStyle = NUIT; c.fillRect(0, 0, 1600, 900); c.restore();
      c.save(); c.globalAlpha = a;
      F.texte(c, '🏰', 800, 260, 140, CREME, { contour: false });
      texteAjuste(c, P.nom + ' gagne la guerre !', 800, 420, 1300, 92, P.couleur, 'center');
      var m = Math.floor(S.duree / 60), s = Math.floor(S.duree % 60);
      F.texte(c, 'en ' + m + ' min ' + (s < 10 ? '0' : '') + s + ' · ' + P.nom + ' : ' + P.tues + ' ennemis vaincus · ' + Q.nom + ' : ' + Q.tues, 800, 520, 32, CREME, { contour: false, poids: 600 });
      F.texte(c, L.joueurs.some(function (X) { return !X.robot; }) ? 'Revanche ou menu sur le téléphone' : '', 800, 620, 30, 'rgba(255,247,230,.7)', { contour: false, poids: 600 });
      c.restore();
      if (Math.random() < 0.5) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 220), g: 120, vie: 6, taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(dt, 0.05);
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      maj(dt);
      var sc = F.virtuel(c, W, H, NUIT);
      if (!fondCache || fondCache.w !== W || fondCache.h !== H) {
        var off = document.createElement('canvas'); off.width = Math.round(1600 * sc); off.height = Math.round(900 * sc);
        var oc = off.getContext('2d'); oc.scale(sc, sc); dessinerFond(oc);
        fondCache = { w: W, h: H, img: off };
      }
      var sx = 0, sy = 0;
      if (S.secousse > 0.3) { sx = F.alea(-1, 1) * S.secousse; sy = F.alea(-1, 1) * S.secousse; }
      S.secousse *= Math.pow(0.004, dt);
      c.save(); c.translate(sx, sy);
      c.drawImage(fondCache.img, 0, 0, 1600, 900);
      S.nuages.forEach(function (n) {
        n.x += n.v * dt; if (n.x > 1750) n.x = -150;
        c.fillStyle = 'rgba(255,255,255,.85)';
        [[0, 0, 40], [36, -12, 34], [70, 0, 38], [34, 10, 36]].forEach(function (b) { c.beginPath(); c.arc(n.x + b[0] * n.s, n.y + b[1] * n.s, b[2] * n.s, 0, 7); c.fill(); });
      });
      chateau(c, 0); chateau(c, 1);
      S.unites.slice().sort(function (a, b) { return a.dy - b.dy; }).forEach(function (u) { unite(c, u); });
      tirsDessin(c);
      S.particules.dessiner(c);
      textesDessin(c, dt);
      c.restore();
      hud(c);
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
        if (!P || P.robot || m.t !== 'bouton' || !m.appui) return;
        action(L.joueurs.indexOf(P), String(m.b));
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) { P.sig = null; P.finEnvoyee = false; majTelephones(true); }
        else L.arrivee(j, { emoji: '🍿', titre: 'Guerre en cours', texte: 'Regarde la télé ! Seuls deux seigneurs s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); if (audio) { try { audio.close(); } catch (e) {} } }
    };
  }

  Console.ajouterJeu({
    id: 'chateaux', nom: 'Guerre des Châteaux', emoji: '🏰', fond: 'linear-gradient(135deg,#3d6fb6,#5f9a5c)',
    description: 'Duel médiéval : envoie soldats, archers, chevaliers et catapultes sur la route, défends ta tour et rase le château de l\'autre.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
