/* ═════════ Les discussions (parties sans narrateur) ═════════
   v : le village (tout le monde lit, les vivants écrivent le jour), l : les loups (pendant leur tour),
   m : les morts, s : les Sœurs, f : les Frères, a : les amoureux (la nuit). Les droits sont vérifiés par la base, pas par le téléphone. */
const $d = id => document.getElementById(id);
const CANAUX = { v: 'Village', l: 'Loups', m: 'Morts', s: 'Sœurs', f: 'Frères', a: 'Amoureux' };
const neufCH = () => ({ canal: 'v', msgs: {}, vus: {}, stop: {}, noms: {}, ouvert: false, dernier: 0, brouillon: {} });
let CH = neufCH();
const monPriv = () => { const p = OL.pub; return OL.priv && p && OL.priv.g === p.gid ? OL.priv : null; };
function canauxOuverts() { // ceux que ce joueur peut lire maintenant, du plus au moins urgent
  const p = OL.pub; if (!OL.role || !p || !p.auto) return [];
  const pr = p.phase === 'jeu' ? monPriv() : null, L = pr && pr.can ? Object.keys(pr.can) : [];
  return OL.joueurs[OL.uid] ? [...L, 'v'] : [];
}
function peutEcrire(c) {
  const p = OL.pub; if (!p) return false; if (p.phase !== 'jeu') return true; if (c !== 'v') return canauxOuverts().includes(c);
  const moi = moiPub(); return !!(moi && moi.a && p.sec !== 'nuit');
}
function pourquoiMuet() {
  const p = OL.pub, moi = moiPub();
  return !moi ? 'Tu regardes cette partie. Tu joueras la prochaine.' : !moi.a ? 'Tu es mort : tu lis le village, mais il ne t’entend plus.' : 'Le village dort. La discussion reprend au matin.';
}
function viderDiscussions() { Object.values(CH.stop).forEach(f => f()); CH = neufCH(); $d('chat-m').value = ''; fermerChat(); majChat(); }
// À chaque changement : on suit les bonnes discussions, on oublie les autres
function majDiscussions() {
  const L = canauxOuverts();
  for (const c of Object.keys(CH.stop)) if (!L.includes(c)) { CH.stop[c](); delete CH.stop[c]; delete CH.msgs[c]; delete CH.vus[c]; }
  for (const c of L) if (!CH.stop[c]) {
    const ici = CH; let fini = false;
    const f = Net.suivreChat(OL.code, c, map => { if (CH === ici && !fini) surChat(c, map); }, () => { fini = true; if (CH === ici) delete CH.stop[c]; });
    if (!fini) CH.stop[c] = () => { fini = true; f(); };
  }
  const cle = L.join('');
  if (CH.cle !== cle) { const neuf = L.find(c => !(CH.cle || '').includes(c)); if (neuf || !L.includes(CH.canal)) changerCanal(L[0] || 'v'); CH.cle = cle; }
  majChat();
}
function surChat(c, map) {
  const L = Object.keys(map).sort().filter(id => map[id] && typeof map[id].m === 'string').map(id => ({ id, u: map[id].u, m: map[id].m }));
  CH.msgs[c] = L;
  if (CH.vus[c] === undefined || (CH.canal === c && chatVisible())) CH.vus[c] = L.length ? L[L.length - 1].id : '';
  if (CH.canal === c) listeChat();
  apercuChat(); majChat(); if (MJ.ouvert) majMini();
}
const dock = () => S.screen === 'joueur' && !!(OL.pub && OL.pub.auto) && innerWidth >= 1080 && innerHeight >= 480; // grand écran : discussion toujours visible
const chatVisible = () => CH.ouvert || dock();
const nonLus = c => (CH.msgs[c] || []).filter(m => m.id > (CH.vus[c] || '') && m.u !== OL.uid && m.u !== '*').length;
const nomChat = u => { const p = OL.pub, x = p && (p.seats || p.roster || []).find(y => y.id === u); if (x) CH.noms[u] = x.name; else if (!CH.noms[u] && OL.joueurs[u]) CH.noms[u] = OL.joueurs[u].nom; return CH.noms[u] || 'Ancien joueur'; };
function noeud(tag, cls, texte) { const e = document.createElement(tag); if (cls) e.className = cls; if (texte !== undefined) e.textContent = texte; return e; }
function changerCanal(c) { CH.brouillon[CH.canal] = $d('chat-m').value; CH.canal = c; $d('chat-m').value = CH.brouillon[c] || ''; const L = CH.msgs[c] || []; if (chatVisible()) CH.vus[c] = L.length ? L[L.length - 1].id : ''; listeChat(true); }
function listeChat(bas) {
  const el = $d('chat-liste'), L = CH.msgs[CH.canal] || [], f = document.createDocumentFragment(); let u = null;
  bas = bas || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  L.forEach(m => {
    if (m.u === '*') { u = null; return f.append(noeud('li', 'sep', m.m)); }
    const li = noeud('li', 'msg' + (m.u === OL.uid ? ' moi' : ''));
    if (m.u !== u && m.u !== OL.uid) li.append(noeud('span', 'qui', nomChat(m.u)));
    li.append(noeud('p', '', m.m)); u = m.u; f.append(li);
  });
  if (!L.length) f.append(noeud('li', 'sep', CH.canal === 'l' ? 'Entre loups : mettez-vous d’accord' : CH.canal === 'm' ? 'Entre morts : les vivants ne lisent rien ici' : CH.canal === 'a' ? 'Rien que vous deux' : 'Aucun message pour l’instant'));
  el.replaceChildren(f); if (bas) el.scrollTop = el.scrollHeight;
}
/* Les derniers messages, dans l'écran de jeu. Remplis après coup : l'écran ne se redessine pas à chaque message. */
function hDiscussion(c, titre) {
  return `<section class="disc"><h2 class="jr-h">${esc(titre || 'Discussion')}</h2><button class="apercu" data-a="chatOuvrir" data-c="${c}" data-f="1" aria-label="Ouvrir la discussion"><span data-apercu="${c}"></span><span class="apercu-b">${icon('scroll-unfurled')}${peutEcrire(c) ? 'Écrire un message' : 'Lire la discussion'}</span></button></section>`;
}
function apercuChat() {
  const L = canauxOuverts(), n = chatVisible() ? 0 : L.reduce((s, c) => s + nonLus(c), 0);
  document.querySelectorAll('[data-chat-n]').forEach(b => { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; });
  document.querySelectorAll('[data-apercu]').forEach(a => {
    const M = (CH.msgs[a.dataset.apercu] || []).slice(-3);
    a.replaceChildren(...(M.length ? M.map(m => { const p = noeud('span', 'l' + (m.u === '*' ? ' sys' : '')); if (m.u !== '*') p.append(noeud('b', '', m.u === OL.uid ? 'Toi' : nomChat(m.u)), ' '); p.append(m.m); return p; }) : [noeud('span', 'l rien', 'Aucun message pour l’instant.')]));
  });
}
const boutonChat = () => `<button class="iconbtn" data-a="chatOuvrir" aria-label="Discussion">${icon('talk')}<i class="pastille" data-chat-n hidden></i></button>`;
// Ce qui attend le joueur pendant qu'il lit la discussion
function etapeChat() {
  const p = OL.pub, moi = moiPub(), pr = monPriv(), e = OL.envoi; if (!p || p.phase === 'salon') return null;
  if (p.phase === 'fin') return ['La partie est finie', 'Voir'];
  if (!moi) return null;
  if (nouvelle(p, moi, pr)) return ['Il t’arrive quelque chose', 'Voir'];
  if (pr && pr.choix && !(e.choix && e.choix.id === pr.choix.id)) return ['À toi de choisir', 'Y aller'];
  if (p.type === 'dist' && !p.vus.includes(moi.n)) return ['Ta carte t’attend', 'Voir'];
  if (pr && pr.act && !pr.act.fait && CH.canal === 'v') return ['C’est ton tour', 'Y aller'];
  if (pr && pr.act && pr.act.k === 'loups') { const v = (pr.act.vise || {})[moi.n]; return v && v[1] ? null : ['Choisissez votre victime', 'Choisir']; }
  if (p.vote && p.vote.stage === 'ouvert' && p.vote.voters.includes(moi.n) && !p.vote.fait.includes(moi.n)) return ['Le vote est ouvert', 'Voter'];
  if (p.attend) return [attenteTexte(p), 'Voir'];
  if (p.rev) return ['Quelqu’un est mort', 'Voir'];
  return null;
}
function majChat() {
  const L = canauxOuverts(), on = L.length > 0, el = $d('chat');
  if (!on && CH.ouvert) CH.ouvert = false;
  el.hidden = !on || !chatVisible(); if (el.hidden) return apercuChat();
  $d('chat-onglets').hidden = L.length < 2;
  $d('chat-onglets').replaceChildren(...(L.length < 2 ? [] : L.map(c => { const b = noeud('button', c === CH.canal ? 'on' : '', CANAUX[c]); b.dataset.a = 'chatCanal'; b.dataset.c = c; const n = c === CH.canal ? 0 : nonLus(c); if (n) b.append(noeud('i', '', String(n))); return b; })));
  $d('chat-titre').textContent = L.length < 2 ? 'Discussion' : CANAUX[CH.canal];
  const et = dock() ? null : etapeChat(), b = $d('chat-etape'), ok = peutEcrire(CH.canal);
  b.hidden = !et; if (et) { b.firstElementChild.textContent = et[0]; b.lastElementChild.textContent = et[1]; }
  $d('chat-form').hidden = !ok; $d('chat-muet').hidden = ok; if (!ok) $d('chat-muet').textContent = pourquoiMuet();
  const p = OL.pub, act = CH.canal !== 'v' && monPriv() && monPriv().act, fin = act ? act.fin : p.chrono && p.chrono.fin ? p.chrono.fin : p.fin, h = $d('chat-clock');
  h.hidden = !fin || dock(); if (fin) { h.dataset.fin = fin; h.textContent = fmtTime(fin - maintenant()); }
  apercuChat();
}
function tailleChat() { // le clavier du téléphone recouvre l'écran : la discussion se met à la taille visible
  const v = window.visualViewport, el = $d('chat'), li = $d('chat-liste'); if (!v) return;
  if (!CH.ouvert || dock()) { el.style.height = el.style.transform = ''; return; }
  const bas = li.scrollHeight - li.scrollTop - li.clientHeight < 80;
  el.style.height = v.height + 'px'; el.style.transform = `translateY(${v.offsetTop}px)`;
  if (bas) li.scrollTop = li.scrollHeight;
}
function fermerChat() { CH.ouvert = false; const el = $d('chat'); el.hidden = !dock(); el.style.height = el.style.transform = ''; if (el.contains(document.activeElement)) document.activeElement.blur(); }
const dire = t => { $d('chat-err').textContent = t; };
A.chatOuvrir = d => {
  if (!canauxOuverts().length) return;
  CH.ouvert = true; dire(''); changerCanal(d.c && canauxOuverts().includes(d.c) ? d.c : canauxOuverts().includes(CH.canal) ? CH.canal : 'v');
  majChat(); tailleChat(); listeChat(true); if (d.f && peutEcrire(CH.canal)) $d('chat-m').focus();
};
A.chatFermer = () => { fermerChat(); apercuChat(); };
A.chatCanal = d => { changerCanal(d.c); dire(''); majChat(); };
A.chatEnvoyer = () => {
  const el = $d('chat-m'), c = CH.canal, p = OL.pub; let m = el.value.replace(/\s+/g, ' ').trim();
  if (!m || !p || !peutEcrire(c) || Date.now() - CH.dernier < 400) return;
  const moi = moiPub(), z = c === 'v' && p.phase === 'jeu' && p.ev && p.ev.zoo && moi && p.ev.zoo[moi.n]; // Le zoo : le cri part tout seul
  if (z) m = `« ${ZOO_CRIS[ZOO_ANIMALS.indexOf(z)]} ! » ${m}`;
  m = m.slice(0, 300); CH.dernier = Date.now(); const avant = el.value; el.value = ''; dire(''); el.focus();
  Net.message(OL.code, c, m).catch(() => { if (!el.value) el.value = avant; dire(peutEcrire(c) ? 'Message non envoyé. Vérifie ta connexion et réessaie.' : 'Trop tard, cette discussion est fermée.'); });
};
$d('chat-form').addEventListener('submit', e => { e.preventDefault(); A.chatEnvoyer(); });
$d('chat-m').addEventListener('input', () => dire(''));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && CH.ouvert && !S.ui.dialog) A.chatFermer(); });
if (window.visualViewport) ['resize', 'scroll'].forEach(t => window.visualViewport.addEventListener(t, tailleChat));
