/* ═════════ Le cadran : pour voter avec le doigt, et pour le reveal ═════════ */
const CD = { cle: '', v: 50, touche: false };
function hCadran(cle, depart, lab) { // lab : [gauche, droite] pour la manche finale
  if (CD.cle !== cle) Object.assign(CD, { cle, v: depart == null ? 50 : depart, touche: depart != null });
  return `<div class="cadran" role="slider" tabindex="0" aria-label="Ton chiffre" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${CD.v}"><svg viewBox="0 0 390 224"><path d="${part(195, 200, 62, 150, 0, 100)}" fill="${VC}"/><path class="plein" fill="${K}"/>${T(27, 198, 0, 16, W)}${T(195, 34, 50, 16, W)}${T(364, 198, 100, 16, W)}<path class="tige" stroke="${W}" stroke-width="7"/><g class="bouton"><circle r="27" fill="${W}"/><circle r="17" fill="${O}"/></g><circle cx="195" cy="200" r="56" fill="${V}"/><text class="val" x="195" y="203" text-anchor="middle" font-family="Shrikhand, serif" font-size="34" fill="${Y}"></text></svg>${lab ? `<div class="bouts"><span>${esc(lab[0])}</span><span>${esc(lab[1])}</span></div>` : ''}</div>`;
}
function placerCadran() {
  const z = $('.cadran'); if (!z) return; const v = CD.v, [x, y] = pt(195, 200, 106, v); z.querySelector('.plein').setAttribute('d', v ? part(195, 200, 62, 150, 0, v) : ''); z.querySelector('.tige').setAttribute('d', `M195 200 L${x} ${y}`); z.querySelector('.bouton').setAttribute('transform', `translate(${x} ${y})`); z.querySelector('.val').textContent = v + ' %'; z.setAttribute('aria-valuenow', v);
  document.querySelectorAll('[data-pct]').forEach(e => { e.textContent = v + ' %'; });
}
function monterCadran() {
  const z = $('.cadran'); if (!z) return; const svg = z.querySelector('svg'); let pid = null; const fige = () => { const r = maRep(); return !!(r && r.v != null && !z.dataset.libre); };
  const lire = e => { const r = svg.getBoundingClientRect(), k = 390 / r.width, x = (e.clientX - r.left) * k - 195, y = 200 - (e.clientY - r.top) * k; if (Math.hypot(x, y) < 14) return; let a = Math.atan2(Math.max(y, 0), x); if (y < 0) a = x > 0 ? 0 : Math.PI; const v = Math.round(100 * (1 - a / Math.PI)); if (v !== CD.v) { if (Math.floor(v / 10) !== Math.floor(CD.v / 10)) try { navigator.vibrate(4); } catch (q) { /* pas de vibreur */ } CD.v = v; CD.touche = true; placerCadran(); } };
  z.addEventListener('pointerdown', e => { if (fige()) return; pid = e.pointerId; try { z.setPointerCapture(pid); } catch (q) { /* pointeur déjà parti */ } z.classList.add('tenu'); lire(e); });
  z.addEventListener('pointermove', e => { if (e.pointerId === pid) lire(e); }); const fin = e => { if (e.pointerId === pid) { pid = null; z.classList.remove('tenu'); } }; z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
  z.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!d || fige()) return; e.preventDefault(); CD.v = Math.max(0, Math.min(100, CD.v + d)); CD.touche = true; placerCadran(); });
  placerCadran();
}

/* Le reveal : les votes de tous se posent autour du cadran, puis la flèche hésite et s'arrête sur le vrai chiffre */
function placerVotes(L) { // [{u, v}] → évite que deux têtes se chevauchent
  const pos = [], R = [142, 176, 210], libre = (x, y) => x > 18 && x < 372 && y > 18 && y < 236 && pos.every(p => Math.hypot(p.x - x, p.y - y) > 35.5);
  [...L].sort((a, b) => a.v - b.v).forEach(q => { let b = null; for (let d = 0; d <= 40 && !b; d += 2) for (const r of R) { for (const s of d ? [d, -d] : [0]) { const a = Math.max(0, Math.min(100, q.v + s)), [x, y] = pt(195, 236, r, a); if (libre(x, y)) { b = { x, y }; break; } } if (b) break; } pos.push(Object.assign({ u: q.u, v: q.v }, b || { x: 195, y: 20 })); }); return pos;
}
function hReveal(x, lab) {
  const L = placerVotes(Object.entries(x.v).map(([u, v]) => ({ u, v }))), haut = Math.max(0, Math.min(...L.map(p => p.y), 90) - 24);
  const tetes = L.map((p, i) => { const j = jp(p.u); if (!j) return ''; const ph = photoDe(p.u), a = pt(195, 236, 116, p.v), nn = nomDe(p.u), n = nn.length > 6 ? nn.slice(0, 5) + '.' : nn, ec = Math.abs(p.v - x.p), c = COUL[j.c % 12];
    return `<g class="vote ${ec <= 2 ? 'pile' : ec <= 10 ? 'pres' : ''}" style="--i:${i}"><path d="M${a} L${p.x} ${p.y}" stroke="${c}" stroke-width="3"/><g transform="translate(${p.x} ${p.y})"><g class="pin"><circle class="halo" r="21" fill="${Y}"/><circle r="17" fill="${c}"/>${ph ? `<image href="${ph}" x="-15" y="-15" width="30" height="30" clip-path="url(#rond15)" preserveAspectRatio="xMidYMid slice"/>` : T(0, 4.5, n, Math.min(13.5, 62 / n.length))}</g></g></g>`; }).join('');
  return `<svg class="reveal" viewBox="0 ${haut} 390 ${290 - haut}" role="img" aria-label="Le vrai chiffre était ${x.p} %"><defs><clipPath id="rond15"><circle r="15"/></clipPath></defs><path d="${part(195, 236, 0, 118, 0, 100)}" fill="${W}"/>${vumetre(195, 236, 100, [0, 50, 100])}${tetes}${fleche(195, 236, 112, 0)}${pif(195, 242, .85)}</svg>${lab ? `<div class="bouts sous"><span>${esc(lab[0])}</span><span>${esc(lab[1])}</span></div>` : ''}`;
}
const T_FLECHE = [1300, 3000]; // la flèche part après 1,3 s et met 3 s à se poser
function animerReveal(p, t0) {
  const f = $('.reveal .fleche'), z = $('#app'); if (!f) return; const a = v => `rotate(${-180 + 1.8 * v}deg)`, ec = maintenant() - t0; const poser = () => { f.style.transform = a(p); z.classList.add('dit'); };
  if (reduit() || ec > T_FLECHE[0] + T_FLECHE[1]) return poser(); const lim = v => Math.max(0, Math.min(100, v)), s = p > 50 ? 1 : -1;
  const an = f.animate([{ transform: a(0), offset: 0, easing: 'ease-in-out' }, { transform: a(lim(p + 26)), offset: .28, easing: 'ease-in-out' }, { transform: a(lim(p - 20)), offset: .52, easing: 'ease-in-out' }, { transform: a(lim(p + 9 * s)), offset: .72, easing: 'ease-in-out' }, { transform: a(lim(p - 4 * s)), offset: .87, easing: 'ease-out' }, { transform: a(p), offset: 1 }], { duration: T_FLECHE[1], delay: T_FLECHE[0], fill: 'both' });
  an.currentTime = Math.max(0, ec); const m = setTimeout(poser, Math.max(0, T_FLECHE[0] + T_FLECHE[1] - ec)); return () => { clearTimeout(m); an.cancel(); z.classList.remove('dit'); };
}
