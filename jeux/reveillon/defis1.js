/*
 * Le Réveillon Fou : défis de 20 h à 1 h (qui de nous, grand quiz, dessin, juste prix, Père Noël, duels)
 * + les moteurs partagés « question en équipe » (quiz, blind test) et « fais deviner » (dessin, mimes).
 */
(function () {
  'use strict';
  var D = RF_DECOR;
  var LETTRES = ['A', 'B', 'C', 'D'];
  function rangTxt(r) { return r === 1 ? '1er' : r + 'e'; }
  function euros(n) {
    var ent = Math.floor(n), cts = Math.round((n - ent) * 100);
    if (cts === 100) { ent++; cts = 0; }
    var s = String(ent).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
    return s + (cts ? ',' + (cts < 10 ? '0' : '') + cts : '') + ' €';
  }
  RF.euros = euros;
  function initiale(s) { return s.nom.charAt(0).toUpperCase(); }

  // =====================================================================
  // Question en équipe : chaque équipe se concerte, le premier qui touche une réponse répond pour l'équipe.
  // o = { n, delai, points, pBot, emoji, obtenir(k) → {texte, choix[4], bonne, info}, surQuestion(q), surReveler(q), dessinerCentre(c, q, phase, t) }
  // =====================================================================
  RF.questionEquipes = function (R, o) {
    var k = -1, q = null, rep = {}, phase = 'attente', tFin = 0, tDebut = 0;
    function membres(e) { return e.membres.map(function (m) { return R.sieges[m]; }); }
    function poser() {
      k++;
      if (k >= o.n) { R.fin(); return; }
      q = o.obtenir(k); rep = {}; phase = 'q'; tDebut = R.t; tFin = R.t + o.delai;
      if (o.surQuestion) o.surQuestion(q);
      R.sieges.forEach(function (s) {
        R.ui(s, { emoji: o.emoji, titre: (o.titreTel || 'Question') + ' ' + (k + 1) + '/' + o.n, texte: (o.texteTel ? o.texteTel(q) : q.texte) + ' Mettez-vous d\'accord : le premier qui touche répond pour l\'équipe.',
          boutons: q.choix.map(function (c, i) { return { id: 'c' + i, label: LETTRES[i] + '. ' + c }; }) });
      });
      R.equipes.forEach(function (e) {
        var tousBots = membres(e).every(R.estBot);
        membres(e).forEach(function (s, idx) {
          var quand = tousBots ? R.hasard(5, o.delai * 0.7) + idx * 2 : o.delai - R.hasard(2, 5);
          R.apres(quand, function () {
            if (phase !== 'q' || rep[e.i] || !R.estBot(s)) return;
            if (!tousBots && membres(e).some(function (x) { return !R.estBot(x); })) {
              // Un humain est dans l'équipe : le lutin ne répond qu'à la toute fin si personne n'a répondu.
            }
            var bon = Math.random() < (o.pBot || 0.6);
            repondre(s, bon ? q.bonne : (q.bonne + 1 + Math.floor(Math.random() * 3)) % 4);
          });
        });
      });
      var kk = k;
      R.apres(o.delai, function () { if (k === kk) reveler(); });
    }
    function repondre(s, i) {
      var e = R.equipeDe(s);
      if (!e || rep[e.i] || phase !== 'q') return;
      rep[e.i] = { choix: i, par: s.i };
      R.son('toc');
      membres(e).forEach(function (x) {
        R.ui(x, { emoji: '🔒', titre: 'Réponse ' + LETTRES[i], texte: (x === s ? 'Tu as répondu' : s.nom + ' a répondu') + ' : « ' + q.choix[i] + ' ». Réponse à la télé dans un instant…' });
      });
      if (R.equipes.every(function (x) { return rep[x.i]; })) R.apres(1, reveler);
    }
    function reveler() {
      if (phase !== 'q') return;
      phase = 'r'; tDebut = R.t;
      var gagnants = 0;
      R.equipes.forEach(function (e) {
        var ok = rep[e.i] && rep[e.i].choix === q.bonne;
        if (ok) { gagnants++; membres(e).forEach(function (s) { R.gagner(s, o.points); }); }
        membres(e).forEach(function (s) {
          R.ui(s, { emoji: ok ? '🎉' : (rep[e.i] ? '😬' : '⏰'), titre: ok ? 'Bonne réponse ! +' + o.points : (rep[e.i] ? 'Raté…' : 'Trop tard !'), texte: 'C\'était : ' + q.choix[q.bonne] + (q.info ? ' (' + q.info + ')' : '') });
        });
      });
      R.son(gagnants ? 'bon' : 'faux');
      if (o.surReveler) o.surReveler(q);
      R.apres(o.pauseReveal || 6, poser);
    }
    return {
      demarrer: function () { R.apres(0.5, poser); },
      message: function (s, m) {
        if (m.t !== 'choix' || phase !== 'q') return;
        var x = /^c(\d)$/.exec(m.id); if (x) repondre(s, +x[1]);
      },
      etatSiege: function (s) { var e = R.equipeDe(s); return phase === 'q' ? (rep[e.i] ? '✓' : '…') : null; },
      etat: function () { return { k: k, phase: phase, bonne: q && q.bonne, rep: rep }; },
      pause: function (oui) { if (o.pause) o.pause(oui, phase); },
      dessiner: function (c, t) {
        if (!q) return;
        var reste = Math.max(0, tFin - R.t);
        D.panneau(c, 160, 140, 1600, 300, { titre: (o.titreTel || 'Question') + ' ' + (k + 1) + ' / ' + o.n, tailleTitre: 32 });
        if (o.dessinerCentre) o.dessinerCentre(c, q, phase, t, R.t - tDebut);
        else D.paragraphe(c, q.texte, 900, 300, 1300, 50, '#fff', { centre: true, maxLignes: 3 });
        if (phase === 'q') D.chrono(c, 1660, 290, 70, reste / o.delai, Math.ceil(reste));
        // 4 réponses
        q.choix.forEach(function (ch, i) {
          var col = i % 2, lig = Math.floor(i / 2), x = 160 + col * 810, y = 480 + lig * 150, w = 790, h = 130;
          var bonne = phase === 'r' && i === q.bonne, mauvaise = phase === 'r' && i !== q.bonne;
          D.rr(c, x, y, w, h, 24);
          c.fillStyle = bonne ? 'rgba(46,194,126,.85)' : mauvaise ? 'rgba(20,30,60,.6)' : 'rgba(22,38,86,.92)'; c.fill();
          c.lineWidth = 4; c.strokeStyle = bonne ? '#b7ffd8' : 'rgba(246,196,83,.7)'; c.stroke();
          c.fillStyle = D.OR; c.beginPath(); c.arc(x + 62, y + h / 2, 38, 0, 7); c.fill();
          D.texte(c, LETTRES[i], x + 62, y + h / 2 + 2, 44, '#3a2400', { poids: 700, ombre: false });
          D.texte(c, ch, x + 120, y + h / 2, 42, mauvaise ? 'rgba(255,255,255,.45)' : '#fff', { align: 'left', max: w - 260 });
          // badges des équipes qui ont choisi cette réponse (cachés tant que la question tourne)
          var bx = x + w - 40;
          R.equipes.forEach(function (e) {
            var r = rep[e.i];
            if (phase === 'r' && r && r.choix === i) { D.pion(c, bx, y + h / 2, 30, e.couleur, '', {}); D.texte(c, e.nom.replace('Duo ', '').charAt(0), bx, y + h / 2 + 2, 28, '#000', { ombre: false, poids: 700 }); bx -= 70; }
          });
        });
        // État des équipes
        var w = 500, x0 = 960 - (R.equipes.length * w + (R.equipes.length - 1) * 30) / 2;
        R.equipes.forEach(function (e, n) {
          var x = x0 + n * (w + 30), y = 800, r = rep[e.i];
          D.rr(c, x, y, w, 150, 22); c.fillStyle = D.alpha(e.couleur, 0.18); c.fill(); c.lineWidth = 3; c.strokeStyle = e.couleur; c.stroke();
          D.texte(c, e.nom, x + w / 2, y + 34, 32, e.couleur, { poids: 700 });
          D.texte(c, e.membres.map(function (m) { return R.nomCourt(R.sieges[m], 10); }).join(' & '), x + w / 2, y + 78, 28, '#fff', { max: w - 30 });
          var txt = phase === 'q' ? (r ? '🔒 A répondu' : '🤔 Réfléchit…') : (r ? (r.choix === q.bonne ? '✅ +' + o.points : '❌ ' + LETTRES[r.choix]) : '⏰ Pas répondu');
          D.texte(c, txt, x + w / 2, y + 120, 30, phase === 'r' && r && r.choix === q.bonne ? '#80ed99' : D.OR);
        });
      }
    };
  };

  // =====================================================================
  // Fais deviner (dessin ou mime) : une équipe joue puis l'autre, chacun son tour pendant 60 s.
  // =====================================================================
  RF.faisDeviner = function (R, o) {
    var mots = R.piocher(o.mode, o.mots, 40, function (w) { return w[0]; });
    var iMot = 0, tours = [], tour = -1, phase = 'attente', tFin = 0, mot = null, trouves = [], traits = [], scores = [0, 0], revele = 0, tMot = 0;
    var E = R.equipes;
    var nbTours = o.tours || 3;
    for (var r = 0; r < nbTours; r++) for (var e = 0; e < 2; e++) tours.push({ siege: R.sieges[E[e].membres[r]], equipe: E[e] });
    function joueur() { return tours[tour].siege; }
    function equipe() { return tours[tour].equipe; }
    function tourSuivant() {
      tour++;
      if (tour >= tours.length) { R.fin(); return; }
      phase = 'pret'; trouves = []; traits = [];
      var j = joueur();
      R.son('cloche');
      R.sieges.forEach(function (s) {
        if (s === j) R.ui(s, { emoji: o.mode === 'dessin' ? '✏️' : '🎭', titre: 'À toi !', texte: o.mode === 'dessin' ? 'Tu vas dessiner pour ton équipe. Le mot apparaît dans 4 secondes…' : 'Tu vas mimer pour ton équipe, sans parler. Le mot apparaît dans 4 secondes…' });
        else R.ui(s, { emoji: R.equipeDe(s) === equipe() ? '🗣️' : '👀', titre: R.equipeDe(s) === equipe() ? 'Prépare-toi à deviner !' : 'L\'autre équipe joue', texte: j.nom + (o.mode === 'dessin' ? ' va dessiner.' : ' va mimer.') });
      });
      var tt = tour;
      R.apres(4, function () { phase = 'jeu'; tFin = R.t + o.duree; R.son('go'); nouveauMot(); R.apres(o.duree, function () { if (tour === tt) finTour(); }); });
    }
    function nouveauMot() {
      if (phase !== 'jeu') return;
      mot = mots[iMot++ % mots.length]; traits = []; revele = 0; tMot = R.t;
      var j = joueur(), eq = equipe();
      R.sieges.forEach(function (s) {
        if (s === j) {
          if (o.mode === 'dessin') R.ui(s, { titre: mot[0], texte: 'Dessine (pas de lettres) ! « Trouvé » dès qu\'ils l\'ont dit.', dessin: {}, boutons: [{ id: 'ok', label: '✅ Trouvé !' }, { id: 'passe', label: '⏭ Passer' }], disposition: 'compact' });
          else R.ui(s, { emoji: '🎭', titre: mot[0], texte: 'Mime sans parler ! Touche « Trouvé » dès qu\'ils l\'ont dit.', boutons: [{ id: 'ok', label: '✅ Trouvé !' }, { id: 'passe', label: '⏭ Passer' }], disposition: 'grille' });
        } else if (R.equipeDe(s) === eq) R.ui(s, { emoji: '🗣️', titre: 'Devine !', texte: 'Regarde la télé et crie tes idées : ' + j.nom + (o.mode === 'dessin' ? ' dessine.' : ' mime.') });
        else R.ui(s, { emoji: '👀', titre: mot[0], texte: 'C\'est le mot à deviner. Surveille : ' + (o.mode === 'dessin' ? 'pas de lettres ni de chiffres sur le dessin !' : 'pas un mot, pas un bruit !') });
      });
      // Lutin qui dessine ou mime : il « trouve » tout seul au bout d'un moment.
      if (R.estBot(j)) {
        var m = mot, ok = Math.random() < 0.72;
        R.apres(ok ? R.hasard(6, 14) : R.hasard(10, 15), function () { if (mot === m && phase === 'jeu' && R.estBot(j)) { if (ok) trouve(); else passer(); } });
      }
    }
    function trouve() {
      trouves.push(mot[0]);
      scores[equipe().i]++;
      equipe().membres.forEach(function (k) { R.gagner(k, o.points); });
      R.son('bon');
      nouveauMot();
    }
    function passer() { R.son('clic'); nouveauMot(); }
    function finTour() {
      if (phase !== 'jeu') return;
      phase = 'fin';
      R.son('cloche');
      R.uiTous(function (s) { return { emoji: '⏰', titre: 'Temps écoulé !', texte: joueur().nom + ' a fait deviner ' + trouves.length + ' mot' + (trouves.length > 1 ? 's' : '') + '.' }; });
      R.apres(3.5, tourSuivant);
    }
    function dessinerTableau(c, x, y, w, h, t) {
      D.rr(c, x - 8, y - 8, w + 16, h + 16, 26); c.fillStyle = '#8b5a2b'; c.fill();
      D.rr(c, x, y, w, h, 18); c.fillStyle = '#fffdf8'; c.fill();
      c.save(); D.rr(c, x, y, w, h, 18); c.clip();
      var s = Math.min(w, h), ox = x + (w - s) / 2, oy = y + (h - s) / 2;
      traits.forEach(function (tr) {
        c.strokeStyle = tr.c; c.lineWidth = tr.w * s; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath();
        tr.p.forEach(function (q, i) { var px = ox + q[0] * s, py = oy + q[1] * s; if (i) c.lineTo(px, py); else c.moveTo(px, py); });
        if (tr.p.length === 1) c.lineTo(ox + tr.p[0][0] * s + 0.5, oy + tr.p[0][1] * s);
        c.stroke();
      });
      if (phase === 'jeu' && R.estBot(joueur()) && mot) {
        // Le lutin « dessine » : l'image apparaît petit à petit.
        var p = Math.min(1, (R.t - tMot) / 9);
        c.beginPath(); c.arc(x + w / 2, y + h / 2, p * h * 0.6, 0, 7); c.clip();
        D.texte(c, mot[1], x + w / 2, y + h / 2 + 20, h * 0.55, '#000', { ombre: false });
      }
      c.restore();
    }
    return {
      demarrer: function () { R.apres(0.5, tourSuivant); },
      message: function (s, m) {
        if (phase !== 'jeu' || s !== joueur()) return;
        if (m.t === 'choix' && m.id === 'ok') trouve();
        else if (m.t === 'choix' && m.id === 'passe') passer();
        else if (s.ui && m.cle === s.ui.cle) {
          if (m.t === 'trait' && m.trait && m.trait.p && traits.length < 600) traits.push({ c: String(m.trait.c).slice(0, 9), w: Math.min(0.05, +m.trait.w || 0.012), p: m.trait.p.slice(0, 800) });
          else if (m.t === 'annuler') traits.pop();
          else if (m.t === 'effacer') traits = [];
        }
      },
      sousTitre: function () { return tour >= 0 && tour < tours.length ? equipe().nom + ' · tour ' + (Math.floor(tour / 2) + 1) + '/' + nbTours : '3 contre 3'; },
      etat: function () { return { tour: tour, phase: phase, mot: mot && mot[0], trouves: trouves.length, scores: scores, traits: traits.length }; },
      etatSiege: function (s) { return tour >= 0 && tour < tours.length && s === joueur() ? (o.mode === 'dessin' ? '✏' : '🎭') : null; },
      dessiner: function (c, t) {
        if (tour < 0 || tour >= tours.length) return;
        var j = joueur(), eq = equipe(), reste = Math.max(0, tFin - R.t);
        if (o.mode === 'dessin') dessinerTableau(c, 150, 150, 1060, 790, t);
        else {
          D.panneau(c, 150, 150, 1060, 790, {});
          D.pion(c, 680, 430, 150, j.couleur, initiale(j), { robot: R.estBot(j), bonnet: true });
          D.texte(c, j.nom + ' mime !', 680, 700, 72, '#fff', { poids: 700, contour: 8 });
          if (phase === 'jeu' && R.estBot(j) && mot) {
            var z = 1 + Math.sin(t * 6) * 0.08;
            c.save(); c.translate(680, 840); c.scale(z, z); D.texte(c, mot[1], 0, 0, 110, '#fff'); c.restore();
          } else D.texte(c, phase === 'jeu' ? 'Devinez à voix haute !' : 'Prépare-toi…', 680, 820, 44, D.OR);
        }
        // Colonne de droite
        D.panneau(c, 1260, 150, 510, 790, { bord: eq.couleur });
        D.texte(c, eq.nom, 1515, 200, 44, eq.couleur, { poids: 700, contour: 6 });
        D.texte(c, (o.mode === 'dessin' ? '✏️ ' : '🎭 ') + j.nom, 1515, 258, 36, '#fff', { max: 460 });
        if (phase === 'jeu') D.chrono(c, 1515, 390, 90, reste / o.duree, Math.ceil(reste));
        else if (phase === 'pret') D.texte(c, 'Prêt ?', 1515, 390, 70, D.OR, { poids: 700 });
        else D.texte(c, 'Fini !', 1515, 390, 70, D.OR, { poids: 700 });
        D.texte(c, 'Mots trouvés : ' + trouves.length, 1515, 520, 36, '#80ed99', { poids: 700 });
        trouves.slice(-5).forEach(function (w, i) { D.texte(c, '✓ ' + w, 1515, 570 + i * 44, 32, '#fff', { max: 460 }); });
        E.forEach(function (e, i) {
          D.rr(c, 1290 + i * 240, 810, 220, 100, 18); c.fillStyle = D.alpha(e.couleur, 0.22); c.fill();
          D.texte(c, e.nom, 1400 + i * 240, 838, 26, e.couleur, { poids: 700 });
          D.texte(c, scores[i] + ' mot' + (scores[i] > 1 ? 's' : ''), 1400 + i * 240, 882, 34, '#fff', { poids: 700 });
        });
      }
    };
  };

  // =====================================================================
  // 20 h · Qui de nous… ?
  // =====================================================================
  RF.definir('quidenous', {
    nom: 'Qui de nous… ?', emoji: '🤔', format: 'solo',
    regle: 'Une question sur la tablée : chacun vote en secret pour la personne qui correspond le mieux. Si tu votes comme la majorité, tu gagnes !',
    points: '50 points par vote avec la majorité · 8 questions',
    creer: function (R) {
      var qs = R.piocher('quidenous', R.K.quiDeNous, 8), i = -1, votes = {}, phase = 'attente', tFin = 0, tReveal = 0, majo = [];
      function question() {
        i++;
        if (i >= qs.length) { R.fin(); return; }
        votes = {}; phase = 'vote'; tFin = R.t + 25;
        R.sieges.forEach(function (s) {
          R.ui(s, { emoji: '🤔', titre: 'Qui de nous…', texte: qs[i], disposition: 'grille',
            boutons: R.sieges.map(function (o) { return { id: 'v' + o.i, label: o.nom, couleur: o.couleur, encre: '#000' }; }) });
        });
        var favori = Math.floor(Math.random() * 6);
        R.sieges.forEach(function (s) {
          R.apres(R.hasard(3, 12), function () {
            if (phase === 'vote' && R.estBot(s) && votes[s.i] === undefined) voter(s, Math.random() < 0.55 ? favori : Math.floor(Math.random() * 6));
          });
        });
        var ii = i;
        R.apres(25, function () { if (i === ii) reveler(); });
      }
      function voter(s, k) {
        if (votes[s.i] !== undefined || phase !== 'vote') return;
        votes[s.i] = k;
        R.son('toc');
        R.attente(s, '🗳️', 'A voté !', 'Tu as choisi ' + R.sieges[k].nom + '. On attend les autres…');
        if (Object.keys(votes).length === 6) R.apres(0.8, reveler);
      }
      function reveler() {
        if (phase !== 'vote') return;
        phase = 'reveal'; tReveal = R.t;
        var n = [0, 0, 0, 0, 0, 0], max = 0;
        Object.keys(votes).forEach(function (v) { n[votes[v]]++; });
        n.forEach(function (x) { max = Math.max(max, x); });
        majo = []; n.forEach(function (x, k) { if (max > 0 && x === max) majo.push(k); });
        R.son('tambour');
        R.apres(2.2, function () {
          R.sieges.forEach(function (s) {
            var v = votes[s.i], ok = v !== undefined && majo.indexOf(v) !== -1;
            if (ok) R.gagner(s, 50);
            R.ui(s, { emoji: ok ? '🎉' : '🙃', titre: ok ? '+50 points' : (v === undefined ? 'Pas de vote' : 'Pas avec la majorité'), texte: 'La table a désigné : ' + majo.map(function (k) { return R.sieges[k].nom; }).join(' et ') + ' !' });
          });
        });
        R.apres(9, question);
      }
      return {
        demarrer: function () { R.apres(0.5, question); },
        message: function (s, m) { var x = m.t === 'choix' && /^v(\d)$/.exec(m.id); if (x) voter(s, +x[1]); },
        etatSiege: function (s) { return phase === 'vote' ? (votes[s.i] !== undefined ? '✓' : '…') : null; },
        sousTitre: function () { return 'Question ' + Math.max(1, i + 1) + ' / ' + qs.length; },
        etat: function () { return { i: i, phase: phase, votes: votes }; },
        dessiner: function (c, t) {
          if (i < 0 || i >= qs.length) return;
          D.panneau(c, 160, 140, 1600, 260, { titre: 'Qui de nous…', tailleTitre: 36 });
          D.paragraphe(c, qs[i], 960, 280, 1400, 56, '#fff', { centre: true, maxLignes: 2 });
          if (phase === 'vote') {
            var reste = Math.max(0, tFin - R.t);
            D.chrono(c, 960, 560, 110, reste / 25, Math.ceil(reste));
            D.texte(c, 'Votez en secret sur vos téléphones !', 960, 730, 44, D.OR);
            D.texte(c, Object.keys(votes).length + ' / 6 votes', 960, 800, 36, '#fff');
            return;
          }
          // Révélation : colonnes de votes
          var p = Math.min(1, (R.t - tReveal) / 2.2);
          var n = [0, 0, 0, 0, 0, 0], max = 1;
          Object.keys(votes).forEach(function (v) { n[votes[v]]++; });
          n.forEach(function (x) { max = Math.max(max, x); });
          R.sieges.forEach(function (s, k) {
            var x = 260 + k * 280, base = 900, h = n[k] / max * 360 * p;
            var gagnant = p >= 1 && majo.indexOf(k) !== -1;
            D.rr(c, x - 90, base - h - 10, 180, h + 10, 18);
            c.fillStyle = gagnant ? D.alpha(s.couleur, 0.95) : D.alpha(s.couleur, 0.5); c.fill();
            D.pion(c, x, base + 10 - h - 70, 46, s.couleur, initiale(s), { robot: R.estBot(s), bonnet: gagnant });
            D.texte(c, R.nomCourt(s, 10), x, base + 40, 30, '#fff', { max: 260 });
            if (p >= 1) {
              D.texte(c, n[k] + ' vote' + (n[k] > 1 ? 's' : ''), x, base - h - 160, 30, gagnant ? D.OR : '#fff', { poids: 700 });
              // qui a voté pour lui
              var voteurs = Object.keys(votes).filter(function (v) { return votes[v] === k; });
              voteurs.forEach(function (v, q) { var o = R.sieges[v]; D.pion(c, x - 60 + (q % 4) * 40, base - 30 - Math.floor(q / 4) * 40, 16, o.couleur, initiale(o), {}); });
            }
          });
          if (p >= 1) D.texte(c, '👑 ' + majo.map(function (k) { return R.sieges[k].nom; }).join(' et ') + ' !', 960, 470, 60, D.OR, { poids: 700, contour: 8 });
        }
      };
    }
  });

  // =====================================================================
  // 21 h · Grand quiz (3 duos)
  // =====================================================================
  RF.definir('quiz', {
    nom: 'Le Grand Quiz', emoji: '🧠', format: 'duos',
    regle: '10 questions de culture générale, jamais posées sur cette télé, 4 réponses. Dans chaque duo, on se concerte (30 secondes) et l\'un des deux touche la réponse.',
    regleCourte: '6 questions de culture générale, jamais posées sur cette télé, 4 réponses. Dans chaque duo, on se concerte (30 secondes) et l\'un des deux touche la réponse.',
    voixCourte: true,
    points: '50 points chacun par bonne réponse',
    creer: function (R) {
      var liste = questionsNeuves(R, R.court ? 6 : 10);
      return RF.questionEquipes(R, {
        n: liste.length, delai: 30, points: 50, pBot: 0.6, emoji: '🧠',
        obtenir: function (k) {
          var l = liste[k], ordre = R.melanger([1, 2, 3, 4]);
          return { texte: l[0], choix: ordre.map(function (x) { return l[x]; }), bonne: ordre.indexOf(1) };
        }
      });
    }
  });

  // Questions du Grand Quiz et de La Roue du Savoir de la console, en écartant toutes celles
  // déjà posées sur cette télé (dans ces deux jeux comme dans le Réveillon). Les questions tirées
  // sont ensuite marquées « vues » partout, pour qu'aucun jeu ne les repose.
  function questionsNeuves(R, n) {
    function lire(k, def) { try { return JSON.parse(localStorage.getItem(k) || def) || JSON.parse(def); } catch (e) { return JSON.parse(def); } }
    var vues = {};
    lire('grandQuiz.vues', '[]').forEach(function (q) { vues[q] = true; });
    lire('reveillon.vues.quiz', '[]').forEach(function (q) { vues[q] = true; });
    var vuesSavoir = lire('jeutele-savoir-vues', '{}');
    var reserve = [], deja = {};
    function ajouter(q) { if (!deja[q[0]]) { deja[q[0]] = true; reserve.push(q); } }
    if (typeof QUIZ_QUESTIONS !== 'undefined') QUIZ_QUESTIONS.forEach(function (q) { ajouter(q.slice(1)); });
    if (typeof SAVOIR_QUESTIONS !== 'undefined') Object.keys(SAVOIR_QUESTIONS).forEach(function (cat) {
      var vs = vuesSavoir[cat] || [];
      SAVOIR_QUESTIONS[cat].forEach(function (q, i) { if (vs.indexOf(i) !== -1) vues[q[0]] = true; ajouter(q); });
    });
    if (!reserve.length) R.K.quiz.forEach(ajouter);
    var neuves = reserve.filter(function (q) { return !vues[q[0]]; });
    var liste = R.melanger(neuves.length >= n ? neuves : reserve).slice(0, n);
    var vq = lire('grandQuiz.vues', '[]'), vr = lire('reveillon.vues.quiz', '[]');
    liste.forEach(function (q) { vq.push(q[0]); vr.push(q[0]); });
    try { localStorage.setItem('grandQuiz.vues', JSON.stringify(vq)); localStorage.setItem('reveillon.vues.quiz', JSON.stringify(vr)); } catch (e) {}
    return liste;
  }

  // =====================================================================
  // 22 h · Dessine et devine (3 contre 3)
  // =====================================================================
  RF.definir('dessin', {
    nom: 'Dessine et devine', emoji: '✏️', format: 'equipes',
    regle: 'Chacun son tour, tu dessines sur ton téléphone pendant 60 secondes et ton équipe crie ses idées. Mot trouvé, mot suivant ! L\'autre équipe voit le mot et surveille.',
    regleCourte: 'Deux dessinateurs par équipe : tu dessines sur ton téléphone pendant 60 secondes et ton équipe crie ses idées. Mot trouvé, mot suivant ! L\'autre équipe voit le mot et surveille.',
    points: '50 points pour l\'équipe par mot trouvé',
    creer: function (R) { return RF.faisDeviner(R, { mode: 'dessin', mots: R.K.dessin, duree: 60, points: 50, tours: R.court ? 2 : 3 }); }
  });

  // =====================================================================
  // 23 h · Le juste prix
  // =====================================================================
  RF.definir('justeprix', {
    nom: 'Le Juste Prix', emoji: '💶', format: 'solo',
    regle: '5 vrais objets, avec leur vrai prix relevé en magasin. Tape ton estimation sur ton téléphone : le plus proche gagne !',
    regleCourte: '3 vrais objets, avec leur vrai prix relevé en magasin. Tape ton estimation sur ton téléphone : le plus proche gagne !',
    voixCourte: true,
    points: '100 points au plus proche, 50 au deuxième',
    creer: function (R) {
      var cand = R.piocher('justeprix', R.K.justePrix, R.K.justePrix.length, function (o) { return o.nom; }, true);
      var objets = [], groupes = {};
      cand.forEach(function (o) { if (objets.length < (R.court ? 3 : 5) && (!o.groupe || !groupes[o.groupe])) { objets.push(o); if (o.groupe) groupes[o.groupe] = true; } });
      R.marquer('justeprix', objets, function (o) { return o.nom; });
      var i = -1, prix = {}, phase = 'attente', tFin = 0, tReveal = 0, classes = [];
      var DELAI = 35;
      function objet() {
        i++;
        if (i >= objets.length) { R.fin(); return; }
        prix = {}; phase = 'q'; tFin = R.t + DELAI;
        var o = objets[i];
        R.sieges.forEach(function (s) {
          R.ui(s, { emoji: o.emoji, titre: o.nom, texte: o.detail + '. Combien ça coûte ?', saisie: { nombre: true, indice: 'Ton prix en euros', bouton: 'Valider mon prix', max: 10 } });
          R.apres(R.hasard(5, 20), function () {
            if (phase === 'q' && R.estBot(s) && prix[s.i] === undefined) {
              var v = o.prix * Math.exp((Math.random() * 2 - 1) * 0.6);
              proposer(s, v > 100 ? Math.round(v / 10) * 10 : v > 10 ? Math.round(v) : Math.round(v * 10) / 10);
            }
          });
        });
        var ii = i;
        R.apres(DELAI, function () { if (i === ii) reveler(); });
      }
      function proposer(s, v) {
        if (phase !== 'q' || prix[s.i] !== undefined || !(v >= 0)) return;
        prix[s.i] = v;
        R.son('toc');
        R.attente(s, '💶', euros(v), 'C\'est noté ! On attend les autres…');
        if (Object.keys(prix).length === 6) R.apres(0.8, reveler);
      }
      function reveler() {
        if (phase !== 'q') return;
        phase = 'r'; tReveal = R.t;
        var o = objets[i];
        classes = Object.keys(prix).map(function (k) { return { s: R.sieges[k], v: prix[k], ecart: Math.abs(prix[k] - o.prix) }; }).sort(function (a, b) { return a.ecart - b.ecart; });
        // rangs avec égalités
        var rang = 0, avant = -1;
        classes.forEach(function (x, n) { if (x.ecart !== avant) { rang = n + 1; avant = x.ecart; } x.rang = rang; x.pts = rang === 1 ? 100 : rang === 2 ? 50 : 0; });
        R.son('tambour');
        R.apres(2.3, function () {
          classes.forEach(function (x) { if (x.pts) R.gagner(x.s, x.pts); });
          R.son('bon');
          R.sieges.forEach(function (s) {
            var x = classes.filter(function (y) { return y.s === s; })[0];
            R.ui(s, { emoji: x && x.pts ? '🎉' : '🧾', titre: 'Le vrai prix : ' + euros(o.prix), texte: x ? 'Tu avais dit ' + euros(x.v) + ' · ' + rangTxt(x.rang) + (x.pts ? ' · +' + x.pts + ' points' : '') : 'Tu n\'as pas répondu.' });
          });
        });
        R.apres(11, objet);
      }
      return {
        demarrer: function () { R.apres(0.5, objet); },
        message: function (s, m) {
          if (m.t !== 'choix' || m.id !== 'ok' || !m.texte) return;
          var v = parseFloat(String(m.texte).replace(/\s|€/g, '').replace(',', '.'));
          if (isFinite(v)) proposer(s, Math.min(1e7, Math.abs(v)));
        },
        etatSiege: function (s) { return phase === 'q' ? (prix[s.i] !== undefined ? '✓' : '…') : null; },
        sousTitre: function () { return 'Objet ' + Math.max(1, i + 1) + ' / ' + objets.length; },
        etat: function () { return { i: i, phase: phase, prix: prix, vrai: objets[i] && objets[i].prix }; },
        dessiner: function (c, t) {
          var o = objets[i]; if (!o) return;
          D.panneau(c, 160, 140, 760, 800, { titre: 'Objet ' + (i + 1) + ' / ' + objets.length, tailleTitre: 32 });
          var z = 1 + Math.sin(t * 2) * 0.03;
          c.save(); c.translate(540, 400); c.scale(z, z);
          c.fillStyle = 'rgba(246,196,83,.15)'; c.beginPath(); c.arc(0, 0, 150, 0, 7); c.fill();
          D.texte(c, o.emoji, 0, 10, 190, '#fff', { ombre: false });
          c.restore();
          D.texte(c, o.nom, 540, 640, 54, '#fff', { poids: 700, max: 700 });
          D.paragraphe(c, o.detail, 540, 720, 660, 34, 'rgba(255,255,255,.85)', { centre: true, maxLignes: 2 });
          if (phase === 'q') {
            var reste = Math.max(0, tFin - R.t);
            D.chrono(c, 540, 860, 60, reste / DELAI, Math.ceil(reste));
            D.panneau(c, 980, 140, 780, 800, { titre: 'Vos prix', tailleTitre: 32 });
            D.texte(c, 'Combien ça coûte ?', 1370, 300, 60, D.OR, { poids: 700 });
            D.texte(c, 'Tapez votre prix sur le téléphone', 1370, 380, 34, '#fff');
            R.sieges.forEach(function (s, k) {
              var y = 470 + k * 74;
              D.pion(c, 1110, y, 26, s.couleur, initiale(s), { robot: R.estBot(s) });
              D.texte(c, R.nomCourt(s, 12), 1160, y + 2, 32, '#fff', { align: 'left' });
              D.texte(c, prix[s.i] !== undefined ? '🔒 ' + '✓' : '…', 1660, y + 2, 32, prix[s.i] !== undefined ? '#80ed99' : 'rgba(255,255,255,.4)', { align: 'right' });
            });
            return;
          }
          var p = Math.min(1, (R.t - tReveal) / 2.2), e = 1 - Math.pow(1 - p, 3);
          D.panneau(c, 980, 140, 780, 800, { titre: 'Le vrai prix', tailleTitre: 32 });
          var aff = p < 1 ? o.prix * e * (0.9 + Math.random() * 0.1) : o.prix;
          D.texte(c, euros(aff), 1370, 280, 96, p >= 1 ? D.OR : '#fff', { poids: 700, contour: 8 });
          D.texte(c, 'Prix relevé chez ' + o.source + ' · ' + o.date, 1370, 360, 26, 'rgba(255,255,255,.75)', { max: 720 });
          classes.forEach(function (x, k) {
            var y = 430 + k * 80, s = x.s;
            if (p >= 1 && x.pts) { D.rr(c, 1020, y - 34, 700, 68, 16); c.fillStyle = 'rgba(46,194,126,.25)'; c.fill(); }
            D.texte(c, p >= 1 ? rangTxt(x.rang) : '', 1060, y + 2, 30, D.OR, { poids: 700 });
            D.pion(c, 1130, y, 26, s.couleur, initiale(s), { robot: R.estBot(s) });
            D.texte(c, R.nomCourt(s, 10), 1172, y + 2, 30, '#fff', { align: 'left', max: 200 });
            D.texte(c, euros(x.v), 1530, y + 2, 32, '#fff', { align: 'right', poids: 700 });
            if (p >= 1 && x.pts) D.texte(c, '+' + x.pts, 1690, y + 2, 32, '#80ed99', { align: 'right', poids: 700 });
          });
        }
      };
    }
  });

  // =====================================================================
  // Minuit · Le Père Noël passe et pose 6 paquets
  // =====================================================================
  RF.definir('perenoel', {
    nom: 'Le Père Noël passe', emoji: '🎅', format: 'anim', regle: '',
    creer: function (R) {
      var T = 0;
      return {
        plein: true, voile: 0,
        demarrer: function () {
          R.S.couperFond(true);
          R.son('grelots'); R.apres(2.1, function () { R.son('grelots'); }); R.apres(4.2, function () { R.son('grelots'); });
          R.apres(6.5, function () { R.son('hoho'); });
          for (var k = 0; k < 6; k++) R.apres(9 + k * 0.6, function () { R.son('pop'); });
          R.uiTous({ emoji: '🎅', titre: 'Minuit !', texte: 'Le Père Noël arrive… Regarde la télé !' });
          R.apres(14, function () {
            R.S.couperFond(false);
            R.uiTous({ emoji: '🎁', titre: '6 paquets mystères', texte: 'On les ouvrira à 7 h. Bonus, malus ou vol : suspense !' });
          });
          R.apres(19, R.fin);
        },
        maj: function (dt) { T += dt; },
        dessiner: function (c, t) {
          // Traîneau qui traverse le ciel devant la lune
          if (T < 7) { var x = 2300 - T * 380; D.traineau(c, x, 260 + Math.sin(T * 1.5) * 40, 0.9, t); }
          D.sapin(c, 1300, 960, 600, t);
          var px = Math.min(760, -260 + Math.max(0, T - 6) * 420);
          if (T > 6) D.pereNoel(c, px, 965, 1.1, t, { salut: T > 8.5 && T < 13, parle: T > 6.5 && T < 8 });
          var cols = ['#d62839', '#2a9d8f', '#f4a261', '#8338ec', '#4cc9f0', '#ff70a6'];
          for (var k = 0; k < 6; k++) {
            var tk = 9 + k * 0.6; if (T < tk) continue;
            var ch = Math.min(1, (T - tk) / 0.4), xx = 1060 + k * 95, yy = 985 - (1 - ch) * 200 - (k % 2) * 18;
            D.cadeau(c, xx, yy, 80, 64, cols[k], k % 2 ? '#fff' : D.OR, 0, '?');
          }
          D.texte(c, 'Minuit', 960, 90, 90, '#fff', { poids: 700, contour: 10, couleurContour: '#7a1020' });
          if (T > 9) D.texte(c, 'Le Père Noël a déposé 6 paquets mystères…', 960, 175, 48, D.OR, { poids: 700, contour: 6 });
          if (T > 12) D.texte(c, 'On les ouvrira à 7 h du matin !', 960, 240, 42, '#fff', { contour: 6 });
          if (T > 14) D.texte(c, 'Petite pause dessert ? L\'animateur peut mettre en pause (bouton Animateur ou OK de la télécommande)', 960, 1040, 30, 'rgba(255,255,255,.85)');
        }
      };
    }
  });

  // =====================================================================
  // 1 h · Les duels (1 contre 1, avec paris)
  // =====================================================================
  var JEUX_DUEL = [
    { id: 'chrono', nom: 'Chrono caché', emoji: '⏱️', regle: 'Arrête le chrono à 30 secondes pile. Il disparaît après 5 secondes : compte dans ta tête !' },
    { id: 'tour', nom: 'La tour de cadeaux', emoji: '🎁', regle: 'Lâche chaque paquet bien au-dessus de la tour. Ce qui dépasse tombe ! La tour la plus haute gagne.' },
    { id: 'degaine', nom: 'Dégaine !', emoji: '🔫', regle: 'Tire dès que « PAN » s\'affiche, pas avant ! En 2 manches gagnantes.' }
  ];
  RF.definir('duels', {
    nom: 'Les duels', emoji: '🥊', format: 'paires',
    regle: '3 duels : chrono caché, tour de cadeaux et dégaine. Chacun joue un duel et parie sur les deux autres.',
    points: '300 points pour une victoire, 100 par pari gagné',
    creer: function (R) {
      var d = -1, phase = 'attente', paris = {}, jeu = null, paire = null, A = null, B = null, tPhase = 0, gagnant = null, info = '';
      var st = {}; // état du jeu en cours
      function duelSuivant() {
        d++;
        if (d >= 3) { R.fin(); return; }
        jeu = JEUX_DUEL[d]; paire = R.equipes[d]; A = R.sieges[paire.membres[0]]; B = R.sieges[paire.membres[1]];
        phase = 'pari'; paris = {}; gagnant = null; tPhase = R.t; st = {};
        R.voix('duel_' + jeu.id);
        R.sieges.forEach(function (s) {
          if (s === A || s === B) R.ui(s, { emoji: jeu.emoji, titre: 'Tu joues : ' + jeu.nom, texte: 'Contre ' + (s === A ? B : A).nom + '. ' + jeu.regle });
          else {
            R.ui(s, { emoji: '💰', titre: 'Pari !', texte: 'Qui va gagner « ' + jeu.nom + ' » ?', disposition: 'grille',
              boutons: [{ id: 'p' + A.i, label: A.nom, couleur: A.couleur, encre: '#000' }, { id: 'p' + B.i, label: B.nom, couleur: B.couleur, encre: '#000' }] });
            R.apres(R.hasard(2, 7), function () { if (phase === 'pari' && R.estBot(s) && paris[s.i] === undefined) parier(s, Math.random() < 0.5 ? A.i : B.i); });
          }
        });
        var dd = d;
        R.apres(12, function () { if (d === dd) lancerJeu(); });
      }
      function parier(s, k) {
        if (phase !== 'pari' || paris[s.i] !== undefined || s === A || s === B) return;
        paris[s.i] = k; R.son('toc');
        R.attente(s, '💰', 'Pari sur ' + R.sieges[k].nom, 'Bonne chance !');
        if (Object.keys(paris).length === 4) lancerJeu();
      }
      function lancerJeu() {
        if (phase !== 'pari') return;
        phase = 'explic'; tPhase = R.t;
        R.sieges.forEach(function (s) { if (s !== A && s !== B && paris[s.i] === undefined) R.attente(s, '👀', 'Regarde le duel !', A.nom + ' contre ' + B.nom); });
        R.apres(4, function () { phase = 'compte'; tPhase = R.t; R.son('compte'); R.apres(1, function () { R.son('compte'); }); R.apres(2, function () { R.son('compte'); }); });
        R.apres(7, function () { phase = 'jeu'; tPhase = R.t; R.son('go'); demarrer[jeu.id](); });
      }
      function terminer(g, texte) {
        if (phase === 'resultat') return;
        phase = 'resultat'; tPhase = R.t; gagnant = g; info = texte || '';
        if (g) {
          R.gagner(g, 300);
          Object.keys(paris).forEach(function (k) { if (paris[k] === g.i) R.gagner(R.sieges[k], 100); });
          R.son('fanfare');
        }
        R.sieges.forEach(function (s) {
          var t;
          if (s === A || s === B) t = { emoji: s === g ? '🏆' : '😅', titre: s === g ? 'Victoire ! +300' : 'Perdu…', texte: info };
          else t = { emoji: paris[s.i] === (g && g.i) ? '💰' : '🙃', titre: paris[s.i] === (g && g.i) ? 'Pari gagné ! +100' : 'Pari perdu', texte: (g ? g.nom + ' gagne. ' : '') + info };
          R.ui(s, t);
        });
        R.apres(6, duelSuivant);
      }
      function bouton(id, label) { return { mode: 'manette', disposition: 'geant', sansHote: true, boutons: [{ id: id, label: label }] }; }

      // ---------- Chrono caché ----------
      var demarrer = {
        chrono: function () {
          st = { stop: {} };
          [A, B].forEach(function (s) {
            var u = bouton('stop', '✋ STOP'); u.titre = 'Arrête à 30 s pile !'; u.emoji = '⏱️';
            R.ui(s, u);
            if (R.estBot(s)) { var cible = 30 + (Math.random() * 2 - 1) * 1.6; R.apres(cible, function () { if (R.estBot(s)) stopChrono(s, cible); }); }
          });
          var dd = d;
          R.apres(45, function () { if (d === dd) finChrono(); });
        },
        tour: function () {
          st = { j: {} };
          [A, B].forEach(function (s, k) {
            st.j[s.i] = { blocs: [{ x: 0, w: 300 }], cur: { ph: Math.random() * 6, w: 300 }, chute: [], fini: false, rate: false, tGift: R.t, botDecal: (Math.random() * 2 - 1) * 30, cote: k };
            var u = bouton('lacher', '🎁 LÂCHER'); u.titre = 'Lâche au bon moment !'; R.ui(s, u);
          });
        },
        degaine: function () {
          st = { manche: 0, v: {}, etat: 'attente', tSignal: 0, res: '' };
          st.v[A.i] = 0; st.v[B.i] = 0;
          [A, B].forEach(function (s) { var u = bouton('pan', '🔫 PAN'); u.titre = 'Attends « PAN » !'; R.ui(s, u); });
          mancheDegaine();
        }
      };
      function stopChrono(s, v) {
        if (phase !== 'jeu' || st.stop[s.i] !== undefined) return;
        st.stop[s.i] = v !== undefined ? v : R.t - tPhase; R.son('clic');
        R.attente(s, '⏱️', 'Arrêté !', 'Résultat dans un instant…');
        if (st.stop[A.i] !== undefined && st.stop[B.i] !== undefined) R.apres(0.6, finChrono);
      }
      function finChrono() {
        if (phase !== 'jeu' || jeu.id !== 'chrono') return;
        var ea = st.stop[A.i] !== undefined ? Math.abs(st.stop[A.i] - 30) : 99, eb = st.stop[B.i] !== undefined ? Math.abs(st.stop[B.i] - 30) : 99;
        var g = ea < eb ? A : eb < ea ? B : null;
        function f(s) { return st.stop[s.i] !== undefined ? st.stop[s.i].toFixed(2).replace('.', ',') + ' s' : 'pas arrêté'; }
        terminer(g, A.nom + ' : ' + f(A) + ' · ' + B.nom + ' : ' + f(B));
      }
      // ---------- Tour de cadeaux ----------
      function lacher(s) {
        var j = st.j[s.i];
        if (!j || j.fini || phase !== 'jeu') return;
        var top = j.blocs[j.blocs.length - 1], x = Math.sin(j.cur.ph) * 260;
        var g = Math.max(x - j.cur.w / 2, top.x - top.w / 2), d2 = Math.min(x + j.cur.w / 2, top.x + top.w / 2);
        if (d2 - g < 10) { j.chute.push({ x: x, w: j.cur.w, y: 0, n: j.blocs.length, v: 0 }); j.fini = true; j.rate = true; R.son('faux'); R.vibrer(s, 200); }
        else {
          if (x - j.cur.w / 2 < g) j.chute.push({ x: (x - j.cur.w / 2 + g) / 2, w: g - (x - j.cur.w / 2), y: 0, n: j.blocs.length, v: 0 });
          if (x + j.cur.w / 2 > d2) j.chute.push({ x: (d2 + x + j.cur.w / 2) / 2, w: x + j.cur.w / 2 - d2, y: 0, n: j.blocs.length, v: 0 });
          j.blocs.push({ x: (g + d2) / 2, w: d2 - g });
          j.cur = { ph: Math.random() * 6, w: d2 - g };
          j.tGift = R.t;
          R.son(Math.abs(x - top.x) < 8 ? 'ding' : 'toc');
          if (j.blocs.length > 10) j.fini = true;
        }
        if (j.fini) R.attente(s, '🎁', 'Tour terminée : ' + (j.blocs.length - 1) + ' paquets', 'On attend l\'autre…');
        if (st.j[A.i].fini && st.j[B.i].fini) R.apres(1.5, finTour);
      }
      function finTour() {
        if (phase !== 'jeu' || jeu.id !== 'tour') return;
        var ja = st.j[A.i], jb = st.j[B.i];
        var ha = ja.blocs.length - 1, hb = jb.blocs.length - 1;
        var wa = ja.blocs[ja.blocs.length - 1].w, wb = jb.blocs[jb.blocs.length - 1].w;
        var g = ha > hb ? A : hb > ha ? B : (wa > wb ? A : wb > wa ? B : null);
        terminer(g, A.nom + ' : ' + ha + ' paquets · ' + B.nom + ' : ' + hb + ' paquets' + (ha === hb && g ? ' (le plus large l\'emporte)' : ''));
      }
      // ---------- Dégaine ----------
      function mancheDegaine() {
        st.manche++; st.etat = 'attente'; st.res = ''; st.tirs = {};
        var delai = R.hasard(2.2, 5.5), m = st.manche;
        R.apres(delai, function () { if (st.manche === m && st.etat === 'attente' && phase === 'jeu') { st.etat = 'signal'; st.tSignal = R.t; R.son('pan'); } });
        [A, B].forEach(function (s) {
          if (!R.estBot(s)) return;
          if (Math.random() < 0.06) R.apres(R.hasard(0.8, delai), function () { if (st.manche === m && R.estBot(s)) tirer(s); });
          else R.apres(delai + R.hasard(0.28, 0.5), function () { if (st.manche === m && R.estBot(s)) tirer(s); });
        });
      }
      function tirer(s) {
        if (phase !== 'jeu' || jeu.id !== 'degaine' || st.etat === 'fin') return;
        var autre = s === A ? B : A;
        if (st.etat === 'attente') { st.etat = 'fin'; st.v[autre.i]++; st.res = s.nom + ' a tiré trop tôt !'; R.son('faux'); }
        else if (st.etat === 'signal') { st.etat = 'fin'; st.v[s.i]++; st.res = s.nom + ' dégaine en ' + Math.round((R.t - st.tSignal) * 1000) + ' ms'; R.son('ding'); }
        else return;
        R.vibrer(s, 120);
        if (st.v[A.i] >= 2 || st.v[B.i] >= 2) {
          var g = st.v[A.i] >= 2 ? A : B;
          R.apres(2, function () { terminer(g, g.nom + ' gagne ' + st.v[g.i] + ' à ' + st.v[(g === A ? B : A).i] + '. ' + st.res); });
        } else R.apres(2.5, mancheDegaine);
      }

      return {
        demarrer: function () { R.apres(0.5, duelSuivant); },
        message: function (s, m) {
          if (phase === 'pari' && m.t === 'choix') { var x = /^p(\d)$/.exec(m.id); if (x) parier(s, +x[1]); return; }
          if (phase !== 'jeu' || m.t !== 'bouton' || !m.appui || (s !== A && s !== B)) return;
          if (jeu.id === 'chrono' && m.b === 'stop') stopChrono(s);
          else if (jeu.id === 'tour' && m.b === 'lacher') lacher(s);
          else if (jeu.id === 'degaine' && m.b === 'pan') tirer(s);
        },
        maj: function (dt) {
          if (phase === 'jeu' && jeu.id === 'tour') {
            [A, B].forEach(function (s) {
              var j = st.j[s.i];
              if (!j.fini) {
                j.cur.ph += dt * (1.6 + j.blocs.length * 0.22);
                var top = j.blocs[j.blocs.length - 1], x = Math.sin(j.cur.ph) * 260;
                if (R.estBot(s) && R.t - j.tGift > 0.9 && Math.abs(x - (top.x + j.botDecal)) < 7) { j.botDecal = (Math.random() * 2 - 1) * (12 + j.blocs.length * 4); lacher(s); }
                else if (R.t - j.tGift > 9) lacher(s);
              }
              j.chute.forEach(function (p) { p.v += 1600 * dt; p.y += p.v * dt; });
            });
          }
        },
        etatSiege: function (s) { return (s === A || s === B) && phase !== 'resultat' ? '🥊' : (phase === 'pari' ? (paris[s.i] !== undefined ? '✓' : '…') : null); },
        sousTitre: function () { return 'Duel ' + Math.max(1, d + 1) + ' / 3' + (jeu ? ' · ' + jeu.nom : ''); },
        etat: function () { return { d: d, phase: phase, jeu: jeu && jeu.id, st: st, paris: paris }; },
        dessiner: function (c, t) {
          if (!jeu) return;
          // Les deux duellistes
          [A, B].forEach(function (s, k) {
            var x = k ? 1460 : 460;
            D.pion(c, x, 220, 60, s.couleur, initiale(s), { robot: R.estBot(s), bonnet: gagnant === s });
            D.texte(c, s.nom, x, 320, 46, '#fff', { poids: 700, max: 600 });
            var parieurs = Object.keys(paris).filter(function (q) { return paris[q] === s.i; });
            parieurs.forEach(function (q, n) { var o = R.sieges[q]; D.pion(c, x - 45 * (parieurs.length - 1) / 2 + n * 45, 375, 18, o.couleur, initiale(o), {}); });
            if (parieurs.length) D.texte(c, '💰', x - 45 * (parieurs.length - 1) / 2 - 45, 377, 28, '#fff');
          });
          D.texte(c, 'VS', 960, 230, 90, D.OR, { poids: 700, contour: 10 });
          D.texte(c, jeu.emoji + ' ' + jeu.nom, 960, 330, 44, D.OR, { poids: 700 });
          if (phase === 'pari') {
            D.panneau(c, 460, 450, 1000, 420, { titre: 'Faites vos paris !' });
            D.paragraphe(c, jeu.regle, 960, 610, 860, 38, '#fff', { centre: true });
            D.texte(c, Object.keys(paris).length + ' / 4 paris', 960, 790, 36, D.OR);
            return;
          }
          if (phase === 'explic') { D.panneau(c, 360, 450, 1200, 420, {}); D.paragraphe(c, jeu.regle, 960, 660, 1080, 52, '#fff', { centre: true }); return; }
          if (phase === 'compte') { var n = 3 - Math.floor(R.t - tPhase); D.texte(c, n > 0 ? n : 'GO', 960, 650, 260, D.OR, { poids: 700, contour: 14 }); return; }
          if (jeu.id === 'chrono') {
            var el = R.t - tPhase;
            D.panneau(c, 560, 420, 800, 440, {});
            if (phase === 'jeu') {
              D.texte(c, el < 5 ? el.toFixed(1).replace('.', ',') : '? ? ?', 960, 620, 200, el < 5 ? '#fff' : D.OR, { poids: 700 });
              D.texte(c, el < 5 ? 'Le chrono va disparaître…' : 'Comptez dans votre tête !', 960, 780, 40, '#fff');
              [A, B].forEach(function (s, k) { if (st.stop[s.i] !== undefined) D.texte(c, '✋ Arrêté', k ? 1460 : 460, 520, 48, '#80ed99', { poids: 700 }); });
            } else {
              [A, B].forEach(function (s, k) {
                var v = st.stop[s.i];
                D.texte(c, v !== undefined ? v.toFixed(2).replace('.', ',') + ' s' : '—', k ? 1180 : 740, 640, 80, s === gagnant ? D.OR : '#fff', { poids: 700 });
              });
              D.texte(c, 'Objectif : 30,00 s', 960, 800, 40, 'rgba(255,255,255,.8)');
            }
          } else if (jeu.id === 'tour') {
            [A, B].forEach(function (s, k) {
              var j = st.j[s.i], cx = k ? 1460 : 460, base = 940, h = 46;
              var decal = Math.max(0, (j.blocs.length - 9) * h);
              c.save(); c.beginPath(); c.rect(cx - 480, 400, 960, 560); c.clip();
              c.fillStyle = '#e8f0ff'; c.fillRect(cx - 200, base + decal - 4, 400, 20);
              j.blocs.forEach(function (b, n) {
                if (n === 0) return;
                var y = base + decal - n * h;
                D.cadeau(c, cx + b.x, y, b.w, h - 6, ['#d62839', '#2a9d8f', '#f4a261', '#8338ec', '#4cc9f0'][n % 5], n % 2 ? '#fff' : D.OR, 0);
              });
              j.chute.forEach(function (p) { c.fillStyle = '#d62839'; c.fillRect(cx + p.x - p.w / 2, base + decal - p.n * h - h + p.y, p.w, h - 6); });
              if (!j.fini && phase === 'jeu') {
                var x = Math.sin(j.cur.ph) * 260, y = base + decal - j.blocs.length * h - 90;
                c.strokeStyle = '#aaa'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + x, 400); c.lineTo(cx + x, y - h); c.stroke();
                D.cadeau(c, cx + x, y, j.cur.w, h - 6, '#d62839', D.OR, 0);
              }
              c.restore();
              D.texte(c, (j.blocs.length - 1) + ' / 10', cx, 440, 40, j.rate ? '#ff8fa3' : D.OR, { poids: 700 });
            });
          } else if (jeu.id === 'degaine') {
            var etat = st.etat;
            D.panneau(c, 560, 420, 800, 440, { haut: etat === 'signal' ? 'rgba(200,30,40,.95)' : undefined });
            D.texte(c, etat === 'signal' ? 'PAN !' : etat === 'attente' ? 'Attention…' : st.res, 960, 640, etat === 'fin' ? 50 : 150, '#fff', { poids: 700, max: 740 });
            D.texte(c, 'Manche ' + st.manche + ' · ' + st.v[A.i] + ' – ' + st.v[B.i], 960, 820, 40, D.OR);
          }
          if (phase === 'resultat') {
            D.panneau(c, 360, 880, 1200, 90, { r: 20 });
            D.texte(c, gagnant ? '🏆 ' + gagnant.nom + ' gagne le duel ! ' : 'Égalité !', 960, 925, 44, D.OR, { poids: 700, max: 1150 });
          }
        },
        bandeau: true
      };
    }
  });
})();
