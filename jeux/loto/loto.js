/*
 * Le Loto de Noël : loto traditionnel pour toute la famille (jusqu'à 40 téléphones).
 *
 * - Numéros de 1 à 90. Grille = 3 lignes × 9 colonnes, 5 numéros par ligne, colonne 1 = 1 à 9, colonne 2 = 10 à 19… colonne 9 = 80 à 90.
 * - Chacun choisit 1 à 6 grilles sur son téléphone et les garde (enregistrées sur la télé, par téléphone).
 *   On peut en changer entre deux parties seulement.
 * - Un seul tirage, sur la télé. Les numéros se cochent tout seuls et la télé repère les gagnants.
 * - Phases : quine (1 ligne) → double quine (2 lignes sur la même grille) → carton plein ; ou carton plein seul.
 * - Le téléphone qui a lancé le loto est l'animateur : il tire les numéros (ou met le tirage automatique),
 *   continue après un gain, relance une partie, quitte. Bouton OK de la télécommande = tirer / continuer.
 *
 * Téléphone : js/loto-tel.js (ui.loto). Messages téléphone → télé : {t:'lo', a:'nb', n} | {t:'lo', a:'changer'} |
 *   animateur : {t:'lo', a:'mode'|'commencer'|'tirer'|'auto'|'voix'|'continuer'|'nouvelle'|'arreter'|'quitter', v}
 * Hooks de test : window.LOTO_ANIM (durée du tirage en ms), Loto.etat().
 */
var Loto = (function () {
  'use strict';
  var CLE_GRILLES = 'loto-grilles', CLE_PARTIE = 'loto-partie', CLE_REGLAGES = 'loto-reglages';
  var PHASES = {
    quine: { nom: 'la quine', titre: 'QUINE !', lignes: 1, aide: '1 ligne complète' },
    double: { nom: 'la double quine', titre: 'DOUBLE QUINE !', lignes: 2, aide: '2 lignes sur la même grille' },
    carton: { nom: 'le carton plein', titre: 'CARTON PLEIN !', lignes: 3, aide: 'toute la grille' }
  };
  var MODES = { complet: ['quine', 'double', 'carton'], carton: ['carton'] };
  var MAX_GRILLES = 6, MAX_JOUEURS = 40;

  function hasard(n) {
    try { var a = new Uint32Array(1); window.crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); }
  }
  function melanger(t) {
    t = t.slice();
    for (var i = t.length - 1; i > 0; i--) { var k = hasard(i + 1), x = t[i]; t[i] = t[k]; t[k] = x; }
    return t;
  }
  function nouvelleGrille() {
    for (;;) {
      var lignes = [], compte = [0, 0, 0, 0, 0, 0, 0, 0, 0], r, c;
      for (r = 0; r < 3; r++) {
        var cols = melanger([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5);
        lignes.push(cols);
        for (c = 0; c < 5; c++) compte[cols[c]]++;
      }
      if (compte.indexOf(0) !== -1) continue; // chaque colonne a au moins un numéro
      var g = [];
      for (var i = 0; i < 27; i++) g.push(0);
      for (c = 0; c < 9; c++) {
        var min = c === 0 ? 1 : c * 10, max = c === 8 ? 90 : c * 10 + 9, pool = [];
        for (var n = min; n <= max; n++) pool.push(n);
        var pris = melanger(pool).slice(0, compte[c]).sort(function (a, b) { return a - b; }), k = 0;
        for (r = 0; r < 3; r++) if (lignes[r].indexOf(c) !== -1) g[r * 9 + c] = pris[k++];
      }
      return g;
    }
  }
  // Nombre de numéros manquants par ligne.
  function manquesLignes(g, tire) {
    var m = [0, 0, 0];
    for (var i = 0; i < 27; i++) if (g[i] && !tire[g[i]]) m[Math.floor(i / 9)]++;
    return m;
  }
  // Numéros qu'il manque au minimum pour faire `lignes` lignes complètes sur cette grille.
  function manquePour(g, tire, lignes) {
    var m = manquesLignes(g, tire).sort(function (a, b) { return a - b; }), s = 0;
    for (var i = 0; i < lignes; i++) s += m[i];
    return s;
  }

  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function creer(api) {
    var grilles = lire(CLE_GRILLES) || {};          // idTel → [grille, …] (gardées d'une partie à l'autre)
    var reglages = lire(CLE_REGLAGES) || {};
    var S = {
      etape: 'accueil',                              // accueil | tirage | gagne | fin
      mode: reglages.mode === 'carton' ? 'carton' : 'complet',
      auto: reglages.auto || 0,                      // 0 = à la main, sinon secondes entre deux numéros
      voix: reglages.voix !== false,
      phaseIdx: 0, ordre: [], tires: [], gagnants: [], dernierGain: null,
      partie: 0
    };
    var tire = {};             // numéro → true
    var anim = null;           // {debut, n, duree}
    var prochain = 0;          // heure du prochain tirage automatique
    var animIdTel = null;      // l'animateur (téléphone qui a lancé le loto)
    var lanceur = api.lanceur && api.lanceur();
    if (lanceur) animIdTel = lanceur.idTel;
    var ancienMax = api.params().maxJoueurs;
    if (ancienMax < MAX_JOUEURS) api.reglerParam('maxJoueurs', MAX_JOUEURS);

    // Reprise d'une partie interrompue (télé rechargée, sortie du loto par erreur) : moins de 12 h.
    var sauve = lire(CLE_PARTIE);
    if (sauve && sauve.t && Date.now() - sauve.t < 12 * 3600 * 1000 && (sauve.etape === 'tirage' || sauve.etape === 'gagne') && sauve.ordre && sauve.ordre.length === 90) {
      S.mode = sauve.mode; S.phaseIdx = sauve.phaseIdx; S.ordre = sauve.ordre; S.tires = sauve.tires || [];
      S.gagnants = sauve.gagnants || []; S.etape = sauve.etape; S.dernierGain = sauve.dernierGain || null; S.partie = sauve.partie || 1;
      S.tires.forEach(function (n) { tire[n] = true; });
      if (sauve.animIdTel && !animIdTel) animIdTel = sauve.animIdTel;
      setTimeout(function () { api.toast('Partie de loto reprise où elle s\'était arrêtée'); }, 500);
    }

    function sauver() {
      ecrire(CLE_GRILLES, grilles);
      ecrire(CLE_REGLAGES, { mode: S.mode, auto: S.auto, voix: S.voix });
      ecrire(CLE_PARTIE, { t: Date.now(), etape: S.etape, mode: S.mode, phaseIdx: S.phaseIdx, ordre: S.ordre, tires: S.tires,
        gagnants: S.gagnants, dernierGain: S.dernierGain, partie: S.partie, animIdTel: animIdTel });
    }

    function phase() { return MODES[S.mode][Math.min(S.phaseIdx, MODES[S.mode].length - 1)]; }
    function connectes() { return api.joueurs(); }
    function animateur() {
      var tous = connectes(), i;
      for (i = 0; i < tous.length; i++) if (tous[i].idTel === animIdTel) return tous[i];
      return tous[0] || null; // l'animateur est parti : le premier téléphone connecté prend le relais
    }
    function estAnim(j) { var a = animateur(); return !!(a && a.idTel === j.idTel); }
    function grillesDe(j) { return grilles[j.idTel] || null; }
    function peutChanger() { return S.etape === 'accueil' || S.etape === 'fin'; }
    function dernier() { return S.tires.length ? S.tires[S.tires.length - 1] : 0; }

    // ---------- Envoi aux téléphones ----------
    function uiPour(j) {
      var a = animateur(), g = grillesDe(j), ph = phase();
      var gain = S.etape === 'gagne' && S.dernierGain ? S.dernierGain : null;
      var moiGagne = false;
      if (gain) gain.qui.forEach(function (q) { if (q.idTel === j.idTel) moiGagne = true; });
      var nbAvec = 0;
      connectes().forEach(function (x) { if (grillesDe(x)) nbAvec++; });
      return {
        cle: 'loto',
        fond: '#14281f',
        loto: {
          etape: S.etape, mode: S.mode, phase: ph, phaseNom: PHASES[ph].nom, phaseAide: PHASES[ph].aide,
          suivante: MODES[S.mode][S.phaseIdx + 1] ? PHASES[MODES[S.mode][S.phaseIdx + 1]].nom : '',
          tires: S.tires, dernier: anim ? 0 : dernier(), tirage: !!anim, nbTires: S.tires.length,
          grilles: g, max: MAX_GRILLES, peutChanger: peutChanger(),
          animateur: estAnim(j), animNom: a ? a.nom : '', auto: S.auto, voix: S.voix,
          joueursPrets: nbAvec, partie: S.partie,
          gain: gain ? { titre: PHASES[gain.phase].titre, noms: gain.qui.map(function (q) { return q.nom; }), moi: moiGagne } : null,
          gagnants: S.gagnants.map(function (x) { return { phase: PHASES[x.phase].titre, noms: x.qui.map(function (q) { return q.nom; }), numero: x.numero }; })
        }
      };
    }
    function envoyerA(j) { api.envoyer(j, { t: 'ui', ui: uiPour(j) }); }
    function envoyerTous() { connectes().forEach(envoyerA); }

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
      if (!S.voix || !voixFr) return;
      try {
        var u = new SpeechSynthesisUtterance(txt);
        u.lang = voixFr.lang; u.voice = voixFr; u.rate = 0.92;
        speechSynthesis.cancel(); speechSynthesis.speak(u);
      } catch (e) {}
    }
    function fanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { setTimeout(function () { api.son(f, i === 5 ? 0.6 : 0.18); }, i * 140); });
    }

    // ---------- Déroulé ----------
    function commencer() {
      if (S.etape !== 'accueil' && S.etape !== 'fin') return;
      var nums = [];
      for (var n = 1; n <= 90; n++) nums.push(n);
      S.ordre = melanger(nums); S.tires = []; tire = {}; S.phaseIdx = 0; S.gagnants = []; S.dernierGain = null;
      S.etape = 'tirage'; S.partie++;
      prochain = Date.now() + 2500;
      api.son(660, 0.15); setTimeout(function () { api.son(990, 0.25); }, 150);
      parler('C\'est parti ! On joue ' + PHASES[phase()].nom + '.');
      sauver(); envoyerTous();
    }
    function tirer() {
      if (S.etape !== 'tirage' || anim || S.tires.length >= 90) return;
      var duree = typeof window.LOTO_ANIM === 'number' ? window.LOTO_ANIM : 1700;
      anim = { debut: performance.now(), n: S.ordre[S.tires.length], duree: duree };
      envoyerTous();
      roulement();
      setTimeout(reveler, duree);
    }
    function roulement() {
      for (var i = 0; i < 8; i++) setTimeout(function () { if (anim) api.son(300 + hasard(300), 0.04); }, i * 180);
    }
    function reveler() {
      if (!anim) return;
      var n = anim.n;
      anim = null;
      S.tires.push(n); tire[n] = true;
      api.son(880, 0.12); setTimeout(function () { api.son(1320, 0.25); }, 120);
      parler('Le ' + n);
      prochain = Date.now() + S.auto * 1000;
      sauver();
      if (!verifier(n)) {
        if (S.tires.length >= 90) { S.etape = 'fin'; sauver(); }
        envoyerTous();
      }
      // Petite vibration pour ceux qui ont le numéro.
      connectes().forEach(function (j) {
        var gs = grillesDe(j);
        if (gs && gs.some(function (g) { return g.indexOf(n) !== -1; })) api.envoyer(j, { t: 'vibre', ms: 60 });
      });
    }
    // Cherche les gagnants de la phase en cours. Renvoie true s'il y en a (et a déjà tout envoyé).
    function verifier(numero) {
      if (S.etape !== 'tirage') return false;
      var ph = phase(), L = PHASES[ph].lignes, qui = [];
      api.tousLesJoueurs().forEach(function (j) {
        var gs = grillesDe(j);
        if (!gs) return;
        var lesquelles = [];
        gs.forEach(function (g, i) { if (manquePour(g, tire, L) === 0) lesquelles.push(i + 1); });
        if (lesquelles.length) qui.push({ idTel: j.idTel, nom: j.nom, couleur: j.couleur, grilles: lesquelles });
      });
      if (!qui.length) return false;
      S.dernierGain = { phase: ph, qui: qui, numero: numero || dernier(), debut: performance.now() };
      S.gagnants.push({ phase: ph, qui: qui, numero: numero || dernier() });
      S.etape = 'gagne';
      fanfare();
      var noms = qui.map(function (q) { return q.nom; });
      setTimeout(function () { parler(PHASES[ph].titre.replace('!', '') + ' pour ' + noms.join(' et ') + ' !'); }, 900);
      sauver(); envoyerTous();
      connectes().forEach(function (j) {
        var gagne = qui.some(function (q) { return q.idTel === j.idTel; });
        api.envoyer(j, { t: 'vibre', ms: gagne ? [300, 100, 300, 100, 600] : 150 });
      });
      return true;
    }
    function continuer() {
      if (S.etape !== 'gagne') return;
      S.phaseIdx++;
      if (S.phaseIdx >= MODES[S.mode].length) {
        S.etape = 'fin'; S.phaseIdx = MODES[S.mode].length - 1;
        parler('La partie est finie. Bravo à tous !');
        sauver(); envoyerTous();
        return;
      }
      S.etape = 'tirage';
      prochain = Date.now() + Math.max(3, S.auto) * 1000;
      parler('On continue avec ' + PHASES[phase()].nom + '.');
      if (!verifier(dernier())) { sauver(); envoyerTous(); }
    }
    function arreter() {
      if (S.etape === 'accueil') return;
      anim = null;
      S.etape = 'fin';
      sauver(); envoyerTous();
    }
    function nouvelle() {
      if (S.etape !== 'fin') return;
      S.etape = 'accueil'; S.tires = []; tire = {}; S.gagnants = []; S.dernierGain = null; S.phaseIdx = 0;
      sauver(); envoyerTous();
    }

    var minuteur = setInterval(function () {
      if (S.etape === 'tirage' && S.auto && !anim && Date.now() >= prochain) tirer();
    }, 200);

    function message(j, m) {
      if (!m || m.t !== 'lo') return;
      var a = m.a;
      if (a === 'nb') {
        var n = Math.max(1, Math.min(MAX_GRILLES, Math.round(+m.n || 1)));
        if (grillesDe(j) && !peutChanger()) return;
        var gs = [];
        for (var i = 0; i < n; i++) gs.push(nouvelleGrille());
        grilles[j.idTel] = gs;
        api.toast(j.nom + ' joue avec ' + n + ' grille' + (n > 1 ? 's' : ''));
        api.son(700, 0.08);
        sauver(); envoyerTous();
        return;
      }
      if (a === 'changer') {
        if (!peutChanger()) return;
        delete grilles[j.idTel];
        sauver(); envoyerTous();
        return;
      }
      if (!estAnim(j)) return;
      if (a === 'mode' && peutChanger() && MODES[m.v]) { S.mode = m.v; sauver(); envoyerTous(); }
      else if (a === 'commencer') commencer();
      else if (a === 'tirer') tirer();
      else if (a === 'auto') { S.auto = [0, 8, 12, 20].indexOf(+m.v) !== -1 ? +m.v : 0; prochain = Date.now() + 1500; sauver(); envoyerTous(); }
      else if (a === 'voix') { S.voix = !S.voix; sauver(); envoyerTous(); if (S.voix) parler('La voix est activée.'); }
      else if (a === 'continuer') continuer();
      else if (a === 'arreter') arreter();
      else if (a === 'nouvelle') nouvelle();
      else if (a === 'quitter') api.quitter();
    }

    // ---------- Dessin télé ----------
    var qrImg = null, qrLien = '';
    function majQR() {
      var lien = api.lienManette ? api.lienManette() : '';
      if (!lien || lien === qrLien || typeof qrcode === 'undefined') return;
      qrLien = lien;
      try {
        var qr = qrcode(0, 'M'); qr.addData(lien); qr.make();
        qrImg = new Image(); qrImg.src = qr.createDataURL(8, 1);
      } catch (e) { qrImg = null; }
    }
    var flocons = [];
    for (var f = 0; f < 70; f++) flocons.push({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.05, r: 1 + Math.random() * 2.5, p: Math.random() * 6 });
    var confettis = [];
    var temps = 0;
    var POLICE = 'Fredoka, "Trebuchet MS", sans-serif';

    function police(px, gras) { return (gras ? '700 ' : '600 ') + Math.round(px) + 'px ' + POLICE; }
    function rectArrondi(ctx, x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function texte(ctx, t, x, y, px, coul, align, gras) {
      ctx.font = police(px, gras !== false); ctx.fillStyle = coul || '#fff';
      ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
    }
    function fond(ctx, W, H, dt) {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#0d3325'); g.addColorStop(0.55, '#12251d'); g.addColorStop(1, '#4a1020');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      flocons.forEach(function (fl) {
        fl.y += fl.v * dt; if (fl.y > 1.02) { fl.y = -0.02; fl.x = Math.random(); }
        ctx.beginPath(); ctx.arc((fl.x + Math.sin(temps * 0.6 + fl.p) * 0.01) * W, fl.y * H, fl.r * H / 900, 0, 6.29); ctx.fill();
      });
    }
    function boule(ctx, x, y, r, n, coul) {
      var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ff8a8a'); g.addColorStop(0.5, coul || '#d62839'); g.addColorStop(1, '#6a0f1a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 6.29); ctx.fill();
      if (n) texte(ctx, String(n), x, y + r * 0.04, r * (n > 9 ? 0.72 : 0.8), '#1b1b2f', 'center', true);
    }
    function dessinerQR(ctx, x, y, taille, legende) {
      majQR();
      ctx.fillStyle = '#fff'; rectArrondi(ctx, x, y, taille, taille, taille * 0.06); ctx.fill();
      if (qrImg && qrImg.complete) { ctx.imageSmoothingEnabled = false; ctx.drawImage(qrImg, x + taille * 0.04, y + taille * 0.04, taille * 0.92, taille * 0.92); ctx.imageSmoothingEnabled = true; }
      if (legende) texte(ctx, legende, x + taille / 2, y + taille + taille * 0.11, taille * 0.11, '#ffe8a3');
    }
    function puces(ctx, liste, x, y, w, h) {
      // Prénoms en pastilles qui passent à la ligne ; police réduite si beaucoup de monde.
      var px = Math.min(h * 0.3, w * 0.03), lignes;
      for (var essai = 0; essai < 12; essai++) {
        ctx.font = police(px, true);
        var cx = 0, ly = 0, ph = px * 1.9, gap = px * 0.5;
        lignes = 1;
        for (var i = 0; i < liste.length; i++) {
          var lw = ctx.measureText(liste[i].t).width + px * 1.4;
          if (cx + lw > w && cx > 0) { cx = 0; lignes++; }
          cx += lw + gap;
        }
        if (lignes * (ph + gap) <= h) break;
        px *= 0.88;
      }
      ctx.font = police(px, true);
      var cx2 = 0, cy = 0, ph2 = px * 1.9, gap2 = px * 0.5;
      liste.forEach(function (it) {
        var lw = ctx.measureText(it.t).width + px * 1.4;
        if (cx2 + lw > w && cx2 > 0) { cx2 = 0; cy += ph2 + gap2; }
        ctx.globalAlpha = it.pale ? 0.45 : 1;
        ctx.fillStyle = it.c; rectArrondi(ctx, x + cx2, y + cy, lw, ph2, ph2 / 2); ctx.fill();
        texte(ctx, it.t, x + cx2 + lw / 2, y + cy + ph2 / 2 + px * 0.05, px, '#14141f', 'center', true);
        ctx.globalAlpha = 1;
        cx2 += lw + gap2;
      });
    }

    function ecranAccueil(ctx, W, H) {
      texte(ctx, '🎄 Le Loto de Noël 🎄', W / 2, H * 0.09, H * 0.075, '#ffe8a3', 'center', true);
      var q = H * 0.42;
      dessinerQR(ctx, W * 0.06, H * 0.2, q, 'Code : ' + (api.salle ? api.salle() : ''));
      var x = W * 0.06 + q + W * 0.05, w = W - x - W * 0.05;
      var etapes = ['1. Scanne le code avec ton téléphone', '2. Choisis combien de grilles tu veux (1 à 6)', '3. ' + (animateur() ? animateur().nom : 'L\'animateur') + ' lance le tirage'];
      etapes.forEach(function (t, i) { texte(ctx, t, x, H * (0.23 + i * 0.075), H * 0.042, '#fff', 'left', false); });
      texte(ctx, 'On joue : ' + (S.mode === 'complet' ? 'quine → double quine → carton plein' : 'carton plein seulement'), x, H * 0.47, H * 0.036, '#ffd166', 'left', true);
      var liste = [], total = 0;
      connectes().forEach(function (j) {
        var gs = grillesDe(j);
        if (gs) total += gs.length;
        liste.push({ t: j.nom + (gs ? ' · ' + gs.length : ' · …'), c: j.couleur, pale: !gs });
      });
      texte(ctx, liste.length + ' joueur' + (liste.length > 1 ? 's' : '') + ' · ' + total + ' grille' + (total > 1 ? 's' : ''), W * 0.06, H * 0.76, H * 0.04, '#fff', 'left', true);
      puces(ctx, liste, W * 0.06, H * 0.8, W * 0.88, H * 0.17);
      if (S.partie > 0) texte(ctx, 'Partie n° ' + (S.partie + 1), W * 0.94, H * 0.76, H * 0.032, '#ffe8a3', 'right', false);
    }

    function plateau(ctx, x, y, w, h) {
      var c = Math.min(w / 10, h / 9), ox = x + (w - c * 10) / 2, oy = y + (h - c * 9) / 2, d = dernier();
      for (var n = 1; n <= 90; n++) {
        var i = (n - 1) % 10, l = Math.floor((n - 1) / 10), cx = ox + i * c, cy = oy + l * c, m = c * 0.07;
        var sorti = !!tire[n];
        ctx.fillStyle = sorti ? (n === d && !anim ? '#ffd166' : '#d62839') : 'rgba(255,255,255,.07)';
        rectArrondi(ctx, cx + m, cy + m, c - 2 * m, c - 2 * m, c * 0.18); ctx.fill();
        if (n === d && !anim) {
          ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(temps * 6)) + ')'; ctx.lineWidth = c * 0.07;
          rectArrondi(ctx, cx + m, cy + m, c - 2 * m, c - 2 * m, c * 0.18); ctx.stroke();
        }
        texte(ctx, String(n), cx + c / 2, cy + c / 2 + c * 0.03, c * 0.42, sorti ? (n === d && !anim ? '#1b1b2f' : '#fff') : 'rgba(255,255,255,.35)', 'center', sorti);
      }
    }

    function chauffe() {
      // Joueurs à qui il ne manque plus qu'un numéro pour la phase en cours.
      var L = PHASES[phase()].lignes, r = [];
      connectes().forEach(function (j) {
        var gs = grillesDe(j);
        if (gs && gs.some(function (g) { return manquePour(g, tire, L) === 1; })) r.push(j);
      });
      return r;
    }

    function ecranTirage(ctx, W, H) {
      var ph = PHASES[phase()];
      texte(ctx, '🎄 Loto de Noël', W * 0.04, H * 0.07, H * 0.05, '#ffe8a3', 'left', true);
      // Bandeau de la phase
      var bw = W * 0.36, bx = W * 0.5 - bw / 2;
      ctx.fillStyle = '#ffd166'; rectArrondi(ctx, bx, H * 0.03, bw, H * 0.08, H * 0.04); ctx.fill();
      texte(ctx, 'On joue ' + ph.nom.toUpperCase(), W * 0.5, H * 0.072, H * 0.042, '#4a1020', 'center', true);
      texte(ctx, ph.aide, W * 0.5, H * 0.14, H * 0.028, '#ffe8a3', 'center', false);
      var q = H * 0.13;
      dessinerQR(ctx, W - q - W * 0.02, H * 0.02, q, '');

      // Boule du numéro
      var bxC = W * 0.21, byC = H * 0.43, r = Math.min(W * 0.15, H * 0.24);
      if (anim) {
        var p = (performance.now() - anim.debut) / anim.duree;
        var faux = 1 + Math.floor((temps * 23) % 90);
        boule(ctx, bxC + Math.sin(temps * 40) * r * 0.06 * (1 - p), byC + Math.cos(temps * 33) * r * 0.05 * (1 - p), r * (0.85 + 0.1 * p), faux, '#7a7a8c');
        texte(ctx, 'Tirage…', bxC, byC + r * 1.25, H * 0.045, '#fff', 'center', true);
      } else if (dernier()) {
        boule(ctx, bxC, byC, r, dernier());
        texte(ctx, 'Numéro ' + S.tires.length + ' sur 90', bxC, byC + r * 1.25, H * 0.04, '#fff', 'center', false);
      } else {
        boule(ctx, bxC, byC, r, 0, '#7a7a8c');
        texte(ctx, '?', bxC, byC, r * 0.8, '#1b1b2f', 'center', true);
        texte(ctx, S.auto ? 'Premier numéro dans un instant…' : 'L\'animateur tire le premier numéro', bxC, byC + r * 1.25, H * 0.034, '#fff', 'center', false);
      }
      // Derniers numéros
      var derniers = S.tires.slice(anim ? -5 : -6, anim ? undefined : -1).reverse();
      if (derniers.length) {
        texte(ctx, 'Avant :', W * 0.04, H * 0.83, H * 0.032, '#ffe8a3', 'left', false);
        derniers.forEach(function (n, i) { boule(ctx, W * 0.115 + i * H * 0.095, H * 0.83, H * 0.04, n, '#8c2232'); });
      }
      // Ça chauffe
      var ch = S.etape === 'gagne' ? [] : chauffe();
      if (ch.length) {
        var noms = ch.slice(0, 6).map(function (j) { return j.nom; }).join(', ') + (ch.length > 6 ? '…' : '');
        texte(ctx, '🔥 Plus qu\'un numéro pour ' + noms, W * 0.04, H * 0.93, H * 0.033, '#ff9f68', 'left', true);
      }
      plateau(ctx, W * 0.4, H * 0.18, W * 0.57, H * 0.72);
      // Déjà gagné
      if (S.etape === 'gagne') {
        // rien en bas : l'écran du gain a son propre texte
      } else if (S.gagnants.length) {
        var t = S.gagnants.map(function (g) { return PHASES[g.phase].titre.replace(' !', '') + ' : ' + g.qui.map(function (q2) { return q2.nom; }).join(', '); }).join('   ·   ');
        texte(ctx, '🏆 ' + t, W * 0.685, H * 0.95, H * 0.028, '#ffe8a3', 'center', false);
      } else {
        texte(ctx, S.auto ? '⏱ Tirage automatique toutes les ' + S.auto + ' s' : '📱 ' + (animateur() ? animateur().nom : 'L\'animateur') + ' tire les numéros', W * 0.685, H * 0.95, H * 0.028, 'rgba(255,255,255,.6)', 'center', false);
      }
    }

    function ecranGain(ctx, W, H, dt) {
      var gn = S.dernierGain;
      if (!gn) return;
      ctx.fillStyle = 'rgba(10,10,20,.72)'; ctx.fillRect(0, 0, W, H);
      if (confettis.length < 160) for (var k = 0; k < 4; k++) confettis.push({ x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 160, c: ['#ffd166', '#d62839', '#80ed99', '#4cc9f0', '#fff'][hasard(5)], a: Math.random() * 6, t: 0 });
      confettis.forEach(function (c) {
        c.x += c.vx * dt; c.y += c.vy * dt * H / 900; c.a += dt * 5;
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = c.c; ctx.fillRect(-H * 0.006, -H * 0.012, H * 0.012, H * 0.024); ctx.restore();
      });
      confettis = confettis.filter(function (c) { return c.y < H + 20; });
      var e = Math.min(1, (performance.now() - gn.debut) / 500), s = 0.6 + 0.4 * e + Math.sin(temps * 4) * 0.03;
      ctx.save(); ctx.translate(W / 2, H * 0.24); ctx.scale(s, s);
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = H * 0.05;
      texte(ctx, PHASES[gn.phase].titre, 0, 0, H * 0.16, '#ffd166', 'center', true);
      ctx.restore();
      texte(ctx, 'sur le numéro ' + gn.numero, W / 2, H * 0.38, H * 0.04, '#fff', 'center', false);
      var px = gn.qui.length > 6 ? H * 0.045 : H * 0.065;
      gn.qui.forEach(function (q, i) {
        var col = gn.qui.length > 6 ? 2 : 1, ci = i % col, li = Math.floor(i / col);
        var x = col === 1 ? W / 2 : W * (0.3 + ci * 0.4), y = H * 0.5 + li * px * 1.6;
        if (y > H * 0.86) return;
        var t = q.nom + (q.grilles.length && grillesDe({ idTel: q.idTel }) && grillesDe({ idTel: q.idTel }).length > 1 ? '  (grille ' + q.grilles.join(', ') + ')' : '');
        ctx.font = police(px, true);
        var w = ctx.measureText(t).width + px * 1.6;
        ctx.fillStyle = q.couleur; rectArrondi(ctx, x - w / 2, y - px * 0.75, w, px * 1.5, px * 0.75); ctx.fill();
        texte(ctx, t, x, y + px * 0.05, px, '#14141f', 'center', true);
      });
      var suite = MODES[S.mode][S.phaseIdx + 1];
      texte(ctx, (gn.qui.length > 1 ? 'Ex æquo ! ' : '') + (suite ? '📱 ' + (animateur() ? animateur().nom : 'L\'animateur') + ' appuie sur « Continuer » pour jouer ' + PHASES[suite].nom : '📱 ' + (animateur() ? animateur().nom : 'L\'animateur') + ' appuie sur « Continuer » pour finir la partie'),
        W / 2, H * 0.93, H * 0.034, '#ffe8a3', 'center', false);
    }

    function ecranFin(ctx, W, H) {
      texte(ctx, '🎉 Partie terminée ! 🎉', W / 2, H * 0.12, H * 0.08, '#ffd166', 'center', true);
      var y = H * 0.27;
      if (!S.gagnants.length) texte(ctx, 'Pas de gagnant cette fois.', W / 2, y, H * 0.045, '#fff', 'center', false);
      S.gagnants.forEach(function (g) {
        texte(ctx, PHASES[g.phase].titre.replace(' !', ''), W * 0.32, y, H * 0.05, '#ffe8a3', 'right', true);
        texte(ctx, g.qui.map(function (q) { return q.nom; }).join(', ') + '  (n° ' + g.numero + ')', W * 0.35, y, H * 0.05, '#fff', 'left', false);
        y += H * 0.1;
      });
      texte(ctx, S.tires.length + ' numéros tirés', W / 2, H * 0.68, H * 0.035, 'rgba(255,255,255,.7)', 'center', false);
      texte(ctx, 'Entre deux parties, chacun peut changer ses grilles sur son téléphone.', W / 2, H * 0.78, H * 0.035, '#fff', 'center', false);
      texte(ctx, '📱 ' + (animateur() ? animateur().nom : 'L\'animateur') + ' appuie sur « Nouvelle partie »', W / 2, H * 0.87, H * 0.04, '#ffd166', 'center', true);
    }

    // Petit rafraîchissement régulier du « chef » (l'animateur peut changer si son téléphone part).
    var dernierAnim = null;
    var surveille = setInterval(function () {
      var a = animateur(), id = a ? a.idTel : null;
      if (id !== dernierAnim) { dernierAnim = id; envoyerTous(); }
    }, 1500);

    setTimeout(envoyerTous, 50);

    window.Loto.etat = function () {
      return { etape: S.etape, mode: S.mode, phase: phase(), tires: S.tires.slice(), gagnants: S.gagnants, auto: S.auto, grilles: grilles, anim: animateur() && animateur().nom, maxJoueurs: api.params().maxJoueurs };
    };

    return {
      arrivee: function () { envoyerTous(); },
      depart: function () { envoyerTous(); },
      message: message,
      // Seul l'animateur peut quitter le loto avec le bouton Menu du téléphone.
      menu: function (j) {
        if (estAnim(j)) return true;
        api.toast('Seul ' + (animateur() ? animateur().nom : 'l\'animateur') + ' peut arrêter le loto');
        return false;
      },
      touche: function (k) {
        if (k !== 13) return;
        if (S.etape === 'tirage') tirer();
        else if (S.etape === 'gagne') continuer();
        else if (S.etape === 'accueil') commencer();
      },
      image: function (ctx, W, H, dt) {
        temps += dt;
        fond(ctx, W, H, dt);
        if (S.etape === 'accueil') ecranAccueil(ctx, W, H);
        else if (S.etape === 'fin') ecranFin(ctx, W, H);
        else { ecranTirage(ctx, W, H); if (S.etape === 'gagne') ecranGain(ctx, W, H, dt); }
      },
      fin: function () {
        clearInterval(minuteur); clearInterval(surveille);
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
        sauver();
        if (ancienMax < MAX_JOUEURS && api.params().maxJoueurs === MAX_JOUEURS) {
          // On garde la limite haute tant que beaucoup de monde est encore là.
          if (connectes().length <= ancienMax) api.reglerParam('maxJoueurs', ancienMax);
        }
      }
    };
  }

  return { creer: creer, nouvelleGrille: nouvelleGrille, manquePour: manquePour, etat: function () { return null; } };
})();

Console.ajouterJeu({
  id: 'loto',
  nom: 'Le Loto de Noël',
  emoji: '🎱',
  description: 'Le loto pour toute la famille, jusqu\'à 40 téléphones : chacun choisit 1 à 6 grilles et les garde, la télé fait le tirage et coche tout. Quine, double quine, carton plein. Le téléphone qui lance le loto est l\'animateur.',
  min: 1,
  max: 40,
  barre: false,
  perso: true,
  fond: 'linear-gradient(135deg,#0d3325,#d62839)',
  creer: function (api) { return Loto.creer(api); }
});
