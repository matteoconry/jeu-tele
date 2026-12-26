/* Manette sur le téléphone : profil, menu (catalogue + réglages), pad en jeu. */
(function () {
  'use strict';
  var VERSION = 29; // doit être égal à VERSION dans js/console.js

  function $(id) { return document.getElementById(id); }
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var params = new URLSearchParams(location.search);
  var salle = (params.get('salle') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Identifiant stable de ce téléphone : s'il se reconnecte, il retrouve sa place.
  var idTel = lire('jeutele-idtel');
  if (!idTel) { idTel = 'tel-' + Math.random().toString(36).slice(2, 10); ecrire('jeutele-idtel', idTel); }

  var profil = { nom: lire('jeutele-nom') || '', couleur: lire('jeutele-couleur') || '' };
  var couleurs = ['#ff6b35', '#4ecdc4', '#ffd166', '#c77dff', '#80ed99', '#ff8fab'];
  var moi = null;            // {numero, nom, couleur} donné par la télé
  var dernierEcran = null;   // dernier écran demandé par la télé
  var surProfil = !profil.nom; // la première fois, on demande le pseudo
  var onglet = 'jeux';

  // ---------- Écrans ----------
  function montrer(id) {
    ['ecranProfil', 'ecranMenu', 'ecranJeu'].forEach(function (e) { $(e).className = 'ecran' + (e === id ? ' visible' : ''); });
  }
  function message(t, bouton) {
    $('msgTexte').textContent = t || '';
    $('msgBouton').style.display = bouton === false ? 'none' : '';
    $('message').style.display = t ? 'flex' : 'none';
  }
  $('msgBouton').onclick = function () { location.reload(); };
  function etat(t) { $('etat').textContent = t; }

  function afficher() {
    if (surProfil) { remplirProfil(); montrer('ecranProfil'); return; }
    if (!dernierEcran) { montrer(null); return; }
    if (dernierEcran.ecran === 'jeu') { remplirJeu(dernierEcran); montrer('ecranJeu'); }
    else { remplirMenu(dernierEcran); montrer('ecranMenu'); }
  }

  // ---------- Profil ----------
  var profilOuvert = false;
  function remplirProfil() {
    // Le champ n'est rempli qu'à l'ouverture de l'écran, pour ne pas effacer ce qu'on est en train de taper.
    if (!profilOuvert) { $('champNom').value = profil.nom || (moi ? moi.nom : ''); profilOuvert = true; }
    var h = '';
    var actuelle = profil.couleur || (moi && moi.couleur) || couleurs[0];
    couleurs.forEach(function (c) {
      h += '<button class="couleur' + (c === actuelle ? ' choisie' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>';
    });
    $('choixCouleurs').innerHTML = h;
  }
  $('choixCouleurs').addEventListener('click', function (e) {
    var c = e.target.getAttribute('data-c');
    if (!c) return;
    profil.couleur = c;
    document.documentElement.style.setProperty('--couleur', c);
    remplirProfil();
  });
  $('okProfil').onclick = function () {
    profil.nom = $('champNom').value.trim().slice(0, 14);
    if (!profil.couleur) profil.couleur = (moi && moi.couleur) || couleurs[0];
    ecrire('jeutele-nom', profil.nom);
    ecrire('jeutele-couleur', profil.couleur);
    $('champNom').blur();
    envoyer({ t: 'profil', nom: profil.nom, couleur: profil.couleur });
    surProfil = false;
    profilOuvert = false;
    afficher();
  };

  // ---------- Menu ----------
  document.querySelectorAll('#onglets button').forEach(function (b) {
    b.onclick = function () {
      var o = b.getAttribute('data-onglet');
      if (o === 'moi') { surProfil = true; profilOuvert = false; afficher(); return; }
      onglet = o;
      afficher();
    };
  });

  function remplirMenu(e) {
    document.querySelectorAll('#onglets button').forEach(function (b) {
      b.className = b.getAttribute('data-onglet') === onglet ? 'actif' : '';
    });
    $('ongletJeux').className = 'onglet' + (onglet === 'jeux' ? ' visible' : '');
    $('ongletParams').className = 'onglet' + (onglet === 'params' ? ' visible' : '');

    var h = '', separe = false, nbJ = (e.joueurs || []).length;
    (e.jeux || []).forEach(function (g, i) {
      // La télé envoie les jeux jouables d'abord : un intertitre sépare les autres.
      if (!g.jouable && !separe && i > 0) {
        separe = true;
        h += '<div class="intertitre">Pas jouables à ' + nbJ + ' joueur' + (nbJ > 1 ? 's' : '') + '</div>';
      }
      h += '<button class="carteJeu' + (g.jouable ? '' : ' indispo') + '" data-jeu="' + echapper(g.id) + '">' +
        '<span class="emoji">' + g.emoji + '</span><span><div class="titre">' + echapper(g.nom) + '</div>' +
        '<div class="desc">' + echapper(g.description) + '</div>' +
        (g.raison ? '<div class="raison">' + echapper(g.raison) + '</div>' : '') + '</span></button>';
    });
    $('ongletJeux').innerHTML = h;

    h = '';
    var d = e.descrParams || {};
    for (var k in d) {
      h += '<div class="reglage"><div class="nom">' + echapper(d[k].nom) + '</div><div class="valeurs">';
      d[k].valeurs.forEach(function (v) {
        var txt = v === true ? 'Oui' : (v === false ? 'Non' : String(v));
        h += '<button class="' + (e.params[k] === v ? 'actif' : '') + '" data-cle="' + k + '" data-val=\'' +
          JSON.stringify(v) + '\'>' + txt + '</button>';
      });
      h += '</div></div>';
    }
    $('ongletParams').innerHTML = h;

    h = '';
    // Une seule ligne qui défile de côté : avec 40 ou 60 téléphones, la liste ne mange plus l'écran.
    var js = e.joueurs || [];
    js.forEach(function (j) { h += '<span style="background:' + j.couleur + '">' + echapper(j.nom) + '</span>'; });
    $('presents').innerHTML = h ? '<b>👥 ' + js.length + '</b>' + h : '';
  }
  $('ongletJeux').addEventListener('click', function (e) {
    var el = e.target.closest('[data-jeu]');
    if (el) { envoyer({ t: 'choisir', id: el.getAttribute('data-jeu') }); vibrer(30); }
  });
  $('ongletParams').addEventListener('click', function (e) {
    var el = e.target.closest('[data-cle]');
    if (el) { envoyer({ t: 'param', cle: el.getAttribute('data-cle'), valeur: JSON.parse(el.getAttribute('data-val')) }); vibrer(20); }
  });

  // ---------- Jeu ----------
  // Deux modes : la manette classique (croix + boutons), ou un écran « perso » envoyé par le jeu
  // ({t:'ui', ui:{titre, texte, emoji, boutons, mode, disposition, pad, stats, cle}}).
  var boutonsActuels = '';
  var dernierUI = null;

  function remplirJeu(e) {
    var ui = e.perso ? dernierUI : null;
    var stats = ui && ui.stats;
    $('nomJeu').innerHTML = stats && stats.texte ? '<b>' + echapper(stats.texte) + '</b>' : stats
      ? '<b>🪙 ' + stats.pieces + '</b> &nbsp; <b>⭐ ' + stats.etoiles + '</b>' + (stats.rang ? ' &nbsp; ' + echapper(stats.rang) : '')
      : echapper((e.jeu.emoji || '') + ' ' + e.jeu.nom);

    var avecPad = !e.perso || (ui && ui.pad);
    $('zone').style.display = avecPad ? '' : 'none';
    $('perso').style.display = avecPad ? 'none' : '';

    if (avecPad) {
      if (window.Volant) Volant.arreter();
      var ids = ui && ui.boutons ? ui.boutons.map(function (b) { return b.id; }) : (e.boutons || ['A']);
      var labels = ui && ui.boutons ? ui.boutons.map(function (b) { return b.label; }) : ids;
      var liste = ids.join(',') + '|' + labels.join(',');
      if (liste !== boutonsActuels) {
        boutonsActuels = liste;
        $('boutons').innerHTML = ids.map(function (b, i) {
          return '<div class="bouton' + (i ? ' b2' : '') + '" data-b="' + echapper(b) + '">' + echapper(labels[i]) + '</div>';
        }).join('');
        $('boutons').querySelectorAll('.bouton').forEach(brancherBouton);
      }
      return;
    }
    remplirPerso(ui);
  }

  var persoRendu; // undefined = rien d'affiché encore
  function remplirPerso(ui) {
    if (persoRendu === ui) return; // déjà affiché (évite de casser un appui en cours)
    if (ui && ui.palet && palet && palet.cle === ui.palet.cote + ui.palet.couleur && $('perso').querySelector('.palet-zone')) { persoRendu = ui; palet.ui = ui; return; }
    persoRendu = ui;
    // Volant pour les jeux de course (js/volant.js).
    if (ui && ui.volant && window.Volant) { $('perso').style.background = ui.fond || ''; Volant.afficher($('perso'), ui, envoyer, vibrer); return; }
    if (window.Volant) Volant.arreter();
    // Pavé tactile (air hockey) : on garde le même pavé si seul le score change, pour ne pas couper un glissé.
    if (ui && ui.palet) { $('perso').style.background = ui.fond || ''; afficherPalet(ui); return; }
    palet = null;
    // Fronde (mini-golf) : on garde la même zone si seul l'état « prêt » change, pour ne pas couper une visée.
    if (ui && ui.fronde) {
      $('perso').style.background = ui.fond || '';
      if (fronde && fronde.couleur === ui.fronde.couleur && $('perso').querySelector('.fronde-zone')) { fronde.maj(ui); return; }
      afficherFronde(ui); return;
    }
    fronde = null;
    // Pavé tactile relatif (tranche-fruits) : on garde le même pavé si seul l'état change, pour ne pas couper un geste.
    if (ui && ui.pave) {
      $('perso').style.background = ui.fond || '';
      if (pave && pave.couleur === ui.pave.couleur && $('perso').querySelector('.pave-zone')) { pave.maj(ui); return; }
      afficherPave(ui); return;
    }
    pave = null;
    // 4 pavés de guitare (duel de riffs) : on garde les mêmes pavés si seul l'état change, pour ne pas couper un appui.
    if (ui && ui.frettes) {
      $('perso').style.background = ui.fond || '';
      if (frettes && $('perso').querySelector('.fr-pads')) { frettes.maj(ui); return; }
      afficherFrettes(ui); return;
    }
    frettes = null;
    // Chevalet de lettres (Mots en duel, js/lettres.js) : on garde le mot en cours si seul l'état change.
    if (ui && ui.lettres && window.Lettres) {
      $('perso').style.background = ui.fond || '';
      if (!Lettres.garder($('perso'), ui)) Lettres.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.Lettres) Lettres.arreter();
    // Mystère au Manoir (js/fiche-manoir.js) : on garde l'onglet, la fiche et le choix en cours d'un écran à l'autre.
    if (ui && ui.manoir && window.Manoir) {
      $('perso').style.background = ui.fond || '';
      if (!Manoir.garder($('perso'), ui)) Manoir.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.Manoir) Manoir.arreter();
    // Mots Espions (js/indices.js) : on garde l'indice en cours de saisie d'un écran à l'autre.
    if (ui && ui.indices && window.Indices) {
      $('perso').style.background = ui.fond || '';
      if (!Indices.garder($('perso'), ui)) Indices.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.Indices) Indices.arreter();
    // Traque dans la foule (js/traque-tel.js) : on garde le pavé (et le geste en cours) tant que la manche ne change pas.
    if (ui && ui.traque && window.TraqueTel) {
      $('perso').style.background = ui.fond || '';
      if (!TraqueTel.garder($('perso'), ui)) TraqueTel.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.TraqueTel) TraqueTel.arreter();
    // Concours de grimaces (js/grimace-tel.js) : appareil photo frontal, aperçu, valider.
    if (ui && ui.loto && window.LotoTel) {
      $('perso').style.background = ui.fond || '';
      if (!LotoTel.garder($('perso'), ui)) LotoTel.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    // Trois Manches (js/manches-tel.js) : on garde le champ de saisie et la carte d'un écran à l'autre.
    if (ui && ui.manches && window.MANCHES_TEL) {
      $('perso').style.background = ui.fond || '';
      if (!MANCHES_TEL.garder($('perso'), ui)) MANCHES_TEL.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.MANCHES_TEL) MANCHES_TEL.arreter();
    if (ui && ui.photo && window.GrimaceTel) {
      $('perso').style.background = ui.fond || '';
      if (!GrimaceTel.garder($('perso'), ui)) GrimaceTel.afficher($('perso'), ui, envoyer, vibrer);
      return;
    }
    if (window.GrimaceTel) GrimaceTel.arreter();
    $('perso').style.justifyContent = ui && (ui.bac || ui.bascules || ui.saisie || ui.manuel) ? 'flex-start' : '';
    if (!ui) { $('perso').innerHTML = '<div class="perso-texte">Prépare-toi…</div>'; return; }
    var h = '';
    if (ui.emoji) h += '<div class="perso-emoji">' + ui.emoji + '</div>';
    if (ui.titre) h += '<div class="perso-titre">' + echapper(ui.titre) + '</div>';
    if (ui.texte) h += '<div class="perso-texte">' + echapper(ui.texte) + '</div>';
    // Cartes (main d'un jeu de cartes) : touchables si ui.cartes.choix
    var cartes = ui.cartes, choisies = {};
    // Petit bac : une case de saisie par catégorie (le jeu gère ses propres boutons).
    if (ui.bac) { $('perso').innerHTML = h; $('perso').style.background = ui.fond || ''; remplirBac(ui); return; }
    // Manuel à onglets (désamorçage) : tout se lit sur place, sans aller-retour avec la télé.
    if (ui.manuel) { $('perso').innerHTML = h + manuelHTML(ui.manuel); $('perso').style.background = ui.fond || ''; brancherManuel(); return; }
    // Liste de réponses à accepter / refuser (vote du petit bac). Touchées = refusées, envoyées dans sel.
    if (ui.bascules) {
      var groupe = null;
      h += '<div class="bascules">';
      ui.bascules.forEach(function (x) {
        if (x.groupe !== groupe) { groupe = x.groupe; h += '<div class="bascule-groupe">' + echapper(groupe) + '</div>'; }
        h += '<button class="bascule" data-c="' + echapper(x.id) + '"><span class="mot">' + echapper(x.texte) + '</span>' +
          '<span class="qui" style="color:' + (x.couleur || '#fff') + '">' + echapper(x.sous || '') + '</span><span class="avis">👍</span></button>';
      });
      if (!ui.bascules.length) h += '<div class="perso-texte">Rien à vérifier cette fois.</div>';
      h += '</div>';
    }
    if (cartes && cartes.liste) {
      h += '<div class="perso-cartes' + (cartes.grandes ? ' grandes' : '') + (cartes.choix ? ' choix' : '') + '">';
      cartes.liste.forEach(function (k) {
        h += '<div class="carte' + (k.rouge ? ' rouge' : '') + (k.j ? ' joker' : '') + (k.marque ? ' marque' : '') + '" data-c="' + echapper(k.id) + '">' +
          (k.j ? '<b>★</b><i>JOKER</i>' : '<b>' + echapper(k.r) + '</b><i>' + echapper(k.s) + '</i>') + '</div>';
      });
      h += '</div>';
    }
    if (ui.dessin) {
      h += '<canvas class="perso-dessin"></canvas><div class="perso-palette">' +
        (ui.dessin.couleurs || ['#1b1b2f', '#e63946', '#fb8500', '#ffd166', '#06d6a0', '#118ab2', '#8338ec', '#ff70a6', '#8d5524', '#ffffff']).map(function (c) {
          return '<button class="pastille-c" data-c="' + c + '" style="background:' + c + '"></button>';
        }).join('') + '<button class="outil" data-o="gros">●</button><button class="outil" data-o="annuler">↶</button><button class="outil" data-o="effacer">🗑</button></div>';
    }
    // Réponse écrite : envoyée comme un choix {id:'ok', texte}.
    if (ui.saisie) {
      h += '<div class="saisie"><input maxlength="' + (ui.saisie.max || 60) + '"' + (ui.saisie.nombre ? ' inputmode="decimal"' : '') + ' autocomplete="off" autocapitalize="sentences" enterkeyhint="send" placeholder="' +
        echapper(ui.saisie.indice || 'Ta réponse…') + '"><button class="perso-bouton saisie-ok" disabled>' + echapper(ui.saisie.bouton || 'Envoyer') + '</button></div>';
    }
    if (ui.boutons && ui.boutons.length) {
      h += '<div class="perso-boutons ' + (ui.disposition || 'colonne') + '">';
      ui.boutons.forEach(function (b) {
        h += '<button class="perso-bouton' + (b.large ? ' large' : '') + (b.petit ? ' petit' : '') + '" data-id="' + echapper(b.id) + '"' + (b.desactive ? ' disabled' : '') +
          (b.selMin !== undefined ? ' data-min="' + b.selMin + '"' : '') + (b.selMax !== undefined ? ' data-max="' + b.selMax + '"' : '') +
          (b.couleur || b.encre ? ' style="' + (b.couleur ? 'background:' + b.couleur + ';' : '') + (b.encre ? 'color:' + b.encre : '') + '"' : '') + '>' + echapper(b.label) +
          (b.sous ? '<small>' + echapper(b.sous) + '</small>' : '') + '</button>';
      });
      h += '</div>';
    }
    $('perso').innerHTML = h;
    // Écran plus haut que le téléphone : on l'aligne en haut, sinon le début serait coupé (et impossible à faire défiler).
    if ($('perso').scrollHeight > $('perso').clientHeight + 2) $('perso').style.justifyContent = 'flex-start';
    $('perso').style.background = ui.fond || '';
    if (ui.vibrer) vibrer(ui.vibrer);

    function majSelection() {
      var n = Object.keys(choisies).length;
      $('perso').querySelectorAll('.perso-bouton').forEach(function (x) {
        if (x.className.indexOf('choisi') !== -1) return;
        var mi = x.getAttribute('data-min'), ma = x.getAttribute('data-max');
        if (mi === null && ma === null) return;
        x.disabled = (mi !== null && n < +mi) || (ma !== null && n > +ma);
      });
    }
    if (ui.dessin) brancherDessin(ui);
    if (cartes && cartes.choix) {
      $('perso').querySelectorAll('.carte').forEach(function (el) {
        el.addEventListener('click', function () {
          var id = el.getAttribute('data-c');
          if (choisies[id]) { delete choisies[id]; el.className = el.className.replace(' sel', ''); }
          else { choisies[id] = true; el.className += ' sel'; }
          vibrer(10);
          majSelection();
        });
      });
    }
    if (ui.bascules) {
      $('perso').querySelectorAll('.bascule').forEach(function (el) {
        el.addEventListener('click', function () {
          var id = el.getAttribute('data-c');
          if (choisies[id]) delete choisies[id]; else choisies[id] = true;
          el.classList.toggle('refuse', !!choisies[id]);
          el.querySelector('.avis').textContent = choisies[id] ? '👎' : '👍';
          vibrer(15);
        });
      });
    }
    majSelection();

    if (ui.saisie) {
      var champ = $('perso').querySelector('.saisie input'), ok = $('perso').querySelector('.saisie-ok'), envoye = false;
      var valider = function () {
        var v = champ.value.trim();
        if (!v || envoye) return;
        envoye = true;
        envoyer({ t: 'choix', id: 'ok', cle: ui.cle, sel: [], texte: v.slice(0, ui.saisie.max || 60) });
        vibrer(30); champ.blur(); champ.disabled = true; ok.disabled = true; ok.textContent = '✅ Envoyé';
      };
      champ.addEventListener('input', function () { ok.disabled = !champ.value.trim(); });
      champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); valider(); } });
      ok.addEventListener('click', valider);
    }
    $('perso').querySelectorAll('.perso-bouton').forEach(function (el) {
      var id = el.getAttribute('data-id');
      if (el.classList.contains('saisie-ok')) return;
      if (ui.mode === 'manette') {
        el.setAttribute('data-b', id);
        brancherBouton(el);
      } else {
        el.addEventListener('click', function () {
          if (el.disabled) return;
          envoyer({ t: 'choix', id: id, cle: ui.cle, sel: Object.keys(choisies) });
          vibrer(30);
          $('perso').querySelectorAll('.perso-bouton').forEach(function (x) {
            x.disabled = true;
            if (x === el) x.className += ' choisi';
          });
        });
      }
    });
  }

  // ---------- Manuel ----------
  // ui.manuel = {sections:[{id, onglet, titre, blocs:[{p}|{note}|{liste:[…], numerotee}|{table:{entetes, lignes}}]}]}
  // Dans les textes, **mot** s'affiche en gras. L'onglet ouvert est gardé d'un écran à l'autre.
  var ongletManuel = null;
  function enrichir(s) { return echapper(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function manuelHTML(m) {
    var ids = m.sections.map(function (x) { return x.id; });
    if (ids.indexOf(ongletManuel) === -1) ongletManuel = ids[0];
    var h = '<div class="manuel"><div class="manuel-onglets">';
    m.sections.forEach(function (x) {
      h += '<button class="manuel-onglet' + (x.id === ongletManuel ? ' ouvert' : '') + '" data-s="' + echapper(x.id) + '">' + echapper(x.onglet) + '</button>';
    });
    h += '</div>';
    m.sections.forEach(function (x) {
      h += '<div class="manuel-page" data-s="' + echapper(x.id) + '"' + (x.id === ongletManuel ? '' : ' hidden') + '><h3>' + enrichir(x.titre) + '</h3>';
      x.blocs.forEach(function (b) {
        if (b.p) h += '<p>' + enrichir(b.p) + '</p>';
        else if (b.note) h += '<p class="manuel-note">' + enrichir(b.note) + '</p>';
        else if (b.liste) h += (b.numerotee ? '<ol>' : '<ul>') + b.liste.map(function (l) { return '<li>' + enrichir(l) + '</li>'; }).join('') + (b.numerotee ? '</ol>' : '</ul>');
        else if (b.table) {
          h += '<table><tr>' + b.table.entetes.map(function (e) { return '<th>' + enrichir(e) + '</th>'; }).join('') + '</tr>';
          b.table.lignes.forEach(function (l) { h += '<tr>' + l.map(function (c, i) { return i ? '<td>' + enrichir(c) + '</td>' : '<th>' + enrichir(c) + '</th>'; }).join('') + '</tr>'; });
          h += '</table>';
        }
      });
      h += '</div>';
    });
    return h + '</div>';
  }
  function brancherManuel() {
    $('perso').querySelectorAll('.manuel-onglet').forEach(function (el) {
      el.addEventListener('click', function () {
        ongletManuel = el.getAttribute('data-s');
        $('perso').querySelectorAll('.manuel-onglet').forEach(function (x) { x.classList.toggle('ouvert', x === el); });
        $('perso').querySelectorAll('.manuel-page').forEach(function (x) { x.hidden = x.getAttribute('data-s') !== ongletManuel; });
        vibrer(10);
      });
    });
  }

  // ---------- Petit bac ----------
  // ui.bac = {lettre, manche, categories:[…], reponses:[…], seche, bandeau:{texte, reste}}
  // Envoie {t:'mot', i, mot} à chaque frappe, {t:'stop'} quand tout est rempli, {t:'seche', oui}.
  function sansAccents(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var bandeauBac = null; // {cle, texte, fin}
  function remplirBac(ui) {
    var b = ui.bac, lettre = b.lettre.toLowerCase(), seche = !!b.seche;
    var h = '<div class="bac-tete"><div class="bac-lettre">' + echapper(b.lettre) + '</div><div class="bac-info"><b>' +
      echapper(b.manche || '') + '</b><span>Un mot qui commence par ' + echapper(b.lettre) + ' dans chaque case</span></div></div>' +
      '<div class="bac-bandeau"></div><div class="bac-liste">';
    b.categories.forEach(function (cat, i) {
      h += '<label class="bac-ligne"><span class="bac-cat">' + echapper(cat) + '</span><span class="bac-champ">' +
        '<input data-i="' + i + '" maxlength="30" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="' +
        echapper((b.reponses && b.reponses[i]) || '') + '"><span class="bac-ok"></span></span></label>';
    });
    h += '</div><button class="perso-bouton bac-stop" disabled>✋ STOP !</button>' +
      '<button class="bac-seche">' + (seche ? '✍️ Je reprends' : '🏳️ Je sèche') + '</button>';
    var zone = document.createElement('div');
    zone.className = 'bac';
    zone.innerHTML = h;
    $('perso').appendChild(zone);
    var champs = zone.querySelectorAll('input'), stop = zone.querySelector('.bac-stop');
    function bon(v) { var n = sansAccents(v); return n.length >= 2 && n.charAt(0) === lettre; }
    function maj() {
      var tous = true;
      champs.forEach(function (c) {
        var v = c.value.trim(), ok = bon(v);
        c.parentNode.querySelector('.bac-ok').textContent = !v ? '' : ok ? '✅' : '❌';
        c.parentNode.className = 'bac-champ' + (v && !ok ? ' faux' : '') + (ok ? ' bon' : '');
        if (!ok) tous = false;
      });
      stop.disabled = !tous;
    }
    champs.forEach(function (c, i) {
      c.addEventListener('input', function () { envoyer({ t: 'mot', cle: ui.cle, i: i, mot: c.value.slice(0, 30) }); maj(); });
      c.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (champs[i + 1]) champs[i + 1].focus(); else c.blur();
      });
    });
    stop.addEventListener('click', function () {
      if (stop.disabled) return;
      champs.forEach(function (c) { envoyer({ t: 'mot', cle: ui.cle, i: +c.getAttribute('data-i'), mot: c.value.slice(0, 30) }); c.blur(); });
      envoyer({ t: 'stop', cle: ui.cle });
      stop.disabled = true;
      vibrer(120);
    });
    zone.querySelector('.bac-seche').addEventListener('click', function () {
      seche = !seche;
      this.textContent = seche ? '✍️ Je reprends' : '🏳️ Je sèche';
      envoyer({ t: 'seche', cle: ui.cle, oui: seche });
      vibrer(20);
    });
    if (b.bandeau) bandeauBac = { cle: ui.cle, texte: b.bandeau.texte, fin: Date.now() + b.bandeau.reste * 1000 };
    majBandeauBac();
    maj();
  }
  function majBandeauBac() {
    var el = $('perso').querySelector('.bac-bandeau');
    if (!el) return;
    var b = bandeauBac, ok = b && dernierUI && b.cle === dernierUI.cle;
    el.style.display = ok ? '' : 'none';
    if (ok) el.textContent = b.texte + ' · ' + Math.max(0, Math.ceil((b.fin - Date.now()) / 1000)) + ' s';
  }
  setInterval(majBandeauBac, 250);

  // ---------- Pavé du palet (air hockey) ----------
  // ui.palet = {cote:'gauche'|'droite', couleur, aide}. Le pavé représente SA moitié de table, vue comme sur la télé :
  // la raquette va là où est le doigt. Envoi {t:'pos', x, y} (0..1) au plus une fois par image, sans attendre.
  var palet = null;

  // ui.fronde = {couleur, aide, pret, etat}. On tire en arrière n'importe où sur l'écran, comme une fronde :
  // la balle part à l'opposé du doigt. Pendant la visée : {t:'vise', a, f} (angle en radians, force 0..1) ;
  // au lâcher : {t:'tir', a, f}. Lâcher presque au point de départ annule (f = 0).
  var fronde = null;
  function afficherFronde(ui) {
    var f = { couleur: ui.fronde.couleur, ui: ui, depart: null, cur: null, doigt: null, dernier: 0 };
    fronde = f;
    $('perso').style.justifyContent = 'flex-start';
    $('perso').innerHTML = '<div class="palet-aide fronde-aide"></div><canvas class="palet-zone fronde-zone"></canvas>';
    var aide = $('perso').querySelector('.fronde-aide');
    var cv = $('perso').querySelector('.fronde-zone'), cx = cv.getContext('2d');
    var r = window.devicePixelRatio || 1;
    function taille() {
      var w = $('perso').clientWidth - 24, h = $('perso').clientHeight - 84;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    }
    taille();
    function mesure() {
      if (!f.depart || !f.cur) return { a: 0, f: 0 };
      var dx = f.cur.x - f.depart.x, dy = f.cur.y - f.depart.y, d = Math.hypot(dx, dy);
      var max = Math.min(cv.width, cv.height) / r * 0.42;
      return { a: Math.atan2(-dy, -dx), f: Math.min(1, d / max), d: d };
    }
    function dessiner() {
      if (fronde !== f) return;
      var W = cv.width, H = cv.height, o = f.ui.fronde, pret = o.pret !== false;
      aide.textContent = o.aide || (pret ? 'Tire en arrière et lâche !' : 'Attends que ta balle s\'arrête…');
      cx.clearRect(0, 0, W, H);
      var g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2f9e5a'); g.addColorStop(1, '#1d6b3c');
      cx.fillStyle = g; cx.beginPath(); if (cx.roundRect) cx.roundRect(0, 0, W, H, 18 * r); else cx.rect(0, 0, W, H); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.05)';
      for (var y = 0; y < H; y += 60 * r) if ((y / (60 * r)) % 2) cx.fillRect(0, y, W, 30 * r);
      var m = mesure(), bx, by;
      if (f.depart) { bx = f.depart.x * r; by = f.depart.y * r; } else { bx = W / 2; by = H / 2; }
      if (f.depart && m.f > 0.02) {
        var col = m.f < 0.5 ? '#ffd166' : m.f < 0.85 ? '#ff9f43' : '#ff4d4d';
        // Élastique vers le doigt
        cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 5 * r; cx.setLineDash([10 * r, 8 * r]);
        cx.beginPath(); cx.moveTo(bx, by); cx.lineTo(f.cur.x * r, f.cur.y * r); cx.stroke(); cx.setLineDash([]);
        // Flèche du tir, de l'autre côté
        var L = (30 + (Math.min(W, H) / r * 0.38 - 30) * m.f) * r, ex = bx + Math.cos(m.a) * L, ey = by - Math.sin(m.a) * L;
        cx.strokeStyle = col; cx.lineWidth = (8 + 10 * m.f) * r; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(bx, by); cx.lineTo(ex, ey); cx.stroke();
        var a2 = Math.atan2(ey - by, ex - bx), t = (18 + 14 * m.f) * r;
        cx.fillStyle = col; cx.beginPath(); cx.moveTo(ex + Math.cos(a2) * t, ey + Math.sin(a2) * t);
        cx.lineTo(ex + Math.cos(a2 + 2.4) * t, ey + Math.sin(a2 + 2.4) * t); cx.lineTo(ex + Math.cos(a2 - 2.4) * t, ey + Math.sin(a2 - 2.4) * t); cx.fill();
        cx.fillStyle = '#fff'; cx.font = '700 ' + Math.round(30 * r) + 'px Fredoka, sans-serif'; cx.textAlign = 'center';
        cx.fillText(Math.round(m.f * 100) + ' %', W / 2, 44 * r);
      }
      cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.arc(bx + 4 * r, by + 6 * r, 24 * r, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(bx, by, 24 * r, 0, 7); cx.fill();
      cx.strokeStyle = o.couleur; cx.lineWidth = 6 * r; cx.beginPath(); cx.arc(bx, by, 21 * r, 0, 7); cx.stroke();
      if (!pret) { cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = '700 ' + Math.round(26 * r) + 'px Fredoka, sans-serif'; cx.textAlign = 'center'; cx.fillText('⏳ balle en mouvement', W / 2, H - 40 * r); }
    }
    function point(e) {
      var b = cv.getBoundingClientRect(), s = e;
      if (e.touches) {
        s = null;
        for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === f.doigt) s = e.touches[i];
        if (!s) return null;
      }
      return { x: s.clientX - b.left, y: s.clientY - b.top };
    }
    function envoyerVise(force) {
      var now = performance.now();
      if (!force && now - f.dernier < 33) return;
      f.dernier = now;
      var m = mesure();
      envoyer({ t: 'vise', a: Math.round(m.a * 1000) / 1000, f: Math.round(m.f * 1000) / 1000 });
    }
    var cranPrec = 0;
    function debut(e) {
      e.preventDefault();
      if (e.changedTouches) f.doigt = e.changedTouches[0].identifier;
      var p = point(e); if (!p) return;
      f.depart = p; f.cur = p; cranPrec = 0; vibrer(10); dessiner();
    }
    function bouge(e) {
      e.preventDefault();
      if (!f.depart) return;
      var p = point(e); if (!p) return;
      f.cur = p;
      var cran = Math.floor(mesure().f * 5);
      if (cran !== cranPrec) { if (cran > cranPrec) vibrer(cran >= 5 ? 25 : 8); cranPrec = cran; }
      envoyerVise(false);
      if (!f.raf) { f.raf = true; requestAnimationFrame(function () { f.raf = false; dessiner(); }); }
    }
    function fin(e) {
      if (e) e.preventDefault();
      if (!f.depart) return;
      if (e && e.touches) { for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === f.doigt) return; }
      var m = mesure();
      if (m.d > 18 && m.f > 0.06) { envoyer({ t: 'tir', a: Math.round(m.a * 1000) / 1000, f: Math.round(m.f * 1000) / 1000 }); vibrer([30, 30, 60]); }
      else envoyer({ t: 'vise', a: 0, f: 0 });
      f.depart = null; f.cur = null; dessiner();
    }
    cv.addEventListener('touchstart', debut, { passive: false });
    cv.addEventListener('touchmove', bouge, { passive: false });
    cv.addEventListener('touchend', fin, { passive: false });
    cv.addEventListener('touchcancel', fin, { passive: false });
    var bas = false;
    cv.addEventListener('mousedown', function (e) { bas = true; debut(e); });
    cv.addEventListener('mousemove', function (e) { if (bas) bouge(e); });
    window.addEventListener('mouseup', function (e) { if (bas && fronde === f) { bas = false; fin(e); } });
    window.addEventListener('resize', function () { if (fronde === f) { taille(); dessiner(); } });
    f.maj = function (u) { f.ui = u; dessiner(); };
    dessiner();
  }
  // ui.pave = {couleur, aide, etat:''|'gel'|'inverse'|'sonne', bonus}. Pavé tactile comme celui d'un ordinateur portable :
  // le sabre sur la télé bouge du même déplacement que le doigt. Envoi {t:'glisse', dx, dy} (en largeurs de pavé,
  // regroupé toutes les ~10 ms) et {t:'doigt', bas} quand on pose ou lève le doigt.
  var pave = null;
  function afficherPave(ui) {
    var p = { couleur: ui.pave.couleur, ui: ui, doigt: null, der: null, ax: 0, ay: 0, dernier: 0, attente: null, trace: [] };
    pave = p;
    $('perso').style.justifyContent = 'flex-start';
    $('perso').innerHTML = '<div class="palet-aide pave-aide"></div><canvas class="palet-zone pave-zone"></canvas>';
    var aide = $('perso').querySelector('.pave-aide');
    var cv = $('perso').querySelector('.pave-zone'), cx = cv.getContext('2d');
    var r = window.devicePixelRatio || 1;
    function taille() {
      var w = $('perso').clientWidth - 24, h = $('perso').clientHeight - 84;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    }
    taille();
    function dessiner() {
      if (pave !== p) return;
      var W = cv.width, H = cv.height, o = p.ui.pave, et = o.etat || '';
      aide.textContent = et === 'gel' ? '❄ Sabre gelé !' : et === 'inverse' ? '🌀 Commandes inversées !' : et === 'sonne' ? '💥 Sonné !' : (o.aide || 'Glisse vite pour trancher !');
      cx.clearRect(0, 0, W, H);
      var g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a1438'); g.addColorStop(1, '#0b0a1c');
      cx.fillStyle = g; cx.beginPath(); if (cx.roundRect) cx.roundRect(0, 0, W, H, 18 * r); else cx.rect(0, 0, W, H); cx.fill();
      cx.strokeStyle = o.couleur; cx.globalAlpha = 0.5; cx.lineWidth = 3 * r; cx.stroke(); cx.globalAlpha = 0.07;
      cx.fillStyle = '#fff';
      for (var x = 30 * r; x < W; x += 30 * r) for (var y = 30 * r; y < H; y += 30 * r) cx.fillRect(x - r, y - r, 2 * r, 2 * r);
      cx.globalAlpha = 1;
      // Traînée du doigt
      var now = performance.now();
      p.trace = p.trace.filter(function (t) { return now - t.t < 180; });
      for (var i = 1; i < p.trace.length; i++) {
        var a = p.trace[i - 1], b = p.trace[i], k = 1 - (now - b.t) / 180;
        cx.strokeStyle = et === 'gel' ? '#9be7ff' : o.couleur; cx.globalAlpha = k; cx.lineWidth = (4 + 14 * k) * r; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(a.x * r, a.y * r); cx.lineTo(b.x * r, b.y * r); cx.stroke();
      }
      cx.globalAlpha = 1;
      if (et) {
        cx.fillStyle = et === 'gel' ? 'rgba(120,210,255,.22)' : et === 'inverse' ? 'rgba(180,90,255,.2)' : 'rgba(255,80,80,.2)';
        cx.fillRect(0, 0, W, H);
        cx.font = Math.round(90 * r) + 'px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.globalAlpha = 0.5; cx.fillText(et === 'gel' ? '❄' : et === 'inverse' ? '🌀' : '💥', W / 2, H / 2); cx.globalAlpha = 1;
      }
      if (o.bonus) {
        cx.fillStyle = '#ffc857'; cx.font = '700 ' + Math.round(26 * r) + 'px Fredoka, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'top';
        cx.fillText(o.bonus, W / 2, 14 * r);
      }
      if (p.trace.length) { if (!p.raf) { p.raf = true; requestAnimationFrame(function () { p.raf = false; dessiner(); }); } }
    }
    function point(e) {
      var b = cv.getBoundingClientRect(), s = e;
      if (e.touches) {
        s = null;
        for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === p.doigt) s = e.touches[i];
        if (!s) return null;
      }
      return { x: s.clientX - b.left, y: s.clientY - b.top, l: b.width || 1 };
    }
    function vider() {
      clearTimeout(p.attente); p.attente = null;
      if (pave !== p || (!p.ax && !p.ay)) return;
      envoyer({ t: 'glisse', dx: Math.round(p.ax * 10000) / 10000, dy: Math.round(p.ay * 10000) / 10000 });
      p.ax = 0; p.ay = 0; p.dernier = performance.now();
    }
    function debut(e) {
      e.preventDefault();
      if (p.der) return; // un seul doigt pilote le sabre
      if (e.changedTouches) p.doigt = e.changedTouches[0].identifier;
      var q = point(e); if (!q) return;
      p.der = q; p.trace = [{ x: q.x, y: q.y, t: performance.now() }];
      envoyer({ t: 'doigt', bas: true });
      dessiner();
    }
    function bouge(e) {
      e.preventDefault();
      if (!p.der) return;
      var q = point(e); if (!q) return;
      p.ax += (q.x - p.der.x) / q.l; p.ay += (q.y - p.der.y) / q.l;
      p.der = q; p.trace.push({ x: q.x, y: q.y, t: performance.now() });
      if (performance.now() - p.dernier > 10) vider(); else if (!p.attente) p.attente = setTimeout(vider, 10);
      dessiner();
    }
    function fin(e) {
      if (e) e.preventDefault();
      if (!p.der) return;
      if (e && e.changedTouches) {
        var c = false;
        for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === p.doigt) c = true;
        if (!c) return;
      }
      vider(); p.der = null; p.doigt = null;
      envoyer({ t: 'doigt', bas: false });
    }
    cv.addEventListener('touchstart', debut, { passive: false });
    cv.addEventListener('touchmove', bouge, { passive: false });
    cv.addEventListener('touchend', fin, { passive: false });
    cv.addEventListener('touchcancel', fin, { passive: false });
    var bas = false;
    cv.addEventListener('mousedown', function (e) { bas = true; debut(e); });
    cv.addEventListener('mousemove', function (e) { if (bas) bouge(e); });
    window.addEventListener('mouseup', function (e) { if (bas && pave === p) { bas = false; fin(e); } });
    window.addEventListener('resize', function () { if (pave === p) { taille(); dessiner(); } });
    p.maj = function (u) {
      var avant = p.ui.pave.etat || '';
      p.ui = u;
      if ((u.pave.etat || '') !== avant && u.pave.etat) vibrer(u.pave.etat === 'sonne' ? [200, 50, 200] : [60, 40, 60]);
      dessiner();
    };
    dessiner();
  }
  // ui.frettes = {couleurs:[4], couleur, jauge (0..1), pret, etat:''|'brouillard'|'miroir'|'turbo'|'dechaine', ecoute, aide}.
  // Chaque appui part tout de suite avec l'heure du téléphone : {t:'f', b:0..3, a:1|0, ts}. La télé recale les horloges
  // grâce à ces heures et à un petit {t:'h', ts} envoyé toutes les 300 ms. ⚡ envoie {t:'eclair'}.
  var frettes = null;
  var MEDIATOR = '<svg viewBox="0 0 100 100"><path d="M50 96 C30 80 6 46 8 26 C10 8 30 4 50 4 C70 4 90 8 92 26 C94 46 70 80 50 96Z"/></svg>';
  function afficherFrettes(ui) {
    var f = { ui: ui, doigts: {}, nb: [0, 0, 0, 0], souris: -1 };
    frettes = f;
    $('perso').style.justifyContent = 'flex-start';
    var h = '<div class="fr-haut"><div class="fr-aide"></div><button class="fr-eclair">⚡</button></div>' +
      '<div class="fr-jauge"><div class="fr-rempli"></div><div class="fr-moitie"></div></div><div class="fr-pads">';
    for (var i = 0; i < 4; i++) h += '<div class="fr-pad" data-v="' + i + '">' + MEDIATOR + '</div>';
    $('perso').innerHTML = h + '</div>';
    var pads = $('perso').querySelectorAll('.fr-pad'), eclair = $('perso').querySelector('.fr-eclair');
    function heure() { return Math.round(performance.now() * 10) / 10; }
    function presser(v, a) {
      envoyer({ t: 'f', b: v, a: a ? 1 : 0, ts: heure() });
      pads[v].classList.toggle('appui', f.nb[v] > 0);
    }
    Array.prototype.forEach.call(pads, function (el) {
      var v = +el.getAttribute('data-v');
      el.addEventListener('touchstart', function (e) {
        e.preventDefault();
        for (var k = 0; k < e.changedTouches.length; k++) { f.doigts[e.changedTouches[k].identifier] = v; f.nb[v]++; presser(v, true); }
      }, { passive: false });
      function fin(e) {
        e.preventDefault();
        for (var k = 0; k < e.changedTouches.length; k++) {
          var id = e.changedTouches[k].identifier;
          if (f.doigts[id] === undefined) continue;
          var w = f.doigts[id]; delete f.doigts[id];
          f.nb[w] = Math.max(0, f.nb[w] - 1);
          if (!f.nb[w]) presser(w, false);
        }
      }
      el.addEventListener('touchend', fin, { passive: false });
      el.addEventListener('touchcancel', fin, { passive: false });
      el.addEventListener('mousedown', function (e) { e.preventDefault(); f.souris = v; f.nb[v]++; presser(v, true); });
    });
    window.addEventListener('mouseup', function () { if (frettes === f && f.souris >= 0) { var v = f.souris; f.souris = -1; f.nb[v] = Math.max(0, f.nb[v] - 1); if (!f.nb[v]) presser(v, false); } });
    function lancerEclair(e) { e.preventDefault(); if (!f.ui.frettes.pret) return; envoyer({ t: 'eclair' }); vibrer([40, 30, 80]); }
    eclair.addEventListener('touchstart', lancerEclair, { passive: false });
    eclair.addEventListener('mousedown', lancerEclair);
    var horloge = setInterval(function () { if (frettes !== f) { clearInterval(horloge); return; } envoyer({ t: 'h', ts: heure() }); }, 300);
    f.maj = function (u) {
      var o = u.frettes, avant = f.ui.frettes.etat || '';
      f.ui = u;
      if ((o.etat || '') !== avant && o.etat && o.etat !== 'dechaine') vibrer([90, 40, 90]);
      Array.prototype.forEach.call(pads, function (el, i) {
        var c = o.couleurs[i];
        el.style.setProperty('--c', c);
      });
      $('perso').querySelector('.fr-aide').textContent = o.aide || '';
      $('perso').querySelector('.fr-rempli').style.width = Math.round(Math.min(1, o.jauge || 0) * 100) + '%';
      eclair.className = 'fr-eclair' + (o.pret ? ' pret' : '');
      eclair.textContent = o.pret ? '⚡ DÉCHAÎNER !' : '⚡ ' + Math.round((o.jauge || 0) * 100) + ' %';
      $('perso').querySelector('.fr-pads').className = 'fr-pads' + (o.ecoute ? ' ecoute' : '') + (o.etat ? ' ' + o.etat : '');
    };
    f.maj(ui);
  }
  function afficherPalet(ui) {
    var o = ui.palet;
    palet = { cle: o.cote + o.couleur, ui: ui, x: null, y: null, envoye: '', doigt: null };
    var p = palet;
    $('perso').style.justifyContent = 'flex-start';
    $('perso').innerHTML = '<div class="palet-aide">' + echapper(o.aide || 'Glisse ton doigt : ta raquette suit !') + '</div>' +
      '<canvas class="palet-zone"></canvas>';
    var cv = $('perso').querySelector('.palet-zone'), cx = cv.getContext('2d');
    var r = window.devicePixelRatio || 1;
    function taille() {
      var w = $('perso').clientWidth - 24, h = $('perso').clientHeight - 84;
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    }
    taille();
    function dessiner() {
      if (palet !== p) return;
      var W = cv.width, H = cv.height, m = 10 * r, g = o.cote === 'gauche';
      cx.clearRect(0, 0, W, H);
      cx.fillStyle = '#0c1630'; cx.strokeStyle = o.couleur; cx.lineWidth = 4 * r;
      cx.beginPath(); cx.rect(m, m, W - 2 * m, H - 2 * m); cx.fill(); cx.stroke();
      // Son but (côté de la télé où il se trouve) et la ligne du milieu
      cx.fillStyle = o.couleur; cx.globalAlpha = 0.9;
      var bh = (H - 2 * m) * 0.37;
      cx.fillRect(g ? 0 : W - m * 1.6, H / 2 - bh / 2, m * 1.6, bh);
      cx.globalAlpha = 0.35; cx.setLineDash([12 * r, 10 * r]);
      cx.beginPath(); cx.moveTo(g ? W - m : m, m); cx.lineTo(g ? W - m : m, H - m); cx.stroke(); cx.setLineDash([]);
      cx.globalAlpha = 0.25; cx.beginPath(); cx.arc(g ? W - m : m, H / 2, (W - 2 * m) * 0.25, 0, 7); cx.stroke();
      cx.globalAlpha = 1;
      if (p.x !== null) {
        var px = m + p.x * (W - 2 * m), py = m + p.y * (H - 2 * m), rr = Math.min(W, H) * 0.09;
        cx.fillStyle = o.couleur; cx.beginPath(); cx.arc(px, py, rr, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.arc(px, py, rr * 0.55, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.5)'; cx.beginPath(); cx.arc(px, py, rr * 0.3, 0, 7); cx.fill();
      }
    }
    function lire(e) {
      var b = cv.getBoundingClientRect(), s = e;
      if (e.touches) {
        s = null;
        for (var i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === p.doigt) s = e.touches[i];
        if (!s) { s = e.touches[0]; if (!s) return; p.doigt = s.identifier; }
      }
      var m = 10;
      p.x = Math.max(0, Math.min(1, (s.clientX - b.left - m) / (b.width - 2 * m)));
      p.y = Math.max(0, Math.min(1, (s.clientY - b.top - m) / (b.height - 2 * m)));
      // Envoi immédiat (un message par événement tactile, limité à ~120 par seconde)
      var now = performance.now();
      if (!p.dernier || now - p.dernier > 8) envoyerPos(); else if (!p.attente) p.attente = setTimeout(envoyerPos, 8);
      if (!p.rafDemande) { p.rafDemande = true; requestAnimationFrame(function () { p.rafDemande = false; dessiner(); }); }
    }
    function envoyerPos() {
      clearTimeout(p.attente); p.attente = null;
      if (palet !== p || p.x === null) return;
      var cle = Math.round(p.x * 1000) + ',' + Math.round(p.y * 1000);
      if (cle === p.envoye) return;
      p.envoye = cle; p.dernier = performance.now();
      envoyer({ t: 'pos', x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 });
    }
    function debut(e) { e.preventDefault(); if (e.changedTouches) p.doigt = e.changedTouches[0].identifier; lire(e); vibrer(12); }
    function bouge(e) { e.preventDefault(); lire(e); }
    function fin(e) { e.preventDefault(); if (e.touches && e.touches.length) { p.doigt = e.touches[0].identifier; } }
    cv.addEventListener('touchstart', debut, { passive: false });
    cv.addEventListener('touchmove', bouge, { passive: false });
    cv.addEventListener('touchend', fin, { passive: false });
    cv.addEventListener('touchcancel', fin, { passive: false });
    var bas = false;
    cv.addEventListener('mousedown', function (e) { bas = true; lire(e); });
    cv.addEventListener('mousemove', function (e) { if (bas) lire(e); });
    window.addEventListener('mouseup', function () { bas = false; });
    window.addEventListener('resize', function () { if (palet === p) { taille(); dessiner(); } });
    dessiner();
  }

  // Zone de dessin : chaque trait est envoyé à la télé en coordonnées 0..1.
  function brancherDessin(ui) {
    var cv = $('perso').querySelector('.perso-dessin'), cx = cv.getContext('2d');
    var cote = Math.min($('perso').clientWidth - 36, window.innerHeight * 0.5, 520);
    var r = window.devicePixelRatio || 1;
    cv.style.width = cv.style.height = cote + 'px';
    cv.width = cv.height = Math.round(cote * r);
    var traits = [], courant = null, couleur = '#1b1b2f', epais = 0.012;
    function redessiner() {
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      traits.forEach(tracer);
    }
    function tracer(t) {
      cx.strokeStyle = t.c; cx.lineWidth = t.w * cv.width; cx.lineCap = 'round'; cx.lineJoin = 'round';
      cx.beginPath();
      t.p.forEach(function (q, i) { var x = q[0] * cv.width, y = q[1] * cv.height; if (i) cx.lineTo(x, y); else cx.moveTo(x, y); });
      if (t.p.length === 1) cx.lineTo(t.p[0][0] * cv.width + 0.1, t.p[0][1] * cv.height);
      cx.stroke();
    }
    function point(e) {
      var b = cv.getBoundingClientRect(), s = e.touches ? e.touches[0] : e;
      return [Math.round(F_borne((s.clientX - b.left) / b.width) * 1000) / 1000, Math.round(F_borne((s.clientY - b.top) / b.height) * 1000) / 1000];
    }
    function F_borne(v) { return Math.max(0, Math.min(1, v)); }
    function debut(e) { e.preventDefault(); courant = { c: couleur, w: epais, p: [point(e)] }; traits.push(courant); tracer(courant); }
    function bouge(e) { if (!courant) return; e.preventDefault(); var q = point(e), d = courant.p[courant.p.length - 1]; if (Math.abs(q[0] - d[0]) + Math.abs(q[1] - d[1]) < 0.004) return; courant.p.push(q); redessinerDernier(); }
    function redessinerDernier() { var n = courant.p.length; tracer({ c: courant.c, w: courant.w, p: courant.p.slice(Math.max(0, n - 2)) }); }
    function fin(e) { if (!courant) return; if (e) e.preventDefault(); envoyer({ t: 'trait', cle: ui.cle, trait: courant }); courant = null; }
    cv.addEventListener('touchstart', debut, { passive: false });
    cv.addEventListener('touchmove', bouge, { passive: false });
    cv.addEventListener('touchend', fin, { passive: false });
    cv.addEventListener('mousedown', debut);
    cv.addEventListener('mousemove', bouge);
    window.onmouseup = function () { fin(); };
    $('perso').querySelectorAll('.pastille-c').forEach(function (b) {
      b.onclick = function () { couleur = b.getAttribute('data-c'); $('perso').querySelectorAll('.pastille-c').forEach(function (x) { x.classList.toggle('active', x === b); }); };
    });
    $('perso').querySelectorAll('.outil').forEach(function (b) {
      b.onclick = function () {
        var o = b.getAttribute('data-o');
        if (o === 'gros') { epais = epais === 0.012 ? 0.03 : epais === 0.03 ? 0.006 : 0.012; b.textContent = epais === 0.03 ? '⬤' : epais === 0.006 ? '·' : '●'; }
        else if (o === 'annuler') { traits.pop(); redessiner(); envoyer({ t: 'annuler', cle: ui.cle }); }
        else if (o === 'effacer') { traits = []; redessiner(); envoyer({ t: 'effacer', cle: ui.cle }); }
      };
    });
    var premiere = $('perso').querySelector('.pastille-c'); if (premiere) premiere.classList.add('active');
    redessiner();
  }

  $('boutonMenu').onclick = function () {
    if (dernierEcran && dernierEcran.perso && !confirm('Quitter la partie et revenir au menu ?')) return;
    envoyer({ t: 'menu' });
  };

  function brancherBouton(el) {
    var b = el.getAttribute('data-b');
    function appui(e) { e.preventDefault(); el.className = el.className.replace(' actif', '') + ' actif'; envoyer({ t: 'bouton', b: b, appui: true }); vibrer(25); }
    function relache(e) { e.preventDefault(); el.className = el.className.replace(' actif', ''); envoyer({ t: 'bouton', b: b, appui: false }); }
    el.addEventListener('touchstart', appui, { passive: false });
    el.addEventListener('touchend', relache, { passive: false });
    el.addEventListener('touchcancel', relache, { passive: false });
    el.addEventListener('mousedown', appui);
    el.addEventListener('mouseup', relache);
  }

  // Croix directionnelle (multi-touch, on peut glisser d'une flèche à l'autre, diagonales possibles).
  var DIRS = { h: [0, -1], b: [0, 1], g: [-1, 0], d: [1, 0] };
  var pad = $('pad');
  var doigts = {};
  var derniereDir = '0,0';

  function flecheSous(x, y) {
    var r = pad.getBoundingClientRect();
    var cx = (x - r.left) / r.width - 0.5, cy = (y - r.top) / r.height - 0.5;
    if (Math.abs(cx) > 0.6 || Math.abs(cy) > 0.6) return null;
    if (Math.abs(cx) < 0.12 && Math.abs(cy) < 0.12) return null;
    var res = [];
    if (cy < -0.12) res.push('h'); else if (cy > 0.12) res.push('b');
    if (cx < -0.12) res.push('g'); else if (cx > 0.12) res.push('d');
    if (res.length === 2 && Math.abs(Math.abs(cx) - Math.abs(cy)) > 0.15) {
      res = [Math.abs(cx) > Math.abs(cy) ? res[1] : res[0]];
    }
    return res.join('');
  }
  function majDirection() {
    var x = 0, y = 0, actifs = {};
    for (var k in doigts) {
      var f = doigts[k];
      if (!f) continue;
      for (var i = 0; i < f.length; i++) { var d = DIRS[f.charAt(i)]; x += d[0]; y += d[1]; actifs[f.charAt(i)] = true; }
    }
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
    ['h', 'b', 'g', 'd'].forEach(function (id) { $(id).className = 'dir' + (actifs[id] ? ' actif' : ''); });
    var cle = x + ',' + y;
    if (cle !== derniereDir) { derniereDir = cle; envoyer({ t: 'dir', x: x, y: y }); }
  }
  function surPad(e) {
    e.preventDefault();
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (e.type === 'touchend' || e.type === 'touchcancel') delete doigts[t.identifier];
      else doigts[t.identifier] = flecheSous(t.clientX, t.clientY);
    }
    majDirection();
  }
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (ev) { pad.addEventListener(ev, surPad, { passive: false }); });
  var sourisBas = false;
  pad.addEventListener('mousedown', function (e) { sourisBas = true; doigts.souris = flecheSous(e.clientX, e.clientY); majDirection(); });
  window.addEventListener('mousemove', function (e) { if (sourisBas) { doigts.souris = flecheSous(e.clientX, e.clientY); majDirection(); } });
  window.addEventListener('mouseup', function () { if (sourisBas) { sourisBas = false; delete doigts.souris; majDirection(); } });
  function lacherTout() { doigts = {}; majDirection(); }

  // Renvoi régulier de la direction (au cas où un message se perdrait pendant une reconnexion).
  setInterval(function () {
    if (derniereDir !== '0,0') { var p = derniereDir.split(','); envoyer({ t: 'dir', x: +p[0], y: +p[1] }); }
  }, 500);

  function vibrer(ms) { if (navigator.vibrate) navigator.vibrate(ms); }
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  // ---------- Connexion ----------
  if (!salle) {
    var saisie = prompt('Code de la salle affiché sur la télé :');
    if (saisie) location.search = '?salle=' + encodeURIComponent(saisie.trim().toUpperCase());
    else message('Aucune salle. Scanne le QR code affiché sur la télé.');
    return;
  }

  var peer = null, conn = null, essais = 0, minuterieReco = null, refuse = false, dernierPing = null;

  function envoyer(m) { if (conn && conn.open) { try { conn.send(m); } catch (e) {} } }

  function connecter() {
    clearTimeout(minuterieReco);
    if (!peer || peer.destroyed) {
      peer = new Peer(window.PEER_OPTS || { debug: 1 });
      peer.on('open', ouvrirConnexion);
      peer.on('disconnected', function () { if (!peer.destroyed) peer.reconnect(); });
      peer.on('error', function (err) {
        console.error(err);
        if (err.type === 'peer-unavailable') {
          etat('Télé introuvable');
          message('La télé (salle ' + salle + ') ne répond pas. Vérifie que la page est ouverte sur la télé, puis réessaie.');
        } else if (err.type === 'browser-incompatible') {
          message('Ce navigateur ne gère pas WebRTC.', false);
        } else {
          etat('Erreur : ' + err.type);
          programmerReco();
        }
      });
    } else if (peer.open) {
      ouvrirConnexion();
    }
  }

  function ouvrirConnexion() {
    if (conn && conn.open) return;
    etat('Connexion à la télé…');
    conn = peer.connect('jeutele-mc-' + salle, {
      reliable: true,
      metadata: { idTel: idTel, nom: profil.nom, couleur: profil.couleur }
    });
    var c = conn;
    c.on('open', function () { essais = 0; etat('Connecté'); message(''); });
    c.on('data', function (m) {
      if (!m || c !== conn) return;
      if (m.t === 'bienvenue') {
        // La télé a une autre version : on recharge la page (une seule fois par version) pour prendre le nouveau code.
        if (m.version && m.version !== VERSION && lire('jeutele-recharge') !== String(m.version)) {
          ecrire('jeutele-recharge', String(m.version));
          location.reload();
          return;
        }
        moi = m;
        message('');
        if (m.couleurs) couleurs = m.couleurs;
        $('monNom').textContent = m.nom;
        document.documentElement.style.setProperty('--couleur', m.couleur);
        if (profil.nom && m.couleur !== profil.couleur) { profil.couleur = m.couleur; ecrire('jeutele-couleur', m.couleur); }
        vibrer(80);
        afficher();
      } else if (m.t === 'ui') {
        dernierUI = m.ui;
        if (dernierEcran && dernierEcran.ecran === 'jeu') afficher();
      } else if (m.t === 'ecran') {
        if (dernierEcran && dernierEcran.ecran === 'jeu' && m.ecran !== 'jeu') lacherTout();
        if (m.ecran !== 'jeu') { dernierUI = null; persoRendu = undefined; if (window.Volant) Volant.arreter(); $('boutonMenu').style.display = ''; }
        dernierEcran = m;
        afficher();
      } else if (m.t === 'plein') {
        refuse = true;
        // On ferme nous-mêmes : la fermeture côté télé n'arrive pas toujours, et un canal resté « ouvert » bloquerait le nouvel essai.
        try { c.close(); } catch (e) {}
        if (conn === c) conn = null;
        message('La partie est complète (' + m.max + ' joueurs max). On peut augmenter la limite dans les réglages. Nouvel essai dans quelques secondes…');
        // On réessaie : une place peut se libérer (téléphone parti, limite augmentée).
        clearTimeout(minuterieReco);
        minuterieReco = setTimeout(function () { refuse = false; essais = 0; connecter(); }, 5000);
      } else if (m.t === 'bandeau') {
        bandeauBac = { cle: m.cle, texte: m.texte, fin: Date.now() + (m.reste || 0) * 1000 };
        majBandeauBac();
        vibrer(200);
      } else if (m.t === 'vibre') {
        vibrer(m.ms || 30);
      } else if (m.t === 'pong') {
        dernierPing = performance.now() - m.ts;
        etat('Connecté · ' + Math.round(dernierPing) + ' ms');
      }
    });
    c.on('close', function () { if (c === conn) { etat('Déconnecté, reconnexion…'); programmerReco(); } });
    c.on('error', function () { if (c === conn) programmerReco(); });
  }

  function programmerReco() {
    clearTimeout(minuterieReco);
    if (refuse) return;
    essais++;
    if (essais > 8) { message('Connexion perdue avec la télé.'); return; }
    minuterieReco = setTimeout(connecter, Math.min(8000, 1000 * essais));
  }

  // Latence mesurée toutes les 2 s, et renvoyée à la télé pour l'afficher.
  setInterval(function () { envoyer({ t: 'ping', ts: performance.now(), dernier: dernierPing }); }, 2000);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !(conn && conn.open) && !refuse) { essais = 0; connecter(); }
  });

  afficher();
  connecter();
})();
