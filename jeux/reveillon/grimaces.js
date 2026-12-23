/*
 * Le Réveillon Fou, 20 h · Le concours de grimaces (chacun pour soi, défi d'ouverture).
 * Chacun prend en photo sa plus moche grimace avec son téléphone (js/grimace-tel.js), coiffée d'un bonnet de lutin.
 * Défilé à la télé, puis vote (pas pour soi) : 300 / 200 / 100 points aux trois grimaces les plus votées.
 * La photo sert ensuite d'avatar toute la soirée. Elle ne quitte jamais la télé et s'efface à la fin de la partie.
 * Lutins-robots et joueurs sans photo : grimace dessinée (RF_DECOR.grimace).
 */
(function () {
  'use strict';
  var D = RF_DECOR;
  var PTS = [300, 200, 100];
  var LEGENDES = [
    'Tout droit sorti de l\'atelier du Père Noël', 'Recherché par les rennes', 'A mangé toute la bûche tout seul',
    'Le lutin qui a raté le traîneau', 'Allergique aux guirlandes', 'Vient de voir l\'addition des cadeaux',
    'A goûté la sauce du réveillon', 'Le cauchemar des sapins', 'Élu lutin du mois… en 1987', 'A vu le Père Noël sans sa barbe'
  ];

  RF.definir('grimaces', {
    nom: 'Le concours de grimaces', emoji: '📸', format: 'tous',
    regle: 'Prends en photo ta plus moche grimace avec ton téléphone ! Ton lutin défile sur la télé, puis tout le monde vote pour la pire (pas pour soi). Ta grimace te suit toute la soirée !',
    points: '300, 200 et 100 points pour les 3 grimaces les plus votées',
    creer: function (R) {
      // Version courte : photo, défilé et vote un peu plus rapides.
      var DUREE_PHOTO = R.court ? 60 : 90, DUREE_VOTE = R.court ? 20 : 25, DEFILE = R.court ? 3.5 : 4.5;
      var cachees = {}, phase = 'attente', tPhase = 0, tFin = 0, pretes = {}, ordre = [], k = -1, votes = {}, compte = {}, classement = [], legendes = R.melanger(LEGENDES), gen = 0;

      function ecranPhoto(s) {
        R.ui(s, { photo: true, sansHote: true, titre: '📸 Ta plus moche grimace !', texte: 'Tire la langue, louche, gonfle les joues… Tu peux reprendre la photo avant de valider.' });
      }
      function poser(s, img) {
        cachees[s.i] = img; pretes[s.i] = true; // révélée au défilé
        R.son('clic');
        if (!R.estBot(s)) R.attente(s, '✅', 'Grimace envoyée !', 'Regarde la télé : le défilé commence quand tout le monde est prêt.');
        if (phase === 'photo' && R.sieges.every(function (o) { return pretes[o.i]; })) R.apres(1.2, function () { if (phase === 'photo') defile(); });
      }
      function grimaceDessinee(s) { return D.grimace(s.i * 17 + Math.floor(Math.random() * 1000), s.couleur); }

      function photos() {
        phase = 'photo'; tPhase = R.t; tFin = R.t + DUREE_PHOTO;
        R.sieges.forEach(function (s) {
          if (R.estBot(s)) { var g = gen; R.apres(R.hasard(4, 14), function () { if (g === gen && phase === 'photo' && !pretes[s.i]) poser(s, grimaceDessinee(s)); }); }
          else ecranPhoto(s);
        });
        var g = gen;
        R.apres(DUREE_PHOTO, function () { if (g === gen && phase === 'photo') defile(); });
      }
      function defile() {
        gen++;
        // Retardataires : grimace dessinée.
        R.sieges.forEach(function (s) { s.photo = cachees[s.i] || grimaceDessinee(s); pretes[s.i] = true; });
        phase = 'defile'; ordre = R.melanger(R.sieges.slice()); k = -1;
        R.uiTous({ emoji: '👀', titre: 'Le défilé !', texte: 'Regardez la télé… et préparez votre vote !' });
        suivant();
      }
      function suivant() {
        k++;
        if (k >= ordre.length) { vote(); return; }
        tPhase = R.t; R.son(k % 2 ? 'whoosh' : 'pop');
        if (k === 0) R.son('tambour');
        R.apres(DEFILE, suivant);
      }
      function vote() {
        phase = 'vote'; tPhase = R.t; tFin = R.t + DUREE_VOTE; votes = {};
        R.son('cloche');
        R.sieges.forEach(function (s) {
          var autres = R.sieges.filter(function (o) { return o !== s; });
          if (R.estBot(s)) { R.apres(R.hasard(3, 12), function () { if (phase === 'vote' && votes[s.i] === undefined) voter(s, R.choisir(autres)); }); return; }
          R.ui(s, { emoji: '🗳️', titre: 'La plus moche grimace ?', texte: 'Vote pour une grimace (pas la tienne !).', disposition: 'grille',
            boutons: autres.map(function (o) { return { id: 'g' + o.i, label: o.nom, couleur: o.couleur, encre: '#000' }; }) });
        });
        var g = ++gen;
        R.apres(DUREE_VOTE, function () { if (g === gen && phase === 'vote') resultat(); });
      }
      function voter(s, cible) {
        if (phase !== 'vote' || votes[s.i] !== undefined || cible === s) return;
        votes[s.i] = cible.i; R.son('ding');
        if (!R.estBot(s)) R.attente(s, '🗳️', 'A voté !', 'Tu as voté pour ' + cible.nom + '.');
        if (R.sieges.every(function (o) { return votes[o.i] !== undefined; })) { gen++; R.apres(1, resultat); }
      }
      function resultat() {
        if (phase !== 'vote') return;
        phase = 'resultat'; tPhase = R.t;
        compte = {}; R.sieges.forEach(function (s) { compte[s.i] = 0; });
        Object.keys(votes).forEach(function (v) { compte[votes[v]]++; });
        classement = R.sieges.slice().sort(function (a, b) { return compte[b.i] - compte[a.i]; });
        // Rang avec ex æquo : même nombre de votes = même rang (et mêmes points).
        var rangs = {};
        classement.forEach(function (s, n) { rangs[s.i] = n > 0 && compte[s.i] === compte[classement[n - 1].i] ? rangs[classement[n - 1].i] : n; });
        classement.forEach(function (s) { var r = rangs[s.i]; s._rangGrimace = r; if (r < 3 && compte[s.i] > 0) R.gagner(s, PTS[r]); });
        R.son('fanfare');
        R.sieges.forEach(function (s) {
          var r = s._rangGrimace, pts = r < 3 && compte[s.i] > 0 ? PTS[r] : 0;
          R.ui(s, { emoji: pts ? (r === 0 ? '🏆' : '🎉') : '😄', titre: pts ? 'Grimace n° ' + (r + 1) + ' ! +' + pts : 'Belle grimace !', texte: compte[s.i] + ' vote' + (compte[s.i] > 1 ? 's' : '') + ' pour toi. Ta grimace te suit toute la soirée !' });
        });
        R.apres(10, R.fin);
      }

      // Polaroïd : photo carrée + bonnet de lutin + nom.
      function polaroid(c, s, cx, cy, taille, angle, legende) {
        var p = taille * 0.07, h = taille + p * 2 + taille * 0.22;
        c.save(); c.translate(cx, cy); c.rotate(angle || 0);
        c.fillStyle = 'rgba(0,0,20,.35)'; D.rr(c, -taille / 2 - p + 10, -h / 2 + 14, taille + p * 2, h, 8); c.fill();
        c.fillStyle = '#fbf7ee'; D.rr(c, -taille / 2 - p, -h / 2, taille + p * 2, h, 8); c.fill();
        var x0 = -taille / 2, y0 = -h / 2 + p;
        if (s.photo && (s.photo.complete === undefined || s.photo.complete)) c.drawImage(s.photo, x0, y0, taille, taille);
        else { c.fillStyle = '#1d2b53'; c.fillRect(x0, y0, taille, taille); }
        D.bonnetLutin(c, -taille * 0.08, y0 + taille * 0.14, taille * 0.2);
        D.texte(c, s.nom, 0, y0 + taille + taille * 0.11, taille * 0.1, '#1d2b53', { poids: 700, max: taille });
        c.restore();
        if (legende) D.texte(c, legende, cx, cy + h / 2 + 40, 36, D.OR, { poids: 700, max: 900 });
      }

      return {
        demarrer: function () { photos(); },
        message: function (s, m) {
          if (m.t === 'photo' && phase === 'photo' && typeof m.img === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(m.img) && m.img.length < 400000) {
            var img = new Image(); img.onload = function () { if (phase === 'photo') poser(s, img); }; img.src = m.img;
            return;
          }
          if (m.t === 'choix' && phase === 'vote') { var x = /^g(\d)$/.exec(m.id); if (x) voter(s, R.sieges[+x[1]]); }
        },
        arrivee: function (s) { if (phase === 'photo' && !pretes[s.i]) ecranPhoto(s); },
        sousTitre: function () { return phase === 'photo' ? 'Prenez vos grimaces !' : phase === 'defile' ? 'Le défilé' : phase === 'vote' ? 'Votez !' : 'Résultats'; },
        etatSiege: function (s) {
          if (phase === 'photo') return pretes[s.i] ? '✓' : '📸';
          if (phase === 'vote') return votes[s.i] !== undefined ? '✓' : '…';
          return null;
        },
        etat: function () { return { phase: phase, pretes: Object.keys(pretes).length, votes: Object.keys(votes).length }; },
        dessiner: function (c, t) {
          if (phase === 'photo') {
            D.texte(c, '📸 Prenez votre plus moche grimace !', 960, 190, 60, '#fff', { poids: 700, contour: 8 });
            D.texte(c, 'Sur votre téléphone · les photos restent secrètes jusqu\'au défilé', 960, 255, 34, D.OR);
            R.sieges.forEach(function (s, n) {
              var x = 480 + (n % 3) * 480, y = 470 + Math.floor(n / 3) * 300, ok = pretes[s.i];
              D.rr(c, x - 190, y - 120, 380, 240, 24); c.fillStyle = ok ? 'rgba(46,194,126,.25)' : 'rgba(255,255,255,.08)'; c.fill();
              c.strokeStyle = ok ? '#2ec27e' : 'rgba(255,255,255,.3)'; c.lineWidth = 4; c.stroke();
              D.texte(c, ok ? '🤪' : '📸', x, y - 30 + (ok ? 0 : Math.sin(t * 4 + n) * 6), 80, '#fff');
              D.texte(c, s.nom, x, y + 60, 36, '#fff', { poids: 700, max: 340 });
              D.texte(c, ok ? 'Prête !' : 'en train de grimacer…', x, y + 98, 26, ok ? '#80ed99' : 'rgba(255,255,255,.6)');
            });
            var reste = Math.max(0, tFin - R.t);
            D.chrono(c, 1760, 200, 60, reste / DUREE_PHOTO, Math.ceil(reste));
          } else if (phase === 'defile' && k >= 0 && k < ordre.length) {
            var s = ordre[k], e = Math.min(1, (R.t - tPhase) / 0.5), sortie = Math.max(0, (R.t - tPhase - (DEFILE - 0.45)) / 0.45);
            var x = 960 + (1 - e) * -1200 + sortie * 1300, ang = (k % 2 ? 0.05 : -0.05) * (1 - sortie);
            D.texte(c, 'Grimace ' + (k + 1) + ' / ' + ordre.length, 960, 150, 40, D.OR, { poids: 700 });
            polaroid(c, s, x, 600, 450, ang, sortie > 0 ? '' : '« ' + legendes[k % legendes.length] + ' »');
          } else if (phase === 'vote' || phase === 'resultat') {
            var liste = phase === 'vote' ? R.sieges : classement;
            if (phase === 'vote') {
              D.texte(c, '🗳️ La plus moche grimace ?', 960, 175, 56, '#fff', { poids: 700, contour: 8 });
              liste.forEach(function (s, n) {
                var x = 440 + (n % 3) * 520, y = 470 + Math.floor(n / 3) * 330;
                polaroid(c, s, x, y, 210, ((n * 37) % 7 - 3) * 0.015);
                if (votes[s.i] !== undefined) D.texte(c, '✓', x + 130, y - 140, 44, '#80ed99', { poids: 700, contour: 6 });
              });
              D.texte(c, Object.keys(votes).length + ' / 6 votes', 1760, 300, 34, D.OR, { poids: 700 });
              var r2 = Math.max(0, tFin - R.t);
              D.chrono(c, 1760, 200, 60, r2 / DUREE_VOTE, Math.ceil(r2));
            } else {
              D.texte(c, '🏆 Les pires grimaces de la soirée', 960, 175, 56, '#fff', { poids: 700, contour: 8 });
              var places = [[1, 520, 560, 300], [0, 960, 520, 360], [2, 1400, 600, 260]];
              places.forEach(function (pl) {
                var s = classement[pl[0]]; if (!s) return;
                var z = Math.min(1, Math.max(0, (R.t - tPhase - (2 - pl[0]) * 0.8) / 0.4));
                if (z <= 0) return;
                c.save(); c.translate(pl[1], pl[2]); c.scale(z, z); c.translate(-pl[1], -pl[2]);
                polaroid(c, s, pl[1], pl[2], pl[3], (pl[0] - 1) * 0.04);
                c.restore();
                var r = s._rangGrimace, pts = r < 3 && compte[s.i] > 0 ? PTS[r] : 0;
                D.texte(c, (r + 1) + (r ? 'e' : 'er') + ' · ' + compte[s.i] + ' vote' + (compte[s.i] > 1 ? 's' : '') + (pts ? ' · +' + pts : ''), pl[1], pl[2] + pl[3] * 0.75 + 30, 34, D.OR, { poids: 700 });
              });
            }
          }
        },
        bandeau: true
      };
    }
  });
})();
