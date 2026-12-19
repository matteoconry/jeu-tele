/*
 * Téléphone du jeu « Mots Espions » : grille de mots, carte secrète du chef et formulaire d'indice.
 *
 * La télé envoie ui.indices = {
 *   partie, cle, role:'chef'|'devine'|'attente'|'fin', titre, texte, couleur,
 *   tuiles:[{m (mot), f (fond), e (encre), x (déjà révélée), s (proposée par moi), p (touchable), b (petit badge)}],
 *   indice:{mot, n}|null, peutPasser, erreur, chefs (texte du bouton d'envoi)
 * }
 * Messages envoyés : {t:'ix', a:'indice', cle, mot, n} · {t:'ix', a:'prop', cle, i} · {t:'ix', a:'valider', cle, i}
 *                    {t:'ix', a:'passer', cle} · {t:'ix', a:'rejouer'|'menu'}
 * Le mot en cours de saisie et le nombre choisi sont gardés tant que le chef n'a pas envoyé son indice.
 */
window.Indices = (function () {
  'use strict';
  var E = null;

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  // Majuscules sans accents, pour comparer un indice avec les mots de la grille.
  function normal(s) {
    return String(s).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').trim();
  }

  function arreter() { E = null; }

  function garder(zone, ui) {
    if (!E || E.zone !== zone || !zone.querySelector('.ix-racine') || E.u.partie !== ui.indices.partie) return false;
    maj(ui);
    return true;
  }

  function afficher(zone, ui, envoyer, vibrer) {
    E = { zone: zone, envoyer: envoyer, vibrer: vibrer, u: ui.indices, sigBas: null, n: 1 };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="ix-racine"><div class="ix-etat"></div><div class="ix-grille"></div><div class="ix-bas"></div></div>';
    zone.querySelector('.ix-grille').addEventListener('click', toucherTuile);
    zone.querySelector('.ix-bas').addEventListener('click', toucherBas);
    maj(ui);
  }

  function maj(ui) {
    var avant = E.u;
    E.u = ui.indices;
    var u = E.u;
    if (u.role !== 'attente' && (u.role !== avant.role || u.cle !== avant.cle)) E.vibrer(u.role === 'fin' ? [80, 60, 80] : [40, 50, 40]);
    E.zone.querySelector('.ix-racine').style.setProperty('--ix', u.couleur || '#ffd166');
    // Bandeau d'état
    var h = '<div class="ix-titre">' + echapper(u.titre || '') + '</div>';
    if (u.indice) h += '<div class="ix-indice">« ' + echapper(u.indice.mot) + ' » <b>' + echapper(String(u.indice.n)) + '</b></div>';
    if (u.texte) h += '<div class="ix-texte">' + echapper(u.texte) + '</div>';
    E.zone.querySelector('.ix-etat').innerHTML = h;
    // Grille 5 × 5
    E.zone.querySelector('.ix-grille').innerHTML = u.tuiles.map(function (t, i) {
      var l = t.m.length, taille = l <= 5 ? 14 : l <= 7 ? 12 : l <= 8 ? 11 : l <= 9 ? 10 : l <= 10 ? 9 : 8;
      return '<button class="ix-tuile' + (t.x ? ' x' : '') + (t.s ? ' s' : '') + (t.p ? ' p' : '') + '" data-i="' + i + '" style="background:' + t.f +
        ';color:' + t.e + ';font-size:' + taille + 'px">' + echapper(t.m) + (t.b ? '<i>' + echapper(t.b) + '</i>' : '') + '</button>';
    }).join('');
    // Mots trop longs : on réduit la police jusqu'à ce qu'ils tiennent sur une ligne.
    E.zone.querySelectorAll('.ix-tuile').forEach(function (b) {
      var t = parseFloat(b.style.fontSize);
      while (b.scrollWidth > b.clientWidth && t > 6.5) { t -= 0.5; b.style.fontSize = t + 'px'; }
    });
    // Bas : formulaire du chef, boutons des devineurs ou de fin. Le formulaire n'est refait que si le tour change.
    var sel = -1;
    u.tuiles.forEach(function (t, i) { if (t.s) sel = i; });
    var sig = u.role + '|' + u.cle + '|' + (u.role === 'devine' ? sel + '|' + u.peutPasser : '') + '|' + (u.erreur || '');
    if (sig !== E.sigBas) {
      var ancien = E.zone.querySelector('.ix-champ');
      var garde = ancien && E.sigBas && E.sigBas.split('|')[1] === String(u.cle) ? ancien.value : '';
      E.sigBas = sig;
      E.zone.querySelector('.ix-bas').innerHTML = bas(u, sel);
      var champ = E.zone.querySelector('.ix-champ');
      if (champ) {
        champ.value = garde;
        champ.addEventListener('input', verifier);
        champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); champ.blur(); } });
        verifier();
      }
    }
  }

  function bas(u, sel) {
    var h = '';
    if (u.role === 'chef') {
      h += '<div class="ix-form"><input class="ix-champ" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="Ton indice (un seul mot)">' +
        '<div class="ix-nombres">';
      ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '∞'].forEach(function (n) {
        h += '<button data-n="' + n + '"' + (String(E.n) === n ? ' class="choisi"' : '') + '>' + n + '</button>';
      });
      h += '</div><div class="ix-aide">Combien de mots sont liés à ton indice ? (0 ou ∞ = sans limite)</div>' +
        '<div class="ix-erreur">' + echapper(u.erreur || '') + '</div>' +
        '<button class="perso-bouton ix-envoyer" data-a="indice" disabled>📨 Envoyer l\'indice</button></div>';
    } else if (u.role === 'devine') {
      var m = sel >= 0 ? u.tuiles[sel].m : '';
      h += '<button class="perso-bouton ix-valider" data-a="valider"' + (sel < 0 ? ' disabled' : '') + '>' +
        (sel < 0 ? '👆 Touche un mot pour le proposer' : '✅ Valider « ' + echapper(m) + ' »') + '</button>';
      h += '<button class="perso-bouton ix-passer" data-a="passer"' + (u.peutPasser ? '' : ' disabled') + '>✋ On s\'arrête là</button>';
    } else if (u.role === 'fin') {
      h += '<button class="perso-bouton ix-valider" data-a="rejouer">🔁 Nouvelle manche</button>' +
        '<button class="perso-bouton ix-passer" data-a="menu">🏠 Retour au menu</button>';
    }
    return h;
  }

  // Indice valable : un seul mot, absent de la grille (ni dedans, ni contenant un mot visible).
  function probleme(v) {
    var n = normal(v);
    if (!n) return 'vide';
    if (/\s/.test(n)) return 'Un seul mot, sans espace !';
    if (!/[A-Z]/.test(n)) return 'Il faut des lettres.';
    for (var i = 0; i < E.u.tuiles.length; i++) {
      var t = E.u.tuiles[i];
      if (t.x) continue;
      var m = normal(t.m);
      if (n === m || (n.length >= 3 && m.indexOf(n) >= 0) || (m.length >= 3 && n.indexOf(m) >= 0)) return 'Interdit : « ' + t.m + ' » est dans la grille.';
    }
    return '';
  }
  function verifier() {
    var champ = E.zone.querySelector('.ix-champ'), ok = E.zone.querySelector('.ix-envoyer'), err = E.zone.querySelector('.ix-erreur');
    if (!champ) return;
    var p = probleme(champ.value);
    ok.disabled = !!p;
    if (p && p !== 'vide') err.textContent = p;
    else if (!p) err.textContent = '';
  }

  function toucherTuile(e) {
    var b = e.target.closest('.ix-tuile');
    if (!b || !E || E.u.role !== 'devine') return;
    var i = +b.getAttribute('data-i'), t = E.u.tuiles[i];
    if (!t || !t.p) return;
    E.vibrer(15);
    E.envoyer({ t: 'ix', a: 'prop', cle: E.u.cle, i: t.s ? -1 : i });
  }

  function toucherBas(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled || !E) return;
    var n = b.getAttribute('data-n');
    if (n !== null) {
      E.n = n; E.vibrer(10);
      E.zone.querySelectorAll('.ix-nombres button').forEach(function (x) { x.classList.toggle('choisi', x === b); });
      return;
    }
    var a = b.getAttribute('data-a');
    if (a === 'indice') {
      var champ = E.zone.querySelector('.ix-champ');
      if (probleme(champ.value)) return;
      champ.blur();
      E.envoyer({ t: 'ix', a: 'indice', cle: E.u.cle, mot: champ.value.trim().slice(0, 24), n: E.n });
      b.disabled = true; b.textContent = '✅ Envoyé'; E.vibrer(40);
    } else if (a === 'valider') {
      var sel = -1;
      E.u.tuiles.forEach(function (t, i) { if (t.s) sel = i; });
      if (sel < 0) return;
      E.envoyer({ t: 'ix', a: 'valider', cle: E.u.cle, i: sel });
      b.disabled = true; E.vibrer(40);
    } else if (a === 'passer') {
      E.envoyer({ t: 'ix', a: 'passer', cle: E.u.cle });
      b.disabled = true; E.vibrer(30);
    } else if (a === 'rejouer' || a === 'menu') {
      E.envoyer({ t: 'ix', a: a });
      E.vibrer(30);
      E.zone.querySelectorAll('.ix-bas button').forEach(function (x) { x.disabled = true; });
    }
  }

  return { afficher: afficher, garder: garder, arreter: arreter, normal: normal };
})();
