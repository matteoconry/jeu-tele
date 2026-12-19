/*
 * Téléphone de « Traque dans la foule » : portrait de la cible, pavé tactile pour la loupe, brouillages et « C'est lui ! ».
 *
 * La télé envoie ui.traque = {
 *   partie, couleur, cible (passant, voir jeux/traque/perso.js), nom, desc:[…], etat:'jeu'|'rate'|'fumee'|'mini'|'compte'|'attente',
 *   titre, texte, jams:{fumee, mini, bouscule}, commune, indice:{x0,x1,y0,y1} (0..1) | null
 * }
 * Messages envoyés : {t:'glisse', dx, dy} (en largeurs de pavé, regroupés toutes les ~12 ms) et {t:'tq', a:'attraper'|'fumee'|'mini'|'bouscule'}.
 */
window.TraqueTel = (function () {
  'use strict';
  var E = null;

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function arreter() { if (E) clearTimeout(E.attente); E = null; }

  function garder(zone, ui) {
    if (!E || E.zone !== zone || !zone.querySelector('.tq-racine') || E.u.partie !== ui.traque.partie) return false;
    maj(ui);
    return true;
  }

  function afficher(zone, ui, envoyer, vibrer) {
    arreter();
    E = { zone: zone, envoyer: envoyer, vibrer: vibrer, u: ui.traque, doigt: null, der: null, ax: 0, ay: 0, dernier: 0, attente: null, trace: [] };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="tq-racine">' +
      '<div class="tq-fiche"><canvas class="tq-portrait"></canvas><div class="tq-infos"><div class="tq-avis">AVIS DE RECHERCHE</div><div class="tq-nom"></div>' +
      '<div class="tq-desc"></div><canvas class="tq-carte"></canvas></div></div>' +
      '<div class="tq-etat"></div>' +
      '<canvas class="tq-pave"></canvas>' +
      '<div class="tq-bas"><div class="tq-jams">' +
      '<button class="tq-jam" data-a="fumee">💨<small>Fumée</small></button>' +
      '<button class="tq-jam" data-a="mini">🔻<small>Mini</small></button>' +
      '<button class="tq-jam" data-a="bouscule">💥<small>Bouscule</small></button></div>' +
      '<button class="tq-attraper">🔍 C\'EST LUI !</button></div></div>';
    var racine = zone.querySelector('.tq-racine');
    racine.querySelector('.tq-attraper').addEventListener('click', function () {
      if (!E || E.u.etat !== 'jeu') return;
      vider(); E.envoyer({ t: 'tq', a: 'attraper' }); E.vibrer(25);
    });
    racine.querySelectorAll('.tq-jam').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!E || b.disabled) return;
        E.envoyer({ t: 'tq', a: b.getAttribute('data-a') }); E.vibrer(30);
        b.disabled = true;
      });
    });
    brancherPave(racine.querySelector('.tq-pave'));
    window.addEventListener('resize', tailles);
    remplirFiche();
    maj(ui);
    setTimeout(tailles, 0);
  }

  function remplirFiche() {
    var u = E.u, r = E.zone.querySelector('.tq-racine');
    r.style.setProperty('--tq', u.couleur || '#ffd166');
    r.querySelector('.tq-nom').textContent = u.nom || '?';
    r.querySelector('.tq-desc').innerHTML = (u.desc || []).map(function (d) { return '<span>' + echapper(d) + '</span>'; }).join('');
    dessinerPortrait();
  }
  function dessinerPortrait() {
    var cv = E.zone.querySelector('.tq-portrait'), u = E.u, d = window.devicePixelRatio || 1;
    var w = 104, h = 140;
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
    var c = cv.getContext('2d'); c.scale(d, d);
    var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fbf3e2'); g.addColorStop(1, '#e8dcc2');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (u.cible && window.TraquePerso) TraquePerso.dessiner(c, u.cible, w / 2, h - 10, 74);
    else { c.font = '48px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2); }
  }
  function dessinerCarte() {
    var cv = E.zone.querySelector('.tq-carte'), i = E.u.indice;
    if (!i) { cv.style.display = 'none'; return; }
    cv.style.display = 'block';
    var d = window.devicePixelRatio || 1, w = 128, h = 54;
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = w * d; cv.height = h * d;
    var c = cv.getContext('2d'); c.scale(d, d);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, w - 1, h - 1);
    c.fillStyle = E.u.couleur || '#ffd166'; c.globalAlpha = 0.75;
    c.fillRect(i.x0 * w, i.y0 * h, (i.x1 - i.x0) * w, (i.y1 - i.y0) * h);
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.font = '700 11px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('📍 télé', 3, 2);
  }

  function maj(ui) {
    var avant = E.u;
    E.u = ui.traque;
    var u = E.u, r = E.zone.querySelector('.tq-racine');
    if (avant.etat !== u.etat) {
      if (u.etat === 'rate') E.vibrer([200, 60, 200]);
      else if (u.etat === 'fumee' || u.etat === 'mini') E.vibrer([80, 40, 80]);
    }
    var et = u.etat, aide = {
      jeu: 'Glisse pour bouger ta loupe · lent = précis',
      rate: '❌ Raté ! Loupe bloquée…', fumee: '💨 Fumée sur ta loupe !', mini: '🔻 Mini-loupe !',
      compte: 'Ça commence… entraîne-toi à bouger ta loupe'
    }[et];
    r.querySelector('.tq-etat').innerHTML = (u.titre ? '<b>' + echapper(u.titre) + '</b>' : '') + '<span>' + echapper(u.texte || aide || '') + '</span>';
    r.className = 'tq-racine ' + et;
    var att = r.querySelector('.tq-attraper');
    att.disabled = et !== 'jeu';
    r.querySelectorAll('.tq-jam').forEach(function (b) {
      var a = b.getAttribute('data-a');
      b.disabled = !(u.jams && u.jams[a]) || (et !== 'jeu' && et !== 'fumee' && et !== 'mini');
      b.classList.toggle('utilise', !(u.jams && u.jams[a]));
    });
    if (JSON.stringify(avant.cible) !== JSON.stringify(u.cible) || avant.nom !== u.nom) remplirFiche();
    dessinerCarte();
    dessinerPave();
  }

  // ---------- Pavé tactile ----------
  function tailles() {
    if (!E) return;
    var cv = E.zone.querySelector('.tq-pave'); if (!cv) return;
    var d = window.devicePixelRatio || 1, b = cv.getBoundingClientRect();
    cv.width = Math.round(b.width * d); cv.height = Math.round(b.height * d);
    dessinerPave();
  }
  function dessinerPave() {
    if (!E) return;
    var cv = E.zone.querySelector('.tq-pave'); if (!cv || !cv.width) return;
    var cx = cv.getContext('2d'), W = cv.width, H = cv.height, d = window.devicePixelRatio || 1, u = E.u, et = u.etat;
    cx.clearRect(0, 0, W, H);
    cx.fillStyle = 'rgba(255,255,255,.06)';
    for (var x = 26 * d; x < W; x += 26 * d) for (var y = 26 * d; y < H; y += 26 * d) cx.fillRect(x - d, y - d, 2 * d, 2 * d);
    var now = performance.now();
    E.trace = E.trace.filter(function (t) { return now - t.t < 220; });
    for (var i = 1; i < E.trace.length; i++) {
      var a = E.trace[i - 1], b = E.trace[i], k = 1 - (now - b.t) / 220;
      cx.strokeStyle = u.couleur || '#ffd166'; cx.globalAlpha = k * 0.8; cx.lineWidth = (3 + 10 * k) * d; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(a.x * d, a.y * d); cx.lineTo(b.x * d, b.y * d); cx.stroke();
    }
    cx.globalAlpha = 1;
    cx.font = Math.round(64 * d) + 'px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.globalAlpha = 0.3;
    cx.fillText(et === 'rate' ? '❌' : et === 'fumee' ? '💨' : et === 'mini' ? '🔻' : '🔍', W / 2, H / 2);
    cx.globalAlpha = 1;
    if (E.trace.length && !E.raf) { E.raf = true; requestAnimationFrame(function () { if (E) { E.raf = false; dessinerPave(); } }); }
  }
  function vider() {
    if (!E) return;
    clearTimeout(E.attente); E.attente = null;
    if (!E.ax && !E.ay) return;
    E.envoyer({ t: 'glisse', dx: Math.round(E.ax * 10000) / 10000, dy: Math.round(E.ay * 10000) / 10000 });
    E.ax = 0; E.ay = 0; E.dernier = performance.now();
  }
  function brancherPave(cv) {
    var moi = E;
    function point(e) {
      var b = cv.getBoundingClientRect(), s = e;
      if (e.touches) {
        s = null;
        for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === E.doigt) s = e.touches[i];
        if (!s) return null;
      }
      return { x: s.clientX - b.left, y: s.clientY - b.top, l: b.width || 1 };
    }
    function debut(e) {
      e.preventDefault();
      if (E !== moi || E.der) return;
      if (e.changedTouches) E.doigt = e.changedTouches[0].identifier;
      var q = point(e); if (!q) return;
      E.der = q; E.trace = [{ x: q.x, y: q.y, t: performance.now() }];
    }
    function bouge(e) {
      e.preventDefault();
      if (E !== moi || !E.der) return;
      var q = point(e); if (!q) return;
      E.ax += (q.x - E.der.x) / q.l; E.ay += (q.y - E.der.y) / q.l;
      E.der = q; E.trace.push({ x: q.x, y: q.y, t: performance.now() });
      if (performance.now() - E.dernier > 12) vider(); else if (!E.attente) E.attente = setTimeout(vider, 12);
      dessinerPave();
    }
    function fin(e) {
      if (e) e.preventDefault();
      if (E !== moi || !E.der) return;
      if (e && e.changedTouches) {
        var c = false;
        for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === E.doigt) c = true;
        if (!c) return;
      }
      vider(); E.der = null; E.doigt = null;
    }
    cv.addEventListener('touchstart', debut, { passive: false });
    cv.addEventListener('touchmove', bouge, { passive: false });
    cv.addEventListener('touchend', fin, { passive: false });
    cv.addEventListener('touchcancel', fin, { passive: false });
    var bas = false;
    cv.addEventListener('mousedown', function (e) { bas = true; debut(e); });
    cv.addEventListener('mousemove', function (e) { if (bas) bouge(e); });
    window.addEventListener('mouseup', function (e) { if (bas) { bas = false; fin(e); } });
  }

  return { afficher: afficher, garder: garder, arreter: arreter };
})();
