/*
 * Téléphone du jeu « Mystère au Manoir » : manette, main de cartes et fiche de détective.
 *
 * La télé envoie ui.manoir = {
 *   partie, cat:{s:[[nom, emoji, couleur]], a:[[nom, emoji]], p:[[nom, emoji]]}, moi (n° du suspect joué), num,
 *   joueurs:[{num, nom, couleur, s, elimine}], cartes:[id], visibles:[id], vus:[{c, par}], solution:[id]|null,
 *   journal:[texte], etape:{type, cle, …}
 * }
 * Identifiants de cartes : 's0'…'s5' (suspects), 'a0'…'a5' (armes), 'p0'…'p8' (pièces).
 * Étapes : perso, attente, debut, deplacer, couloir, piece, apres, refuter, fin.
 * Messages envoyés : {t:'mn', a:'perso'|'des'|'passage'|'ici'|'voir'|'aller'|'soupcon'|'accuser'|'fin'|'montrer'|'rejouer', cle, …}
 *
 * La fiche (cases cochées) est gardée dans le téléphone (localStorage), pour la partie en cours.
 */
window.Manoir = (function () {
  'use strict';
  var E = null;
  var CLE_FICHE = 'jeutele-manoir-fiche';
  var BESOIN = { perso: 1, debut: 1, deplacer: 1, couloir: 1, piece: 1, apres: 1, refuter: 1, fin: 1 };
  var MARQUES_CASE = ['', '✓', '✗', '?'];

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function lire() { try { return JSON.parse(localStorage.getItem(CLE_FICHE)) || null; } catch (e) { return null; } }
  function ecrire() { try { localStorage.setItem(CLE_FICHE, JSON.stringify(E.fiche)); } catch (e) { /* rien */ } }

  function arreter() { E = null; }

  function garder(zone, ui) {
    if (!E || E.zone !== zone || !zone.querySelector('.mn-racine') || E.m.partie !== ui.manoir.partie) return false;
    maj(ui);
    return true;
  }

  function afficher(zone, ui, envoyer, vibrer) {
    E = { zone: zone, envoyer: envoyer, vibrer: vibrer, onglet: 'action', cleVue: null, sel: null, m: ui.manoir };
    var f = lire();
    E.fiche = f && f.partie === ui.manoir.partie ? f : { partie: ui.manoir.partie, lignes: {}, cases: {} };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="mn-racine"><div class="mn-onglets">' +
      '<button data-o="action">🎲 Jouer</button><button data-o="fiche">📝 Fiche</button>' +
      '<button data-o="cartes">🃏 Cartes</button><button data-o="journal">📜 Journal</button></div>' +
      '<div class="mn-corps"></div></div>';
    zone.querySelector('.mn-onglets').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      E.onglet = b.getAttribute('data-o'); E.vibrer(10); rendre(true);
    });
    zone.querySelector('.mn-corps').addEventListener('click', toucher);
    maj(ui);
  }

  function maj(ui) {
    E.m = ui.manoir;
    var et = E.m.etape || {};
    if (et.cle !== E.cleVue) {
      E.cleVue = et.cle; E.sel = null;
      if (BESOIN[et.type]) { E.onglet = 'action'; E.vibrer(40); }
    }
    rendre(false);
  }

  // ---------- Outils ----------
  function info(id) {
    var t = id[0], i = +id.slice(1), x = E.m.cat[t][i];
    return { id: id, t: t, i: i, nom: x[0], e: x[1], c: x[2] };
  }
  function joueur(num) { var l = E.m.joueurs; for (var i = 0; i < l.length; i++) if (l[i].num === num) return l[i]; return null; }
  // Ce que l'on sait d'une carte : 'moi', 'vue', 'visible' (pour la griser dans les choix), ou la marque de la fiche.
  function connu(id) {
    if (E.m.cartes.indexOf(id) >= 0) return 'moi';
    if (E.m.visibles.indexOf(id) >= 0) return 'visible';
    for (var i = 0; i < E.m.vus.length; i++) if (E.m.vus[i].c === id) return 'vue';
    return E.fiche.lignes[id] === 'x' ? 'barre' : '';
  }
  function carteHTML(id, cls) {
    var k = info(id);
    return '<div class="mn-carte ' + k.t + ' ' + (cls || '') + '"' + (k.c ? ' style="--bord:' + k.c + '"' : '') + '><i>' +
      (k.t === 's' ? 'Suspect' : k.t === 'a' ? 'Arme' : 'Pièce') + '</i><b>' + k.e + '</b><span' + (/\S{11,}/.test(k.nom) ? ' class="long"' : '') + '>' + echapper(k.nom) + '</span></div>';
  }
  function bouton(a, label, opts) {
    opts = opts || {};
    return '<button class="perso-bouton mn-b ' + (opts.cls || '') + '" data-a="' + a + '"' + (opts.v !== undefined ? ' data-v="' + echapper(opts.v) + '"' : '') +
      (opts.off ? ' disabled' : '') + '>' + label + (opts.sous ? '<small>' + echapper(opts.sous) + '</small>' : '') + '</button>';
  }

  // ---------- Affichage ----------
  function rendre(nouvelOnglet) {
    var zone = E.zone, corps = zone.querySelector('.mn-corps');
    zone.querySelectorAll('.mn-onglets button').forEach(function (b) {
      b.classList.toggle('actif', b.getAttribute('data-o') === E.onglet);
    });
    var haut = zone.scrollTop;
    var h = E.onglet === 'fiche' ? fiche() : E.onglet === 'cartes' ? cartes() : E.onglet === 'journal' ? journal() : action();
    corps.innerHTML = h;
    zone.scrollTop = nouvelOnglet ? 0 : haut;
    // pastille « à toi » sur l'onglet Jouer
    var et = E.m.etape || {};
    zone.querySelector('[data-o="action"]').classList.toggle('alerte', !!BESOIN[et.type] && E.onglet !== 'action');
  }

  function grille(type, titre, dispo) {
    var n = E.m.cat[type].length, h = '<div class="mn-titre">' + titre + '</div><div class="mn-grille">';
    for (var i = 0; i < n; i++) {
      var id = type + i, k = info(id), c = connu(id), off = dispo && !dispo(i);
      h += '<button class="mn-choix ' + (c ? 'connu' : '') + '" data-a="choisir" data-v="' + i + '"' + (off ? ' disabled' : '') +
        (k.c ? ' style="--bord:' + k.c + '"' : '') + '><b>' + k.e + '</b><span>' + echapper(k.nom) + '</span>' +
        (c ? '<em>' + (c === 'moi' ? 'à moi' : c === 'visible' ? 'visible' : c === 'vue' ? 'vue' : '✗') + '</em>' : '') + '</button>';
    }
    return h + '</div>';
  }

  function action() {
    var et = E.m.etape || {}, m = E.m, h = '';
    // Sélection en cours (soupçon ou accusation)
    if (E.sel && E.sel.mode) return selection();
    switch (et.type) {
      case 'perso':
        h += '<div class="mn-titre">Choisis ton personnage</div><div class="mn-grille">';
        m.cat.s.forEach(function (s, i) {
          var pris = et.pris && et.pris[i];
          h += '<button class="mn-choix perso" data-a="perso" data-v="' + i + '"' + (pris ? ' disabled' : '') + ' style="--bord:' + s[2] + '"><b>' + s[1] + '</b><span>' +
            echapper(s[0]) + '</span>' + (pris ? '<em>' + echapper(pris) + '</em>' : '') + '</button>';
        });
        return h + '</div><div class="mn-aide">La Duchesse Grenat commence, puis on suit l\'ordre des personnages.</div>';
      case 'attente':
        return '<div class="mn-attente"><div class="perso-emoji">' + (et.emoji || '⏳') + '</div><div class="perso-texte">' + echapper(et.texte || '') + '</div></div>' + resumeMain();
      case 'debut':
        h += '<div class="mn-titre">🕯️ À toi de jouer !</div><div class="perso-boutons">';
        h += bouton('des', '🎲 Lancer les dés');
        if (et.passage) h += bouton('passage', '🕳️ Passage secret', { sous: 'vers : ' + et.passage });
        if (et.ici) h += bouton('ici', '🔎 Soupçonner ici', { sous: 'on t\'a amené : ' + et.ici });
        h += bouton('accuser', '⚖️ Accuser', { cls: 'accuse' });
        return h + '</div>' + resumeMain();
      case 'deplacer':
        h += '<div class="mn-titre">🎲 Tu as fait ' + et.total + '</div><div class="mn-aide">Choisis où aller (le chemin s\'affiche sur la télé), puis confirme.</div><div class="perso-boutons mn-liste">';
        et.options.forEach(function (o) {
          h += bouton('voir', echapper(o.label), { v: o.id, sous: o.sous, cls: E.sel && E.sel.dest === o.id ? 'choisi-mn' : '' });
        });
        h += '</div>';
        if (E.sel && E.sel.dest) h += '<div class="perso-boutons mn-bas">' + bouton('aller', '✅ Y aller', { cls: 'ok' }) + '</div>';
        return h;
      case 'couloir':
        h += '<div class="mn-attente"><div class="perso-emoji">🚶</div><div class="perso-texte">' + echapper(et.texte || '') + '</div></div><div class="perso-boutons">';
        h += bouton('fin', '⏭ Finir mon tour') + bouton('accuser', '⚖️ Accuser', { cls: 'accuse' });
        return h + '</div>';
      case 'piece':
        var p = m.cat.p[et.piece];
        h += '<div class="mn-titre">' + p[1] + ' ' + echapper(p[0]) + '</div><div class="perso-texte">Tu peux soupçonner quelqu\'un, avec une arme, dans cette pièce.</div><div class="perso-boutons">';
        h += bouton('soupcon', '🔎 Soupçonner', { cls: 'ok' }) + bouton('accuser', '⚖️ Accuser', { cls: 'accuse' }) + bouton('fin', '⏭ Finir mon tour', { cls: 'discret' });
        return h + '</div>';
      case 'apres':
        if (et.carte) {
          h += '<div class="mn-titre">🤫 ' + echapper(et.par) + ' te montre :</div><div class="mn-cartes grandes">' + carteHTML(et.carte) + '</div>' +
            '<div class="mn-aide">C\'est noté sur ta fiche. Cette carte n\'est donc PAS dans le dossier secret.</div>';
        } else {
          h += '<div class="mn-titre">😱 Personne n\'a pu répondre !</div><div class="mn-cartes">' + et.cartes.map(function (c) { return carteHTML(c, 'petite'); }).join('') + '</div>' +
            '<div class="mn-aide">Les cartes que tu n\'as pas toi-même sont peut-être dans le dossier secret…</div>';
        }
        h += '<div class="perso-boutons">' + bouton('fin', '⏭ Finir mon tour') + bouton('accuser', '⚖️ Accuser', { cls: 'accuse' }) + '</div>';
        return h;
      case 'refuter':
        h += '<div class="mn-titre">' + echapper(et.par) + ' soupçonne :</div><div class="mn-cartes">' + et.cartes.map(function (c) { return carteHTML(c, 'petite'); }).join('') + '</div>';
        h += '<div class="mn-aide"><b>Montre-lui une de tes cartes</b> (lui seul la verra) :</div><div class="mn-cartes grandes choix">';
        et.choix.forEach(function (c) { h += '<button class="mn-montrer" data-a="montrer" data-v="' + c + '">' + carteHTML(c) + '</button>'; });
        return h + '</div>';
      case 'fin':
        h += '<div class="mn-titre">' + (et.gagne ? '🏆 Bravo, détective !' : '🕯️ Affaire classée') + '</div><div class="perso-texte">' + echapper(et.texte || '') + '</div>';
        h += '<div class="mn-aide">La solution :</div><div class="mn-cartes">' + (et.solution || []).map(function (c) { return carteHTML(c, 'petite'); }).join('') + '</div>';
        return h + '<div class="perso-boutons">' + bouton('rejouer', '🔁 Nouvelle enquête') + '</div>';
    }
    return '<div class="perso-texte">Prépare-toi…</div>';
  }

  // Soupçon (suspect, arme) ou accusation (suspect, arme, pièce), choisis ici avant d'envoyer.
  function selection() {
    var s = E.sel, et = E.m.etape || {}, h = '';
    var accuse = s.mode === 'accuser';
    if (s.s === undefined) h = grille('s', accuse ? '⚖️ Qui est le coupable ?' : '🔎 Qui soupçonnes-tu ?');
    else if (s.w === undefined) h = grille('a', 'Avec quelle arme ?');
    else if (accuse && s.r === undefined) h = grille('p', 'Dans quelle pièce ?');
    else {
      var r = accuse ? s.r : et.piece;
      h += '<div class="mn-titre">' + (accuse ? '⚖️ Ton accusation' : '🔎 Ton soupçon') + '</div><div class="mn-cartes">' +
        carteHTML('s' + s.s, 'petite') + carteHTML('a' + s.w, 'petite') + carteHTML('p' + r, 'petite') + '</div>';
      h += '<div class="perso-texte">« ' + echapper(E.m.cat.s[s.s][0]) + ', avec ' + echapper(E.m.cat.a[s.w][3]) + ', ' + echapper(E.m.cat.p[r][3]) + ' ! »</div>';
      if (accuse) h += '<div class="mn-aide attention">Si tu te trompes, tu es éliminé (tu devras quand même montrer tes cartes).</div>';
      h += '<div class="perso-boutons">' + bouton('envoyer', accuse ? '⚖️ J\'accuse !' : '🔎 Je soupçonne', { cls: accuse ? 'accuse' : 'ok' }) + '</div>';
    }
    return h + '<div class="perso-boutons mn-bas">' + bouton('retour', '↩ Retour', { cls: 'discret' }) + '</div>';
  }

  function resumeMain() {
    if (!E.m.cartes.length) return '';
    return '<div class="mn-aide">Tes cartes :</div><div class="mn-mini">' + E.m.cartes.map(function (c) {
      var k = info(c); return '<span>' + k.e + ' ' + echapper(k.nom) + '</span>';
    }).join('') + '</div>';
  }

  function cartes() {
    var m = E.m, h = '<div class="mn-titre">🃏 Tes cartes</div><div class="mn-cartes">' + (m.cartes.map(function (c) { return carteHTML(c, 'petite'); }).join('') || '<div class="perso-texte">Pas encore distribuées.</div>') + '</div>';
    if (m.visibles.length) h += '<div class="mn-titre petit">👁 Visibles par tous</div><div class="mn-cartes">' + m.visibles.map(function (c) { return carteHTML(c, 'petite'); }).join('') + '</div>';
    if (m.vus.length) {
      h += '<div class="mn-titre petit">🤫 On t\'a montré</div><div class="mn-vus">';
      m.vus.forEach(function (v) { var k = info(v.c), j = joueur(v.par); h += '<div>' + k.e + ' <b>' + echapper(k.nom) + '</b> · par ' + echapper(j ? j.nom : '?') + '</div>'; });
      h += '</div>';
    }
    if (m.solution) h += '<div class="mn-titre petit">📁 Le dossier secret</div><div class="mn-cartes">' + m.solution.map(function (c) { return carteHTML(c, 'petite'); }).join('') + '</div>';
    return h;
  }

  function journal() {
    var l = E.m.journal.slice().reverse();
    return '<div class="mn-titre">📜 Journal de l\'enquête</div><div class="mn-journal">' + (l.map(function (t) { return '<div>' + echapper(t) + '</div>'; }).join('') || '<div>Rien pour l\'instant.</div>') + '</div>';
  }

  // Fiche de détective : une ligne par carte, une colonne par autre joueur.
  function fiche() {
    var m = E.m, autres = m.joueurs.filter(function (j) { return j.num !== m.num; });
    var h = '<div class="mn-aide">Touche un nom pour le barrer. Touche une case pour noter ✓ (il l\'a), ✗ (il ne l\'a pas) ou ?.</div>';
    h += '<table class="mn-fiche"><thead><tr><th></th>' + autres.map(function (j) {
      return '<th style="color:' + j.couleur + '">' + echapper(j.nom.slice(0, 3)) + '</th>';
    }).join('') + '</tr></thead><tbody>';
    [['s', 'Suspects'], ['a', 'Armes'], ['p', 'Pièces']].forEach(function (g) {
      h += '<tr class="mn-groupe"><td colspan="' + (autres.length + 1) + '">' + g[1] + '</td></tr>';
      m.cat[g[0]].forEach(function (_, i) {
        var id = g[0] + i, k = info(id), c = connu(id), auto = c && c !== 'barre';
        var ligne = E.fiche.lignes[id] || '';
        var cls = (auto || ligne === 'x' ? 'barre' : '') + (ligne === 'o' ? ' piste' : '');
        h += '<tr class="' + cls + '"><td class="mn-nom" data-a="ligne" data-v="' + id + '">' + k.e + ' <span>' + echapper(k.nom) + '</span>' +
          (c === 'moi' ? ' <em>à moi</em>' : c === 'visible' ? ' <em>👁</em>' : '') + (ligne === 'o' ? ' <em>❗</em>' : '') + '</td>';
        autres.forEach(function (j) {
          var vu = m.vus.some(function (v) { return v.c === id && v.par === j.num; });
          var mk = vu ? '✓' : (E.fiche.cases[id + '|' + j.num] || '');
          h += '<td class="mn-case' + (vu ? ' auto' : '') + (mk === '✓' ? ' oui' : mk === '✗' ? ' non' : '') + '" data-a="case" data-v="' + id + '|' + j.num + '">' + mk + '</td>';
        });
        h += '</tr>';
      });
    });
    return h + '</tbody></table>';
  }

  // ---------- Appuis ----------
  function toucher(e) {
    var b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), et = E.m.etape || {};
    var env = function (o) { o.t = 'mn'; o.cle = et.cle; E.envoyer(o); E.vibrer(25); };
    switch (a) {
      case 'perso': env({ a: 'perso', s: +v }); bloquer(); return;
      case 'des': case 'passage': case 'ici': case 'fin': case 'rejouer': env({ a: a }); bloquer(); return;
      case 'voir': E.sel = { dest: v }; env({ a: 'voir', id: v }); rendre(false); return;
      case 'aller': if (E.sel && E.sel.dest) { env({ a: 'aller', id: E.sel.dest }); bloquer(); } return;
      case 'montrer': env({ a: 'montrer', c: v }); bloquer(); return;
      case 'soupcon': E.sel = { mode: 'soupcon' }; E.vibrer(10); rendre(true); return;
      case 'accuser': E.sel = { mode: 'accuser' }; E.vibrer(10); rendre(true); return;
      case 'retour':
        var s = E.sel;
        if (s.r !== undefined) delete s.r; else if (s.w !== undefined) delete s.w; else if (s.s !== undefined) delete s.s; else E.sel = null;
        E.vibrer(10); rendre(true); return;
      case 'choisir':
        var t = E.sel;
        if (t.s === undefined) t.s = +v; else if (t.w === undefined) t.w = +v; else t.r = +v;
        E.vibrer(15); rendre(true); return;
      case 'envoyer':
        var x = E.sel;
        if (x.mode === 'accuser') env({ a: 'accuser', s: x.s, w: x.w, r: x.r }); else env({ a: 'soupcon', s: x.s, w: x.w });
        E.sel = null; bloquer(); return;
      case 'ligne':
        var l = E.fiche.lignes[v] || '';
        E.fiche.lignes[v] = l === '' ? 'x' : l === 'x' ? 'o' : '';
        ecrire(); E.vibrer(10); rendre(false); return;
      case 'case':
        if (b.classList.contains('auto')) return;
        var cur = E.fiche.cases[v] || '', n = MARQUES_CASE[(MARQUES_CASE.indexOf(cur) + 1) % MARQUES_CASE.length];
        if (n) E.fiche.cases[v] = n; else delete E.fiche.cases[v];
        ecrire(); E.vibrer(10); rendre(false); return;
    }
  }
  // Après un envoi : on grise les boutons en attendant la réponse de la télé.
  function bloquer() { E.zone.querySelectorAll('.mn-corps button').forEach(function (x) { x.disabled = true; }); }

  return { afficher: afficher, garder: garder, arreter: arreter };
})();
