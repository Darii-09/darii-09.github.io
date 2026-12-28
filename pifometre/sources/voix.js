/* ═════════ La voix ═════════
   Chaque navigateur enregistre dans son propre format. On convertit donc tout en son simple (16 kHz, compressé sur 4 bits,
   environ 100 Ko pour 10 secondes) : un iPhone relit ainsi ce qu'un Android a enregistré, et l'inverse. */
const HZ = 16000, VOIX_MAX = 10;
const PASADP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IDXADP = [-1, -1, -1, -1, 2, 4, 6, 8];
const avancerAdp = (e, n) => { const s = PASADP[e.i]; let d = s >> 3; if (n & 4) d += s; if (n & 2) d += s >> 1; if (n & 1) d += s >> 2; e.p = Math.max(-32768, Math.min(32767, e.p + (n & 8 ? -d : d))); e.i = Math.max(0, Math.min(88, e.i + IDXADP[n & 7])); return e.p; };
function coderSon(f) { // Float32 → texte
  let max = .02; for (const x of f) max = Math.max(max, Math.abs(x)); const g = Math.min(6, .92 / max) * 32767, e = { p: 0, i: 0 }, o = new Uint8Array(Math.ceil(f.length / 2));
  for (let k = 0; k < f.length; k++) { let d = f[k] * g - e.p, s = PASADP[e.i], n = d < 0 ? 8 : 0; d = Math.abs(d); if (d >= s) { n |= 4; d -= s; } s >>= 1; if (d >= s) { n |= 2; d -= s; } s >>= 1; if (d >= s) n |= 1; avancerAdp(e, n); o[k >> 1] |= k & 1 ? n << 4 : n; }
  let t = ''; for (let k = 0; k < o.length; k += 8190) t += String.fromCharCode(...o.subarray(k, k + 8190)); return 'v1:' + btoa(t);
}
const SONS = {};
function decoderSon(t) { // texte → adresse d'un fichier WAV, et les barres de l'onde
  const cle = t.length + t.slice(-40); if (SONS[cle]) return SONS[cle]; let b; try { b = atob(t.slice(3)); } catch (e) { b = ''; } const n = b.length * 2, w = new DataView(new ArrayBuffer(44 + n * 2)), e = { p: 0, i: 0 }, B = new Array(36).fill(0);
  const mot = (p, s) => [...s].forEach((c, i) => w.setUint8(p + i, c.charCodeAt(0))); mot(0, 'RIFF'); w.setUint32(4, 36 + n * 2, true); mot(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 1, true); w.setUint32(24, HZ, true); w.setUint32(28, HZ * 2, true); w.setUint16(32, 2, true); w.setUint16(34, 16, true); mot(36, 'data'); w.setUint32(40, n * 2, true);
  for (let k = 0; k < n; k++) { const x = b.charCodeAt(k >> 1), v = avancerAdp(e, k & 1 ? x >> 4 : x & 15); w.setInt16(44 + k * 2, v, true); const q = Math.min(35, Math.floor(k / n * 36)); B[q] = Math.max(B[q], Math.abs(v)); }
  return (SONS[cle] = { url: URL.createObjectURL(new Blob([w.buffer], { type: 'audio/wav' })), B: B.map(x => x / 32768), s: n / HZ });
}
const onde = t => `<svg class="onde" viewBox="0 0 216 70" aria-hidden="true">${decoderSon(t).B.map((h, i) => { const y = Math.max(5, h * 66); return `<rect x="${i * 6 + 1}" y="${(35 - y / 2).toFixed(1)}" width="4" height="${y.toFixed(1)}" rx="2"/>`; }).join('')}</svg>`;

/* Lecture : un seul lecteur, débloqué au premier toucher (les téléphones refusent un son sans geste) */
let lecteur = null, debloque = false; const muet = () => lireCle(CLE.muet) === '1';
function deverrouillerSon() { if (debloque) return; debloque = true; try { lecteur = lecteur || new Audio(); lecteur.src = decoderSon('v1:' + btoa('\0\0\0\0\0\0\0\0')).url; lecteur.play().catch(() => { debloque = false; }); } catch (e) { debloque = false; } }
function jouerSon(t, force) { if (!t || !/^v1:/.test(t) || (muet() && !force)) return; try { lecteur = lecteur || new Audio(); lecteur.src = decoderSon(t).url; lecteur.play().then(() => { document.body.classList.add('parle'); }).catch(() => { document.body.classList.remove('parle'); }); lecteur.onended = lecteur.onpause = () => document.body.classList.remove('parle'); } catch (e) { /* lecture refusée : le bouton reste là */ } }
const arreterSon = () => { if (lecteur) lecteur.pause(); };
A.ecouter = d => jouerSon(d.j === 'moi' ? VX.d : OEU.d[d.j], true);
A.muet = () => { ecrireCle(CLE.muet, muet() ? null : '1'); if (muet()) arreterSon(); render(); };

/* Enregistrement */
const VX = { j: null, d: '', etat: 'pret', t0: 0, err: '' }; let enreg = null;
function preparerVoix(j) { if (VX.j !== j) { arreterEnreg(true); Object.assign(VX, { j, d: '', etat: 'pret', err: '' }); } }
function arreterEnreg(jeter) { if (!enreg) return; const e = enreg; if (jeter) e.jeter = true; clearTimeout(e.fin); try { if (e.m.state !== 'inactive') e.m.stop(); } catch (z) { /* déjà arrêté */ } e.flux.getTracks().forEach(t => t.stop()); }
A.enregistrer = async () => {
  if (VX.etat === 'rec') return arreterEnreg(); if (VX.etat !== 'pret' && VX.etat !== 'fait') return; arreterSon(); const j = VX.j; VX.etat = 'demande'; VX.err = ''; render();
  try {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw { name: 'absent' };
    const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (VX.j !== j) { flux.getTracks().forEach(t => t.stop()); return; }
    const m = new MediaRecorder(flux), L = [], moiE = { m, flux, jeter: false }; enreg = moiE; m.ondataavailable = e => { if (e.data.size) L.push(e.data); };
    m.onstop = async () => {
      flux.getTracks().forEach(t => t.stop()); if (enreg === moiE) enreg = null; if (moiE.jeter || VX.j !== j) return; VX.etat = 'calcul'; render();
      try {
        const C = window.AudioContext || window.webkitAudioContext, ctx = new C(), brut = await new Blob(L, { type: m.mimeType }).arrayBuffer(), a = await new Promise((ok, non) => { const r = ctx.decodeAudioData(brut, ok, non); if (r && r.catch) r.catch(non); }); ctx.close().catch(() => {});
        const n = Math.min(Math.floor(a.duration * HZ), HZ * VOIX_MAX), off = new OfflineAudioContext(1, Math.max(1, n), HZ), s = off.createBufferSource(); s.buffer = a; s.connect(off.destination); s.start(); const r = await off.startRendering(), f = r.getChannelData(0);
        let max = 0; for (const x of f) max = Math.max(max, Math.abs(x)); if (n < HZ * .3) throw { court: 1 }; if (max < .002) throw { vide: 1 };
        VX.d = coderSon(f); VX.etat = 'fait'; ecrireCle('pifometre.brouillon', JSON.stringify({ j, v: VX.d })); if (VX.attend) { const g = VX.attend; VX.attend = null; g(); }
      } catch (e) { VX.etat = VX.d ? 'fait' : 'pret'; VX.err = e && e.vide ? 'Le micro n’a rien capté. Si tu es en appel sur ce téléphone, l’appel garde le micro pour lui.' : e && e.court ? 'Trop court ! Garde le micro ouvert un peu plus longtemps.' : 'L’enregistrement n’a pas marché. Réessaie.'; if (VX.attend) { VX.attend(); VX.attend = null; } } render();
    };
    m.start(); VX.t0 = Date.now(); VX.etat = 'rec'; moiE.fin = setTimeout(() => arreterEnreg(), VOIX_MAX * 1000); render();
  } catch (e) { enreg = null; VX.etat = VX.d ? 'fait' : 'pret'; VX.err = e && e.name === 'NotAllowedError' ? 'Le micro est bloqué. Autorise-le pour ce site dans les réglages de ton navigateur.' : e && e.name === 'absent' ? 'Ce navigateur n’a pas accès au micro. Ouvre le lien dans Safari ou Chrome.' : 'Le micro est occupé, sans doute par ton appel. Demande à l’hôte de passer la voix « En direct ».'; render(); }
};
