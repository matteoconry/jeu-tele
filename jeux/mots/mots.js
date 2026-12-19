/*
 * Mots en duel — jeu de lettres à 2 joueurs (plateau de mots croisés, version à nous).
 * Le plateau 15 × 15 est sur la télé ; chaque joueur a 7 lettres SECRÈTES sur son téléphone.
 * Sur le téléphone, on touche ses lettres dans l'ordre et la case de départ (js/lettres.js) :
 * la télé montre le mot en direct, le vérifie dans le dictionnaire (jeux/mots/mots.txt) et compte les points.
 * Cases bonus : lettre ×2, lettre ×3, mot ×2, mot ×3. Les 7 lettres d'un coup : « Carton plein » +50.
 * Fin quand le sac est vide et qu'un joueur a posé toutes ses lettres, ou après 6 tours sans points d'affilée.
 * Sablier par tour au choix (1, 2 ou 3 min, ou sans limite).
 * Hooks de test : window.MOTS_SAC = lettres laissées dans le sac (fin rapide), window.MOTS_SABLIER = secondes (saute la question),
 * window.MOTS_RACK = premières lettres du joueur 1 (ex. 'MAISON?').
 */
(function (F) {
  'use strict';
  var N = 15, CASE = 56, PX = 800 - N * CASE / 2, PY = 450 - N * CASE / 2 + 8;
  var NUIT = '#0d1426', CREME = '#fff4dc', ENCRE = '#1b1b2f', OR = '#ffc857', VERT = '#80ed99', ROUGE = '#ff5d73';
  var FOND_TEL = 'linear-gradient(180deg,#1d2b55,#0d1426)';
  var COUL_BONUS = { T: '#ff5d73', D: '#ffa0b4', t: '#3a86ff', d: '#9bd3ff', '*': '#ffa0b4' };
  var NOM_BONUS = { T: ['MOT', '×3'], D: ['MOT', '×2'], t: ['LETTRE', '×3'], d: ['LETTRE', '×2'] };

  // Lettres du sac : nombre et valeur (à nous, d'après la fréquence des lettres en français). « ? » = joker.
  var LETTRES = {
    E: [14, 1], A: [9, 1], I: [8, 1], S: [7, 1], N: [6, 1], R: [6, 1], T: [6, 1], O: [6, 1], U: [5, 1], L: [5, 1],
    D: [3, 2], M: [3, 2], G: [2, 2], C: [3, 3], P: [2, 3], B: [2, 3], F: [2, 4], H: [2, 4], V: [2, 4],
    J: [1, 8], Q: [1, 8], X: [1, 9], Y: [1, 9], K: [1, 10], W: [1, 10], Z: [1, 10], '?': [2, 0]
  };

  // Cases bonus : un huitième du plateau, recopié par symétrie.
  var BONUS = (function () {
    var b = [], k, motif = { T: [[0, 3]], D: [[1, 6], [3, 3], [4, 7]], t: [[0, 0], [5, 5], [2, 7]], d: [[1, 3], [0, 7], [6, 6], [2, 4]] };
    for (k = 0; k < N * N; k++) b.push('.');
    Object.keys(motif).forEach(function (type) {
      motif[type].forEach(function (p) {
        [[p[0], p[1]], [p[1], p[0]]].forEach(function (q) {
          [[q[0], q[1]], [N - 1 - q[0], q[1]], [q[0], N - 1 - q[1]], [N - 1 - q[0], N - 1 - q[1]]].forEach(function (r) { b[r[1] * N + r[0]] = type; });
        });
      });
    });
    b[7 * N + 7] = '*';
    return b.join('');
  })();

  // ---------- Dictionnaire (chargé une seule fois) ----------
  var dico = null, dicoPromesse = null;
  function chargerDico() {
    if (dicoPromesse) return dicoPromesse;
    dicoPromesse = fetch('jeux/mots/mots.txt?v=1').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (txt) {
      var s = new Set(), avant = '', lignes = txt.split('\n');
      for (var i = 0; i < lignes.length; i++) {
        var l = lignes[i];
        if (!l) continue;
        avant = avant.slice(0, parseInt(l.charAt(0), 36)) + l.slice(1);
        s.add(avant);
      }
      dico = s;
      return s;
    });
    dicoPromesse.catch(function () { dicoPromesse = null; });
    return dicoPromesse;
  }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      plateau: [], sac: [], tour: 0, coup: 0, partie: 0, sablier: 120, finTour: null, sansPoints: 0,
      apercu: null, dernier: null, fini: false, pret: false, erreurDico: false, banniere: null,
      particules: new F.Particules(), flottants: [], historique: [], dernierTic: 0
    };

    L.stats = function (P) { return { texte: '⭐ ' + P.score + ' pts · 🎒 ' + S.sac.length + ' dans le sac' }; };
    function joueur(i) { return L.joueurs[i]; }
    function autre(i) { return 1 - i; }
    function a(x, y) { return x >= 0 && y >= 0 && x < N && y < N ? S.plateau[y * N + x] : null; }

    // ---------- Partie ----------
    function nouvellePartie() {
      S.partie++;
      S.plateau = []; for (var k = 0; k < N * N; k++) S.plateau.push(null);
      S.sac = [];
      Object.keys(LETTRES).forEach(function (l) { for (var n = 0; n < LETTRES[l][0]; n++) S.sac.push({ l: l, v: LETTRES[l][1] }); });
      S.sac = F.melanger(S.sac);
      L.joueurs.forEach(function (P) { P.score = 0; P.rack = []; P.prepa = null; P.info = null; });
      // Hook de test : window.MOTS_RACK = 'AB?…' impose les premières lettres du joueur 1.
      if (window.MOTS_RACK) window.MOTS_RACK.split('').forEach(function (l) { joueur(0).rack.push({ l: l, v: LETTRES[l][1] }); });
      L.joueurs.forEach(function (P) { piocher(P); });
      if (window.MOTS_SAC !== undefined) S.sac.length = Math.min(S.sac.length, window.MOTS_SAC);
      // Qui commence : au hasard.
      S.tour = window.MOTS_RACK || Math.random() < 0.5 ? 0 : 1;
      S.coup = 0; S.sansPoints = 0; S.fini = false; S.apercu = null; S.dernier = null; S.historique = []; S.flottants = [];
      debutTour();
    }

    function piocher(P) { while (P.rack.length < 7 && S.sac.length) P.rack.push(S.sac.pop()); }

    function debutTour() {
      S.coup++;
      S.apercu = null;
      S.finTour = S.sablier ? F.t + S.sablier : null;
      var P = joueur(S.tour);
      S.banniere = { texte: 'À ' + P.nom + ' !', sous: S.coup === 1 ? 'Le premier mot passe par l\'étoile du centre' : 'Compose ton mot sur le téléphone', couleur: P.couleur, t0: F.t, duree: 1.4 };
      F.son.banniere();
      L.joueurs.forEach(function (Q) { Q.prepa = null; Q.info = null; });
      majTelephones();
    }

    function finTour(points) {
      if (points > 0) S.sansPoints = 0; else S.sansPoints++;
      var P = joueur(S.tour);
      if (!P.rack.length && !S.sac.length) { finPartie(S.tour); return; }
      if (S.sansPoints >= 6) { finPartie(-1); return; }
      S.tour = autre(S.tour);
      debutTour();
    }

    function finPartie(videur) {
      S.fini = true; S.finTour = null; S.apercu = null;
      var bilan = [];
      L.joueurs.forEach(function (P, i) {
        var reste = P.rack.reduce(function (s, t) { return s + t.v; }, 0);
        P.score -= reste;
        bilan[i] = -reste;
      });
      if (videur >= 0) { var o = autre(videur), bonus = -bilan[o]; joueur(videur).score += bonus; bilan[videur] = bonus; }
      S.bilan = bilan;
      var g = joueur(0).score === joueur(1).score ? -1 : (joueur(0).score > joueur(1).score ? 0 : 1);
      S.gagnant = g; S.finT = F.t;
      F.son.fanfare();
      S.banniere = { texte: g < 0 ? 'Égalité !' : joueur(g).nom + ' gagne !', sous: joueur(0).score + ' – ' + joueur(1).score, couleur: g < 0 ? CREME : joueur(g).couleur, t0: F.t, duree: 2.4 };
      majTelephones();
      L.joueurs.forEach(function (P, i) {
        var Q = joueur(autre(i));
        L.demander(P, {
          emoji: g < 0 ? '🤝' : (g === i ? '🏆' : '😤'), titre: g < 0 ? 'Égalité !' : (g === i ? 'Tu as gagné ! 🎉' : Q.nom + ' a gagné…'),
          texte: 'Score final : ' + P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom, fond: FOND_TEL,
          boutons: [{ id: 'encore', label: '🔁 Nouvelle partie', couleur: VERT }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
        }, 'attendre', 3600).then(function (r) {
          if (L.arrete || r === 'x' || r === 'attendre') return;
          L.annulerTout('x');
          if (r === 'menu') { api.quitter(); return; }
          nouvellePartie();
        });
      });
    }

    // ---------- Vérification d'un coup ----------
    // p = {x, y, dir:'h'|'v', tuiles:[{i, l}]} → {ok, erreur, poses, mots:[{mot, pts, cases}], points, carton}
    function evaluer(P, p) {
      if (!p || !Array.isArray(p.tuiles) || !p.tuiles.length) return null;
      var dx = p.dir === 'v' ? 0 : 1, dy = 1 - dx, x = p.x | 0, y = p.y | 0, poses = [], vus = {};
      for (var k = 0; k < p.tuiles.length; k++) {
        var c = p.tuiles[k], t = P.rack[c.i];
        if (!t || vus[c.i]) return { ok: false, erreur: 'Lettres en double', poses: [] };
        vus[c.i] = true;
        var l = t.l === '?' ? String(c.l || '').toUpperCase() : t.l;
        if (!/^[A-Z]$/.test(l)) return { ok: false, erreur: 'Choisis la lettre du joker', poses: poses };
        while (x < N && y < N && a(x, y)) { x += dx; y += dy; }
        if (x >= N || y >= N) return { ok: false, erreur: 'Ça dépasse du plateau !', poses: poses };
        poses.push({ x: x, y: y, l: l, v: t.v, joker: t.l === '?' });
        x += dx; y += dy;
      }
      var neuf = {};
      poses.forEach(function (q) { neuf[q.y * N + q.x] = q; });
      function lettre(x, y) { var q = neuf[y * N + x]; if (q) return q; return a(x, y); }
      var r = { ok: false, poses: poses, mots: [], points: 0 };
      var vide = S.plateau.every(function (q) { return !q; });
      if (vide) {
        if (!neuf[7 * N + 7]) { r.erreur = 'Le premier mot doit passer par l\'étoile ★'; return r; }
      } else {
        var touche = poses.some(function (q) { return a(q.x - 1, q.y) || a(q.x + 1, q.y) || a(q.x, q.y - 1) || a(q.x, q.y + 1); });
        if (!touche) { r.erreur = 'Ton mot doit toucher les lettres déjà posées'; return r; }
      }
      function lire(x0, y0, ex, ey) {
        var x = x0, y = y0;
        while (lettre(x - ex, y - ey)) { x -= ex; y -= ey; }
        var cases = [];
        while (lettre(x, y)) { cases.push({ x: x, y: y, q: lettre(x, y), neuf: !!neuf[y * N + x] }); x += ex; y += ey; }
        return cases;
      }
      var lignes = [lire(poses[0].x, poses[0].y, dx, dy)];
      poses.forEach(function (q) { lignes.push(lire(q.x, q.y, dy, dx)); });
      lignes.forEach(function (cases) {
        if (cases.length < 2) return;
        var mot = '', somme = 0, mult = 1;
        cases.forEach(function (c) {
          mot += c.q.l;
          var v = c.q.v, b = c.neuf ? BONUS.charAt(c.y * N + c.x) : '.';
          if (b === 'd') v *= 2; else if (b === 't') v *= 3;
          else if (b === 'D' || b === '*') mult *= 2; else if (b === 'T') mult *= 3;
          somme += v;
        });
        r.mots.push({ mot: mot, pts: somme * mult, cases: cases });
      });
      if (!r.mots.length) { r.erreur = 'Un mot fait au moins 2 lettres'; return r; }
      var faux = r.mots.filter(function (m) { return !dico || !dico.has(m.mot); });
      if (faux.length) { r.erreur = '« ' + faux[0].mot + ' » n\'est pas dans le dictionnaire'; r.faux = faux[0].mot; return r; }
      r.ok = true;
      r.points = r.mots.reduce(function (s, m) { return s + m.pts; }, 0);
      r.carton = poses.length === 7;
      if (r.carton) r.points += 50;
      return r;
    }

    function texteInfo(r) {
      if (!r) return null;
      if (!r.ok) return { ok: false, texte: '❌ ' + r.erreur };
      return { ok: true, texte: '✅ ' + r.mots.map(function (m) { return m.mot; }).join(' + ') + ' : ' + r.points + ' pts' + (r.carton ? ' (carton plein !)' : '') };
    }

    // ---------- Actions ----------
    function poser(P, p) {
      var i = L.joueurs.indexOf(P);
      var r = evaluer(P, p);
      if (!r || !r.ok) { F.son.buzz(); P.info = texteInfo(r); majTelephone(P, i); return; }
      r.poses.forEach(function (q, k) {
        S.plateau[q.y * N + q.x] = { l: q.l, v: q.joker ? 0 : q.v, joker: q.joker, qui: i, t0: F.t + k * 0.09 };
        setTimeout(function () { if (!L.arrete) F.son.pop(); }, k * 90);
      });
      var enlever = p.tuiles.map(function (c) { return c.i; }).sort(function (a, b) { return b - a; });
      enlever.forEach(function (k) { P.rack.splice(k, 1); });
      piocher(P);
      P.score += r.points;
      S.dernier = { qui: i, mots: r.mots, points: r.points, carton: r.carton, t0: F.t, poses: r.poses };
      S.historique.unshift({ qui: i, texte: r.mots[0].mot + (r.mots.length > 1 ? ' +' + (r.mots.length - 1) : ''), points: r.points });
      if (S.historique.length > 5) S.historique.pop();
      var m = r.poses[Math.floor(r.poses.length / 2)];
      var cx = PX + (m.x + 0.5) * CASE, cy = PY + (m.y + 0.5) * CASE;
      S.flottants.push({ x: cx, y: cy, texte: '+' + r.points, couleur: P.couleur, t0: F.t + 0.3 });
      r.poses.forEach(function (q, k) {
        setTimeout(function () {
          if (!L.arrete) S.particules.gerbe(PX + (q.x + 0.5) * CASE, PY + (q.y + 0.5) * CASE, 10, { couleurs: [P.couleur, OR, CREME], vmax: 320, haut: 120 });
        }, k * 90);
      });
      setTimeout(function () { if (!L.arrete) F.son.gain(); }, r.poses.length * 90 + 100);
      if (r.carton) {
        setTimeout(function () {
          if (L.arrete) return;
          F.son.fanfare();
          S.banniere = { texte: 'CARTON PLEIN !', sous: P.nom + ' pose ses 7 lettres : +50', couleur: OR, t0: F.t, duree: 2.2 };
          for (var k = 0; k < 80; k++) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 260), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([P.couleur, OR, CREME, VERT]), forme: 'confetti' });
        }, 800);
      }
      var jt = L.jDe(P); if (jt) api.envoyer(jt, { t: 'vibre', ms: [40, 30, 80] });
      finTour(r.points);
    }

    function echanger(P, idx) {
      if (!Array.isArray(idx) || !idx.length || S.sac.length < idx.length) return;
      var i = L.joueurs.indexOf(P), rendus = [];
      idx = idx.filter(function (k, n) { return P.rack[k] && idx.indexOf(k) === n; }).sort(function (a, b) { return b - a; });
      idx.forEach(function (k) { rendus.push(P.rack.splice(k, 1)[0]); });
      piocher(P);
      rendus.forEach(function (t) { S.sac.push(t); });
      S.sac = F.melanger(S.sac);
      S.historique.unshift({ qui: i, texte: 'échange ' + rendus.length + ' lettre' + (rendus.length > 1 ? 's' : ''), points: 0 });
      if (S.historique.length > 5) S.historique.pop();
      F.son.surprise();
      finTour(0);
    }

    function passer(P, raison) {
      var i = L.joueurs.indexOf(P);
      S.historique.unshift({ qui: i, texte: raison || 'passe son tour', points: 0 });
      if (S.historique.length > 5) S.historique.pop();
      F.son.perte();
      finTour(0);
    }

    // ---------- Téléphones ----------
    function plateauTexte() {
      return S.plateau.map(function (q) { return q ? (q.joker ? q.l.toLowerCase() : q.l) : '.'; }).join('');
    }
    function majTelephone(P, i) {
      if (S.fini && L.enAttente(P)) return;
      if (!S.pret) {
        L.ui(P, { emoji: '📖', titre: 'Mots en duel', texte: S.erreurDico ? 'Impossible de charger le dictionnaire. Reviens au menu et réessaie.' : 'Ouverture du dictionnaire…', fond: FOND_TEL });
        return;
      }
      L.ui(P, {
        fond: FOND_TEL,
        lettres: {
          partie: S.partie, coup: S.coup, rack: P.rack.map(function (t) { return { l: t.l, v: t.v }; }),
          tour: S.tour === i && !S.fini, plateau: plateauTexte(), bonus: BONUS, info: P.info, sac: S.sac.length,
          adversaire: joueur(autre(i)).nom, peutEchanger: S.sac.length >= 7, fini: S.fini,
          reste: S.finTour ? Math.max(0, S.finTour - F.t) : null
        }
      });
    }
    function majTelephones() { L.joueurs.forEach(function (P, i) { majTelephone(P, i); }); }

    // ---------- Dessin ----------
    function tuile(c, x, y, t, opts) {
      opts = opts || {};
      var s = opts.taille || CASE - 4, h = s / 2;
      c.save();
      c.translate(x, y);
      if (opts.echelle) c.scale(opts.echelle, opts.echelle);
      c.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
      if (opts.eclat) { c.shadowColor = opts.eclat; c.shadowBlur = 24; }
      c.fillStyle = opts.couleurBord || '#c9b48a';
      F.rr(c, -h, -h + 3, s, s, 8); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = opts.fond || CREME;
      F.rr(c, -h, -h, s, s - 3, 8); c.fill();
      if (opts.qui !== undefined) { c.fillStyle = joueur(opts.qui).couleur; F.rr(c, -h + 6, h - 9, s - 12, 4, 2); c.fill(); }
      F.texte(c, t.l, 0, -2, s * 0.62, t.joker ? '#8a7f9e' : ENCRE, { contour: false, poids: 700 });
      if (!t.joker) F.texte(c, String(t.v), h - 7, h - 13, s * 0.24, ENCRE, { contour: false, poids: 700, align: 'right' });
      c.restore();
    }

    function dessinerPlateau(c) {
      var w = N * CASE;
      c.save();
      c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 40; c.shadowOffsetY = 14;
      c.fillStyle = '#18224a'; F.rr(c, PX - 14, PY - 14, w + 28, w + 28, 22); c.fill();
      c.restore();
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var b = BONUS.charAt(y * N + x), X = PX + x * CASE, Y = PY + y * CASE;
        c.fillStyle = COUL_BONUS[b] || '#24305a';
        F.rr(c, X + 2, Y + 2, CASE - 4, CASE - 4, 7); c.fill();
        if (b === '*') F.etoile(c, X + CASE / 2, Y + CASE / 2, CASE * 0.32, 0);
        else if (NOM_BONUS[b]) {
          var enc = b === 'd' || b === 'D' ? ENCRE : '#fff';
          F.texte(c, NOM_BONUS[b][0], X + CASE / 2, Y + CASE * 0.36, b === 't' || b === 'd' ? 10 : 12, enc, { contour: false, poids: 700 });
          F.texte(c, NOM_BONUS[b][1], X + CASE / 2, Y + CASE * 0.66, 18, enc, { contour: false, poids: 700 });
        }
      }
      // Lettres posées (avec une petite chute à l'arrivée)
      var neufs = S.dernier && F.t - S.dernier.t0 < 4 ? S.dernier.poses : [];
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var q = S.plateau[y * N + x];
        if (!q) continue;
        var age = F.t - q.t0;
        if (age < 0) continue;
        var e = Math.min(1, age / 0.35), recent = neufs.some(function (p) { return p.x === x && p.y === y; });
        tuile(c, PX + (x + 0.5) * CASE, PY + (y + 0.5) * CASE - (1 - F.ease.rebond(e)) * 60, q,
          { qui: q.qui, echelle: 1 + (1 - e) * 0.3, eclat: recent ? joueur(q.qui).couleur : null });
      }
    }

    function dessinerApercu(c) {
      var r = S.apercu;
      if (!r || S.fini) return;
      var P = joueur(S.tour), ok = r.ok, coul = ok ? VERT : ROUGE;
      var pulse = 0.75 + 0.25 * Math.sin(F.t * 6);
      // Cases des mots formés (lettres déjà posées comprises)
      if (ok) r.mots.forEach(function (m) {
        m.cases.forEach(function (k) {
          c.strokeStyle = 'rgba(128,237,153,.55)'; c.lineWidth = 4;
          F.rr(c, PX + k.x * CASE + 2, PY + k.y * CASE + 2, CASE - 4, CASE - 4, 8); c.stroke();
        });
      });
      r.poses.forEach(function (q) {
        tuile(c, PX + (q.x + 0.5) * CASE, PY + (q.y + 0.5) * CASE, q, { fond: F.eclaircir(P.couleur, 0.55), couleurBord: P.couleur, alpha: 0.92 });
        c.save(); c.globalAlpha = pulse; c.strokeStyle = coul; c.lineWidth = 4;
        F.rr(c, PX + q.x * CASE + 1, PY + q.y * CASE + 1, CASE - 2, CASE - 2, 9); c.stroke(); c.restore();
      });
      // Bulle : mot + points, ou l'erreur
      var p0 = r.poses[0] || { x: 7, y: 7 };
      var bx = F.borne(PX + (p0.x + 0.5) * CASE, 560, 1040), by = PY + p0.y * CASE - 40;
      if (by < 60) by = PY + (p0.y + 1) * CASE + 40;
      var txt = ok ? r.mots.map(function (m) { return m.mot; }).join(' + ') + '  ·  ' + r.points + ' pts' : r.erreur;
      c.font = '700 30px ' + F.POLICE;
      var w = Math.min(760, c.measureText(txt).width + 50);
      c.fillStyle = 'rgba(10,16,32,.92)'; F.rr(c, bx - w / 2, by - 28, w, 56, 18); c.fill();
      c.strokeStyle = coul; c.lineWidth = 3; F.rr(c, bx - w / 2, by - 28, w, 56, 18); c.stroke();
      texteAjuste(c, txt, bx, by, w - 30, 30, ok ? VERT : '#ffb3c0');
    }

    function texteAjuste(c, txt, x, y, largeur, taille, couleur, align) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, align: align });
    }

    function carteJoueur(c, i, x) {
      var P = joueur(i), actif = !S.fini && S.tour === i && S.pret;
      var w = 330, y = 120, h = 300;
      c.save();
      if (actif) { c.shadowColor = P.couleur; c.shadowBlur = 30 + 10 * Math.sin(F.t * 5); }
      c.fillStyle = actif ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.06)';
      F.rr(c, x - w / 2, y, w, h, 26); c.fill();
      c.restore();
      if (actif) { c.strokeStyle = P.couleur; c.lineWidth = 4; F.rr(c, x - w / 2, y, w, h, 26); c.stroke(); }
      c.fillStyle = P.couleur; c.beginPath(); c.arc(x, y + 50, 28, 0, 7); c.fill();
      F.texte(c, P.nom.charAt(0).toUpperCase(), x, y + 51, 32, ENCRE, { contour: false });
      texteAjuste(c, P.nom, x, y + 108, w - 40, 38, CREME);
      F.texte(c, String(P.score), x, y + 172, 64, OR, { contour: false });
      // Dos des lettres cachées
      var n = (P.rack || []).length, tw = 34;
      for (var k = 0; k < n; k++) {
        var tx = x - (n * (tw + 6) - 6) / 2 + k * (tw + 6);
        c.fillStyle = '#c9b48a'; F.rr(c, tx, y + 230 + 3, tw, tw, 6); c.fill();
        c.fillStyle = P.couleur; F.rr(c, tx, y + 230, tw, tw, 6); c.fill();
        F.texte(c, '?', tx + tw / 2, y + 230 + tw / 2, 20, 'rgba(0,0,0,.45)', { contour: false });
      }
      if (!L.connecte(P)) F.texte(c, '📵 déconnecté', x, y + h + 30, 26, ROUGE, { contour: false });
      else if (actif) {
        // Sablier
        if (S.finTour) {
          var reste = Math.max(0, S.finTour - F.t), p = reste / S.sablier;
          c.fillStyle = 'rgba(255,255,255,.12)'; F.rr(c, x - w / 2 + 20, y + h + 18, w - 40, 22, 11); c.fill();
          c.fillStyle = reste < 10 ? (Math.sin(F.t * 12) > 0 ? ROUGE : OR) : P.couleur;
          F.rr(c, x - w / 2 + 20, y + h + 18, Math.max(22, (w - 40) * p), 22, 11); c.fill();
          F.texte(c, Math.floor(reste / 60) + ':' + ('0' + Math.floor(reste % 60)).slice(-2), x, y + h + 66, 34, reste < 10 ? ROUGE : CREME, { contour: false });
        } else F.texte(c, 'à toi de jouer !', x, y + h + 34, 28, P.couleur, { contour: false });
      }
    }

    function journal(c) {
      var x = 1425, y = 540;
      F.texte(c, 'Derniers coups', x, y, 24, 'rgba(255,244,220,.6)', { contour: false });
      S.historique.forEach(function (h, k) {
        var P = joueur(h.qui), yy = y + 40 + k * 44;
        c.globalAlpha = 1 - k * 0.15;
        c.fillStyle = P.couleur; c.beginPath(); c.arc(x - 140, yy, 9, 0, 7); c.fill();
        texteAjuste(c, h.texte, x - 122, yy, 210, 24, CREME, 'left');
        F.texte(c, h.points ? '+' + h.points : '–', x + 150, yy, 26, h.points ? OR : 'rgba(255,255,255,.4)', { contour: false, align: 'right' });
      });
      c.globalAlpha = 1;
    }

    function sac(c) {
      var x = 175, y = 560;
      c.fillStyle = '#8d5524'; c.beginPath(); c.ellipse(x, y + 60, 70, 60, 0, 0, 7); c.fill();
      c.fillStyle = '#a86a32'; F.rr(c, x - 40, y - 10, 80, 30, 10); c.fill();
      c.strokeStyle = OR; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 42, y + 20); c.lineTo(x + 42, y + 20); c.stroke();
      F.texte(c, String(S.sac.length), x, y + 66, 46, CREME, { contour: false });
      F.texte(c, 'lettres dans le sac', x, y + 150, 22, 'rgba(255,244,220,.6)', { contour: false });
      F.texte(c, 'Mots en duel', x, 50, 40, CREME, { contour: false });
      F.texte(c, 'Lettres cachées sur ton téléphone', x, 88, 18, 'rgba(255,244,220,.55)', { contour: false, poids: 600 });
      if (S.sansPoints >= 3 && !S.fini) F.texte(c, 'Fin si 6 tours sans points (' + S.sansPoints + '/6)', x, y + 190, 18, ROUGE, { contour: false });
    }

    function flottants(c) {
      S.flottants = S.flottants.filter(function (f) { return F.t - f.t0 < 1.8; });
      S.flottants.forEach(function (f) {
        var t = F.t - f.t0;
        if (t < 0) return;
        c.globalAlpha = Math.min(1, (1.8 - t) / 0.4);
        var e = F.ease.back(Math.min(1, t / 0.4));
        F.texte(c, f.texte, f.x, f.y - 30 - t * 50, 30 + 40 * e, f.couleur, { contour: '#000', epaisseur: 8 });
      });
      c.globalAlpha = 1;
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree / F.V) { S.banniere = null; return; }
      var e = Math.min(1, t * F.V / 0.3), s = Math.max(0, (t * F.V - (b.duree - 0.3)) / 0.3), h = 170;
      c.save(); c.globalAlpha = 1 - s; c.translate(800, 450); c.scale(F.ease.back(e), F.ease.back(e));
      c.fillStyle = 'rgba(0,0,0,.4)'; F.rr(c, -494, -h / 2 + 10, 1000, h, 30); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -500, -h / 2, 1000, h, 30); c.fill();
      texteAjuste(c, b.texte, 0, -28, 920, 64, NUIT);
      texteAjuste(c, b.sous, 0, 44, 920, 34, NUIT);
      c.restore();
    }

    function ecranFin(c) {
      if (!S.fini || (F.t - S.finT) < 2.4) return;
      c.save();
      c.globalAlpha = Math.min(1, (F.t - S.finT - 2.4) / 0.4);
      c.fillStyle = 'rgba(10,16,32,.88)'; F.rr(c, 470, 250, 660, 400, 30); c.fill();
      var g = S.gagnant;
      c.strokeStyle = g < 0 ? CREME : joueur(g).couleur; c.lineWidth = 5; F.rr(c, 470, 250, 660, 400, 30); c.stroke();
      texteAjuste(c, g < 0 ? 'Égalité !' : '🏆 ' + joueur(g).nom + ' gagne !', 800, 320, 600, 54, g < 0 ? CREME : joueur(g).couleur);
      L.joueurs.forEach(function (P, i) {
        var y = 420 + i * 80;
        texteAjuste(c, P.nom, 540, y, 260, 36, P.couleur, 'left');
        var detail = S.bilan[i] > 0 ? '+' + S.bilan[i] + ' (lettres d\'en face)' : S.bilan[i] < 0 ? S.bilan[i] + ' (lettres restantes)' : '';
        F.texte(c, detail, 960, y, 22, 'rgba(255,255,255,.6)', { contour: false, align: 'right' });
        F.texte(c, String(P.score), 1070, y, 48, OR, { contour: false, align: 'right' });
      });
      F.texte(c, 'Nouvelle partie ou menu sur le téléphone', 800, 610, 22, 'rgba(255,244,220,.6)', { contour: false });
      c.restore();
      if (g >= 0 && Math.random() < 0.3) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([joueur(g).couleur, OR, CREME]), forme: 'confetti' });
    }

    function fond(c) {
      var g = c.createLinearGradient(0, 0, 1600, 900);
      g.addColorStop(0, '#1d2b55'); g.addColorStop(1, '#0a1020');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Lettres géantes qui flottent doucement en fond
      c.save(); c.globalAlpha = 0.05; c.fillStyle = CREME;
      c.font = '700 180px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle';
      ['M', 'O', 'T', 'S', 'D', 'U', 'E', 'L'].forEach(function (l, k) {
        c.fillText(l, (k * 233 + F.t * 8) % 1800 - 100, 150 + (k % 3) * 300 + Math.sin(F.t * 0.4 + k) * 20);
      });
      c.restore();
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      // Sablier : 10 dernières secondes qui tiquent, puis le tour passe.
      if (S.finTour && !S.fini && S.pret) {
        var reste = S.finTour - F.t;
        if (reste < 10 && Math.ceil(reste) !== S.dernierTic) { S.dernierTic = Math.ceil(reste); F.son.tic(); }
        if (reste <= 0) { S.finTour = null; passer(joueur(S.tour), '⏱ temps écoulé'); }
      }
      F.virtuel(c, W, H, NUIT);
      fond(c);
      dessinerPlateau(c);
      if (S.pret) {
        dessinerApercu(c);
        carteJoueur(c, 0, 175);
        carteJoueur(c, 1, 1425);
        sac(c);
        journal(c);
      } else {
        F.texte(c, S.erreurDico ? 'Dictionnaire introuvable : vérifie la connexion puis relance le jeu.' : 'Ouverture du dictionnaire…', 800, 450, 40, CREME);
      }
      flottants(c);
      S.particules.dessiner(c);
      ecranFin(c);
      banniereDessin(c);
      c.restore();
    }

    // ---------- Départ : dictionnaire + sablier ----------
    L.initialiser({ score: 0, rack: function () { return []; }, prepa: null, info: null });
    var choixSablier = null;
    function demarrerSiPret() {
      if (!dico || choixSablier === null || L.arrete) return;
      S.sablier = choixSablier;
      S.pret = true;
      nouvellePartie();
    }
    chargerDico().then(function () { demarrerSiPret(); }, function () { S.erreurDico = true; majTelephones(); });
    if (window.MOTS_SABLIER !== undefined) choixSablier = window.MOTS_SABLIER;
    else {
      L.demander(joueur(0), {
        emoji: '⏱', titre: 'Sablier par tour', texte: 'Combien de temps pour trouver son mot ?', fond: FOND_TEL,
        boutons: [{ id: '60', label: '⚡ 1 minute', couleur: ROUGE }, { id: '120', label: '⏱ 2 minutes', couleur: OR },
          { id: '180', label: '🐢 3 minutes', couleur: VERT }, { id: '0', label: '♾ Sans limite', couleur: '#adb5bd' }]
      }, '120', 60).then(function (r) { choixSablier = +r || 0; demarrerSiPret(); });
      L.ui(joueur(1), { emoji: '⏱', titre: 'Un instant…', texte: joueur(0).nom + ' choisit la durée du sablier.', fond: FOND_TEL });
    }
    if (choixSablier !== null) setTimeout(demarrerSiPret, 0);

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || m.t !== 'lt' || !S.pret || S.fini) return;
        var i = L.joueurs.indexOf(P), monTour = i === S.tour;
        if (m.a === 'prepa') {
          var r = evaluer(P, m);
          P.info = texteInfo(r);
          if (P.info) P.info.seq = m.seq;
          if (monTour) {
            var avant = S.apercu;
            S.apercu = r;
            if (r && (!avant || avant.poses.length !== r.poses.length)) F.son.clic();
          }
          majTelephone(P, i);
        } else if (!monTour) return;
        else if (m.a === 'poser') poser(P, m);
        else if (m.a === 'echanger') echanger(P, m.idx);
        else if (m.a === 'passer') passer(P);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) { if (P.ui) L.ui(P, P.ui); }
        else L.arrivee(j, { emoji: '🍿', titre: 'Duel de mots en cours', texte: 'Regarde la télé ! Seuls deux joueurs s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'mots', nom: 'Mots en duel', emoji: '🔤', fond: 'linear-gradient(135deg,#3a86ff,#ff5d73)',
    description: 'Duel de mots croisés : tes 7 lettres sont cachées sur ton téléphone, pose ton mot sur le plateau de la télé. Cases bonus, joker, sablier, carton plein à +50 !',
    min: 2, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
