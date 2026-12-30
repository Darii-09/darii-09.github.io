/* ═════════ État, sauvegarde, médias et rendu ═════════ */
// Dans Tavlo (voir tavlo.js), la partie et les réglages sont rangés à part : ils ne se mélangent pas à ceux de La Table
const DANS_TAVLO = window.parent !== window && /[?&]tavlo\b/.test(location.search), RANGE = DANS_TAVLO ? 'loupgarou.tavlo.' : 'loupgarou.';
const KEY = RANGE + 'soiree', KEY_PREF = RANGE + 'reglages', KEY_OL = RANGE + 'enligne', KEY_NOM = RANGE + 'nom';
function defaultSetup() { return { prevu: null, rythme: 'normal', mini: 'gains', votes: 'visible', finir: 'rapide', mot: true, cachee: false, wolves: 1, wolvesAuto: true, roles: { voyante: 1, sorciere: 1, chasseur: 1, cupidon: 1 }, mode: 'clair', capitaine: true, garde: false, events: { on: false, off: {}, noRepeat: true } }; }
function defaultSettings() { return { amb: true, mus: true, ambVol: 0.7, musVol: 0.45 }; }

const S = {
  screen: 'home', soiree: null, players: [], attente: [], setup: defaultSetup(), game: null, settings: defaultSettings(),
  media: { images: {}, sounds: {}, originals: {}, crops: {} }, comps: [],
  ui: { dialog: null, toast: null, soundPanel: false, showRoles: false, pick: null, villageInput: '' },
};
const lireJson = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const ecrire = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } };

const Store = {
  t: null,
  save() { clearTimeout(this.t); this.t = setTimeout(() => this.now(), 300); },
  now() {
    clearTimeout(this.t);
    ecrire(KEY_PREF, { setup: S.setup, settings: S.settings, comps: S.comps });
    if (S.soiree) ecrire(KEY, { soiree: S.soiree, players: S.players, attente: S.attente, game: S.game });
  },
  load() {
    const p = lireJson(KEY_PREF), s = lireJson(KEY);
    if (p) { S.setup = Object.assign(defaultSetup(), p.setup); S.settings = Object.assign(defaultSettings(), p.settings); S.comps = Array.isArray(p.comps) ? p.comps : []; }
    if (s && s.soiree) { S.soiree = s.soiree; S.players = s.players || []; S.attente = s.attente || []; S.game = s.game || null; }
  },
  oublier() { clearTimeout(this.t); S.soiree = null; S.players = []; S.attente = []; S.game = null; ecrire(KEY, null); },
};
window.addEventListener('pagehide', () => { if (OL.role !== 'invite') Store.now(); });

/* ───────── Médias : images et sons, gardés dans ce navigateur ───────── */
const Media = {
  db: undefined, urls: {}, mem: {},
  ouvrir() {
    if (this.db !== undefined) return Promise.resolve(this.db);
    return new Promise(ok => {
      let r; try { r = indexedDB.open('loupgarou', 1); } catch (e) { this.db = null; return ok(null); }
      r.onupgradeneeded = () => { r.result.createObjectStore('blobs'); r.result.createObjectStore('meta'); };
      r.onsuccess = () => { this.db = r.result; ok(this.db); };
      r.onerror = r.onblocked = () => { this.db = null; ok(null); };
    });
  },
  async op(store, mode, fn) {
    const db = await this.ouvrir(); if (!db) return undefined;
    return new Promise((ok, non) => { const t = db.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => non(t.error || new Error('stockage')); });
  },
  async put(blob, id) {
    id = id || uid() + uid();
    // On garde les octets plutôt que le Blob : certains Safari perdent les Blobs rangés dans la base
    const a = await blob.arrayBuffer();
    try { await this.op('blobs', 'readwrite', s => s.put({ type: blob.type, a }, id)); } catch (e) { /* gardé en mémoire seulement */ }
    this.mem[id] = blob; this.url(id); return id;
  },
  async blob(id) {
    if (this.mem[id]) return this.mem[id];
    const r = await this.op('blobs', 'readonly', s => s.get(id)).catch(() => null);
    if (!r) throw new Error('absent');
    return new Blob([r.a], { type: r.type });
  },
  url(id) { if (!this.urls[id] && this.mem[id]) { this.urls[id] = URL.createObjectURL(this.mem[id]); } return this.urls[id] || null; },
  async charger(id) { if (!this.urls[id]) { this.mem[id] = await this.blob(id); this.url(id); } },
  async del(id) { if (this.urls[id]) URL.revokeObjectURL(this.urls[id]); delete this.urls[id]; delete this.mem[id]; await this.op('blobs', 'readwrite', s => s.delete(id)).catch(() => {}); },
  sauver() { const m = clone(S.media); return this.op('meta', 'readwrite', s => s.put(m, 'media')).catch(() => {}); },
  async demarrer() {
    const m = await this.op('meta', 'readonly', s => s.get('media')).catch(() => null);
    if (m) S.media = Object.assign({ images: {}, sounds: {}, originals: {}, crops: {} }, m);
    for (const [k, id] of Object.entries(S.media.images)) { try { await this.charger(id); } catch (e) { delete S.media.images[k]; } }
    try { if (Object.keys(S.media.images).length && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    render();
  },
};
// Même forme que dans la V4, pour réutiliser l'import et le recadrage
const Cap = { assets: { upload: async b => ({ id: await Media.put(b) }), delete: id => Media.del(id) } };
function saveMedia() { Media.sauver(); if (typeof imagesChangees === 'function') imagesChangees(); }

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function icon(name, cls) { return `<svg class="ico ${cls || ''}" viewBox="0 0 512 512" aria-hidden="true">${ICONS[name] || ICONS.moon}</svg>`; }
// Invité : les images envoyées par le narrateur. Narrateur : les siennes.
function imgUrl(roleId) { const a = OL.role === 'invite' || (OL.role === 'hote' && S.soiree && S.soiree.herite) ? OL.imgs[roleId] : S.media.images[roleId]; return a ? Media.urls[a] || null : null; }
function roleArt(roleId, cls) {
  const u = imgUrl(roleId);
  if (u) return `<img src="${esc(u)}" alt="" class="rart ${cls || ''}" draggable="false">`;
  return icon(ROLE[roleId] ? ROLE[roleId].icon : 'moon', cls);
}
function plural(n, one, many) { return n + ' ' + (n > 1 ? many : one); }
function fmtTime(ms) { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/* ───────── Rendu ───────── */
let renderQueued = false, dernierHtml = null, dernierePage = '';
function render() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; doRender(); });
}
// Un onglet caché ne dessine plus : on garde quand même l'état à jour pour les autres téléphones
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderQueued = false; render(); } });
function doRender() {
  if (S.ui.tient) { S.ui.enRetard = true; return; } // carte maintenue sous le doigt : on ne touche à rien
  const app = document.getElementById('app');
  const phase = currentPhaseClass();
  S.phone = isPhone();
  document.body.className = phase + ' scr-' + S.screen + (dock() ? ' dock' : '') + (S.phone ? ' phone' + (innerWidth > innerHeight ? ' land' : ' port') : '');
  mountDecor();
  const vues = { home: viewHome, village: viewVillage, rejoindre: viewRejoindre, salon: viewSalon, setup: viewSetup, game: viewGame, end: viewEnd, present: viewPresent, settings: viewSettings, joueur: viewJoueur };
  const html = (S.ui.occupe ? viewOccupe() : (vues[S.screen] || viewHome)()) + viewDialog() + viewCrop() + viewToast();
  if (html !== dernierHtml) {
    const page = S.screen + '|' + (S.game ? S.game.stepKey : '') + '|' + (OL.pub ? OL.pub.pas : '');
    const keep = {};
    app.querySelectorAll('[data-keep-scroll]').forEach(el => { keep[el.dataset.keepScroll] = el.scrollTop; });
    if (page !== dernierePage) { delete keep.center; delete keep.joueur; dernierePage = page; }
    const act = document.activeElement, focus = act && act.id && { id: act.id, a: act.selectionStart, b: act.selectionEnd };
    app.innerHTML = html; dernierHtml = html;
    app.querySelectorAll('[data-keep-scroll]').forEach(el => { if (keep[el.dataset.keepScroll] != null) el.scrollTop = keep[el.dataset.keepScroll]; });
    if (focus) { const f = document.getElementById(focus.id); if (f && f !== document.activeElement) { f.focus({ preventScroll: true }); try { f.setSelectionRange(focus.a, focus.b); } catch (e) {} } }
  }
  afterRender();
}
function currentPhaseClass() {
  if (S.screen === 'joueur') { const p = OL.pub; return 'phase-' + (p && p.sec && p.phase === 'jeu' ? p.sec : 'prep'); }
  if (S.screen !== 'game' || !S.game) return 'phase-prep';
  return 'phase-' + currentStep().sec;
}
let lastCurKey = null;
function afterRender() {
  // Choix de fichier : on branche l'action sur chaque champ, l'écran peut se redessiner pendant que le sélecteur est ouvert
  document.querySelectorAll('input[type=file][data-ch]').forEach(el => { el.onchange = ev => { ev.stopPropagation(); const fn = A[el.dataset.ch]; if (fn) fn(el.dataset, el, ev); }; });
  if (S.screen === 'game') {
    layoutCamp();
    const k = S.game && S.game.stepKey;
    if (k !== lastCurKey) { lastCurKey = k; const c = document.querySelector('.side-item.cur'); if (c) c.scrollIntoView({ block: 'nearest' }); }
  } else document.querySelectorAll('.feu-rond').forEach(layoutRond);
  document.querySelectorAll('.flip3d[data-want="1"]:not(.up)').forEach(el => {
    S.vues = S.vues || {}; S.vues[el.dataset.flipkey] = true;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('up')));
  });
  if (OL.pub && OL.pub.auto) majChat(); if (MJ.ouvert) majMini();
  updateTimers();
}
window.addEventListener('resize', () => render());
// Disposition « cercle d'un côté, consignes de l'autre » : téléphones, tablettes debout, fenêtres peu hautes
function isPhone() { try { return window.matchMedia('(max-width: 720px), (max-height: 700px), (max-width: 1100px) and (orientation: portrait)').matches; } catch (e) { return false; } }
function viewOccupe() { return `<div class="screen"><div class="tv"><div class="emblem big">${icon('wolf-howl')}</div><div class="occupe">${esc(S.ui.occupe)}</div></div></div>`; }
function occupe(t) { S.ui.occupe = t; render(); }

/* ───────── Dialogues et messages ───────── */
// d.vue : contenu recalculé à chaque rendu (listes qui bougent pendant que le dialogue est ouvert)
function openDialog(d) { S.ui.dialog = d; render(); }
function closeDialog() { S.ui.dialog = null; render(); }
function viewDialog() {
  const d = S.ui.dialog;
  if (!d) return '';
  const acts = (d.buttons || []).map(b => `<button class="btn ${b.cls || ''}" data-a="${b.a}" ${b.args ? Object.entries(b.args).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ') : ''}>${b.icon ? icon(b.icon) : ''}${esc(b.label)}</button>`).join('');
  return `<div class="overlay" data-a="${d.dismiss === false ? 'noop' : 'closeDialog'}" data-self="1"><div class="dialog ${d.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(d.title)}" data-keep-scroll="dialog">
    <h3>${esc(d.title)}</h3>${d.text ? `<p>${esc(d.text)}</p>` : ''}${d.vue ? d.vue() : d.html || ''}
    ${acts ? `<div class="acts">${acts}</div>` : ''}</div></div>`;
}
let toastTimer = null;
function toast(msg) { S.ui.toast = msg; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.ui.toast = null; render(); }, 3400); }
function viewToast() { return S.ui.toast ? `<div class="toast" role="status">${esc(S.ui.toast)}</div>` : ''; }

/* ───────── Actions ───────── */
const A = {}; // A.nom = (dataset, élément, événement) => {}
A.noop = () => {};
A.closeDialog = () => { closeDialog(); autoWinSoon(); };

/* Annuler : instantanés de la partie avant chaque action du narrateur. Les votes reçus des téléphones
   ne sont pas perdus : ils sont relus après chaque retour en arrière (relireEnvois). */
const UNDO_SKIP = new Set(['undo', 'closeDialog', 'sideToggle', 'menuRoles', 'menuSound', 'noop', 'prev', 'goto', 'menu', 'soundPanel', 'sndToggle', 'sndVol', 'toggleRoles', 'activateTask',
  'flipCard', 'flipAll', 'chronoSet', 'chronoAdd', 'chronoStart', 'chronoPause', 'chronoReset', 'voyanteBig', 'voyanteTel', 'stopSfx', 'notOver', 'versSalon', 'dismissWin', 'gens', 'inviter', 'montrerCarte', 'carteLocale', 'carteLocaleVue', 'donnerPlace']);
const Undo = {
  stack: [], pending: null,
  begin(name, d) {
    this.pending = null;
    if (!S.game || S.screen !== 'game' || UNDO_SKIP.has(name)) return;
    if (this.stack.length && this.stack[this.stack.length - 1].gid !== S.game.id) this.stack = [];
    this.pending = { name, d: Object.assign({}, d), before: JSON.stringify(S.game), gid: S.game.id };
  },
  end() { this.pending = null; },
  commit() {
    const p = this.pending; if (!p || !S.game || S.game.id !== p.gid) return;
    const after = JSON.stringify(S.game);
    const sans = x => x.replace(/"stepKey":"[^"]*"/, '').replace(/"stepIdx":\d+/, '');
    if (sans(after) === sans(p.before)) return;
    this.pending = null;
    let label = 'dernière action';
    try { label = undoLabel(p, JSON.parse(p.before), S.game); } catch (e) {}
    if (label === null) return; // simple changement d'étape
    this.stack.push({ label, snap: p.before, gid: p.gid });
    if (this.stack.length > 40) this.stack.shift();
  },
  top() { const t = this.stack[this.stack.length - 1]; return t && S.game && t.gid === S.game.id ? t : null; },
};
A.undo = () => {
  const t = Undo.top(); if (!t) return;
  Undo.stack.pop();
  S.game = JSON.parse(t.snap);
  S.ui.pick = null; S.ui.dialog = null; S.ui.activeTask = null;
  if (S.screen !== 'game') S.screen = 'game';
  relireEnvois();
  toast('Annulé : ' + t.label);
  changed();
};
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]');
  if (!el || (el.dataset.self && ev.target !== el)) return; // clic dans le dialogue, pas sur le fond
  const fn = A[el.dataset.a];
  if (!fn) return;
  ev.preventDefault(); if (OL.role !== 'invite' || (OL.pub && OL.pub.auto)) Audio2.unlock();
  Undo.begin(el.dataset.a, el.dataset);
  try { fn(el.dataset, el, ev); } finally { Undo.end(); }
});
for (const type of ['input', 'change']) document.addEventListener(type, ev => {
  const el = ev.target.closest(type === 'input' ? '[data-in]' : '[data-ch]'); if (!el) return;
  const fn = A[type === 'input' ? el.dataset.in : el.dataset.ch]; if (fn) fn(el.dataset, el, ev);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter') { const el = ev.target.closest('[data-enter]'); if (el && A[el.dataset.enter]) { ev.preventDefault(); A[el.dataset.enter](el.dataset, el, ev); } }
  if (ev.key === 'Escape' && S.ui.dialog && S.ui.dialog.dismiss !== false) closeDialog();
});
document.addEventListener('contextmenu', ev => { if (!ev.target.closest('input')) ev.preventDefault(); });

function go(screen) { S.screen = screen; S.ui.soundPanel = false; publierBientot(); render(); }
// Appelé après chaque changement de la partie, par le narrateur ou par un téléphone
function changed() { Undo.commit(); autoWinSoon(); Store.save(); publierBientot(); Audio2.apply(); render(); }

/* ───────── Écran toujours allumé ───────── */
let wakeLock = null;
async function keepAwake() {
  if (!OL.role || document.hidden) return;
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', keepAwake);
