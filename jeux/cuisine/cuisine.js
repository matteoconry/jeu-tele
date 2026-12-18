/*
 * Cuisine à deux — jeu en équipe pour 2 joueurs.
 * Les commandes s'accrochent en haut de la télé. Chaque téléphone ne montre que SA réserve
 * (6 ingrédients sur 12) : il faut se parler pour remplir les assiettes à temps.
 * Sur le téléphone : toucher un ingrédient l'envoie sur l'assiette choisie (la sienne ou celle de l'autre),
 * 🛎 sert l'assiette choisie, 🗑 la vide. Une assiette servie doit correspondre exactement à une commande.
 * Trois services : le midi (2 ingrédients), le soir (2 à 3, clients VIP), la carte secrète
 * (3 à 4 ingrédients, et chacun ne connaît que la moitié des recettes sur son téléphone).
 * Hooks de test : CUISINE_DUREE (durée d'un service en s), CUISINE_SERVICE (0, 1 ou 2 : service de départ).
 */
(function (F) {
  'use strict';
  var CREME = '#fffaf0', ENCRE = '#2b2d42', OR = '#ffc857', MENTHE = '#3ec1a6', CORAIL = '#ff6f61', ACIER = '#8d99ae';
  var FOND_TEL = 'linear-gradient(180deg,#3d2c2e,#1d1416)';
  var MAX_ASSIETTE = 5, INTRO = 5.4; // durée de l'intro : bannière puis 3, 2, 1

  var ING = {
    pain: ['🍞', 'Pain'], steak: ['🥩', 'Steak'], fromage: ['🧀', 'Fromage'], salade: ['🥬', 'Salade'],
    tomate: ['🍅', 'Tomate'], oignon: ['🧅', 'Oignon'], oeuf: ['🥚', 'Œuf'], champi: ['🍄', 'Champignon'],
    patate: ['🥔', 'Patate'], poisson: ['🐟', 'Poisson'], citron: ['🍋', 'Citron'], pates: ['🍝', 'Pâtes']
  };

  var SERVICES = [
    {
      nom: 'Service du midi', sous: 'Des plats à 2 ingrédients pour se mettre en route',
      duree: 120, cadence: [7, 10], temps: 32, max: 4, vip: 0, secret: false, objectifs: [45, 90, 130],
      plats: [
        ['Tartine au fromage', 'pain', 'fromage'], ['Salade de tomates', 'salade', 'tomate'],
        ['Omelette aux champignons', 'oeuf', 'champi'], ['Poêlée de patates', 'patate', 'oignon'],
        ['Poisson au citron', 'poisson', 'citron'], ['Pâtes au fromage', 'pates', 'fromage'],
        ['Steak-frites', 'steak', 'patate']
      ]
    },
    {
      nom: 'Service du soir', sous: 'Plus de monde, des clients VIP qui paient double',
      duree: 150, cadence: [8, 11], temps: 42, max: 5, vip: 0.15, secret: false, objectifs: [60, 120, 180],
      plats: [
        ['Burger', 'pain', 'steak', 'fromage'], ['Pâtes bolognaise', 'pates', 'steak', 'tomate'],
        ['Omelette au fromage', 'oeuf', 'fromage'], ['Poisson-frites', 'poisson', 'patate'],
        ['Salade du chef', 'salade', 'tomate', 'oeuf'], ['Soupe à l\'oignon', 'oignon', 'pain', 'fromage'],
        ['Pâtes forestières', 'pates', 'champi', 'oignon']
      ]
    },
    {
      nom: 'Carte secrète', sous: 'Les recettes sont sur vos téléphones : chacun n\'en connaît que la moitié !',
      duree: 150, cadence: [10, 13], temps: 55, max: 4, vip: 0.15, secret: true, objectifs: [50, 110, 160],
      plats: [
        ['Pizza maison', 'pain', 'tomate', 'fromage', 'champi'], ['Grand burger', 'pain', 'steak', 'fromage', 'salade'],
        ['Salade composée', 'salade', 'tomate', 'oeuf', 'poisson'], ['Omelette paysanne', 'oeuf', 'patate', 'oignon'],
        ['Lasagnes', 'pates', 'steak', 'tomate', 'fromage'], ['Poisson du marché', 'poisson', 'citron', 'patate']
      ]
    }
  ];

  function emojis(plat) { return plat.ing.map(function (i) { return ING[i][0]; }).join(''); }

  // Même plat = mêmes ingrédients, dans n'importe quel ordre.
  function pareil(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort().join(','), y = b.slice().sort().join(',');
    return x === y;
  }

  // Partage des ingrédients : on cherche un partage où presque aucun plat ne se fait tout seul.
  function partager(plats) {
    var tous = [];
    plats.forEach(function (p) { p.ing.forEach(function (i) { if (tous.indexOf(i) === -1) tous.push(i); }); });
    var meilleur = null, score = 1e9;
    for (var essai = 0; essai < 300; essai++) {
      var m = F.melanger(tous.slice()), moitie = Math.ceil(m.length / 2);
      var a = m.slice(0, moitie), b = m.slice(moitie);
      var seuls = plats.filter(function (p) {
        return p.ing.every(function (i) { return a.indexOf(i) !== -1; }) || p.ing.every(function (i) { return b.indexOf(i) !== -1; });
      }).length;
      if (seuls < score) { score = seuls; meilleur = [a, b]; if (!seuls) break; }
    }
    // Ordre fixe sur le téléphone (celui du tableau ING) : plus facile à retrouver.
    var ordre = Object.keys(ING);
    return meilleur.map(function (l) { return l.sort(function (x, y) { return ordre.indexOf(x) - ordre.indexOf(y); }); });
  }

  function lireRecords() { try { return JSON.parse(localStorage.getItem('jeutele-cuisine') || '{}'); } catch (e) { return {}; } }
  function ecrireRecords(r) { try { localStorage.setItem('jeutele-cuisine', JSON.stringify(r)); } catch (e) {} }

  function creer(api) {
    F.viderAnims();
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      service: Math.max(0, Math.min(2, window.CUISINE_SERVICE || 0)), phase: 'intro', t0: F.t,
      particules: new F.Particules(), banniere: null, flottants: [], vols: [], commandes: [], numCommande: 0,
      assiettes: [[], []], secoue: [0, 0], cible: [0, 1], reserves: [[], []], recettes: [[], []]
    };

    L.stats = function () { return { texte: '🍳 ' + SERVICES[S.service].nom }; };
    function joueur(i) { return L.joueurs[i]; }
    function autre(i) { return 1 - i; }
    function cfg() { return SERVICES[S.service]; }

    function banniere(texte, sous, couleur, duree) {
      S.banniere = { texte: texte, sous: sous || '', couleur: couleur || OR, t0: F.t, duree: duree || 2 };
      F.son.banniere();
    }

    // ---------- Déroulé d'un service ----------
    function demarrerService(n) {
      L.annulerTout('x');
      S.service = n;
      var c = cfg();
      S.plats = c.plats.map(function (p) { return { nom: p[0], ing: p.slice(1) }; });
      S.reserves = partager(S.plats);
      if (c.secret) {
        var m = F.melanger(S.plats.slice()), h = Math.ceil(m.length / 2);
        S.recettes = [m.slice(0, h), m.slice(h)];
      } else S.recettes = [[], []];
      S.phase = 'intro'; S.t0 = F.t;
      S.duree = window.CUISINE_DUREE || c.duree; S.reste = S.duree;
      S.argent = 0; S.servis = 0; S.rates = 0; S.perdus = 0;
      S.commandes = []; S.vols = []; S.flottants = []; S.assiettes = [[], []]; S.cible = [0, 1];
      S.prochaine = 1; S.dernierTic = 99; S.dernierCompte = 0; S.resultat = null;
      banniere(c.nom, c.sous, OR, INTRO - 3);
      F.musique(null);
      L.joueurs.forEach(function (P, i) { majTelephone(i); });
    }

    function majTelephone(i) {
      var P = joueur(i), Q = joueur(autre(i)), c = cfg();
      if (S.phase === 'fin') return;
      var texte;
      if (c.secret) texte = '📖 Tes recettes : ' + S.recettes[i].map(function (p) { return p.nom + ' = ' + emojis(p); }).join(' · ');
      else texte = 'Les commandes sont sur la télé. Dis à ' + Q.nom + ' ce qui te manque !';
      if (S.phase === 'intro') texte = 'Le service commence… ' + texte;
      var ciblee = S.cible[i] === i ? P : Q;
      var boutons = S.reserves[i].map(function (id) {
        return { id: 'i:' + id, label: ING[id][0], sous: ING[id][1], couleur: '#fff3dc' };
      });
      boutons.push({ id: 'vider', label: '🗑', sous: 'Vider', couleur: '#adb5bd' });
      boutons.push({ id: 'cible', label: '🍽', sous: S.cible[i] === i ? 'Pour : moi' : 'Pour : ' + Q.nom, couleur: ciblee.couleur });
      boutons.push({ id: 'servir', label: '🛎', sous: 'Servir', couleur: MENTHE });
      L.ui(P, {
        titre: 'Ta réserve', texte: texte, fond: FOND_TEL, mode: 'manette', disposition: 'grille cuisine', boutons: boutons
      });
    }

    function nouvelleCommande() {
      var c = cfg(), actives = S.commandes.filter(function (k) { return k.etat === 'ok'; });
      // On évite deux fois le même plat affiché en même temps quand c'est possible.
      var dispo = S.plats.filter(function (p) { return !actives.some(function (k) { return k.plat === p; }); });
      var plat = F.choisir(dispo.length ? dispo : S.plats);
      var vip = Math.random() < c.vip;
      var duree = c.temps * (vip ? 0.75 : 1) + (plat.ing.length - 2) * 4;
      S.commandes.push({ num: ++S.numCommande, plat: plat, vip: vip, t0: F.t, duree: duree, reste: duree, etat: 'ok', x: 1700, tFin: 0 });
      F.son.clic();
      setTimeout(function () { if (!L.arrete) F.son.tic(); }, 90);
    }

    function majService(dt) {
      if (S.phase === 'intro') {
        if ((F.t - S.t0) * F.V > INTRO) {
          S.phase = 'jeu';
          F.son.go();
          F.musique('minijeu');
          L.joueurs.forEach(function (P, i) { majTelephone(i); });
        }
        return;
      }
      if (S.phase !== 'jeu') return;
      S.pause = L.joueurs.some(function (P) { return !L.connecte(P); });
      if (S.pause) return;
      S.reste -= dt;
      if (S.reste <= 10 && Math.ceil(S.reste) !== S.dernierTic) { S.dernierTic = Math.ceil(S.reste); F.son.tic(); }
      if (S.reste <= 0) { finService(); return; }
      var c = cfg(), actives = S.commandes.filter(function (k) { return k.etat === 'ok'; });
      S.prochaine -= dt;
      if (!actives.length && S.prochaine > 1.2) S.prochaine = 1.2;
      if (S.prochaine <= 0 && actives.length < c.max) { nouvelleCommande(); S.prochaine = F.alea(c.cadence[0], c.cadence[1]); }
      actives.forEach(function (k) {
        k.reste -= dt;
        if (k.reste <= 0) {
          k.etat = 'perdue'; k.tFin = F.t; S.perdus++;
          gagner(-5, k.x + 135, 260);
          F.son.perte();
        }
      });
    }

    function finService() {
      S.phase = 'fin'; S.t0 = F.t; F.musique(null);
      S.commandes.forEach(function (k) { if (k.etat === 'ok') { k.etat = 'perdue'; k.tFin = F.t; } });
      var c = cfg(), etoiles = c.objectifs.filter(function (o) { return S.argent >= o; }).length;
      var rec = lireRecords(), ancien = rec[S.service], nouveau = !ancien || S.argent > ancien.argent;
      if (nouveau) { rec[S.service] = { argent: S.argent, etoiles: etoiles }; ecrireRecords(rec); }
      S.resultat = { etoiles: etoiles, record: nouveau ? null : ancien, nouveau: nouveau && S.argent > 0 };
      F.son.cymbale();
      setTimeout(function () { if (!L.arrete) (etoiles ? F.son.fanfare : F.son.perte)(); }, 700);
      for (var e = 0; e < etoiles; e++) S.particules.gerbe(650 + e * 150, 330, 30, { couleurs: [OR, CREME, MENTHE], vmax: 600 });
      var suite = S.service < SERVICES.length - 1;
      L.joueurs.forEach(function (P) {
        var b = [];
        if (suite) b.push({ id: 'suivant', label: '➡️ ' + SERVICES[S.service + 1].nom, couleur: MENTHE });
        b.push({ id: 'rejouer', label: '🔁 Rejouer ce service', couleur: OR });
        if (!suite) b.push({ id: 'debut', label: '🍳 Recommencer au midi', couleur: MENTHE });
        b.push({ id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' });
        L.demander(P, {
          emoji: ['😬', '⭐', '⭐⭐', '⭐⭐⭐'][etoiles], titre: 'Service terminé : ' + S.argent + ' €',
          texte: S.servis + ' plat' + (S.servis > 1 ? 's' : '') + ' servi' + (S.servis > 1 ? 's' : '') + '. On continue ?',
          fond: FOND_TEL, boutons: b
        }, 'attendre', 3600).then(choixFin);
      });
    }

    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      if (r === 'suivant') demarrerService(S.service + 1);
      else if (r === 'debut') demarrerService(0);
      else demarrerService(S.service);
    }

    // ---------- Actions des téléphones ----------
    function gagner(n, x, y) {
      S.argent = Math.max(0, S.argent + n);
      S.flottants.push({ txt: (n > 0 ? '+' : '−') + Math.abs(n) + ' €', x: x, y: y, t0: F.t, couleur: n > 0 ? MENTHE : CORAIL });
    }

    function enVol(k) { return S.vols.filter(function (v) { return v.vers === k; }).length; }

    function ajouter(i, id) {
      if (S.reserves[i].indexOf(id) === -1) return;
      var k = S.cible[i];
      if (S.assiettes[k].length + enVol(k) >= MAX_ASSIETTE) {
        F.son.buzz(); S.secoue[k] = 0.4;
        S.flottants.push({ txt: 'Assiette pleine !', x: xAssiette(k), y: 560, t0: F.t, couleur: CORAIL });
        return;
      }
      S.vols.push({ id: id, de: i, vers: k, t0: F.t, d: 0.45 });
      F.son.pop();
    }

    function vider(i) {
      var k = S.cible[i];
      if (!S.assiettes[k].length) return;
      S.assiettes[k].forEach(function (id) {
        S.particules.ajouter(xAssiette(k), 690, { vx: F.alea(-200, 200), vy: F.alea(-400, -200), g: 1200, vie: 0.8, taille: 10, couleur: '#c9b79c' });
      });
      S.assiettes[k] = [];
      F.son.de();
    }

    function servir(i) {
      var k = S.cible[i], a = S.assiettes[k];
      if (!a.length) { F.son.buzz(); return; }
      var ok = S.commandes.filter(function (c) { return c.etat === 'ok' && pareil(c.plat.ing, a); })
        .sort(function (x, y) { return x.reste - y.reste; })[0];
      S.assiettes[k] = [];
      if (ok) {
        ok.etat = 'servie'; ok.tFin = F.t; S.servis++;
        var prix = 4 * ok.plat.ing.length + Math.round(5 * Math.max(0, ok.reste / ok.duree));
        if (ok.vip) prix *= 2;
        gagner(prix, xAssiette(k), 560);
        S.particules.gerbe(xAssiette(k), 680, 26, { couleurs: [OR, MENTHE, CREME], vmax: 500 });
        F.son.gain();
      } else {
        S.rates++; S.secoue[k] = 0.6;
        gagner(-3, xAssiette(k), 560);
        S.flottants.push({ txt: 'Aucune commande comme ça !', x: xAssiette(k), y: 510, t0: F.t, couleur: CORAIL });
        F.son.buzz();
      }
    }

    function changerCible(i) {
      S.cible[i] = autre(S.cible[i]);
      F.son.clic();
      majTelephone(i);
    }

    function majVols() {
      for (var n = S.vols.length - 1; n >= 0; n--) {
        var v = S.vols[n];
        if ((F.t - v.t0) * F.V >= v.d) {
          S.vols.splice(n, 1);
          if (S.assiettes[v.vers].length < MAX_ASSIETTE) S.assiettes[v.vers].push(v.id);
          F.son.tic();
        }
      }
    }

    // ---------- Dessin ----------
    function xAssiette(k) { return k === 0 ? 560 : 1040; }
    function xChef(i) { return i === 0 ? 150 : 1450; }
    var Y_ASSIETTE = 700, Y_CHEF = 690;

    function emoji(c, e, x, y, taille) {
      c.font = Math.round(taille) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
      c.fillText(e, x, y);
    }

    function texteAjuste(c, txt, x, y, largeur, taille, couleur, poids) {
      c.font = (poids || 700) + ' ' + taille + 'px ' + F.POLICE;
      var w = c.measureText(txt).width;
      if (w > largeur) taille = Math.max(12, taille * largeur / w);
      F.texte(c, txt, x, y, taille, couleur, { contour: false, poids: poids });
    }

    var fondCache = null;
    function fond(c) {
      if (!fondCache) {
        fondCache = document.createElement('canvas'); fondCache.width = 1600; fondCache.height = 900;
        var f = fondCache.getContext('2d');
        // Mur carrelé
        f.fillStyle = '#f2e8d5'; f.fillRect(0, 0, 1600, 900);
        f.strokeStyle = '#ddcfb4'; f.lineWidth = 3;
        for (var y = 80, r = 0; y < 560; y += 40, r++) {
          f.beginPath(); f.moveTo(0, y); f.lineTo(1600, y); f.stroke();
          for (var x = (r % 2) * 40; x < 1600; x += 80) { f.beginPath(); f.moveTo(x, y); f.lineTo(x, y + 40); f.stroke(); }
        }
        // Frise
        f.fillStyle = '#c8553d'; f.fillRect(0, 500, 1600, 16);
        // Plan de travail en inox
        var g = f.createLinearGradient(0, 540, 0, 640);
        g.addColorStop(0, '#d7dde2'); g.addColorStop(1, '#a9b4bd');
        f.fillStyle = g; f.fillRect(0, 540, 1600, 360);
        f.fillStyle = 'rgba(255,255,255,.35)'; f.fillRect(0, 540, 1600, 6);
        for (var k = 0; k < 14; k++) { f.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.04 * (k % 3)) + ')'; f.fillRect(k * 120 + 30, 560, 3, 340); }
        // Bandeau du haut
        f.fillStyle = ENCRE; f.fillRect(0, 0, 1600, 80);
        // Barre à tickets
        f.fillStyle = '#5c677d'; f.fillRect(40, 98, 1520, 14);
        f.fillStyle = '#8d99ae'; f.fillRect(40, 98, 1520, 4);
      }
      c.drawImage(fondCache, 0, 0);
    }

    function entete(c) {
      var c0 = cfg();
      F.texte(c, 'Cuisine à deux', 40, 40, 38, CREME, { contour: false, align: 'left' });
      F.texte(c, c0.nom, 330, 42, 26, OR, { contour: false, align: 'left', poids: 600 });
      var r = Math.max(0, Math.ceil(S.phase === 'intro' ? S.duree : S.reste));
      var txt = Math.floor(r / 60) + ':' + ('0' + r % 60).slice(-2);
      var urgent = S.phase === 'jeu' && r <= 10;
      F.texte(c, '⏱ ' + txt, 800, 42, urgent ? 46 + 4 * Math.sin(F.t * 12) : 42, urgent ? CORAIL : CREME, { contour: false });
      F.texte(c, '💰 ' + S.argent + ' €', 1300, 42, 38, OR, { contour: false, align: 'right' });
      // Objectifs : 3 étoiles
      c0.objectifs.forEach(function (o, n) {
        var x = 1360 + n * 70, atteint = S.argent >= o;
        F.etoile(c, x, 34, 20, 0, atteint ? 1 : 0.25);
        F.texte(c, String(o), x, 66, 15, atteint ? OR : 'rgba(255,250,240,.5)', { contour: false, poids: 600 });
      });
    }

    function ticket(c, k) {
      var largeur = 270, h = 210, attente = (F.t - k.tFin) * F.V;
      var y = 112, alpha = 1;
      if (k.etat === 'servie') { y -= attente * 500; alpha = 1 - attente / 0.6; }
      if (k.etat === 'perdue') { y += attente * attente * 900; alpha = 1 - attente / 0.7; }
      if (alpha <= 0) return;
      var frac = Math.max(0, k.reste / k.duree);
      c.save(); c.globalAlpha = alpha;
      var oscille = k.etat === 'ok' && frac < 0.25 ? Math.sin(F.t * 20) * 3 : 0;
      c.translate(k.x + largeur / 2 + oscille, y);
      c.rotate(Math.sin(F.t * 1.3 + k.num) * 0.012);
      // Papier
      c.fillStyle = 'rgba(0,0,0,.18)'; F.rr(c, -largeur / 2 + 6, 10, largeur, h, 10); c.fill();
      c.fillStyle = k.vip ? '#fff3c4' : '#fffdf5'; F.rr(c, -largeur / 2, 4, largeur, h, 10); c.fill();
      if (k.vip) { c.strokeStyle = OR; c.lineWidth = 6; F.rr(c, -largeur / 2, 4, largeur, h, 10); c.stroke(); }
      // Pince
      c.fillStyle = '#6c757d'; F.rr(c, -26, -6, 52, 22, 5); c.fill();
      // Numéro + VIP
      F.texte(c, 'n° ' + k.num, -largeur / 2 + 16, 34, 18, '#8d99ae', { contour: false, align: 'left', poids: 600 });
      if (k.vip) F.texte(c, '⭐ VIP ×2', largeur / 2 - 14, 34, 18, '#b07d00', { contour: false, align: 'right' });
      texteAjuste(c, k.plat.nom, 0, 70, largeur - 30, 28, ENCRE);
      // Ingrédients (ou points d'interrogation pour la carte secrète)
      var n = k.plat.ing.length, pas = Math.min(60, (largeur - 30) / n);
      for (var m = 0; m < n; m++) {
        var x = (m - (n - 1) / 2) * pas;
        if (cfg().secret) {
          c.fillStyle = '#e9e2d0'; c.beginPath(); c.arc(x, 125, 24, 0, 7); c.fill();
          F.texte(c, '?', x, 127, 30, '#8d99ae', { contour: false });
        } else emoji(c, ING[k.plat.ing[m]][0], x, 125, 46);
      }
      // Jauge de temps
      var coul = frac > 0.5 ? MENTHE : frac > 0.25 ? OR : CORAIL;
      c.fillStyle = '#e9e2d0'; F.rr(c, -largeur / 2 + 16, 172, largeur - 32, 18, 9); c.fill();
      c.fillStyle = coul; F.rr(c, -largeur / 2 + 16, 172, Math.max(18, (largeur - 32) * frac), 18, 9); c.fill();
      if (k.etat === 'servie') { c.rotate(-0.2); F.texte(c, 'SERVI !', 0, 110, 54, MENTHE, { contour: '#fff' }); }
      if (k.etat === 'perdue' && S.phase === 'jeu') { c.rotate(0.15); F.texte(c, 'Trop tard…', 0, 110, 44, CORAIL, { contour: '#fff' }); }
      c.restore();
    }

    function tickets(c, dt) {
      var slot = 0;
      S.commandes = S.commandes.filter(function (k) { return k.etat === 'ok' || (F.t - k.tFin) * F.V < 0.8; });
      S.commandes.forEach(function (k) {
        if (k.etat === 'ok') { k.cible = 70 + slot * 296; slot++; }
        if (k.cible !== undefined) k.x += (k.cible - k.x) * Math.min(1, dt * 8);
      });
      S.commandes.forEach(function (k) { ticket(c, k); });
      if (S.phase === 'jeu' && !slot) F.texte(c, 'En attente des clients…', 800, 220, 30, '#8d99ae', { contour: false, poids: 600 });
    }

    function positionsAssiette(n) {
      if (n === 1) return [[0, 0]];
      var l = [];
      for (var m = 0; m < n; m++) { var a = -Math.PI / 2 + m * Math.PI * 2 / n; l.push([Math.cos(a) * 58, Math.sin(a) * 44]); }
      return l;
    }

    function assiette(c, k, dt) {
      var P = joueur(k), x = xAssiette(k), y = Y_ASSIETTE;
      if (S.secoue[k] > 0) { x += Math.sin(F.t * 60) * 14 * S.secoue[k]; S.secoue[k] = Math.max(0, S.secoue[k] - dt); }
      // Ombre + assiette
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 8, y + 16, 165, 108, 0, 0, 7); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x, y, 160, 104, 0, 0, 7); c.fill();
      c.strokeStyle = P.couleur; c.lineWidth = 8; c.beginPath(); c.ellipse(x, y, 150, 96, 0, 0, 7); c.stroke();
      c.fillStyle = '#f4f1ea'; c.beginPath(); c.ellipse(x, y + 4, 105, 66, 0, 0, 7); c.fill();
      var a = S.assiettes[k], pos = positionsAssiette(a.length);
      a.forEach(function (id, m) { emoji(c, ING[id][0], x + pos[m][0], y + pos[m][1], 64); });
      // Le plat reconnu s'affiche sous l'assiette (sauf carte secrète : à vous de savoir !)
      var plat = null;
      if (a.length && !cfg().secret) S.plats.forEach(function (p) { if (pareil(p.ing, a)) plat = p; });
      texteAjuste(c, 'Assiette de ' + P.nom, x, y + 140, 330, 28, F.assombrir(P.couleur, 0.15));
      if (plat) F.texte(c, '✔ ' + plat.nom, x, y - 130, 26, '#2a9d8f', { contour: '#fff' });
    }

    function chef(c, i) {
      var P = joueur(i), x = xChef(i), y = Y_CHEF;
      // Flèche vers l'assiette choisie
      var cx = xAssiette(S.cible[i]) + (i === 0 ? -60 : 60), cy = Y_ASSIETTE - 70;
      var mx = (x + cx) / 2, my = Math.min(y, cy) - (S.cible[i] === i ? 90 : 230);
      c.save(); c.strokeStyle = P.couleur; c.lineWidth = 7; c.setLineDash([16, 12]); c.lineDashOffset = -F.t * 40; c.globalAlpha = 0.75;
      c.beginPath(); c.moveTo(x, y - 110); c.quadraticCurveTo(mx, my, cx, cy); c.stroke();
      c.setLineDash([]);
      var ang = Math.atan2(cy - my, cx - mx);
      c.fillStyle = P.couleur; c.beginPath();
      c.moveTo(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16);
      c.lineTo(cx + Math.cos(ang + 2.5) * 26, cy + Math.sin(ang + 2.5) * 26);
      c.lineTo(cx + Math.cos(ang - 2.5) * 26, cy + Math.sin(ang - 2.5) * 26); c.fill();
      c.restore();
      // Tête + toque
      var bob = Math.sin(F.t * 3 + i) * 4;
      c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + 80, 70, 16, 0, 0, 7); c.fill();
      c.fillStyle = P.couleur; F.rr(c, x - 62, y + 10 + bob, 124, 70, 30); c.fill();
      c.fillStyle = '#ffe0c2'; c.beginPath(); c.arc(x, y - 10 + bob, 46, 0, 7); c.fill();
      c.fillStyle = ENCRE; c.beginPath(); c.arc(x - 15, y - 14 + bob, 5, 0, 7); c.arc(x + 15, y - 14 + bob, 5, 0, 7); c.fill();
      c.strokeStyle = ENCRE; c.lineWidth = 4; c.beginPath(); c.arc(x, y - 2 + bob, 14, 0.3, Math.PI - 0.3); c.stroke();
      c.fillStyle = '#ffffff';
      F.rr(c, x - 38, y - 66 + bob, 76, 26, 6); c.fill();
      [[-26, -82, 22], [0, -96, 28], [26, -82, 22]].forEach(function (b) { c.beginPath(); c.arc(x + b[0], y + b[1] + bob, b[2], 0, 7); c.fill(); });
      c.strokeStyle = '#e6e6e6'; c.lineWidth = 3; F.rr(c, x - 38, y - 66 + bob, 76, 26, 6); c.stroke();
      texteAjuste(c, P.nom, x, y + 118, 240, 30, ENCRE);
      if (!L.connecte(P)) F.texte(c, '📵 déconnecté', x, y + 152, 22, CORAIL, { contour: false });
    }

    function vols(c) {
      S.vols.forEach(function (v) {
        var p = Math.min(1, (F.t - v.t0) * F.V / v.d), e = F.ease.out(p);
        var x0 = xChef(v.de), y0 = Y_CHEF - 40, k = v.vers;
        var pos = positionsAssiette(S.assiettes[k].length + 1), dest = pos[pos.length - 1];
        var x1 = xAssiette(k) + dest[0], y1 = Y_ASSIETTE + dest[1];
        var haut = v.de === k ? 120 : 260;
        var x = F.lerp(x0, x1, e), y = F.lerp(y0, y1, e) - Math.sin(p * Math.PI) * haut;
        c.save(); c.translate(x, y); c.rotate(p * Math.PI * 2 * (v.de === 0 ? 1 : -1));
        emoji(c, ING[v.id][0], 0, 0, 60); c.restore();
      });
    }

    function passe(c) {
      var x = 800, y = 650;
      c.fillStyle = '#5c677d'; F.rr(c, x - 70, y + 50, 140, 20, 8); c.fill();
      c.fillStyle = OR; c.beginPath(); c.arc(x, y + 48, 54, Math.PI, 0); c.fill();
      c.fillStyle = '#e0a800'; c.beginPath(); c.arc(x, y - 10, 10, 0, 7); c.fill();
      F.texte(c, 'Passe', x, y + 100, 24, '#5c677d', { contour: false, poids: 600 });
      if (cfg().secret) F.texte(c, '📖 Carte secrète : chacun a la moitié des recettes sur son téléphone', 800, 470, 26, '#8a6d4b', { contour: false, poids: 600 });
    }

    function flottants(c) {
      S.flottants = S.flottants.filter(function (f) { return (F.t - f.t0) * F.V < 1.4; });
      S.flottants.forEach(function (f) {
        var a = (F.t - f.t0) * F.V;
        c.globalAlpha = Math.max(0, 1 - a / 1.4);
        F.texte(c, f.txt, f.x, f.y - a * 70, 40, f.couleur, { contour: '#fff' });
      });
      c.globalAlpha = 1;
    }

    function banniereDessin(c) {
      var b = S.banniere;
      if (!b) return;
      var t = (F.t - b.t0) * F.V;
      if (t > b.duree) { S.banniere = null; return; }
      var e = Math.min(1, t / 0.3), s = Math.max(0, (t - (b.duree - 0.3)) / 0.3), h = 180;
      c.save(); c.globalAlpha = 1 - s; c.translate(800, 450); c.scale(F.ease.back(e), F.ease.back(e));
      c.fillStyle = 'rgba(0,0,0,.4)'; F.rr(c, -594, -h / 2 + 10, 1200, h, 30); c.fill();
      c.fillStyle = b.couleur; F.rr(c, -600, -h / 2, 1200, h, 30); c.fill();
      texteAjuste(c, b.texte, 0, -30, 1120, 66, ENCRE);
      texteAjuste(c, b.sous, 0, 44, 1120, 32, ENCRE, 600);
      c.restore();
    }

    function compteARebours(c) {
      if (S.phase !== 'intro') return;
      var t = (F.t - S.t0) * F.V;
      if (t < INTRO - 3) return; // la bannière est encore là
      var n = Math.ceil(INTRO - t), p = (INTRO - t) - (n - 1);
      if (n !== S.dernierCompte) { S.dernierCompte = n; F.son.compte(); }
      c.save(); c.globalAlpha = Math.min(1, p * 2);
      F.texte(c, String(n), 800, 330, 140 + 40 * (1 - p), CREME, { contour: ENCRE, epaisseur: 16 });
      c.restore();
    }

    function pauseDessin(c) {
      if (!S.pause || S.phase !== 'jeu') return;
      c.fillStyle = 'rgba(43,45,66,.75)'; c.fillRect(0, 0, 1600, 900);
      var absent = L.joueurs.filter(function (P) { return !L.connecte(P); })[0];
      F.texte(c, '⏸ Pause', 800, 400, 80, CREME, { contour: false });
      if (absent) F.texte(c, absent.nom + ' s\'est déconnecté(e) : on attend son retour', 800, 480, 32, OR, { contour: false, poids: 600 });
    }

    function resultatDessin(c) {
      if (S.phase !== 'fin' || !S.resultat) return;
      var a = Math.min(1, (F.t - S.t0) * F.V / 0.5), R = S.resultat, c0 = cfg();
      c.save(); c.globalAlpha = a;
      c.fillStyle = 'rgba(43,45,66,.6)'; c.fillRect(0, 0, 1600, 900);
      c.translate(800, 470); c.scale(F.ease.back(a), F.ease.back(a));
      c.fillStyle = 'rgba(0,0,0,.3)'; F.rr(c, -444, -296, 900, 600, 34); c.fill();
      c.fillStyle = CREME; F.rr(c, -450, -300, 900, 600, 34); c.fill();
      c.strokeStyle = OR; c.lineWidth = 6; F.rr(c, -450, -300, 900, 600, 34); c.stroke();
      F.texte(c, c0.nom + ' terminé !', 0, -240, 48, ENCRE, { contour: false });
      for (var e = 0; e < 3; e++) {
        var on = e < R.etoiles, z = on ? 1 + 0.06 * Math.sin(F.t * 4 + e) : 1;
        F.etoile(c, (e - 1) * 150, -130 - (e === 1 ? 20 : 0), 60 * z, 0, on ? 1 : 0.12);
      }
      F.texte(c, S.argent + ' €', 0, -10, 76, '#2a9d8f', { contour: false });
      F.texte(c, S.servis + ' servi' + (S.servis > 1 ? 's' : '') + ' · ' + S.rates + ' raté' + (S.rates > 1 ? 's' : '') +
        ' · ' + S.perdus + ' client' + (S.perdus > 1 ? 's' : '') + ' parti' + (S.perdus > 1 ? 's' : ''), 0, 70, 30, ENCRE, { contour: false, poids: 600 });
      F.texte(c, 'Objectifs : ' + c0.objectifs.join(' / ') + ' €', 0, 118, 24, ACIER, { contour: false, poids: 600 });
      if (R.nouveau) F.texte(c, '🏆 Nouveau record !', 0, 172, 34, '#c8553d', { contour: false });
      else if (R.record) F.texte(c, 'Record : ' + R.record.argent + ' €', 0, 172, 28, ACIER, { contour: false, poids: 600 });
      F.texte(c, 'La suite se choisit sur le téléphone', 0, 240, 24, ACIER, { contour: false, poids: 600 });
      c.restore();
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majService(dt); majVols();
      F.virtuel(c, W, H, ENCRE);
      fond(c);
      entete(c);
      tickets(c, dt);
      passe(c);
      assiette(c, 0, dt); assiette(c, 1, dt);
      chef(c, 0); chef(c, 1);
      vols(c);
      S.particules.dessiner(c);
      flottants(c);
      compteARebours(c);
      pauseDessin(c);
      resultatDessin(c);
      banniereDessin(c);
      c.restore();
    }

    L.initialiser({});
    demarrerService(S.service);

    return {
      image: image,
      message: function (j, m) {
        if (L.recevoir(j, m)) return;
        var P = L.PDe(j);
        if (!P || m.t !== 'bouton' || !m.appui) return;
        var i = L.joueurs.indexOf(P);
        if (m.b === 'cible') { changerCible(i); return; }
        if (S.phase !== 'jeu' || S.pause) return;
        if (m.b.indexOf('i:') === 0) ajouter(i, m.b.slice(2));
        else if (m.b === 'servir') servir(i);
        else if (m.b === 'vider') vider(i);
      },
      arrivee: function (j) {
        var P = L.PDe(j);
        if (P) L.arrivee(j);
        else L.arrivee(j, { emoji: '🍿', titre: 'Service en cours', texte: 'Regarde la télé ! Cette cuisine se joue à deux.', fond: FOND_TEL });
      },
      fin: function () { L.fin(); F.musique(null); F.viderAnims(); },
      // Pour les tests : accès à l'état et aux actions.
      _test: { S: S, ajouter: ajouter, servir: servir, vider: vider, changerCible: changerCible, finService: finService }
    };
  }

  Console.ajouterJeu({
    id: 'cuisine', nom: 'Cuisine à deux', emoji: '🍳', fond: 'linear-gradient(135deg,#c8553d,#ffc857)',
    description: 'En équipe : les commandes tombent, chacun n\'a que la moitié des ingrédients sur son téléphone. Parlez-vous et servez à temps !',
    min: 2, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
