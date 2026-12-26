/*
 * Téléphone de « Trois Manches » (jeux/manches/manches.js) : choix de l'équipe, réglages du meneur, cartes à écrire,
 * carte à faire deviner (orateur), écran « Devine ! » (son équipe), carte à surveiller avec bouton « Faute ! » (adversaires).
 *
 * La télé envoie ui.manches (voir uiPour dans jeux/manches/manches.js). Le téléphone répond {t:'tm', a, ...}.
 */
window.MANCHES_TEL = (function () {
  'use strict';
  var E = null, rafId = 0;

  var CSS = '' +
    '.tm-racine{width:100%;min-height:100%;display:flex;flex-direction:column;gap:12px;padding:6px 2px 18px;box-sizing:border-box;color:#fff;text-align:center}' +
    '.tm-titre{font-size:26px;font-weight:800}.tm-sous{font-size:16px;opacity:.85;line-height:1.35}' +
    '.tm-btn{border:0;border-radius:18px;padding:16px 12px;font:inherit;font-size:21px;font-weight:800;color:#1a0f1f;background:#ffd27a;box-shadow:0 5px 0 rgba(0,0,0,.35);width:100%}' +
    '.tm-btn:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.35)}.tm-btn:disabled{opacity:.4}' +
    '.tm-btn.petit{font-size:16px;padding:10px;background:#3a2a4a;color:#fff}' +
    '.tm-btn.vert{background:#80ed99}.tm-btn.rouge{background:#ff6b6b}.tm-btn.gris{background:#c9c2d6}' +
    '.tm-equipes{display:flex;flex-direction:column;gap:10px}' +
    '.tm-eq{border:3px solid var(--c);border-radius:18px;padding:12px;background:rgba(0,0,0,.35);color:#fff;font:inherit;text-align:left}' +
    '.tm-eq b{font-size:22px;color:var(--c)}.tm-eq small{display:block;font-size:14px;opacity:.8;margin-top:4px}' +
    '.tm-eq.moi{background:var(--c);color:#1a0f1f}.tm-eq.moi b{color:#1a0f1f}' +
    '.tm-reglages{background:rgba(255,255,255,.07);border-radius:18px;padding:10px;display:flex;flex-direction:column;gap:8px;text-align:left}' +
    '.tm-reglage .nom{font-size:14px;opacity:.8;margin:0 0 4px 4px}.tm-reglage .vals{display:flex;flex-wrap:wrap;gap:6px}' +
    '.tm-reglage button{flex:1;min-width:52px;border:0;border-radius:12px;padding:9px 6px;font:inherit;font-size:15px;font-weight:700;background:#3a2a4a;color:#fff}' +
    '.tm-reglage button.actif{background:#ffd27a;color:#1a0f1f}' +
    '.tm-temps{height:16px;border-radius:8px;background:rgba(255,255,255,.15);overflow:hidden}' +
    '.tm-temps i{display:block;height:100%;background:#ffd27a;border-radius:8px;width:100%}' +
    '.tm-temps.alerte i{background:#ff6b6b}' +
    '.tm-sec{font-size:22px;font-weight:800}' +
    '.tm-carte{background:#fff5e1;color:#2a1420;border-radius:24px;padding:20px 14px;box-shadow:0 8px 0 rgba(0,0,0,.35);min-height:30vh;display:flex;flex-direction:column;justify-content:center;gap:10px}' +
    '.tm-carte .fam{font-size:15px;font-weight:700;color:#8a4b2a}.tm-carte .mot{font-size:40px;font-weight:800;line-height:1.1;word-break:break-word}' +
    '.tm-carte .aide{font-size:16px;color:#6a4a55}' +
    '.tm-carte.petite{min-height:0;padding:12px}.tm-carte.petite .mot{font-size:28px}' +
    '.tm-trouve{min-height:24vh;font-size:34px}' +
    '.tm-grand{font-size:64px;line-height:1}.tm-gros{font-size:34px;font-weight:800}' +
    '.tm-saisie{display:flex;gap:8px}.tm-saisie input{flex:1;min-width:0;border:0;border-radius:14px;padding:14px;font:inherit;font-size:19px}' +
    '.tm-saisie button{width:auto;padding:0 18px}' +
    '.tm-mes{display:flex;flex-direction:column;gap:6px}.tm-mes div{display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.1);border-radius:12px;padding:8px 12px;text-align:left;font-size:18px}' +
    '.tm-mes span{flex:1}.tm-mes button{border:0;background:none;color:#ff8f8f;font-size:20px}' +
    '.tm-scores{display:flex;flex-direction:column;gap:8px}.tm-score{display:flex;justify-content:space-between;align-items:center;border:3px solid var(--c);border-radius:16px;padding:10px 14px;font-size:20px;font-weight:800}' +
    '.tm-score small{font-size:13px;opacity:.75;font-weight:600}' +
    '.tm-pause{background:rgba(0,0,0,.6);border-radius:16px;padding:12px;font-size:17px}';

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function pluriel(n, mot, mots) { return n + ' ' + (n > 1 ? (mots || mot + 's') : mot); }
  function bouton(a, txt, cls, extra) {
    return '<button class="tm-btn ' + (cls || '') + '" data-a="' + a + '"' + (extra || '') + '>' + txt + '</button>';
  }

  function garder(zone, ui) {
    if (!(E && E.zone === zone && zone.querySelector('.tm-racine'))) return false;
    maj(ui);
    return true;
  }
  function afficher(zone, ui, envoyer, vibrer) {
    if (!document.getElementById('tm-style')) {
      var st = document.createElement('style'); st.id = 'tm-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    E = { zone: zone, envoyer: envoyer, vibrer: vibrer, L: null, h: null, fin: 0, duree: 1, gele: false, carteBloquee: null, etapeVibree: null };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="tm-racine"><div class="tm-corps"></div><div class="tm-saisie-zone"></div><div class="tm-bas"></div></div>';
    zone.querySelector('.tm-racine').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-a'), m = { t: 'tm', a: a };
      if (b.hasAttribute('data-n')) m.n = +b.getAttribute('data-n');
      if (b.hasAttribute('data-k')) { m.k = b.getAttribute('data-k'); m.v = JSON.parse(b.getAttribute('data-v')); }
      if (b.hasAttribute('data-i')) m.i = +b.getAttribute('data-i');
      if (a === 'trouve' || a === 'passe' || a === 'faute') {
        m.c = E.L.carte && E.L.carte.id;
        // Un seul appui par carte : les boutons reviennent avec la carte suivante.
        E.carteBloquee = m.c;
        E.zone.querySelectorAll('[data-a="trouve"],[data-a="passe"],[data-a="faute"]').forEach(function (x) { x.disabled = true; });
        setTimeout(function () { if (E && E.carteBloquee === m.c) { E.carteBloquee = null; E.zone.querySelectorAll('[data-a="trouve"],[data-a="passe"],[data-a="faute"]').forEach(function (x) { x.disabled = false; }); } }, 1500);
      }
      if (a === 'rattrape') m.oui = b.getAttribute('data-oui') === '1';
      if (a === 'menu' && !confirm('Revenir au menu des jeux ?')) return;
      E.vibrer(a === 'trouve' ? 40 : 20);
      E.envoyer(m);
    });
    maj(ui);
    if (!rafId) boucle();
  }
  function arreter() { E = null; if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

  // Sablier local : la télé envoie le temps restant, le téléphone le fait défiler tout seul.
  function boucle() {
    rafId = requestAnimationFrame(boucle);
    if (!E || !document.body.contains(E.zone)) return;
    var barre = E.zone.querySelector('.tm-temps'), sec = E.zone.querySelector('.tm-sec');
    if (!barre) return;
    var r = E.gele ? E.fige : Math.max(0, (E.fin - Date.now()) / 1000);
    barre.firstChild.style.width = Math.max(0, Math.min(100, r / E.duree * 100)) + '%';
    barre.className = 'tm-temps' + (r <= 10 ? ' alerte' : '');
    if (sec) sec.textContent = Math.ceil(r) + ' s';
  }

  function poser(el, html) { if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); } }
  function couleurEq(L, e) { return (L.equipes[e] || {}).couleur || '#fff'; }

  function maj(ui) {
    var L = ui.manches, corps = E.zone.querySelector('.tm-corps'), bas = E.zone.querySelector('.tm-bas'), sz = E.zone.querySelector('.tm-saisie-zone');
    E.L = L;
    var bm = document.getElementById('boutonMenu');
    if (bm) bm.style.display = L.anim ? '' : 'none';
    if (L.reste !== undefined) { E.fin = Date.now() + L.reste * 1000; E.duree = L.duree || 1; E.gele = !!L.pause; E.fige = L.reste; }
    if (L.carte && E.carteBloquee && E.carteBloquee !== L.carte.id) E.carteBloquee = null;

    var h = '', b = '', saisie = false, moiEq = L.equipes[L.eq] || {};
    var cle = L.etape + (L.moiOrateur ? 'o' : '') + L.n;
    if (E.etapeVibree !== cle) {
      E.etapeVibree = cle;
      if (L.etape === 'attente' && L.moiOrateur) E.vibrer([120, 80, 120]);
      else if (L.etape === 'rattrapage') E.vibrer([250, 100, 250]);
    }

    switch (L.etape) {
      case 'lobby':
        h = '<div class="tm-titre">⏳ Trois Manches</div><div class="tm-sous">Choisis ton équipe. Ceux qui devinent n\'ont pas besoin de téléphone : seul celui qui fait deviner s\'en sert.</div><div class="tm-equipes">';
        L.equipes.forEach(function (q, e) {
          h += '<button class="tm-eq' + (e === L.eq ? ' moi' : '') + '" style="--c:' + q.couleur + '" data-a="equipe" data-n="' + e + '"><b>' + q.emoji + ' ' + echapper(q.nom) + (e === L.eq ? ' ✓' : '') + '</b><small>' +
            (q.membres.length ? echapper(q.membres.join(', ')) : 'Personne') + '</small></button>';
        });
        h += '</div>';
        if (L.anim) {
          var R = L.regles;
          h += '<div class="tm-reglages"><div class="tm-sous" style="text-align:center">⚙️ Tu es le meneur : règle la partie</div>' +
            reglage('Cartes', 'mode', L.choix.mode, R.mode, function (v) { return L.nomsMode[v]; });
          if (R.mode !== 'ecrire') h += reglage('Cartes dans le paquet', 'cartes', L.choix.cartes, R.cartes);
          if (R.mode !== 'pioche') h += reglage('Cartes écrites par joueur', 'parJoueur', L.choix.parJoueur, R.parJoueur);
          h += reglage('Secondes par tour', 'temps', L.choix.temps, R.temps) + reglage('Équipes', 'equipes', L.choix.equipes, R.equipes) + '</div>';
          b = bouton('lancer', '▶ Lancer la partie', 'vert', L.pret ? '' : ' disabled') +
            (L.pret ? '' : '<div class="tm-sous">Il faut au moins un téléphone dans chaque équipe.</div>') + bouton('melanger', '🔀 Mélanger les équipes', 'petit');
        } else h += '<div class="tm-sous">Le meneur règle la partie et la lance.</div>';
        break;

      case 'ecriture':
        var mes = L.ecrits || [], fini = mes.length >= L.parJoueur;
        h = '<div class="tm-titre">✍️ Tes cartes (' + mes.length + ' / ' + L.parJoueur + ')</div>' +
          '<div class="tm-sous">Écris en secret des noms connus de tous : une célébrité, un personnage, un objet, un film… Pas trop dur !</div>' +
          '<div class="tm-mes">' + mes.map(function (t, i) { return '<div><span>' + echapper(t) + '</span><button data-a="effacer" data-i="' + i + '">✕</button></div>'; }).join('') + '</div>';
        if (fini) h += '<div class="tm-gros">✅ C\'est fait !</div><div class="tm-sous">On attend les autres : ' + L.finis + ' / ' + L.nb + ' ont fini.</div>';
        else saisie = true;
        if (L.anim) b = bouton('forcer', '▶ Commencer sans attendre', 'petit');
        break;

      case 'intro':
        h = '<div class="tm-grand">' + L.mancheEmoji + '</div><div class="tm-titre">Manche ' + L.manche + ' : ' + echapper(L.mancheNom) + '</div><div class="tm-sous">' + echapper(L.regle) + '</div>';
        if (L.anim) b = bouton('suite', 'Continuer ▶', 'petit');
        break;

      case 'attente':
        if (L.moiOrateur) {
          h = '<div class="tm-titre">🎤 À toi de faire deviner !</div><div class="tm-sous">Manche ' + L.manche + ' · ' + L.mancheEmoji + ' ' + echapper(L.regle) + '<br>Les cartes s\'affichent sur ton téléphone. Montre-le à personne… sauf aux adversaires qui surveillent.</div>';
          b = bouton('go', '▶ C\'est parti !', 'vert tm-trouve');
        } else {
          var memeEq = L.orateurEq === L.eq;
          h = '<div class="tm-grand">' + (memeEq ? '🙌' : '👀') + '</div><div class="tm-titre">' + echapper(L.orateur || '?') + ' va faire deviner</div><div class="tm-sous">' +
            (memeEq ? 'C\'est ton équipe : prépare-toi à deviner !' : 'C\'est l\'équipe adverse : tu pourras surveiller la carte.') + '<br>' + L.mancheEmoji + ' ' + echapper(L.regle) + '</div>';
          if (L.anim) b = bouton('go', '▶ Lancer pour ' + echapper(L.orateur || '?'), 'petit') + bouton('sauter', '⏭ Passer son tour', 'petit');
        }
        break;

      case 'tour':
        var temps = '<div class="tm-temps"><i></i></div><div class="tm-sec"></div>';
        if (L.pause) h += '<div class="tm-pause">⏸ Pause : ' + echapper(L.orateur || 'l\'orateur') + ' a perdu la connexion.</div>';
        if (L.role === 'orateur' && L.carte) {
          h += temps + carteHTML(L.carte, '') + '<div class="tm-sous">✅ ' + pluriel(L.trouves, 'trouvée') + ' · 🃏 ' + L.pile + ' en jeu</div>';
          b = bouton('trouve', '✅ Trouvé !', 'vert tm-trouve') +
            (L.passer ? bouton('passe', '⏭ Passer', 'gris') : '<div class="tm-sous">Manche 1 : pas de joker, impossible de passer.</div>');
        } else if (L.role === 'adverse' && L.carte) {
          h += temps + '<div class="tm-sous">👀 Surveille ' + echapper(L.orateur || '?') + ' :</div>' + carteHTML(L.carte, ' petite') +
            '<div class="tm-sous">Il a dit le mot, un morceau du mot, ou a triché ? Appuie sur Faute : la carte retourne dans la pile.</div>';
          b = bouton('faute', '🚫 Faute !', 'rouge');
        } else {
          h += temps + '<div class="tm-grand">🗣️</div><div class="tm-gros">Devine !</div><div class="tm-sous">' + echapper(L.orateur || '?') + ' te fait deviner · ' + L.mancheEmoji + ' ' + echapper(L.regle) +
            '</div><div class="tm-gros" style="color:#80ed99">✅ ' + L.trouves + '</div>';
        }
        if (L.anim && L.pause) b += bouton('sauter', '⏭ Arrêter ce tour', 'petit');
        break;

      case 'rattrapage':
        if (L.moiOrateur && L.carte) {
          h = '<div class="tm-titre">⏰ Temps écoulé !</div><div class="tm-sous">Ton équipe a-t-elle trouvé cette carte juste à temps ?</div>' + carteHTML(L.carte, ' petite');
          b = '<div style="display:flex;gap:10px">' + bouton('rattrape', '✅ Oui', 'vert', ' data-oui="1"') + bouton('rattrape', '❌ Non', 'rouge', ' data-oui="0"') + '</div>';
        } else h = '<div class="tm-grand">⏰</div><div class="tm-titre">Temps écoulé !</div><div class="tm-sous">' + echapper(L.orateur || '?') + ' dit si la dernière carte a été trouvée à temps.</div>';
        break;

      case 'bilanTour':
        h = '<div class="tm-titre">Fin du tour</div><div class="tm-sous">' + echapper(L.orateur || '?') + ' a fait deviner ' + pluriel(L.trouves, 'carte') + '.</div>' +
          (L.mots && L.mots.length ? '<div class="tm-sous">' + L.mots.map(echapper).join(' · ') + '</div>' : '') + scores(L);
        if (L.anim) b = bouton('suite', 'Suite ▶', 'petit');
        break;

      case 'bilanManche':
        h = '<div class="tm-titre">Fin de la manche ' + L.manche + '</div>' + scores(L);
        if (L.anim) b = bouton('suite', L.manche >= 3 ? '🏆 Voir le résultat' : '▶ Manche suivante', 'vert');
        else h += '<div class="tm-sous">Le meneur lance la suite.</div>';
        break;

      case 'fin':
        var g = L.classement[0], egal = L.classement[1] && L.classement[1].pts === g.pts, gagne = !egal && g.e === L.eq;
        h = '<div class="tm-grand">' + (egal ? '🤝' : (gagne ? '🏆' : '👏')) + '</div><div class="tm-titre">' + (egal ? 'Égalité !' : (gagne ? 'Ton équipe gagne !' : 'Victoire des ' + echapper(L.equipes[g.e].nom))) + '</div>' +
          scores(L) + (L.meilleur ? '<div class="tm-sous">🏅 Meilleur orateur : ' + echapper(L.meilleur) + '</div>' : '') +
          '<div class="tm-sous">Tu as fait deviner ' + pluriel(L.moiFait || 0, 'carte') + '.</div>';
        if (L.anim) b = bouton('rejouer', '🔁 Rejouer', 'vert') + bouton('menu', '🏠 Menu des jeux', 'petit');
        break;
    }
    poser(corps, h);
    poser(bas, b);
    // Les boutons bloqués à la main après un appui reviennent dès que la carte change (poser ne redessine pas un HTML identique).
    var bloquee = !!(L.carte && E.carteBloquee === L.carte.id);
    E.zone.querySelectorAll('[data-a="trouve"],[data-a="passe"],[data-a="faute"]').forEach(function (x) { x.disabled = bloquee; });
    // Champ de saisie gardé tel quel d'un écran à l'autre (le clavier ne se ferme pas à chaque mise à jour).
    if (saisie && !sz.querySelector('input')) {
      sz.innerHTML = '<div class="tm-saisie"><input maxlength="40" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" placeholder="Ex. : Napoléon, une girafe…"><button class="tm-btn vert">Ajouter</button></div>';
      var champ = sz.querySelector('input'), ok = sz.querySelector('button');
      var valider = function () {
        var v = champ.value.trim();
        if (!v) return;
        E.envoyer({ t: 'tm', a: 'mot', texte: v.slice(0, 40) });
        E.vibrer(25);
        champ.value = '';
        champ.focus();
      };
      ok.addEventListener('click', valider);
      champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); valider(); } });
    } else if (!saisie && sz.innerHTML) sz.innerHTML = '';
  }

  function carteHTML(c, cls) {
    return '<div class="tm-carte' + cls + '"><div class="fam">' + echapper(c.fam) + '</div><div class="mot">' + echapper(c.txt) + '</div>' +
      (c.aide ? '<div class="aide">' + echapper(c.aide) + '</div>' : '') + '</div>';
  }
  function reglage(nom, k, vals, actuel, nomVal) {
    return '<div class="tm-reglage"><div class="nom">' + nom + '</div><div class="vals">' + vals.map(function (v) {
      return '<button class="' + (v === actuel ? 'actif' : '') + '" data-a="regle" data-k="' + k + '" data-v=\'' + JSON.stringify(v) + '\'>' + echapper(nomVal ? nomVal(v) : v) + '</button>';
    }).join('') + '</div></div>';
  }
  function scores(L) {
    var cl = L.classement || L.equipes.map(function (q, e) { return { e: e, pts: q.pts }; }).sort(function (a, b) { return b.pts - a.pts; });
    return '<div class="tm-scores">' + cl.map(function (c) {
      var q = L.equipes[c.e], p = L.scores && L.scores[c.e];
      return '<div class="tm-score" style="--c:' + q.couleur + ';border-color:' + q.couleur + '"><span>' + q.emoji + ' ' + echapper(q.nom) + (c.e === L.eq ? ' (toi)' : '') +
        (p ? '<br><small>' + p.join(' + ') + '</small>' : '') + '</span><span>' + c.pts + '</span></div>';
    }).join('') + '</div>';
  }

  return { garder: garder, afficher: afficher, arreter: arreter };
})();
