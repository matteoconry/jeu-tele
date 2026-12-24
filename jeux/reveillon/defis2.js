/*
 * Le Réveillon Fou : défis de 2 h à 7 h (baratineur, mimes, blind test, mini-jeux, montée du sapin, cadeaux).
 */
(function () {
  'use strict';
  var D = RF_DECOR;
  function initiale(s) { return s.nom.charAt(0).toUpperCase(); }
  function rangTxt(r) { return r === 1 ? '1er' : r + 'e'; }

  // =====================================================================
  // 2 h · Le baratineur (1 contre tous)
  // =====================================================================
  RF.definir('baratin', {
    nom: 'Le Baratineur', emoji: '🎤', format: 'tous',
    regle: 'Chacun reçoit une histoire toute prête sur son téléphone : VRAIE ou BARATIN (inventée). Raconte-la à ta façon, les autres votent : vrai ou baratin ?',
    regleCourte: '4 d\'entre vous reçoivent une histoire toute prête sur leur téléphone : VRAIE ou BARATIN (inventée). Raconte-la à ta façon, les autres votent : vrai ou baratin ?',
    voixCourte: true,
    points: '50 points par personne piégée, 50 par vote juste',
    creer: function (R) {
      // Version courte : 4 conteurs au lieu de 6, préparation et récit plus courts.
      var NB = R.court ? 4 : 6, PREPA = R.court ? 40 : 60, RECIT = R.court ? 35 : 45;
      var K = R.K, roles = {}, ordre = R.melanger([0, 1, 2, 3, 4, 5]), n = -1, phase = 'prepa', tFin = 0, votes = {}, prets = {}, tReveal = 0;
      var types = R.melanger(NB === 6 ? ['vrai', 'vrai', 'vrai', 'baratin', 'baratin', 'baratin'] : ['vrai', 'vrai', 'baratin', 'baratin']);
      var vraies = R.piocher('vrai', K.vrai, NB, function (x) { return x.titre; }), fausses = R.piocher('baratin', K.baratinRobots, NB, function (x) { return x.titre; });
      ordre.slice(0, NB).forEach(function (i, k) {
        var t = types[k];
        roles[R.sieges[i].i] = { type: t, histoire: t === 'vrai' ? vraies[k] : fausses[k] };
      });
      function conteur() { return R.sieges[ordre[n]]; }
      function ecranPrepa(s) {
        var r = roles[s.i];
        if (!r) return { emoji: '👂', titre: 'Cette fois, tu écoutes !', texte: 'Pas d\'histoire pour toi : écoute bien les conteurs et devine qui baratine.' };
        if (r.type === 'vrai') return { emoji: '🟢', titre: 'VRAI : ' + r.histoire.titre, texte: r.histoire.texte + ' Raconte-la avec tes mots, comme si tu y croyais à peine !', boutons: [{ id: 'pret', label: '👍 Je suis prêt' }], fond: 'linear-gradient(180deg,#0f3d2a,#14532d)' };
        return { emoji: '🔴', titre: 'BARATIN : ' + r.histoire.titre, texte: r.histoire.texte + ' C\'est faux, mais raconte-la comme si c\'était vrai ! Ajoute des détails à ta façon.', boutons: [{ id: 'pret', label: '👍 Je suis prêt' }], fond: 'linear-gradient(180deg,#4a1020,#6b1428)' };
      }
      function prepa() {
        phase = 'prepa'; tFin = R.t + PREPA; prets = {};
        R.sieges.forEach(function (s) { if (!roles[s.i]) prets[s.i] = true; });
        R.sieges.forEach(function (s) { R.ui(s, ecranPrepa(s)); });
        R.apres(PREPA, finPrepa);
      }
      var prepaFinie = false;
      function finPrepa() { if (prepaFinie) return; prepaFinie = true; suivant(); }
      function suivant() {
        n++;
        if (n >= NB) { R.fin(); return; }
        phase = 'raconte'; tFin = R.t + RECIT; votes = {};
        var c = conteur(), r = roles[c.i];
        R.son('cloche');
        R.sieges.forEach(function (s) {
          if (s === c) {
            var u = ecranPrepa(s); u.titre = 'À toi de raconter !'; u.texte = (r.type === 'vrai' ? '🟢 VRAI : ' : '🔴 BARATIN : ') + r.histoire.texte + ' Tu as ' + RECIT + ' secondes.';
            u.boutons = [{ id: 'fini', label: '✅ J\'ai fini' }]; R.ui(s, u);
          } else R.ui(s, { emoji: '👂', titre: 'Écoute ' + c.nom, texte: 'Vrai ou baratin ? Tu voteras juste après.' });
        });
        var nn = n;
        R.apres(R.estBot(c) ? 16 : RECIT, function () { if (n === nn) voter(); });
      }
      function voter() {
        if (phase !== 'raconte') return;
        phase = 'vote'; tFin = R.t + 15;
        var c = conteur(), r = roles[c.i];
        R.son('ding');
        R.sieges.forEach(function (s) {
          if (s === c) { R.attente(s, '🤞', 'Les autres votent…', 'Plus ils se trompent, plus tu gagnes !'); return; }
          R.ui(s, { emoji: '🤔', titre: c.nom + ' a dit…', texte: 'Cette histoire est-elle vraie ?', disposition: 'grille',
            boutons: [{ id: 'vrai', label: '🟢 VRAI', couleur: '#2ec27e' }, { id: 'baratin', label: '🔴 BARATIN', couleur: '#ff4d6d' }] });
          R.apres(R.hasard(2, 9), function () {
            if (phase === 'vote' && R.estBot(s) && votes[s.i] === undefined) vote(s, Math.random() < 0.55 ? r.type : (r.type === 'vrai' ? 'baratin' : 'vrai'));
          });
        });
        var nn = n;
        R.apres(15, function () { if (n === nn) reveler(); });
      }
      function vote(s, v) {
        if (phase !== 'vote' || votes[s.i] !== undefined || s === conteur()) return;
        votes[s.i] = v; R.son('toc');
        R.attente(s, v === 'vrai' ? '🟢' : '🔴', 'Tu as voté ' + v.toUpperCase(), 'Réponse dans un instant…');
        if (Object.keys(votes).length === 5) R.apres(0.6, reveler);
      }
      function reveler() {
        if (phase !== 'vote') return;
        phase = 'reveal'; tReveal = R.t;
        var c = conteur(), r = roles[c.i], pieges = 0;
        R.son('tambour');
        R.apres(2.3, function () {
          R.son(r.type === 'vrai' ? 'bon' : 'faux');
          R.sieges.forEach(function (s) {
            if (s === c) return;
            var v = votes[s.i];
            if (v === r.type) R.gagner(s, 50); else if (v) pieges++;
            R.ui(s, { emoji: v === r.type ? '🎉' : '😵', titre: v === r.type ? 'Bien vu ! +50' : (v ? 'Piégé !' : 'Pas de vote'), texte: 'C\'était ' + (r.type === 'vrai' ? 'VRAI' : 'du BARATIN') + ' !' });
          });
          if (pieges) R.gagner(c, pieges * 50);
          R.ui(c, { emoji: pieges ? '😎' : '🙃', titre: pieges ? pieges + ' piégé' + (pieges > 1 ? 's' : '') + ' ! +' + pieges * 50 : 'Personne n\'est tombé dans le panneau', texte: 'Bien joué pour ton histoire.' });
        });
        R.apres(8, suivant);
      }
      return {
        demarrer: function () { R.apres(0.5, prepa); },
        message: function (s, m) {
          if (m.t !== 'choix') return;
          if (phase === 'prepa' && m.id === 'pret') {
            prets[s.i] = true; R.attente(s, '👍', 'Prêt !', 'On attend les autres. Garde ton histoire en tête !');
            if (R.sieges.every(function (o) { return prets[o.i] || R.estBot(o); })) R.apres(1, finPrepa);
          } else if (phase === 'raconte' && m.id === 'fini' && s === conteur()) voter();
          else if (phase === 'vote' && (m.id === 'vrai' || m.id === 'baratin')) vote(s, m.id);
        },
        etatSiege: function (s) {
          if (phase === 'prepa') return prets[s.i] || R.estBot(s) ? '✓' : '…';
          if (phase === 'vote') return s === conteur() ? '🎤' : (votes[s.i] ? '✓' : '…');
          return n >= 0 && n < NB && s === conteur() ? '🎤' : null;
        },
        sousTitre: function () { return n >= 0 && n < NB ? 'Histoire ' + (n + 1) + ' / ' + NB : 'Préparation'; },
        etat: function () { return { n: n, phase: phase, votes: votes, roles: roles }; },
        dessiner: function (c, t) {
          var reste = Math.max(0, tFin - R.t);
          if (phase === 'prepa' || n < 0) {
            D.panneau(c, 260, 160, 1400, 760, { titre: 'Préparez vos histoires !' });
            D.chrono(c, 960, 420, 130, reste / PREPA, Math.ceil(reste));
            D.paragraphe(c, (NB < 6 ? NB + ' conteurs cette fois. ' : '') + 'Regardez votre téléphone en cachette : VRAI ou BARATIN ? Vous avez ' + (PREPA === 60 ? 'une minute' : PREPA + ' secondes') + ' pour préparer votre histoire.', 960, 680, 1200, 44, '#fff', { centre: true });
            return;
          }
          var cs = conteur(), r = roles[cs.i];
          D.pion(c, 330, 330, 120, cs.couleur, initiale(cs), { robot: R.estBot(cs), bonnet: true });
          D.texte(c, '🎤 ' + cs.nom, 330, 520, 54, '#fff', { poids: 700, max: 520 });
          D.panneau(c, 620, 150, 1150, 640, {});
          if (R.estBot(cs) && r.histoire && phase !== 'prepa') {
            D.texte(c, '« ' + r.histoire.titre + ' »', 1195, 230, 46, D.OR, { poids: 700, max: 1050 });
            D.paragraphe(c, r.histoire.texte, 1195, 470, 1040, 42, '#fff', { centre: true, maxLignes: 7 });
          } else {
            D.texte(c, phase === 'raconte' ? cs.nom + ' raconte une histoire…' : 'Alors, vrai ou baratin ?', 1195, 420, 56, '#fff', { poids: 700, max: 1050 });
          }
          if (phase === 'raconte') D.chrono(c, 330, 680, 80, reste / (R.estBot(cs) ? 16 : RECIT), Math.ceil(reste));
          if (phase === 'vote') { D.chrono(c, 330, 680, 80, reste / 15, Math.ceil(reste)); D.texte(c, 'Votez sur vos téléphones !', 1195, 720, 44, D.OR); }
          if (phase === 'reveal') {
            var p = (R.t - tReveal);
            if (p > 2.3) {
              var vrai = r.type === 'vrai', z = Math.min(1, (p - 2.3) / 0.25);
              c.save(); c.translate(1195, 470); c.rotate(-0.12); c.scale(2 - z, 2 - z); c.globalAlpha = z;
              D.rr(c, -330, -90, 660, 180, 24); c.lineWidth = 12; c.strokeStyle = vrai ? '#2ec27e' : '#ff4d6d'; c.stroke();
              D.texte(c, vrai ? 'VRAI !' : 'BARATIN !', 0, 4, 120, vrai ? '#2ec27e' : '#ff4d6d', { poids: 700 });
              c.restore(); c.globalAlpha = 1;
              var x = 760;
              Object.keys(votes).forEach(function (k) {
                var s = R.sieges[k], ok = votes[k] === r.type;
                D.pion(c, x, 700, 28, s.couleur, initiale(s), { robot: R.estBot(s) });
                D.texte(c, ok ? '✅' : '😵', x, 750, 30, '#fff'); x += 90;
              });
            }
          }
        }
      };
    }
  });

  // =====================================================================
  // 3 h · Mimes (3 contre 3)
  // =====================================================================
  RF.definir('mimes', {
    nom: 'Les Mimes', emoji: '🎭', format: 'equipes',
    regle: 'Comme le dessin, mais en mimant, sans un mot ni un bruit ! 60 secondes chacun, mot trouvé, mot suivant. L\'autre équipe voit le mot et surveille.',
    regleCourte: 'Comme le dessin, mais en mimant, sans un mot ni un bruit ! Deux mimes par équipe, 60 secondes chacun, mot trouvé, mot suivant. L\'autre équipe voit le mot et surveille.',
    points: '50 points pour l\'équipe par mot trouvé',
    creer: function (R) { return RF.faisDeviner(R, { mode: 'mime', mots: R.K.mimes, duree: 60, points: 50, tours: R.court ? 2 : 3 }); }
  });

  // =====================================================================
  // 4 h · Blind test (3 duos, différents de ceux du quiz)
  // =====================================================================
  var TITRES_EN_PLUS = {
    noel: ['Petit Papa Noël', 'Il est né le divin enfant', 'Les anges dans nos campagnes', 'Minuit, chrétiens', 'Vive le vent', 'Douce nuit', 'Mon beau sapin'],
    classique: ['Le Boléro', 'La Flûte enchantée', 'Carmina Burana', 'La Chevauchée des Walkyries', 'Casse-Noisette'],
    populaire: ['À la claire fontaine', 'Sur le pont d\'Avignon', 'Il était un petit navire', 'Une souris verte', 'Alouette']
  };
  RF.definir('blindtest', {
    nom: 'Blind test', emoji: '🎵', format: 'duos',
    regle: 'La télé joue une mélodie connue : chants de Noël, grands airs classiques, chansons de toujours. Le duo se concerte et touche le bon titre parmi 4.',
    points: '50 points chacun par bonne réponse',
    creer: function (R) {
      var A = RF_AIRS.blind;
      function cat(c, n) { return R.piocher('blind-' + c, A.filter(function (x) { return x.cat === c; }), n, function (x) { return x.titre; }); }
      var airs = R.court ? R.melanger(cat('noel', 1).concat(cat('classique', 3), cat('populaire', 2))) : R.melanger(cat('noel', 2).concat(cat('classique', 5), cat('populaire', 3)));
      var lecteur = null, enCours = null, minuteur = null;
      function jouer(air) {
        arreter();
        enCours = air;
        lecteur = R.S.jouerAir(air, { volume: 0.26 });
        // On rejoue en boucle tant que la question tourne.
        minuteur = setTimeout(function () { if (enCours === air) jouer(air); }, (lecteur.duree + 1.2) * 1000 / (R.VITESSE || 1));
      }
      function arreter() { clearTimeout(minuteur); if (lecteur) lecteur.arreter(); lecteur = null; enCours = null; }
      var q0 = RF.questionEquipes(R, {
        n: airs.length, delai: 30, points: 50, pBot: 0.6, emoji: '🎵', titreTel: 'Morceau',
        texteTel: function () { return 'Quel est ce morceau ?'; },
        obtenir: function (k) {
          var a = airs[k];
          var autres = A.filter(function (x) { return x.cat === a.cat && x.titre !== a.titre; }).map(function (x) { return x.titre; }).concat(TITRES_EN_PLUS[a.cat]);
          var choix = R.melanger([a.titre].concat(R.melanger(autres).slice(0, 3)));
          return { texte: 'Quel est ce morceau ?', choix: choix, bonne: choix.indexOf(a.titre), info: a.info, air: a };
        },
        surQuestion: function (q) { R.S.couperFond(true); jouer(q.air); },
        surReveler: function () { arreter(); },
        pause: function (oui, phase) { if (oui) arreter(); },
        dessinerCentre: function (c, q, phase, t, el) {
          if (phase === 'q') {
            for (var i = 0; i < 24; i++) {
              var h = enCours ? 30 + Math.abs(Math.sin(t * (3 + i * 0.37) + i)) * 130 : 10;
              D.rr(c, 560 + i * 34, 300 - h / 2, 22, h, 10); c.fillStyle = 'hsl(' + (i * 15 + t * 40) % 360 + ',80%,65%)'; c.fill();
            }
            D.texte(c, '♪ Quel est ce morceau ? ♪', 960, 410, 40, D.OR);
          } else {
            D.texte(c, q.air.titre, 960, 270, 62, '#80ed99', { poids: 700, max: 1300 });
            D.texte(c, q.air.info, 960, 350, 36, '#fff', { max: 1300 });
          }
        }
      });
      var finOrig = q0.fin;
      q0.fin = function () { arreter(); R.S.couperFond(false); if (finOrig) finOrig(); };
      return q0;
    }
  });

  // =====================================================================
  // 5 h · Les mini-jeux (3 contre 3) : moutons, intrus, ballon
  // =====================================================================
  RF.definir('minijeux', {
    nom: 'Les mini-jeux', emoji: '🎲', format: 'equipes',
    regle: '3 mini-jeux en équipe : compte les moutons, trouve l\'intrus et le ballon qui gonfle. L\'équipe qui gagne un mini-jeu marque pour tous ses joueurs.',
    points: '150 points chacun par mini-jeu gagné',
    creer: function (R) {
      var E = R.equipes, mj = -1, phase = 'attente', tPhase = 0, tFin = 0, st = {}, resultat = '';
      var JEUX = [
        { id: 'moutons', nom: 'Compte les moutons', emoji: '🐑', regle: 'Des moutons vont traverser l\'écran. Comptez-les ! Chacun donne son nombre, on fait la moyenne de l\'équipe. La plus proche gagne.' },
        { id: 'intrus', nom: 'Trouve l\'intrus', emoji: '🔍', regle: 'Une boule est différente des autres. Le premier qui touche son numéro fait gagner la manche à son équipe. Erreur = équipe bloquée 3 secondes. 3 manches.' },
        { id: 'ballon', nom: 'Le ballon', emoji: '🎈', regle: 'Chaque équipe gonfle son ballon à tour de rôle : 1, 2 ou 3 souffles, ou on s\'arrête. Il éclate à une limite secrète ! Le plus gros ballon encore entier gagne.' }
      ];
      function membres(e) { return e.membres.map(function (m) { return R.sieges[m]; }); }
      function suivant() {
        mj++;
        if (mj >= JEUX.length) { R.fin(); return; }
        var j = JEUX[mj];
        phase = 'intro'; tPhase = R.t; st = {}; resultat = '';
        R.son('cloche');
        R.uiTous(function (s) { return { emoji: j.emoji, titre: j.nom, texte: j.regle }; });
        R.apres(7, function () { lancer[j.id](); });
      }
      function gagne(eqs, txt) {
        phase = 'resultat'; tPhase = R.t; resultat = txt;
        eqs.forEach(function (e) { membres(e).forEach(function (s) { R.gagner(s, 150); }); });
        R.son(eqs.length ? 'fanfare' : 'faux');
        R.sieges.forEach(function (s) {
          var e = R.equipeDe(s), ok = eqs.indexOf(e) !== -1;
          R.ui(s, { emoji: ok ? '🏆' : '😅', titre: ok ? 'Gagné ! +150' : 'Perdu…', texte: txt });
        });
        R.apres(6, suivant);
      }
      var lancer = {
        moutons: function () {
          var n = 14 + Math.floor(Math.random() * 16);
          st = { n: n, liste: [], rep: {} };
          for (var k = 0; k < n; k++) st.liste.push({ t0: R.hasard(0, 9), v: R.hasard(550, 900), y: R.hasard(560, 900), saut: Math.random() < 0.3, s: R.hasard(0.8, 1.2) });
          phase = 'course'; tPhase = R.t;
          R.uiTous({ emoji: '🐑', titre: 'Comptez !', texte: 'Regardez la télé et comptez les moutons…' });
          R.apres(13, function () {
            phase = 'saisie'; tFin = R.t + 20;
            R.sieges.forEach(function (s) {
              R.ui(s, { emoji: '🐑', titre: 'Combien de moutons ?', saisie: { nombre: true, indice: 'Ton nombre', bouton: 'Valider', max: 3 } });
              R.apres(R.hasard(3, 12), function () { if (phase === 'saisie' && R.estBot(s) && st.rep[s.i] === undefined) repMoutons(s, Math.max(1, Math.round(n * (1 + (Math.random() * 2 - 1) * 0.2)))); });
            });
            R.apres(20, finMoutons);
          });
        },
        intrus: function () {
          st = { manche: 0, victoires: [0, 0], bloque: [0, 0] };
          mancheIntrus();
        },
        ballon: function () {
          st = { b: E.map(function () { return { souffles: 0, limite: 9 + Math.floor(Math.random() * 9), stop: false, eclate: false, ordre: 0 }; }), tourEq: Math.floor(Math.random() * 2), anim: 0 };
          tourBallon();
        }
      };
      // ----- moutons -----
      function repMoutons(s, v) {
        if (phase !== 'saisie' || st.rep[s.i] !== undefined) return;
        st.rep[s.i] = v; R.son('toc');
        R.attente(s, '🐑', v + ' moutons', 'C\'est noté !');
        if (Object.keys(st.rep).length === 6) R.apres(0.6, finMoutons);
      }
      function finMoutons() {
        if (phase !== 'saisie') return;
        st.moy = E.map(function (e) {
          var l = membres(e).filter(function (s) { return st.rep[s.i] !== undefined; }).map(function (s) { return st.rep[s.i]; });
          return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null;
        });
        var ec = st.moy.map(function (m) { return m === null ? 1e9 : Math.abs(m - st.n); });
        var g = ec[0] < ec[1] ? [E[0]] : ec[1] < ec[0] ? [E[1]] : (ec[0] < 1e9 ? E.slice() : []);
        gagne(g, 'Il y avait ' + st.n + ' moutons. ' + E.map(function (e, k) { return e.nom + ' : ' + (st.moy[k] === null ? '—' : String(Math.round(st.moy[k] * 10) / 10).replace('.', ',')); }).join(' · '));
      }
      // ----- intrus -----
      var COUL = ['#e63946', '#4cc9f0', '#2ec27e', '#ffd166', '#c77dff', '#ff70a6'];
      function mancheIntrus() {
        st.manche++;
        if (st.manche > 3 || st.victoires[0] >= 2 || st.victoires[1] >= 2) {
          var v = st.victoires;
          gagne(v[0] > v[1] ? [E[0]] : v[1] > v[0] ? [E[1]] : E.slice(), E[0].nom + ' ' + v[0] + ' – ' + v[1] + ' ' + E[1].nom);
          return;
        }
        var c1 = R.choisir(COUL), c2 = R.choisir(COUL.filter(function (x) { return x !== c1; }).concat(['#ffffff']));
        var motif = R.choisir(['raies', 'pois', 'etoile', 'zigzag']);
        var base = { c1: c1, c2: c2, motif: motif, raies: motif === 'pois' ? 6 : motif === 'raies' ? 3 : 1, chapeau: '#f6c453', rot: 0 };
        var diff = JSON.parse(JSON.stringify(base));
        var type = R.choisir(['nombre', 'chapeau', 'couleur']);
        if (type === 'nombre') { if (motif === 'etoile') diff.rot = Math.PI / 5; else if (motif === 'zigzag') diff.raies = 1.8; else diff.raies = base.raies - 1; }
        else if (type === 'chapeau') diff.chapeau = '#c0c7d6';
        else diff.c2 = R.choisir(COUL.filter(function (x) { return x !== c1 && x !== c2; }));
        st.base = base; st.diff = diff; st.intrus = Math.floor(Math.random() * 12); st.gagnant = null; st.bloque = [0, 0];
        phase = 'cherche'; tFin = R.t + 35;
        R.sieges.forEach(function (s) {
          R.ui(s, { emoji: '🔍', titre: 'Manche ' + st.manche + ' : quel numéro ?', texte: 'Touche le numéro de la boule différente.', disposition: 'trois',
            boutons: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (k) { return { id: 'n' + (k - 1), label: String(k) }; }) });
        });
        E.forEach(function (e) {
          if (membres(e).some(function (s) { return !R.estBot(s); })) return;
          var m = st.manche, essai = function () {
            if (phase !== 'cherche' || st.manche !== m) return;
            var s = R.choisir(membres(e));
            reponseIntrus(s, Math.random() < 0.6 ? st.intrus : Math.floor(Math.random() * 12));
            R.apres(R.hasard(4, 8), essai);
          };
          R.apres(R.hasard(6, 14), essai);
        });
        var mm = st.manche;
        R.apres(35, function () { if (phase === 'cherche' && st.manche === mm) { phase = 'vu'; st.gagnant = null; R.son('faux'); R.apres(3, mancheIntrus); } });
      }
      function reponseIntrus(s, k) {
        if (phase !== 'cherche') return;
        var e = R.equipeDe(s);
        if (R.t < st.bloque[e.i]) return;
        if (k === st.intrus) {
          phase = 'vu'; st.gagnant = e; st.victoires[e.i]++; R.son('bon');
          R.uiTous(function (o) { return { emoji: R.equipeDe(o) === e ? '🎉' : '😬', titre: s.nom + ' a trouvé !', texte: 'C\'était la boule n° ' + (k + 1) + '. Manche pour ' + e.nom + '.' }; });
          R.apres(3.5, mancheIntrus);
        } else {
          st.bloque[e.i] = R.t + 3; R.son('faux');
          membres(e).forEach(function (o) { R.vibrer(o, 200); });
          R.toast(e.nom + ' : raté (n° ' + (k + 1) + '), bloqués 3 s');
        }
      }
      // ----- ballon -----
      function tourBallon() {
        var b = st.b;
        if (b.every(function (x) { return x.stop || x.eclate; })) {
          var t0 = b[0].eclate ? -1 : b[0].souffles, t1 = b[1].eclate ? -1 : b[1].souffles;
          var g = t0 > t1 ? [E[0]] : t1 > t0 ? [E[1]] : (t0 >= 0 ? E.slice() : []);
          gagne(g, E.map(function (e, k) { return e.nom + ' : ' + (b[k].eclate ? 'éclaté 💥' : b[k].souffles + ' souffles'); }).join(' · '));
          return;
        }
        // équipe suivante encore en jeu
        if (b[st.tourEq].stop || b[st.tourEq].eclate) st.tourEq = 1 - st.tourEq;
        var e = E[st.tourEq], bb = b[st.tourEq], s = R.sieges[e.membres[bb.ordre % 3]];
        bb.ordre++;
        st.actif = s; phase = 'souffle'; tFin = R.t + 20; st.tour = (st.tour || 0) + 1; var tt = st.tour;
        R.sieges.forEach(function (o) {
          if (o === s) R.ui(o, { emoji: '🎈', titre: 'À toi de souffler !', texte: 'Ballon de ' + e.nom + ' : ' + bb.souffles + ' souffles. Combien en plus ?', disposition: 'grille',
            boutons: [{ id: 's1', label: '💨 1' }, { id: 's2', label: '💨 2' }, { id: 's3', label: '💨 3' }, { id: 'stop', label: '✋ On arrête', couleur: '#ff4d6d' }] });
          else R.ui(o, { emoji: '🎈', titre: s.nom + ' souffle', texte: R.equipeDe(o) === e ? 'Conseille-le !' : 'Croise les doigts pour que ça éclate…' });
        });
        if (R.estBot(s)) R.apres(R.hasard(1.5, 3.5), function () {
          if (phase !== 'souffle' || st.actif !== s || !R.estBot(s)) return;
          var x = bb.souffles;
          if (x >= 12 || (x >= 9 && Math.random() < 0.5)) souffler(s, 0); else souffler(s, x >= 7 ? 1 : 1 + Math.floor(Math.random() * 2));
        });
        R.apres(20, function () { if (phase === 'souffle' && st.tour === tt) souffler(s, 1); });
      }
      function souffler(s, n) {
        if (phase !== 'souffle' || st.actif !== s) return;
        var bb = st.b[st.tourEq];
        phase = 'anim';
        if (n === 0) { bb.stop = true; R.son('ding'); R.toast(E[st.tourEq].nom + ' s\'arrête à ' + bb.souffles + ' souffles'); st.tourEq = 1 - st.tourEq; R.apres(1.5, tourBallon); return; }
        var k = 0;
        (function un() {
          if (k >= n) { st.tourEq = 1 - st.tourEq; R.apres(1, tourBallon); return; }
          k++; bb.souffles++; R.son('souffle');
          if (bb.souffles > bb.limite) { bb.eclate = true; R.son('pop'); R.toast('💥 Le ballon de ' + E[st.tourEq].nom + ' a éclaté !'); st.tourEq = 1 - st.tourEq; R.apres(2, tourBallon); return; }
          R.apres(0.7, un);
        })();
      }

      return {
        demarrer: function () { R.apres(0.5, suivant); },
        message: function (s, m) {
          if (m.t !== 'choix') return;
          if (phase === 'saisie' && m.id === 'ok') { var v = parseInt(String(m.texte).replace(/\D/g, ''), 10); if (v >= 0) repMoutons(s, v); }
          else if (phase === 'cherche') { var x = /^n(\d+)$/.exec(m.id); if (x) { reponseIntrus(s, +x[1]); if (phase === 'cherche') R.ui(s, s.ui); } }
          else if (phase === 'souffle' && s === st.actif) { if (m.id === 'stop') souffler(s, 0); else { var y = /^s(\d)$/.exec(m.id); if (y) souffler(s, +y[1]); } }
        },
        sousTitre: function () { return mj >= 0 && mj < JEUX.length ? 'Mini-jeu ' + (mj + 1) + ' / 3 · ' + JEUX[mj].nom : '3 contre 3'; },
        etatSiege: function (s) {
          if (phase === 'saisie') return st.rep[s.i] !== undefined ? '✓' : '…';
          if (phase === 'souffle' && s === st.actif) return '🎈';
          return null;
        },
        etat: function () { return { mj: mj, phase: phase, st: { n: st.n, intrus: st.intrus, b: st.b, manche: st.manche, victoires: st.victoires } }; },
        dessiner: function (c, t) {
          if (mj < 0 || mj >= JEUX.length) return;
          var j = JEUX[mj];
          // équipes en haut
          E.forEach(function (e, k) {
            var x = k ? 1250 : 170;
            D.rr(c, x, 130, 500, 70, 20); c.fillStyle = D.alpha(e.couleur, 0.25); c.fill(); c.strokeStyle = e.couleur; c.lineWidth = 3; c.stroke();
            D.texte(c, e.nom + ' · ' + membres(e).map(function (s) { return R.nomCourt(s, 8); }).join(', '), x + 250, 166, 26, '#fff', { max: 470 });
          });
          if (phase === 'intro') {
            D.panneau(c, 310, 260, 1300, 600, { titre: j.emoji + ' ' + j.nom });
            D.paragraphe(c, j.regle, 960, 560, 1150, 48, '#fff', { centre: true });
            return;
          }
          if (j.id === 'moutons') {
            // prairie enneigée
            D.rr(c, 120, 230, 1680, 730, 30); c.fillStyle = '#dfeaff'; c.fill();
            c.fillStyle = '#b9cbe8'; for (var f = 0; f < 6; f++) c.fillRect(200 + f * 280, 520, 20, 360);
            if (phase === 'course') {
              var el = R.t - tPhase;
              st.liste.forEach(function (m) {
                var x = 1900 - (el - m.t0) * m.v;
                if (x < -100 || x > 2000) return;
                var y = m.y - (m.saut ? Math.max(0, Math.sin((el - m.t0) * 5)) * 60 : 0);
                c.save(); c.translate(x, y); c.scale(-1, 1); D.mouton(c, 0, 0, m.s, t + m.t0); c.restore();
              });
              D.texte(c, 'Comptez les moutons !', 960, 300, 60, '#1a2f6b', { poids: 700, ombre: false });
            } else if (phase === 'saisie') {
              var reste = Math.max(0, tFin - R.t);
              D.texte(c, 'Combien de moutons ?', 960, 420, 80, '#1a2f6b', { poids: 700, ombre: false });
              D.chrono(c, 960, 650, 100, reste / 20, Math.ceil(reste));
            } else {
              D.texte(c, st.n + ' moutons !', 960, 420, 110, '#1a2f6b', { poids: 700, ombre: false });
              if (st.moy) E.forEach(function (e, k) { D.texte(c, e.nom + ' : ' + (st.moy[k] === null ? '—' : String(Math.round(st.moy[k] * 10) / 10).replace('.', ',')), 960, 580 + k * 80, 50, e.couleur, { poids: 700, contour: 6 }); });
            }
          } else if (j.id === 'intrus') {
            if (!st.base) return;
            D.panneau(c, 160, 220, 1600, 740, { titre: 'Manche ' + st.manche + ' · ' + E[0].nom + ' ' + st.victoires[0] + ' – ' + st.victoires[1] + ' ' + E[1].nom, tailleTitre: 30 });
            for (var k = 0; k < 12; k++) {
              var cx = 360 + (k % 4) * 400, cy = 380 + Math.floor(k / 4) * 210;
              var v = k === st.intrus ? st.diff : st.base;
              if (phase === 'vu' && k === st.intrus) { c.fillStyle = 'rgba(46,194,126,.35)'; c.beginPath(); c.arc(cx, cy, 100, 0, 7); c.fill(); }
              D.boule(c, cx, cy + 10, 70, v);
              D.texte(c, String(k + 1), cx - 120, cy - 40, 40, D.OR, { poids: 700 });
            }
            E.forEach(function (e, n) { if (R.t < st.bloque[n]) D.texte(c, '⛔ ' + e.nom + ' bloqués', n ? 1500 : 420, 930, 32, '#ff8fa3', { poids: 700 }); });
          } else if (j.id === 'ballon') {
            st.b.forEach(function (b, k) {
              var x = k ? 1420 : 500, e = E[k];
              D.ballon(c, x, 930, Math.min(1.1, b.souffles / 16), e.couleur, b.eclate);
              D.texte(c, b.eclate ? '💥 Éclaté !' : b.souffles + ' souffle' + (b.souffles > 1 ? 's' : '') + (b.stop ? ' · arrêté ✋' : ''), x, 960, 40, b.eclate ? '#ff8fa3' : '#fff', { poids: 700 });
              if (phase === 'souffle' && st.tourEq === k && st.actif) D.texte(c, '🎈 ' + st.actif.nom + ' souffle…', x, 260, 40, D.OR, { poids: 700, max: 700 });
              if (phase === 'resultat' || b.eclate || b.stop) D.texte(c, 'Limite : ' + b.limite, x, 320, 30, 'rgba(255,255,255,.7)');
            });
          }
          if (phase === 'resultat') { D.panneau(c, 260, 860, 1400, 100, { r: 20 }); D.texte(c, resultat, 960, 910, 36, D.OR, { poids: 700, max: 1350 }); }
        }
      };
    }
  });

  // =====================================================================
  // 6 h · La montée du sapin (chacun pour soi)
  // =====================================================================
  RF.definir('sapin', {
    nom: 'La montée du sapin', emoji: '🎄', format: 'solo',
    regle: 'Chacun choisit en secret un nombre de 1 à 6 et grimpe d\'autant de branches… sauf si quelqu\'un a choisi le même nombre ! Premier à l\'étoile (10 branches).',
    regleCourte: 'Chacun choisit en secret un nombre de 1 à 6 et grimpe d\'autant de branches… sauf si quelqu\'un a choisi le même nombre ! Premier à l\'étoile (7 branches).',
    points: '500, 300 et 200 points pour les trois premiers',
    creer: function (R) {
      var pos = [0, 0, 0, 0, 0, 0], arrive = [0, 0, 0, 0, 0, 0], tour = 0, phase = 'attente', choix = {}, tFin = 0, rangs = null, bloques = {};
      var HAUT = R.court ? 7 : 10, TOURS = R.court ? 6 : 8, PAS = 700 / HAUT;
      function enJeu(s) { return !arrive[s.i]; }
      function tourSuivant() {
        var finis = arrive.filter(function (x) { return x; }).length;
        if (tour >= TOURS || finis >= 3 || R.sieges.every(function (s) { return !enJeu(s); })) { conclure(); return; }
        tour++; phase = 'choix'; choix = {}; bloques = {}; tFin = R.t + 18;
        R.son('cloche');
        R.sieges.forEach(function (s) {
          if (!enJeu(s)) { R.attente(s, '⭐', 'Tu es en haut !', 'Regarde les autres grimper.'); return; }
          R.ui(s, { emoji: '🎄', titre: 'Tour ' + tour + ' : ton nombre ?', texte: 'Tu es sur la branche ' + pos[s.i] + '/' + HAUT + '. Si quelqu\'un choisit le même nombre, vous ne bougez pas !', disposition: 'trois',
            boutons: [1, 2, 3, 4, 5, 6].map(function (k) { return { id: 'n' + k, label: String(k) }; }) });
          R.apres(R.hasard(2, 9), function () {
            if (phase === 'choix' && R.estBot(s) && choix[s.i] === undefined) choisir(s, Math.random() < 0.5 ? 4 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 6));
          });
        });
        var tt = tour;
        R.apres(18, function () { if (tour === tt) reveler(); });
      }
      function choisir(s, k) {
        if (phase !== 'choix' || choix[s.i] !== undefined || !enJeu(s)) return;
        choix[s.i] = k; R.son('toc');
        R.attente(s, '🤫', 'Tu as choisi ' + k, 'On attend les autres…');
        if (R.sieges.every(function (o) { return !enJeu(o) || choix[o.i] !== undefined; })) R.apres(0.6, reveler);
      }
      function reveler() {
        if (phase !== 'choix') return;
        phase = 'reveal';
        var compte = {};
        Object.keys(choix).forEach(function (k) { compte[choix[k]] = (compte[choix[k]] || 0) + 1; });
        R.son('tambour');
        R.apres(2.2, function () {
          Object.keys(choix).forEach(function (k) {
            if (compte[choix[k]] > 1) { bloques[k] = true; return; }
            pos[k] = Math.min(HAUT, pos[k] + choix[k]);
            if (pos[k] >= HAUT && !arrive[k]) arrive[k] = tour;
          });
          R.son('bon');
          R.sieges.forEach(function (s) {
            if (choix[s.i] === undefined) return;
            R.ui(s, { emoji: bloques[s.i] ? '❄️' : (arrive[s.i] ? '⭐' : '🧗'), titre: bloques[s.i] ? 'Bloqué !' : (arrive[s.i] ? 'À l\'étoile !' : '+' + choix[s.i] + ' branches'), texte: bloques[s.i] ? 'Quelqu\'un a choisi ' + choix[s.i] + ' aussi.' : 'Tu es sur la branche ' + pos[s.i] + '/' + HAUT + '.' });
          });
        });
        R.apres(6, tourSuivant);
      }
      function conclure() {
        phase = 'fin';
        // classement : arrivés (par tour d'arrivée), puis hauteur
        var cl = R.sieges.map(function (s) { return { s: s, cle: arrive[s.i] ? 100 - arrive[s.i] : pos[s.i] / 100 }; }).sort(function (a, b) { return b.cle - a.cle; });
        var r = 0, av = null; rangs = {};
        cl.forEach(function (x, n) { if (x.cle !== av) { r = n + 1; av = x.cle; } rangs[x.s.i] = r; });
        var PTS = { 1: 500, 2: 300, 3: 200 };
        R.sieges.forEach(function (s) {
          var p = PTS[rangs[s.i]] || 0;
          if (p) R.gagner(s, p);
          R.ui(s, { emoji: p ? '🏆' : '🎄', titre: rangTxt(rangs[s.i]) + (p ? ' · +' + p : ''), texte: 'Branche ' + pos[s.i] + '/' + HAUT + '.' });
        });
        R.son('fanfare');
        R.apres(6, R.fin);
      }
      return {
        demarrer: function () { R.apres(0.5, tourSuivant); },
        message: function (s, m) { var x = m.t === 'choix' && /^n(\d)$/.exec(m.id); if (x) choisir(s, +x[1]); },
        etatSiege: function (s) { return !enJeu(s) ? '⭐' : (phase === 'choix' ? (choix[s.i] !== undefined ? '✓' : '…') : null); },
        sousTitre: function () { return 'Tour ' + Math.max(1, tour) + ' / ' + TOURS; },
        etat: function () { return { tour: tour, phase: phase, pos: pos, arrive: arrive }; },
        dessiner: function (c, t) {
          D.sapin(c, 960, 960, 820, t);
          // niveaux
          for (var k = 1; k <= HAUT; k++) {
            var y = 930 - k * PAS;
            D.texte(c, String(k), 610 + k * 26, y, 26, 'rgba(255,255,255,.75)', { poids: 700 });
          }
          R.sieges.forEach(function (s, n) {
            var p = pos[s.i], y = 930 - p * PAS, x = 960 + (n - 2.5) * Math.max(40, 120 - p * 9);
            if (p >= HAUT) { y = 150; x = 960 + (n - 2.5) * 80; }
            D.pion(c, x, y, 30, s.couleur, initiale(s), { robot: R.estBot(s), bonnet: !!arrive[s.i] });
            if (phase === 'reveal' && choix[s.i] !== undefined) {
              D.rr(c, x - 28, y - 92, 56, 50, 12); c.fillStyle = bloques[s.i] ? '#ff4d6d' : D.OR; c.fill();
              D.texte(c, String(choix[s.i]), x, y - 66, 34, '#000', { poids: 700, ombre: false });
              if (bloques[s.i]) D.texte(c, '❄️', x + 34, y - 90, 26, '#fff');
            }
          });
          if (phase === 'choix') {
            var reste = Math.max(0, tFin - R.t);
            D.chrono(c, 1640, 300, 90, reste / 18, Math.ceil(reste));
            D.texte(c, 'Choisissez en secret !', 1640, 440, 36, D.OR, { poids: 700 });
          }
          if (phase === 'fin' && rangs) {
            D.panneau(c, 1420, 260, 440, 420, { titre: 'Arrivée', tailleTitre: 28 });
            R.sieges.slice().sort(function (a, b) { return rangs[a.i] - rangs[b.i]; }).forEach(function (s, k) {
              D.texte(c, rangTxt(rangs[s.i]) + '  ' + R.nomCourt(s, 11), 1460, 330 + k * 56, 30, k < 3 ? D.OR : '#fff', { align: 'left' });
            });
          }
        }
      };
    }
  });

  // =====================================================================
  // 7 h · Les cadeaux du Père Noël (du dernier au premier)
  // =====================================================================
  RF.definir('cadeaux', {
    nom: 'Les cadeaux', emoji: '🎁', format: 'solo', sansBilan: true,
    regle: 'Les 6 paquets du Père Noël ! Du dernier au premier du classement, chacun en choisit un : bonus, malus… ou vol de points !',
    points: 'De +500 à −400 points, ou un vol de 300',
    creer: function (R) {
      var contenu = R.melanger(R.K.paquets), ouverts = {}, ordre = R.sieges.slice().sort(function (a, b) { return a.score - b.score; });
      var n = -1, phase = 'attente', tOuvre = 0, choisi = -1, msg = '';
      var COUL = ['#d62839', '#2a9d8f', '#f4a261', '#8338ec', '#4cc9f0', '#ff70a6'];
      function joueur() { return ordre[n]; }
      function suivant() {
        n++;
        if (n >= ordre.length) { R.apres(1, R.fin); phase = 'fin'; return; }
        phase = 'choix'; choisi = -1; msg = '';
        var s = joueur(), restants = [0, 1, 2, 3, 4, 5].filter(function (k) { return ouverts[k] === undefined; });
        R.sieges.forEach(function (o) {
          if (o === s) R.ui(o, { emoji: '🎁', titre: 'Choisis ton paquet !', texte: 'Lequel te fait de l\'œil ?', disposition: 'trois', boutons: restants.map(function (k) { return { id: 'p' + k, label: '🎁 ' + (k + 1), couleur: COUL[k], encre: '#fff' }; }) });
          else R.attente(o, '👀', s.nom + ' choisit…', 'Suspense !');
        });
        if (R.estBot(s) || restants.length === 1) R.apres(restants.length === 1 ? 1.5 : R.hasard(2, 4), function () { if (phase === 'choix' && (R.estBot(s) || restants.length === 1)) ouvrir(s, R.choisir(restants)); });
      }
      function ouvrir(s, k) {
        if (phase !== 'choix' || s !== joueur() || ouverts[k] !== undefined) return;
        ouverts[k] = s.i; choisi = k; phase = 'ouvre'; tOuvre = R.t;
        R.son('ouvrir');
        var c = contenu[k];
        R.apres(1.6, function () {
          if (c.type === 'vol') {
            phase = 'vol';
            var cibles = R.sieges.filter(function (o) { return o !== s; });
            R.ui(s, { emoji: '🦹', titre: 'Vol de ' + c.valeur + ' points !', texte: 'À qui veux-tu les prendre ?', disposition: 'grille', boutons: cibles.map(function (o) { return { id: 'v' + o.i, label: o.nom + ' (' + o.score + ')', couleur: o.couleur, encre: '#000' }; }) });
            if (R.estBot(s)) R.apres(2.5, function () { if (phase === 'vol') voler(s, cibles.sort(function (a, b) { return b.score - a.score; })[0]); });
            R.apres(20, function () { if (phase === 'vol') voler(s, cibles.sort(function (a, b) { return b.score - a.score; })[0]); });
          } else {
            R.gagner(s, c.valeur);
            msg = s.nom + ' : ' + c.texte;
            R.son(c.valeur > 0 ? 'bon' : 'faux');
            R.uiTous(function (o) { return { emoji: c.emoji, titre: o === s ? c.texte : s.nom + ' : ' + c.texte, texte: '' }; });
            phase = 'montre';
            R.apres(4, suivant);
          }
        });
      }
      function voler(s, cible) {
        if (phase !== 'vol') return;
        var v = Math.min(R.K.paquets.filter(function (p) { return p.type === 'vol'; })[0].valeur, cible.score);
        R.gagner(cible, -v); R.gagner(s, v);
        msg = s.nom + ' vole ' + v + ' points à ' + cible.nom + ' !';
        R.son('whoosh');
        R.uiTous({ emoji: '🦹', titre: 'Vol !', texte: msg });
        phase = 'montre';
        R.apres(4.5, suivant);
      }
      return {
        demarrer: function () { R.apres(0.5, suivant); },
        message: function (s, m) {
          if (m.t !== 'choix') return;
          var x = /^p(\d)$/.exec(m.id); if (x) { ouvrir(s, +x[1]); return; }
          var y = /^v(\d)$/.exec(m.id); if (y && phase === 'vol' && s === joueur()) voler(s, R.sieges[+y[1]]);
        },
        etatSiege: function (s) { return n >= 0 && n < ordre.length && s === joueur() ? '🎁' : null; },
        sousTitre: function () { return n >= 0 && n < ordre.length ? joueur().nom + ' choisit' : 'Du dernier au premier'; },
        etat: function () { return { n: n, phase: phase, ouverts: ouverts }; },
        dessiner: function (c, t) {
          D.sapin(c, 960, 800, 620, t);
          for (var k = 0; k < 6; k++) {
            var x = 360 + k * 240, y = 940, o = 0;
            if (ouverts[k] !== undefined) o = k === choisi && phase === 'ouvre' ? Math.min(1, (R.t - tOuvre) / 1.2) : 1;
            D.cadeau(c, x, y, 150, 120, COUL[k], k % 2 ? '#fff' : D.OR, o, ouverts[k] === undefined ? String(k + 1) : '');
            if (ouverts[k] !== undefined && o >= 1) {
              var ct = contenu[k], s = R.sieges[ouverts[k]];
              D.texte(c, ct.emoji, x, y - 215, 70, '#fff');
              D.texte(c, ct.texte, x, y - 150, 30, ct.type === 'malus' ? '#ff8fa3' : '#80ed99', { poids: 700, max: 220, contour: 5 });
              D.pion(c, x + 60, y - 30, 20, s.couleur, initiale(s), { robot: R.estBot(s) });
            }
          }
          if (n >= 0 && n < ordre.length) {
            var j = joueur();
            D.panneau(c, 420, 140, 1080, 120, { r: 24 });
            D.texte(c, msg || ('🎁 ' + j.nom + (phase === 'vol' ? ' choisit à qui voler…' : ' choisit un paquet…')), 960, 200, 46, msg ? D.OR : '#fff', { poids: 700, max: 1020 });
          }
        }
      };
    }
  });

  // =====================================================================
  // 2 h · Tu me connais ? (1 contre tous) : la personne visée répond en secret,
  // les autres devinent sa réponse. 2 questions par personne (1 en version courte).
  // =====================================================================
  RF.definir('connais', {
    nom: 'Tu me connais ?', emoji: '💞', format: 'tous',
    regle: 'Une question sur l\'un d\'entre vous : « Plutôt raclette ou fondue ? ». Il répond en secret sur son téléphone, et les autres devinent sa réponse. Deux questions chacun.',
    regleCourte: 'Une question sur l\'un d\'entre vous : « Plutôt raclette ou fondue ? ». Il répond en secret sur son téléphone, et les autres devinent sa réponse. Une question chacun.',
    points: '50 points par bonne devinette, 25 pour la personne visée par joueur qui la connaît bien',
    creer: function (R) {
      var LETTRES = ['A', 'B', 'C', 'D'], DELAI = 25, PTS = 50, PTS_CIBLE = 25;
      var parPersonne = R.court ? 1 : 2;
      // Seules les vraies personnes sont visées (deviner un lutin-robot n'aurait aucun sens).
      var cibles = R.melanger(R.sieges.filter(function (s) { return !R.estBot(s); }));
      if (!cibles.length) cibles = R.sieges.slice(0, 1);
      var tours = [];
      for (var r = 0; r < parPersonne; r++) cibles.forEach(function (s) { tours.push(s); });
      var qs = R.piocher('connais', R.K.connais, tours.length, function (q) { return q[0]; });
      var k = -1, q = null, cible = null, rep = null, devine = {}, phase = 'attente', tFin = 0, tReveal = 0, gen = 0;
      function choix() { return q.slice(1); }
      function boutons() { return choix().map(function (c, i) { return { id: 'c' + i, label: LETTRES[i] + '. ' + c }; }); }
      function suivant() {
        k++;
        if (k >= tours.length) { R.fin(); return; }
        cible = tours[k]; q = qs[k]; rep = null; devine = {}; phase = 'q'; tFin = R.t + DELAI; gen++;
        R.son('cloche');
        R.sieges.forEach(function (s) {
          if (s === cible) R.ui(s, { emoji: '🤫', titre: 'Question sur toi !', texte: q[0] + ' Réponds en secret, les autres vont deviner.', boutons: boutons(), disposition: choix().length > 2 ? 'grille' : undefined });
          else R.ui(s, { emoji: '🤔', titre: 'Que va répondre ' + cible.nom + ' ?', texte: q[0], boutons: boutons(), disposition: choix().length > 2 ? 'grille' : undefined });
          if (R.estBot(s)) {
            var g = gen;
            R.apres(R.hasard(3, 12), function () { if (g === gen && phase === 'q') repondre(s, Math.floor(Math.random() * choix().length)); });
          }
        });
        var g2 = gen;
        R.apres(DELAI, function () { if (g2 === gen) reveler(); });
      }
      function repondre(s, i) {
        if (phase !== 'q' || i < 0 || i >= choix().length) return;
        if (s === cible) {
          if (rep !== null) return;
          rep = i; R.son('toc');
          R.attente(s, '🔒', 'Réponse : ' + choix()[i], 'Les autres essaient de deviner…');
        } else {
          if (devine[s.i] !== undefined) return;
          devine[s.i] = i; R.son('toc');
          R.attente(s, '🔒', 'Tu as dit : ' + choix()[i], 'Réponse à la télé dans un instant…');
        }
        var tous = rep !== null && R.sieges.every(function (o) { return o === cible || devine[o.i] !== undefined; });
        if (tous) { var g = gen; R.apres(1, function () { if (g === gen) reveler(); }); }
      }
      function reveler() {
        if (phase !== 'q') return;
        phase = 'r'; tReveal = R.t; gen++;
        var bons = 0;
        R.sieges.forEach(function (s) {
          if (s === cible) return;
          var ok = rep !== null && devine[s.i] === rep;
          if (ok) { bons++; R.gagner(s, PTS); }
          R.ui(s, { emoji: ok ? '🎉' : (rep === null ? '🤷' : '😬'), titre: ok ? 'Bien vu ! +' + PTS : (rep === null ? cible.nom + ' n\'a pas répondu' : 'Raté…'),
            texte: rep === null ? 'Pas de points pour cette question.' : cible.nom + ' a répondu : ' + choix()[rep] + '.' });
        });
        if (bons) R.gagner(cible, bons * PTS_CIBLE);
        R.ui(cible, { emoji: bons ? '💞' : '🙈', titre: bons ? bons + ' te connai' + (bons > 1 ? 'ssent' : 't') + ' bien ! +' + bons * PTS_CIBLE : 'Personne n\'a deviné !', texte: rep === null ? 'Tu n\'as pas répondu à temps.' : 'Ta réponse : ' + choix()[rep] + '.' });
        R.son(bons ? 'bon' : 'faux');
        R.apres(6.5, suivant);
      }
      return {
        demarrer: function () { R.apres(0.5, suivant); },
        message: function (s, m) {
          if (m.t !== 'choix') return;
          var x = /^c(\d)$/.exec(m.id); if (x) repondre(s, +x[1]);
        },
        etatSiege: function (s) {
          if (phase !== 'q') return s === cible ? '🎯' : null;
          if (s === cible) return rep !== null ? '🔒' : '🎯';
          return devine[s.i] !== undefined ? '✓' : '…';
        },
        sousTitre: function () { return k >= 0 && k < tours.length ? 'Question ' + (k + 1) + ' / ' + tours.length : '1 contre tous'; },
        etat: function () { return { k: k, phase: phase, rep: rep, devine: devine, cible: cible && cible.i, n: tours.length }; },
        dessiner: function (c, t) {
          if (!q) return;
          var reste = Math.max(0, tFin - R.t);
          D.pion(c, 300, 330, 110, cible.couleur, cible.nom.charAt(0).toUpperCase(), { robot: R.estBot(cible), bonnet: true });
          D.texte(c, R.nomCourt(cible, 14), 300, 500, 50, '#fff', { poids: 700, max: 440 });
          D.texte(c, phase === 'q' ? (rep !== null ? '🔒 a répondu' : '🤫 réfléchit…') : '', 300, 560, 32, D.OR);
          D.panneau(c, 560, 150, 1200, 250, { titre: 'Tu connais ' + R.nomCourt(cible, 14) + ' ?', tailleTitre: 32 });
          D.paragraphe(c, q[0], 1160, 300, 1100, 52, '#fff', { centre: true, maxLignes: 2 });
          if (phase === 'q') D.chrono(c, 300, 700, 80, reste / DELAI, Math.ceil(reste));
          var n = choix().length, cols = n > 2 ? 2 : 2, lignes = Math.ceil(n / cols);
          choix().forEach(function (ch, i) {
            var col = i % cols, lig = Math.floor(i / cols), w = 590, h = lignes > 1 ? 130 : 190;
            var x = 560 + col * 610, y = 440 + lig * (h + 20);
            var bonne = phase === 'r' && i === rep, autre = phase === 'r' && i !== rep;
            D.rr(c, x, y, w, h, 24);
            c.fillStyle = bonne ? 'rgba(46,194,126,.85)' : autre ? 'rgba(20,30,60,.6)' : 'rgba(22,38,86,.92)'; c.fill();
            c.lineWidth = 4; c.strokeStyle = bonne ? '#b7ffd8' : 'rgba(246,196,83,.7)'; c.stroke();
            c.fillStyle = D.OR; c.beginPath(); c.arc(x + 56, y + h / 2, 34, 0, 7); c.fill();
            D.texte(c, LETTRES[i], x + 56, y + h / 2 + 2, 40, '#3a2400', { poids: 700, ombre: false });
            D.texte(c, ch, x + 104, y + (phase === 'r' ? h / 2 - 18 : h / 2), 38, autre ? 'rgba(255,255,255,.5)' : '#fff', { align: 'left', max: w - 130 });
            if (phase === 'r') {
              var px = x + 120;
              R.sieges.forEach(function (s) {
                if (s === cible || devine[s.i] !== i) return;
                D.pion(c, px, y + h / 2 + 30, 20, s.couleur, s.nom.charAt(0).toUpperCase(), { robot: R.estBot(s) }); px += 50;
              });
            }
          });
          if (phase === 'r' && rep === null) D.texte(c, R.nomCourt(cible, 14) + ' n\'a pas répondu à temps !', 1160, 960, 40, '#ff8fa3', { poids: 700 });
        }
      };
    }
  });

  // =====================================================================
  // 4 h · Émojis mystère (3 duos) : quel film se cache derrière ces émojis ?
  // =====================================================================
  RF.definir('emojis', {
    nom: 'Émojis mystère', emoji: '🎬', format: 'duos',
    regle: 'Des émojis s\'affichent : quel film très connu se cache derrière ? Le duo se concerte et touche le bon titre parmi 4.',
    points: '50 points chacun par bonne réponse',
    creer: function (R) {
      var F = R.K.emojis;
      var films = R.piocher('emojis', F, R.court ? 6 : 10, function (f) { return f[0]; });
      return RF.questionEquipes(R, {
        n: films.length, delai: 30, points: 50, pBot: 0.65, emoji: '🎬', titreTel: 'Film',
        texteTel: function (q) { return q.emojis + '  Quel est ce film ?'; },
        obtenir: function (k) {
          var f = films[k];
          var autres = R.melanger(F.filter(function (x) { return x[0] !== f[0]; })).slice(0, 3).map(function (x) { return x[0]; });
          var ch = R.melanger([f[0]].concat(autres));
          return { texte: 'Quel est ce film ?', choix: ch, bonne: ch.indexOf(f[0]), info: f[2], emojis: f[1] };
        },
        dessinerCentre: function (c, q, phase, t, el) {
          var e = Math.min(1, el / 0.6), b = phase === 'q' ? 1 + Math.sin(t * 2.4) * 0.03 : 1;
          c.save(); c.translate(900, 290); c.scale(e * b, e * b);
          D.texte(c, q.emojis, 0, 0, 130, '#fff', { ombre: false });
          c.restore();
          if (phase !== 'q') D.texte(c, q.choix[q.bonne] + ' (' + q.info + ')', 900, 405, 40, '#80ed99', { poids: 700, max: 1300 });
        }
      });
    }
  });
})();
