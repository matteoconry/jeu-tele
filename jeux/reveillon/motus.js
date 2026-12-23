/*
 * Le Réveillon Fou, 5 h · Le Mot Mystère (3 contre 3, jeu original).
 * Un mot à trouver, première lettre donnée. Les équipes proposent chacune leur tour :
 * 🟥 lettre bien placée, 🟡 lettre présente mais mal placée. La première qui trouve gagne la manche.
 * 3 manches gagnantes. Un seul joueur par équipe écrit, les autres l'aident à voix haute.
 */
(function () {
  'use strict';
  var D = RF_DECOR;
  var ESSAIS = 8, DELAI = 45, BLEU = '#1d4e89', ROUGE = '#e63946', JAUNE = '#f6c453';
  // Mots à trouver (6 ou 7 lettres, sans accent, tous présents dans jeux/mots/mots.txt).
  var MOTS = [
    'CADEAU', 'RENNES', 'ETOILE', 'FLOCON', 'CHALET', 'LUTINS', 'BONNET', 'ECHARPE', 'MARRONS', 'HUITRES', 'GATEAU',
    'BISCUIT', 'BONBON', 'NOUGAT', 'CRECHE', 'BERGER', 'MOUTON', 'VEILLEE', 'MINUIT', 'REVEIL', 'PAQUET', 'PAPIER',
    'CARTON', 'POUPEE', 'CAMION', 'BALLON', 'GLACON', 'TEMPETE', 'SOLEIL', 'PLANETE', 'CHATEAU', 'MAISON', 'JARDIN',
    'CUISINE', 'CHAMBRE', 'FENETRE', 'GRENIER', 'GARAGE', 'TOITURE', 'VOISIN', 'FAMILLE', 'COUSIN', 'COUSINE',
    'ENFANT', 'FROMAGE', 'GAUFRE', 'CAROTTE', 'TOMATE', 'POIREAU', 'OIGNON', 'CITRON', 'BANANE', 'CERISE', 'FRAISE',
    'ANANAS', 'RAISIN', 'ABRICOT', 'SALADE', 'POULET', 'JAMBON', 'TARTINE', 'THEIERE', 'COUTEAU', 'MUSIQUE',
    'CHANSON', 'GUITARE', 'VIOLON', 'TAMBOUR', 'DANSEUR', 'CINEMA', 'THEATRE', 'CIRQUE', 'PIRATE', 'DRAGON',
    'SORCIER', 'FANTOME', 'MONSTRE', 'LICORNE', 'GIRAFE', 'RENARD', 'MANCHOT', 'DAUPHIN', 'BALEINE', 'REQUIN',
    'TORTUE', 'CHEVAL', 'COCHON', 'CANARD', 'POUSSIN', 'ABEILLE', 'FOURMI', 'CRAYON', 'CAHIER', 'MAITRE', 'TABLEAU',
    'CAMERA', 'VOITURE', 'BATEAU', 'VOYAGE', 'VALISE', 'RIVIERE', 'PRAIRIE', 'VILLAGE', 'MARCHE', 'FACTEUR',
    'POMPIER', 'DOCTEUR', 'PEINTRE', 'SPORTIF', 'TENNIS', 'COURSE', 'TROPHEE', 'MIROIR', 'PEIGNE', 'PYJAMA',
    'CHAPEAU', 'MONTRE', 'COLLIER', 'TRESOR', 'BILLET', 'SECRET', 'MYSTERE', 'ENIGME', 'BOISSON'
  ];

  // Dictionnaire partagé avec « Mots en duel » (chargé une seule fois).
  var dico = null, dicoPromesse = null;
  function chargerDico() {
    if (dicoPromesse) return dicoPromesse;
    dicoPromesse = fetch('jeux/mots/mots.txt?v=1').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (txt) {
        var s = new Set(), avant = '', lignes = txt.split('\n');
        for (var i = 0; i < lignes.length; i++) { var l = lignes[i]; if (!l) continue; avant = avant.slice(0, parseInt(l.charAt(0), 36)) + l.slice(1); s.add(avant); }
        dico = s; return s;
      });
    dicoPromesse.catch(function () { dicoPromesse = null; });
    return dicoPromesse;
  }
  function normaliser(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '');
  }
  // 2 = bien placée, 1 = mal placée, 0 = absente (règle classique : chaque lettre du mot ne sert qu'une fois)
  function evaluer(prop, mot) {
    var n = mot.length, res = [], reste = {};
    for (var i = 0; i < n; i++) { if (prop[i] === mot[i]) res[i] = 2; else { res[i] = 0; reste[mot[i]] = (reste[mot[i]] || 0) + 1; } }
    for (i = 0; i < n; i++) if (res[i] !== 2 && reste[prop[i]]) { res[i] = 1; reste[prop[i]]--; }
    return res;
  }
  function compatible(w, lignes) {
    for (var k = 0; k < lignes.length; k++) {
      var L = lignes[k]; if (!L.mot) continue;
      var r = evaluer(L.mot, w);
      for (var i = 0; i < r.length; i++) if (r[i] !== L.res[i]) return false;
    }
    return true;
  }

  RF.definir('motus', {
    nom: 'Le Mot Mystère', emoji: '🔤', format: 'equipes',
    regle: 'Trouvez le mot ! La première lettre est donnée. Chaque équipe propose un mot à son tour : 🟥 lettre bien placée, 🟡 lettre mal placée. Un seul joueur écrit, les autres l\'aident à voix haute. 3 manches gagnantes.',
    regleCourte: 'Trouvez le mot ! La première lettre est donnée. Chaque équipe propose un mot à son tour : 🟥 lettre bien placée, 🟡 lettre mal placée. Un seul joueur écrit, les autres l\'aident à voix haute. 2 manches gagnantes.',
    voixCourte: true,
    points: '100 points chacun par manche gagnée, 200 de plus pour l\'équipe victorieuse',
    creer: function (R) {
      var GAGNE = R.court ? 2 : 3, MAXMOTS = R.court ? 5 : 9;
      var E = R.equipes, phase = 'intro', tPhase = 0, tFin = 0, manche = 0, motsJoues = 0, victoires = [0, 0], debut = Math.random() < 0.5 ? 0 : 1;
      var mot = '', lignes = [], tourEq = 0, ecrivains = [null, null], rotation = [0, 0], message = '', gen = 0, tRevele = 0;
      chargerDico();
      function membres(e) { return e.membres.map(function (m) { return R.sieges[m]; }); }
      function humains(e) { return membres(e).filter(function (s) { return !R.estBot(s); }); }
      function choisirEcrivain(k) {
        var h = humains(E[k]);
        if (!h.length) return membres(E[k])[rotation[k] % 3];
        var pref = h.filter(function (s) { return !s.aide; });
        var l = pref.length ? pref : h;
        return l[rotation[k] % l.length];
      }
      function motif() {
        var m = mot.charAt(0);
        for (var i = 1; i < mot.length; i++) {
          var trouve = lignes.some(function (L) { return L.res && L.res[i] === 2; });
          m += trouve ? mot.charAt(i) : '_';
        }
        return m;
      }
      function motifTexte() { return motif().split('').join(' '); }
      function nouveauMot() {
        motsJoues++;
        mot = R.piocher('motus', MOTS, 1)[0];
        lignes = []; message = '';
        tourEq = debut; debut = 1 - debut;
        rotation[0]++; rotation[1]++;
        phase = 'jeu'; tPhase = R.t;
        R.son('cloche');
        tour();
      }
      function finTour() { tourEq = 1 - tourEq; tour(); }
      function tour() {
        if (lignes.length >= ESSAIS) { personne(); return; }
        var g = ++gen, e = E[tourEq], ec = choisirEcrivain(tourEq);
        ecrivains[tourEq] = ec; tFin = R.t + DELAI;
        R.sieges.forEach(function (s) {
          var monEq = R.equipeDe(s) === e;
          if (s === ec && !R.estBot(s)) ecranEcrire(s);
          else if (monEq) R.ui(s, { emoji: '🗣️', titre: 'Aidez ' + ec.nom + ' !', texte: 'Dites-lui vos idées à voix haute. Le mot : ' + motifTexte() + ' (' + mot.length + ' lettres).' });
          else R.ui(s, { emoji: '👀', titre: 'À jouer : ' + e.nom, texte: 'Le mot : ' + motifTexte() + '. Préparez votre prochaine idée !' });
        });
        if (R.estBot(ec)) R.apres(R.hasard(5, 9), function () { if (g === gen) proposer(ec, motBot()); });
        R.apres(DELAI, function () { if (g === gen) { lignes.push({ eq: tourEq, mot: null }); message = '⌛ Temps écoulé pour ' + e.nom; R.son('faux'); suite(); } });
      }
      function ecranEcrire(s, erreur) {
        R.ui(s, { emoji: '✏️', titre: erreur || 'À toi d\'écrire !', texte: 'Le mot : ' + motifTexte() + ' (' + mot.length + ' lettres). Écoute ton équipe et propose un mot qui commence par ' + mot.charAt(0) + '.',
          saisie: { indice: mot.length + ' lettres, commence par ' + mot.charAt(0), bouton: 'Proposer', max: 12 }, fond: erreur ? 'linear-gradient(180deg,#4a1020,#6b1428)' : undefined });
      }
      function motBot() {
        var essai = lignes.filter(function (L) { return L.mot; }).length;
        var propres = MOTS.filter(function (w) { return w.length === mot.length && w[0] === mot[0] && compatible(w, lignes); });
        if (propres.length && Math.random() < 0.15 + essai * 0.1) return R.choisir(propres);
        if (dico) {
          var cands = [];
          dico.forEach(function (w) { if (w.length === mot.length && w[0] === mot[0] && cands.length < 4000) cands.push(w); });
          var bons = cands.filter(function (w) { return compatible(w, lignes); });
          if (bons.length) return R.choisir(bons);
        }
        return propres.length ? R.choisir(propres) : mot;
      }
      function proposer(s, texte) {
        if (phase !== 'jeu' || ecrivains[tourEq] !== s) return;
        var p = normaliser(texte);
        var err = p.length !== mot.length ? 'Il faut ' + mot.length + ' lettres !' : p[0] !== mot[0] ? 'Le mot commence par ' + mot[0] + ' !' : (dico && !dico.has(p)) ? '« ' + p + ' » n\'est pas dans le dictionnaire' : null;
        if (err) { if (!R.estBot(s)) { ecranEcrire(s, err); R.vibrer(s, 120); } return; }
        gen++;
        var res = evaluer(p, mot);
        lignes.push({ eq: tourEq, mot: p, res: res, t: R.t });
        message = '';
        R.son('pop');
        R.uiTous(function (o) { return { emoji: '🔤', titre: E[tourEq].nom + ' propose ' + p, texte: 'Regardez la télé !' }; });
        var gg = gen;
        R.apres(0.25 * mot.length + 0.6, function () {
          if (gg !== gen) return;
          if (res.every(function (v) { return v === 2; })) { gagneManche(tourEq); return; }
          R.son(res.some(function (v) { return v === 2; }) ? 'tic' : 'toc');
          suite();
        });
      }
      function suite() {
        if (lignes.length >= ESSAIS) { R.apres(1.2, function () { if (phase === 'jeu') personne(); }); gen++; return; }
        finTour();
      }
      function personne() {
        gen++;
        phase = 'revele'; tPhase = R.t; message = 'Personne n\'a trouvé : c\'était ' + mot + ' !';
        R.son('faux');
        R.uiTous({ emoji: '😮', titre: 'C\'était ' + mot, texte: 'Personne n\'a trouvé. On tire un nouveau mot !' });
        R.apres(5, function () { if (motsJoues >= MAXMOTS) finMatch(); else nouveauMot(); });
      }
      function gagneManche(k) {
        gen++;
        phase = 'revele'; tPhase = R.t; manche++; victoires[k]++;
        message = '🎉 ' + E[k].nom + ' trouvent ' + mot + ' !';
        membres(E[k]).forEach(function (s) { R.gagner(s, 100); });
        R.son('fanfare');
        R.sieges.forEach(function (s) {
          var ok = R.equipeDe(s) === E[k];
          R.ui(s, { emoji: ok ? '🏆' : '😅', titre: ok ? 'Manche gagnée ! +100' : 'Manche perdue', texte: 'Le mot était ' + mot + '. ' + E[0].nom + ' ' + victoires[0] + ' – ' + victoires[1] + ' ' + E[1].nom });
        });
        R.apres(6, function () { if (victoires[k] >= GAGNE || motsJoues >= MAXMOTS) finMatch(); else nouveauMot(); });
      }
      function finMatch() {
        phase = 'fin'; tPhase = R.t;
        var g = victoires[0] > victoires[1] ? 0 : victoires[1] > victoires[0] ? 1 : -1;
        message = g >= 0 ? '🏆 ' + E[g].nom + ' gagnent le Mot Mystère !' : 'Égalité !';
        if (g >= 0) membres(E[g]).forEach(function (s) { R.gagner(s, 200); });
        R.son(g >= 0 ? 'applaudir' : 'faux');
        R.sieges.forEach(function (s) {
          var ok = g >= 0 && R.equipeDe(s) === E[g];
          R.ui(s, { emoji: ok ? '🏆' : '🎄', titre: ok ? 'Victoire ! +200' : g < 0 ? 'Égalité' : 'Perdu…', texte: message });
        });
        R.apres(6, R.fin);
      }

      return {
        demarrer: function () {
          R.uiTous(function (s) { return { emoji: '🔤', titre: 'Le Mot Mystère', texte: 'Trouvez le mot en équipe ! 🟥 bien placée, 🟡 mal placée. Un seul joueur écrit, les autres l\'aident à voix haute.' }; });
          var attendre = function (n) { if (dico || n <= 0) nouveauMot(); else R.apres(1, function () { attendre(n - 1); }); };
          R.apres(6, function () { attendre(8); });
        },
        message: function (s, m) {
          if (m.t === 'choix' && m.id === 'ok' && m.texte) proposer(s, m.texte);
        },
        depart: function (s) {
          // L'écrivain part : le lutin prend le relais (ou un coéquipier) au tour suivant.
          if (phase === 'jeu' && ecrivains[tourEq] === s) { gen++; tour(); }
        },
        arrivee: function (s) {
          // Un joueur rejoint l'équipe qui joue alors qu'un lutin écrit : il reprend la main.
          if (phase === 'jeu' && R.equipeDe(s) === E[tourEq] && R.estBot(ecrivains[tourEq])) { gen++; tour(); }
        },
        sousTitre: function () { return manche + motsJoues > 0 ? E[0].nom + ' ' + victoires[0] + ' – ' + victoires[1] + ' ' + E[1].nom + ' · ' + GAGNE + ' manches gagnantes' : '3 contre 3'; },
        etatSiege: function (s) { return phase === 'jeu' && ecrivains[tourEq] === s ? '✏️' : null; },
        etat: function () { return { phase: phase, mot: mot, lignes: lignes.length, victoires: victoires.slice(), motsJoues: motsJoues }; },
        dessiner: function (c, t) {
          // Équipes de chaque côté
          E.forEach(function (e, k) {
            var x = k ? 1490 : 70, actif = phase === 'jeu' && tourEq === k;
            D.rr(c, x, 200, 360, 560, 28); c.fillStyle = D.alpha(e.couleur, actif ? 0.32 : 0.14); c.fill();
            c.strokeStyle = e.couleur; c.lineWidth = actif ? 6 : 3; c.stroke();
            D.texte(c, e.nom, x + 180, 250, 44, '#fff', { poids: 700, max: 330 });
            for (var v = 0; v < GAGNE; v++) D.etoile(c, x + 100 + v * 80, 320, 28, v < victoires[k] ? JAUNE : 'rgba(255,255,255,.18)');
            membres(e).forEach(function (s, n) {
              var y = 420 + n * 100, ec = phase === 'jeu' && ecrivains[k] === s;
              D.pion(c, x + 60, y, 34, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: R.estBot(s) });
              D.texte(c, R.nomCourt(s, 11), x + 110, y, 32, '#fff', { align: 'left', max: 200 });
              if (ec) D.texte(c, '✏️', x + 320, y, 36, '#fff');
            });
            if (actif) {
              var reste = Math.max(0, tFin - R.t);
              D.chrono(c, x + 180, 690, 46, reste / DELAI, Math.ceil(reste));
            }
          });
          // Grille
          var n = mot.length || 7, pas = 84, taille = 76, x0 = 960 - (n * pas) / 2 + (pas - taille) / 2, y0 = 168;
          if (phase === 'intro') {
            D.panneau(c, 480, 300, 960, 480, { titre: '🔤 Le Mot Mystère' });
            D.paragraphe(c, 'La première lettre est donnée. 🟥 = bien placée, 🟡 = mal placée. Un seul joueur écrit sur son téléphone, les autres l\'aident à voix haute. ' + GAGNE + ' manches gagnantes !', 960, 520, 860, 46, '#fff', { centre: true });
            return;
          }
          var connu = motif();
          for (var r = 0; r < ESSAIS; r++) {
            var L = lignes[r], y = y0 + r * pas;
            if (L) { c.fillStyle = E[L.eq].couleur; D.rr(c, x0 - 34, y + 10, 14, taille - 20, 7); c.fill(); }
            for (var i = 0; i < n; i++) {
              var x = x0 + i * pas, lettre = '', etat = -1;
              if (L && L.mot) {
                var vu = (R.t - L.t) > 0.25 * i || phase !== 'jeu';
                if (vu) { lettre = L.mot[i]; etat = L.res[i]; } else lettre = '';
              } else if (L && !L.mot) { lettre = i === 0 ? '⌛' : ''; }
              else if (r === lignes.length && phase === 'jeu') { lettre = connu[i] === '_' ? '.' : connu[i]; etat = -2; }
              c.fillStyle = etat === 2 ? ROUGE : BLEU;
              D.rr(c, x, y, taille, taille, 10); c.fill();
              c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.stroke();
              if (etat === 1) { c.fillStyle = JAUNE; c.beginPath(); c.arc(x + taille / 2, y + taille / 2, taille / 2 - 5, 0, Math.PI * 2); c.fill(); }
              if (lettre) D.texte(c, lettre, x + taille / 2, y + taille / 2 + 3, 50, etat === 1 ? '#1d2b53' : etat === -2 ? 'rgba(255,255,255,.75)' : '#fff', { poids: 700 });
            }
          }
          if (phase === 'revele' || phase === 'fin') {
            var yb = y0 + 2 * pas;
            D.panneau(c, 500, yb, 920, 300, {});
            D.texte(c, mot, 960, yb + 110, 110, JAUNE, { poids: 700, contour: 8 });
            D.texte(c, message, 960, yb + 220, 42, '#fff', { poids: 700, max: 860 });
          } else if (message) D.texte(c, message, 960, 872, 36, '#ff8fa3', { poids: 700 });
          if (phase === 'jeu') {
            var ec = ecrivains[tourEq];
            D.texte(c, 'À jouer : ' + E[tourEq].nom + (ec ? ' · ' + ec.nom + ' écrit' : ''), 960, 925, 40, E[tourEq].couleur, { poids: 700, max: 1000, contour: 5 });
          }
        },
        bandeau: true
      };
    }
  });
})();
