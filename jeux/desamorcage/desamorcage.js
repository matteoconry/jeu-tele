/*
 * Désamorçage — jeu en équipe, 2 à 4 joueurs.
 * Une bombe s'affiche sur la télé avec un compte à rebours et plusieurs modules.
 *  - Le démineur agit sur la bombe depuis son téléphone (couper un fil, basculer des interrupteurs…)
 *    mais n'a pas le manuel. Lui seul voit l'étiquette cachée sous la bombe (numéro de série, piles).
 *  - Le ou les experts ont le manuel secret sur leur téléphone et ne touchent pas la bombe.
 * Il faut se parler : l'expert pose des questions, le démineur décrit ce qu'il voit.
 * 3 erreurs ou la fin du temps, et c'est BOUM. À chaque nouvelle bombe, le rôle de démineur tourne.
 * Hooks de test : DESAMORCAGE_TEMPS (secondes), DESAMORCAGE_MODULES (ex. ['fils','code']),
 *   DESAMORCAGE_TEST = {} (le jeu y range son état dans .S).
 */
(function (F) {
  'use strict';
  var NUIT = '#14161c', CREME = '#f4f1ea', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff5d5d';
  var FOND_TEL = 'linear-gradient(180deg,#2a2f3a,#121418)';
  var FOND_EXPERT = 'linear-gradient(180deg,#3b2f1e,#17120b)';

  var NIVEAUX = {
    facile: { nom: 'Facile', modules: ['fils', 'interrupteurs', 'code'], temps: 300 },
    normal: { nom: 'Normal', modules: ['fils', 'interrupteurs', 'code', 'cadran'], temps: 300 },
    difficile: { nom: 'Difficile', modules: ['fils', 'interrupteurs', 'code', 'cadran', '?', '?'], temps: 330 }
  };
  var NOMS = { fils: 'Fils', interrupteurs: 'Interrupteurs', code: 'Code', cadran: 'Cadran' };
  var ICONES = { fils: '✂️', interrupteurs: '🎚️', code: '🔢', cadran: '🎛️' };
  var MAX_ERREURS = 3, PENALITE = 15;

  // ---------- Couleurs et formes ----------
  var FIL = { rouge: '#e63946', bleu: '#2f6fdb', jaune: '#ffd23f', blanc: '#f1f1f1', noir: '#1b1b1b', vert: '#2bb673' };
  var LAMPE = { vert: '#2bdc6f', rouge: '#ff3b3b', jaune: '#ffd23f', bleu: '#3b8bff', eteint: null };
  var FORMES = ['cercle', 'triangle', 'carre', 'etoile', 'coeur', 'losange'];
  var NOMS_FORMES = { cercle: 'Cercle', triangle: 'Triangle', carre: 'Carré', etoile: 'Étoile', coeur: 'Cœur', losange: 'Losange' };
  var COULEURS_CADRAN = ['rouge', 'bleu', 'vert', 'jaune'];
  var TEINTE_CADRAN = { rouge: '#ff4b4b', bleu: '#4b8dff', vert: '#3fd67a', jaune: '#ffd23f' };
  // Position de la molette selon la forme (ligne) et sa couleur (colonne).
  var TABLE_CADRAN = {
    cercle: [3, 7, 1, 5], triangle: [6, 2, 8, 4], carre: [1, 5, 3, 7],
    etoile: [8, 4, 6, 2], coeur: [4, 8, 2, 6], losange: [5, 1, 7, 3]
  };

  // ---------- Règles (le manuel les décrit en toutes lettres) ----------
  function voyelle(serie) { return /[AEIOUY]/.test(serie); }
  function dernierChiffre(serie) { return +serie.charAt(serie.length - 1); }
  function compte(liste, v) { return liste.filter(function (x) { return x === v; }).length; }

  function solFils(c, B) {
    var n = c.length, v;
    if (n === 3) {
      if (c[0] === c[2]) return 1;
      if ((v = c.indexOf('vert')) >= 0) return v;
      return 0;
    }
    if (n === 4) {
      if (compte(c, 'noir') === 2) return 2;
      if (voyelle(B.serie) && c.indexOf('jaune') >= 0) return c.indexOf('jaune');
      if (compte(c, 'blanc') === 0) return 3;
      return c.lastIndexOf('blanc');
    }
    if (n === 5) {
      if (B.piles >= 2 && c[0] === 'rouge') return 0;
      if (compte(c, 'bleu') >= 1 && compte(c, 'bleu') === compte(c, 'rouge')) return 3;
      if (compte(c, 'vert') === 1) { v = c.indexOf('vert'); return v === 4 ? 0 : v + 1; }
      return 1;
    }
    if (compte(c, 'jaune') === 0 && dernierChiffre(B.serie) % 2 === 1) return 4;
    for (var i = 0; i < 6; i++) if (compte(c, c[i]) >= 3) return i;
    if (c[5] === 'noir' || c[5] === 'blanc') return 5;
    return 2;
  }

  function solInterrupteurs(lampes, B) {
    var sol = [];
    lampes.forEach(function (l, i) {
      var haut;
      if (l === 'vert') haut = true;
      else if (l === 'rouge') haut = false;
      else if (l === 'jaune') haut = B.piles % 2 === 0;
      else if (l === 'bleu') haut = i === 0 ? true : sol[i - 1];
      else haut = i % 2 === 0; // éteint : 1er, 3e, 5e en haut
      sol.push(haut);
    });
    return sol;
  }

  function solCode(ch, rouge, B) {
    var code = [Math.max.apply(null, ch), B.piles % 10, (ch[0] + ch[1] + ch[2]) % 10, dernierChiffre(B.serie)];
    if (rouge) code.reverse();
    return code.join('');
  }

  function solCadran(forme, couleur, B) {
    var p = TABLE_CADRAN[forme][COULEURS_CADRAN.indexOf(couleur)];
    if (B.piles >= 3) p = p % 8 + 1;
    return p;
  }

  // ---------- Fabrication d'une bombe ----------
  function nouvelleSerie() {
    var lettres = 'ABCDEFGHJKLMNPQRSTUVXZ', tout = lettres + '0123456789', s = '';
    s += lettres.charAt(F.entier(0, lettres.length - 1));
    for (var i = 0; i < 4; i++) s += tout.charAt(F.entier(0, tout.length - 1));
    return s + F.entier(0, 9);
  }

  function fabriquer(type, B) {
    var m = { type: type, resolu: false, errT: -9 };
    if (type === 'fils') {
      var n = F.entier(3, 6), noms = Object.keys(FIL);
      m.fils = []; m.coupes = [];
      for (var i = 0; i < n; i++) { m.fils.push(F.choisir(noms)); m.coupes.push(false); }
      m.sol = solFils(m.fils, B);
    } else if (type === 'interrupteurs') {
      var l = Object.keys(LAMPE);
      m.lampes = []; for (i = 0; i < 5; i++) m.lampes.push(F.choisir(l));
      m.sol = solInterrupteurs(m.lampes, B);
      do { m.pos = m.sol.map(function () { return Math.random() < 0.5; }); }
      while (m.pos.filter(function (p, k) { return p !== m.sol[k]; }).length < 2);
    } else if (type === 'code') {
      m.chiffres = [F.entier(0, 9), F.entier(0, 9), F.entier(0, 9)];
      m.rouge = Math.random() < 0.4;
      m.sol = solCode(m.chiffres, m.rouge, B);
      m.saisie = '';
    } else if (type === 'cadran') {
      m.forme = F.choisir(FORMES); m.couleur = F.choisir(COULEURS_CADRAN);
      m.sol = solCadran(m.forme, m.couleur, B);
      do { m.pos = F.entier(1, 8); } while (m.pos === m.sol);
      m.angle = m.pos;
    }
    return m;
  }

  function nouvelleBombe(niveau) {
    var N = NIVEAUX[niveau];
    var B = { serie: nouvelleSerie(), piles: F.entier(0, 4), niveau: niveau, temps: window.DESAMORCAGE_TEMPS || N.temps };
    var types = (window.DESAMORCAGE_MODULES || N.modules).map(function (t) { return t === '?' ? F.choisir(Object.keys(NOMS)) : t; });
    B.modules = F.melanger(types.slice()).map(function (t) { return fabriquer(t, B); });
    return B;
  }

  // ---------- Le manuel (téléphone des experts) ----------
  var MANUEL = { sections: [
    { id: 'base', onglet: '📋 Base', titre: 'Avant de commencer', blocs: [
      { p: 'Tu as le manuel, pas la bombe. Le **démineur** agit, toi tu le guides. Ne lui montre pas ton écran !' },
      { p: 'Chaque module porte un **numéro** sur la télé. Réglez-les dans l\'ordre que vous voulez.' },
      { p: 'Sous la bombe, une **étiquette** que seul le démineur voit sur son téléphone :' },
      { liste: ['le **numéro de série** (6 caractères, le dernier est toujours un chiffre) ;', 'le **nombre de piles** (de 0 à 4).'] },
      { p: '**Voyelles** pour ce manuel : A, E, I, O, U et Y.' },
      { note: 'Chaque erreur enlève ' + PENALITE + ' secondes. À la ' + MAX_ERREURS + 'e erreur, la bombe explose.' }
    ] },
    { id: 'fils', onglet: '✂️ Fils', titre: 'Module Fils', blocs: [
      { p: 'De 3 à 6 fils, numérotés **de haut en bas**. Il faut en couper **un seul**. Les fils déjà coupés comptent toujours.' },
      { p: 'Compte les fils, puis applique la **première** règle vraie.' },
      { p: '**3 fils**' },
      { liste: ['Le premier et le dernier fil ont la même couleur → coupe le **2e**.', 'Il y a un fil vert → coupe le **fil vert**.', 'Sinon → coupe le **1er**.'], numerotee: true },
      { p: '**4 fils**' },
      { liste: ['Exactement deux fils noirs → coupe le **3e**.', 'Le numéro de série contient une voyelle et il y a un fil jaune → coupe le **premier fil jaune**.', 'Aucun fil blanc → coupe le **4e**.', 'Sinon → coupe le **dernier fil blanc**.'], numerotee: true },
      { p: '**5 fils**' },
      { liste: ['Au moins 2 piles et le 1er fil est rouge → coupe le **1er**.', 'Autant de fils bleus que de fils rouges (au moins un de chaque) → coupe le **4e**.', 'Un seul fil vert → coupe le fil **juste en dessous du vert** (si le vert est le dernier : le 1er).', 'Sinon → coupe le **2e**.'], numerotee: true },
      { p: '**6 fils**' },
      { liste: ['Aucun fil jaune et le dernier chiffre du numéro de série est impair → coupe le **5e**.', 'Une couleur revient 3 fois ou plus → coupe le **plus haut fil de cette couleur**.', 'Le 6e fil est noir ou blanc → coupe le **6e**.', 'Sinon → coupe le **3e**.'], numerotee: true }
    ] },
    { id: 'interrupteurs', onglet: '🎚️ Interrupteurs', titre: 'Module Interrupteurs', blocs: [
      { p: 'Cinq interrupteurs, numérotés **de gauche à droite**, chacun avec une lampe au-dessus. Mets-les tous dans la bonne position, puis **valide**.' },
      { table: { entetes: ['Lampe', 'Position'], lignes: [
        ['Verte', 'En **haut**'],
        ['Rouge', 'En **bas**'],
        ['Jaune', 'En **haut** si le nombre de piles est pair (0 compte comme pair), sinon en **bas**'],
        ['Bleue', 'Comme l\'interrupteur **juste à gauche** (le 1er : en haut)'],
        ['Éteinte', 'En **haut** pour le 1er, le 3e et le 5e, en **bas** pour le 2e et le 4e']
      ] } },
      { note: 'Une validation fausse compte comme une erreur.' }
    ] },
    { id: 'code', onglet: '🔢 Code', titre: 'Module Code', blocs: [
      { p: 'Un écran affiche **3 chiffres**. Le démineur doit taper un code de **4 chiffres** puis valider.' },
      { liste: ['1er chiffre : le **plus grand** des 3 chiffres affichés.', '2e chiffre : le **nombre de piles**.', '3e chiffre : le **dernier chiffre de la somme** des 3 chiffres affichés (ex. 9 + 8 + 5 = 22 → 2).', '4e chiffre : le **dernier chiffre du numéro de série**.'], numerotee: true },
      { p: 'Si les chiffres de l\'écran sont **rouges**, tape ces 4 chiffres **à l\'envers** (le 4e d\'abord). S\'ils sont verts, dans l\'ordre.' }
    ] },
    { id: 'cadran', onglet: '🎛️ Cadran', titre: 'Module Cadran', blocs: [
      { p: 'Un petit écran montre une **forme de couleur**. Tourne la molette sur le bon cran (de 1 à 8), puis **valide**.' },
      { table: { entetes: ['Forme', 'Rouge', 'Bleu', 'Vert', 'Jaune'], lignes: FORMES.map(function (f) {
        return [NOMS_FORMES[f]].concat(TABLE_CADRAN[f].map(String));
      }) } },
      { p: 'Si la bombe a **3 piles ou plus**, ajoute 1 au nombre trouvé (8 devient 1).' }
    ] }
  ] };

  // ---------- Le jeu ----------
  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      phase: 'choix', B: null, sel: null, reste: 0, erreurs: 0, dem: 0, num: 0,
      reussies: 0, ratees: 0, t0: F.t, finT: 0, particules: new F.Particules(), secousse: 0,
      banniere: null, dernierTic: 0, niveau: 'normal'
    };

    L.stats = function (P) {
      if (S.B && P === demineur()) return { texte: '🏷️ ' + S.B.serie + ' · 🔋 ' + S.B.piles };
      return { texte: P === demineur() ? '🧨 Démineur' : '📖 Expert' };
    };

    function demineur() { return L.joueurs[S.dem % L.joueurs.length]; }
    function experts() { var d = demineur(); return L.joueurs.filter(function (P) { return P !== d; }); }
    function nomsExperts() { return experts().map(function (P) { return P.nom; }).join(' et '); }

    function banniere(texte, sous, couleur, duree) {
      S.banniere = { texte: texte, sous: sous || '', couleur: couleur || OR, t0: F.t, duree: duree || 1.8 };
      F.son.banniere();
    }

    // Une nouvelle bombe : le démineur choisit la difficulté, puis le compte à rebours démarre.
    async function manche() {
      S.phase = 'choix'; S.B = null; S.sel = null; S.erreurs = 0; S.num++;
      var D = demineur();
      experts().forEach(function (P) { uiExpert(P, D.nom + ' choisit la difficulté. Tu peux déjà lire le manuel !'); });
      var niveau = await L.demander(D, {
        emoji: '🧨', titre: 'Tu es le démineur !', fond: FOND_TEL,
        texte: 'Tu verras la bombe sur la télé, mais pas le manuel : ' + nomsExperts() + ' l\'a. Choisis la difficulté :',
        boutons: [
          { id: 'facile', label: '🟢 Facile', sous: '3 modules · 5 min', couleur: MENTHE },
          { id: 'normal', label: '🟡 Normal', sous: '4 modules · 5 min', couleur: OR },
          { id: 'difficile', label: '🔴 Difficile', sous: '6 modules · 5 min 30', couleur: CORAIL }
        ]
      }, S.niveau, 90);
      if (L.arrete) return;
      S.niveau = NIVEAUX[niveau] ? niveau : 'normal';
      S.B = nouvelleBombe(S.niveau);
      S.reste = S.B.temps; S.dernierTic = Math.ceil(S.reste);
      S.phase = 'intro'; S.t0 = F.t;
      banniere('Bombe n° ' + S.num, D.nom + ' désamorce · ' + nomsExperts() + ' lit le manuel', D.couleur, 2.6);
      experts().forEach(function (P) { uiExpert(P, 'Ne montre pas ton écran à ' + D.nom + '. Demande-lui ce qu\'il voit !'); });
      uiDemineur();
      await F.attendre(3.2);
      if (L.arrete) return;
      S.phase = 'jeu';
      F.son.go();
      uiDemineur();
    }

    function finManche(gagne) {
      S.phase = gagne ? 'ok' : 'boum'; S.finT = F.t; S.sel = null;
      if (gagne) {
        S.reussies++;
        F.son.etoile(); setTimeout(function () { F.son.fanfare(); }, 400);
        S.particules.gerbe(800, 500, 80, { couleurs: [MENTHE, OR, CREME], vmax: 700 });
      } else {
        S.ratees++;
        S.secousse = 1;
        explosionSon();
        for (var k = 0; k < 4; k++) S.particules.gerbe(F.alea(400, 1200), F.alea(350, 650), 50, { couleurs: ['#ff8c1a', '#ffd23f', '#ff3b1a', '#555', '#888'], vmax: 900, tmax: 18, vie: 2 });
      }
      var D = demineur();
      L.joueurs.forEach(function (P) {
        L.demander(P, {
          emoji: gagne ? '🎉' : '💥', titre: gagne ? 'Bombe désamorcée !' : 'BOUM !', fond: P === D ? FOND_TEL : FOND_EXPERT,
          texte: gagne ? 'Bravo, il restait ' + horloge(S.reste) + '.' : (S.erreurs >= MAX_ERREURS ? 'Trois erreurs…' : 'Le temps est écoulé…') + ' On réessaie ?',
          vibrer: gagne ? [40, 60, 40] : [400],
          boutons: [
            { id: 'encore', label: '🔁 Nouvelle bombe', sous: L.joueurs[(S.dem + 1) % L.joueurs.length].nom + ' sera le démineur', couleur: MENTHE },
            { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }
          ]
        }, 'attendre', 3600).then(choixFin);
      });
    }

    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      S.dem = (S.dem + 1) % L.joueurs.length;
      manche();
    }

    function erreur(m) {
      S.erreurs++;
      m.errT = F.t;
      S.reste = Math.max(0, S.reste - PENALITE);
      S.secousse = Math.max(S.secousse, 0.35);
      F.son.buzz();
      if (S.erreurs >= MAX_ERREURS || S.reste <= 0) { finManche(false); return; }
      uiDemineur([300]);
    }

    function reussite(m) {
      m.resolu = true; m.okT = F.t;
      F.son.gain();
      S.sel = null;
      if (S.B.modules.every(function (x) { return x.resolu; })) { finManche(true); return; }
      uiDemineur([40, 40, 40]);
    }

    // ---------- Actions du démineur ----------
    function action(id) {
      if (S.phase !== 'jeu') return;
      var mods = S.B.modules;
      if (id === 'retour') { S.sel = null; F.son.clic(); uiDemineur(); return; }
      if (S.sel === null) {
        var k = +id.slice(1);
        if (id.charAt(0) === 'm' && mods[k] && !mods[k].resolu) { S.sel = k; F.son.clic(); uiDemineur(); }
        return;
      }
      var m = mods[S.sel];
      if (m.resolu) return;
      if (m.type === 'fils' && id.charAt(0) === 'f') {
        var i = +id.slice(1);
        if (m.coupes[i] === undefined || m.coupes[i]) return;
        m.coupes[i] = true; F.son.pop();
        if (i === m.sol) reussite(m); else erreur(m);
      } else if (m.type === 'interrupteurs') {
        if (id === 'ok') {
          if (m.pos.every(function (p, j) { return p === m.sol[j]; })) reussite(m); else erreur(m);
        } else if (id.charAt(0) === 'i') { var j = +id.slice(1); m.pos[j] = !m.pos[j]; F.son.tic(); uiDemineur(); }
      } else if (m.type === 'code') {
        if (id === 'ok') {
          if (m.saisie.length < 4) { F.son.clic(); return; }
          if (m.saisie === m.sol) reussite(m); else { m.saisie = ''; erreur(m); }
        } else if (id === 'eff') { m.saisie = m.saisie.slice(0, -1); F.son.clic(); uiDemineur(); }
        else if (id.charAt(0) === 'c' && m.saisie.length < 4) { m.saisie += id.slice(1); F.son.tic(); uiDemineur(); }
      } else if (m.type === 'cadran') {
        if (id === 'ok') { if (m.pos === m.sol) reussite(m); else erreur(m); }
        else if (id === 'g' || id === 'd') { m.pos = (m.pos + (id === 'd' ? 0 : 6)) % 8 + 1; F.son.tic(); uiDemineur(); }
      }
    }

    // ---------- Écrans des téléphones ----------
    function uiExpert(P, texte) {
      L.ui(P, { emoji: '📖', titre: 'Manuel de désamorçage', texte: texte, fond: FOND_EXPERT, manuel: MANUEL });
    }

    function uiDemineur(vibrer) {
      var D = demineur(), B = S.B;
      if (!B) return;
      var base = { fond: FOND_TEL, mode: 'manette', vibrer: vibrer };
      if (S.phase === 'intro') {
        L.ui(D, Object.assign(base, { emoji: '🧨', titre: 'Prépare-toi…', texte: 'Étiquette sous la bombe (toi seul la vois) : série ' + B.serie + ', ' + B.piles + ' pile' + (B.piles > 1 ? 's' : '') + '. Elle reste affichée en haut de ton écran.' }));
        return;
      }
      if (S.sel === null) {
        var faits = B.modules.filter(function (m) { return m.resolu; }).length;
        L.ui(D, Object.assign(base, {
          emoji: '🧨', titre: 'Choisis un module', disposition: 'colonne',
          texte: faits + ' / ' + B.modules.length + ' réglés. Décris ce que tu vois à la télé, ' + nomsExperts() + ' a les règles.',
          boutons: B.modules.map(function (m, i) {
            return { id: 'm' + i, label: (i + 1) + ' · ' + ICONES[m.type] + ' ' + NOMS[m.type] + (m.resolu ? ' ✅' : ''), couleur: m.resolu ? '#4a5160' : OR, encre: m.resolu ? '#cfd4dd' : null };
          })
        }));
        return;
      }
      var m = B.modules[S.sel], titre = (S.sel + 1) + ' · ' + NOMS[m.type], retour = { id: 'retour', label: '⬅ Autres modules', couleur: '#adb5bd', large: true };
      var ui = Object.assign(base, { titre: titre, disposition: 'clavier' });
      if (m.type === 'fils') {
        ui.texte = 'Coupe UN seul fil (numérotés de haut en bas).';
        ui.boutons = m.fils.map(function (c, i) {
          return { id: 'f' + i, label: (m.coupes[i] ? '✖ ' : '✂ ') + (i + 1), couleur: m.coupes[i] ? '#4a5160' : FIL[c], encre: m.coupes[i] || c === 'noir' || c === 'bleu' ? '#fff' : '#000' };
        });
      } else if (m.type === 'interrupteurs') {
        ui.texte = 'Touche un interrupteur pour le basculer, puis valide.';
        ui.boutons = m.pos.map(function (p, i) { return { id: 'i' + i, label: (i + 1) + (p ? ' ⬆' : ' ⬇'), couleur: '#d7dbe3' }; });
        ui.boutons.push({ id: 'ok', label: '✅ Valider', couleur: MENTHE });
      } else if (m.type === 'code') {
        ui.texte = 'Code : ' + (m.saisie + '____').slice(0, 4).split('').join(' ');
        ui.boutons = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return { id: 'c' + n, label: String(n), couleur: '#d7dbe3' }; });
        ui.boutons.push({ id: 'eff', label: '⌫', couleur: '#adb5bd' }, { id: 'c0', label: '0', couleur: '#d7dbe3' }, { id: 'ok', label: '✅', couleur: MENTHE });
      } else if (m.type === 'cadran') {
        ui.texte = 'Tourne la molette (cran ' + m.pos + '), puis valide.';
        ui.boutons = [{ id: 'g', label: '↺', couleur: '#d7dbe3' }, { id: 'ok', label: '✅', couleur: MENTHE }, { id: 'd', label: '↻', couleur: '#d7dbe3' }];
      }
      ui.boutons.push(retour);
      L.ui(D, ui);
    }

    // ---------- Sons ----------
    function explosionSon() {
      F.son.roulement(0.8);
      F.son.buzz();
      setTimeout(function () { F.son.perte(); }, 300);
    }

    function horloge(s) {
      s = Math.max(0, Math.ceil(s));
      return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
    }

    // ---------- Dessin ----------
    var SLOT_W = 400, SLOT_H = 300, GAP = 30;
    function positions(n) {
      var cols = n <= 3 ? n : Math.ceil(n / 2), rangs = n <= 3 ? 1 : 2, l = [];
      var w = cols * SLOT_W + (cols - 1) * GAP, h = rangs * SLOT_H + (rangs - 1) * GAP;
      var x0 = 800 - w / 2, y0 = 525 - h / 2;
      for (var i = 0; i < n; i++) l.push({ x: x0 + (i % cols) * (SLOT_W + GAP), y: y0 + Math.floor(i / cols) * (SLOT_H + GAP) });
      return l;
    }

    function fond(c) {
      var g = c.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#22262f'); g.addColorStop(1, '#0d0f13');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 2;
      for (var x = 0; x <= 1600; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 900); c.stroke(); }
      for (var y = 0; y <= 900; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(1600, y); c.stroke(); }
    }

    function boitier(c) {
      c.save();
      c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
      var g = c.createLinearGradient(0, 170, 0, 880);
      g.addColorStop(0, '#6b7280'); g.addColorStop(1, '#3a3f4a');
      c.fillStyle = g; F.rr(c, 120, 170, 1360, 710, 36); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; F.rr(c, 132, 182, 1336, 686, 28); c.stroke();
      [[150, 200], [1450, 200], [150, 850], [1450, 850]].forEach(function (p) {
        c.fillStyle = '#9aa1ad'; c.beginPath(); c.arc(p[0], p[1], 10, 0, 7); c.fill();
        c.strokeStyle = '#4b505a'; c.lineWidth = 3; c.beginPath(); c.moveTo(p[0] - 6, p[1] - 6); c.lineTo(p[0] + 6, p[1] + 6); c.stroke();
      });
      // Bandes d'avertissement
      c.save(); F.rr(c, 120, 170, 1360, 710, 36); c.clip();
      for (var x = 100; x < 1500; x += 60) {
        c.fillStyle = (x / 60) % 2 ? '#ffc400' : '#1b1b1b';
        c.beginPath(); c.moveTo(x, 860); c.lineTo(x + 30, 860); c.lineTo(x + 50, 880); c.lineTo(x + 20, 880); c.fill();
      }
      c.restore();
    }

    function emplacement(c, m, i, p) {
      var choisi = S.phase === 'jeu' && S.sel === i, D = demineur();
      c.save(); c.translate(p.x, p.y);
      if (choisi) { c.shadowColor = D.couleur; c.shadowBlur = 30 + 10 * Math.sin(F.t * 6); }
      c.fillStyle = '#2b2f38'; F.rr(c, 0, 0, SLOT_W, SLOT_H, 18); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = choisi ? D.couleur : 'rgba(0,0,0,.5)'; c.lineWidth = choisi ? 8 : 4; F.rr(c, 0, 0, SLOT_W, SLOT_H, 18); c.stroke();
      // Numéro du module
      c.fillStyle = CREME; c.beginPath(); c.arc(30, 30, 20, 0, 7); c.fill();
      F.texte(c, String(i + 1), 30, 31, 26, NUIT, { contour: false });
      // Voyant : vert si réglé, rouge qui clignote après une erreur
      var err = F.t - m.errT < 0.8, coul = m.resolu ? '#2bdc6f' : (err && Math.floor(F.t * 10) % 2 ? '#ff3b3b' : '#3a1414');
      c.save(); if (m.resolu || err) { c.shadowColor = coul; c.shadowBlur = 20; }
      c.fillStyle = coul; c.beginPath(); c.arc(SLOT_W - 30, 30, 14, 0, 7); c.fill(); c.restore();
      c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.arc(SLOT_W - 30, 30, 14, 0, 7); c.stroke();
      if (S.B) dessins[m.type](c, m);
      if (m.resolu) {
        c.fillStyle = 'rgba(20,40,30,.55)'; F.rr(c, 0, 0, SLOT_W, SLOT_H, 18); c.fill();
        var a = Math.min(1, (F.t - (m.okT || 0)) * 4);
        c.save(); c.translate(SLOT_W / 2, SLOT_H / 2); c.scale(F.ease.back(a), F.ease.back(a));
        F.texte(c, '✔', 0, 0, 120, '#2bdc6f', { contour: 'rgba(0,0,0,.6)' });
        c.restore();
      }
      c.restore();
    }

    var dessins = {
      fils: function (c, m) {
        var n = m.fils.length, haut = 70, bas = 280, pas = (bas - haut) / n;
        c.fillStyle = '#4b505a'; F.rr(c, 50, haut - 10, 26, bas - haut + 10, 6); c.fill(); F.rr(c, 324, haut - 10, 26, bas - haut + 10, 6); c.fill();
        m.fils.forEach(function (col, i) {
          var y = haut + pas * (i + 0.5), teinte = FIL[col];
          F.texte(c, String(i + 1), 30, y, 22, 'rgba(244,241,234,.75)', { contour: false });
          c.fillStyle = '#c9a227'; c.beginPath(); c.arc(63, y, 7, 0, 7); c.fill(); c.beginPath(); c.arc(337, y, 7, 0, 7); c.fill();
          function trait(x1, x2, sag) {
            c.lineCap = 'round';
            c.strokeStyle = col === 'noir' ? '#666' : 'rgba(0,0,0,.6)'; c.lineWidth = 16;
            c.beginPath(); c.moveTo(x1, y); c.quadraticCurveTo((x1 + x2) / 2, y + sag, x2, y + (x2 < 300 ? sag * 0.8 : 0)); c.stroke();
            c.strokeStyle = teinte; c.lineWidth = 11;
            c.beginPath(); c.moveTo(x1, y); c.quadraticCurveTo((x1 + x2) / 2, y + sag, x2, y + (x2 < 300 ? sag * 0.8 : 0)); c.stroke();
          }
          if (!m.coupes[i]) trait(63, 337, 10);
          else {
            c.lineCap = 'round';
            [[63, 180, 22], [337, 220, 22]].forEach(function (s) {
              c.strokeStyle = col === 'noir' ? '#666' : 'rgba(0,0,0,.6)'; c.lineWidth = 16;
              c.beginPath(); c.moveTo(s[0], y); c.quadraticCurveTo((s[0] + s[1]) / 2, y + 4, s[1], y + s[2]); c.stroke();
              c.strokeStyle = teinte; c.lineWidth = 11;
              c.beginPath(); c.moveTo(s[0], y); c.quadraticCurveTo((s[0] + s[1]) / 2, y + 4, s[1], y + s[2]); c.stroke();
              c.fillStyle = '#d98c3a'; c.beginPath(); c.arc(s[1], y + s[2], 5, 0, 7); c.fill();
            });
          }
        });
      },
      interrupteurs: function (c, m) {
        for (var i = 0; i < 5; i++) {
          var x = 72 + i * 64, l = LAMPE[m.lampes[i]];
          c.save();
          if (l) { c.shadowColor = l; c.shadowBlur = 22; }
          c.fillStyle = l || '#2a2a2a'; c.beginPath(); c.arc(x, 88, 17, 0, 7); c.fill();
          c.restore();
          c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.arc(x, 88, 17, 0, 7); c.stroke();
          if (l) { c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(x - 5, 82, 5, 0, 7); c.fill(); }
          c.fillStyle = '#15171c'; F.rr(c, x - 14, 128, 28, 110, 10); c.fill();
          var y = m.pos[i] ? 140 : 196;
          var g = c.createLinearGradient(0, y, 0, y + 40);
          g.addColorStop(0, '#f1f3f6'); g.addColorStop(1, '#9aa1ad');
          c.fillStyle = g; F.rr(c, x - 22, y, 44, 40, 9); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; F.rr(c, x - 22, y, 44, 40, 9); c.stroke();
          F.texte(c, String(i + 1), x, 266, 22, 'rgba(244,241,234,.75)', { contour: false });
        }
        F.texte(c, '▲', 30, 150, 18, 'rgba(244,241,234,.5)', { contour: false });
        F.texte(c, '▼', 30, 225, 18, 'rgba(244,241,234,.5)', { contour: false });
      },
      code: function (c, m) {
        c.fillStyle = '#0a0f0a'; F.rr(c, 80, 64, 240, 100, 12); c.fill();
        c.strokeStyle = '#555'; c.lineWidth = 4; F.rr(c, 80, 64, 240, 100, 12); c.stroke();
        var teinte = m.rouge ? '#ff4040' : '#45ff78';
        c.save(); c.shadowColor = teinte; c.shadowBlur = 18;
        c.font = '700 74px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = teinte;
        c.fillText(m.chiffres.join(' '), 200, 118);
        c.restore();
        for (var k = 0; k < 4; k++) {
          var x = 86 + k * 62;
          c.fillStyle = '#e8e4d8'; F.rr(c, x, 196, 50, 66, 8); c.fill();
          c.strokeStyle = k === m.saisie.length && S.sel !== null && S.B.modules[S.sel] === m && Math.floor(F.t * 2) % 2 ? demineur().couleur : '#777';
          c.lineWidth = 4; F.rr(c, x, 196, 50, 66, 8); c.stroke();
          if (m.saisie.charAt(k)) F.texte(c, m.saisie.charAt(k), x + 25, 231, 44, NUIT, { contour: false });
        }
      },
      cadran: function (c, m) {
        c.fillStyle = '#0d1018'; F.rr(c, 24, 80, 150, 150, 14); c.fill();
        c.strokeStyle = '#555'; c.lineWidth = 4; F.rr(c, 24, 80, 150, 150, 14); c.stroke();
        forme(c, m.forme, 99, 157, 46, TEINTE_CADRAN[m.couleur]);
        // Molette
        m.angle += ((m.pos - m.angle + 12) % 8 - 4) * 0.25;
        if (m.angle > 8.5) m.angle -= 8; else if (m.angle < 0.5) m.angle += 8;
        if (Math.abs(m.angle - m.pos) < 0.01) m.angle = m.pos;
        var cx = 290, cy = 165;
        for (var k = 1; k <= 8; k++) {
          var a = -Math.PI / 2 + (k - 1) * Math.PI / 4;
          F.texte(c, String(k), cx + Math.cos(a) * 96, cy + Math.sin(a) * 96, 22, k === m.pos ? OR : 'rgba(244,241,234,.75)', { contour: false });
        }
        var g = c.createRadialGradient(cx - 20, cy - 20, 10, cx, cy, 72);
        g.addColorStop(0, '#b8bec9'); g.addColorStop(1, '#4b505a');
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 70, 0, 7); c.fill();
        c.strokeStyle = '#22252b'; c.lineWidth = 4; c.stroke();
        var ang = -Math.PI / 2 + (m.angle - 1) * Math.PI / 4;
        c.strokeStyle = CORAIL; c.lineWidth = 9; c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ang) * 58, cy + Math.sin(ang) * 58); c.stroke();
        c.fillStyle = '#22252b'; c.beginPath(); c.arc(cx, cy, 12, 0, 7); c.fill();
      }
    };

    function forme(c, f, x, y, r, coul) {
      c.save(); c.fillStyle = coul; c.shadowColor = coul; c.shadowBlur = 16; c.beginPath();
      if (f === 'cercle') c.arc(x, y, r, 0, 7);
      else if (f === 'triangle') { c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); }
      else if (f === 'carre') c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
      else if (f === 'losange') { c.moveTo(x, y - r); c.lineTo(x + r * 0.75, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.75, y); }
      else if (f === 'etoile') {
        for (var k = 0; k < 10; k++) { var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      } else if (f === 'coeur') {
        c.moveTo(x, y + r * 0.9);
        c.bezierCurveTo(x - r * 1.4, y, x - r * 0.8, y - r * 1.1, x, y - r * 0.4);
        c.bezierCurveTo(x + r * 0.8, y - r * 1.1, x + r * 1.4, y, x, y + r * 0.9);
      }
      c.closePath(); c.fill(); c.restore();
    }

    function entete(c) {
      F.texte(c, '🧨 Désamorçage', 60, 58, 46, CREME, { contour: false, align: 'left' });
      var D = demineur();
      F.texte(c, D.nom + ' désamorce · ' + nomsExperts() + ' lit le manuel', 60, 108, 24, 'rgba(244,241,234,.65)', { contour: false, poids: 600, align: 'left' });
      // Compte à rebours
      var urgent = S.phase === 'jeu' && S.reste < 30;
      c.fillStyle = '#050505'; F.rr(c, 640, 22, 320, 120, 16); c.fill();
      c.strokeStyle = '#555'; c.lineWidth = 5; F.rr(c, 640, 22, 320, 120, 16); c.stroke();
      var txt = S.B ? horloge(S.reste) : '-:--', vis = !urgent || Math.floor(F.t * 4) % 2 === 0 || S.phase !== 'jeu';
      c.save();
      c.font = '700 96px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(255,40,40,.12)'; c.fillText('8:88', 800, 86);
      if (vis) { c.shadowColor = '#ff2020'; c.shadowBlur = 24; c.fillStyle = '#ff3030'; c.fillText(txt, 800, 86); }
      c.restore();
      // Erreurs
      F.texte(c, 'Erreurs', 1250, 46, 22, 'rgba(244,241,234,.6)', { contour: false, poids: 600 });
      for (var k = 0; k < MAX_ERREURS; k++) {
        var x = 1190 + k * 60, plein = k < S.erreurs;
        c.fillStyle = plein ? '#ff3b3b' : '#2b2f38'; c.beginPath(); c.arc(x, 96, 22, 0, 7); c.fill();
        c.strokeStyle = '#111'; c.lineWidth = 3; c.stroke();
        if (plein) F.texte(c, '✖', x, 97, 26, '#fff', { contour: false });
      }
      F.texte(c, '✔ ' + S.reussies + '   💥 ' + S.ratees, 1540, 96, 26, CREME, { contour: false, align: 'right' });
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = (F.t - b.t0) * F.V;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.3), s = Math.max(0, (t - (b.duree - 0.3)) / 0.3), h = 170;
      c.save(); c.globalAlpha = 1 - s; c.translate(800, 500); c.scale(F.ease.back(e), F.ease.back(e));
      c.fillStyle = 'rgba(0,0,0,.45)'; F.rr(c, -594, -h / 2 + 10, 1200, h, 30); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -600, -h / 2, 1200, h, 30); c.fill();
      texteAjuste(c, b.texte, 0, -28, 1100, 64, NUIT);
      texteAjuste(c, b.sous, 0, 44, 1100, 34, NUIT);
      c.restore();
    }

    function texteAjuste(c, txt, x, y, largeur, taille, couleur) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false });
    }

    function attente(c) {
      c.fillStyle = 'rgba(0,0,0,.35)'; F.rr(c, 300, 380, 1000, 260, 30); c.fill();
      F.texte(c, '❓', 800, 450, 80, CREME, { contour: false });
      texteAjuste(c, demineur().nom + ' choisit la difficulté sur son téléphone…', 800, 540, 920, 38, CREME);
      F.texte(c, 'Le démineur voit la bombe, l\'expert a le manuel. Parlez-vous !', 800, 595, 26, 'rgba(244,241,234,.7)', { contour: false, poids: 600 });
    }

    function resultat(c) {
      var t = (F.t - S.finT) * F.V;
      if (S.phase === 'boum') {
        if (t < 0.6) { c.fillStyle = 'rgba(255,240,200,' + (1 - t / 0.6) + ')'; c.fillRect(0, 0, 1600, 900); }
        c.fillStyle = 'rgba(20,8,4,' + Math.min(0.75, t * 0.6) + ')'; c.fillRect(0, 0, 1600, 900);
      } else { c.fillStyle = 'rgba(6,24,18,' + Math.min(0.6, t * 0.6) + ')'; c.fillRect(0, 0, 1600, 900); }
      if (t < 0.5) return;
      var a = Math.min(1, (t - 0.5) / 0.4);
      c.save(); c.globalAlpha = a; c.translate(800, 470); c.scale(F.ease.back(a), F.ease.back(a));
      if (S.phase === 'boum') {
        F.texte(c, 'BOUM !', 0, -40, 150, '#ff7a1a', { contour: '#2b0b00', epaisseur: 14 });
        F.texte(c, S.erreurs >= MAX_ERREURS ? 'Trois erreurs, la bombe a sauté.' : 'Le temps est écoulé.', 0, 70, 40, CREME, { contour: false });
      } else {
        F.texte(c, 'Bombe désamorcée !', 0, -40, 100, '#2bdc6f', { contour: '#06281a', epaisseur: 12 });
        F.texte(c, 'Il restait ' + horloge(S.reste) + ' · ' + S.erreurs + ' erreur' + (S.erreurs > 1 ? 's' : ''), 0, 60, 40, CREME, { contour: false });
      }
      F.texte(c, 'Nouvelle bombe ou menu sur le téléphone', 0, 130, 28, 'rgba(244,241,234,.7)', { contour: false, poids: 600 });
      c.restore();
      if (S.phase === 'ok' && Math.random() < 0.3) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([MENTHE, OR, CREME, '#4b8dff']), forme: 'confetti' });
    }

    function majTemps(dt) {
      if (S.phase !== 'jeu') return;
      S.reste -= dt * F.V;
      var s = Math.ceil(S.reste);
      if (s < S.dernierTic) {
        S.dernierTic = s;
        if (s <= 10) F.son.compte(); else F.son.tic();
      }
      if (S.reste < 30 && S.reste > 0 && Math.floor(S.reste * 2) !== Math.floor((S.reste + dt * F.V) * 2)) F.son.tic();
      if (S.reste <= 0) { S.reste = 0; finManche(false); }
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majTemps(dt);
      F.virtuel(c, W, H, NUIT);
      fond(c);
      c.save();
      if (S.secousse > 0) {
        var s = S.secousse * 22;
        c.translate(F.alea(-s, s), F.alea(-s, s));
        S.secousse = Math.max(0, S.secousse - dt * 1.2);
      }
      boitier(c);
      if (S.B) {
        var pos = positions(S.B.modules.length);
        S.B.modules.forEach(function (m, i) { emplacement(c, m, i, pos[i]); });
      } else attente(c);
      c.restore();
      entete(c);
      if (S.phase === 'boum' || S.phase === 'ok') resultat(c);
      S.particules.dessiner(c);
      banniereDessin(c);
      c.restore();
    }

    L.initialiser({});
    if (window.DESAMORCAGE_TEST) window.DESAMORCAGE_TEST.S = S; // pour les tests automatiques
    manche();

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || P !== demineur() || m.t !== 'bouton' || !m.appui) return;
        action(String(m.b));
      },
      arrivee: function (j) { L.arrivee(j, { emoji: '🍿', titre: 'Désamorçage en cours', texte: 'Regarde la télé ! Tu pourras jouer à la prochaine partie.', fond: FOND_TEL }); },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'desamorcage', nom: 'Désamorçage', emoji: '🧨', fond: 'linear-gradient(135deg,#3a3f4a,#ff5d5d)',
    description: 'En équipe : l\'un voit la bombe sur la télé, l\'autre a le manuel secret sur son téléphone. Parlez-vous pour la désamorcer à temps !',
    min: 2, max: 4, perso: true, barre: false, creer: creer
  });
})(Fiesta);
