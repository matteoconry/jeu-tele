/*
 * Le Fort des Brumes : dessin (décor de pierre, torches, gargouille, clés…) et sons synthétisés.
 * Tout est dessiné au canvas sur un écran virtuel de 1600 × 900, aucun fichier image ni son.
 */
var FD = (function () {
  'use strict';
  var POLICE = 'Fredoka, "Trebuchet MS", sans-serif';
  var OR = '#ffd166', CREME = '#fff4dc', NUIT = '#14101c', VERT = '#80ed99', ROUGE = '#ff5d5d';
  var EQ = [
    { nom: 'Faucons', emoji: '🦅', coul: '#4cc9f0', fonce: '#0f3554', clair: '#bdefff', tel: 'linear-gradient(180deg,#123f63,#081a2c)' },
    { nom: 'Dragons', emoji: '🐉', coul: '#ff6b5b', fonce: '#5a1414', clair: '#ffc9c0', tel: 'linear-gradient(180deg,#6a1a17,#2a0807)' }
  ];

  function police(px, poids) { return (poids || 600) + ' ' + Math.round(px) + 'px ' + POLICE; }
  function texte(c, t, x, y, px, coul, o) {
    o = o || {};
    t = String(t);
    c.font = police(px, o.poids);
    if (o.max) { var w = c.measureText(t).width; if (w > o.max) { px = px * o.max / w; c.font = police(px, o.poids); } }
    c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    if (o.contour) { c.lineWidth = o.contour; c.strokeStyle = o.couleurContour || 'rgba(0,0,0,.6)'; c.lineJoin = 'round'; c.strokeText(t, x, y); }
    c.fillStyle = coul || CREME; c.fillText(t, x, y);
  }
  // Texte sur plusieurs lignes, centré verticalement autour de y. Renvoie le nombre de lignes.
  function paragraphe(c, t, x, y, largeur, px, coul, o) {
    o = o || {};
    c.font = police(px, o.poids);
    var mots = String(t).split(' '), lignes = [], l = '';
    mots.forEach(function (m) {
      var essai = l ? l + ' ' + m : m;
      if (c.measureText(essai).width > largeur && l) { lignes.push(l); l = m; } else l = essai;
    });
    if (l) lignes.push(l);
    var lh = px * (o.interligne || 1.25), y0 = y - (lignes.length - 1) * lh / 2;
    lignes.forEach(function (li, k) { texte(c, li, x, y0 + k * lh, px, coul, o); });
    return lignes.length;
  }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function panneau(c, x, y, w, h, coul, bord) {
    c.fillStyle = coul || 'rgba(20,14,26,.72)'; rr(c, x, y, w, h, 22); c.fill();
    if (bord) { c.lineWidth = 4; c.strokeStyle = bord; c.stroke(); }
  }
  function barre(c, x, y, w, h, frac, coul, fond) {
    frac = Math.max(0, Math.min(1, frac));
    c.fillStyle = fond || 'rgba(0,0,0,.45)'; rr(c, x, y, w, h, h / 2); c.fill();
    if (frac > 0) { c.fillStyle = coul; rr(c, x, y, Math.max(h, w * frac), h, h / 2); c.fill(); }
  }

  // ---------- Pierre (dessinée une seule fois dans un canvas caché) ----------
  var caches = {};
  function hasard(graine) { var s = graine; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function mur(w, h, teinte, graine) {
    var cle = w + 'x' + h + teinte + graine;
    if (caches[cle]) return caches[cle];
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var c = cv.getContext('2d'), r = hasard(graine || 7);
    c.fillStyle = teinte; c.fillRect(0, 0, w, h);
    var bh = 46, bw = 92;
    for (var y = 0, ligne = 0; y < h; y += bh, ligne++) {
      for (var x = -(ligne % 2) * bw / 2; x < w; x += bw) {
        var v = Math.floor(r() * 22) - 11;
        c.fillStyle = 'rgba(' + (v > 0 ? '255,240,220,' + v / 160 : '0,0,0,' + (-v) / 70) + ')';
        c.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x + 3, y + 3, bw - 6, 4);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 3, y + bh - 7, bw - 6, 4);
        // Mousse et fissures
        if (r() < 0.12) { c.fillStyle = 'rgba(90,140,70,.25)'; c.beginPath(); c.ellipse(x + r() * bw, y + bh - 6, 14 + r() * 18, 5, 0, 0, 7); c.fill(); }
        if (r() < 0.1) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); var fx = x + 10 + r() * (bw - 20); c.moveTo(fx, y + 4); c.lineTo(fx + 6, y + 18); c.lineTo(fx - 2, y + 30); c.stroke(); }
      }
    }
    caches[cle] = cv;
    return cv;
  }
  var brumes = [];
  for (var i = 0; i < 14; i++) brumes.push({ x: Math.random() * 1800, y: 560 + Math.random() * 380, r: 160 + Math.random() * 220, v: 10 + Math.random() * 22 });

  function fond(c, t, sombre) {
    c.drawImage(mur(1600, 900, '#3b3442', 11), 0, 0);
    var g = c.createRadialGradient(800, 420, 150, 800, 450, 950);
    g.addColorStop(0, 'rgba(255,170,80,' + (sombre ? 0.05 : 0.12) + ')'); g.addColorStop(1, 'rgba(8,4,14,' + (sombre ? 0.92 : 0.78) + ')');
    c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
    brume(c, t, 0.12);
  }
  function brume(c, t, a) {
    brumes.forEach(function (b) {
      var x = (b.x + t * b.v) % 2000 - 200;
      var g = c.createRadialGradient(x, b.y, 0, x, b.y, b.r);
      g.addColorStop(0, 'rgba(200,210,230,' + a + ')'); g.addColorStop(1, 'rgba(200,210,230,0)');
      c.fillStyle = g; c.fillRect(x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    });
  }

  // Torche murale avec flamme qui danse.
  function torche(c, x, y, s, t) {
    s = s || 1;
    c.save(); c.translate(x, y); c.scale(s, s);
    var lueur = c.createRadialGradient(0, -30, 5, 0, -30, 150);
    lueur.addColorStop(0, 'rgba(255,180,80,' + (0.32 + 0.06 * Math.sin(t * 13)) + ')'); lueur.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = lueur; c.fillRect(-150, -180, 300, 300);
    c.fillStyle = '#3a2618'; c.beginPath(); c.moveTo(-9, -10); c.lineTo(9, -10); c.lineTo(5, 50); c.lineTo(-5, 50); c.fill();
    c.fillStyle = '#6b6b75'; c.fillRect(-14, -16, 28, 10); c.fillRect(-4, 20, 8, 10);
    for (var k = 0; k < 3; k++) {
      var h = 46 - k * 12 + Math.sin(t * (9 + k * 3) + k) * 6, l = 17 - k * 5;
      c.fillStyle = ['#ff7b1c', '#ffb43a', '#fff1a8'][k];
      c.beginPath(); c.moveTo(-l, -14); c.quadraticCurveTo(-l - 2, -14 - h * 0.6, Math.sin(t * 7 + k) * 5, -14 - h);
      c.quadraticCurveTo(l + 2, -14 - h * 0.6, l, -14); c.closePath(); c.fill();
    }
    c.restore();
  }

  // Clé dorée (pour les compteurs et l'animation de gain).
  function cle(c, x, y, s, coul, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s / 40, s / 40);
    c.fillStyle = coul || OR; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 3;
    c.beginPath(); c.arc(-18, 0, 14, 0, 7); c.moveTo(-6, -5); c.lineTo(30, -5); c.lineTo(30, 3); c.lineTo(26, 3); c.lineTo(26, 13); c.lineTo(19, 13); c.lineTo(19, 3);
    c.lineTo(13, 3); c.lineTo(13, 10); c.lineTo(7, 10); c.lineTo(7, 5); c.lineTo(-6, 5); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(-18, 0, 6, 0, 7); c.fill();
    c.restore();
  }
  function parchemin(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
    c.fillStyle = '#f3dfb0'; c.strokeStyle = '#7a5a2a'; c.lineWidth = 3;
    rr(c, -16, -20, 32, 40, 4); c.fill(); c.stroke();
    c.fillStyle = '#d9bf86'; c.beginPath(); c.ellipse(0, -20, 19, 5, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, 20, 19, 5, 0, 0, 7); c.fill(); c.stroke();
    c.strokeStyle = '#9b7b4a'; c.lineWidth = 2;
    for (var k = -9; k <= 9; k += 6) { c.beginPath(); c.moveTo(-9, k); c.lineTo(9, k); c.stroke(); }
    c.restore();
  }
  function piece(c, x, y, r, t) {
    var e = Math.abs(Math.cos((t || 0) * 3));
    c.fillStyle = '#c98a16'; c.beginPath(); c.ellipse(x, y, r * Math.max(0.2, e), r, 0, 0, 7); c.fill();
    c.fillStyle = OR; c.beginPath(); c.ellipse(x, y, r * Math.max(0.2, e) * 0.8, r * 0.8, 0, 0, 7); c.fill();
  }

  // La Gargouille, gardienne des énigmes : tête de pierre aux yeux qui brillent.
  function gargouille(c, x, y, s, t, parle) {
    c.save(); c.translate(x, y); c.scale(s, s);
    var pierre = '#7d7684', fonce = '#4b4552';
    // cornes
    c.fillStyle = fonce;
    c.beginPath(); c.moveTo(-70, -60); c.quadraticCurveTo(-130, -120, -110, -190); c.quadraticCurveTo(-90, -120, -40, -85); c.fill();
    c.beginPath(); c.moveTo(70, -60); c.quadraticCurveTo(130, -120, 110, -190); c.quadraticCurveTo(90, -120, 40, -85); c.fill();
    // oreilles en ailes
    c.fillStyle = pierre;
    c.beginPath(); c.moveTo(-95, -20); c.lineTo(-175, -70); c.lineTo(-150, 10); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(95, -20); c.lineTo(175, -70); c.lineTo(150, 10); c.closePath(); c.fill();
    // tête
    var g = c.createRadialGradient(-30, -50, 20, 0, 0, 150); g.addColorStop(0, '#a39caa'); g.addColorStop(1, fonce);
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 110, 120, 0, 0, 7); c.fill();
    // arcades
    c.fillStyle = fonce; c.beginPath(); c.moveTo(-85, -40); c.quadraticCurveTo(-40, -75, -8, -30); c.lineTo(8, -30); c.quadraticCurveTo(40, -75, 85, -40); c.lineTo(80, -25); c.lineTo(-80, -25); c.fill();
    // yeux
    var lum = 0.75 + 0.25 * Math.sin(t * 3);
    [-42, 42].forEach(function (ex) {
      var gl = c.createRadialGradient(ex, -10, 2, ex, -10, 40); gl.addColorStop(0, 'rgba(255,220,90,' + lum + ')'); gl.addColorStop(1, 'rgba(255,140,0,0)');
      c.fillStyle = gl; c.fillRect(ex - 40, -50, 80, 80);
      c.fillStyle = '#ffe27a'; c.beginPath(); c.ellipse(ex, -10, 17, 11, 0, 0, 7); c.fill();
      c.fillStyle = '#2a1600'; c.beginPath(); c.ellipse(ex, -10, 4, 9, 0, 0, 7); c.fill();
    });
    // museau
    c.fillStyle = '#6a6371'; c.beginPath(); c.ellipse(0, 40, 62, 42, 0, 0, 7); c.fill();
    c.fillStyle = fonce; c.beginPath(); c.ellipse(-18, 25, 8, 6, 0, 0, 7); c.ellipse(18, 25, 8, 6, 0, 0, 7); c.fill();
    // gueule
    var ouv = parle ? 8 + Math.abs(Math.sin(t * 14)) * 18 : 6;
    c.fillStyle = '#1d1420'; c.beginPath(); c.ellipse(0, 62, 44, ouv, 0, 0, 7); c.fill();
    c.fillStyle = '#e8e2d0';
    [-30, -10, 10, 30].forEach(function (dx) { c.beginPath(); c.moveTo(dx - 6, 62 - ouv); c.lineTo(dx + 6, 62 - ouv); c.lineTo(dx, 62 - ouv + 11); c.fill(); });
    c.restore();
  }

  // Silhouette du fort pour la carte : tours, remparts, drapeaux aux couleurs des équipes.
  function fort(c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    var pierre = '#5d5566', ombre = '#3e3846';
    function tour(tx, w, h) {
      c.fillStyle = ombre; c.fillRect(tx - w / 2, -h, w, h);
      c.fillStyle = pierre; c.fillRect(tx - w / 2, -h, w * 0.75, h);
      for (var k = 0; k < 4; k++) { c.fillStyle = k % 2 ? ombre : pierre; c.fillRect(tx - w / 2 + k * w / 4, -h - 22, w / 4 - 4, 22); }
      c.fillStyle = 'rgba(255,190,90,' + (0.6 + 0.3 * Math.sin(t * 5 + tx)) + ')'; rr(c, tx - 9, -h + 40, 18, 30, 8); c.fill();
    }
    c.fillStyle = ombre; c.fillRect(-420, -170, 840, 170);
    for (var k = -420; k < 420; k += 40) { c.fillStyle = pierre; c.fillRect(k, -195, 26, 25); }
    tour(-380, 120, 330); tour(380, 120, 330); tour(-150, 100, 240); tour(150, 100, 240); tour(0, 150, 420);
    // drapeaux
    [[-380, -352, EQ[0].coul], [380, -352, EQ[1].coul]].forEach(function (d) {
      c.fillStyle = '#2a2430'; c.fillRect(d[0] - 3, d[1] - 120, 6, 120);
      c.fillStyle = d[2]; c.beginPath(); c.moveTo(d[0] + 3, d[1] - 118);
      for (var q = 0; q <= 10; q++) c.lineTo(d[0] + 3 + q * 8, d[1] - 118 + Math.sin(t * 4 + q * 0.6) * 5 + (q === 10 ? 20 : 0));
      c.lineTo(d[0] + 3, d[1] - 78); c.fill();
    });
    // porte
    c.fillStyle = '#20180f'; c.beginPath(); c.moveTo(-60, 0); c.lineTo(-60, -90); c.arc(0, -90, 60, Math.PI, 0); c.lineTo(60, 0); c.fill();
    c.strokeStyle = '#555'; c.lineWidth = 6; for (var b = -45; b <= 45; b += 22) { c.beginPath(); c.moveTo(b, 0); c.lineTo(b, -130); c.stroke(); }
    c.restore();
  }

  // Petit personnage générique (tête + corps) aux couleurs du joueur.
  function bonhomme(c, x, y, s, coul, o) {
    o = o || {};
    c.save(); c.translate(x, y); c.scale(s, s); if (o.rot) c.rotate(o.rot);
    c.fillStyle = 'rgba(0,0,0,.25)'; if (!o.sansOmbre) { c.beginPath(); c.ellipse(0, 2, 18, 5, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#2b2233'; c.lineWidth = 7; c.lineCap = 'round';
    var p = o.pas || 0;
    c.beginPath(); c.moveTo(-6, -22); c.lineTo(-8 - p * 6, 0); c.moveTo(6, -22); c.lineTo(8 + p * 6, 0); c.stroke();
    c.fillStyle = coul; rr(c, -15, -56, 30, 38, 10); c.fill();
    c.strokeStyle = coul; c.lineWidth = 8;
    var bras = o.bras || 0;
    c.beginPath(); c.moveTo(-13, -48); c.lineTo(-24, -34 - bras * 26); c.moveTo(13, -48); c.lineTo(24, -34 - bras * 26); c.stroke();
    c.fillStyle = '#ffd9b8'; c.beginPath(); c.arc(0, -70, 15, 0, 7); c.fill();
    c.fillStyle = '#2b2233'; c.beginPath(); c.arc(-5, -72, 2.4, 0, 7); c.arc(5, -72, 2.4, 0, 7); c.fill();
    if (o.visage === 'aie') { c.beginPath(); c.arc(0, -63, 4, 0, 7); c.fill(); }
    else { c.strokeStyle = '#2b2233'; c.lineWidth = 2; c.beginPath(); c.arc(0, -66, 6, 0.2, Math.PI - 0.2); c.stroke(); }
    c.restore();
  }

  // Bandeau des scores en haut de l'écran (clés, indices, sablier).
  function bandeau(c, equipes, centre) {
    c.fillStyle = 'rgba(10,6,14,.78)'; c.fillRect(0, 0, 1600, 70);
    c.fillStyle = 'rgba(255,209,102,.35)'; c.fillRect(0, 70, 1600, 2);
    [0, 1].forEach(function (e) {
      var d = EQ[e], q = equipes[e], g = e === 0;
      var x0 = g ? 24 : 1576;
      texte(c, d.emoji + ' ' + d.nom, x0, 36, 34, d.coul, { align: g ? 'left' : 'right', poids: 700 });
      var bx = g ? 250 : 1350, sens = g ? 1 : -1;
      cle(c, bx, 36, 34, OR);
      texte(c, '×' + q.cles, bx + (g ? 30 : -40), 37, 30, CREME, { align: g ? 'left' : 'right', poids: 700 });
      parchemin(c, bx + sens * 110, 36, 30);
      texte(c, '×' + q.indices.length, bx + sens * 132, 37, 30, CREME, { align: g ? 'left' : 'right', poids: 700 });
    });
    if (centre) texte(c, centre, 800, 37, 28, OR, { max: 520 });
  }

  function confettis(c, liste, dt) {
    for (var i = liste.length - 1; i >= 0; i--) {
      var p = liste[i];
      p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.v -= dt; p.r += p.vr * dt;
      if (p.v <= 0) { liste.splice(i, 1); continue; }
      c.save(); c.globalAlpha = Math.min(1, p.v * 2); c.translate(p.x, p.y); c.rotate(p.r);
      if (p.e) texte(c, p.e, 0, 0, p.s, '#fff'); else { c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
      c.restore();
    }
  }
  function lancerConfettis(liste, x, y, n, couleurs, emoji) {
    for (var k = 0; k < n; k++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 300 + Math.random() * 500;
      liste.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, v: 1.2 + Math.random() * 1.2,
        s: emoji ? 30 + Math.random() * 20 : 10 + Math.random() * 10, c: couleurs[k % couleurs.length], e: emoji });
    }
  }

  return {
    EQ: EQ, OR: OR, CREME: CREME, NUIT: NUIT, VERT: VERT, ROUGE: ROUGE, POLICE: POLICE,
    texte: texte, paragraphe: paragraphe, rr: rr, panneau: panneau, barre: barre, mur: mur, fond: fond, brume: brume,
    torche: torche, cle: cle, parchemin: parchemin, piece: piece, gargouille: gargouille, fort: fort, bonhomme: bonhomme,
    bandeau: bandeau, confettis: confettis, lancerConfettis: lancerConfettis, hasard: hasard
  };
})();

/* Sons et musique synthétisés (coupés si « Son » = non dans les réglages de la console). */
var FS = (function () {
  'use strict';
  var ctx = null, maitre = null, actif = function () { return true; };
  var musique = null; // {type, prochain, pas, minuteur}

  function audio() {
    if (!actif()) return null;
    if (ctx) { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); return ctx; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    maitre = ctx.createGain(); maitre.gain.value = 0.8; maitre.connect(ctx.destination);
    return ctx;
  }
  function note(f, quand, duree, type, vol, glisse) {
    var a = audio(); if (!a) return;
    var t = a.currentTime + (quand || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g); g.connect(maitre); o.start(t); o.stop(t + duree + 0.02);
  }
  var bruitBuf = null;
  function bruit(quand, duree, vol, filtre) {
    var a = audio(); if (!a) return;
    if (!bruitBuf) { bruitBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); var d = bruitBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var t = a.currentTime + (quand || 0), s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    s.buffer = bruitBuf; f.type = 'lowpass'; f.frequency.value = filtre || 1200;
    g.gain.setValueAtTime(vol || 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(f); f.connect(g); g.connect(maitre); s.start(t); s.stop(t + duree + 0.02);
  }
  function tambour(quand, vol) { note(110, quand, 0.25, 'sine', vol || 0.35, 40); bruit(quand, 0.08, (vol || 0.35) * 0.4, 500); }

  var BRUITS = {
    bon: function () { note(880, 0, 0.09, 'square', 0.06); note(1320, 0.07, 0.12, 'square', 0.06); },
    tic: function () { note(1400, 0, 0.03, 'square', 0.03); },
    mauvais: function () { note(160, 0, 0.3, 'sawtooth', 0.08, 90); },
    clic: function () { note(700, 0, 0.05, 'triangle', 0.08); },
    chute: function () { note(600, 0, 0.6, 'triangle', 0.08, 80); bruit(0.5, 0.4, 0.25, 600); },
    coup: function () { bruit(0, 0.18, 0.4, 900); note(90, 0, 0.2, 'sine', 0.3, 40); },
    clac: function () { bruit(0, 0.05, 0.4, 3000); note(300, 0.02, 0.08, 'square', 0.06); },
    piece: function () { note(1568, 0, 0.06, 'square', 0.04); note(2093, 0.05, 0.12, 'square', 0.04); },
    gong: function () { [196, 294, 392].forEach(function (f, k) { note(f, 0, 2.2, 'sine', 0.12 / (k + 1)); }); bruit(0, 0.3, 0.15, 400); },
    cle: function () { [1047, 1319, 1568, 2093].forEach(function (f, k) { note(f, k * 0.08, 0.3, 'triangle', 0.08); }); },
    fanfare: function () { [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45], [784, 0.75], [1047, 0.9]].forEach(function (n) { note(n[0], n[1], n[1] > 0.8 ? 0.8 : 0.25, 'square', 0.07); note(n[0] / 2, n[1], 0.25, 'triangle', 0.08); }); tambour(0); tambour(0.45); tambour(0.9); },
    decompte: function () { note(660, 0, 0.15, 'square', 0.07); },
    partez: function () { note(1320, 0, 0.45, 'square', 0.08); tambour(0, 0.4); },
    grille: function () { for (var k = 0; k < 8; k++) bruit(k * 0.05, 0.05, 0.25, 2500); note(80, 0.35, 0.5, 'sawtooth', 0.15, 40); },
    roulement: function () { for (var k = 0; k < 24; k++) bruit(k * 0.06, 0.05, 0.12 + k * 0.006, 700); }
  };
  function jouer(nom) { try { if (BRUITS[nom]) BRUITS[nom](); } catch (e) {} }

  // Musique de fond : boucle de tambours + basse en mineur. type 'tension' (épreuves) ou 'calme' (carte).
  var BASSES = { tension: [55, 55, 65.4, 55, 49, 49, 58.3, 61.7], calme: [55, 0, 65.4, 0, 73.4, 0, 65.4, 0] };
  var MELO = { tension: [440, 0, 523, 494, 0, 440, 415, 0], calme: [330, 392, 440, 0, 392, 330, 294, 0] };
  function musiqueDe(type) {
    if (musique && musique.type === type) return;
    arreterMusique();
    if (!type || !audio()) return;
    var bpm = type === 'tension' ? 132 : 84, pas = 60 / bpm / 2;
    musique = { type: type, n: 0, prochain: ctx.currentTime + 0.1, pas: pas };
    musique.minuteur = setInterval(function () {
      if (!musique || !ctx) return;
      while (musique.prochain < ctx.currentTime + 0.3) {
        var q = musique.prochain - ctx.currentTime, n = musique.n, i = n % 8, mes = Math.floor(n / 8) % 4;
        var b = BASSES[type][i];
        if (b) note(b * (mes === 3 ? 1.122 : 1), q, pas * 0.9, 'sawtooth', type === 'tension' ? 0.05 : 0.035);
        if (type === 'tension') { if (i % 4 === 0) tambour(q, 0.22); if (i % 4 === 2) bruit(q, 0.05, 0.08, 6000); }
        else if (i === 0) tambour(q, 0.12);
        var m = MELO[type][(n + mes * 3) % 8];
        if (m && n % 16 >= 8) note(m, q, pas * 1.4, 'triangle', 0.025);
        musique.n++; musique.prochain += pas;
      }
    }, 100);
  }
  function arreterMusique() { if (musique) { clearInterval(musique.minuteur); musique = null; } }

  return { jouer: jouer, note: note, musique: musiqueDe, arreter: arreterMusique, actif: function (f) { actif = f; } };
})();
