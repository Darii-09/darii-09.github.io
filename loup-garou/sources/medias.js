/* ═════════ Images des cartes et sons : import, recadrage, sauvegarde en .zip ═════════ */
function viewSettings() {
  const busy = S.ui.uploading, off = busy ? 'style="opacity:.45;pointer-events:none"' : '';
  const imgs = ROLES.map(r => {
    const c = S.media.images[r.id];
    return `<div class="media-item"><div class="thumb">${c ? `<img src="${esc(Media.url(c) || '')}" alt="">` : icon(r.icon)}</div><div class="nm">${esc(r.name)}</div><div class="acts">
      <label class="btn small filebtn" ${off}>${icon('photo-camera')}${c ? 'Changer' : 'Importer'}<input type="file" accept="image/*" data-ch="uploadImage" data-r="${r.id}" aria-label="Importer une image pour ${esc(r.name)}"></label>
      ${c ? `<button class="btn small" data-a="cropImage" data-r="${r.id}">Recadrer</button><button class="btn small ghost" data-a="resetImage" data-r="${r.id}">Par défaut</button>` : ''}</div></div>`;
  }).join('');
  const snds = SOUND_LIST.map(x => {
    const c = S.media.sounds[x.key];
    return `<div class="media-item" style="grid-template-columns:1fr"><div class="nm">${esc(x.name)} <span class="muted" style="font-weight:400;font-size:14px">· ${c ? 'ton son' : x.silent ? 'silencieux' : 'son de l’appli'}</span></div><div class="acts">
      ${(c || !x.silent) && !x.loop ? `<button class="btn small" data-a="previewSound" data-k="${esc(x.key)}">${icon('play-button')}Écouter</button>` : ''}
      <label class="btn small filebtn" ${off}>${icon('musical-notes')}${c ? 'Changer' : 'Importer'}<input type="file" accept="video/*,audio/*" data-ch="uploadSound" data-k="${esc(x.key)}" aria-label="Importer un son pour ${esc(x.name)}"></label>
      ${c ? `<button class="btn small ghost" data-a="resetSound" data-k="${esc(x.key)}">Par défaut</button>` : ''}</div></div>`;
  }).join('');
  const acc = S.media.images.accueil;
  return `<div class="screen" data-keep-scroll="settings"><div class="page">
    <div class="page-head"><button class="iconbtn" data-a="home" aria-label="Retour">${icon('exit-door')}</button><h2>Images et sons</h2></div>
    ${busy ? `<div class="alert warn" role="status" style="margin-bottom:16px">Un instant… ${esc(busy)}</div>` : ''}
    <div class="panel" style="display:grid;gap:12px;margin-bottom:22px;max-width:760px">
      <h3>Tout en un fichier</h3>
      <p style="margin:0">Importe ici le fichier <b>loupgarou-medias.zip</b> que tu exportes depuis ta V4 : chaque image et chaque son se met à sa place. Les images apparaissent ensuite sur le téléphone de tous les joueurs. Les sons sortent seulement de cet appareil.</p>
      <p class="muted" style="margin:0">${mediaCountText()} Ils restent dans ce navigateur. Garde ton .zip : si le navigateur fait le ménage, tu le réimportes.</p>
      <div class="row"><label class="btn primary filebtn" ${off}>${icon('cycle')}Importer un .zip<input type="file" accept=".zip,application/zip,application/x-zip-compressed" data-ch="importMedia" aria-label="Importer un fichier de médias"></label>
        <button class="btn" data-a="exportMedia" ${busy ? 'disabled' : ''}>${icon('save')}Exporter</button></div>
    </div>
    <div class="panel" style="display:grid;gap:10px;margin-bottom:22px;max-width:760px"><h3>Volume</h3>${sonReglages()}</div>
    <div class="group-title">Image d’accueil</div>
    <div class="media-item" style="max-width:520px"><div class="thumb">${acc ? `<img src="${esc(Media.url(acc) || '')}" alt="">` : icon('wolf-howl')}</div><div class="nm">Écran d’accueil de cet appareil</div><div class="acts">
      <label class="btn small filebtn" ${off}>${icon('photo-camera')}${acc ? 'Changer' : 'Importer'}<input type="file" accept="image/*" data-ch="uploadImage" data-r="accueil" aria-label="Importer l’image d’accueil"></label>${acc ? `<button class="btn small ghost" data-a="resetImage" data-r="accueil">Par défaut</button>` : ''}</div></div>
    <div class="group-title">Images des cartes</div><div class="media-list">${imgs}</div>
    <div class="group-title">Sons</div><p class="muted" style="margin:0 0 12px">Fichier audio ou vidéo, 20 Mo maximum. Seul le son est joué.</p><div class="media-list">${snds}</div>
    <p class="credits" style="margin-top:28px">Icônes : game-icons.net (Lorc, Delapouite et contributeurs), licence CC BY 3.0. Polices : Cinzel, Lora.</p>
  </div></div>`;
}
async function shrinkImage(file, maxSize) {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = maxSize || 900, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.86));
    return blob || file;
  } catch (e) { return file; }
}
A.uploadImage = async (d, el) => {
  const f = el.files && el.files[0]; el.value = ''; if (!f) return;
  if (d.r === 'accueil') {
    S.ui.uploading = 'image d’accueil'; render();
    try {
      const blob = await shrinkImage(f, 1600);
      const r = await Cap.assets.upload(blob);
      const old = S.media.images.accueil;
      S.media.images = Object.assign({}, S.media.images, { accueil: r.id });
      saveMedia();
      if (old) Cap.assets.delete(old).catch(() => {});
      toast('Image enregistrée.');
    } catch (e) { toast('Import impossible : ' + (e && e.message ? e.message : 'réessaie avec une autre image.')); }
    S.ui.uploading = null; render();
    return;
  }
  S.ui.uploading = 'préparation de l’image'; render();
  const orig = await shrinkImage(f, ORIG_MAX);
  const url = URL.createObjectURL(orig);
  try {
    const img = await loadImg(url);
    S.ui.uploading = null;
    openCrop({ roleId: d.r, url, revoke: true, origBlob: orig, origId: null }, img, autoCrop());
  } catch (e) { URL.revokeObjectURL(url); S.ui.uploading = null; toast('Cette image n’a pas pu être lue.'); render(); }
};
A.resetImage = d => {
  const old = S.media.images[d.r], oldOrig = (S.media.originals || {})[d.r];
  const imgs = Object.assign({}, S.media.images); delete imgs[d.r]; S.media.images = imgs;
  const origs = Object.assign({}, S.media.originals); delete origs[d.r]; S.media.originals = origs;
  const crops = Object.assign({}, S.media.crops); delete crops[d.r]; S.media.crops = crops;
  saveMedia();
  [old, oldOrig].filter((id, i, a) => id && a.indexOf(id) === i).forEach(id => Cap.assets.delete(id).catch(() => {}));
  render();
};

/* ---------- Recadrage des images de rôle (format carte 7:8) ---------- */
const CROP_W = 700, CROP_H = 800, ORIG_MAX = 1600, CROP_FRAME_W = 280;
let cropImgEl = null;
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function autoCrop() { return { cx: 0.5, cy: 0.5, z: 1 }; }
function cropWindow(nw, nh, c) { // fenêtre découpée, en pixels de l'image d'origine
  const R = CROP_W / CROP_H;
  const z = Math.max(1, Math.min(4, +c.z || 1));
  let w = nw / nh > R ? nh * R : nw, h = w / R;
  w /= z; h /= z;
  const cx = Math.min(Math.max(+c.cx || 0.5, w / 2 / nw), 1 - w / 2 / nw);
  const cy = Math.min(Math.max(+c.cy || 0.5, h / 2 / nh), 1 - h / 2 / nh);
  return { x: cx * nw - w / 2, y: cy * nh - h / 2, w, h, cx, cy, z };
}
async function cropToBlob(img, c) {
  const r = cropWindow(img.naturalWidth, img.naturalHeight, c);
  const cv = document.createElement('canvas'); cv.width = CROP_W; cv.height = CROP_H;
  const ctx = cv.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fbf7e4'; ctx.fillRect(0, 0, CROP_W, CROP_H);
  ctx.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, CROP_W, CROP_H);
  return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('canvas')), 'image/jpeg', 0.88));
}
function openCrop(cr, img, c) {
  cropImgEl = img;
  const r = cropWindow(img.naturalWidth, img.naturalHeight, c);
  S.ui.crop = Object.assign(cr, { nw: img.naturalWidth, nh: img.naturalHeight, c: { cx: r.cx, cy: r.cy, z: r.z } });
  render();
}
function closeCrop() {
  const cr = S.ui.crop;
  if (cr && cr.revoke) URL.revokeObjectURL(cr.url);
  S.ui.crop = null; cropImgEl = null; render();
}
function cropStyle() {
  const cr = S.ui.crop; if (!cr) return '';
  const r = cropWindow(cr.nw, cr.nh, cr.c), k = CROP_FRAME_W / r.w;
  return `width:${(cr.nw * k).toFixed(1)}px;height:${(cr.nh * k).toFixed(1)}px;left:${(-r.x * k).toFixed(1)}px;top:${(-r.y * k).toFixed(1)}px`;
}
function cropApply() { const el = document.getElementById('cropImg'); if (el) el.setAttribute('style', cropStyle()); }
function viewCrop() {
  const cr = S.ui.crop; if (!cr) return '';
  return `<div class="overlay"><div class="dialog crop-dialog" role="dialog" aria-modal="true" aria-label="Recadrer l’image">
    <h3>Recadrer : ${esc(roleName(cr.roleId))}</h3>
    <p>Le cadrage automatique est déjà en place. Déplace l’image avec le doigt et règle le zoom si tu veux.</p>
    <div class="crop-frame" id="cropFrame"><img id="cropImg" src="${esc(cr.url)}" style="${cropStyle()}" alt="" draggable="false"></div>
    <label class="crop-zoom">Zoom <input type="range" min="1" max="4" step="0.01" value="${cr.c.z}" data-in="cropZoom" aria-label="Zoom"></label>
    <div class="acts">
      <button class="btn ghost" data-a="cropCancel">Annuler</button>
      <button class="btn" data-a="cropAuto">Recentrer</button>
      <button class="btn primary" data-a="cropOk" ${cr.busy ? 'disabled' : ''}>${icon('play-button')}Valider</button>
    </div></div></div>`;
}
A.cropZoom = (d, el) => {
  const cr = S.ui.crop; if (!cr) return;
  cr.c.z = +el.value;
  const r = cropWindow(cr.nw, cr.nh, cr.c); cr.c.cx = r.cx; cr.c.cy = r.cy;
  cropApply();
};
A.cropAuto = () => { const cr = S.ui.crop; if (!cr) return; cr.c = autoCrop(); render(); };
A.cropCancel = () => closeCrop();
A.cropImage = async d => {
  const origId = (S.media.originals || {})[d.r] || S.media.images[d.r];
  if (!origId) return;
  S.ui.uploading = 'ouverture de l’image'; render();
  try {
    await Media.charger(origId); const url = Media.url(origId);
    const img = await loadImg(url);
    S.ui.uploading = null;
    openCrop({ roleId: d.r, url, revoke: false, origBlob: null, origId }, img, (S.media.crops || {})[d.r] || autoCrop());
  } catch (e) { S.ui.uploading = null; toast('Cette image n’a pas pu être ouverte.'); render(); }
};
A.cropOk = async () => {
  const cr = S.ui.crop; if (!cr || cr.busy || !cropImgEl) return;
  cr.busy = true; S.ui.uploading = 'image de ' + roleName(cr.roleId); render();
  try {
    const blob = await cropToBlob(cropImgEl, cr.c);
    const up = await Cap.assets.upload(blob);
    let origId = cr.origId;
    if (cr.origBlob) origId = (await Cap.assets.upload(cr.origBlob)).id;
    const key = cr.roleId;
    const oldImg = S.media.images[key], oldOrig = (S.media.originals || {})[key];
    S.media.images = Object.assign({}, S.media.images, { [key]: up.id });
    S.media.originals = Object.assign({}, S.media.originals, { [key]: origId });
    S.media.crops = Object.assign({}, S.media.crops, { [key]: { cx: +cr.c.cx.toFixed(4), cy: +cr.c.cy.toFixed(4), z: +(+cr.c.z).toFixed(3) } });
    saveMedia();
    const keep = new Set([up.id, origId]);
    [oldImg, oldOrig].filter((id, i, a) => id && !keep.has(id) && a.indexOf(id) === i).forEach(id => Cap.assets.delete(id).catch(() => {}));
    S.ui.uploading = null; closeCrop(); toast('Image enregistrée.');
  } catch (e) { cr.busy = false; S.ui.uploading = null; toast('Envoi impossible : réessaie.'); render(); }
};
// Déplacer l'image au doigt (sans redessiner tout l'écran à chaque mouvement)
(() => {
  let drag = null;
  document.addEventListener('pointerdown', e => {
    const fr = e.target.closest && e.target.closest('#cropFrame'); const cr = S.ui.crop;
    if (!fr || !cr || cr.busy) return;
    e.preventDefault();
    const r = cropWindow(cr.nw, cr.nh, cr.c);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: r.cx, cy: r.cy, k: CROP_FRAME_W / r.w };
    try { fr.setPointerCapture(e.pointerId); } catch (er) {}
  });
  document.addEventListener('pointermove', e => {
    const cr = S.ui.crop; if (!drag || !cr || e.pointerId !== drag.id) return;
    cr.c.cx = drag.cx - (e.clientX - drag.x) / drag.k / cr.nw;
    cr.c.cy = drag.cy - (e.clientY - drag.y) / drag.k / cr.nh;
    const r = cropWindow(cr.nw, cr.nh, cr.c); cr.c.cx = r.cx; cr.c.cy = r.cy;
    cropApply();
  });
  const end = e => { if (drag && e.pointerId === drag.id) drag = null; };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
})();
A.uploadSound = async (d, el) => {
  const f = el.files && el.files[0]; if (!f) return;
  if (f.size > 20 * 1024 * 1024) { toast('Fichier trop lourd : 20 Mo au maximum.'); return; }
  S.ui.uploading = 'son ' + ((SOUND_LIST.find(x => x.key === d.k) || {}).name || ''); render();
  try {
    const r = await Cap.assets.upload(f);
    const old = S.media.sounds[d.k];
    S.media.sounds = Object.assign({}, S.media.sounds, { [d.k]: r.id });
    saveMedia();
    if (old) Cap.assets.delete(old).catch(() => {});
    Audio2.unlock(); Audio2.loadCustom();
    toast('Son enregistré.');
  } catch (e) { toast('Ce format n’est pas accepté. Exporte ton son en vidéo (.mp4 ou .mov), 20 Mo maximum.'); }
  S.ui.uploading = null; render();
};
A.resetSound = d => {
  const old = S.media.sounds[d.k];
  const s = Object.assign({}, S.media.sounds); delete s[d.k]; S.media.sounds = s; saveMedia();
  if (old) Cap.assets.delete(old).catch(() => {});
  Audio2.loadCustom(); render();
};
A.previewSound = d => { Audio2.unlock(); Audio2.play(d.k); };

/* ---------- Sauvegarde des médias : un fichier .zip (images + sons + leur place) ---------- */
const MEDIA_FORMAT = 'loupgarou-medias'; // le même format que la V4 : les fichiers s'échangent
const SANS_PLACE = new Set(['petitefille', 'servante', 'feu', 'role:montreur']); // présents dans un zip de la V4, inutiles ici
const EXT_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg' };
function extOfMime(m) {
  m = String(m || '').split(';')[0].trim().toLowerCase();
  const found = Object.keys(EXT_MIME).find(k => EXT_MIME[k] === m && k !== 'jpeg' && k !== 'm4v');
  return found || (m.startsWith('image/') ? 'jpg' : m.startsWith('video/') ? 'mp4' : m.startsWith('audio/') ? 'm4a' : 'bin');
}
function mediaCounts() {
  const im = Object.keys(S.media.images || {}), sn = Object.keys(S.media.sounds || {});
  return { images: im.length, sounds: sn.length };
}
function mediaCountText() {
  const c = mediaCounts();
  if (!c.images && !c.sounds) return 'Tu n’as encore importé aucune image ni aucun son.';
  const parts = [];
  if (c.images) parts.push(plural(c.images, 'image', 'images'));
  if (c.sounds) parts.push(plural(c.sounds, 'son', 'sons'));
  return 'Médias enregistrés : ' + parts.join(', ').replace(/, ([^,]*)$/, ' et $1') + '.';
}
const Zip = {
  table: null,
  crc32(u8) {
    if (!this.table) { this.table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; this.table[n] = c >>> 0; } }
    let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = this.table[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  },
  async build(entries) { // entries : [{ name, blob }] ; fichiers stockés sans compression
    const enc = new TextEncoder(), parts = [], central = [];
    const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let offset = 0;
    for (const e of entries) {
      const data = new Uint8Array(await e.blob.arrayBuffer());
      const crc = this.crc32(data), name = enc.encode(e.name), len = data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, len, true); lh.setUint32(22, len, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, e.blob);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, len, true); ch.setUint32(24, len, true);
      ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + len;
    }
    const cdSize = central.reduce((n, b) => n + b.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  },
  async read(file) { // renvoie [{ name, data: Uint8Array }]
    const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('notzip');
    const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder(), out = [];
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('notzip');
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (name.endsWith('/') || name.startsWith('__MACOSX') || /(^|\/)\./.test(name)) continue;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      let data = buf.subarray(start, start + csize);
      if (method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('deflate');
        const st = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        data = new Uint8Array(await new Response(st).arrayBuffer());
      } else if (method !== 0) throw new Error('deflate');
      out.push({ name, data });
    }
    return out;
  },
};
async function sniffExt(blob) { // format réel d'après les premiers octets, si le type est inconnu
  try {
    const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (b[0] === 0xFF && b[1] === 0xD8) return 'jpg';
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E) return 'png';
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
    if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return 'webp';
    if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return (b[8] === 0x71 && b[9] === 0x74) ? 'mov' : 'mp4';
    if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF) return 'webm';
    if ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)) return 'mp3';
  } catch (e) {}
  return null;
}
const blobOfAsset = id => Media.blob(id);
A.exportMedia = async () => {
  const items = [];
  Object.entries(S.media.images || {}).forEach(([k, id]) => items.push({ kind: 'images', key: k, id }));
  Object.entries(S.media.sounds || {}).forEach(([k, id]) => items.push({ kind: 'sons', key: k, id }));
  if (!items.length) { toast('Aucune image ni aucun son importé : rien à exporter.'); return; }
  Object.entries(S.media.originals || {}).forEach(([k, id]) => { if (id && S.media.images[k] && id !== S.media.images[k]) items.push({ kind: 'originaux', key: k, id }); });
  const manifest = { format: MEDIA_FORMAT, version: 2, app: document.title, exportedAt: new Date().toISOString(), images: {}, sounds: {}, originals: {}, crops: Object.assign({}, S.media.crops) };
  const entries = []; let missing = 0;
  try {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      S.ui.uploading = `préparation de l’export (${i + 1} / ${items.length})`; render();
      try {
        const blob = await blobOfAsset(it.id);
        let ext = extOfMime(blob.type);
        if (ext === 'bin' || !blob.type || blob.type === 'application/octet-stream') ext = (await sniffExt(blob)) || (it.kind === 'sons' ? 'mp4' : 'jpg');
        const path = `${it.kind}/${it.key}.${ext}`;
        entries.push({ name: path, blob });
        if (it.kind === 'images') manifest.images[it.key] = path; else if (it.kind === 'originaux') manifest.originals[it.key] = path; else manifest.sounds[it.key] = path;
      } catch (e) { missing++; }
    }
    if (!entries.length) throw new Error('empty');
    entries.unshift({ name: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }) });
    const zip = await Zip.build(entries);
    S.ui.uploading = null; render();
    const filename = 'loupgarou-medias.zip';
    {
      const a = document.createElement('a'); a.href = URL.createObjectURL(zip); a.download = filename;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast('Fichier exporté.');
    }
  } catch (e) { S.ui.uploading = null; render(); toast('Export impossible : les médias n’ont pas pu être lus.'); }
};
A.importMedia = async (d, el) => {
  const f = el.files && el.files[0]; el.value = '';
  if (!f) return;
  S.ui.uploading = 'lecture du fichier'; render();
  let files;
  try { files = await Zip.read(f); }
  catch (e) { S.ui.uploading = null; render(); toast(e && e.message === 'deflate' ? 'Ce fichier .zip est compressé d’une façon que ce navigateur ne sait pas lire.' : 'Ce fichier n’est pas un fichier de médias Loup-Garou (.zip).'); return; }
  // Chaque fichier va à sa place : images/<emplacement>, originaux/<emplacement>, sons/<emplacement>
  const knownImg = new Set(ROLES.map(r => r.id).concat(['accueil']));
  const knownSnd = new Set(SOUND_LIST.map(x => x.key));
  let manifest = null;
  const man = files.find(x => x.name.split('/').pop() === 'manifest.json');
  if (man) { try { manifest = JSON.parse(new TextDecoder().decode(man.data)); } catch (e) { manifest = null; } }
  const crops = (manifest && manifest.crops) || {};
  const imgs = {}, snds = [];
  let ignored = 0;
  files.forEach(x => {
    const parts = x.name.split('/'), base = parts.pop(), folder = (parts.pop() || '').toLowerCase();
    if (base === 'manifest.json') return;
    const dot = base.lastIndexOf('.'), key = dot > 0 ? base.slice(0, dot) : base, ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
    const kind = folder === 'images' ? 'images' : folder === 'originaux' ? 'originaux' : (folder === 'sons' || folder === 'sounds') ? 'sounds' : null;
    if (!kind || !(kind === 'sounds' ? knownSnd : knownImg).has(key) || !EXT_MIME[ext]) { if (kind !== 'originaux' && !SANS_PLACE.has(key)) ignored++; return; }
    const item = { data: x.data, type: EXT_MIME[ext] };
    if (kind === 'sounds') snds.push(Object.assign(item, { key }));
    else (imgs[key] = imgs[key] || {})[kind === 'images' ? 'img' : 'orig'] = item;
  });
  const imgKeys = Object.keys(imgs).filter(k => imgs[k].img || imgs[k].orig);
  if (!imgKeys.length && !snds.length) { S.ui.uploading = null; render(); toast('Aucune image ni aucun son utilisable dans ce fichier.'); return; }
  const images = Object.assign({}, S.media.images), sounds = Object.assign({}, S.media.sounds), originals = Object.assign({}, S.media.originals), cropMap = Object.assign({}, S.media.crops), olds = [];
  let nImg = 0, nSnd = 0, failed = 0, step = 0;
  const total = imgKeys.length + snds.length;
  const up = async (data, type) => { if (data.length > 20 * 1024 * 1024) throw new Error('size'); return (await Cap.assets.upload(new Blob([data], { type }))).id; };
  for (const key of imgKeys) {
    const it = imgs[key];
    S.ui.uploading = `import ${++step} / ${total}`; render();
    try {
      let imgId, origId = null, crop = null;
      if (key === 'accueil' || !it.img || !it.img.type.startsWith('image/')) {
        if (key === 'accueil') imgId = await up((it.img || it.orig).data, (it.img || it.orig).type);
        else { // seulement l'original : recadrage automatique
          const ob = new Blob([it.orig.data], { type: it.orig.type }), u = URL.createObjectURL(ob);
          try { const im = await loadImg(u); crop = crops[key] || autoCrop(); imgId = (await Cap.assets.upload(await cropToBlob(im, crop))).id; origId = await up(it.orig.data, it.orig.type); }
          finally { URL.revokeObjectURL(u); }
        }
      } else if (it.orig) { // déjà recadrée + original : tel quel
        imgId = await up(it.img.data, it.img.type); origId = await up(it.orig.data, it.orig.type); crop = crops[key] || autoCrop();
      } else { // image seule (ancien export ou zip fait à la main) : mise au format carte
        const u = URL.createObjectURL(new Blob([it.img.data], { type: it.img.type }));
        try {
          const im = await loadImg(u);
          const orig = await shrinkImage(new Blob([it.img.data], { type: it.img.type }), ORIG_MAX);
          crop = autoCrop();
          imgId = (await Cap.assets.upload(await cropToBlob(im, crop))).id;
          origId = (await Cap.assets.upload(orig)).id;
        } finally { URL.revokeObjectURL(u); }
      }
      if (images[key] && images[key] !== imgId) olds.push(images[key]);
      if (originals[key] && originals[key] !== origId && originals[key] !== images[key]) olds.push(originals[key]);
      images[key] = imgId;
      if (origId) { originals[key] = origId; cropMap[key] = crop; } else { delete originals[key]; delete cropMap[key]; }
      nImg++;
    } catch (e) { failed++; }
  }
  for (const t of snds) {
    S.ui.uploading = `import ${++step} / ${total}`; render();
    try {
      const id = await up(t.data, t.type);
      if (sounds[t.key] && sounds[t.key] !== id) olds.push(sounds[t.key]);
      sounds[t.key] = id; nSnd++;
    } catch (e) { failed++; }
  }
  S.media.originals = originals; S.media.crops = cropMap;
  S.media.images = images; S.media.sounds = sounds; saveMedia();
  olds.forEach(id => Cap.assets.delete(id).catch(() => {}));
  Audio2.unlock(); Audio2.loadCustom();
  S.ui.uploading = null;
  const done = [];
  if (nImg) done.push(plural(nImg, 'image', 'images'));
  if (nSnd) done.push(plural(nSnd, 'son', 'sons'));
  const notes = [];
  if (ignored) notes.push(`${plural(ignored, 'élément ignoré', 'éléments ignorés')} (pas utilisé par cette version)`);
  if (failed) notes.push(`${plural(failed, 'élément refusé', 'éléments refusés')}`);
  toast(`Import terminé : ${done.join(' et ') || 'rien'}.${notes.length ? ' ' + notes.join(', ') + '.' : ''}`);
  render();
};
