/*
 * Guerre de peinture — duel nerveux à 2 joueurs.
 * Chaque joueur est une boule de peinture néon dans l'arène : tout ce qu'il touche prend sa couleur,
 * y compris la peinture de l'autre. On va plus vite sur sa couleur, plus lentement sur celle de l'adversaire.
 * 💨 = ruée (si on percute l'autre, il est sonné et éclaboussé à sa couleur), 💣 = bombe de peinture
 * (se recharge en peignant). Bonus : rouleau géant, gel de l'adversaire, bombe pleine.
 * Manches de 60 s, la plus grande surface gagne. Premier à 2 manches.
 * Hooks de test : window.PEINTURE_IA = 1 (le joueur 2 joue seul) ou 2 (les deux), window.PEINTURE_DUREE (s),
 * window.PEINTURE_BUT (manches à gagner).
 */
(function (F) {
  'use strict';
  var COLS = 56, ROWS = 30, CASE = 26, X0 = 72, Y0 = 108, AW = COLS * CASE, AH = ROWS * CASE;
  var NUIT = '#0b0820', CREME = '#f4f1ff', OR = '#ffc857', CORAIL = '#ff4d6d', GLACE = '#7fdcff', VIOLET = '#8a5cff';
  var RAYON = 19, VITESSE = 330, PINCEAU = 1.75, PINCEAU_GROS = 3.3, RAYON_BOMBE = 5.6;
  var OBJETS = {
    rouleau: { couleur: '#5be37d', nom: 'Rouleau géant !' },
    gel: { couleur: GLACE, nom: 'Gel !' },
    bombe: { couleur: '#ff8c42', nom: 'Bombe pleine !' }
  };

  // ---------- Sons (synthé maison) ----------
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
  function souffle(duree, vol, filtre, glisse, type) {
    var a = ac(); if (!a) return;
    var n = Math.floor(a.sampleRate * duree), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(filtre || 2000, a.currentTime);
    if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, a.currentTime + duree);
    var g = a.createGain(); g.gain.value = vol || 0.3;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  var SON = {
    peint: function (k) { bip(F.alea(180, 260) + k * 6, 0.06, 'sine', 0.05, F.alea(90, 140)); souffle(0.06, 0.06, 900); },
    ruee: function () { souffle(0.3, 0.3, 500, 5000, 'bandpass'); bip(300, 0.2, 'triangle', 0.06, 900); },
    choc: function () { souffle(0.4, 0.6, 1800, 120); bip(140, 0.3, 'square', 0.12, 50); bip(900, 0.12, 'triangle', 0.08, 300, 0.02); },
    bombe: function () { souffle(0.9, 0.8, 2600, 90); bip(90, 0.6, 'sawtooth', 0.14, 35); [0, 5, 9].forEach(function (n, i) { bip(300 * Math.pow(2, n / 12), 0.2, 'sine', 0.06, 120, 0.05 + i * 0.03); }); },
    prete: function () { [0, 7, 12].forEach(function (n, i) { bip(700 * Math.pow(2, n / 12), 0.08, 'square', 0.05, null, i * 0.05); }); },
    bonus: function () { [0, 4, 7, 12, 16].forEach(function (n, i) { bip(660 * Math.pow(2, n / 12), 0.09, 'square', 0.06, null, i * 0.04); }); },
    gel: function () { [0, 7, 12, 19].forEach(function (n, i) { bip(1200 * Math.pow(2, n / 12), 0.15, 'sine', 0.05, null, i * 0.05); }); },
    tic: function (k) { bip(k ? 1500 : 1000, 0.07, 'square', 0.07); },
    gong: function () { bip(220, 1.2, 'triangle', 0.18, 110); souffle(0.8, 0.3, 4000, 300); },
    roule: function (p) { bip(200 + p * 600, 0.05, 'square', 0.04); }
  };

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var BUT = window.PEINTURE_BUT || 2, DUREE = window.PEINTURE_DUREE || 60;
    var S = {
      etat: 'compte', manche: 0, t: 0, tEtat: 0, joueurs: [], objets: [], obstacles: null, grille: null, compte: [0, 0],
      prochainBonus: 6, particules: new F.Particules(), secousse: 0, flash: 0, banniere: null, gagnantMatch: null,
      dispositions: F.melanger([1, 2, 3, 4, 5]), ondes: [], eclats: [], flottants: [], dernierTic: null
    };
    var fondCache = null, peinture = null, pc = null;

    L.stats = function (P) {
      var j = S.joueurs[L.joueurs.indexOf(P)];
      return { texte: '🏆 ' + P.score + '/' + BUT + (j && j.charge >= 1 ? '   💣 PRÊTE !' : '') };
    };

    function idx(x, y) { return y * COLS + x; }
    function bloque(cx, cy) { return cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || S.obstacles[idx(cx, cy)] === 1; }

    // ---------- Arènes ----------
    function bloc(x0, y0, w, h) { for (var x = x0; x < x0 + w; x++) for (var y = y0; y < y0 + h; y++) S.obstacles[idx(x, y)] = 1; }
    function rond(cx, cy, r) { for (var x = 0; x < COLS; x++) for (var y = 0; y < ROWS; y++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) S.obstacles[idx(x, y)] = 1; }
    function disposer(n) {
      S.obstacles = new Uint8Array(COLS * ROWS);
      if (n === 1) { bloc(14, 6, 4, 4); bloc(38, 6, 4, 4); bloc(14, 20, 4, 4); bloc(38, 20, 4, 4); rond(27.5, 14.5, 2.2); }
      else if (n === 2) { bloc(27, 0, 2, 9); bloc(27, 21, 2, 9); bloc(12, 14, 8, 2); bloc(36, 14, 8, 2); }
      else if (n === 3) { for (var x = 11; x <= 43; x += 8) for (var y = 5; y <= 23; y += 6) if ((x + y) % 2) bloc(x, y, 2, 2); }
      else if (n === 4) { rond(18, 9, 2.6); rond(37, 20, 2.6); rond(37, 9, 1.5); rond(18, 20, 1.5); }
      else if (n === 5) { bloc(10, 8, 12, 1); bloc(34, 21, 12, 1); bloc(34, 8, 1, 7); bloc(21, 15, 1, 7); }
      // Zones de départ libres
      for (var a = 2; a < 9; a++) for (var b = 11; b < 19; b++) { S.obstacles[idx(a, b)] = 0; S.obstacles[idx(COLS - 1 - a, b)] = 0; }
    }

    // ---------- Peinture ----------
    function couleurCase(i, cx, cy) {
      var col = L.joueurs[i].couleur;
      return (cx + cy) % 2 ? col : F.assombrir(col, 0.07);
    }
    function dessinerCase(cx, cy) {
      var k = idx(cx, cy), o = S.grille[k], x = cx * CASE, y = cy * CASE;
      pc.clearRect(x, y, CASE, CASE);
      if (o === 255) return;
      pc.fillStyle = couleurCase(o, cx, cy); pc.fillRect(x, y, CASE, CASE);
      pc.fillStyle = 'rgba(255,255,255,.10)'; pc.fillRect(x, y, CASE, 3);
    }
    function preparerPeinture() {
      peinture = document.createElement('canvas'); peinture.width = AW; peinture.height = AH;
      pc = peinture.getContext('2d');
      pc.clearRect(0, 0, AW, AH);
    }
    // Peint un disque (en cases) au centre (px, py en pixels d'arène). Renvoie le nombre de cases gagnées.
    function peindre(i, px, py, r, recolte) {
      var ccx = px / CASE, ccy = py / CASE, gagne = 0, vole = 0;
      var x0 = Math.max(0, Math.floor(ccx - r)), x1 = Math.min(COLS - 1, Math.floor(ccx + r));
      var y0 = Math.max(0, Math.floor(ccy - r)), y1 = Math.min(ROWS - 1, Math.floor(ccy + r));
      for (var cx = x0; cx <= x1; cx++) for (var cy = y0; cy <= y1; cy++) {
        var dx = cx + 0.5 - ccx, dy = cy + 0.5 - ccy;
        if (dx * dx + dy * dy > r * r) continue;
        var k = idx(cx, cy);
        if (S.obstacles[k] === 1) continue;
        var o = S.grille[k];
        if (o === i) continue;
        if (o !== 255) { S.compte[o]--; vole++; }
        S.grille[k] = i; S.compte[i]++; gagne++;
        dessinerCase(cx, cy);
        if (S.eclats.length < 500) S.eclats.push({ x: cx, y: cy, t0: F.t });
      }
      if (recolte) {
        var j = S.joueurs[i];
        var avant = j.charge;
        j.charge = Math.min(1, j.charge + (gagne + vole * 0.6) / 200);
        if (avant < 1 && j.charge >= 1) { SON.prete(); vibre(j, [40, 40, 40]); majTelephones(); texteFlottant(X0 + j.x, Y0 + j.y - 30, '💣 prête !', OR); }
      }
      return gagne;
    }

    // ---------- Manches ----------
    function nouvelleManche() {
      S.manche++;
      S.t = 0; S.prochainBonus = F.alea(5, 7); S.objets = []; S.ondes = []; S.eclats = []; S.banniere = null;
      disposer(S.manche === 1 ? 1 : S.dispositions[(S.manche - 2) % S.dispositions.length]);
      S.grille = new Uint8Array(COLS * ROWS); S.grille.fill(255); S.compte = [0, 0];
      preparerPeinture();
      S.libres = 0; for (var k = 0; k < S.obstacles.length; k++) if (!S.obstacles[k]) S.libres++;
      S.joueurs = L.joueurs.map(function (P, i) {
        var x = (i === 0 ? 5 : COLS - 5) * CASE, y = 15 * CASE;
        return { P: P, i: i, x: x, y: y, vx: 0, vy: 0, ix: 0, iy: 0, dirX: i === 0 ? 1 : -1, dirY: 0,
          ruee: 0, recharge: 0, sonne: 0, gel: 0, gros: 0, charge: 0.25, ecrase: 0, sonPeint: 0,
          ia: !!window.PEINTURE_IA && (i === 1 || window.PEINTURE_IA >= 2), iaCible: null, iaT: 0 };
      });
      S.joueurs.forEach(function (j) { peindre(j.i, j.x, j.y, 3, false); });
      changerEtat('compte');
      majTelephones();
    }
    function changerEtat(e) { S.etat = e; S.tEtat = 0; }

    function caseLibre() {
      for (var essai = 0; essai < 200; essai++) {
        var cx = F.entier(2, COLS - 3), cy = F.entier(2, ROWS - 3);
        if (S.obstacles[idx(cx, cy)]) continue;
        var x = (cx + 0.5) * CASE, y = (cy + 0.5) * CASE;
        if (S.joueurs.some(function (j) { return Math.hypot(j.x - x, j.y - y) < 160; })) continue;
        if (S.objets.some(function (o) { return Math.hypot(o.x - x, o.y - y) < 120; })) continue;
        return { x: x, y: y };
      }
      return null;
    }
    function poserObjet() {
      var c = caseLibre(); if (!c) return;
      S.objets.push({ x: c.x, y: c.y, type: F.choisir(['rouleau', 'rouleau', 'gel', 'bombe']), t0: S.t, vie: 9 });
    }

    // ---------- Actions ----------
    function ruer(j) {
      if (S.etat !== 'jeu' || j.sonne > 0 || j.recharge > 0) return;
      var n = Math.hypot(j.ix, j.iy);
      var dx = n ? j.ix / n : j.dirX, dy = n ? j.iy / n : j.dirY;
      j.ruee = 0.2; j.recharge = 1.4; j.rx = dx; j.ry = dy;
      j.vx = dx * VITESSE * 3.2; j.vy = dy * VITESSE * 3.2;
      SON.ruee();
    }
    function bombe(j) {
      if (S.etat !== 'jeu' || j.charge < 1 || j.sonne > 0) return;
      j.charge = 0; S.nbBombes = (S.nbBombes || 0) + 1;
      var n = peindre(j.i, j.x, j.y, RAYON_BOMBE, false);
      SON.bombe(); vibre(j, 120);
      S.secousse = Math.max(S.secousse, 0.45); S.flash = 0.12;
      var x = X0 + j.x, y = Y0 + j.y;
      S.ondes.push({ x: x, y: y, t0: F.t, couleur: j.P.couleur, r: RAYON_BOMBE * CASE, epais: true });
      S.particules.gerbe(x, y, 70, { couleurs: [j.P.couleur, F.eclaircir(j.P.couleur, 0.4), CREME], vmin: 250, vmax: 900, haut: 0, g: 500, vie: 1, tmin: 5, tmax: 14 });
      texteFlottant(x, y - 40, '+' + n, j.P.couleur);
      var a = S.joueurs[1 - j.i];
      if (a && Math.hypot(a.x - j.x, a.y - j.y) < RAYON_BOMBE * CASE) sonner(a, 0.9, a.x - j.x, a.y - j.y);
      majTelephones();
    }
    function sonner(j, duree, dx, dy) {
      var n = Math.hypot(dx, dy) || 1;
      j.sonne = duree; j.ruee = 0;
      j.vx = dx / n * 700; j.vy = dy / n * 700;
      vibre(j, [250, 60, 250]);
    }
    function heurter(a, b) {
      // a percute b pendant sa ruée
      var x = X0 + (a.x + b.x) / 2, y = Y0 + (a.y + b.y) / 2;
      sonner(b, 1.2, b.x - a.x, b.y - a.y); S.nbChocs = (S.nbChocs || 0) + 1;
      a.ruee = 0; a.vx *= -0.2; a.vy *= -0.2;
      var n = peindre(a.i, b.x, b.y, 3.2, true);
      SON.choc(); vibre(a, 60);
      S.secousse = Math.max(S.secousse, 0.5); S.flash = 0.1;
      S.ondes.push({ x: x, y: y, t0: F.t, couleur: a.P.couleur, r: 110 });
      S.particules.gerbe(x, y, 45, { couleurs: [a.P.couleur, CREME, OR], vmin: 200, vmax: 800, haut: 0, g: 400, vie: 0.9, tmin: 4, tmax: 11 });
      texteFlottant(X0 + b.x, Y0 + b.y - 40, 'SPLASH ! +' + n, a.P.couleur);
    }
    function prendre(j, o) {
      var x = X0 + o.x, y = Y0 + o.y, col = OBJETS[o.type].couleur;
      SON.bonus(); vibre(j, 60);
      S.particules.gerbe(x, y, 24, { couleurs: [col, CREME, j.P.couleur], vmin: 150, vmax: 450, haut: 0, g: 0, vie: 0.7, tmin: 3, tmax: 8 });
      S.ondes.push({ x: x, y: y, t0: F.t, couleur: col, r: 70 });
      texteFlottant(x, y - 30, OBJETS[o.type].nom, col);
      if (o.type === 'rouleau') j.gros = 5;
      else if (o.type === 'bombe') { if (j.charge < 1) { j.charge = 1; majTelephones(); } }
      else if (o.type === 'gel') {
        var a = S.joueurs[1 - j.i];
        if (a) { a.gel = 3.5; SON.gel(); vibre(a, [80, 40, 80]); for (var k = 0; k < 14; k++) S.particules.ajouter(X0 + a.x, Y0 + a.y, { vx: F.alea(-120, 120), vy: F.alea(-160, 20), g: 100, vie: 0.9, taille: 6, couleur: GLACE }); }
      }
    }
    function texteFlottant(x, y, txt, col) { S.flottants.push({ x: x, y: y, txt: txt, col: col, t0: F.t }); }
    function vibre(j, ms) { var jj = L.jDe(j.P); if (jj) api.envoyer(jj, { t: 'vibre', ms: ms }); }

    // ---------- IA (tests et joueur seul) ----------
    function penserIA(j, dt) {
      j.iaT -= dt;
      var a = S.joueurs[1 - j.i];
      if (j.iaT <= 0 || !j.iaCible) {
        j.iaT = F.alea(0.4, 0.9);
        var best = null, bv = -1e9;
        for (var e = 0; e < 40; e++) {
          var cx = F.entier(0, COLS - 1), cy = F.entier(0, ROWS - 1), k = idx(cx, cy);
          if (S.obstacles[k]) continue;
          var x = (cx + 0.5) * CASE, y = (cy + 0.5) * CASE, d = Math.hypot(x - j.x, y - j.y);
          var v = (S.grille[k] === j.i ? -6 : S.grille[k] === 255 ? 4 : 6) - d / 90;
          if (v > bv) { bv = v; best = { x: x, y: y }; }
        }
        S.objets.forEach(function (o) { var d = Math.hypot(o.x - j.x, o.y - j.y); if (d < 300 && 12 - d / 60 > bv) { bv = 12 - d / 60; best = { x: o.x, y: o.y }; } });
        j.iaCible = best;
      }
      if (j.iaCible) {
        var dx = j.iaCible.x - j.x, dy = j.iaCible.y - j.y;
        j.ix = Math.abs(dx) > 14 ? Math.sign(dx) : 0; j.iy = Math.abs(dy) > 14 ? Math.sign(dy) : 0;
        if (!j.ix && !j.iy) j.iaCible = null;
        if (j.bloqueT > 0.25) { j.iaCible = null; j.bloqueT = 0; }
      }
      if (a && Math.hypot(a.x - j.x, a.y - j.y) < 170 && Math.random() < 0.04) {
        var n = Math.hypot(a.x - j.x, a.y - j.y) || 1; j.ix = Math.round((a.x - j.x) / n); j.iy = Math.round((a.y - j.y) / n); ruer(j);
      }
      if (j.charge >= 1 && Math.random() < 0.02) bombe(j);
    }

    // ---------- Physique ----------
    function libre(x, y) {
      var r = RAYON - 3;
      return !bloque(Math.floor((x - r) / CASE), Math.floor((y - r) / CASE)) && !bloque(Math.floor((x + r) / CASE), Math.floor((y - r) / CASE)) &&
        !bloque(Math.floor((x - r) / CASE), Math.floor((y + r) / CASE)) && !bloque(Math.floor((x + r) / CASE), Math.floor((y + r) / CASE));
    }
    function majJoueur(j, dt) {
      if (j.ia) penserIA(j, dt);
      j.sonne = Math.max(0, j.sonne - dt); j.gel = Math.max(0, j.gel - dt); j.gros = Math.max(0, j.gros - dt);
      j.recharge = Math.max(0, j.recharge - dt); j.ecrase = Math.max(0, j.ecrase - dt * 4);
      var sous = S.grille[idx(F.borne(Math.floor(j.x / CASE), 0, COLS - 1), F.borne(Math.floor(j.y / CASE), 0, ROWS - 1))];
      var mult = sous === j.i ? 1.18 : sous === 255 ? 1 : 0.82;
      if (j.gel > 0) mult *= 0.5;
      var ix = j.ix, iy = j.iy, n = Math.hypot(ix, iy);
      if (n) { ix /= n; iy /= n; j.dirX = ix; j.dirY = iy; }
      if (j.ruee > 0) {
        j.ruee -= dt;
        if (Math.random() < 0.9) S.particules.ajouter(X0 + j.x, Y0 + j.y, { vx: F.alea(-50, 50), vy: F.alea(-50, 50), g: 0, vie: 0.35, taille: F.alea(8, 14), couleur: F.eclaircir(j.P.couleur, 0.3) });
      } else if (j.sonne > 0) {
        j.vx *= Math.pow(0.02, dt); j.vy *= Math.pow(0.02, dt);
      } else {
        var cible = VITESSE * mult, k = 1 - Math.pow(0.0005, dt);
        j.vx += (ix * cible - j.vx) * k; j.vy += (iy * cible - j.vy) * k;
      }
      var ox = j.x, oy = j.y;
      var nx = j.x + j.vx * dt;
      if (libre(nx, j.y)) j.x = nx; else { if (Math.abs(j.vx) > 400) { j.ecrase = 1; } j.vx *= j.ruee > 0 || j.sonne > 0 ? -0.5 : 0; }
      var ny = j.y + j.vy * dt;
      if (libre(j.x, ny)) j.y = ny; else { if (Math.abs(j.vy) > 400) { j.ecrase = 1; } j.vy *= j.ruee > 0 || j.sonne > 0 ? -0.5 : 0; }
      j.x = F.borne(j.x, RAYON, AW - RAYON); j.y = F.borne(j.y, RAYON, AH - RAYON);
      var bouge = Math.hypot(j.x - ox, j.y - oy);
      j.bloqueT = (n && bouge < 0.3) ? (j.bloqueT || 0) + dt : 0;
      if (j.sonne <= 0) {
        var g = peindre(j.i, j.x, j.y, j.gros > 0 ? PINCEAU_GROS : PINCEAU, true);
        j.sonPeint -= dt;
        if (g > 0 && j.sonPeint <= 0) { SON.peint(Math.min(g, 10)); j.sonPeint = 0.09; }
        if (g > 0 && Math.random() < 0.5) S.particules.ajouter(X0 + j.x - j.dirX * RAYON, Y0 + j.y - j.dirY * RAYON, { vx: F.alea(-90, 90) - j.dirX * 60, vy: F.alea(-90, 90) - j.dirY * 60, g: 0, vie: 0.4, taille: F.alea(3, 7), couleur: j.P.couleur });
      }
    }
    function collisions() {
      var a = S.joueurs[0], b = S.joueurs[1];
      if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      if (d >= RAYON * 2) return;
      if (a.ruee > 0 && b.ruee <= 0 && b.sonne <= 0) heurter(a, b);
      else if (b.ruee > 0 && a.ruee <= 0 && a.sonne <= 0) heurter(b, a);
      else if (a.ruee > 0 && b.ruee > 0) { a.ruee = b.ruee = 0; sonner(a, 0.5, -dx, -dy); sonner(b, 0.5, dx, dy); SON.choc(); S.secousse = 0.4; }
      var p = (RAYON * 2 - d) / 2, ux = dx / d, uy = dy / d;
      if (libre(a.x - ux * p, a.y - uy * p)) { a.x -= ux * p; a.y -= uy * p; }
      if (libre(b.x + ux * p, b.y + uy * p)) { b.x += ux * p; b.y += uy * p; }
    }

    function majJeu(dt) {
      S.t += dt;
      if (S.t >= S.prochainBonus) { S.prochainBonus = S.t + F.alea(5, 8); if (S.objets.length < 3) poserObjet(); }
      S.objets = S.objets.filter(function (o) { return S.t - o.t0 < o.vie; });
      S.joueurs.forEach(function (j) { majJoueur(j, dt); });
      collisions();
      S.joueurs.forEach(function (j) {
        for (var i = S.objets.length - 1; i >= 0; i--) {
          var o = S.objets[i];
          if (Math.hypot(o.x - j.x, o.y - j.y) < RAYON + 18) { S.objets.splice(i, 1); prendre(j, o); }
        }
      });
      var reste = Math.ceil(DUREE - S.t);
      if (reste <= 10 && reste !== S.dernierTic && reste > 0) { S.dernierTic = reste; SON.tic(reste <= 3); if (reste === 10) texteFlottant(800, 470, '10 secondes !', CORAIL); }
      if (S.t >= DUREE) finManche();
    }

    function finManche() {
      changerEtat('comptage'); F.musique(null); SON.gong();
      S.joueurs.forEach(function (j) { j.vx = j.vy = 0; j.ruee = 0; vibre(j, 200); });
      S.dernierTic = null;
      var a = S.compte[0], b = S.compte[1];
      var g = a === b ? null : (a > b ? 0 : 1);
      S.resultat = { g: g, pct: [a / S.libres * 100, b / S.libres * 100] };
    }
    function annoncer() {
      var g = S.resultat.g, P = g === null ? null : L.joueurs[g];
      changerEtat('fin');
      if (P) {
        P.score++;
        var ecart = Math.abs(S.resultat.pct[0] - S.resultat.pct[1]);
        S.banniere = { texte: P.nom + ' gagne la manche !', sous: Math.round(S.resultat.pct[g]) + ' % de l\'arène' + (ecart < 3 ? '  ·  à un cheveu !' : ''), couleur: P.couleur };
        if (P.score >= BUT) S.gagnantMatch = P;
        F.son.gain();
        for (var k = 0; k < 80; k++) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 260), g: 160, vie: 4, taille: F.alea(8, 16), couleur: F.choisir([P.couleur, OR, CREME]), forme: 'confetti' });
      } else {
        S.banniere = { texte: 'Égalité parfaite !', sous: 'Personne ne marque', couleur: CREME };
        F.son.perte();
      }
      majTelephones();
    }

    // ---------- Téléphones ----------
    function majTelephones() {
      L.joueurs.forEach(function (P, i) {
        if (S.etat === 'match') {
          var gagne = S.gagnantMatch === P, Q = L.joueurs[1 - i];
          L.demander(P, {
            emoji: gagne ? '🏆' : '🎨', titre: gagne ? 'Tu as tout repeint !' : Q.nom + ' a tout repeint…',
            texte: 'Manches : ' + P.nom + ' ' + P.score + ' – ' + Q.score + ' ' + Q.nom, fond: 'linear-gradient(180deg,#2a1260,#0b0820)',
            boutons: [{ id: 'encore', label: '🔁 Revanche', couleur: '#3ec1a6' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
          return;
        }
        L.ui(P, { pad: true, boutons: [{ id: 'ruee', label: '💨' }, { id: 'bombe', label: '💣' }] });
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
        if (!L.joueurs.every(L.connecte) && !window.PEINTURE_IA) return; // pause si un téléphone décroche
        majJeu(dt);
      } else if (S.etat === 'comptage') {
        var p = Math.min(1, S.tEtat / 2);
        if (Math.floor(p * 20) !== S.dernierRoule && p < 1) { S.dernierRoule = Math.floor(p * 20); SON.roule(p); }
        if (S.tEtat > 2.6) annoncer();
      } else if (S.etat === 'fin') {
        if (S.tEtat > 3) {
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
      c.fillStyle = 'rgba(10,6,30,.8)'; c.fillRect(X0, Y0, AW, AH);
      c.fillStyle = 'rgba(140,110,255,.10)';
      for (var x = 0; x < COLS; x++) for (var y = 0; y < ROWS; y++) if ((x + y) % 2) c.fillRect(X0 + x * CASE, Y0 + y * CASE, CASE, CASE);
      [[16, 'rgba(138,92,255,.10)'], [9, 'rgba(138,92,255,.25)'], [3, '#b49bff']].forEach(function (b) {
        c.strokeStyle = b[1]; c.lineWidth = b[0]; F.rr(c, X0 - 4, Y0 - 4, AW + 8, AH + 8, 10); c.stroke();
      });
    }
    function dessinerObstacles(c) {
      for (var k = 0; k < S.obstacles.length; k++) {
        if (!S.obstacles[k]) continue;
        var x = X0 + (k % COLS) * CASE, y = Y0 + Math.floor(k / COLS) * CASE;
        c.fillStyle = '#2c2063'; c.fillRect(x, y, CASE, CASE);
        c.fillStyle = '#4a3a9c'; c.fillRect(x, y, CASE, 5);
      }
    }
    function dessinerEclats(c) {
      S.eclats = S.eclats.filter(function (e) { return F.t - e.t0 < 0.3; });
      S.eclats.forEach(function (e) {
        var p = (F.t - e.t0) / 0.3;
        c.globalAlpha = 0.6 * (1 - p); c.fillStyle = '#fff';
        var m = p * 6; c.fillRect(X0 + e.x * CASE - 2 + m, Y0 + e.y * CASE - 2 + m, CASE + 4 - 2 * m, CASE + 4 - 2 * m);
      });
      c.globalAlpha = 1;
    }
    function dessinerObjets(c) {
      S.objets.forEach(function (o) {
        var x = X0 + o.x, y = Y0 + o.y, age = S.t - o.t0, reste = o.vie - age;
        if (reste < 2.5 && Math.floor(reste * 6) % 2) return;
        var s = Math.min(1, age * 5) * (1 + 0.12 * Math.sin(F.t * 7 + o.x)), col = OBJETS[o.type].couleur;
        c.save(); c.translate(x, y); c.scale(s, s);
        c.globalAlpha = 0.25; c.fillStyle = col; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); c.globalAlpha = 1;
        c.fillStyle = '#140c34'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill();
        c.strokeStyle = col; c.lineWidth = 3; c.stroke();
        c.fillStyle = col; c.strokeStyle = col;
        if (o.type === 'rouleau') {
          c.fillRect(-11, -10, 22, 9); c.fillRect(-2, -1, 4, 6); c.fillRect(-3, 4, 6, 9);
        } else if (o.type === 'gel') {
          c.lineWidth = 2.5; c.lineCap = 'round';
          for (var k = 0; k < 3; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.moveTo(7, -4); c.lineTo(10, 0); c.lineTo(7, 4); c.moveTo(-7, -4); c.lineTo(-10, 0); c.lineTo(-7, 4); c.stroke(); }
        } else {
          c.fillStyle = '#2b2b3a'; c.beginPath(); c.arc(0, 3, 9, 0, 7); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
          c.beginPath(); c.moveTo(4, -5); c.quadraticCurveTo(8, -12, 12, -10); c.stroke();
          c.fillStyle = Math.sin(F.t * 30) > 0 ? OR : '#fff'; c.beginPath(); c.arc(12, -10, 3, 0, 7); c.fill();
        }
        c.restore();
      });
    }
    function dessinerJoueur(c, j) {
      var x = X0 + j.x, y = Y0 + j.y, col = j.P.couleur, v = Math.hypot(j.vx, j.vy);
      var etire = Math.min(0.35, v / 1600) - j.ecrase * 0.25, ang = Math.atan2(j.vy, j.vx);
      // Ombre
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 4, y + 8, RAYON * 1.05, RAYON * 0.8, 0, 0, 7); c.fill();
      if (j.gros > 0) { c.globalAlpha = 0.25 + 0.15 * Math.sin(F.t * 12); c.fillStyle = col; c.beginPath(); c.arc(x, y, PINCEAU_GROS * CASE, 0, 7); c.fill(); c.globalAlpha = 1; }
      c.save(); c.translate(x, y);
      if (v > 20) c.rotate(ang);
      c.scale(1 + etire, 1 - etire * 0.7);
      if (v > 20) c.rotate(-ang);
      var r = RAYON * (1 + 0.05 * Math.sin(F.t * 10 + j.i));
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(0, 0, r + 4, 0, 7); c.fill();
      c.fillStyle = j.sonne > 0 && Math.floor(F.t * 14) % 2 ? '#ffffff' : col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(-6, -7, 5, 0, 7); c.fill();
      if (j.gel > 0) { c.strokeStyle = GLACE; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, r + 2, 0, 7); c.stroke(); }
      // Yeux
      var dx = j.dirX, dy = j.dirY, ax = -dy, ay = dx;
      [-1, 1].forEach(function (s) {
        var ex = dx * 6 + ax * 7 * s, ey = dy * 6 + ay * 7 * s;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 5.5, 0, 7); c.fill();
        c.fillStyle = '#140c34';
        if (j.sonne > 0) { c.lineWidth = 2; c.strokeStyle = '#140c34'; c.beginPath(); c.moveTo(ex - 3, ey - 3); c.lineTo(ex + 3, ey + 3); c.moveTo(ex + 3, ey - 3); c.lineTo(ex - 3, ey + 3); c.stroke(); }
        else { c.beginPath(); c.arc(ex + dx * 2, ey + dy * 2, 2.8, 0, 7); c.fill(); }
      });
      c.restore();
      // Étoiles quand sonné
      if (j.sonne > 0) for (var k = 0; k < 3; k++) {
        var a = F.t * 6 + k * 2.1;
        F.texte(c, '★', x + Math.cos(a) * 26, y - 26 + Math.sin(a) * 8, 18, OR, { contour: false });
      }
      // Jauge de ruée sous le joueur
      if (j.recharge > 0) {
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3;
        c.beginPath(); c.arc(x, y, RAYON + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - j.recharge / 1.4)); c.stroke();
      }
      if (j.charge >= 1) { c.globalAlpha = 0.5 + 0.5 * Math.sin(F.t * 10); F.texte(c, '💣', x, y - 38, 22, OR, { contour: false }); c.globalAlpha = 1; }
    }

    function hud(c) {
      var total = S.libres || 1, a = S.compte[0], b = S.compte[1];
      if (S.etat === 'comptage') { var p = F.ease.out(Math.min(1, S.tEtat / 2)); a *= p; b *= p; }
      // Barre de domination
      var bx = 360, bw = 880, by = 70, bh = 22;
      c.fillStyle = 'rgba(255,255,255,.10)'; F.rr(c, bx, by, bw, bh, 11); c.fill();
      var wa = bw * a / total, wb = bw * b / total;
      if (L.joueurs[0]) { c.fillStyle = L.joueurs[0].couleur; F.rr(c, bx, by, Math.max(0, wa), bh, 11); c.fill(); }
      if (L.joueurs[1]) { c.fillStyle = L.joueurs[1].couleur; F.rr(c, bx + bw - wb, by, Math.max(0, wb), bh, 11); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(bx + bw / 2 - 1, by - 4, 2, bh + 8);
      L.joueurs.forEach(function (P, i) {
        var j = S.joueurs[i], g = i === 0, x = g ? X0 : X0 + AW, al = g ? 'left' : 'right', sg = g ? 1 : -1;
        c.fillStyle = P.couleur; c.beginPath(); c.arc(x + sg * 18, 38, 16, 0, 7); c.fill();
        F.texte(c, P.nom, x + sg * 46, 38, 32, CREME, { align: al, contour: false });
        c.font = '700 32px ' + F.POLICE;
        var w = c.measureText(P.nom).width;
        for (var k = 0; k < BUT; k++) {
          var px = x + sg * (68 + w + k * 28);
          c.beginPath(); c.arc(px, 38, 10, 0, 7);
          if (k < P.score) { c.fillStyle = P.couleur; c.fill(); } else { c.strokeStyle = 'rgba(244,241,255,.35)'; c.lineWidth = 3; c.stroke(); }
        }
        var pct = Math.round((i === 0 ? a : b) / total * 100);
        F.texte(c, pct + ' %', g ? bx - 14 : bx + bw + 14, by + 12, 30, P.couleur, { align: g ? 'right' : 'left', contour: false });
        if (!j) return;
        // Jauge de bombe
        var jw = 130, jx = g ? x : x - jw;
        c.fillStyle = 'rgba(255,255,255,.12)'; F.rr(c, jx, 72, jw, 14, 7); c.fill();
        var jl = Math.max(14, jw * j.charge);
        c.fillStyle = j.charge >= 1 ? (Math.sin(F.t * 12) > 0 ? OR : '#fff') : '#ff8c42'; F.rr(c, g ? jx : jx + jw - jl, 72, jl, 14, 7); c.fill();
        F.texte(c, '💣', g ? jx + jw + 18 : jx - 18, 80, 20, CREME, { contour: false });
        if (!L.connecte(P) && !window.PEINTURE_IA) F.texte(c, '📵', g ? jx + jw + 50 : jx - 50, 80, 22, CORAIL, { contour: false });
      });
      // Chrono
      var reste = Math.max(0, DUREE - S.t), urgent = reste <= 10 && S.etat === 'jeu';
      var sc = urgent ? 1 + 0.15 * Math.max(0, 1 - (reste % 1) * 3) : 1;
      c.save(); c.translate(800, 34); c.scale(sc, sc);
      F.texte(c, S.etat === 'compte' ? 'Manche ' + S.manche : Math.ceil(reste) + ' s', 0, 0, 38, urgent ? CORAIL : CREME, { contour: false });
      c.restore();
    }

    function effets(c) {
      S.ondes = S.ondes.filter(function (o) { return F.t - o.t0 < 0.55; });
      S.ondes.forEach(function (o) {
        var p = (F.t - o.t0) / 0.55;
        c.globalAlpha = 1 - p; c.strokeStyle = o.couleur; c.lineWidth = (o.epais ? 16 : 6) * (1 - p) + 1;
        c.beginPath(); c.arc(o.x, o.y, 10 + p * o.r, 0, 7); c.stroke();
      });
      c.globalAlpha = 1;
      S.flottants = S.flottants.filter(function (f) { return F.t - f.t0 < 1; });
      S.flottants.forEach(function (f) {
        var p = (F.t - f.t0) / 1;
        c.globalAlpha = 1 - p * p;
        F.texte(c, f.txt, f.x, f.y - 20 - p * 40, f.x === 800 ? 70 : 28, f.col, { contour: 'rgba(0,0,0,.7)' });
      });
      c.globalAlpha = 1;
    }

    function surcouches(c) {
      if (S.etat === 'compte') {
        var n = Math.ceil(3 - S.tEtat / 0.7), p = (S.tEtat % 0.7) / 0.7;
        c.fillStyle = 'rgba(7,5,26,.35)'; c.fillRect(X0, Y0, AW, AH);
        if (n > 0) {
          c.save(); c.translate(800, 470); var sc = 1.6 - 0.6 * F.ease.out(p); c.scale(sc, sc); c.globalAlpha = 1 - p * 0.6;
          F.texte(c, String(n), 0, 0, 160, CREME, { contour: 'rgba(0,0,0,.6)' }); c.restore();
        }
        if (S.manche === 1) {
          c.fillStyle = 'rgba(7,5,26,.88)'; F.rr(c, 300, 680, 1000, 160, 24); c.fill();
          F.texte(c, 'Croix = bouger   ·   💨 = ruée (percute l\'autre !)   ·   💣 = bombe de peinture', 800, 718, 26, CREME, { contour: false });
          F.texte(c, 'Repeins l\'arène à ta couleur en 60 s. Tu files sur ta couleur, tu rames sur celle de l\'autre.', 800, 760, 21, 'rgba(244,241,255,.78)', { contour: false, poids: 600 });
          F.texte(c, 'La bombe se recharge en peignant. Bonus : 🟩 rouleau géant · ❄ gèle l\'autre · 💣 bombe pleine', 800, 796, 21, 'rgba(244,241,255,.78)', { contour: false, poids: 600 });
        } else F.texte(c, 'Manche ' + S.manche, 800, 330, 48, OR, { contour: 'rgba(0,0,0,.6)' });
      }
      if (S.etat === 'jeu' && S.go && F.t - S.go < 0.6) {
        var q = (F.t - S.go) / 0.6;
        c.save(); c.globalAlpha = 1 - q; c.translate(800, 470); c.scale(1 + q, 1 + q);
        F.texte(c, 'PEIGNEZ !', 0, 0, 120, OR, { contour: 'rgba(0,0,0,.6)' }); c.restore();
      }
      if (S.etat === 'jeu' && !L.joueurs.every(L.connecte) && !window.PEINTURE_IA) {
        c.fillStyle = 'rgba(7,5,26,.7)'; c.fillRect(0, 0, 1600, 900);
        F.texte(c, '⏸ Pause : un téléphone s\'est déconnecté', 800, 450, 44, CREME, { contour: false });
      }
      if (S.etat === 'comptage') {
        c.save(); c.globalAlpha = Math.min(1, S.tEtat * 3);
        F.texte(c, 'TEMPS ÉCOULÉ !', 800, 470, 96, CREME, { contour: 'rgba(0,0,0,.7)' }); c.restore();
      }
      if ((S.etat === 'fin' && S.tEtat > 0.2) || S.etat === 'match') {
        var b = S.etat === 'match'
          ? { texte: '🏆 ' + S.gagnantMatch.nom + ' remporte la guerre !', sous: L.joueurs[0].nom + ' ' + L.joueurs[0].score + ' – ' + L.joueurs[1].score + ' ' + L.joueurs[1].nom + '  ·  Revanche ou menu sur le téléphone', couleur: S.gagnantMatch.couleur }
          : S.banniere;
        var t = S.etat === 'match' ? 1 : Math.min(1, (S.tEtat - 0.2) / 0.3);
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
      if (S.secousse > 0) { var a = S.secousse * 26; c.translate(F.alea(-a, a), F.alea(-a, a)); }
      c.drawImage(fondCache, 0, 0);
      if (peinture) c.drawImage(peinture, X0, Y0);
      dessinerEclats(c);
      dessinerObstacles(c);
      dessinerObjets(c);
      S.joueurs.forEach(function (j) { dessinerJoueur(c, j); });
      effets(c);
      S.particules.dessiner(c);
      hud(c);
      surcouches(c);
      if (S.flash > 0) { c.globalAlpha = S.flash / 0.12 * 0.5; c.fillStyle = '#fff'; c.fillRect(-50, -50, 1700, 1000); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
      c.restore();
    }

    L.initialiser({ score: 0 });
    nouvelleManche();
    if (window.PEINTURE_IA) window.PEINTURE_ETAT = function () { return { e: S.etat, t: S.t, m: S.manche, c: S.compte.slice(), b: S.nbBombes, h: S.nbChocs, s: L.joueurs.map(function (P) { return P.score; }) }; };

    function joueurDe(j) { var P = L.PDe(j); return P ? S.joueurs[L.joueurs.indexOf(P)] : null; }
    return {
      image: image,
      message: function (jj, m) {
        if (L.recevoir(jj, m)) return;
        var j = joueurDe(jj);
        if (!j || j.ia) return;
        if (m.t === 'dir') { j.ix = F.borne(+m.x || 0, -1, 1); j.iy = F.borne(+m.y || 0, -1, 1); }
        else if (m.t === 'bouton' && m.appui) {
          if (m.b === 'ruee') ruer(j);
          else if (m.b === 'bombe') bombe(j);
        }
      },
      // Clavier / télécommande (tests) : une flèche fixe la direction du joueur 1, OK = ruée, espace = bombe.
      touche: function (k) {
        var j = S.joueurs[0];
        if (!j || j.ia) return;
        var D = { 37: [-1, 0], 39: [1, 0], 38: [0, -1], 40: [0, 1] };
        if (D[k]) { j.ix = D[k][0]; j.iy = D[k][1]; }
        else if (k === 13) ruer(j); else if (k === 32) bombe(j);
      },
      arrivee: function (jj) {
        var P = L.PDe(jj);
        if (P) majTelephones();
        else L.arrivee(jj, { emoji: '🍿', titre: 'Guerre en cours', texte: 'Regarde la télé ! Seuls deux peintres s\'affrontent.', fond: 'linear-gradient(180deg,#2a1260,#0b0820)' });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'peinture', nom: 'Guerre de peinture', emoji: '🎨', fond: 'linear-gradient(135deg,#ff4d6d,#3ec1a6)',
    description: 'Repeignez l\'arène à votre couleur en 60 secondes : ruez-vous sur l\'autre, lâchez des bombes de peinture. Premier à 2 manches !',
    min: 2, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
