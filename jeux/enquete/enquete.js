/*
 * Enquête — jeu coopératif de 2 à 4 joueurs.
 * Un meurtre, des suspects. Chaque joueur reçoit des indices SECRETS sur son téléphone : il faut se parler
 * (ou toucher un indice pour l'afficher sur la télé) et croiser les informations pour trouver le coupable.
 * Chaque affaire est tirée au hasard et vérifiée : avec tous les indices réunis il n'y a qu'un coupable possible,
 * et personne ne peut le trouver seul.
 * On peut rayer des suspects sur la télé depuis le téléphone. Pour accuser, tout le monde doit désigner
 * la même personne. 3 accusations par affaire : ⭐⭐⭐ si on trouve du premier coup.
 * Données (suspects, lieux, phrases) : jeux/enquete/donnees.js.
 * Hook de test : window.ENQUETE_DIFF = 'facile' | 'normal' | 'difficile' saute le choix de la difficulté.
 */
(function (F) {
  'use strict';
  var D = F.ENQUETE;
  var CREME = '#f6efe0', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61', PAPIER = '#f3e6cc', ENCRE = '#2a1d16';
  var FOND_TEL = 'linear-gradient(180deg,#3b1f2b,#140c14)';
  var ESSAIS = 3;

  var DIFFS = {
    facile: { nom: 'Facile', n: 5, cats: ['lieu', 'trace'], nv: { lieu: 4, trace: 3 }, neq: 0, meme: 0, leurres: 2 },
    normal: { nom: 'Normal', n: 6, cats: ['lieu', 'trace', 'pas'], nv: { lieu: 5, trace: 4, pas: 3 }, neq: 0.35, meme: 0, leurres: 3 },
    difficile: { nom: 'Difficile', n: 7, cats: ['lieu', 'trace', 'pas'], nv: { lieu: 6, trace: 5, pas: 4 }, neq: 0.35, meme: 0.45, leurres: 4 }
  };

  // ================= Fabrication d'une affaire =================

  // Ce que l'on peut déduire d'une liste d'indices : les suspects encore possibles.
  function resoudre(liste, n) {
    var crime = {}, groupes = {}, eqs = {}, neqs = {};
    function G(c) {
      if (!groupes[c]) { groupes[c] = []; for (var s = 0; s < n; s++) groupes[c].push(s); }
      return groupes[c];
    }
    function racine(g, s) { while (g[s] !== s) s = g[s]; return s; }
    liste.forEach(function (o) {
      if (o.type === 'crime') crime[o.c] = o.v;
      if (o.type === 'meme') { var g = G(o.c), a = racine(g, o.s), b = racine(g, o.t); if (a !== b) g[a] = b; }
    });
    liste.forEach(function (o) {
      if (o.type !== 'eq' && o.type !== 'neq') return;
      var k = o.c + ':' + racine(G(o.c), o.s), m = o.type === 'eq' ? eqs : neqs;
      (m[k] = m[k] || []).push(o.v);
    });
    var res = [];
    for (var s = 0; s < n; s++) {
      var possible = true;
      for (var c in crime) {
        var k = c + ':' + racine(G(c), s);
        if ((eqs[k] || []).some(function (v) { return v !== crime[c]; }) || (neqs[k] || []).indexOf(crime[c]) !== -1) possible = false;
      }
      if (possible) res.push(s);
    }
    return res;
  }

  function texteIndice(o, A) {
    var X = o.s >= 0 ? A.suspects[o.s] : null;
    var val = o.v !== undefined ? A.dom[o.c][o.v] : null;
    var t;
    if (o.type === 'crime') t = o.c === 'lieu' ? F.choisir(D.CRIME_LIEU) : val.crime;
    else if (o.type === 'meme') t = F.choisir(D.MEME);
    else if (o.c === 'lieu') t = F.choisir(o.type === 'eq' ? D.EQ_LIEU : D.NEQ_LIEU);
    else t = o.type === 'eq' ? val.eq : val.neq;
    return t.replace(/\{X\}/g, X ? X.p : '').replace(/\{Y\}/g, o.t !== undefined ? A.suspects[o.t].p : '')
      .replace(/\{e\}/g, X && X.f ? 'e' : '').replace(/\{d\}/g, o.c === 'lieu' && val ? val.d : '');
  }

  function tenter(cfg, nbJ, souple) {
    var decor = F.choisir(D.DECORS);
    var A = {
      decor: decor, cats: cfg.cats,
      suspects: F.melanger(D.SUSPECTS).slice(0, cfg.n),
      dom: { lieu: F.melanger(decor.lieux).slice(0, cfg.nv.lieu), trace: F.melanger(D.TRACES).slice(0, cfg.nv.trace), pas: F.melanger(D.PAS).slice(0, cfg.nv.pas || 1) },
      coupable: F.entier(0, cfg.n - 1), crime: {}, indices: [], raison: []
    };
    var n = cfg.n, cats = cfg.cats;
    cats.forEach(function (c) { A.crime[c] = F.entier(0, A.dom[c].length - 1); });
    // La vérité : où était chacun, quelle trace, quelles chaussures.
    var vrai = A.suspects.map(function (s, i) {
      var v = {};
      if (i === A.coupable) { cats.forEach(function (c) { v[c] = A.crime[c]; }); return v; }
      var differe = F.melanger(cats).slice(0, Math.random() < 0.7 ? 1 : 2);
      cats.forEach(function (c) {
        if (differe.indexOf(c) === -1 && Math.random() < 0.75) v[c] = A.crime[c];
        else { do { v[c] = F.entier(0, A.dom[c].length - 1); } while (v[c] === A.crime[c]); }
      });
      return v;
    });
    A.vrai = vrai;
    var deja = {};
    function ajout(o) { o.texte = texteIndice(o, A); A.indices.push(o); if (o.s >= 0) deja[o.s + '/' + o.c] = true; return o; }

    cats.forEach(function (c) { ajout({ type: 'crime', c: c, s: -1, v: A.crime[c] }); });
    // Un indice qui innocente chaque suspect (sauf le coupable).
    for (var i = 0; i < n; i++) {
      if (i === A.coupable) continue;
      var c = F.choisir(cats.filter(function (k) { return vrai[i][k] !== A.crime[k]; }));
      var o = null;
      if (c === 'lieu' && Math.random() < cfg.meme) {
        var amis = [];
        for (var k = 0; k < n; k++) if (k !== i && k !== A.coupable && vrai[k].lieu === vrai[i].lieu) amis.push(k);
        if (amis.length) o = { type: 'meme', c: 'lieu', s: i, t: F.choisir(amis) };
      }
      if (!o && Math.random() < cfg.neq) o = { type: 'neq', c: c, s: i, v: A.crime[c] };
      if (!o) o = { type: 'eq', c: c, s: i, v: vrai[i][c] };
      A.raison[i] = ajout(o);
    }
    // « X et Y ne se sont pas quittés » : il faut savoir où était Y.
    A.indices.filter(function (o) { return o.type === 'meme'; }).forEach(function (o) {
      var connu = A.indices.some(function (x) { return x.s === o.t && x.c === 'lieu' && x.type !== 'meme'; });
      if (!connu) ajout({ type: 'eq', c: 'lieu', s: o.t, v: vrai[o.t].lieu });
    });
    // Fausses pistes : des innocents qui ressemblent au coupable sur un point.
    var pistes = [];
    for (i = 0; i < n; i++) cats.forEach(function (c) { if (vrai[i][c] === A.crime[c] && !deja[i + '/' + c]) pistes.push([i, c]); });
    F.melanger(pistes).slice(0, cfg.leurres).forEach(function (p) { ajout({ type: 'eq', c: p[1], s: p[0], v: A.crime[p[1]] }); });

    // Distribution : les constatations sur la scène du crime d'abord, puis le reste, chacun son tour.
    var mains = [], dep = F.entier(0, nbJ - 1);
    for (var j = 0; j < nbJ; j++) mains.push([]);
    var crimes = A.indices.filter(function (o) { return o.type === 'crime'; });
    var autres = A.indices.filter(function (o) { return o.type !== 'crime'; });
    F.melanger(crimes).forEach(function (o, k) { mains[(dep + k) % nbJ].push(o); });
    F.melanger(autres).forEach(function (o, k) { mains[(dep + crimes.length + k) % nbJ].push(o); });
    A.mains = mains;
    A.indices.forEach(function (o, k) { o.id = k; });

    // Vérifications : un seul coupable possible avec tout, et chacun est indispensable.
    var tous = resoudre(A.indices, n);
    if (tous.length !== 1 || tous[0] !== A.coupable) return null;
    for (j = 0; j < nbJ; j++) {
      if (resoudre(mains[j], n).length < (souple ? 2 : 3)) return null;
      var sans = A.indices.filter(function (o) { return mains[j].indexOf(o) === -1; });
      if (nbJ > 1 && resoudre(sans, n).length < 2) return null;
    }
    return A;
  }

  function fabriquer(diff, nbJ) {
    var cfg = DIFFS[diff] || DIFFS.normal;
    for (var essai = 0; essai < 3000; essai++) {
      var A = tenter(cfg, nbJ, essai > 1500);
      if (A) { A.diff = diff; return A; }
    }
    return null;
  }

  // ================= Le jeu =================
  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      phase: 'choix', diff: null, A: null, num: 0, essais: ESSAIS, rayes: {}, epingles: [], annonce: null,
      debut: 0, duree: 0, resolues: 0, etoiles: 0, verdict: null, revele: null,
      particules: new F.Particules(), poussiere: []
    };
    for (var k = 0; k < 40; k++) S.poussiere.push({ x: Math.random() * 1600, y: Math.random() * 900, v: F.alea(4, 14), p: Math.random() * 6, r: F.alea(1, 2.5) });

    F.enqueteEtat = S; // pour les tests
    L.stats = function () { return { texte: '🔎 ' + S.resolues + ' résolue' + (S.resolues > 1 ? 's' : '') + ' · ⭐ ' + S.etoiles }; };
    L.initialiser({ main: [], vue: 'indices', accuse: null });

    function nom(i) { return S.A.suspects[i].p; }
    function e(i) { return S.A.suspects[i].f ? 'e' : ''; }
    function presents() { return L.joueurs.filter(function (P) { return L.connecte(P); }); }

    // ---------- Déroulement ----------
    function choisirDifficulte() {
      S.phase = 'choix';
      if (window.ENQUETE_DIFF) { nouvelleAffaire(window.ENQUETE_DIFF); return; }
      afficherTous();
    }

    function nouvelleAffaire(diff) {
      S.diff = diff;
      var A = fabriquer(diff, L.joueurs.length);
      if (!A) { api.toast('Impossible de préparer une affaire, on réessaie…'); A = fabriquer('facile', L.joueurs.length); }
      S.A = A; S.num++; S.essais = ESSAIS; S.rayes = {}; S.epingles = []; S.verdict = null; S.revele = null;
      S.phase = 'enquete'; S.debut = F.t; S.duree = 0;
      L.joueurs.forEach(function (P, j) {
        P.main = A.mains[j].slice().sort(function (a, b) { return (a.type === 'crime' ? 0 : 1) - (b.type === 'crime' ? 0 : 1); });
        P.vue = 'indices'; P.accuse = null;
      });
      S.annonce = { texte: 'Affaire n° ' + S.num, sous: A.decor.titre, couleur: OR, t0: F.t, duree: 3 };
      F.son.banniere();
      afficherTous();
    }

    function verifierAccusation() {
      var P = presents();
      if (!P.length || P.some(function (x) { return x.accuse === null; })) return;
      var s = P[0].accuse;
      if (P.every(function (x) { return x.accuse === s; })) { verdict(s); return; }
      S.annonce = { texte: 'Vous n\'êtes pas d\'accord !', sous: 'Mettez-vous d\'accord : tout le monde doit accuser la même personne.', couleur: CORAIL, t0: F.t, duree: 3 };
      F.son.buzz();
    }

    function verdict(s) {
      S.phase = 'verdict';
      S.verdict = { s: s, t0: F.t };
      F.son.roulement(2);
      afficherTous();
      F.attendre(2.3).then(function () {
        if (L.arrete || S.phase !== 'verdict') return;
        if (s === S.A.coupable) { reveler(true); return; }
        S.essais--;
        S.rayes[s] = true;
        S.verdict = null;
        L.joueurs.forEach(function (P) { P.accuse = null; P.vue = 'indices'; });
        F.son.perte();
        if (S.essais <= 0) {
          S.annonce = { texte: nom(s) + ' est innocent' + e(s) + ' !', sous: 'Plus d\'accusation possible…', couleur: CORAIL, t0: F.t, duree: 2.5 };
          S.phase = 'attente';
          afficherTous();
          F.attendre(2.6).then(function () { if (!L.arrete) reveler(false); });
          return;
        }
        S.annonce = {
          texte: nom(s) + ' est innocent' + e(s) + ' !', sous: S.A.raison[s] ? S.A.raison[s].texte : '',
          couleur: CORAIL, t0: F.t, duree: 4.5
        };
        S.phase = 'enquete';
        afficherTous();
      });
    }

    function reveler(gagne) {
      S.phase = 'revele';
      S.duree = F.t - S.debut;
      var etoiles = gagne ? S.essais : 0;
      if (gagne) { S.resolues++; S.etoiles += etoiles; }
      S.revele = { gagne: gagne, etoiles: etoiles, t0: F.t };
      S.verdict = null; S.annonce = null;
      if (gagne) {
        F.son.etoile(); setTimeout(function () { F.son.fanfare(); }, 600);
        S.particules.gerbe(330, 420, 60, { couleurs: [OR, MENTHE, CREME, CORAIL], vmax: 700 });
      } else F.son.perte();
      afficherTous();
    }

    // ---------- Téléphones ----------
    function construireUI(P) {
      var A = S.A;
      if (S.phase === 'choix') {
        return {
          emoji: '🔎', titre: 'Enquête', fond: FOND_TEL,
          texte: 'Choisissez la difficulté (le premier qui touche décide).',
          boutons: [
            { id: 'facile', label: '🟢 Facile', sous: '5 suspects · 2 choses à découvrir', couleur: MENTHE },
            { id: 'normal', label: '🟡 Normal', sous: '6 suspects · 3 choses à découvrir', couleur: OR },
            { id: 'difficile', label: '🔴 Difficile', sous: '7 suspects · indices plus tordus', couleur: CORAIL }
          ]
        };
      }
      if (S.phase === 'verdict') return { emoji: '⚖️', titre: 'Verdict…', texte: 'Regardez la télé !', fond: FOND_TEL };
      if (S.phase === 'attente') return { emoji: '😬', titre: 'Raté…', texte: 'Regardez la télé.', fond: FOND_TEL };
      if (S.phase === 'revele') {
        var R = S.revele;
        return {
          emoji: R.gagne ? '🎉' : '💀', fond: FOND_TEL,
          titre: R.gagne ? 'Affaire résolue !' : 'Le coupable s\'en sort…',
          texte: (R.gagne ? '⭐'.repeat(R.etoiles) + ' ' : '') + 'C\'était ' + nom(A.coupable) + '. Toute l\'explication est sur la télé.',
          boutons: [
            { id: 'suivante', label: '🔎 Affaire suivante', couleur: MENTHE },
            { id: 'difficulte', label: '🎚️ Changer la difficulté', couleur: OR },
            { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }
          ]
        };
      }
      if (P.vue === 'suspects' || P.vue === 'accuser') {
        var accuser = P.vue === 'accuser';
        var b = A.suspects.map(function (s, i) {
          return {
            id: (accuser ? 'a' : 'r') + i, label: (S.rayes[i] ? '❌ ' : s.e + ' ') + s.p, sous: s.r,
            couleur: S.rayes[i] ? '#6c757d' : (accuser ? '#ffb3a7' : PAPIER)
          };
        });
        b.push({ id: 'v_indices', label: '↩ Mes indices', couleur: '#adb5bd' });
        return {
          emoji: accuser ? '⚖️' : '❌', fond: FOND_TEL, disposition: 'grille',
          titre: accuser ? 'Qui est coupable ?' : 'Rayer des suspects',
          texte: accuser
            ? 'Tout le monde doit accuser la même personne. Il vous reste ' + S.essais + ' accusation' + (S.essais > 1 ? 's' : '') + '.'
            : 'Touche un suspect pour le rayer sur la télé (ou pour le remettre).',
          boutons: b
        };
      }
      if (P.vue === 'attente') {
        var autres = presents().filter(function (x) { return x !== P; });
        var pasPret = autres.filter(function (x) { return x.accuse === null; });
        var desaccord = autres.filter(function (x) { return x.accuse !== null && x.accuse !== P.accuse; });
        var txt = desaccord.length
          ? 'Pas d\'accord : ' + desaccord.map(function (x) { return x.nom + ' accuse ' + nom(x.accuse); }).join(', ') + '.'
          : (pasPret.length ? 'En attente de ' + pasPret.map(function (x) { return x.nom; }).join(' et ') + '…' : 'Verdict…');
        return {
          emoji: A.suspects[P.accuse].e, titre: 'Tu accuses ' + nom(P.accuse), texte: txt, fond: FOND_TEL,
          boutons: [{ id: 'changer', label: '↩ Changer d\'avis', couleur: '#adb5bd' }]
        };
      }
      // Vue principale : les indices secrets.
      var epingle = {};
      S.epingles.forEach(function (x) { epingle[x.o.id] = true; });
      var liste = P.main.map(function (o) {
        var cat = D.CATEGORIES[o.c];
        return {
          id: 'i' + o.id, label: (epingle[o.id] ? '📌 ' : '') + o.texte,
          sous: o.type === 'crime' ? cat.e + ' Scène du crime' + (epingle[o.id] ? ' · sur la télé' : '') : (epingle[o.id] ? 'Affiché sur la télé · touche pour retirer' : ''),
          couleur: o.type === 'crime' ? OR : (epingle[o.id] ? '#c9f2e7' : PAPIER)
        };
      });
      liste.push({ id: 'v_suspects', label: '❌ Rayer des suspects', couleur: '#adb5bd' });
      liste.push({ id: 'v_accuser', label: '⚖️ Accuser', couleur: CORAIL });
      return {
        emoji: '🕵️', titre: 'Tes indices secrets', fond: FOND_TEL,
        texte: 'Ne montre pas ton écran ! Lis-les à voix haute, ou touche un indice pour l\'afficher sur la télé.',
        boutons: liste
      };
    }

    function afficher(P) {
      if (L.arrete) return;
      var ui = construireUI(P);
      L.annuler(P, 'x');
      if (!ui.boutons) { L.ui(P, ui); return; }
      L.demander(P, ui, 'x', 36000).then(function (r) {
        if (L.arrete || r === 'x' || r === undefined || r === null) return;
        action(P, String(r));
      });
    }
    function afficherTous() { L.joueurs.forEach(afficher); }

    function action(P, id) {
      if (S.phase === 'choix') {
        if (DIFFS[id]) nouvelleAffaire(id); else afficher(P);
        return;
      }
      if (S.phase === 'revele') {
        if (id === 'suivante') nouvelleAffaire(S.diff);
        else if (id === 'difficulte') choisirDifficulte();
        else if (id === 'menu') api.quitter();
        else afficher(P);
        return;
      }
      if (S.phase !== 'enquete') { afficher(P); return; }
      var c = id.charAt(0), n = parseInt(id.slice(1), 10);
      if (id === 'v_indices' || id === 'v_suspects' || id === 'v_accuser') {
        P.vue = id.slice(2);
        afficher(P);
      } else if (id === 'changer') {
        P.accuse = null; P.vue = 'accuser';
        afficherTous();
      } else if (c === 'i' && !isNaN(n)) {
        var o = P.main.filter(function (x) { return x.id === n; })[0];
        if (o) {
          var deja = S.epingles.filter(function (x) { return x.o === o; })[0];
          if (deja) S.epingles.splice(S.epingles.indexOf(deja), 1);
          else { S.epingles.push({ o: o, P: P, t0: F.t }); F.son.pop(); }
        }
        afficher(P);
      } else if (c === 'r' && !isNaN(n) && n < S.A.suspects.length) {
        S.rayes[n] = !S.rayes[n];
        F.son.clic();
        L.joueurs.forEach(function (Q) { if (Q === P || Q.vue === 'suspects' || Q.vue === 'accuser') afficher(Q); });
      } else if (c === 'a' && !isNaN(n) && n < S.A.suspects.length) {
        P.accuse = n; P.vue = 'attente';
        F.son.tic();
        verifierAccusation();
        if (S.phase === 'enquete') L.joueurs.forEach(function (Q) { if (Q === P || Q.vue === 'attente') afficher(Q); });
      } else afficher(P);
    }

    // ---------- Dessin ----------
    function lignes(c, txt, largeur, taille, poids) {
      c.font = (poids || 600) + ' ' + Math.round(taille) + 'px ' + F.POLICE;
      var mots = String(txt).split(' '), l = '', res = [];
      mots.forEach(function (m) {
        var essai = l ? l + ' ' + m : m;
        if (c.measureText(essai).width > largeur && l) { res.push(l); l = m; } else l = essai;
      });
      if (l) res.push(l);
      return res;
    }
    function ecrire(c, txt, x, y, largeur, taille, couleur, opts) {
      opts = opts || {};
      var ls = lignes(c, txt, largeur, taille, opts.poids);
      var h = taille * 1.22;
      ls.forEach(function (l, i) { F.texte(c, l, x, y + i * h, taille, couleur, { contour: false, poids: opts.poids || 600, align: opts.align || 'left' }); });
      return ls.length * h;
    }
    function ajuste(c, txt, x, y, largeur, taille, couleur, opts) {
      opts = opts || {};
      c.font = (opts.poids || 700) + ' ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, poids: opts.poids || 700, align: opts.align });
    }

    function fond(c) {
      var teinte = S.A ? S.A.decor.teinte : '#5e1f2c';
      var g = c.createRadialGradient(420, 120, 50, 800, 450, 1100);
      g.addColorStop(0, F.eclaircir(teinte, 0.12)); g.addColorStop(0.5, F.assombrir(teinte, 0.45)); g.addColorStop(1, '#0b070b');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Poussière dans la lumière de la lampe
      S.poussiere.forEach(function (p) {
        var y = (p.y + F.t * p.v) % 900;
        c.globalAlpha = 0.12 + 0.1 * Math.sin(F.t + p.p);
        c.fillStyle = CREME; c.beginPath(); c.arc(p.x + Math.sin(F.t * 0.5 + p.p) * 10, y, p.r, 0, 7); c.fill();
      });
      c.globalAlpha = 1;
    }

    function entete(c) {
      var A = S.A;
      ajuste(c, '🔎 Affaire n° ' + S.num + ' · ' + A.decor.titre, 50, 52, 1080, 42, CREME, { align: 'left' });
      F.texte(c, A.decor.recit, 50, 102, 25, 'rgba(246,239,224,.85)', { contour: false, poids: 600, align: 'left' });
      var aTrouver = A.cats.map(function (k) { var x = D.CATEGORIES[k]; return x.e + ' ' + x.nom; }).join('   ·   ');
      F.texte(c, 'À découvrir ensemble :   ' + aTrouver + '   ·   🕵️ le coupable', 50, 142, 22, OR, { contour: false, poids: 600, align: 'left' });
      // Accusations restantes et chrono
      var t = S.phase === 'revele' ? S.duree : F.t - S.debut;
      var mn = Math.floor(t / 60), sc = Math.floor(t % 60);
      F.texte(c, '⏱ ' + mn + ':' + (sc < 10 ? '0' : '') + sc, 1550, 50, 34, CREME, { contour: false, align: 'right' });
      var acc = '';
      for (var i = 0; i < ESSAIS; i++) acc += i < S.essais ? '⚖️' : '▫️';
      F.texte(c, 'Accusations ' + acc, 1550, 98, 24, 'rgba(246,239,224,.85)', { contour: false, poids: 600, align: 'right' });
      F.texte(c, DIFFS[S.diff].nom + (S.resolues ? ' · ' + S.resolues + ' résolue' + (S.resolues > 1 ? 's' : '') + ' · ⭐ ' + S.etoiles : ''), 1550, 140, 20, 'rgba(246,239,224,.6)', { contour: false, poids: 600, align: 'right' });
    }

    function carteSuspect(c, i, x, y, w, h, grand) {
      var s = S.A.suspects[i], raye = S.rayes[i];
      var penche = ((i * 37) % 7 - 3) * 0.006;
      var vise = S.verdict && S.verdict.s === i;
      c.save();
      c.translate(x + w / 2, y + h / 2); c.rotate(grand ? -0.02 : penche);
      if (vise) { var z = 1 + 0.04 * Math.sin((F.t - S.verdict.t0) * 14); c.scale(z, z); }
      c.globalAlpha = raye && !grand ? 0.42 : 1;
      c.shadowColor = vise ? OR : 'rgba(0,0,0,.55)'; c.shadowBlur = vise ? 40 : 18; c.shadowOffsetY = vise ? 0 : 8;
      c.fillStyle = PAPIER; F.rr(c, -w / 2, -h / 2, w, h, 14); c.fill();
      c.shadowBlur = 0; c.shadowOffsetY = 0;
      // Cadre photo
      c.fillStyle = '#d8c6a3'; F.rr(c, -w / 2 + 14, -h / 2 + 14, w - 28, h * 0.48, 10); c.fill();
      c.font = Math.round(h * 0.3) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(s.e, 0, -h / 2 + 14 + h * 0.25);
      ajuste(c, s.p, 0, h * 0.1, w - 24, grand ? 56 : 32, ENCRE);
      ajuste(c, s.n, 0, h * 0.1 + (grand ? 52 : 30), w - 24, grand ? 30 : 19, '#6b4e3d', { poids: 600 });
      ajuste(c, s.r, 0, h * 0.1 + (grand ? 92 : 56), w - 24, grand ? 28 : 18, '#8a6a52', { poids: 500 });
      c.globalAlpha = 1;
      if (raye && !grand) {
        c.strokeStyle = 'rgba(214,40,40,.85)'; c.lineWidth = 10; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-w / 2 + 20, -h / 2 + 20); c.lineTo(w / 2 - 20, h / 2 - 20);
        c.moveTo(w / 2 - 20, -h / 2 + 20); c.lineTo(-w / 2 + 20, h / 2 - 20); c.stroke();
      }
      // Pastilles des joueurs qui accusent
      if (!grand && S.phase !== 'revele') {
        var qui = L.joueurs.filter(function (P) { return P.accuse === i; });
        qui.forEach(function (P, k) {
          var px = w / 2 - 22 - k * 40, py = -h / 2 + 8;
          c.fillStyle = P.couleur; c.beginPath(); c.arc(px, py, 18, 0, 7); c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
          F.texte(c, P.nom.charAt(0).toUpperCase(), px, py + 1, 20, '#fff', { contour: false });
        });
      }
      c.restore();
    }

    function suspects(c) {
      var n = S.A.suspects.length, cols = n <= 6 ? 3 : 4, rangs = Math.ceil(n / cols);
      var X0 = 40, Y0 = 185, W = 960, H = 530, gx = 22, gy = 24;
      var w = (W - (cols - 1) * gx) / cols, h = Math.min(250, (H - (rangs - 1) * gy) / rangs);
      for (var i = 0; i < n; i++) {
        var r = Math.floor(i / cols), k = i % cols;
        var dansRang = Math.min(cols, n - r * cols);
        var x = X0 + (W - (dansRang * w + (dansRang - 1) * gx)) / 2 + k * (w + gx);
        carteSuspect(c, i, x, Y0 + r * (h + gy), w, h);
      }
    }

    function tableau(c) {
      var x = 1030, y = 185, w = 530, h = 530;
      c.save();
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
      c.fillStyle = '#7a4e33'; F.rr(c, x, y, w, h, 18); c.fill();
      c.restore();
      c.fillStyle = '#9a6a48'; F.rr(c, x + 12, y + 12, w - 24, h - 24, 12); c.fill();
      // Grain du liège
      var rnd = F.graine(7);
      c.fillStyle = 'rgba(60,30,15,.25)';
      for (var k = 0; k < 160; k++) { c.beginPath(); c.arc(x + 16 + rnd() * (w - 32), y + 16 + rnd() * (h - 32), 1 + rnd() * 2, 0, 7); c.fill(); }
      F.texte(c, '📌 Indices affichés', x + w / 2, y + 42, 28, CREME, { contour: 'rgba(0,0,0,.4)' });
      var ny = y + 78, montres = S.epingles.slice().reverse(), caches = 0;
      if (!montres.length) {
        ecrire(c, 'Touchez un indice sur votre téléphone pour l\'afficher ici. Ou lisez-les à voix haute !', x + w / 2, y + 230, w - 90, 24, 'rgba(246,239,224,.85)', { align: 'center' });
      }
      montres.forEach(function (ep, k) {
        var ls = lignes(c, ep.o.texte, w - 80, 21, 600);
        var nh = ls.length * 26 + 34;
        if (ny + nh > y + h - 16) { caches++; return; }
        var apparition = Math.min(1, (F.t - ep.t0) * 4);
        c.save();
        c.globalAlpha = apparition;
        c.translate(x + w / 2, ny + nh / 2); c.rotate(((ep.o.id * 13) % 5 - 2) * 0.006);
        c.fillStyle = ep.o.type === 'crime' ? '#ffe9a8' : '#fffaf0';
        c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4;
        F.rr(c, -(w - 40) / 2, -nh / 2, w - 40, nh, 6); c.fill();
        c.shadowBlur = 0; c.shadowOffsetY = 0;
        c.fillStyle = ep.P.couleur; F.rr(c, -(w - 40) / 2, -nh / 2, 10, nh, 4); c.fill();
        F.texte(c, (ep.o.type === 'crime' ? D.CATEGORIES[ep.o.c].e + ' Scène du crime · ' : '') + ep.P.nom, -(w - 40) / 2 + 22, -nh / 2 + 15, 15, '#8a6a52', { contour: false, poids: 700, align: 'left' });
        ls.forEach(function (l, i) { F.texte(c, l, -(w - 40) / 2 + 22, -nh / 2 + 38 + i * 26, 21, ENCRE, { contour: false, poids: 600, align: 'left' }); });
        c.restore();
        ny += nh + 10;
      });
      if (caches) F.texte(c, '+ ' + caches + ' indice' + (caches > 1 ? 's' : '') + ' plus ancien' + (caches > 1 ? 's' : ''), x + w / 2, y + h - 22, 18, CREME, { contour: false });
    }

    function lieux(c) {
      var A = S.A;
      if (A.cats.indexOf('lieu') === -1) return;
      var ls = A.dom.lieu, y = 748;
      F.texte(c, 'Les lieux', 50, y + 4, 22, 'rgba(246,239,224,.7)', { contour: false, poids: 700, align: 'left' });
      var x = 175, w = (1560 - x - (ls.length - 1) * 12) / ls.length;
      ls.forEach(function (l, i) {
        c.fillStyle = 'rgba(246,239,224,.1)'; F.rr(c, x + i * (w + 12), y - 24, w, 52, 14); c.fill();
        ajuste(c, l.e + ' ' + l.court, x + i * (w + 12) + w / 2, y + 2, w - 16, 22, CREME, { poids: 600 });
      });
      F.texte(c, 'Chacun a des indices secrets sur son téléphone : parlez-vous ! Quand vous êtes sûrs, accusez tous la même personne.', 800, 830, 23, 'rgba(246,239,224,.75)', { contour: false, poids: 600 });
    }

    function annonce(c) {
      var a = S.annonce;
      if (!a) return;
      var t = (F.t - a.t0) * F.V;
      if (t > a.duree) { S.annonce = null; return; }
      var e1 = Math.min(1, t / 0.3), s = Math.max(0, (t - (a.duree - 0.3)) / 0.3);
      c.save(); c.globalAlpha = 1 - s; c.translate(800, 450); c.scale(F.ease.back(e1), F.ease.back(e1));
      var ls = a.sous ? lignes(c, a.sous, 880, 30, 600) : [], h = 130 + ls.length * 38;
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -494, -h / 2 + 10, 1000, h, 30); c.fill();
      c.fillStyle = a.couleur; F.rr(c, -500, -h / 2, 1000, h, 30); c.fill();
      ajuste(c, a.texte, 0, -h / 2 + 62, 920, 58, '#1a1020');
      ls.forEach(function (l, i) { F.texte(c, l, 0, -h / 2 + 122 + i * 38, 30, '#1a1020', { contour: false, poids: 600 }); });
      c.restore();
    }

    function verdictDessin(c) {
      if (!S.verdict) return;
      var t = (F.t - S.verdict.t0) * F.V;
      c.fillStyle = 'rgba(0,0,0,' + Math.min(0.55, t * 0.5) + ')'; c.fillRect(0, 0, 1600, 900);
      carteSuspect(c, S.verdict.s, 600, 190, 400, 470, true);
      F.texte(c, 'Vous accusez ' + nom(S.verdict.s) + '…', 800, 740, 48, CREME, { contour: false });
    }

    function revelation(c) {
      var R = S.revele, A = S.A;
      if (!R) return;
      var t = (F.t - R.t0) * F.V;
      c.fillStyle = 'rgba(8,5,8,' + Math.min(0.96, t * 1.5) + ')'; c.fillRect(0, 0, 1600, 900);
      if (t < 0.3) return;
      c.save(); c.globalAlpha = Math.min(1, (t - 0.3) * 2);
      carteSuspect(c, A.coupable, 110, 200, 420, 480, true);
      ajuste(c, R.gagne ? 'Affaire résolue !' : 'Le coupable vous a échappé…', 320, 90, 520, 50, R.gagne ? OR : CORAIL);
      F.texte(c, 'C\'était ' + nom(A.coupable) + ' !', 320, 150, 36, CREME, { contour: false });
      if (R.gagne) {
        for (var i = 0; i < 3; i++) {
          var p = Math.min(1, Math.max(0, (t - 0.8 - i * 0.35) * 3));
          c.save(); c.globalAlpha = i < R.etoiles ? 1 : 0.2;
          F.etoile(c, 230 + i * 90, 740, 34 * (i < R.etoiles ? F.ease.back(p) : 1), 0);
          c.restore();
        }
      }
      var mn = Math.floor(S.duree / 60), sc = Math.floor(S.duree % 60);
      F.texte(c, (R.gagne ? 'Trouvé' : 'Enquête') + ' en ' + mn + ' min ' + (sc < 10 ? '0' : '') + sc + ' s', 320, 810, 26, 'rgba(246,239,224,.75)', { contour: false, poids: 600 });

      // Le raisonnement
      var x = 620, y = 70, largeur = 930;
      F.texte(c, 'La solution', x, y, 36, OR, { contour: false, align: 'left' });
      y += 44;
      A.cats.forEach(function (k) {
        var o = A.indices.filter(function (z) { return z.type === 'crime' && z.c === k; })[0];
        y += ecrire(c, D.CATEGORIES[k].e + ' ' + o.texte, x, y, largeur, 23, '#ffe9a8') + 4;
      });
      y += 10;
      F.texte(c, 'Les innocents', x, y, 28, OR, { contour: false, align: 'left' });
      y += 36;
      A.suspects.forEach(function (s, i) {
        if (i === A.coupable) return;
        var o = A.raison[i];
        var txt = s.e + ' ' + o.texte;
        if (o.type === 'meme') {
          var ami = A.indices.filter(function (z) { return z.s === o.t && z.c === 'lieu' && z.type !== 'meme'; })[0];
          if (ami) txt += ' ' + ami.texte;
        }
        y += ecrire(c, txt, x, y, largeur, 21, CREME) + 4;
      });
      y += 10;
      var cs = A.suspects[A.coupable];
      ecrire(c, '🕵️ Il ne reste que ' + cs.p + ' : ' + A.cats.map(function (k) {
        if (k === 'lieu') return 'présent' + (cs.f ? 'e' : '') + ' ' + A.dom.lieu[A.crime.lieu].d;
        var v = A.dom[k][A.crime[k]];
        return v.eq.replace('{X} ', '').replace(/\.$/, '');
      }).join(', ') + '.', x, y, largeur, 23, MENTHE, { poids: 700 });
      F.texte(c, 'Affaire suivante, difficulté ou menu : sur les téléphones', 1100, 870, 22, 'rgba(246,239,224,.6)', { contour: false, poids: 600 });
      c.restore();
      if (R.gagne && Math.random() < 0.2) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([OR, MENTHE, CREME, CORAIL]), forme: 'confetti' });
    }

    function ecranChoix(c) {
      F.texte(c, '🔎 Enquête', 800, 260, 96, CREME, { contour: false });
      F.texte(c, 'Un crime, des suspects, et des indices cachés sur chaque téléphone.', 800, 380, 34, 'rgba(246,239,224,.9)', { contour: false, poids: 600 });
      F.texte(c, 'Personne ne peut trouver seul : il faudra mettre vos indices en commun.', 800, 432, 34, 'rgba(246,239,224,.9)', { contour: false, poids: 600 });
      F.texte(c, 'Choisissez la difficulté sur un téléphone…', 800, 560, 36, OR, { contour: false });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      F.virtuel(c, W, H, '#0b070b');
      fond(c);
      if (S.phase === 'choix' || !S.A) ecranChoix(c);
      else {
        entete(c);
        suspects(c);
        tableau(c);
        lieux(c);
        verdictDessin(c);
        revelation(c);
        annonce(c);
      }
      S.particules.dessiner(c);
      c.restore();
    }

    choisirDifficulte();

    return {
      image: image,
      message: function (j, m) { L.recevoir(j, m); },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) afficher(P);
        else L.arrivee(j, { emoji: '🍿', titre: 'Enquête en cours', texte: 'Regarde la télé ! Tu rejoindras l\'enquête à la prochaine partie.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  // Pour les tests : Fiesta.enqueteFabriquer('normal', 2)
  F.enqueteFabriquer = fabriquer;
  F.enqueteResoudre = resoudre;

  Console.ajouterJeu({
    id: 'enquete', nom: 'Enquête', emoji: '🔎', fond: 'linear-gradient(135deg,#3b1f2b,#7a4e33)',
    description: 'En équipe : chacun a des indices secrets sur son téléphone. Mettez-les en commun pour démasquer le coupable.',
    min: 2, max: 4, perso: true, barre: false, creer: creer
  });
})(Fiesta);
