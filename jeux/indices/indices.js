/*
 * Mots Espions — jeu d'indices à 2 joueurs (duo coopératif) ou en deux équipes (4 à 8 joueurs).
 * 25 mots sur la télé. Derrière chaque mot se cache un agent, un passant… ou le traître.
 *
 * Équipes (Braise contre Glacier) : chaque équipe a un chef espion qui voit la carte secrète sur son téléphone.
 *   Le chef donne UN mot et un nombre (« CHAUD 3 ») ; ses coéquipiers touchent les mots sur leur téléphone.
 *   Son agent = on continue (au plus nombre + 1 essais), passant ou agent adverse = la main passe,
 *   traître = défaite immédiate. La première équipe qui a retrouvé tous ses agents gagne la manche.
 *   L'équipe qui commence a 9 agents, l'autre 8 ; le rôle de chef tourne à chaque manche.
 * Duo (2 joueurs ou plus, deux côtés) : chacun voit SA carte secrète (9 agents, 3 traîtres), différente de celle de l'autre.
 *   On se donne des indices à tour de rôle ; il faut retrouver les 15 agents en 9 tours.
 *   Passant = tour fini (le mot reste jouable pour l'autre côté), traître = mission ratée.
 *   Plus de tours : mort subite, chacun touche les agents de l'autre sans indice, sans droit à l'erreur.
 * Téléphone : js/indices.js (ui.indices). Liste de mots : jeux/indices/mots.js.
 * Hooks de test : window.INDICES_MODE = 'duo'|'equipes' (saute le choix), window.INDICES_JETONS, Fiesta.indicesEtat().
 */
(function (F) {
  'use strict';
  var NUIT = '#121520', CREME = '#f3ecdc', OR = '#f2c14e', ROUGE = '#ff5a5a';
  var FOND_TEL = 'linear-gradient(180deg,#232838,#0e1018)';
  var EQUIPES = [
    { nom: 'Braise', couleur: '#ff7a3d', fonce: '#9c3a12', emoji: '🔥' },
    { nom: 'Glacier', couleur: '#3ec8ff', fonce: '#11628a', emoji: '❄️' }
  ];
  var AGENT_DUO = '#46c46f', PASSANT = '#c9b991', TRAITRE = '#191919';
  var CARTE_FOND = '#efe4cb', CARTE_ENCRE = '#2a2216';
  // Géométrie des cartes dans l'écran virtuel 1600 × 900
  var CW = 252, CH = 118, GX = 14, GY = 14, X0 = (1600 - 5 * CW - 4 * GX) / 2, Y0 = 200;

  function normal(s) {
    return String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').trim();
  }

  // 25 mots, en évitant ceux des dernières parties (gardés dans la télé).
  function tirerMots() {
    var vus = [];
    try { vus = JSON.parse(localStorage.getItem('jeutele-indices-vus')) || []; } catch (e) { vus = []; }
    var tous = F.melanger(F.MOTS_ESPIONS.slice());
    var neufs = tous.filter(function (m) { return vus.indexOf(m) < 0; });
    if (neufs.length < 25) { vus = []; neufs = tous; }
    var mots = neufs.slice(0, 25);
    vus = vus.concat(mots).slice(-300);
    try { localStorage.setItem('jeutele-indices-vus', JSON.stringify(vus)); } catch (e) { /* rien */ }
    return mots;
  }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      mode: null, partie: 0, cle: 0, phase: 'choix', mots: [], cartes: [], particules: new F.Particules(),
      banniere: null, manche: 0, score: [0, 0], equipes: null, tour: 0, indice: null, essais: 0, devines: 0,
      cotes: null, jetons: 9, gagnant: null, raison: '', traitreVu: -1, debutTeam: Math.random() < 0.5 ? 0 : 1
    };

    // ---------- Outils ----------
    function nouvelleCle() { S.cle++; L.joueurs.forEach(function (P) { P.prop = -1; }); }
    function banniere(texte, sous, couleur) { S.banniere = { texte: texte, sous: sous || '', couleur: couleur || OR, t0: F.t, duree: 2 }; F.son.banniere(); }
    function equipeDe(P) { return P.eq; }
    function nomsDe(liste) { return liste.map(function (P) { return P.nom; }).join(', '); }
    function texteN(n) { return n === '∞' ? '∞' : String(n); }

    // ---------- Mise en place ----------
    function debutManche() {
      S.partie++; S.manche++;
      S.mots = tirerMots();
      S.cartes = S.mots.map(function (m) { return { mot: m, revele: false, t0: -9, neutre: [false, false], trouve: false, par: null }; });
      S.indice = null; S.gagnant = null; S.raison = ''; S.traitreVu = -1; S.devines = 0;
      S.particules = new F.Particules();
      if (S.mode === 'equipes') miseEnPlaceEquipes(); else miseEnPlaceDuo();
      nouvelleCle();
      S.phase = 'indice';
      annoncerTour();
      majTel();
    }

    function miseEnPlaceEquipes() {
      if (!S.equipes) {
        S.equipes = [{ joueurs: [], chef: 0 }, { joueurs: [], chef: 0 }];
        L.joueurs.forEach(function (P, i) { P.eq = i % 2; S.equipes[i % 2].joueurs.push(P); });
      } else S.equipes.forEach(function (e) { e.chef = (e.chef + 1) % e.joueurs.length; });
      var debut = S.debutTeam; S.debutTeam = 1 - S.debutTeam;
      var idx = F.melanger(S.cartes.map(function (_, i) { return i; }));
      var types = [];
      for (var k = 0; k < 25; k++) types.push(k < 9 ? debut : k < 17 ? 1 - debut : k < 24 ? 'n' : 't');
      idx.forEach(function (ci, k) { S.cartes[ci].type = types[k]; });
      S.tour = debut;
      S.equipes.forEach(function (e, q) { e.reste = q === debut ? 9 : 8; });
    }

    function miseEnPlaceDuo() {
      if (!S.cotes) {
        S.cotes = [{ joueurs: [] }, { joueurs: [] }];
        L.joueurs.forEach(function (P, i) { P.eq = i % 2; S.cotes[i % 2].joueurs.push(P); });
      }
      // Répartition des deux cartes secrètes (agent a, passant n, traître t), pour le côté 0 puis le côté 1.
      var paires = [];
      function ajoute(a, b, n) { for (var i = 0; i < n; i++) paires.push([a, b]); }
      ajoute('a', 'a', 3); ajoute('a', 'n', 5); ajoute('n', 'a', 5); ajoute('a', 't', 1); ajoute('t', 'a', 1);
      ajoute('t', 't', 1); ajoute('t', 'n', 1); ajoute('n', 't', 1); ajoute('n', 'n', 7);
      paires = F.melanger(paires);
      S.cartes.forEach(function (c, i) { c.cles = paires[i]; });
      S.jetons = window.INDICES_JETONS || 9;
      S.tour = Math.random() < 0.5 ? 0 : 1; // le côté qui donne l'indice
    }

    function annoncerTour() {
      if (S.mode === 'equipes') {
        var E = EQUIPES[S.tour];
        banniere(E.emoji + ' Équipe ' + E.nom, 'Chef : ' + chefDe(S.tour).nom + ', à toi de trouver un indice !', E.couleur);
      } else if (S.phase === 'subite') {
        banniere('⏰ Mort subite !', 'Touchez les agents de l\'autre, sans indice. Pas le droit à l\'erreur !', ROUGE);
      } else {
        var total = window.INDICES_JETONS || 9;
        banniere(nomsDe(S.cotes[S.tour].joueurs) + ' donne l\'indice', 'Tour ' + (total - S.jetons + 1) + ' sur ' + total, AGENT_DUO);
      }
    }

    function chefDe(q) { var e = S.equipes[q]; return e.joueurs[e.chef % e.joueurs.length]; }
    function estChef(P) { return S.mode === 'equipes' && chefDe(P.eq) === P; }
    function restantDuo(cote) { var n = 0; S.cartes.forEach(function (c) { if (c.cles[cote] === 'a' && !c.trouve) n++; }); return n; }
    function trouvesDuo() { var n = 0; S.cartes.forEach(function (c) { if (c.trouve) n++; }); return n; }

    // Le joueur P peut-il toucher la carte i maintenant ?
    function jouable(P, i) {
      var c = S.cartes[i];
      if (S.mode === 'equipes') return S.phase === 'devine' && P.eq === S.tour && !estChef(P) && !c.revele;
      if (c.trouve) return false;
      if (S.phase === 'devine') return P.eq !== S.tour && !c.neutre[S.tour];
      if (S.phase === 'subite') { var o = 1 - P.eq; return restantDuo(o) > 0 && !c.neutre[o]; }
      return false;
    }
    function devineur(P) {
      if (S.mode === 'equipes') return S.phase === 'devine' && P.eq === S.tour && !estChef(P);
      if (S.phase === 'devine') return P.eq !== S.tour;
      if (S.phase === 'subite') return restantDuo(1 - P.eq) > 0;
      return false;
    }

    // ---------- Téléphones ----------
    function couleurType(t) {
      if (t === 0 || t === 1) return { f: EQUIPES[t].couleur, e: '#14110c' };
      if (t === 'a') return { f: AGENT_DUO, e: '#0d1f12' };
      if (t === 't') return { f: TRAITRE, e: '#ff8a80' };
      return { f: PASSANT, e: '#2a2216' };
    }

    function tuilesPour(P) {
      var fin = S.phase === 'fin';
      return S.cartes.map(function (c, i) {
        var t = { m: c.mot, f: CARTE_FOND, e: CARTE_ENCRE, x: false, s: P.prop === i, p: jouable(P, i), b: '' };
        if (S.mode === 'equipes') {
          var voit = estChef(P) || fin;
          if (c.revele || voit) { var k = couleurType(c.type); t.f = k.f; t.e = k.e; }
          if (c.revele) { t.x = true; t.b = c.type === 't' ? '☠' : c.type === 'n' ? '🚶' : '✓'; }
          else if (voit && c.type === 't') t.b = '☠';
        } else {
          var maCle = c.cles[P.eq], cleAutre = c.cles[1 - P.eq];
          // Chacun voit toujours SA carte secrète (comme dans le jeu de société), jamais celle de l'autre.
          var k2 = couleurType(maCle); t.f = k2.f; t.e = k2.e;
          if (maCle === 't') t.b = '☠';
          if (c.trouve) { t.f = AGENT_DUO; t.e = '#0d1f12'; t.x = true; t.b = '✓'; }
          else if (c.neutre[0] && c.neutre[1]) { t.x = true; t.b = '🚶'; }
          else if (c.neutre[1 - P.eq]) t.b = (maCle === 't' ? '☠' : '') + '🚶';
          if (fin && !c.trouve && cleAutre === 'a') t.b = '★';
          if (fin && i === S.traitreVu) { t.f = TRAITRE; t.e = '#ff8a80'; t.b = '☠'; t.x = false; }
        }
        return t;
      });
    }

    function uiPour(P) {
      var u = { partie: S.partie, cle: S.cle, role: 'attente', titre: '', texte: '', couleur: OR, tuiles: tuilesPour(P), indice: null, peutPasser: S.devines > 0, erreur: P.erreur || '' };
      if (S.mode === 'equipes') {
        var E = EQUIPES[P.eq], Q = EQUIPES[S.tour], chef = estChef(P);
        u.couleur = E.couleur;
        if (S.indice) u.indice = { mot: S.indice.mot, n: texteN(S.indice.n) };
        if (S.phase === 'fin') {
          u.role = 'fin';
          u.titre = S.gagnant === P.eq ? '🏆 ' + E.nom + ' gagne la manche !' : '😤 ' + EQUIPES[S.gagnant].nom + ' gagne…';
          u.texte = S.raison + ' Score : Braise ' + S.score[0] + ' – ' + S.score[1] + ' Glacier.';
        } else if (S.phase === 'indice') {
          if (chef && S.tour === P.eq) { u.role = 'chef'; u.titre = '🎩 Ton indice, chef !'; u.texte = 'Tes agents sont en ' + E.nom.toLowerCase() + '. Évite le ☠ !'; }
          else { u.titre = S.tour === P.eq ? '⏳ Ton chef réfléchit…' : '⏳ Le chef ' + Q.nom + ' réfléchit…'; u.texte = chef ? 'Voici ta carte secrète : ne la montre à personne !' : 'Regarde la télé.'; }
        } else if (S.phase === 'devine') {
          if (devineur(P)) {
            u.role = 'devine'; u.titre = '🕵️ À vous de deviner !';
            u.texte = (S.essais === Infinity ? 'Essais illimités.' : 'Encore ' + S.essais + ' essai' + (S.essais > 1 ? 's' : '') + ' au maximum.') + ' Touche un mot, puis valide.';
          } else {
            u.titre = S.tour === P.eq ? '🤐 Tes agents cherchent…' : '⏳ ' + Q.nom + ' cherche…';
            u.texte = chef && S.tour === P.eq ? 'Pas un mot, pas une grimace !' : 'Regarde la télé.';
          }
        }
        u.couleur = S.phase === 'fin' ? E.couleur : u.couleur;
        return u;
      }
      // Duo
      u.couleur = AGENT_DUO;
      if (S.indice) u.indice = { mot: S.indice.mot, n: texteN(S.indice.n) };
      var autres = nomsDe(S.cotes[1 - P.eq].joueurs);
      if (S.phase === 'fin') {
        u.role = 'fin';
        u.titre = S.gagnant ? '🏆 Mission réussie !' : '💥 Mission ratée…';
        u.texte = S.raison + ' ★ = les agents de ' + autres + '.';
      } else if (S.phase === 'indice') {
        if (P.eq === S.tour) {
          u.role = 'chef'; u.titre = '🎩 Ton indice pour ' + autres;
          u.texte = 'En vert, tes agents (' + restantDuo(P.eq) + ' à trouver). Évite les ☠ !';
        } else { u.titre = '⏳ ' + nomsDe(S.cotes[S.tour].joueurs) + ' cherche un indice…'; u.texte = 'Ta carte secrète : à toi de les faire deviner au prochain tour.'; }
      } else if (S.phase === 'devine') {
        if (P.eq !== S.tour) { u.role = 'devine'; u.titre = '🕵️ Trouve les agents !'; u.texte = 'Tant que tu trouves des agents, tu continues. Un passant 🚶 = tour fini.'; }
        else { u.titre = '🤐 ' + autres + ' cherche…'; u.texte = 'Ta carte secrète. Pas un mot !'; }
      } else if (S.phase === 'subite') {
        if (devineur(P)) { u.role = 'devine'; u.titre = '⏰ Mort subite !'; u.texte = 'Touche un agent de ' + autres + '. Une erreur et c\'est perdu.'; u.peutPasser = false; }
        else { u.titre = '⏰ Mort subite'; u.texte = 'Tous tes agents sont trouvés : ' + autres + ' doit trouver les siens.'; }
      }
      return u;
    }

    function majTel() {
      L.joueurs.forEach(function (P) {
        P.erreur = S.phase === 'indice' ? P.erreur : '';
        var stats = S.mode === 'equipes'
          ? { texte: EQUIPES[P.eq].emoji + ' ' + EQUIPES[P.eq].nom + (estChef(P) ? ' · 🎩 chef' : '') }
          : S.mode === 'duo' ? { texte: '🕵️ ' + trouvesDuo() + '/15 · ⏳ ' + S.jetons + ' tour' + (S.jetons > 1 ? 's' : '') } : null;
        var ui = { fond: FOND_TEL, indices: uiPour(P) };
        if (S.phase === 'pause' && S.message) { ui.indices.titre = S.message.texte; ui.indices.texte = 'Regarde la télé…'; }
        if (stats) ui.stats = stats;
        L.ui(P, ui);
      });
    }

    // ---------- Choix du mode ----------
    function choisirMode() {
      var n = L.joueurs.length;
      if (window.INDICES_MODE === 'duo' || window.INDICES_MODE === 'equipes') { S.mode = n < 4 ? 'duo' : window.INDICES_MODE; debutManche(); return; }
      if (n < 4) { S.mode = 'duo'; debutManche(); return; }
      var hote = L.joueurs[0];
      L.joueurs.slice(1).forEach(function (P) { L.ui(P, { emoji: '🕵️', titre: 'Mots Espions', texte: hote.nom + ' choisit le mode de jeu…', fond: FOND_TEL }); });
      L.demander(hote, {
        emoji: '🕵️', titre: 'Mode de jeu', texte: n + ' joueurs : en deux équipes, ou tous ensemble ?', fond: FOND_TEL,
        boutons: [{ id: 'equipes', label: '🔥 Équipes ❄️', sous: 'Braise contre Glacier, un chef par équipe', couleur: '#ff7a3d' },
          { id: 'duo', label: '🤝 Duo coopératif', sous: 'Deux côtés, deux cartes secrètes, 9 tours', couleur: AGENT_DUO }]
      }, 'equipes', 3600).then(function (r) {
        if (L.arrete || r === 'x') return;
        S.mode = r === 'duo' ? 'duo' : 'equipes';
        debutManche();
      });
    }

    // ---------- Règles ----------
    function recevoirIndice(P, m) {
      if (S.phase !== 'indice') return;
      var ok = S.mode === 'equipes' ? estChef(P) && P.eq === S.tour : P.eq === S.tour;
      if (!ok || m.cle !== S.cle) return;
      var mot = String(m.mot || '').trim().toUpperCase().slice(0, 24), nm = normal(mot);
      var err = '';
      if (!nm || /\s/.test(nm) || !/[A-Z]/.test(nm)) err = 'Un seul mot, sans espace !';
      S.cartes.forEach(function (c) {
        var cm = normal(c.mot), cache = S.mode === 'equipes' ? !c.revele : !c.trouve;
        if (!err && cache && (cm === nm || (nm.length >= 3 && cm.indexOf(nm) >= 0) || (cm.length >= 3 && nm.indexOf(cm) >= 0))) err = 'Interdit : « ' + c.mot + ' » est dans la grille.';
      });
      if (err) { P.erreur = err; majTel(); return; }
      P.erreur = '';
      var n = m.n === '∞' ? '∞' : F.borne(parseInt(m.n, 10) || 0, 0, 9);
      S.indice = { mot: mot, n: n, t0: F.t, par: P };
      S.essais = S.mode === 'equipes' && n !== '∞' && n !== 0 ? n + 1 : Infinity;
      S.devines = 0;
      S.phase = 'devine';
      nouvelleCle();
      F.son.cymbale();
      majTel();
    }

    function proposer(P, i) {
      if (!devineur(P)) return;
      if (i >= 0 && !jouable(P, i)) return;
      P.prop = i;
      if (i >= 0) F.son.pop();
      majTel();
    }

    function valider(P, i) {
      if (!devineur(P) || !jouable(P, i) || S.attente) return;
      if (S.mode === 'equipes') revelerEquipes(P, i); else revelerDuo(P, i);
    }

    function eclat(i, couleur) {
      var x = X0 + (i % 5) * (CW + GX) + CW / 2, y = Y0 + Math.floor(i / 5) * (CH + GY) + CH / 2;
      S.particules.gerbe(x, y, 26, { couleurs: [couleur, OR, CREME], vmax: 520 });
    }

    function revelerEquipes(P, i) {
      var c = S.cartes[i];
      c.revele = true; c.t0 = F.t; c.par = P;
      L.joueurs.forEach(function (Q) { Q.prop = -1; });
      S.devines++;
      var q = S.tour;
      if (c.type === q) S.equipes[q].reste--;
      else if (c.type === 0 || c.type === 1) S.equipes[c.type].reste--;
      if (c.type === 't') {
        F.son.buzz(); S.traitreVu = i;
        return finManche(1 - q, 'L\'équipe ' + EQUIPES[q].nom + ' a contacté le traître ☠ !');
      }
      if (S.equipes[0].reste === 0 || S.equipes[1].reste === 0) {
        var g = S.equipes[q].reste === 0 ? q : 1 - q;
        eclat(i, EQUIPES[g].couleur); F.son.gain();
        return finManche(g, 'Tous les agents ' + EQUIPES[g].nom + ' sont retrouvés !');
      }
      if (c.type === q) {
        F.son.gain(); eclat(i, EQUIPES[q].couleur);
        S.essais--;
        if (S.essais <= 0) return finTour('Plus d\'essais : la main passe.');
        majTel();
      } else if (c.type === 'n') { F.son.perte(); finTour('Un simple passant… la main passe.'); }
      else { F.son.perte(); eclat(i, EQUIPES[c.type].couleur); finTour('Oups, un agent ' + EQUIPES[c.type].nom + ' ! La main passe.'); }
    }

    function revelerDuo(P, i) {
      var c = S.cartes[i];
      L.joueurs.forEach(function (Q) { Q.prop = -1; });
      var cote = S.phase === 'subite' ? 1 - P.eq : S.tour; // la carte secrète utilisée
      var k = c.cles[cote];
      S.devines++;
      c.t0 = F.t; c.par = P;
      if (k === 't') {
        F.son.buzz(); S.traitreVu = i; c.revele = true;
        return finManche(false, P.nom + ' a touché un traître ☠ !');
      }
      if (k === 'a') {
        c.trouve = true; F.son.gain(); eclat(i, AGENT_DUO);
        if (trouvesDuo() >= 15) return finManche(true, S.phase === 'subite' ? 'Les 15 agents sont retrouvés en mort subite !' : 'Les 15 agents sont retrouvés avec ' + (S.jetons - 1) + ' tour' + (S.jetons - 1 > 1 ? 's' : '') + ' d\'avance !');
        if (S.phase === 'devine' && restantDuo(S.tour) === 0) return finTour('Tous les agents de ' + nomsDe(S.cotes[S.tour].joueurs) + ' sont trouvés !');
        majTel();
        return;
      }
      // passant
      if (S.phase === 'subite') { F.son.buzz(); c.neutre[cote] = true; S.traitreVu = -1; return finManche(false, 'Mort subite : « ' + c.mot + ' » n\'était qu\'un passant.'); }
      c.neutre[cote] = true; F.son.perte();
      finTour('« ' + c.mot + ' » : un passant 🚶. Tour fini.');
    }

    function passer(P) {
      if (!devineur(P) || S.devines < 1 || S.phase === 'subite' || S.attente) return;
      finTour(P.nom + ' s\'arrête là.');
    }

    function finTour(message) {
      S.phase = 'pause'; S.attente = true;
      S.message = { texte: message, t0: F.t };
      nouvelleCle();
      majTel();
      F.attendre(1.8).then(function () {
        if (L.arrete) return;
        S.attente = false; S.indice = null; S.message = null;
        if (S.mode === 'equipes') { S.tour = 1 - S.tour; S.phase = 'indice'; }
        else {
          S.jetons--;
          if (S.jetons <= 0) { S.phase = 'subite'; S.indice = null; }
          else {
            S.phase = 'indice';
            var suivant = 1 - S.tour;
            if (restantDuo(suivant) > 0) S.tour = suivant;
          }
        }
        nouvelleCle();
        annoncerTour();
        majTel();
      });
    }

    function finManche(gagnant, raison) {
      S.phase = 'fin'; S.indice = null; S.message = null; S.attente = false; S.gagnant = gagnant; S.raison = raison; S.finT = F.t;
      if (S.mode === 'equipes') { S.score[gagnant]++; F.son.fanfare(); }
      else if (gagnant) { S.score[0]++; F.son.fanfare(); } else { S.score[1]++; F.son.perte(); }
      nouvelleCle();
      majTel();
    }

    function rejouer() {
      if (S.phase !== 'fin') return;
      debutManche();
    }

    // ---------- Dessin ----------
    function texteAjuste(c, txt, x, y, largeur, taille, couleur, poids) {
      c.font = (poids || 700) + ' ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, poids: poids || 700 });
    }

    // Silhouette d'espion (chapeau + col relevé), centrée en (x, y), hauteur ~ 2.2 r.
    function espion(c, x, y, r, couleur) {
      c.fillStyle = couleur;
      c.beginPath(); c.ellipse(x, y + r * 1.25, r * 1.25, r * 0.7, 0, Math.PI, 0); c.fill();
      c.beginPath(); c.arc(x, y + r * 0.05, r * 0.5, 0, 7); c.fill();
      c.beginPath(); c.ellipse(x, y - r * 0.35, r * 0.95, r * 0.18, 0, 0, 7); c.fill();
      F.rr(c, x - r * 0.52, y - r * 0.95, r * 1.04, r * 0.62, r * 0.18); c.fill();
    }
    function passant(c, x, y, r, couleur) {
      c.fillStyle = couleur;
      c.beginPath(); c.arc(x, y - r * 0.35, r * 0.42, 0, 7); c.fill();
      c.beginPath(); c.ellipse(x, y + r * 1.1, r * 1.05, r * 0.95, 0, Math.PI, 0); c.fill();
    }
    function crane(c, x, y, r) {
      c.fillStyle = '#e9e2d0';
      c.beginPath(); c.arc(x, y - r * 0.15, r * 0.75, 0, 7); c.fill();
      F.rr(c, x - r * 0.42, y + r * 0.3, r * 0.84, r * 0.5, r * 0.12); c.fill();
      c.fillStyle = TRAITRE;
      c.beginPath(); c.arc(x - r * 0.3, y - r * 0.15, r * 0.2, 0, 7); c.arc(x + r * 0.3, y - r * 0.15, r * 0.2, 0, 7); c.fill();
      c.fillRect(x - r * 0.06, y + r * 0.45, r * 0.12, r * 0.35);
    }

    function couleurVisible(carte) {
      if (S.mode === 'equipes') return carte.type === 0 || carte.type === 1 ? EQUIPES[carte.type].couleur : carte.type === 't' ? TRAITRE : PASSANT;
      return carte.trouve ? AGENT_DUO : carte.revele ? TRAITRE : null;
    }

    function dessinerCarte(c, i) {
      var k = S.cartes[i], x = X0 + (i % 5) * (CW + GX), y = Y0 + Math.floor(i / 5) * (CH + GY);
      var revele = S.mode === 'equipes' ? k.revele : (k.trouve || k.revele);
      var p = revele ? F.borne((F.t - k.t0) * F.V / 0.5, 0, 1) : 1;
      var montre = revele && p >= 0.5;
      var sx = revele ? Math.abs(Math.cos(p * Math.PI)) : 1;
      var fin = S.phase === 'fin';
      // Propositions en cours (contour + pastilles des joueurs)
      var props = L.joueurs.filter(function (P) { return P.prop === i; });
      c.save();
      c.translate(x + CW / 2, y + CH / 2);
      if (props.length && !revele) { var pul = 1 + 0.03 * Math.sin(F.t * 8); c.scale(pul, pul); }
      c.scale(Math.max(0.02, sx), 1);
      c.fillStyle = 'rgba(0,0,0,.35)'; F.rr(c, -CW / 2 + 3, -CH / 2 + 6, CW, CH, 14); c.fill();
      if (montre) {
        var col = couleurVisible(k);
        c.fillStyle = col; F.rr(c, -CW / 2, -CH / 2, CW, CH, 14); c.fill();
        c.save(); F.rr(c, -CW / 2, -CH / 2, CW, CH, 14); c.clip();
        if (col === TRAITRE) crane(c, 0, -10, 34);
        else if (col === PASSANT) passant(c, 0, -14, 34, 'rgba(60,45,20,.45)');
        else espion(c, 0, -12, 32, 'rgba(0,0,0,.35)');
        c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(-CW / 2, CH / 2 - 34, CW, 34);
        c.restore();
        texteAjuste(c, k.mot, 0, CH / 2 - 17, CW - 24, 22, col === TRAITRE ? '#ff8a80' : CREME, 700);
      } else {
        c.fillStyle = CARTE_FOND; F.rr(c, -CW / 2, -CH / 2, CW, CH, 14); c.fill();
        c.strokeStyle = 'rgba(80,60,30,.25)'; c.lineWidth = 2; F.rr(c, -CW / 2 + 8, -CH / 2 + 8, CW - 16, CH - 16, 9); c.stroke();
        // Duo : passants déjà repérés d'un côté (bande à gauche pour le côté 1, à droite pour le côté 2)
        if (S.mode === 'duo') {
          [0, 1].forEach(function (cote) {
            if (!k.neutre[cote]) return;
            c.fillStyle = 'rgba(120,105,75,.55)';
            if (k.neutre[0] && k.neutre[1]) { F.rr(c, -CW / 2, -CH / 2, CW, CH, 14); c.fill(); }
            else { c.fillRect(cote === 0 ? -CW / 2 + 8 : CW / 2 - 40, -CH / 2 + 8, 32, CH - 16); }
            passant(c, cote === 0 ? -CW / 2 + 24 : CW / 2 - 24, -6, 11, 'rgba(255,255,255,.85)');
          });
        }
        // Fin de manche : on dévoile la carte secrète en fond
        if (fin && S.mode === 'equipes') {
          c.globalAlpha = 0.85; c.fillStyle = couleurVisible(k); F.rr(c, -CW / 2, -CH / 2, CW, CH, 14); c.fill(); c.globalAlpha = 1;
          c.fillStyle = 'rgba(255,255,255,.75)'; F.rr(c, -CW / 2 + 14, -CH / 2 + 30, CW - 28, 56, 10); c.fill();
        } else if (fin && S.mode === 'duo') {
          [0, 1].forEach(function (cote) {
            var t = k.cles[cote]; if (t === 'n') return;
            c.fillStyle = t === 'a' ? AGENT_DUO : TRAITRE; c.globalAlpha = 0.9;
            F.rr(c, cote === 0 ? -CW / 2 : 0, -CH / 2, CW / 2, CH, 14); c.fill(); c.globalAlpha = 1;
          });
          c.fillStyle = 'rgba(255,255,255,.8)'; F.rr(c, -CW / 2 + 14, -CH / 2 + 30, CW - 28, 56, 10); c.fill();
        }
        texteAjuste(c, k.mot, 0, 2, CW - 36, 38, CARTE_ENCRE, 700);
        if (props.length) {
          c.strokeStyle = props[0].couleur; c.lineWidth = 7; F.rr(c, -CW / 2 - 2, -CH / 2 - 2, CW + 4, CH + 4, 15); c.stroke();
          props.forEach(function (P, n) {
            c.fillStyle = P.couleur; c.beginPath(); c.arc(CW / 2 - 18 - n * 26, -CH / 2 + 18, 11, 0, 7); c.fill();
            c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
          });
        }
      }
      c.restore();
      if (fin && S.traitreVu === i) {
        c.strokeStyle = ROUGE; c.lineWidth = 6; F.rr(c, x - 4, y - 4, CW + 8, CH + 8, 16); c.stroke();
      }
    }

    function panneauEquipe(c, q, x) {
      var E = EQUIPES[q], e = S.equipes[q], actif = S.tour === q && S.phase !== 'fin';
      c.fillStyle = actif ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.04)'; F.rr(c, x, 18, 470, 164, 20); c.fill();
      c.strokeStyle = E.couleur; c.lineWidth = actif ? 5 : 2; F.rr(c, x, 18, 470, 164, 20); c.stroke();
      c.fillStyle = E.couleur; F.rr(c, x + 18, 36, 112, 128, 16); c.fill();
      espion(c, x + 74, 72, 26, 'rgba(0,0,0,.3)');
      F.texte(c, String(e.reste), x + 74, 132, 46, '#14110c', { contour: false });
      texteAjuste(c, E.emoji + ' ' + E.nom, x + 300, 50, 300, 36, E.couleur);
      F.texte(c, 'agent' + (e.reste > 1 ? 's' : '') + ' à trouver · ' + S.score[q] + ' manche' + (S.score[q] > 1 ? 's' : ''), x + 300, 86, 20, 'rgba(243,236,220,.7)', { contour: false, poids: 600 });
      var chef = chefDe(q);
      texteAjuste(c, '🎩 ' + chef.nom + (L.connecte(chef) ? '' : ' 📵'), x + 300, 118, 310, 24, CREME, 700);
      var autres = e.joueurs.filter(function (P) { return P !== chef; }).map(function (P) { return P.nom + (L.connecte(P) ? '' : ' 📵'); }).join(' · ');
      texteAjuste(c, autres || '(personne)', x + 300, 150, 310, 22, 'rgba(243,236,220,.85)', 600);
    }

    function centre(c, couleur, attenteTexte) {
      var x = 530, w = 540;
      c.fillStyle = 'rgba(0,0,0,.3)'; F.rr(c, x, 18, w, 164, 20); c.fill();
      if (resultat(c)) return;
      if (S.message) {
        texteAjuste(c, S.message.texte, 800, 100, w - 40, 32, CREME);
      } else if (S.indice) {
        var a = F.borne((F.t - S.indice.t0) * F.V / 0.35, 0, 1), sc = F.ease.back(a);
        F.texte(c, 'Indice', 800, 42, 20, 'rgba(243,236,220,.6)', { contour: false, poids: 600 });
        c.save(); c.translate(800, 92); c.scale(sc, sc);
        c.font = '700 54px ' + F.POLICE;
        var mw = Math.min(380, c.measureText(S.indice.mot).width);
        texteAjuste(c, S.indice.mot, -36, 0, 380, 54, CREME);
        c.fillStyle = couleur; F.rr(c, mw / 2 - 18, -32, 64, 64, 14); c.fill();
        F.texte(c, texteN(S.indice.n), mw / 2 + 14, 2, 42, '#14110c', { contour: false });
        c.restore();
        var info = S.mode === 'equipes'
          ? (S.essais === Infinity ? 'essais illimités' : 'encore ' + S.essais + ' essai' + (S.essais > 1 ? 's' : '') + ' au maximum')
          : 'tant qu\'on trouve des agents, on continue';
        F.texte(c, info, 800, 150, 22, 'rgba(243,236,220,.75)', { contour: false, poids: 600 });
      } else {
        var pts = '...'.slice(0, 1 + Math.floor(F.t * 2) % 3);
        texteAjuste(c, attenteTexte + pts, 800, 100, w - 40, 30, CREME);
      }
    }

    function hautEquipes(c) {
      panneauEquipe(c, 0, 40);
      panneauEquipe(c, 1, 1090);
      var E = EQUIPES[S.tour];
      centre(c, E.couleur, S.phase === 'fin' ? (EQUIPES[S.gagnant].emoji + ' ' + EQUIPES[S.gagnant].nom + ' gagne') : 'Le chef ' + E.nom + ' réfléchit');
    }

    function hautDuo(c) {
      // À gauche : les agents trouvés ; à droite : les tours restants.
      c.fillStyle = 'rgba(255,255,255,.05)'; F.rr(c, 40, 18, 470, 164, 20); c.fill();
      c.strokeStyle = AGENT_DUO; c.lineWidth = 2; F.rr(c, 40, 18, 470, 164, 20); c.stroke();
      F.texte(c, '🕵️ Agents retrouvés', 275, 46, 26, AGENT_DUO, { contour: false });
      var n = trouvesDuo();
      for (var i = 0; i < 15; i++) {
        var px = 78 + (i % 8) * 56, py = 88 + Math.floor(i / 8) * 54;
        espion(c, px, py, 18, i < n ? AGENT_DUO : 'rgba(255,255,255,.14)');
      }
      F.texte(c, n + '/15', 470, 142, 26, CREME, { contour: false });
      c.fillStyle = 'rgba(255,255,255,.05)'; F.rr(c, 1090, 18, 470, 164, 20); c.fill();
      c.strokeStyle = OR; c.lineWidth = 2; F.rr(c, 1090, 18, 470, 164, 20); c.stroke();
      F.texte(c, S.phase === 'subite' ? '⏰ Mort subite !' : '⏳ Tours restants', 1325, 46, 26, S.phase === 'subite' ? ROUGE : OR, { contour: false });
      var total = window.INDICES_JETONS || 9;
      for (var j = 0; j < total; j++) {
        var on = j < S.jetons, jx = 1130 + j * 48, jy = 98;
        c.fillStyle = on ? OR : 'rgba(255,255,255,.12)';
        c.beginPath(); c.moveTo(jx - 16, jy - 24); c.lineTo(jx + 16, jy - 24); c.lineTo(jx, jy); c.lineTo(jx + 16, jy + 24); c.lineTo(jx - 16, jy + 24); c.lineTo(jx, jy); c.closePath(); c.fill();
      }
      var noms = S.cotes.map(function (cote) { return nomsDe(cote.joueurs); });
      texteAjuste(c, '◧ ' + noms[0] + '   ·   ' + noms[1] + ' ◨', 1325, 152, 430, 22, 'rgba(243,236,220,.8)', 600);
      var att = S.phase === 'fin' ? (S.gagnant ? '🏆 Mission réussie' : '💥 Mission ratée') : S.phase === 'subite' ? 'Touchez les agents de l\'autre' : nomsDe(S.cotes[S.tour].joueurs) + ' cherche un indice';
      centre(c, AGENT_DUO, att);
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var age = (F.t - b.t0) * F.V;
      if (age > b.duree) { S.banniere = null; return; }
      var a = age < 0.3 ? age / 0.3 : age > b.duree - 0.4 ? (b.duree - age) / 0.4 : 1;
      c.save(); c.globalAlpha = Math.max(0, a);
      c.fillStyle = 'rgba(10,12,20,.82)'; c.fillRect(0, 380, 1600, 150);
      c.fillStyle = b.couleur; c.fillRect(0, 380, 1600, 6); c.fillRect(0, 524, 1600, 6);
      texteAjuste(c, b.texte, 800, 435, 1400, 60, b.couleur);
      texteAjuste(c, b.sous, 800, 490, 1400, 30, CREME, 600);
      c.restore();
    }

    function resultat(c) {
      if (S.phase !== 'fin') return false;
      var age = (F.t - S.finT) * F.V, a = F.borne((age - 0.5) / 0.4, 0, 1);
      var col = S.mode === 'equipes' ? EQUIPES[S.gagnant].couleur : S.gagnant ? AGENT_DUO : ROUGE;
      var titre = S.mode === 'equipes' ? EQUIPES[S.gagnant].emoji + ' ' + EQUIPES[S.gagnant].nom + ' gagne !' : S.gagnant ? '🏆 Mission réussie !' : '💥 Mission ratée…';
      c.save(); c.globalAlpha = a;
      c.strokeStyle = col; c.lineWidth = 5; F.rr(c, 530, 18, 540, 164, 20); c.stroke();
      texteAjuste(c, titre, 800, 62, 500, 50, col);
      texteAjuste(c, S.raison, 800, 112, 500, 24, CREME, 600);
      F.texte(c, 'Nouvelle manche ou menu sur le téléphone', 800, 152, 20, 'rgba(243,236,220,.65)', { contour: false, poids: 600 });
      c.restore();
      if (S.mode === 'equipes' || S.gagnant) {
        if (Math.random() < 0.3 * a) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([col, OR, CREME]), forme: 'confetti' });
      }
      return true;
    }

    function fond(c) {
      var g = c.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#1b2030'); g.addColorStop(1, '#0c0e15');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      // Lampe de bureau au-dessus de la table
      var r = c.createRadialGradient(800, 520, 50, 800, 520, 800);
      r.addColorStop(0, 'rgba(242,193,78,.10)'); r.addColorStop(1, 'rgba(242,193,78,0)');
      c.fillStyle = r; c.fillRect(0, 0, 1600, 900);
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      F.virtuel(c, W, H, NUIT);
      fond(c);
      if (!S.mode) {
        F.texte(c, '🕵️ Mots Espions', 800, 330, 84, CREME, { contour: false });
        F.texte(c, L.joueurs.length >= 4 ? L.joueurs[0].nom + ' choisit le mode de jeu sur son téléphone…' : 'Préparation de la mission…', 800, 430, 34, 'rgba(243,236,220,.75)', { contour: false, poids: 600 });
        F.texte(c, 'Faites deviner vos agents avec un seul mot. Évitez le traître ☠ !', 800, 500, 28, OR, { contour: false, poids: 600 });
        c.restore();
        return;
      }
      if (S.mode === 'equipes') hautEquipes(c); else hautDuo(c);
      for (var i = 0; i < 25; i++) dessinerCarte(c, i);
      var aide = S.mode === 'equipes'
        ? 'Le chef voit la carte secrète sur son téléphone · ses coéquipiers touchent les mots · ☠ = défaite immédiate'
        : 'Chacun voit sa propre carte secrète (9 agents, 3 traîtres) · 🚶 = passant repéré de ce côté · Manche ' + S.manche + ' · ' + S.score[0] + ' réussie' + (S.score[0] > 1 ? 's' : '');
      F.texte(c, aide, 800, 878, 20, 'rgba(243,236,220,.55)', { contour: false, poids: 600 });
      S.particules.dessiner(c);
      banniereDessin(c);
      c.restore();
    }

    L.initialiser({ eq: 0, prop: -1, erreur: '' });
    choisirMode();

    F.indicesEtat = function () { return S; };

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || !m || m.t !== 'ix' || !S.mode) return;
        if (m.a === 'indice') recevoirIndice(P, m);
        else if (m.a === 'prop' && m.cle === S.cle) proposer(P, +m.i);
        else if (m.a === 'valider' && m.cle === S.cle) valider(P, +m.i);
        else if (m.a === 'passer' && m.cle === S.cle) passer(P);
        else if (m.a === 'rejouer') rejouer();
        else if (m.a === 'menu' && S.phase === 'fin') api.quitter();
        else majTel();
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) { if (S.mode) majTel(); else L.arrivee(j); }
        else L.arrivee(j, { emoji: '🕵️', titre: 'Mission en cours', texte: 'Regarde la télé ! Tu joueras à la prochaine partie.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.viderAnims(); F.musique(null); }
    };
  }

  Console.ajouterJeu({
    id: 'indices', nom: 'Mots Espions', emoji: '🕵️', fond: 'linear-gradient(135deg,#2b3350,#ff7a3d)',
    description: 'Le jeu d\'indices : 25 mots sur la télé, la carte secrète des agents sur le téléphone. Un seul mot pour en faire deviner plusieurs, sans tomber sur le traître ! En duo coopératif ou en deux équipes.',
    min: 2, max: 8, perso: true, barre: false, creer: creer
  });
})(Fiesta);
