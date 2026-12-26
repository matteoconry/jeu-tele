/*
 * Téléphone du « Loto de Noël » (jeux/loto/loto.js) : choix du nombre de grilles, grilles cochées toutes seules,
 * et panneau de l'animateur (tirer, tirage automatique, continuer, nouvelle partie).
 *
 * La télé envoie ui.loto (voir uiPour dans jeux/loto/loto.js). Le téléphone répond {t:'lo', a, n|v}.
 */
window.LotoTel = (function () {
  'use strict';
  var E = null;

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function garder(zone, ui) {
    if (!(E && E.zone === zone && zone.querySelector('.lo-racine'))) return false;
    maj(ui);
    return true;
  }
  function afficher(zone, ui, envoyer, vibrer) {
    E = { zone: zone, envoyer: envoyer, vibrer: vibrer, sigGrilles: null, ui: null };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="lo-racine"><div class="lo-haut"></div><div class="lo-anim"></div><div class="lo-corps"></div><div class="lo-bas"></div></div>';
    zone.querySelector('.lo-racine').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-a');
      if (b.getAttribute('data-confirmer') && !confirm(b.getAttribute('data-confirmer'))) return;
      E.vibrer(20);
      E.envoyer({ t: 'lo', a: a, n: +b.getAttribute('data-n') || 0, v: b.getAttribute('data-v') });
    });
    maj(ui);
  }

  // Ne remplace le contenu que s'il a changé (un appui en cours n'est pas coupé, les animations ne repartent pas).
  function poser(el, html) { if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); } }
  function bouton(a, txt, cls, extra) {
    return '<button class="lo-btn ' + (cls || '') + '" data-a="' + a + '"' + (extra || '') + '>' + txt + '</button>';
  }

  function maj(ui) {
    var L = ui.loto, r = E.zone.querySelector('.lo-racine');
    E.ui = L;
    // Le bouton ⏸ Menu ne sert qu'à l'animateur (sinon n'importe qui arrêterait le loto pour tout le monde).
    var bm = document.getElementById('boutonMenu');
    if (bm) bm.style.display = L.animateur ? '' : 'none';
    var tire = {};
    (L.tires || []).forEach(function (n) { tire[n] = true; });

    // --- Haut : dernier numéro + phase ---
    var h = '';
    if (L.etape === 'accueil') {
      h = '<div class="lo-titre">🎄 Loto de Noël</div><div class="lo-sous">' + (L.grilles ? 'Tes grilles sont prêtes. On attend le tirage !' : 'Combien de grilles veux-tu ?') + '</div>';
    } else if (L.etape === 'fin') {
      h = '<div class="lo-titre">🎉 Partie terminée</div>' + (L.gagnants.length ? '<div class="lo-palmares">' + L.gagnants.map(function (g) {
        return '<div><b>' + echapper(g.phase.replace(' !', '')) + '</b> : ' + echapper(g.noms.join(', ')) + '</div>';
      }).join('') + '</div>' : '');
    } else {
      h = '<div class="lo-num">' + (L.tirage ? '<span class="lo-boule tourne">?</span>' : L.dernier ? '<span class="lo-boule">' + L.dernier + '</span>' : '<span class="lo-boule vide">–</span>') +
        '<div class="lo-info"><div class="lo-phase">On joue ' + echapper(L.phaseNom) + '</div><div class="lo-compte">' +
        (L.tirage ? 'Tirage en cours…' : L.nbTires ? L.nbTires + ' numéro' + (L.nbTires > 1 ? 's' : '') + ' tiré' + (L.nbTires > 1 ? 's' : '') : 'Pas encore de numéro') + '</div></div></div>';
    }
    if (L.gain) {
      h += '<div class="lo-gain' + (L.gain.moi ? ' moi' : '') + '">' + (L.gain.moi ? '🏆 ' + echapper(L.gain.titre) + '<br>C\'est toi !' : echapper(L.gain.titre) + '<br><small>' + echapper(L.gain.noms.join(', ')) + '</small>') + '</div>';
    }
    poser(r.querySelector('.lo-haut'), h);

    // --- Panneau de l'animateur ---
    var a = '';
    if (L.animateur) {
      a = '<div class="lo-panneau"><div class="lo-panneau-titre">🎙️ Tu es l\'animateur</div>';
      if (L.etape === 'accueil' || L.etape === 'fin') {
        if (L.etape === 'accueil') {
          a += '<div class="lo-ligne">' + bouton('mode', 'Quine, double, carton', L.mode === 'complet' ? 'choisi' : 'pale', ' data-v="complet"') +
            bouton('mode', 'Carton plein seul', L.mode === 'carton' ? 'choisi' : 'pale', ' data-v="carton"') + '</div>';
          a += bouton('commencer', '🎲 Lancer le tirage', 'gros', L.joueursPrets ? '' : ' disabled');
          a += '<div class="lo-petit">' + L.joueursPrets + ' joueur' + (L.joueursPrets > 1 ? 's ont choisi leurs' : ' a choisi ses') + ' grilles</div>';
        } else {
          a += bouton('nouvelle', '🔁 Nouvelle partie', 'gros');
          a += bouton('quitter', '🚪 Quitter le loto', 'pale', ' data-confirmer="Quitter le loto et revenir au menu ?"');
        }
      } else if (L.etape === 'gagne') {
        a += bouton('continuer', L.suivante ? '▶ Continuer : ' + echapper(L.suivante) : '▶ Terminer la partie', 'gros');
      } else {
        a += bouton('tirer', L.tirage ? '…' : '🎱 Tirer un numéro', 'gros', L.tirage || L.auto ? ' disabled' : '');
        a += '<div class="lo-ligne">' + [[0, 'À la main'], [8, 'Auto 8 s'], [12, 'Auto 12 s'], [20, 'Auto 20 s']].map(function (x) {
          return bouton('auto', x[1], L.auto === x[0] ? 'choisi' : 'pale', ' data-v="' + x[0] + '"');
        }).join('') + '</div>';
        a += '<div class="lo-ligne">' + bouton('voix', L.voix ? '🔊 Voix télé : oui' : '🔇 Voix télé : non', 'pale') +
          bouton('arreter', '⏹ Arrêter la partie', 'pale', ' data-confirmer="Arrêter cette partie ?"') + '</div>';
      }
      a += '</div>';
    } else if (L.animNom && (L.etape === 'accueil' || L.etape === 'fin')) {
      a = '<div class="lo-petit">' + echapper(L.animNom) + ' est l\'animateur' + (L.etape === 'accueil' ? ' et lance le tirage.' : '.') + '</div>';
    }
    poser(r.querySelector('.lo-anim'), a);

    // --- Grilles (ou choix du nombre) ---
    var corps = r.querySelector('.lo-corps');
    if (!L.grilles) {
      E.sigGrilles = null;
      var c = '<div class="lo-choix-titre">' + (L.etape === 'tirage' || L.etape === 'gagne' ? 'Le tirage a commencé : choisis vite tes grilles !' : 'Choisis ton nombre de grilles') + '</div><div class="lo-choix">';
      for (var n = 1; n <= (L.max || 6); n++) c += '<button class="lo-btn lo-nb" data-a="nb" data-n="' + n + '">' + n + '</button>';
      c += '</div><div class="lo-petit">Tu les gardes pour toute la partie. Tu pourras en changer entre deux parties.</div>';
      if (corps.getAttribute('data-choix') !== c) { corps.innerHTML = c; corps.setAttribute('data-choix', c); }
    } else {
      var sig = JSON.stringify(L.grilles);
      if (sig !== E.sigGrilles) {
        E.sigGrilles = sig;
        corps.removeAttribute('data-choix');
        corps.innerHTML = L.grilles.map(function (g, gi) {
          var t = '<div class="lo-grille" data-g="' + gi + '"><div class="lo-gtitre">Grille ' + (gi + 1) + '<span class="lo-etat"></span></div><div class="lo-cases">';
          for (var i = 0; i < 27; i++) t += g[i] ? '<div class="lo-case" data-n="' + g[i] + '">' + g[i] + '</div>' : '<div class="lo-case vide"></div>';
          return t + '</div></div>';
        }).join('');
      }
      // Cocher et dire où on en est.
      var lignesVoulues = { quine: 1, double: 2, carton: 3 }[L.phase] || 1;
      corps.querySelectorAll('.lo-case[data-n]').forEach(function (el) {
        var n = +el.getAttribute('data-n');
        el.classList.toggle('coche', !!tire[n]);
        el.classList.toggle('nouveau', n === L.dernier && !!tire[n]);
      });
      corps.querySelectorAll('.lo-grille').forEach(function (el) {
        var g = L.grilles[+el.getAttribute('data-g')], m = [0, 0, 0];
        for (var i = 0; i < 27; i++) if (g[i] && !tire[g[i]]) m[Math.floor(i / 9)]++;
        var tri = m.slice().sort(function (x, y) { return x - y; }), manque = 0;
        for (var k = 0; k < lignesVoulues; k++) manque += tri[k];
        var enJeu = L.etape === 'tirage' || L.etape === 'gagne';
        el.classList.toggle('chaud', enJeu && manque === 1);
        el.querySelector('.lo-etat').textContent = !enJeu || !L.nbTires ? '' : manque === 0 ? ' · 🏆 gagnante' : manque === 1 ? ' · 🔥 plus qu\'un numéro !' : ' · il en manque ' + manque;
      });
    }
    poser(r.querySelector('.lo-bas'), L.grilles && L.peutChanger ? bouton('changer', '🔄 Changer mes grilles', 'pale') : '');
  }

  return { afficher: afficher, garder: garder };
})();
