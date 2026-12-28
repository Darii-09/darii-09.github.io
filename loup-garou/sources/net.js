// Liaison avec Firebase. Le reste du site ne connaît que ces fonctions (window.Net).
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, connectDatabaseEmulator, ref, get, set, push, query, limitToLast, update, remove, onValue, onDisconnect, serverTimestamp } from 'firebase/database';
import qrcode from 'qrcode-generator';

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
let auth = null, db = null, uid = null, offset = 0;

const p = (code, suite) => ref(db, 'lg/' + code + (suite ? '/' + suite : ''));
const delai = (promesse, ms = 12000) => Promise.race([promesse, new Promise((_, non) => setTimeout(() => non({ code: 'delai' }), ms))]);
// 5 lettres : le menu « La Table » reconnaît ainsi une partie de Loup-Garou (Infiltrés en a 4)
const nouveauCode = () => [...crypto.getRandomValues(new Uint32Array(5))].map(x => LETTRES[x % LETTRES.length]).join('');

export async function connecter(cfg) {
  if (!auth) {
    const app = initializeApp(cfg);
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
    db = getDatabase(app);
    if (cfg.essai) {                                   // serveur de test local seulement
      connectAuthEmulator(auth, cfg.essai.auth, { disableWarnings: true });
      connectDatabaseEmulator(db, cfg.essai.hote, cfg.essai.port);
    }
  }
  await delai(auth.authStateReady());
  if (!auth.currentUser) await delai(signInAnonymously(auth));
  uid = auth.currentUser.uid;
  return uid;
}
export async function creer(pub) {
  for (let i = 0; i < 6; i++) {
    const code = nouveauCode();
    if ((await delai(get(p(code, 'hote')))).exists() && i < 5) continue;
    try { await delai(set(p(code), { hote: uid, cree: serverTimestamp(), pub })); return code; } catch (e) { if (i === 5) throw e; }
  }
  throw { code: 'code' };
}
export async function lire(code) {
  const [h, j] = await delai(Promise.all([get(p(code, 'hote')), get(p(code, 'joueurs'))]));
  return { hote: h.val(), joueurs: j.val() || {} };
}
export const rejoindre = (code, nom) => delai(set(p(code, 'joueurs/' + uid), { nom, en: true, t: serverTimestamp() }));

// hote : fait tourner la partie. present : a sa place parmi les joueurs (le narrateur, lui, n'en a pas)
export function ecouter(code, hote, present, cb) {
  const stop = [];
  const suivre = (r, fn) => stop.push(onValue(r, s => fn(s.val()), e => cb.erreur && cb.erreur(e)));
  suivre(ref(db, '.info/serverTimeOffset'), v => { offset = v || 0; });
  suivre(ref(db, '.info/connected'), async on => {
    cb.etat(!!on);
    if (!on || !present) return;
    const en = p(code, 'joueurs/' + uid + '/en');
    try { await onDisconnect(en).set(false); await set(en, true); } catch (e) { /* retiré de la partie entre-temps */ }
  });
  suivre(p(code, 'hote'), v => { if (v === null) cb.fermee(); else cb.hote(v); });
  suivre(p(code, 'photo'), v => cb.photos(v || {}));
  suivre(p(code, 'joueurs'), v => cb.joueurs(v || {}));
  if (hote) suivre(p(code, 'envois'), v => cb.envois(v || {}));
  else {
    suivre(p(code, 'pub'), v => cb.pub(v));
    suivre(p(code, 'priv/' + uid), v => cb.priv(v));
  }
  return () => stop.forEach(f => f());
}
export const publier = (code, maj) => update(p(code), maj);
export const rafraichir = code => set(p(code, 'cree'), serverTimestamp());
export const envoyer = (code, texte) => set(p(code, 'envois/' + uid), texte);
// Discussions : v le village, l les loups, m les morts, s les Sœurs, f les Frères, a les amoureux
export const message = (code, canal, m) => push(p(code, 'chat/' + canal), { u: uid, m, t: serverTimestamp() });
export const systeme = (code, m) => push(p(code, 'chat/v'), { u: '*', m, t: serverTimestamp() });
export const suivreChat = (code, canal, fn, fini) => onValue(query(p(code, 'chat/' + canal), limitToLast(200)), s => fn(s.val() || {}), fini);
// Photo de profil : elle s'efface toute seule quand l'appareil se déconnecte
export async function photo(code, d) { const r = p(code, 'photo/' + uid); await onDisconnect(r).remove(); await set(r, d); }
// Changement d'hôte : tout l'état de la partie va dans une boîte que seul le nouvel hôte peut ouvrir
export const passer = (code, id, paquet, pub, nom) => delai(update(p(code), Object.assign({ hote: id, ['passe/' + id]: paquet, pub }, nom ? { ['joueurs/' + uid]: { nom, en: true, t: serverTimestamp() } } : {})), 20000);
export const lirePasse = async code => (await delai(get(p(code, 'passe/' + uid)), 20000)).val();
export const oublierPasse = code => remove(p(code, 'passe'));
export const image = async (code, role) => (await delai(get(p(code, 'img/' + role)), 30000)).val();
export const poserImage = (code, role, v) => set(p(code, 'img/' + role), v);
export const retirer = (code, id) => update(p(code), { ['joueurs/' + id]: null, ['priv/' + id]: null, ['envois/' + id]: null, ['photo/' + id]: null });
export async function quitter(code) {
  await onDisconnect(p(code, 'joueurs/' + uid + '/en')).cancel();
  await remove(p(code, 'photo/' + uid));
  await remove(p(code, 'envois/' + uid));
  await remove(p(code, 'joueurs/' + uid));
}
export const fermer = code => remove(p(code));
export const decalage = () => offset;

export function qr(texte) {
  const q = qrcode(0, 'M'); q.addData(texte); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" role="img" aria-label="QR code de la partie" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
