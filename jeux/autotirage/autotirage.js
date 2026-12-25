/*
 * L'auto-tirage : la télé sert de boulier pour jouer au loto avec de vraies grilles en papier.
 *
 * - Un seul téléphone. Il appuie sur « TIRER » : la télé fait tourner le boulier et sort un numéro de 1 à 90.
 * - Aucun numéro ne ressort deux fois dans une partie. Les numéros sortis restent sur le tableau de la télé.
 * - « Recommencer » remet tout à zéro (avec une confirmation sur le téléphone).
 * - Le tirage en cours est gardé si la télé recharge (localStorage `autotirage`, 24 h).
 * Messages téléphone → télé : {t:'choix', id:'tirer'|'recommencer'|'oui'|'non'}. Bouton OK de la télécommande = tirer.
 * Hooks de test : window.AUTOTIRAGE_ANIM (durée de l'animation en ms), AutoTirage.etat().
 */
var AutoTirage = (function () {
  'use strict';
  var CLE = 'autotirage';
  var POLICE = 'Fredoka, "Trebuchet MS", sans-serif';
  var COULEURS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#8338ec', '#ff70a6', '#06d6a0', '#ffb703', '#118ab2'];

  function hasard(n) {
    try { var a = new Uint32Array(1); window.crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); }
  }
  function couleurDe(n) { return COULEURS[Math.min(8, Math.floor(n / 10))]; }
  function lire() { try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (e) { return null; } }
  function ecrire(v) { try { localStorage.setItem(CLE, JSON.stringify(v)); } catch (e) {} }

  function creer(api) {
    var tires = [], sorti = {};
    var confirmer = false;      // le téléphone demande « sûr de recommencer ? »
    var anim = null;            // {debut, duree, n}
    var temps = 0;

    var sauve = lire();
    if (sauve && sauve.t && Date.now() - sauve.t < 24 * 3600 * 1000 && sauve.tires && sauve.tires.length) {
      tires = sauve.tires.filter(function (n) { return n >= 1 && n <= 90; });
      tires.forEach(function (n) { sorti[n] = true; });
      setTimeout(function () { api.toast('Tirage repris : ' + tires.length + ' numéro' + (tires.length > 1 ? 's' : '') + ' déjà sorti' + (tires.length > 1 ? 's' : '')); }, 500);
    }
    function sauver() { ecrire({ t: Date.now(), tires: tires }); }
    function dernier() { return tires.length ? tires[tires.length - 1] : 0; }

    // ---------- Téléphone ----------
    function ui() {
      var base = { fond: 'linear-gradient(160deg,#10233f,#5a1530)' };
      if (confirmer) {
        return Object.assign(base, {
          cle: 'at-confirmer', emoji: '🔄', titre: 'Recommencer à zéro ?',
          texte: tires.length + ' numéro' + (tires.length > 1 ? 's' : '') + ' déjà sorti' + (tires.length > 1 ? 's' : '') + '. Le tableau sera vidé.',
          boutons: [{ id: 'oui', label: 'Oui, on recommence', couleur: '#e63946', large: true }, { id: 'non', label: 'Non, on continue', couleur: '#2a9d8f', large: true }]
        });
      }
      if (tires.length >= 90) {
        return Object.assign(base, {
          cle: 'at-fini', emoji: '🎉', titre: 'Les 90 numéros sont sortis',
          boutons: [{ id: 'recommencer', label: '🔄 Nouvelle partie', large: true, couleur: '#ffd166', encre: '#1b1b2f' }]
        });
      }
      var d = dernier();
      return Object.assign(base, {
        cle: 'at-tirage-' + tires.length + (anim ? '-anim' : ''),
        emoji: anim ? '🎰' : '🎱',
        titre: anim ? 'Ça tourne…' : (d ? 'Dernier numéro : ' + d : 'Prêt ?'),
        texte: tires.length + ' sur 90 sortis',
        boutons: [
          { id: 'tirer', label: anim ? '…' : 'TIRER', sous: anim ? '' : 'un numéro', large: true, couleur: '#ffd166', encre: '#1b1b2f', desactive: !!anim },
          { id: 'recommencer', label: '🔄 Recommencer', petit: true, desactive: !tires.length || !!anim }
        ]
      });
    }
    function envoyerTous() { api.joueurs().forEach(function (j) { api.envoyer(j, { t: 'ui', ui: ui() }); }); }

    // ---------- Voix et sons ----------
    var voixFr = null;
    function chercherVoix() {
      try {
        var v = window.speechSynthesis ? speechSynthesis.getVoices() : [];
        for (var i = 0; i < v.length; i++) if (/^fr/i.test(v[i].lang)) { voixFr = v[i]; if (/fr[-_]FR/i.test(v[i].lang)) break; }
      } catch (e) {}
    }
    chercherVoix();
    try { if (window.speechSynthesis) speechSynthesis.onvoiceschanged = chercherVoix; } catch (e) {}
    function parler(txt) {
      if (!voixFr) return;
      try { var u = new SpeechSynthesisUtterance(txt); u.lang = voixFr.lang; u.voice = voixFr; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
    }

    // ---------- Tirage ----------
    function tirer() {
      if (anim || confirmer || tires.length >= 90) return;
      var reste = [];
      for (var n = 1; n <= 90; n++) if (!sorti[n]) reste.push(n);
      var duree = typeof window.AUTOTIRAGE_ANIM === 'number' ? window.AUTOTIRAGE_ANIM : 3200;
      anim = { debut: performance.now(), duree: duree, n: reste[hasard(reste.length)] };
      for (var i = 0; i < 14; i++) setTimeout(function () { if (anim) api.son(250 + hasard(350), 0.04); }, i * duree * 0.045);
      setTimeout(function () { if (anim) api.son(520, 0.12); }, duree * 0.66); // la boule tombe dans le tube
      setTimeout(reveler, duree);
      envoyerTous();
    }
    function reveler() {
      if (!anim) return;
      var n = anim.n;
      anim = null;
      tires.push(n); sorti[n] = true;
      eclat = 1;
      api.son(880, 0.12); setTimeout(function () { api.son(1320, 0.3); }, 120);
      parler('Le ' + n + (n > 9 ? ' : ' + String(n).split('').join(', ') : ''));
      sauver();
      api.joueurs().forEach(function (j) { api.envoyer(j, { t: 'vibre', ms: 80 }); });
      envoyerTous();
    }
    function recommencer() {
      tires = []; sorti = {}; confirmer = false; anim = null;
      sauver();
      api.son(500, 0.1); setTimeout(function () { api.son(750, 0.2); }, 130);
      api.toast('Nouvelle partie : le tableau est vidé');
      envoyerTous();
    }

    function message(j, m) {
      if (!m || m.t !== 'choix') return;
      if (m.id === 'tirer') tirer();
      else if (m.id === 'recommencer') { if (tires.length && !anim) { confirmer = true; envoyerTous(); } }
      else if (m.id === 'oui') { if (confirmer) recommencer(); }
      else if (m.id === 'non') { confirmer = false; envoyerTous(); }
    }

    // ---------- Dessin ----------
    var eclat = 0;
    var billes = [];
    for (var b = 0; b < 26; b++) billes.push({ a: Math.random() * 6.28, r: 0.25 + Math.random() * 0.6, v: 0.5 + Math.random() * 1.5, n: 1 + hasard(90), p: Math.random() * 6.28 });

    function texte(ctx, t, x, y, px, coul, align, gras) {
      ctx.font = (gras === false ? '600 ' : '700 ') + Math.round(px) + 'px ' + POLICE; ctx.fillStyle = coul || '#fff';
      ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
    }
    function rectArrondi(ctx, x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function boule(ctx, x, y, r, n, cache) {
      var c = n ? couleurDe(n) : '#888';
      var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
      g.addColorStop(0, '#fff'); g.addColorStop(0.25, c); g.addColorStop(1, 'rgba(0,0,0,.85)');
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
      ctx.fillStyle = g; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.58, 0, 6.29); ctx.fill();
      if (n && !cache) texte(ctx, String(n), x, y + r * 0.04, r * (n > 9 ? 0.6 : 0.7), '#1b1b2f');
    }
    function fond(ctx, W, H) {
      var g = ctx.createRadialGradient(W * 0.3, H * 0.4, H * 0.1, W * 0.5, H * 0.5, W * 0.8);
      g.addColorStop(0, '#1d3d6b'); g.addColorStop(1, '#0a1022');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // rayons de projecteur
      ctx.save(); ctx.translate(W * 0.25, -H * 0.1); ctx.globalAlpha = 0.05;
      for (var i = 0; i < 9; i++) { ctx.rotate(0.12); ctx.fillStyle = '#fff'; ctx.fillRect(-W * 0.01, 0, W * 0.02, H * 1.4); }
      ctx.restore();
    }

    // Boulier : une sphère transparente qui tourne, pleine de boules. Pendant le tirage, elle tourne vite,
    // puis une boule descend dans le tube et vient se poser en grand.
    function boulier(ctx, cx, cy, R, dt) {
      var p = anim ? (performance.now() - anim.debut) / anim.duree : 1;
      var vitesse = anim ? (p < 0.6 ? 1 + 9 * Math.min(1, p * 3) : 10 * (1 - (p - 0.6) / 0.4) + 1) : 0.6;
      // pied
      ctx.fillStyle = '#c9a227'; rectArrondi(ctx, cx - R * 0.12, cy + R * 0.95, R * 0.24, R * 0.5, R * 0.05); ctx.fill();
      ctx.fillStyle = '#8a6d12'; rectArrondi(ctx, cx - R * 0.6, cy + R * 1.4, R * 1.2, R * 0.16, R * 0.08); ctx.fill();
      // sphère
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.29); ctx.clip();
      ctx.fillStyle = 'rgba(160,200,255,.12)'; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      billes.forEach(function (bi) {
        bi.a += dt * bi.v * vitesse;
        var tas = anim ? 0 : 1; // au repos, les boules retombent en bas
        var x = cx + Math.cos(bi.a + bi.p) * R * bi.r * (1 - tas * 0.2);
        var y = cy + Math.sin(bi.a * 1.3 + bi.p) * R * bi.r * (1 - tas * 0.55) + tas * R * 0.42;
        boule(ctx, x, y, R * 0.13, bi.n);
      });
      ctx.restore();
      // cerclages qui tournent
      ctx.strokeStyle = 'rgba(255,215,100,.85)'; ctx.lineWidth = R * 0.035;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.29); ctx.stroke();
      var ang = temps * vitesse;
      for (var k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(Math.cos(ang + k * 1.05)) * R, R, 0, 0, 6.29);
        ctx.strokeStyle = 'rgba(255,215,100,' + (0.25 + 0.2 * k) + ')'; ctx.lineWidth = R * 0.02; ctx.stroke();
      }
      // reflet
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.ellipse(cx - R * 0.4, cy - R * 0.45, R * 0.25, R * 0.12, -0.6, 0, 6.29); ctx.fill();
      // tube de sortie
      ctx.strokeStyle = 'rgba(200,230,255,.5)'; ctx.lineWidth = R * 0.32; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + R * 0.85, cy + R * 0.45); ctx.quadraticCurveTo(cx + R * 1.5, cy + R * 0.9, cx + R * 2.1, cy + R * 0.8); ctx.stroke();
      ctx.lineCap = 'butt';
      return p;
    }

    function tableau(ctx, x, y, w, h) {
      var c = Math.min(w / 10, h / 9), ox = x + (w - c * 10) / 2, oy = y + (h - c * 9) / 2, d = anim ? 0 : dernier();
      ctx.fillStyle = 'rgba(0,0,0,.3)'; rectArrondi(ctx, ox - c * 0.15, oy - c * 0.15, c * 10.3, c * 9.3, c * 0.3); ctx.fill();
      for (var n = 1; n <= 90; n++) {
        var i = (n - 1) % 10, l = Math.floor((n - 1) / 10), cx = ox + i * c + c / 2, cy = oy + l * c + c / 2;
        if (sorti[n]) {
          var r = c * 0.44;
          if (n === d) r *= 1 + 0.12 * Math.sin(temps * 6) + eclat * 0.4;
          boule(ctx, cx, cy, r, n);
          if (n === d) {
            ctx.strokeStyle = '#ffd166'; ctx.lineWidth = c * 0.07;
            ctx.beginPath(); ctx.arc(cx, cy, r + c * 0.06, 0, 6.29); ctx.stroke();
          }
        } else {
          ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.arc(cx, cy, c * 0.4, 0, 6.29); ctx.fill();
          texte(ctx, String(n), cx, cy + c * 0.03, c * 0.36, 'rgba(255,255,255,.3)', 'center', false);
        }
      }
    }

    function image(ctx, W, H, dt) {
      temps += dt;
      eclat = Math.max(0, eclat - dt * 1.5);
      fond(ctx, W, H);
      texte(ctx, '🎱 L\'auto-tirage', W * 0.04, H * 0.08, H * 0.06, '#ffd166', 'left');
      texte(ctx, tires.length + ' / 90', W * 0.96, H * 0.08, H * 0.05, '#fff', 'right');

      var R = Math.min(W * 0.11, H * 0.2), cx = W * 0.16, cy = H * 0.36;
      var p = boulier(ctx, cx, cy, R, dt);
      // grande boule du numéro
      var gx = W * 0.29, gy = H * 0.74, gr = Math.min(W * 0.1, H * 0.17);
      if (anim) {
        var n = anim.n;
        if (p > 0.62) {
          // la boule sort par le tube, roule et grossit
          var q = Math.min(1, (p - 0.62) / 0.3), e = 1 - Math.pow(1 - q, 3);
          var sx = cx + R * 2.1, sy = cy + R * 0.8;
          var bx = sx + (gx - sx) * e, by = sy + (gy - sy) * e - Math.sin(q * Math.PI) * H * 0.08;
          var br = R * 0.14 + (gr - R * 0.14) * e;
          ctx.save(); ctx.translate(bx, by); ctx.rotate((1 - e) * 8); boule(ctx, 0, 0, br, n, q < 0.7); ctx.restore();
        } else {
          texte(ctx, 'Ça tourne…', gx, gy, H * 0.06, 'rgba(255,255,255,.75)', 'center');
        }
      } else if (dernier()) {
        var s = 1 + eclat * 0.25;
        ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = H * 0.04 * (0.5 + eclat);
        boule(ctx, gx, gy, gr * s, dernier());
        ctx.restore();
        var avant = tires.slice(-6, -1).reverse();
        avant.forEach(function (k, i) { boule(ctx, W * 0.06 + i * H * 0.075, H * 0.95, H * 0.03, k); });
        if (avant.length) texte(ctx, 'Avant :', W * 0.04, H * 0.885, H * 0.026, 'rgba(255,255,255,.6)', 'left', false);
      } else {
        texte(ctx, '📱 Appuie sur TIRER', gx, gy, H * 0.055, '#fff', 'center');
      }
      if (tires.length >= 90 && !anim) texte(ctx, '🎉 Tous les numéros sont sortis !', W * 0.685, H * 0.95, H * 0.04, '#ffd166', 'center');
      tableau(ctx, W * 0.42, H * 0.15, W * 0.55, H * 0.76);
      if (confirmer) {
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H);
        texte(ctx, 'Recommencer à zéro ?', W / 2, H * 0.45, H * 0.08, '#fff');
        texte(ctx, 'Réponds sur le téléphone', W / 2, H * 0.56, H * 0.04, '#ffd166', 'center', false);
      }
    }

    setTimeout(envoyerTous, 50);
    window.AutoTirage.etat = function () { return { tires: tires.slice(), anim: !!anim, confirmer: confirmer }; };

    return {
      arrivee: envoyerTous,
      depart: function () {},
      message: message,
      touche: function (k) { if (k === 13) tirer(); },
      image: image,
      fin: function () { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} sauver(); }
    };
  }

  return { creer: creer, etat: function () { return null; } };
})();

Console.ajouterJeu({
  id: 'autotirage',
  nom: 'L\'auto-tirage',
  emoji: '🎱',
  description: 'La télé fait le boulier pour jouer au loto avec vos grilles en papier : un seul téléphone, il appuie sur TIRER et un numéro de 1 à 90 sort, jamais deux fois le même. Les numéros sortis restent affichés.',
  min: 1,
  max: 1,
  barre: false,
  perso: true,
  fond: 'linear-gradient(135deg,#10233f,#c9a227)',
  creer: function (api) { return AutoTirage.creer(api); }
});
