/* ═════════ En ligne : créer, rejoindre, publier, recevoir ═════════ */
let arretEcoute = null, minuterie = 0, publiPrevue = false, dejaPub = '', dejaPriv = {};
const messageErreur = e => (e && e.code === 'delai' ? 'Le serveur ne répond pas. Vérifie ta connexion.' : e && /network|offline/i.test(e.code || e.message || '') ? 'Pas de connexion Internet.' : 'Ça n’a pas marché. Réessaie dans un instant.');
const CFG = () => window.INFILTRES_FIREBASE;
const garderSession = () => ecrireCle(CLE.sess, OL.role ? JSON.stringify({ code: OL.code, role: OL.role, nom: U.nom, t: Date.now(), envoi: OL.envoi }) : null);
const persister = () => { if (S && hote()) ecrireCle(CLE.hote, JSON.stringify({ code: OL.code, S })); };

async function avec(f) { if (U.occupe) return; U.occupe = true; U.err = ''; render(); try { if (!window.Net) throw { code: 'network' }; OL.uid = await Net.connecter(CFG()); await f(); } catch (e) { U.err = e && e.dit ? e.dit : messageErreur(e); if (!(e && e.dit)) console.warn('pifometre', e && (e.code || e.message)); } U.occupe = false; render(); }
const propreNom = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, DANS_TAVLO ? 16 : 14);
A.creer = () => { const nom = propreNom(U.nom); if (!nom) { U.err = 'Écris ton prénom.'; return render(); } U.nom = nom; ecrireCle(CLE.nom, nom); avec(async () => {
  S = nouvelEtat(OL.uid, nom); OL.joueurs = {}; const code = await Net.creer(JSON.stringify(fairePub())); await Net.rejoindre(code, nom); entrer(code, 'hote'); persister();
}); };
A.rejoindre = () => { const nom = propreNom(U.nom), code = U.code.toUpperCase().replace(/[^A-Z]/g, ''); U.code = code;
  if (code.length !== 6) { U.err = 'Le code a 6 lettres.'; return render(); } if (!nom) { U.err = 'Écris ton prénom.'; return render(); }
  U.nom = nom; ecrireCle(CLE.nom, nom); avec(() => rejoindre(code, nom)); };
async function rejoindre(code, nom, cestMoi) {
  const info = await Net.lire(code); if (!info.hote) throw { dit: 'Aucune partie avec ce code. Vérifie les lettres.' };
  if (info.hote === OL.uid) { const g = lireJson(CLE.hote, null); if (g && g.code === code) return reprendreHote(g); throw { dit: 'Tu étais l’hôte de cette partie, mais elle n’est plus sur ce téléphone.' }; }
  const autres = Object.entries(info.joueurs).filter(([id]) => id !== OL.uid), meme = autres.find(([, j]) => norm(j.nom) === norm(nom));
  if (meme && meme[0] === info.hote) throw { dit: `${nom} est déjà le prénom de l’hôte. Ajoute une initiale.` };
  if (meme && meme[1].en !== false && !cestMoi) { ouvrirDial({ titre: `${nom} est déjà là`, vue: () => `<p>Si c’est toi sur un autre appareil ou dans une autre page, tu peux reprendre ta place, avec tes points.</p>`, boutons: [{ t: 'C’est moi, reprendre', c: '', a: 'cestMoi' }, { t: 'Changer de prénom', a: 'fermerDial' }] }); return; }
  if (!meme && autres.length >= MAX && !info.joueurs[OL.uid]) throw { dit: `La partie est complète : ${MAX} joueurs au plus.` };
  await Net.rejoindre(code, nom); entrer(code, 'invite');
}
A.cestMoi = () => { A.fermerDial(); avec(() => rejoindre(U.code, U.nom, true)); };

function entrer(code, role, envoi) {
  quitterEcoute(); Object.assign(OL, { role, code, pub: null, priv: null, joueurs: OL.joueurs || {}, envoi: envoi || {}, perdu: false, hote: role === 'hote' ? OL.uid : '', reac: null, vuReac: {}, verdict: null }); CHAT.L = []; CHAT.lus = 0; CHAT.prems = true; OEU.vider();
  dejaPub = ''; dejaPriv = {}; U.ecran = 'jeu'; garderSession(); try { history.replaceState(null, '', '#' + code); } catch (e) { /* page intégrée */ }
  ecouter(); if (role === 'hote') { minuterie = setInterval(battre, 400); publierBientot(); } garderAllume(); render();
}
function ecouter() {
  const ici = OL.code, role = OL.role, si = f => x => { if (OL.code === ici && OL.role === role) f(x); };
  arretEcoute = Net.ecouter(OL.code, hote(), {
    etat: si(on => { OL.connecte = on; if (on) { setTimeout(si(() => envoyerPhoto()), 400); if (hote()) { dejaPub = ''; dejaPriv = {}; publierBientot(); Net.rafraichir(OL.code).catch(() => {}); } } render(); }),
    fermee: si(() => partieFinie('L’hôte a fermé la partie.')), hote: si(surHote),
    joueurs: si(m => { OL.joueurs = m; if (hote()) surJoueurs(m); else if (OL.pub && !m[OL.uid]) setTimeout(si(() => { if (!OL.joueurs[OL.uid]) partieFinie({ refus: 'Ce prénom est déjà pris. Entre avec un autre.', repris: 'Tu continues sur ton autre appareil.', plein: 'La partie est complète.' }[(OL.pub.sort || {})[OL.uid]] || 'Tu n’es plus dans la partie.'); }), 900); render(); }),
    photos: si(surPhotos), reac: si(surReac), chat: si(surChat),
    envois: si(m => Object.entries(m).forEach(([u, t]) => { if (u === OL.uid || OL['lu' + u] === t) return; OL['lu' + u] = t; try { recevoir(u, JSON.parse(t)); } catch (e) { /* envoi illisible */ } })),
    pub: si(t => { if (!t) return; try { const p = JSON.parse(t), ph = OL.pub && OL.pub.ph; OL.pub = p; surPub(p, ph); } catch (e) { return; } render(); }),
    priv: si(t => { try { OL.priv = t ? JSON.parse(t) : null; } catch (e) { OL.priv = null; } render(); }),
    erreur: e => console.warn('ecoute', e && e.code),
  });
}
function quitterEcoute() { if (arretEcoute) arretEcoute(); arretEcoute = null; clearInterval(minuterie); Object.keys(OL).filter(k => k.startsWith('lu')).forEach(k => delete OL[k]); Object.values(OL.photos).forEach(p => URL.revokeObjectURL(p.url)); OL.photos = {}; }
function partieFinie(mot) { quitterEcoute(); arreterSon(); if (hote()) { S = null; ecrireCle(CLE.hote, null); } Object.assign(OL, { role: null, code: '', pub: null, priv: null, joueurs: {}, envoi: {} }); garderSession(); if (DIAL) A.fermerDial(); A.chatFermer(); U.ecran = 'accueil'; U.err = ''; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* page intégrée */ } if (mot && !Tavlo.actif) toast(mot); render(); }

/* Publier : `pub` pour tous, `priv` pour chacun, seulement ce qui a changé */
function publierBientot() { if (!publiPrevue) { publiPrevue = true; setTimeout(() => { publiPrevue = false; publier(); }, 40); } }
function publier() {
  if (!S || !hote()) return; const pub = fairePub(), t = JSON.stringify(pub), majs = aEcrire; aEcrire = {};
  if (t !== dejaPub) { majs.pub = t; dejaPub = t; }
  S.js.forEach(j => { const q = JSON.stringify(fairePriv(j)); if (j.id === OL.uid) OL.priv = JSON.parse(q); else if (!j.robot && !j.parti && dejaPriv[j.id] !== q) { dejaPriv[j.id] = q; if (OL.joueurs[j.id]) majs['priv/' + j.id] = q; else delete dejaPriv[j.id]; } });
  const ph = OL.pub && OL.pub.ph; OL.pub = JSON.parse(t); surPub(OL.pub, ph);
  if (Object.keys(majs).length) Net.publier(OL.code, majs).catch(e => { console.warn('publier', e && (e.code || e.message)); dejaPub = ''; });
  render();
}
/* Envoyer ma réponse. L'hôte se l'adresse directement. */
function envoyer(o) { OL.envoi = Object.assign({}, OL.envoi, o); const t = JSON.stringify(OL.envoi); garderSession(); if (hote()) recevoir(OL.uid, JSON.parse(t)); else Net.envoyer(OL.code, t).catch(() => toast('Ta réponse n’est pas partie. Vérifie ta connexion.')); render(); }
const repondre = o => envoyer(Object.assign({ v: undefined, j: undefined, f: undefined, k: OL.pub.e.k }, o));
const maRep = () => (OL.pub && OL.pub.e && OL.envoi.k === OL.pub.e.k ? OL.envoi : null);

function surPub(p, avant) { if (Tavlo.actif && avant === 'salon' && p.ph === 'jeu') Tavlo.dire({ type: 'tavlo-partie' }); if (hote()) return; surReclame(p); }

/* L'hôte voit arriver et partir les joueurs */
function surJoueurs(map) {
  let bouge = false;
  for (const id of Object.keys(map)) {
    const j = J(id); if (j) { if (j.parti) { j.parti = 0; bouge = true; } continue; }
    if ((S.recl || []).some(r => r.id === id)) continue;
    const ancien = S.js.find(x => !x.robot && x.id !== OL.uid && norm(x.nom) === norm(map[id].nom));
    if (ancien) { if (ancien.parti || !map[ancien.id] || map[ancien.id].en === false) rendrePlace(ancien, id); else reclamer(ancien, id); bouge = true; continue; }
    if (S.js.filter(x => !x.parti).length >= MAX) { const r = S.js.find(x => x.robot && S.phase === 'salon'); if (r) S.js.splice(S.js.indexOf(r), 1); else { if (!(S.sort || {})[id]) { S.sort = Object.assign({}, S.sort, { [id]: 'plein' }); bouge = true; setTimeout(() => Net.retirer(OL.code, id).catch(() => {}), 500); } continue; } }
    S.js.push(nouveauJoueur(id, map[id].nom, couleurLibre())); bouge = true;
  }
  for (const j of S.js) if (!j.robot && !j.parti && j.id !== OL.uid && !map[j.id]) { bouge = true; if (S.phase === 'salon') S.js.splice(S.js.indexOf(j), 1); else j.parti = 1; }
  if (bouge) { publierBientot(); persister(); } verifier();
}
A.reprendre = () => { const s = lireJson(CLE.sess, null); if (!s) return; U.nom = s.nom || U.nom; U.code = s.code; avec(() => reprise(s)); };
async function reprise(s) {
  const info = await Net.lire(s.code); if (!info.hote) { ecrireCle(CLE.sess, null); throw { dit: 'Cette partie est terminée.' }; }
  if (info.hote === OL.uid) { const g = lireJson(CLE.hote, null); if (g && g.code === s.code) return reprendreHote(g); }
  if (!info.joueurs[OL.uid]) return rejoindre(s.code, s.nom);
  entrer(s.code, 'invite', s.envoi);
}
async function reprendreHote(g) { S = g.S; const j = J(OL.uid); await Net.rejoindre(g.code, j ? j.nom : U.nom); const s = lireJson(CLE.sess, null); entrer(g.code, 'hote', s && s.code === g.code ? s.envoi : {}); }
A.quitter = () => ouvrirDial({ titre: hote() ? 'Fermer la partie ?' : 'Quitter la partie ?', vue: () => `<p>${hote() ? 'La partie s’arrête pour tout le monde. Si vous voulez continuer sans toi, change d’abord d’hôte.' : 'Tu pourras revenir avec le même code et le même prénom.'}</p>`, boutons: [{ t: hote() ? 'Fermer pour tous' : 'Quitter', c: 'rouge', a: 'quitterOk' }, ...(hote() ? [{ t: 'Changer d’hôte', a: 'passerHote' }] : []), { t: 'Rester', a: 'fermerDial' }] });
A.quitterOk = async () => { const h = hote(), c = OL.code; partieFinie(''); try { await (h ? Net.fermer(c) : Net.quitter(c)); } catch (e) { /* hors ligne */ } };
