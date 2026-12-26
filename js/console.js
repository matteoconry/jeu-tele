/*
 * Console télé : salle PeerJS, joueurs, menu, catalogue, paramètres.
 * Les jeux s'ajoutent avec Console.ajouterJeu({...}) (voir jeux/test-manettes.js).
 *
 * Messages téléphone → télé :
 *   {t:'profil', nom, couleur}   {t:'choisir', id}   {t:'param', cle, valeur}   {t:'menu'}
 *   {t:'dir', x, y}   {t:'bouton', b:'A'|'B', appui:true|false}   {t:'ping', ts}
 * Messages télé → téléphone :
 *   {t:'bienvenue', numero, couleur, nom}   {t:'plein'}   {t:'pong', ts}
 *   {t:'ecran', ecran:'menu', jeux, params, joueurs}   {t:'ecran', ecran:'jeu', jeu, boutons}
 */
var Console = (function () {
  'use strict';
  // À augmenter à chaque mise en ligne qui touche la manette : un téléphone avec une autre version se recharge tout seul.
  var VERSION = 29;

  var COULEURS = ['#ff6b35', '#4ecdc4', '#ffd166', '#c77dff', '#80ed99', '#ff8fab', '#4895ef', '#e9edc9'];
  var PREFIXE = 'jeutele-mc-';
  var LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var MAX_PLACES = 4;

  var jeux = [];          // catalogue
  var joueurs = [];       // index = numéro - 1 ; {numero, idTel, conn, nom, couleur, ping}
  var params = { maxJoueurs: 2, son: true, latence: true };
  var jeuEnCours = null;  // {def, inst}
  var selectionId = null; // jeu surligné dans le catalogue (par id : l'ordre change avec le nombre de joueurs)
  var peer = null, code = null, tentatives = 0, urlManette = '';

  try {
    var p = JSON.parse(localStorage.getItem('jeutele-params') || 'null');
    if (p) for (var k in params) if (k in p) params[k] = p[k];
  } catch (e) {}

  function $(id) { return document.getElementById(id); }
  function etat(txt) { $('etat').textContent = txt; }
  function nouveauCode() {
    var c = '';
    for (var i = 0; i < 5; i++) c += LETTRES.charAt(Math.floor(Math.random() * LETTRES.length));
    return c;
  }
  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastMinuteur = null;
  function toast(txt) {
    var el = $('toast');
    el.textContent = txt;
    el.className = 'visible';
    clearTimeout(toastMinuteur);
    toastMinuteur = setTimeout(function () { el.className = ''; }, 2500);
  }

  // ---------- Son (petits bips, sans fichier) ----------
  var audio = null;
  function son(freq, duree) {
    if (!params.son) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq || 660;
      g.gain.setValueAtTime(0.12, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (duree || 0.15));
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + (duree || 0.15));
    } catch (e) {}
  }

  // ---------- Joueurs ----------
  function connectes() {
    var r = [];
    for (var i = 0; i < joueurs.length; i++) if (joueurs[i] && joueurs[i].conn) r.push(joueurs[i]);
    return r;
  }
  function envoyer(j, m) { if (j && j.conn && j.conn.open) { try { j.conn.send(m); } catch (e) {} } }
  function diffuser(m) { for (var i = 0; i < joueurs.length; i++) envoyer(joueurs[i], m); }

  function couleurLibre(voulue, saufNumero) {
    var prises = {};
    for (var i = 0; i < joueurs.length; i++) {
      var j = joueurs[i];
      if (j && j.conn && j.numero !== saufNumero) prises[j.couleur] = true;
    }
    if (voulue && COULEURS.indexOf(voulue) !== -1 && !prises[voulue]) return voulue;
    for (var c = 0; c < COULEURS.length; c++) if (!prises[COULEURS[c]]) return COULEURS[c];
    return COULEURS[0];
  }
  function nettoyerNom(n, numero) {
    n = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14);
    return n || ('Joueur ' + numero);
  }

  function accueillir(conn) {
    conn.on('open', function () {
      var meta = conn.metadata || {};
      var idTel = meta.idTel || conn.peer;
      var place = -1, i;

      for (i = 0; i < joueurs.length; i++) if (joueurs[i] && joueurs[i].idTel === idTel) place = i;
      // Même prénom qu'un joueur parti ou muet (autre navigateur sur le même téléphone, page rouverte…) : on reprend sa place.
      if (place === -1 && meta.nom) {
        var cle = cleNom(meta.nom);
        for (i = 0; i < joueurs.length; i++) {
          var x = joueurs[i];
          if (x && cleNom(x.nom) === cle && (!x.conn || Date.now() - x.vu > 3000)) { place = i; break; }
        }
      }
      if (place === -1) {
        // Une place libre parmi les places autorisées (jamais utilisée, ou joueur parti).
        for (i = 0; i < params.maxJoueurs; i++) if (!joueurs[i] || !joueurs[i].conn) { place = i; break; }
      }
      // Salle pleine : on prend la place d'un téléphone muet depuis plus de 3 s (connexion morte).
      if (place === -1) {
        for (i = 0; i < params.maxJoueurs; i++) if (joueurs[i] && Date.now() - joueurs[i].vu > 3000) { place = i; break; }
      }
      if (place === -1) {
        conn.send({ t: 'plein', max: params.maxJoueurs });
        setTimeout(function () { conn.close(); }, 800);
        return;
      }

      var ancien = joueurs[place];
      if (ancien && ancien.conn && ancien.conn !== conn) { var vieux = ancien.conn; ancien.conn = null; try { vieux.close(); } catch (e) {} }
      var numero = place + 1;
      var j = {
        numero: numero, idTel: idTel, conn: conn, ping: null, vu: Date.now(),
        nom: nettoyerNom(meta.nom || (ancien && ancien.nom), numero),
        couleur: couleurLibre(meta.couleur || (ancien && ancien.couleur), numero)
      };
      joueurs[place] = j;

      envoyer(j, { t: 'bienvenue', numero: numero, nom: j.nom, couleur: j.couleur, couleurs: COULEURS, version: VERSION });
      toast(j.nom + ' a rejoint la partie');
      son(880, 0.12);
      if (jeuEnCours) {
        envoyer(j, ecranJeu());
        if (jeuEnCours.inst.arrivee) jeuEnCours.inst.arrivee(j);
      }
      majTout();

      conn.on('data', function (m) { recevoir(j, conn, m); });
      conn.on('close', function () { depart(j, conn); });
      conn.on('error', function () { depart(j, conn); });
    });
  }

  function depart(j, conn) {
    if (j.conn !== conn) return;
    j.conn = null;
    try { conn.close(); } catch (e) {}
    toast(j.nom + ' est déconnecté');
    if (jeuEnCours && jeuEnCours.inst.depart) jeuEnCours.inst.depart(j);
    nettoyerPartis();
    majTout();
  }
  function cleNom(n) { return String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  // Hors partie, un joueur déconnecté libère sa ligne (pendant une partie on le garde pour qu'il puisse revenir).
  function nettoyerPartis() {
    if (jeuEnCours) return;
    for (var i = 0; i < joueurs.length; i++) if (joueurs[i] && !joueurs[i].conn) joueurs[i] = null;
  }
  // Un téléphone envoie un ping toutes les 2 s : sans nouvelles depuis 15 s, il est parti (écran éteint, onglet fermé…).
  setInterval(function () {
    var t = Date.now();
    for (var i = 0; i < joueurs.length; i++) {
      var j = joueurs[i];
      if (j && j.conn && t - j.vu > 15000) depart(j, j.conn);
    }
  }, 1000);

  function recevoir(j, conn, m) {
    if (j.conn !== conn || !m || typeof m !== 'object') return;
    j.vu = Date.now();
    switch (m.t) {
      case 'ping':
        envoyer(j, { t: 'pong', ts: m.ts });
        if (typeof m.dernier === 'number') { j.ping = Math.round(m.dernier); majJoueursLegers(); }
        return;
      case 'profil':
        j.nom = nettoyerNom(m.nom, j.numero);
        j.couleur = couleurLibre(m.couleur, j.numero);
        envoyer(j, { t: 'bienvenue', numero: j.numero, nom: j.nom, couleur: j.couleur, couleurs: COULEURS });
        majTout();
        return;
      case 'choisir':
        lancer(m.id, j);
        return;
      case 'param':
        changerParam(m.cle, m.valeur, j);
        return;
      case 'menu':
        // Un jeu peut réserver le retour au menu (ex. loto : seul l'animateur).
        if (jeuEnCours && jeuEnCours.inst.menu && jeuEnCours.inst.menu(j) === false) return;
        if (jeuEnCours) { toast(j.nom + ' revient au menu'); retourMenu(); }
        return;
      case 'pleinEcran':
        pleinEcranDepuisTelephone(j);
        return;
    }
    if (jeuEnCours && jeuEnCours.inst.message) jeuEnCours.inst.message(j, m);
  }

  // ---------- Paramètres ----------
  var DESCR_PARAMS = {
    maxJoueurs: { nom: 'Joueurs max', valeurs: [2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 30, 40, 50, 60] },
    son: { nom: 'Son', valeurs: [true, false] },
    latence: { nom: 'Afficher la latence', valeurs: [true, false] }
  };
  function changerParam(cle, valeur, j) {
    var d = DESCR_PARAMS[cle];
    if (!d || d.valeurs.indexOf(valeur) === -1) return;
    params[cle] = valeur;
    try { localStorage.setItem('jeutele-params', JSON.stringify(params)); } catch (e) {}
    if (j) toast(j.nom + ' : ' + d.nom + ' → ' + texteValeur(valeur));
    majTout();
  }
  function texteValeur(v) { return v === true ? 'oui' : (v === false ? 'non' : String(v)); }

  // ---------- Catalogue et jeux ----------
  function ajouterJeu(def) {
    def.min = def.min || 1;
    def.max = def.max || MAX_PLACES;
    def.dispo = def.dispo !== false;
    jeux.push(def);
  }

  function jeuxPourTelephone() {
    var n = connectes().length;
    return jeux.map(function (d) {
      var ok = d.dispo && n >= d.min && n <= d.max;
      return {
        id: d.id, nom: d.nom, emoji: d.emoji || '🎮', description: d.description || '', vignette: d.vignette, fond: d.fond,
        min: d.min, max: d.max, jouable: ok,
        raison: !d.dispo ? 'Bientôt' : (n < d.min ? 'Il faut ' + d.min + ' joueur' + (d.min > 1 ? 's' : '') : n > d.max ? d.max + ' joueur' + (d.max > 1 ? 's' : '') + ' maximum' : '')
      };
    }).map(function (g, i) { g.rang = i; return g; }).sort(function (a, b) {
      // Les jeux jouables avec le nombre de joueurs actuel d'abord (même ordre que le catalogue), les autres après.
      return (a.jouable === b.jouable) ? a.rang - b.rang : (a.jouable ? -1 : 1);
    });
  }

  function lancer(id, parQui) {
    if (jeuEnCours) return;
    var def = null;
    for (var i = 0; i < jeux.length; i++) if (jeux[i].id === id) def = jeux[i];
    if (!def) return;
    if (!def.dispo) { toast(def.nom + ' : bientôt disponible'); return; }
    if (connectes().length < def.min) { toast(def.nom + ' : il faut ' + def.min + ' joueur' + (def.min > 1 ? 's' : '')); return; }
    if (connectes().length > def.max) { toast(def.nom + ' : ' + def.max + ' joueurs maximum'); return; }

    $('menu').className = 'cache';
    $('nomJeu').textContent = (def.emoji || '') + ' ' + def.nom;
    $('barreJeu').className = def.barre === false ? '' : 'visible';
    son(520, 0.1); setTimeout(function () { son(780, 0.18); }, 110);

    // D'abord dire aux téléphones qu'on passe en jeu, ensuite créer le jeu (qui peut déjà leur écrire).
    jeuEnCours = { def: def, inst: {}, lanceur: parQui || null };
    diffuser(ecranJeu());
    jeuEnCours.inst = def.creer(api) || {};
    if (parQui) toast(parQui.nom + ' lance ' + def.nom);
    majTout();
  }

  function ecranJeu() {
    var d = jeuEnCours.def;
    return { t: 'ecran', ecran: 'jeu', jeu: { id: d.id, nom: d.nom, emoji: d.emoji }, boutons: d.boutons || ['A'], perso: !!d.perso };
  }

  function retourMenu() {
    if (jeuEnCours) {
      try { if (jeuEnCours.inst.fin) jeuEnCours.inst.fin(); } catch (e) { console.error(e); }
      jeuEnCours = null;
    }
    nettoyerPartis();
    $('menu').className = '';
    $('barreJeu').className = '';
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    majTout();
  }

  // API donnée à chaque jeu.
  var api = {
    joueurs: connectes,
    tousLesJoueurs: function () { return joueurs.filter(function (j) { return !!j; }); },
    envoyer: envoyer,
    diffuser: diffuser,
    son: son,
    toast: toast,
    quitter: retourMenu,
    lanceur: function () { return jeuEnCours && jeuEnCours.lanceur; },
    params: function () { return params; },
    reglerParam: function (cle, valeur) { changerParam(cle, valeur, null); },
    lienManette: function () { return urlManette; },
    salle: function () { return code; }
  };

  // ---------- Affichage du menu ----------
  function majTout() {
    majJoueurs();
    majCatalogue();
    majParams();
    majMiniJoueurs();
    if (!jeuEnCours) diffuser({ t: 'ecran', ecran: 'menu', jeux: jeuxPourTelephone(), params: params,
      descrParams: DESCR_PARAMS, joueurs: resumeJoueurs() });
    var n = connectes().length;
    $('compteJoueurs').textContent = '(' + n + '/' + params.maxJoueurs + ')';
    if (peer && peer.open) etat(n ? '✅ ' + n + ' manette(s) connectée(s)' : '✅ Salle ouverte, scanne le QR code');
  }
  function resumeJoueurs() {
    return connectes().map(function (j) { return { numero: j.numero, nom: j.nom, couleur: j.couleur }; });
  }

  // Liste des joueurs à gauche : de plus en plus serrée selon le nombre (1 colonne → 4 colonnes),
  // et si ça ne tient toujours pas, les derniers sont résumés en « +N ».
  var DENSITES = ['d1', 'd2', 'd3', 'd4'];
  function majJoueurs() {
    var liste = $('listeJoueurs');
    var presents = [], vides = 0, i, j;
    var places = Math.max(params.maxJoueurs, joueurs.length);
    for (i = 0; i < places; i++) {
      j = joueurs[i];
      if (j) presents.push(j);
      else if (i < params.maxJoueurs) vides++;
    }
    // Jusqu'à 8 places, on montre chaque place libre ; au-delà, juste le nombre de places libres.
    var montrerVides = params.maxJoueurs <= 8;
    function ligne(j) {
      var info = j.conn ? (params.latence && j.ping !== null ? j.ping + ' ms' : 'connecté') : 'déconnecté';
      return '<div class="joueur' + (j.conn ? '' : ' parti') + '"><span class="pastille" style="background:' + j.couleur + '">' +
        j.numero + '</span><span class="nom">' + echapper(j.nom) + '</span><span class="info" data-ping="' + j.numero + '">' + info + '</span></div>';
    }
    function rendre(nb) {
      var h = '';
      if (montrerVides) {
        for (i = 0; i < places; i++) {
          j = joueurs[i];
          if (j) h += ligne(j);
          else if (i < params.maxJoueurs) h += '<div class="joueur vide"><span class="pastille" style="background:#555">' + (i + 1) +
            '</span><span class="nom">En attente…</span></div>';
        }
      } else {
        for (i = 0; i < Math.min(nb, presents.length); i++) h += ligne(presents[i]);
        if (nb < presents.length) h += '<div class="joueur plus"><span class="nom">+ ' + (presents.length - nb) + ' autre' + (presents.length - nb > 1 ? 's' : '') + '</span></div>';
        if (!presents.length) h += '<div class="joueur vide"><span class="pastille" style="background:#555">?</span><span class="nom">En attente…</span></div>';
      }
      liste.innerHTML = h;
    }
    // On part de la présentation la plus grande et on resserre tant que ça déborde.
    var nbLignes = montrerVides ? places : presents.length;
    var d = nbLignes <= 4 ? 0 : 1;
    var nb = presents.length;
    rendre(nb);
    liste.className = DENSITES[d];
    // Le menu est caché pendant un jeu : on ne peut pas mesurer, on refera au retour.
    if (liste.clientHeight) {
      while (liste.scrollHeight > liste.clientHeight + 1 && d < DENSITES.length - 1) liste.className = DENSITES[++d];
      while (!montrerVides && liste.scrollHeight > liste.clientHeight + 1 && nb > 0) {
        nb = Math.max(0, nb - (DENSITES[d] === 'd4' ? 4 : 2));
        rendre(nb);
      }
    }
    $('placesLibres').textContent = !montrerVides && vides > 0 ? vides + ' place' + (vides > 1 ? 's' : '') + ' libre' + (vides > 1 ? 's' : '') : '';
  }
  function majJoueursLegers() {
    // Mise à jour de la latence sans tout redessiner.
    for (var i = 0; i < joueurs.length; i++) {
      var j = joueurs[i];
      if (!j || !j.conn) continue;
      var el = document.querySelector('[data-ping="' + j.numero + '"]');
      if (el) el.textContent = params.latence && j.ping !== null ? j.ping + ' ms' : 'connecté';
    }
  }

  var listeAffichee = [], selectionManuelle = false;
  function majCatalogue() {
    var liste = listeAffichee = jeuxPourTelephone();
    var idx = -1, i;
    for (i = 0; i < liste.length; i++) if (liste[i].id === selectionId) idx = i;
    // Tant que personne n'a bougé la sélection à la télécommande, on surligne le premier jeu jouable.
    if ((idx === -1 || !selectionManuelle) && liste.length) { idx = 0; selectionId = liste[0].id; }
    var n = connectes().length, h = '', separe = false;
    for (i = 0; i < liste.length; i++) {
      var g = liste[i];
      if (!g.jouable && !separe && i > 0) {
        separe = true;
        h += '<div class="separateur">Pas jouables à ' + n + ' joueur' + (n > 1 ? 's' : '') + '</div>';
      }
      var img = g.vignette ? ' style="background-image:url(' + g.vignette + ')">' : ' style="background:' + (g.fond || 'linear-gradient(135deg,#3a3f9e,#7a2e6e)') + '">' + g.emoji;
      h += '<div class="jeu' + (i === idx ? ' choisi' : '') + (g.jouable ? '' : ' indispo') + '" data-i="' + i + '">' +
        '<div class="image"' + img + '</div><div class="bas"><div class="titre">' + echapper(g.nom) + '</div>' +
        '<div class="joueurs">' + (g.raison ? echapper(g.raison.replace(' joueurs maximum', ' joueurs max.')) : (g.min === g.max ? g.min : g.min + ' à ' + g.max) + ' joueurs') + '</div></div></div>';
    }
    $('catalogue').innerHTML = h;
    $('nbJeux').textContent = '(' + liste.length + ' jeux)';
    var choisi = liste[idx];
    $('detail').innerHTML = choisi ? '<b>' + choisi.emoji + ' ' + echapper(choisi.nom) + '</b> · ' + echapper(choisi.description) : '';
    voirSelection();
  }
  // Fait défiler le catalogue pour que le jeu surligné soit visible (sans scrollIntoView, mal géré par les vieux navigateurs de télé).
  function voirSelection() {
    var cat = $('catalogue'), el = cat.querySelector('.jeu.choisi');
    if (!el || !cat.clientHeight) return;
    var marge = cat.clientHeight * 0.08;
    var haut = el.offsetTop - cat.offsetTop, bas = haut + el.offsetHeight;
    if (haut - marge < cat.scrollTop) cat.scrollTop = Math.max(0, haut - marge);
    else if (bas + marge > cat.scrollTop + cat.clientHeight) cat.scrollTop = bas + marge - cat.clientHeight;
    majFlecheBas();
  }
  function majFlecheBas() {
    var cat = $('catalogue');
    $('carteCatalogue').className = 'carte' + (cat.scrollTop + cat.clientHeight < cat.scrollHeight - 4 ? ' suite' : '');
  }
  // Flèches de la télécommande : gauche/droite dans l'ordre, haut/bas vers le jeu le plus proche de la rangée voisine.
  function deplacer(k) {
    var tuiles = $('catalogue').querySelectorAll('.jeu'), n = tuiles.length, i, cur = -1;
    if (!n) return;
    for (i = 0; i < n; i++) if (tuiles[i].className.indexOf('choisi') !== -1) cur = i;
    if (cur === -1) cur = 0;
    var cible = cur;
    if (k === 37) cible = (cur + n - 1) % n;
    else if (k === 39) cible = (cur + 1) % n;
    else {
      var t0 = tuiles[cur].offsetTop, x0 = tuiles[cur].offsetLeft, rang = null, best = -1, dx = 1e9;
      for (i = 0; i < n; i++) {
        var t = tuiles[i].offsetTop;
        if (k === 38 ? t < t0 - 2 : t > t0 + 2) {
          if (rang === null || (k === 38 ? t > rang + 2 : t < rang - 2)) { rang = t; best = -1; dx = 1e9; }
          if (Math.abs(t - rang) <= 2 && Math.abs(tuiles[i].offsetLeft - x0) < dx) { dx = Math.abs(tuiles[i].offsetLeft - x0); best = i; }
        }
      }
      if (best === -1) best = k === 38 ? n - 1 : 0; // tout en haut / tout en bas : on boucle
      cible = best;
    }
    var g = listeAffichee[+tuiles[cible].getAttribute('data-i')];
    if (g) { selectionId = g.id; selectionManuelle = true; }
    majCatalogue();
  }

  function majParams() {
    var h = '';
    for (var k in DESCR_PARAMS) h += '<span class="param">' + DESCR_PARAMS[k].nom + ' : <b>' + texteValeur(params[k]) + '</b></span>';
    $('params').innerHTML = h;
  }

  function majMiniJoueurs() {
    var h = '';
    var liste = connectes();
    // Au-delà de 8 joueurs, les noms ne tiennent plus sur la barre : on en montre 6, puis « +N ».
    var montres = liste.length > 8 ? liste.slice(0, 6) : liste;
    montres.forEach(function (j) { h += '<span style="background:' + j.couleur + '">' + echapper(j.nom) + '</span>'; });
    if (montres.length < liste.length) h += '<span class="plus">+' + (liste.length - montres.length) + '</span>';
    $('miniJoueurs').innerHTML = h;
  }

  // ---------- Plein écran ----------
  // Le navigateur exige un geste (clic ou touche OK) : on passe en plein écran au premier appui.
  function estPleinEcran() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function pleinEcranPossible() {
    var d = document.documentElement;
    return !!(d.requestFullscreen || d.webkitRequestFullscreen);
  }
  function passerPleinEcran() {
    var d = document.documentElement;
    try {
      var r = d.requestFullscreen ? d.requestFullscreen() : (d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : null);
      if (r && r.catch) r.catch(function () { toast('Plein écran refusé : utilise le menu ☰ du navigateur'); });
    } catch (e) { toast('Plein écran : utilise le menu ☰ du navigateur'); }
  }
  function majBoutonPleinEcran() {
    $('pleinEcran').className = estPleinEcran() ? 'cache' : '';
  }
  document.addEventListener('fullscreenchange', majBoutonPleinEcran);
  document.addEventListener('webkitfullscreenchange', majBoutonPleinEcran);

  // Bouton « Plein écran télé » de la manette. Sortir du plein écran marche toujours ; pour y entrer,
  // le navigateur de la télé exige souvent un appui sur la télé elle-même : on essaie, et si c'est refusé
  // on affiche en grand « Appuie sur OK » (le prochain OK de la télécommande bascule, voir plus bas).
  var appelMinuteur = null;
  function afficherAppelPleinEcran(nom) {
    var el = $('appelPleinEcran');
    if (!el) { el = document.createElement('div'); el.id = 'appelPleinEcran'; document.body.appendChild(el); }
    el.innerHTML = '<div><div class="gros">⛶</div><b>Appuie sur OK</b> sur la télécommande<br>pour passer en plein écran' +
      (nom ? '<div class="qui">demandé par ' + echapper(nom) + '</div>' : '') + '</div>';
    el.className = 'visible';
    clearTimeout(appelMinuteur);
    appelMinuteur = setTimeout(cacherAppelPleinEcran, 12000);
  }
  function cacherAppelPleinEcran() {
    clearTimeout(appelMinuteur);
    var el = $('appelPleinEcran');
    if (el) el.className = '';
  }
  function pleinEcranDepuisTelephone(j) {
    var d = document;
    if (estPleinEcran()) {
      cacherAppelPleinEcran();
      try { if (d.exitFullscreen) d.exitFullscreen(); else if (d.webkitExitFullscreen) d.webkitExitFullscreen(); } catch (e) {}
      toast(j.nom + ' : sortie du plein écran');
      return;
    }
    if (!pleinEcranPossible()) { toast('Plein écran : utilise le menu ☰ du navigateur'); return; }
    var de = d.documentElement, refuse = false;
    try {
      var r = de.requestFullscreen ? de.requestFullscreen() : de.webkitRequestFullscreen();
      if (r && r.catch) r.catch(function () { refuse = true; afficherAppelPleinEcran(j.nom); });
    } catch (e) { refuse = true; }
    // Certains navigateurs refusent sans le dire : on vérifie un peu plus tard.
    setTimeout(function () { if (!estPleinEcran() && !refuse) afficherAppelPleinEcran(j.nom); }, 600);
    if (refuse) afficherAppelPleinEcran(j.nom);
  }
  document.addEventListener('fullscreenchange', function () { if (estPleinEcran()) cacherAppelPleinEcran(); });
  document.addEventListener('webkitfullscreenchange', function () { if (estPleinEcran()) cacherAppelPleinEcran(); });
  document.addEventListener('click', function () { if (!estPleinEcran() && pleinEcranPossible()) passerPleinEcran(); });

  // ---------- Télécommande Samsung / clavier ----------
  var dernierRetour = 0;
  // Flèches + OK dans le menu ; Retour (10009) ou Échap pour quitter un jeu.
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    // Premier OK sur la télécommande : plein écran (le suivant lance le jeu).
    if (k === 13 && !estPleinEcran() && pleinEcranPossible()) { e.preventDefault(); passerPleinEcran(); return; }
    if (jeuEnCours) {
      if (k === 10009 || k === 27 || k === 8) {
        e.preventDefault();
        // Double appui pour éviter de quitter une partie par erreur.
        var t = Date.now();
        if (t - dernierRetour < 2500) { dernierRetour = 0; retourMenu(); }
        else { dernierRetour = t; toast('Appuie encore sur Retour pour quitter la partie'); }
      }
      if (jeuEnCours && jeuEnCours.inst.touche) jeuEnCours.inst.touche(k);
      return;
    }
    // Dans le menu, Retour fait sortir du plein écran (on retrouve la barre du navigateur).
    if ((k === 10009 || k === 27) && estPleinEcran()) {
      e.preventDefault();
      var d = document;
      if (d.exitFullscreen) d.exitFullscreen(); else if (d.webkitExitFullscreen) d.webkitExitFullscreen();
      return;
    }
    if (!jeux.length) return;
    if (k >= 37 && k <= 40) { e.preventDefault(); deplacer(k); }
    else if (k === 13) { if (selectionId) lancer(selectionId, null); }
  });

  // ---------- Salle PeerJS ----------
  function afficherQR() {
    // Chemin relatif : marche sous matteoconry.github.io/<nom-du-depot>/
    urlManette = new URL('manette.html?salle=' + code, location.href).href;
    var qr = qrcode(0, 'M');
    qr.addData(urlManette);
    qr.make();
    $('qr').innerHTML = qr.createImgTag(8, 0);
    $('miniQR').innerHTML = qr.createImgTag(3, 0);
    $('salle').textContent = code;
    $('lien').textContent = urlManette;
  }

  function ouvrirSalle() {
    afficherQR();
    peer = new Peer(PREFIXE + code, window.PEER_OPTS || { debug: 1 });

    peer.on('open', function () {
      tentatives = 0;
      try { localStorage.setItem('jeutele-salle', code); } catch (e) {}
      majTout();
    });
    peer.on('connection', accueillir);
    peer.on('disconnected', function () {
      // Le serveur PeerJS coupe parfois la ligne : on se reconnecte (les manettes déjà branchées restent connectées).
      tentatives++;
      etat('Reconnexion au serveur… (essai ' + tentatives + ')');
      setTimeout(function () { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); },
        Math.min(10000, 1500 * tentatives));
    });
    peer.on('error', function (err) {
      console.error(err);
      if (err.type === 'unavailable-id') {
        peer.destroy();
        code = nouveauCode();
        ouvrirSalle();
      } else if (err.type === 'browser-incompatible') {
        etat('❌ Ce navigateur ne gère pas WebRTC.');
      } else if (err.type !== 'peer-unavailable') {
        etat('⚠️ ' + err.type + ', nouvel essai…');
      }
    });
  }

  // ---------- Boucle d'affichage des jeux ----------
  var canvas = null, W = 0, H = 0, avant = 0;
  function redim() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  function boucle(t) {
    var dt = avant ? Math.min(0.05, (t - avant) / 1000) : 0;
    avant = t;
    if (jeuEnCours && jeuEnCours.inst.image) {
      try { jeuEnCours.inst.image(canvas.getContext('2d'), W, H, dt); }
      catch (e) { console.error(e); toast('Erreur dans le jeu, retour au menu'); retourMenu(); }
    }
    requestAnimationFrame(boucle);
  }

  function demarrer() {
    canvas = $('jeu');
    if (!pleinEcranPossible()) {
      $('pleinEcran').textContent = 'Plein écran : menu ☰ du navigateur';
      $('pleinEcran').style.animation = 'none';
    }
    window.addEventListener('resize', redim);
    // Taille d'écran ou police qui change : on recalcule la densité de la liste des joueurs et le défilement.
    window.addEventListener('resize', function () { if (!jeuEnCours) { majJoueurs(); voirSelection(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!jeuEnCours) { majJoueurs(); voirSelection(); } });
    $('catalogue').addEventListener('scroll', majFlecheBas);
    redim();
    requestAnimationFrame(boucle);
    try { code = localStorage.getItem('jeutele-salle'); } catch (e) {}
    if (!code) code = nouveauCode();
    majTout();
    if (typeof Peer === 'undefined') { etat('❌ PeerJS ne s\'est pas chargé (lib/peerjs.min.js).'); return; }
    ouvrirSalle();
  }

  return { demarrer: demarrer, ajouterJeu: ajouterJeu, COULEURS: COULEURS };
})();
