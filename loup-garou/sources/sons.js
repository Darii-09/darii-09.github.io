/* ===== Sons : bruitages générés, ambiances, musique et sons importés ===== */
const SOUND_LIST = [
  { key: 'amb-nuit', name: 'Ambiance de nuit', loop: true },
  { key: 'amb-jour', name: 'Ambiance de jour', loop: true },
  { key: 'musique', name: 'Musique de fond', loop: true, music: true },
  { key: 'nuit', name: 'La nuit tombe' },
  { key: 'aube', name: 'Le village se réveille' },
  { key: 'loup', name: 'Loups-Garous (hurlement)' },
  { key: 'sorciere', name: 'Sorcière (rire)' },
  { key: 'voyante', name: 'Voyante (son mystique)' },
  { key: 'ours', name: 'L’ours grogne' },
  { key: 'mort', name: 'Annonce d’un mort' },
  { key: 'tir', name: 'Coup de fusil du Chasseur' },
  { key: 'vote', name: 'Vote (cloche)' },
  { key: 'chrono', name: 'Fin du chrono' },
  { key: 'victoire', name: 'Victoire' },
  { key: 'evenement', name: 'Tirage d’un événement' },
  { key: 'piece', name: 'Pièce lancée' },
  { key: 'pointez', name: 'Vote éclair : « Votez ! »' },
];
// Appels des autres rôles : silencieux par défaut, personnalisables
for (const c of CALLS) {
  if (CALL_SOUND[c.key]) continue;
  const id = c.role === '*loups' ? 'loup' : c.role;
  const key = 'role:' + id;
  if (!SOUND_LIST.some(x => x.key === key)) SOUND_LIST.push({ key, name: 'Appel : ' + roleName(id), silent: true });
}

const Audio2 = {
  ctx: null, out: null, sfx: null, amb: null, mus: null, rev: null, noise: null,
  ambOn: null, ambNodes: [], musOn: false, musTimer: null, ambTimer: null,
  custom: {}, loading: {},
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const c = this.ctx;
      this.out = c.createGain(); this.out.connect(c.destination);
      this.sfx = c.createGain(); this.amb = c.createGain(); this.mus = c.createGain();
      this.rev = this.makeReverb(2.6);
      const revGain = c.createGain(); revGain.gain.value = 0.35; this.rev.connect(revGain); revGain.connect(this.out);
      this.sfx.connect(this.out); this.amb.connect(this.out); this.mus.connect(this.out);
      this.noise = this.makeNoise();
      this.loadCustom();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.apply();
  },
  local() { return OL.role !== 'invite' || !!(OL.pub && OL.pub.auto); }, // avec un narrateur, les téléphones des joueurs restent muets
  vol() { return S.settings; },
  apply() {
    if (!this.ctx) return;
    const v = this.vol(); const t = this.ctx.currentTime;
    const on = this.local();
    this.sfx.gain.setTargetAtTime(on && v.amb ? v.ambVol : 0, t, 0.05);
    this.amb.gain.setTargetAtTime(on && v.amb ? v.ambVol * 0.55 : 0, t, 0.3);
    this.mus.gain.setTargetAtTime(on && v.mus ? v.musVol * 0.5 : 0, t, 0.3);
    // ambiance selon la phase
    let sec = null;
    if (S.screen === 'joueur' && this.local()) sec = OL.pub && OL.pub.phase === 'jeu' && OL.pub.sec !== 'prep' ? OL.pub.sec : null;
    else if (this.local() && S.screen === 'game' && S.game) { const s = currentStep(); sec = s.sec === 'prep' ? null : s.sec; }
    const want = !sec ? null : sec === 'nuit' ? 'nuit' : 'jour';
    if (want !== this.ambOn) this.setAmbience(want);
    const musWant = !!sec;
    if (musWant !== this.musOn) this.setMusic(musWant);
  },
  stopAll() { this.setAmbience(null); this.setMusic(false); },
  cue(key) { if (this.local()) this.play(key); this.apply(); },
  play(key) {
    if (!this.ctx) return;
    if (key === '__stop') return this.stopSfx();
    const v = this.vol(); if (!v.amb) return;
    // chaque bruitage passe par son propre « bus » : le bouton ⏹ peut le couper
    const c = this.ctx, bus = c.createGain(), rbus = c.createGain();
    bus.connect(this.sfx); rbus.connect(this.rev);
    const item = { bus, rbus };
    this.buses.push(item);
    const sfx = this.sfx, rev = this.rev;
    try {
      if (this.custom[key]) {
        item.src = this.playCustom(key, bus);
        if (item.src && 'onended' in item.src) item.src.onended = () => this.dropBus(item);
        else setTimeout(() => this.dropBus(item), 120000);
      } else {
        const fn = SYNTH[key];
        this.sfx = bus; this.rev = rbus;
        if (fn) { try { fn(this); } catch (e) { /* son indisponible */ } }
        setTimeout(() => this.dropBus(item), 15000);
      }
    } finally { this.sfx = sfx; this.rev = rev; }
  },
  buses: [],
  dropBus(item) {
    const i = this.buses.indexOf(item); if (i < 0) return;
    this.buses.splice(i, 1);
    try { item.bus.disconnect(); } catch (e) {} try { item.rbus.disconnect(); } catch (e) {}
  },
  stopSfx() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const it of this.buses.slice()) {
      try { it.bus.gain.setTargetAtTime(0, t, 0.03); it.rbus.gain.setTargetAtTime(0, t, 0.03); } catch (e) {}
      if (it.src && it.src.stop) { try { it.src.stop(t + 0.2); } catch (e) {} }
      setTimeout(() => this.dropBus(it), 400);
    }
  },
  playCustom(key, dest, loop) {
    const it = this.custom[key];
    if (!it) return null;
    if (it.buffer) {
      const src = this.ctx.createBufferSource(); src.buffer = it.buffer; src.loop = !!loop; src.connect(dest); src.start(); return src;
    }
    if (it.el) { try { it.el.loop = !!loop; it.el.currentTime = 0; it.el.play().catch(() => {}); } catch (e) {} return { stop: () => { try { it.el.pause(); } catch (e) {} }, disconnect() {} }; }
    return null;
  },
  async loadCustom() {
    if (!this.ctx) return;
    const sounds = S.media.sounds || {};
    for (const k of Object.keys(this.custom)) if (!sounds[k]) delete this.custom[k];
    for (const [k, id] of Object.entries(sounds)) {
      if (this.custom[k] && this.custom[k].id === id) continue;
      if (this.loading[k] === id) continue;
      this.loading[k] = id;
      let url = null;
      try {
        const b = await Media.blob(id), buf = await b.arrayBuffer(); url = URL.createObjectURL(b);
        const ab = await new Promise((res, rej) => { const pr = this.ctx.decodeAudioData(buf, res, rej); if (pr && pr.catch) pr.catch(() => {}); });
        this.custom[k] = { id, buffer: ab };
      } catch (e) {
        // Format que le navigateur ne décode pas directement : lecture par un élément vidéo caché
        try {
          const el = document.createElement('video'); el.src = url; el.playsInline = true; el.preload = 'auto'; 
          const node = this.ctx.createMediaElementSource(el);
          const g = this.ctx.createGain(); node.connect(g);
          const isMusic = (SOUND_LIST.find(x => x.key === k) || {}).music;
          g.connect(k.startsWith('amb-') ? this.amb : isMusic ? this.mus : this.sfx);
          this.custom[k] = { id, el };
        } catch (e2) { /* ignoré */ }
      }
      delete this.loading[k];
      if (k.startsWith('amb-') || k === 'musique') { this.ambOn = '_reload'; this.musOn = '_reload'; this.apply(); }
    }
  },

  /* ---------- Briques ---------- */
  makeNoise() {
    const c = this.ctx, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  },
  makeReverb(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const conv = c.createConvolver(); conv.buffer = b; return conv;
  },
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); },
  tone(type, f, t, dur, peak, dest, wet) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.connect(g); g.connect(dest || this.sfx);
    if (wet) g.connect(this.rev);
    this.env(g, t, Math.min(0.02, dur / 4), peak, dur); o.start(t); o.stop(t + dur + 0.1); return o;
  },
  noiseSrc(loop) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = !!loop; return s; },

  /* ---------- Ambiances en boucle ---------- */
  setAmbience(kind) {
    const c = this.ctx; if (!c) return;
    for (const n of this.ambNodes) { try { n.stop ? n.stop() : null; } catch (e) {} try { n.disconnect(); } catch (e) {} }
    this.ambNodes = []; clearInterval(this.ambTimer);
    this.ambOn = kind;
    if (!kind) return;
    const customKey = kind === 'nuit' ? 'amb-nuit' : 'amb-jour';
    if (this.custom[customKey]) { const n = this.playCustom(customKey, this.amb, true); if (n) this.ambNodes.push(n); return; }
    // vent
    const w = this.noiseSrc(true), bp = c.createBiquadFilter(), wg = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    bp.type = 'bandpass'; bp.frequency.value = kind === 'nuit' ? 380 : 700; bp.Q.value = 0.6;
    wg.gain.value = kind === 'nuit' ? 0.22 : 0.08;
    lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(bp.frequency);
    w.connect(bp); bp.connect(wg); wg.connect(this.amb); w.start(); lfo.start();
    this.ambNodes.push(w, lfo, bp, wg, lg);
    // grillons la nuit, oiseaux le jour
    this.ambTimer = setInterval(() => {
      if (!this.ctx || this.ambOn !== kind) return;
      const t = c.currentTime + 0.05;
      if (kind === 'nuit') {
        const f = 4200 + Math.random() * 600;
        for (let i = 0; i < 3; i++) { if (Math.random() < 0.85) this.tone('sine', f, t + i * 0.09, 0.05, 0.05, this.amb); }
        if (Math.random() < 0.08) { // hibou lointain
          const o = this.tone('sine', 420, t + 0.3, 0.5, 0.05, this.amb, true); o.frequency.exponentialRampToValueAtTime(360, t + 0.8);
          const o2 = this.tone('sine', 400, t + 1.0, 0.7, 0.045, this.amb, true); o2.frequency.exponentialRampToValueAtTime(330, t + 1.7);
        }
      } else if (Math.random() < 0.55) {
        const base = 2200 + Math.random() * 1600;
        for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) { const o = this.tone('sine', base, t + i * 0.13, 0.09, 0.035, this.amb); o.frequency.exponentialRampToValueAtTime(base * 1.35, t + i * 0.13 + 0.08); }
      }
    }, 900);
  },
  setMusic(on) {
    const c = this.ctx; if (!c) return;
    clearInterval(this.musTimer); this.musTimer = null;
    if (this.musNode) { try { this.musNode.stop(); } catch (e) {} this.musNode = null; }
    this.musOn = on;
    if (!on) return;
    if (this.custom.musique) { this.musNode = this.playCustom('musique', this.mus, true); return; }
    // musique générée : nappes lentes en mineur, arpèges discrets
    const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59], [50, 53, 57], [52, 56, 59]];
    let i = 0;
    const midi = m => 440 * Math.pow(2, (m - 69) / 12);
    const playChord = () => {
      if (!this.ctx || !this.musOn) return;
      const night = this.ambOn === 'nuit';
      const ch = chords[i++ % chords.length]; const t = c.currentTime + 0.05;
      for (const m of ch) {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = midi(m - 12); lp.type = 'lowpass'; lp.frequency.value = night ? 700 : 1100;
        o.connect(lp); lp.connect(g); g.connect(this.mus); g.connect(this.rev);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 7.6);
        o.start(t); o.stop(t + 8);
      }
      const arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[0] + 12];
      arp.forEach((m, k) => { if (Math.random() < 0.7) this.tone('sine', midi(m + (night ? 0 : 12)), t + 1 + k * 0.9, 1.4, 0.025, this.mus, true); });
    };
    playChord();
    this.musTimer = setInterval(playChord, 7000);
  },
};

/* ---------- Bruitages générés ---------- */
const SYNTH = {
  loup(A) { // hurlement
    const c = A.ctx, t = c.currentTime + 0.05;
    for (const [det, peak] of [[1, 0.16], [1.5, 0.05]]) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), vib = c.createOscillator(), vg = c.createGain();
      o.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 1300; lp.Q.value = 4;
      o.frequency.setValueAtTime(260 * det, t); o.frequency.exponentialRampToValueAtTime(540 * det, t + 0.7);
      o.frequency.setValueAtTime(540 * det, t + 1.6); o.frequency.exponentialRampToValueAtTime(380 * det, t + 2.6);
      vib.frequency.value = 5.5; vg.gain.value = 9 * det; vib.connect(vg); vg.connect(o.frequency);
      o.connect(lp); lp.connect(g); g.connect(A.sfx); g.connect(A.rev);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.4); g.gain.setValueAtTime(peak, t + 1.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      o.start(t); vib.start(t); o.stop(t + 3); vib.stop(t + 3);
    }
  },
  sorciere(A) { // rire de sorcière
    const c = A.ctx, t0 = c.currentTime + 0.05;
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.15 + (i > 3 ? 0.05 : 0);
      const f = 980 - i * 45 + (i % 2) * 70;
      const o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter(), bp2 = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.11);
      bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 3; bp2.type = 'bandpass'; bp2.frequency.value = 2600; bp2.Q.value = 6;
      o.connect(bp); o.connect(bp2); bp.connect(g); bp2.connect(g); g.connect(A.sfx); g.connect(A.rev);
      A.env(g, t, 0.015, 0.22, 0.11); o.start(t); o.stop(t + 0.16);
    }
  },
  voyante(A) { // carillon mystique
    const c = A.ctx, t = c.currentTime + 0.05;
    const notes = [1046.5, 1318.5, 1568, 1975.5, 2349.3, 1760];
    notes.forEach((f, i) => { A.tone('sine', f, t + i * 0.11, 2.4, 0.06, A.sfx, true); A.tone('sine', f * 2.01, t + i * 0.11, 1.2, 0.015, A.sfx, true); });
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 220;
    o.connect(g); g.connect(A.sfx); g.connect(A.rev); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 1); g.gain.exponentialRampToValueAtTime(0.0001, t + 3); o.start(t); o.stop(t + 3.1);
  },
  ours(A) { // grognement
    const c = A.ctx, t = c.currentTime + 0.05;
    for (const f of [62, 83]) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), am = c.createOscillator(), ag = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + 0.6); o.frequency.linearRampToValueAtTime(f * 0.85, t + 1.7);
      lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 6;
      am.frequency.value = 23; ag.gain.value = 0.5; am.connect(ag); ag.connect(g.gain);
      o.connect(lp); lp.connect(g); g.connect(A.sfx);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.35); g.gain.setValueAtTime(0.35, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
      o.start(t); am.start(t); o.stop(t + 2); am.stop(t + 2);
    }
    const n = A.noiseSrc(), lp2 = c.createBiquadFilter(), g2 = c.createGain(); lp2.type = 'lowpass'; lp2.frequency.value = 300;
    n.connect(lp2); lp2.connect(g2); g2.connect(A.sfx); A.env(g2, t, 0.3, 0.25, 1.5); n.start(t); n.stop(t + 1.9);
  },
  nuit(A) { const t = A.ctx.currentTime + 0.05; [784, 659.3, 523.3, 392].forEach((f, i) => A.tone('sine', f, t + i * 0.35, 2.2, 0.07, A.sfx, true)); },
  aube(A) {
    const t = A.ctx.currentTime + 0.05;
    [392, 493.9, 587.3, 784].forEach((f, i) => { A.tone('triangle', f, t + i * 0.22, 1.8, 0.07, A.sfx, true); A.tone('sine', f * 2, t + i * 0.22, 1, 0.02, A.sfx, true); });
    for (let i = 0; i < 4; i++) { const o = A.tone('sine', 2600, t + 1.2 + i * 0.12, 0.08, 0.04); o.frequency.exponentialRampToValueAtTime(3400, t + 1.28 + i * 0.12); }
  },
  bell(A, f, t, peak) { [1, 2.76, 5.4, 8.9].forEach((m, i) => A.tone('sine', f * m, t, 3.2 / (i + 1), peak / (i + 1), A.sfx, true)); },
  vote(A) { const t = A.ctx.currentTime + 0.05; SYNTH.bell(A, 196, t, 0.16); SYNTH.bell(A, 196, t + 1.4, 0.13); },
  chrono(A) { const t = A.ctx.currentTime + 0.05; SYNTH.bell(A, 110, t, 0.22); SYNTH.bell(A, 146.8, t + 0.05, 0.1); },
  mort(A) {
    const c = A.ctx, t = c.currentTime + 0.05;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.9);
    o.connect(g); g.connect(A.sfx); g.connect(A.rev); A.env(g, t, 0.01, 0.5, 1.1); o.start(t); o.stop(t + 1.3);
    const n = A.noiseSrc(), lp = c.createBiquadFilter(), g2 = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 180; n.connect(lp); lp.connect(g2); g2.connect(A.sfx); A.env(g2, t, 0.005, 0.3, 0.4); n.start(t); n.stop(t + 0.5);
  },
  tir(A) { // coup de fusil : claquement, souffle, écho dans la vallée
    const c = A.ctx, t = c.currentTime + 0.03;
    const souffle = (d, f, pic, dur) => { const n = A.noiseSrc(), lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f, t + d); lp.frequency.exponentialRampToValueAtTime(Math.max(120, f * .08), t + d + dur); n.connect(lp); lp.connect(g); g.connect(A.sfx); g.connect(A.rev); A.env(g, t + d, 0.002, pic, dur); n.start(t + d); n.stop(t + d + dur + .1); };
    souffle(0, 7000, 0.75, 0.32); souffle(0.32, 1500, 0.2, 0.6); souffle(0.75, 900, 0.1, 0.9);
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.28); o.connect(g); g.connect(A.sfx); A.env(g, t, 0.002, 0.7, 0.35); o.start(t); o.stop(t + 0.5);
  },
  evenement(A) { // roulement + accord mystérieux (carte retournée)
    const c = A.ctx, t = c.currentTime + 0.05;
    for (let i = 0; i < 10; i++) { const n = A.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 180 + i * 8; bp.Q.value = 2; n.connect(bp); bp.connect(g); g.connect(A.sfx); A.env(g, t + i * 0.06, 0.005, 0.18 + i * 0.02, 0.08); n.start(t + i * 0.06); n.stop(t + i * 0.06 + 0.15); }
    [293.7, 349.2, 440, 523.3].forEach((f, i) => { A.tone('triangle', f, t + 0.7 + i * 0.05, 2.2, 0.05, A.sfx, true); A.tone('sine', f * 2, t + 0.7 + i * 0.05, 1.2, 0.015, A.sfx, true); });
  },
  piece(A) { // pièce qui tinte en tournant puis retombe
    const t = A.ctx.currentTime + 0.05;
    for (let i = 0; i < 9; i++) { const d = i * (0.2 - i * 0.012); A.tone('sine', 3800 + (i % 2) * 450, t + d, 0.09, 0.05 - i * 0.004); A.tone('sine', 5100, t + d, 0.05, 0.015); }
    A.tone('sine', 2900, t + 1.45, 0.5, 0.07, A.sfx, true); A.tone('sine', 4350, t + 1.45, 0.35, 0.03, A.sfx, true);
  },
  pointez(A) { // coup de gong + « hit »
    const c = A.ctx, t = c.currentTime + 0.05;
    SYNTH.bell(A, 130.8, t, 0.24);
    const n = A.noiseSrc(), lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900; n.connect(lp); lp.connect(g); g.connect(A.sfx); A.env(g, t, 0.005, 0.35, 0.35); n.start(t); n.stop(t + 0.5);
    [523.3, 659.3, 784].forEach(f => A.tone('sawtooth', f, t, 0.5, 0.03, A.sfx, true));
  },
  victoire(A) {
    const c = A.ctx, t = c.currentTime + 0.05;
    const seq = [[523.3, 0], [523.3, 0.18], [523.3, 0.36], [698.5, 0.56], [880, 1.1], [1046.5, 1.4]];
    for (const [f, d] of seq) {
      for (const det of [1, 1.006]) {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.value = f * det; lp.type = 'lowpass'; lp.frequency.value = 2200;
        o.connect(lp); lp.connect(g); g.connect(A.sfx); g.connect(A.rev);
        A.env(g, t + d, 0.03, 0.06, d >= 1.4 ? 1.6 : 0.3); o.start(t + d); o.stop(t + d + 2);
      }
    }
  },
};
