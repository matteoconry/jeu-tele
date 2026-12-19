/*
 * Les passants de « Traque dans la foule » : tirage au hasard, comparaison et dessin.
 * Partagé entre la télé (la foule) et le téléphone (le portrait de la cible), sans dépendance.
 *
 * Un passant = { peau, chev, coiffure, chap, chapC, haut, motif, bas, acc, accC }.
 * dessiner(c, p, x, y, h, opts) dessine le passant, pieds en (x, y), hauteur h (sans chapeau).
 */
window.TraquePerso = (function () {
  'use strict';

  var PEAUX = ['#f6d2b8', '#e8b48f', '#c98e66', '#9a6444', '#6b4430'];
  var CHEVEUX = { noir: '#1f1a17', brun: '#6b4226', roux: '#d0602a', blond: '#efcd62', gris: '#c3c3cb', bleu: '#3d7bff', rose: '#ff6fae' };
  var COIFFURES = ['court', 'long', 'chauve', 'crete', 'chignon', 'boucles'];
  var CHAPEAUX = [null, null, null, 'bonnet', 'casquette', 'haut', 'beret', 'paille'];
  var COULEURS = {
    rouge: '#e63946', bleu: '#1d6fd6', vert: '#2a9d4b', jaune: '#ffd23f', violet: '#8a4dd8',
    orange: '#ff8c1a', blanc: '#f4f4f4', noir: '#2b2b33', rose: '#ff7eb6', turquoise: '#21c7c0'
  };
  var NOMS_HAUT = Object.keys(COULEURS);
  var MOTIFS = ['uni', 'uni', 'raye', 'pois'];
  var BAS = { jean: '#3b5b9a', noir: '#26262e', beige: '#c9a86b', rouge: '#b8323c', kaki: '#6b7a3a', gris: '#8a8f99' };
  var ACCESSOIRES = [null, null, 'lunettes', 'echarpe', 'sac', 'ballon', 'parapluie', 'moustache'];
  var ACC_COLORES = { echarpe: 1, ballon: 1, parapluie: 1 };

  function choisir(l, r) { return l[Math.floor(r() * l.length)]; }

  function aleatoire(r) {
    r = r || Math.random;
    var p = {
      peau: Math.floor(r() * PEAUX.length),
      chev: choisir(Object.keys(CHEVEUX), r),
      coiffure: choisir(COIFFURES, r),
      chap: choisir(CHAPEAUX, r),
      chapC: choisir(NOMS_HAUT, r),
      haut: choisir(NOMS_HAUT, r),
      motif: choisir(MOTIFS, r),
      bas: choisir(Object.keys(BAS), r),
      acc: choisir(ACCESSOIRES, r),
      accC: choisir(NOMS_HAUT, r)
    };
    if (p.motif !== 'uni' && p.haut === 'blanc') p.haut = 'bleu';
    return normaliser(p);
  }
  // Les champs qui ne se voient pas sont mis à une valeur fixe : deux passants identiques à l'œil ont la même clé.
  function normaliser(p) {
    if (p.chap === null) p.chapC = null;
    if (p.chap === 'paille') p.chapC = 'jaune';
    if (p.chap === 'haut' && p.chapC !== 'noir' && p.chapC !== 'violet' && p.chapC !== 'rouge') p.chapC = 'noir';
    if (p.coiffure === 'chauve') p.chev = 'noir';
    if (p.chap && p.chap !== 'beret' && (p.coiffure === 'crete' || p.coiffure === 'chignon')) p.coiffure = 'court';
    if (!ACC_COLORES[p.acc]) p.accC = null;
    return p;
  }
  function cle(p) { return [p.peau, p.chev, p.coiffure, p.chap, p.chapC, p.haut, p.motif, p.bas, p.acc, p.accC].join('|'); }
  function egal(a, b) { return cle(a) === cle(b); }

  // Un sosie : identique sauf un détail bien visible.
  function sosie(p, r) {
    r = r || Math.random;
    for (var essai = 0; essai < 30; essai++) {
      var q = JSON.parse(JSON.stringify(p));
      var champ = choisir(['chap', 'chapC', 'haut', 'haut', 'motif', 'bas', 'acc', 'acc', 'chev', 'coiffure'], r);
      if (champ === 'chap') q.chap = choisir(CHAPEAUX, r);
      else if (champ === 'chapC') { if (!q.chap) continue; q.chapC = choisir(NOMS_HAUT, r); }
      else if (champ === 'haut') q.haut = choisir(NOMS_HAUT, r);
      else if (champ === 'motif') q.motif = choisir(MOTIFS, r);
      else if (champ === 'bas') q.bas = choisir(Object.keys(BAS), r);
      else if (champ === 'acc') { q.acc = choisir(ACCESSOIRES, r); q.accC = choisir(NOMS_HAUT, r); }
      else if (champ === 'chev') { if (q.coiffure === 'chauve') continue; q.chev = choisir(Object.keys(CHEVEUX), r); }
      else if (champ === 'coiffure') q.coiffure = choisir(COIFFURES, r);
      normaliser(q);
      if (q.motif !== 'uni' && q.haut === 'blanc') continue;
      if (!egal(p, q)) return q;
    }
    return aleatoire(r);
  }

  // ---------- Description pour le téléphone ----------
  var FEM = { rouge: 'rouge', bleu: 'bleue', vert: 'verte', jaune: 'jaune', violet: 'violette', orange: 'orange', blanc: 'blanche', noir: 'noire', rose: 'rose', turquoise: 'turquoise' };
  var CHEV_PL = { noir: 'noirs', brun: 'bruns', roux: 'roux', blond: 'blonds', gris: 'gris', bleu: 'bleus', rose: 'roses' };
  var CHEV_F = { noir: 'noire', brun: 'brune', roux: 'rousse', blond: 'blonde', gris: 'grise', bleu: 'bleue', rose: 'rose' };
  function decrire(p) {
    var l = [];
    var ch = { bonnet: 'Bonnet ' + p.chapC, casquette: 'Casquette ' + FEM[p.chapC], haut: 'Haut-de-forme ' + p.chapC, beret: 'Béret ' + p.chapC, paille: 'Chapeau de paille' }[p.chap];
    l.push(ch || 'Pas de chapeau');
    if (p.coiffure === 'chauve') l.push('Crâne chauve');
    else if (p.coiffure === 'crete') l.push('Crête ' + CHEV_F[p.chev]);
    else if (p.coiffure === 'chignon') l.push('Chignon ' + p.chev);
    else l.push({ court: 'Cheveux courts ', long: 'Cheveux longs ', boucles: 'Cheveux bouclés ' }[p.coiffure] + CHEV_PL[p.chev]);
    l.push('Haut ' + p.haut + (p.motif === 'raye' ? ' à rayures' : p.motif === 'pois' ? ' à pois' : ''));
    l.push({ jean: 'Jean bleu', noir: 'Pantalon noir', beige: 'Pantalon beige', rouge: 'Pantalon rouge', kaki: 'Pantalon kaki', gris: 'Pantalon gris' }[p.bas]);
    var a = { lunettes: 'Lunettes', echarpe: 'Écharpe ' + FEM[p.accC], sac: 'Sac à dos', ballon: 'Ballon ' + p.accC, parapluie: 'Parapluie ' + p.accC, moustache: 'Moustache' }[p.acc];
    if (a) l.push(a);
    return l;
  }

  // ---------- Dessin ----------
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function fonce(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r * f) + ',' + Math.round(g * f) + ',' + Math.round(b * f) + ')';
  }

  // opts : {pas (0..1, balancement des jambes), contour (couleur de surlignage)}
  function dessiner(c, p, x, y, h, opts) {
    opts = opts || {};
    var u = h / 40, peau = PEAUX[p.peau], chev = CHEVEUX[p.chev], haut = COULEURS[p.haut], bas = BAS[p.bas];
    var accC = p.accC ? COULEURS[p.accC] : '#888', chapC = p.chapC ? COULEURS[p.chapC] : '#888';
    var pas = opts.pas || 0;
    c.save(); c.translate(x, y); c.scale(u, u);
    c.lineJoin = 'round'; c.lineCap = 'round';
    var tx = 0, ty = -34; // centre de la tête
    // Ballon (derrière) : ficelle tenue par la main droite.
    if (p.acc === 'ballon') {
      c.strokeStyle = 'rgba(40,40,40,.7)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(9, -14); c.quadraticCurveTo(12, -34, 10, -50); c.stroke();
      c.fillStyle = accC; c.beginPath(); c.ellipse(10, -56, 6, 7, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(8, -58.5, 1.8, 2.6, -0.4, 0, 7); c.fill();
    }
    // Sac à dos (derrière le corps)
    if (p.acc === 'sac') { c.fillStyle = '#8a5a2b'; rr(c, -9.5, -27, 19, 14, 3); c.fill(); }
    // Cheveux longs (derrière)
    if (p.coiffure === 'long') { c.fillStyle = chev; rr(c, -7.5, -38, 15, 17, 5); c.fill(); }
    // Jambes
    var dj = Math.sin(pas * Math.PI * 2) * 2.2;
    c.fillStyle = bas;
    rr(c, -5.5 + dj, -14, 4.8, 13, 1.5); c.fill();
    rr(c, 0.7 - dj, -14, 4.8, 13, 1.5); c.fill();
    c.fillStyle = '#231f20';
    rr(c, -6.2 + dj, -2.2, 6, 2.6, 1.2); c.fill();
    rr(c, 0.2 - dj, -2.2, 6, 2.6, 1.2); c.fill();
    // Bras
    c.fillStyle = fonce(haut, 0.82);
    rr(c, -10, -27, 4, 12, 2); c.fill();
    rr(c, 6, -27, 4, 12, 2); c.fill();
    c.fillStyle = peau;
    c.beginPath(); c.arc(-8, -14, 2, 0, 7); c.fill();
    c.beginPath(); c.arc(8, -14, 2, 0, 7); c.fill();
    // Torse
    c.fillStyle = haut; rr(c, -7, -28, 14, 15.5, 3.5); c.fill();
    if (p.motif !== 'uni') {
      c.save(); rr(c, -7, -28, 14, 15.5, 3.5); c.clip();
      c.fillStyle = p.haut === 'blanc' || p.haut === 'jaune' ? '#2b2b33' : '#ffffff';
      if (p.motif === 'raye') for (var s = -26; s < -12; s += 3.6) c.fillRect(-8, s, 16, 1.7);
      else for (var py = -25.5; py < -13; py += 4) for (var px = -5.5 + ((py + 25.5) / 4 % 2) * 2; px < 7; px += 4) { c.beginPath(); c.arc(px, py, 0.95, 0, 7); c.fill(); }
      c.restore();
    }
    // Bretelles du sac à dos (le sac lui-même dépasse derrière les épaules)
    if (p.acc === 'sac') {
      c.fillStyle = '#6b4220'; c.fillRect(-5.2, -28, 2.4, 13); c.fillRect(2.8, -28, 2.4, 13);
      c.fillStyle = '#8a5a2b'; rr(c, -8, -31, 16, 4, 2); c.fill();
    }
    // Parapluie : manche tenu à gauche, dôme au-dessus.
    if (p.acc === 'parapluie') {
      c.strokeStyle = '#3a2a1a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-8, -13); c.lineTo(-8, -52); c.stroke();
      c.fillStyle = accC; c.beginPath(); c.moveTo(-23, -48); c.quadraticCurveTo(-8, -64, 7, -48);
      c.quadraticCurveTo(3.2, -50.5, -0.5, -48); c.quadraticCurveTo(-4.2, -50.5, -8, -48); c.quadraticCurveTo(-11.8, -50.5, -15.5, -48); c.quadraticCurveTo(-19.2, -50.5, -23, -48); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-8, -56); c.lineTo(-8, -48); c.moveTo(-8, -56); c.lineTo(-15.5, -48); c.moveTo(-8, -56); c.lineTo(-0.5, -48); c.stroke();
    }
    // Cou + tête
    c.fillStyle = peau; c.fillRect(-1.8, -30, 3.6, 3);
    c.beginPath(); c.arc(tx, ty, 6, 0, 7); c.fill();
    // Écharpe
    if (p.acc === 'echarpe') { c.fillStyle = accC; rr(c, -6, -29.5, 12, 3.4, 1.6); c.fill(); rr(c, 2, -28, 3, 8, 1.2); c.fill(); }
    // Cheveux
    c.fillStyle = chev;
    if (p.coiffure === 'court' || p.coiffure === 'long') {
      c.beginPath(); c.arc(tx, ty - 0.6, 6.3, Math.PI * 1.02, Math.PI * 1.98); c.lineTo(5.6, -36); c.quadraticCurveTo(0, -37.5, -5.6, -36); c.closePath(); c.fill();
      if (p.coiffure === 'long') { c.fillRect(-6.6, -36, 2.4, 9); c.fillRect(4.2, -36, 2.4, 9); }
    } else if (p.coiffure === 'crete') {
      c.beginPath(); c.moveTo(-2, -39); c.lineTo(0, -45.5); c.lineTo(2, -39); c.lineTo(1.6, -37); c.lineTo(-1.6, -37); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-1.5, -41); c.lineTo(-4.5, -44); c.lineTo(-0.5, -38.5); c.fill(); c.beginPath(); c.moveTo(1.5, -41); c.lineTo(4.5, -44); c.lineTo(0.5, -38.5); c.fill();
    } else if (p.coiffure === 'chignon') {
      c.beginPath(); c.arc(tx, ty - 0.6, 6.3, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, -42, 3.2, 0, 7); c.fill();
    } else if (p.coiffure === 'boucles') {
      for (var k = 0; k < 7; k++) { var a = Math.PI * (1.0 + k / 6); c.beginPath(); c.arc(Math.cos(a) * 6, ty + Math.sin(a) * 6, 2.6, 0, 7); c.fill(); }
    }
    // Visage
    c.fillStyle = '#1b1414';
    c.beginPath(); c.arc(-2.2, ty + 0.4, 0.85, 0, 7); c.arc(2.2, ty + 0.4, 0.85, 0, 7); c.fill();
    if (p.acc === 'lunettes') {
      c.strokeStyle = '#111'; c.lineWidth = 0.9; c.beginPath(); c.arc(-2.4, ty + 0.4, 2, 0, 7); c.moveTo(4.4, ty + 0.4); c.arc(2.4, ty + 0.4, 2, 0, 7); c.moveTo(-0.4, ty + 0.2); c.lineTo(0.4, ty + 0.2); c.stroke();
    }
    if (p.acc === 'moustache') {
      c.fillStyle = p.chev === 'gris' || p.coiffure === 'chauve' ? '#3a2a22' : chev;
      c.beginPath(); c.ellipse(-1.7, ty + 3, 2, 1, 0.25, 0, 7); c.ellipse(1.7, ty + 3, 2, 1, -0.25, 0, 7); c.fill();
    } else { c.strokeStyle = 'rgba(80,30,30,.7)'; c.lineWidth = 0.7; c.beginPath(); c.arc(0, ty + 2.2, 1.6, 0.3, Math.PI - 0.3); c.stroke(); }
    // Chapeaux
    if (p.chap === 'bonnet') {
      c.fillStyle = chapC; c.beginPath(); c.arc(tx, ty - 1.2, 6.6, Math.PI, 0); c.fill();
      c.fillStyle = fonce(chapC, 0.8); rr(c, -7, ty - 2.4, 14, 2.6, 1.2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, ty - 8.4, 2, 0, 7); c.fill();
    } else if (p.chap === 'casquette') {
      c.fillStyle = chapC; c.beginPath(); c.arc(tx, ty - 1.4, 6.3, Math.PI, 0); c.fill();
      c.fillStyle = fonce(chapC, 0.78); rr(c, -1, ty - 2.6, 10.5, 2.2, 1); c.fill();
    } else if (p.chap === 'haut') {
      c.fillStyle = chapC; rr(c, -8.5, ty - 5.2, 17, 2.4, 1); c.fill(); rr(c, -5, ty - 15, 10, 10.5, 1); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-5, ty - 7.6, 10, 1.6);
    } else if (p.chap === 'beret') {
      c.fillStyle = chapC; c.beginPath(); c.ellipse(0.8, ty - 5, 7.4, 3, -0.12, 0, 7); c.fill();
      c.fillRect(0, ty - 9.2, 1.2, 2.4);
    } else if (p.chap === 'paille') {
      c.fillStyle = '#e9c46a'; c.beginPath(); c.ellipse(0, ty - 4.2, 10.5, 2.4, 0, 0, 7); c.fill();
      c.beginPath(); c.arc(0, ty - 4.6, 5.4, Math.PI, 0); c.fill();
      c.fillStyle = '#c0392b'; c.fillRect(-5.4, ty - 6.4, 10.8, 1.6);
    }
    if (opts.contour) {
      c.strokeStyle = opts.contour; c.lineWidth = 1.6; c.globalAlpha = 0.9;
      rr(c, -12, -46, 24, 47, 6); c.stroke(); c.globalAlpha = 1;
    }
    c.restore();
  }
  // Boîte de collision du corps (pieds en 0,0), en unités de hauteur.
  function contient(px, py, x, y, h) {
    var u = h / 40;
    return Math.abs(x - px) < 9.5 * u && y < py + 1 * u && y > py - 41 * u;
  }

  return { aleatoire: aleatoire, sosie: sosie, egal: egal, cle: cle, decrire: decrire, dessiner: dessiner, contient: contient, COULEURS: COULEURS };
})();
