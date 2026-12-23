/*
 * Téléphone du « Concours de grimaces » (Le Réveillon Fou) : appareil photo frontal, aperçu, reprendre / valider.
 *
 * La télé envoie ui.photo = { titre, texte } (avec ui.cle).
 * Le téléphone répond {t:'photo', cle, img:'data:image/jpeg;base64,…'} : carré 256 px, JPEG ~15 à 25 ko.
 * La photo ne passe que par la connexion directe téléphone → télé ; elle n'est enregistrée nulle part.
 * Si l'appareil photo en direct est refusé ou absent, on ouvre l'appareil photo du téléphone (champ fichier).
 */
window.GrimaceTel = (function () {
  'use strict';
  var E = null, TAILLE = 256;

  function echapper(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function couper() {
    if (E && E.flux) { E.flux.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); E.flux = null; }
  }
  function arreter() { couper(); E = null; }
  function garder(zone, ui) { return !!(E && E.zone === zone && E.cle === ui.cle && zone.querySelector('.gr-racine')); }

  function afficher(zone, ui, envoyer, vibrer) {
    arreter();
    E = { zone: zone, cle: ui.cle, envoyer: envoyer, vibrer: vibrer, flux: null, image: null };
    zone.style.justifyContent = 'flex-start';
    zone.innerHTML = '<div class="gr-racine">' +
      '<div class="perso-titre">' + echapper(ui.titre || '📸 Ta plus moche grimace !') + '</div>' +
      '<div class="perso-texte gr-texte">' + echapper(ui.texte || '') + '</div>' +
      '<div class="gr-cadre"><video class="gr-video" playsinline autoplay muted></video><img class="gr-apercu" alt=""><div class="gr-bonnet"></div>' +
      '<div class="gr-attente">📷</div></div>' +
      '<div class="gr-boutons">' +
      '<button class="perso-bouton gr-prendre" disabled>📸 Prendre la photo</button>' +
      '<label class="perso-bouton gr-fichier">📷 Ouvrir l\'appareil photo<input type="file" accept="image/*" capture="user" hidden></label>' +
      '<button class="perso-bouton gr-reprendre">🔄 Reprendre</button>' +
      '<button class="perso-bouton gr-valider">✅ C\'est ma grimace !</button>' +
      '</div></div>';
    var r = zone.querySelector('.gr-racine'), video = r.querySelector('.gr-video'), apercu = r.querySelector('.gr-apercu');
    var bPrendre = r.querySelector('.gr-prendre'), bFichier = r.querySelector('.gr-fichier'), bReprendre = r.querySelector('.gr-reprendre'), bValider = r.querySelector('.gr-valider');
    var fichier = bFichier.querySelector('input');

    function etat(e) {
      r.setAttribute('data-etat', e);
      bPrendre.style.display = e === 'direct' ? '' : 'none';
      bFichier.style.display = e === 'fichier' ? '' : 'none';
      bReprendre.style.display = e === 'apercu' ? '' : 'none';
      bValider.style.display = e === 'apercu' ? '' : 'none';
      video.style.display = e === 'direct' ? '' : 'none';
      apercu.style.display = e === 'apercu' ? '' : 'none';
      r.querySelector('.gr-attente').style.display = e === 'direct' || e === 'apercu' ? 'none' : '';
    }
    // Recadre au centre en carré, miroir comme un selfie, et compresse.
    function vignette(source, w, h, miroir) {
      var cv = document.createElement('canvas'); cv.width = TAILLE; cv.height = TAILLE;
      var c = cv.getContext('2d'), cote = Math.min(w, h);
      c.save();
      if (miroir) { c.translate(TAILLE, 0); c.scale(-1, 1); }
      c.drawImage(source, (w - cote) / 2, (h - cote) / 2, cote, cote, 0, 0, TAILLE, TAILLE);
      c.restore();
      var q = 0.72, url = cv.toDataURL('image/jpeg', q);
      while (url.length > 45000 && q > 0.35) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
      return url;
    }
    function montrer(url) { E.image = url; apercu.src = url; couper(); etat('apercu'); }
    function direct() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { etat('fichier'); return; }
      etat('chargement');
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false }).then(function (flux) {
        if (!E || E.zone !== zone) { flux.getTracks().forEach(function (t) { t.stop(); }); return; }
        E.flux = flux; video.srcObject = flux;
        var pret = function () { bPrendre.disabled = false; };
        video.onloadedmetadata = function () { video.play().catch(function () {}); pret(); };
        etat('direct');
      }).catch(function () { etat('fichier'); });
    }
    bPrendre.addEventListener('click', function () {
      if (!video.videoWidth) return;
      vibrer(40);
      montrer(vignette(video, video.videoWidth, video.videoHeight, true));
    });
    fichier.addEventListener('change', function () {
      var f = fichier.files && fichier.files[0]; if (!f) return;
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () { try { montrer(vignette(img, img.naturalWidth, img.naturalHeight, false)); } finally { URL.revokeObjectURL(url); } };
      img.onerror = function () { URL.revokeObjectURL(url); };
      img.src = url;
    });
    bReprendre.addEventListener('click', function () { E.image = null; vibrer(15); direct(); });
    bValider.addEventListener('click', function () {
      if (!E.image) return;
      envoyer({ t: 'photo', cle: E.cle, img: E.image });
      vibrer(60);
      bValider.disabled = true; bReprendre.disabled = true; bValider.textContent = '✅ Envoyée !';
    });
    direct();
  }

  return { afficher: afficher, garder: garder, arreter: arreter };
})();
