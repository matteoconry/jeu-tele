/*
 * Trois Manches : jeu d'équipes original (de 2 à 16 téléphones, pensé pour les grandes tablées).
 *
 * Le principe : un même paquet de cartes est joué trois fois.
 *   Manche 1 « Raconte »   : on fait deviner avec autant de mots qu'on veut, sans passer.
 *   Manche 2 « Un seul mot » : un seul mot par carte, une seule proposition de l'équipe, on peut passer.
 *   Manche 3 « Mime »      : sans parler (mimes et bruitages), on peut passer.
 * Chaque équipe joue à son tour : un orateur fait deviner un maximum de cartes avant la fin du sablier.
 * Seul le téléphone de l'orateur montre la carte. Les adversaires la voient aussi pour surveiller (bouton « Faute ! »).
 * Ceux qui devinent n'ont pas besoin de téléphone : seul l'orateur s'en sert.
 *
 * Messages téléphone → télé : {t:'tm', a, ...} (voir message()). Téléphone : js/manches-tel.js (ui.manches).
 * Hooks de test : MANCHES_VITESSE (accélère les pauses), MANCHES_DUREE (secondes par tour), MANCHES_NB (taille du paquet),
 *   MANCHES_MANCHE (commencer à la manche 1, 2 ou 3), MANCHES_ETAT() (état du jeu).
 */
var MANCHES_JEU = (function () {
  'use strict';
  var MAX_JOUEURS = 16;
  var CLE_VUES = 'manches.vues';
  var EQUIPES = [
    { nom: 'Renards', emoji: '🦊', couleur: '#ff8c42', fonce: '#7a3a12' },
    { nom: 'Hiboux', emoji: '🦉', couleur: '#b49cff', fonce: '#3d2a7a' },
    { nom: 'Loups', emoji: '🐺', couleur: '#4cc9f0', fonce: '#0f4a66' },
    { nom: 'Ours', emoji: '🐻', couleur: '#8ee07a', fonce: '#2a5a1c' }
  ];
  var MANCHES = [
    { nom: 'Raconte', emoji: '🗣️', court: 'Autant de mots que tu veux',
      regle: 'Fais deviner avec autant de mots que tu veux. Interdit de dire le mot, un morceau du mot ou de l\'épeler.',
      bonus: 'Pas de joker : impossible de passer une carte.', passer: false },
    { nom: 'Un seul mot', emoji: '☝️', court: 'Un seul mot par carte',
      regle: 'Un seul mot pour faire deviner chaque carte. L\'équipe n\'a droit qu\'à une seule proposition.',
      bonus: 'Ce sont les mêmes cartes qu\'à la manche 1 : souvenez-vous ! On peut passer.', passer: true },
    { nom: 'Mime', emoji: '🎭', court: 'Sans parler, mime et bruitages',
      regle: 'Plus un mot : on mime, on fait des bruitages, mais on ne parle pas.',
      bonus: 'Toujours les mêmes cartes. On peut passer.', passer: true }
  ];
  var CHOIX = {
    cartes: [20, 30, 40, 50, 60],
    temps: [30, 45, 60, 90],
    equipes: [2, 3, 4],
    mode: ['pioche', 'ecrire', 'mixte'],
    parJoueur: [2, 3, 4, 5]
  };
  var NOMS_MODE = { pioche: 'Cartes du jeu', ecrire: 'Chacun écrit ses cartes', mixte: 'Moitié-moitié' };

  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function melanger(t) {
    t = t.slice();
    for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; }
    return t;
  }
  function cle(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); }
  function pluriel(n, mot, mots) { return n + ' ' + (n > 1 ? (mots || mot + 's') : mot); }

  // Toutes les cartes du jeu, sans doublon (un même mot peut être rangé dans deux familles).
  var TOUTES = (function () {
    var vu = {}, res = [], F = MANCHES_CARTES.cartes;
    Object.keys(F).forEach(function (fam) {
      F[fam].forEach(function (s) {
        var p = s.split('|'), k = cle(p[0]);
        if (vu[k]) return;
        vu[k] = true;
        res.push({ txt: p[0], aide: p[1] || '', fam: fam });
      });
    });
    return res;
  })();

  // ---------- Sons synthétisés ----------
  var SON = (function () {
    var ac = null, actif = function () { return true; };
    function ctx() {
      if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
      if (ac && ac.state === 'suspended') ac.resume();
      return ac;
    }
    function note(f, d, type, vol, quand, glisse) {
      if (!actif()) return;
      var a = ctx(); if (!a) return;
      var t = a.currentTime + (quand || 0), o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.05);
    }
    return {
      actif: function (f) { actif = f; },
      trouve: function () { note(880, 0.12, 'triangle', 0.18); note(1320, 0.22, 'triangle', 0.16, 0.08); },
      passe: function () { note(500, 0.18, 'sine', 0.1, 0, 260); },
      faute: function () { note(180, 0.35, 'square', 0.08); note(150, 0.35, 'square', 0.08, 0.12); },
      tic: function (fort) { note(fort ? 1400 : 1000, 0.05, 'square', fort ? 0.07 : 0.04); },
      buzzer: function () { note(220, 0.7, 'sawtooth', 0.12); note(165, 0.7, 'sawtooth', 0.1, 0.05); },
      go: function () { [523, 659, 784].forEach(function (f, i) { note(f, 0.16, 'triangle', 0.15, i * 0.09); }); },
      manche: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { note(f, 0.3, 'triangle', 0.14, i * 0.12); }); },
      fanfare: function () {
        [[523, 0], [659, 0.15], [784, 0.3], [1047, 0.45], [784, 0.7], [1047, 0.85]].forEach(function (x) { note(x[0], 0.35, 'square', 0.07, x[1]); note(x[0] / 2, 0.35, 'triangle', 0.1, x[1]); });
      },
      clic: function () { note(700, 0.05, 'sine', 0.08); }
    };
  })();

  function creer(api) {
    var V = Math.max(0.05, +window.MANCHES_VITESSE || 1);
    SON.actif(function () { return api.params().son; });
    if (api.params().maxJoueurs < MAX_JOUEURS) api.reglerParam('maxJoueurs', MAX_JOUEURS);

    var lanceur = api.lanceur && api.lanceur(), animId = lanceur ? lanceur.idTel : null;
    var regles = lire('manches.regles') || {};
    var R = {
      cartes: CHOIX.cartes.indexOf(regles.cartes) >= 0 ? regles.cartes : 40,
      temps: CHOIX.temps.indexOf(regles.temps) >= 0 ? regles.temps : 45,
      equipes: CHOIX.equipes.indexOf(regles.equipes) >= 0 ? regles.equipes : 2,
      mode: CHOIX.mode.indexOf(regles.mode) >= 0 ? regles.mode : 'pioche',
      parJoueur: CHOIX.parJoueur.indexOf(regles.parJoueur) >= 0 ? regles.parJoueur : 3
    };
    if (window.MANCHES_NB) R.cartes = +window.MANCHES_NB;

    var S = {
      etape: 'lobby', depuis: now(), manche: 0, paquet: [], pile: [], tourEq: 0, orateur: null, carte: null,
      fin: 0, pause: null, trouvees: [], passees: 0, fautes: 0, pts: [], ecrits: {}, fx: [], dernierTic: -1,
      rattrape: null, raison: '', confettis: []
    };
    var membres = {}, ordre = 0, envoyes = {}, etapeNum = 0;

    function now() { return Date.now(); }
    function connectes() { return api.joueurs(); }
    function joueurDe(id) { var t = connectes(); for (var i = 0; i < t.length; i++) if (t[i].idTel === id) return t[i]; return null; }
    function animateur() { return joueurDe(animId) || connectes()[0] || null; }
    function estAnim(j) { var a = animateur(); return !!(a && j && a.idTel === j.idTel); }
    function liste(e) {
      return Object.keys(membres).map(function (k) { return membres[k]; })
        .filter(function (m) { return (e === undefined || m.eq === e) && !!joueurDe(m.idTel); })
        .sort(function (a, b) { return a.ordre - b.ordre; });
    }
    function fiche(j) {
      var m = membres[j.idTel];
      if (!m) {
        var tailles = [];
        for (var e = 0; e < R.equipes; e++) tailles.push(liste(e).length);
        var eq = tailles.indexOf(Math.min.apply(null, tailles));
        // Arrivé en cours de partie : il passe après ceux qui n'ont pas encore joué dans son équipe.
        var deja = liste(eq), tours = deja.length ? Math.min.apply(null, deja.map(function (x) { return x.tours; })) : 0;
        m = membres[j.idTel] = { idTel: j.idTel, eq: eq, ordre: ordre++, fait: 0, tours: S && S.etape !== 'lobby' ? tours : 0 };
      }
      if (m.eq >= R.equipes) m.eq = m.ordre % R.equipes;
      m.nom = j.nom; m.couleur = j.couleur;
      return m;
    }
    function repartir() {
      // Changement du nombre d'équipes : les joueurs des équipes supprimées vont dans les plus petites.
      liste().forEach(function (m) {
        if (m.eq < R.equipes) return;
        var t = []; for (var e = 0; e < R.equipes; e++) t.push(liste(e).length);
        m.eq = t.indexOf(Math.min.apply(null, t));
      });
    }
    function melangerEquipes() {
      melanger(liste()).forEach(function (m, k) { m.eq = k % R.equipes; });
    }
    function equipesPretes() {
      for (var e = 0; e < R.equipes; e++) if (!liste(e).length) return false;
      return true;
    }
    connectes().forEach(fiche);

    // ---------- Paquet ----------
    function piocher(n) {
      var vues = lire(CLE_VUES) || [];
      var neuves = melanger(TOUTES.filter(function (c) { return vues.indexOf(cle(c.txt)) === -1; }));
      if (neuves.length < n) { vues = []; neuves = neuves.concat(melanger(TOUTES.filter(function (c) { return neuves.indexOf(c) === -1; }))); }
      var res = neuves.slice(0, n);
      res.forEach(function (c) { vues.push(cle(c.txt)); });
      ecrire(CLE_VUES, vues);
      return res;
    }
    function construirePaquet() {
      var cartes = [], vu = {};
      function ajouter(c) { var k = cle(c.txt); if (!k || vu[k]) return; vu[k] = true; cartes.push(c); }
      if (R.mode !== 'pioche') {
        Object.keys(S.ecrits).forEach(function (id) {
          S.ecrits[id].forEach(function (t) { ajouter({ txt: t, aide: 'carte de ' + ((membres[id] && membres[id].nom) || '?'), fam: 'perso', ecrite: true, auteur: id }); });
        });
      }
      var voulu = R.mode === 'ecrire' ? Math.max(20, cartes.length) : (R.mode === 'mixte' ? Math.max(R.cartes, cartes.length + 10) : R.cartes);
      if (cartes.length < voulu) piocher(voulu - cartes.length + 10).forEach(function (c) { if (cartes.length < voulu) ajouter(c); });
      S.paquet = melanger(cartes).map(function (c, i) { c.id = i + 1; return c; });
    }

    // ---------- Déroulé ----------
    function aller(etape) { S.etape = etape; S.depuis = now(); etapeNum++; majTel(); }
    function lancerPartie() {
      if (!equipesPretes()) { api.toast('Il faut au moins un téléphone dans chaque équipe'); return; }
      ecrire('manches.regles', R);
      S.pts = []; for (var e = 0; e < R.equipes; e++) S.pts.push([0, 0, 0]);
      liste().forEach(function (m) { m.fait = 0; m.tours = 0; });
      S.manche = Math.max(0, Math.min(2, (+window.MANCHES_MANCHE || 1) - 1));
      S.tourEq = Math.floor(Math.random() * R.equipes);
      if (R.mode === 'pioche') { construirePaquet(); debutManche(); }
      else { S.ecrits = {}; aller('ecriture'); }
    }
    function finEcriture() { construirePaquet(); debutManche(); }
    function debutManche() {
      S.pile = melanger(S.paquet.map(function (c) { return c.id; }));
      SON.manche();
      aller('intro');
    }
    function carte(id) { for (var i = 0; i < S.paquet.length; i++) if (S.paquet[i].id === id) return S.paquet[i]; return null; }
    function prochainOrateur() {
      var l = liste(S.tourEq);
      if (!l.length) return null;
      // Celui de l'équipe qui a fait le moins de tours (à égalité : l'ordre d'arrivée) : tout le monde passe à son tour.
      l.sort(function (a, b) { return a.tours - b.tours || a.ordre - b.ordre; });
      return l[0];
    }
    function preparerTour() {
      // Équipe sans téléphone (tout le monde est parti) : on passe à la suivante.
      for (var k = 0; k < R.equipes && !liste(S.tourEq).length; k++) S.tourEq = (S.tourEq + 1) % R.equipes;
      var o = prochainOrateur();
      S.orateur = o ? o.idTel : null;
      S.trouvees = []; S.passees = 0; S.fautes = 0; S.carte = null; S.pause = null; S.rattrape = null;
      aller('attente');
    }
    function demarrerTour() {
      var m = membres[S.orateur];
      if (m) m.tours++;
      S.fin = now() + dureeTour() * 1000;
      S.dernierTic = -1;
      S.carte = S.pile[0];
      SON.go();
      aller('tour');
    }
    function dureeTour() { return +window.MANCHES_DUREE || R.temps; }
    function reste() {
      if (S.pause) return S.pause.reste;
      return Math.max(0, (S.fin - now()) / 1000);
    }
    function trouve(parQui) {
      var c = carte(S.carte);
      if (!c) return;
      S.pile.shift();
      S.trouvees.push(c.id);
      S.pts[S.tourEq][S.manche]++;
      var m = membres[S.orateur]; if (m) m.fait++;
      SON.trouve();
      S.fx.push({ type: 'trouve', t0: now(), txt: c.txt });
      if (!S.pile.length) { finTour('vide'); return; }
      S.carte = S.pile[0];
      majTel();
    }
    function remettre(type, qui) {
      if (S.pile.length > 1) S.pile.push(S.pile.shift());
      S.carte = S.pile[0];
      if (type === 'faute') { S.fautes++; SON.faute(); S.fx.push({ type: 'faute', t0: now(), txt: qui }); }
      else { S.passees++; SON.passe(); S.fx.push({ type: 'passe', t0: now() }); }
      majTel();
    }
    function finTour(raison) {
      S.raison = raison;
      if (raison === 'temps') {
        SON.buzzer();
        S.rattrape = { carte: S.carte, fin: now() + 7000 };
        aller('rattrapage');
        return;
      }
      aller('bilanTour');
    }
    function rattrapage(oui) {
      if (S.etape !== 'rattrapage') return;
      if (oui && S.carte === S.rattrape.carte) trouve();
      if (S.etape === 'rattrapage') aller('bilanTour');
    }
    function apresBilan() {
      S.tourEq = (S.tourEq + 1) % R.equipes;
      if (!S.pile.length) aller('bilanManche');
      else preparerTour();
    }
    function mancheSuivante() {
      if (S.manche >= 2) { SON.fanfare(); lancerConfettis(); aller('fin'); return; }
      S.manche++;
      debutManche();
    }
    function totaux() { return S.pts.map(function (p) { return p[0] + p[1] + p[2]; }); }
    function classement() {
      var t = totaux();
      return t.map(function (v, e) { return { e: e, pts: v }; }).sort(function (a, b) { return b.pts - a.pts; });
    }

    // Boucle de logique (indépendante de l'affichage).
    var minuteur = setInterval(function () {
      var t = now(), d = (t - S.depuis) / 1000;
      if (S.etape === 'intro' && d > 7 * V) preparerTour();
      else if (S.etape === 'tour') {
        if (S.pause) return;
        var r = reste();
        var s = Math.ceil(r);
        if (s !== S.dernierTic && s <= 10 && s > 0) { S.dernierTic = s; SON.tic(s <= 5); }
        if (r <= 0) finTour('temps');
      } else if (S.etape === 'rattrapage' && t > S.rattrape.fin) rattrapage(false);
      else if (S.etape === 'bilanTour' && d > 6 * V) apresBilan();
      else if (S.etape === 'ecriture' && R.mode !== 'pioche') {
        // Tout le monde a fini : on continue tout seul.
        var l = liste();
        if (l.length && l.every(function (m) { return (S.ecrits[m.idTel] || []).length >= R.parJoueur; }) && d > 1) finEcriture();
      }
      // Le temps défile sur les téléphones : on renvoie l'écran de temps en temps pour rester calé.
    }, 100);

    // ---------- Téléphones ----------
    function uiPour(j) {
      var m = fiche(j), MA = MANCHES[S.manche], o = membres[S.orateur];
      var L = {
        etape: S.etape, anim: estAnim(j), eq: m.eq, manche: S.manche + 1, mancheNom: MA.nom, mancheEmoji: MA.emoji, regle: MA.court,
        equipes: [], regles: { cartes: R.cartes, temps: R.temps, equipes: R.equipes, mode: R.mode, parJoueur: R.parJoueur },
        choix: CHOIX, nomsMode: NOMS_MODE, pret: equipesPretes(), pile: S.pile.length, total: S.paquet.length, n: etapeNum
      };
      for (var e = 0; e < R.equipes; e++) {
        L.equipes.push({ nom: EQUIPES[e].nom, emoji: EQUIPES[e].emoji, couleur: EQUIPES[e].couleur,
          membres: liste(e).map(function (x) { return x.nom; }), pts: S.pts[e] ? S.pts[e][0] + S.pts[e][1] + S.pts[e][2] : 0 });
      }
      if (o) { L.orateur = o.nom; L.orateurEq = o.eq; L.moiOrateur = o.idTel === j.idTel; }
      if (S.etape === 'ecriture') {
        L.ecrits = (S.ecrits[j.idTel] || []).slice();
        L.parJoueur = R.parJoueur;
        L.finis = liste().filter(function (x) { return (S.ecrits[x.idTel] || []).length >= R.parJoueur; }).length;
        L.nb = liste().length;
      }
      if (S.etape === 'tour' || S.etape === 'rattrapage') {
        L.role = L.moiOrateur ? 'orateur' : (o && o.eq === m.eq ? 'equipe' : 'adverse');
        var c = carte(S.etape === 'rattrapage' ? S.rattrape.carte : S.carte);
        if (c && L.role !== 'equipe') {
          var f = MANCHES_CARTES.familles[c.fam] || { emoji: '🃏', nom: '' };
          L.carte = { id: c.id, txt: c.txt, aide: c.aide, fam: c.ecrite ? '✍️ Carte écrite' : f.emoji + ' ' + f.nom };
        }
        L.reste = Math.round(reste() * 10) / 10;
        L.duree = dureeTour();
        L.trouves = S.trouvees.length;
        L.passer = MA.passer;
        L.pause = !!S.pause;
        if (S.etape === 'rattrapage') L.rattrape = Math.max(0, Math.round((S.rattrape.fin - now()) / 1000));
      }
      if (S.etape === 'bilanTour') { L.trouves = S.trouvees.length; L.mots = S.trouvees.map(function (id) { return carte(id).txt; }); }
      if (S.etape === 'bilanManche' || S.etape === 'fin') {
        L.scores = S.pts.map(function (p) { return p.slice(); });
        L.classement = classement();
        if (S.etape === 'fin') { var b = meilleur(); L.meilleur = b ? b.nom + ' (' + pluriel(b.fait, 'carte') + ')' : ''; L.moiFait = m.fait; }
      }
      return { manches: L, cle: 'tm' + etapeNum + '-' + S.carte + '-' + S.trouvees.length + '-' + S.passees + '-' + S.fautes + (S.pause ? 'p' : ''), fond: '#1a0f1f' };
    }
    function meilleur() {
      var l = Object.keys(membres).map(function (k) { return membres[k]; }).filter(function (m) { return m.fait > 0; });
      l.sort(function (a, b) { return b.fait - a.fait; });
      return l[0] || null;
    }
    function majTel(force) {
      connectes().forEach(function (j) {
        var ui = uiPour(j), sig = JSON.stringify(ui);
        if (!force && envoyes[j.idTel] === sig) return;
        envoyes[j.idTel] = sig;
        api.envoyer(j, { t: 'ui', ui: ui });
      });
    }
    function pauseSiAbsent() {
      // L'orateur attendu est parti avant de commencer : on prend le suivant de son équipe.
      if (S.etape === 'attente' && S.orateur && !joueurDe(S.orateur)) { preparerTour(); return; }
      if (S.etape !== 'tour') return;
      var absent = !joueurDe(S.orateur);
      if (absent && !S.pause) { S.pause = { reste: reste() }; majTel(); }
      else if (!absent && S.pause) { S.fin = now() + S.pause.reste * 1000; S.pause = null; majTel(); }
    }

    function message(j, m) {
      if (!m || m.t !== 'tm') return;
      var mb = fiche(j), anim = estAnim(j);
      switch (m.a) {
        case 'equipe':
          if (S.etape !== 'lobby' && S.etape !== 'fin') return;
          if (m.n >= 0 && m.n < R.equipes) { mb.eq = m.n; SON.clic(); majTel(); }
          return;
        case 'regle':
          if (!anim || S.etape !== 'lobby' || !CHOIX[m.k] || CHOIX[m.k].indexOf(m.v) === -1) return;
          R[m.k] = m.v;
          if (m.k === 'equipes') repartir();
          ecrire('manches.regles', R);
          SON.clic(); majTel();
          return;
        case 'melanger':
          if (anim && S.etape === 'lobby') { melangerEquipes(); SON.clic(); majTel(); }
          return;
        case 'lancer':
          if (anim && S.etape === 'lobby') lancerPartie();
          return;
        case 'mot':
          if (S.etape !== 'ecriture') return;
          var l = S.ecrits[j.idTel] = S.ecrits[j.idTel] || [];
          var txt = String(m.texte || '').replace(/\s+/g, ' ').trim().slice(0, 40);
          if (txt && l.length < R.parJoueur) { l.push(txt); SON.clic(); majTel(); }
          return;
        case 'effacer':
          if (S.etape === 'ecriture' && S.ecrits[j.idTel]) { S.ecrits[j.idTel].splice(+m.i, 1); majTel(); }
          return;
        case 'forcer':
          if (anim && S.etape === 'ecriture') finEcriture();
          return;
        case 'go':
          if (S.etape === 'attente' && (j.idTel === S.orateur || anim)) demarrerTour();
          return;
        case 'sauter':
          // Le meneur fait passer le tour d'un orateur absent ou qui ne veut pas jouer.
          if (!anim) return;
          if (S.etape === 'attente') { var mo = membres[S.orateur]; if (mo) mo.tours++; preparerTour(); }
          else if (S.etape === 'tour') finTour('saute');
          return;
        case 'trouve':
          if (S.etape === 'tour' && j.idTel === S.orateur && !S.pause && m.c === S.carte) trouve();
          return;
        case 'passe':
          if (S.etape === 'tour' && j.idTel === S.orateur && !S.pause && m.c === S.carte && MANCHES[S.manche].passer) remettre('passe');
          return;
        case 'faute':
          if (S.etape === 'tour' && !S.pause && m.c === S.carte && membres[S.orateur] && mb.eq !== membres[S.orateur].eq) remettre('faute', j.nom);
          return;
        case 'rattrape':
          if (S.etape === 'rattrapage' && (j.idTel === S.orateur || anim)) rattrapage(!!m.oui);
          return;
        case 'suite':
          if (!anim) return;
          if (S.etape === 'intro') preparerTour();
          else if (S.etape === 'bilanTour') apresBilan();
          else if (S.etape === 'bilanManche') mancheSuivante();
          return;
        case 'rejouer':
          if (anim && S.etape === 'fin') { S.confettis = []; aller('lobby'); }
          return;
        case 'menu':
          if (anim) api.quitter();
          return;
      }
    }

    // ---------- Affichage télé ----------
    var BW = 1920, BH = 1080, temps = 0;
    function rr(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function police(t, g) { return (g || 700) + ' ' + Math.round(t) + 'px Fredoka, "Segoe UI", sans-serif'; }
    function texte(ctx, s, x, y, t, coul, al, g, maxL) {
      ctx.font = police(t, g);
      if (maxL) { var tt = t; while (tt > 14 && ctx.measureText(s).width > maxL) { tt -= 2; ctx.font = police(tt, g); } }
      ctx.fillStyle = coul || '#fff'; ctx.textAlign = al || 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s, x, y);
    }
    function lignes(ctx, s, larg, t, g) {
      ctx.font = police(t, g);
      var mots = String(s).split(' '), res = [], l = '';
      mots.forEach(function (m) { var e = l ? l + ' ' + m : m; if (ctx.measureText(e).width > larg && l) { res.push(l); l = m; } else l = e; });
      if (l) res.push(l);
      return res;
    }
    function paragraphe(ctx, s, x, y, larg, t, coul, g, inter) {
      var ls = lignes(ctx, s, larg, t, g);
      ls.forEach(function (l, i) { texte(ctx, l, x, y + i * t * (inter || 1.3), t, coul, 'center', g); });
      return ls.length * t * (inter || 1.3);
    }

    // Décor : une scène de théâtre (rideaux, projecteurs, plancher).
    var decor = null;
    function fabriquerDecor() {
      var c = document.createElement('canvas'); c.width = BW; c.height = BH;
      var g = c.getContext('2d');
      var fond = g.createRadialGradient(BW / 2, BH * 0.35, 80, BW / 2, BH * 0.45, BW * 0.75);
      fond.addColorStop(0, '#3a2347'); fond.addColorStop(0.6, '#1d1027'); fond.addColorStop(1, '#0c0612');
      g.fillStyle = fond; g.fillRect(0, 0, BW, BH);
      // Plancher
      var pl = g.createLinearGradient(0, BH * 0.8, 0, BH);
      pl.addColorStop(0, '#5a3418'); pl.addColorStop(1, '#2a160a');
      g.fillStyle = pl; g.fillRect(0, BH * 0.82, BW, BH * 0.18);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
      for (var i = -20; i < 40; i++) { g.beginPath(); g.moveTo(BW / 2 + i * 70, BH * 0.82); g.lineTo(BW / 2 + i * 150, BH); g.stroke(); }
      g.fillStyle = 'rgba(255,210,140,.18)'; g.fillRect(0, BH * 0.82, BW, 4);
      // Rideaux
      function rideau(x0, sens) {
        for (var k = 0; k < 7; k++) {
          var x = x0 + sens * k * 34, gr = g.createLinearGradient(x, 0, x + 34 * sens, 0);
          gr.addColorStop(0, '#5c0b18'); gr.addColorStop(0.5, '#b3203a'); gr.addColorStop(1, '#4a0812');
          g.fillStyle = gr;
          g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 34 * sens, 0);
          g.quadraticCurveTo(x + 40 * sens, BH * 0.5, x + 26 * sens + sens * k * 6, BH); g.lineTo(x - 6 * sens + sens * k * 6, BH);
          g.quadraticCurveTo(x - 4 * sens, BH * 0.5, x, 0); g.fill();
        }
      }
      rideau(0, 1); rideau(BW, -1);
      // Lambrequin en haut
      var lb = g.createLinearGradient(0, 0, 0, 90);
      lb.addColorStop(0, '#7a0f22'); lb.addColorStop(1, '#a51c34');
      g.fillStyle = lb; g.beginPath(); g.moveTo(0, 0); g.lineTo(BW, 0); g.lineTo(BW, 60);
      for (var x = BW; x >= 0; x -= 120) g.quadraticCurveTo(x - 60, 110, x - 120, 60);
      g.closePath(); g.fill();
      g.strokeStyle = '#e8b84a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 60);
      for (x = 0; x <= BW; x += 120) g.quadraticCurveTo(x + 60, 110, x + 120, 60);
      g.stroke();
      decor = c;
    }
    function projecteur(ctx, x, y, r, coul, a) {
      var gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, coul); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }

    function sablier(ctx, x, y, h, part, coul, alerte) {
      var w = h * 0.62, cou = h * 0.04;
      ctx.save(); ctx.translate(x, y);
      if (alerte) { var sc = 1 + 0.03 * Math.sin(temps * 14); ctx.scale(sc, sc); }
      // Montants en bois
      ctx.fillStyle = '#6b3d1c'; rr(ctx, -w / 2 - 30, -h / 2 - 34, w + 60, 30, 10); ctx.fill(); rr(ctx, -w / 2 - 30, h / 2 + 4, w + 60, 30, 10); ctx.fill();
      ctx.fillStyle = '#8a5229'; ctx.fillRect(-w / 2 - 22, -h / 2, 14, h); ctx.fillRect(w / 2 + 8, -h / 2, 14, h);
      // Verre
      function verre() {
        ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2);
        ctx.bezierCurveTo(-w / 2, -h * 0.1, -cou, -h * 0.06, -cou, 0);
        ctx.bezierCurveTo(-cou, h * 0.06, -w / 2, h * 0.1, -w / 2, h / 2);
        ctx.lineTo(w / 2, h / 2);
        ctx.bezierCurveTo(w / 2, h * 0.1, cou, h * 0.06, cou, 0);
        ctx.bezierCurveTo(cou, -h * 0.06, w / 2, -h * 0.1, w / 2, -h / 2);
        ctx.closePath();
      }
      ctx.fillStyle = 'rgba(200,230,255,.1)'; verre(); ctx.fill();
      ctx.save(); verre(); ctx.clip();
      var sable = alerte ? '#ff5d5d' : coul;
      // Haut : le sable descend.
      var hh = h / 2 * Math.sqrt(Math.max(0, part));
      ctx.fillStyle = sable;
      ctx.fillRect(-w / 2, -hh, w, hh);
      // Bas : un tas qui monte.
      var hb = h / 2 * (1 - Math.sqrt(Math.max(0, part))) * 0.92;
      ctx.beginPath(); ctx.moveTo(-w / 2, h / 2); ctx.lineTo(-w / 2, h / 2 - hb * 0.7);
      ctx.quadraticCurveTo(0, h / 2 - hb * 1.5, w / 2, h / 2 - hb * 0.7); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.fill();
      if (part > 0 && part < 1) { ctx.fillRect(-3, -4, 6, h / 2 - hb + 4); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(230,245,255,.75)'; ctx.lineWidth = 5; verre(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-w / 2 + 16, -h / 2 + 20); ctx.lineTo(-w / 2 + 22, -h * 0.18); ctx.stroke();
      ctx.restore();
    }

    function bandeauScores(ctx) {
      var n = R.equipes, larg = 300, x0 = BW / 2 - (n * larg + (n - 1) * 20) / 2, t = totaux();
      for (var e = 0; e < n; e++) {
        var E = EQUIPES[e], x = x0 + e * (larg + 20), joue = (S.etape === 'tour' || S.etape === 'attente' || S.etape === 'rattrapage') && S.tourEq === e;
        ctx.fillStyle = joue ? E.couleur : 'rgba(0,0,0,.55)';
        rr(ctx, x, 118, larg, 74, 22); ctx.fill();
        ctx.strokeStyle = E.couleur; ctx.lineWidth = 4; ctx.stroke();
        texte(ctx, E.emoji + ' ' + E.nom, x + 24, 155, 32, joue ? '#1a0f1f' : '#fff', 'left', 700, 190);
        texte(ctx, String(t[e] || 0), x + larg - 26, 155, 44, joue ? '#1a0f1f' : E.couleur, 'right', 700);
      }
      texte(ctx, MANCHES[S.manche].emoji + ' Manche ' + (S.manche + 1) + ' · ' + MANCHES[S.manche].nom, BW - 150, 40, 30, '#ffe3a3', 'right', 600);
    }
    function titreJeu(ctx, y, t) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,190,80,.6)'; ctx.shadowBlur = 30;
      texte(ctx, '⏳ Trois Manches', BW / 2, y, t, '#ffd27a', 'center', 700);
      ctx.restore();
    }
    function puces(ctx, noms, x, y, larg, coul) {
      // Prénoms en pastilles sur plusieurs lignes, centrées.
      ctx.font = police(28, 600);
      var lignesP = [[]], lw = [0];
      noms.forEach(function (n) {
        var w = ctx.measureText(n).width + 40;
        if (lw[lw.length - 1] + w > larg && lignesP[lignesP.length - 1].length) { lignesP.push([]); lw.push(0); }
        lignesP[lignesP.length - 1].push({ n: n, w: w }); lw[lw.length - 1] += w + 12;
      });
      lignesP.forEach(function (l, i) {
        var xx = x - (lw[i] - 12) / 2;
        l.forEach(function (p) {
          ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(ctx, xx, y + i * 56, p.w, 46, 23); ctx.fill();
          ctx.strokeStyle = coul; ctx.lineWidth = 2; ctx.stroke();
          texte(ctx, p.n, xx + p.w / 2, y + i * 56 + 24, 28, '#fff', 'center', 600);
          xx += p.w + 12;
        });
      });
    }

    function ecranLobby(ctx) {
      titreJeu(ctx, 190, 110);
      texte(ctx, 'Le même paquet de cartes, joué trois fois. Seul celui qui fait deviner a besoin de son téléphone.', BW / 2, 285, 32, '#f3dcc0', 'center', 500);
      for (var k = 0; k < 3; k++) {
        var M = MANCHES[k], x = BW / 2 - 690 + k * 470, y = 340;
        ctx.fillStyle = 'rgba(255,245,225,.95)'; rr(ctx, x, y, 440, 190, 26); ctx.fill();
        texte(ctx, M.emoji, x + 70, y + 70, 64);
        texte(ctx, 'Manche ' + (k + 1), x + 130, y + 50, 26, '#8a4b2a', 'left', 600);
        texte(ctx, M.nom, x + 130, y + 90, 40, '#2a1420', 'left', 700, 290);
        texte(ctx, M.court, x + 220, y + 150, 26, '#5a3a45', 'center', 500, 400);
      }
      var n = R.equipes, larg = Math.min(420, (1500 - (n - 1) * 30) / n), x0 = BW / 2 - (n * larg + (n - 1) * 30) / 2;
      for (var e = 0; e < n; e++) {
        var E = EQUIPES[e], xe = x0 + e * (larg + 30), l = liste(e);
        ctx.fillStyle = 'rgba(0,0,0,.45)'; rr(ctx, xe, 570, larg, 330, 28); ctx.fill();
        ctx.strokeStyle = E.couleur; ctx.lineWidth = 5; ctx.stroke();
        texte(ctx, E.emoji + ' ' + E.nom, xe + larg / 2, 618, 44, E.couleur, 'center', 700);
        if (l.length) puces(ctx, l.map(function (m) { return m.nom; }), xe + larg / 2, 660, larg - 30, E.couleur);
        else texte(ctx, 'Personne pour l\'instant', xe + larg / 2, 700, 26, 'rgba(255,255,255,.5)', 'center', 500);
      }
      var a = animateur();
      var info = pluriel(R.mode === 'ecrire' ? R.parJoueur : R.cartes, R.mode === 'ecrire' ? 'carte écrite par joueur' : 'carte', R.mode === 'ecrire' ? 'cartes écrites par joueur' : 'cartes') + ' · ' + R.temps + ' s par tour · ' + NOMS_MODE[R.mode];
      texte(ctx, info, BW / 2, 950, 30, '#ffd27a', 'center', 600);
      texte(ctx, (a ? a.nom + ' (le meneur) règle et lance la partie' : 'Le meneur lance la partie') + ' · chacun peut changer d\'équipe sur son téléphone', BW / 2, 1010, 28, '#f3dcc0', 'center', 500);
    }
    function ecranEcriture(ctx) {
      titreJeu(ctx, 160, 70);
      texte(ctx, '✍️ Chacun écrit ses cartes en secret', BW / 2, 270, 60, '#fff', 'center', 700);
      texte(ctx, pluriel(R.parJoueur, 'carte') + ' par joueur : des personnes célèbres, des personnages, des objets… connus de tous !', BW / 2, 345, 32, '#f3dcc0', 'center', 500);
      var l = liste(), col = Math.min(4, Math.max(1, l.length)), lg = 400, x0 = BW / 2 - (col * lg + (col - 1) * 20) / 2;
      l.forEach(function (m, i) {
        var x = x0 + (i % col) * (lg + 20), y = 420 + Math.floor(i / col) * 100, nb = (S.ecrits[m.idTel] || []).length, ok = nb >= R.parJoueur;
        ctx.fillStyle = ok ? 'rgba(128,237,153,.25)' : 'rgba(0,0,0,.45)'; rr(ctx, x, y, lg, 80, 20); ctx.fill();
        ctx.strokeStyle = EQUIPES[m.eq].couleur; ctx.lineWidth = 3; ctx.stroke();
        texte(ctx, m.nom, x + 24, y + 40, 32, '#fff', 'left', 600, 230);
        texte(ctx, ok ? '✅' : nb + ' / ' + R.parJoueur, x + lg - 24, y + 40, 32, ok ? '#80ed99' : '#ffd27a', 'right', 700);
      });
      texte(ctx, 'On commence dès que tout le monde a fini (ou quand le meneur le décide).', BW / 2, 1000, 28, '#f3dcc0', 'center', 500);
    }
    function ecranIntro(ctx) {
      var M = MANCHES[S.manche], d = (now() - S.depuis) / 1000, a = Math.min(1, d / 0.6), sc = 0.6 + 0.4 * (1 - Math.pow(1 - a, 3));
      projecteur(ctx, BW / 2, 520, 700, 'rgba(255,230,170,.35)', 1);
      ctx.save(); ctx.translate(BW / 2, 520); ctx.scale(sc, sc);
      texte(ctx, 'Manche ' + (S.manche + 1), 0, -300, 60, '#ffd27a', 'center', 600);
      texte(ctx, M.emoji, 0, -150, 180);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 20;
      texte(ctx, M.nom, 0, 20, 130, '#fff', 'center', 700); ctx.restore();
      paragraphe(ctx, M.regle, 0, 150, 1300, 40, '#f8e9d4', 500);
      texte(ctx, M.bonus, 0, 290, 34, '#ffd27a', 'center', 600, 1500);
      ctx.restore();
      bandeauScores(ctx);
    }
    function ecranAttente(ctx) {
      var o = membres[S.orateur], E = EQUIPES[S.tourEq], M = MANCHES[S.manche];
      projecteur(ctx, BW / 2, 560, 620, E.couleur, 0.35 + 0.08 * Math.sin(temps * 3));
      bandeauScores(ctx);
      texte(ctx, E.emoji, BW / 2, 370, 170);
      texte(ctx, 'Au tour des ' + E.nom, BW / 2, 510, 48, E.couleur, 'center', 600);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 20;
      texte(ctx, o ? 'À toi, ' + o.nom + ' !' : 'Personne dans l\'équipe…', BW / 2, 610, 110, '#fff', 'center', 700, 1500); ctx.restore();
      texte(ctx, M.emoji + ' ' + M.nom + ' : ' + M.court, BW / 2, 735, 40, '#ffe3a3', 'center', 600);
      var b = 0.6 + 0.4 * Math.sin(temps * 4);
      ctx.globalAlpha = b; texte(ctx, '▶ Appuie sur « C\'est parti » sur ton téléphone', BW / 2, 830, 38, '#fff', 'center', 600); ctx.globalAlpha = 1;
      texte(ctx, '🃏 ' + pluriel(S.pile.length, 'carte restante', 'cartes restantes') + ' dans cette manche · ' + dureeTour() + ' s', BW / 2, 940, 32, '#f3dcc0', 'center', 500);
    }
    function ecranTour(ctx) {
      var o = membres[S.orateur], E = EQUIPES[S.tourEq], M = MANCHES[S.manche], r = reste(), part = r / dureeTour();
      var alerte = r <= 10 && S.etape === 'tour';
      projecteur(ctx, BW / 2, 600, 560, alerte ? 'rgba(255,80,80,.6)' : E.couleur, 0.32);
      bandeauScores(ctx);
      // Sablier au centre
      sablier(ctx, BW / 2, 600, 520, S.etape === 'rattrapage' ? 0 : part, '#ffd27a', alerte);
      texte(ctx, S.etape === 'rattrapage' ? '0' : String(Math.ceil(r)), BW / 2, 940, 110, alerte ? '#ff6b6b' : '#fff', 'center', 700);
      // À gauche : l'orateur
      ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(ctx, 250, 270, 520, 520, 30); ctx.fill();
      ctx.strokeStyle = E.couleur; ctx.lineWidth = 5; ctx.stroke();
      texte(ctx, E.emoji, 510, 360, 100);
      texte(ctx, o ? o.nom : '?', 510, 470, 58, '#fff', 'center', 700, 480);
      texte(ctx, 'fait deviner aux ' + E.nom, 510, 530, 30, E.couleur, 'center', 600);
      texte(ctx, M.emoji + ' ' + M.nom, 510, 620, 42, '#ffe3a3', 'center', 700);
      paragraphe(ctx, M.court, 510, 680, 460, 28, '#f3dcc0', 500);
      texte(ctx, '🃏 ' + S.pile.length + ' en jeu', 510, 750, 28, 'rgba(255,255,255,.7)', 'center', 500);
      // À droite : les cartes trouvées pendant ce tour
      ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(ctx, 1150, 270, 520, 640, 30); ctx.fill();
      texte(ctx, '✅ Trouvées : ' + S.trouvees.length, 1410, 320, 40, '#80ed99', 'center', 700);
      var vis = S.trouvees.slice(-9);
      vis.forEach(function (id, i) {
        var c = carte(id), y = 380 + i * 58, age = (now() - (S.fx.filter(function (f) { return f.type === 'trouve' && f.txt === c.txt; }).pop() || { t0: 0 }).t0) / 1000;
        var dx = age < 0.4 ? (1 - age / 0.4) * 300 : 0;
        ctx.fillStyle = 'rgba(255,245,225,.95)'; rr(ctx, 1180 + dx, y, 460, 50, 14); ctx.fill();
        texte(ctx, c.txt, 1410 + dx, y + 26, 28, '#2a1420', 'center', 600, 430);
      });
      if (S.passees || S.fautes) texte(ctx, (S.passees ? '⏭ ' + pluriel(S.passees, 'passée') : '') + (S.passees && S.fautes ? ' · ' : '') + (S.fautes ? '🚫 ' + pluriel(S.fautes, 'faute') : ''), 1410, 950, 28, '#f3dcc0', 'center', 500);
      // Effets
      S.fx = S.fx.filter(function (f) { return now() - f.t0 < 1400; });
      S.fx.forEach(function (f) {
        var a = (now() - f.t0) / 1400, al = 1 - a;
        ctx.globalAlpha = Math.max(0, al);
        if (f.type === 'trouve') texte(ctx, '+1', BW / 2, 300 - a * 120, 90 + 30 * (1 - a), '#80ed99', 'center', 700);
        else if (f.type === 'passe') texte(ctx, '⏭ Passée', BW / 2, 330 - a * 60, 60, '#ffd27a', 'center', 700);
        else if (f.type === 'faute') texte(ctx, '🚫 Faute ! (' + f.txt + ')', BW / 2, 330 - a * 60, 64, '#ff6b6b', 'center', 700);
        ctx.globalAlpha = 1;
      });
      if (S.pause) {
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(0, 0, BW, BH);
        texte(ctx, '⏸ Pause', BW / 2, 470, 110, '#fff', 'center', 700);
        texte(ctx, (o ? o.nom : 'L\'orateur') + ' a perdu la connexion. Le sablier repart dès son retour.', BW / 2, 590, 38, '#f3dcc0', 'center', 500);
        texte(ctx, 'Le meneur peut aussi passer ce tour depuis son téléphone.', BW / 2, 650, 32, '#ffd27a', 'center', 500);
      }
      if (S.etape === 'rattrapage') {
        ctx.fillStyle = 'rgba(20,0,10,.85)'; ctx.fillRect(0, 0, BW, BH);
        var sec = Math.max(0, Math.ceil((S.rattrape.fin - now()) / 1000));
        texte(ctx, '⏰ Temps écoulé !', BW / 2, 430, 120, '#ff6b6b', 'center', 700);
        texte(ctx, (o ? o.nom : 'L\'orateur') + ', ton équipe a-t-elle trouvé la dernière carte juste à temps ?', BW / 2, 560, 40, '#fff', 'center', 600, 1700);
        texte(ctx, 'Réponds sur ton téléphone · ' + sec + ' s', BW / 2, 640, 34, '#ffd27a', 'center', 500);
      }
    }
    function ecranBilanTour(ctx) {
      var o = membres[S.orateur], E = EQUIPES[S.tourEq], n = S.trouvees.length;
      bandeauScores(ctx);
      projecteur(ctx, BW / 2, 500, 600, E.couleur, 0.3);
      var titre = S.raison === 'vide' ? '🎉 Toutes les cartes sont trouvées !' : (S.raison === 'saute' ? '⏭ Tour passé' : '⏰ Fin du tour');
      texte(ctx, titre, BW / 2, 290, 70, '#fff', 'center', 700);
      texte(ctx, (o ? o.nom : '?') + ' a fait deviner ' + pluriel(n, 'carte') + ' aux ' + E.nom + (n >= 8 ? ' 🔥' : ''), BW / 2, 390, 46, E.couleur, 'center', 600, 1600);
      var col = n > 8 ? 3 : (n > 3 ? 2 : 1), lg = 460, x0 = BW / 2 - (col * lg + (col - 1) * 20) / 2;
      S.trouvees.slice(0, 18).forEach(function (id, i) {
        var c = carte(id), x = x0 + (i % col) * (lg + 20), y = 460 + Math.floor(i / col) * 70;
        var a = Math.min(1, Math.max(0, ((now() - S.depuis) / 1000 - i * 0.08) / 0.3));
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(255,245,225,.95)'; rr(ctx, x, y, lg, 58, 16); ctx.fill();
        texte(ctx, c.txt, x + lg / 2, y + 30, 30, '#2a1420', 'center', 600, lg - 30);
        ctx.globalAlpha = 1;
      });
      if (!n) texte(ctx, 'Aucune carte cette fois… ça arrive aux meilleurs !', BW / 2, 520, 38, '#f3dcc0', 'center', 500);
      texte(ctx, S.pile.length ? '🃏 Encore ' + pluriel(S.pile.length, 'carte') + ' dans cette manche' : 'Fin de la manche ' + (S.manche + 1) + ' !', BW / 2, 1000, 34, '#ffd27a', 'center', 600);
    }
    function tableauScores(ctx, y0) {
      var n = R.equipes, cx = [BW / 2 - 420, BW / 2 - 60, BW / 2 + 130, BW / 2 + 320, BW / 2 + 520];
      ['Équipe', 'M1', 'M2', 'M3', 'Total'].forEach(function (s, i) { texte(ctx, s, cx[i], y0, 30, '#ffd27a', i ? 'center' : 'left', 600); });
      classement().forEach(function (c, k) {
        var E = EQUIPES[c.e], y = y0 + 60 + k * 90, p = S.pts[c.e];
        ctx.fillStyle = 'rgba(0,0,0,.5)'; rr(ctx, BW / 2 - 450, y, 1060, 74, 22); ctx.fill();
        ctx.strokeStyle = E.couleur; ctx.lineWidth = 4; ctx.stroke();
        texte(ctx, E.emoji + ' ' + E.nom, cx[0], y + 38, 38, E.couleur, 'left', 700);
        for (var m = 0; m < 3; m++) texte(ctx, m <= S.manche || S.etape === 'fin' ? String(p[m]) : '–', cx[m + 1], y + 38, 38, '#fff', 'center', 600);
        texte(ctx, String(c.pts), cx[4], y + 38, 48, '#fff', 'center', 700);
      });
      return y0 + 60 + n * 90;
    }
    function ecranBilanManche(ctx) {
      titreJeu(ctx, 150, 60);
      texte(ctx, 'Fin de la manche ' + (S.manche + 1) + ' · ' + MANCHES[S.manche].nom, BW / 2, 260, 70, '#fff', 'center', 700);
      var y = tableauScores(ctx, 360);
      if (S.manche < 2) {
        var M = MANCHES[S.manche + 1];
        texte(ctx, 'Prochaine manche : ' + M.emoji + ' ' + M.nom + ' (' + M.court.toLowerCase() + ')', BW / 2, y + 60, 42, '#ffe3a3', 'center', 600, 1600);
        texte(ctx, 'Les mêmes ' + pluriel(S.paquet.length, 'carte') + ' reviennent, mélangées. Le meneur lance la suite.', BW / 2, y + 130, 32, '#f3dcc0', 'center', 500);
      } else texte(ctx, 'Le meneur dévoile le résultat…', BW / 2, y + 80, 40, '#ffe3a3', 'center', 600);
    }
    function lancerConfettis() {
      S.confettis = [];
      for (var i = 0; i < 220; i++) S.confettis.push({ x: Math.random() * BW, y: -Math.random() * BH, v: 120 + Math.random() * 220, r: Math.random() * 6, c: ['#ffd27a', '#ff8c42', '#b49cff', '#4cc9f0', '#80ed99', '#ff6b9a'][i % 6], s: 8 + Math.random() * 10 });
    }
    function ecranFin(ctx, dt) {
      var cl = classement(), g = cl[0], E = EQUIPES[g.e], egal = cl[1] && cl[1].pts === g.pts;
      projecteur(ctx, BW / 2, 400, 700, egal ? 'rgba(255,230,170,.5)' : E.couleur, 0.4);
      texte(ctx, egal ? '🤝' : E.emoji, BW / 2, 240, 170);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 24;
      texte(ctx, egal ? 'Égalité parfaite !' : 'Victoire des ' + E.nom + ' !', BW / 2, 400, 110, egal ? '#ffd27a' : E.couleur, 'center', 700, 1700);
      ctx.restore();
      var y = tableauScores(ctx, 500);
      var b = meilleur();
      if (b) texte(ctx, '🏅 Meilleur orateur : ' + b.nom + ' (' + pluriel(b.fait, 'carte') + ' fait' + (b.fait > 1 ? 'es' : 'e') + ' deviner)', BW / 2, y + 50, 38, '#ffe3a3', 'center', 600);
      texte(ctx, 'Le meneur peut rejouer ou revenir au menu.', BW / 2, 1020, 28, '#f3dcc0', 'center', 500);
      S.confettis.forEach(function (c) {
        c.y += c.v * dt; c.r += dt * 4; if (c.y > BH + 20) { c.y = -20; c.x = Math.random() * BW; }
        ctx.save(); ctx.translate(c.x + Math.sin(c.r) * 20, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
      });
    }

    var dernierEnvoiTemps = 0;
    function image(ctx, W, H, dt) {
      temps += dt;
      if (!decor) fabriquerDecor();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0c0612'; ctx.fillRect(0, 0, W, H);
      var s = Math.min(W / BW, H / BH);
      ctx.setTransform(s, 0, 0, s, (W - BW * s) / 2, (H - BH * s) / 2);
      ctx.drawImage(decor, 0, 0);
      switch (S.etape) {
        case 'lobby': ecranLobby(ctx); break;
        case 'ecriture': ecranEcriture(ctx); break;
        case 'intro': ecranIntro(ctx); break;
        case 'attente': ecranAttente(ctx); break;
        case 'tour': case 'rattrapage': ecranTour(ctx); break;
        case 'bilanTour': ecranBilanTour(ctx); break;
        case 'bilanManche': ecranBilanManche(ctx); break;
        case 'fin': ecranFin(ctx, dt); break;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // Pendant un tour, on recale le sablier des téléphones toutes les 5 s.
      if (S.etape === 'tour' && now() - dernierEnvoiTemps > 5000) { dernierEnvoiTemps = now(); majTel(true); }
    }

    window.MANCHES_ETAT = function () {
      return { etape: S.etape, manche: S.manche + 1, pile: S.pile.slice(), carte: S.carte && carte(S.carte), orateur: membres[S.orateur] && membres[S.orateur].nom,
        tourEq: S.tourEq, pts: S.pts, regles: R, paquet: S.paquet.length, membres: liste().map(function (m) { return { nom: m.nom, eq: m.eq, fait: m.fait, tours: m.tours }; }) };
    };

    majTel(true);
    return {
      message: message,
      image: image,
      arrivee: function (j) { fiche(j); envoyes[j.idTel] = null; pauseSiAbsent(); majTel(); },
      depart: function () { pauseSiAbsent(); majTel(); },
      menu: function (j) { return estAnim(j) ? undefined : false; },
      fin: function () { clearInterval(minuteur); window.MANCHES_ETAT = null; }
    };
  }

  return { creer: creer, TOUTES: TOUTES };
})();

Console.ajouterJeu({
  id: 'manches',
  nom: 'Trois Manches',
  emoji: '⏳',
  description: 'Jeu d\'équipes pour les grandes tablées (2 à 16 téléphones) : un même paquet de cartes joué trois fois. Manche 1 on raconte, manche 2 un seul mot, manche 3 on mime. 2 à 4 équipes, cartes du jeu ou écrites par les joueurs.',
  min: 2,
  max: 16,
  barre: false,
  perso: true,
  fond: 'linear-gradient(135deg,#7a0f22,#ffd27a)',
  creer: function (api) { return MANCHES_JEU.creer(api); }
});
