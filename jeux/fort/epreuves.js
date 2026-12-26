/*
 * Le Fort des Brumes : les 12 épreuves.
 *
 * Chaque épreuve se joue en « couloirs » : un par participant (2 en duel, toute la salle en épreuve d'équipe).
 * Le moteur (fort.js) appelle :
 *   prepa(E)            une fois, état partagé dans E.g (même labyrinthe, même vent, mêmes boulets pour tous)
 *   init(p, E)          état de chaque participant p (p.score, p.fini = temps d'arrivée ou null)
 *   ui(p, E)            écran du téléphone (boutons en mode manette → {t:'bouton', b, appui})
 *   agir(p, b, appui, E) et dir(p, x, y, E)   actions du joueur (les robots appellent les mêmes)
 *   maj(p, dt, E), majTout(E, dt)              animation et règles ; robot(p, dt, E) pour les places tenues par un robot
 *   score(p, E)         plus grand = meilleur (le moteur compare les deux champions, ou la moyenne des équipes)
 *   piste(c, p, E)      dessin du couloir dans une boîte de 400 × 440
 * E fournit : t (secondes écoulées), duree, mode ('duel'|'equipe'), joueurs, rand(), ui(p), vibre(p, ms), son(nom), termine.
 */
var FORT_EPREUVES = (function () {
  'use strict';
  var T = FD.texte, OR = FD.OR, CREME = FD.CREME, VERT = FD.VERT, ROUGE = FD.ROUGE;
  var TAU = Math.PI * 2;
  function ecartAngle(a, b) { var d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function bord(p) { return p.equipe === 0 ? FD.EQ[0].coul : FD.EQ[1].coul; }
  function fondBoite(c, teinte) { c.drawImage(FD.mur(400, 440, teinte || '#3b3442', 3), 0, 0); }
  function voile(c, a) { c.fillStyle = 'rgba(0,0,0,' + a + ')'; c.fillRect(0, 0, 400, 440); }
  function etiquette(c, txt, coul) { FD.panneau(c, 60, 380, 280, 46, 'rgba(0,0,0,.55)'); T(c, txt, 200, 404, 26, coul || CREME, { poids: 700, max: 260 }); }
  function bonusFin(p, E) { return p.fini !== null && p.fini !== undefined ? Math.max(0, E.duree - p.fini) : 0; }
  function bouton(id, label, o) { var b = { id: id, label: label }; for (var k in o) b[k] = o[k]; return b; }

  var L = {};

  // ===================================================================== La Herse
  L.herse = {
    nom: 'La Herse', emoji: '⚙️', duree: 40,
    regle: 'L\'aiguille tourne : appuie sur STOP quand elle passe dans la zone dorée. 4 réussites lèvent la herse.',
    aide: 'Regarde ton cadran sur la télé. STOP dans la zone dorée !',
    init: function (p, E) { p.a = E.rand() * TAU; p.v = 2.4; p.z = E.g.zone || (E.g.zone = E.rand() * TAU); p.lz = 0.95; p.hits = 0; p.stun = 0; p.flash = 0; p.rate = 0; },
    ui: function () { return { boutons: [bouton('stop', '✋ STOP')], disposition: 'geant', mode: 'manette' }; },
    agir: function (p, b, appui, E) {
      if (!appui || p.fini !== null || p.stun > 0) return;
      if (Math.abs(ecartAngle(p.a, p.z)) < p.lz / 2) {
        p.hits++; p.flash = 0.5; E.son('clac'); E.vibre(p, 60);
        p.v *= 1.2; p.lz *= 0.8; p.z = (p.a + Math.PI * (0.7 + E.rand() * 0.6)) % TAU;
        if (p.hits >= 4) { p.fini = E.t; E.son('cle'); }
      } else { p.stun = 1; p.rate = 0.5; E.son('mauvais'); E.vibre(p, 250); }
    },
    maj: function (p, dt) {
      p.flash = Math.max(0, p.flash - dt); p.rate = Math.max(0, p.rate - dt);
      if (p.fini !== null) return;
      if (p.stun > 0) { p.stun -= dt; return; }
      p.a = (p.a + p.v * dt) % TAU;
    },
    robot: function (p, dt, E) {
      if (p.fini !== null || p.stun > 0) return;
      var dans = Math.abs(ecartAngle(p.a, p.z)) < p.lz / 2 * 0.75;
      if (dans && Math.random() < dt * 7 * p.skill) this.agir(p, 'stop', true, E);
      else if (!dans && Math.random() < dt * 0.12 * (1 - p.skill)) this.agir(p, 'stop', true, E);
    },
    score: function (p, E) { return p.hits * 100 + bonusFin(p, E); },
    piste: function (c, p, E) {
      fondBoite(c, '#3a3440');
      // La herse : se lève d'un quart à chaque réussite.
      var lev = (p.fini !== null ? 1 : p.hits / 4) * 130;
      c.save(); c.beginPath(); c.rect(40, 10, 320, 150); c.clip();
      c.fillStyle = '#120c14'; c.fillRect(40, 10, 320, 150);
      FD.texte(c, '🗝️', 200, 95, 54);
      c.strokeStyle = '#7c7484'; c.lineWidth = 9;
      for (var x = 58; x < 360; x += 34) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 160 - lev); c.stroke(); }
      for (var y = 160 - lev - 6; y > -10; y -= 34) { c.beginPath(); c.moveTo(40, y); c.lineTo(360, y); c.stroke(); }
      c.fillStyle = '#7c7484'; for (x = 58; x < 360; x += 34) { c.beginPath(); c.moveTo(x - 7, 160 - lev); c.lineTo(x + 7, 160 - lev); c.lineTo(x, 176 - lev); c.fill(); }
      c.restore();
      // Cadran
      var cx = 200, cy = 280, r = 92;
      c.fillStyle = '#1c1520'; c.beginPath(); c.arc(cx, cy, r + 10, 0, TAU); c.fill();
      c.fillStyle = p.rate > 0 ? '#5a1010' : '#2e2533'; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
      if (p.fini === null) {
        c.strokeStyle = OR; c.lineWidth = 26; c.beginPath(); c.arc(cx, cy, r - 16, p.z - p.lz / 2, p.z + p.lz / 2); c.stroke();
      }
      c.save(); c.translate(cx, cy); c.rotate(p.a);
      c.fillStyle = p.stun > 0 ? ROUGE : (p.flash > 0 ? VERT : CREME);
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, -r + 4); c.lineTo(6, 0); c.fill(); c.restore();
      c.fillStyle = '#8b8494'; c.beginPath(); c.arc(cx, cy, 12, 0, TAU); c.fill();
      for (var k = 0; k < 4; k++) { c.fillStyle = k < p.hits ? OR : 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(140 + k * 40, 192, 9, 0, TAU); c.fill(); }
      etiquette(c, p.fini !== null ? '✅ Herse levée !' : p.stun > 0 ? '❌ Raté !' : p.hits + ' / 4', p.fini !== null ? VERT : p.stun > 0 ? ROUGE : CREME);
    }
  };

  // ===================================================================== Les Tonneaux
  L.tonneaux = {
    nom: 'Les Tonneaux', emoji: '🛢️', duree: 30, N: 50,
    regle: 'Pousse ton tonneau en haut de la rampe : appuie GAUCHE, DROITE, GAUCHE, DROITE… Deux fois le même côté et il redescend !',
    aide: 'Alterne GAUCHE / DROITE le plus vite possible.',
    init: function (p) { p.pos = 0; p.der = null; p.stun = 0; p.rot = 0; p.recul = 0; },
    ui: function () { return { boutons: [bouton('g', '◀ GAUCHE'), bouton('d', 'DROITE ▶')], disposition: 'ligne', mode: 'manette' }; },
    agir: function (p, b, appui, E) {
      if (!appui || p.fini !== null || p.stun > 0) return;
      if (b === p.der) { p.pos = Math.max(0, p.pos - 3); p.stun = 0.5; p.recul = 0.5; p.der = null; E.son('mauvais'); E.vibre(p, 200); return; }
      p.der = b; p.pos++; E.son('tic');
      if (p.pos >= this.N) { p.fini = E.t; E.son('cle'); }
    },
    maj: function (p, dt) {
      p.stun = Math.max(0, p.stun - dt); p.recul = Math.max(0, p.recul - dt);
      var cible = p.pos / this.N;
      p.vu = p.vu === undefined ? 0 : p.vu + (cible - p.vu) * Math.min(1, dt * 12);
      p.rot = p.vu * 40;
    },
    robot: function (p, dt, E) {
      if (p.fini !== null || p.stun > 0) return;
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 1 / (4.5 + 4 * p.skill) * (0.8 + Math.random() * 0.4);
      var b = p.der === 'g' ? 'd' : 'g';
      if (Math.random() < 0.035) b = p.der || 'g';
      this.agir(p, b, true, E);
    },
    score: function (p, E) { return p.pos * 10 + bonusFin(p, E); },
    piste: function (c, p) {
      fondBoite(c, '#40362f');
      var x0 = 40, y0 = 360, x1 = 360, y1 = 90;
      c.fillStyle = '#6b4a2b'; c.beginPath(); c.moveTo(x0 - 20, y0 + 14); c.lineTo(x1 + 20, y1 + 14); c.lineTo(x1 + 20, y1 + 34); c.lineTo(x0 - 20, y0 + 34); c.fill();
      c.strokeStyle = '#3a2614'; c.lineWidth = 3;
      for (var k = 0; k <= 12; k++) { var u = k / 12, xx = x0 + (x1 - x0) * u, yy = y0 + (y1 - y0) * u; c.beginPath(); c.moveTo(xx, yy + 14); c.lineTo(xx, yy + 34); c.stroke(); }
      // drapeau en haut
      c.fillStyle = '#2a2430'; c.fillRect(x1 + 6, y1 - 70, 5, 84); c.fillStyle = bord(p); c.beginPath(); c.moveTo(x1 + 11, y1 - 70); c.lineTo(x1 + 46, y1 - 58); c.lineTo(x1 + 11, y1 - 46); c.fill();
      var v = p.vu || 0, bx = x0 + (x1 - x0) * v, by = y0 + (y1 - y0) * v - 18;
      // bonhomme qui pousse
      var ang = Math.atan2(y1 - y0, x1 - x0);
      FD.bonhomme(c, bx - 44 * Math.cos(ang), by + 18 - 44 * Math.sin(ang) + 8, 0.8, bord(p), { rot: 0.25, bras: 0.7, pas: Math.sin(p.pos * 1.6) });
      c.save(); c.translate(bx, by); c.rotate(p.rot);
      c.fillStyle = '#8a5a2b'; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill();
      c.strokeStyle = '#4b4b55'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke();
      c.restore();
      var t = p.fini !== null ? '✅ En haut !' : p.recul > 0 ? '😵 Même côté !' : Math.round(p.pos / this.N * 100) + ' %';
      etiquette(c, t, p.fini !== null ? VERT : p.recul > 0 ? ROUGE : CREME);
    }
  };

  // ===================================================================== Le Labyrinthe des Oubliettes
  L.labyrinthe = {
    nom: 'Les Oubliettes', emoji: '🔦', duree: 60, C: 9, R: 9,
    regle: 'Labyrinthe dans le noir : ta torche n\'éclaire que autour de toi. Rejoins la clé en premier ! Le bouton 🔥 éclaire fort pendant 2 secondes.',
    aide: 'Croix pour avancer, 🔥 pour éclairer (recharge 8 s).',
    prepa: function (E) {
      var C = this.C, R = this.R, murs = [], vu = [], k;
      for (k = 0; k < C * R; k++) { murs.push(15); vu.push(false); }
      var pile = [[0, R - 1]]; vu[(R - 1) * C] = true;
      var D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
      while (pile.length) {
        var cur = pile[pile.length - 1], libres = [];
        D.forEach(function (d) { var nx = cur[0] + d[0], ny = cur[1] + d[1]; if (nx >= 0 && ny >= 0 && nx < C && ny < R && !vu[ny * C + nx]) libres.push(d); });
        if (!libres.length) { pile.pop(); continue; }
        var d = libres[Math.floor(E.rand() * libres.length)], nx = cur[0] + d[0], ny = cur[1] + d[1];
        murs[cur[1] * C + cur[0]] &= ~d[2]; murs[ny * C + nx] &= ~d[3]; vu[ny * C + nx] = true; pile.push([nx, ny]);
      }
      // quelques murs en moins pour avoir plusieurs chemins
      for (k = 0; k < 7; k++) {
        var x = 1 + Math.floor(E.rand() * (C - 2)), y = 1 + Math.floor(E.rand() * (R - 2));
        murs[y * C + x] &= ~2; murs[y * C + x + 1] &= ~8;
      }
      E.g.murs = murs; E.g.but = [C - 1, 0];
      // distances jusqu'à la clé (pour les robots et le classement si personne n'arrive)
      var dist = murs.map(function () { return 999; }), file = [[C - 1, 0]]; dist[C - 1] = 0;
      while (file.length) {
        var q = file.shift();
        D.forEach(function (dd) {
          var nx2 = q[0] + dd[0], ny2 = q[1] + dd[1];
          if (nx2 < 0 || ny2 < 0 || nx2 >= C || ny2 >= R || (murs[q[1] * C + q[0]] & dd[2])) return;
          if (dist[ny2 * C + nx2] > dist[q[1] * C + q[0]] + 1) { dist[ny2 * C + nx2] = dist[q[1] * C + q[0]] + 1; file.push([nx2, ny2]); }
        });
      }
      E.g.dist = dist;
    },
    init: function (p) { p.x = 0; p.y = this.R - 1; p.dx = 0; p.dy = 0; p.cd = 0; p.flare = 0; p.recharge = 0; p.vx = p.x; p.vy = p.y; },
    ui: function () { return { pad: true, boutons: [bouton('A', '🔥')] }; },
    dir: function (p, x, y) { p.dx = x; p.dy = y; if (!x && !y) p.cd = 0; },
    agir: function (p, b, appui, E) {
      if (!appui || p.recharge > 0) return;
      p.flare = 2; p.recharge = 8; E.son('bon');
    },
    bouger: function (p, dx, dy, E) {
      var C = this.C, m = E.g.murs[p.y * this.C + p.x];
      var bit = dx > 0 ? 2 : dx < 0 ? 8 : dy > 0 ? 4 : 1;
      if (m & bit) return false;
      p.x += dx; p.y += dy;
      if (p.x === E.g.but[0] && p.y === E.g.but[1]) { p.fini = E.t; E.son('cle'); }
      return C;
    },
    maj: function (p, dt, E) {
      p.flare = Math.max(0, p.flare - dt); p.recharge = Math.max(0, p.recharge - dt);
      p.vx += (p.x - p.vx) * Math.min(1, dt * 16); p.vy += (p.y - p.vy) * Math.min(1, dt * 16);
      if (p.fini !== null || (!p.dx && !p.dy)) return;
      p.cd -= dt;
      if (p.cd > 0) return;
      // On essaie d'abord la direction la plus marquée, puis l'autre (glisser le long d'un mur).
      var ok = false;
      if (p.dx && this.bouger(p, p.dx, 0, E)) ok = true;
      else if (p.dy && this.bouger(p, 0, p.dy, E)) ok = true;
      p.cd = ok ? 0.15 : 0.05;
    },
    robot: function (p, dt, E) {
      if (p.fini !== null) return;
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.32 + (1 - p.skill) * 0.5 + Math.random() * 0.2;
      var C = this.C, d = E.g.dist, me = this, best = null, autres = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) {
        var nx = p.x + v[0], ny = p.y + v[1];
        if (nx < 0 || ny < 0 || nx >= C || ny >= me.R) return;
        var bit = v[0] > 0 ? 2 : v[0] < 0 ? 8 : v[1] > 0 ? 4 : 1;
        if (E.g.murs[p.y * C + p.x] & bit) return;
        autres.push(v);
        if (!best || d[ny * C + nx] < best.d) best = { v: v, d: d[ny * C + nx] };
      });
      // Dans le noir, le robot se trompe parfois de couloir.
      if (autres.length > 1 && Math.random() < 0.3 * (1.3 - p.skill)) best = { v: autres[Math.floor(Math.random() * autres.length)] };
      if (best) this.bouger(p, best.v[0], best.v[1], E);
    },
    score: function (p, E) { return p.fini !== null ? 1000 + bonusFin(p, E) : 200 - E.g.dist[p.y * this.C + p.x]; },
    piste: function (c, p, E) {
      var C = this.C, R = this.R, cs = 40, ox = 20, oy = 12;
      c.fillStyle = '#17121b'; c.fillRect(0, 0, 400, 440);
      c.fillStyle = '#3a3242'; c.fillRect(ox, oy, C * cs, R * cs);
      c.strokeStyle = '#a89cb5'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath();
      for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) {
        var m = E.g.murs[y * C + x], X = ox + x * cs, Y = oy + y * cs;
        if (m & 1) { c.moveTo(X, Y); c.lineTo(X + cs, Y); }
        if (m & 8) { c.moveTo(X, Y); c.lineTo(X, Y + cs); }
        if (x === C - 1 && (m & 2)) { c.moveTo(X + cs, Y); c.lineTo(X + cs, Y + cs); }
        if (y === R - 1 && (m & 4)) { c.moveTo(X, Y + cs); c.lineTo(X + cs, Y + cs); }
      }
      c.stroke();
      var px = ox + (p.vx + 0.5) * cs, py = oy + (p.vy + 0.5) * cs;
      // obscurité autour de la torche
      if (p.fini === null) {
        var r1 = p.flare > 0 ? 150 : 52, r2 = r1 + (p.flare > 0 ? 90 : 34);
        var g = c.createRadialGradient(px, py, r1, px, py, r2);
        g.addColorStop(0, 'rgba(8,5,10,0)'); g.addColorStop(1, 'rgba(8,5,10,.97)');
        c.fillStyle = g; c.fillRect(0, 0, 400, 440);
      }
      var gx = ox + (E.g.but[0] + 0.5) * cs, gy = oy + (E.g.but[1] + 0.5) * cs;
      var lu = c.createRadialGradient(gx, gy, 2, gx, gy, 30); lu.addColorStop(0, 'rgba(255,209,102,.7)'); lu.addColorStop(1, 'rgba(255,209,102,0)');
      c.fillStyle = lu; c.fillRect(gx - 30, gy - 30, 60, 60);
      FD.cle(c, gx, gy, 26, OR, Math.sin(E.t * 3) * 0.3);
      c.fillStyle = bord(p); c.beginPath(); c.arc(px, py, 12, 0, TAU); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
      if (p.fini !== null) etiquette(c, '✅ Clé trouvée !', VERT);
      else if (p.recharge > 0) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(300, 384, 90, 40); T(c, '🔥 ' + Math.ceil(p.recharge), 345, 405, 22, '#ffb43a'); }
    }
  };

  // ===================================================================== La Mémoire de la Gargouille
  var RUNES = [{ s: '◆', c: '#ff5d5d' }, { s: '●', c: '#4cc9f0' }, { s: '▲', c: '#80ed99' }, { s: '★', c: '#ffd166' }];
  L.memoire = {
    nom: 'Les Runes', emoji: '🔮', duree: 120,
    regle: 'Les runes s\'allument sur la télé : refais la même suite sur ton téléphone. Elle s\'allonge à chaque tour. Une erreur et c\'est fini !',
    aide: 'Regarde la télé, puis refais la suite.',
    prepa: function (E) { E.g.seq = []; for (var k = 0; k < 16; k++) E.g.seq.push(Math.floor(E.rand() * 4)); E.g.niv = 3; E.g.phase = 'montre'; E.g.t0 = 0; },
    init: function (p) { p.ok = 0; p.out = false; p.fait = false; p.niv = 0; p.flash = -1; p.ft = 0; },
    ui: function () { return { boutons: RUNES.map(function (r, k) { return bouton(String(k), r.s, { couleur: r.c, encre: '#14101c' }); }), disposition: 'grille', mode: 'manette' }; },
    agir: function (p, b, appui, E) {
      if (!appui || E.g.phase !== 'saisie' || p.out || p.fait || p.fini !== null) return;
      var i = +b; p.flash = i; p.ft = 0.25;
      if (i === E.g.seq[p.ok]) {
        p.ok++; FS.note(330 + i * 110, 0, 0.15, 'triangle', 0.06);
        if (p.ok >= E.g.niv) { p.fait = true; p.niv = E.g.niv; E.son('bon'); }
      } else { p.out = true; p.fini = E.t; E.son('mauvais'); E.vibre(p, 300); }
    },
    majTout: function (E) {
      var g = E.g, dt = E.t - g.t0, vivants = E.joueurs.filter(function (p) { return !p.out; });
      if (g.phase === 'montre') {
        var i = Math.floor((dt - 0.4) / 0.62);
        if (i !== g.i && i >= 0 && i < g.niv) { g.i = i; FS.note(330 + g.seq[i] * 110, 0, 0.3, 'triangle', 0.07); }
        if (dt > 0.4 + g.niv * 0.62 + 0.2) { g.phase = 'saisie'; g.t0 = E.t; g.i = -1; vivants.forEach(function (p) { p.ok = 0; p.fait = false; }); }
      } else if (g.phase === 'saisie') {
        var fin = vivants.every(function (p) { return p.fait; });
        if (fin || dt > 2.5 + g.niv * 0.9) {
          vivants.forEach(function (p) { if (!p.fait) { p.out = true; p.fini = E.t; } });
          g.phase = 'pause'; g.t0 = E.t;
        }
      } else if (g.phase === 'pause' && dt > 1.1) {
        var restants = E.joueurs.filter(function (p) { return !p.out; });
        var fini = !restants.length || g.niv >= g.seq.length || (E.mode === 'duel' && restants.length < 2);
        if (fini) { E.joueurs.forEach(function (p) { if (p.fini === null) p.fini = E.t; }); E.termine = true; return; }
        g.niv++; g.phase = 'montre'; g.t0 = E.t; g.i = -1;
      }
    },
    maj: function (p, dt) { p.ft = Math.max(0, p.ft - dt); },
    robot: function (p, dt, E) {
      if (E.g.phase !== 'saisie' || p.out || p.fait) return;
      p.ia.t = (p.ia.t === undefined ? 0.6 : p.ia.t) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.35 + Math.random() * 0.3;
      var faux = Math.random() < (0.02 + E.g.niv * 0.022) * (1.6 - p.skill);
      var bon = E.g.seq[p.ok];
      this.agir(p, String(faux ? (bon + 1) % 4 : bon), true, E);
    },
    score: function (p) { return p.niv * 100 + p.ok * 5; },
    piste: function (c, p, E) {
      fondBoite(c, '#2f2a3a');
      var g = E.g, allume = g.phase === 'montre' && g.i >= 0 && (E.t - g.t0 - 0.4) % 0.62 < 0.45 ? g.seq[g.i] : -1;
      if (p.ft > 0) allume = p.flash;
      for (var k = 0; k < 4; k++) {
        var x = 60 + (k % 2) * 150, y = 40 + Math.floor(k / 2) * 150, on = k === allume && !p.out;
        c.fillStyle = on ? RUNES[k].c : 'rgba(0,0,0,.4)'; FD.rr(c, x, y, 130, 130, 24); c.fill();
        c.lineWidth = 5; c.strokeStyle = RUNES[k].c; c.stroke();
        if (on) { c.shadowColor = RUNES[k].c; c.shadowBlur = 30; }
        T(c, RUNES[k].s, x + 65, y + 68, 70, on ? '#14101c' : RUNES[k].c);
        c.shadowBlur = 0;
      }
      var t = p.out ? '❌ Éliminé · ' + p.niv : g.phase === 'montre' ? '👀 Regarde… (' + g.niv + ')' : g.phase === 'saisie' ? (p.fait ? '✅ Bravo !' : '👉 À toi ! ' + p.ok + '/' + g.niv) : '✅ ' + p.niv + ' runes';
      etiquette(c, t, p.out ? ROUGE : g.phase === 'saisie' && !p.fait ? OR : CREME);
    }
  };

  // ===================================================================== L'Arbalète
  L.arbalete = {
    nom: 'L\'Arbalète', emoji: '🎯', duree: 35, TIRS: 5,
    regle: 'Le viseur se balade sur la cible : TIRE quand il passe au centre. 5 carreaux, de plus en plus vite. 10 points dans le mille !',
    aide: 'Regarde ton viseur sur la télé et TIRE au bon moment.',
    prepa: function (E) { E.g.ph = E.rand() * 10; },
    init: function (p) { p.tirs = []; p.n = 0; p.rech = 0.5; p.pts = 0; },
    ui: function () { return { boutons: [bouton('tir', '🏹 TIRER')], disposition: 'geant', mode: 'manette' }; },
    viseur: function (p, E) {
      var s = 1 + 0.22 * p.n, t = E.t;
      return { x: 200 + 140 * Math.sin(t * 1.6 * s + E.g.ph), y: 190 + 120 * Math.sin(t * 2.3 * s + E.g.ph * 1.7) };
    },
    agir: function (p, b, appui, E) {
      if (!appui || p.rech > 0 || p.n >= this.TIRS) return;
      var v = this.viseur(p, E), d = Math.hypot(v.x - 200, v.y - 190);
      var pts = d < 20 ? 10 : d < 46 ? 7 : d < 74 ? 5 : d < 102 ? 3 : d < 130 ? 1 : 0;
      p.tirs.push({ x: v.x, y: v.y, pts: pts, t: E.t }); p.pts += pts; p.n++; p.rech = 0.8;
      E.son(pts >= 7 ? 'bon' : pts ? 'coup' : 'mauvais'); E.vibre(p, 40);
      if (p.n >= this.TIRS) p.fini = E.t;
    },
    maj: function (p, dt) { p.rech = Math.max(0, p.rech - dt); },
    robot: function (p, dt, E) {
      if (p.rech > 0 || p.n >= this.TIRS) return;
      p.ia.attente = (p.ia.attente || 0) + dt;
      var v = this.viseur(p, E), d = Math.hypot(v.x - 200, v.y - 190);
      if (d < 18 + 70 * (1 - p.skill) + p.ia.attente * 8 && Math.random() < dt * 8) { p.ia.attente = 0; this.agir(p, 'tir', true, E); }
    },
    score: function (p, E) { return p.pts * 10 + bonusFin(p, E) / 100; },
    piste: function (c, p, E) {
      fondBoite(c, '#4a3a2a');
      var anneaux = [130, 102, 74, 46, 20], coul = ['#f3ead8', '#2b2233', '#4cc9f0', '#ff5d5d', OR];
      c.fillStyle = '#6b4a2b'; c.beginPath(); c.arc(200, 190, 140, 0, TAU); c.fill();
      anneaux.forEach(function (r, k) { c.fillStyle = coul[k]; c.beginPath(); c.arc(200, 190, r, 0, TAU); c.fill(); });
      p.tirs.forEach(function (t) {
        c.strokeStyle = '#3a2614'; c.lineWidth = 4; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(t.x + 16, t.y - 16); c.stroke();
        c.fillStyle = '#c0c0c8'; c.beginPath(); c.arc(t.x, t.y, 4, 0, TAU); c.fill();
        if (E.t - t.t < 1.2) T(c, t.pts ? '+' + t.pts : '0', t.x, t.y - 26 - (E.t - t.t) * 30, 30, t.pts >= 7 ? OR : CREME, { poids: 700, contour: 5 });
      });
      if (p.n < this.TIRS) {
        var v = this.viseur(p, E);
        c.strokeStyle = p.rech > 0 ? 'rgba(255,255,255,.35)' : '#fff'; c.lineWidth = 3;
        c.beginPath(); c.arc(v.x, v.y, 16, 0, TAU); c.moveTo(v.x - 26, v.y); c.lineTo(v.x + 26, v.y); c.moveTo(v.x, v.y - 26); c.lineTo(v.x, v.y + 26); c.stroke();
      }
      for (var k = 0; k < this.TIRS; k++) T(c, k < p.n ? '·' : '🏹', 90 + k * 55, 350, 26, CREME);
      etiquette(c, p.pts + ' points', p.fini !== null ? VERT : CREME);
    }
  };

  // ===================================================================== La Cave aux rats
  L.rats = {
    nom: 'La Cave aux rats', emoji: '🐀', duree: 30,
    regle: 'Les rats sortent des trous sur ton téléphone : tape-les ! Le rat doré vaut 3. Ne touche surtout pas la bombe 💣 !',
    aide: 'Tape les rats sur ton écran.',
    init: function (p) { p.trou = -1; p.type = ''; p.tv = 0; p.pause = 0.6; p.pts = 0; p.stun = 0; p.fx = []; p.n = 0; },
    ui: function (p) {
      var b = [];
      for (var k = 0; k < 9; k++) {
        var vis = k === p.trou, ty = vis ? p.type : '';
        b.push(bouton('c' + k, p.stun > 0 ? '😵' : ty === 'rat' ? '🐀' : ty === 'or' ? '👑' : ty === 'bombe' ? '💣' : '🕳️',
          { couleur: ty === 'or' ? OR : ty === 'bombe' ? '#ff8a8a' : ty === 'rat' ? '#c8b89a' : '#4a4152' }));
      }
      return { boutons: b, disposition: 'neuf', mode: 'manette', cleSuite: p.n + '-' + p.stun };
    },
    sortir: function (p, E) {
      var r = Math.random();
      p.type = r < 0.1 ? 'or' : r < 0.25 ? 'bombe' : 'rat';
      var t; do { t = Math.floor(Math.random() * 9); } while (t === p.trou);
      p.trou = t; p.n++;
      p.tv = p.type === 'bombe' ? 1.3 : Math.max(0.6, 1.15 - E.t * 0.017) * (p.type === 'or' ? 0.75 : 1);
      p.ia.r = null;
      E.ui(p);
    },
    agir: function (p, b, appui, E) {
      if (!appui || p.stun > 0 || p.fini !== null) return;
      var i = +String(b).slice(1);
      if (i === p.trou) {
        var g = p.type === 'or' ? 3 : p.type === 'bombe' ? -3 : 1;
        p.pts = Math.max(0, p.pts + g); p.fx.push({ i: i, g: g, t: E.t });
        if (p.type === 'bombe') { p.stun = 1; E.son('coup'); E.vibre(p, 400); } else { E.son(g > 1 ? 'cle' : 'clac'); E.vibre(p, 30); }
        p.trou = -1; p.pause = 0.18 + Math.random() * 0.2; p.n++; E.ui(p);
      } else { p.stun = 0.4; E.son('mauvais'); p.n++; E.ui(p); }
    },
    maj: function (p, dt, E) {
      if (p.stun > 0) { p.stun -= dt; if (p.stun <= 0) E.ui(p); }
      if (p.trou >= 0) {
        p.tv -= dt;
        if (p.tv <= 0) { p.trou = -1; p.pause = 0.15 + Math.random() * 0.25; p.n++; E.ui(p); }
      } else { p.pause -= dt; if (p.pause <= 0) this.sortir(p, E); }
    },
    robot: function (p, dt, E) {
      if (p.trou < 0 || p.stun > 0) return;
      if (p.ia.r === null || p.ia.r === undefined) p.ia.r = 0.3 + (1 - p.skill) * 0.45 + Math.random() * 0.25;
      p.ia.r -= dt;
      if (p.ia.r > 0) return;
      if (p.type !== 'bombe' || Math.random() < 0.06) this.agir(p, 'c' + p.trou, true, E);
      p.ia.r = 99;
    },
    score: function (p) { return p.pts; },
    piste: function (c, p, E) {
      fondBoite(c, '#2c2622');
      for (var k = 0; k < 9; k++) {
        var x = 70 + (k % 3) * 130, y = 70 + Math.floor(k / 3) * 110;
        c.fillStyle = '#0d0907'; c.beginPath(); c.ellipse(x, y + 20, 48, 20, 0, 0, TAU); c.fill();
        if (k === p.trou) {
          var sort = Math.min(1, (p.type === 'bombe' ? 1.3 : 0.6) - p.tv + 0.6) ;
          c.save(); c.beginPath(); c.rect(x - 60, y - 70, 120, 92); c.clip();
          T(c, p.type === 'rat' ? '🐀' : p.type === 'or' ? '🐀' : '💣', x, y + 10 - 26 * Math.min(1, sort * 3), 58, '#fff');
          if (p.type === 'or') T(c, '👑', x, y - 30 - 26 * Math.min(1, sort * 3), 30, '#fff');
          c.restore();
        }
      }
      p.fx.forEach(function (f) {
        var a = E.t - f.t; if (a > 1) return;
        T(c, (f.g > 0 ? '+' : '') + f.g, 70 + (f.i % 3) * 130, 40 + Math.floor(f.i / 3) * 110 - a * 40, 34, f.g > 0 ? OR : ROUGE, { poids: 700, contour: 5 });
      });
      if (p.stun > 0) voile(c, 0.35);
      etiquette(c, '🐀 ' + p.pts, CREME);
    }
  };

  // ===================================================================== Le Pont suspendu
  L.pont = {
    nom: 'Le Pont suspendu', emoji: '🌉', duree: 45,
    regle: 'Le vent fait tanguer le pont : garde l\'équilibre avec GAUCHE et DROITE (maintenus). Tu avances seulement quand tu es bien droit. Trop penché : tu tombes !',
    aide: 'Maintiens GAUCHE ou DROITE pour rester droit.',
    prepa: function (E) { E.g.p1 = E.rand() * 9; E.g.p2 = E.rand() * 9; },
    init: function (p) { p.inc = 0; p.vinc = 0; p.prog = 0; p.cp = 0; p.stun = 0; p.g = false; p.d = false; p.chutes = 0; },
    ui: function () { return { boutons: [bouton('g', '◀'), bouton('d', '▶')], disposition: 'ligne', mode: 'manette' }; },
    agir: function (p, b, appui) { if (b === 'g') p.g = appui; if (b === 'd') p.d = appui; },
    maj: function (p, dt, E) {
      if (p.fini !== null) return;
      if (p.stun > 0) { p.stun -= dt; if (p.stun <= 0) { p.inc = 0; p.vinc = 0; } return; }
      var vent = (0.75 * Math.sin(E.t * 0.9 + E.g.p1) + 0.45 * Math.sin(E.t * 2.3 + E.g.p2)) * (0.6 + p.prog);
      var f = vent * 1.1 + p.inc * 1.6 + (p.d ? 2.8 : 0) - (p.g ? 2.8 : 0);
      p.vinc += f * dt; p.vinc *= Math.pow(0.25, dt); p.inc += p.vinc * dt;
      if (Math.abs(p.inc) < 0.33) {
        p.prog = Math.min(1, p.prog + dt * 0.05);
        p.cp = Math.floor(p.prog * 4) / 4;
        if (p.prog >= 1) { p.fini = E.t; E.son('cle'); }
      }
      if (Math.abs(p.inc) >= 1) { p.prog = p.cp; p.stun = 1.6; p.chutes++; E.son('chute'); E.vibre(p, 500); }
    },
    robot: function (p, dt) {
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.08 + (1 - p.skill) * 0.25 + Math.random() * 0.06;
      var u = -(p.inc * 2.2 + p.vinc * 0.9) + (Math.random() - 0.5) * (1.3 - p.skill);
      p.g = u < -0.15; p.d = u > 0.15;
    },
    score: function (p, E) { return p.prog * 1000 + bonusFin(p, E) * 10 - p.chutes; },
    piste: function (c, p, E) {
      var g = c.createLinearGradient(0, 0, 0, 440); g.addColorStop(0, '#2a3550'); g.addColorStop(1, '#07060b');
      c.fillStyle = g; c.fillRect(0, 0, 400, 440);
      c.fillStyle = '#3b3442'; c.fillRect(0, 160, 34, 280); c.fillRect(366, 160, 34, 280);
      FD.brume(c, E.t, 0.08);
      var y0 = 230;
      c.strokeStyle = '#a07a4a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(30, y0 - 60); c.quadraticCurveTo(200, y0 - 20, 370, y0 - 60); c.stroke();
      for (var k = 0; k < 14; k++) {
        var x = 36 + k * 24, sag = Math.sin(k / 13 * Math.PI) * 26;
        c.fillStyle = k / 13 <= p.cp + 0.001 ? '#9b7445' : '#7a5a36'; c.fillRect(x, y0 + sag - 4, 20, 9);
      }
      c.beginPath(); c.moveTo(30, y0); c.quadraticCurveTo(200, y0 + 52, 370, y0); c.stroke();
      var px = 46 + p.prog * 308, sagp = Math.sin(p.prog * Math.PI) * 26;
      if (p.stun > 0) {
        var ch = (1.6 - p.stun) * 260;
        FD.bonhomme(c, px, y0 + sagp + ch, 0.9, bord(p), { rot: (1.6 - p.stun) * 5, visage: 'aie', sansOmbre: true });
      } else FD.bonhomme(c, px, y0 + sagp - 2, 0.9, bord(p), { rot: p.inc * 0.8, bras: 0.4 + Math.abs(p.inc) * 0.6, sansOmbre: true });
      // jauge d'équilibre
      FD.rr(c, 50, 330, 300, 26, 13); c.fillStyle = 'rgba(0,0,0,.5)'; c.fill();
      c.fillStyle = 'rgba(128,237,153,.45)'; c.fillRect(200 - 0.33 * 150, 333, 0.33 * 300, 20);
      var ix = 200 + Math.max(-1, Math.min(1, p.inc)) * 150;
      c.fillStyle = Math.abs(p.inc) < 0.33 ? VERT : Math.abs(p.inc) < 0.7 ? OR : ROUGE; c.beginPath(); c.arc(ix, 343, 13, 0, TAU); c.fill();
      etiquette(c, p.fini !== null ? '✅ Traversé !' : p.stun > 0 ? '💦 Plouf !' : Math.round(p.prog * 100) + ' %', p.fini !== null ? VERT : p.stun > 0 ? ROUGE : CREME);
    }
  };

  // ===================================================================== Le Coffre du Geôlier
  L.coffre = {
    nom: 'Le Coffre du Geôlier', emoji: '🔐', duree: 50, CRANS: 12,
    regle: 'Tourne la molette avec ◀ ▶ : la jauge chauffe quand tu approches du bon cran (et ton téléphone vibre dessus). Appuie sur 🔓 pour valider. 3 chiffres à trouver !',
    aide: '◀ ▶ pour tourner, 🔓 quand la jauge est au maximum.',
    init: function (p, E) { p.combo = [0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 11); }); p.k = 0; p.pos = 0; p.stun = 0; p.flash = 0; p.vpos = 0; },
    ui: function () { return { boutons: [bouton('g', '◀'), bouton('ok', '🔓'), bouton('d', '▶')], disposition: 'trois gros', mode: 'manette' }; },
    chaleur: function (p) {
      if (p.k >= 3) return 1;
      var d = Math.abs(p.pos - p.combo[p.k]); d = Math.min(d, this.CRANS - d);
      return 1 - d / (this.CRANS / 2);
    },
    agir: function (p, b, appui, E) {
      if (!appui || p.stun > 0 || p.fini !== null) return;
      if (b === 'g' || b === 'd') {
        p.pos = (p.pos + (b === 'd' ? 1 : -1) + this.CRANS) % this.CRANS;
        E.son('tic');
        if (p.pos === p.combo[p.k]) E.vibre(p, 90);
      } else if (b === 'ok') {
        if (p.pos === p.combo[p.k]) { p.k++; p.flash = 0.6; E.son('clac'); if (p.k >= 3) { p.fini = E.t; E.son('cle'); } }
        else { p.stun = 1.5; E.son('mauvais'); E.vibre(p, 300); }
      }
    },
    maj: function (p, dt) {
      p.stun = Math.max(0, p.stun - dt); p.flash = Math.max(0, p.flash - dt);
      var d = p.pos - p.vpos; if (d > this.CRANS / 2) d -= this.CRANS; if (d < -this.CRANS / 2) d += this.CRANS;
      p.vpos += d * Math.min(1, dt * 14);
    },
    robot: function (p, dt, E) {
      if (p.stun > 0 || p.fini !== null) return;
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.22 + (1 - p.skill) * 0.35 + Math.random() * 0.1;
      if (p.pos === p.combo[p.k]) { p.ia.t += 0.3; this.agir(p, Math.random() < 0.08 * (1.5 - p.skill) ? 'd' : 'ok', true, E); return; }
      if (p.ia.sens === undefined) p.ia.sens = Math.random() < 0.5 ? 'g' : 'd';
      var avant = this.chaleur(p);
      this.agir(p, p.ia.sens, true, E);
      if (this.chaleur(p) < avant) p.ia.sens = p.ia.sens === 'g' ? 'd' : 'g';
    },
    score: function (p, E) { return p.k * 1000 + bonusFin(p, E) * 10 + this.chaleur(p); },
    piste: function (c, p, E) {
      fondBoite(c, '#33313a');
      // coffre
      c.fillStyle = '#5b5f6b'; FD.rr(c, 50, 30, 300, 280, 20); c.fill();
      c.fillStyle = '#41444f'; FD.rr(c, 66, 46, 268, 248, 14); c.fill();
      var ouvert = p.fini !== null;
      // molette
      var cx = 170, cy = 170, r = 82;
      c.fillStyle = '#2a2c33'; c.beginPath(); c.arc(cx, cy, r + 8, 0, TAU); c.fill();
      c.save(); c.translate(cx, cy); c.rotate(-p.vpos / this.CRANS * TAU);
      c.fillStyle = '#9aa0ad'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      for (var k = 0; k < this.CRANS; k++) {
        c.save(); c.rotate(k / this.CRANS * TAU);
        c.fillStyle = '#2a2c33'; c.fillRect(-2, -r + 4, 4, 14);
        T(c, String(k), 0, -r + 32, 18, '#2a2c33', { poids: 700 });
        c.restore();
      }
      c.fillStyle = '#6b707c'; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill();
      c.restore();
      c.fillStyle = OR; c.beginPath(); c.moveTo(cx - 10, cy - r - 14); c.lineTo(cx + 10, cy - r - 14); c.lineTo(cx, cy - r + 2); c.fill();
      // thermomètre de chaleur
      var ch = ouvert ? 1 : this.chaleur(p);
      FD.rr(c, 286, 70, 30, 200, 15); c.fillStyle = 'rgba(0,0,0,.5)'; c.fill();
      var hh = 196 * ch, col = ch > 0.95 ? '#ff3b1f' : ch > 0.6 ? '#ff9f1c' : '#4cc9f0';
      FD.rr(c, 288, 268 - hh, 26, hh, 13); c.fillStyle = col; c.fill();
      if (ch > 0.95 && !ouvert) { c.shadowColor = '#ff3b1f'; c.shadowBlur = 25; T(c, '🔥', 301, 50, 30, '#fff'); c.shadowBlur = 0; }
      // chiffres trouvés
      for (k = 0; k < 3; k++) {
        c.fillStyle = k < p.k ? OR : 'rgba(0,0,0,.5)'; FD.rr(c, 110 + k * 64, 322, 52, 46, 10); c.fill();
        T(c, k < p.k ? String(p.combo[k]) : '?', 136 + k * 64, 346, 28, k < p.k ? '#14101c' : CREME, { poids: 700 });
      }
      if (p.stun > 0) voile(c, 0.4);
      if (ouvert) { voile(c, 0.3); T(c, '🔓', 200, 170, 120, '#fff'); }
      etiquette(c, ouvert ? '✅ Ouvert !' : p.stun > 0 ? '❌ Mauvais cran' : 'Chiffre ' + (p.k + 1) + ' / 3', ouvert ? VERT : p.stun > 0 ? ROUGE : CREME);
    }
  };

  // ===================================================================== Le Sablier caché
  L.chrono = {
    nom: 'Le Sablier caché', emoji: '⏳', duree: 26, CIBLE: 12,
    regle: 'Le sablier se cache au bout de 3 secondes. Appuie sur STOP quand tu penses qu\'il s\'est écoulé exactement 12 secondes. Le plus précis gagne !',
    aide: 'Compte dans ta tête… STOP à 12 secondes pile !',
    init: function (p) { p.stop = null; },
    ui: function (p) { return p.stop === null ? { boutons: [bouton('stop', '✋ STOP')], disposition: 'geant', mode: 'manette' } : { emoji: '🤐', titre: 'C\'est noté !', texte: 'Résultat quand tout le monde aura appuyé.', cleSuite: 'ok' }; },
    agir: function (p, b, appui, E) {
      if (!appui || p.stop !== null || E.t < 0.4) return;
      p.stop = E.t; p.fini = E.t; E.son('clac'); E.ui(p);
    },
    majTout: function (E) {
      if (E.t >= this.duree - 0.05) E.joueurs.forEach(function (p) { if (p.stop === null) { p.stop = E.t; p.fini = E.t; } });
    },
    robot: function (p, dt, E) {
      if (p.stop !== null) return;
      if (p.ia.cible === undefined) { var g = (Math.random() + Math.random() + Math.random() - 1.5) * 1.6; p.ia.cible = this.CIBLE + g * (1.5 - p.skill); }
      if (E.t >= p.ia.cible) this.agir(p, 'stop', true, E);
    },
    score: function (p) { return -Math.abs((p.stop === null ? 99 : p.stop) - this.CIBLE); },
    piste: function (c, p, E) {
      fondBoite(c, '#3a3036');
      var revele = E.termine || E.joueurs.every(function (q) { return q.stop !== null; });
      var visible = E.t < 3;
      // sablier
      c.save(); c.translate(200, 175);
      c.fillStyle = '#6b4a2b'; c.fillRect(-80, -150, 160, 18); c.fillRect(-80, 132, 160, 18);
      c.strokeStyle = 'rgba(220,235,255,.8)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-62, -132); c.lineTo(62, -132); c.lineTo(8, 0); c.lineTo(62, 132); c.lineTo(-62, 132); c.lineTo(-8, 0); c.closePath(); c.stroke();
      var fr = Math.min(1, E.t / this.CIBLE);
      c.fillStyle = '#f2c46d';
      c.beginPath(); var hy = -132 + 132 * fr; c.moveTo(-62 + (hy + 132) * 54 / 132, hy); c.lineTo(62 - (hy + 132) * 54 / 132, hy); c.lineTo(8, 0); c.lineTo(-8, 0); c.fill();
      c.beginPath(); var by = 132 - 120 * fr; c.moveTo(-62, 132); c.lineTo(62, 132); c.lineTo(62 - (132 - by) * 0.3, by); c.lineTo(-62 + (132 - by) * 0.3, by); c.fill();
      c.restore();
      if (!visible && !revele) {
        // drap posé sur le sablier
        c.fillStyle = '#5a2340'; c.beginPath(); c.moveTo(100, 30); c.quadraticCurveTo(200, -10, 300, 30); c.lineTo(320, 330); c.quadraticCurveTo(200, 350, 80, 330); c.closePath(); c.fill();
        T(c, '?', 200, 180, 120, 'rgba(255,255,255,.25)', { poids: 700 });
      }
      if (revele && p.stop !== null) {
        var e = p.stop - this.CIBLE;
        FD.panneau(c, 70, 150, 260, 90, 'rgba(0,0,0,.75)');
        T(c, p.stop.toFixed(2) + ' s', 200, 180, 40, Math.abs(e) < 0.5 ? VERT : Math.abs(e) < 1.5 ? OR : ROUGE, { poids: 700 });
        T(c, (e >= 0 ? '+' : '') + e.toFixed(2), 200, 222, 24, CREME);
      }
      etiquette(c, p.stop === null ? (visible ? '⏳ ' + Math.floor(E.t + 1) : '🤫 …') : revele ? '⏱️' : '✋ Arrêté', CREME);
    }
  };

  // ===================================================================== La Poulie
  L.poulie = {
    nom: 'La Poulie', emoji: '🪣', duree: 40, BUT: 7,
    regle: 'Maintiens TIRER pour monter le seau, lâche pour le laisser descendre. Garde-le dans la bande dorée qui bouge : 7 secondes dedans pour gagner !',
    aide: 'Maintiens / lâche pour garder le seau dans l\'or.',
    prepa: function (E) { E.g.ph = E.rand() * 9; },
    init: function (p) { p.y = 0; p.vy = 0; p.tient = false; p.acc = 0; },
    ui: function () { return { boutons: [bouton('tire', '💪 TIRER', { sous: 'maintenir' })], disposition: 'geant', mode: 'manette' }; },
    zone: function (E) { return 0.5 + 0.3 * Math.sin(E.t * 0.55 + E.g.ph) + 0.1 * Math.sin(E.t * 1.6 + E.g.ph * 2); },
    agir: function (p, b, appui) { p.tient = appui; },
    maj: function (p, dt, E) {
      if (p.fini !== null) return;
      p.vy += (p.tient ? 1.5 : -1.25) * dt; p.vy *= Math.pow(0.3, dt); p.y += p.vy * dt;
      if (p.y < 0) { p.y = 0; p.vy = 0; } if (p.y > 1) { p.y = 1; p.vy = 0; }
      var dans = Math.abs(p.y - this.zone(E)) < 0.1;
      if (dans) { p.acc += dt; if (Math.floor(p.acc * 4) !== Math.floor((p.acc - dt) * 4)) E.son('tic'); }
      p.dans = dans;
      if (p.acc >= this.BUT) { p.fini = E.t; E.son('cle'); }
    },
    robot: function (p, dt, E) {
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.1 + (1 - p.skill) * 0.25;
      var z = this.zone(E) + (Math.random() - 0.5) * 0.15 * (1.4 - p.skill);
      p.tient = z - p.y - p.vy * 0.6 > 0;
    },
    score: function (p, E) { return p.acc * 100 + bonusFin(p, E); },
    piste: function (c, p, E) {
      fondBoite(c, '#2f3a3c');
      var haut = 40, bas = 330, x = 200;
      c.fillStyle = '#5a3a20'; c.fillRect(60, 18, 280, 16);
      c.fillStyle = '#8b8b95'; c.beginPath(); c.arc(x, 30, 18, 0, TAU); c.fill();
      var z = this.zone(E), zy = bas - z * (bas - haut - 60);
      c.fillStyle = p.dans ? 'rgba(255,209,102,.55)' : 'rgba(255,209,102,.28)'; c.fillRect(70, zy - 0.1 * (bas - haut - 60) - 22, 260, 0.2 * (bas - haut - 60) + 8);
      var sy = bas - p.y * (bas - haut - 60);
      c.strokeStyle = '#d8c39a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 30); c.lineTo(x, sy - 26); c.stroke();
      c.fillStyle = '#7a5a36'; c.beginPath(); c.moveTo(x - 34, sy - 26); c.lineTo(x + 34, sy - 26); c.lineTo(x + 26, sy + 14); c.lineTo(x - 26, sy + 14); c.fill();
      c.strokeStyle = '#4b4b55'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 32, sy - 16); c.lineTo(x + 32, sy - 16); c.stroke();
      T(c, '🪙', x, sy - 34, 22, '#fff');
      // anneau de progression
      c.lineWidth = 12; c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(340, 340, 30, 0, TAU); c.stroke();
      c.strokeStyle = VERT; c.beginPath(); c.arc(340, 340, 30, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, p.acc / this.BUT)); c.stroke();
      etiquette(c, p.fini !== null ? '✅ Hissé !' : p.acc.toFixed(1) + ' / ' + this.BUT + ' s', p.fini !== null ? VERT : p.dans ? OR : CREME);
    }
  };

  // ===================================================================== Les Boulets
  L.boulets = {
    nom: 'Les Boulets de canon', emoji: '💣', duree: 40,
    regle: 'Les canons tirent sur la cour ! Change de couloir avec ◀ ▶ pour éviter les boulets (leur ombre grossit avant l\'impact). 3 vies : le dernier debout gagne.',
    aide: '◀ ▶ pour esquiver les ombres.',
    prepa: function (E) {
      var l = [], t = 1.5, k = 0;
      while (t < this.duree) {
        var chute = Math.max(0.75, 1.25 - t * 0.012), voie = Math.floor(E.rand() * 3);
        l.push({ t: t, chute: chute, voie: voie });
        if (t > 12 && E.rand() < 0.35) l.push({ t: t, chute: chute, voie: (voie + 1 + Math.floor(E.rand() * 2)) % 3 });
        t += Math.max(0.42, 1.1 - t * 0.018) * (0.8 + E.rand() * 0.4); k++;
      }
      E.g.boulets = l;
    },
    init: function (p) { p.voie = 1; p.vies = 3; p.inv = 0; p.idx = 0; p.vv = 1; p.touche = 0; },
    ui: function () { return { boutons: [bouton('g', '◀'), bouton('d', '▶')], disposition: 'ligne', mode: 'manette' }; },
    agir: function (p, b, appui) {
      if (!appui || p.fini !== null) return;
      p.voie = Math.max(0, Math.min(2, p.voie + (b === 'd' ? 1 : -1)));
    },
    maj: function (p, dt, E) {
      p.vv += (p.voie - p.vv) * Math.min(1, dt * 18); p.inv = Math.max(0, p.inv - dt); p.touche = Math.max(0, p.touche - dt);
      if (p.fini !== null) return;
      var l = E.g.boulets;
      while (p.idx < l.length && l[p.idx].t + l[p.idx].chute <= E.t) {
        var b = l[p.idx];
        if (b.voie === p.voie && p.inv <= 0) {
          p.vies--; p.inv = 1; p.touche = 0.5; E.son('coup'); E.vibre(p, 350);
          if (p.vies <= 0) { p.fini = E.t; E.son('chute'); }
        }
        p.idx++;
      }
    },
    majTout: function (E) {
      var vivants = E.joueurs.filter(function (p) { return p.vies > 0; });
      if (!vivants.length) E.termine = true;
      if (E.mode === 'duel' && vivants.length === 1) {
        // un champion est tombé : l'autre a gagné
        vivants[0].fini = vivants[0].fini === null ? E.t : vivants[0].fini;
        E.termine = true;
      }
      if (E.t >= this.duree - 0.05) E.joueurs.forEach(function (p) { if (p.fini === null) p.fini = E.t; });
    },
    robot: function (p, dt, E) {
      if (p.fini !== null) return;
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.15 + (1 - p.skill) * 0.25;
      var l = E.g.boulets, horizon = 0.25 + (1 - p.skill) * 0.4, danger = [false, false, false];
      for (var k = p.idx; k < l.length && l[k].t < E.t + 2; k++) {
        var imp = l[k].t + l[k].chute;
        if (imp > E.t && imp - E.t < 0.9 && l[k].t + horizon < E.t) danger[l[k].voie] = true;
      }
      if (!danger[p.voie] || Math.random() < 0.08 * (1.4 - p.skill)) return;
      var cible = [p.voie - 1, p.voie + 1].filter(function (v) { return v >= 0 && v <= 2 && !danger[v]; })[0];
      if (cible !== undefined) this.agir(p, cible > p.voie ? 'd' : 'g', true, E);
    },
    score: function (p, E) { return (p.fini !== null ? p.fini : E.t) * 100 + p.vies; },
    piste: function (c, p, E) {
      c.drawImage(FD.mur(400, 440, '#4b4350', 5), 0, 0);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, 400, 440);
      var lx = [80, 200, 320];
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3; c.setLineDash([12, 12]);
      c.beginPath(); c.moveTo(140, 0); c.lineTo(140, 440); c.moveTo(260, 0); c.lineTo(260, 440); c.stroke(); c.setLineDash([]);
      var sol = 330;
      E.g.boulets.forEach(function (b, k) {
        var a = (E.t - b.t) / b.chute;
        if (a < 0 || a > 1.25) return;
        if (a <= 1) {
          c.fillStyle = 'rgba(0,0,0,' + (0.2 + a * 0.5) + ')'; c.beginPath(); c.ellipse(lx[b.voie], sol + 6, 14 + a * 30, 5 + a * 9, 0, 0, TAU); c.fill();
          var y = -30 + a * (sol + 30 - 20);
          c.fillStyle = '#1d1b22'; c.beginPath(); c.arc(lx[b.voie], y, 22, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(lx[b.voie] - 7, y - 7, 6, 0, TAU); c.fill();
        } else {
          var e = (a - 1) / 0.25;
          c.fillStyle = 'rgba(255,170,60,' + (1 - e) + ')'; c.beginPath(); c.arc(lx[b.voie], sol, 20 + e * 40, 0, TAU); c.fill();
        }
      });
      var px = 80 + p.vv * 120;
      if (p.vies > 0) {
        if (!(p.inv > 0 && Math.floor(E.t * 12) % 2)) FD.bonhomme(c, px, sol + 10, 1, bord(p), { visage: p.touche > 0 ? 'aie' : '', bras: p.touche > 0 ? 1 : 0 });
      } else T(c, '💥', px, sol - 30, 60, '#fff');
      etiquette(c, p.vies > 0 ? '❤️'.repeat(p.vies) + '🖤'.repeat(3 - p.vies) : '💀 K.O.', p.vies > 0 ? CREME : ROUGE);
    }
  };

  // ===================================================================== La Paroi
  var PRISES = [{ c: '#ff5d5d', e: '🟥' }, { c: '#4cc9f0', e: '🟦' }, { c: '#80ed99', e: '🟩' }, { c: '#ffd166', e: '🟨' }];
  L.paroi = {
    nom: 'La Paroi', emoji: '🧗', duree: 45, N: 28,
    regle: 'Escalade la muraille : appuie sur la couleur de la prise suivante (affichée sur ton téléphone). Une erreur et tu glisses ! Toute l\'équipe grimpe en même temps.',
    aide: 'Appuie sur la couleur affichée en haut.',
    prepa: function (E) { E.g.seq = []; for (var k = 0; k < this.N; k++) E.g.seq.push(Math.floor(E.rand() * 4)); },
    init: function (p) { p.h = 0; p.stun = 0; p.vh = 0; },
    ui: function (p, E) {
      if (p.fini !== null) return { emoji: '🏁', titre: 'Au sommet !', texte: 'Bravo ! Encourage les autres.', cleSuite: 'fini' };
      var n = E.g.seq[p.h];
      return { emoji: p.stun > 0 ? '😵' : PRISES[n].e, titre: p.stun > 0 ? 'Tu glisses !' : 'Prise ' + (p.h + 1) + ' / ' + this.N, cleSuite: p.h + '-' + (p.stun > 0),
        boutons: PRISES.map(function (x, k) { return bouton(String(k), x.e, { couleur: x.c }); }), disposition: 'grille', mode: 'manette' };
    },
    agir: function (p, b, appui, E) {
      if (!appui || p.stun > 0 || p.fini !== null) return;
      if (+b === E.g.seq[p.h]) {
        p.h++; FS.note(300 + p.h * 18, 0, 0.08, 'triangle', 0.04);
        if (p.h >= this.N) { p.fini = E.t; E.son('cle'); }
      } else { p.h = Math.max(0, p.h - 2); p.stun = 0.6; E.son('mauvais'); E.vibre(p, 200); }
      E.ui(p);
    },
    maj: function (p, dt, E) {
      if (p.stun > 0) { p.stun -= dt; if (p.stun <= 0) E.ui(p); }
      p.vh += (p.h - p.vh) * Math.min(1, dt * 10);
    },
    robot: function (p, dt, E) {
      if (p.fini !== null || p.stun > 0) return;
      p.ia.t = (p.ia.t || 0) - dt;
      if (p.ia.t > 0) return;
      p.ia.t = 0.32 + (1 - p.skill) * 0.4 + Math.random() * 0.15;
      var n = E.g.seq[p.h];
      this.agir(p, String(Math.random() < 0.06 ? (n + 1) % 4 : n), true, E);
    },
    score: function (p, E) { return p.h * 10 + bonusFin(p, E); },
    piste: function (c, p, E) {
      fondBoite(c, '#4a4150');
      var pas = 46, vue = Math.max(0, p.vh - 1.5), base = 360;
      for (var k = 0; k < this.N; k++) {
        var y = base - (k + 1 - vue) * pas;
        if (y < -30 || y > 460) continue;
        var x = 200 + (k % 2 ? 46 : -46);
        c.fillStyle = PRISES[E.g.seq[k]].c; c.globalAlpha = k < p.h ? 0.35 : 1;
        c.beginPath(); c.ellipse(x, y, 22, 14, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
      }
      var ys = base - (this.N - vue) * pas - 20;
      if (ys > -20) { c.fillStyle = '#2a2430'; c.fillRect(0, ys - 30, 400, 30); T(c, '🚩', 200, ys - 48, 36, '#fff'); }
      var cy = base - (p.vh - vue) * pas + 30;
      FD.bonhomme(c, 200 + (Math.round(p.vh) % 2 ? 26 : -26), cy, 1, bord(p), { bras: 1, visage: p.stun > 0 ? 'aie' : '', sansOmbre: true });
      FD.barre(c, 370, 30, 14, 300, 0, OR);
      var f = p.h / this.N; c.fillStyle = OR; FD.rr(c, 370, 30 + 300 * (1 - f), 14, 300 * f, 7); c.fill();
      etiquette(c, p.fini !== null ? '✅ Au sommet !' : p.stun > 0 ? '😵 Glissade' : p.h + ' / ' + this.N, p.fini !== null ? VERT : p.stun > 0 ? ROUGE : CREME);
    }
  };

  for (var id in L) L[id].id = id;
  return L;
})();
