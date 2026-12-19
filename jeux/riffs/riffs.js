/*
 * Duel de Riffs — duel de guitare rythmique à 2 (ou seul contre le robot).
 * Les notes (des médiators de 4 couleurs) descendent sur la piste de chaque joueur ; on tape le pavé de la même couleur
 * sur son téléphone quand elles touchent la ligne. Notes longues : on garde le doigt appuyé.
 * La musique est générée ici (batterie, basse, guitares rythmiques) et la guitare solo n'est jouée que par les joueurs :
 * une note ratée, c'est un trou dans la musique. Joueur 1 joue la mélodie, joueur 2 l'harmonie (une tierce au-dessus).
 * Morceau : intro, couplet, refrain (phrases ★ qui chargent l'ampli ⚡), duel (l'un lance un riff, l'autre le rejoue),
 * couplet, refrain, solo final (points ×2), dernier accord.
 * Ampli ⚡ : déchaîné depuis le téléphone, il double ses points et piège l'autre (brouillard, miroir ou turbo).
 * Le téléphone envoie l'heure exacte de chaque appui (performance.now) : la télé corrige le décalage d'horloge et le
 * retard du réseau, puis se cale toute seule sur le jeu des joueurs (calage gardé sur la télé).
 * Hooks de test : window.RIFFS_IA = 1 (robot à la place du joueur 2) ou 2 (les deux), window.RIFFS_MORCEAU (id),
 * window.RIFFS_DIFF ('facile'|'normal'|'expert'), window.RIFFS_SAUT (s : démarre le morceau plus loin),
 * window.RIFFS_ETAT() pour lire l'état.
 */
(function (F) {
  'use strict';
  var W0 = 1600, H0 = 900;
  var NUIT = '#0b0820', CREME = '#fff6e8', OR = '#ffc857', CORAIL = '#ff4d6d', CYAN = '#25e0ff', LIME = '#9dff5a';
  var VOIES = ['#a259ff', '#25e0ff', '#ffd23d', '#ff3d8b'];
  var FEN = { parfait: 0.055, bien: 0.1, ok: 0.15 };
  var PTS = { parfait: 100, bien: 70, ok: 40 };
  var JUGE = { parfait: ['PARFAIT !', OR], bien: ['BIEN', CYAN], ok: ['OK', CREME], rate: ['RATÉ', CORAIL], fausse: ['FAUSSE NOTE', CORAIL], lache: ['LÂCHÉ !', CORAIL] };
  var DIFFS = {
    facile: { nom: 'Facile', ecart: 0.3, tenue: 0.45, doubles: 0, vis: 2.0, robot: 0.92 },
    normal: { nom: 'Normal', ecart: 0.18, tenue: 0.4, doubles: 0.12, vis: 1.6, robot: 0.9 },
    expert: { nom: 'Expert', ecart: 0.105, tenue: 0.35, doubles: 0.35, vis: 1.3, robot: 0.87 }
  };
  var ORDRE_DIFF = ['facile', 'normal', 'expert'];
  var MORCEAUX = [
    { id: 'neon', nom: 'Néon Boulevard', emoji: '🌆', style: 'synth', genre: 'Synthwave', bpm: 108, lead: 57, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], couleur: '#ff3d8b', ciel: ['#2a0b4a', '#ff3d8b'] },
    { id: 'volcan', nom: 'Riff du Volcan', emoji: '🌋', style: 'rock', genre: 'Hard rock', bpm: 132, lead: 64, prog: [[0, 'm'], [3, 'M'], [10, 'M'], [5, 'M']], couleur: '#ff7a1a', ciel: ['#3a0a06', '#ff7a1a'] },
    { id: 'tempete', nom: 'Tempête Électrique', emoji: '⚡', style: 'metal', genre: 'Métal', bpm: 160, lead: 62, prog: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M']], couleur: '#25e0ff', ciel: ['#061a3a', '#25e0ff'] }
  ];
  var STRUCTURE = [['intro', 2], ['couplet', 8], ['refrain', 8], ['duel', 8], ['couplet', 8], ['refrain', 8], ['solo', 8], ['fin', 2]];
  var NOM_SECTION = { intro: 'Intro', couplet: 'Couplet', refrain: 'Refrain ★', duel: 'Duel !', solo: 'Solo final ×2', fin: 'Dernier accord' };
  var ATTAQUES = {
    brouillard: { nom: '🌫 BROUILLARD', aide: '🌫 Brouillard : les notes sortent au dernier moment !' },
    miroir: { nom: '🔀 MIROIR', aide: '🔀 Miroir : les couleurs ont changé de place, suis les COULEURS !' },
    turbo: { nom: '⏩ TURBO', aide: '⏩ Turbo : les notes foncent !' }
  };
  var ROBOT = { nom: 'Robo-Riff', couleur: '#ff9f1c' };

  // Rythmes d'une mesure (16 doubles croches) : x = note, o = note longue, . = silence.
  var MOTIFS = {
    facile: {
      calme: ['x...x...x...x...', 'x.......x...x...', 'x...x...x.......', 'x.....x.....x...', 'x...x...o.......'],
      fort: ['x...x...x.x.x...', 'x.x.x...x...x...', 'x...x.x.x...x.x.', 'x.x.x.x.o.......']
    },
    normal: {
      calme: ['x.x.x...x.x.x...', 'x..x..x.x...x...', 'x...x.x.x.x.x...', 'x.x...x.x.o.....', 'x..x..x...x.x...'],
      fort: ['x.x.x.x.x.x.x.x.', 'x..x..x.x..x..x.', 'x.x.xx.xx.x.x.x.', 'x.x.x.x.o.......', 'x.xx.xx.x.x.x...']
    },
    expert: {
      calme: ['x.x.x.x.x.x.x.x.', 'x.xxx.x.x.xxx.x.', 'x..x..x.x.xxx.x.', 'x.x.x.x.o.......'],
      fort: ['xxx.xxx.xxx.x.x.', 'x.xxx.xxx.xxx.x.', 'xxxxx.x.xxxxx.x.', 'x.x.xxxxo.......', 'x.xxx.x.x.xxxxx.']
    }
  };
  // Batterie : [grosse caisse, caisse claire, charleston (x fermé, o ouvert)]
  var BATTERIE = {
    synth: {
      intro: ['................', '................', '..x...x...x...x.'],
      couplet: ['x.......x.......', '....x.......x...', '..x...x...x...x.'],
      refrain: ['x...x...x...x...', '....x.......x...', 'x.o.x.o.x.o.x.o.'],
      duel: ['x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
      solo: ['x...x...x...x...', '....x.......x...', 'xxoxxxoxxxoxxxox']
    },
    rock: {
      intro: ['................', '................', 'x.x.x.x.x.x.x.x.'],
      couplet: ['x......xx.x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
      refrain: ['x.x...x.x.x...x.', '....x.......x...', 'o.x.o.x.o.x.o.x.'],
      duel: ['x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
      solo: ['x.x.x.x.x.x.x.x.', '....x.......x...', 'o...o...o...o...']
    },
    metal: {
      intro: ['................', '................', 'x...x...x...x...'],
      couplet: ['x.x.x.x.x.x.x.x.', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
      refrain: ['xxxxxxxxxxxxxxxx', '....x.......x...', 'o...o...o...o...'],
      duel: ['x..x..x.x..x..x.', '....x.......x...', 'x.x.x.x.x.x.x.x.'],
      solo: ['xxxxxxxxxxxxxxxx', '....x.......x...', 'o.x.o.x.o.x.o.x.']
    }
  };

  // ---------- Génération du morceau (partition + accompagnement), reproductible ----------
  function construire(m, diffId) {
    var D = DIFFS[diffId], rnd = F.graine(7 + MORCEAUX.indexOf(m) * 977 + ORDRE_DIFF.indexOf(diffId) * 131);
    function pick(l) { return l[Math.floor(rnd() * l.length)]; }
    var noire = 60 / m.bpm, s16 = noire / 4, mesure = noire * 4;
    var mesures = [], sections = [];
    STRUCTURE.forEach(function (s) {
      var deb = mesures.length;
      sections.push({ type: s[0], m0: deb, n: s[1], debut: deb * mesure, fin: (deb + s[1]) * mesure });
      for (var k = 0; k < s[1]; k++) mesures.push({ sec: s[0], k: k, n: s[1], accord: m.prog[k % m.prog.length] });
    });
    function racine(acc) { return m.lead + (acc[0] > 6 ? acc[0] - 12 : acc[0]); }
    function tons(acc, harmo) { var ti = acc[1] === 'm' ? 3 : 4; return harmo ? [ti, 7, 12, 12 + ti] : [0, ti, 7, 12]; }

    // Un riff : suite de notes sur nb mesures, la voie suit une petite marche (grave à gauche, aigu à droite).
    function riff(nb, fort) {
      var pool = MOTIFS[diffId][fort ? 'fort' : 'calme'], ev = [], v = Math.floor(rnd() * 4);
      for (var b = 0; b < nb; b++) {
        var pat = pick(pool);
        for (var s = 0; s < 16; s++) {
          var ch = pat.charAt(s);
          if (ch === '.') continue;
          v += pick([-1, 1, -1, 1, 0, 2, -2, 1, -1]);
          if (v < 0) v = -v; if (v > 3) v = 6 - v; v = F.borne(v, 0, 3);
          ev.push({ slot: b * 16 + s, v: v, tenue: ch === 'o', dbl: fort && s % 8 === 0 && rnd() < D.doubles });
        }
      }
      return ev;
    }
    var notes = [], phrase = 0, phrases = [];
    function placer(r, m0, pour, opts) {
      opts = opts || {};
      var p = phrase++;
      phrases[p] = { et: !!opts.et, pour: pour };
      r.forEach(function (e) {
        var mes = mesures[m0 + Math.floor(e.slot / 16)], acc = mes.accord, t = (m0 * 16 + e.slot) * s16;
        var vv = [e.v];
        if (e.dbl) vv.push(e.v >= 2 ? e.v - 2 : e.v + 2);
        vv.forEach(function (v, k) {
          notes.push({ t: t, v: v, d: 0, pour: pour, p: p, et: !!opts.et, x2: !!opts.x2, tenue: e.tenue, dbl: k > 0, midi: racine(acc) + tons(acc)[v], midi2: racine(acc) + tons(acc, true)[v] });
        });
      });
    }
    sections.forEach(function (sec) {
      var a, b;
      if (sec.type === 'couplet') {
        a = riff(2, false); b = riff(2, false);
        placer(a, sec.m0, -1); placer(b, sec.m0 + 2, -1); placer(a, sec.m0 + 4, -1); placer(riff(2, false), sec.m0 + 6, -1);
      } else if (sec.type === 'refrain') {
        a = riff(2, true); b = riff(2, true);
        placer(a, sec.m0, -1); placer(b, sec.m0 + 2, -1, { et: true }); placer(a, sec.m0 + 4, -1); placer(b, sec.m0 + 6, -1, { et: true });
      } else if (sec.type === 'duel') {
        a = riff(2, diffId !== 'facile'); b = riff(2, diffId !== 'facile');
        placer(a, sec.m0, 0); placer(a, sec.m0 + 2, 1); placer(b, sec.m0 + 4, 1); placer(b, sec.m0 + 6, 0);
      } else if (sec.type === 'solo') {
        for (var k = 0; k < 4; k++) placer(riff(2, true), sec.m0 + k * 2, -1, { x2: true });
      } else if (sec.type === 'fin') {
        var dern = [{ slot: 0, v: 0, tenue: true, dbl: diffId !== 'facile' }];
        placer(dern, sec.m0, -1, { x2: true });
      }
    });
    notes.sort(function (x, y) { return x.t - y.t || x.v - y.v; });
    // Écart minimum entre deux notes (selon la difficulté) : on enlève ce qui serait trop rapide sur un téléphone.
    var gardees = [], der = -1;
    notes.forEach(function (n) {
      if (n.dbl) { if (gardees.length && gardees[gardees.length - 1].t === n.t) gardees.push(n); return; }
      if (der < 0 || n.t - der >= D.ecart - 1e-6) { gardees.push(n); der = n.t; }
    });
    notes = gardees;
    // Notes longues : celles marquées « o », et parfois la dernière note d'une phrase.
    var finPhrase = {};
    notes.forEach(function (n, i) { if (!n.dbl) finPhrase[n.p] = i; });
    var debutFin = sections[sections.length - 1].debut;
    notes.forEach(function (n, i) {
      if (n.dbl) { var pr = notes[i - 1]; n.d = pr ? pr.d : 0; return; }
      if (n.t >= debutFin - 1e-6) { n.d = mesure * 1.5; return; }
      var suiv = null;
      for (var k = i + 1; k < notes.length; k++) if (notes[k].t > n.t + 1e-6) { suiv = notes[k]; break; }
      var ecart = suiv ? suiv.t - n.t : mesure;
      var veut = n.tenue || (finPhrase[n.p] === i && rnd() < D.tenue);
      if (veut && ecart >= 4 * s16 - 1e-6) n.d = Math.min(ecart - 2 * s16, 8 * s16);
    });
    // Dernière note de chaque phrase ★ : la réussir sans rien rater charge l'ampli.
    Object.keys(finPhrase).forEach(function (p) {
      var i = finPhrase[p];
      if (phrases[p] && phrases[p].et) { notes[i].finEtoile = true; if (notes[i + 1] && notes[i + 1].dbl && notes[i + 1].t === notes[i].t) notes[i + 1].finEtoile = true; }
    });

    // Accompagnement
    var ev = [];
    mesures.forEach(function (mes, b) {
      var t0 = b * mesure, bat = BATTERIE[m.style][mes.sec], acc = mes.accord;
      var basse = racine(acc) - 24, tierce = acc[1] === 'm' ? 3 : 4;
      if (mes.sec === 'fin') {
        if (mes.k === 0) {
          ev.push({ t: t0, k: 'kick' }, { t: t0, k: 'crash' }, { t: t0, k: 'basse', midi: basse, d: mesure * 1.6 });
          ev.push({ t: t0, k: m.style === 'synth' ? 'pad' : 'acc', midis: m.style === 'synth' ? [basse + 12, basse + 12 + tierce, basse + 19, basse + 24] : [basse + 12, basse + 19, basse + 24], d: mesure * 1.7 });
          [12, 13, 14, 15].forEach(function (s) { ev.push({ t: t0 + s * s16 + mesure, k: 'snare', v: 0.5 + (s - 12) * 0.15 }); });
        } else ev.push({ t: t0 + mesure, k: 'kick' }, { t: t0 + mesure, k: 'crash' });
        return;
      }
      var remplissage = mes.sec !== 'intro' && mes.k === mes.n - 1;
      if (mes.k === 0 && mes.sec !== 'intro') ev.push({ t: t0, k: 'crash' });
      for (var s = 0; s < 16; s++) {
        var t = t0 + s * s16;
        if (bat[0].charAt(s) === 'x' && !(remplissage && s >= 12)) ev.push({ t: t, k: 'kick', v: s % 4 === 0 ? 1 : 0.8 });
        if (remplissage && s >= 12) { ev.push({ t: t, k: 'snare', v: 0.55 + (s - 12) * 0.12 }); if (s === 12) ev.push({ t: t, k: 'kick' }); }
        else if (bat[1].charAt(s) === 'x') ev.push({ t: t, k: 'snare', v: 1 });
        var h = bat[2].charAt(s);
        if (h !== '.') ev.push({ t: t, k: 'hat', ouvert: h === 'o', v: s % 4 === 0 ? 1 : 0.7 });
        if (mes.sec === 'intro' && mes.k === mes.n - 1 && s % 4 === 0) ev.push({ t: t, k: 'baguette', v: s === 0 ? 1 : 0.8 });
        if (mes.sec === 'intro') continue;
        // Basse
        var croche = s % 2 === 0, dc = m.style === 'metal' && (mes.sec === 'refrain' || mes.sec === 'solo');
        if (mes.sec === 'duel' ? s % 4 === 0 : (croche || dc)) {
          var oct = m.style === 'synth' && s % 4 === 2 ? 12 : 0;
          ev.push({ t: t, k: 'basse', midi: basse + oct, d: (mes.sec === 'duel' ? 3.6 : dc ? 0.9 : 1.7) * s16 });
        }
        // Guitare rythmique / nappe
        if (m.style === 'synth') {
          if (s === 0) ev.push({ t: t, k: 'pad', midis: [basse + 24, basse + 24 + tierce, basse + 31], d: mesure, doux: mes.sec === 'duel' });
          if (mes.sec !== 'couplet' && mes.sec !== 'duel' && s % 2 === 0) ev.push({ t: t, k: 'arp', midi: basse + 36 + [0, tierce, 7, 12, 7, tierce, 0, 7][(s / 2) % 8], d: s16 * 1.2 });
        } else if (mes.sec !== 'duel') {
          var pc = [basse + 12, basse + 19, basse + 24];
          if (mes.sec === 'couplet' || (m.style === 'metal' && mes.sec === 'solo')) { if (croche) ev.push({ t: t, k: 'acc', midis: pc, d: s16 * 1.1, muet: true }); }
          else if (s === 0 || s === 8) ev.push({ t: t, k: 'acc', midis: pc, d: 8 * s16 * 0.95 });
        } else if (m.style === 'metal' && bat[0].charAt(s) === 'x') ev.push({ t: t, k: 'acc', midis: [basse + 12, basse + 19], d: s16 * 1.1, muet: true });
      }
    });
    ev.sort(function (x, y) { return x.t - y.t; });
    return { m: m, D: D, diff: diffId, noire: noire, s16: s16, mesure: mesure, sections: sections, mesures: mesures, notes: notes, phrases: phrases, evenements: ev, duree: mesures.length * mesure };
  }

  // ---------- Moteur audio (synthé maison) ----------
  var A = null;
  function courbe(k) {
    var n = 1024, c = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }
  function moteur() {
    if (!F.sonActif()) return null;
    try {
      if (!A) {
        var ctx = new (window.AudioContext || window.webkitAudioContext)();
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
        comp.connect(ctx.destination);
        var maitre = ctx.createGain(); maitre.gain.value = 0.9; maitre.connect(comp);
        var bus = function (vol, dest) { var g = ctx.createGain(); g.gain.value = vol; g.connect(dest || maitre); return g; };
        var chaineDisto = function (k, coupe, vol, pan) {
          var entree = ctx.createGain(), sh = ctx.createWaveShaper(), f = ctx.createBiquadFilter(), sortie = bus(vol);
          sh.curve = courbe(k); f.type = 'lowpass'; f.frequency.value = coupe;
          entree.connect(sh); sh.connect(f);
          if (pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; f.connect(p); p.connect(sortie); } else f.connect(sortie);
          return entree;
        };
        var n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        A = {
          ctx: ctx, maitre: maitre, bruit: buf,
          bat: bus(0.55), basse: bus(0.42),
          accOuvert: chaineDisto(30, 2600, 0.13), accMuet: chaineDisto(30, 850, 0.2),
          pad: (function () { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(bus(0.12)); return f; })(),
          arp: bus(0.07),
          lead: [chaineDisto(4, 3400, 0.24, -0.45), chaineDisto(4, 3800, 0.22, 0.45)],
          rate: [bus(0.35), bus(0.35)]
        };
      }
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return A;
    } catch (e) { return null; }
  }
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function env(g, w, vol, att, dur, rel) {
    g.gain.setValueAtTime(0.0001, w);
    g.gain.exponentialRampToValueAtTime(vol, w + att);
    if (dur !== null) { g.gain.setValueAtTime(vol, w + Math.max(att, dur)); g.gain.exponentialRampToValueAtTime(0.0001, w + Math.max(att, dur) + rel); }
  }
  function bruit(w, dur, vol, type, freq, dest, glisse) {
    var a = A, s = a.ctx.createBufferSource(), f = a.ctx.createBiquadFilter(), g = a.ctx.createGain();
    s.buffer = a.bruit; f.type = type; f.frequency.setValueAtTime(freq, w);
    if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, w + dur);
    g.gain.setValueAtTime(vol, w); g.gain.exponentialRampToValueAtTime(0.0001, w + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(w, Math.random() * 1.5); s.stop(w + dur + 0.02);
  }
  function osc(w, type, freq, dest, vol, att, dur, rel, detune, glisse) {
    var o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, w);
    if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, w + (dur || 0.1));
    if (detune) o.detune.value = detune;
    env(g, w, vol, att, dur, rel);
    o.connect(g); g.connect(dest); o.start(w); o.stop(w + (dur || 0) + rel + 0.05);
  }
  function jouer(e, w, style) {
    var a = A, v = e.v || 1;
    switch (e.k) {
      case 'kick':
        osc(w, 'sine', 160, a.bat, 0.95 * v, 0.003, 0.08, 0.25, 0, 42);
        bruit(w, 0.02, 0.25 * v, 'highpass', 2500, a.bat); break;
      case 'snare':
        bruit(w, 0.2, 0.55 * v, 'highpass', 1300, a.bat);
        osc(w, 'triangle', 200, a.bat, 0.35 * v, 0.002, 0.05, 0.08, 0, 150); break;
      case 'hat': bruit(w, e.ouvert ? 0.26 : 0.045, (e.ouvert ? 0.2 : 0.16) * v, 'highpass', 7500, a.bat); break;
      case 'crash': bruit(w, 1.5, 0.32, 'highpass', 3800, a.bat, 6000); break;
      case 'baguette': osc(w, 'square', 1900, a.bat, 0.12 * v, 0.001, 0.015, 0.03); bruit(w, 0.03, 0.2 * v, 'bandpass', 3000, a.bat); break;
      case 'basse':
        osc(w, style === 'synth' ? 'sawtooth' : 'square', hz(e.midi), a.basse, 0.5, 0.005, e.d * 0.8, 0.06);
        osc(w, 'sine', hz(e.midi), a.basse, 0.5, 0.005, e.d * 0.8, 0.06); break;
      case 'acc':
        e.midis.forEach(function (mi, k) { osc(w, 'sawtooth', hz(mi), e.muet ? a.accMuet : a.accOuvert, 0.3, 0.004, e.d, e.muet ? 0.05 : 0.25, k * 4 - 4); }); break;
      case 'pad':
        e.midis.forEach(function (mi) { [-9, 9].forEach(function (dt) { osc(w, 'sawtooth', hz(mi), a.pad, e.doux ? 0.12 : 0.2, 0.12, e.d * 0.9, 0.3, dt); }); }); break;
      case 'arp': osc(w, 'square', hz(e.midi), a.arp, 0.3, 0.003, e.d, 0.08); break;
    }
  }
  // Guitare solo d'un joueur. dur = null : note tenue, à arrêter avec .stop().
  function lead(i, midi, dur) {
    var a = moteur(); if (!a) return { stop: function () {} };
    var w = a.ctx.currentTime, dest = a.lead[i], f = hz(midi);
    var o1 = a.ctx.createOscillator(), o2 = a.ctx.createOscillator(), g = a.ctx.createGain();
    o1.type = i === 0 ? 'sawtooth' : 'square'; o2.type = i === 0 ? 'square' : 'sawtooth';
    o1.frequency.value = f; o2.frequency.value = f * (i === 0 ? 1.004 : 2.002);
    var vol = 0.5;
    g.gain.setValueAtTime(0.0001, w); g.gain.exponentialRampToValueAtTime(vol, w + 0.006); g.gain.exponentialRampToValueAtTime(vol * 0.6, w + 0.18);
    var vib = null;
    if (dur === null) {
      vib = a.ctx.createOscillator(); var vg = a.ctx.createGain(); vib.frequency.value = 5.6; vg.gain.setValueAtTime(0, w); vg.gain.linearRampToValueAtTime(22, w + 0.45);
      vib.connect(vg); vg.connect(o1.detune); vg.connect(o2.detune); vib.start(w);
    } else {
      g.gain.setValueAtTime(vol * 0.6, w + Math.max(0.19, dur)); g.gain.exponentialRampToValueAtTime(0.0001, w + Math.max(0.19, dur) + 0.12);
    }
    o1.connect(g); o2.connect(g); g.connect(dest); o1.start(w); o2.start(w);
    var fin = dur === null ? null : w + Math.max(0.19, dur) + 0.2;
    if (fin) { o1.stop(fin); o2.stop(fin); }
    return {
      stop: function () {
        if (fin) return;
        var t = a.ctx.currentTime; fin = t + 0.12;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0002, g.gain.value), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o1.stop(fin); o2.stop(fin); if (vib) vib.stop(fin);
      }
    };
  }
  var SON = {
    rate: function (i) {
      var a = moteur(); if (!a) return; var w = a.ctx.currentTime;
      bruit(w, 0.09, 0.5, 'bandpass', 420, a.rate[i]); osc(w, 'sawtooth', 92, a.rate[i], 0.25, 0.003, 0.07, 0.08, 0, 70);
    },
    serie: function (n) { var a = moteur(); if (!a) return; var w = a.ctx.currentTime; for (var k = 0; k < n + 1; k++) osc(w + k * 0.06, 'square', 660 * Math.pow(2, k * 4 / 12), a.arp, 0.5, 0.003, 0.07, 0.06); },
    brisee: function () { var a = moteur(); if (!a) return; osc(a.ctx.currentTime, 'sawtooth', 300, a.arp, 0.6, 0.003, 0.35, 0.1, 0, 90); },
    charge: function () { var a = moteur(); if (!a) return; var w = a.ctx.currentTime; [0, 4, 7, 12, 16].forEach(function (n, k) { osc(w + k * 0.05, 'triangle', 880 * Math.pow(2, n / 12), a.arp, 0.8, 0.003, 0.09, 0.1); }); },
    eclair: function () {
      var a = moteur(); if (!a) return; var w = a.ctx.currentTime;
      bruit(w, 0.9, 0.7, 'bandpass', 600, a.bat, 5000);
      [0, 7, 12].forEach(function (n) { osc(w, 'sawtooth', 110 * Math.pow(2, n / 12), a.accOuvert, 0.5, 0.004, 0.6, 0.3); });
    },
    foule: function (vol) { var a = moteur(); if (!a) return; bruit(a.ctx.currentTime, 2.4, vol || 0.25, 'bandpass', 900, a.bat, 1400); },
    tambour: function (p) { var a = moteur(); if (!a) return; bruit(a.ctx.currentTime, 0.05, 0.25 + p * 0.3, 'highpass', 1500, a.bat); }
  };

  // ---------- Sprites des médiators (pré-dessinés : la télé n'a qu'à les poser) ----------
  var SPR = null;
  function formeMediator(c, r) {
    c.beginPath(); c.moveTo(0, r * 1.05);
    c.bezierCurveTo(-r * 0.55, r * 0.75, -r * 1.08, -r * 0.1, -r * 0.95, -r * 0.55);
    c.bezierCurveTo(-r * 0.82, -r * 1.0, r * 0.82, -r * 1.0, r * 0.95, -r * 0.55);
    c.bezierCurveTo(r * 1.08, -r * 0.1, r * 0.55, r * 0.75, 0, r * 1.05);
    c.closePath();
  }
  function preparerSprites() {
    SPR = { note: [], etoile: [], vide: [], appui: [], gris: null };
    function toile(fn) { var cv = document.createElement('canvas'); cv.width = 120; cv.height = 84; var c = cv.getContext('2d'); c.translate(60, 42); c.scale(1, 0.62); fn(c); return cv; }
    VOIES.forEach(function (col, v) {
      SPR.note[v] = toile(function (c) {
        c.fillStyle = 'rgba(0,0,0,.45)'; c.save(); c.translate(0, 8); formeMediator(c, 44); c.fill(); c.restore();
        var g = c.createLinearGradient(0, -44, 0, 44); g.addColorStop(0, F.eclaircir(col, 0.45)); g.addColorStop(0.5, col); g.addColorStop(1, F.assombrir(col, 0.35));
        c.fillStyle = g; formeMediator(c, 40); c.fill();
        c.lineWidth = 5; c.strokeStyle = '#fff'; formeMediator(c, 40); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-12, -18, 14, 8, -0.4, 0, 7); c.fill();
        c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(0, 6, 9, 0, 7); c.fill();
      });
      SPR.etoile[v] = toile(function (c) {
        c.fillStyle = 'rgba(255,200,87,.35)'; formeMediator(c, 47); c.fill();
        var g = c.createLinearGradient(0, -44, 0, 44); g.addColorStop(0, '#fff7cf'); g.addColorStop(0.45, col); g.addColorStop(1, F.assombrir(col, 0.3));
        c.fillStyle = g; formeMediator(c, 40); c.fill();
        c.lineWidth = 6; c.strokeStyle = OR; formeMediator(c, 40); c.stroke();
        F.etoile(c, 0, -2, 16, 0);
      });
      SPR.vide[v] = toile(function (c) {
        c.fillStyle = 'rgba(10,6,30,.75)'; formeMediator(c, 42); c.fill();
        c.lineWidth = 6; c.strokeStyle = col; formeMediator(c, 40); c.stroke();
        c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; formeMediator(c, 30); c.stroke();
      });
      SPR.appui[v] = toile(function (c) {
        c.fillStyle = F.eclaircir(col, 0.25); formeMediator(c, 44); c.fill();
        c.lineWidth = 6; c.strokeStyle = '#fff'; formeMediator(c, 42); c.stroke();
      });
    });
    SPR.gris = toile(function (c) { c.fillStyle = 'rgba(120,120,140,.55)'; formeMediator(c, 40); c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.3)'; formeMediator(c, 40); c.stroke(); });
  }

  function creer(api) {
    F.viderAnims(); F.musique(null);
    F.sonActif = function () { return api.params().son !== false; };
    var L = F.creerLien(api);
    var S = {
      etat: 'choix', tEtat: 0, diff: window.RIFFS_DIFF && DIFFS[window.RIFFS_DIFF] ? window.RIFFS_DIFF : 'normal', morceau: null, chart: null,
      joueurs: [], particules: new F.Particules(), flottants: [], public: 0, publicAff: 0, secousse: 0, flash: 0, flashCouleur: '#fff',
      t0perf: 0, t0ac: 0, pause: null, iEv: 0, iSection: -1, banniere: null, partie: 0, tFin: null, premier: 0
    };
    var calageTele = 0.06;
    try { var cs = parseFloat(localStorage.getItem('jeutele-riffs-calage')); if (isFinite(cs)) calageTele = F.borne(cs, -0.05, 0.3); } catch (e) {}

    L.stats = function (P) {
      var i = L.joueurs.indexOf(P), j = S.joueurs[i];
      if (!j || S.etat === 'choix') return { texte: '🎸 Duel de Riffs' };
      return { texte: '🎸 ' + Math.round(j.score) + ' pts  ·  ×' + mult(j) + (j.serie >= 5 ? '  ·  🔥' + j.serie : '') };
    };
    L.initialiser({ victoires: 0 });
    if (L.joueurs.length < 2) L.joueurs.push({ num: -1, nom: ROBOT.nom, couleur: ROBOT.couleur, victoires: 0, robot: true });
    L.joueurs = L.joueurs.slice(0, 2);
    function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    function ecart(a, b) { var x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
    if (L.joueurs[1].robot || ecart(L.joueurs[0].couleur, L.joueurs[1].couleur) < 60) {
      L.joueurs[1].couleur = ['#ff9f1c', '#3ec1a6', '#4cc9f0', '#b07bff', '#ff4d6d'].sort(function (a, b) { return ecart(b, L.joueurs[0].couleur) - ecart(a, L.joueurs[0].couleur); })[0];
    }
    if (window.RIFFS_IA) { L.joueurs[1].robot = true; if (window.RIFFS_IA === 2) L.joueurs[0].robot = true; }

    function vibre(j, ms) { if (j.P.robot) return; var jj = L.jDe(j.P); if (jj) api.envoyer(jj, { t: 'vibre', ms: ms }); }
    function flottant(x, y, txt, col, gros) { S.flottants.push({ x: x, y: y, txt: txt, col: col, t0: F.t, gros: gros }); }
    function changerEtat(e) { S.etat = e; S.tEtat = 0; }
    function tousConnectes() { return L.joueurs.every(function (P) { return P.robot || L.connecte(P); }); }
    function maintenant() { return ((S.pause || performance.now()) - S.t0perf) / 1000; }
    function mult(j) { return 1 + Math.min(3, Math.floor(j.serie / 10)); }

    // ---------- Choix du morceau ----------
    function demanderChoix() {
      changerEtat('choix');
      L.annulerTout('x');
      L.joueurs.forEach(function (P) {
        if (P.robot) return;
        var boutons = MORCEAUX.map(function (m) { return { id: m.id, label: m.emoji + ' ' + m.nom, couleur: m.couleur, encre: '#000' }; });
        boutons.push({ id: 'diff', label: '🎚 Difficulté : ' + DIFFS[S.diff].nom + '  (changer)', couleur: '#c9c3e6', encre: '#000' });
        boutons.push({ id: 'menu', label: '🏠 Retour au menu', couleur: '#6c6a80' });
        L.demander(P, { emoji: '🎸', titre: 'Choisis le morceau', texte: 'Le même pour vous deux. Difficulté : ' + DIFFS[S.diff].nom + '.', boutons: boutons, fond: 'linear-gradient(180deg,#2a0b4a,#0b0820)' }, 'x', 3600)
          .then(function (r) { choisi(r); });
      });
    }
    function choisi(r) {
      if (L.arrete || r === 'x' || S.etat !== 'choix') return;
      if (r === 'menu') { api.quitter(); return; }
      if (r === 'diff') { S.diff = ORDRE_DIFF[(ORDRE_DIFF.indexOf(S.diff) + 1) % 3]; F.son.pop(); demanderChoix(); return; }
      var m = null; MORCEAUX.forEach(function (x) { if (x.id === r) m = x; });
      if (!m) { demanderChoix(); return; }
      L.annulerTout('x');
      lancerMorceau(m);
    }

    // ---------- Lancement d'un morceau ----------
    function nouveauJoueur(P, i) {
      var notes = S.chart.notes.filter(function (n) { return n.pour < 0 || n.pour === i; }).map(function (n) {
        return { t: n.t, v: n.v, d: n.d, p: n.p, et: n.et, x2: n.x2, finEtoile: !!n.finEtoile, midi: i === 0 ? n.midi : n.midi2, juge: null };
      });
      return {
        P: P, i: i, cx: i === 0 ? 420 : 1180, notes: notes, prochain: 0, iVis: 0, score: 0, aff: 0, serie: 0, meilleure: 0,
        stats: { parfait: 0, bien: 0, ok: 0, rate: 0, fausses: 0, eclairs: 0, total: notes.length },
        jauge: 0, dechaine: 0, attaque: null, derniereAttaque: null, presse: [false, false, false, false], tPresse: [-9, -9, -9, -9],
        tenue: [null, null, null, null], flammes: [-9, -9, -9, -9], erreur: [-9, -9, -9, -9], retour: null, etoileRatee: {},
        calage: P.robot ? 0 : (P.calage !== undefined ? P.calage : calageTele), envoye: null, tEnvoi: 0, scoreEnvoye: -1, ia: {}
      };
    }
    function lancerMorceau(m) {
      S.partie++;
      S.morceau = m; S.chart = construire(m, S.diff);
      S.joueurs = L.joueurs.map(nouveauJoueur);
      S.iEv = 0; S.iSection = -1; S.public = 0; S.publicAff = 0; S.pause = null; S.banniere = null; S.flottants = []; S.tFin = null;
      var delai = 1.5, a = moteur();
      S.t0perf = performance.now() + delai * 1000;
      if (a) S.t0ac = a.ctx.currentTime + delai - (a.ctx.outputLatency || 0);
      var saut = +window.RIFFS_SAUT || 0;
      if (saut > 0) {
        S.t0perf -= saut * 1000; S.t0ac -= saut;
        while (S.iEv < S.chart.evenements.length && S.chart.evenements[S.iEv].t < saut) S.iEv++;
        S.joueurs.forEach(function (j) { j.notes.forEach(function (n) { if (n.t < saut) { n.juge = 'saute'; j.stats.total--; } }); });
      }
      fondCache = null;
      changerEtat('jeu');
      majTelephones(true);
    }

    // ---------- Horloge des téléphones ----------
    // d = heure télé − heure téléphone à la réception. Le plus petit d récent = le message le plus rapide :
    // il donne le décalage entre les deux horloges (plus le retard minimum du réseau, absorbé par le calage).
    function horloge(P, ts) {
      var now = performance.now();
      ts = +ts;
      if (!isFinite(ts)) return now;
      var h = P.horloge || (P.horloge = []);
      h.push({ d: now - ts, a: now });
      while (h.length && (h[0].a < now - 15000 || h.length > 60)) h.shift();
      var min = Infinity;
      for (var k = 0; k < h.length; k++) if (h[k].d < min) min = h[k].d;
      var r = ts + min;
      if (r < now - 600) { P.horloge = [{ d: now - ts, a: now }]; r = now; } // téléphone rechargé : on repart de zéro
      return r > now ? now : r;
    }

    // ---------- Jeu ----------
    function phraseDuel(t) {
      var sec = S.chart.sections[S.iSection];
      if (!sec || sec.type !== 'duel' || t < sec.debut) return null;
      var ph = Math.floor((t - sec.debut) / (2 * S.chart.mesure));
      if (ph > 3) return null;
      return { ph: ph, joue: [0, 1, 1, 0][ph], reponse: ph === 1 || ph === 3 };
    }
    function ecoute(j, t) { var d = phraseDuel(t); return !!(d && d.joue !== j.i); }

    function appui(j, v, ts, robot) {
      j.presse[v] = true; j.tPresse[v] = F.t;
      if (S.etat !== 'jeu' || S.pause || ts < -0.5) return;
      var notes = j.notes, best = null, bd = 9;
      for (var k = j.prochain; k < notes.length; k++) {
        var n = notes[k];
        if (n.t > ts + FEN.ok) break;
        if (n.juge || n.v !== v) continue;
        var d = Math.abs(n.t - ts);
        if (d <= FEN.ok && d < bd) { bd = d; best = n; }
      }
      if (!best) {
        if (robot || ecoute(j, ts) || F.t - j.flammes[v] < 0.12) return;
        fausseNote(j, v); return;
      }
      var err = ts - best.t;
      if (!robot) j.calage = F.borne(j.calage + err * 0.08, -0.05, 0.3);
      toucher(j, best, bd <= FEN.parfait ? 'parfait' : bd <= FEN.bien ? 'bien' : 'ok');
    }
    function relache(j, v, ts) {
      j.presse[v] = false;
      var n = j.tenue[v];
      if (!n) return;
      if (ts < n.t + n.d - 0.15) {
        j.tenue[v] = null; n.lache = true; if (n.voix) n.voix.stop();
        retour(j, 'lache');
      } else finirTenue(j, v, true);
    }
    function finirTenue(j, v, complete) {
      var n = j.tenue[v]; j.tenue[v] = null;
      if (!n) return;
      if (n.voix) n.voix.stop();
      if (complete) {
        var b = 50 * mult(j) * (j.dechaine > 0 ? 2 : 1) * (n.x2 ? 2 : 1);
        j.score += b; n.fini = true;
        flottant(xVoie(j, v, 0), YS - 120, '+' + b, VOIES[v], false);
      }
    }
    function toucher(j, n, note) {
      n.juge = note; j.stats[note]++;
      j.serie++; j.meilleure = Math.max(j.meilleure, j.serie);
      var pts = PTS[note] * mult(j) * (n.x2 ? 2 : 1) * (j.dechaine > 0 ? 2 : 1);
      j.score += pts;
      if (n.d > 0) { j.tenue[n.v] = n; n.voix = lead(j.i, n.midi, null); }
      else n.voix = lead(j.i, n.midi, Math.max(0.16, S.chart.s16 * 1.8));
      j.flammes[n.v] = F.t;
      retour(j, note);
      var x = xVoie(j, n.v, 0);
      S.particules.gerbe(x, YS - 10, note === 'parfait' ? 14 : 8, { couleurs: [VOIES[n.v], '#fff', F.eclaircir(VOIES[n.v], 0.4)], vmin: 120, vmax: 420, haut: 260, g: 900, vie: 0.6, tmin: 3, tmax: 7 });
      S.public = F.borne(S.public + (j.i === 0 ? -1 : 1) * (note === 'parfait' ? 0.018 : 0.012), -1, 1);
      if (j.serie % 10 === 0 && j.serie <= 30) {
        flottant(j.cx, YS - 260, j.serie === 30 ? '×4 EN FEU ! 🔥' : '×' + mult(j) + ' !', j.serie === 30 ? OR : CYAN, true);
        SON.serie(mult(j)); vibre(j, 40);
      } else if (j.serie >= 50 && j.serie % 25 === 0) { flottant(j.cx, YS - 260, j.serie + ' D\'AFFILÉE !', OR, true); SON.serie(4); }
      if (n.finEtoile && !j.etoileRatee[n.p]) gagnerJauge(j, n.p);
    }
    function gagnerJauge(j, p) {
      j.etoileRatee[p] = true; // une seule recharge par phrase (même avec une double note)
      j.jauge = Math.min(1, j.jauge + 0.5);
      flottant(j.cx, 380, '⚡ AMPLI +50 %', OR, true);
      SON.charge(); vibre(j, [40, 30, 40]);
      for (var k = 0; k < 16; k++) S.particules.ajouter(jaugeX(j) + F.alea(-14, 14), F.alea(330, 600), { vx: F.alea(-40, 40), vy: F.alea(-200, -60), g: -50, vie: 0.7, taille: F.alea(3, 7), couleur: OR });
      majTelephones();
    }
    function rater(j, n) {
      n.juge = 'rate'; j.stats.rate++;
      if (n.et) j.etoileRatee[n.p] = true;
      if (j.serie >= 10) { SON.brisee(); flottant(j.cx, YS - 260, 'SÉRIE BRISÉE', CORAIL, false); vibre(j, 120); }
      j.serie = 0;
      SON.rate(j.i);
      retour(j, 'rate');
      j.erreur[n.v] = F.t;
      S.public = F.borne(S.public - (j.i === 0 ? -1 : 1) * 0.012, -1, 1);
    }
    function fausseNote(j, v) {
      j.stats.fausses++;
      if (j.serie >= 10) SON.brisee();
      j.serie = 0;
      SON.rate(j.i);
      retour(j, 'fausse');
      j.erreur[v] = F.t;
    }
    function retour(j, cle) { j.retour = { txt: JUGE[cle][0], col: JUGE[cle][1], t0: F.t }; }

    function dechainer(j) {
      if (S.etat !== 'jeu' || S.pause || j.jauge < 0.5 || j.dechaine > 0) return;
      var plein = j.jauge >= 1, Q = S.joueurs[1 - j.i];
      j.dechaine = plein ? 12 : 7; j.jauge = 0; j.stats.eclairs++;
      var choix = Object.keys(ATTAQUES).filter(function (k) { return k !== Q.derniereAttaque; });
      var type = F.choisir(choix);
      Q.attaque = { type: type, reste: plein ? 9 : 6, t0: F.t }; Q.derniereAttaque = type;
      SON.eclair(); S.flash = 0.35; S.flashCouleur = OR; S.secousse = 0.35;
      S.banniere = { titre: '⚡ ' + j.P.nom + ' DÉCHAÎNE L\'AMPLI !', sous: Q.P.nom + ' : ' + ATTAQUES[type].nom, col: OR, t0: F.t, duree: 2.4 };
      vibre(j, [60, 30, 60]); vibre(Q, [200, 60, 200]);
      majTelephones();
    }

    function penserRobot(j, t, dt) {
      var notes = j.notes, D = S.chart.D;
      for (var k = j.prochain; k < notes.length; k++) {
        var n = notes[k];
        if (n.t > t + 0.2) break;
        if (n.juge) continue;
        if (!n.ia) { var g = (Math.random() + Math.random() + Math.random() - 1.5) * 0.08; n.ia = { ok: Math.random() < D.robot * (j.attaque ? 0.85 : 1), err: g }; }
        if (n.ia.ok && !n.ia.fait && t >= n.t + n.ia.err) { n.ia.fait = true; appui(j, n.v, t, true); j.presse[n.v] = false; }
      }
      if (j.jauge >= 0.5 && j.dechaine <= 0) {
        if (j.ia.attente === undefined) j.ia.attente = F.alea(1, 4);
        j.ia.attente -= dt;
        if (j.ia.attente <= 0) { j.ia.attente = undefined; dechainer(j); }
      }
    }

    function majJoueur(j, t, dt) {
      var notes = j.notes, k = j.prochain;
      while (k < notes.length && notes[k].t < t - FEN.ok) { if (!notes[k].juge) rater(j, notes[k]); k++; }
      j.prochain = k;
      while (j.iVis < notes.length && notes[j.iVis].t + notes[j.iVis].d < t - 0.5) j.iVis++;
      for (var v = 0; v < 4; v++) {
        var n = j.tenue[v];
        if (!n) continue;
        if (t >= n.t + n.d) { finirTenue(j, v, true); continue; }
        j.score += 30 * mult(j) * (n.x2 ? 2 : 1) * (j.dechaine > 0 ? 2 : 1) * dt / S.chart.noire;
        if (Math.random() < 0.5) S.particules.ajouter(xVoie(j, v, 0) + F.alea(-10, 10), YS - 6, { vx: F.alea(-50, 50), vy: F.alea(-260, -120), g: 300, vie: 0.4, taille: F.alea(2, 5), couleur: F.choisir([VOIES[v], '#fff']) });
      }
      if (j.P.robot) penserRobot(j, t, dt);
      if (j.dechaine > 0) { j.dechaine -= dt; if (j.dechaine <= 0) { j.dechaine = 0; majTelephones(); } }
      if (j.attaque) { j.attaque.reste -= dt; if (j.attaque.reste <= 0) { j.attaque = null; majTelephones(); } }
    }

    function planifier() {
      if (S.etat !== 'jeu' || S.pause || !S.chart) return;
      var a = moteur(); if (!a) return;
      var now = maintenant(), ev = S.chart.evenements;
      // L'horloge audio et l'horloge de l'écran dérivent un peu : on recale doucement.
      var cible = a.ctx.currentTime - now - (a.ctx.outputLatency || 0);
      S.t0ac += Math.abs(cible - S.t0ac) > 0.12 ? cible - S.t0ac : (cible - S.t0ac) * 0.03;
      while (S.iEv < ev.length && ev[S.iEv].t < now + 0.3) {
        var e = ev[S.iEv++];
        if (e.t < now - 0.03) continue;
        jouer(e, Math.max(a.ctx.currentTime, S.t0ac + e.t), S.morceau.style);
      }
    }
    var minuterie = setInterval(planifier, 40);

    function pauser() {
      S.pause = performance.now();
      S.joueurs.forEach(function (j) { for (var v = 0; v < 4; v++) { var n = j.tenue[v]; if (n && n.voix) n.voix.stop(); } });
    }
    function reprendre() {
      var duree = performance.now() - S.pause;
      S.pause = null; S.t0perf += duree;
      S.joueurs.forEach(function (j) { for (var v = 0; v < 4; v++) if (j.tenue[v]) { j.tenue[v].lache = true; j.tenue[v] = null; } });
      var a = moteur(); if (a) S.t0ac = a.ctx.currentTime - maintenant() - (a.ctx.outputLatency || 0);
    }

    function majJeu(dt) {
      if (!tousConnectes()) { if (!S.pause) pauser(); return; }
      if (S.pause) reprendre();
      var t = maintenant(), ch = S.chart;
      planifier();
      // Changement de section
      var iS = -1;
      for (var k = 0; k < ch.sections.length; k++) if (t >= ch.sections[k].debut) iS = k;
      if (iS !== S.iSection) {
        S.iSection = iS;
        var sec = ch.sections[iS];
        if (sec && sec.type !== 'intro') {
          var b = {
            couplet: iS === 1 ? ['C\'EST PARTI !', 'Tape les notes quand elles touchent la ligne'] : ['COUPLET', 'On souffle un peu…'],
            refrain: ['REFRAIN ★', 'Réussis les phrases ★ pour charger ton ampli ⚡'],
            duel: ['DUEL !', L.joueurs[0].nom + ' lance un riff, ' + L.joueurs[1].nom + ' le rejoue !'],
            solo: ['SOLO FINAL', 'Tous les points comptent double !'],
            fin: ['DERNIER ACCORD', 'Tiens-le jusqu\'au bout !']
          }[sec.type];
          S.banniere = { titre: b[0], sous: b[1], col: sec.type === 'duel' ? CORAIL : sec.type === 'solo' ? OR : CREME, t0: F.t, duree: 2.2 };
          if (sec.type === 'solo' || sec.type === 'duel') { SON.foule(0.3); S.secousse = 0.2; }
        }
        majTelephones();
      }
      var d = phraseDuel(t);
      var cleDuel = d ? d.ph : -1;
      if (cleDuel !== S.dernierDuel) { S.dernierDuel = cleDuel; majTelephones(); }
      S.joueurs.forEach(function (j) { majJoueur(j, t, dt); });
      S.public *= Math.pow(0.97, dt);
      majTelephones();
      if (t > ch.duree + 0.3) finMorceau();
    }
    function finMorceau() {
      changerEtat('fin');
      S.joueurs.forEach(function (j) { for (var v = 0; v < 4; v++) finirTenue(j, v, false); j.attaque = null; j.dechaine = 0; });
      SON.foule(0.45);
      // Garde le calage moyen des joueurs pour la prochaine fois.
      var hum = S.joueurs.filter(function (j) { return !j.P.robot; });
      hum.forEach(function (j) { j.P.calage = j.calage; });
      if (hum.length) {
        calageTele = hum.reduce(function (s, j) { return s + j.calage; }, 0) / hum.length;
        try { localStorage.setItem('jeutele-riffs-calage', String(Math.round(calageTele * 1000) / 1000)); } catch (e) {}
      }
      var a = S.joueurs[0], b = S.joueurs[1];
      var g = Math.round(a.score) === Math.round(b.score) ? null : (a.score > b.score ? a : b);
      S.resultat = { g: g };
      if (g) g.P.victoires++;
      majTelephones(true);
    }
    function precision(j) { var tot = Math.max(1, j.stats.total); return Math.round(100 * (j.stats.parfait + j.stats.bien + j.stats.ok) / tot); }
    function etoiles(j) { var p = precision(j); return p >= 95 ? 5 : p >= 85 ? 4 : p >= 70 ? 3 : p >= 50 ? 2 : 1; }

    function majEtat(dt) {
      S.tEtat += dt;
      if (S.etat === 'choix') {
        if (L.joueurs.every(function (P) { return P.robot; }) && S.tEtat > 1.5) {
          var m = MORCEAUX[0]; MORCEAUX.forEach(function (x) { if (x.id === window.RIFFS_MORCEAU) m = x; });
          lancerMorceau(m);
        }
      } else if (S.etat === 'jeu') majJeu(dt);
      else if (S.etat === 'fin') {
        if (S.tEtat > 2.6) { changerEtat('resultats'); if (S.resultat.g) F.son.gain(); else F.son.perte(); majTelephones(true); }
      } else if (S.etat === 'resultats') {
        var p = Math.min(1, S.tEtat / 1.6);
        if (p < 1 && Math.floor(p * 16) !== S.dernierRoule) { S.dernierRoule = Math.floor(p * 16); SON.tambour(p); }
      }
    }

    // ---------- Téléphones ----------
    function majTelephones(force) {
      if (S.etat === 'choix') return;
      if (S.etat === 'resultats') {
        if (!force) return;
        L.joueurs.forEach(function (P, i) {
          if (P.robot) return;
          var j = S.joueurs[i], Q = S.joueurs[1 - i], g = S.resultat.g;
          L.demander(P, {
            emoji: g === j ? '🏆' : g ? '🎸' : '🤝', titre: g === j ? 'Tu as mis le feu !' : g ? Q.P.nom + ' gagne le duel…' : 'Égalité parfaite !',
            texte: Math.round(j.score) + ' pts contre ' + Math.round(Q.score) + '  ·  Précision ' + precision(j) + ' %  ·  Victoires ' + P.victoires + ' – ' + Q.P.victoires,
            fond: 'linear-gradient(180deg,#2a0b4a,#0b0820)',
            boutons: [{ id: 'encore', label: '🔁 Revanche (même morceau)', couleur: '#3ec1a6' }, { id: 'autre', label: '🎵 Autre morceau', couleur: '#ffc857', encre: '#000' }, { id: 'menu', label: '🏠 Retour au menu', couleur: '#adb5bd' }]
          }, 'attendre', 3600).then(choixFin);
        });
        return;
      }
      var t = S.etat === 'jeu' ? maintenant() : 0;
      S.joueurs.forEach(function (j) {
        if (j.P.robot) return;
        var etat = S.etat !== 'jeu' ? '' : j.attaque ? j.attaque.type : j.dechaine > 0 ? 'dechaine' : '';
        var ec = S.etat === 'jeu' && ecoute(j, t);
        var d = phraseDuel(t);
        var aide = S.etat === 'fin' ? '🎸 Fin du morceau !' : j.attaque ? ATTAQUES[j.attaque.type].aide : j.dechaine > 0 ? '🔥 Ampli déchaîné : points ×2 !'
          : ec ? '🎧 Écoute le riff… tu le rejoues juste après !' : d && d.reponse ? '🔁 À toi : rejoue le riff !' : d ? '🎸 À toi : lance le riff !'
          : t < S.chart.sections[1].debut ? 'Tape le pavé de la même couleur quand la note touche la ligne !' : '';
        var pret = S.etat === 'jeu' && j.jauge >= 0.5 && j.dechaine <= 0;
        var cle = etat + '|' + aide + '|' + j.jauge + '|' + pret + '|' + ec;
        if (!force && cle === j.envoye && (Math.round(j.score) === j.scoreEnvoye || F.t - j.tEnvoi < 0.6)) return;
        j.envoye = cle; j.scoreEnvoye = Math.round(j.score); j.tEnvoi = F.t;
        L.ui(j.P, { frettes: { couleurs: VOIES, couleur: j.P.couleur, jauge: j.jauge, pret: pret, etat: etat, ecoute: ec, aide: aide }, fond: 'linear-gradient(180deg,#1d0b3a,#0b0820)' });
      });
    }
    function choixFin(r) {
      if (L.arrete || r === 'x' || r === 'attendre') return;
      L.annulerTout('x');
      if (r === 'menu') { api.quitter(); return; }
      if (r === 'autre') { demanderChoix(); return; }
      lancerMorceau(S.morceau);
    }

    // ---------- Piste en perspective ----------
    var YS = 770, K = 2.2, YT = 178, YH = (YT * (1 + K) - YS) / K, LW = 118, DBAS = -0.07;
    function ech(D) { return 1 / (1 + K * D); }
    function yD(D) { return YH + (YS - YH) * ech(D); }
    function posVoie(j, v) { return j.attaque && j.attaque.type === 'miroir' ? 3 - v : v; }
    function xPos(j, pos, D) { return j.cx + (pos - 1.5) * LW * ech(D); }
    function xVoie(j, v, D) { return xPos(j, posVoie(j, v), D); }
    function vis(j) { return S.chart.D.vis / (j.attaque && j.attaque.type === 'turbo' ? 1.75 : 1); }
    function jaugeX(j) { return j.i === 0 ? j.cx - 330 : j.cx + 330; }

    function dessinerPiste(c, j, t) {
      var VIS = vis(j), cx = j.cx, s1 = ech(1), sb = ech(DBAS), yt = yD(1), yb = yD(DBAS);
      var col = j.P.couleur, dech = j.dechaine > 0;
      // Fond de piste
      c.beginPath(); c.moveTo(cx - 2 * LW * s1, yt); c.lineTo(cx + 2 * LW * s1, yt); c.lineTo(cx + 2 * LW * sb, yb); c.lineTo(cx - 2 * LW * sb, yb); c.closePath();
      var g = c.createLinearGradient(0, yt, 0, yb); g.addColorStop(0, 'rgba(14,8,36,.25)'); g.addColorStop(0.5, 'rgba(14,8,36,.8)'); g.addColorStop(1, 'rgba(8,4,22,.95)');
      c.fillStyle = g; c.fill();
      // Couloirs teintés
      for (var p = 0; p < 4; p++) {
        var v = j.attaque && j.attaque.type === 'miroir' ? 3 - p : p, recent = Math.max(0, 1 - (F.t - j.flammes[v]) / 0.3);
        c.fillStyle = VOIES[v]; c.globalAlpha = 0.05 + (j.presse[v] ? 0.1 : 0) + recent * 0.18;
        c.beginPath(); c.moveTo(xPos(j, p - 0.5, 1), yt); c.lineTo(xPos(j, p + 0.5, 1), yt); c.lineTo(xPos(j, p + 0.5, DBAS), yb); c.lineTo(xPos(j, p - 0.5, DBAS), yb); c.closePath(); c.fill();
      }
      c.globalAlpha = 1;
      // Lignes de temps (une par temps, plus forte à chaque mesure)
      var n0 = Math.ceil((t + DBAS * VIS) / S.chart.noire), n1 = Math.floor((t + VIS) / S.chart.noire);
      for (var b = Math.max(0, n0); b <= n1; b++) {
        var D = (b * S.chart.noire - t) / VIS, y = yD(D), fort = b % 4 === 0;
        c.strokeStyle = fort ? 'rgba(255,255,255,.32)' : 'rgba(255,255,255,.1)'; c.lineWidth = (fort ? 4 : 2) * ech(D);
        c.beginPath(); c.moveTo(xPos(j, -0.5, D), y); c.lineTo(xPos(j, 3.5, D), y); c.stroke();
      }
      // Séparations
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2;
      for (var s = 1; s < 4; s++) { c.beginPath(); c.moveTo(xPos(j, s - 0.5, 1), yt); c.lineTo(xPos(j, s - 0.5, DBAS), yb); c.stroke(); }
      // Bords lumineux
      var bord = dech ? OR : col;
      [[14, 0.15], [6, 0.45], [2.5, 1]].forEach(function (q) {
        c.strokeStyle = q[1] === 1 ? '#fff' : bord; c.globalAlpha = q[1] * (q[1] === 1 ? 0.7 : 1); c.lineWidth = q[0];
        c.beginPath(); c.moveTo(cx - 2 * LW * s1, yt); c.lineTo(cx - 2 * LW * sb, yb); c.stroke();
        c.beginPath(); c.moveTo(cx + 2 * LW * s1, yt); c.lineTo(cx + 2 * LW * sb, yb); c.stroke();
      });
      c.globalAlpha = 1;
      if (dech && Math.random() < 0.7) {
        var cote = Math.random() < 0.5 ? -1 : 1, Dp = F.alea(0, 0.9);
        S.particules.ajouter(cx + cote * 2 * LW * ech(Dp), yD(Dp), { vx: F.alea(-20, 20), vy: F.alea(-140, -60), g: -80, vie: 0.5, taille: F.alea(4, 9), couleur: F.choisir([OR, '#ff7a1a', '#fff3b0']) });
      }
      // Ligne de frappe
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(xPos(j, -0.5, 0), YS); c.lineTo(xPos(j, 3.5, 0), YS); c.stroke();
      // Récepteurs
      for (var v2 = 0; v2 < 4; v2++) {
        var x = xVoie(j, v2, 0), presse = j.presse[v2] || F.t - j.tPresse[v2] < 0.09, err = F.t - j.erreur[v2] < 0.25;
        var sc = presse ? 1.12 : 1;
        c.drawImage(presse ? SPR.appui[v2] : SPR.vide[v2], x - 60 * sc, YS - 42 * sc, 120 * sc, 84 * sc);
        if (err) { c.globalAlpha = 1 - (F.t - j.erreur[v2]) / 0.25; c.fillStyle = CORAIL; c.beginPath(); c.ellipse(x, YS, 50, 30, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
      }
      // Notes (de la plus lointaine à la plus proche)
      var vis2 = [];
      for (var k = j.iVis; k < j.notes.length; k++) {
        var n = j.notes[k];
        if (n.t - t > VIS * 1.02) break;
        vis2.push(n);
      }
      for (var q = vis2.length - 1; q >= 0; q--) dessinerNote(c, j, vis2[q], t, VIS);
      // Flammes de frappe
      c.globalCompositeOperation = 'lighter';
      for (var v3 = 0; v3 < 4; v3++) {
        var tenu = !!j.tenue[v3], f = tenu ? 0.3 + 0.2 * Math.sin(F.t * 30) : Math.max(0, 1 - (F.t - j.flammes[v3]) / 0.28);
        if (f <= 0) continue;
        var xf = xVoie(j, v3, 0), hf = 150 * (tenu ? 1 : 0.5 + f * 0.6);
        var gf = c.createLinearGradient(0, YS, 0, YS - hf); gf.addColorStop(0, VOIES[v3]); gf.addColorStop(0.4, F.eclaircir(VOIES[v3], 0.5)); gf.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalAlpha = Math.min(1, f * 1.4); c.fillStyle = gf;
        c.beginPath(); c.moveTo(xf - 46, YS); c.quadraticCurveTo(xf - 30, YS - hf * 0.5, xf, YS - hf); c.quadraticCurveTo(xf + 30, YS - hf * 0.5, xf + 46, YS); c.closePath(); c.fill();
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // Attaques
      if (j.attaque && j.attaque.type === 'brouillard') {
        var yf0 = yD(0.26), yf1 = yD(1), yo = yD(0.38);
        var gb = c.createLinearGradient(0, yf0, 0, yo); gb.addColorStop(0, 'rgba(40,26,80,0)'); gb.addColorStop(1, 'rgba(40,26,80,1)');
        c.fillStyle = gb; c.fillRect(cx - 2 * LW * ech(0.26) - 10, yo, 4 * LW * ech(0.26) + 20, yf0 - yo);
        c.fillStyle = 'rgb(40,26,80)'; c.fillRect(cx - 2 * LW * s1 - 30, yf1 - 10, 4 * LW * s1 + 60, yo - yf1 + 11);
        for (var bl = 0; bl < 8; bl++) {
          var bx = cx + Math.sin(F.t * 0.7 + bl * 1.7) * 140, by = yD(0.34 + 0.05 * Math.sin(F.t + bl)) - bl * 14;
          c.globalAlpha = 0.85; c.fillStyle = bl % 2 ? '#3b2a72' : '#2c1f5c'; c.beginPath(); c.ellipse(bx, by, 110, 36, 0, 0, 7); c.fill();
        }
        c.globalAlpha = 1;
      }
      if (j.attaque && j.attaque.type === 'turbo') {
        c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3;
        for (var sl = 0; sl < 6; sl++) {
          var ph = (F.t * 3 + sl / 6) % 1, Dl = 1 - ph, Dl2 = Math.max(DBAS, Dl - 0.15), cote2 = sl % 2 ? -1 : 1;
          c.beginPath(); c.moveTo(cx + cote2 * (2 * LW + 20) * ech(Dl), yD(Dl)); c.lineTo(cx + cote2 * (2 * LW + 20) * ech(Dl2), yD(Dl2)); c.stroke();
        }
      }
      // Phrase de duel : qui joue ?
      var d = S.etat === 'jeu' ? phraseDuel(t) : null;
      if (d) {
        var moi = d.joue === j.i;
        if (!moi) { c.fillStyle = 'rgba(8,4,22,.45)'; c.beginPath(); c.moveTo(cx - 2 * LW * s1, yt); c.lineTo(cx + 2 * LW * s1, yt); c.lineTo(cx + 2 * LW * sb, yb); c.lineTo(cx - 2 * LW * sb, yb); c.closePath(); c.fill(); }
        var pulse = 1 + 0.06 * Math.sin(F.t * 8);
        c.save(); c.translate(cx, 300); c.scale(pulse, pulse);
        F.texte(c, moi ? (d.reponse ? '🔁 RÉPÈTE !' : '🎸 À TOI !') : '🎧 ÉCOUTE…', 0, 0, moi ? 52 : 40, moi ? (d.reponse ? CYAN : OR) : 'rgba(255,246,232,.75)', { contour: 'rgba(0,0,0,.7)' });
        c.restore();
      }
      if (j.attaque) {
        c.globalAlpha = 0.75 + 0.25 * Math.sin(F.t * 10);
        F.texte(c, ATTAQUES[j.attaque.type].nom + ' ' + Math.ceil(j.attaque.reste), cx, 200, 34, CORAIL, { contour: 'rgba(0,0,0,.8)' });
        c.globalAlpha = 1;
      }
      // Retour (PARFAIT, BIEN…)
      if (j.retour) {
        var age = F.t - j.retour.t0;
        if (age < 0.6) {
          var pop = F.ease.back(Math.min(1, age * 8));
          c.save(); c.globalAlpha = 1 - Math.pow(age / 0.6, 3); c.translate(cx, YS - 150 - age * 30); c.scale(pop, pop);
          F.texte(c, j.retour.txt, 0, 0, 40, j.retour.col, { contour: 'rgba(0,0,0,.75)' });
          c.restore();
        }
      }
    }
    function dessinerNote(c, j, n, t, VIS) {
      var D = (n.t - t) / VIS, pos = posVoie(j, n.v), col = VOIES[n.v];
      var tenue = j.tenue[n.v] === n, touchee = n.juge && n.juge !== 'rate' && n.juge !== 'saute';
      if (n.juge === 'saute') return;
      if (n.d > 0) {
        var De = Math.min(1.02, (n.t + n.d - t) / VIS), Ds = touchee ? Math.max(0, D) : D;
        if (De > DBAS && !(touchee && !tenue) && De > Ds) {
          Ds = Math.max(DBAS, Ds);
          var etapes = 10, larg = 15;
          c.fillStyle = n.lache || n.juge === 'rate' ? 'rgba(130,130,150,.45)' : col;
          c.globalAlpha = tenue ? 1 : 0.75;
          c.beginPath();
          for (var e = 0; e <= etapes; e++) { var Dk = Ds + (De - Ds) * e / etapes, w = (tenue ? Math.sin(F.t * 40 + e * 1.3) * 6 : 0) * ech(Dk); c.lineTo(xPos(j, pos, Dk) - larg * ech(Dk) + w, yD(Dk)); }
          for (var e2 = etapes; e2 >= 0; e2--) { var Dk2 = Ds + (De - Ds) * e2 / etapes, w2 = (tenue ? Math.sin(F.t * 40 + e2 * 1.3) * 6 : 0) * ech(Dk2); c.lineTo(xPos(j, pos, Dk2) + larg * ech(Dk2) + w2, yD(Dk2)); }
          c.closePath(); c.fill();
          if (tenue) { c.fillStyle = '#fff'; c.globalAlpha = 0.7; c.beginPath(); for (var e3 = 0; e3 <= etapes; e3++) { var Dk3 = Ds + (De - Ds) * e3 / etapes; c.lineTo(xPos(j, pos, Dk3) - 4 * ech(Dk3) + Math.sin(F.t * 40 + e3 * 1.3) * 6 * ech(Dk3), yD(Dk3)); } for (var e4 = etapes; e4 >= 0; e4--) { var Dk4 = Ds + (De - Ds) * e4 / etapes; c.lineTo(xPos(j, pos, Dk4) + 4 * ech(Dk4) + Math.sin(F.t * 40 + e4 * 1.3) * 6 * ech(Dk4), yD(Dk4)); } c.closePath(); c.fill(); }
          c.globalAlpha = 1;
        }
      }
      if (touchee || D < DBAS) return;
      var s = ech(D), x = xPos(j, pos, D), y = yD(D), spr = n.juge === 'rate' ? SPR.gris : n.et ? SPR.etoile[n.v] : SPR.note[n.v];
      if (D > 0.85) c.globalAlpha = Math.max(0, (1.02 - D) / 0.17);
      c.drawImage(spr, x - 60 * s, y - 42 * s, 120 * s, 84 * s);
      if (n.et && !n.juge) { c.globalCompositeOperation = 'lighter'; F.etoile(c, x + 34 * s, y - 22 * s, 9 * s, F.t * 3, 0.8); c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = 1;
    }

    // ---------- Décor ----------
    var fondCache = null;
    function preparerFond() {
      var m = S.morceau || MORCEAUX[0];
      fondCache = document.createElement('canvas'); fondCache.width = W0; fondCache.height = H0;
      var c = fondCache.getContext('2d');
      var g = c.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, m.ciel[0]); g.addColorStop(0.7, NUIT); g.addColorStop(1, '#050310');
      c.fillStyle = g; c.fillRect(0, 0, W0, H0);
      // Halo de scène
      var h = c.createRadialGradient(800, 380, 40, 800, 380, 700); h.addColorStop(0, F.assombrir(m.ciel[1], 0.2)); h.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.35; c.fillStyle = h; c.fillRect(0, 0, W0, H0); c.globalAlpha = 1;
      // Mur de LED
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (var y = 120; y < 640; y += 22) for (var x = 180 + ((y / 22) % 2) * 11; x < 1420; x += 22) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      // Portique d'éclairage
      c.fillStyle = '#1b1830'; c.fillRect(0, 28, W0, 26);
      c.strokeStyle = '#3a3658'; c.lineWidth = 3;
      for (var px = 0; px < W0; px += 36) { c.beginPath(); c.moveTo(px, 30); c.lineTo(px + 18, 52); c.lineTo(px + 36, 30); c.stroke(); }
      // Enceintes
      [[16, 1], [W0 - 156, -1]].forEach(function (e) {
        for (var k = 0; k < 3; k++) {
          var ex = e[0], ey = 420 + k * 150;
          c.fillStyle = '#121022'; F.rr(c, ex, ey, 140, 144, 10); c.fill();
          c.strokeStyle = '#2d2a48'; c.lineWidth = 3; F.rr(c, ex, ey, 140, 144, 10); c.stroke();
        }
      });
      // Scène
      var sg = c.createLinearGradient(0, 820, 0, H0); sg.addColorStop(0, '#1a1430'); sg.addColorStop(1, '#07050f');
      c.fillStyle = sg; c.fillRect(0, 830, W0, 70);
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 830); c.lineTo(W0, 830); c.stroke();
    }
    var FOULE = [];
    for (var fi = 0; fi < 46; fi++) FOULE.push({ x: fi * 36 + F.alea(-10, 10), h: F.alea(0, 22), r: F.alea(15, 21), ph: Math.random(), bras: Math.random() < 0.4, cote: Math.random() < 0.5 ? -1 : 1 });
    function decor(c, t, pulse) {
      c.drawImage(fondCache, 0, 0);
      var m = S.morceau || MORCEAUX[0], sec = S.chart && S.chart.sections[S.iSection], fort = sec && (sec.type === 'refrain' || sec.type === 'solo' || sec.type === 'duel');
      // Faisceaux
      c.globalCompositeOperation = 'lighter';
      var cols = [m.couleur, VOIES[0], VOIES[1], m.couleur, VOIES[3]];
      for (var k = 0; k < 5; k++) {
        var bx = 200 + k * 300, ang = Math.PI / 2 + Math.sin(F.t * (0.5 + k * 0.13) + k * 2) * 0.45, long = 900;
        var gb = c.createLinearGradient(bx, 52, bx + Math.cos(ang) * long, 52 + Math.sin(ang) * long);
        gb.addColorStop(0, cols[k]); gb.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = (fort ? 0.16 : 0.08) + pulse * 0.06; c.fillStyle = gb;
        c.beginPath(); c.moveTo(bx - 8, 52); c.lineTo(bx + Math.cos(ang - 0.12) * long, 52 + Math.sin(ang - 0.12) * long); c.lineTo(bx + Math.cos(ang + 0.12) * long, 52 + Math.sin(ang + 0.12) * long); c.lineTo(bx + 8, 52); c.closePath(); c.fill();
        c.globalAlpha = 0.9; c.fillStyle = cols[k]; c.beginPath(); c.arc(bx, 56, 9, 0, 7); c.fill();
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // Membranes des enceintes
      [[86, 1], [W0 - 86, -1]].forEach(function (e) {
        for (var k2 = 0; k2 < 3; k2++) {
          var ey = 492 + k2 * 150, r = 48 * (1 + pulse * 0.08);
          c.fillStyle = '#0a0916'; c.beginPath(); c.arc(e[0], ey, 54, 0, 7); c.fill();
          var gc = c.createRadialGradient(e[0], ey, 4, e[0], ey, r); gc.addColorStop(0, '#4a4670'); gc.addColorStop(0.3, '#191630'); gc.addColorStop(1, '#2b2748');
          c.fillStyle = gc; c.beginPath(); c.arc(e[0], ey, r, 0, 7); c.fill();
        }
      });
    }
    function foule(c, pulse) {
      var lean = S.publicAff;
      FOULE.forEach(function (f, k) {
        var saut = pulse * (6 + (k % 3) * 6) + f.h * 0.2, x = f.x + lean * 14, y = H0 - 18 - saut;
        c.fillStyle = '#05030c';
        c.beginPath(); c.ellipse(x, y + 40, f.r * 1.4, 40, 0, 0, 7); c.fill();
        c.beginPath(); c.arc(x, y, f.r, 0, 7); c.fill();
        if (f.bras || (S.chart && S.chart.sections[S.iSection] && S.chart.sections[S.iSection].type === 'solo')) {
          c.strokeStyle = '#05030c'; c.lineWidth = 8; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x + f.cote * 12, y + 22); c.lineTo(x + f.cote * (22 + lean * 8), y - 30 - pulse * 10); c.stroke();
        }
        // liseré de lumière (couleur de celui que le public préfère)
        c.strokeStyle = lean < -0.08 ? S.joueurs[0].P.couleur : lean > 0.08 ? S.joueurs[1].P.couleur : 'rgba(255,255,255,.4)';
        c.globalAlpha = 0.35 + Math.min(0.4, Math.abs(lean)); c.lineWidth = 2;
        c.beginPath(); c.arc(x, y, f.r, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.globalAlpha = 1;
      });
    }

    // ---------- HUD ----------
    function hud(c, t) {
      var ch = S.chart;
      S.joueurs.forEach(function (j, i) {
        var g = i === 0, bx = g ? 20 : W0 - 360, x = g ? 40 : W0 - 40, al = g ? 'left' : 'right', sg = g ? 1 : -1;
        j.aff += (j.score - j.aff) * 0.2; if (Math.abs(j.score - j.aff) < 0.5) j.aff = j.score;
        c.fillStyle = 'rgba(10,6,30,.7)'; F.rr(c, bx, 70, 340, 100, 20); c.fill();
        c.strokeStyle = j.dechaine > 0 ? OR : j.P.couleur; c.lineWidth = 3; F.rr(c, bx, 70, 340, 100, 20); c.stroke();
        c.fillStyle = j.P.couleur; c.beginPath(); c.arc(x + sg * 12, 98, 11, 0, 7); c.fill();
        F.texte(c, j.P.nom + (j.P.robot ? ' 🤖' : '') + (j.P.victoires ? '  🏆' + j.P.victoires : ''), x + sg * 32, 98, 24, CREME, { align: al, contour: false });
        F.texte(c, String(Math.round(j.aff)), x, 142, 46, j.P.couleur, { align: al, contour: 'rgba(0,0,0,.5)' });
        if (!j.P.robot && !L.connecte(j.P)) F.texte(c, '📵', x + sg * 290, 98, 24, CORAIL, { contour: false, align: al });
        // Multiplicateur
        var mx = jaugeX(j), my = 690, mu = mult(j), colM = [CREME, CYAN, LIME, OR][mu - 1];
        c.fillStyle = 'rgba(10,6,30,.8)'; c.beginPath(); c.arc(mx, my, 50, 0, 7); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 8; c.beginPath(); c.arc(mx, my, 42, 0, 7); c.stroke();
        var prog = mu === 4 ? 1 : (j.serie % 10) / 10;
        c.strokeStyle = colM; c.lineCap = 'round'; c.beginPath(); c.arc(mx, my, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); c.stroke();
        if (mu === 4) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4 + 0.3 * Math.sin(F.t * 12); c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(mx, my, 54, 0, 7); c.fill(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        F.texte(c, '×' + mu, mx, my, 40, colM, { contour: 'rgba(0,0,0,.6)' });
        F.texte(c, j.serie > 0 ? '🔥 ' + j.serie : '', mx, my + 72, 24, CREME, { contour: 'rgba(0,0,0,.6)' });
        // Ampli ⚡
        var jx = mx, jy0 = 330, jh = 250, pret = j.jauge >= 0.5 && j.dechaine <= 0;
        c.fillStyle = 'rgba(10,6,30,.8)'; F.rr(c, jx - 20, jy0 - 6, 40, jh + 12, 14); c.fill();
        var rempli = j.dechaine > 0 ? j.dechaine / 12 : j.jauge;
        if (rempli > 0) {
          var gj = c.createLinearGradient(0, jy0 + jh, 0, jy0); gj.addColorStop(0, '#ff7a1a'); gj.addColorStop(1, OR);
          c.fillStyle = gj; F.rr(c, jx - 13, jy0 + jh * (1 - rempli), 26, jh * rempli, 10); c.fill();
        }
        c.strokeStyle = pret ? OR : 'rgba(255,255,255,.3)'; c.lineWidth = pret ? 4 : 2; F.rr(c, jx - 20, jy0 - 6, 40, jh + 12, 14); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(jx - 20, jy0 + jh / 2); c.lineTo(jx + 20, jy0 + jh / 2); c.stroke();
        F.texte(c, '⚡', jx, jy0 - 30, 30, pret ? OR : 'rgba(255,246,232,.5)', { contour: false });
        if (pret) { c.globalAlpha = 0.6 + 0.4 * Math.sin(F.t * 9); F.texte(c, 'PRÊT !', jx, jy0 + jh + 34, 22, OR, { contour: 'rgba(0,0,0,.7)' }); c.globalAlpha = 1; }
      });
      // Titre + progression
      var m = S.morceau;
      F.texte(c, m.emoji + ' ' + m.nom, 800, 92, 30, CREME, { contour: 'rgba(0,0,0,.6)' });
      F.texte(c, m.genre + ' · ' + m.bpm + ' BPM · ' + ch.D.nom, 800, 124, 18, 'rgba(255,246,232,.65)', { contour: false, poids: 600 });
      var p = F.borne(t / ch.duree, 0, 1);
      c.fillStyle = 'rgba(255,255,255,.12)'; F.rr(c, 620, 144, 360, 10, 5); c.fill();
      ch.sections.forEach(function (s) {
        if (s.type === 'refrain' || s.type === 'duel' || s.type === 'solo') {
          c.fillStyle = s.type === 'duel' ? 'rgba(255,77,109,.45)' : s.type === 'solo' ? 'rgba(255,200,87,.45)' : 'rgba(37,224,255,.3)';
          c.fillRect(620 + 360 * s.debut / ch.duree, 144, 360 * (s.fin - s.debut) / ch.duree, 10);
        }
      });
      c.fillStyle = CREME; F.rr(c, 620, 144, Math.max(10, 360 * p), 10, 5); c.fill();
      var sec = ch.sections[S.iSection];
      if (sec) F.texte(c, NOM_SECTION[sec.type], 800, 180, 22, sec.type === 'duel' ? CORAIL : sec.type === 'solo' ? OR : 'rgba(255,246,232,.8)', { contour: false });
      // Vu-mètre du public
      S.publicAff += (S.public - S.publicAff) * 0.08;
      var vx = 800, vy = 420, R = 120;
      c.fillStyle = 'rgba(10,6,30,.8)'; F.rr(c, vx - 150, vy - 150, 300, 190, 22); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 2; F.rr(c, vx - 150, vy - 150, 300, 190, 22); c.stroke();
      c.lineWidth = 16; c.lineCap = 'butt';
      c.strokeStyle = S.joueurs[0].P.couleur; c.beginPath(); c.arc(vx, vy, R - 16, Math.PI * 1.15, Math.PI * 1.5); c.stroke();
      c.strokeStyle = S.joueurs[1].P.couleur; c.beginPath(); c.arc(vx, vy, R - 16, Math.PI * 1.5, Math.PI * 1.85); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2;
      for (var gr = 0; gr <= 10; gr++) { var ag = Math.PI * (1.15 + 0.07 * gr); c.beginPath(); c.moveTo(vx + Math.cos(ag) * (R - 4), vy + Math.sin(ag) * (R - 4)); c.lineTo(vx + Math.cos(ag) * (R + 4), vy + Math.sin(ag) * (R + 4)); c.stroke(); }
      var an = Math.PI * 1.5 + S.publicAff * Math.PI * 0.35 + Math.sin(F.t * 23) * 0.01;
      c.strokeStyle = CORAIL; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx + Math.cos(an) * (R + 2), vy + Math.sin(an) * (R + 2)); c.stroke();
      c.fillStyle = '#2b2748'; c.beginPath(); c.arc(vx, vy, 12, 0, 7); c.fill();
      F.texte(c, '🤘 LE PUBLIC', vx, vy + 22, 18, 'rgba(255,246,232,.8)', { contour: false });
    }

    function surcouches(c, t) {
      if (S.etat === 'jeu' && S.chart) {
        // Décompte pendant la deuxième mesure d'intro
        var ch = S.chart, intro2 = ch.mesure;
        if (t < 0) F.texte(c, 'Prêts ?', 800, 560, 54, CREME, { contour: 'rgba(0,0,0,.7)' });
        else if (t >= intro2 && t < 2 * intro2) {
          var tp = Math.floor((t - intro2) / ch.noire), fr = ((t - intro2) / ch.noire) % 1;
          c.save(); c.translate(800, 590); var sc = 1.5 - 0.5 * F.ease.out(Math.min(1, fr * 3)); c.scale(sc, sc); c.globalAlpha = 1 - fr * 0.6;
          F.texte(c, String(4 - tp), 0, 0, 120, OR, { contour: 'rgba(0,0,0,.7)' }); c.restore();
        } else if (t < intro2) F.texte(c, '🎸 Préparez vos doigts…', 800, 590, 30, CREME, { contour: 'rgba(0,0,0,.7)' });
      }
      if (S.banniere) {
        var b = S.banniere, age = F.t - b.t0;
        if (age > b.duree) S.banniere = null;
        else {
          var a = Math.min(1, age * 6, (b.duree - age) * 4), e = F.ease.back(Math.min(1, age * 4));
          c.save(); c.globalAlpha = a; c.translate(800, 600); c.scale(e, e);
          c.fillStyle = 'rgba(10,6,30,.9)'; F.rr(c, -182, -78, 364, 166, 22); c.fill();
          c.strokeStyle = b.col; c.lineWidth = 4; F.rr(c, -182, -78, 364, 166, 22); c.stroke();
          F.texteMultiligne(c, b.titre, 0, -28, 340, b.titre.length > 15 ? 28 : 40, b.col, { centrerV: true, contour: 'rgba(0,0,0,.6)' });
          F.texteMultiligne(c, b.sous, 0, 42, 330, 19, CREME, { poids: 600, centrerV: true });
          c.restore();
        }
      }
      if (S.etat === 'jeu' && S.pause) {
        c.fillStyle = 'rgba(7,5,26,.75)'; c.fillRect(0, 0, W0, H0);
        F.texte(c, '⏸ Pause : un téléphone s\'est déconnecté', 800, 450, 44, CREME, { contour: false });
      }
      if (S.etat === 'fin') {
        c.save(); c.globalAlpha = Math.min(1, S.tEtat * 3); c.translate(800, 470); var e2 = F.ease.back(Math.min(1, S.tEtat * 2.5)); c.scale(e2, e2);
        F.texte(c, '🤘 QUEL CONCERT !', 0, 0, 96, OR, { contour: 'rgba(0,0,0,.75)' }); c.restore();
        if (Math.random() < 0.6) S.particules.ajouter(F.alea(0, W0), -20, { vx: F.alea(-60, 60), vy: F.alea(80, 240), g: 140, vie: 4, taille: F.alea(8, 15), couleur: F.choisir(VOIES), forme: 'confetti' });
      }
      if (S.etat === 'resultats') resultats(c);
    }
    function resultats(c) {
      var t = Math.min(1, S.tEtat / 0.4), p = Math.min(1, S.tEtat / 1.6), g = S.resultat.g;
      c.fillStyle = 'rgba(7,5,26,' + 0.7 * t + ')'; c.fillRect(0, 0, W0, H0);
      c.save(); c.translate(800, 470); var e = F.ease.back(t); c.scale(e, e);
      c.fillStyle = 'rgba(16,10,40,.96)'; F.rr(c, -640, -320, 1280, 640, 34); c.fill();
      c.strokeStyle = g ? g.P.couleur : CREME; c.lineWidth = 5; F.rr(c, -640, -320, 1280, 640, 34); c.stroke();
      var titre = S.tEtat < 1.6 ? '…' : g ? '🏆 ' + g.P.nom + ' gagne le duel !' : '🤝 Égalité parfaite !';
      F.texte(c, titre, 0, -258, 58, g && S.tEtat >= 1.6 ? g.P.couleur : CREME, { contour: 'rgba(0,0,0,.6)' });
      F.texte(c, S.morceau.emoji + ' ' + S.morceau.nom + ' · ' + S.chart.D.nom, 0, -204, 24, 'rgba(255,246,232,.7)', { contour: false, poids: 600 });
      S.joueurs.forEach(function (j, i) {
        var x = i === 0 ? -310 : 310, gagne = g === j && S.tEtat >= 1.6;
        if (gagne) { c.fillStyle = j.P.couleur; c.globalAlpha = 0.14; F.rr(c, x - 290, -170, 580, 440, 26); c.fill(); c.globalAlpha = 1; }
        F.texte(c, (gagne ? '👑 ' : '') + j.P.nom, x, -130, 38, j.P.couleur, { contour: false });
        F.texte(c, String(Math.round(j.score * F.ease.out(p))), x, -50, 96, gagne ? OR : CREME, { contour: 'rgba(0,0,0,.6)' });
        var nb = etoiles(j);
        for (var k = 0; k < 5; k++) F.etoile(c, x - 100 + k * 50, 22, 18, 0, k < nb && p >= 1 ? 1 : 0.18);
        var st = j.stats;
        [['🎯 Précision', precision(j) + ' %'], ['✨ Parfaits', st.parfait], ['🔥 Meilleure série', j.meilleure], ['💥 Notes ratées', st.rate + st.fausses], ['⚡ Amplis déchaînés', st.eclairs]].forEach(function (l, k2) {
          F.texte(c, l[0], x - 220, 76 + k2 * 38, 23, CREME, { contour: false, align: 'left', poids: 600 });
          F.texte(c, String(l[1]), x + 220, 76 + k2 * 38, 25, OR, { contour: false, align: 'right' });
        });
      });
      F.texte(c, 'Victoires ' + L.joueurs[0].victoires + ' – ' + L.joueurs[1].victoires + '   ·   Revanche, autre morceau ou menu sur le téléphone', 0, 292, 22, 'rgba(255,246,232,.75)', { contour: false, poids: 600 });
      c.restore();
      if (g && S.tEtat >= 1.6 && Math.random() < 0.35) S.particules.ajouter(F.alea(0, 1600), -20, { vx: F.alea(-60, 60), vy: F.alea(60, 200), g: 120, vie: 5, taille: F.alea(10, 18), couleur: F.choisir([g.P.couleur, OR, CREME]), forme: 'confetti' });
    }

    function ecranChoix(c) {
      var a = Math.min(1, S.tEtat * 3);
      c.globalAlpha = a;
      c.fillStyle = 'rgba(10,6,30,.86)'; F.rr(c, 140, 110, 1320, 700, 36); c.fill();
      c.strokeStyle = OR; c.lineWidth = 4; F.rr(c, 140, 110, 1320, 700, 36); c.stroke();
      F.texte(c, '🎸 Duel de Riffs', 800, 180, 70, OR, { contour: 'rgba(0,0,0,.6)' });
      F.texte(c, L.joueurs[0].nom + '  contre  ' + L.joueurs[1].nom + (L.joueurs[1].robot ? ' 🤖' : ''), 800, 240, 28, CREME, { contour: false });
      var regles = [
        ['🎯', 'Les médiators descendent : tape le pavé de la même couleur quand ils touchent la ligne.'],
        ['✋', 'Note longue : garde le doigt appuyé jusqu\'au bout.'],
        ['🔥', 'Sans rater : multiplicateur ×2, ×3, puis ×4.'],
        ['⚡', 'Phrases ★ réussies = ampli chargé. Déchaîne-le : tes points ×2 et un piège pour l\'autre (brouillard, miroir, turbo) !'],
        ['🎧', 'Duel : l\'un lance un riff, l\'autre doit le rejouer.']
      ];
      regles.forEach(function (r, k) {
        F.texte(c, r[0], 205, 318 + k * 72, 30, CREME, { contour: false });
        F.texteMultiligne(c, r[1], 240, 318 + k * 72, 580, 21, 'rgba(255,246,232,.9)', { poids: 600, align: 'left', centrerV: true });
      });
      MORCEAUX.forEach(function (m, k) {
        var y = 300 + k * 118;
        c.fillStyle = 'rgba(255,255,255,.06)'; F.rr(c, 860, y, 540, 100, 20); c.fill();
        c.strokeStyle = m.couleur; c.lineWidth = 3; F.rr(c, 860, y, 540, 100, 20); c.stroke();
        F.texte(c, m.emoji, 910, y + 50, 46, CREME, { contour: false });
        F.texte(c, m.nom, 960, y + 36, 30, m.couleur, { contour: false, align: 'left' });
        F.texte(c, m.genre + ' · ' + m.bpm + ' BPM', 960, y + 72, 20, 'rgba(255,246,232,.7)', { contour: false, align: 'left', poids: 600 });
      });
      ORDRE_DIFF.forEach(function (d, k) {
        var x = 940 + k * 160, choisi = d === S.diff;
        c.fillStyle = choisi ? OR : 'rgba(255,255,255,.08)'; F.rr(c, x - 70, 660, 140, 46, 23); c.fill();
        F.texte(c, DIFFS[d].nom, x, 684, 22, choisi ? '#1a0b2e' : CREME, { contour: false });
      });
      F.texte(c, 'Choisissez le morceau sur le téléphone', 800, 770, 26, OR, { contour: false });
      c.globalAlpha = 1;
    }

    function image(c, W, H, dt) {
      if (L.arrete) return;
      dt = Math.min(0.05, dt);
      if (!SPR) preparerSprites();
      F.majAnims(dt); L.verifier(dt); S.particules.maj(dt);
      majEtat(dt);
      if (!fondCache) preparerFond();
      var t = S.chart && S.etat !== 'choix' ? (S.etat === 'jeu' ? maintenant() : S.chart.duree) : 0;
      var pulse = S.chart && S.etat === 'jeu' && t > 0 ? Math.pow(1 - ((t / S.chart.noire) % 1), 3) : 0.2 + 0.2 * Math.sin(F.t * 3);
      var s = Math.min(W / W0, H / H0);
      c.fillStyle = NUIT; c.fillRect(0, 0, W, H);
      c.save();
      c.translate((W - W0 * s) / 2, (H - H0 * s) / 2); c.scale(s, s);
      c.beginPath(); c.rect(0, 0, W0, H0); c.clip();
      S.secousse = Math.max(0, S.secousse - dt);
      if (S.secousse > 0) { var a = S.secousse * 26; c.translate(F.alea(-a, a), F.alea(-a, a)); }
      decor(c, t, pulse);
      if (S.etat === 'choix' || !S.chart) {
        if (S.joueurs.length) foule(c, pulse);
        ecranChoix(c);
      } else {
        S.joueurs.forEach(function (j) { dessinerPiste(c, j, t); });
        foule(c, pulse);
        S.particules.dessiner(c);
        effets(c);
        hud(c, t);
        surcouches(c, t);
      }
      if (S.flash > 0) { c.globalAlpha = Math.min(1, S.flash / 0.25) * 0.45; c.fillStyle = S.flashCouleur; c.fillRect(-50, -50, W0 + 100, H0 + 100); c.globalAlpha = 1; S.flash = Math.max(0, S.flash - dt); }
      c.restore();
    }
    function effets(c) {
      S.flottants = S.flottants.filter(function (f) { return F.t - f.t0 < 1; });
      S.flottants.forEach(function (f) {
        var p = (F.t - f.t0), pop = F.ease.back(Math.min(1, p * 5));
        c.save(); c.globalAlpha = 1 - Math.pow(p, 3); c.translate(f.x, f.y - p * 50); c.scale(pop, pop);
        F.texte(c, f.txt, 0, 0, f.gros ? 42 : 28, f.col, { contour: 'rgba(0,0,0,.75)' });
        c.restore();
      });
      c.globalAlpha = 1;
    }

    demanderChoix();
    window.RIFFS_ETAT = function () {
      return {
        e: S.etat, t: S.chart && S.etat === 'jeu' ? maintenant() : null, morceau: S.morceau && S.morceau.id, diff: S.diff,
        scores: S.joueurs.map(function (j) { return Math.round(j.score); }), stats: S.joueurs.map(function (j) { return j.stats; }),
        calage: S.joueurs.map(function (j) { return j.calage; }), jauge: S.joueurs.map(function (j) { return j.jauge; }),
        notes: S.chart ? S.chart.notes.length : 0, duree: S.chart ? S.chart.duree : 0, v: L.joueurs.map(function (P) { return P.victoires; }),
        t0: S.chart && S.etat === 'jeu' ? Date.now() - maintenant() * 1000 : null
      };
    };
    window.RIFFS_NOTES = function (i) { return S.joueurs[i] ? S.joueurs[i].notes.map(function (n) { return [n.t, n.v, n.d]; }) : [];
    };
    window.RIFFS_CONSTRUIRE = construire;

    function joueurDe(jj) { var P = L.PDe(jj); return P ? S.joueurs[L.joueurs.indexOf(P)] : null; }
    return {
      image: image,
      message: function (jj, m) {
        if (L.recevoir(jj, m)) return;
        var P = L.PDe(jj);
        if (!P || P.robot) return;
        if (m.t === 'h') { horloge(P, m.ts); return; }
        var j = joueurDe(jj);
        if (!j || S.etat === 'choix') return;
        if (m.t === 'f') {
          var v = m.b | 0;
          if (v < 0 || v > 3) return;
          var tv = horloge(P, m.ts), ts = (tv - S.t0perf) / 1000 - j.calage;
          if (m.a) appui(j, v, ts); else relache(j, v, ts);
        } else if (m.t === 'eclair') dechainer(j);
      },
      arrivee: function (jj) {
        var P = L.PDe(jj);
        if (P) {
          var j = joueurDe(jj); if (j) j.envoye = null;
          if (S.etat === 'choix') demanderChoix(); else majTelephones(true);
        }
        else L.arrivee(jj, { emoji: '🍿', titre: 'Concert en cours', texte: 'Regarde la télé ! Seules deux guitares s\'affrontent.', fond: 'linear-gradient(180deg,#2a0b4a,#0b0820)' });
      },
      fin: function () {
        L.fin(); clearInterval(minuterie); F.viderAnims();
        S.joueurs.forEach(function (j) { for (var v = 0; v < 4; v++) { var n = j.tenue[v]; if (n && n.voix) n.voix.stop(); } });
        S.etat = 'arret';
        delete window.RIFFS_ETAT; delete window.RIFFS_CONSTRUIRE; delete window.RIFFS_NOTES;
      }
    };
  }

  Console.ajouterJeu({
    id: 'riffs', nom: 'Duel de Riffs', emoji: '🎸', fond: 'linear-gradient(135deg,#ff3d8b,#2a0b4a 60%,#25e0ff)',
    description: 'Duel de guitare rythmique : tape les notes au rythme sur les 4 pavés de ton téléphone. Séries, notes longues, duel de riffs, et l\'ampli ⚡ qui piège l\'autre. 3 morceaux originaux, 3 difficultés.',
    min: 1, max: 2, perso: true, barre: false, creer: creer
  });
})(Fiesta);
