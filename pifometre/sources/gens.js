/* ═════════ Les gens : photo, retour dans la partie, changement d'hôte, consignes proposées, réactions, discussion ═════════ */

/* ───────── Photo : gardée dans ce navigateur, effacée de la base quand on part ───────── */
const PHOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{60,23900}$/;
const maPhoto = () => lireCle(CLE.photo) || '';
const enUrl = d => { const b = atob(d.slice(23)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })); };
let photoLocale = { d: '', url: '' };
function maPhotoUrl() { const d = maPhoto(); if (photoLocale.d !== d) photoLocale = { d, url: PHOTO_OK.test(d) ? enUrl(d) : '' }; return photoLocale.url; }
const photoDe = id => (id === OL.uid ? maPhotoUrl() : (OL.photos[id] || {}).url) || '';
function surPhotos(map) { // une photo qui disparaît (réseau coupé) reste affichée ; « - » veut dire que la personne l'a retirée
  for (const [id, d] of Object.entries(map)) { const a = OL.photos[id]; if (a && a.d === d) continue; if (a) URL.revokeObjectURL(a.url); if (PHOTO_OK.test(d)) OL.photos[id] = { d, url: enUrl(d) }; else delete OL.photos[id]; }
  render();
}
function envoyerPhoto() { if (OL.role) { const d = maPhoto(); if (PHOTO_OK.test(d)) Net.photo(OL.code, d).catch(() => {}); } }
const boutonPhoto = () => { const u = maPhotoUrl(); return `<button type="button" class="ma-photo" data-a="photo" aria-label="${u ? 'Changer ma photo' : 'Ajouter ma photo'}">${u ? `<img src="${u}" alt="">` : ico('photo')}</button>`; };
A.photo = () => ouvrirDial({ titre: 'Ta photo', vue: () => { const u = maPhotoUrl(); return `${u ? `<img class="photo-grande" src="${u}" alt="Ta photo">` : ''}<p>Elle remplace ton prénom sur le cadran. Seuls les joueurs de la partie la voient, et elle s’efface du serveur quand tu pars.</p><label class="btn fichier">${u ? 'Changer de photo' : 'Choisir une photo'}<input type="file" accept="image/*" data-ch="photoFichier"></label>${u ? '<button class="lien" data-a="photoRetirer">Retirer ma photo</button>' : ''}`; } });
A.photoFichier = async (d, el) => {
  const f = el.files && el.files[0]; el.value = ''; if (!f) return; const url = URL.createObjectURL(f);
  try {
    const img = new Image(); await new Promise((ok, non) => { img.onload = ok; img.onerror = non; img.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight, c = Math.min(w, h), cv = document.createElement('canvas'); if (!c) throw 0;
    cv.width = cv.height = 160; cv.getContext('2d').drawImage(img, (w - c) / 2, (h - c) * (h > w ? .35 : .5), c, c, 0, 0, 160, 160);
    let q = .8, t; do { t = cv.toDataURL('image/jpeg', q); q -= .15; } while (t.length > 20000 && q > .2);
    if (!PHOTO_OK.test(t)) throw 0; ecrireCle(CLE.photo, t); envoyerPhoto();
  } catch (e) { toast('Cette image ne s’ouvre pas. Essaie avec une autre photo.'); }
  URL.revokeObjectURL(url); render();
};
A.photoRetirer = () => { ecrireCle(CLE.photo, null); if (OL.role) Net.photo(OL.code, '-').catch(() => {}); render(); };

/* ───────── Reprendre sa place depuis un autre appareil ─────────
   L'ancien appareil est interrogé : muet pendant 7 secondes, la place est rendue ; sinon c'est lui qui décide. */
function rendrePlace(j, id) {
  const vieux = j.id, nom = j.nom; aEcrire = JSON.parse(JSON.stringify(aEcrire).split(vieux).join(id));
  S = JSON.parse(JSON.stringify(S).split(vieux).join(id)); S.recl = (S.recl || []).filter(r => r.id !== id && r.de !== id); J(id).parti = 0; S.sort = Object.assign({}, S.sort, { [vieux]: 'repris' });
  if (S.g && S.g.m) S.g.m.items.forEach(x => { if (x.u === id && !x.fait) { if (x.ty !== 'nous') aEcrire['jetons/' + x.j] = id; if (x.prev) aEcrire[`ouvert/${x.prev}/${id}`] = true; } });
  delete dejaPriv[id]; delete dejaPriv[vieux]; if (OL.joueurs[vieux]) { delete OL.joueurs[vieux]; setTimeout(() => Net.retirer(OL.code, vieux).catch(() => {}), 300); }
  toast(`${nom} est de retour.`); publierBientot(); persister();
}
function reclamer(j, id) { S.recl = (S.recl || []).concat({ id, de: j.id, t: Date.now(), vu: 0 }); }
function refuserReclame(r) { S.recl = S.recl.filter(x => x !== r); S.sort = Object.assign({}, S.sort, { [r.id]: 'refus' }); publierBientot(); persister(); setTimeout(() => Net.retirer(OL.code, r.id).catch(() => {}), 500); }
function veillerReclames() { for (const r of (S && S.recl) || []) { const j = J(r.de), t = Date.now() - r.t; if (!OL.joueurs[r.id]) { S.recl = S.recl.filter(x => x !== r); publierBientot(); } else if (!j || (!r.vu && t > 7000) || (OL.joueurs[r.de] && OL.joueurs[r.de].en === false)) { if (j) rendrePlace(j, r.id); return; } else if (t > 45000) return refuserReclame(r); } }
let reclameVu = '';
function surReclame(p) {
  const r = (p.recl || []).find(x => x.de === OL.uid); if (!r) { if (DIAL && DIAL.recl) A.fermerDial(); return; } if (reclameVu === r.id) return; reclameVu = r.id;
  envoyer({ garde: 'vu' + r.id }); ouvrirDial({ recl: 1, titre: 'C’est toi, ailleurs ?', vue: () => '<p>Quelqu’un entre avec ton prénom depuis un autre appareil.</p>', boutons: [{ t: 'Non, je garde ma place', c: '', a: 'garde', d: { v: 'non' } }, { t: 'Oui, c’est moi', a: 'garde', d: { v: 'oui' } }] });
}
A.garde = d => { envoyer({ garde: d.v + reclameVu }); A.fermerDial(); };

/* ───────── Changer d'hôte ───────── */
const eligibles = () => S.js.filter(j => j.id !== OL.uid && !j.robot && !j.parti && enLigne(j) && OL.joueurs[j.id]);
A.passerHote = () => ouvrirDial({ titre: 'Changer d’hôte', vue: () => { const L = eligibles(); return L.length ? `<p>Qui prend la main ? Son téléphone fera tourner la partie. Tu restes joueur, et tu peux partir quand tu veux.</p><div class="liste">${L.map(j => `<button class="btn s" data-a="passerHoteOk" data-id="${j.id}">${esc(j.nom)}</button>`).join('')}</div>` : '<p>Il faut au moins un autre joueur connecté.</p>'; } });
A.passerHoteOk = async d => {
  const j = J(d.id); if (!j || U.occupe) return; U.occupe = true; A.fermerDial(); clearInterval(minuterie);
  if (S.g && S.g.e && S.g.e.fin) S.g.e.fin += 5000;
  const code = OL.code, paquet = JSON.stringify(S), pub = fairePub(); pub.h = j.id;
  try { await Net.passer(code, j.id, paquet, JSON.stringify(pub)); const J0 = OL.joueurs, env = OL.envoi; S = null; ecrireCle(CLE.hote, null); entrer(code, 'invite', env); OL.joueurs = J0; toast(`${j.nom} est maintenant l’hôte.`); }
  catch (e) { minuterie = setInterval(battre, 400); toast('Le changement n’a pas marché. Réessaie.'); }
  U.occupe = false; render();
};
async function surHote(h) {
  const avant = OL.hote; OL.hote = h; if (h !== OL.uid) { if (hote()) { S = null; entrer(OL.code, 'invite', OL.envoi); } else if (avant && avant !== h && OL.pub) render(); return; }
  if (hote()) return; const code = OL.code, env = OL.envoi, J0 = OL.joueurs;
  try { const t = await Net.lirePasse(code); if (!t) return; S = JSON.parse(t); entrer(code, 'hote', env); OL.joueurs = J0; persister(); Net.oublierPasse(code).catch(() => {}); if (Tavlo.actif) { Tavlo.recu = ''; Tavlo.regler(true); Tavlo.dire({ type: 'tavlo-code', code }); } if (env.k && S.g && S.g.e && env.k === S.g.e.k) recevoir(OL.uid, env);
    ouvrirDial({ titre: Tavlo.actif ? 'C’est toi le chef' : 'Tu es l’hôte', vue: () => `<p>La partie tourne maintenant sur ton appareil : garde cette page ouverte. Le bouton ☰ te permet de passer une étape ou de ${Tavlo.actif ? 'changer les réglages' : 'changer d’hôte'}.</p>`, boutons: [{ t: 'Compris', c: '', a: 'fermerDial' }] }); } catch (e) { toast('Impossible de reprendre la main.'); }
}

/* ───────── Consignes proposées par les joueurs, validées par l'hôte ───────── */
const TYPES_PROP = [['dessin', 'Dessin', 'un chien fier à'], ['texte', 'Texte', 'une excuse crédible à'], ['emoji', 'Émojis', 'un match serré à'], ['imite', 'Voix', 'un pirate en vacances, détendu à'], ['nous', 'Sur nous', 'survivrait sur une île déserte']];
let PROP = { ty: 'dessin', t: '' };
const propPhrase = () => { let t = PROP.t.replace(/[\s?]+$/, '').replace(/\s+/g, ' ').trim(); if (!t) return ''; t = t.replace(/^(dessine|écris|imite|raconte en émojis)\s+/i, ''); if (PROP.ty === 'nous') return t.replace(/^à quel point\s+/i, ''); t = t.replace(/#/g, ''); return /\d+\s*%/.test(t) ? t.replace(/\d+\s*%/, '#') : (/ à$/.test(t) ? t : t + ' à') + ' #'; };
A.proposer = () => { PROP = { ty: PROP.ty, t: '' }; ouvrirDial({ titre: hote() ? 'Ajouter une consigne' : 'Proposer une consigne', vue: () => { const ph = propPhrase(), T = TYPES_PROP.find(x => x[0] === PROP.ty);
  return `<div class="puces">${TYPES_PROP.map(([id, n]) => `<button class="puce ${PROP.ty === id ? 'on' : ''}" data-a="propType" data-t="${id}" aria-pressed="${PROP.ty === id}">${n}</button>`).join('')}</div><label class="champ"><span>${PROP.ty === 'nous' ? 'À quel point (prénom)…' : 'Écris la consigne, sans le chiffre'}</span><input id="propIn" maxlength="90" data-i="propIn" placeholder="${T[2]}" value="${esc(PROP.t)}" autocomplete="off"></label><p class="apercu" id="propVu">${apercuProp(ph)}</p><p class="petit">Reste dans l’absurde : rien sur les vraies histoires des gens.${hote() ? '' : ' L’hôte la verra avant de l’accepter.'}</p>`; }, boutons: [{ t: hote() ? 'Ajouter' : 'Proposer', c: '', a: 'propOk' }, { t: 'Fermer', a: 'fermerDial' }] }); };
const apercuProp = ph => (ph ? `Exemple : ${esc(phrase({ ty: PROP.ty === 'imite' ? 'voix' : PROP.ty, g: PROP.ty === 'imite' ? 'imite' : '', ph, p: 60 }, OL.pub.js[0][1], true))}` : '');
A.propType = d => { PROP.ty = d.t; majDialogue(); };
A.propIn = v => { PROP.t = v; $('#propVu').textContent = ''; $('#propVu').innerHTML = apercuProp(propPhrase()); };
A.propOk = () => { const ph = propPhrase(); if (ph.length < 6) return toast('Écris une consigne d’abord.'); const x = { id: jeton(), ty: PROP.ty, ph: ph.slice(0, 100) }; if (hote()) { S.perso.push(Object.assign(x, { ok: 1 })); gardePerso(); publierBientot(); persister(); toast('Consigne ajoutée.'); } else { envoyer({ prop: x }); toast('Envoyée à l’hôte.'); } PROP.t = ''; $('#dial').__h = null; majDialogue(); const i = $('#propIn'); if (i) { i.value = ''; i.focus(); } };
const gardePerso = () => ecrireCle(CLE.perso, JSON.stringify(S.perso.filter(x => x.ok).slice(-150).map(x => ({ id: x.id, ty: x.ty, ph: x.ph }))));
A.propJuge = d => { const x = S.perso.find(y => y.id === d.id); if (!x) return; if (d.ok === '1') x.ok = 1; else S.perso.splice(S.perso.indexOf(x), 1); gardePerso(); publierBientot(); persister(); };
A.voirPerso = () => ouvrirDial({ titre: 'Vos consignes', vue: () => { const L = S.perso.filter(x => x.ok); return L.length ? `<div class="liste">${L.map(x => `<div class="ligne"><span>${esc(phrase({ ty: x.ty === 'imite' ? 'voix' : x.ty, g: x.ty === 'imite' ? 'imite' : '', ph: x.ph, p: 60 }, '(prénom)', true))}</span><button class="rond-btn" data-a="propJuge" data-id="${x.id}" data-ok="0" aria-label="Retirer">${ico('croix')}</button></div>`).join('')}</div>` : '<p>Aucune pour l’instant.</p>'; } });

/* Ce que l'hôte reçoit des joueurs, en dehors du jeu lui-même */
function recevoirGens(j, m) {
  let b = false;
  if (typeof m.garde === 'string') { const r = (S.recl || []).find(x => x.de === j.id && m.garde.slice(m.garde.startsWith('vu') ? 2 : 3) === x.id); if (r) { if (m.garde.startsWith('oui')) { rendrePlace(j, r.id); return false; } if (m.garde.startsWith('non')) refuserReclame(r); else r.vu = 1; } }
  const p = m.prop; if (p && typeof p.id === 'string' && typeof p.ph === 'string' && TYPES_PROP.some(t => t[0] === p.ty) && !(S.propVues || []).includes(p.id) && (p.ty === 'nous' || p.ph.split('#').length === 2) && S.perso.filter(x => !x.ok).length < 30) { S.propVues = (S.propVues || []).concat(p.id).slice(-80); S.perso.push({ id: p.id.slice(0, 14), ty: p.ty, ph: p.ph.slice(0, 100), de: j.nom, ok: 0 }); b = true; }
  return b;
}
function pubGens(p) { if (S.recl && S.recl.length) p.recl = S.recl.map(r => ({ id: r.id, de: r.de })); if (S.sort) p.sort = S.sort; }

/* ───────── Réactions : les émojis s'envolent chez tout le monde ───────── */
const REAC = ['😂', '😱', '🔥', '👏', '🤨', '💀', '❤️']; let monN = 0, dernierEnvoiR = 0, reacPrevue = 0;
A.reagir = d => { const e = +d.e; monN++; envoler(e, OL.uid); const attendre = Math.max(0, 260 - (Date.now() - dernierEnvoiR)); clearTimeout(reacPrevue); reacPrevue = setTimeout(() => { dernierEnvoiR = Date.now(); if (OL.role) Net.reagir(OL.code, e, monN).catch(() => {}); }, attendre); };
function surReac(map) {
  const prems = !OL.reac; OL.reac = OL.reac || {};
  for (const [u, r] of Object.entries(map)) { const a = OL.reac[u]; OL.reac[u] = r.n; if (prems) { if (u === OL.uid) monN = Math.max(monN, r.n); continue; } const d = Math.max(0, Math.min(5, r.n - (a || 0))); if (!d) continue; if (hote() && S && S.phase === 'jeu') { const j = J(u); if (j) j.st.emo += d; } if (u !== OL.uid) for (let i = 0; i < d; i++) setTimeout(() => envoler(r.e, u), i * 130); }
}
function envoler(e, u) {
  const z = $('#vol'); if (!REAC[e] || z.childElementCount > 40 || document.hidden) return; const x = document.createElement('div'), s = 30 + alea(26); x.className = 'env'; x.style.cssText = `left:${6 + alea(78)}%;font-size:${s}px;--dx:${alea(70) - 35}px;--r:${alea(40) - 20}deg;--d:${2300 + alea(900)}ms`; x.innerHTML = `${REAC[e]}<small>${esc(nomDe(u))}</small>`; z.appendChild(x); setTimeout(() => x.remove(), reduit() ? 1500 : 3300);
}

/* ───────── Discussion ───────── */
const CHAT = { L: [], lus: 0, prems: true };
function surChat(map) { CHAT.L = Object.entries(map).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, m]) => m); if (CHAT.prems) { CHAT.prems = false; CHAT.lus = CHAT.L.length ? CHAT.L[CHAT.L.length - 1].t : 0; } render(); }
const nonLus = () => CHAT.L.filter(m => m.t > CHAT.lus && m.u !== OL.uid).length;
function majBadge() { const n = $('#chat').hidden ? nonLus() : 0; document.querySelectorAll('[data-badge]').forEach(b => { b.textContent = n || ''; b.hidden = !n; }); }
function majChat() { const z = $('#chat-l'), h = CHAT.L.map(m => `<p class="${m.u === OL.uid ? 'moi' : ''}"><b>${esc(nomDe(m.u))}</b> ${esc(m.m)}</p>`).join('') || '<p class="vide">Écris le premier message.</p>'; if (z.__h !== h) { z.__h = h; z.innerHTML = h; z.scrollTop = z.scrollHeight; } CHAT.lus = CHAT.L.length ? CHAT.L[CHAT.L.length - 1].t : 0; }
A.chat = () => { $('#chat').hidden = false; majChat(); majBadge(); };
A.chatFermer = () => { $('#chat').hidden = true; };
A.chatOk = (d, f) => { const i = f.querySelector('input'), m = i.value.trim().slice(0, 200); if (!m || !OL.role) return; i.value = ''; Net.message(OL.code, m).catch(() => toast('Message non envoyé.')); };

/* ───────── Navigateur de Messenger ou d'Instagram ───────── */
const hAppli = () => (/FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent) ? '<p class="note">Tu es dans le navigateur de Messenger ou d’Instagram : le micro et ta place peuvent se perdre. Ouvre ce lien dans Safari ou Chrome (menu ⋯, puis « Ouvrir dans le navigateur »).</p>' : '');
