/* ═════════ Noyau : état local, affichage, petites aides ═════════ */
'use strict';
const $ = s => document.querySelector(s), A = {};
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plur = (n, un, des) => `${n} ${n > 1 ? des : un}`;
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const et = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1]);
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// Dans Tavlo (voir tavlo.js), la partie et les réglages sont rangés à part : ils ne se mélangent pas à ceux de La Table
const DANS_TAVLO = window.parent !== window && /[?&]tavlo\b/.test(location.search), RANGE = DANS_TAVLO ? 'pifometre.tavlo.' : 'pifometre.';
const CLE = { nom: RANGE + 'nom', sess: RANGE + 'session', hote: RANGE + 'hote', reg: RANGE + 'reglages', perso: 'pifometre.consignes', photo: RANGE + 'photo', muet: 'pifometre.muet' };
const memoire = {};
const lireCle = k => { try { const v = localStorage.getItem(k); return v == null ? (k in memoire ? memoire[k] : null) : v; } catch (e) { return k in memoire ? memoire[k] : null; } };
const ecrireCle = (k, v) => { if (v == null) delete memoire[k]; else memoire[k] = v; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* stockage plein ou interdit : on garde en mémoire */ } };
const lireJson = (k, d) => { try { return JSON.parse(lireCle(k)) || d; } catch (e) { return d; } };
const lireReglages = () => { const r = lireJson(CLE.reg, {}), o = {}; ['manches', 'niveau', 'dessin', 'texte', 'vote', 'voix'].forEach(k => { if (r[k] !== undefined) o[k] = r[k]; }); if (Array.isArray(r.modes)) { const m = r.modes.filter(x => CHOIX_MODES.includes(x)); if (m.length) o.modes = m; } return o; };
const lirePerso = () => { const L = lireJson(CLE.perso, []); return Array.isArray(L) ? L.filter(x => x && x.ph && x.ty).map(x => ({ id: x.id || jeton(), ty: x.ty, ph: x.ph, ok: 1 })) : []; };
const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Ce que cet appareil sait : son rôle, ce que l'hôte publie, ce qu'il a déjà fait à cette étape */
const OL = { role: null, code: '', uid: '', pub: null, priv: null, joueurs: {}, photos: {}, envoi: {}, connecte: true, hote: '' };
const U = { ecran: 'accueil', nom: lireCle(CLE.nom) || '', code: '', err: '', dial: null, occupe: false };
const hote = () => OL.role === 'hote';
const PUB = () => OL.pub, moi = () => OL.pub && jp(OL.uid);
const jp = id => { const x = OL.pub && OL.pub.js.find(j => j[0] === id); return x ? { id: x[0], nom: x[1], c: x[2], pts: x[3], robot: x[4] } : null; };
const nomDe = id => { const j = jp(id); return j ? (id === OL.uid ? 'Toi' : j.nom) : '?'; }, vraiNom = id => { const j = jp(id); if (j) return j.nom; const a = OL.pub && (OL.pub.anc || []).find(x => x[0] === id); return a ? a[1] : 'quelqu’un'; };
const COUL = ['#8CE8C4', '#FF7417', '#FFC933', '#B79BFF', '#FF4F8B', '#7FC4FF', '#FFF7EC', '#C6F06B', '#FFB08A', '#5FE0E0', '#FF9BD0', '#E3BE94'];

/* ───────── Affichage ─────────
   Un écran = une clé, une coquille HTML et des cases (data-s) qui changent seules. Tant que la clé ne bouge pas,
   la coquille reste en place : on ne perd ni le dessin en cours, ni le texte, ni une animation. */
let cleVue = null, prevu = false, demonter = null;
function render() { if (!prevu) { prevu = true; queueMicrotask(() => { prevu = false; afficher(); }); } }
// Un « ? » ou un « ! » ne passe jamais seul à la ligne
const typo = h => h.replace(/(<p[^>]*>)([^<]+)/g, (_, a, t) => a + t.replace(/([^\s]+) ([?!:;»])/g, '<span class="nw">$1 $2</span>'));
function afficher() {
  const v = vue(), app = $('#app');
  if (v.c !== cleVue) {
    if (demonter) { const f = demonter; demonter = null; f(); }
    cleVue = v.c; app.className = v.cls || ''; app.innerHTML = typo(v.h); app.scrollTop = 0; remplir(v, true); demonter = (v.m && v.m()) || null;
  } else remplir(v);
  document.body.classList.toggle('barree', !!v.barre); $('#barre').hidden = !v.barre;
  chronos(); majDialogue(); if (!$('#chat').hidden) majChat(); majBadge();
}
function remplir(v) { for (const [k, h] of Object.entries(v.s || {})) { const e = document.querySelector(`#app [data-s="${k}"]`); if (e && e.__h !== h) { e.__h = h; e.innerHTML = typo(h); } } }
const case_ = (n, cls, t = 'div') => `<${t} data-s="${n}" class="${cls || ''}"></${t}>`;
function chronos() {
  const e = OL.pub && OL.pub.e; document.querySelectorAll('[data-chrono]').forEach(x => { if (!e || !e.fin || ['intro', 'bilan'].includes(e.t)) { x.textContent = e && ['creer', 'devine', 'galerie', 'duel', 'prix', 'scene'].includes(e.t) ? 'Temps libre' : ''; x.classList.add('libre'); return; } const r = e.fin - maintenant(); x.classList.remove('libre'); x.textContent = mmss(r); x.classList.toggle('vite', r < 10000 && r > 0); });
}
setInterval(() => { chronos(); if (OL.role) finDuTemps(); }, 250);

/* ───────── Boîtes de dialogue et messages ───────── */
let DIAL = null;
function ouvrirDial(d) { DIAL = d; const e = $('#dial'); e.hidden = false; e.__h = null; majDialogue(); const b = e.querySelector('button, input'); if (b) b.focus({ preventScroll: true }); }
A.fermerDial = () => { DIAL = null; $('#dial').hidden = true; $('#dial').innerHTML = ''; };
function majDialogue() { if (!DIAL) return; const e = $('#dial'), h = `<div class="feuille" role="dialog" aria-modal="true" aria-label="${esc(DIAL.titre)}"><h2>${esc(DIAL.titre)}</h2><div class="corps">${typo(DIAL.vue())}</div><div class="actions">${(DIAL.boutons || [{ t: 'Fermer', a: 'fermerDial' }]).map(b => `<button class="btn ${b.c || 's'}" data-a="${b.a}" ${Object.entries(b.d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(b.t)}</button>`).join('')}</div></div>`; if (e.__h !== h) { const y = e.querySelector('.corps') ? e.querySelector('.corps').scrollTop : 0, f = document.activeElement && document.activeElement.id; e.__h = h; e.innerHTML = h; e.querySelector('.corps').scrollTop = y; if (f) { const i = document.getElementById(f); if (i) i.focus({ preventScroll: true }); } } }
let toastT = 0;
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3600); }

/* ───────── Dessins du jeu : cadran, lunettes à faux nez, télé ───────── */
const V = '#4A1470', O = '#FF7417', K = '#FF4F8B', Y = '#FFC933', M = '#8CE8C4', W = '#FFF7EC', D = '#2B0846', VC = '#6A2A98';
const pt = (cx, cy, r, v) => [cx + r * Math.cos(Math.PI * (1 - v / 100)), cy - r * Math.sin(Math.PI * (1 - v / 100))].map(n => +n.toFixed(1));
const arc = (cx, cy, r, a, b) => `M${pt(cx, cy, r, a)} A${r} ${r} 0 0 1 ${pt(cx, cy, r, b)}`;
const part = (cx, cy, r1, r2, a, b) => `M${pt(cx, cy, r2, a)} A${r2} ${r2} 0 0 1 ${pt(cx, cy, r2, b)} L${pt(cx, cy, r1, b)} A${r1} ${r1} 0 0 0 ${pt(cx, cy, r1, a)}Z`;
const fleche = (cx, cy, L, v, f = K) => `<g transform="translate(${cx} ${cy})"><g class="fleche" style="transform:rotate(${-180 + 1.8 * v}deg)"><path d="M0 -6 L${L - 26} -4 L${L - 28} -13 L${L} 0 L${L - 28} 13 L${L - 26} 4 L0 6Z" fill="${f}" stroke="${V}" stroke-width="3" stroke-linejoin="round"/></g></g>`;
const pif = (cx, cy, k) => `<g transform="translate(${cx} ${cy}) scale(${k})" stroke-linejoin="round" stroke-linecap="round"><path d="M-7 -26 C-8 -8 -30 -6 -29 12 C-28 27 -14 27 -9 21 C-4 28 4 28 9 21 C14 27 28 27 29 12 C30 -6 8 -8 7 -26Z" fill="#FF9A62"/><path d="M-16 14 q3 -5 7 0 M9 14 q4 -5 7 0" fill="none" stroke="${D}" stroke-width="4"/><path d="M0 24 C-10 16 -30 18 -46 34 C-34 44 -12 44 0 34 C12 44 34 44 46 34 C30 18 10 16 0 24Z" fill="${D}"/>${[-25, 25].map(x => `<circle cx="${x}" cy="-24" r="18" fill="#fff" stroke="${D}" stroke-width="6"/><circle class="oeil" cx="${x + 4}" cy="-27" r="5.5" fill="${D}"/>`).join('')}<path d="M-8 -28 q8 -7 16 0" fill="none" stroke="${D}" stroke-width="6"/></g>`;
const T = (x, y, t, s, f = V, fam = 'Figtree', w = 800, x2 = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${fam}, sans-serif" font-weight="${w}" font-size="${s}" fill="${f}" ${x2}>${esc(t)}</text>`;
const vumetre = (cx, cy, R, L) => `<path d="${arc(cx, cy, R, 0, 100)}" fill="none" stroke="${V}" stroke-width="5"/><path d="${arc(cx, cy, R - 13, 0, 70)}" fill="none" stroke="${Y}" stroke-width="14"/><path d="${arc(cx, cy, R - 13, 70, 100)}" fill="none" stroke="${K}" stroke-width="14"/>${Array.from({ length: 21 }, (_, i) => `<path d="M${pt(cx, cy, R + (i % 5 ? 8 : 14), i * 5)} L${pt(cx, cy, R, i * 5)}" stroke="${V}" stroke-width="${i % 5 ? 3 : 5}" stroke-linecap="round"/>`).join('')}${(L || [0, 25, 50, 75, 100]).map(n => { const [x, y] = pt(cx, cy, R - 37, n === 0 ? 4 : n === 100 ? 96 : n); return T(x, y + 6, n, 18, V, 'Shrikhand', 400); }).join('')}`;
const teleSvg = v => `<svg viewBox="0 40 390 420" class="tele-logo" role="img" aria-label="Une vieille télé avec un cadran de 0 à 100"><path d="M82 426 l-16 28 M308 426 l16 28" stroke="${Y}" stroke-width="10" stroke-linecap="round"/><path d="M187 126 L129 64 M203 126 L253 52" stroke="${Y}" stroke-width="6" stroke-linecap="round"/><circle cx="129" cy="64" r="9" fill="${K}"/><circle cx="253" cy="52" r="9" fill="${K}"/><rect x="22" y="126" width="346" height="300" rx="44" fill="${O}"/><rect x="33" y="137" width="324" height="278" rx="36" fill="${K}"/><rect x="43" y="147" width="304" height="258" rx="30" fill="${W}"/>${vumetre(195, 352, 122)}${fleche(195, 352, 126, v)}${pif(195, 360, 1.02)}</svg>`;
const tele = (h, cls = '') => `<div class="tele ${cls}"><div class="ecran">${h}</div></div>`;
const IC = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', retour: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/>', ok: '<path d="M5 13l4 4L19 7"/>', crayon: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', micro: '<path d="M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3"/>', stop: '<path d="M7 7h10v10H7z" fill="currentColor"/>', lire: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', gomme: '<path d="M8 20L3 15 14 4l6 6-10 10zM8 9l7 7M8 20h13"/>', seau: '<path d="M11 3l9 9-8 8a2 2 0 01-3 0l-6-6a2 2 0 010-3zM4 12h15M21 15c1.500 2 2 3 2 4a2 2 0 01-4 0c0-1 .5-2 2-4z"/>', muet: '<path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/>', son: '<path d="M4 9h4l5-4v14l-5-4H4zM17 8a5 5 0 010 8M19 5a9 9 0 010 14"/>', plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>', croix: '<path d="M6 6l12 12M18 6L6 18"/>', photo: '<path d="M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z"/>', suite: '<path d="M5 12h13M13 6l6 6-6 6"/>', partage: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>', tele: '<path d="M4 8h16v11H4zM8 3l4 5 4-5"/>', enregistrer: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', couronne: '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z" fill="currentColor"/>', robot: '<path d="M5 9h14v10H5zM12 5v4M9 13v2M15 13v2"/>',
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* La tête d'un joueur : sa photo, ou son prénom sur sa couleur */
const court = n => (n.length > 7 ? n.slice(0, 6) + '.' : n);
function tete(id, cls = '') {
  const j = jp(id); if (!j) return ''; const u = photoDe(id), n = nomDe(id), off = !j.robot && OL.joueurs[id] && OL.joueurs[id].en === false;
  return `<span class="tete ${cls} ${off ? 'absent' : ''}" style="--c:${COUL[j.c % 12]};--t:${Math.min(1, 4.6 / court(n).length)}">${u ? `<img src="${u}" alt="${esc(n)}">` : `<span>${esc(court(n))}</span>`}</span>`;
}

/* ───────── Événements ───────── */
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return;
  deverrouillerSon(); const f = A[b.dataset.a]; if (f) f(b.dataset, b, ev);
});
document.addEventListener('submit', ev => { const f = ev.target.closest('form[data-f]'); if (f) { ev.preventDefault(); A[f.dataset.f](f.dataset, f); } });
document.addEventListener('input', ev => { const e = ev.target, f = e.dataset && e.dataset.i; if (f && A[f]) A[f](e.value, e); });
document.addEventListener('change', ev => { const e = ev.target, f = e.dataset && e.dataset.ch; if (f && A[f]) A[f](e.dataset, e); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (DIAL && !DIAL.ferme) A.fermerDial(); else if (!$('#chat').hidden) A.chatFermer(); } });
let veille = null;
async function garderAllume() { try { if (OL.role && !veille && document.visibilityState === 'visible' && navigator.wakeLock) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } } catch (e) { veille = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { garderAllume(); if (hote()) battre(); render(); } });
