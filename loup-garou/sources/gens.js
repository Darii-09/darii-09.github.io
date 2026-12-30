/* ═════════ Les gens : photo, retour dans la partie, échange de places, changement d'hôte, rôles proposés ═════════ */

/* ───────── Photo de profil : gardée dans ce navigateur, effacée de la base quand on part ───────── */
const KEY_PHOTO = 'loupgarou.photo', PHOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{60,23900}$/;
let photoMemoire = '';
const maPhoto = () => { let d = ''; try { d = localStorage.getItem(KEY_PHOTO) || ''; } catch (e) {} return d || photoMemoire || Tavlo.photo; };
const enUrl = d => { const b = atob(d.slice(23)), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })); };
let photoLocale = { d: '', url: '' };
function maPhotoUrl() { const d = maPhoto(); if (photoLocale.d !== d) photoLocale = { d, url: PHOTO_OK.test(d) ? enUrl(d) : '' }; return photoLocale.url; }
// Une photo qui disparaît de la base (réseau coupé) reste affichée ; « - » veut dire que la personne l'a retirée
function surPhotos(map) {
  let bouge = false;
  for (const [id, d] of Object.entries(map)) {
    const a = OL.photos[id]; if ((a && a.d === d) || (!a && !PHOTO_OK.test(d))) continue;
    if (a) URL.revokeObjectURL(a.url); bouge = true;
    if (PHOTO_OK.test(d)) OL.photos[id] = { d, url: enUrl(d) }; else delete OL.photos[id];
  }
  if (bouge) render();
}
const photoDe = id => (id === OL.uid ? maPhotoUrl() : (OL.photos[id] || {}).url) || '';
const visage = (id, n) => { const u = photoDe(id); return u ? `<img class="rond photo" src="${u}" alt="" draggable="false">` : personne(n); };
function envoyerPhoto() { if (OL.role && (OL.role === 'invite' || solo())) { const d = maPhoto(); if (PHOTO_OK.test(d)) Net.photo(OL.code, d).catch(() => {}); } }
const boutonPhoto = () => { const u = maPhotoUrl(); return `<button class="ma-photo ${u ? '' : 'vide'}" data-a="photo" aria-label="${u ? 'Changer ma photo' : 'Ajouter ma photo'}">${u ? `<img src="${u}" alt="">` : icon('photo-camera')}</button>`; };
A.photo = () => openDialog({ title: 'Ta photo', cls: 'photo-dial', vue: () => { const u = maPhotoUrl();
  return `<div class="photo-grande">${u ? `<img src="${u}" alt="Ta photo">` : personne(1)}</div><p class="centre">Elle te représente autour du feu. Seuls les joueurs de la partie la voient, et elle s’efface du serveur quand tu pars.</p>
    <div class="row centre"><label class="btn primary filebtn">${icon('photo-camera')}${u ? 'Changer' : 'Choisir une photo'}<input type="file" accept="image/*" data-ch="photoFichier" aria-label="Choisir une photo"></label>${u ? '<button class="btn" data-a="photoRetirer">Retirer</button>' : ''}</div>`; }, buttons: [{ label: 'Fermer', a: 'closeDialog' }] });
A.photoFichier = async (d, el) => {
  const f = el.files && el.files[0]; el.value = ''; if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const img = await loadImg(url), w = img.naturalWidth, h = img.naturalHeight, c = Math.min(w, h), cv = document.createElement('canvas'); if (!c) throw 0;
    cv.width = cv.height = 160; cv.getContext('2d').drawImage(img, (w - c) / 2, (h - c) * (h > w ? .35 : .5), c, c, 0, 0, 160, 160);
    let q = .8, t; do { t = cv.toDataURL('image/jpeg', q); q -= .15; } while (t.length > 20000 && q > .2);
    if (!PHOTO_OK.test(t)) throw 0;
    photoMemoire = t; ecrire(KEY_PHOTO, t); envoyerPhoto();
  } catch (e) { toast('Cette image ne s’ouvre pas. Essaie avec une autre photo.'); }
  URL.revokeObjectURL(url); render();
};
A.photoRetirer = () => { photoMemoire = ''; ecrire(KEY_PHOTO, null); if (OL.role) Net.photo(OL.code, '-').catch(() => {}); render(); };

/* ───────── Le navigateur de Messenger ou d'Instagram ───────── */
const DANS_APPLI = /FBAN|FBAV|FB_IAB|Instagram|Messenger/i.test(navigator.userAgent);
const hAppli = () => (DANS_APPLI ? `<div class="alert tip appli">${icon('info')}<span>Tu es dans le navigateur de ${/Instagram/i.test(navigator.userAgent) ? 'Instagram' : 'Messenger'}. Pour ne pas perdre ta place, ouvre ce lien dans Safari ou Chrome : menu <b>⋯</b>, puis « Ouvrir dans le navigateur ». <button class="lien" data-a="copierLien">Copier le lien</button></span></div>` : '');
A.copierLien = async () => { const c = OL.code || codeDuLien(), u = location.origin + location.pathname + (c ? '#' + c : ''); try { await navigator.clipboard.writeText(u); toast('Lien copié. Colle-le dans Safari ou Chrome.'); } catch (e) { toast(u); } };

/* ───────── Revenir dans la partie sous le même prénom ─────────
   Un joueur est reconnu par son navigateur. S'il revient d'ailleurs, son prénom lui rend sa place : tout de
   suite si l'ancien appareil est parti, sinon après lui avoir laissé quelques secondes pour répondre. */
const REPONSE_MS = 7000;
function demandePlace(id, ancien) {
  if (OL.reclame[id]) return;
  if (ancien.id !== OL.uid && !connecte(ancien.id)) return reprendrePlace(ancien, id);
  OL.reclame[id] = { id, old: ancien.id, k: uid(), t: Date.now(), st: ancien.id === OL.uid ? 'non' : 'att' };
  veillerReclames();
}
let reclT = null;
function veillerReclames() { clearTimeout(reclT); reclT = setTimeout(() => {
  if (!hote()) return; const now = Date.now();
  for (const c of Object.values(OL.reclame)) {
    if (!OL.joueurs[c.id]) { delete OL.reclame[c.id]; continue; }
    if (c.st === 'non') { if (now - c.t > 20000) { Net.retirer(OL.code, c.id).catch(() => {}); delete OL.reclame[c.id]; } continue; }
    const p = [...S.players, ...S.attente].find(x => x.id === c.old);
    if (!p) { delete OL.reclame[c.id]; surJoueurs(OL.joueurs); } else if (!connecte(c.old) || (!c.pong && now - c.t > REPONSE_MS)) reprendrePlace(p, c.id); else if (c.pong && now - c.t > 45000) refuser(c);
  }
  publierBientot(); if (Object.keys(OL.reclame).length) veillerReclames();
}, 700); }
function refuser(c) { c.st = 'non'; c.t = Date.now(); publierBientot(); }
function reprendrePlace(p, id) {
  const vieux = p.id, x = S.game && S.game.seats.find(y => y.id === vieux);
  p.id = id; if (x) { x.id = id; x.remplace = false; }
  S.attente = S.attente.filter(y => y === p || y.id !== id); delete OL.reclame[id];
  if (OL.joueurs[vieux]) Net.retirer(OL.code, vieux).catch(() => {});
  if (enJeu() && S.game.auto) parler(`${p.name} est de retour.`);
  toast(`${p.name} a retrouvé sa place.`); changed();
}
// Côté joueur : l'ancien appareil répond qu'il est là, le nouveau attend
function surReclames(p) {
  for (const c of p.reclame || []) {
    if (c.old === OL.uid && c.st === 'att' && OL.pong !== c.k) {
      OL.pong = c.k; envoyer({ pong: c.k });
      openDialog({ title: 'C’est toi, ailleurs ?', dismiss: false, text: `Quelqu’un entre avec ton prénom, ${OL.nom}, sur un autre appareil. Si c’est toi, tu peux continuer là-bas.`, buttons: [{ label: 'Non, je reste ici', a: 'garderPlace', args: { k: c.k } }, { label: 'Oui, c’est moi', a: 'cederPlace', args: { k: c.k }, cls: 'primary' }] });
    }
    if (c.id === OL.uid && c.st === 'non') { const code = OL.code, nom = OL.nom; Net.quitter(code).catch(() => {}); sortir(); S.ui.codeIn = code; S.ui.nomIn = nom; S.ui.erreur = `${nom} est déjà dans la partie. Choisis un autre prénom.`; go('rejoindre'); return true; }
  }
}
A.garderPlace = d => { S.ui.dialog = null; envoyer({ garde: d.k }); };
A.cederPlace = d => { S.ui.dialog = null; envoyer({ cede: d.k }); };
const jAttends = p => (p.reclame || []).some(c => c.id === OL.uid && c.st === 'att');

/* ───────── Échanger sa place, au salon ───────── */
function echanger(a, b) { const L = S.players, i = L.findIndex(p => p.id === a), j = L.findIndex(p => p.id === b); if (i < 0 || j < 0) return false; [L[i], L[j]] = [L[j], L[i]]; for (const e of Object.values(OL.ech)) if ([a, b].includes(e.de) || [a, b].includes(e.a)) delete OL.ech[e.de]; return true; }
function recevoirSalon(id, m) { // demandes et réponses, lues par l'hôte
  if (S.game || !S.players.some(p => p.id === id)) return false;
  const faits = S.soiree.echFaits || (S.soiree.echFaits = []), fini = k => { faits.push(k); if (faits.length > 60) faits.shift(); }, cur = OL.ech[id], e = m.ech; let ok = false;
  if (!e) { if (cur) { delete OL.ech[id]; ok = true; } }
  else if (typeof e.k === 'string' && !faits.includes(e.k) && (!cur || cur.k !== e.k) && e.a !== id) {
    const c = S.players.find(p => p.id === e.a);
    if (c && c.local) { fini(e.k); echanger(id, c.id); toast(`${nomJoueur(id)} et ${c.name} ont échangé leurs places.`); ok = true; } // robot ou joueur sans téléphone : personne à qui demander
    else if (c) { OL.ech[id] = { de: id, a: e.a, k: e.k, st: 'att' }; ok = true; }
  }
  const r = m.repEch, d = r && Object.values(OL.ech).find(x => x.k === r.k && x.a === id && x.st === 'att');
  if (d) { fini(d.k); if (r.ok) { echanger(d.de, d.a); toast('Places échangées.'); } else { d.st = 'non'; setTimeout(() => { if (OL.ech[d.de] === d) { delete OL.ech[d.de]; publierBientot(); render(); } }, 6000); } ok = true; }
  return ok;
}
const nomJoueur = id => (S.players.find(p => p.id === id) || {}).name || '?';
const nomRoster = id => { const x = (OL.pub.roster || []).find(y => y.id === id); return x ? x.name : '?'; };
A.demanderPlace = d => {
  const id = OL.pub.roster[+d.n - 1].id; if (id === OL.uid) return A.photo();
  if (monEchange()) return toast('Annule d’abord ta demande en cours.');
  openDialog({ title: `La place de ${nomRoster(id)} ?`, text: `Si ${nomRoster(id)} accepte, vous échangez vos places autour du feu.`, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Demander', a: 'demanderPlaceOk', args: { id }, cls: 'primary' }] });
};
A.demanderPlaceOk = d => { S.ui.dialog = null; envoyer({ ech: { a: d.id, k: uid() }, repEch: undefined }); };
A.annulerEchange = () => envoyer({ ech: undefined });
A.repondreEchange = d => { envoyer({ repEch: { k: d.k, ok: +d.ok } }); };
const monEchange = () => { const e = ((OL.pub || {}).ech || []).find(x => x.de === OL.uid); return e && OL.envoi.ech && OL.envoi.ech.k === e.k ? e : null; };
function hEchanges() { // chez celui qui demande et chez celui à qui on demande
  const p = OL.pub; if (!p || !p.ech) return ''; const moi = monEchange(), rep = (OL.envoi.repEch || {}).k;
  return p.ech.filter(e => e.a === OL.uid && e.st === 'att' && e.k !== rep).map(e => `<div class="demande"><p><b>${esc(nomRoster(e.de))}</b> veut échanger sa place avec toi.</p><div class="row centre"><button class="btn small primary" data-a="repondreEchange" data-k="${e.k}" data-ok="1">Accepter</button><button class="btn small" data-a="repondreEchange" data-k="${e.k}" data-ok="0">Refuser</button></div></div>`).join('')
    + (moi ? `<div class="demande attend"><p>${moi.st === 'non' ? `<b>${esc(nomRoster(moi.a))}</b> préfère garder sa place.` : `Tu as demandé la place de <b>${esc(nomRoster(moi.a))}</b>…`}</p>${moi.st === 'non' ? '' : '<button class="btn small ghost" data-a="annulerEchange">Annuler la demande</button>'}</div>` : '');
}

/* ───────── Changer d'hôte ───────── */
const eligibles = () => S.players.filter(p => !p.local && p.id !== OL.uid && connecte(p.id));
const peutPasser = () => hote() && (solo() || !enJeu());
A.passerHote = () => openDialog({ title: 'Qui devient l’hôte ?', vue: () => { const L = eligibles();
  return `<p>${solo() ? 'Son téléphone fera tourner la partie. Tu restes un joueur comme les autres, et tu pourras partir.' : 'Cette personne devient le narrateur à ta place. Toi, tu deviens un joueur.'}</p>${L.length ? `<div class="chips">${L.map(p => `<button class="chip" data-a="passerHoteA" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>` : '<div class="alert warn">Personne n’est connecté pour l’instant.</div>'}`; }, buttons: [{ label: 'Annuler', a: 'closeDialog' }] });
A.passerHoteA = d => { const nom = nomJoueur(d.id);
  openDialog({ title: `${nom} devient l’hôte ?`, text: (enJeu() ? 'La partie continue où elle en est. ' : '') + `Seul ${nom} pourra ensuite te rendre ce rôle.`, html: solo() ? '' : `<label class="field-label" for="nomIn">Ton prénom, comme joueur</label><input id="nomIn" class="text-input" type="text" maxlength="16" value="${esc(S.ui.nomIn || lireNom())}" data-in="nomIn">`, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Confirmer', a: 'passerHoteOk', args: { id: d.id }, cls: 'primary' }] }); };
A.passerHoteOk = async d => {
  const auto = solo(), code = OL.code, moi = OL.uid, nom = auto ? OL.nom : (S.ui.nomIn || lireNom()).replace(/\s+/g, ' ').trim().slice(0, 16), p = S.players.find(x => x.id === d.id);
  if (!nom) return toast('Écris ton prénom.'); if (!p || !connecte(d.id)) { S.ui.dialog = null; return toast('Cette personne vient de se déconnecter.'); }
  S.ui.dialog = null; if (!auto) { S.game = null; S.players[S.players.indexOf(p)] = { id: moi, name: nomLibre(nom, S.players.filter(x => x !== p).map(x => x.name)) }; }
  const g = S.game, reprise = !!(g && g.auto && !g.ended && !g.auto.pause); if (reprise) g.auto.pause = Date.now(); // les chronos sont décalés chez le nouvel hôte
  if (g) g.finAt = null; clearInterval(battement); clearTimeout(autoWinT); clearTimeout(pubT); pubT = null;
  const envoi = OL.envoi, lu = OL.lu, imgs = Object.keys(OL.imgs).length, soiree = Object.assign({}, S.soiree, { imgs: OL.imgs, herite: imgs ? 1 : 0 });
  const paquet = JSON.stringify({ soiree, players: S.players, attente: S.attente, setup: S.setup, game: g, canaux: OL.dejaCanaux, privs: Object.keys(OL.dejaPriv), reprise });
  const pub = makePub(); if (pub.hid) pub.hid = d.id;
  occupe(`${p.name} prend la main…`);
  try { await Net.passer(code, d.id, paquet, JSON.stringify(pub), auto ? null : S.players.find(x => x.id === moi).name); }
  catch (e) { S.ui.occupe = null; if (reprise) A.autoPause(); if (auto) veillerAuto(); toast(msgErreur(e)); return changed(); }
  Store.oublier(); ecrire(KEY_NOM, nom); entrer('invite', code, nom, moi); OL.envoi = envoi; OL.lu = lu; OL.pub = pub; garderSession();
  S.ui.occupe = null; go('joueur'); toast(`${p.name} est maintenant l’hôte.`);
};
// Ce téléphone vient d'être choisi comme hôte
async function surHote(v) {
  if (v === OL.uid && OL.role === 'invite' && !OL.devient) {
    const ici = OL; OL.devient = true;
    try {
      const t = await Net.lirePasse(ici.code), d = t && lireSur(t); if (OL !== ici) return;
      if (!d) { OL.devient = false; return; }
      const { code, nom, uid: moi, envoi, lu } = ici, photos = ici.photos; S.soiree = d.soiree; S.players = d.players; S.attente = d.attente || []; S.game = d.game; S.setup = Object.assign(defaultSetup(), d.setup); S.present = null; Undo.stack = [];
      if (!solo()) await Net.retirer(code, moi); // le narrateur n'a pas de place autour du feu
      Store.now(); entrer('hote', code, solo() ? nom : '', moi); OL.photos = photos; OL.envoi = solo() ? envoi : {}; OL.lu = lu; OL.dejaCanaux = d.canaux || {}; (d.privs || []).forEach(k => { OL.dejaPriv[k] = '?'; }); garderSession();
      Net.oublierPasse(code).catch(() => {}); if (Tavlo.actif) { Tavlo.recu = ''; Tavlo.regler(true); Tavlo.dire({ type: 'tavlo-code', code }); } if (d.reprise && S.game) A.autoPause();
      go(ecranHote()); if (solo()) parler(`${nom} mène maintenant la partie.`);
      openDialog({ title: 'Tu es l’hôte', text: solo() ? 'Ton téléphone fait maintenant tourner la partie : garde cette page ouverte jusqu’à la fin. Tu joues toujours comme avant.' : 'Tu es le narrateur : garde cet appareil avec toi, c’est lui qui fait tourner la partie.', buttons: [{ label: 'Compris', a: 'closeDialog', cls: 'primary' }] });
      changed();
    } catch (e) { ici.devient = false; if (OL === ici) setTimeout(() => surHote(v), 3000); }
  } else if (v !== OL.uid && hote()) { sortir('Quelqu’un d’autre mène maintenant cette partie.'); } // reprise sur un vieil onglet
}

/* ───────── Regarder les rôles et en proposer ───────── */
// Dans Tavlo, les idées sont rangées au salon : on les retrouve d'un écran à l'autre
const MAX_PROPOS = 5, mesPropos = () => (Tavlo.actif ? Tavlo.mesIdees() : OL.envoi.props || []), choisiDeja = (P, id) => (P.cachee ? false : Tavlo.actif ? Tavlo.choisi(id) : P.comp[id]);
A.tousRoles = () => openDialog({ title: 'Les rôles', cls: 'tous-roles', vue: () => { const P = OL.pub, moi = mesPropos(), n = P.props || {};
  return `<p>Touche « Proposer » : l’hôte voit tes idées en préparant la partie (${MAX_PROPOS} au plus).</p>${GROUPS.map(gr => `<h4>${esc(gr.name)}</h4>${ROLES.filter(r => r.group === gr.id && !r.multi).map(r => { const dedans = choisiDeja(P, r.id), oui = moi.includes(r.id);
    return `<div class="role-ligne">${roleArt(r.id)}<div><b>${esc(r.name)}</b><p>${esc(r.desc)}</p>${n[r.id] ? `<small>${plural(n[r.id], 'proposition', 'propositions')}</small>` : ''}</div>${dedans ? '<span class="deja">Choisi</span>' : `<button class="btn small ${oui ? 'on' : ''}" data-a="proposer" data-r="${r.id}" aria-pressed="${oui}">${oui ? 'Proposé' : 'Proposer'}</button>`}</div>`; }).join('')}`).join('')}`; }, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
A.proposer = d => { const L = mesPropos(); if (!L.includes(d.r) && L.length >= MAX_PROPOS) return toast(`${MAX_PROPOS} rôles au plus. Retire d’abord une idée.`); if (Tavlo.actif) return Tavlo.dire({ type: 'tavlo-idee', v: d.r }); envoyer({ props: L.includes(d.r) ? L.filter(x => x !== d.r) : [...L, d.r] }); };
function propositions() { // { rôle: [prénoms] }, chez l'hôte
  const out = {}; if (enJeu()) return out; if (Tavlo.actif) return Tavlo.idees();
  for (const p of S.players) { const m = p.id === OL.uid ? OL.envoi : lireSur(OL.envois[p.id] || 'null'); if (m && Array.isArray(m.props)) m.props.slice(0, MAX_PROPOS).forEach(r => { if (ROLE[r] && !ROLE[r].multi) (out[r] = out[r] || []).push(p.name); }); }
  return out;
}
function hPropositions() {
  const P = propositions(), L = Object.keys(P).sort((a, b) => P[b].length - P[a].length); if (!L.length) return '';
  return `<div class="propos"><span class="field-label">Proposés par les joueurs</span>${L.map(r => { const on = !!S.setup.roles[r]; return `<div class="propos-l">${roleArt(r)}<span><b>${esc(roleName(r))}</b><small>${esc(P[r].join(', '))}</small></span><button class="btn small ${on ? 'on' : ''}" data-a="toggleRole" data-r="${r}" aria-pressed="${on}">${on ? 'Ajouté' : 'Ajouter'}</button></div>`; }).join('')}</div>`;
}

/* ───────── Tout ce que l'hôte lit dans les envois, en plus du jeu ───────── */
function recevoirGens(id, m) {
  if (!m || typeof m !== 'object') return false; let ok = recevoirSalon(id, m);
  for (const c of Object.values(OL.reclame)) if (c.old === id && c.st === 'att') {
    if (m.pong === c.k && !c.pong) c.pong = 1;
    if (m.garde === c.k) { refuser(c); ok = true; }
    if (m.cede === c.k) { const p = [...S.players, ...S.attente].find(x => x.id === id); if (p) { reprendrePlace(p, c.id); ok = true; } }
  }
  const cle = JSON.stringify(propositions()); if (OL.propsCle !== cle) { OL.propsCle = cle; ok = true; }
  return ok;
}
function pubGens(pub) { // visible de tous
  const R = Object.values(OL.reclame); if (R.length) pub.reclame = R.map(c => ({ id: c.id, old: c.old, k: c.k, st: c.st }));
  if (enJeu()) return; const E = Object.values(OL.ech), P = propositions(); if (E.length) pub.ech = E; if (Object.keys(P).length) pub.props = Object.fromEntries(Object.entries(P).map(([r, L]) => [r, L.length]));
}
