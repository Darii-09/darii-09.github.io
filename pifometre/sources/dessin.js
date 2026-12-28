/* ═════════ Les œuvres : dessins, textes, émojis et voix ═════════
   Un dessin voyage en traits, pas en image : c'est léger, net partout, et ça se rejoue. Toile de 1000 × 800. */
const TL = 1000, TH = 800, ENCRES = ['#2B0846', '#FF4F8B', '#E5322D', '#FF7417', '#FFC933', '#2FB98A', '#3E8BE0', '#8A5A2B', '#F2B48C', '#9AA0AE', '#FFFFFF'], TAILLES = [6, 14, 34];
const b2 = n => Math.max(0, Math.min(1295, Math.round(n))).toString(36).padStart(2, '0');
const coder = T => JSON.stringify({ d: T.map(t => (t.f ? [t.c, 'f', b2(t.x) + b2(t.y)] : [t.c, t.s, t.p.map(b2).join('')])) });
function decoder(txt) { try { return JSON.parse(txt).d.map(([c, s, p]) => { const n = p.match(/../g).map(x => parseInt(x, 36)); return s === 'f' ? { c, f: 1, x: n[0], y: n[1] } : { c, s, p: n }; }).filter(t => ENCRES[t.c] && (t.f || TAILLES[t.s])); } catch (e) { return []; } }
function trait(c, t, de) { // de : indice du premier point à dessiner
  if (t.f) return remplirZone(c, t.x, t.y, ENCRES[t.c]); const p = t.p; c.strokeStyle = c.fillStyle = ENCRES[t.c]; c.lineWidth = TAILLES[t.s]; c.lineCap = c.lineJoin = 'round';
  if (p.length < 4) { c.beginPath(); c.arc(p[0], p[1], TAILLES[t.s] / 2, 0, 7); c.fill(); return; }
  c.beginPath(); let i = Math.max(0, (de || 0) - 2); c.moveTo(p[i * 2], p[i * 2 + 1]); for (i++; i < p.length / 2; i++) c.lineTo(p[i * 2], p[i * 2 + 1]); c.stroke();
}
function remplirZone(c, x, y, coul) { // pot de peinture
  x = Math.max(0, Math.min(TL - 1, Math.round(x))); y = Math.max(0, Math.min(TH - 1, Math.round(y))); const im = c.getImageData(0, 0, TL, TH), d = new Uint32Array(im.data.buffer), o = im.data, i0 = (y * TL + x) * 4, r = o[i0], v = o[i0 + 1], b = o[i0 + 2], n = parseInt(coul.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255;
  if (Math.abs(r - R) + Math.abs(v - G) + Math.abs(b - B) < 12) return; const neuf = (255 << 24 | B << 16 | G << 8 | R) >>> 0, vu = new Uint8Array(TL * TH), ok = k => !vu[k] && Math.abs(o[k * 4] - r) + Math.abs(o[k * 4 + 1] - v) + Math.abs(o[k * 4 + 2] - b) < 150;
  const pile = [y * TL + x]; while (pile.length) { let k = pile.pop(); if (!ok(k)) continue; const l = k - k % TL, f = l + TL - 1; while (k > l && ok(k - 1)) k--; let h = false, s = false; for (; k <= f && ok(k); k++) { vu[k] = 1; d[k] = neuf; if (k >= TL) { const q = ok(k - TL); if (q && !h) pile.push(k - TL); h = q; } if (k < TL * (TH - 1)) { const q = ok(k + TL); if (q && !s) pile.push(k + TL); s = q; } } }
  c.putImageData(im, 0, 0);
}
function toile() { const cv = document.createElement('canvas'); cv.width = TL; cv.height = TH; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; c.fillRect(0, 0, TL, TH); return [cv, c]; }

/* L'atelier : la toile où l'on dessine. Il survit aux mises à jour de l'écran, et le brouillon à un rechargement. */
const AT = { T: [], c: 0, s: 1, outil: 'trait', cv: null, ctx: null, j: null };
function monterAtelier(zone, j) {
  const [cv, ctx] = toile(); AT.cv = cv; AT.ctx = ctx; if (AT.j !== j) { const b = lireJson('pifometre.brouillon', null); AT.T = b && b.j === j ? decoder(b.d) : []; AT.j = j; AT.outil = 'trait'; AT.c = 0; AT.s = 1; } AT.T.forEach(t => trait(ctx, t));
  cv.className = 'toile'; zone.prepend(cv); let act = null, pid = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * TL, (e.clientY - r.top) / r.height * TH]; };
  const debut = e => { if (pid !== null || (e.button && e.pointerType === 'mouse')) return; if (maRep() && maRep().f) return; e.preventDefault(); const [x, y] = pos(e); if (AT.outil === 'seau') { const t = { c: AT.c, f: 1, x, y }; AT.T.push(t); trait(ctx, t); return fini(); } pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (z) { /* pointeur déjà parti */ } act = { c: AT.outil === 'gomme' ? 10 : AT.c, s: AT.s, p: [x, y] }; AT.T.push(act); trait(ctx, act); };
  const bouge = e => { if (e.pointerId !== pid || !act) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], n = act.p.length / 2; (L.length ? L : [e]).forEach(q => { const [x, y] = pos(q), k = act.p.length; if (Math.hypot(x - act.p[k - 2], y - act.p[k - 1]) >= 4) act.p.push(x, y); }); if (act.p.length / 2 > n) trait(ctx, act, n); };
  const fin = e => { if (e.pointerId !== pid) return; pid = null; act = null; fini(); };
  const fini = () => { garderBrouillon(); majOutils(); };
  cv.addEventListener('pointerdown', debut); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  majOutils();
}
const garderBrouillon = () => ecrireCle('pifometre.brouillon', JSON.stringify({ j: AT.j, d: coder(AT.T) }));
const redessiner = () => { AT.ctx.fillStyle = '#fff'; AT.ctx.fillRect(0, 0, TL, TH); AT.T.forEach(t => trait(AT.ctx, t)); garderBrouillon(); majOutils(); };
A.encre = d => { AT.c = +d.c; if (AT.outil === 'gomme') AT.outil = 'trait'; majOutils(); };
A.outil = d => { AT.outil = AT.outil === d.o ? 'trait' : d.o; majOutils(); };
A.taille = () => { AT.s = (AT.s + 1) % 3; majOutils(); };
A.annuler = () => { AT.T.pop(); redessiner(); };
const hOutils = () => `<div class="encres">${ENCRES.slice(0, 10).map((c, i) => `<button data-a="encre" data-c="${i}" style="--c:${c}" aria-label="Couleur ${i + 1}"></button>`).join('')}</div><div class="outils"><button data-a="taille" aria-label="Épaisseur du trait"><i class="gros"></i></button><button data-a="outil" data-o="gomme" aria-label="Gomme">${ico('gomme')}</button><button data-a="outil" data-o="seau" aria-label="Pot de peinture">${ico('seau')}</button><button data-a="annuler" aria-label="Annuler">${ico('retour')}</button></div>`;
function majOutils() { document.querySelectorAll('[data-a="encre"]').forEach(b => b.classList.toggle('on', +b.dataset.c === AT.c && AT.outil !== 'gomme')); document.querySelectorAll('[data-a="outil"]').forEach(b => { b.classList.toggle('on', b.dataset.o === AT.outil); b.setAttribute('aria-pressed', b.dataset.o === AT.outil); }); const g = document.querySelector('.outils .gros'); if (g) { g.style.width = g.style.height = [8, 15, 26][AT.s] + 'px'; } const a = document.querySelector('[data-a="annuler"]'); if (a) a.disabled = !AT.T.length; }

/* ───────── Les œuvres reçues ───────── */
const OEU = { d: {}, img: {}, vider() { Object.values(this.img).forEach(u => URL.revokeObjectURL(u)); this.d = {}; this.img = {}; } };
function charger(j) { // une seule demande par œuvre, avec quelques essais
  if (j in OEU.d) return; OEU.d[j] = undefined; const code = OL.code; let n = 0;
  const essai = () => Net.oeuvre(code, j).then(v => { if (OL.code !== code) return; if (v == null && ++n < 4) return setTimeout(essai, 500 * n); OEU.d[j] = v == null ? '' : v; render(); }, () => { if (OL.code === code && ++n < 5) setTimeout(essai, 500 * n); else { OEU.d[j] = ''; render(); } });
  essai();
}
function imageDe(j) { if (OEU.img[j]) return OEU.img[j]; const d = OEU.d[j]; if (!d) return ''; OEU.img[j] = 'data:,'; const [cv, c] = toile(); decoder(d).forEach(t => trait(c, t)); cv.toBlob(b => { OEU.img[j] = URL.createObjectURL(b); render(); }); return ''; }
const tailleEmo = d => { const n = graphs(d).length; return Math.min(24, 72 / Math.max(1, n > 4 ? Math.ceil(n / 2) : n)).toFixed(1); };
/* Le contenu d'une réponse, tel qu'il passe dans la télé */
function hOeuvre(x, petit) {
  if (x.direct) return `<div class="o-voix direct"><span>${ico('micro')}</span><b>En direct</b></div>`;
  if (x.ty === 'nous') return `<div class="o-nous">${tete(x.u, 'xl')}</div>`;
  charger(x.j); const d = OEU.d[x.j]; if (d === undefined) return '<div class="o-attente">Ça arrive…</div>'; if (!d) return '<div class="o-attente">Rien à l’écran</div>';
  if (x.ty === 'dessin') { const u = imageDe(x.j); return u && u !== 'data:,' ? `<img class="o-dessin" src="${u}" alt="Un dessin">` : '<div class="o-attente"></div>'; }
  if (x.ty === 'emoji') return `<div class="o-emoji" style="--fs:${tailleEmo(d)}cqw">${esc(d)}</div>`;
  if (x.ty === 'voix') return `<div class="o-voix">${onde(d)}<button class="btn ${petit ? 'mini' : ''}" data-a="ecouter" data-j="${x.j}">${ico('lire')}${petit ? '' : 'Réécouter'}</button></div>`;
  return `<div class="o-texte" style="--fs:${Math.max(4.8, Math.min(12, 74 / Math.sqrt(d.length))).toFixed(1)}cqw"><p>${esc(d)}</p></div>`;
}
if (!('Segmenter' in Intl)) Intl.Segmenter = class { segment(t) { return [...t.matchAll(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu)]; } };

/* ───────── Ce que font les robots ───────── */
function oeuvreRobot(x, p) {
  if (x.ty === 'emoji') { const L = p < 30 ? ['😐', '🥱', '🤏', '🫥', '🐌'] : p < 65 ? ['🙂', '🤔', '👌', '🌤️', '😯'] : ['🤯', '🔥', '🚀', '🎉', '💥']; return Array.from({ length: 2 + Math.round(p / 18) }, () => parmi(L)).join(''); }
  if (x.ty === 'texte') return parmi(p < 20 ? ['Bof. Vraiment un tout petit peu.', 'Presque rien, bip.', 'Zéro, plus une miette.'] : p < 45 ? ['Un peu, mais pas trop.', 'Ça commence à se sentir.', 'Moyen moins.'] : p < 70 ? ['Pas mal du tout, bip bop.', 'Un bon morceau.', 'Plus que la moitié, je crois.'] : ['ÉNORMÉMENT !!!', 'Mes circuits fondent.', 'Plus que tout, ou presque !']);
  // un visage de robot, de plus en plus excité
  const T = [], q = () => alea(16) - 8, L = (c, s, P) => T.push({ c, s, p: P }), rond = (cx, cy, r, c, s) => { const P = []; for (let i = 0; i <= 24; i++) P.push(cx + Math.cos(i / 24 * 6.29) * r + q() / 3, cy + Math.sin(i / 24 * 6.29) * r + q() / 3); L(c, s, P); }, k = 2 + alea(6);
  L(0, 1, [300, 240 + q(), 700, 240 + q(), 700 + q(), 620, 300, 620 + q(), 300, 240]); T.push({ c: k, f: 1, x: 500, y: 580 }); rond(410, 370, 22 + p / 3, 0, 1); rond(590, 370, 22 + p / 3, 0, 1); rond(410, 370, 6, 0, 1); rond(590, 370, 6, 0, 1);
  const B = []; for (let i = 0; i <= 12; i++) B.push(400 + i * 17, 500 + Math.sin(i / 12 * Math.PI) * (p - 40)); L(0, 1, B); L(0, 1, [500, 240, 500 + q(), 150]); rond(500, 135, 14, 1, 1);
  for (let i = 0; i < Math.round(p / 9); i++) { const a = -Math.PI * (i + .5) / Math.max(1, Math.round(p / 9)), r = 330; L(3 + i % 2, 1, [500 + Math.cos(a) * r, 430 + Math.sin(a) * r, 500 + Math.cos(a) * (r + 30 + p / 2), 430 + Math.sin(a) * (r + 30 + p / 2)].map(n => Math.max(5, n))); }
  return coder(T);
}
