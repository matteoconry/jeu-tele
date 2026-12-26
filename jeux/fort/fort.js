/*
 * Le Fort des Brumes : jeu d'aventure original, deux équipes rivales (jusqu'à 12 téléphones, pensé pour 9).
 *
 * Déroulé :
 *   1. Les équipes (Faucons 🦅 contre Dragons 🐉) se forment toutes seules ; chacun peut changer d'équipe, l'animateur peut mélanger.
 *   2. Les épreuves : en duel (un champion par équipe, chacun son tour) une clé 🗝️ pour le gagnant, les autres parient sur le
 *      vainqueur (+1 s de sablier par bon pari) et encouragent ; en équipe (tout le monde joue) une clé + 2 indices au gagnant, 1 indice au perdant.
 *   3. La Gargouille pose des énigmes : une bonne réponse de la moitié de l'équipe = 1 indice 📜.
 *   4. La salle du trésor : chaque équipe ramasse des pièces sur son téléphone, 20 s + 5 s par clé + les secondes des paris.
 *   5. Le mot de passe : avec ses indices secrets, l'équipe doit trouver le mot. Sinon la grille retombe sur la moitié du trésor.
 *   6. La pesée : l'or est pesé sur la balance (équipe plus petite : son or est multiplié pour rester juste). La plus lourde gagne.
 *
 * Fichiers : contenu.js (énigmes, mots de passe), dessin.js (décor, sons), epreuves.js (les 12 épreuves), fort.js (ce moteur).
 * Hooks de test : FORT_VITESSE (accélère les pauses), FORT_ROBOTS (nombre de robots ajoutés), FORT_EPREUVE (id d'épreuve à jouer
 *   en premier), FORT_MODE ('duel'|'equipe' pour FORT_EPREUVE), FORT_TRESOR (aller directement au trésor), FortJeu.etat().
 */
var FortJeu = (function () {
  'use strict';
  var EQ = FD.EQ, T = FD.texte, OR = FD.OR, CREME = FD.CREME, VERT = FD.VERT, ROUGE = FD.ROUGE;
  var MAX_JOUEURS = 12;
  var CLE_ENIGMES = 'fort.enigmes.vues', CLE_MOTS = 'fort.mots.vus';
  var DUELS = ['herse', 'tonneaux', 'labyrinthe', 'memoire', 'arbalete', 'pont', 'coffre', 'boulets', 'poulie', 'rats', 'chrono'];
  var EQUIPE_POSSIBLES = ['rats', 'chrono', 'poulie', 'tonneaux'];
  var NOMS_ROBOTS = ['Robot Rouillé', 'Robot Boulon', 'Robot Écrou', 'Robot Piston', 'Robot Ressort', 'Robot Rivet', 'Robot Vérin', 'Robot Engrenage', 'Robot Clapet', 'Robot Manivelle', 'Robot Soupape', 'Robot Pignon'];

  function lire(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function melanger(t) {
    t = t.slice();
    for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; }
    return t;
  }
  function normaliser(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, ' ')
      .replace(/^\s*(le|la|les|l|un|une|des)\s+/, '').replace(/\s+/g, ' ').trim();
  }
  function graine(n) { var s = n % 2147483647 || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  function creer(api) {
    var V = Math.max(0.05, +window.FORT_VITESSE || 1);
    FS.actif(function () { return api.params().son; });
    var ancienMax = api.params().maxJoueurs;
    if (ancienMax < MAX_JOUEURS) api.reglerParam('maxJoueurs', MAX_JOUEURS);

    var S = {
      etape: 'lobby', t: 0, court: false, prog: [], k: -1, rev: 0,
      eq: [nouvelleEquipe(), nouvelleEquipe()],
      E: null, res: null, paris: {}, feux: [], confettis: [],
      enigmes: [], ie: 0, rep: {}, mot: null, tresor: {}, tailleTresor: [1, 1], essais: {}, final: null
    };
    function nouvelleEquipe() { return { cles: 0, indices: [], bonus: 0, or: 0, trouve: null, essais: 0 }; }
    var membres = {};   // idTel → {idTel, nom, couleur, equipe, duels, robot, ordre}
    var nbRobots = 0, ordre = 0, temps = 0, dernierUI = {};
    var lanceur = api.lanceur && api.lanceur(), animIdTel = lanceur ? lanceur.idTel : null;

    // ---------- Joueurs, équipes, robots ----------
    function connectes() { return api.joueurs(); }
    function estConnecte(id) { return connectes().some(function (j) { return j.idTel === id; }); }
    function joueurDe(id) { var t = connectes(); for (var i = 0; i < t.length; i++) if (t[i].idTel === id) return t[i]; return null; }
    function animateur() {
      var a = joueurDe(animIdTel);
      if (a) return a;
      var t = connectes(); return t[0] || null;
    }
    function estAnim(j) { var a = animateur(); return !!(a && j && a.idTel === j.idTel); }
    function actifs(e) {
      return Object.keys(membres).map(function (k) { return membres[k]; })
        .filter(function (m) { return (e === undefined || m.equipe === e) && (m.robot || estConnecte(m.idTel)); })
        .sort(function (a, b) { return a.ordre - b.ordre; });
    }
    function humains(e) { return actifs(e).filter(function (m) { return !m.robot; }); }
    function fiche(j) {
      var m = membres[j.idTel];
      if (!m) {
        var n0 = humains(0).length, n1 = humains(1).length;
        var minDuels = 0, eq = n0 <= n1 ? 0 : 1, deja = actifs(eq);
        if (deja.length) minDuels = Math.min.apply(null, deja.map(function (x) { return x.duels; }));
        m = membres[j.idTel] = { idTel: j.idTel, equipe: eq, duels: minDuels, robot: false, ordre: ordre++ };
      }
      m.nom = j.nom; m.couleur = j.couleur;
      return m;
    }
    function ajouterRobot(e) {
      nbRobots++;
      var id = 'robot-' + nbRobots;
      membres[id] = { idTel: id, nom: NOMS_ROBOTS[(nbRobots - 1) % NOMS_ROBOTS.length], couleur: '#9aa0ad', equipe: e, duels: 0, robot: true, ordre: ordre++, skill: 0.55 + Math.random() * 0.3 };
    }
    // En dehors des tests, un robot ne tient une équipe que si elle n'a aucun humain.
    function equilibrerRobots() {
      [0, 1].forEach(function (e) {
        var h = humains(e).length, r = actifs(e).filter(function (m) { return m.robot; });
        if (!h && !r.length) ajouterRobot(e);
        if (h && r.length && S.etape === 'lobby' && !window.FORT_ROBOTS) r.forEach(function (m) { delete membres[m.idTel]; });
      });
    }
    function melangerEquipes() {
      var h = melanger(connectes().map(fiche));
      h.forEach(function (m, k) { m.equipe = k % 2; });
      S.rev++;
      equilibrerRobots();
    }
    connectes().forEach(fiche);
    for (var r = 0; r < (+window.FORT_ROBOTS || 0); r++) ajouterRobot(r % 2 === 0 ? (humains(0).length <= humains(1).length ? 0 : 1) : (actifs(0).length <= actifs(1).length ? 0 : 1));
    equilibrerRobots();

    // ---------- Programme ----------
    function construire(court) {
      var equipe = ['paroi'].concat(melanger(EQUIPE_POSSIBLES).slice(0, court ? 1 : 2));
      var duels = melanger(DUELS.filter(function (d) { return equipe.indexOf(d) === -1; }));
      var motif = court ? 'DTDGDDTD' : 'DDTDGDDTDDGDDT', prog = [], id = 0, ie = 1;
      motif.split('').forEach(function (c) {
        if (c === 'D') prog.push({ type: 'epreuve', id: duels[id++ % duels.length], mode: 'duel' });
        else if (c === 'T') prog.push({ type: 'epreuve', id: equipe[(ie++) % equipe.length], mode: 'equipe' });
        else prog.push({ type: 'enigme', n: 2 });
      });
      // La Paroi (toute l'équipe) ouvre toujours la partie d'équipe : on la met en premier des épreuves d'équipe.
      var premiere = null;
      prog.forEach(function (s, k) { if (s.mode === 'equipe' && premiere === null) premiere = k; });
      prog.forEach(function (s) { if (s.mode === 'equipe' && s.id === 'paroi') s.id = prog[premiere].id; });
      if (premiere !== null) prog[premiere].id = 'paroi';
      if (window.FORT_EPREUVE && FORT_EPREUVES[window.FORT_EPREUVE]) prog.unshift({ type: 'epreuve', id: window.FORT_EPREUVE, mode: window.FORT_MODE || 'duel' });
      return prog;
    }
    function choisirEnigmes(n) {
      var toutes = FORT_CONTENU.enigmes, vues = lire(CLE_ENIGMES) || [];
      var neuves = melanger(toutes.filter(function (e) { return vues.indexOf(e.q) === -1; }));
      var res = neuves.concat(melanger(toutes.filter(function (e) { return vues.indexOf(e.q) !== -1; }))).slice(0, n);
      res.forEach(function (e) { if (vues.indexOf(e.q) === -1) vues.push(e.q); });
      if (vues.length >= toutes.length) vues = [];
      ecrire(CLE_ENIGMES, vues);
      return res.map(function (e) { return { q: e.q, rep: e.rep, choix: melanger([e.rep].concat(e.faux)) }; });
    }
    function choisirMot() {
      var tous = FORT_CONTENU.motsDePasse, vus = lire(CLE_MOTS) || [];
      var libres = tous.filter(function (m) { return vus.indexOf(m.mot) === -1; });
      if (!libres.length) { vus = []; libres = tous; }
      var m = libres[Math.floor(Math.random() * libres.length)];
      vus.push(m.mot); ecrire(CLE_MOTS, vus);
      return m;
    }
    function donnerIndice(e) {
      var q = S.eq[e];
      if (q.indices.length < S.mot.indices.length) q.indices.push(S.mot.indices[q.indices.length]);
    }

    function commencer(court) {
      S.court = court; S.prog = construire(court); S.k = -1;
      S.eq = [nouvelleEquipe(), nouvelleEquipe()];
      S.mot = choisirMot();
      donnerIndice(0); donnerIndice(1);
      Object.keys(membres).forEach(function (k) { membres[k].duels = 0; });
      FS.jouer('gong');
      if (window.FORT_TRESOR) { S.eq[0].cles = 4; S.eq[1].cles = 3; for (var i = 0; i < 4; i++) { donnerIndice(0); donnerIndice(1); } allerA('tresorIntro'); return; }
      suivant();
    }
    function suivant() {
      S.k++;
      if (S.k >= S.prog.length) { allerA('tresorIntro'); return; }
      allerA('carte');
    }
    function etapeCourante() { return S.prog[S.k]; }

    function allerA(etape) {
      S.etape = etape; S.t = 0; S.rev++;
      var st = etapeCourante();
      if (etape === 'carte') { FS.musique('calme'); FS.jouer('gong'); }
      if (etape === 'presente') {
        S.paris = {};
        preparerEpreuve(st);
        FS.musique(null);
        FS.jouer('roulement');
      }
      if (etape === 'decompte') { FS.musique(null); }
      if (etape === 'jeu') { FS.musique('tension'); FS.jouer('partez'); }
      if (etape === 'resultat') { FS.musique(null); calculerResultat(); }
      if (etape === 'enigme') { FS.musique('calme'); S.rep = {}; FS.jouer('gong'); }
      if (etape === 'enigmeRep') { corrigerEnigme(); }
      if (etape === 'tresorIntro') { FS.musique('calme'); FS.jouer('gong'); preparerTresor(); }
      if (etape === 'tresor') { FS.musique('tension'); FS.jouer('partez'); }
      if (etape === 'motIntro') { FS.musique(null); FS.jouer('grille'); }
      if (etape === 'mot') { FS.musique('calme'); S.essais = {}; }
      if (etape === 'pesee') { FS.musique(null); calculerFinal(); FS.jouer('roulement'); }
      if (etape === 'fin') { FS.jouer('fanfare'); }
      envoyerTous();
    }

    // ---------- Épreuves ----------
    function choisirChampion(e) {
      var l = actifs(e);
      if (!l.length) { ajouterRobot(e); l = actifs(e); }
      // Les humains d'abord à nombre de passages égal, puis l'ordre d'arrivée.
      l.sort(function (a, b) { return a.duels - b.duels || (a.robot - b.robot) || a.ordre - b.ordre; });
      return l[0];
    }
    function participant(m) {
      return { idTel: m.idTel, nom: m.nom, couleur: m.couleur, equipe: m.equipe, robot: !!m.robot || !estConnecte(m.idTel), humain: !m.robot,
        skill: m.skill || 0.6, ia: {}, fini: null };
    }
    function preparerEpreuve(st) {
      var def = FORT_EPREUVES[st.id], joueurs;
      if (st.mode === 'duel') {
        var a = choisirChampion(0), b = choisirChampion(1);
        a.duels++; b.duels++;
        joueurs = [participant(a), participant(b)];
      } else {
        joueurs = actifs().map(participant);
      }
      var E = S.E = {
        def: def, t: 0, duree: def.duree, mode: st.mode, joueurs: joueurs, g: {}, termine: false, tFin: null,
        rand: graine(Math.floor(Math.random() * 1e9)),
        ui: function (p) { if (!p.robot) envoyerA(joueurDe(p.idTel)); },
        vibre: function (p, ms) { var j = !p.robot && joueurDe(p.idTel); if (j) api.envoyer(j, { t: 'vibre', ms: ms }); },
        son: function (n) { FS.jouer(n); }
      };
      if (def.prepa) def.prepa(E);
      joueurs.forEach(function (p) { def.init(p, E); });
    }
    function participantDe(id) {
      if (!S.E) return null;
      for (var i = 0; i < S.E.joueurs.length; i++) if (S.E.joueurs[i].idTel === id) return S.E.joueurs[i];
      return null;
    }
    function majEpreuve(dt) {
      var E = S.E, def = E.def;
      E.t += dt;
      if (def.majTout) def.majTout(E, dt);
      E.joueurs.forEach(function (p) {
        if (p.robot && def.robot) def.robot(p, dt, E);
        if (def.maj) def.maj(p, dt, E);
      });
      var tous = E.joueurs.every(function (p) { return p.fini !== null; });
      // Course en duel : dès qu'un champion arrive, c'est gagné (petite seconde pour voir l'arrivée).
      if (def.course !== false && E.mode === 'duel' && E.joueurs.some(function (p) { return p.fini !== null; }) && COURSES[def.id] && E.tFin === null) E.tFin = E.t + 0.9;
      if ((E.termine || tous) && E.tFin === null) E.tFin = E.t + 0.6;
      if (E.t >= E.duree && E.tFin === null) E.tFin = E.t;
      if (E.tFin !== null && E.t >= E.tFin) allerA('resultat');
    }
    var COURSES = { herse: 1, tonneaux: 1, labyrinthe: 1, pont: 1, coffre: 1, poulie: 1, paroi: 1 };

    function moyenne(l) { return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : -1e9; }
    function calculerResultat() {
      var E = S.E, def = E.def, sc = [[], []];
      E.joueurs.forEach(function (p) { p.sc = def.score(p, E); sc[p.equipe].push(p.sc); });
      var a = moyenne(sc[0]), b = moyenne(sc[1]);
      var g = Math.abs(a - b) < 1e-9 ? null : (a > b ? 0 : 1);
      var res = { gagnant: g, cles: [0, 0], indices: [0, 0], paris: [0, 0], scores: [a, b] };
      if (E.mode === 'duel') {
        if (g === null) { res.cles = [1, 1]; } else res.cles[g] = 1;
        // Paris : chaque bon pari donne 1 seconde de sablier à l'équipe du parieur.
        Object.keys(S.paris).forEach(function (id) {
          var m = membres[id]; if (!m) return;
          if (g === null || S.paris[id] === g) res.paris[m.equipe]++;
        });
      } else {
        if (g === null) { res.cles = [1, 1]; res.indices = [1, 1]; }
        else { res.cles[g] = 1; res.indices[g] = 2; res.indices[1 - g] = 1; }
      }
      [0, 1].forEach(function (e) {
        S.eq[e].cles += res.cles[e]; S.eq[e].bonus += res.paris[e];
        for (var k = 0; k < res.indices[e]; k++) donnerIndice(e);
      });
      S.res = res;
      if (g !== null) { FS.jouer('fanfare'); FD.lancerConfettis(S.confettis, g === 0 ? 400 : 1200, 520, 40, [EQ[g].coul, OR, '#fff']); }
      else FS.jouer('cle');
    }

    // ---------- Énigmes ----------
    function enigme() { return S.enigmes[S.ie]; }
    function corrigerEnigme() {
      var en = enigme(), bilan = [{ bons: 0, total: 0, ok: false }, { bons: 0, total: 0, ok: false }];
      actifs().forEach(function (m) {
        var b = bilan[m.equipe], r = S.rep[m.idTel];
        if (m.robot) { if (humains(m.equipe).length) return; r = Math.random() < 0.65 ? en.rep : en.choix[0]; }
        b.total++;
        if (r === en.rep) b.bons++;
      });
      bilan.forEach(function (b, e) { b.ok = b.total > 0 && b.bons * 2 >= b.total; if (b.ok) donnerIndice(e); });
      en.bilan = bilan;
      FS.jouer(bilan[0].ok || bilan[1].ok ? 'cle' : 'mauvais');
    }

    // ---------- Salle du trésor ----------
    function dureeTresor(e) { return 20 + 5 * S.eq[e].cles + S.eq[e].bonus; }
    function preparerTresor() {
      S.tresor = {};
      S.tailleTresor = [0, 0];
      actifs().forEach(function (m) {
        S.tresor[m.idTel] = { idTel: m.idTel, nom: m.nom, equipe: m.equipe, robot: !!m.robot, skill: m.skill || 0.6, cell: -1, type: '', tv: 0, pause: 0.4, stun: 0, or: 0, n: 0, ia: {}, fx: [] };
        S.tailleTresor[m.equipe]++;
      });
    }
    function tresorDe(id) { return S.tresor[id]; }
    function enTresor(e) { return S.etape === 'tresor' && S.t < dureeTresor(e); }
    function enDouble(e) { return dureeTresor(e) - S.t < 10; }
    function sortirTresor(x) {
      var r = Math.random();
      x.type = r < 0.1 ? 'diamant' : r < 0.24 ? 'crane' : 'piece';
      var c; do { c = Math.floor(Math.random() * 9); } while (c === x.cell);
      x.cell = c; x.n++; x.ia.r = null;
      x.tv = x.type === 'diamant' ? 0.75 : x.type === 'crane' ? 1.1 : 1.3;
      envoyerA(joueurDe(x.idTel));
    }
    function toucherTresor(x, i) {
      if (!enTresor(x.equipe) || x.stun > 0) return;
      var j = joueurDe(x.idTel);
      if (i === x.cell) {
        var v = x.type === 'diamant' ? 5 : x.type === 'crane' ? -3 : 1;
        if (v > 0 && enDouble(x.equipe)) v *= 2;
        x.or = Math.max(0, x.or + v); x.fx.push({ v: v, t: temps });
        if (x.type === 'crane') { x.stun = 1.5; FS.jouer('coup'); if (j) api.envoyer(j, { t: 'vibre', ms: 400 }); }
        else { FS.jouer('piece'); if (j) api.envoyer(j, { t: 'vibre', ms: 25 }); }
        x.cell = -1; x.pause = 0.12; x.n++;
      } else { x.stun = 0.3; x.n++; }
      envoyerA(j);
    }
    function majTresor(dt) {
      Object.keys(S.tresor).forEach(function (id) {
        var x = S.tresor[id];
        if (!enTresor(x.equipe)) { if (x.cell >= 0) { x.cell = -1; envoyerA(joueurDe(id)); } return; }
        if (x.stun > 0) { x.stun -= dt; if (x.stun <= 0) envoyerA(joueurDe(id)); }
        if (x.cell >= 0) { x.tv -= dt; if (x.tv <= 0) { x.cell = -1; x.pause = 0.15; x.n++; envoyerA(joueurDe(id)); } }
        else { x.pause -= dt; if (x.pause <= 0) sortirTresor(x); }
        var robot = x.robot || !estConnecte(id);
        if (robot && x.cell >= 0 && x.stun <= 0) {
          if (x.ia.r === null || x.ia.r === undefined) x.ia.r = 0.3 + (1 - x.skill) * 0.45 + Math.random() * 0.25;
          x.ia.r -= dt;
          if (x.ia.r <= 0) { if (x.type !== 'crane' || Math.random() < 0.05) toucherTresor(x, x.cell); x.ia.r = 99; }
        }
      });
      if (S.t >= Math.max(dureeTresor(0), dureeTresor(1)) + 1.5) allerA('motIntro');
    }
    function orBrut(e) { var s = 0; Object.keys(S.tresor).forEach(function (id) { if (S.tresor[id].equipe === e) s += S.tresor[id].or; }); return s; }
    function facteur(e) {
      var a = S.tailleTresor[0] || 1, b = S.tailleTresor[1] || 1, n = e === 0 ? a : b;
      return Math.max(a, b) / n;
    }

    // ---------- Mot de passe ----------
    function proposerMot(j, texte) {
      var m = membres[j.idTel]; if (!m || S.etape !== 'mot') return;
      var q = S.eq[m.equipe]; if (q.trouve !== null) return;
      var essai = normaliser(texte);
      if (!essai) return;
      q.essais++;
      S.essais[j.idTel] = { texte: String(texte).slice(0, 30), n: (S.essais[j.idTel] ? S.essais[j.idTel].n : 0) + 1 };
      var bons = S.mot.ok.map(normaliser).concat([normaliser(S.mot.mot)]);
      if (bons.indexOf(essai) !== -1) {
        q.trouve = S.t; q.parQui = j.nom;
        FS.jouer('cle'); FD.lancerConfettis(S.confettis, m.equipe === 0 ? 400 : 1200, 500, 50, [EQ[m.equipe].coul, OR]);
        envoyerTous();
        if (S.eq[0].trouve !== null && S.eq[1].trouve !== null) S.t = Math.max(S.t, dureeMot() - 2.5);
      } else { FS.jouer('mauvais'); envoyerA(j); }
    }
    function dureeMot() { return 50; }
    function majMot() {
      // Une équipe tenue seulement par des robots : elle trouve si elle a assez d'indices.
      [0, 1].forEach(function (e) {
        var q = S.eq[e];
        if (q.trouve === null && !humains(e).length) {
          if (q.robotT === undefined) q.robotT = q.indices.length >= 4 && Math.random() < 0.35 + q.indices.length * 0.07 ? 8 + Math.random() * 30 : 999;
          if (S.t >= q.robotT) { q.trouve = S.t; q.parQui = actifs(e)[0] ? actifs(e)[0].nom : 'Robot'; FS.jouer('cle'); }
        }
      });
      if (S.t >= dureeMot()) allerA('pesee');
    }
    function calculerFinal() {
      var f = [0, 1].map(function (e) {
        var q = S.eq[e], brut = orBrut(e), fa = facteur(e), base = Math.round(brut * fa);
        return { brut: brut, facteur: fa, base: base, trouve: q.trouve !== null, total: q.trouve !== null ? base : Math.round(base / 2) };
      });
      f.gagnant = f[0].total === f[1].total ? null : (f[0].total > f[1].total ? 0 : 1);
      S.final = f;
    }

    // ---------- Téléphones ----------
    function stats(m) { var q = S.eq[m.equipe]; return { texte: EQ[m.equipe].emoji + ' ' + EQ[m.equipe].nom + ' · 🗝️ ' + q.cles + ' · 📜 ' + q.indices.length }; }
    function listeNoms(e) { return actifs(e).map(function (m) { return (m.robot ? '🤖 ' : '') + m.nom; }).join(', ') || 'personne'; }

    function ui(j) {
      var m = fiche(j), e = m.equipe, d = EQ[e], anim = estAnim(j), st = etapeCourante();
      var base = { fond: d.tel, stats: stats(m), rev: S.rev };
      function avec(o) { for (var k in o) base[k] = o[k]; return base; }
      var continuer = anim ? [{ id: 'passer', label: '⏭️ Continuer', couleur: '#adb5bd', petit: true }] : undefined;

      if (S.etape === 'lobby') {
        var b = [{ id: 'changer', label: '🔄 Passer chez les ' + EQ[1 - e].nom + ' ' + EQ[1 - e].emoji }];
        if (anim) b = [{ id: 'long', label: '⚔️ Grande aventure', sous: '14 étapes · environ 20 min', couleur: OR, encre: '#14101c' },
          { id: 'court', label: '⚡ Aventure courte', sous: '8 étapes · environ 12 min' },
          { id: 'melanger', label: '🔀 Mélanger les équipes', couleur: '#adb5bd' }].concat(b);
        return avec({ emoji: d.emoji, titre: 'Tu es chez les ' + d.nom, texte: 'Avec : ' + listeNoms(e) + '. ' + (anim ? 'Tu es l\'animateur : lance l\'aventure quand tout le monde est là.' : 'L\'animateur va lancer l\'aventure. Regarde la télé !'), boutons: b });
      }
      if (S.etape === 'carte') return avec({ emoji: '🏰', titre: st.type === 'enigme' ? 'La Gargouille' : FORT_EPREUVES[st.id].nom, texte: 'Regarde la télé…', boutons: continuer });

      if (S.etape === 'presente' || S.etape === 'decompte' || S.etape === 'jeu') {
        var E = S.E, p = participantDe(j.idTel);
        if (p && (S.etape !== 'presente')) {
          var u = E.def.ui(p, E);
          if (S.etape === 'decompte' && !u.pad) u = Object.assign({}, u, { titre: u.titre || 'Prêt ?' });
          return avec(u);
        }
        if (p) return avec({ emoji: E.def.emoji, titre: E.mode === 'duel' ? 'C\'est toi le champion !' : 'Toute l\'équipe joue !', texte: E.def.aide + ' Ça commence dans un instant…', vibrer: [100, 60, 100] });
        // Spectateurs : paris pendant la présentation, encouragements pendant le duel.
        var champ = E.joueurs.filter(function (x) { return x.equipe === e; })[0];
        if (S.etape === 'presente' && E.mode === 'duel') {
          if (S.paris[j.idTel] !== undefined) return avec({ emoji: '🎲', titre: 'Pari enregistré', texte: 'Tu as parié sur ' + E.joueurs[S.paris[j.idTel]].nom + '. Bon pari = +1 seconde de trésor pour ton équipe.' });
          return avec({ emoji: '🎲', titre: 'Qui va gagner ?', texte: 'Bon pari = +1 seconde dans la salle du trésor pour ton équipe.',
            boutons: E.joueurs.map(function (x, k) { return { id: 'pari' + k, label: EQ[x.equipe].emoji + ' ' + x.nom, couleur: EQ[x.equipe].coul, encre: '#14101c' }; }) });
        }
        if (S.etape === 'presente') return avec({ emoji: E.def.emoji, titre: E.def.nom, texte: 'Regarde la télé.' });
        return avec({ titre: '📣 Encourage ' + (champ ? champ.nom : 'ton champion') + ' !', boutons: [{ id: 'feu', label: '🔥' }], disposition: 'geant', mode: 'manette' });
      }
      if (S.etape === 'resultat') {
        var R = S.res, gagne = R.gagnant === e, egal = R.gagnant === null;
        var t = (R.cles[e] ? '+1 clé 🗝️' : 'Pas de clé') + (R.indices[e] ? ' · +' + pluriel(R.indices[e], 'indice') + ' 📜' : '') + (R.paris[e] ? ' · +' + R.paris[e] + ' s de trésor (paris)' : '');
        return avec({ emoji: egal ? '🤝' : gagne ? '🏆' : '😤', titre: egal ? 'Égalité !' : gagne ? 'Victoire !' : 'Perdu…', texte: t, vibrer: gagne ? [80, 50, 80] : 0, boutons: continuer });
      }
      if (S.etape === 'enigme') {
        var en = enigme(), r = S.rep[j.idTel];
        if (r) return avec({ emoji: '🗿', titre: 'Réponse envoyée', texte: 'Tu as répondu : ' + r + '. La moitié de ton équipe doit trouver.' });
        return avec({ emoji: '🗿', titre: 'Énigme ' + (S.ie + 1) + ' / ' + S.enigmes.length, texte: en.q,
          boutons: en.choix.map(function (c, k) { return { id: 'r' + k, label: c }; }) });
      }
      if (S.etape === 'enigmeDebut') return avec({ emoji: '🗿', titre: 'La Gargouille', texte: 'Ses énigmes arrivent sur ton téléphone. Si la moitié de ton équipe trouve : +1 indice 📜.', boutons: continuer });
      if (S.etape === 'enigmeRep') {
        var bi = enigme().bilan[e];
        return avec({ emoji: bi.ok ? '📜' : '🗿', titre: bi.ok ? '+1 indice !' : 'Raté…', texte: 'Réponse : ' + enigme().rep + '. ' + bi.bons + ' sur ' + bi.total + ' dans ton équipe.', boutons: continuer });
      }
      if (S.etape === 'tresorIntro') return avec({ emoji: '💰', titre: 'La salle du trésor', texte: 'Ton équipe aura ' + dureeTresor(e) + ' secondes. Tape les pièces 🪙 et les diamants 💎 sur ton écran, jamais les crânes 💀 ! Les 10 dernières secondes comptent double.', boutons: continuer });
      if (S.etape === 'tresor') {
        var x = tresorDe(j.idTel);
        if (!x) return avec({ emoji: '👀', titre: 'Regarde la télé', texte: 'Tu as rejoint en cours : tu joueras la prochaine partie.' });
        if (!enTresor(e)) return avec({ emoji: '🔒', titre: 'La grille est tombée !', texte: 'Tu as ramassé ' + x.or + ' pièces. Regarde la télé…' });
        var cases = [];
        for (var k = 0; k < 9; k++) {
          var ty = k === x.cell ? x.type : '';
          cases.push({ id: 'c' + k, label: x.stun > 0 ? '😵' : ty === 'piece' ? '🪙' : ty === 'diamant' ? '💎' : ty === 'crane' ? '💀' : '·',
            couleur: ty === 'piece' ? OR : ty === 'diamant' ? '#a5f3fc' : ty === 'crane' ? '#ff8a8a' : '#3b3442', encre: '#14101c' });
        }
        return avec({ titre: (enDouble(e) ? '⚡ ×2 ! ' : '') + '🪙 ' + x.or, boutons: cases, disposition: 'neuf', mode: 'manette', n: x.n + '-' + (x.stun > 0) });
      }
      if (S.etape === 'motIntro') return avec({ emoji: '🔐', titre: 'Le mot de passe', texte: 'Pour sortir avec tout le trésor, ton équipe doit trouver le mot de passe grâce à ses indices secrets. Sinon la moitié reste au fort !', boutons: continuer });
      if (S.etape === 'mot') {
        var q = S.eq[e];
        var ind = 'Vos ' + pluriel(q.indices.length, 'indice') + ' : ' + q.indices.join(' · ').toUpperCase();
        if (q.trouve !== null) return avec({ emoji: '🔓', titre: 'Trouvé : ' + S.mot.mot + ' !', texte: (q.parQui ? q.parQui + ' a trouvé. ' : '') + ind });
        var ess = S.essais[j.idTel];
        return avec({ emoji: '📜', titre: 'Quel est le mot de passe ?', texte: (ess ? '❌ Ce n\'est pas « ' + ess.texte + ' ». ' : '') + ind + '. Chacun peut proposer, autant de fois qu\'il veut.',
          saisie: { indice: 'Le mot de passe…', bouton: '🔑 Essayer', max: 30 }, essai: ess ? ess.n : 0 });
      }
      if (S.etape === 'pesee') return avec({ emoji: '⚖️', titre: 'La pesée…', texte: 'Regarde la télé !' });
      if (S.etape === 'fin') {
        var F = S.final, g = F.gagnant;
        var fi = avec({ emoji: g === null ? '🤝' : g === e ? '🏆' : '😤', titre: g === null ? 'Égalité parfaite !' : g === e ? 'Les ' + d.nom + ' gagnent !' : 'Les ' + EQ[1 - e].nom + ' gagnent…',
          texte: 'Votre trésor : ' + F[e].total + ' pièces d\'or. Le mot de passe était ' + S.mot.mot + '.', vibrer: g === e ? [100, 60, 100, 60, 200] : 0 });
        if (anim) fi.boutons = [{ id: 'rejouer', label: '🔁 Rejouer (mêmes équipes)', couleur: OR, encre: '#14101c' }, { id: 'nouvelles', label: '🔀 Rejouer, nouvelles équipes' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }];
        return fi;
      }
      return base;
    }
    function envoyerA(j) {
      if (!j) return;
      var u = ui(j), s = JSON.stringify(u);
      if (dernierUI[j.idTel] === s) return;
      dernierUI[j.idTel] = s;
      u.cle = 'fort-' + S.etape + '-' + S.k + '-' + S.ie + '-' + s.length + '-' + Math.random().toString(36).slice(2, 6);
      api.envoyer(j, { t: 'ui', ui: u });
    }
    function envoyerTous() { connectes().forEach(envoyerA); }

    // ---------- Messages ----------
    function passer() {
      if (S.etape === 'carte') allerA(etapeCourante().type === 'enigme' ? 'enigmeDebut' : 'presente');
      else if (S.etape === 'enigmeDebut') { S.enigmes = choisirEnigmes(S.court ? 2 : etapeCourante().n); S.ie = 0; allerA('enigme'); }
      else if (S.etape === 'presente') allerA('decompte');
      else if (S.etape === 'resultat') suivant();
      else if (S.etape === 'enigme') allerA('enigmeRep');
      else if (S.etape === 'enigmeRep') enigmeSuivante();
      else if (S.etape === 'tresorIntro') allerA('tresor');
      else if (S.etape === 'motIntro') allerA('mot');
      else if (S.etape === 'pesee') allerA('fin');
    }
    function enigmeSuivante() {
      S.ie++;
      if (S.ie < S.enigmes.length) allerA('enigme'); else suivant();
    }
    function message(j, m) {
      var mb = fiche(j);
      if (m.t === 'choix') {
        var id = m.id;
        if (S.etape === 'lobby') {
          if (id === 'changer') { mb.equipe = 1 - mb.equipe; S.rev++; equilibrerRobots(); FS.jouer('clic'); envoyerTous(); return; }
          if (!estAnim(j)) return;
          if (id === 'melanger') { melangerEquipes(); FS.jouer('clic'); envoyerTous(); }
          else if (id === 'long' || id === 'court') commencer(id === 'court');
          return;
        }
        if (id === 'passer' && estAnim(j)) { passer(); return; }
        if (id.indexOf('pari') === 0 && S.etape === 'presente' && !participantDe(j.idTel) && S.paris[j.idTel] === undefined) {
          S.paris[j.idTel] = +id.slice(4); FS.jouer('clic'); envoyerA(j); return;
        }
        if (id.charAt(0) === 'r' && S.etape === 'enigme' && !S.rep[j.idTel]) {
          var ch = enigme().choix[+id.slice(1)]; if (!ch) return;
          S.rep[j.idTel] = ch; FS.jouer('clic'); envoyerA(j);
          var tous = connectes().every(function (x) { return S.rep[x.idTel]; });
          if (tous && S.t < 18) S.t = 18; // tout le monde a répondu : on corrige 2 s plus tard
          return;
        }
        if (id === 'ok' && S.etape === 'mot') { proposerMot(j, m.texte); return; }
        if (S.etape === 'fin' && estAnim(j)) {
          if (id === 'menu') api.quitter();
          else if (id === 'rejouer') commencer(S.court);
          else if (id === 'nouvelles') { melangerEquipes(); S.etape = 'lobby'; S.rev++; envoyerTous(); }
        }
        return;
      }
      if (m.t === 'bouton' || m.t === 'dir') {
        if (S.etape === 'jeu') {
          var p = participantDe(j.idTel);
          if (p) {
            if (p.robot && p.humain) p.robot = false;
            if (m.t === 'bouton' && S.E.def.agir) S.E.def.agir(p, m.b, m.appui, S.E);
            if (m.t === 'dir' && S.E.def.dir) S.E.def.dir(p, m.x, m.y, S.E);
            return;
          }
          if (m.t === 'bouton' && m.b === 'feu' && m.appui) encourager(mb);
          return;
        }
        if (S.etape === 'tresor' && m.t === 'bouton' && m.appui) {
          var x = tresorDe(j.idTel); if (x && /^c\d$/.test(m.b)) toucherTresor(x, +m.b.slice(1));
        }
      }
    }
    var dernierFeu = {};
    function encourager(m) {
      if (dernierFeu[m.idTel] && temps - dernierFeu[m.idTel] < 0.15) return;
      dernierFeu[m.idTel] = temps;
      S.feux.push({ x: (m.equipe === 0 ? 120 : 920) + Math.random() * 560, y: 860, nom: m.nom, e: m.equipe, t: temps, s: Math.random() < 0.5 ? '🔥' : '📣' });
      if (S.feux.length > 80) S.feux.shift();
      if (Math.random() < 0.3) FS.note(500 + Math.random() * 400, 0, 0.05, 'triangle', 0.03);
    }

    // ---------- Boucle ----------
    var DUREES = { carte: 4, presente: 10, decompte: 3, resultat: 6, enigmeDebut: 5, enigme: 20, enigmeRep: 6, tresorIntro: 11, motIntro: 8, pesee: 9 };
    function maj(dt) {
      temps += dt; S.t += dt;
      var et = S.etape, pause = DUREES[et] !== undefined ? DUREES[et] / (et === 'enigme' || et === 'decompte' ? 1 : V) : null;
      if (et === 'jeu') { majEpreuve(dt); return; }
      if (et === 'tresor') { majTresor(dt); return; }
      if (et === 'mot') { majMot(dt); return; }
      if (et === 'presente' && S.t > 2 && E_tousParies() && S.t < pause - 3) S.t = pause - 3;
      if (pause !== null && S.t >= pause) {
        if (et === 'carte') allerA(etapeCourante().type === 'enigme' ? 'enigmeDebut' : 'presente');
        else if (et === 'presente') allerA('decompte');
        else if (et === 'decompte') allerA('jeu');
        else if (et === 'resultat') suivant();
        else if (et === 'enigmeDebut') { S.enigmes = choisirEnigmes(S.court ? 2 : etapeCourante().n); S.ie = 0; allerA('enigme'); }
        else if (et === 'enigme') allerA('enigmeRep');
        else if (et === 'enigmeRep') enigmeSuivante();
        else if (et === 'tresorIntro') allerA('tresor');
        else if (et === 'motIntro') allerA('mot');
        else if (et === 'pesee') allerA('fin');
      }
      if (et === 'decompte') { var n = Math.ceil(pause - S.t); if (n !== S.dern) { S.dern = n; FS.jouer('decompte'); } }
    }
    function E_tousParies() {
      if (!S.E || S.E.mode !== 'duel') return false;
      var spect = connectes().filter(function (j) { return !participantDe(j.idTel); });
      return spect.length > 0 && spect.every(function (j) { return S.paris[j.idTel] !== undefined; });
    }

    // ======================================================================= Dessin
    var qrImg = null, qrLien = '';
    function majQR() {
      var lien = api.lienManette ? api.lienManette() : '';
      if (!lien || lien === qrLien || typeof qrcode === 'undefined') return;
      qrLien = lien;
      try { var qr = qrcode(0, 'M'); qr.addData(lien); qr.make(); qrImg = new Image(); qrImg.src = qr.createDataURL(8, 1); } catch (e) { qrImg = null; }
    }
    function torches(c) { FD.torche(c, 70, 330, 1.1, temps); FD.torche(c, 1530, 330, 1.1, temps + 1.7); }
    function titre(c, t, y, px, coul) { T(c, t, 800, y, px || 76, coul || OR, { poids: 700, contour: 12, max: 1400 }); }
    function pastille(c, x, y, r, m) {
      c.fillStyle = m.robot ? '#9aa0ad' : (m.couleur || '#888'); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      T(c, m.robot ? '🤖' : (m.nom || '?').charAt(0).toUpperCase(), x, y + 1, r * 1.05, '#14101c', { poids: 700 });
    }
    function colonneEquipe(c, e, x, y, w, h) {
      var d = EQ[e], l = actifs(e);
      FD.panneau(c, x, y, w, h, 'rgba(10,6,14,.7)', d.coul);
      T(c, d.emoji + ' Les ' + d.nom, x + w / 2, y + 44, 44, d.coul, { poids: 700 });
      var lh = Math.min(62, (h - 100) / Math.max(1, l.length));
      l.forEach(function (m, k) {
        var yy = y + 100 + k * lh + lh / 2;
        pastille(c, x + 46, yy, lh * 0.36, m);
        T(c, m.nom, x + 80, yy + 1, Math.min(32, lh * 0.55), CREME, { align: 'left', max: w - 110 });
      });
      if (!l.length) T(c, 'En attente…', x + w / 2, y + h / 2, 30, 'rgba(255,255,255,.4)');
    }

    function ecranLobby(c) {
      majQR();
      torches(c);
      titre(c, 'LE FORT DES BRUMES', 92, 92);
      T(c, 'Deux équipes, des épreuves, des clés, un trésor… et un mot de passe.', 800, 160, 32, CREME);
      colonneEquipe(c, 0, 150, 220, 440, 560);
      colonneEquipe(c, 1, 1010, 220, 440, 560);
      var q = 300, qx = 650, qy = 230;
      c.fillStyle = '#fff'; FD.rr(c, qx, qy, q, q, 22); c.fill();
      if (qrImg && qrImg.complete) { c.imageSmoothingEnabled = false; c.drawImage(qrImg, qx + 14, qy + 14, q - 28, q - 28); c.imageSmoothingEnabled = true; }
      T(c, 'Scanne pour rejoindre', 800, qy + q + 36, 30, CREME);
      T(c, 'Code : ' + (api.salle ? api.salle() : ''), 800, qy + q + 76, 30, OR, { poids: 700 });
      T(c, '🗝️ clés = temps au trésor', 800, 680, 26, CREME);
      T(c, '📜 indices = mot de passe', 800, 716, 26, CREME);
      var a = animateur();
      T(c, a ? '📱 ' + a.nom + ' lance l\'aventure depuis son téléphone' : 'En attente des joueurs…', 800, 840, 32, '#9be7ff', { max: 1400 });
    }

    function etiquetteEtape(st) {
      if (!st) return '';
      if (st.type === 'enigme') return '🗿 La Gargouille';
      var d = FORT_EPREUVES[st.id];
      return d.emoji + ' ' + d.nom;
    }
    function ecranCarte(c) {
      FD.fort(c, 800, 880, 1.05, temps);
      torches(c);
      var st = etapeCourante(), n = S.prog.length;
      titre(c, st.type === 'enigme' ? 'La Gargouille' : FORT_EPREUVES[st.id].nom, 160, 84);
      T(c, st.type === 'enigme' ? 'Les énigmes rapportent des indices 📜' : st.mode === 'duel' ? '⚔️ Duel de champions · une clé 🗝️ en jeu' : '🛡️ Toute l\'équipe joue · une clé 🗝️ et des indices 📜 en jeu', 800, 235, 34, CREME);
      // chemin des étapes
      var w = Math.min(90, 1300 / n), x0 = 800 - (n - 1) * w / 2;
      for (var k = 0; k < n; k++) {
        var s = S.prog[k], x = x0 + k * w, y = 320, cur = k === S.k;
        if (k < n - 1) { c.strokeStyle = k < S.k ? OR : 'rgba(255,255,255,.2)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.stroke(); }
        c.fillStyle = cur ? OR : k < S.k ? '#8a6d2a' : 'rgba(20,14,26,.85)';
        c.beginPath(); c.arc(x, y, cur ? 34 + Math.sin(temps * 5) * 3 : 26, 0, 7); c.fill();
        c.lineWidth = 3; c.strokeStyle = s.mode === 'equipe' ? '#80ed99' : 'rgba(255,255,255,.4)'; c.stroke();
        T(c, s.type === 'enigme' ? '🗿' : FORT_EPREUVES[s.id].emoji, x, y + 2, cur ? 34 : 26, '#fff');
      }
      c.fillStyle = 'rgba(255,209,102,.9)'; T(c, '💰', x0 + n * w - 10, 320, 40, '#fff');
      T(c, 'Étape ' + (S.k + 1) + ' sur ' + n, 800, 390, 28, 'rgba(255,255,255,.7)');
    }

    function boiteChampion(c, p, x, y, w, h) {
      var d = EQ[p.equipe];
      FD.panneau(c, x, y, w, h, 'rgba(10,6,14,.75)', d.coul);
      T(c, d.emoji, x + w / 2, y + 70, 70, '#fff');
      T(c, p.nom, x + w / 2, y + 150, 50, CREME, { poids: 700, max: w - 40 });
      T(c, 'Champion des ' + d.nom, x + w / 2, y + 205, 28, d.coul);
      var paris = Object.keys(S.paris).filter(function (id) { return S.paris[id] === (p.equipe === S.E.joueurs[0].equipe ? 0 : 1); }).length;
      if (paris) T(c, '🎲 ' + pluriel(paris, 'pari'), x + w / 2, y + 250, 28, OR);
    }
    function ecranPresente(c) {
      torches(c);
      var E = S.E, d = E.def;
      T(c, d.emoji, 800, 150, 100, '#fff');
      titre(c, d.nom, 250, 80);
      FD.panneau(c, 300, 300, 1000, 150, 'rgba(10,6,14,.7)');
      FD.paragraphe(c, d.regle, 800, 375, 940, 32, CREME);
      if (E.mode === 'duel') {
        boiteChampion(c, E.joueurs[0], 220, 500, 460, 290);
        boiteChampion(c, E.joueurs[1], 920, 500, 460, 290);
        T(c, 'VS', 800, 645, 90, OR, { poids: 700, contour: 10 });
        T(c, '🎲 Les autres : pariez sur votre téléphone !', 800, 840, 30, '#9be7ff');
      } else {
        [0, 1].forEach(function (e) {
          var l = E.joueurs.filter(function (p) { return p.equipe === e; });
          FD.panneau(c, e ? 860 : 140, 500, 600, 300, 'rgba(10,6,14,.75)', EQ[e].coul);
          T(c, EQ[e].emoji + ' ' + EQ[e].nom + ' (' + l.length + ')', e ? 1160 : 440, 550, 40, EQ[e].coul, { poids: 700 });
          FD.paragraphe(c, l.map(function (p) { return p.nom; }).join(' · '), e ? 1160 : 440, 660, 540, 30, CREME);
        });
        T(c, 'Toute l\'équipe joue en même temps · on compare la moyenne', 800, 850, 30, '#9be7ff');
      }
      var reste = Math.max(0, Math.ceil(DUREES.presente / V - S.t));
      T(c, reste, 1520, 120, 50, 'rgba(255,255,255,.5)', { poids: 700 });
    }

    // Couloirs : 2 grands en duel, une grille par équipe sinon.
    function rects(E) {
      var r = {};
      if (E.mode === 'duel') {
        r[E.joueurs[0].idTel] = [40, 90, 740, 730]; r[E.joueurs[1].idTel] = [820, 90, 740, 730];
        return r;
      }
      [0, 1].forEach(function (e) {
        var l = E.joueurs.filter(function (p) { return p.equipe === e; }), n = l.length;
        var cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, lignes = Math.ceil(n / cols), x0 = e ? 815 : 25, w = 760 / cols, h = 740 / lignes;
        l.forEach(function (p, k) { r[p.idTel] = [x0 + (k % cols) * w, 88 + Math.floor(k / cols) * h, w - 10, h - 10]; });
      });
      return r;
    }
    function couloir(c, p, R, E, gagnant) {
      var x = R[0], y = R[1], w = R[2], h = R[3], d = EQ[p.equipe], hh = Math.max(30, Math.min(56, h * 0.09));
      c.fillStyle = 'rgba(10,6,14,.85)'; FD.rr(c, x, y, w, h, 16); c.fill();
      c.lineWidth = gagnant ? 8 : 4; c.strokeStyle = gagnant ? OR : d.coul; FD.rr(c, x, y, w, h, 16); c.stroke();
      T(c, (p.robot ? '🤖 ' : d.emoji + ' ') + p.nom + (gagnant ? ' 👑' : ''), x + w / 2, y + hh / 2 + 4, hh * 0.62, gagnant ? OR : d.clair, { poids: 700, max: w - 20 });
      var bw = w - 12, bh = h - hh - 10, s = Math.min(bw / 400, bh / 440);
      c.save();
      c.translate(x + (w - 400 * s) / 2, y + hh + 2 + (bh - 440 * s) / 2); c.scale(s, s);
      c.beginPath(); c.rect(0, 0, 400, 440); c.clip();
      E.def.piste(c, p, E);
      c.restore();
    }
    function ecranJeu(c, fige) {
      var E = S.E, R = rects(E), g = fige && S.res ? S.res.gagnant : -1;
      E.joueurs.forEach(function (p) { couloir(c, p, R[p.idTel], E, fige && g === p.equipe); });
      if (E.mode === 'duel') {
        FD.panneau(c, 755, 380, 90, 90, 'rgba(10,6,14,.9)', OR);
        T(c, 'VS', 800, 426, 40, OR, { poids: 700 });
      }
      // chrono
      var reste = Math.max(0, E.duree - E.t);
      FD.barre(c, 500, 836, 600, 22, reste / E.duree, reste < 10 ? ROUGE : OR);
      T(c, '⏱️ ' + Math.ceil(reste) + ' s', 800, 878, 26, reste < 10 ? ROUGE : CREME, { poids: 700 });
      T(c, E.def.emoji + ' ' + E.def.nom, 40, 870, 28, OR, { align: 'left', poids: 700 });
      // encouragements
      S.feux = S.feux.filter(function (f) { return temps - f.t < 2.2; });
      S.feux.forEach(function (f) {
        var a = temps - f.t;
        c.globalAlpha = Math.max(0, 1 - a / 2.2);
        T(c, f.s, f.x + Math.sin(a * 4 + f.x) * 14, f.y - a * 260, 44, '#fff');
        if (a < 1.2) T(c, f.nom, f.x, f.y - a * 260 + 36, 20, EQ[f.e].clair);
        c.globalAlpha = 1;
      });
    }
    function ecranDecompte(c) {
      ecranJeu(c, false);
      var n = Math.max(1, Math.ceil(DUREES.decompte - S.t)), f = 1 - (DUREES.decompte - S.t) % 1;
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, 1600, 900);
      T(c, n, 800, 450, 260 + f * 80, OR, { poids: 700, contour: 18 });
      T(c, S.E.def.aide, 800, 640, 34, CREME, { max: 1400, contour: 6 });
    }
    function ecranResultat(c) {
      ecranJeu(c, true);
      var R = S.res, g = R.gagnant, a = Math.min(1, S.t / 0.5);
      c.fillStyle = 'rgba(0,0,0,' + (0.35 * a) + ')'; c.fillRect(0, 0, 1600, 900);
      FD.panneau(c, 300, 290, 1000, 300, 'rgba(10,6,14,.92)', g === null ? OR : EQ[g].coul);
      var gx = 800;
      if (g === null) titre(c, '🤝 Égalité : une clé chacun !', 370, 60);
      else {
        titre(c, EQ[g].emoji + ' Victoire des ' + EQ[g].nom + ' !', 360, 64, EQ[g].coul);
        var champ = S.E.mode === 'duel' ? S.E.joueurs.filter(function (p) { return p.equipe === g; })[0] : null;
        if (champ) T(c, 'Bravo ' + champ.nom, gx, 420, 34, CREME);
      }
      var bas = [];
      [0, 1].forEach(function (e) {
        var t = [];
        if (R.cles[e]) t.push('+1 🗝️');
        if (R.indices[e]) t.push('+' + R.indices[e] + ' 📜');
        if (R.paris[e]) t.push('+' + R.paris[e] + ' s ⏳');
        if (t.length) bas.push(EQ[e].emoji + ' ' + t.join('  '));
      });
      T(c, bas.join('      '), gx, 480, 40, OR, { poids: 700, max: 940 });
      if (S.E.mode === 'duel') T(c, Object.keys(S.paris).length ? '⏳ Bons paris : +1 seconde de trésor chacun' : '', gx, 540, 24, 'rgba(255,255,255,.6)');
      // clé qui vole vers le bandeau
      if (g !== null) {
        var k = Math.min(1, Math.max(0, (S.t - 1) / 1.2)), sx = 800, sy = 250, tx = g === 0 ? 250 : 1350, ty = 36;
        if (k < 1) FD.cle(c, sx + (tx - sx) * k, sy + (ty - sy) * k - Math.sin(k * Math.PI) * 120, 80 - k * 46, OR, k * 8);
      }
    }

    function ecranEnigme(c, rep) {
      var en = enigme();
      FD.gargouille(c, 800, 250, 0.95, temps, !rep && S.t < 4);
      torches(c);
      FD.panneau(c, 200, 410, 1200, 140, 'rgba(10,6,14,.8)', '#a39caa');
      FD.paragraphe(c, en.q, 800, 480, 1130, 40, CREME, { poids: 600 });
      var cols = ['#ff5d5d', '#4cc9f0', '#80ed99', '#ffd166'];
      en.choix.forEach(function (ch, k) {
        var x = 200 + (k % 2) * 610, y = 580 + Math.floor(k / 2) * 110, bon = rep && ch === en.rep;
        c.globalAlpha = rep && !bon ? 0.35 : 1;
        FD.panneau(c, x, y, 590, 92, bon ? 'rgba(128,237,153,.3)' : 'rgba(10,6,14,.8)', bon ? VERT : cols[k]);
        T(c, ch, x + 295, y + 47, 34, CREME, { max: 540, poids: 600 });
        c.globalAlpha = 1;
      });
      if (!rep) {
        var reste = Math.max(0, DUREES.enigme - S.t);
        FD.barre(c, 500, 820, 600, 20, reste / DUREES.enigme, reste < 6 ? ROUGE : OR);
        [0, 1].forEach(function (e) {
          var h = humains(e), n = h.filter(function (m) { return S.rep[m.idTel]; }).length;
          T(c, EQ[e].emoji + ' ' + n + ' / ' + h.length + ' ont répondu', e ? 1400 : 200, 830, 28, EQ[e].coul, { poids: 700 });
        });
        T(c, 'Énigme ' + (S.ie + 1) + ' / ' + S.enigmes.length + ' · la moitié de l\'équipe doit trouver', 800, 870, 24, 'rgba(255,255,255,.6)');
      } else {
        [0, 1].forEach(function (e) {
          var b = en.bilan[e];
          FD.panneau(c, e ? 1240 : 40, 160, 320, 160, 'rgba(10,6,14,.85)', EQ[e].coul);
          T(c, EQ[e].emoji + ' ' + b.bons + ' / ' + b.total, e ? 1400 : 200, 210, 40, EQ[e].coul, { poids: 700 });
          T(c, b.ok ? '+1 indice 📜' : '❌ Raté', e ? 1400 : 200, 275, 36, b.ok ? VERT : ROUGE, { poids: 700 });
        });
      }
    }
    function ecranEnigmeDebut(c) {
      FD.gargouille(c, 800, 380, 1.3 + Math.sin(temps * 2) * 0.02, temps, S.t > 0.6);
      torches(c);
      titre(c, 'La Gargouille se réveille…', 120, 70);
      FD.panneau(c, 250, 650, 1100, 150, 'rgba(10,6,14,.8)');
      FD.paragraphe(c, '« Répondez à mes énigmes sur vos téléphones. Si au moins la moitié de votre équipe trouve, je vous donne un indice pour le mot de passe ! »', 800, 725, 1040, 32, CREME);
    }

    // Salle du trésor
    function demiTresor(c, e) {
      var x0 = e ? 800 : 0, d = EQ[e], fini = !enTresor(e) && S.etape !== 'tresorIntro';
      var duree = dureeTresor(e), reste = Math.max(0, duree - S.t);
      // tas d'or
      var or = orBrut(e), hTas = Math.min(220, 20 + Math.sqrt(or) * 14);
      c.fillStyle = '#5b3a1d'; FD.rr(c, x0 + 230, 690, 340, 130, 14); c.fill();
      c.fillStyle = '#3a2410'; c.fillRect(x0 + 230, 730, 340, 10);
      c.fillStyle = '#c98a16';
      c.beginPath(); c.moveTo(x0 + 220, 700); c.quadraticCurveTo(x0 + 400, 700 - hTas * 2, x0 + 580, 700); c.fill();
      c.fillStyle = OR;
      c.beginPath(); c.moveTo(x0 + 250, 700); c.quadraticCurveTo(x0 + 400, 700 - hTas * 1.75, x0 + 550, 700); c.fill();
      for (var k = 0; k < Math.min(30, or / 3); k++) FD.piece(c, x0 + 260 + ((k * 73) % 280), 690 - ((k * 37) % Math.max(10, hTas * 0.7)), 10, temps + k);
      T(c, '🪙 ' + or, x0 + 400, 650 - hTas * 0.875, 60, OR, { poids: 700, contour: 8 });
      T(c, d.emoji + ' ' + d.nom, x0 + 400, 120, 50, d.coul, { poids: 700 });
      T(c, '⏳ ' + duree + ' s (' + S.eq[e].cles + ' 🗝️ × 5 + 20' + (S.eq[e].bonus ? ' + ' + S.eq[e].bonus + ' paris' : '') + ')', x0 + 400, 172, 26, CREME);
      if (S.etape === 'tresor') {
        FD.barre(c, x0 + 150, 205, 500, 22, reste / duree, reste < 10 ? ROUGE : OR);
        if (reste > 0 && reste < 10) T(c, '⚡ PIÈCES ×2 !', x0 + 400, 398, 36, '#ffe27a', { poids: 700, contour: 6 });
      }
      // joueurs
      var l = Object.keys(S.tresor).map(function (id) { return S.tresor[id]; }).filter(function (x) { return x.equipe === e; });
      l.forEach(function (x, k) {
        var col = k % 2, ligne = Math.floor(k / 2), xx = x0 + 70 + col * 400, yy = 275 + ligne * 42;
        T(c, (x.robot ? '🤖 ' : '') + x.nom, xx, yy, 24, x.stun > 0 ? ROUGE : CREME, { align: 'left', max: 220 });
        T(c, x.or, xx + 300, yy, 26, OR, { align: 'right', poids: 700 });
        x.fx = x.fx.filter(function (f) { return temps - f.t < 0.8; });
        x.fx.forEach(function (f) { T(c, (f.v > 0 ? '+' : '') + f.v, xx + 240, yy - 6 - (temps - f.t) * 40, 22, f.v > 0 ? OR : ROUGE, { poids: 700 }); });
      });
      if (fini) {
        // la grille est tombée
        var desc = Math.min(1, (S.t - duree) / 0.4);
        c.strokeStyle = '#7c7484'; c.lineWidth = 12;
        for (var gx = x0 + 30; gx < x0 + 800; gx += 60) { c.beginPath(); c.moveTo(gx, 72); c.lineTo(gx, 72 + 828 * desc); c.stroke(); }
        for (var gy = 140; gy < 72 + 828 * desc; gy += 80) { c.beginPath(); c.moveTo(x0, gy); c.lineTo(x0 + 800, gy); c.stroke(); }
        if (desc >= 1) T(c, '🔒 Grille fermée', x0 + 400, 480, 56, CREME, { poids: 700, contour: 10 });
      }
    }
    function ecranTresor(c) {
      c.fillStyle = 'rgba(255,190,60,.06)'; c.fillRect(0, 0, 1600, 900);
      demiTresor(c, 0); demiTresor(c, 1);
      c.fillStyle = 'rgba(255,209,102,.4)'; c.fillRect(798, 80, 4, 820);
      if (S.etape === 'tresorIntro') {
        c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, 1600, 900);
        titre(c, '💰 La salle du trésor', 300, 90);
        FD.panneau(c, 280, 380, 1040, 230, 'rgba(10,6,14,.9)', OR);
        FD.paragraphe(c, 'Tapez les pièces 🪙 (1) et les diamants 💎 (5) sur votre téléphone. Jamais les crânes 💀 ! Chaque clé 🗝️ vous a donné 5 secondes. Les 10 dernières secondes, tout compte double.', 800, 495, 980, 34, CREME);
        if (S.tailleTresor[0] !== S.tailleTresor[1]) T(c, '⚖️ Équipe plus petite : son or sera multiplié par ' + facteur(S.tailleTresor[0] < S.tailleTresor[1] ? 0 : 1).toFixed(2).replace('.', ',') + ' à la pesée', 800, 660, 28, '#9be7ff');
        T(c, Math.max(0, Math.ceil(DUREES.tresorIntro / V - S.t)), 800, 760, 70, OR, { poids: 700 });
      }
    }

    function ecranMot(c) {
      torches(c);
      var intro = S.etape === 'motIntro';
      titre(c, '🔐 Le mot de passe', 130, 80);
      if (intro) {
        FD.panneau(c, 250, 220, 1100, 170, 'rgba(10,6,14,.85)');
        FD.paragraphe(c, 'La grille du trésor s\'est refermée ! Pour sortir avec TOUT votre or, trouvez le mot de passe grâce à vos indices secrets (sur vos téléphones). Sinon, la moitié reste au fort.', 800, 305, 1040, 32, CREME);
      }
      var reste = intro ? dureeMot() : Math.max(0, dureeMot() - S.t);
      [0, 1].forEach(function (e) {
        var q = S.eq[e], x = e ? 830 : 70, y = intro ? 420 : 230, w = 700, h = intro ? 400 : 560;
        FD.panneau(c, x, y, w, h, 'rgba(10,6,14,.85)', EQ[e].coul);
        T(c, EQ[e].emoji + ' ' + EQ[e].nom, x + w / 2, y + 50, 44, EQ[e].coul, { poids: 700 });
        // indices face cachée
        var n = q.indices.length;
        for (var k = 0; k < n; k++) FD.parchemin(c, x + w / 2 - (n - 1) * 30 + k * 60, y + 130, 46);
        T(c, pluriel(n, 'indice') + ' secret' + (n > 1 ? 's' : ''), x + w / 2, y + 190, 28, CREME);
        if (!intro) {
          if (q.trouve !== null) {
            T(c, '🔓', x + w / 2, y + 320, 120, '#fff');
            T(c, 'Trouvé par ' + (q.parQui || '?') + ' !', x + w / 2, y + 440, 36, VERT, { poids: 700, max: w - 40 });
          } else {
            T(c, '🔒', x + w / 2, y + 320, 120, 'rgba(255,255,255,.6)');
            T(c, pluriel(q.essais, 'essai'), x + w / 2, y + 440, 32, CREME);
          }
        }
      });
      if (!intro) {
        FD.barre(c, 500, 830, 600, 22, reste / dureeMot(), reste < 10 ? ROUGE : OR);
        T(c, '⏱️ ' + Math.ceil(reste) + ' s', 800, 872, 28, reste < 10 ? ROUGE : CREME, { poids: 700 });
      }
    }

    function ecranPesee(c, fin) {
      torches(c);
      var F = S.final, g = F.gagnant;
      titre(c, fin ? (g === null ? '🤝 Égalité parfaite !' : EQ[g].emoji + ' Les ' + EQ[g].nom + ' gagnent !') : '⚖️ La pesée du trésor', 110, fin ? 84 : 76, fin && g !== null ? EQ[g].coul : OR);
      // balance
      var a = Math.min(1, S.t / 4), diff = F[0].total + F[1].total ? (F[1].total - F[0].total) / Math.max(F[0].total, F[1].total, 1) : 0;
      if (fin) a = 1;
      var ang = Math.max(-0.32, Math.min(0.32, diff * 0.4)) * a + Math.sin(temps * 6) * 0.02 * (1 - a);
      var cx = 800, cy = 330;
      c.fillStyle = '#5a4630'; c.fillRect(cx - 12, cy, 24, 400); c.fillRect(cx - 120, cy + 390, 240, 26);
      c.save(); c.translate(cx, cy); c.rotate(ang);
      c.fillStyle = '#8b6b3a'; c.fillRect(-420, -10, 840, 20);
      c.restore();
      [-1, 1].forEach(function (s, e) {
        var px = cx + s * 400 * Math.cos(ang), py = cy + s * 400 * Math.sin(ang);
        c.strokeStyle = '#c8b08a'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py); c.lineTo(px - 110, py + 150); c.moveTo(px, py); c.lineTo(px + 110, py + 150); c.stroke();
        c.fillStyle = '#8b6b3a'; c.beginPath(); c.ellipse(px, py + 160, 140, 26, 0, 0, 7); c.fill();
        var tot = Math.round(F[e].total * a), h = Math.min(120, 10 + Math.sqrt(tot) * 5);
        c.fillStyle = OR; c.beginPath(); c.moveTo(px - 120, py + 150); c.quadraticCurveTo(px, py + 150 - h * 2, px + 120, py + 150); c.fill();
        T(c, EQ[e].emoji + ' ' + EQ[e].nom, px, py + 230, 40, EQ[e].coul, { poids: 700 });
        T(c, '🪙 ' + tot, px, py + 290, 52, OR, { poids: 700, contour: 8 });
        var detail = F[e].brut + ' pièces' + (F[e].facteur !== 1 ? ' × ' + F[e].facteur.toFixed(2).replace('.', ',') : '') + (F[e].trouve ? ' · 🔓 mot trouvé' : ' · 🔒 mot raté : ÷ 2');
        T(c, detail, px, py + 345, 24, F[e].trouve ? VERT : ROUGE, { max: 560 });
      });
      if (fin) {
        FD.panneau(c, 450, 790, 700, 80, 'rgba(10,6,14,.85)', OR);
        T(c, 'Le mot de passe était : ' + S.mot.mot, 800, 830, 34, OR, { poids: 700 });
        if (Math.random() < 0.08) FD.lancerConfettis(S.confettis, 200 + Math.random() * 1200, 900, 6, g === null ? [OR, '#fff'] : [EQ[g].coul, OR, '#fff']);
        var a2 = animateur();
        T(c, a2 ? '📱 ' + a2.nom + ' peut relancer une partie' : '', 800, 885, 22, 'rgba(255,255,255,.6)');
      }
    }

    function bandeauTexte() {
      var st = etapeCourante();
      if (S.etape === 'tresor' || S.etape === 'tresorIntro') return '💰 La salle du trésor';
      if (S.etape === 'mot' || S.etape === 'motIntro') return '🔐 Le mot de passe';
      if (S.etape === 'pesee' || S.etape === 'fin') return '⚖️ La pesée';
      return st ? 'Étape ' + (S.k + 1) + ' / ' + S.prog.length + ' · ' + etiquetteEtape(st) : '';
    }

    window.FortJeu.etat = function () {
      return { etape: S.etape, k: S.k, prog: S.prog.map(function (s) { return s.id || s.type; }), equipes: S.eq, mot: S.mot && S.mot.mot,
        epreuve: S.E && { id: S.E.def.id, mode: S.E.mode, t: S.E.t, joueurs: S.E.joueurs.map(function (p) { return { nom: p.nom, equipe: p.equipe, robot: p.robot, fini: p.fini, sc: p.sc }; }) },
        res: S.res, final: S.final, membres: Object.keys(membres).map(function (k) { return { nom: membres[k].nom, equipe: membres[k].equipe, robot: membres[k].robot, duels: membres[k].duels }; }),
        tresor: [orBrut(0), orBrut(1)], enigme: S.etape.indexOf('enigme') === 0 && enigme() ? enigme().q : null };
    };
    window.FortJeu.aller = function (etape) { allerA(etape); };

    envoyerTous();

    return {
      arrivee: function (j) {
        fiche(j);
        if (S.etape === 'lobby') { equilibrerRobots(); S.rev++; envoyerTous(); }
        var p = participantDe(j.idTel); if (p && p.humain) p.robot = false;
        delete dernierUI[j.idTel];
        envoyerA(j);
      },
      depart: function (j) {
        var p = participantDe(j.idTel);
        if (p) { p.robot = true; p.g = p.d = p.tient = false; p.dx = p.dy = 0; }
        delete dernierUI[j.idTel];
        if (S.etape === 'lobby') { equilibrerRobots(); S.rev++; envoyerTous(); }
      },
      message: message,
      menu: function (j) {
        if (estAnim(j)) return true;
        api.toast('Seul ' + (animateur() ? animateur().nom : 'l\'animateur') + ' peut arrêter l\'aventure');
        return false;
      },
      touche: function (k) {
        if (k !== 13) return;
        if (S.etape === 'lobby') commencer(false); else passer();
      },
      image: function (ctx, W, H, dt) {
        maj(dt);
        var k = Math.min(W / 1600, H / 900);
        ctx.fillStyle = '#0b0710'; ctx.fillRect(0, 0, W, H);
        ctx.save(); ctx.translate((W - 1600 * k) / 2, (H - 900 * k) / 2); ctx.scale(k, k);
        ctx.beginPath(); ctx.rect(0, 0, 1600, 900); ctx.clip();
        FD.fond(ctx, temps, S.etape === 'jeu' || S.etape === 'decompte');
        var et = S.etape;
        if (et === 'lobby') ecranLobby(ctx);
        else if (et === 'carte') ecranCarte(ctx);
        else if (et === 'presente') ecranPresente(ctx);
        else if (et === 'decompte') ecranDecompte(ctx);
        else if (et === 'jeu') ecranJeu(ctx, false);
        else if (et === 'resultat') ecranResultat(ctx);
        else if (et === 'enigmeDebut') ecranEnigmeDebut(ctx);
        else if (et === 'enigme') ecranEnigme(ctx, false);
        else if (et === 'enigmeRep') ecranEnigme(ctx, true);
        else if (et === 'tresorIntro' || et === 'tresor') ecranTresor(ctx);
        else if (et === 'motIntro' || et === 'mot') ecranMot(ctx);
        else if (et === 'pesee') ecranPesee(ctx, false);
        else if (et === 'fin') ecranPesee(ctx, true);
        if (et !== 'lobby') FD.bandeau(ctx, S.eq, bandeauTexte());
        FD.confettis(ctx, S.confettis, dt);
        ctx.restore();
      },
      fin: function () {
        FS.arreter();
        if (ancienMax < MAX_JOUEURS && api.params().maxJoueurs === MAX_JOUEURS && connectes().length <= ancienMax) api.reglerParam('maxJoueurs', ancienMax);
      }
    };
  }

  return { creer: creer, normaliser: normaliser, etat: function () { return null; }, aller: function () {} };
})();

Console.ajouterJeu({
  id: 'fort',
  nom: 'Le Fort des Brumes',
  emoji: '🏰',
  description: 'Grand jeu d\'aventure en 2 équipes rivales (pensé pour 9, de 2 à 12) : 12 épreuves (herse, tonneaux, oubliettes dans le noir, runes, arbalète, pont suspendu, coffre, boulets, poulie, rats, sablier, paroi), énigmes de la Gargouille, salle du trésor et mot de passe. Des robots tiennent une équipe vide.',
  min: 1,
  max: 12,
  barre: false,
  perso: true,
  fond: 'linear-gradient(135deg,#3b3442,#ffd166)',
  creer: function (api) { return FortJeu.creer(api); }
});
