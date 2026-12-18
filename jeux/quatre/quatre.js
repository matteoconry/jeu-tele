/*
 * Quatre d'affilée — duel à 2 joueurs.
 * Le plateau (7 colonnes × 6 rangées) est sur la télé. Chacun son tour, on déplace son jeton
 * au-dessus des colonnes avec ◀ ▶ sur le téléphone, puis on le lâche : il tombe tout en bas.
 * Le premier qui aligne 4 jetons (ligne, colonne ou diagonale) gagne la manche.
 * Le perdant commence la manche suivante ; le score des manches reste affiché.
 * Hook de test : window.QUATRE_IA = true fait jouer le joueur 2 au hasard.
 */
(function (F) {
  'use strict';
  var COLS = 7, RANGS = 6;
  var NUIT = '#101830', CREME = '#f4f1ff', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61';
  var FOND_TEL = 'linear-gradient(180deg,#1d2b55,#0d1426)';
  // Géométrie du plateau dans l'espace virtuel 1600 × 900
  var CASE = 104, PX = 800 - COLS * CASE / 2, PY = 215, R = 42;

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      grille: null, tour: 0, curseur: 3, chute: null, gagne: null, nul: false,
      manche: 0, premier: 0, particules: new F.Particules(), banniere: null, finT: null,
      curseurX: 3, etoiles: []
    };
    for (var e = 0; e < 60; e++) S.etoiles.push({ x: Math.random() * 1600, y: Math.random() * 900, r: F.alea(1, 3), p: Math.random() * 6 });

    L.stats = function (P) { return { texte: '🏆 ' + P.score + ' manche' + (P.score > 1 ? 's' : '') }; };

    function joueur(i) { return L.joueurs[i]; }
    function autre(i) { return 1 - i; }

    function nouvelleManche() {
      S.grille = [];
      for (var c = 0; c < COLS; c++) { S.grille.push([]); for (var r = 0; r < RANGS; r++) S.grille[c].push(-1); }
      S.manche++;
      S.tour = S.premier;
      S.curseur = 3; S.curseurX = 3; S.memo = [];
      S.chute = null; S.gagne = null; S.nul = false; S.finT = null;
      S.banniere = { texte: 'Manche ' + S.manche, sous: joueur(S.tour).nom + ' commence', couleur: joueur(S.tour).couleur, t0: F.t, duree: 1.6 };
      F.son.banniere();
      majTelephones();
    }

    function hauteur(c) { var n = 0; while (n < RANGS && S.grille[c][n] !== -1) n++; return n; }
    function libre(c) { return hauteur(c) < RANGS; }

    // ---------- Téléphones ----------
    function majTelephones() {
      L.joueurs.forEach(function (P, i) {
        var Q = joueur(autre(i));
        if (S.gagne || S.nul) {
          var txt = S.nul ? 'Match nul : plateau plein !' : (S.gagne.qui === i ? 'Tu as gagné la manche ! 🎉' : Q.nom + ' gagne la manche…');
          L.demander(P, {
            emoji: S.nul ? '🤝' : (S.gagne.qui === i ? '🏆' : '😤'), titre: txt,
            texte: 'Score : ' + P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom, fond: FOND_TEL,
            boutons: [{ id: 'encore', label: '🔁 Manche suivante', couleur: MENTHE }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(function (r) { choixFin(r); });
          return;
        }
        if (S.tour === i) {
          L.ui(P, {
            emoji: '🫵', titre: 'À toi de jouer !', texte: 'Déplace ton jeton puis lâche-le.', fond: FOND_TEL, vibrer: [40, 60, 40],
            mode: 'manette', disposition: 'ligne',
            boutons: [{ id: 'g', label: '◀', couleur: '#3b4a7a' }, { id: 'lacher', label: '⬇', couleur: P.couleur }, { id: 'd', label: '▶', couleur: '#3b4a7a' }]
          });
        } else {
          L.ui(P, { emoji: '⏳', titre: 'Au tour de ' + Q.nom, texte: 'Regarde la télé…', fond: FOND_TEL });
        }
      });
    }

    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      nouvelleManche();
    }

    // ---------- Jeu ----------
    function bouger(d) {
      var c = S.curseur;
      for (var k = 0; k < COLS; k++) {
        c = (c + d + COLS) % COLS;
        if (libre(c)) break;
      }
      if (c !== S.curseur) { S.curseur = c; F.son.clic(); }
    }

    function lacher() {
      if (S.chute || S.gagne || S.nul) return;
      var c = S.curseur, r = hauteur(c);
      if (r >= RANGS) { F.son.buzz(); return; }
      var qui = S.tour;
      S.chute = { c: c, r: r, qui: qui, y: -1, v: 0, rebonds: 0 };
      F.son.pop();
    }

    // Le jeton est posé : on vérifie la victoire puis on passe la main.
    function pose() {
      var ch = S.chute; S.chute = null;
      S.grille[ch.c][ch.r] = ch.qui;
      var ligne = alignement(ch.c, ch.r, ch.qui);
      if (ligne) {
        var P = joueur(ch.qui);
        P.score++;
        S.gagne = { qui: ch.qui, ligne: ligne, t0: F.t };
        S.premier = autre(ch.qui); // le perdant commence la suivante
        F.son.etoile(); setTimeout(function () { F.son.fanfare(); }, 500);
        ligne.forEach(function (p) {
          var x = PX + (p[0] + 0.5) * CASE, y = PY + (RANGS - p[1] - 0.5) * CASE;
          S.particules.gerbe(x, y, 24, { couleurs: [P.couleur, OR, CREME], vmax: 600 });
        });
        majTelephones();
        return;
      }
      var plein = true;
      for (var c = 0; c < COLS; c++) if (libre(c)) plein = false;
      if (plein) { S.nul = true; S.finT = F.t; S.premier = autre(S.premier); F.son.perte(); majTelephones(); return; }
      S.memo[S.tour] = S.curseur;
      S.tour = autre(S.tour);
      // Chacun retrouve son jeton là où il l'avait laissé
      S.curseur = S.memo[S.tour] === undefined ? 3 : S.memo[S.tour];
      if (!libre(S.curseur)) bouger(1);
      majTelephones();
      if (window.QUATRE_IA && S.tour === 1) setTimeout(function () { if (!L.arrete) { for (var k = F.entier(0, 6); k > 0; k--) bouger(1); lacher(); } }, 400);
    }

    function alignement(c, r, qui) {
      var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
      for (var d = 0; d < dirs.length; d++) {
        var dx = dirs[d][0], dy = dirs[d][1], l = [[c, r]], k;
        for (k = 1; k < 4; k++) { var x = c + dx * k, y = r + dy * k; if (x < 0 || x >= COLS || y < 0 || y >= RANGS || S.grille[x][y] !== qui) break; l.push([x, y]); }
        for (k = 1; k < 4; k++) { x = c - dx * k; y = r - dy * k; if (x < 0 || x >= COLS || y < 0 || y >= RANGS || S.grille[x][y] !== qui) break; l.unshift([x, y]); }
        if (l.length >= 4) return l;
      }
      return null;
    }

    function majChute(dt) {
      var ch = S.chute;
      if (!ch) return;
      var cible = RANGS - 1 - ch.r; // rangée à l'écran (0 = en haut)
      ch.v += 38 * dt * F.V; ch.y += ch.v * dt * F.V;
      if (ch.y >= cible) {
        ch.y = cible;
        if (ch.v > 4 && ch.rebonds < 2) { ch.v = -ch.v * 0.28; ch.rebonds++; F.son.tic(); }
        else pose();
      }
    }

    // ---------- Dessin ----------
    function xCol(c) { return PX + (c + 0.5) * CASE; }
    function yRang(rEcran) { return PY + (rEcran + 0.5) * CASE; }

    function jeton(c, x, y, couleur, alpha, eclat) {
      c.save(); c.globalAlpha = alpha === undefined ? 1 : alpha;
      if (eclat) { c.shadowColor = couleur; c.shadowBlur = eclat; }
      c.fillStyle = couleur; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.shadowBlur = 0;
      c.fillStyle = F.assombrir(couleur, 0.2); c.beginPath(); c.arc(x, y, R * 0.68, 0, 7); c.fill();
      c.strokeStyle = F.eclaircir(couleur, 0.35); c.lineWidth = 4; c.beginPath(); c.arc(x, y, R * 0.68, 3.6, 5.2); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x - R * 0.35, y - R * 0.4, R * 0.18, 0, 7); c.fill();
      c.restore();
    }

    function fond(c) {
      var g = c.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#1d2b55'); g.addColorStop(1, '#0a1020');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      S.etoiles.forEach(function (s) {
        c.globalAlpha = 0.3 + 0.3 * Math.sin(F.t * 1.5 + s.p);
        c.fillStyle = CREME; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill();
      });
      c.globalAlpha = 1;
    }

    function plateau(c) {
      var w = COLS * CASE, h = RANGS * CASE;
      // Jetons posés (derrière le cadre troué)
      for (var col = 0; col < COLS; col++) for (var r = 0; r < RANGS; r++) {
        var q = S.grille[col][r];
        if (q === -1) continue;
        var gagnant = S.gagne && S.gagne.ligne.some(function (p) { return p[0] === col && p[1] === r; });
        var x = xCol(col), y = yRang(RANGS - 1 - r);
        if (gagnant) {
          var pulse = 1 + 0.08 * Math.sin((F.t - S.gagne.t0) * 8);
          c.save(); c.translate(x, y); c.scale(pulse, pulse); jeton(c, 0, 0, joueur(q).couleur, 1, 40); c.restore();
        } else jeton(c, x, y, joueur(q).couleur, S.gagne ? 0.45 : 1);
      }
      if (S.chute) jeton(c, xCol(S.chute.c), yRang(S.chute.y), joueur(S.chute.qui).couleur);

      // Cadre avec des trous (règle evenodd)
      c.save();
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
      var g = c.createLinearGradient(0, PY, 0, PY + h);
      g.addColorStop(0, '#5b4bd6'); g.addColorStop(1, '#3a2ca0');
      c.fillStyle = g;
      c.beginPath();
      F.rr(c, PX - 22, PY - 18, w + 44, h + 36, 28);
      for (col = 0; col < COLS; col++) for (r = 0; r < RANGS; r++) {
        c.moveTo(xCol(col) + R + 4, yRang(r)); c.arc(xCol(col), yRang(r), R + 4, 0, Math.PI * 2, true);
      }
      c.fill('evenodd');
      c.restore();
      // Liseré des trous
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3;
      for (col = 0; col < COLS; col++) for (r = 0; r < RANGS; r++) { c.beginPath(); c.arc(xCol(col), yRang(r), R + 4, 0.6, 2.5); c.stroke(); }
      // Anneaux lumineux autour des 4 jetons gagnants
      if (S.gagne) {
        c.save(); c.strokeStyle = OR; c.lineWidth = 7; c.shadowColor = OR; c.shadowBlur = 25;
        c.globalAlpha = 0.7 + 0.3 * Math.sin((F.t - S.gagne.t0) * 8);
        S.gagne.ligne.forEach(function (p) { c.beginPath(); c.arc(xCol(p[0]), yRang(RANGS - 1 - p[1]), R + 6, 0, 7); c.stroke(); });
        c.restore();
      }
      // Pieds
      c.fillStyle = '#2c2080';
      F.rr(c, PX - 60, PY + h + 10, 70, 30, 10); c.fill();
      F.rr(c, PX + w - 10, PY + h + 10, 70, 30, 10); c.fill();
    }

    function curseur(c) {
      if (S.gagne || S.nul || S.chute) return;
      S.curseurX += (S.curseur - S.curseurX) * Math.min(1, 18 * (1 / 60));
      var P = joueur(S.tour), x = PX + (S.curseurX + 0.5) * CASE, y = PY - 70 + Math.sin(F.t * 4) * 6;
      // Colonne visée en surbrillance
      c.fillStyle = 'rgba(255,255,255,.06)'; F.rr(c, xCol(S.curseur) - CASE / 2 + 6, PY - 10, CASE - 12, RANGS * CASE + 20, 20); c.fill();
      jeton(c, x, y, P.couleur, 1, 20);
      // Petit repère : où le jeton va tomber
      var r = hauteur(S.curseur);
      if (r < RANGS) {
        c.save(); c.globalAlpha = 0.35 + 0.15 * Math.sin(F.t * 6);
        c.strokeStyle = P.couleur; c.lineWidth = 5; c.setLineDash([10, 8]);
        c.beginPath(); c.arc(xCol(S.curseur), yRang(RANGS - 1 - r), R - 4, 0, 7); c.stroke();
        c.restore();
      }
    }

    function carteJoueur(c, i, x) {
      var P = joueur(i), actif = !S.gagne && !S.nul && S.tour === i;
      var w = 300, h = 190, y = 330;
      c.save();
      if (actif) { c.shadowColor = P.couleur; c.shadowBlur = 30 + 10 * Math.sin(F.t * 5); }
      c.fillStyle = actif ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.06)';
      F.rr(c, x - w / 2, y, w, h, 26); c.fill();
      c.restore();
      if (actif) { c.strokeStyle = P.couleur; c.lineWidth = 4; F.rr(c, x - w / 2, y, w, h, 26); c.stroke(); }
      jeton(c, x, y + 4, P.couleur);
      texteAjuste(c, P.nom, x, y + 80, w - 40, 40, CREME);
      F.texte(c, String(P.score), x, y + 140, 56, OR, { contour: false });
      if (!L.connecte(P)) F.texte(c, '📵 déconnecté', x, y + h + 30, 26, CORAIL, { contour: false });
      else if (actif) F.texte(c, 'à toi de jouer !', x, y + h + 30, 28, P.couleur, { contour: false });
    }

    function texteAjuste(c, txt, x, y, largeur, taille, couleur) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false });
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
      F.texte(c, b.sous, 0, 44, 36, NUIT, { contour: false, poids: 600 });
      c.restore();
    }

    function resultat(c) {
      if (!S.gagne && !S.nul) return;
      var t0 = S.gagne ? S.gagne.t0 : S.finT, a = Math.min(1, (F.t - t0) * F.V / 0.5);
      if ((F.t - t0) * F.V < 0.6) return;
      var txt = S.nul ? 'Match nul !' : joueur(S.gagne.qui).nom + ' aligne 4 !';
      var col = S.nul ? CREME : joueur(S.gagne.qui).couleur;
      c.save(); c.globalAlpha = Math.min(1, ((F.t - t0) * F.V - 0.6) / 0.4);
      c.fillStyle = 'rgba(10,16,32,.85)'; F.rr(c, 450, 40, 700, 130, 28); c.fill();
      c.strokeStyle = col; c.lineWidth = 4; F.rr(c, 450, 40, 700, 130, 28); c.stroke();
      texteAjuste(c, txt, 800, 90, 640, 56, col);
      F.texte(c, 'Manche suivante ou menu sur le téléphone', 800, 142, 24, 'rgba(244,241,255,.7)', { contour: false });
      c.restore();
      if (S.gagne && Math.random() < 0.25 * a) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([col, OR, MENTHE, CREME]), forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majChute(dt);
      F.virtuel(c, W, H, NUIT);
      fond(c);
      F.texte(c, 'Quatre d\'affilée', 60, 60, 46, CREME, { contour: false, align: 'left' });
      F.texte(c, 'Manche ' + S.manche + ' · aligne 4 jetons', 60, 108, 26, 'rgba(244,241,255,.6)', { contour: false, poids: 600, align: 'left' });
      plateau(c);
      curseur(c);
      carteJoueur(c, 0, 175);
      carteJoueur(c, 1, 1425);
      S.particules.dessiner(c);
      resultat(c);
      banniereDessin(c);
      c.restore();
    }

    L.initialiser({ score: 0 });
    nouvelleManche();
    if (window.QUATRE_IA && S.tour === 1) setTimeout(function () { lacher(); }, 1800);

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || m.t !== 'bouton' || !m.appui) return;
        var i = L.joueurs.indexOf(P);
        if (i !== S.tour || S.gagne || S.nul || S.chute) return;
        if (m.b === 'g') bouger(-1);
        else if (m.b === 'd') bouger(1);
        else if (m.b === 'lacher') lacher();
      },
      // Télécommande : flèches + OK pour le joueur dont c'est le tour (pratique pour tester).
      touche: function (k) {
        if (S.gagne || S.nul || S.chute) return;
        if (k === 37) bouger(-1); else if (k === 39) bouger(1); else if (k === 13 || k === 40) lacher();
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) majTelephones();
        else L.arrivee(j, { emoji: '🍿', titre: 'Duel en cours', texte: 'Regarde la télé ! Seuls deux joueurs s\'affrontent.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'quatre', nom: 'Quatre d\'affilée', emoji: '🔴', fond: 'linear-gradient(135deg,#3a2ca0,#ff6f61)',
    description: 'Duel à deux : lâchez vos jetons chacun votre tour, le premier qui en aligne 4 gagne la manche.',
    min: 2, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
