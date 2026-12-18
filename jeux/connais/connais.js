/*
 * Tu me connais ? — 2 à 8 joueurs.
 * À tour de rôle, une question porte sur l'un des joueurs : il répond en secret sur son téléphone,
 * les autres devinent sa réponse. Trois sortes de questions (voir questions.js) :
 *  - choix : 4 réponses possibles, +2 points pour chaque bonne devinette ;
 *  - libre : chacun écrit, puis la personne visée juge : exact (+2), presque (+1) ou raté ;
 *  - qui   : à deux seulement, « Qui de vous deux… ? », +1 chacun si vous êtes d'accord.
 * En plus des points, une jauge de complicité mesure combien de fois vous vous êtes bien devinés.
 * Hooks de test : CONNAIS_NB (nombre de questions), CONNAIS_TYPE ('choix', 'libre' ou 'qui').
 */
(function (F) {
  'use strict';
  var DUREE = { choix: 45, libre: 90, qui: 30 };
  var NUIT = '#24123a', CREME = '#fff6ec', CORAIL = '#ff6f61', OR = '#ffc857', MENTHE = '#3ec1a6', LAVANDE = '#b39cff', ENCRE = '#2b1640';
  var COUL = [CORAIL, OR, MENTHE, LAVANDE];
  var LETTRES = ['A', 'B', 'C', 'D'];
  var FOND_TEL = 'linear-gradient(180deg,#3a1c52,#1c0d2b)';

  // Pioches gardées entre les parties : pas deux fois la même question dans la soirée.
  var pioches = { choix: [], libre: [], qui: [] };
  function piocher(type) {
    if (!pioches[type].length) pioches[type] = F.melanger(window.CONNAIS_QUESTIONS[type].slice());
    return pioches[type].pop();
  }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = { phase: 'titre', t0: F.t, num: 0, total: 0, q: null, fin2: null, particules: new F.Particules(), bulles: [], compl: { ok: 0, total: 0 } };
    for (var b = 0; b < 18; b++) S.bulles.push({ x: Math.random() * 1600, y: Math.random() * 900, r: F.alea(30, 110), v: F.alea(6, 20), p: Math.random() * 6, c: F.choisir(COUL) });

    L.stats = function (P) { return { texte: '💞 ' + P.score + ' pts' }; };

    function banniere(texte, sous, couleur, duree) {
      duree = duree || 1.6;
      S.banniere = { texte: texte, sous: sous || '', couleur: couleur || CORAIL, t0: F.t, duree: duree / F.V };
      F.son.banniere();
      return F.attendre(duree);
    }

    // Déroulé : des blocs qui se répètent. « choix » et « libre » font un tour de table (une question par joueur).
    function programme(cycles) {
      var n = L.joueurs.length, blocs = n === 2 ? ['choix', 'qui', 'choix', 'libre', 'qui'] : ['choix', 'libre', 'choix'];
      var liste = [], tour = 0;
      for (var c = 0; c < cycles; c++) blocs.forEach(function (type) {
        if (window.CONNAIS_TYPE) type = window.CONNAIS_TYPE;
        if (type === 'qui') { liste.push({ type: 'qui' }); return; }
        for (var k = 0; k < n; k++) liste.push({ type: type, sujet: L.joueurs[(tour + k) % n] });
        tour++;
      });
      return liste;
    }

    async function partie() {
      L.initialiser({ score: 0, bonnes: 0, repondu: false });
      S.phase = 'titre'; S.t0 = F.t; S.fin2 = null; S.q = null; S.compl = { ok: 0, total: 0 };
      F.musique('plateau');
      var chef = L.joueurs[0];
      var parCycle = programme(1).length;
      L.uiTous({ emoji: '💞', titre: 'Tu me connais ?', texte: chef.nom + ' choisit la durée de la partie…', fond: FOND_TEL }, chef);
      var n = await L.demander(chef, {
        emoji: '💞', titre: 'Tu me connais ?', texte: 'Combien de questions ?', fond: FOND_TEL,
        boutons: [1, 2, 3].map(function (c) {
          return { id: String(c), label: (c === 1 ? 'Courte' : c === 2 ? 'Normale' : 'Longue') + ' · ' + parCycle * c + ' questions', sous: 'environ ' + Math.round(parCycle * c * 0.9) + ' min' };
        })
      }, '2', 90);
      if (L.arrete) return;
      var liste = programme(+n || 2);
      if (window.CONNAIS_NB) liste = liste.slice(0, window.CONNAIS_NB);
      S.total = liste.length;
      F.musique(null);
      for (S.num = 1; S.num <= S.total && !L.arrete; S.num++) {
        var etape = liste[S.num - 1];
        if (etape.type === 'qui' && L.joueurs.length !== 2) continue;
        if (etape.sujet && !L.connecte(etape.sujet)) continue; // la personne visée est partie
        await question(etape);
      }
      if (!L.arrete) await finale();
    }

    function attente(P, texte) {
      if (L.arrete) return;
      L.ui(P, { emoji: '⏳', titre: 'C\'est noté !', texte: texte || 'On attend les autres…', fond: FOND_TEL });
    }
    function autres(P) { return L.joueurs.filter(function (Q) { return Q !== P; }); }

    async function question(etape) {
      var type = etape.type, sujet = etape.sujet || null, contenu = piocher(type);
      L.joueurs.forEach(function (P) { P.repondu = false; P.gain = 0; P.verdict = null; P.texte = ''; P.rep = null; });
      S.q = { type: type, sujet: sujet, t0: F.t, limite: F.t + DUREE[type] / F.V, revele: null, vraieT: null, juge: null, accord: null };
      if (type === 'choix') { S.q.texte = contenu[0]; S.q.options = contenu.slice(1); }
      else if (type === 'libre') S.q.texte = contenu;
      else S.q.texte = 'Qui de vous deux ' + contenu;
      S.phase = 'annonce';
      L.uiTous({ emoji: '👀', titre: 'Question ' + S.num + ' / ' + S.total, texte: 'Regarde la télé…', fond: FOND_TEL });
      if (type === 'qui') await banniere('Qui de vous deux… ?', 'Répondez chacun en secret', LAVANDE, 1.6);
      else await banniere('Question pour ' + sujet.nom, type === 'libre' ? 'Réponse à écrire' : '4 réponses possibles', sujet.couleur, 1.6);
      if (L.arrete) return;
      S.phase = 'question'; S.q.t0 = F.t; S.q.limite = F.t + DUREE[type] / F.V;
      F.musique('minijeu');
      await Promise.all(L.joueurs.map(function (P) {
        return L.demander(P, uiQuestion(P), 'temps', DUREE[type]).then(function (r) {
          P.repondu = true;
          if (r !== 'temps' && r !== undefined) {
            if (type === 'libre') P.rep = (P.texte || '').trim() || null;
            else P.rep = +r;
          }
          F.son.pop();
          if (L.joueurs.some(function (Q) { return L.enAttente(Q); })) attente(P);
        });
      }));
      F.musique(null);
      if (L.arrete) return;
      if (type === 'choix') await reveleChoix();
      else if (type === 'libre') await reveleLibre();
      else await reveleQui();
      if (L.arrete) return;
      await F.attendre(1.2);
    }

    function uiQuestion(P) {
      var q = S.q, sujet = q.sujet, ui = { fond: FOND_TEL };
      if (q.type === 'qui') {
        ui.emoji = '🤔'; ui.titre = q.texte; ui.texte = 'Réponds en secret : il faut être d\'accord !';
        ui.boutons = L.joueurs.map(function (Q) { return { id: String(Q.num), label: Q === P ? Q.nom + ' (moi)' : Q.nom, couleur: Q.couleur }; });
        ui.disposition = 'ligne';
        return ui;
      }
      if (P === sujet) { ui.emoji = '🤫'; ui.titre = 'Question sur toi !'; ui.texte = q.texte + ' Réponds honnêtement, c\'est secret.'; }
      else { ui.emoji = '🔍'; ui.titre = 'Que va répondre ' + sujet.nom + ' ?'; ui.texte = q.texte; }
      if (q.type === 'choix') ui.boutons = q.options.map(function (o, i) { return { id: String(i), label: LETTRES[i] + ' · ' + o, couleur: COUL[i] }; });
      else ui.saisie = { indice: P === sujet ? 'Ta vraie réponse…' : 'Ce que ' + sujet.nom + ' va répondre…', max: 60, bouton: '✉️ Envoyer' };
      return ui;
    }

    function compter(ok, poids) { S.compl.total += 1; S.compl.ok += ok ? (poids === undefined ? 1 : poids) : 0; }

    async function reveleChoix() {
      var q = S.q, sujet = q.sujet, vraie = sujet.rep;
      S.phase = 'revele'; q.revele = F.t;
      L.uiTous({ emoji: '🥁', titre: 'Révélation…', texte: 'Regarde la télé !', fond: FOND_TEL });
      F.son.roulement(1.8);
      await F.attendre(2.2);
      if (L.arrete) return;
      q.vraieT = F.t;
      if (vraie === null) { F.son.perte(); }
      else {
        var bons = 0;
        autres(sujet).forEach(function (P) {
          if (P.rep === null) return;
          var ok = P.rep === vraie;
          compter(ok);
          if (ok) { P.gain = 2; P.score += 2; P.bonnes++; bons++; }
        });
        if (bons) { F.son.fanfare(); S.particules.gerbe(cxOption(vraie), cyOption(vraie), 50, { couleurs: COUL, haut: 250, vmax: 520, g: 700 }); }
        else F.son.perte();
      }
      L.joueurs.forEach(function (P) {
        if (P === sujet) L.ui(P, { emoji: '🎤', titre: vraie === null ? 'Trop tard !' : 'Ta réponse : ' + q.options[vraie], texte: resumeSujet(), fond: FOND_TEL });
        else L.ui(P, vraie === null ? { emoji: '⌛', titre: sujet.nom + ' n\'a pas répondu', texte: 'Pas de points cette fois.', fond: FOND_TEL }
          : P.gain ? { emoji: '🎯', titre: 'Bien vu ! +2', texte: 'Total : ' + P.score + ' points', fond: FOND_TEL, vibrer: 80 }
            : { emoji: '🙈', titre: 'Raté !', texte: 'C\'était : ' + q.options[vraie], fond: FOND_TEL });
      });
      await F.attendre(4.5);
    }
    function resumeSujet() {
      var g = autres(S.q.sujet), bons = g.filter(function (P) { return P.gain > 0; });
      if (g.length === 1) return bons.length ? g[0].nom + ' t\'a bien deviné !' : g[0].nom + ' s\'est trompé.';
      return bons.length + ' sur ' + g.length + ' t\'ont bien deviné.';
    }

    async function reveleLibre() {
      var q = S.q, sujet = q.sujet;
      S.phase = 'revele'; q.revele = F.t;
      L.uiTous({ emoji: '🥁', titre: 'Révélation…', texte: 'Regarde la télé !', fond: FOND_TEL });
      F.son.roulement(1.4);
      await F.attendre(1.8);
      if (L.arrete) return;
      q.vraieT = F.t; F.son.deStop();
      await F.attendre(1.2);
      // La personne visée juge chaque proposition.
      var aJuger = autres(sujet).filter(function (P) { return P.rep; });
      for (var i = 0; i < aJuger.length && !L.arrete; i++) {
        var P = aJuger[i];
        q.juge = P;
        autres(sujet).forEach(function (Q) {
          L.ui(Q, { emoji: '⚖️', titre: sujet.nom + ' juge…', texte: Q === P ? 'Ta réponse : « ' + P.rep + ' »' : 'La réponse de ' + P.nom, fond: FOND_TEL });
        });
        var v = await L.demander(sujet, {
          emoji: '⚖️', titre: P.nom + ' a écrit :', texte: '« ' + P.rep + ' »' + (sujet.rep ? ' (toi : « ' + sujet.rep + ' »)' : ''), fond: FOND_TEL,
          boutons: [{ id: '2', label: '🎯 Exact !', couleur: MENTHE }, { id: '1', label: '🤏 Presque', couleur: OR }, { id: '0', label: '❌ Raté', couleur: CORAIL }]
        }, '0', 60);
        if (L.arrete) return;
        v = +v || 0;
        P.verdict = v; P.verdictT = F.t; P.gain = v; P.score += v; if (v === 2) P.bonnes++;
        compter(v > 0, v === 2 ? 1 : 0.5);
        if (v === 2) { F.son.fanfare(); S.particules.gerbe(1150, 300 + i * 120, 40, { couleurs: COUL, haut: 200, vmax: 480, g: 700 }); }
        else if (v === 1) F.son.gain(); else F.son.perte();
        L.ui(P, { emoji: v === 2 ? '🎯' : v === 1 ? '🤏' : '🙈', titre: v === 2 ? 'Exact ! +2' : v === 1 ? 'Presque ! +1' : 'Raté !', texte: 'Total : ' + P.score + ' points', fond: FOND_TEL, vibrer: v ? 80 : 0 });
        await F.attendre(1.4);
      }
      q.juge = null;
      if (L.arrete) return;
      L.ui(sujet, { emoji: '💬', titre: 'Merci !', texte: 'Racontez-vous l\'histoire derrière la réponse 😉', fond: FOND_TEL });
      await F.attendre(aJuger.length ? 2.5 : 3.5);
    }

    async function reveleQui() {
      var q = S.q, a = L.joueurs[0], b = L.joueurs[1];
      S.phase = 'revele'; q.revele = F.t;
      L.uiTous({ emoji: '🥁', titre: 'Révélation…', texte: 'Regarde la télé !', fond: FOND_TEL });
      F.son.roulement(1.2);
      await F.attendre(1.6);
      if (L.arrete) return;
      q.vraieT = F.t;
      if (a.rep === null || b.rep === null) { q.accord = null; F.son.perte(); }
      else {
        q.accord = a.rep === b.rep;
        compter(q.accord);
        if (q.accord) {
          a.gain = b.gain = 1; a.score++; b.score++; a.bonnes++; b.bonnes++;
          F.son.fanfare(); S.particules.gerbe(800, 420, 60, { couleurs: COUL, haut: 300, vmax: 560, g: 700 });
        } else F.son.perte();
      }
      L.joueurs.forEach(function (P) {
        L.ui(P, q.accord ? { emoji: '💞', titre: 'D\'accord ! +1', texte: 'Total : ' + P.score + ' points', fond: FOND_TEL, vibrer: 80 }
          : q.accord === false ? { emoji: '😅', titre: 'Pas d\'accord…', texte: 'À vous d\'en débattre !', fond: FOND_TEL }
            : { emoji: '⌛', titre: 'Quelqu\'un n\'a pas répondu', texte: 'Pas de points cette fois.', fond: FOND_TEL });
      });
      await F.attendre(3.5);
    }

    function pourcent() { return S.compl.total ? Math.round(100 * S.compl.ok / S.compl.total) : 0; }
    function niveau(p) {
      return p >= 85 ? 'Inséparables !' : p >= 65 ? 'Très complices' : p >= 45 ? 'On se connaît bien' : p >= 25 ? 'Encore des choses à découvrir' : 'De charmants inconnus';
    }

    async function finale() {
      var ordre = F.classer(L.joueurs, 'score');
      S.phase = 'fin'; S.fin2 = { ordre: ordre, t0: F.t, pc: pourcent() };
      F.musique('final'); F.son.cymbale(); F.son.fanfare();
      var choix = await Promise.race(L.joueurs.map(function (P) {
        return L.demander(P, {
          emoji: '💞', titre: 'Complicité : ' + S.fin2.pc + ' %', texte: niveau(S.fin2.pc) + ' · ' + F.texteRang(P.rang) + ' avec ' + P.score + ' points', fond: FOND_TEL,
          boutons: [{ id: 'rejouer', label: '🔁 Nouvelles questions' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
        }, 'attendre', 3600);
      }));
      L.annulerTout('x');
      if (L.arrete) return;
      if (choix === 'rejouer') partie(); else api.quitter();
    }

    // ---------- Dessin ----------
    function texteAjuste(c, txt, x, y, largeur, taille, couleur, opts) {
      opts = opts || {};
      c.font = (opts.poids || 700) + ' ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, align: opts.align, poids: opts.poids });
      return taille;
    }
    // Nombre de lignes qu'un texte prendrait (pour choisir une taille qui tient).
    function nbLignes(c, texte, largeur, taille) {
      c.font = '700 ' + taille + 'px ' + F.POLICE;
      var mots = texte.split(' '), ligne = '', n = 1;
      mots.forEach(function (m) {
        var essai = ligne ? ligne + ' ' + m : m;
        if (c.measureText(essai).width > largeur && ligne) { n++; ligne = m; } else ligne = essai;
      });
      return n;
    }
    function texteBloc(c, texte, x, y, largeur, taille, maxLignes, couleur) {
      texte = texte.replace(/ ([?!:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); // pas de « ? » seul sur sa ligne
      while (taille > 22 && nbLignes(c, texte, largeur, taille) > maxLignes) taille -= 2;
      F.texteMultiligne(c, texte, x, y, largeur, taille, couleur, { centrerV: true, interligne: 1.15 });
    }

    function fond(c, dt) {
      var g = c.createLinearGradient(0, 0, 0, 900);
      g.addColorStop(0, '#3a1c52'); g.addColorStop(1, '#170a24');
      c.fillStyle = g; c.fillRect(0, 0, 1600, 900);
      S.bulles.forEach(function (o) {
        o.y -= o.v * dt; if (o.y < -o.r) { o.y = 900 + o.r; o.x = Math.random() * 1600; }
        c.globalAlpha = 0.07 + 0.04 * Math.sin(F.t * 0.8 + o.p);
        c.fillStyle = o.c; c.beginPath(); c.arc(o.x + Math.sin(F.t * 0.3 + o.p) * 20, o.y, o.r, 0, 7); c.fill();
      });
      c.globalAlpha = 1;
    }

    function coeur(c, x, y, s, couleur) {
      c.save(); c.translate(x, y); c.scale(s / 100, s / 100);
      c.fillStyle = couleur; c.beginPath();
      c.moveTo(0, 30); c.bezierCurveTo(-60, -10, -50, -70, 0, -40); c.bezierCurveTo(50, -70, 60, -10, 0, 30);
      c.fill(); c.restore();
    }

    function pastille(c, P, x, y, r) {
      c.fillStyle = P.couleur; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.lineWidth = 4; c.strokeStyle = CREME; c.stroke();
      F.texte(c, (P.nom || '?').charAt(0).toUpperCase(), x, y + 2, r * 1.1, ENCRE, { contour: false });
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      F.virtuel(c, W, H, NUIT);
      fond(c, dt);
      if (S.phase === 'titre') titre(c);
      else if (S.q && S.phase !== 'fin') {
        enTete(c);
        if (S.q.type === 'qui') ecranQui(c);
        else if (S.q.type === 'choix') ecranChoix(c);
        else ecranLibre(c);
        piedScores(c);
      }
      S.particules.dessiner(c);
      banniereDessin(c);
      if (S.fin2) fin(c);
      c.restore();
    }

    function enTete(c) {
      var q = S.q;
      F.texte(c, 'Question ' + S.num + ' / ' + S.total, 60, 48, 30, OR, { contour: false, align: 'left' });
      // Barre de temps
      if (S.phase === 'question') {
        var reste = Math.max(0, (q.limite - F.t) * F.V), p = reste / DUREE[q.type];
        c.fillStyle = 'rgba(255,255,255,.12)'; F.rr(c, 1140, 36, 400, 24, 12); c.fill();
        c.fillStyle = p < 0.25 ? CORAIL : MENTHE; F.rr(c, 1140, 36, Math.max(24, 400 * p), 24, 12); c.fill();
        F.texte(c, Math.ceil(reste) + ' s', 1120, 48, 26, CREME, { contour: false, align: 'right' });
      }
      // Carte de la question
      var x = 160, y = 90, w = 1280, h = 210;
      c.fillStyle = 'rgba(0,0,0,.25)'; F.rr(c, x + 6, y + 10, w, h, 34); c.fill();
      c.fillStyle = CREME; F.rr(c, x, y, w, h, 34); c.fill();
      if (q.sujet) {
        c.fillStyle = q.sujet.couleur; F.rr(c, x + 40, y - 26, 420, 52, 26); c.fill();
        texteAjuste(c, 'Question pour ' + q.sujet.nom, x + 250, y, 390, 28, ENCRE);
      } else {
        c.fillStyle = LAVANDE; F.rr(c, x + 40, y - 26, 320, 52, 26); c.fill();
        F.texte(c, 'Qui de vous deux ?', x + 200, y, 28, ENCRE, { contour: false });
      }
      texteBloc(c, q.texte, 800, y + h / 2 + 10, w - 120, 60, 2, ENCRE);
    }

    // Statut : qui a déjà répondu (sans dire quoi)
    function statuts(c, y) {
      var n = L.joueurs.length, lw = Math.min(300, 1400 / n);
      L.joueurs.forEach(function (P, k) {
        var cx = 800 + (k - (n - 1) / 2) * lw;
        c.fillStyle = 'rgba(255,255,255,.1)'; F.rr(c, cx - lw / 2 + 10, y - 30, lw - 20, 60, 30); c.fill();
        pastille(c, P, cx - lw / 2 + 42, y, 20);
        var etat = !L.connecte(P) ? '📵' : P.repondu ? '✅' : '✍️';
        texteAjuste(c, P.nom, cx - lw / 2 + 72, y, lw - 150, 26, CREME, { align: 'left' });
        F.texte(c, etat, cx + lw / 2 - 40, y + 2, 28, CREME, { contour: false });
      });
    }

    function cxOption(i) { return 800 + (i % 2 ? 335 : -335); }
    function cyOption(i) { return 420 + Math.floor(i / 2) * 140; }

    function ecranChoix(c) {
      var q = S.q, vraie = q.sujet.rep, montre = q.vraieT !== null;
      q.options.forEach(function (o, i) {
        var cx = cxOption(i), cy = cyOption(i), w = 640, h = 116;
        var gagnante = montre && i === vraie, eteinte = montre && vraie !== null && i !== vraie;
        var pop = gagnante ? 1 + 0.06 * Math.max(0, 1 - (F.t - q.vraieT) * F.V * 2) + 0.015 * Math.sin(F.t * 5) : 1;
        c.save(); c.translate(cx, cy); c.scale(pop, pop); c.globalAlpha = eteinte ? 0.35 : 1;
        if (gagnante) { c.shadowColor = OR; c.shadowBlur = 40; }
        c.fillStyle = COUL[i]; F.rr(c, -w / 2, -h / 2, w, h, 26); c.fill();
        c.shadowBlur = 0;
        if (gagnante) { c.lineWidth = 8; c.strokeStyle = CREME; F.rr(c, -w / 2, -h / 2, w, h, 26); c.stroke(); }
        c.fillStyle = 'rgba(43,22,64,.25)'; c.beginPath(); c.arc(-w / 2 + 56, 0, 36, 0, 7); c.fill();
        F.texte(c, LETTRES[i], -w / 2 + 56, 2, 44, ENCRE, { contour: false });
        texteAjuste(c, o, -w / 2 + 110, 0, w - 140, 40, ENCRE, { align: 'left' });
        c.restore();
        // Devinettes des autres sous forme de pastilles
        if (q.revele !== null) {
          var qui = autres(q.sujet).filter(function (P) { return P.rep === i; });
          qui.forEach(function (P, k) {
            var a = F.ease.back(Math.min(1, Math.max(0, ((F.t - q.revele) * F.V - 0.3 - k * 0.15) / 0.35)));
            if (a <= 0) return;
            c.save(); c.translate(cx + w / 2 - 40 - k * 50, cy - h / 2); c.scale(a, a); pastille(c, P, 0, 0, 22); c.restore();
          });
        }
      });
      if (S.phase === 'question') statuts(c, 735);
      else if (!montre) F.texte(c, 'Et ' + q.sujet.nom + ' a répondu…', 800, 735, 44, CREME, { contour: false });
      else if (vraie === null) F.texte(c, q.sujet.nom + ' n\'a pas répondu à temps !', 800, 735, 44, CORAIL, { contour: false });
      else {
        var g = autres(q.sujet), bons = g.filter(function (P) { return P.gain > 0; });
        var msg = g.length === 1 ? (bons.length ? g[0].nom + ' a bien deviné ! +2' : 'Raté pour ' + g[0].nom + ' !') : bons.length + ' bonne' + (bons.length > 1 ? 's' : '') + ' réponse' + (bons.length > 1 ? 's' : '') + ' sur ' + g.length;
        F.texte(c, msg, 800, 735, 46, bons.length ? MENTHE : CORAIL, { contour: false });
      }
    }

    function ecranLibre(c) {
      var q = S.q, sujet = q.sujet;
      if (S.phase !== 'revele') {
        F.texte(c, sujet.nom + ' écrit sa vraie réponse, les autres tentent de deviner…', 800, 430, 36, CREME, { contour: false });
        coeur(c, 800, 560 + Math.sin(F.t * 3) * 8, 110 + Math.sin(F.t * 6) * 6, CORAIL);
        statuts(c, 735);
        return;
      }
      // Réponse de la personne visée à gauche, propositions à droite
      var montre = q.vraieT !== null;
      c.fillStyle = sujet.couleur; F.rr(c, 160, 360, 560, 340, 30); c.fill();
      F.texte(c, 'La réponse de ' + sujet.nom, 440, 400, 30, ENCRE, { contour: false });
      if (montre) {
        var a = F.ease.back(Math.min(1, (F.t - q.vraieT) * F.V / 0.4));
        c.save(); c.translate(440, 550); c.scale(a, a);
        texteBloc(c, sujet.rep ? '« ' + sujet.rep + ' »' : '(pas de réponse)', 0, 0, 480, 50, 4, ENCRE);
        c.restore();
      } else F.texte(c, '?', 440, 560, 140 + Math.sin(F.t * 8) * 10, ENCRE, { contour: false });
      var g = autres(sujet), h = Math.min(120, 340 / Math.max(1, g.length));
      g.forEach(function (P, k) {
        var y = 360 + k * h, cy = y + (h - 12) / 2;
        var a = Math.min(1, Math.max(0, ((F.t - q.revele) * F.V - 0.2 - k * 0.25) / 0.3));
        c.save(); c.globalAlpha = a;
        c.fillStyle = q.juge === P ? 'rgba(255,200,87,.3)' : 'rgba(255,255,255,.1)'; F.rr(c, 780, y, 660, h - 12, 22); c.fill();
        pastille(c, P, 822, cy, Math.min(26, h * 0.22));
        texteAjuste(c, P.rep ? '« ' + P.rep + ' »' : '(pas de réponse)', 862, cy, P.verdict !== null ? 400 : 540, Math.min(36, h * 0.35), P.rep ? CREME : 'rgba(255,246,236,.5)', { align: 'left' });
        if (P.verdict !== null) {
          var e = F.ease.back(Math.min(1, (F.t - P.verdictT) * F.V / 0.35));
          var lab = P.verdict === 2 ? 'EXACT +2' : P.verdict === 1 ? 'PRESQUE +1' : 'RATÉ', col = P.verdict === 2 ? MENTHE : P.verdict === 1 ? OR : CORAIL;
          c.save(); c.translate(1340, cy); c.rotate(-0.12); c.scale(e, e);
          c.lineWidth = 5; c.strokeStyle = col; F.rr(c, -86, -26, 172, 52, 10); c.stroke();
          texteAjuste(c, lab, 0, 2, 150, 28, col);
          c.restore();
        } else if (q.juge === P) F.texte(c, '⚖️', 1400, cy, 40, CREME, { contour: false });
        c.restore();
      });
      if (q.juge) F.texte(c, sujet.nom + ', c\'est bon ? Réponds sur ton téléphone', 800, 750, 32, OR, { contour: false });
    }

    function ecranQui(c) {
      var q = S.q, montre = q.vraieT !== null;
      L.joueurs.forEach(function (P, k) {
        var cx = k ? 1110 : 490, cy = 500, w = 480, h = 300;
        var choisi = montre && q.accord && L.joueurs[0].rep === P.num;
        var pop = choisi ? 1 + 0.05 * Math.sin(F.t * 5) : 1;
        c.save(); c.translate(cx, cy); c.scale(pop, pop);
        if (choisi) { c.shadowColor = OR; c.shadowBlur = 50; }
        c.fillStyle = P.couleur; F.rr(c, -w / 2, -h / 2, w, h, 34); c.fill(); c.shadowBlur = 0;
        texteAjuste(c, P.nom, 0, -20, w - 60, 72, ENCRE);
        c.restore();
        if (S.phase === 'question') F.texte(c, !L.connecte(P) ? '📵' : P.repondu ? '✅ a voté' : '✍️ réfléchit…', cx, cy + 100, 30, ENCRE, { contour: false });
        // Les votes : une pastille par votant posée sur la carte choisie
        if (q.revele !== null) L.joueurs.forEach(function (V, j) {
          if (V.rep !== P.num) return;
          var a = F.ease.back(Math.min(1, Math.max(0, ((F.t - q.revele) * F.V - 0.3 - j * 0.4) / 0.35)));
          if (a <= 0) return;
          c.save(); c.translate(cx + (j ? 60 : -60), cy + 95); c.scale(a, a);
          pastille(c, V, 0, 0, 34); c.restore();
          if (a >= 1) F.texte(c, 'vote de ' + V.nom, cx + (j ? 60 : -60), cy + 145, 22, CREME, { contour: false });
        });
      });
      F.texte(c, 'ou', 800, 500, 48, CREME, { contour: false });
      if (montre) {
        var msg = q.accord ? 'Vous êtes d\'accord ! +1 chacun' : q.accord === false ? 'Pas d\'accord… à vous d\'en débattre !' : 'Quelqu\'un n\'a pas répondu';
        F.texte(c, msg, 800, 735, 46, q.accord ? MENTHE : CORAIL, { contour: false });
      }
    }

    function piedScores(c) {
      var n = L.joueurs.length, y = 835;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, y - 40, 1600, 80);
      var lw = Math.min(260, 1000 / n);
      L.joueurs.forEach(function (P, k) {
        var x = 60 + k * lw;
        pastille(c, P, x + 20, y, 18);
        texteAjuste(c, P.nom + ' · ' + P.score, x + 48, y, lw - 60, 26, CREME, { align: 'left' });
      });
      // Jauge de complicité
      var p = pourcent() / 100;
      coeur(c, 1140, y + 4, 44, CORAIL);
      c.fillStyle = 'rgba(255,255,255,.15)'; F.rr(c, 1175, y - 14, 260, 28, 14); c.fill();
      if (S.compl.total) { c.fillStyle = CORAIL; F.rr(c, 1175, y - 14, Math.max(28, 260 * p), 28, 14); c.fill(); }
      F.texte(c, S.compl.total ? pourcent() + ' %' : '—', 1545, y, 28, CREME, { contour: false, align: 'right' });
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = F.t - b.t0;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t * F.V / 0.3), s = Math.max(0, (t - (b.duree - 0.3 / F.V)) * F.V / 0.3), h = b.sous ? 170 : 120;
      c.save(); c.globalAlpha = 1 - s; c.translate(800, 450); c.scale(F.ease.back(e), F.ease.back(e));
      c.fillStyle = 'rgba(0,0,0,.35)'; F.rr(c, -614, -h / 2 + 10, 1240, h, 30); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -620, -h / 2, 1240, h, 30); c.fill();
      texteAjuste(c, b.texte, 0, b.sous ? -28 : 0, 1160, 62, ENCRE);
      if (b.sous) F.texte(c, b.sous, 0, 44, 36, ENCRE, { contour: false, poids: 600 });
      c.restore();
    }

    function titre(c) {
      var t = F.t - S.t0;
      coeur(c, 800, 210 + Math.sin(t * 2) * 6, 150 + Math.sin(t * 4) * 6, CORAIL);
      F.texte(c, 'Tu me connais ?', 800, 360, 130, CREME, { contour: false });
      F.texte(c, 'Une question sur l\'un de vous, les autres devinent sa réponse en secret.', 800, 470, 34, OR, { contour: false });
      var regles = [['🔤', 'Choix : +2 si tu devines la bonne réponse'], ['✍️', 'Réponse libre : la personne visée juge, exact +2, presque +1']];
      if (L.joueurs.length === 2) regles.push(['🤝', 'Qui de vous deux… ? : +1 chacun si vous êtes d\'accord']);
      regles.forEach(function (r, k) {
        F.texte(c, r[0] + '  ' + r[1], 800, 560 + k * 56, 30, CREME, { contour: false, poids: 600 });
      });
      if (L.joueurs[0]) F.texte(c, L.joueurs[0].nom + ' choisit la durée de la partie sur son téléphone…', 800, 820, 30, MENTHE, { contour: false });
    }

    function fin(c) {
      var f = S.fin2, q = Math.min(1, (F.t - f.t0) * F.V / 0.5), n = f.ordre.length;
      c.fillStyle = 'rgba(23,10,36,' + 0.94 * q + ')'; c.fillRect(0, 0, 1600, 900);
      c.save(); c.globalAlpha = q;
      // Jauge de complicité en grand
      var p = Math.min(f.pc, f.pc * Math.min(1, (F.t - f.t0) * F.V / 2));
      coeur(c, 800, 170, 190 + Math.sin(F.t * 4) * 8, CORAIL);
      F.texte(c, Math.round(p) + ' %', 800, 150, 64, CREME, { contour: false });
      F.texte(c, 'Complicité · ' + niveau(f.pc), 800, 280, 48, OR, { contour: false });
      var o = f.ordre, titreTxt;
      if (o.length > 1 && o[0].score === o[1].score) titreTxt = 'Égalité : vous vous connaissez aussi bien l\'un que l\'autre !';
      else if (n === 2) titreTxt = o[0].nom + ' connaît le mieux ' + o[1].nom + ' !';
      else titreTxt = o[0].nom + ' connaît le mieux la bande !';
      texteAjuste(c, titreTxt, 800, 360, 1300, 46, CREME);
      var h = Math.min(100, 440 / n);
      o.forEach(function (P, k) {
        var y = 420 + k * h, cy = y + (h - 14) / 2, t = Math.min(40, h * 0.42);
        c.fillStyle = P.rang === 1 ? 'rgba(255,200,87,.9)' : 'rgba(255,255,255,.1)'; F.rr(c, 350, y, 900, h - 14, 24); c.fill();
        var col = P.rang === 1 ? ENCRE : CREME;
        F.texte(c, F.texteRang(P.rang), 410, cy, t, col, { contour: false });
        pastille(c, P, 500, cy, Math.min(24, h * 0.22));
        texteAjuste(c, P.nom, 545, cy, 420, t, col, { align: 'left' });
        F.texte(c, P.score + ' pts', 1210, cy, t * 0.92, col, { align: 'right', contour: false });
      });
      F.texte(c, 'Rejouer ou revenir au menu depuis le téléphone', 800, 870, 26, 'rgba(255,246,236,.6)', { contour: false });
      c.restore();
      if (q >= 1 && Math.random() < 0.3) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir(COUL), forme: 'confetti' });
    }

    partie().catch(function (e) { console.error('Tu me connais :', e); });

    return {
      image: image,
      message: function (j, m) {
        var P = L.PDe(j);
        if (P && m.t === 'choix' && typeof m.texte === 'string' && L.enAttente(P)) P.texte = m.texte.slice(0, 60);
        L.recevoir(j, m);
      },
      arrivee: function (j) { L.arrivee(j, { emoji: '🍿', titre: 'Partie en cours', texte: 'Regarde la télé ! Tu joueras à la prochaine partie.', fond: FOND_TEL }); },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); }
    };
  }

  Console.ajouterJeu({
    id: 'connais', nom: 'Tu me connais ?', emoji: '💞', fond: 'linear-gradient(135deg,#3a1c52,#ff6f61)',
    description: 'Une question sur l\'un de vous, les autres devinent sa réponse en secret. Qui connaît le mieux l\'autre ?',
    min: 2, max: 8, perso: true, barre: false, creer: creer
  });
})(Fiesta);
