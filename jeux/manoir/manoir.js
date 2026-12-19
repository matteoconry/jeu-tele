/*
 * Mystère au Manoir — jeu de déduction de 2 à 6 joueurs (les règles du grand classique, avec un manoir à nous).
 * Le comte de Corvol a été tué. Un suspect, une arme et une pièce sont cachés dans le dossier secret.
 * Les autres cartes sont distribuées (celles qui restent sont posées face visible).
 * À son tour : on lance les deux dés (ou on prend un passage secret), on avance dans les couloirs du manoir.
 * Dans une pièce, on soupçonne : « Je soupçonne X, avec l'arme Y, dans cette pièce. » Le suspect et l'arme y sont amenés.
 * Les joueurs suivants, chacun son tour, doivent montrer EN SECRET une de ces cartes s'ils en ont une.
 * À tout moment de son tour, on peut accuser : juste = victoire, faux = éliminé (on continue à montrer ses cartes).
 * Le téléphone sert de manette, de main de cartes et de fiche de détective (js/fiche-manoir.js).
 * Hooks de test : window.MANOIR_DES = total forcé des dés ; window.MANOIR_SOLUTION = [s, a, p] ; Fiesta.manoirEtat().
 */
(function (F) {
  'use strict';
  var D = F.MANOIR;
  var CASE = 34, BX = 22, BY = 20; // plateau : 24 × 25 cases de 34 px dans l'écran virtuel 1600 × 900
  var PX0 = 870, PW = 710;           // panneau de droite
  var NUIT = '#140b10', OR = '#e8c36a', CREME = '#f6ecd6', ROUGE = '#e05252', VERT = '#7bd88f';
  var FOND_TEL = 'linear-gradient(180deg,#3a1720,#120a0e)';
  var COULOIR = '#e9d49a', COULOIR2 = '#dcc283';

  // ---------- Plan ----------
  var plan = []; // plan[y][x] = -2 vide, -3 escalier, -1 couloir, sinon numéro de la pièce
  (function () {
    var x, y;
    for (y = 0; y < D.HAUT; y++) { plan.push([]); for (x = 0; x < D.LARG; x++) plan[y].push(-1); }
    D.PIECES.forEach(function (p, i) {
      for (y = p.r[1]; y < p.r[1] + p.r[3]; y++) for (x = p.r[0]; x < p.r[0] + p.r[2]; x++) plan[y][x] = i;
    });
    var c = D.CENTRE;
    for (y = c[1]; y < c[1] + c[3]; y++) for (x = c[0]; x < c[0] + c[2]; x++) plan[y][x] = -3;
    D.VIDES.forEach(function (v) { plan[v[1]][v[0]] = -2; });
  })();
  // devant[clé de case] = liste des pièces dont la porte donne sur cette case
  var devant = {};
  D.PIECES.forEach(function (p, i) { p.portes.forEach(function (d) { var k = d[2] + ',' + d[3]; (devant[k] = devant[k] || []).push(i); }); });
  function couloir(x, y) { return x >= 0 && y >= 0 && x < D.LARG && y < D.HAUT && plan[y][x] === -1; }

  // ---------- Cartes ----------
  // Identifiants : 's0'…'s5' (suspects), 'a0'…'a5' (armes), 'p0'…'p8' (pièces).
  function carte(id) {
    var t = id[0], i = +id.slice(1);
    var o = t === 's' ? D.SUSPECTS[i] : t === 'a' ? D.ARMES[i] : D.PIECES[i];
    return { id: id, t: t, i: i, nom: o.nom, e: o.e, c: o.c };
  }
  function nomCarte(id) { return carte(id).nom; }
  var TOUTES = [];
  D.SUSPECTS.forEach(function (_, i) { TOUTES.push('s' + i); });
  D.ARMES.forEach(function (_, i) { TOUTES.push('a' + i); });
  D.PIECES.forEach(function (_, i) { TOUTES.push('p' + i); });

  function catalogue() {
    return {
      s: D.SUSPECTS.map(function (x) { return [x.nom, x.e, x.c]; }),
      a: D.ARMES.map(function (x) { return [x.nom, x.e, null, x.avec]; }),
      p: D.PIECES.map(function (x) { return [x.nom, x.e, null, x.d]; })
    };
  }

  function creer(api) {
    var L = F.creerLien(api);
    F.t = 0; F.viderAnims();
    var S;
    var cleNum = 0;

    function nouvellePartie(garderPersos) {
      var anciens = S ? S.joueurs : null;
      L.initialiser({ perso: -1, cartes: function () { return []; }, vus: function () { return []; }, elimine: false, deplace: false });
      if (garderPersos && anciens) L.joueurs.forEach(function (P) {
        anciens.forEach(function (A) { if (A.num === P.num) P.perso = A.perso; });
      });
      S = {
        id: 'm' + Date.now().toString(36),
        phase: 'choix', joueurs: L.joueurs, ordre: [], tour: 0, etape: null, cle: '',
        pions: D.SUSPECTS.map(function (s, i) {
          return { s: i, x: s.depart[0], y: s.depart[1], piece: -1, ax: null, ay: null, saut: 0 };
        }),
        armes: [], journal: [], des: null, desAnim: 0, options: [], soup: null, annonce: null,
        enveloppe: null, visibles: [], gagnant: null, finTexte: '', surbrillance: null, particules: []
      };
      // Armes : une par pièce, au hasard.
      var pieces = F.melanger(D.PIECES.map(function (_, i) { return i; }));
      S.armes = D.ARMES.map(function (_, i) { return pieces[i]; });
      if (L.joueurs.every(function (P) { return P.perso >= 0; }) && garderPersos) distribuer();
      else majTous();
    }

    function joueurDuPerso(s) {
      for (var i = 0; i < S.joueurs.length; i++) if (S.joueurs[i].perso === s) return S.joueurs[i];
      return null;
    }
    function actif() { return S.ordre[S.tour]; }
    function pionDe(P) { return S.pions[P.perso]; }

    function noter(txt, prive) {
      S.journal.push({ txt: txt, prive: prive || 0 });
      if (S.journal.length > 120) S.journal.shift();
    }

    // ---------- Distribution ----------
    function distribuer() {
      var sol = window.MANOIR_SOLUTION;
      S.enveloppe = sol ? ['s' + sol[0], 'a' + sol[1], 'p' + sol[2]]
        : ['s' + F.entier(0, 5), 'a' + F.entier(0, 5), 'p' + F.entier(0, D.PIECES.length - 1)];
      var reste = F.melanger(TOUTES.filter(function (c) { return S.enveloppe.indexOf(c) < 0; }));
      // Ordre du jeu : celui des personnages (la Duchesse Grenat commence).
      S.ordre = S.joueurs.slice().sort(function (a, b) { return a.perso - b.perso; });
      var n = S.ordre.length, parJoueur = Math.floor(reste.length / n);
      S.ordre.forEach(function (P, k) { P.cartes = trier(reste.slice(k * parJoueur, (k + 1) * parJoueur)); P.vus = []; P.elimine = false; P.deplace = false; });
      S.visibles = trier(reste.slice(n * parJoueur));
      S.phase = 'jeu';
      S.tour = 0;
      noter('🕯️ Le comte de Corvol a été tué ! Qui ? Avec quoi ? Où ?');
      if (S.visibles.length) noter('👁 Cartes visibles par tous : ' + S.visibles.map(nomCarte).join(', ') + '.');
      F.son.banniere();
      debutTour();
    }
    function trier(l) { return l.slice().sort(function (a, b) { return TOUTES.indexOf(a) - TOUTES.indexOf(b); }); }

    // ---------- Tours ----------
    function nouvelleCle() { S.cle = 'k' + (++cleNum); return S.cle; }
    function poser(etape) { nouvelleCle(); S.etape = etape; majTous(); }

    function debutTour() {
      S.des = null; S.options = []; S.surbrillance = null; S.soup = null;
      var P = actif(), pion = pionDe(P);
      var e = { type: 'debut', des: true, passage: null, ici: null };
      if (pion.piece >= 0) {
        var pas = D.PIECES[pion.piece].passage;
        if (pas !== undefined) e.passage = D.PIECES[pas].nom;
        if (P.deplace) e.ici = D.PIECES[pion.piece].nom;
      }
      // Bloqué de partout (dans le couloir) : il pourra quand même finir son tour.
      poser(e);
      F.son.pop();
      var j = L.jDe(P); if (j) api.envoyer(j, { t: 'vibre', ms: [60, 40, 60] });
    }

    function finTour() {
      var P = actif();
      P.deplace = false;
      var n = S.ordre.length;
      for (var k = 1; k <= n; k++) {
        var i = (S.tour + k) % n;
        if (!S.ordre[i].elimine) { S.tour = i; break; }
      }
      debutTour();
    }

    // ---------- Déplacements ----------
    function occupe(x, y, sauf) {
      for (var i = 0; i < S.pions.length; i++) {
        var p = S.pions[i];
        if (p !== sauf && p.piece < 0 && p.x === x && p.y === y) return true;
      }
      return false;
    }

    // Plus courts chemins depuis la position du pion (les autres pions bloquent les couloirs).
    function chemins(pion) {
      var dist = {}, parent = {}, file = [], k;
      function ajouter(x, y, d, par) {
        k = x + ',' + y;
        if (dist[k] !== undefined || !couloir(x, y) || occupe(x, y, pion)) return;
        dist[k] = d; parent[k] = par; file.push([x, y]);
      }
      if (pion.piece >= 0) D.PIECES[pion.piece].portes.forEach(function (d) { ajouter(d[2], d[3], 1, null); });
      else ajouter(pion.x, pion.y, 0, null);
      var salles = {}; // pièce → {d, k (case devant la porte)}
      while (file.length) {
        var c = file.shift(), kc = c[0] + ',' + c[1], dc = dist[kc];
        (devant[kc] || []).forEach(function (pi) {
          if (pi === pion.piece) return;
          if (!salles[pi] || salles[pi].d > dc + 1) salles[pi] = { d: dc + 1, k: kc };
        });
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) { ajouter(c[0] + v[0], c[1] + v[1], dc + 1, kc); });
      }
      return { dist: dist, parent: parent, salles: salles };
    }
    function cheminVers(ch, k) {
      var l = [];
      while (k) { var p = k.split(','); l.unshift([+p[0], +p[1]]); k = ch.parent[k]; }
      return l;
    }

    function calculerOptions(total) {
      var P = actif(), pion = pionDe(P), ch = chemins(pion), opts = [];
      Object.keys(ch.salles).map(Number).sort(function (a, b) { return ch.salles[a].d - ch.salles[b].d; }).forEach(function (pi) {
        var s = ch.salles[pi], ch1 = cheminVers(ch, s.k);
        if (s.d <= total) opts.push({ id: 'p' + pi, label: D.PIECES[pi].e + ' Entrer : ' + D.PIECES[pi].nom, sous: s.d + ' case' + (s.d > 1 ? 's' : ''), piece: pi, chemin: ch1 });
        else {
          // On avance au maximum vers cette pièce.
          var depart = pion.piece >= 0 ? 1 : 0, chemin = ch1.slice(0, total - depart + 1);
          if (!chemin.length) return;
          var fin = chemin[chemin.length - 1], cle = fin[0] + ',' + fin[1];
          if (opts.some(function (o) { return o.cle === cle; })) return;
          opts.push({ id: 'c' + cle, cle: cle, label: '➡️ Vers : ' + D.PIECES[pi].nom, sous: 'encore ' + (s.d - total) + ' case' + (s.d - total > 1 ? 's' : ''), piece: -1, chemin: chemin, vers: pi });
        }
      });
      return opts;
    }

    async function lancerDes() {
      var P = actif();
      S.etape = { type: 'attente', texte: 'Les dés roulent…', emoji: '🎲', tv: P.nom + ' lance les dés…' }; nouvelleCle(); majTous();
      var a = F.entier(1, 6), b = F.entier(1, 6);
      if (window.MANOIR_DES) { a = Math.min(6, Math.ceil(window.MANOIR_DES / 2)); b = window.MANOIR_DES - a; }
      S.desAnim = 0.9;
      for (var i = 0; i < 8; i++) { S.des = [F.entier(1, 6), F.entier(1, 6)]; F.son.de(); await F.attendre(0.09); }
      S.des = [a, b]; S.desAnim = 0; F.son.deStop();
      var total = a + b;
      noter('🎲 ' + P.nom + ' fait ' + total + '.');
      S.options = calculerOptions(total);
      if (!S.options.length) {
        noter('🚧 ' + P.nom + ' est bloqué' + '.');
        poser({ type: 'couloir', texte: 'Tu es bloqué : impossible d\'avancer ce tour-ci.' });
        return;
      }
      poser({ type: 'deplacer', total: total, options: S.options.map(function (o) { return { id: o.id, label: o.label, sous: o.sous }; }) });
    }

    async function marcher(P, o) {
      var pion = pionDe(P);
      S.options = []; S.surbrillance = null;
      S.etape = { type: 'attente', texte: 'En route…', emoji: '👣', tv: P.nom + ' avance…' }; nouvelleCle(); majTous();
      if (pion.piece >= 0) { pion.piece = -1; }
      for (var i = 0; i < o.chemin.length; i++) {
        if (L.arrete) return;
        pion.x = o.chemin[i][0]; pion.y = o.chemin[i][1];
        F.son.pas(i); pion.saut = 1;
        await F.attendre(0.16);
      }
      if (o.piece >= 0) {
        entrer(pion, o.piece);
        F.son.surprise();
        noter('🚪 ' + P.nom + ' entre ' + D.PIECES[o.piece].d + '.');
        await F.attendre(0.4);
        etapePiece();
      } else {
        poser({ type: 'couloir', texte: 'Tu es dans le couloir. Encore un tour pour atteindre une pièce !' });
      }
    }

    function entrer(pion, pi) { pion.piece = pi; pion.saut = 1; }

    function etapePiece() {
      var P = actif(), pion = pionDe(P);
      poser({ type: 'piece', piece: pion.piece });
    }

    // ---------- Soupçon ----------
    async function soupconner(P, s, a) {
      var pion = pionDe(P), pi = pion.piece;
      if (pi < 0) return;
      // Le suspect et l'arme sont amenés dans la pièce.
      var cible = S.pions[s];
      if (cible.piece !== pi) {
        entrer(cible, pi);
        var Q = joueurDuPerso(s); if (Q && Q !== P) Q.deplace = true;
      }
      S.armes[a] = pi;
      var cartes = ['s' + s, 'a' + a, 'p' + pi];
      S.soup = { par: P, cartes: cartes, reponses: [], montre: null, qui: null, fini: false };
      noter('🔎 ' + P.nom + ' soupçonne ' + D.SUSPECTS[s].nom + ', avec ' + article(a) + ', ' + D.PIECES[pi].d + '.');
      S.annonce = { type: 'soupcon', t0: F.t, P: P, cartes: cartes };
      S.etape = { type: 'attente', texte: 'Ton soupçon est annoncé…', emoji: '🔎', tv: 'Résultat du soupçon…' }; nouvelleCle(); majTous();
      F.son.duel();
      await F.attendre(2.6);
      S.annonce = null;
      // On fait le tour des autres joueurs, dans l'ordre.
      var n = S.ordre.length, i0 = S.ordre.indexOf(P);
      for (var k = 1; k < n; k++) {
        if (L.arrete) return;
        var Q2 = S.ordre[(i0 + k) % n];
        var main = Q2.cartes.filter(function (c) { return cartes.indexOf(c) >= 0; });
        S.soup.qui = Q2;
        if (!main.length) {
          S.soup.reponses.push({ P: Q2, ok: false });
          noter('🙅 ' + Q2.nom + ' n\'a aucune de ces cartes.');
          majTous();
          F.son.buzz();
          await F.attendre(1.1);
          continue;
        }
        // Il doit choisir une carte à montrer, en secret.
        var c = await demanderCarte(Q2, P, cartes, main);
        if (L.arrete) return;
        S.soup.reponses.push({ P: Q2, ok: true });
        S.soup.montre = c; S.soup.qui = Q2;
        P.vus.push({ c: c, par: Q2.num });
        noter('🃏 ' + Q2.nom + ' montre une carte à ' + P.nom + '.');
        noter('🃏 ' + Q2.nom + ' t\'a montré : ' + nomCarte(c) + '.', P.num);
        noter('🃏 Tu as montré « ' + nomCarte(c) + ' » à ' + P.nom + '.', Q2.num);
        S.annonce = { type: 'montre', t0: F.t, P: P, Q: Q2 };
        F.son.gain();
        var jp = L.jDe(P); if (jp) api.envoyer(jp, { t: 'vibre', ms: [80, 50, 80] });
        break;
      }
      S.soup.fini = true; S.soup.qui = null;
      if (!S.soup.montre) {
        noter('😱 Personne ne peut répondre au soupçon de ' + P.nom + ' !');
        S.annonce = { type: 'personne', t0: F.t, P: P };
        F.son.cymbale();
      }
      majTous();
      await F.attendre(2.4);
      if (S.annonce && S.annonce.type !== 'soupcon') S.annonce = null;
      poser({ type: 'apres', carte: S.soup.montre, par: S.soup.montre ? S.soup.reponses[S.soup.reponses.length - 1].P.nom : null, cartes: cartes });
    }
    function article(a) { return D.ARMES[a].avec; }

    var attenteCarte = null;
    function demanderCarte(Q, P, cartes, main) {
      return new Promise(function (ok) {
        nouvelleCle();
        attenteCarte = { Q: Q, ok: ok, main: main, cle: S.cle };
        S.etapeRefute = { type: 'refuter', par: P.nom, cartes: cartes, choix: main, cle: S.cle };
        majTous();
        var j = L.jDe(Q); if (j) api.envoyer(j, { t: 'vibre', ms: [100, 60, 100] });
      }).then(function (c) { attenteCarte = null; S.etapeRefute = null; return c; });
    }

    // ---------- Accusation ----------
    async function accuser(P, s, a, p) {
      var cartes = ['s' + s, 'a' + a, 'p' + p];
      var juste = cartes.every(function (c, i) { return S.enveloppe[i] === c; });
      noter('⚖️ ' + P.nom + ' accuse ' + D.SUSPECTS[s].nom + ', avec ' + article(a) + ', ' + D.PIECES[p].d + ' !');
      S.annonce = { type: 'accuse', t0: F.t, P: P, cartes: cartes, juste: juste };
      S.etape = { type: 'attente', texte: 'Le dossier secret va être ouvert…', emoji: '⚖️', tv: 'Le dossier secret va être ouvert…' }; nouvelleCle(); majTous();
      F.son.roulement(2.2);
      await F.attendre(2.6);
      S.annonce.ouvert = true;
      if (juste) {
        F.son.fanfare();
        S.gagnant = P;
        noter('🏆 ' + P.nom + ' a résolu le mystère !');
        await F.attendre(3);
        terminer(P.nom + ' a résolu le mystère !');
        return;
      }
      F.son.perte();
      P.elimine = true;
      noter('❌ Fausse accusation ! ' + P.nom + ' est éliminé' + ' (mais doit encore montrer ses cartes).');
      majTous();
      await F.attendre(3.2);
      S.annonce = null;
      var restants = S.ordre.filter(function (Q) { return !Q.elimine; });
      if (restants.length === 1) {
        S.gagnant = restants[0];
        noter('🏆 ' + restants[0].nom + ' est le dernier détective en lice !');
        terminer(restants[0].nom + ' est le dernier détective en lice !');
        return;
      }
      // Son pion reste là où il est (il peut encore être appelé dans une pièce).
      finTour();
    }

    function terminer(texte) {
      S.phase = 'fin'; S.finTexte = texte; S.annonce = null;
      S.etape = { type: 'fin' }; nouvelleCle();
      F.son.cymbale();
      majTous();
    }

    // ---------- Téléphones ----------
    function journalPour(P) {
      return S.journal.filter(function (l) { return !l.prive || l.prive === P.num; }).slice(-40).map(function (l) { return l.txt; });
    }
    function etapePour(P) {
      if (S.phase === 'choix') {
        var pris = {};
        S.joueurs.forEach(function (Q) { if (Q.perso >= 0) pris[Q.perso] = Q.nom; });
        if (P.perso >= 0) return { type: 'attente', emoji: D.SUSPECTS[P.perso].e, texte: 'Tu joues ' + D.SUSPECTS[P.perso].nom + '. On attend les autres détectives…', cle: 'choix' };
        return { type: 'perso', pris: pris, cle: 'choix' };
      }
      if (S.phase === 'fin') return { type: 'fin', texte: S.finTexte, solution: S.enveloppe, gagne: S.gagnant === P, cle: S.cle };
      if (attenteCarte && attenteCarte.Q === P) return S.etapeRefute;
      var A = actif();
      if (A === P && attenteCarte) return { type: 'attente', emoji: '🤫', texte: attenteCarte.Q.nom + ' choisit une carte à te montrer…', cle: 'att' + S.cle };
      if (A === P && S.etape) { var e = JSON.parse(JSON.stringify(S.etape)); e.cle = S.cle; return e; }
      var txt;
      if (attenteCarte) txt = attenteCarte.Q.nom + ' choisit une carte à montrer à ' + A.nom + '…';
      else txt = 'C\'est au tour de ' + A.nom + ' (' + D.SUSPECTS[A.perso].court + ').';
      return { type: 'attente', emoji: P.elimine ? '❌' : D.SUSPECTS[A.perso].e, texte: (P.elimine ? 'Tu as été éliminé, mais tu dois encore montrer tes cartes. ' : '') + txt, cle: 'att' + S.cle };
    }
    function majTel(P) {
      L.ui(P, {
        fond: FOND_TEL,
        manoir: {
          partie: S.id, cat: catalogue(), moi: P.perso, num: P.num,
          joueurs: (S.ordre.length ? S.ordre : S.joueurs).map(function (Q) { return { num: Q.num, nom: Q.nom, couleur: Q.couleur, s: Q.perso, elimine: Q.elimine }; }),
          cartes: P.cartes, visibles: S.visibles, vus: P.vus,
          solution: P.elimine || S.phase === 'fin' ? S.enveloppe : null,
          journal: journalPour(P), etape: etapePour(P)
        }
      });
    }
    function majTous() { if (!L.arrete) S.joueurs.forEach(majTel); }

    function message(j, m) {
      var P = L.PDe(j);
      if (!P || !m || m.t !== 'mn') return;
      if (S.phase === 'choix') {
        if (m.a !== 'perso') return;
        var s = +m.s;
        if (!(s >= 0 && s < D.SUSPECTS.length) || joueurDuPerso(s)) return;
        P.perso = s; F.son.pop();
        if (S.joueurs.every(function (Q) { return Q.perso >= 0; })) distribuer(); else majTous();
        return;
      }
      if (S.phase === 'fin') { if (m.a === 'rejouer') { F.viderAnims(); nouvellePartie(true); } return; }
      if (m.a === 'montrer') {
        if (attenteCarte && attenteCarte.Q === P && m.cle === attenteCarte.cle && attenteCarte.main.indexOf(m.c) >= 0) attenteCarte.ok(m.c);
        return;
      }
      if (P !== actif() || m.cle !== S.cle || !S.etape) return;
      var e = S.etape.type, pion = pionDe(P);
      nouvelleCle(); // un seul appui compte
      if (m.a === 'accuser' && ['debut', 'piece', 'apres', 'couloir'].indexOf(e) >= 0) {
        if (valide(m.s, 6) && valide(m.w, 6) && valide(m.r, D.PIECES.length)) { accuser(P, +m.s, +m.w, +m.r); return; }
      } else if (e === 'debut' && m.a === 'des') { lancerDes(); return; }
      else if (e === 'debut' && m.a === 'passage' && pion.piece >= 0 && D.PIECES[pion.piece].passage !== undefined) {
        var dest = D.PIECES[pion.piece].passage;
        noter('🕳️ ' + P.nom + ' prend le passage secret vers ' + D.PIECES[dest].nom + '.');
        F.son.surprise(); entrer(pion, dest); etapePiece(); return;
      } else if (e === 'debut' && m.a === 'ici' && P.deplace && pion.piece >= 0) { etapePiece(); return; }
      else if (e === 'deplacer' && m.a === 'aller') {
        var o = S.options.filter(function (x) { return x.id === m.id; })[0];
        if (o) { marcher(P, o); return; }
      } else if (e === 'deplacer' && m.a === 'voir') {
        var o2 = S.options.filter(function (x) { return x.id === m.id; })[0];
        S.surbrillance = o2 || null; S.cle = m.cle; return;
      } else if (e === 'piece' && m.a === 'soupcon' && valide(m.s, 6) && valide(m.w, 6)) { soupconner(P, +m.s, +m.w); return; }
      else if (m.a === 'fin' && ['piece', 'apres', 'couloir'].indexOf(e) >= 0) { finTour(); return; }
      S.cle = m.cle; // message refusé : la même étape reste valable
    }
    function valide(v, n) { v = +v; return v >= 0 && v < n && Math.floor(v) === v; }

    // ---------- Dessin ----------
    function caseXY(x, y) { return [BX + x * CASE + CASE / 2, BY + y * CASE + CASE / 2]; }
    function rectPiece(pi) { var r = D.PIECES[pi].r; return [BX + r[0] * CASE, BY + r[1] * CASE, r[2] * CASE, r[3] * CASE]; }
    // Place des pions et des armes dans une pièce.
    function placePion(pi, s) {
      var rp = rectPiece(pi), dans = S.pions.filter(function (p) { return p.piece === pi; }).map(function (p) { return p.s; });
      var k = dans.indexOf(s), n = dans.length, lig = Math.floor(k / 4), col = k % 4;
      var nl = Math.min(4, n - lig * 4);
      var x = rp[0] + rp[2] / 2 + (col - (nl - 1) / 2) * 38, y = rp[1] + rp[3] - 28 - (Math.ceil(n / 4) - 1 - lig) * 34;
      return [x, y];
    }

    var fondCache = null;
    function dessinerFond() {
      var cv = document.createElement('canvas'); cv.width = 1600; cv.height = 900;
      var c = cv.getContext('2d');
      // Fond : boiseries sombres.
      var g = c.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#2a1218'); g.addColorStop(1, '#10080b');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      c.globalAlpha = 0.06;
      for (var i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#000' : '#5a2a30'; c.fillRect(0, i * 15, 1600, 7); }
      c.globalAlpha = 1;
      // Cadre du plateau
      var bw = D.LARG * CASE, bh = D.HAUT * CASE;
      c.fillStyle = '#3b2412'; F.rr(c, BX - 12, BY - 12, bw + 24, bh + 24, 14); c.fill();
      c.strokeStyle = OR; c.lineWidth = 3; F.rr(c, BX - 8, BY - 8, bw + 16, bh + 16, 10); c.stroke();
      c.fillStyle = '#1f130b'; c.fillRect(BX, BY, bw, bh);
      var x, y;
      // Couloirs : dalles jaunes, comme sur les vieux plateaux.
      for (y = 0; y < D.HAUT; y++) for (x = 0; x < D.LARG; x++) {
        if (plan[y][x] !== -1) continue;
        c.fillStyle = (x + y) % 2 ? COULOIR : COULOIR2;
        c.fillRect(BX + x * CASE, BY + y * CASE, CASE, CASE);
        c.strokeStyle = 'rgba(90,60,20,.35)'; c.lineWidth = 1;
        c.strokeRect(BX + x * CASE + 0.5, BY + y * CASE + 0.5, CASE - 1, CASE - 1);
      }
      // Cases de départ
      D.SUSPECTS.forEach(function (s) {
        var p = caseXY(s.depart[0], s.depart[1]);
        c.fillStyle = s.c; c.globalAlpha = 0.55; c.fillRect(p[0] - CASE / 2 + 3, p[1] - CASE / 2 + 3, CASE - 6, CASE - 6); c.globalAlpha = 1;
      });
      // Pièces
      D.PIECES.forEach(function (p, pi) {
        var r = rectPiece(pi);
        c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip();
        c.fillStyle = p.sol; c.fillRect(r[0], r[1], r[2], r[3]);
        c.fillStyle = p.sol2;
        if (p.motif === 'damier') {
          for (y = 0; y < r[3] / 17; y++) for (x = 0; x < r[2] / 17; x++) if ((x + y) % 2) c.fillRect(r[0] + x * 17, r[1] + y * 17, 17, 17);
        } else if (p.motif === 'lames') {
          for (y = 0; y < r[3] / 12; y++) { c.fillRect(r[0], r[1] + y * 12, r[2], 1.5); for (x = (y % 3) * 23; x < r[2]; x += 70) c.fillRect(r[0] + x, r[1] + y * 12, 1.5, 12); }
        } else if (p.motif === 'dalles') {
          for (y = 0; y < r[3] / 34; y++) for (x = 0; x < r[2] / 34; x++) { c.strokeStyle = p.sol2; c.lineWidth = 2; c.strokeRect(r[0] + x * 34 + 2, r[1] + y * 34 + 2, 30, 30); }
        } else if (p.motif === 'tapis') {
          c.strokeStyle = 'rgba(232,195,106,.45)'; c.lineWidth = 3; c.strokeRect(r[0] + 14, r[1] + 14, r[2] - 28, r[3] - 28);
          c.lineWidth = 1.5; c.strokeRect(r[0] + 22, r[1] + 22, r[2] - 44, r[3] - 44);
        }
        // léger vignettage
        var v = c.createRadialGradient(r[0] + r[2] / 2, r[1] + r[3] / 2, 10, r[0] + r[2] / 2, r[1] + r[3] / 2, Math.max(r[2], r[3]) * 0.75);
        v.addColorStop(0, 'rgba(255,240,200,.12)'); v.addColorStop(1, 'rgba(0,0,0,.35)');
        c.fillStyle = v; c.fillRect(r[0], r[1], r[2], r[3]);
        c.restore();
        // Murs, avec une ouverture devant chaque porte.
        c.strokeStyle = '#2b1a0e'; c.lineWidth = 5; c.lineCap = 'square';
        c.strokeRect(r[0] + 2.5, r[1] + 2.5, r[2] - 5, r[3] - 5);
        p.portes.forEach(function (d) {
          var dx = d[2] - d[0], dy = d[3] - d[1], cx = BX + d[0] * CASE, cy = BY + d[1] * CASE;
          c.fillStyle = p.sol;
          if (dx) c.fillRect(cx + (dx > 0 ? CASE - 7 : 0), cy + 5, 7, CASE - 10);
          else c.fillRect(cx + 5, cy + (dy > 0 ? CASE - 7 : 0), CASE - 10, 7);
          // paillasson
          c.fillStyle = '#7a3b1e';
          var ox = BX + d[2] * CASE, oy = BY + d[3] * CASE;
          if (dx) c.fillRect(ox + (dx > 0 ? 2 : CASE - 8), oy + 6, 6, CASE - 12);
          else c.fillRect(ox + 6, oy + (dy > 0 ? 2 : CASE - 8), CASE - 12, 6);
        });
        // Nom
        c.font = '600 30px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(p.e, r[0] + r[2] / 2, r[1] + 30);
        F.texte(c, p.nom.toUpperCase(), r[0] + r[2] / 2, r[1] + 58, p.nom.length > 14 ? 13 : 15, CREME, { contour: 'rgba(0,0,0,.75)', epaisseur: 4 });
        // Passage secret : petit escalier dans le coin
        if (p.passage !== undefined) {
          var px = r[0] + (r[0] > 400 ? r[2] - 26 : 26), py = r[1] + (r[1] > 400 ? r[3] - 26 : 26);
          c.fillStyle = 'rgba(0,0,0,.55)'; F.rr(c, px - 16, py - 16, 32, 32, 6); c.fill();
          c.strokeStyle = OR; c.lineWidth = 2; F.rr(c, px - 16, py - 16, 32, 32, 6); c.stroke();
          c.fillStyle = OR;
          for (i = 0; i < 4; i++) c.fillRect(px - 10 + i * 5, py + 8 - (i + 1) * 4, 5, (i + 1) * 4);
        }
      });
      // Escalier central et dossier secret
      var ce = D.CENTRE, cx0 = BX + ce[0] * CASE, cy0 = BY + ce[1] * CASE, cw = ce[2] * CASE, chh = ce[3] * CASE;
      c.fillStyle = '#3a1d22'; c.fillRect(cx0 + 4, cy0 + 4, cw - 8, chh - 8);
      for (i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#6d2b36' : '#5a222b';
        var m = i * 6; c.fillRect(cx0 + 10 + m, cy0 + 10 + i * 24, cw - 20 - 2 * m, 24);
      }
      c.strokeStyle = OR; c.lineWidth = 3; c.strokeRect(cx0 + 6, cy0 + 6, cw - 12, chh - 12);
      F.texte(c, 'GRAND ESCALIER', cx0 + cw / 2, cy0 + 24, 13, OR, { contour: 'rgba(0,0,0,.8)', epaisseur: 4 });
      return cv;
    }

    function dessinerPion(c, x, y, s, opts) {
      opts = opts || {};
      var col = D.SUSPECTS[s].c, r = 13;
      c.save(); c.translate(x, y - (opts.saut || 0) * 10);
      c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(0, 14, 13, 5, 0, 0, 7); c.fill();
      var g = c.createRadialGradient(-4, -6, 2, 0, 0, 18);
      g.addColorStop(0, '#fff'); g.addColorStop(0.25, col); g.addColorStop(1, F.assombrir ? F.assombrir(col, 0.45) : col);
      c.fillStyle = g;
      // socle
      c.beginPath(); c.ellipse(0, 10, r, 5.5, 0, 0, 7); c.fill();
      // corps
      c.beginPath(); c.moveTo(-9, 10); c.quadraticCurveTo(-4, -2, -5, -6); c.lineTo(5, -6); c.quadraticCurveTo(4, -2, 9, 10); c.closePath(); c.fill();
      // tête
      c.beginPath(); c.arc(0, -11, 7.5, 0, 7); c.fill();
      c.strokeStyle = opts.actif ? '#fff' : 'rgba(0,0,0,.55)'; c.lineWidth = opts.actif ? 2.5 : 1.2;
      c.beginPath(); c.arc(0, -11, 7.5, 0, 7); c.stroke();
      c.restore();
    }

    function dessinerCarte(c, id, x, y, w, h, opts) {
      opts = opts || {};
      var k = carte(id);
      c.save(); c.translate(x, y);
      if (opts.rot) c.rotate(opts.rot);
      if (opts.echelle) c.scale(opts.echelle, opts.echelle);
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -w / 2 + 4, -h / 2 + 6, w, h, w * 0.08); c.fill();
      if (opts.dos) {
        c.fillStyle = '#5a1e2a'; F.rr(c, -w / 2, -h / 2, w, h, w * 0.08); c.fill();
        c.strokeStyle = OR; c.lineWidth = 3; F.rr(c, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, w * 0.06); c.stroke();
        c.font = Math.round(w * 0.4) + 'px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = OR;
        c.fillText('?', 0, 0);
        c.restore(); return;
      }
      var bord = k.t === 's' ? k.c : k.t === 'a' ? '#8d99ae' : '#b08968';
      c.fillStyle = CREME; F.rr(c, -w / 2, -h / 2, w, h, w * 0.08); c.fill();
      c.strokeStyle = bord; c.lineWidth = w * 0.06; F.rr(c, -w / 2 + w * 0.05, -h / 2 + w * 0.05, w * 0.9, h - w * 0.1, w * 0.05); c.stroke();
      F.texte(c, k.t === 's' ? 'SUSPECT' : k.t === 'a' ? 'ARME' : 'PIÈCE', 0, -h / 2 + h * 0.13, w * 0.11, '#6b4f3a', { contour: false });
      c.font = Math.round(w * 0.42) + 'px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
      c.fillText(k.e, 0, -h * 0.02);
      var mots = k.nom.split(' '), l1 = k.nom, l2 = '';
      if (k.nom.length > 12 && mots.length > 1) { var mi = Math.ceil(mots.length / 2); l1 = mots.slice(0, mi).join(' '); l2 = mots.slice(mi).join(' '); }
      var tz = w * (Math.max(l1.length, l2.length) > 11 ? 0.1 : 0.12);
      F.texte(c, l1, 0, h * (l2 ? 0.27 : 0.32), tz, '#2a1a12', { contour: false, poids: 800 });
      if (l2) F.texte(c, l2, 0, h * 0.38, tz, '#2a1a12', { contour: false, poids: 800 });
      c.restore();
    }

    function dessinerDe(c, x, y, v, t) {
      c.save(); c.translate(x, y); c.rotate(t ? Math.sin(F.t * 30 + x) * 0.3 : 0);
      c.fillStyle = 'rgba(0,0,0,.4)'; F.rr(c, -26, -22, 54, 54, 10); c.fill();
      c.fillStyle = '#fbf6ea'; F.rr(c, -27, -27, 54, 54, 10); c.fill();
      c.strokeStyle = '#8a6d4a'; c.lineWidth = 2; F.rr(c, -27, -27, 54, 54, 10); c.stroke();
      var pts = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[v] || [];
      c.fillStyle = v === 1 ? '#c1121f' : '#2a1a12';
      pts.forEach(function (p) { c.beginPath(); c.arc(p[0] * 13, p[1] * 13, 5.5, 0, 7); c.fill(); });
      c.restore();
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt);
      F.virtuel(c, W, H, NUIT);
      if (!fondCache) fondCache = dessinerFond();
      c.drawImage(fondCache, 0, 0);
      var i;
      // Surbrillance des destinations possibles
      if (S.phase === 'jeu' && S.etape && S.etape.type === 'deplacer') {
        var pulse = 0.35 + 0.25 * Math.sin(F.t * 5);
        S.options.forEach(function (o) {
          if (o.piece >= 0) {
            var r = rectPiece(o.piece);
            c.strokeStyle = 'rgba(255,230,120,' + (pulse + 0.3) + ')'; c.lineWidth = 5; c.strokeRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
          } else {
            var f = o.chemin[o.chemin.length - 1], p = caseXY(f[0], f[1]);
            c.fillStyle = 'rgba(255,230,120,' + pulse + ')'; c.fillRect(p[0] - CASE / 2 + 2, p[1] - CASE / 2 + 2, CASE - 4, CASE - 4);
          }
        });
        if (S.surbrillance) {
          c.fillStyle = 'rgba(255,255,255,.55)';
          S.surbrillance.chemin.forEach(function (q) { var p = caseXY(q[0], q[1]); c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill(); });
        }
      }
      // Armes dans les pièces
      D.PIECES.forEach(function (p, pi) {
        var r = rectPiece(pi), liste = [];
        S.armes.forEach(function (q, a) { if (q === pi) liste.push(a); });
        liste.forEach(function (a, k) {
          var x = r[0] + r[2] / 2 + (k - (liste.length - 1) / 2) * 36, y = r[1] + 88;
          c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill();
          c.strokeStyle = 'rgba(232,195,106,.7)'; c.lineWidth = 1.5; c.stroke();
          c.font = '20px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(D.ARMES[a].e, x, y + 1);
        });
      });
      // Pions (position lissée)
      var A = S.phase === 'jeu' ? actif() : null;
      var ordre = S.pions.slice().sort(function (a, b) { return (a.ay || 0) - (b.ay || 0); });
      ordre.forEach(function (pion) {
        var cible = pion.piece >= 0 ? placePion(pion.piece, pion.s) : caseXY(pion.x, pion.y);
        if (pion.ax === null) { pion.ax = cible[0]; pion.ay = cible[1]; }
        var k = 1 - Math.exp(-dt * 14);
        pion.ax += (cible[0] - pion.ax) * k; pion.ay += (cible[1] - pion.ay) * k;
        pion.saut = Math.max(0, pion.saut - dt * 6);
        var estActif = A && A.perso === pion.s;
        if (estActif) {
          c.strokeStyle = 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(F.t * 6)) + ')'; c.lineWidth = 3;
          c.beginPath(); c.ellipse(pion.ax, pion.ay + 12, 17, 7, 0, 0, 7); c.stroke();
        }
        dessinerPion(c, pion.ax, pion.ay, pion.s, { actif: estActif, saut: Math.sin(pion.saut * Math.PI) });
      });
      panneau(c);
      annonce(c);
      c.restore();
    }

    function panneau(c) {
      var x0 = PX0, y = 26;
      F.texte(c, '🕯️ Mystère au Manoir', x0 + PW / 2, y + 22, 40, OR, { contour: 'rgba(0,0,0,.8)', epaisseur: 6 });
      F.texte(c, 'Qui a tué ' + D.VICTIME + ' ?', x0 + PW / 2, y + 64, 20, CREME, { contour: false, poids: 600 });
      y = 118;
      if (S.phase === 'choix') {
        F.texte(c, 'Chacun choisit son personnage sur son téléphone.', x0 + PW / 2, y + 20, 22, CREME, { contour: false, poids: 600 });
        D.SUSPECTS.forEach(function (s, i) {
          var P = joueurDuPerso(i), cx = x0 + 60 + (i % 3) * 230, cy = y + 110 + Math.floor(i / 3) * 190;
          c.fillStyle = P ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.3)'; F.rr(c, cx - 50, cy - 60, 200, 170, 16); c.fill();
          c.fillStyle = s.c; c.beginPath(); c.arc(cx + 50, cy - 5, 42, 0, 7); c.fill();
          c.strokeStyle = OR; c.lineWidth = 3; c.stroke();
          c.font = '44px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.e, cx + 50, cy - 3);
          F.texte(c, s.nom, cx + 50, cy + 58, 19, CREME, { contour: false });
          F.texte(c, P ? '✔ ' + P.nom : '—', cx + 50, cy + 86, 18, P ? P.couleur : 'rgba(246,236,214,.4)', { contour: 'rgba(0,0,0,.6)' });
        });
        return;
      }
      // Joueurs
      var A = actif();
      S.ordre.forEach(function (P, k) {
        var s = D.SUSPECTS[P.perso], yy = y + k * 56, estA = P === A && S.phase === 'jeu';
        c.fillStyle = estA ? 'rgba(232,195,106,.22)' : 'rgba(0,0,0,.28)'; F.rr(c, x0, yy, PW, 50, 12); c.fill();
        if (estA) { c.strokeStyle = OR; c.lineWidth = 2; F.rr(c, x0, yy, PW, 50, 12); c.stroke(); }
        c.fillStyle = s.c; c.beginPath(); c.arc(x0 + 30, yy + 25, 19, 0, 7); c.fill();
        c.font = '22px ' + F.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.e, x0 + 30, yy + 26);
        F.texte(c, P.nom, x0 + 60, yy + 17, 21, P.couleur, { align: 'left', contour: 'rgba(0,0,0,.7)' });
        F.texte(c, s.nom, x0 + 60, yy + 37, 15, 'rgba(246,236,214,.75)', { align: 'left', contour: false, poids: 600 });
        var etat = P.elimine ? '❌ éliminé' : (S.soup && !S.soup.fini && S.soup.qui === P) ? '🤔 cherche…' : '';
        if (S.soup) S.soup.reponses.forEach(function (r) { if (r.P === P) etat = r.ok ? '🃏 a montré' : '🙅 rien'; });
        if (S.soup && S.soup.par === P) etat = '🔎 soupçonne';
        F.texte(c, etat, x0 + PW - 120, yy + 25, 18, CREME, { align: 'right', contour: false, poids: 600 });
        F.texte(c, '🂠 ' + P.cartes.length, x0 + PW - 20, yy + 25, 18, 'rgba(246,236,214,.8)', { align: 'right', contour: false });
        if (estA) F.texte(c, '▶', x0 - 14, yy + 25, 22, OR, { contour: false });
      });
      y += S.ordre.length * 56 + 14;
      // Zone d'action
      c.fillStyle = 'rgba(0,0,0,.35)'; F.rr(c, x0, y, PW, 880 - y, 16); c.fill();
      var cy = y + 34;
      if (S.phase === 'fin') {
        F.texte(c, '🏆 ' + S.finTexte, x0 + PW / 2, cy, 24, OR, { contour: 'rgba(0,0,0,.7)' });
        F.texte(c, 'La solution :', x0 + PW / 2, cy + 40, 20, CREME, { contour: false });
        S.enveloppe.forEach(function (id, k) { dessinerCarte(c, id, x0 + PW / 2 + (k - 1) * 150, cy + 150, 130, 180); });
        F.texte(c, 'Rejouer depuis le téléphone', x0 + PW / 2, cy + 270, 18, 'rgba(246,236,214,.7)', { contour: false });
        return;
      }
      var e = S.etape ? S.etape.type : '';
      var txt = '';
      if (S.soup && !S.soup.fini) {
        txt = S.soup.qui ? S.soup.qui.nom + ' regarde ses cartes…' : S.soup.par.nom + ' soupçonne…';
      } else if (e === 'debut') txt = A.nom + ' : lance les dés' + (S.etape.passage ? ' ou prends le passage secret' : '') + ' !';
      else if (e === 'deplacer') txt = A.nom + ' a fait ' + S.etape.total + ' : choisis où aller.';
      else if (e === 'piece') txt = A.nom + ' est ' + D.PIECES[pionDe(A).piece].d + ' : à toi de soupçonner !';
      else if (e === 'apres') txt = A.nom + ' réfléchit… (accuser ou finir son tour)';
      else if (e === 'couloir') txt = A.nom + ' peut finir son tour.';
      else if (S.etape && S.etape.tv) txt = S.etape.tv;
      F.texte(c, txt, x0 + PW / 2, cy, 22, CREME, { contour: false });
      if (S.des && !S.soup && (e === 'deplacer' || e === 'attente' || e === 'couloir')) {
        dessinerDe(c, x0 + PW / 2 - 36, cy + 62, S.des[0], S.desAnim > 0);
        dessinerDe(c, x0 + PW / 2 + 36, cy + 62, S.des[1], S.desAnim > 0);
      }
      var by = cy + 120;
      if (S.soup) {
        F.texte(c, S.soup.fini ? 'Dernier soupçon de ' + S.soup.par.nom : 'Soupçon de ' + S.soup.par.nom, x0 + PW / 2, by, 18, OR, { contour: false });
        S.soup.cartes.forEach(function (id, k) { dessinerCarte(c, id, x0 + PW / 2 + (k - 1) * 128, by + 98, 110, 154); });
        by += 200;
      }
      if (S.visibles.length && by < 640) {
        F.texte(c, '👁 Cartes visibles par tous', x0 + PW / 2, by + 10, 16, 'rgba(246,236,214,.75)', { contour: false });
        S.visibles.forEach(function (id, k) { dessinerCarte(c, id, x0 + PW / 2 + (k - (S.visibles.length - 1) / 2) * 92, by + 80, 80, 112); });
        by += 160;
      }
      // Les dernières lignes du journal (publiques)
      var pub = S.journal.filter(function (l) { return !l.prive; }), nb = Math.max(0, Math.min(5, Math.floor((862 - by) / 28)));
      pub.slice(-nb).reverse().forEach(function (l, k) {
        var t = l.txt.length > 62 ? l.txt.slice(0, 60) + '…' : l.txt;
        F.texte(c, t, x0 + 20, 862 - (nb - 1 - k) * 28, 16, 'rgba(246,236,214,' + (k ? 0.55 : 0.9) + ')', { align: 'left', contour: false, poids: 600 });
      });
    }

    function annonce(c) {
      var a = S.annonce;
      if (!a) return;
      var t = F.t - a.t0, ap = Math.min(1, t / 0.35);
      c.fillStyle = 'rgba(10,4,6,' + 0.86 * ap + ')'; c.fillRect(0, 0, 1600, 900);
      var cx = 800, cy = 450;
      if (a.type === 'soupcon' || a.type === 'accuse') {
        var titre = a.type === 'soupcon' ? '🔎 ' + a.P.nom + ' soupçonne…' : '⚖️ ' + a.P.nom + ' ACCUSE !';
        F.texte(c, titre, cx, cy - 250, 54, a.type === 'soupcon' ? OR : ROUGE, { contour: 'rgba(0,0,0,.85)', epaisseur: 8 });
        a.cartes.forEach(function (id, k) {
          var p = F.borne((t - 0.2 - k * 0.35) / 0.4, 0, 1), e = F.ease ? F.ease.back(p) : p;
          if (p <= 0) return;
          dessinerCarte(c, id, cx + (k - 1) * 260, cy + 10 + (1 - e) * 300, 220, 310, { rot: (1 - e) * 0.4 * (k - 1) });
        });
        if (a.type === 'accuse' && a.ouvert) {
          var ok = a.juste;
          F.texte(c, ok ? '✅ C\'EST LA BONNE SOLUTION !' : '❌ FAUX ! ' + a.P.nom + ' est éliminé', cx, cy + 240, 46, ok ? VERT : ROUGE, { contour: 'rgba(0,0,0,.85)', epaisseur: 8 });
        } else if (a.type === 'accuse') {
          F.texte(c, 'Ouverture du dossier secret' + '...'.slice(0, 1 + Math.floor(t * 2) % 3), cx, cy + 240, 30, CREME, { contour: false });
        } else {
          var n = D.SUSPECTS[+a.cartes[0].slice(1)], ar = D.ARMES[+a.cartes[1].slice(1)], pi = D.PIECES[+a.cartes[2].slice(1)];
          F.texte(c, '« ' + n.nom + ', avec ' + ar.avec + ', ' + pi.d + ' ! »', cx, cy + 240, 30, CREME, { contour: false, poids: 600 });
        }
      } else if (a.type === 'montre') {
        F.texte(c, '🃏 ' + a.Q.nom + ' montre une carte à ' + a.P.nom, cx, cy - 170, 46, OR, { contour: 'rgba(0,0,0,.85)', epaisseur: 8 });
        var gl = Math.sin(Math.min(1, t / 0.6) * Math.PI / 2);
        dessinerCarte(c, 's0', cx, cy + 30, 200, 280, { dos: true, rot: (1 - gl) * -0.6 });
        F.texte(c, 'Seul ' + a.P.nom + ' la voit, sur son téléphone 🤫', cx, cy + 220, 28, CREME, { contour: false, poids: 600 });
      } else if (a.type === 'personne') {
        F.texte(c, '😱 Personne ne peut répondre !', cx, cy - 40, 56, ROUGE, { contour: 'rgba(0,0,0,.85)', epaisseur: 8 });
        F.texte(c, 'Aucun joueur n\'a ces cartes… elles sont peut-être dans le dossier secret.', cx, cy + 40, 26, CREME, { contour: false, poids: 600 });
      }
    }

    // ---------- Démarrage ----------
    nouvellePartie(false);
    F.manoirEtat = function () { return S; };

    return {
      image: image,
      message: message,
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) majTel(P);
        else L.arrivee(j, { emoji: '🕯️', titre: 'Enquête en cours', texte: 'Regarde la télé ! Tu joueras à la prochaine partie.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); F.musique(null); }
    };
  }

  Console.ajouterJeu({
    id: 'manoir', nom: 'Mystère au Manoir', emoji: '🕯️', fond: 'linear-gradient(135deg,#5a1e2a,#1b0d12)',
    description: 'Le grand jeu de déduction : qui a tué le comte, avec quelle arme, dans quelle pièce ? Dés, passages secrets, soupçons, cartes montrées en secret sur le téléphone et fiche de détective.',
    min: 2, max: 6, perso: true, barre: false, creer: creer
  });
})(Fiesta);
