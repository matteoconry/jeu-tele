/*
 * Le Bon Prix : devinez le prix de vrais objets, jusqu'à 60 téléphones.
 *
 * - Le téléphone qui lance le jeu est l'animateur : il choisit 5, 10 ou 15 objets et peut révéler / passer.
 * - Pour chaque objet, chacun tape son prix sur son téléphone (30 secondes). Le plus proche gagne, au-dessus ou en dessous.
 * - Points par objet : 1er 10, 2e 7, 3e 5, 4e et 5e 3, 6e à 10e 1. Prix à 2 % près : +5 « Pile-poil ».
 * - On peut rejoindre en cours de partie (on joue dès l'objet suivant). Bouton OK de la télécommande = avancer.
 * - Les objets déjà vus (ici ou au Réveillon Fou) passent après les nouveaux, d'une partie à l'autre.
 *
 * Objets : jeux/bonprix/objets.js. Messages téléphone → télé : {t:'choix', id:'ok', texte} (prix),
 *   animateur : {t:'choix', id:'n5'|'n10'|'n15'|'reveler'|'suivant'|'rejouer'|'menu'}.
 * Hooks de test : window.BONPRIX_DUREE (secondes pour répondre), window.BONPRIX_VITESSE (accélère les pauses), BonPrix.etat().
 */
var BonPrix = (function () {
  'use strict';
  var MAX_JOUEURS = 60;
  var CLE_VUS = 'bonprix.vus';
  var POINTS = [10, 7, 5, 3, 3, 1, 1, 1, 1, 1], BONUS = 5, PRES = 0.02;
  var POLICE = 'Fredoka, "Trebuchet MS", sans-serif';
  var NUIT = '#0f1b3d', OR = '#ffd166', CREME = '#fff8e7', VERT = '#80ed99', ROSE = '#ff6b8b', BLEU = '#4cc9f0';
  var FOND_TEL = 'linear-gradient(180deg,#1b2a5c,#0b1230)';

  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function melanger(t) {
    t = t.slice();
    for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; }
    return t;
  }

  // 1599 → « 1 599 € », 24.99 → « 24,99 € »
  function euros(v) {
    v = Math.round(v * 100) / 100;
    var ent = Math.floor(v), cts = Math.round((v - ent) * 100);
    var s = String(ent).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    if (cts) s += ',' + (cts < 10 ? '0' : '') + cts;
    return s + ' €';
  }
  // « 1 599,50 € », « 1599.5 », « 1.599 » (milliers), « 25€ » → nombre, ou NaN.
  function lirePrix(txt) {
    var s = String(txt || '').replace(/[\s\u00a0\u202f€]/g, '').replace(/eur(os?)?$/i, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function ecartTxt(v, vrai) {
    var p = Math.round(Math.abs(v - vrai) / vrai * 100);
    if (Math.abs(v - vrai) < 0.005) return 'le prix exact';
    if (p === 0) return 'à moins de 1 % près';
    return (v > vrai ? 'trop cher' : 'pas assez cher') + ' de ' + p + ' %';
  }
  function pts(n) { return n + (n > 1 ? ' points' : ' point'); }
  function rangTxt(r) { return r === 1 ? '1er' : r + 'e'; }

  function creer(api) {
    var V = Math.max(0.05, +window.BONPRIX_VITESSE || 1);
    var DUREE = +window.BONPRIX_DUREE || 30;
    var S = {
      etape: 'accueil',      // accueil | q (on répond) | r (révélation) | c (classement) | fin
      objets: [], i: -1, prix: {}, tFin: 0, tEtape: 0, classe: [], general: [], nb: 10
    };
    var joueurs = {};        // idTel → {idTel, nom, couleur, score, avant (rang au classement précédent)}
    var animIdTel = null;
    var lanceur = api.lanceur && api.lanceur();
    if (lanceur) animIdTel = lanceur.idTel;
    var ancienMax = api.params().maxJoueurs;
    if (ancienMax < MAX_JOUEURS) api.reglerParam('maxJoueurs', MAX_JOUEURS);
    var temps = 0, minuteurs = [];

    function apres(s, f) { var id = setTimeout(f, s * 1000 / V); minuteurs.push(id); return id; }
    function connectes() { return api.joueurs(); }
    function animateur() {
      var tous = connectes();
      for (var i = 0; i < tous.length; i++) if (tous[i].idTel === animIdTel) return tous[i];
      return tous[0] || null;
    }
    function estAnim(j) { var a = animateur(); return !!(a && a.idTel === j.idTel); }
    function fiche(j) {
      var f = joueurs[j.idTel];
      if (!f) f = joueurs[j.idTel] = { idTel: j.idTel, score: 0, avant: 0 };
      f.nom = j.nom; f.couleur = j.couleur;
      return f;
    }
    function objet() { return S.objets[S.i]; }

    // ---------- Choix des objets : jamais deux du même groupe, les jamais vus d'abord ----------
    function choisirObjets(n) {
      var tous = window.BONPRIX_OBJETS || [], vus = {};
      (lire(CLE_VUS) || []).forEach(function (x) { vus[x] = 1; });
      (lire('reveillon.vues.justeprix') || []).forEach(function (x) { if (!vus[x]) vus[x] = 1; });
      var neufs = melanger(tous.filter(function (o) { return !vus[o.nom]; }));
      var anciens = melanger(tous.filter(function (o) { return vus[o.nom]; }));
      var res = [], groupes = {};
      neufs.concat(anciens).forEach(function (o) {
        if (res.length < n && (!o.groupe || !groupes[o.groupe])) { res.push(o); if (o.groupe) groupes[o.groupe] = 1; }
      });
      return melanger(res);
    }
    function marquerVus() {
      var vus = lire(CLE_VUS) || [], tous = window.BONPRIX_OBJETS || [];
      S.objets.slice(0, S.i + 1).forEach(function (o) { if (vus.indexOf(o.nom) === -1) vus.push(o.nom); });
      if (vus.length >= tous.length) vus = []; // tout a été vu : on repart à zéro
      ecrire(CLE_VUS, vus);
    }

    // ---------- Téléphones ----------
    function ui(j) {
      var o = objet(), f = fiche(j), anim = estAnim(j), a = animateur();
      var base = { cle: 'bonprix-' + S.etape + '-' + S.i, fond: FOND_TEL };
      if (S.etape === 'accueil') {
        if (anim) return Object.assign(base, { emoji: '💶', titre: 'Le Bon Prix', texte: 'Tu es l\'animateur. Quand tout le monde est là, choisis la durée de la partie :',
          boutons: [{ id: 'n5', label: '⚡ 5 objets', sous: 'environ 5 minutes' }, { id: 'n10', label: '🛍️ 10 objets', sous: 'environ 10 minutes' }, { id: 'n15', label: '🏆 15 objets', sous: 'environ 15 minutes' }] });
        return Object.assign(base, { emoji: '💶', titre: 'Le Bon Prix', texte: 'Tu es bien connecté ! ' + (a ? a.nom : 'L\'animateur') + ' va lancer la partie. Regarde la télé.' });
      }
      if (S.etape === 'q') {
        var dit = S.prix[j.idTel];
        if (dit === undefined) return Object.assign(base, { emoji: o.emoji, titre: o.nom, texte: o.detail + '. Combien ça coûte ?',
          saisie: { nombre: true, indice: 'Ton prix en euros', bouton: '✅ Valider mon prix', max: 12 } });
        var b = Object.assign(base, { cle: base.cle + '-ok', emoji: '🔒', titre: 'Tu as dit ' + euros(dit), texte: 'C\'est noté ! On attend les autres…' });
        if (anim) b.boutons = [{ id: 'reveler', label: '⏩ Révéler le prix maintenant', couleur: OR, encre: NUIT }];
        return b;
      }
      if (S.etape === 'r' || S.etape === 'c') {
        var x = null;
        S.classe.forEach(function (y) { if (y.idTel === j.idTel) x = y; });
        var g = rangGeneral(j.idTel);
        var t = x ? 'Tu avais dit ' + euros(x.v) + ' : ' + ecartTxt(x.v, o.prix) + '. ' + rangTxt(x.rang) + ' sur ' + S.classe.length + (x.pts ? ' · +' + pts(x.pts) : '') + (x.bonus ? ' (dont +' + BONUS + ' Pile-poil)' : '')
          : 'Tu n\'as pas répondu à celui-là.';
        t += '. Total : ' + pts(f.score) + (g ? ' · ' + rangTxt(g) + ' au classement' : '');
        var r = Object.assign(base, { emoji: x && x.rang === 1 ? '🥇' : x && x.pts ? '🎉' : '🧾', titre: 'Le vrai prix : ' + euros(o.prix), texte: t, vibrer: x && x.pts ? [80, 60, 80] : 0 });
        if (anim) r.boutons = [{ id: 'suivant', label: S.i + 1 < S.objets.length ? '⏭️ Objet suivant' : '🏁 Résultats', couleur: OR, encre: NUIT }];
        return r;
      }
      if (S.etape === 'fin') {
        var gg = rangGeneral(j.idTel);
        var fi = Object.assign(base, { emoji: gg === 1 ? '🏆' : gg && gg <= 3 ? '🥈' : '🛍️', titre: gg ? 'Tu finis ' + rangTxt(gg) + ' sur ' + S.general.length : 'Partie terminée',
          texte: pts(f.score) + '. Merci d\'avoir joué !' + (anim ? '' : ' ' + (a ? a.nom : 'L\'animateur') + ' peut relancer une partie.') });
        if (anim) fi.boutons = [{ id: 'rejouer', label: '🔁 Nouvelle partie' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }];
        return fi;
      }
      return base;
    }
    function envoyerA(j) { api.envoyer(j, { t: 'ui', ui: ui(j) }); }
    function envoyerTous() { connectes().forEach(envoyerA); }

    // ---------- Déroulé ----------
    function son(notes, pas) { notes.forEach(function (f, k) { setTimeout(function () { api.son(f, 0.12); }, k * (pas || 120)); }); }

    function commencer(n) {
      if (S.etape !== 'accueil' && S.etape !== 'fin') return;
      S.nb = n; S.objets = choisirObjets(n); S.i = -1;
      for (var k in joueurs) { joueurs[k].score = 0; joueurs[k].avant = 0; }
      connectes().forEach(fiche);
      S.general = [];
      son([523, 659, 784, 1047]);
      suivant();
    }
    function suivant() {
      minuteurs.forEach(clearTimeout); minuteurs = [];
      S.i++;
      if (S.i >= S.objets.length) { finir(); return; }
      S.etape = 'q'; S.prix = {}; S.classe = []; S.tFin = temps + DUREE; S.tEtape = temps;
      var ii = S.i;
      apres(DUREE * V, function () { if (S.i === ii && S.etape === 'q') reveler(); }); // le chrono ne dépend pas de la vitesse de test
      son([660, 880]);
      envoyerTous();
    }
    function proposer(j, v) {
      if (S.etape !== 'q' || S.prix[j.idTel] !== undefined || !(v >= 0) || !isFinite(v)) return;
      fiche(j);
      S.prix[j.idTel] = Math.min(9999999, Math.round(v * 100) / 100);
      api.son(700 + Math.random() * 200, 0.05);
      envoyerA(j);
      var tous = connectes(), ok = true;
      tous.forEach(function (x) { if (S.prix[x.idTel] === undefined) ok = false; });
      if (ok && tous.length) apres(0.8, reveler);
    }
    function reveler() {
      if (S.etape !== 'q') return;
      minuteurs.forEach(clearTimeout); minuteurs = [];
      var o = objet();
      S.etape = 'r'; S.tEtape = temps;
      S.classe = Object.keys(S.prix).map(function (id) {
        return { idTel: id, v: S.prix[id], ecart: Math.abs(S.prix[id] - o.prix), nom: joueurs[id].nom, couleur: joueurs[id].couleur };
      }).sort(function (a, b) { return a.ecart - b.ecart; });
      var rang = 0, avant = -1;
      S.classe.forEach(function (x, n) {
        if (x.ecart !== avant) { rang = n + 1; avant = x.ecart; }
        x.rang = rang;
        x.bonus = x.ecart <= o.prix * PRES ? BONUS : 0;
        x.pts = (POINTS[rang - 1] || 0) + x.bonus;
      });
      // Classement général : on garde l'ancien rang pour montrer qui monte.
      var ancien = {};
      S.general.forEach(function (g, k) { ancien[g.idTel] = g.rang; });
      S.classe.forEach(function (x) { joueurs[x.idTel].score += x.pts; });
      calculerGeneral();
      S.general.forEach(function (g) { g.avant = ancien[g.idTel] || 0; });
      marquerVus();
      // Roulement de tambour puis le prix
      for (var k = 0; k < 10; k++) setTimeout(function () { api.son(200 + Math.random() * 120, 0.04); }, k * 170 / V);
      apres(2.2, function () { son([784, 988, 1175], 110); });
      apres(2.3, envoyerTous);
      apres(11, function () { if (S.etape === 'r') { S.etape = 'c'; S.tEtape = temps; } });
      apres(18, function () { if (S.etape === 'c') suivant(); });
    }
    function calculerGeneral() {
      var ids = {};
      for (var k in joueurs) ids[k] = 1;
      S.general = Object.keys(ids).map(function (id) { var f = joueurs[id]; return { idTel: id, nom: f.nom, couleur: f.couleur, score: f.score }; })
        .filter(function (g) { return g.score > 0 || estLa(g.idTel); })
        .sort(function (a, b) { return b.score - a.score || (a.nom < b.nom ? -1 : 1); });
      var r = 0, av = -1;
      S.general.forEach(function (g, n) { if (g.score !== av) { r = n + 1; av = g.score; } g.rang = r; });
    }
    function estLa(id) { return connectes().some(function (j) { return j.idTel === id; }); }
    function rangGeneral(id) { for (var k = 0; k < S.general.length; k++) if (S.general[k].idTel === id) return S.general[k].rang; return 0; }
    function finir() {
      minuteurs.forEach(clearTimeout); minuteurs = [];
      calculerGeneral();
      S.etape = 'fin'; S.tEtape = temps;
      son([523, 659, 784, 1047, 784, 1047], 150);
      envoyerTous();
    }
    function passer() {
      if (S.etape === 'q') reveler();
      else if (S.etape === 'r' || S.etape === 'c') suivant();
    }

    function message(j, m) {
      if (m.t !== 'choix') return;
      if (m.id === 'ok') { proposer(j, lirePrix(m.texte)); return; }
      if (!estAnim(j)) return;
      if (m.id === 'n5' || m.id === 'n10' || m.id === 'n15') commencer(+m.id.slice(1));
      else if (m.id === 'reveler' && S.etape === 'q') reveler();
      else if (m.id === 'suivant') passer();
      else if (m.id === 'rejouer') { S.etape = 'accueil'; S.i = -1; envoyerTous(); }
      else if (m.id === 'menu') api.quitter();
    }

    // ---------- Dessin (écran virtuel 1600 × 900) ----------
    var qrImg = null, qrLien = '';
    function majQR() {
      var lien = api.lienManette ? api.lienManette() : '';
      if (!lien || lien === qrLien || typeof qrcode === 'undefined') return;
      qrLien = lien;
      try { var qr = qrcode(0, 'M'); qr.addData(lien); qr.make(); qrImg = new Image(); qrImg.src = qr.createDataURL(8, 1); } catch (e) { qrImg = null; }
    }
    function police(px, poids) { return (poids || 600) + ' ' + Math.round(px) + 'px ' + POLICE; }
    function texte(c, t, x, y, px, coul, o) {
      o = o || {};
      c.font = police(px, o.poids);
      if (o.max) { var w = c.measureText(t).width; if (w > o.max) { px = px * o.max / w; c.font = police(px, o.poids); } }
      c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
      if (o.contour) { c.lineWidth = o.contour; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineJoin = 'round'; c.strokeText(t, x, y); }
      c.fillStyle = coul; c.fillText(t, x, y);
    }
    function rr(c, x, y, w, h, r) {
      c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }
    function panneau(c, x, y, w, h, coul) { c.fillStyle = coul || 'rgba(255,255,255,.08)'; rr(c, x, y, w, h, 28); c.fill(); }
    function pastille(c, x, y, r, coul, nom) {
      c.fillStyle = coul || '#888'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      texte(c, (nom || '?').charAt(0).toUpperCase(), x, y + 1, r * 1.1, NUIT, { poids: 700 });
    }
    var etoiles = [];
    for (var e = 0; e < 60; e++) etoiles.push({ x: Math.random() * 1600, y: Math.random() * 900, r: 1 + Math.random() * 2.5, p: Math.random() * 6, v: 6 + Math.random() * 14, s: ['€', '💶', '✦'][e % 3] });
    function fond(c) {
      var g = c.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#1b2a5c'); g.addColorStop(1, '#0b1230');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      etoiles.forEach(function (s) {
        var y = (s.y + temps * s.v) % 920 - 10;
        c.globalAlpha = 0.12 + 0.1 * Math.sin(temps * 2 + s.p);
        texte(c, s.s === '✦' ? '✦' : '€', s.x, y, 14 + s.r * 8, OR);
      });
      c.globalAlpha = 1;
    }
    function bandeau(c, txt) {
      texte(c, '💶 Le Bon Prix', 40, 48, 40, OR, { align: 'left', poids: 700 });
      if (txt) texte(c, txt, 1560, 48, 32, CREME, { align: 'right' });
    }
    // Liste de noms en grille, qui rétrécit avec le nombre de joueurs (jusqu'à 60).
    function grilleNoms(c, liste, x, y, w, h, etat) {
      var n = liste.length; if (!n) return;
      var cols = n <= 8 ? 1 : n <= 20 ? 2 : n <= 39 ? 3 : 4, lignes = Math.ceil(n / cols);
      var lh = Math.min(64, h / lignes), cw = w / cols, px = Math.min(30, lh * 0.55);
      liste.forEach(function (j, k) {
        var cx = x + Math.floor(k / lignes) * cw, cy = y + (k % lignes) * lh + lh / 2, ok = etat(j);
        c.fillStyle = ok ? 'rgba(128,237,153,.18)' : 'rgba(255,255,255,.06)'; rr(c, cx + 4, cy - lh / 2 + 3, cw - 8, lh - 6, Math.min(14, lh / 3)); c.fill();
        pastille(c, cx + 8 + lh * 0.38, cy, lh * 0.3, j.couleur, j.nom);
        texte(c, j.nom, cx + 14 + lh * 0.76, cy + 1, px, CREME, { align: 'left', max: cw - lh * 0.76 - 48 });
        texte(c, ok ? '✓' : '…', cx + cw - 18, cy + 1, px, ok ? VERT : 'rgba(255,255,255,.35)', { align: 'right', poids: 700 });
      });
    }

    function ecranAccueil(c) {
      majQR();
      texte(c, '💶 Le Bon Prix', 800, 95, 92, OR, { poids: 700, contour: 10 });
      texte(c, 'De vrais objets, de vrais prix : le plus proche gagne !', 800, 175, 36, CREME);
      // QR
      var q = 330, qx = 90, qy = 250;
      c.fillStyle = '#fff'; rr(c, qx, qy, q, q, 22); c.fill();
      if (qrImg && qrImg.complete) { c.imageSmoothingEnabled = false; c.drawImage(qrImg, qx + 14, qy + 14, q - 28, q - 28); c.imageSmoothingEnabled = true; }
      texte(c, 'Scanne pour jouer', qx + q / 2, qy + q + 38, 30, CREME);
      texte(c, 'Code : ' + (api.salle ? api.salle() : ''), qx + q / 2, qy + q + 80, 30, OR, { poids: 700 });
      // Règles
      var regles = ['📱  Tape ton prix sur ton téléphone', '⏱️  ' + DUREE + ' secondes par objet', '🥇  Le plus proche : 10 points, puis 7, 5, 3…', '🎯  À 2 % près : +5 « Pile-poil »'];
      regles.forEach(function (r, k) { texte(c, r, 500, 280 + k * 58, 32, CREME, { align: 'left' }); });
      // Joueurs
      var tous = connectes();
      panneau(c, 480, 520, 1040, 330);
      texte(c, tous.length + ' joueur' + (tous.length > 1 ? 's' : '') + ' connecté' + (tous.length > 1 ? 's' : ''), 1000, 555, 32, OR, { poids: 700 });
      grilleNoms(c, tous, 500, 580, 1000, 255, function () { return true; });
      var a = animateur();
      texte(c, a ? a.nom + ' choisit la durée et lance la partie sur son téléphone' : 'En attente des joueurs…', 800, 875, 28, BLEU, { max: 1500 });
    }

    function chrono(c, x, y, r, frac, n) {
      c.lineWidth = r * 0.22; c.strokeStyle = 'rgba(255,255,255,.15)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
      c.strokeStyle = frac > 0.33 ? VERT : ROSE; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); c.stroke();
      texte(c, String(n), x, y + 2, r * 0.9, CREME, { poids: 700 });
    }
    function carteObjet(c, o, x, y, w, h) {
      panneau(c, x, y, w, h);
      var z = 1 + Math.sin(temps * 2) * 0.03;
      c.save(); c.translate(x + w / 2, y + h * 0.33); c.scale(z, z);
      c.fillStyle = 'rgba(255,209,102,.15)'; c.beginPath(); c.arc(0, 0, h * 0.2, 0, 7); c.fill();
      texte(c, o.emoji, 0, 8, h * 0.25, '#fff');
      c.restore();
      texte(c, o.nom, x + w / 2, y + h * 0.63, 54, CREME, { poids: 700, max: w - 60 });
      paragraphe(c, o.detail, x + w / 2, y + h * 0.73, w - 80, 32, 'rgba(255,248,231,.85)');
    }
    function paragraphe(c, t, x, y, w, px, coul) {
      c.font = police(px); var mots = t.split(' '), lignes = [], l = '';
      mots.forEach(function (m) { var e2 = l ? l + ' ' + m : m; if (c.measureText(e2).width > w && l) { lignes.push(l); l = m; } else l = e2; });
      if (l) lignes.push(l);
      lignes.slice(0, 3).forEach(function (li, k) { texte(c, li, x, y + k * px * 1.25, px, coul); });
    }

    function ecranQuestion(c) {
      var o = objet(), tous = connectes();
      var nb = 0; tous.forEach(function (j) { if (S.prix[j.idTel] !== undefined) nb++; });
      bandeau(c, 'Objet ' + (S.i + 1) + ' / ' + S.objets.length);
      carteObjet(c, o, 60, 100, 700, 760);
      var reste = Math.max(0, S.tFin - temps);
      chrono(c, 410, 780, 52, reste / DUREE, Math.ceil(reste));
      panneau(c, 800, 100, 740, 760);
      texte(c, 'Combien ça coûte ?', 1170, 160, 56, OR, { poids: 700 });
      texte(c, nb + ' / ' + tous.length + ' ont donné leur prix', 1170, 225, 32, CREME);
      grilleNoms(c, tous, 820, 260, 700, 580, function (j) { return S.prix[j.idTel] !== undefined; });
    }

    // Échelle logarithmique autour du vrai prix pour placer les estimations.
    function ecranRevelation(c) {
      var o = objet(), p = Math.min(1, (temps - S.tEtape) * V / 2.2), e2 = 1 - Math.pow(1 - p, 3);
      bandeau(c, 'Objet ' + (S.i + 1) + ' / ' + S.objets.length);
      texte(c, o.emoji + '  ' + o.nom, 800, 120, 46, CREME, { poids: 700, max: 1400 });
      var aff = p < 1 ? o.prix * e2 * (0.9 + Math.random() * 0.1) : o.prix;
      texte(c, euros(aff), 800, 230, 130, p >= 1 ? OR : '#fff', { poids: 700, contour: 10 });
      texte(c, 'Prix relevé : ' + o.source + ' · ' + o.date, 800, 320, 24, 'rgba(255,248,231,.65)', { max: 1400 });
      if (p < 1) return;
      // Bande des estimations
      var x0 = 120, x1 = 1480, yb = 430, lo = o.prix / 4, hi = o.prix * 4;
      function px(v) { var l = Math.log(Math.max(lo, Math.min(hi, v)) / lo) / Math.log(hi / lo); return x0 + (x1 - x0) * l; }
      c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, x0, yb - 8, x1 - x0, 16, 8); c.fill();
      texte(c, 'moins cher', x0, yb + 40, 24, 'rgba(255,248,231,.6)', { align: 'left' });
      texte(c, 'plus cher', x1, yb + 40, 24, 'rgba(255,248,231,.6)', { align: 'right' });
      c.fillStyle = OR; c.fillRect(px(o.prix) - 3, yb - 34, 6, 68);
      S.classe.slice().reverse().forEach(function (x) {
        var hors = x.v < lo || x.v > hi;
        c.globalAlpha = hors ? 0.5 : 1;
        pastille(c, px(x.v), yb, 15, x.couleur, x.nom);
        c.globalAlpha = 1;
      });
      // Les meilleurs du tour
      texte(c, 'Les plus proches', 800, 525, 36, OR, { poids: 700 });
      var top = S.classe.slice(0, 5), w = 280, gx = 800 - (top.length * w + (top.length - 1) * 16) / 2;
      if (!top.length) texte(c, 'Personne n\'a répondu !', 800, 650, 40, CREME);
      top.forEach(function (x, k) {
        var cx = gx + k * (w + 16), q = Math.min(1, Math.max(0, ((temps - S.tEtape) * V - 2.4 - k * 0.25) / 0.4));
        c.save(); c.globalAlpha = q; c.translate(0, (1 - q) * 40);
        panneau(c, cx, 560, w, 250, x.rang === 1 ? 'rgba(255,209,102,.28)' : 'rgba(255,255,255,.08)');
        texte(c, x.rang === 1 ? '🥇' : x.rang === 2 ? '🥈' : x.rang === 3 ? '🥉' : rangTxt(x.rang), cx + w / 2, 600, 40, CREME, { poids: 700 });
        pastille(c, cx + 40, 655, 18, x.couleur, x.nom);
        texte(c, x.nom, cx + 66, 656, 30, CREME, { align: 'left', max: w - 80 });
        texte(c, euros(x.v), cx + w / 2, 715, 38, '#fff', { poids: 700, max: w - 30 });
        texte(c, '+' + x.pts + ' pts' + (x.bonus ? ' 🎯' : ''), cx + w / 2, 770, 30, VERT, { poids: 700 });
        c.restore();
      });
      var tous = connectes().length;
      texte(c, S.classe.length + ' réponse' + (S.classe.length > 1 ? 's' : '') + (tous > S.classe.length ? ' sur ' + tous + ' joueurs' : '') + '  ·  🎯 = à 2 % près, +5', 800, 860, 26, 'rgba(255,248,231,.6)');
    }

    function listeClassement(c, liste, x, y, w, h, maxN, moi) {
      var n = Math.min(liste.length, maxN), lh = Math.min(70, h / Math.max(1, n));
      liste.slice(0, n).forEach(function (g, k) {
        var cy = y + k * lh + lh / 2, px = Math.min(34, lh * 0.5);
        panneau(c, x, cy - lh / 2 + 3, w, lh - 6, g.rang === 1 ? 'rgba(255,209,102,.3)' : 'rgba(255,255,255,.07)');
        texte(c, rangTxt(g.rang), x + 50, cy + 1, px, OR, { poids: 700 });
        pastille(c, x + 115, cy, lh * 0.3, g.couleur, g.nom);
        texte(c, g.nom, x + 150, cy + 1, px, CREME, { align: 'left', max: w - 400 });
        if (g.avant && g.avant > g.rang) texte(c, '▲ ' + (g.avant - g.rang), x + w - 190, cy + 1, px * 0.8, VERT, { poids: 700 });
        texte(c, g.score + ' pts', x + w - 30, cy + 1, px, '#fff', { align: 'right', poids: 700 });
      });
    }
    function ecranClassement(c) {
      bandeau(c, 'Après ' + (S.i + 1) + ' objet' + (S.i ? 's' : '') + ' sur ' + S.objets.length);
      texte(c, 'Le classement', 800, 130, 64, OR, { poids: 700 });
      var l = S.general, n = l.length;
      if (n <= 10) listeClassement(c, l, 300, 190, 1000, 640, 10);
      else { listeClassement(c, l.slice(0, 10), 70, 190, 710, 640, 10); listeClassement(c, l.slice(10), 820, 190, 710, 640, 10); }
      if (n > 20) texte(c, '… et ' + (n - 20) + ' autres : votre place est sur votre téléphone', 800, 865, 26, 'rgba(255,248,231,.6)');
      else texte(c, S.i + 1 < S.objets.length ? 'Objet suivant dans un instant…' : 'Et le grand gagnant est…', 800, 865, 28, BLEU);
    }
    var confettis = [];
    function ecranFin(c) {
      var l = S.general;
      texte(c, '🏆 Résultats', 800, 80, 70, OR, { poids: 700, contour: 8 });
      // Podium
      var places = [[1, 800, 330], [2, 480, 400], [3, 1120, 450]];
      places.forEach(function (pl) {
        var qui = l.filter(function (g) { return g.rang === pl[0]; });
        if (!qui.length) return;
        var x = pl[1], top = pl[2];
        c.fillStyle = pl[0] === 1 ? 'rgba(255,209,102,.85)' : pl[0] === 2 ? 'rgba(200,214,229,.8)' : 'rgba(205,127,50,.8)';
        rr(c, x - 150, top, 300, 560 - top + 40, 18); c.fill();
        texte(c, String(pl[0]), x, top + 55, 70, NUIT, { poids: 700 });
        texte(c, qui[0].score + ' pts', x, top + 120, 34, NUIT, { poids: 700 });
        qui.slice(0, 3).forEach(function (g, k) {
          pastille(c, x, top - 60 - k * 70 - 10, 26, g.couleur, g.nom);
          texte(c, g.nom, x, top - 22 - k * 70, 32, CREME, { poids: 700, max: 300 });
        });
      });
      // Le reste
      var reste = l.filter(function (g) { return g.rang > 3; }).slice(0, 12);
      reste.forEach(function (g, k) {
        var col = k % 3, row = Math.floor(k / 3), x = 200 + col * 420, y = 680 + row * 50;
        texte(c, rangTxt(g.rang) + '  ' + g.nom + ' · ' + g.score + ' pts', x, y, 28, CREME, { align: 'left', max: 400 });
      });
      if (l.length > 15) texte(c, '… et ' + (l.length - 15) + ' autres', 800, 880, 24, 'rgba(255,248,231,.6)');
      if (Math.random() < 0.4) confettis.push({ x: Math.random() * 1600, y: -20, vx: (Math.random() - 0.5) * 80, vy: 80 + Math.random() * 160, c: [OR, ROSE, VERT, BLEU][Math.floor(Math.random() * 4)], r: Math.random() * 6 });
      confettis.forEach(function (f) { f.y += f.vy / 60; f.x += f.vx / 60; f.r += 0.1; c.save(); c.translate(f.x, f.y); c.rotate(f.r); c.fillStyle = f.c; c.fillRect(-6, -3, 12, 6); c.restore(); });
      confettis = confettis.filter(function (f) { return f.y < 920; });
    }

    // ---------- Suivi ----------
    var dernierAnim = null;
    var surveille = setInterval(function () {
      var a = animateur(), id = a ? a.idTel : null;
      if (id !== dernierAnim) {
        var ancien = dernierAnim; dernierAnim = id;
        // Le nouvel animateur doit voir ses boutons (sans effacer un prix en cours de saisie des autres).
        connectes().forEach(function (j) { if (j.idTel === id || j.idTel === ancien) if (!(S.etape === 'q' && S.prix[j.idTel] === undefined)) envoyerA(j); });
        if (S.etape === 'accueil') envoyerTous();
      }
    }, 1500);
    setTimeout(envoyerTous, 50);

    window.BonPrix.etat = function () {
      return { etape: S.etape, i: S.i, nb: S.objets.length, objet: objet() && objet().nom, vrai: objet() && objet().prix, prix: S.prix, classe: S.classe, general: S.general,
        anim: animateur() && animateur().nom, maxJoueurs: api.params().maxJoueurs };
    };

    return {
      arrivee: function (j) { fiche(j); envoyerA(j); },
      depart: function () {
        // Si tous les restants ont répondu, on n'attend pas les partis.
        if (S.etape === 'q') {
          var tous = connectes(), ok = tous.length > 0;
          tous.forEach(function (x) { if (S.prix[x.idTel] === undefined) ok = false; });
          if (ok) apres(0.8, reveler);
        }
      },
      message: message,
      menu: function (j) {
        if (estAnim(j)) return true;
        api.toast('Seul ' + (animateur() ? animateur().nom : 'l\'animateur') + ' peut arrêter la partie');
        return false;
      },
      touche: function (k) {
        if (k !== 13) return;
        if (S.etape === 'accueil') commencer(10);
        else passer();
      },
      image: function (ctx, W, H, dt) {
        temps += dt;
        var k = Math.min(W / 1600, H / 900);
        ctx.fillStyle = '#0b1230'; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.translate((W - 1600 * k) / 2, (H - 900 * k) / 2); ctx.scale(k, k);
        ctx.beginPath(); ctx.rect(0, 0, 1600, 900); ctx.clip();
        fond(ctx);
        if (S.etape === 'accueil') ecranAccueil(ctx);
        else if (S.etape === 'q') ecranQuestion(ctx);
        else if (S.etape === 'r') ecranRevelation(ctx);
        else if (S.etape === 'c') ecranClassement(ctx);
        else ecranFin(ctx);
        ctx.restore();
      },
      fin: function () {
        minuteurs.forEach(clearTimeout); clearInterval(surveille);
        if (ancienMax < MAX_JOUEURS && api.params().maxJoueurs === MAX_JOUEURS && connectes().length <= ancienMax) api.reglerParam('maxJoueurs', ancienMax);
      }
    };
  }

  return { creer: creer, lirePrix: lirePrix, euros: euros, etat: function () { return null; } };
})();

Console.ajouterJeu({
  id: 'bonprix',
  nom: 'Le Bon Prix',
  emoji: '💶',
  description: 'Devinez le prix de vrais objets (iPhone, LEGO, Tour Eiffel, Tesla…) sur votre téléphone : le plus proche gagne. Très simple, jusqu\'à 60 joueurs. Le téléphone qui lance est l\'animateur.',
  min: 1,
  max: 60,
  barre: false,
  perso: true,
  fond: 'linear-gradient(135deg,#1b2a5c,#ffd166)',
  creer: function (api) { return BonPrix.creer(api); }
});
