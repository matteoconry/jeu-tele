/*
 * Chevalet de lettres sur le téléphone (jeu « Mots en duel »).
 *
 * La télé envoie ui.lettres = {
 *   partie, coup, rack:[{l, v}] (l = '?' pour un joker), tour (bool), plateau (225 caractères, '.' = vide,
 *   minuscule = joker posé), bonus (225 caractères : T mot×3, D mot×2, t lettre×3, d lettre×2, * centre),
 *   info:{texte, ok, seq}, sac, adversaire, reste (secondes du sablier, ou null), fini (bool)
 * }
 * On compose son mot ici, en secret : toucher les lettres dans l'ordre, toucher la case de départ sur le
 * petit plateau (toucher la même case change le sens → / ↓). La télé vérifie le mot à chaque changement.
 *
 * Messages envoyés à la télé : {t:'lt', a:'prepa'|'poser', seq, x, y, dir:'h'|'v', tuiles:[{i, l}]}
 *                              {t:'lt', a:'echanger', idx:[…]}   {t:'lt', a:'passer'}
 */
window.Lettres = (function () {
  'use strict';
  var N = 15;
  var COUL_BONUS = { T: '#ff5d73', D: '#ffa0b4', t: '#3a86ff', d: '#9bd3ff', '*': '#ffa0b4' };
  var E = null; // état de l'écran affiché

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function arreter() { if (E) { clearInterval(E.chrono); window.removeEventListener('resize', E.redim); } E = null; }

  // Garde l'écran déjà affiché si c'est la même partie : on ne perd pas le mot en cours de composition.
  function garder(zone, ui) {
    if (!E || E.zone !== zone || !zone.querySelector('.lt-racine') || E.ui.lettres.partie !== ui.lettres.partie) return false;
    maj(ui);
    return true;
  }

  function afficher(zone, ui, envoyer, vibrer) {
    arreter();
    E = { zone: zone, ui: ui, envoyer: envoyer, vibrer: vibrer, seq: 0, ordre: [], choix: [], x: 7, y: 7, dir: 'h',
      mode: 'mot', ech: {}, joker: null, passer: false, infoSeq: -1, coup: null, finA: null };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML =
      '<div class="lt-racine">' +
      '<canvas class="lt-plateau"></canvas>' +
      '<div class="lt-etat"><span class="lt-chrono"></span><span class="lt-info"></span></div>' +
      '<div class="lt-mot"></div>' +
      '<div class="lt-rack"></div>' +
      '<div class="lt-actions"></div>' +
      '<div class="lt-joker"></div>' +
      '</div>';
    E.cv = zone.querySelector('.lt-plateau');
    E.redim = function () { taille(); dessiner(); };
    window.addEventListener('resize', E.redim);
    E.cv.addEventListener('click', toucherPlateau);
    zone.querySelector('.lt-rack').addEventListener('click', toucherRack);
    zone.querySelector('.lt-mot').addEventListener('click', toucherMot);
    zone.querySelector('.lt-actions').addEventListener('click', toucherAction);
    zone.querySelector('.lt-joker').addEventListener('click', toucherJoker);
    E.chrono = setInterval(majChrono, 250);
    maj(ui);
    taille();
    dessiner();
  }

  function taille() {
    if (!E) return;
    var r = window.devicePixelRatio || 1;
    var w = Math.min(E.zone.clientWidth - 40, Math.max(200, E.zone.clientHeight - 345), 520);
    E.cv.style.width = w + 'px'; E.cv.style.height = w + 'px';
    E.cv.width = Math.round(w * r); E.cv.height = Math.round(w * r);
  }

  function maj(ui) {
    var o = ui.lettres, avant = E.ui.lettres;
    E.ui = ui;
    // Nouveau coup (ou nouveau chevalet) : on repart d'une composition vide.
    var cle = o.coup + '|' + o.rack.map(function (t) { return t.l; }).join('');
    if (cle !== E.coup) {
      E.coup = cle;
      E.choix = []; E.mode = 'mot'; E.ech = {}; E.joker = null; E.passer = false;
      E.ordre = o.rack.map(function (t, i) { return i; });
      if (o.plateau.charAt(7 * N + 7) === '.') { E.x = 7; E.y = 7; }
      E.infoSeq = -1;
    }
    if (o.tour && !avant.tour) E.vibrer([60, 40, 60]);
    E.finA = typeof o.reste === 'number' ? Date.now() + o.reste * 1000 : null;
    if (o.info && typeof o.info.seq === 'number') {
      if (o.info.seq >= E.infoSeq) E.infoSeq = o.info.seq; else o.info = E.derniereInfo;
    }
    E.derniereInfo = o.info;
    // C'est à moi et j'avais préparé un mot : la télé doit l'afficher.
    if (o.tour && !avant.tour && E.choix.length) envoyerPrepa();
    rendre();
  }

  // ---------- Petit plateau ----------
  function cases() {
    // Où vont tomber les lettres choisies (les cases déjà prises sont sautées).
    var o = E.ui.lettres, dx = E.dir === 'h' ? 1 : 0, dy = 1 - dx, x = E.x, y = E.y, res = [];
    for (var k = 0; k < E.choix.length; k++) {
      while (x < N && y < N && o.plateau.charAt(y * N + x) !== '.') { x += dx; y += dy; }
      if (x >= N || y >= N) { res.push(null); continue; }
      res.push({ x: x, y: y, l: lettreDe(E.choix[k]) });
      x += dx; y += dy;
    }
    return res;
  }
  function lettreDe(c) { var t = E.ui.lettres.rack[c.i]; return t.l === '?' ? (c.l || '?') : t.l; }

  function dessiner() {
    if (!E) return;
    var o = E.ui.lettres, cv = E.cv, cx = cv.getContext('2d'), W = cv.width, c = W / N;
    cx.fillStyle = '#121a33'; cx.fillRect(0, 0, W, W);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var b = o.bonus.charAt(y * N + x), l = o.plateau.charAt(y * N + x);
      cx.fillStyle = l !== '.' ? '#fff4dc' : (COUL_BONUS[b] || '#24305a');
      cx.fillRect(x * c + 1, y * c + 1, c - 2, c - 2);
      if (l !== '.') {
        cx.fillStyle = l === l.toLowerCase() ? '#8a7f9e' : '#1b1b2f';
        cx.font = '700 ' + Math.round(c * 0.72) + 'px system-ui, sans-serif';
        cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText(l.toUpperCase(), x * c + c / 2, y * c + c * 0.55);
      } else if (b === '*') {
        cx.fillStyle = '#1b1b2f'; cx.font = Math.round(c * 0.7) + 'px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText('★', x * c + c / 2, y * c + c * 0.55);
      }
    }
    var coul = getComputedStyle(document.documentElement).getPropertyValue('--couleur').trim() || '#ffd166';
    // Lettres en cours de composition
    cases().forEach(function (p) {
      if (!p) return;
      cx.fillStyle = coul; cx.fillRect(p.x * c + 1, p.y * c + 1, c - 2, c - 2);
      cx.fillStyle = '#000'; cx.font = '800 ' + Math.round(c * 0.72) + 'px system-ui, sans-serif';
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(p.l, p.x * c + c / 2, p.y * c + c * 0.55);
    });
    // Case de départ + flèche du sens
    cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, c * 0.12);
    cx.strokeRect(E.x * c + 1, E.y * c + 1, c - 2, c - 2);
    cx.fillStyle = '#fff';
    var mx = E.x * c + c / 2, my = E.y * c + c / 2, a = c * 0.45;
    cx.beginPath();
    if (E.dir === 'h') { cx.moveTo(mx + c * 0.5 + a, my); cx.lineTo(mx + c * 0.5, my - a * 0.7); cx.lineTo(mx + c * 0.5, my + a * 0.7); }
    else { cx.moveTo(mx, my + c * 0.5 + a); cx.lineTo(mx - a * 0.7, my + c * 0.5); cx.lineTo(mx + a * 0.7, my + c * 0.5); }
    cx.fill();
  }

  function toucherPlateau(e) {
    var r = E.cv.getBoundingClientRect();
    var x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    if (x === E.x && y === E.y) E.dir = E.dir === 'h' ? 'v' : 'h';
    else { E.x = x; E.y = y; }
    E.vibrer(10);
    changement();
  }

  // ---------- Chevalet, mot, boutons ----------
  function tuileHTML(t, l, classe, attr) {
    var joker = t.l === '?';
    return '<button class="lt-tuile' + (joker ? ' joker' : '') + (classe || '') + '" ' + (attr || '') + '><b>' + echapper(l) + '</b>' +
      (joker ? '' : '<i>' + t.v + '</i>') + '</button>';
  }

  function rendre() {
    var o = E.ui.lettres, z = E.zone;
    var utilises = {};
    E.choix.forEach(function (c) { utilises[c.i] = true; });
    // Info (vérification de la télé)
    var info = z.querySelector('.lt-info');
    var txt = o.fini ? 'Partie terminée' : E.mode === 'echange' ? 'Touche les lettres à rendre au sac (' + o.sac + ' dans le sac)'
      : !E.choix.length ? (o.tour ? 'Touche tes lettres dans l\'ordre, puis la case de départ' : 'Au tour de ' + o.adversaire + '. Prépare ton mot !')
      : (o.info ? o.info.texte : '…');
    info.textContent = txt;
    info.className = 'lt-info' + (E.choix.length && o.info && E.mode === 'mot' ? (o.info.ok ? ' ok' : ' non') : '');
    majChrono();
    // Mot composé
    var h = '';
    if (E.mode === 'mot') {
      E.choix.forEach(function (c, k) { h += tuileHTML(o.rack[c.i], lettreDe(c), ' petite', 'data-k="' + k + '"'); });
      if (!E.choix.length) h = '<span class="lt-vide">Ton mot s\'écrit ici</span>';
    } else h = '<span class="lt-vide">Mode échange</span>';
    z.querySelector('.lt-mot').innerHTML = h;
    // Chevalet
    h = '';
    E.ordre.forEach(function (i) {
      var t = o.rack[i];
      if (!t) return;
      if (E.mode === 'mot' && utilises[i]) h += '<span class="lt-trou"></span>';
      else h += tuileHTML(t, t.l === '?' ? '★' : t.l, E.mode === 'echange' && E.ech[i] ? ' sel' : '', 'data-i="' + i + '"');
    });
    z.querySelector('.lt-rack').innerHTML = h;
    // Boutons
    var mien = o.tour && !o.fini, nEch = Object.keys(E.ech).length;
    if (E.mode === 'echange') {
      h = '<button data-a="ech-ok" class="lt-b vert"' + (nEch && mien ? '' : ' disabled') + '>🔁 Échanger ' + (nEch || '') + '</button>' +
        '<button data-a="ech-non" class="lt-b">Annuler</button>';
    } else {
      var ok = mien && E.choix.length && o.info && o.info.ok && o.info.seq === E.seq;
      h = '<div class="lt-ligne">' +
        '<button data-a="sens" class="lt-b">' + (E.dir === 'h' ? '➡️ Sens' : '⬇️ Sens') + '</button>' +
        '<button data-a="eff" class="lt-b"' + (E.choix.length ? '' : ' disabled') + '>⌫</button>' +
        '<button data-a="mel" class="lt-b">🔀</button>' +
        '<button data-a="poser" class="lt-b poser"' + (ok ? '' : ' disabled') + '>' + (mien ? '✅ Poser' : '⏳ Attends') + '</button></div>' +
        '<div class="lt-ligne petite">' +
        '<button data-a="ech" class="lt-b"' + (mien && o.peutEchanger ? '' : ' disabled') + '>🔁 Échanger</button>' +
        '<button data-a="passer" class="lt-b' + (E.passer ? ' rouge' : '') + '"' + (mien ? '' : ' disabled') + '>' + (E.passer ? 'Sûr ? ⏭' : '⏭ Passer') + '</button></div>';
    }
    z.querySelector('.lt-actions').innerHTML = h;
    // Choix de la lettre d'un joker
    var j = z.querySelector('.lt-joker');
    if (E.joker !== null) {
      h = '<div class="lt-joker-titre">Ton joker ★ devient…</div><div class="lt-joker-grille">';
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (l) { h += '<button data-l="' + l + '">' + l + '</button>'; });
      j.innerHTML = h + '</div><button class="lt-b" data-l="">Annuler</button>';
      j.style.display = 'flex';
    } else j.style.display = 'none';
    dessiner();
  }

  function majChrono() {
    if (!E) return;
    var el = E.zone.querySelector('.lt-chrono');
    if (!E.finA || !E.ui.lettres.tour) { el.style.display = 'none'; return; }
    var s = Math.max(0, Math.ceil((E.finA - Date.now()) / 1000));
    el.style.display = '';
    el.textContent = '⏱ ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    el.classList.toggle('urgent', s <= 10);
  }

  function toucherRack(e) {
    var b = e.target.closest('.lt-tuile');
    if (!b) return;
    var i = +b.getAttribute('data-i'), t = E.ui.lettres.rack[i];
    E.vibrer(12);
    if (E.mode === 'echange') {
      if (E.ech[i]) delete E.ech[i]; else E.ech[i] = true;
      rendre(); return;
    }
    if (t.l === '?') { E.joker = i; rendre(); return; }
    E.choix.push({ i: i });
    changement();
  }
  function toucherJoker(e) {
    var b = e.target.closest('button');
    if (!b) return;
    var l = b.getAttribute('data-l'), i = E.joker;
    E.joker = null;
    if (l) E.choix.push({ i: i, l: l });
    changement();
  }
  function toucherMot(e) {
    var b = e.target.closest('.lt-tuile');
    if (!b) return;
    E.choix.splice(+b.getAttribute('data-k'), 1);
    E.vibrer(12);
    changement();
  }
  function toucherAction(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), o = E.ui.lettres;
    E.vibrer(20);
    if (a !== 'passer') E.passer = false;
    if (a === 'sens') { E.dir = E.dir === 'h' ? 'v' : 'h'; changement(); }
    else if (a === 'eff') { E.choix.pop(); changement(); }
    else if (a === 'mel') {
      for (var k = E.ordre.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), x = E.ordre[k]; E.ordre[k] = E.ordre[r]; E.ordre[r] = x; }
      rendre();
    } else if (a === 'poser') {
      E.envoyer({ t: 'lt', a: 'poser', seq: E.seq, x: E.x, y: E.y, dir: E.dir, tuiles: E.choix });
      b.disabled = true;
    } else if (a === 'ech') { E.mode = 'echange'; E.ech = {}; E.choix = []; envoyerPrepa(); rendre(); }
    else if (a === 'ech-non') { E.mode = 'mot'; rendre(); }
    else if (a === 'ech-ok') { E.envoyer({ t: 'lt', a: 'echanger', idx: Object.keys(E.ech).map(Number) }); b.disabled = true; }
    else if (a === 'passer') {
      if (!E.passer) { E.passer = true; rendre(); return; }
      E.passer = false;
      E.envoyer({ t: 'lt', a: 'passer' });
      b.disabled = true;
    }
  }

  function envoyerPrepa() {
    E.seq++;
    E.envoyer({ t: 'lt', a: 'prepa', seq: E.seq, x: E.x, y: E.y, dir: E.dir, tuiles: E.choix });
  }
  function changement() { E.passer = false; envoyerPrepa(); rendre(); }

  return { afficher: afficher, garder: garder, arreter: arreter };
})();
