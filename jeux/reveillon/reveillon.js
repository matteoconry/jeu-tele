/*
 * Le Réveillon Fou : la grande soirée de Noël à 6 (moteur).
 * - 6 places autour de la table : un téléphone prend une place libre, un lutin-robot joue les places vides
 *   (et remplace un joueur qui se déconnecte, jusqu'à son retour). On peut donc tester seul.
 * - Une pendule avance d'heure en heure de 20 h à 7 h : un défi par heure (programme ci-dessous).
 * - Avant chaque défi : la règle en une phrase, puis tout le monde touche « Prêt ».
 * - L'animateur (premier téléphone connecté) a un bouton 🎛 : pause, passer un défi, aller à un défi, joueurs à aider.
 * Les défis sont dans defis1.js et defis2.js (RF.definir).
 * Hooks de test : window.REVEILLON_VITESSE (accélère tout), window.REVEILLON_DEFI (démarre à ce défi), window.reveillonEtat().
 */
var RF = (function () {
  'use strict';
  var D = RF_DECOR, S = RF_SON, K = RF_CONTENU;
  var DEFIS = {};
  function definir(id, def) { def.id = id; DEFIS[id] = def; }

  var PROGRAMME = [
    { h: 20, id: 'grimaces' }, { h: 21, id: 'quiz' }, { h: 22, id: 'dessin' }, { h: 23, id: 'justeprix' },
    { h: 24, id: 'perenoel' }, { h: 25, id: 'duels' }, { h: 26, id: 'connais' }, { h: 27, id: 'mimes' },
    { h: 28, id: 'emojis' }, { h: 29, id: 'motus' }, { h: 30, id: 'sapin' }, { h: 31, id: 'cadeaux' }
  ];
  var FORMATS = {
    solo: { nom: 'Chacun pour soi', emoji: '👤' },
    duos: { nom: '3 duos', emoji: '👥' },
    equipes: { nom: '3 contre 3', emoji: '⚔️' },
    paires: { nom: '1 contre 1', emoji: '🥊' },
    tous: { nom: '1 contre tous', emoji: '🎤' },
    anim: { nom: 'Animation', emoji: '🎅' }
  };
  var EQUIPES = {
    duos: [{ nom: 'Duo Étoile', couleur: '#f6c453' }, { nom: 'Duo Flocon', couleur: '#4cc9f0' }, { nom: 'Duo Houx', couleur: '#2ec27e' }],
    equipes: [{ nom: 'Les Rennes', couleur: '#e63946' }, { nom: 'Les Lutins', couleur: '#2ec27e' }],
    paires: [{ nom: 'Duel 1', couleur: '#f6c453' }, { nom: 'Duel 2', couleur: '#4cc9f0' }, { nom: 'Duel 3', couleur: '#ff70a6' }]
  };
  var PALETTE = ['#ff6b35', '#4ecdc4', '#ffd166', '#c77dff', '#80ed99', '#ff8fab', '#4895ef', '#e9edc9'];

  function heureTexte(h) { h = h % 24; return h === 0 ? 'Minuit' : h + ' h'; }
  function melanger(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  function choisir(l) { return l[Math.floor(Math.random() * l.length)]; }
  function hasard(a, b) { return a + Math.random() * (b - a); }

  // Pioche sans répétition d'une partie à l'autre (mémoire sur la télé).
  function piocher(cle, liste, n, idDe, sansMarquer) {
    idDe = idDe || function (x) { return typeof x === 'string' ? x : JSON.stringify(x).slice(0, 80); };
    var k = 'reveillon.vues.' + cle, vues = {};
    try { (JSON.parse(localStorage.getItem(k) || '[]') || []).forEach(function (v) { vues[v] = true; }); } catch (e) {}
    var neufs = melanger(liste.filter(function (x) { return !vues[idDe(x)]; }));
    var res = neufs.slice(0, n);
    if (res.length < n) {
      // Réserve épuisée : on repart à zéro (sans reprendre ce qu'on vient de tirer).
      var pris = {}; res.forEach(function (x) { pris[idDe(x)] = true; });
      vues = {};
      res = res.concat(melanger(liste.filter(function (x) { return !pris[idDe(x)]; })).slice(0, n - res.length));
    }
    if (!sansMarquer) {
      res.forEach(function (x) { vues[idDe(x)] = true; });
      try { localStorage.setItem(k, JSON.stringify(Object.keys(vues))); } catch (e) {}
    } else if (!neufs.length) { try { localStorage.removeItem(k); } catch (e) {} }
    return res;
  }
  function marquer(cle, liste, idDe) {
    var k = 'reveillon.vues.' + cle, vues = [];
    try { vues = JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) {}
    liste.forEach(function (x) { vues.push(idDe(x)); });
    try { localStorage.setItem(k, JSON.stringify(vues)); } catch (e) {}
  }

  function creerPartie(api) {
    var VITESSE = window.REVEILLON_VITESSE || 1;
    var P = {
      t: 0, tReel: 0, phase: 'accueil', phaseT: 0, gen: 0, pause: false,
      etape: -1, defi: null, inst: null, timers: [], hote: -1, compteur: 0,
      equipes: null, gains: [0, 0, 0, 0, 0, 0], pretes: {}, confettis: new D.Confettis(), fini: false,
      historiqueDuos: null, rangsAvant: null, court: false
    };
    S.regler(function () { return api.params().son; });
    S.demarrer();
    S.fond(true);
    // Le Réveillon se joue à 6 : on ouvre les 6 places de la console.
    if (api.reglerParam && api.params().maxJoueurs < 6) api.reglerParam('maxJoueurs', 6);

    // ---------- Places ----------
    var sieges = [];
    for (var i = 0; i < 6; i++) sieges.push({ i: i, nom: K.robots[i], robotNom: K.robots[i], couleur: PALETTE[i], num: null, idTel: null, score: 0, aide: false, ui: null, menu: null });
    function jDe(s) {
      if (s.num === null) return null;
      var l = api.tousLesJoueurs();
      for (var k = 0; k < l.length; k++) if (l[k].numero === s.num) return l[k];
      return null;
    }
    function connecte(s) { var j = jDe(s); return !!(j && j.conn); }
    function estBot(s) { return !connecte(s); }
    function siegeDe(j) {
      for (var k = 0; k < 6; k++) if (sieges[k].num === j.numero) return sieges[k];
      return null;
    }
    function installer(j) {
      var s = siegeDe(j);
      if (!s) for (var k = 0; k < 6 && !s; k++) if (sieges[k].idTel && sieges[k].idTel === j.idTel) s = sieges[k];
      if (!s) for (k = 0; k < 6 && !s; k++) if (sieges[k].num === null) s = sieges[k];
      if (!s) for (k = 0; k < 6 && !s; k++) if (!connecte(sieges[k])) s = sieges[k];
      if (!s) return null;
      if (s.idTel && s.idTel !== j.idTel) s.photo = null; // un autre téléphone prend la place : pas la grimace du précédent
      s.num = j.numero; s.idTel = j.idTel;
      synchroniser();
      return s;
    }
    // Noms et couleurs à jour (un joueur peut changer de pseudo), couleurs des lutins sans doublon.
    function synchroniser() {
      var prises = {};
      sieges.forEach(function (s) { var j = jDe(s); if (j) { s.nom = j.nom; s.couleur = j.couleur; prises[j.couleur] = true; } });
      sieges.forEach(function (s) {
        if (jDe(s)) return;
        if (s.num === null) s.nom = s.robotNom;
        if (prises[s.couleur]) { for (var k = 0; k < PALETTE.length; k++) if (!prises[PALETTE[k]]) { s.couleur = PALETTE[k]; break; } }
        prises[s.couleur] = true;
      });
      // Animateur : le premier téléphone connecté (il garde la main tant qu'il est là).
      if (P.hote < 0 || !connecte(sieges[P.hote])) {
        var best = -1;
        sieges.forEach(function (s) { if (connecte(s) && (best < 0 || s.num < sieges[best].num)) best = s.i; });
        if (best !== P.hote) { var ancien = P.hote; P.hote = best; if (best >= 0) renvoyer(sieges[best]); if (ancien >= 0) renvoyer(sieges[ancien]); }
      }
    }
    api.joueurs().forEach(installer);

    // ---------- Horloge et minuteurs (gelés pendant la pause) ----------
    function apres(sec, fn) { P.timers.push({ t: P.t + sec, fn: fn, gen: P.gen }); }
    function majTimers() {
      var prets = P.timers.filter(function (x) { return x.t <= P.t; });
      P.timers = P.timers.filter(function (x) { return x.t > P.t && x.gen === P.gen; });
      prets.forEach(function (x) { if (x.gen === P.gen) { try { x.fn(); } catch (e) { console.error(e); } } });
    }

    // ---------- Écrans des téléphones ----------
    function rangDe(s) {
      var r = 1; sieges.forEach(function (o) { if (o.score > s.score) r++; });
      return r;
    }
    function statsTexte(s) {
      var h = P.etape >= 0 ? heureTexte(PROGRAMME[P.etape].h) : '20 h';
      return '🕗 ' + h + ' · ⭐ ' + s.score + ' pts · ' + rangDe(s) + (rangDe(s) === 1 ? 'er' : 'e');
    }
    function envoyerUI(s) {
      var j = jDe(s);
      if (!j || !j.conn) return;
      var ui = s.menu || s.ui;
      if (!ui) return;
      ui.stats = { texte: statsTexte(s) };
      api.envoyer(j, { t: 'ui', ui: ui });
    }
    function renvoyer(s) {
      if (s.ui && !s.ui.sansHote) {
        s.ui.boutons = (s.ui.boutons || []).filter(function (b) { return b.id !== '__hote'; });
        if (s.i === P.hote && s.ui.mode !== 'manette') s.ui.boutons.push(boutonHote());
      }
      envoyerUI(s);
    }
    function boutonHote() { return { id: '__hote', label: '🎛 Animateur', petit: true }; }
    function ui(s, u) {
      u = JSON.parse(JSON.stringify(u));
      u.cle = 'k' + (++P.compteur);
      if (u.boutons) u.boutons = u.boutons.filter(function (b) { return b.id !== '__hote'; });
      if (!u.sansHote && s.i === P.hote && u.mode !== 'manette') { u.boutons = u.boutons || []; u.boutons.push(boutonHote()); }
      if (!u.fond) u.fond = 'linear-gradient(180deg,#0f1d4a,#1a2f6b)';
      s.ui = u;
      if (!s.menu) envoyerUI(s);
      return u.cle;
    }
    function uiTous(fn) { sieges.forEach(function (s) { var u = typeof fn === 'function' ? fn(s) : fn; if (u) ui(s, u); }); }
    function attente(s, emoji, titre, texte) { ui(s, { emoji: emoji, titre: titre, texte: texte || '' }); }

    // ---------- Points ----------
    function gagner(s, pts) {
      if (typeof s === 'number') s = sieges[s];
      s.score = Math.max(0, s.score + pts);
      P.gains[s.i] += pts;
    }

    // ---------- Équipes ----------
    function composer(format) {
      var idx = [0, 1, 2, 3, 4, 5], essai, ok, res;
      for (var n = 0; n < 300; n++) {
        essai = melanger(idx); ok = true;
        if (format === 'duos') {
          res = [[essai[0], essai[1]], [essai[2], essai[3]], [essai[4], essai[5]]];
          res.forEach(function (d) { if (sieges[d[0]].aide && sieges[d[1]].aide) ok = false; });
          // Les émojis mystère se jouent avec d'autres duos que le quiz.
          if (ok && P.historiqueDuos && n < 250) res.forEach(function (d) { P.historiqueDuos.forEach(function (h) { if ((h[0] === d[0] && h[1] === d[1]) || (h[0] === d[1] && h[1] === d[0])) ok = false; }); });
        } else if (format === 'equipes') {
          res = [essai.slice(0, 3), essai.slice(3)];
          var a0 = res[0].filter(function (k) { return sieges[k].aide; }).length, a1 = res[1].filter(function (k) { return sieges[k].aide; }).length;
          if (Math.abs(a0 - a1) > 1) ok = false;
        } else if (format === 'paires') {
          res = [[essai[0], essai[1]], [essai[2], essai[3]], [essai[4], essai[5]]];
        } else return null;
        if (ok) break;
      }
      if (format === 'duos') P.historiqueDuos = res.map(function (d) { return d.slice(); });
      return res.map(function (m, k) { return { nom: EQUIPES[format][k].nom, couleur: EQUIPES[format][k].couleur, membres: m, i: k }; });
    }
    function equipeDe(s) {
      if (!P.equipes) return null;
      var k = typeof s === 'number' ? s : s.i;
      for (var e = 0; e < P.equipes.length; e++) if (P.equipes[e].membres.indexOf(k) !== -1) return P.equipes[e];
      return null;
    }

    // ---------- API donnée aux défis ----------
    var R = {
      sieges: sieges, D: D, S: S, K: K,
      get t() { return P.t; },
      apres: apres, ui: ui, uiTous: uiTous, attente: attente, gagner: gagner,
      estBot: estBot, connecte: connecte, equipeDe: equipeDe,
      get equipes() { return P.equipes; },
      get hote() { return P.hote; },
      get court() { return P.court; },
      melanger: melanger, choisir: choisir, hasard: hasard, piocher: piocher, marquer: marquer,
      son: function (n) { S.jouer(n); },
      voix: function (c) { S.voix(c); },
      toast: api.toast,
      vibrer: function (s, ms) { var j = jDe(s); if (j && j.conn) api.envoyer(j, { t: 'vibre', ms: ms || 60 }); },
      fin: function () { finDefi(); },
      nomCourt: function (s, n) { var x = s.nom; return x.length > (n || 12) ? x.slice(0, (n || 12) - 1) + '…' : x; },
      VITESSE: VITESSE
    };

    // ---------- Déroulé de la soirée ----------
    function changerPhase(ph) {
      P.phase = ph; P.phaseT = 0; P.gen++; P.timers = [];
      sieges.forEach(function (s) { s.menu = null; });
    }
    // ---------- Introduction : le Père Noël présente la soirée (≈ 30 s, l'animateur peut passer) ----------
    var INTRO = [
      'Ho ho ho ! Bonsoir à tous, et bienvenue au Réveillon Fou !',
      'Cette nuit, la grande pendule va tourner de 20 h à 7 h du matin.',
      'À chaque heure, un nouveau défi : parfois tout seul, parfois en équipe.',
      'Chaque défi rapporte des points. Le classement s\'affiche après chaque défi.',
      'À minuit, je passerai déposer des paquets sous le sapin… on les ouvrira à 7 h !',
      'Au petit matin, j\'annoncerai le grand gagnant. Que la fête commence !'
    ];
    var INTRO_PAS = 7.5;
    function intro() {
      changerPhase('intro');
      S.jouer('grelots');
      apres(0.8, function () { S.jouer('hoho'); });
      INTRO.forEach(function (x, k) { S.prechargerVoix('intro_' + (k + 1)); apres(1.5 + k * INTRO_PAS, function () { S.voix('intro_' + (k + 1), { seule: true }); }); });
      uiTous(function (s) {
        return { emoji: '🎅', titre: 'Le Père Noël arrive !', texte: 'Regardez la télé : il vous présente la soirée.', sansHote: true,
          boutons: s.i === P.hote ? [{ id: 'passer', label: '⏭ Passer l\'intro', petit: true }] : [] };
      });
      apres(1.5 + INTRO.length * INTRO_PAS, function () { allerEtape(0); });
    }
    function dessinerIntro(c, t) {
      var T = P.phaseT;
      D.guirlande(c, t, 0);
      D.sapin(c, 1700, 960, 520, t);
      // Le traîneau traverse le ciel, puis le Père Noël entre à pied
      if (T < 3) D.traineau(c, -400 + T * 900, 260 + Math.sin(T * 3) * 20, 0.9, t);
      var x = Math.min(520, -300 + Math.max(0, T - 0.8) * 500);
      var n = Math.max(0, Math.min(INTRO.length - 1, Math.floor((T - 1.5) / INTRO_PAS)));
      var dansLaPhrase = (T - 1.5) - n * INTRO_PAS;
      D.pereNoel(c, x, 960, 1.45, t, { salut: T < 2.6 || n === INTRO.length - 1, parle: T > 1.5 && dansLaPhrase < 3.5 });
      if (T > 1.5) {
        var z = Math.min(1, dansLaPhrase / 0.3);
        D.panneau(c, 820, 230, 840, 300, { r: 40 });
        c.fillStyle = 'rgba(16,30,70,.94)'; c.beginPath(); c.moveTo(860, 470); c.lineTo(740, 560); c.lineTo(950, 490); c.fill();
        c.save(); c.globalAlpha = z;
        D.paragraphe(c, INTRO[n], 1240, 380, 760, 56, '#fff', { centre: true });
        c.restore();
        // petits points de progression
        for (var k = 0; k < INTRO.length; k++) { c.fillStyle = k <= n ? D.OR : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(1240 - (INTRO.length - 1) * 14 + k * 28, 500, 7, 0, 7); c.fill(); }
      }
      D.texte(c, 'Le Réveillon Fou', 1240, 140, 72, '#fff', { poids: 700, contour: 10, couleurContour: '#7a1020' });
    }

    function allerEtape(n) {
      if (P.inst && P.inst.fin) { try { P.inst.fin(); } catch (e) { console.error(e); } }
      P.inst = null; P.defi = null; P.equipes = null;
      S.couperFond(false);
      if (n >= PROGRAMME.length) { finale(); return; }
      var hAvant = P.etape >= 0 ? PROGRAMME[P.etape].h : 19;
      P.etape = n;
      P.defi = DEFIS[PROGRAMME[n].id];
      P.hAnim = { de: hAvant, a: PROGRAMME[n].h };
      changerPhase('pendule');
      S.jouer('pendule');
      uiTous(function () { return { emoji: '🕰️', titre: heureTexte(PROGRAMME[n].h) + ' !', texte: 'Regarde la télé…' }; });
      S.prechargerVoix(cleVoixRegle(DEFIS[PROGRAMME[n].id]));
      apres(4.2, regle);
    }
    // Version courte : certains défis ont une règle (et une voix) à eux.
    function regleDe(d) { return (P.court && d.regleCourte) || d.regle; }
    function cleVoixRegle(d) { return 'regle_' + d.id + (P.court && d.voixCourte ? '_court' : ''); }
    function regle() {
      var d = P.defi;
      S.voix(cleVoixRegle(d), { seule: true });
      if (d.format === 'anim') { lancerDefi(); return; }
      P.equipes = composer(d.format);
      changerPhase('regle');
      P.pretes = {};
      uiTous(function (s) {
        var e = equipeDe(s), regleTxt = regleDe(d), txt = regleTxt;
        if (e) {
          var autres = e.membres.filter(function (k) { return k !== s.i; }).map(function (k) { return sieges[k].nom; });
          txt = (d.format === 'paires' ? 'Ton adversaire : ' : 'Tu joues avec ' ) + autres.join(' et ') + '.\n' + regleTxt;
          if (d.format === 'paires') txt = 'Ton adversaire : ' + sieges[e.membres[0] === s.i ? e.membres[1] : e.membres[0]].nom + '. ' + regleTxt;
          else txt = (e.nom + ' : tu joues avec ' + autres.join(' et ') + '. ') + regleTxt;
        }
        return { emoji: d.emoji, titre: d.nom, texte: txt, boutons: [{ id: 'pret', label: '✅ Prêt !' }], disposition: 'geant' };
      });
      sieges.forEach(function (s) { apres(hasard(1.2, 3.5), function () { if (estBot(s)) marquerPret(s); }); });
    }
    function marquerPret(s) {
      if (P.phase !== 'regle' || P.pretes[s.i]) return;
      P.pretes[s.i] = true;
      S.jouer('pret');
      if (!estBot(s)) attente(s, '✅', 'C\'est noté !', 'On attend les autres…');
      verifierPrets();
    }
    function verifierPrets() {
      if (P.phase !== 'regle') return;
      // On laisse le Père Noël finir de lire la règle (sauf si le son est bloqué : 45 s au plus).
      var tous = sieges.every(function (s) { return P.pretes[s.i] || estBot(s) && P.phaseT > 4; }) && (!S.voixEnCours() || P.phaseT > 45);
      if (tous && !P.lancement) { P.lancement = true; apres(1.0, function () { P.lancement = false; lancerDefi(); }); }
    }
    function lancerDefi() {
      changerPhase('defi');
      P.gains = [0, 0, 0, 0, 0, 0];
      P.rangsAvant = sieges.map(rangDe);
      P.inst = P.defi.creer(R) || {};
      if (P.inst.demarrer) P.inst.demarrer();
    }
    function finDefi() {
      if (P.phase !== 'defi') return;
      if (P.inst && P.inst.fin) { try { P.inst.fin(); } catch (e) { console.error(e); } }
      var inst = P.inst;
      P.inst = null;
      S.couperFond(false);
      if (P.defi.format === 'anim' || P.defi.sansBilan) { allerEtape(P.etape + 1); return; }
      changerPhase('bilan');
      P.bilanDefi = P.defi;
      S.jouer('applaudir');
      var com = commentaire();
      apres(1.6, function () { S.voix(com); });
      uiTous(function (s) {
        var g = P.gains[s.i];
        return { emoji: g > 0 ? '🎉' : '🎄', titre: (g > 0 ? '+' + g : g) + ' points', texte: 'Tu es ' + rangDe(s) + (rangDe(s) === 1 ? 'er' : 'e') + ' avec ' + s.score + ' points.',
          boutons: s.i === P.hote ? [{ id: 'suite', label: '⏭ Défi suivant' }] : [] };
      });
      apres(11, function () { allerEtape(P.etape + 1); });
      void inst;
    }
    // Petit mot du Père Noël au bilan (phrases générales : les prénoms s'affichent à l'écran).
    function commentaire() {
      var cl = sieges.slice().sort(function (a, b) { return b.score - a.score; });
      var premierAvant = -1;
      if (P.rangsAvant) P.rangsAvant.forEach(function (r, i) { if (r === 1 && premierAvant < 0) premierAvant = i; });
      var suivant = PROGRAMME[P.etape + 1];
      if (suivant && suivant.id === 'cadeaux') return 'bilan_avantcadeaux';
      if (premierAvant >= 0 && cl[0].i !== premierAvant && cl[0].score > cl[1].score && P.etape > 0) return 'bilan_nouveau';
      if (cl[0].score - cl[1].score < 100 && cl[0].score > 0) return 'bilan_serre';
      if (cl[0].score - cl[1].score > 600) return 'bilan_large';
      if (P.etape === 5) return 'bilan_moitie';
      return choisir(['bilan_bravo', 'bilan_dernier', 'bilan_bravo']);
    }
    function finale() {
      changerPhase('finale');
      P.etape = PROGRAMME.length - 1;
      P.classement = sieges.slice().sort(function (a, b) { return b.score - a.score; });
      S.couperFond(true);
      S.jouer('hoho');
      apres(0.4, function () { S.voix('finale_1', { seule: true }); });
      apres(3.0, function () { S.voix('finale_2'); });
      apres(6.2, function () { S.voix('finale_3'); });
      apres(3.2, function () { S.jouer('tambour'); });
      apres(5.6, function () { S.jouer('fanfare'); P.confettis.lancer(220); });
      apres(9, function () { S.jouer('applaudir'); P.confettis.lancer(120); });
      apres(14, function () { S.couperFond(false); });
      uiTous(function (s) {
        var r = rangDe(s);
        return { emoji: r === 1 ? '🏆' : r === 2 ? '🥈' : r === 3 ? '🥉' : '🎄', titre: r === 1 ? 'Tu as gagné !' : 'Tu finis ' + r + 'e', texte: s.score + ' points. Joyeux Noël !',
          boutons: s.i === P.hote ? [{ id: 'rejouer', label: '🔁 Nouvelle soirée' }, { id: 'quitter', label: '🏠 Menu de la console' }] : [] };
      });
    }
    function accueil() {
      changerPhase('accueil');
      uiTous(function (s) {
        if (s.i === P.hote) return { emoji: '🎄', titre: 'Le Réveillon Fou', texte: 'Tu es l\'animateur. Quand tout le monde est là, lance la soirée ! Les places vides seront tenues par des lutins.',
          boutons: [{ id: 'lancer', label: '🎄 Soirée complète', sous: 'environ 1 h 15' }, { id: 'lancer_court', label: '⚡ Version courte', sous: 'environ 45 min' }, { id: 'aide', label: '🤝 Joueurs à aider' }, { id: 'aller', label: '🎯 Commencer à un défi précis' }], sansHote: true };
        return { emoji: '🎄', titre: 'Bienvenue ' + s.nom + ' !', texte: 'Tu es bien installé à la table. L\'animateur va lancer la soirée.' };
      });
    }

    // ---------- Menu de l'animateur ----------
    function menuHote(s, page) {
      var b = [];
      if (page === 'aller') {
        PROGRAMME.forEach(function (p, k) { b.push({ id: '__h_aller_' + k, label: heureTexte(p.h) + ' · ' + DEFIS[p.id].nom }); });
        b.push({ id: '__h_retour', label: '↩ Retour' });
        s.menu = { emoji: '🎯', titre: 'Aller à un défi', texte: 'La partie saute directement à ce défi (les points sont gardés).', boutons: b, cle: 'm' + (++P.compteur) };
      } else if (page === 'aide') {
        sieges.forEach(function (o) { b.push({ id: '__h_aide_' + o.i, label: (o.aide ? '✅ ' : '⬜ ') + o.nom, couleur: o.couleur }); });
        b.push({ id: '__h_retour', label: '↩ Retour' });
        s.menu = { emoji: '🤝', titre: 'Joueurs à aider', texte: 'Coche les joueurs peu à l\'aise avec les jeux : ils ne seront jamais ensemble dans le même duo.', boutons: b, cle: 'm' + (++P.compteur) };
      } else {
        b.push({ id: '__h_pause', label: P.pause ? '▶ Reprendre' : '⏸ Pause' });
        if (P.phase === 'regle') b.push({ id: '__h_go', label: '🚀 Lancer sans attendre' });
        if (P.phase !== 'accueil' && P.phase !== 'finale') b.push({ id: '__h_passer', label: '⏭ Passer ce défi' });
        b.push({ id: '__h_aller', label: '🎯 Aller à un défi' });
        b.push({ id: '__h_aide', label: '🤝 Joueurs à aider' });
        if (P.phase !== 'finale') b.push({ id: '__h_fin', label: '🏁 Aller aux cadeaux (fin)' });
        b.push({ id: '__h_retour', label: '↩ Retour au jeu' });
        s.menu = { emoji: '🎛', titre: 'Animateur', texte: P.pause ? '⏸ La partie est en pause.' : 'Que veux-tu faire ?', boutons: b, cle: 'm' + (++P.compteur) };
      }
      s.menu.fond = 'linear-gradient(180deg,#2b1638,#4a1d3f)';
      envoyerUI(s);
    }
    function actionHote(s, id) {
      if (id === '__h_retour') { s.menu = null; renvoyer(s); return; }
      if (id === '__h_pause') { mettrePause(!P.pause); menuHote(s); return; }
      if (id === '__h_go') { s.menu = null; if (P.phase === 'regle') { S.arreterVoix(); lancerDefi(); } else renvoyer(s); return; }
      if (id === '__h_passer') { s.menu = null; if (P.pause) mettrePause(false); if (P.phase === 'defi') finDefi(); else allerEtape(P.etape + 1); return; }
      if (id === '__h_aller') { menuHote(s, 'aller'); return; }
      if (id === '__h_aide') { menuHote(s, 'aide'); return; }
      if (id === '__h_fin') { s.menu = null; if (P.pause) mettrePause(false); allerEtape(PROGRAMME.length - 1); return; }
      var m = /^__h_aller_(\d+)$/.exec(id);
      if (m) { s.menu = null; if (P.pause) mettrePause(false); allerEtape(+m[1]); return; }
      m = /^__h_aide_(\d+)$/.exec(id);
      if (m) { var o = sieges[+m[1]]; o.aide = !o.aide; menuHote(s, 'aide'); return; }
    }
    function mettrePause(oui) {
      P.pause = oui;
      if (P.inst && P.inst.pause) P.inst.pause(oui);
      api.toast(oui ? '⏸ Pause' : '▶ C\'est reparti !');
    }

    // ---------- Messages des téléphones ----------
    function message(j, m) {
      var s = siegeDe(j);
      if (!s) return;
      if (m.t === 'choix' && m.id === '__hote' && s.i === P.hote) { menuHote(s); return; }
      if (s.menu) {
        if (m.t === 'choix' && s.i === P.hote && String(m.id).indexOf('__h_') === 0) actionHote(s, m.id);
        return;
      }
      if (m.t === 'choix' && s.ui && m.cle !== s.ui.cle) return; // ancien écran
      if (P.phase === 'accueil' && m.t === 'choix' && s.i === P.hote) {
        if (m.id === 'lancer' || m.id === 'lancer_court') { P.court = m.id === 'lancer_court'; if (window.REVEILLON_DEFI) allerEtape(Math.max(0, PROGRAMME.map(function (p) { return p.id; }).indexOf(window.REVEILLON_DEFI))); else intro(); }
        else if (m.id === 'aide') menuHote(s, 'aide');
        else if (m.id === 'aller') menuHote(s, 'aller');
        return;
      }
      if (P.phase === 'intro' && m.t === 'choix' && m.id === 'passer' && s.i === P.hote) { S.arreterVoix(); allerEtape(0); return; }
      if (P.phase === 'regle' && m.t === 'choix' && m.id === 'pret') { marquerPret(s); return; }
      if (P.phase === 'bilan' && m.t === 'choix' && m.id === 'suite' && s.i === P.hote) { allerEtape(P.etape + 1); return; }
      if (P.phase === 'finale' && m.t === 'choix' && s.i === P.hote) {
        if (m.id === 'rejouer') { sieges.forEach(function (o) { o.score = 0; }); P.historiqueDuos = null; P.etape = -1; accueil(); }
        else if (m.id === 'quitter') api.quitter();
        return;
      }
      if (P.phase === 'defi' && P.inst && P.inst.message && !P.pause) P.inst.message(s, m);
    }

    // ---------- Dessin ----------
    function dessinerSiege(c, s, x, y, w, etat) {
      var bot = estBot(s), g = P.gains[s.i];
      D.rr(c, x, y, w, 84, 20);
      c.fillStyle = 'rgba(8,16,44,.82)'; c.fill();
      c.lineWidth = 3; c.strokeStyle = D.alpha(s.couleur, 0.9); c.stroke();
      D.pion(c, x + 44, y + 42, 26, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: bot });
      D.texte(c, R.nomCourt(s, 11), x + 82, y + 28, 26, '#fff', { align: 'left', poids: 700, max: w - 100 });
      D.texte(c, s.score + ' pts' + (P.phase === 'defi' && g ? '  (' + (g > 0 ? '+' : '') + g + ')' : ''), x + 82, y + 60, 22, D.OR, { align: 'left', max: w - 100 });
      if (etat) {
        c.fillStyle = etat === '✓' ? '#2ec27e' : 'rgba(255,255,255,.18)';
        c.beginPath(); c.arc(x + w - 20, y + 20, 16, 0, 7); c.fill();
        D.texte(c, etat, x + w - 20, y + 21, 20, '#fff', { poids: 700, ombre: false });
      }
    }
    function bandeauSieges(c, etatDe) {
      var w = 300, gap = 13, x0 = (1920 - (6 * w + 5 * gap)) / 2;
      sieges.forEach(function (s, k) { dessinerSiege(c, s, x0 + k * (w + gap), 984, w, etatDe ? etatDe(s) : null); });
    }
    function entete(c, titre, sous) {
      var h = P.etape >= 0 ? PROGRAMME[P.etape].h : 20;
      D.pendule(c, 78, 66, 44, h);
      D.texte(c, heureTexte(h), 150, 50, 40, D.OR, { align: 'left', poids: 700 });
      D.texte(c, titre, 150, 92, 30, '#fff', { align: 'left' });
      if (sous) {
        c.font = D.police(28, 600);
        var w = c.measureText(sous).width + 50;
        D.rr(c, 1890 - w, 34, w, 54, 27); c.fillStyle = 'rgba(8,16,44,.8)'; c.fill(); c.strokeStyle = D.OR; c.lineWidth = 2; c.stroke();
        D.texte(c, sous, 1890 - w / 2, 62, 28, '#fff');
      }
    }

    function dessinerAccueil(c, t) {
      D.guirlande(c, t, 0);
      D.sapin(c, 1700, 960, 560, t);
      D.cadeau(c, 1560, 965, 90, 70, '#d62839', D.OR, 0);
      D.cadeau(c, 1830, 970, 70, 60, '#2a9d8f', '#fff', 0);
      // Titre
      var p = 1 + Math.sin(t * 2) * 0.015;
      c.save(); c.translate(760, 190); c.scale(p, p);
      D.texte(c, 'Le Réveillon Fou', 0, 0, 132, '#fff', { poids: 700, contour: 14, couleurContour: '#7a1020' });
      c.restore();
      D.texte(c, 'La grande soirée de Noël · 11 défis de 20 h à 7 h', 760, 300, 38, D.OR);
      // Places
      D.panneau(c, 120, 370, 1080, 560, { titre: 'À table !' });
      sieges.forEach(function (s, k) {
        var col = k % 2, lig = Math.floor(k / 2), x = 170 + col * 520, y = 430 + lig * 160;
        var bot = estBot(s);
        D.rr(c, x, y, 490, 130, 22); c.fillStyle = bot ? 'rgba(255,255,255,.05)' : D.alpha(s.couleur, 0.18); c.fill();
        c.lineWidth = 3; c.strokeStyle = bot ? 'rgba(255,255,255,.2)' : s.couleur; c.stroke();
        D.pion(c, x + 66, y + 65, 42, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: bot, bonnet: !bot });
        D.texte(c, R.nomCourt(s, 14), x + 128, y + 48, 40, '#fff', { align: 'left', poids: 700, max: 340 });
        D.texte(c, bot ? (s.num === null ? 'Lutin-robot (place libre)' : 'Absent · un lutin joue') : (s.i === P.hote ? '⭐ Animateur' : 'Connecté') + (s.aide ? ' · 🤝' : ''), x + 128, y + 92, 26, bot ? 'rgba(255,255,255,.55)' : D.OR, { align: 'left' });
      });
      // QR
      var url = (document.getElementById('lien') || {}).textContent || '';
      D.panneau(c, 1250, 370, 330, 450, { titre: 'Rejoindre' });
      D.qr(c, url, 1290, 420, 250);
      D.texte(c, 'Scanne avec ton téléphone', 1415, 712, 26, '#fff');
      var salle = (document.getElementById('salle') || {}).textContent || '';
      D.texte(c, 'Salle ' + salle, 1415, 760, 36, D.OR, { poids: 700 });
      D.texte(c, P.hote >= 0 ? sieges[P.hote].nom + ' lance la soirée depuis son téléphone' : 'Scanne le QR code pour commencer', 760, 975, 32, '#fff');
    }

    function dessinerPendule(c, t) {
      var a = P.hAnim, p = Math.min(1, P.phaseT / 2.4), e = 1 - Math.pow(1 - p, 3);
      var h = a.de + (a.a - a.de) * e;
      D.guirlande(c, t, 0);
      var z = 1 + 0.05 * Math.sin(Math.min(1, P.phaseT / 0.5) * Math.PI);
      c.save(); c.translate(960, 470); c.scale(z, z); D.pendule(c, 0, 0, 290, h); c.restore();
      var d = P.defi;
      if (P.phaseT > 1.6) {
        var al = Math.min(1, (P.phaseT - 1.6) / 0.5);
        c.globalAlpha = al;
        D.texte(c, 'Il est ' + heureTexte(a.a).toLowerCase() + ' !', 960, 860, 76, '#fff', { poids: 700, contour: 10, couleurContour: '#7a1020' });
        D.texte(c, d.emoji + '  ' + d.nom + '  ·  ' + FORMATS[d.format].nom, 960, 950, 42, D.OR);
        c.globalAlpha = 1;
      }
      // classement en petit sur le côté
      if (P.etape > 0) {
        var cl = sieges.slice().sort(function (x, y) { return y.score - x.score; });
        D.panneau(c, 1440, 180, 420, 470, { titre: 'Classement', tailleTitre: 28 });
        cl.forEach(function (s, k) {
          var y = 250 + k * 66;
          D.texte(c, (k + 1) + '', 1480, y + 4, 30, D.OR, { poids: 700 });
          D.pion(c, 1530, y, 22, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: estBot(s) });
          D.texte(c, R.nomCourt(s, 10), 1566, y + 2, 28, '#fff', { align: 'left', max: 180 });
          D.texte(c, s.score + '', 1830, y + 2, 28, D.OR, { align: 'right', poids: 700 });
        });
      }
    }

    function dessinerRegle(c, t) {
      var d = P.defi;
      entete(c, d.nom, FORMATS[d.format].emoji + ' ' + FORMATS[d.format].nom);
      D.panneau(c, 160, 140, 1600, P.equipes ? 400 : 560, { titre: d.emoji + '  ' + d.nom, tailleTitre: 40 });
      D.paragraphe(c, regleDe(d), 960, P.equipes ? 330 : 400, 1400, 46, '#fff', { centre: true, maxLignes: 4 });
      if (d.points) D.texte(c, '⭐ ' + d.points, 960, P.equipes ? 490 : 640, 34, D.OR);
      if (P.equipes) {
        var n = P.equipes.length, w = n === 2 ? 700 : 500, gap = 40, x0 = (1920 - (n * w + (n - 1) * gap)) / 2;
        P.equipes.forEach(function (e, k) {
          var x = x0 + k * (w + gap), y = 590;
          D.panneau(c, x, y, w, 340, { bord: e.couleur, haut: D.alpha(e.couleur, 0.25), bas: 'rgba(10,20,52,.94)' });
          D.texte(c, e.nom, x + w / 2, y + 50, 42, e.couleur, { poids: 700, contour: 6 });
          e.membres.forEach(function (m, q) {
            var s = sieges[m], yy = y + 120 + q * (n === 2 ? 70 : 100);
            D.pion(c, x + 70, yy, 28, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: estBot(s) });
            D.texte(c, R.nomCourt(s, 14), x + 115, yy + 2, 34, '#fff', { align: 'left', max: w - 200 });
            if (P.pretes[m]) D.texte(c, '✅', x + w - 50, yy + 2, 34, '#fff');
          });
          if (d.format === 'paires') D.texte(c, 'contre', x + w / 2, y + 170, 28, 'rgba(255,255,255,.6)');
        });
      }
      D.texte(c, 'Touchez « Prêt » sur vos téléphones', 960, P.equipes ? 960 : 780, 34, 'rgba(255,255,255,.85)');
      if (!P.equipes) bandeauSieges(c, function (s) { return P.pretes[s.i] ? '✓' : '…'; });
    }

    function dessinerBilan(c, t) {
      var d = P.bilanDefi;
      entete(c, 'Bilan · ' + d.nom);
      var cl = sieges.slice().sort(function (a, b) { return b.score - a.score; });
      D.panneau(c, 360, 150, 1200, 800, { titre: 'Classement de ' + heureTexte(PROGRAMME[P.etape].h).toLowerCase() });
      var p = Math.min(1, P.phaseT / 1.2);
      cl.forEach(function (s, k) {
        var y = 250 + k * 115, avant = P.rangsAvant ? P.rangsAvant[s.i] : k + 1, apresR = rangDe(s);
        var ap = Math.min(1, Math.max(0, (P.phaseT - k * 0.15) / 0.5));
        c.globalAlpha = ap;
        D.rr(c, 410, y, 1100, 96, 22); c.fillStyle = k === 0 ? 'rgba(246,196,83,.22)' : 'rgba(255,255,255,.06)'; c.fill();
        D.texte(c, apresR + (apresR === 1 ? 'er' : 'e'), 470, y + 50, 40, k === 0 ? D.OR : '#fff', { poids: 700 });
        D.pion(c, 560, y + 48, 34, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: estBot(s), bonnet: k === 0 });
        D.texte(c, s.nom, 615, y + 50, 40, '#fff', { align: 'left', max: 430 });
        var g = P.gains[s.i];
        if (g) D.texte(c, (g > 0 ? '+' : '') + Math.round(g * p), 1200, y + 50, 38, g > 0 ? '#80ed99' : '#ff8fa3', { poids: 700 });
        D.texte(c, Math.round(s.score - g * (1 - p)) + ' pts', 1470, y + 50, 40, D.OR, { align: 'right', poids: 700 });
        if (avant > apresR) D.texte(c, '▲', 1290, y + 48, 30, '#80ed99');
        else if (avant < apresR) D.texte(c, '▼', 1290, y + 48, 30, '#ff8fa3');
        c.globalAlpha = 1;
      });
      if (P.etape + 1 < PROGRAMME.length) {
        var n = PROGRAMME[P.etape + 1];
        D.texte(c, 'Ensuite, à ' + heureTexte(n.h).toLowerCase() + ' : ' + DEFIS[n.id].nom, 960, 1000, 34, D.OR);
      }
    }

    function dessinerFinale(c, t) {
      var cl = P.classement, T = P.phaseT;
      D.guirlande(c, t, 0);
      D.sapin(c, 1700, 960, 520, t);
      if (T < 9.5) {
        var x = Math.min(560, -300 + T * 450);
        D.pereNoel(c, x, 960, 1.45, t, { salut: T < 2.5, parle: T > 0.5 && T < 3 || T > 5.6 && T < 7 });
        var bulle = T < 3.2 ? 'Ho ho ho ! Quelle soirée !' : T < 5.6 ? 'Le grand gagnant du Réveillon Fou est…' : cl[0].nom + ' !';
        D.panneau(c, 820, 200, 820, 260, { r: 40 });
        c.fillStyle = 'rgba(16,30,70,.94)'; c.beginPath(); c.moveTo(860, 420); c.lineTo(760, 520); c.lineTo(940, 440); c.fill();
        if (T >= 5.6) {
          var z = Math.min(1, (T - 5.6) / 0.35);
          c.save(); c.translate(1230, 330); c.scale(z, z);
          D.texte(c, bulle, 0, 0, 96, cl[0].couleur, { poids: 700, contour: 12, max: 760 });
          c.restore();
          D.texte(c, 'avec ' + cl[0].score + ' points · Bravo !', 1230, 420, 36, D.OR);
        } else D.paragraphe(c, bulle, 1230, 330, 740, 54, '#fff', { centre: true });
      } else {
        // Podium
        D.texte(c, 'Joyeux Noël !', 760, 110, 100, '#fff', { poids: 700, contour: 12, couleurContour: '#7a1020' });
        var places = [[1, 380, 300], [0, 760, 380], [2, 1140, 230]];
        places.forEach(function (pl) {
          var s = cl[pl[0]]; if (!s) return;
          var x = pl[1], hP = pl[2], y = 900 - hP;
          var g = c.createLinearGradient(0, y, 0, 900); g.addColorStop(0, ['#f6c453', '#d9dde6', '#d08a4e'][pl[0]]); g.addColorStop(1, D.assombrir(['#f6c453', '#d9dde6', '#d08a4e'][pl[0]], 0.4));
          c.fillStyle = g; D.rr(c, x - 150, y, 300, hP, 16); c.fill();
          D.texte(c, (pl[0] + 1) + '', x, y + 70, 90, '#fff', { poids: 700, contour: 8 });
          D.pion(c, x, y - 80, 62, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: estBot(s), bonnet: true, halo: pl[0] === 0 });
          D.texte(c, s.nom, x, y - 250, 44, '#fff', { poids: 700, max: 340 });
          D.texte(c, s.score + ' pts', x, y - 205, 34, D.OR, { poids: 700 });
        });
        for (var k = 3; k < cl.length; k++) D.texte(c, (k + 1) + 'e  ' + cl[k].nom + ' · ' + cl[k].score + ' pts', 760, 940 + (k - 3) * 44, 32, '#fff');
        if (T > 12 && Math.floor(T) % 6 === 0 && P.confettis.l.length < 80) P.confettis.lancer(60);
      }
    }

    var dernier = 0;
    function image(c, W, H, dtReel) {
      synchroniser();
      D.photos = {}; sieges.forEach(function (s) { if (s.photo) D.photos[s.couleur] = s.photo; });
      var dt = P.pause ? 0 : dtReel * VITESSE;
      P.t += dt; P.phaseT += dt; P.tReel += dtReel;
      majTimers();
      if (P.phase === 'regle') verifierPrets();
      if (P.phase === 'defi' && P.inst && P.inst.maj && dt > 0) { try { P.inst.maj(dt); } catch (e) { console.error(e); } }
      var t = P.tReel;
      D.debut(c, W, H);
      var plein = P.phase === 'defi' && P.inst && P.inst.plein;
      D.fond(c, W, H, t, dtReel, { voile: P.phase === 'defi' || P.phase === 'bilan' || P.phase === 'regle' ? (P.inst && P.inst.voile !== undefined ? P.inst.voile : 0.35) : 0, neigeForte: P.phase === 'accueil' || P.phase === 'finale' || P.phase === 'intro' });
      if (P.phase === 'accueil') dessinerAccueil(c, t);
      else if (P.phase === 'pendule') dessinerPendule(c, t);
      else if (P.phase === 'regle') dessinerRegle(c, t);
      else if (P.phase === 'bilan') dessinerBilan(c, t);
      else if (P.phase === 'finale') dessinerFinale(c, t);
      else if (P.phase === 'intro') dessinerIntro(c, t);
      else if (P.phase === 'defi' && P.inst) {
        if (!plein) entete(c, P.defi.nom, P.inst.sousTitre ? P.inst.sousTitre() : FORMATS[P.defi.format].emoji + ' ' + FORMATS[P.defi.format].nom);
        if (P.inst.dessiner) P.inst.dessiner(c, t);
        if (!plein && P.inst.bandeau !== false) bandeauSieges(c, P.inst.etatSiege);
      }
      P.confettis.dessiner(c, dtReel);
      if (P.pause) {
        var v = D.visible();
        c.fillStyle = 'rgba(5,10,35,.6)'; c.fillRect(v.x, v.y, v.w, v.h);
        D.panneau(c, 560, 380, 800, 300, { titre: 'Pause' });
        D.texte(c, '⏸', 960, 490, 110, '#fff');
        D.texte(c, 'L\'animateur reprend la partie depuis son téléphone', 960, 610, 32, D.OR);
      }
      if (P.inst && P.inst.dessinerPar) P.inst.dessinerPar(c, t);
      void dernier;
    }

    // Arrivée et départ des téléphones.
    function arrivee(j) {
      var s = installer(j);
      if (!s) { api.envoyer(j, { t: 'ui', ui: { emoji: '🎄', titre: 'Table complète', texte: 'Les 6 places sont prises.' } }); return; }
      if (P.phase === 'accueil') accueil();
      else renvoyer(s);
      if (P.inst && P.inst.arrivee) P.inst.arrivee(s);
    }
    function depart(j) {
      var s = siegeDe(j);
      synchroniser();
      if (s && P.inst && P.inst.depart) P.inst.depart(s);
      if (P.phase === 'accueil') accueil();
    }

    window.reveillonEtat = function () {
      return { phase: P.phase, etape: P.etape, court: P.court, t: P.t, defi: P.defi && P.defi.id, pause: P.pause, hote: P.hote,
        sieges: sieges.map(function (s) { return { nom: s.nom, score: s.score, bot: estBot(s), aide: s.aide, ui: s.ui && s.ui.titre }; }),
        inst: P.inst && P.inst.etat ? P.inst.etat() : null };
    };

    accueil();
    return {
      message: message, image: image, arrivee: arrivee, depart: depart,
      fin: function () { D.photos = {}; sieges.forEach(function (s) { s.photo = null; }); S.fond(false); if (P.inst && P.inst.fin) P.inst.fin(); P.gen++; window.reveillonEtat = null; },
      touche: function (k) {
        // Télécommande : OK = pause / reprise (pratique pour le dessert de minuit).
        if (k === 13 && P.phase !== 'accueil') mettrePause(!P.pause);
      }
    };
  }

  return { definir: definir, creerPartie: creerPartie, DEFIS: DEFIS, PROGRAMME: PROGRAMME, FORMATS: FORMATS, heureTexte: heureTexte };
})();
