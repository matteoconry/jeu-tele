/*
 * La Roue du Savoir — quiz de culture générale sur un plateau en roue, 1 à 6 joueurs.
 *
 * Règles :
 *  - Tout le monde part du centre. À son tour, on lance le dé (téléphone) et on choisit sa case d'arrivée
 *    parmi celles qui sont exactement à la bonne distance (on ne revient pas en arrière pendant un déplacement).
 *  - Chaque case a une couleur = une catégorie. On répond en secret sur son téléphone (4 réponses, 30 s).
 *  - Bonne réponse : on rejoue. Mauvaise réponse : la main passe.
 *  - Les 6 « quartiers généraux » au bout des rayons donnent la part de leur couleur si on répond juste.
 *  - Cases 🎲 : on relance le dé. Centre : on choisit la catégorie.
 *  - Avec toutes ses parts, il faut revenir au centre (au compte exact) : l'adversaire choisit la catégorie
 *    de la question finale. Bonne réponse = victoire.
 *
 * Hooks de test : SAVOIR_PARTS (nombre de parts à gagner), SAVOIR_DE (dé truqué), SAVOIR_ETAT (état exposé).
 */
(function (F) {
  'use strict';

  var CATS = [
    { id: 'geo', nom: 'Géographie', emoji: '🌍', coul: '#2f7df6', encre: '#fff' },
    { id: 'divert', nom: 'Divertissement', emoji: '🎬', coul: '#ff4fa3', encre: '#fff' },
    { id: 'histoire', nom: 'Histoire', emoji: '🏛️', coul: '#ffc93c', encre: '#3b2a00' },
    { id: 'arts', nom: 'Arts et littérature', emoji: '🎨', coul: '#9b5de5', encre: '#fff' },
    { id: 'sciences', nom: 'Sciences et nature', emoji: '🔬', coul: '#2ec463', encre: '#fff' },
    { id: 'sports', nom: 'Sports et loisirs', emoji: '⚽', coul: '#ff8a2b', encre: '#fff' }
  ];
  var DUREE = 30;                 // secondes pour répondre
  var LETTRES = ['A', 'B', 'C', 'D'];
  var COUL_REP = ['#e63946', '#3a86ff', '#f4a261', '#2a9d8f'];
  var NB_ANNEAU = 42;             // cases de l'anneau (dont 6 quartiers généraux)

  // ---------- Géométrie du plateau (espace virtuel 1600 × 900) ----------
  var CX = 452, CY = 452;
  var R_CENTRE = 84, R_ANN_IN = 316, R_ANN_OUT = 398, R_ANN = (R_ANN_IN + R_ANN_OUT) / 2;
  var PAS_RAYON = (R_ANN_IN - R_CENTRE) / 5;

  function angleAnneau(i) { return -Math.PI / 2 + i * Math.PI * 2 / NB_ANNEAU; }

  // Nœuds : 0 = centre, 1..42 = anneau, 43..72 = rayons (5 cases × 6).
  function construirePlateau() {
    var N = [];
    function ajouter(o) { o.id = N.length; o.voisins = []; N.push(o); return o; }
    function lier(a, b) { N[a].voisins.push(b); N[b].voisins.push(a); }
    ajouter({ type: 'centre', cat: -1, x: CX, y: CY, ang: 0 });
    var MOTIF = ['c', 'r', 'c', 'c', 'r', 'c']; // entre deux quartiers généraux
    for (var i = 0; i < NB_ANNEAU; i++) {
      var k = Math.floor(i / 7), j = i % 7, a = angleAnneau(i), n;
      if (j === 0) n = { type: 'qg', cat: k };
      else if (MOTIF[j - 1] === 'r') n = { type: 'rejouer', cat: -1 };
      else n = { type: 'case', cat: (k + { 1: 1, 3: 3, 4: 4, 6: 2 }[j]) % 6 };
      n.x = CX + Math.cos(a) * R_ANN; n.y = CY + Math.sin(a) * R_ANN; n.ang = a; n.ia = i;
      ajouter(n);
    }
    for (i = 0; i < NB_ANNEAU; i++) lier(1 + i, 1 + (i + 1) % NB_ANNEAU);
    for (k = 0; k < 6; k++) {
      a = angleAnneau(k * 7);
      for (var s = 0; s < 5; s++) {
        var r = R_CENTRE + (s + 0.5) * PAS_RAYON;
        ajouter({ type: 'case', cat: (k + s + 1) % 6, x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, ang: a, rayon: k, s: s });
        var id = N.length - 1;
        lier(id, s === 0 ? 0 : id - 1);
        if (s === 4) lier(id, 1 + k * 7);
      }
    }
    return N;
  }
  var NOEUDS = construirePlateau();
  function qgDe(cat) { return 1 + cat * 7; }

  // Toutes les cases à exactement d pas (sans repasser par une case déjà traversée pendant ce déplacement).
  function destinations(depart, d) {
    var res = {};
    (function explorer(n, reste, chemin) {
      if (reste === 0) { if (!res[n] || chemin.length < res[n].length) res[n] = chemin.slice(); return; }
      NOEUDS[n].voisins.forEach(function (v) {
        if (chemin.indexOf(v) !== -1 || v === depart) return;
        chemin.push(v); explorer(v, reste - 1, chemin); chemin.pop();
      });
    })(depart, d, []);
    return Object.keys(res).map(function (k) { return { id: +k, chemin: res[k] }; });
  }

  // ---------- Pioche des questions (sans répétition, même d'une partie à l'autre) ----------
  var CLE_VUES = 'jeutele-savoir-vues';
  function piocher(cat) {
    var id = CATS[cat].id, liste = SAVOIR_QUESTIONS[id], vues = {};
    try { vues = JSON.parse(localStorage.getItem(CLE_VUES) || '{}') || {}; } catch (e) { vues = {}; }
    var deja = vues[id] || [];
    var libres = [];
    for (var i = 0; i < liste.length; i++) if (deja.indexOf(i) === -1) libres.push(i);
    if (!libres.length) { deja = []; for (i = 0; i < liste.length; i++) libres.push(i); }
    var n = F.choisir(libres);
    deja.push(n); vues[id] = deja;
    try { localStorage.setItem(CLE_VUES, JSON.stringify(vues)); } catch (e) {}
    return liste[n];
  }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      phase: 'titre', t0: F.t, actif: null, de: null, message: '', choix: null, q: null, but: 6,
      particules: new F.Particules(), gagnant: null, bulles: [], partVol: null
    };
    window.SAVOIR_ETAT = S;
    var cache = null, cacheS = 0;

    L.stats = function (P) { return { texte: '🧩 ' + P.parts.length + ' / ' + S.but + ' parts' }; };

    function nomCase(n) {
      if (n.type === 'centre') return 'Centre';
      if (n.type === 'rejouer') return 'Relance le dé';
      return CATS[n.cat].nom;
    }
    function dire(txt) { S.message = txt; }

    function uiSpectateur(P, texte) {
      L.ui(P, { emoji: '👀', titre: S.actif ? 'Au tour de ' + S.actif.nom : 'La Roue du Savoir', texte: texte || 'Regarde la télé !' });
    }
    function uiAutres(texte) { L.joueurs.forEach(function (P) { if (P !== S.actif) uiSpectateur(P, texte); }); }

    // ---------- Déroulement ----------
    async function partie() {
      L.initialiser({ pos: 0, parts: function () { return []; }, bonnes: 0, questions: 0, devine: null, aff: null });
      L.joueurs.forEach(function (P) { P.aff = { x: CX, y: CY, saut: 0 }; });
      S.phase = 'titre'; S.t0 = F.t; S.gagnant = null; S.q = null; S.choix = null; S.de = null; S.actif = null;
      F.musique('plateau');
      var chef = L.joueurs[0];
      L.uiTous({ emoji: '🧩', titre: 'La Roue du Savoir', texte: chef.nom + ' choisit la durée de la partie…' }, chef);
      var n = window.SAVOIR_PARTS || +(await L.demander(chef, {
        emoji: '🧩', titre: 'La Roue du Savoir', texte: 'Combien de parts faut-il gagner avant la question finale ?',
        boutons: [
          { id: '6', label: '🧩 6 parts · Classique', sous: 'les règles du vrai jeu, environ 1 h' },
          { id: '4', label: '4 parts · Moyenne', sous: 'environ 40 min' },
          { id: '3', label: '3 parts · Rapide', sous: 'environ 25 min' }
        ]
      }, '6', 90)) || 6;
      if (L.arrete) return;
      S.but = Math.max(1, Math.min(6, n));
      S.phase = 'jeu';
      F.musique(null);
      var ordre = F.melanger(L.joueurs);
      L.joueurs = ordre; S.joueurs = ordre;
      dire('Ordre de jeu : ' + ordre.map(function (P) { return P.nom; }).join(', '));
      F.son.banniere();
      await F.attendre(2.2);
      var i = 0;
      while (!S.gagnant && !L.arrete) {
        await tour(L.joueurs[i % L.joueurs.length]);
        i++;
      }
      if (L.arrete) return;
      await fin();
    }

    async function tour(P) {
      S.actif = P;
      while (!S.gagnant && !L.arrete) {
        // 1. Lancer le dé
        dire(P.nom + ' lance le dé…');
        uiAutres();
        await L.demander(P, {
          emoji: '🎲', titre: 'À toi de jouer !', texte: P.parts.length >= S.but ? 'Tu as toutes tes parts : file au centre pour la question finale !' : 'Lance le dé.',
          boutons: [{ id: 'lancer', label: '🎲 Lancer le dé' }], disposition: 'geant', vibrer: 80
        }, 'lancer', 60);
        if (L.arrete) return;
        var d = window.SAVOIR_DE || F.entier(1, 6);
        S.de = { valeur: F.entier(1, 6), roule: true, t: F.t };
        for (var k = 0; k < 9; k++) { S.de.valeur = F.entier(1, 6); F.son.de(); await F.attendre(0.08 + k * 0.012); }
        S.de.valeur = d; S.de.roule = false; S.de.t = F.t;
        F.son.deStop();
        await F.attendre(0.5);

        // 2. Choisir la case d'arrivée
        var dests = trier(P, destinations(P.pos, d));
        var choix = dests[0];
        if (dests.length > 1) {
          S.choix = dests;
          dire(P.nom + ' a fait ' + d + ' : choisis ta case sur le téléphone');
          var id = await L.demander(P, {
            emoji: '🧭', titre: 'Tu as fait ' + d + ' !', texte: 'Où veux-tu aller ? (les lettres sont sur la télé)',
            disposition: dests.length > 3 ? 'grille' : 'colonne',
            boutons: dests.map(function (o, i) {
              var n = NOEUDS[o.id], c = n.cat >= 0 ? CATS[n.cat] : null;
              return {
                id: String(i), label: o.lettre + ' · ' + (n.type === 'rejouer' ? '🎲' : n.type === 'centre' ? '⭐' : c.emoji) + ' ' + nomCase(n),
                sous: sousTitre(P, n), couleur: c ? c.coul : (n.type === 'centre' ? '#ffffff' : '#ced4da'), encre: c ? c.encre : '#1b1b2f'
              };
            })
          }, '0', 60);
          if (L.arrete) return;
          choix = dests[+id] || dests[0];
          S.choix = null;
        }
        dire(P.nom + ' avance de ' + d + ' case' + (d > 1 ? 's' : ''));
        await deplacer(P, choix.chemin);
        S.de = null;
        var n = NOEUDS[P.pos];

        // 3. Effet de la case
        if (n.type === 'rejouer') {
          dire('🎲 Case « relance » : ' + P.nom + ' rejoue !');
          F.son.surprise();
          bulle(n.x, n.y - 40, 'Relance !', '#fff');
          await F.attendre(1.3);
          continue;
        }
        var finale = n.type === 'centre' && P.parts.length >= S.but;
        var cat;
        if (n.type === 'centre') cat = finale ? await choixFinale(P) : await choixCentre(P);
        else cat = n.cat;
        if (L.arrete) return;
        var enJeu = n.type === 'qg' && P.parts.indexOf(cat) === -1 && P.parts.length < S.but;
        var bon = await poser(P, cat, { finale: finale, qg: n.type === 'qg', enJeu: enJeu });
        if (L.arrete) return;
        if (!bon) {
          dire('Raté ! La main passe.');
          await F.attendre(0.6);
          return;
        }
        if (finale) { S.gagnant = P; return; }
        if (enJeu) await gagnerPart(P, cat);
        dire('Bonne réponse : ' + P.nom + ' rejoue !');
      }
    }

    // Les cases intéressantes d'abord (part manquante, centre pour la finale), puis par catégorie.
    function trier(P, dests) {
      function score(o) {
        var n = NOEUDS[o.id];
        if (n.type === 'centre') return P.parts.length >= S.but ? 0 : 3;
        if (n.type === 'qg') return P.parts.indexOf(n.cat) === -1 && P.parts.length < S.but ? 1 : 4;
        if (n.type === 'rejouer') return 2;
        return 5;
      }
      dests.sort(function (a, b) { return score(a) - score(b) || a.id - b.id; });
      dests.forEach(function (o, i) { o.lettre = String.fromCharCode(65 + i); });
      return dests;
    }
    function sousTitre(P, n) {
      if (n.type === 'centre') return P.parts.length >= S.but ? 'QUESTION FINALE !' : 'tu choisis la catégorie';
      if (n.type === 'rejouer') return 'tu relances le dé';
      if (n.type === 'qg') return P.parts.indexOf(n.cat) === -1 && P.parts.length < S.but ? 'Quartier général : part à gagner !' : 'Quartier général (part déjà gagnée)';
      return 'question';
    }

    async function deplacer(P, chemin) {
      for (var i = 0; i < chemin.length && !L.arrete; i++) {
        var a = NOEUDS[P.pos], b = NOEUDS[chemin[i]];
        await F.anim(0.2, function (p) {
          P.aff.x = F.lerp(a.x, b.x, p); P.aff.y = F.lerp(a.y, b.y, p);
          P.aff.saut = Math.sin(p * Math.PI) * 26;
        });
        P.pos = chemin[i];
        F.son.pas(i);
      }
      P.aff.saut = 0;
    }

    async function choixCentre(P) {
      dire(P.nom + ' est au centre : choisis la catégorie !');
      uiAutres(P.nom + ' choisit la catégorie…');
      var id = await L.demander(P, {
        emoji: '⭐', titre: 'Centre du plateau', texte: 'Choisis la catégorie de ta question :',
        disposition: 'grille',
        boutons: CATS.map(function (c, i) { return { id: String(i), label: c.emoji + ' ' + c.nom, couleur: c.coul, encre: c.encre }; })
      }, String(F.entier(0, 5)), 45);
      return +id || 0;
    }

    async function choixFinale(P) {
      var autres = L.joueurs.filter(function (J) { return J !== P; });
      F.son.duel();
      if (!autres.length) {
        dire('QUESTION FINALE ! La roue choisit la catégorie…');
        await F.attendre(1.5);
        return F.entier(0, 5);
      }
      var juge = autres[0];
      dire('QUESTION FINALE ! ' + juge.nom + ' choisit la catégorie de ' + P.nom);
      L.ui(P, { emoji: '😬', titre: 'Question finale !', texte: juge.nom + ' choisit ta catégorie…', fond: '#3a0ca3' });
      autres.slice(1).forEach(function (J) { uiSpectateur(J, juge.nom + ' choisit la catégorie de la question finale…'); });
      var id = await L.demander(juge, {
        emoji: '😈', titre: 'Question finale de ' + P.nom, texte: 'Choisis sa catégorie (la plus dure pour ' + P.nom + ' !) :',
        disposition: 'grille',
        boutons: CATS.map(function (c, i) { return { id: String(i), label: c.emoji + ' ' + c.nom, couleur: c.coul, encre: c.encre }; })
      }, String(F.entier(0, 5)), 45);
      return +id || 0;
    }

    async function poser(P, cat, o) {
      var q = piocher(cat);
      var rep = F.melanger([q[1], q[2], q[3], q[4]]);
      var C = CATS[cat];
      S.q = { cat: cat, texte: q[0], reponses: rep, bonne: rep.indexOf(q[1]), entree: F.t, t0: F.t, ouvert: false, revele: false, finale: o.finale, enJeu: o.enJeu, qg: o.qg, rep: null };
      P.questions++;
      F.son.banniere();
      await F.attendre(1.0);
      S.q.t0 = F.t; S.q.ouvert = true;
      var tic = setInterval(function () {
        var reste = DUREE - (F.t - S.q.t0) * F.V;
        if (S.q && S.q.ouvert && reste < 6 && reste > 0) F.son.tic();
      }, 1000 / F.V);
      var titre = (o.finale ? '🏆 QUESTION FINALE · ' : (o.enJeu ? '🧩 Part en jeu · ' : '')) + C.emoji + ' ' + C.nom;
      var boutons = rep.map(function (r, i) { return { id: String(i), label: LETTRES[i] + '. ' + r, couleur: COUL_REP[i] }; });
      // Les autres peuvent deviner en secret, pour le plaisir.
      L.joueurs.forEach(function (J) {
        J.devine = null;
        if (J === P) return;
        L.demander(J, { titre: 'Devine en secret (pour le plaisir)', texte: q[0], boutons: boutons }, null, DUREE + 5).then(function (id) {
          if (id !== null && id !== undefined && id !== 'x') { J.devine = +id; L.ui(J, { emoji: '🤫', titre: 'Réponse ' + LETTRES[+id], texte: 'On verra si ' + P.nom + ' fait mieux…' }); }
        });
      });
      var id = await L.demander(P, { titre: titre, texte: q[0], boutons: boutons, vibrer: 60 }, null, DUREE + 0.3);
      clearInterval(tic);
      if (L.arrete) return false;
      S.q.ouvert = false; S.q.fin = F.t;
      S.q.rep = id === null || id === undefined ? null : +id;
      L.joueurs.forEach(function (J) { if (J !== P && L.enAttente(J)) L.annuler(J, 'x'); });
      if (S.q.rep !== null) { F.son.pop(); L.ui(P, { emoji: '🤞', titre: 'Réponse ' + LETTRES[S.q.rep], texte: 'Regarde la télé…' }); }
      await F.attendre(0.5);
      F.son.roulement(o.finale ? 1.6 : 0.8);
      await F.attendre(o.finale ? 1.8 : 0.9);
      var bon = S.q.rep === S.q.bonne;
      S.q.revele = true; S.q.reveleT = F.t; S.q.bon = bon;
      if (bon) {
        P.bonnes++;
        F.son.gain();
        S.particules.gerbe(800, 450, 50, { couleurs: [C.coul, '#fff', '#ffd166'], forme: 'confetti' });
        L.ui(P, { emoji: '✅', titre: 'Bonne réponse !', texte: o.finale ? 'Tu as gagné !' : (o.enJeu ? 'Tu gagnes la part ' + C.nom + ' !' : 'Tu rejoues !'), fond: '#1b4332', vibrer: 120 });
      } else {
        F.son.perte();
        L.ui(P, { emoji: S.q.rep === null ? '⌛' : '❌', titre: S.q.rep === null ? 'Trop tard !' : 'Raté !', texte: 'La bonne réponse était : ' + rep[S.q.bonne], fond: '#5c1a1a', vibrer: [60, 60, 60] });
      }
      L.joueurs.forEach(function (J) {
        if (J === P) return;
        var t = J.devine === null ? 'La bonne réponse : ' + rep[S.q.bonne] : (J.devine === S.q.bonne ? 'Tu avais trouvé ! 😎' : 'Tu t\'es trompé·e aussi… C\'était : ' + rep[S.q.bonne]);
        L.ui(J, { emoji: bon ? '👏' : '😅', titre: P.nom + (bon ? ' a trouvé' : ' s\'est trompé·e'), texte: t });
      });
      await F.attendre(o.finale && bon ? 2.5 : 3.6);
      S.q = null;
      return bon;
    }

    async function gagnerPart(P, cat) {
      var C = CATS[cat];
      dire('🧩 ' + P.nom + ' gagne la part ' + C.nom + ' !');
      var n = NOEUDS[P.pos];
      var cible = cibleRoue(P);
      S.partVol = { cat: cat, x: n.x, y: n.y, p: 0 };
      F.son.etoile();
      await F.anim(0.9, function (p) {
        var e = F.ease.inOut(p);
        S.partVol.x = F.lerp(n.x, cible.x, e); S.partVol.y = F.lerp(n.y, cible.y, e) - Math.sin(p * Math.PI) * 160; S.partVol.p = p;
      });
      S.partVol = null;
      P.parts.push(cat);
      S.particules.gerbe(cible.x, cible.y, 30, { couleurs: [C.coul, '#fff'], forme: 'etoile', vmin: 80, vmax: 260 });
      F.son.gain();
      L.ui(P, P.ui);
      await F.attendre(0.8);
      if (P.parts.length >= S.but) {
        dire('⭐ ' + P.nom + ' a toutes ses parts : direction le centre !');
        F.son.fanfare();
        await F.attendre(1.6);
      }
    }

    async function fin() {
      S.phase = 'fin'; S.t0 = F.t;
      F.musique('final');
      F.son.cymbale(); F.son.fanfare();
      var G = S.gagnant;
      L.joueurs.forEach(function (P) { P.score = P.parts.length * 100 + P.bonnes; });
      var cl = F.classer(L.joueurs, 'score');
      var choix = await Promise.race(L.joueurs.map(function (P) {
        return L.demander(P, {
          emoji: P === G ? '🏆' : '🎉', titre: P === G ? 'Victoire !' : G.nom + ' gagne !',
          texte: P.parts.length + ' part(s) · ' + P.bonnes + ' bonne(s) réponse(s) sur ' + P.questions,
          boutons: [{ id: 'rejouer', label: '🔁 Rejouer' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
        }, 'attendre', 3600);
      }));
      L.annulerTout('x');
      if (L.arrete) return;
      F.musique(null);
      if (choix === 'rejouer') partie().catch(erreur); else api.quitter();
      return cl;
    }

    function bulle(x, y, txt, coul) { S.bulles.push({ x: x, y: y, txt: txt, coul: coul, t: F.t }); }

    // ---------- Dessin ----------
    function fond(c) {
      var g = c.createRadialGradient(450, 450, 100, 700, 450, 1100);
      g.addColorStop(0, '#1d2b64'); g.addColorStop(1, '#0b1026');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      c.fillStyle = 'rgba(255,255,255,.035)';
      for (var i = 0; i < 18; i++) {
        var x = (i * 373 + F.t * 8) % 1700 - 50, y = (i * 211) % 900;
        c.beginPath(); c.arc(x, y, 30 + (i % 5) * 18, 0, 7); c.fill();
      }
    }

    function secteur(c, r1, r2, a1, a2) {
      c.beginPath(); c.arc(CX, CY, r2, a1, a2); c.arc(CX, CY, r1, a2, a1, true); c.closePath();
    }

    function dessinerPlateauFixe(c) {
      // socle
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(CX + 8, CY + 12, R_ANN_OUT + 30, 0, 7); c.fill();
      var g = c.createRadialGradient(CX, CY, 60, CX, CY, R_ANN_OUT + 30);
      g.addColorStop(0, '#2b3a7a'); g.addColorStop(1, '#141c45');
      c.fillStyle = g; c.beginPath(); c.arc(CX, CY, R_ANN_OUT + 26, 0, 7); c.fill();
      c.lineWidth = 6; c.strokeStyle = '#e9c46a'; c.stroke();
      c.lineWidth = 2; c.strokeStyle = 'rgba(233,196,106,.5)'; c.beginPath(); c.arc(CX, CY, R_ANN_OUT + 16, 0, 7); c.stroke();
      // anneau
      var demi = Math.PI / NB_ANNEAU;
      for (var i = 0; i < NB_ANNEAU; i++) {
        var n = NOEUDS[1 + i];
        if (n.type === 'qg') continue;
        secteur(c, R_ANN_IN, R_ANN_OUT, n.ang - demi + 0.004, n.ang + demi - 0.004);
        c.fillStyle = n.type === 'rejouer' ? '#eef1f7' : CATS[n.cat].coul; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = '#0e1535'; c.stroke();
        if (n.type === 'rejouer') F.texte(c, '🎲', n.x, n.y + 2, 26, '#000', { contour: false });
        else {
          c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(n.x, n.y, 11, 0, 7); c.fill();
        }
      }
      // rayons
      for (var k = 0; k < 6; k++) {
        for (var s = 0; s < 5; s++) {
          n = NOEUDS[43 + k * 5 + s];
          c.save(); c.translate(n.x, n.y); c.rotate(n.ang);
          c.fillStyle = CATS[n.cat].coul; F.rr(c, -PAS_RAYON / 2 + 2, -27, PAS_RAYON - 4, 54, 6); c.fill();
          c.lineWidth = 2.5; c.strokeStyle = '#0e1535'; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
          c.restore();
        }
      }
      // quartiers généraux
      for (k = 0; k < 6; k++) {
        n = NOEUDS[qgDe(k)];
        var C = CATS[k];
        secteur(c, R_ANN_IN - 16, R_ANN_OUT + 14, n.ang - demi * 1.5, n.ang + demi * 1.5);
        c.fillStyle = F.assombrir(C.coul, 0.25); c.fill();
        c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke();
        c.fillStyle = C.coul; c.beginPath(); c.arc(n.x, n.y, 36, 0, 7); c.fill();
        c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
        F.texte(c, C.emoji, n.x, n.y + 2, 38, '#000', { contour: false });
      }
      // centre
      for (k = 0; k < 6; k++) {
        var a = angleAnneau(k * 7) + Math.PI / 6 * 1;
        c.beginPath(); c.moveTo(CX, CY); c.arc(CX, CY, R_CENTRE, a, a + Math.PI / 3); c.closePath();
        c.fillStyle = CATS[(k + 1) % 6].coul; c.fill();
        c.lineWidth = 3; c.strokeStyle = '#0e1535'; c.stroke();
      }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(CX, CY, R_CENTRE * 0.56, 0, 7); c.fill();
      c.lineWidth = 4; c.strokeStyle = '#e9c46a'; c.stroke();
      F.texte(c, '⭐', CX, CY + 3, 46, '#000', { contour: false });
    }

    function dessinerPlateau(c, s) {
      var marge = 450;
      if (!cache || Math.abs(cacheS - s) > 0.01) {
        cacheS = s;
        cache = document.createElement('canvas');
        cache.width = Math.ceil(900 * s * 1.0); cache.height = Math.ceil(900 * s);
        var cc = cache.getContext('2d');
        cc.scale(s, s); cc.translate(marge - CX, marge - CY);
        dessinerPlateauFixe(cc);
      }
      c.drawImage(cache, CX - marge, CY - marge, 900, 900);
    }

    // Roue d'un joueur : un disque à sa couleur avec 6 emplacements de parts.
    function roue(c, x, y, r, P, opts) {
      opts = opts || {};
      c.save();
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + r * 0.1, y + r * 0.9, r * 0.95, r * 0.35, 0, 0, 7); c.fill();
      c.fillStyle = '#f4f1ea'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      for (var k = 0; k < 6; k++) {
        var a = -Math.PI / 2 + k * Math.PI / 3 - Math.PI / 6;
        var a2 = a + Math.PI / 3;
        if (P.parts.indexOf(k) !== -1) {
          c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * 0.84, a + 0.05, a2 - 0.05); c.closePath();
          c.fillStyle = CATS[k].coul; c.fill();
        } else if (opts.vides) {
          c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * 0.84, a + 0.05, a2 - 0.05); c.closePath();
          c.fillStyle = 'rgba(0,0,0,.08)'; c.fill();
        }
      }
      c.lineWidth = Math.max(3, r * 0.2); c.strokeStyle = P.couleur; c.beginPath(); c.arc(x, y, r * 0.95, 0, 7); c.stroke();
      c.lineWidth = Math.max(1.5, r * 0.06); c.strokeStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(x, y, r * 1.05, 0, 7); c.stroke();
      c.restore();
    }

    function cibleRoue(P) {
      var i = L.joueurs.indexOf(P);
      return { x: 1004, y: 168 + i * 92 + 42 };
    }

    function dessinerPions(c) {
      // Regroupe les joueurs immobiles sur la même case pour qu'ils ne se cachent pas.
      var groupes = {};
      L.joueurs.forEach(function (P) {
        var cle = P.aff.saut ? 'm' + P.num : 'p' + P.pos;
        (groupes[cle] = groupes[cle] || []).push(P);
      });
      Object.keys(groupes).forEach(function (cle) {
        var g = groupes[cle];
        g.forEach(function (P, i) {
          var off = g.length > 1 ? { x: Math.cos(i / g.length * 6.28 - 2.4) * 18, y: Math.sin(i / g.length * 6.28 - 2.4) * 14 } : { x: 0, y: 0 };
          var actif = P === S.actif && S.phase === 'jeu';
          var r = actif ? 24 : 20;
          var y = P.aff.y + off.y - P.aff.saut;
          if (actif && !P.aff.saut) {
            c.strokeStyle = 'rgba(255,255,255,' + (0.5 + Math.sin(F.t * 6) * 0.3) + ')'; c.lineWidth = 4;
            c.beginPath(); c.arc(P.aff.x + off.x, y, r + 8 + Math.sin(F.t * 6) * 2, 0, 7); c.stroke();
          }
          roue(c, P.aff.x + off.x, y, r, P);
        });
      });
    }

    function dessinerChoix(c) {
      if (!S.choix) return;
      S.choix.forEach(function (o) {
        var n = NOEUDS[o.id], pulse = 1 + Math.sin(F.t * 7) * 0.12;
        c.strokeStyle = '#fff'; c.lineWidth = 5;
        c.beginPath(); c.arc(n.x, n.y, 30 * pulse, 0, 7); c.stroke();
        var bx = n.x + Math.cos(n.ang || -Math.PI / 2) * 0, by = n.y - 46;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 21, 0, 7); c.fill();
        c.lineWidth = 3; c.strokeStyle = '#0e1535'; c.stroke();
        F.texte(c, o.lettre, bx, by + 1, 28, '#0e1535', { contour: false });
      });
    }

    function dessinerPanneau(c) {
      var x0 = 930, w = 640;
      F.texte(c, 'La Roue du Savoir', x0 + w / 2, 62, 58, '#ffd166', { contour: '#0b1026', epaisseur: 12 });
      F.texte(c, S.but === 6 ? 'Gagne les 6 parts puis réponds à la question finale au centre' : 'Gagne ' + S.but + ' parts puis réponds à la question finale au centre', x0 + w / 2, 122, 22, 'rgba(255,255,255,.75)', { contour: false });
      L.joueurs.forEach(function (P, i) {
        var y = 168 + i * 92, actif = P === S.actif && S.phase === 'jeu';
        c.fillStyle = actif ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.28)';
        F.rr(c, x0, y, w, 84, 20); c.fill();
        if (actif) { c.lineWidth = 4; c.strokeStyle = P.couleur; F.rr(c, x0, y, w, 84, 20); c.stroke(); }
        roue(c, x0 + 74, y + 42, 32, P, { vides: true });
        F.texte(c, P.nom, x0 + 128, y + 30, 32, '#fff', { align: 'left', contour: false });
        F.texte(c, P.parts.length + ' / ' + S.but + ' parts' + (P.parts.length >= S.but ? ' · au centre !' : ''), x0 + 128, y + 62, 22, P.parts.length >= S.but ? '#ffd166' : 'rgba(255,255,255,.7)', { align: 'left', contour: false, poids: 600 });
        if (actif) F.texte(c, '◀ à toi', x0 + w - 70, y + 42, 26, '#ffd166', { contour: false });
      });
      // zone du dé + message
      var yb = 168 + Math.max(2, L.joueurs.length) * 92 + 16;
      var hb = 860 - yb;
      c.fillStyle = 'rgba(0,0,0,.3)'; F.rr(c, x0, yb, w, hb, 24); c.fill();
      if (S.de) {
        var rot = S.de.roule ? Math.sin(F.t * 40) * 0.4 : Math.max(0, 1 - (F.t - S.de.t) * F.V * 3) * 0.3;
        F.de(c, x0 + 90, yb + hb / 2, Math.min(110, hb - 30), S.de.valeur, rot, S.actif ? S.actif.couleur : '#ffd166');
      }
      F.texteMultiligne(c, S.message || '', x0 + (S.de ? 170 : 30), yb + hb / 2, w - (S.de ? 200 : 60), 30, '#fff', { centrerV: true, align: 'left' });
    }

    function dessinerQuestion(c) {
      var q = S.q, C = CATS[q.cat];
      var e = F.ease.back(Math.min(1, (F.t - q.entree) * F.V / 0.45));
      c.fillStyle = 'rgba(5,8,25,' + (0.72 * Math.min(1, (F.t - q.entree) * F.V / 0.3)) + ')'; c.fillRect(0, 0, 1600, 900);
      c.save(); c.translate(800, 450); c.scale(e, e); c.translate(-800, -450);
      // carte
      c.fillStyle = 'rgba(0,0,0,.35)'; F.rr(c, 108, 48, 1400, 820, 40); c.fill();
      c.fillStyle = '#fbfaf6'; F.rr(c, 100, 40, 1400, 820, 40); c.fill();
      c.save(); F.rr(c, 100, 40, 1400, 110, 40); c.clip(); c.fillStyle = C.coul; c.fillRect(100, 40, 1400, 110); c.restore();
      c.fillStyle = C.coul; c.fillRect(100, 110, 1400, 40);
      var titre = C.emoji + '  ' + C.nom;
      F.texte(c, titre, 150, 96, 46, C.encre, { align: 'left', contour: false });
      var tag = q.finale ? '🏆 QUESTION FINALE' : (q.enJeu ? '🧩 Part en jeu !' : (q.qg ? 'Quartier général' : ''));
      if (tag) {
        c.font = '700 32px ' + F.POLICE; var lt = c.measureText(tag).width + 46;
        c.fillStyle = 'rgba(0,0,0,.25)'; F.rr(c, 1450 - lt, 68, lt, 56, 28); c.fill();
        F.texte(c, tag, 1450 - lt / 2, 97, 32, '#fff', { contour: false });
      }
      if (S.actif) {
        roue(c, 170, 218, 30, S.actif);
        F.texte(c, 'Question pour ' + S.actif.nom, 220, 218, 30, '#555', { align: 'left', contour: false, poids: 600 });
      }
      F.texteMultiligne(c, q.texte, 800, 330, 1240, 50, '#1b1b2f', { centrerV: true });
      // minuteur
      var reste = q.ouvert ? Math.max(0, DUREE - (F.t - q.t0) * F.V) : (q.fin ? Math.max(0, DUREE - (q.fin - q.t0) * F.V) : DUREE);
      c.fillStyle = '#e4e2dc'; F.rr(c, 160, 430, 1280, 18, 9); c.fill();
      c.fillStyle = reste < 6 ? '#ff4d6d' : C.coul; F.rr(c, 160, 430, 1280 * reste / DUREE, 18, 9); c.fill();
      if (q.ouvert) F.texte(c, String(Math.ceil(reste)), 1470, 439, 30, '#1b1b2f', { contour: false });
      // réponses
      for (var i = 0; i < 4; i++) {
        var x = 160 + (i % 2) * 650, y = 476 + Math.floor(i / 2) * 170, w = 630, h = 150;
        var p = Math.min(1, Math.max(0, ((F.t - q.entree) * F.V - 0.35 - i * 0.1) / 0.35));
        if (p <= 0) continue;
        var bonne = q.revele && i === q.bonne, eteinte = q.revele && i !== q.bonne && i !== q.rep;
        var fausse = q.revele && i === q.rep && !q.bon;
        c.save();
        c.globalAlpha = (eteinte ? 0.3 : 1) * p;
        c.translate(x + w / 2, y + h / 2); c.scale(F.ease.back(p) * (bonne ? 1 + Math.sin(F.t * 8) * 0.02 : 1), F.ease.back(p));
        if (bonne) { c.shadowColor = '#2ec463'; c.shadowBlur = 40; }
        c.fillStyle = fausse ? '#6c1d2a' : COUL_REP[i]; F.rr(c, -w / 2, -h / 2, w, h, 24); c.fill();
        c.shadowBlur = 0;
        if (bonne) { c.lineWidth = 8; c.strokeStyle = '#2ec463'; F.rr(c, -w / 2, -h / 2, w, h, 24); c.stroke(); }
        c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(-w / 2 + 64, 0, 40, 0, 7); c.fill();
        F.texte(c, LETTRES[i], -w / 2 + 64, 2, 48, '#fff', { contour: false });
        F.texteMultiligne(c, q.reponses[i], -w / 2 + 125, 0, w - 160, 38, '#fff', { centrerV: true, align: 'left' });
        if (bonne) F.texte(c, '✔', w / 2 - 44, 0, 58, '#fff');
        if (fausse) F.texte(c, '✖', w / 2 - 44, 0, 58, '#fff');
        c.restore();
        if (q.revele) {
          var qui = [];
          if (S.actif && q.rep === i) qui.push(S.actif);
          L.joueurs.forEach(function (J) { if (J !== S.actif && J.devine === i) qui.push(J); });
          qui.forEach(function (J, k) {
            roue(c, x + w - 40 - k * 56, y + 2, J === S.actif ? 24 : 18, J);
          });
        }
      }
      // verdict
      if (q.revele) {
        var a = Math.min(1, (F.t - q.reveleT) * F.V / 0.35);
        c.save(); c.translate(800, 820); c.scale(F.ease.back(a), F.ease.back(a));
        var txt = q.bon ? (q.finale ? '🏆 VICTOIRE !' : (q.enJeu ? '🧩 Bonne réponse : la part est gagnée !' : '✅ Bonne réponse : ' + S.actif.nom + ' rejoue !'))
          : (q.rep === null ? '⌛ Temps écoulé ! La main passe.' : '❌ Raté ! La main passe.');
        F.texte(c, txt, 0, 0, 40, q.bon ? '#1b7a3a' : '#c1121f', { contour: false });
        c.restore();
      } else if (q.ouvert) {
        F.texte(c, S.actif ? S.actif.nom + ' répond sur son téléphone…' : '', 800, 820, 30, '#777', { contour: false, poids: 600 });
      }
      c.restore();
    }

    function dessinerTitre(c) {
      var t = F.t - S.t0;
      c.fillStyle = 'rgba(5,8,25,.55)'; c.fillRect(0, 0, 1600, 900);
      F.texte(c, 'La Roue du Savoir', 800, 250 + Math.sin(t * 2) * 8, 130, '#ffd166', { contour: '#0b1026', epaisseur: 20 });
      F.texte(c, '6 catégories · 6 parts à gagner · une question finale au centre', 800, 360, 36, '#fff', { contour: false });
      CATS.forEach(function (C, i) {
        var x = 800 - 5 * 120 + i * 240, y = 470 + Math.sin(t * 3 + i) * 8;
        c.fillStyle = C.coul; F.rr(c, x - 105, y - 40, 210, 80, 24); c.fill();
        F.texte(c, C.emoji, x - 70, y + 2, 34, '#000', { contour: false });
        F.texteMultiligne(c, C.nom, x + 22, y, 130, 22, C.encre, { centrerV: true });
      });
      var n = L.joueurs.length;
      L.joueurs.forEach(function (P, k) {
        var x = 800 - (n - 1) * 110 + k * 220;
        roue(c, x, 640 - Math.abs(Math.sin(t * 3 + k)) * 16, 40, P, { vides: true });
        F.texte(c, P.nom, x, 712, 32, '#fff');
      });
      if (L.joueurs[0]) F.texte(c, L.joueurs[0].nom + ' choisit la durée de la partie sur son téléphone…', 800, 800, 32, '#ffd166', { contour: false });
    }

    function dessinerFin(c) {
      var G = S.gagnant, t = (F.t - S.t0) * F.V;
      c.fillStyle = 'rgba(5,8,25,.7)'; c.fillRect(0, 0, 1600, 900);
      var e = F.ease.back(Math.min(1, t / 0.7));
      F.texte(c, G.nom + ' gagne !', 800, 140, 110 * e, '#ffd166', { contour: G.couleur, epaisseur: 16 });
      c.save(); c.translate(800, 430); c.rotate(Math.sin(F.t * 1.5) * 0.08); c.scale(e, e);
      roue(c, 0, 0, 170, G, { vides: true });
      c.restore();
      var autres = L.joueurs.filter(function (P) { return P !== G; });
      autres.forEach(function (P, i) {
        var x = 800 - (autres.length - 1) * 150 + i * 300;
        roue(c, x, 720, 36, P, { vides: true });
        F.texte(c, P.nom + ' · ' + P.parts.length + ' part' + (P.parts.length > 1 ? 's' : ''), x, 790, 28, '#fff', { contour: false });
      });
      F.texte(c, 'Rejouer ou revenir au menu depuis le téléphone', 800, 860, 26, 'rgba(255,255,255,.7)', { contour: false });
      if (Math.random() < 0.5) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir(CATS).coul, forme: 'confetti' });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt);
      L.verifier(dt);
      S.particules.maj(dt);
      var s = F.virtuel(c, W, H, '#0b1026');
      fond(c);
      dessinerPlateau(c, s);
      if (S.phase !== 'titre') {
        dessinerChoix(c);
        dessinerPions(c);
        dessinerPanneau(c);
      }
      if (S.partVol) {
        var C = CATS[S.partVol.cat], r = 34 - S.partVol.p * 14;
        c.save(); c.translate(S.partVol.x, S.partVol.y); c.rotate(S.partVol.p * 6);
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -Math.PI * 2 / 3, -Math.PI / 3); c.closePath();
        c.fillStyle = C.coul; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke();
        c.restore();
      }
      S.bulles = S.bulles.filter(function (b) { return (F.t - b.t) * F.V < 1.4; });
      S.bulles.forEach(function (b) {
        var p = (F.t - b.t) * F.V / 1.4;
        c.globalAlpha = 1 - p;
        F.texte(c, b.txt, b.x, b.y - p * 50, 34, b.coul);
        c.globalAlpha = 1;
      });
      if (S.phase === 'titre') dessinerTitre(c);
      if (S.q) dessinerQuestion(c);
      if (S.phase === 'fin' && S.gagnant) dessinerFin(c);
      S.particules.dessiner(c);
      c.restore();
    }

    function erreur(e) { console.error('Roue du Savoir :', e); }
    partie().catch(erreur);

    return {
      image: image,
      message: function (j, m) { L.recevoir(j, m); },
      arrivee: function (j) { L.arrivee(j); },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'savoir', vignette: 'assets/vignettes/savoir.jpg', nom: 'La Roue du Savoir', emoji: '🧩',
    description: 'Quiz-plateau : lance le dé, réponds aux questions des 6 couleurs, gagne les 6 parts et reviens au centre pour la question finale !',
    min: 1, max: 6, perso: true, barre: false, creer: creer
  });
})(Fiesta);
