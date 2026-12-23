/*
 * Le Réveillon Fou : dessin sur la télé (décor de Noël, panneaux, textes, sapin, Père Noël, pendule…).
 * Tout est dessiné dans un repère virtuel de 1920 × 1080, mis à l'échelle de l'écran.
 */
var RF_DECOR = (function () {
  'use strict';
  var D = { W: 1920, H: 1080, s: 1, ox: 0, oy: 0 };
  var POLICE = '"Fredoka", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  D.POLICE = POLICE;
  D.OR = '#f6c453';
  D.ROUGE = '#d62839';
  D.VERT = '#1f8a5b';
  D.CREME = '#fff7e6';

  // Petit générateur pseudo-aléatoire reproductible (décor identique d'une image à l'autre).
  function graine(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  D.graine = graine;

  // ---------- Repère ----------
  var largeurEcran = 0, hauteurEcran = 0;
  D.debut = function (c, W, H) {
    largeurEcran = W; hauteurEcran = H;
    D.s = Math.min(W / D.W, H / D.H);
    D.ox = (W - D.W * D.s) / 2; D.oy = (H - D.H * D.s) / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  D.virtuel = function (c) { c.setTransform(D.s, 0, 0, D.s, D.ox, D.oy); };
  // Rectangle visible en coordonnées virtuelles (plus grand que 1920 × 1080 si l'écran n'est pas en 16/9).
  D.visible = function () { return { x: -D.ox / D.s, y: -D.oy / D.s, w: largeurEcran / D.s, h: hauteurEcran / D.s }; };

  // ---------- Textes ----------
  D.police = function (taille, poids) { return (poids || 600) + ' ' + Math.round(taille) + 'px ' + POLICE; };
  D.texte = function (c, txt, x, y, taille, couleur, o) {
    o = o || {};
    c.font = D.police(taille, o.poids);
    c.textAlign = o.align || 'center';
    c.textBaseline = o.base || 'middle';
    txt = String(txt);
    if (o.max) { while (c.measureText(txt).width > o.max && taille > 12) { taille *= 0.94; c.font = D.police(taille, o.poids); } }
    if (o.contour) { c.lineJoin = 'round'; c.lineWidth = o.contour; c.strokeStyle = o.couleurContour || 'rgba(10,15,40,.9)'; c.strokeText(txt, x, y); }
    if (o.ombre !== false) { c.fillStyle = 'rgba(5,10,30,.55)'; c.fillText(txt, x + taille * 0.04, y + taille * 0.06); }
    c.fillStyle = couleur || '#fff';
    c.fillText(txt, x, y);
    return c.measureText(txt).width;
  };
  D.lignes = function (c, txt, largeur, taille, poids) {
    c.font = D.police(taille, poids);
    var mots = String(txt).split(' '), l = [], cur = '';
    mots.forEach(function (m) {
      var essai = cur ? cur + ' ' + m : m;
      if (c.measureText(essai).width > largeur && cur) { l.push(cur); cur = m; } else cur = essai;
    });
    if (cur) l.push(cur);
    return l;
  };
  // Paragraphe centré verticalement sur y si o.centre, sinon y = haut. Renvoie la hauteur.
  D.paragraphe = function (c, txt, x, y, largeur, taille, couleur, o) {
    o = o || {};
    var l = D.lignes(c, txt, largeur, taille, o.poids);
    if (o.maxLignes && l.length > o.maxLignes) {
      // Trop long : on réduit la taille jusqu'à ce que ça rentre.
      while (l.length > o.maxLignes && taille > 18) { taille *= 0.92; l = D.lignes(c, txt, largeur, taille, o.poids); }
    }
    var ih = taille * (o.interligne || 1.25), h = l.length * ih;
    var y0 = o.centre ? y - h / 2 + ih / 2 : y + ih / 2;
    l.forEach(function (ligne, i) { D.texte(c, ligne, x, y0 + i * ih, taille, couleur, { align: o.align, poids: o.poids, ombre: o.ombre }); });
    return h;
  };

  // ---------- Formes ----------
  D.rr = function (c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  };
  // Panneau « verre de nuit » avec liseré doré.
  D.panneau = function (c, x, y, w, h, o) {
    o = o || {};
    var r = o.r || 28;
    D.rr(c, x + 6, y + 10, w, h, r); c.fillStyle = 'rgba(0,0,15,.35)'; c.fill();
    D.rr(c, x, y, w, h, r);
    var g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, o.haut || 'rgba(22,38,86,.94)'); g.addColorStop(1, o.bas || 'rgba(10,20,52,.94)');
    c.fillStyle = g; c.fill();
    c.lineWidth = o.trait || 4; c.strokeStyle = o.bord || D.OR; c.stroke();
    if (o.titre) {
      var tw = Math.min(w - 60, Math.max(260, o.titre.length * (o.tailleTitre || 34) * 0.62));
      D.ruban(c, x + w / 2, y, tw, o.titre, o.couleurTitre || D.ROUGE, o.tailleTitre || 34);
    }
  };
  // Ruban rouge avec texte (titres).
  D.ruban = function (c, cx, cy, w, txt, couleur, taille) {
    var h = (taille || 34) * 1.7;
    c.fillStyle = D.assombrir(couleur, 0.35);
    c.beginPath(); c.moveTo(cx - w / 2 - 30, cy - h / 2 + 12); c.lineTo(cx - w / 2 + 10, cy - h / 2 + 12); c.lineTo(cx - w / 2 + 10, cy + h / 2 + 12); c.lineTo(cx - w / 2 - 30, cy + h / 2 + 12); c.lineTo(cx - w / 2 - 14, cy + 12); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(cx + w / 2 + 30, cy - h / 2 + 12); c.lineTo(cx + w / 2 - 10, cy - h / 2 + 12); c.lineTo(cx + w / 2 - 10, cy + h / 2 + 12); c.lineTo(cx + w / 2 + 30, cy + h / 2 + 12); c.lineTo(cx + w / 2 + 14, cy + 12); c.closePath(); c.fill();
    D.rr(c, cx - w / 2, cy - h / 2, w, h, 12);
    var g = c.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
    g.addColorStop(0, D.eclaircir(couleur, 0.15)); g.addColorStop(1, D.assombrir(couleur, 0.15));
    c.fillStyle = g; c.fill();
    c.lineWidth = 3; c.strokeStyle = D.OR; c.stroke();
    D.texte(c, txt, cx, cy + 2, taille || 34, '#fff', { poids: 700, max: w - 30 });
  };

  D.assombrir = function (hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r * (1 - f)) + ',' + Math.round(g * (1 - f)) + ',' + Math.round(b * (1 - f)) + ')';
  };
  D.eclaircir = function (hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r + (255 - r) * f) + ',' + Math.round(g + (255 - g) * f) + ',' + Math.round(b + (255 - b) * f) + ')';
  };
  D.alpha = function (hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };

  // ---------- Décor de fond (mis en cache) ----------
  var cache = null, cacheCle = '';
  function dessinerFondFixe(c) {
    var r = graine(7);
    var ciel = c.createLinearGradient(0, -200, 0, 1080);
    ciel.addColorStop(0, '#050b2a'); ciel.addColorStop(0.45, '#132463'); ciel.addColorStop(0.8, '#2f4790'); ciel.addColorStop(1, '#5b6fb3');
    c.fillStyle = ciel; c.fillRect(-1000, -600, 3920, 2400);
    // Étoiles
    for (var i = 0; i < 170; i++) {
      var x = r() * 2600 - 340, y = r() * 700 - 200, t = r() * 2 + 0.5;
      c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')';
      c.fillRect(x, y, t, t);
    }
    // Lune
    var lune = c.createRadialGradient(1640, 170, 10, 1640, 170, 260);
    lune.addColorStop(0, 'rgba(255,245,200,.55)'); lune.addColorStop(0.3, 'rgba(255,240,190,.12)'); lune.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = lune; c.fillRect(1300, -100, 700, 600);
    c.fillStyle = '#fff4cf'; c.beginPath(); c.arc(1640, 170, 68, 0, 7); c.fill();
    c.fillStyle = 'rgba(220,200,150,.35)';
    [[1618, 150, 14], [1665, 196, 10], [1652, 140, 7], [1622, 200, 6]].forEach(function (k) { c.beginPath(); c.arc(k[0], k[1], k[2], 0, 7); c.fill(); });
    // Collines enneigées lointaines
    c.fillStyle = '#9fb3e6';
    c.beginPath(); c.moveTo(-600, 1100);
    for (var X = -600; X <= 2600; X += 40) c.lineTo(X, 760 + Math.sin(X / 260) * 40 + Math.sin(X / 97) * 14);
    c.lineTo(2600, 1100); c.closePath(); c.fill();
    // Sapins lointains
    for (i = 0; i < 46; i++) {
      var sx = r() * 3000 - 500, sy = 800 + Math.sin(sx / 260) * 30 + r() * 30, sh = 50 + r() * 60;
      sapinSilhouette(c, sx, sy, sh, '#2c4a78');
    }
    // Village : maisons aux fenêtres allumées
    c.fillStyle = '#c9d6f5';
    c.beginPath(); c.moveTo(-600, 1100);
    for (X = -600; X <= 2600; X += 40) c.lineTo(X, 880 + Math.sin(X / 180 + 1) * 18);
    c.lineTo(2600, 1100); c.closePath(); c.fill();
    var maisons = [[-260, 1], [-100, 0], [60, 2], [230, 1], [1500, 0], [1660, 2], [1820, 1], [1990, 0], [2150, 2]];
    maisons.forEach(function (m, k) { maison(c, m[0], 900 + Math.sin(m[0] / 180 + 1) * 18, 110 + (k % 3) * 20, m[1], r); });
    eglise(c, 1360, 905);
    // Sol enneigé au premier plan
    var sol = c.createLinearGradient(0, 940, 0, 1100);
    sol.addColorStop(0, '#eef4ff'); sol.addColorStop(1, '#c8d6f2');
    c.fillStyle = sol;
    c.beginPath(); c.moveTo(-600, 1200);
    for (X = -600; X <= 2600; X += 40) c.lineTo(X, 960 + Math.sin(X / 300) * 14);
    c.lineTo(2600, 1200); c.closePath(); c.fill();
    // Grands sapins sur les côtés
    sapinSilhouette(c, -40, 1010, 420, '#123a2c');
    sapinSilhouette(c, 110, 1030, 300, '#174a37');
    sapinSilhouette(c, 1960, 1010, 420, '#123a2c');
    sapinSilhouette(c, 1810, 1030, 300, '#174a37');
  }
  function sapinSilhouette(c, x, y, h, couleur) {
    c.fillStyle = couleur;
    for (var i = 0; i < 4; i++) {
      var w = h * (0.55 - i * 0.1), yy = y - h * i * 0.22;
      c.beginPath(); c.moveTo(x - w / 2, yy); c.lineTo(x, yy - h * 0.42); c.lineTo(x + w / 2, yy); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (i = 0; i < 4; i++) {
      var w2 = h * (0.55 - i * 0.1), y2 = y - h * i * 0.22;
      c.beginPath(); c.moveTo(x - w2 * 0.12, y2 - h * 0.37); c.lineTo(x, y2 - h * 0.42); c.lineTo(x + w2 * 0.12, y2 - h * 0.37); c.closePath(); c.fill();
    }
  }
  function maison(c, x, y, w, type, r) {
    var h = w * 0.7;
    c.fillStyle = ['#7a3e3e', '#5b4a7a', '#3e5f7a'][type];
    c.fillRect(x - w / 2, y - h, w, h);
    c.fillStyle = '#3a2430';
    c.beginPath(); c.moveTo(x - w / 2 - 12, y - h); c.lineTo(x, y - h - w * 0.45); c.lineTo(x + w / 2 + 12, y - h); c.closePath(); c.fill();
    c.fillStyle = '#f4f8ff';
    c.beginPath(); c.moveTo(x - w / 2 - 14, y - h + 4); c.lineTo(x, y - h - w * 0.45 - 4); c.lineTo(x + w / 2 + 14, y - h + 4); c.lineTo(x + w / 2, y - h + 10); c.lineTo(x, y - h - w * 0.36); c.lineTo(x - w / 2, y - h + 10); c.closePath(); c.fill();
    c.fillStyle = '#ffcf6b';
    c.fillRect(x - w * 0.32, y - h * 0.65, w * 0.2, h * 0.28);
    c.fillRect(x + w * 0.12, y - h * 0.65, w * 0.2, h * 0.28);
    c.fillStyle = 'rgba(255,207,107,.25)';
    c.fillRect(x - w * 0.36, y - h * 0.69, w * 0.28, h * 0.36);
    c.fillRect(x + w * 0.08, y - h * 0.69, w * 0.28, h * 0.36);
    c.fillStyle = '#2b1a1a'; c.fillRect(x - w * 0.08, y - h * 0.35, w * 0.16, h * 0.35);
  }
  function eglise(c, x, y) {
    c.fillStyle = '#5d4b6e'; c.fillRect(x - 60, y - 110, 120, 110);
    c.fillRect(x - 22, y - 200, 44, 100);
    c.fillStyle = '#3a2430'; c.beginPath(); c.moveTo(x - 30, y - 200); c.lineTo(x, y - 280); c.lineTo(x + 30, y - 200); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x - 72, y - 110); c.lineTo(x, y - 160); c.lineTo(x + 72, y - 110); c.closePath(); c.fill();
    c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(x - 74, y - 108); c.lineTo(x, y - 162); c.lineTo(x + 74, y - 108); c.lineTo(x + 60, y - 104); c.lineTo(x, y - 148); c.lineTo(x - 60, y - 104); c.closePath(); c.fill();
    c.fillStyle = '#ffcf6b'; c.beginPath(); c.arc(x, y - 170, 10, 0, 7); c.fill();
    c.fillRect(x - 12, y - 70, 24, 40);
    c.fillStyle = '#ffd'; c.fillRect(x - 2, y - 300, 4, 22); c.fillRect(x - 9, y - 293, 18, 4);
  }

  // Neige qui tombe (en coordonnées virtuelles).
  var flocons = [];
  (function () { var r = graine(3); for (var i = 0; i < 140; i++) flocons.push({ x: r() * 2400 - 240, y: r() * 1200 - 60, v: 30 + r() * 60, t: 1.5 + r() * 3.5, p: r() * 6 }); })();

  D.fond = function (c, W, H, t, dt, o) {
    o = o || {};
    var cle = W + 'x' + H;
    if (!cache || cacheCle !== cle) {
      cache = document.createElement('canvas'); cache.width = W; cache.height = H; cacheCle = cle;
      var cc = cache.getContext('2d');
      cc.setTransform(D.s, 0, 0, D.s, D.ox, D.oy);
      dessinerFondFixe(cc);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(cache, 0, 0);
    D.virtuel(c);
    // Étoiles qui scintillent
    for (var i = 0; i < 12; i++) {
      var a = 0.5 + 0.5 * Math.sin(t * (1.3 + i * 0.37) + i);
      var x = (i * 173) % 1900 + 20, y = 40 + (i * 97) % 380;
      c.fillStyle = 'rgba(255,255,230,' + (a * 0.9) + ')';
      c.fillRect(x - 1, y - 6 * a, 2, 12 * a); c.fillRect(x - 6 * a, y - 1, 12 * a, 2);
    }
    if (o.neige !== false) D.neige(c, dt, o.neigeForte);
    if (o.voile) { var v = D.visible(); c.fillStyle = 'rgba(5,10,35,' + o.voile + ')'; c.fillRect(v.x, v.y, v.w, v.h); }
  };
  D.neige = function (c, dt, forte) {
    c.fillStyle = 'rgba(255,255,255,.85)';
    var n = forte ? flocons.length : 90;
    for (var i = 0; i < n; i++) {
      var f = flocons[i];
      f.y += f.v * dt; f.p += dt;
      if (f.y > 1110) { f.y = -20; f.x = Math.random() * 2400 - 240; }
      var x = f.x + Math.sin(f.p) * 18;
      c.beginPath(); c.arc(x, f.y, f.t, 0, 6.3); c.fill();
    }
  };

  // Guirlande lumineuse en haut de l'écran.
  var COULEURS_GUIRLANDE = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#ff9f1c'];
  D.guirlande = function (c, t, y) {
    var v = D.visible(); y = y || 0;
    c.strokeStyle = '#173b2a'; c.lineWidth = 5;
    c.beginPath();
    var pas = 240, x0 = Math.floor(v.x / pas) * pas;
    for (var x = x0; x < v.x + v.w + pas; x += pas) {
      c.moveTo(x, y + 8); c.quadraticCurveTo(x + pas / 2, y + 70, x + pas, y + 8);
    }
    c.stroke();
    var k = 0;
    for (x = x0; x < v.x + v.w + pas; x += pas) {
      for (var j = 1; j < 6; j++, k++) {
        var p = j / 6, bx = x + pas * p, by = y + 8 + (1 - Math.pow(2 * p - 1, 2)) * 31 + 6;
        // x peut être négatif quand l'écran est plus large que 16:9 : modulo toujours positif.
        var nc = COULEURS_GUIRLANDE.length, col = COULEURS_GUIRLANDE[(((k + Math.floor(x / pas)) % nc) + nc) % nc];
        var on = Math.sin(t * 3 + k * 1.7) > -0.3;
        if (on) { c.fillStyle = D.alpha(col, 0.25); c.beginPath(); c.arc(bx, by + 10, 18, 0, 7); c.fill(); }
        c.fillStyle = on ? col : D.assombrir(col, 0.55);
        c.beginPath(); c.ellipse(bx, by + 10, 8, 12, 0, 0, 7); c.fill();
        c.fillStyle = '#444'; c.fillRect(bx - 5, by - 4, 10, 6);
      }
    }
  };

  // ---------- Personnages et objets ----------
  // Photos des joueurs, par couleur de place (mises à jour à chaque image par le moteur).
  D.photos = {};
  // Bonnet pointu de lutin (vert, bord blanc, grelot) posé sur une tête ronde de rayon r.
  D.bonnetLutin = function (c, x, y, r) {
    c.save();
    c.fillStyle = '#1f8a4c';
    c.beginPath(); c.moveTo(x - r * 0.9, y - r * 0.55); c.quadraticCurveTo(x - r * 0.1, y - r * 2.1, x + r * 1.15, y - r * 1.55);
    c.quadraticCurveTo(x + r * 0.5, y - r * 1.2, x + r * 0.9, y - r * 0.55); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.8); c.quadraticCurveTo(x - r * 0.05, y - r * 1.7, x + r * 0.9, y - r * 1.5); c.lineTo(x + r * 0.4, y - r * 1.25); c.closePath(); c.fill();
    c.fillStyle = '#fff'; D.rr(c, x - r * 0.98, y - r * 0.78, r * 1.96, r * 0.36, r * 0.18); c.fill();
    c.fillStyle = D.OR; c.beginPath(); c.arc(x + r * 1.15, y - r * 1.55, r * 0.2, 0, 7); c.fill();
    c.restore();
  };
  // Grimace dessinée (lutins-robots, ou joueur sans photo) : renvoie un canvas carré.
  D.grimace = function (graine, couleur) {
    var n = graine * 9301 + 49297, hasard = function () { n = (n * 9301 + 49297) % 233280; return n / 233280; };
    var T = 256, cv = document.createElement('canvas'); cv.width = T; cv.height = T;
    var c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, T); g.addColorStop(0, D.eclaircir(couleur || '#4cc9f0', 0.3)); g.addColorStop(1, couleur || '#4cc9f0');
    c.fillStyle = g; c.fillRect(0, 0, T, T);
    var peaux = ['#f6d1b5', '#eab68f', '#c98d63', '#8d5a3b', '#f3c6a5'], peau = peaux[Math.floor(hasard() * peaux.length)];
    // oreilles pointues
    c.fillStyle = peau;
    [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(128 + k * 70, 120); c.lineTo(128 + k * 122, 70 + hasard() * 20); c.lineTo(128 + k * 78, 165); c.closePath(); c.fill(); });
    // visage
    c.beginPath(); c.ellipse(128, 140, 84, 98, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(230,80,90,.35)'; c.beginPath(); c.arc(78, 170, 18, 0, 7); c.arc(178, 170, 18, 0, 7); c.fill();
    var type = Math.floor(hasard() * 4);
    // yeux
    var louche = hasard() < 0.5, tailles = [16 + hasard() * 10, 16 + hasard() * 10];
    [-1, 1].forEach(function (k, i) {
      var ex = 128 + k * 34, ey = 112 + (type === 2 && k > 0 ? -8 : 0);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, tailles[i], 0, 7); c.fill();
      c.strokeStyle = '#1b1b2f'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#1b1b2f'; c.beginPath(); c.arc(ex + (louche ? -k * tailles[i] * 0.45 : (hasard() - 0.5) * 10), ey + (hasard() - 0.3) * 8, tailles[i] * 0.42, 0, 7); c.fill();
      // sourcils
      c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
      var inc = (hasard() - 0.5) * 0.8 + (type === 1 ? k * 0.5 : 0);
      c.moveTo(ex - 20, ey - tailles[i] - 10 - inc * 12); c.lineTo(ex + 20, ey - tailles[i] - 10 + inc * 12); c.stroke();
    });
    // nez
    c.fillStyle = D.assombrir(peau, 0.12); c.beginPath(); c.ellipse(128, 148, 14 + hasard() * 10, 12 + hasard() * 8, 0, 0, 7); c.fill();
    // bouche
    c.fillStyle = '#5a1020';
    if (type === 0 || type === 2) {
      c.beginPath(); c.ellipse(128 + (hasard() - 0.5) * 20, 196, 36, 18 + hasard() * 10, (hasard() - 0.5) * 0.4, 0, 7); c.fill();
      c.fillStyle = '#ff6b8b'; c.beginPath(); c.ellipse(128 + (hasard() - 0.5) * 14, 214, 18, 22, 0, 0, Math.PI); c.fill();
    } else if (type === 1) {
      c.beginPath(); c.ellipse(128, 198, 18, 24, 0, 0, 7); c.fill();
    } else {
      c.strokeStyle = '#5a1020'; c.lineWidth = 8; c.beginPath(); c.moveTo(88, 196);
      for (var k = 1; k <= 6; k++) c.lineTo(88 + k * 14, 196 + (k % 2 ? -10 : 10)); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(110, 184, 12, 10); c.fillRect(134, 184, 12, 10);
    }
    return cv;
  };

  D.pion = function (c, x, y, r, couleur, lettre, o) {
    o = o || {};
    if (o.halo) { c.fillStyle = D.alpha(couleur, 0.3); c.beginPath(); c.arc(x, y, r * 1.35, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,20,.35)'; c.beginPath(); c.arc(x + r * 0.08, y + r * 0.12, r, 0, 7); c.fill();
    var g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, D.eclaircir(couleur, 0.35)); g.addColorStop(1, couleur);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    // Photo de grimace (Concours de grimaces) : remplace la lettre, avec un bonnet de lutin.
    var photo = o.photo !== undefined ? o.photo : D.photos[couleur];
    if (photo && (photo.complete === undefined || photo.complete)) {
      c.save(); c.beginPath(); c.arc(x, y, r * 0.94, 0, 7); c.clip();
      c.drawImage(photo, x - r, y - r, r * 2, r * 2); c.restore();
      lettre = null;
      if (!o.bonnet && !o.sansBonnet) D.bonnetLutin(c, x, y, r);
    }
    c.lineWidth = Math.max(2, r * 0.1); c.strokeStyle = o.bord || '#fff'; c.stroke();
    if (o.robot) {
      // Antenne de lutin-robot
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, r * 0.08);
      c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y - r * 1.35); c.stroke();
      c.fillStyle = D.OR; c.beginPath(); c.arc(x, y - r * 1.4, r * 0.14, 0, 7); c.fill();
    }
    if (o.bonnet) {
      c.fillStyle = D.ROUGE;
      c.beginPath(); c.moveTo(x - r * 0.75, y - r * 0.6); c.quadraticCurveTo(x + r * 0.2, y - r * 1.9, x + r * 0.95, y - r * 1.15); c.lineTo(x + r * 0.7, y - r * 0.55); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.95, y - r * 1.15, r * 0.18, 0, 7); c.fill();
      D.rr(c, x - r * 0.85, y - r * 0.78, r * 1.7, r * 0.32, r * 0.16); c.fill();
    }
    if (lettre) D.texte(c, lettre, x, y + r * 0.06, r * 1.05, '#fff', { poids: 700, contour: Math.max(3, r * 0.12) });
  };

  // Sapin décoré (x = centre, y = pied).
  D.sapin = function (c, x, y, h, t, o) {
    o = o || {};
    var r = graine(11);
    c.fillStyle = '#6b3f1f'; c.fillRect(x - h * 0.05, y - h * 0.1, h * 0.1, h * 0.1);
    var etages = 5;
    for (var i = 0; i < etages; i++) {
      var p = i / etages, w = h * (0.78 - p * 0.55), yb = y - h * 0.08 - h * p * 0.72, yh = yb - h * 0.3;
      var g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, '#0f5132'); g.addColorStop(0.5, '#1f8a5b'); g.addColorStop(1, '#0d4429');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x - w / 2, yb); c.quadraticCurveTo(x - w * 0.15, yb - h * 0.08, x, yh); c.quadraticCurveTo(x + w * 0.15, yb - h * 0.08, x + w / 2, yb);
      c.quadraticCurveTo(x, yb + h * 0.05, x - w / 2, yb); c.closePath(); c.fill();
      // neige sur les branches
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.beginPath(); c.moveTo(x - w / 2, yb); c.quadraticCurveTo(x, yb + h * 0.05, x + w / 2, yb); c.quadraticCurveTo(x, yb + h * 0.015, x - w / 2, yb); c.fill();
    }
    // Boules
    var couleurs = ['#e63946', '#ffd166', '#4cc9f0', '#f72585', '#ffffff'];
    for (i = 0; i < 16; i++) {
      var pp = r(), yy = y - h * 0.12 - pp * h * 0.68, ww = h * (0.7 - pp * 0.55) * 0.42;
      var xx = x + (r() * 2 - 1) * ww, rb = h * 0.022;
      c.fillStyle = couleurs[i % couleurs.length];
      c.beginPath(); c.arc(xx, yy, rb, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(xx - rb * 0.35, yy - rb * 0.35, rb * 0.3, 0, 7); c.fill();
    }
    // Guirlande lumineuse
    if (o.lumieres !== false) {
      for (i = 0; i < 26; i++) {
        var q = i / 26, ly = y - h * 0.1 - q * h * 0.7, lw = h * (0.72 - q * 0.55) * 0.45;
        var lx = x + Math.sin(q * 19) * lw;
        var on = Math.sin(t * 4 + i * 2.1) > 0;
        var col = COULEURS_GUIRLANDE[i % COULEURS_GUIRLANDE.length];
        if (on) { c.fillStyle = D.alpha(col, 0.35); c.beginPath(); c.arc(lx, ly, h * 0.022, 0, 7); c.fill(); }
        c.fillStyle = on ? '#fff' : D.assombrir(col, 0.4);
        c.beginPath(); c.arc(lx, ly, h * 0.008, 0, 7); c.fill();
      }
    }
    // Étoile
    var ey = y - h * 0.92;
    c.fillStyle = 'rgba(255,220,100,' + (0.25 + 0.15 * Math.sin(t * 2)) + ')';
    c.beginPath(); c.arc(x, ey, h * 0.09, 0, 7); c.fill();
    D.etoile(c, x, ey, h * 0.055, D.OR);
  };
  D.etoile = function (c, x, y, r, couleur, rot) {
    c.fillStyle = couleur || D.OR;
    c.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
  };

  // Paquet cadeau (x, y = centre bas). ouvert : 0 → 1 (le couvercle s'envole).
  D.cadeau = function (c, x, y, w, h, couleur, ruban, ouvert, etiquette) {
    ouvert = ouvert || 0;
    c.fillStyle = 'rgba(0,0,20,.25)'; c.beginPath(); c.ellipse(x, y, w * 0.6, w * 0.12, 0, 0, 7); c.fill();
    var g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, D.eclaircir(couleur, 0.15)); g.addColorStop(1, D.assombrir(couleur, 0.2));
    c.fillStyle = g; c.fillRect(x - w / 2, y - h, w, h);
    c.fillStyle = ruban; c.fillRect(x - w * 0.08, y - h, w * 0.16, h);
    // couvercle (disparu une fois le paquet ouvert)
    var cy = y - h - ouvert * h * 1.4, rot = ouvert * 0.6;
    c.save(); c.globalAlpha = Math.max(0, 1 - ouvert * ouvert); c.translate(x, cy); c.rotate(rot);
    c.fillStyle = D.assombrir(couleur, 0.05); c.fillRect(-w * 0.56, -h * 0.2, w * 1.12, h * 0.22);
    c.fillStyle = ruban; c.fillRect(-w * 0.08, -h * 0.2, w * 0.16, h * 0.22);
    // nœud
    c.beginPath(); c.ellipse(-w * 0.16, -h * 0.28, w * 0.16, h * 0.1, -0.4, 0, 7); c.fill();
    c.beginPath(); c.ellipse(w * 0.16, -h * 0.28, w * 0.16, h * 0.1, 0.4, 0, 7); c.fill();
    c.restore(); c.globalAlpha = 1;
    if (etiquette) {
      c.fillStyle = D.CREME; D.rr(c, x - w * 0.22, y - h * 0.62, w * 0.44, h * 0.34, 8); c.fill();
      D.texte(c, etiquette, x, y - h * 0.45, h * 0.24, '#7a1020', { poids: 700, ombre: false });
    }
  };

  // Père Noël (x = centre, y = pieds). s = échelle (1 ≈ 360 px de haut).
  D.pereNoel = function (c, x, y, s, t, o) {
    o = o || {};
    c.save(); c.translate(x, y); c.scale(s, s);
    var rebond = Math.sin(t * 4) * 3;
    c.translate(0, rebond);
    // bottes
    c.fillStyle = '#1b1b1b';
    D.rr(c, -70, -40, 60, 40, 14); c.fill(); D.rr(c, 10, -40, 60, 40, 14); c.fill();
    // corps
    var g = c.createRadialGradient(-30, -170, 20, 0, -140, 140);
    g.addColorStop(0, '#ff4b5c'); g.addColorStop(1, '#b0101f');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -140, 110, 115, 0, 0, 7); c.fill();
    // bordure fourrure
    c.fillStyle = '#fff'; D.rr(c, -112, -48, 224, 26, 13); c.fill();
    c.fillRect(-14, -250, 28, 205);
    // ceinture
    c.fillStyle = '#222'; c.fillRect(-108, -130, 216, 30);
    c.fillStyle = D.OR; c.fillRect(-24, -136, 48, 42); c.fillStyle = '#222'; c.fillRect(-12, -124, 24, 18);
    // bras
    var salut = o.salut ? Math.sin(t * 6) * 0.35 : 0;
    c.fillStyle = '#c4122a';
    c.save(); c.translate(-95, -210); c.rotate(o.salut ? -2.3 + salut : 0.45);
    D.rr(c, -24, 0, 48, 120, 22); c.fill(); c.fillStyle = '#fff'; c.fillRect(-26, 100, 52, 20);
    c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 132, 22, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#c4122a';
    c.save(); c.translate(95, -210); c.rotate(-0.45);
    D.rr(c, -24, 0, 48, 120, 22); c.fill(); c.fillStyle = '#fff'; c.fillRect(-26, 100, 52, 20);
    c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(0, 132, 22, 0, 7); c.fill(); c.restore();
    // tête
    c.fillStyle = '#f6c7a8'; c.beginPath(); c.arc(0, -290, 62, 0, 7); c.fill();
    // barbe
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(-70, -300);
    c.quadraticCurveTo(-85, -200, -20, -175); c.quadraticCurveTo(0, -160, 20, -175); c.quadraticCurveTo(85, -200, 70, -300);
    c.quadraticCurveTo(0, -250, -70, -300); c.fill();
    [[-50, -235, 26], [50, -235, 26], [0, -205, 30], [-30, -195, 22], [30, -195, 22]].forEach(function (k) { c.beginPath(); c.arc(k[0], k[1], k[2], 0, 7); c.fill(); });
    // moustache + bouche
    c.beginPath(); c.ellipse(-24, -268, 28, 13, 0.25, 0, 7); c.fill(); c.beginPath(); c.ellipse(24, -268, 28, 13, -0.25, 0, 7); c.fill();
    if (o.parle) { c.fillStyle = '#7a1020'; c.beginPath(); c.ellipse(0, -252, 12, 6 + Math.abs(Math.sin(t * 12)) * 7, 0, 0, 7); c.fill(); }
    // nez, joues, yeux
    c.fillStyle = '#e8907a'; c.beginPath(); c.arc(0, -285, 13, 0, 7); c.fill();
    c.fillStyle = 'rgba(240,90,90,.45)'; c.beginPath(); c.arc(-36, -280, 12, 0, 7); c.fill(); c.beginPath(); c.arc(36, -280, 12, 0, 7); c.fill();
    var cligne = (t % 4) < 0.12;
    c.fillStyle = '#222';
    if (cligne) { c.fillRect(-30, -305, 16, 3); c.fillRect(14, -305, 16, 3); }
    else { c.beginPath(); c.arc(-22, -304, 6, 0, 7); c.fill(); c.beginPath(); c.arc(22, -304, 6, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.fillRect(-36, -322, 24, 5); c.fillRect(12, -322, 24, 5);
    // bonnet
    c.fillStyle = '#c4122a';
    c.beginPath(); c.moveTo(-62, -330); c.quadraticCurveTo(-10, -440, 80, -400); c.quadraticCurveTo(40, -380, 62, -330); c.closePath(); c.fill();
    c.fillStyle = '#fff'; D.rr(c, -72, -345, 144, 30, 15); c.fill();
    c.beginPath(); c.arc(84, -398, 20, 0, 7); c.fill();
    c.restore();
  };

  // Traîneau tiré par 4 rennes (x, y = centre du traîneau).
  D.traineau = function (c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (var i = 0; i < 4; i++) renne(c, 170 + i * 120, -10 + Math.sin(t * 6 + i) * 6, t + i * 0.4, i === 3);
    c.strokeStyle = '#d4a017'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(60, -40); c.lineTo(530, -30); c.stroke();
    D.pereNoel(c, -10, -20, 0.32, t, { salut: true });
    c.fillStyle = '#b0101f';
    c.beginPath(); c.moveTo(-110, -60); c.lineTo(80, -60); c.quadraticCurveTo(110, -60, 100, -20); c.lineTo(90, 10); c.lineTo(-100, 10); c.quadraticCurveTo(-130, -20, -110, -60); c.fill();
    c.fillStyle = D.OR; c.fillRect(-100, -36, 190, 6);
    c.strokeStyle = D.OR; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-120, 30); c.lineTo(100, 30); c.quadraticCurveTo(140, 30, 135, 0); c.stroke();
    c.beginPath(); c.moveTo(-80, 10); c.lineTo(-80, 30); c.moveTo(60, 10); c.lineTo(60, 30); c.stroke();
    // sac de cadeaux
    c.fillStyle = '#8a5a2b'; c.beginPath(); c.ellipse(-60, -80, 46, 36, 0, 0, 7); c.fill();
    c.fillStyle = '#e63946'; c.fillRect(-90, -120, 26, 24); c.fillStyle = '#4cc9f0'; c.fillRect(-58, -126, 22, 28);
    c.restore();
  };
  function renne(c, x, y, t, rudolph) {
    c.save(); c.translate(x, y);
    var p = Math.sin(t * 8) * 0.5;
    c.strokeStyle = '#6b4226'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-28, 10); c.lineTo(-34 - p * 12, 42); c.moveTo(-16, 10); c.lineTo(-12 + p * 12, 42);
    c.moveTo(22, 10); c.lineTo(18 - p * 12, 42); c.moveTo(32, 10); c.lineTo(36 + p * 12, 42); c.stroke();
    c.fillStyle = '#8b5a2b'; c.beginPath(); c.ellipse(0, 0, 44, 20, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(30, -6); c.lineTo(50, -40); c.lineTo(62, -36); c.lineTo(44, 4); c.fill();
    c.beginPath(); c.ellipse(60, -42, 18, 11, 0.3, 0, 7); c.fill();
    c.strokeStyle = '#d9b38c'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(54, -50); c.lineTo(48, -72); c.lineTo(40, -80); c.moveTo(48, -72); c.lineTo(56, -82); c.moveTo(62, -52); c.lineTo(66, -74); c.lineTo(76, -80); c.stroke();
    c.fillStyle = rudolph ? '#ff2a2a' : '#3a2416'; c.beginPath(); c.arc(77, -38, rudolph ? 7 : 5, 0, 7); c.fill();
    if (rudolph) { c.fillStyle = 'rgba(255,60,60,.35)'; c.beginPath(); c.arc(77, -38, 16, 0, 7); c.fill(); }
    c.restore();
  }

  // Pendule murale (heure décimale, ex. 21.0). Cadre en bois, chiffres romains dorés.
  var ROMAINS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  D.pendule = function (c, x, y, r, heure) {
    c.fillStyle = 'rgba(0,0,20,.35)'; c.beginPath(); c.arc(x + 8, y + 12, r * 1.12, 0, 7); c.fill();
    var g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r * 1.15);
    g.addColorStop(0, '#a0602f'); g.addColorStop(1, '#5a3014');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 1.12, 0, 7); c.fill();
    c.strokeStyle = D.OR; c.lineWidth = r * 0.04; c.beginPath(); c.arc(x, y, r * 1.02, 0, 7); c.stroke();
    var f = c.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
    f.addColorStop(0, '#fffaf0'); f.addColorStop(1, '#ecdcc0');
    c.fillStyle = f; c.beginPath(); c.arc(x, y, r * 0.96, 0, 7); c.fill();
    for (var i = 0; i < 60; i++) {
      var a = i / 60 * Math.PI * 2, l = i % 5 ? 0.05 : 0.1;
      c.strokeStyle = '#5a3014'; c.lineWidth = i % 5 ? r * 0.008 : r * 0.02;
      c.beginPath(); c.moveTo(x + Math.sin(a) * r * 0.9, y - Math.cos(a) * r * 0.9); c.lineTo(x + Math.sin(a) * r * (0.9 - l), y - Math.cos(a) * r * (0.9 - l)); c.stroke();
    }
    for (i = 0; i < 12; i++) {
      var b = i / 12 * Math.PI * 2;
      D.texte(c, ROMAINS[i], x + Math.sin(b) * r * 0.7, y - Math.cos(b) * r * 0.7, r * 0.14, '#5a3014', { poids: 700, ombre: false });
    }
    var h12 = ((heure % 12) + 12) % 12, min = (heure % 1 + 1) % 1;
    aiguille(c, x, y, h12 / 12 * Math.PI * 2, r * 0.5, r * 0.06, '#2b1606');
    aiguille(c, x, y, min * Math.PI * 2, r * 0.78, r * 0.035, '#2b1606');
    c.fillStyle = D.OR; c.beginPath(); c.arc(x, y, r * 0.07, 0, 7); c.fill();
    // houx
    feuilleHoux(c, x - r * 0.25, y - r * 1.12, r * 0.22, -0.5); feuilleHoux(c, x + r * 0.25, y - r * 1.12, r * 0.22, 0.5);
    c.fillStyle = '#d62839';
    [[-0.06, -1.08], [0.06, -1.08], [0, -1.17]].forEach(function (k) { c.beginPath(); c.arc(x + k[0] * r, y + k[1] * r, r * 0.06, 0, 7); c.fill(); });
  };
  function aiguille(c, x, y, a, l, w, couleur) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = couleur;
    c.beginPath(); c.moveTo(-w / 2, l * 0.15); c.lineTo(-w * 0.3, -l); c.lineTo(0, -l - w); c.lineTo(w * 0.3, -l); c.lineTo(w / 2, l * 0.15); c.closePath(); c.fill();
    c.restore();
  }
  function feuilleHoux(c, x, y, l, rot) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = '#1f7a4a';
    c.beginPath(); c.moveTo(-l, 0);
    c.quadraticCurveTo(-l * 0.7, -l * 0.5, -l * 0.4, -l * 0.2); c.quadraticCurveTo(-l * 0.2, -l * 0.55, 0, -l * 0.25);
    c.quadraticCurveTo(l * 0.2, -l * 0.55, l * 0.4, -l * 0.2); c.quadraticCurveTo(l * 0.7, -l * 0.5, l, 0);
    c.quadraticCurveTo(l * 0.7, l * 0.5, l * 0.4, l * 0.2); c.quadraticCurveTo(l * 0.2, l * 0.55, 0, l * 0.25);
    c.quadraticCurveTo(-l * 0.2, l * 0.55, -l * 0.4, l * 0.2); c.quadraticCurveTo(-l * 0.7, l * 0.5, -l, 0); c.fill();
    c.restore();
  }

  // Chronomètre circulaire.
  D.chrono = function (c, x, y, r, frac, texte, o) {
    o = o || {};
    frac = Math.max(0, Math.min(1, frac));
    var urgent = frac < 0.25;
    c.fillStyle = 'rgba(10,20,52,.9)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = r * 0.16; c.beginPath(); c.arc(x, y, r * 0.84, 0, 7); c.stroke();
    c.strokeStyle = urgent ? '#ff4d6d' : (o.couleur || D.OR);
    c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r * 0.84, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); c.stroke();
    c.lineCap = 'butt';
    D.texte(c, texte, x, y + 2, r * 0.75, urgent ? '#ff8fa3' : '#fff', { poids: 700 });
  };

  // Barre de progression horizontale.
  D.barre = function (c, x, y, w, h, frac, couleur) {
    D.rr(c, x, y, w, h, h / 2); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
    if (frac > 0) { D.rr(c, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); c.fillStyle = couleur || D.OR; c.fill(); }
  };

  // ---------- Confettis ----------
  D.Confettis = function () { this.l = []; };
  D.Confettis.prototype.lancer = function (n, x, y) {
    var cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#ffffff', '#ff9f1c'];
    for (var i = 0; i < n; i++) {
      this.l.push({ x: x !== undefined ? x : Math.random() * 1920, y: y !== undefined ? y : -20 - Math.random() * 300,
        vx: (Math.random() - 0.5) * (x !== undefined ? 900 : 120), vy: x !== undefined ? -400 - Math.random() * 600 : 60 + Math.random() * 120,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, w: 8 + Math.random() * 10, h: 5 + Math.random() * 6,
        c: cols[i % cols.length], vie: 6 + Math.random() * 3 });
    }
  };
  D.Confettis.prototype.dessiner = function (c, dt) {
    for (var i = this.l.length - 1; i >= 0; i--) {
      var p = this.l[i];
      p.vy += 300 * dt; p.vy = Math.min(p.vy, 260); p.vx *= 0.99;
      p.x += p.vx * dt + Math.sin(p.r) * 1.5; p.y += p.vy * dt; p.r += p.vr * dt; p.vie -= dt;
      if (p.vie <= 0 || p.y > 1150) { this.l.splice(i, 1); continue; }
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, Math.cos(p.r * 1.7));
      c.fillStyle = p.c; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
    }
  };

  // ---------- QR code ----------
  var qrCache = { url: '', m: null };
  D.qr = function (c, url, x, y, taille) {
    if (!url || typeof qrcode === 'undefined') return;
    if (qrCache.url !== url) {
      var q = qrcode(0, 'M'); q.addData(url); q.make();
      var n = q.getModuleCount(), m = [];
      for (var r = 0; r < n; r++) { m[r] = []; for (var k = 0; k < n; k++) m[r][k] = q.isDark(r, k); }
      qrCache = { url: url, m: m };
    }
    var mm = qrCache.m, nn = mm.length, marge = taille * 0.06, cell = (taille - 2 * marge) / nn;
    c.fillStyle = '#fff'; D.rr(c, x, y, taille, taille, taille * 0.06); c.fill();
    c.fillStyle = '#0b1640';
    for (var i = 0; i < nn; i++) for (var j = 0; j < nn; j++) if (mm[i][j]) c.fillRect(x + marge + j * cell, y + marge + i * cell, cell + 0.6, cell + 0.6);
  };

  // Boule de Noël (sert au jeu « Trouve l'intrus »). v = variante {c1, c2, motif, chapeau, raies}
  D.boule = function (c, x, y, r, v) {
    c.strokeStyle = '#b9a36a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, y - r - 30); c.lineTo(x, y - r - 8); c.stroke();
    c.fillStyle = v.chapeau || D.OR; c.fillRect(x - r * 0.25, y - r - 10, r * 0.5, 12);
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, D.eclaircir(v.c1, 0.4)); g.addColorStop(1, v.c1);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
    c.fillStyle = v.c2;
    if (v.motif === 'raies') { for (var i = 0; i < v.raies; i++) c.fillRect(x - r, y - r * 0.5 + i * r * 0.42, r * 2, r * 0.16); }
    else if (v.motif === 'pois') { for (i = 0; i < v.raies; i++) { var a = i / v.raies * 6.28; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.15, 0, 7); c.fill(); } }
    else if (v.motif === 'etoile') { D.etoile(c, x, y, r * 0.55, v.c2, v.rot || 0); }
    else if (v.motif === 'zigzag') {
      c.strokeStyle = v.c2; c.lineWidth = r * 0.14; c.beginPath();
      for (i = 0; i <= 8; i++) c.lineTo(x - r + i * r / 4, y + (i % 2 ? -1 : 1) * r * 0.22 * (v.raies || 1));
      c.stroke();
    }
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.18, r * 0.1, -0.7, 0, 7); c.fill();
  };

  // Mouton vu de profil (compte les moutons).
  D.mouton = function (c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    var p = Math.sin(t * 14) * 6;
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-22, 20); c.lineTo(-22 - p, 46); c.moveTo(-6, 20); c.lineTo(-6 + p, 46); c.moveTo(16, 20); c.lineTo(16 - p, 46); c.moveTo(28, 20); c.lineTo(28 + p, 46); c.stroke();
    c.fillStyle = '#fff';
    [[-24, 0, 24], [0, -10, 26], [24, 0, 24], [-10, 14, 20], [14, 14, 20], [0, 4, 24]].forEach(function (k) { c.beginPath(); c.arc(k[0], k[1], k[2], 0, 7); c.fill(); });
    c.strokeStyle = 'rgba(0,0,0,.1)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 40, 0.3, 2.8); c.stroke();
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.ellipse(48, -8, 16, 20, 0.3, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(54, -12, 4, 0, 7); c.fill();
    c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(55, -12, 2, 0, 7); c.fill();
    c.restore();
  };

  // Ballon de baudruche (taille 0 → 1), avec ficelle.
  D.ballon = function (c, x, y, taille, couleur, eclate) {
    if (eclate) {
      c.fillStyle = couleur;
      for (var i = 0; i < 9; i++) { var a = i / 9 * 6.28; c.save(); c.translate(x + Math.cos(a) * 60, y - 140 + Math.sin(a) * 60); c.rotate(a); c.fillRect(-14, -6, 28, 12); c.restore(); }
      return;
    }
    var r = 40 + taille * 170;
    c.strokeStyle = '#ddd'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 20, y - 30, x, y - 60); c.stroke();
    var cy = y - 60 - r * 1.1;
    var g = c.createRadialGradient(x - r * 0.35, cy - r * 0.4, r * 0.1, x, cy, r * 1.15);
    g.addColorStop(0, D.eclaircir(couleur, 0.45)); g.addColorStop(1, couleur);
    c.fillStyle = g; c.beginPath(); c.ellipse(x, cy, r, r * 1.12, 0, 0, 7); c.fill();
    c.fillStyle = couleur; c.beginPath(); c.moveTo(x - 10, y - 58); c.lineTo(x + 10, y - 58); c.lineTo(x, y - 60 - r * 0.02 + 6); c.fill();
    c.beginPath(); c.moveTo(x - 12, y - 56); c.lineTo(x, y - 62 - 4); c.lineTo(x + 12, y - 56); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(x - r * 0.4, cy - r * 0.45, r * 0.18, r * 0.28, -0.5, 0, 7); c.fill();
  };

  return D;
})();
