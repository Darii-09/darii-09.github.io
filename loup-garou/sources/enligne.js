/* ═════════ Les téléphones ═════════
   L'appareil du narrateur fait tourner la partie. Il publie « pub », ce que tout le village peut voir,
   et « priv », la carte de chacun, que seul son propriétaire peut lire. Les téléphones des joueurs
   affichent pub + priv et renvoient leurs choix (carte vue, vote, cible) au narrateur.
   Sans narrateur, c'est l'appareil de l'hôte qui fait tourner la partie : il joue aussi, avec le même écran
   que les autres (voir meneur.js). */
const CFG = window.INFILTRES_FIREBASE || null;
const vide = role => ({ role: role || null, code: '', nom: '', uid: '', pub: null, priv: null, joueurs: {}, envois: {}, envoi: {}, lu: [], photos: {}, reclame: {}, ech: {}, mini: null, imgs: {}, dejaPub: null, dejaPriv: {}, dejaCanaux: {}, connecte: true, perdu: false, sel: null, stop: null });
var OL = vide();
const hote = () => OL.role === 'hote';
const lireSur = t => { try { return JSON.parse(t); } catch (e) { return null; } };
const codeDuLien = () => { const m = /^#([A-Za-z]{5})$/.exec(location.hash); return m ? m[1].toUpperCase() : ''; };
const lienPartie = () => location.origin + location.pathname + '#' + OL.code;
const maintenant = () => Date.now() + (window.Net ? Net.decalage() : 0); // heure du serveur, la même pour tous

let chargement = null;
function chargerNet() {
  if (window.Net) return Promise.resolve();
  if (!chargement) chargement = new Promise((oui, non) => {
    const s = document.createElement('script'); s.src = 'net.js';
    s.onload = oui; s.onerror = () => { chargement = null; non({ code: 'delai' }); };
    document.head.appendChild(s);
  });
  return chargement;
}
function msgErreur(e) {
  const c = String((e && e.code) || (e && e.message) || '').toLowerCase();
  if (/permission/.test(c)) return 'La base en ligne a refusé l’accès. Vérifie les règles dans Firebase.';
  if (/too-many/.test(c)) return 'Trop de connexions d’un coup. Attends une minute et réessaie.';
  return 'Pas de réponse du serveur. Vérifie ta connexion internet et réessaie.';
}

/* ───────── Entrer, reprendre, sortir ───────── */
async function creerSoiree(village, auto, nom) {
  occupe('Le village s’installe autour du feu…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG);
    const code = await Net.creer(JSON.stringify({ v: 1, phase: 'salon', village, roster: [] }));
    Store.oublier();
    S.soiree = { village, code, started: Date.now(), imgs: {} };
    if (auto) { S.soiree.auto = 1; await Net.rejoindre(code, nom); ecrire(KEY_NOM, nom); }
    S.setup.prevu = null;
    Store.now();
    entrer('hote', code, auto ? nom : '', moi);
    S.ui.occupe = null; go('salon');
  } catch (e) { S.ui.occupe = null; S.ui.erreur = msgErreur(e); render(); }
}
async function rejoindre(nom, code, cestMoi) {
  S.ui.erreur = null;
  occupe('Tu approches du feu…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG), info = await Net.lire(code);
    const autres = Object.entries(info.joueurs).filter(([id]) => id !== moi).map(x => x[1]);
    let non = null;
    if (!info.hote) non = `Aucune partie avec le code ${code}.`;
    else if (info.hote === moi) non = 'C’est ta propre partie : touche « Reprendre la partie » sur l’accueil.';
    else if (info.joueurs[info.hote] && norm(info.joueurs[info.hote].nom) === norm(nom)) non = `${nom}, c’est l’hôte de cette partie. Choisis un autre prénom.`;
    else if (!info.joueurs[moi] && autres.length >= MAXJ + 4) non = 'La partie est complète.';
    if (non) { S.ui.occupe = null; S.ui.erreur = non; return render(); }
    if (!cestMoi && !info.joueurs[moi] && autres.some(j => norm(j.nom) === norm(nom) && j.en !== false)) { // même prénom, encore connecté : c'est lui, ou quelqu'un d'autre ?
      S.ui.occupe = null; S.ui.revenir = { nom, code };
      return openDialog({ title: `${nom} est déjà là`, text: 'C’est toi, avec un autre appareil ou un autre navigateur ?', buttons: [{ label: 'Non, je change de prénom', a: 'closeDialog' }, { label: 'Oui, reprendre ma place', a: 'cestMoi', cls: 'primary' }] });
    }
    const deja = info.joueurs[moi];
    if (!deja || norm(deja.nom) !== norm(nom)) await Net.rejoindre(code, nom);
    ecrire(KEY_NOM, nom);
    entrer('invite', code, nom, moi);
    S.ui.occupe = null; go('joueur');
  } catch (e) { S.ui.occupe = null; S.ui.erreur = msgErreur(e); render(); }
}
A.cestMoi = () => { const r = S.ui.revenir; S.ui.dialog = null; if (r) rejoindre(r.nom, r.code, true); };
async function reprendre(sess) {
  occupe('Reconnexion…');
  try {
    await chargerNet();
    const moi = await Net.connecter(CFG), info = await Net.lire(sess.code);
    S.ui.occupe = null;
    if (sess.role === 'hote' && info.hote === moi && S.soiree && S.soiree.code === sess.code) {
      entrer('hote', sess.code, solo() ? sess.nom : '', moi); if (solo()) { OL.envoi = sess.envoi || {}; OL.lu = sess.lu || []; OL.mini = sess.mini || null; garderSession(); }
      go(ecranHote()); return autoWinSoon();
    }
    if (sess.role === 'invite' && info.hote && info.joueurs[moi]) { entrer('invite', sess.code, sess.nom, moi); OL.envoi = sess.envoi || {}; OL.lu = sess.lu || []; OL.mini = sess.mini || null; garderSession(); return go('joueur'); }
    ecrire(KEY_OL, null); if (sess.role === 'hote') Store.oublier();
    go('home'); toast(`La partie ${sess.code} est terminée.`);
  } catch (e) { S.ui.occupe = null; S.screen = 'home'; render(); toast(msgErreur(e)); }
}
const ecranHote = () => !S.game ? 'salon' : solo() ? 'joueur' : S.game.ended ? 'end' : 'game';
function entrer(role, code, nom, moi) {
  if (OL.stop) OL.stop();
  OL = Object.assign(vide(role), { code, nom, uid: moi });
  if (role === 'hote') { OL.imgs = S.soiree.imgs = S.soiree.imgs || {}; if (S.soiree.herite) chargerHeritage(code); }
  garderSession();
  if (location.hash !== '#' + code) try { history.replaceState(null, '', '#' + code); } catch (e) {}
  const ici = OL, garde = fn => v => { if (OL === ici) fn(v); };
  OL.stop = Net.ecouter(code, role === 'hote', role !== 'hote' || solo(), {
    etat: garde(on => {
      OL.connecte = on; clearTimeout(OL.attente);
      if (on) { if (OL.perdu) { OL.perdu = false; render(); } if (hote()) publierBientot(); setTimeout(() => { if (OL === ici) envoyerPhoto(); }, 400); } else OL.attente = setTimeout(() => { if (OL === ici && !OL.connecte) { OL.perdu = true; render(); } }, 3000);
    }),
    fermee: garde(() => sortir(role === 'hote' ? null : 'La partie a été fermée.')),
    hote: garde(surHote), photos: garde(surPhotos), joueurs: garde(surJoueurs), envois: garde(surEnvois), pub: garde(surPub),
    priv: garde(v => { surPriv(v ? lireSur(v) : null); majDiscussions(); render(); }),
    erreur: () => {},
  });
  if (role === 'hote') { Net.rafraichir(code).catch(() => {}); pousserImages(); if (solo()) veillerAuto(); }
  keepAwake();
}
function garderSession() { ecrire(KEY_OL, { role: OL.role, code: OL.code, nom: OL.nom, envoi: OL.envoi, lu: OL.lu, mini: OL.mini }); }
function sortir(message) {
  if (OL.stop) OL.stop();
  const etaitHote = hote();
  viderDiscussions(); if (etaitHote) clearInterval(battement); if (MJ.ouvert) { arreterJeu(); MJ.ouvert = false; $d('mini').hidden = true; }
  OL = vide(); ecrire(KEY_OL, null);
  if (etaitHote) Store.oublier();
  if (wakeLock) wakeLock.release().catch(() => {});
  Audio2.stopAll();
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  S.ui.dialog = null; S.ui.tient = false; go('home');
  if (message && !Tavlo.actif) toast(message);
}

/* ───────── Côté narrateur ───────── */
const connecte = id => !!(OL.joueurs[id] && OL.joueurs[id].en !== false);
const enJeu = () => !!(S.game && !S.game.ended);
function nomLibre(nom, pris) {
  const base = String(nom || 'Joueur').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Joueur';
  let n = base, k = 2;
  while (pris.some(x => norm(x) === norm(n))) n = base.slice(0, 13) + ' ' + k++;
  return n;
}
function surJoueurs(brut) {
  const map = {};
  Object.keys(brut).forEach(id => { if (brut[id] && typeof brut[id].nom === 'string') map[id] = brut[id]; });
  const avant = OL.joueurs; OL.joueurs = map;
  majDiscussions();
  if (OL.role === 'invite') { if (!map[OL.uid]) { const ici = OL; setTimeout(() => { if (OL === ici && OL.role === 'invite' && !OL.devient && !OL.joueurs[OL.uid]) sortir('Tu n’es plus dans la partie.'); }, 900); } return render(); }
  const connus = () => [...S.players, ...S.attente];
  Object.keys(map).sort((a, b) => (map[a].t || 0) - (map[b].t || 0)).forEach(id => {
    if (connus().some(p => p.id === id)) return;
    const x = S.game, ancien = connus().find(p => !p.local && norm(p.name) === norm(map[id].nom) && !(x && (x.seats.find(y => y.id === p.id) || {}).out));
    if (ancien) return demandePlace(id, ancien);
    if (S.game) { S.attente.push({ id, name: nomLibre(map[id].nom, S.attente.map(x => x.name)) }); if (!(enJeu() && S.game.auto && currentStep().sec === 'nuit')) toast(`${map[id].nom} attend la prochaine partie.`); } // la nuit, l'hôte joue : on ne le dérange pas
    else if (S.players.length >= MAXJ) S.attente.push({ id, name: nomLibre(map[id].nom, connus().map(x => x.name)) });
    else { S.players.push({ id, name: nomLibre(map[id].nom, connus().map(x => x.name)) }); if (Object.keys(avant).length && !Tavlo.actif) toast(`${S.players[S.players.length - 1].name} entre dans le village.`); }
  });
  S.attente = S.attente.filter(p => map[p.id]);
  if (!S.game) S.players = S.players.filter(p => p.local || map[p.id]);
  Store.save(); publierBientot(); render();
}
// Retour au salon : ceux qui attendaient prennent place, ceux qui sont partis libèrent la leur
function rangerJoueurs() {
  S.players = S.players.filter(p => p.local || OL.joueurs[p.id]);
  while (S.attente.length && S.players.length < MAXJ) { const p = S.attente.shift(); S.players.push({ id: p.id, name: nomLibre(p.name, S.players.map(x => x.name)) }); }
}
function surEnvois(map) { OL.envois = map; if (relireEnvois()) changed(); }
// Relit tous les choix reçus. Chacun porte l'identifiant du moment concerné : un vieux choix est ignoré.
function relireEnvois() {
  let bouge = false;
  Object.keys(OL.envois).forEach(id => { const m = lireSur(OL.envois[id]); if (recevoirGens(id, m)) bouge = true; if (recevoir(id, m)) bouge = true; });
  return bouge;
}
function recevoir(id, m) {
  const g = S.game; if (!enJeu() || !m || typeof m !== 'object') return false;
  const s = g.seats.find(x => x.id === id); if (!s) return false;
  let ok = false;
  if (g.auto && recevoirAuto(g, s, m)) ok = true;
  if (m.vu === g.id && !g.vus[s.n]) { g.vus[s.n] = 1; ok = true; }
  if (m.vote && typeof m.vote.t === 'number') {
    const v = Object.values(g.ballots).find(x => x.id === m.vote.id);
    if (voterPour(g, v, s.n, m.vote.t) || voterMort(v, s.n, m.vote.t)) { ok = true; pressentir(g, v); if (v.voters.every(n => v.b[n] !== undefined) && mortsOntVote(v)) fermerVote(v); }
  }
  if (m.mot && recevoirMot(g, s, m.mot)) ok = true;
  if (m.dict && prendreLePouvoir(g, s, m.dict)) return true;
  if (m.juge && jugePeut(g, s, m.juge)) { if (g.auto) g.juge2 = g.flags.judgeUsed = true; else declencherJuge(`${s.name}, le Juge, demande un 2e vote.`); ok = true; }
  if (m.choix) {
    const p = g.prompts.find(x => x.id === m.choix.id && x.n === s.n), t = seat(g, m.choix.t);
    if (p && p.type !== 'bouc' && t && aliveOk(t) && t.n !== s.n && !p.recu) { p.sel = t.n; p.recu = true; ok = true; }
  }
  return ok;
}
function jugePeut(g, s, idVote) {
  if (s.role !== 'juge' || !aliveOk(s) || g.flags.judgeUsed || g.powersLost || g.juge2) return false;
  const st = currentStep(); if (!st || st.type !== 'vote' || st.second || st.day0) return false;
  return !!g.ballots[st.key] && (idVote === undefined || idVote === g.id + ':' + st.key);
}

/* Ce que tout le village peut voir : jamais un rôle encore secret, ni l'état des pouvoirs */
function compoActuelle() { return S.game ? S.game.comp : buildComposition(compo()).comp; }
function makePub() {
  const g = S.game, so = S.soiree || {}, st = S.setup;
  const pub = { v: 1, village: so.village || '', imgs: OL.imgs, mode: g ? g.mode : st.mode, comp: compoActuelle() };
  if (so.auto) { pub.auto = 1; pub.hid = OL.uid; }
  if (Tavlo.actif && !g && !Tavlo.attend) pub.arret = 1;
  pubGens(pub);
  if (S.screen === 'present' && S.present) { const it = S.present.list[S.present.idx]; pub.present = { r: it.id, n: it.n, i: S.present.idx + 1, t: S.present.list.length }; }
  if (!g) return Object.assign(pub, { phase: 'salon', roster: S.players.map(p => (p.robot ? { id: p.id, name: p.name, b: 1 } : { id: p.id, name: p.name })) });
  const fin = !!g.ended, vainqueurs = fin ? gagnants(g, g.ended.winner) : [];
  if (g.cachee && !fin) { pub.comp = {}; pub.cachee = 1; }
  pub.phase = fin ? 'fin' : 'jeu'; pub.gid = g.id;
  pub.seats = g.seats.map(x => {
    const o = { id: x.id, n: x.n, name: x.name };
    if (aliveOk(x)) o.a = 1; if (x.out) o.o = 1; if (x.capitaine) o.c = 1; if (x.grp != null) o.g = x.grp; if (x.idiot) o.i = 1;
    if (fin || x.shown || (x.role === 'vv' && !(x.voleur && g.night === 1 && currentStep().sec === 'nuit'))) o.r = x.role; // si le Voleur prend cette carte, on le voit au matin
    if (vainqueurs.includes(x.n)) o.v = 1; if (fin && isWolf(x)) o.w = 1; if (fin && x.lover) o.l = 1;
    return o;
  });
  if (fin) { pub.sec = 'jour'; pub.pas = 'fin'; pub.gagnant = g.ended.winner; pub.titre = titreFin(g.ended.winner); pub.nuits = g.night; pub.pactes = evPactes(g); pub.raison = g.ended.text || ''; pub.recit = g.recit; return pub; }
  const s = currentStep();
  Object.assign(pub, { sec: s.sec, pas: s.key, type: s.type, nuit: g.night });
  if (g.powersLost) pub.perdus = 1;
  const an = g.announce; if (an && an.txt) pub.annonce = { id: an.seq, txt: an.txt };
  const T = textePublic(g, s); pub.titre = T.t; pub.sous = T.s;
  if (s.type === 'dist') pub.vus = Object.keys(g.vus).map(Number);
  const R = g.reveal && g.reveal.key === s.key && g.reveal.cards.length ? g.reveal : null;
  if (R) pub.rev = { id: R.id, idiot: R.idiot ? 1 : 0, cards: R.cards.map(c => (c.up ? { n: c.n, r: c.role, u: 1 } : c.hid ? { n: c.n, h: 1 } : { n: c.n })) };
  if (s.sec === 'nuit' && s.type === 'call') pub.appel = s.call === 'amoureux' ? { ic: 'hearts', nom: 'Les amoureux' } : s.call === 'charmes' ? { ic: 'musical-notes', nom: 'Les charmés' } : { r: s.role === '*loups' ? 'loup' : s.role, nom: s.call === 'loups' ? 'Les Loups-Garous' : roleFull(s.role) };
  if (s.type === 'ours' && g.bear) pub.ours = g.bear.growl ? 1 : 0;
  if (s.type === 'esprit' && g.na.gq) pub.esprit = { n: g.na.gq.n, q: QUESTION[g.na.gq.q].q, r: g.na.gq.dit ? (g.na.gq.rep ? 1 : 0) : null };
  if (s.type === 'debat') { const c = g.chrono; if (c && (c.running || c.left < c.dur)) pub.chrono = c.running ? { fin: c.endsAt + Net.decalage() } : { reste: c.left }; }
  const v = g.ballots[s.key];
  if (v && (s.type === 'vote' || s.type === 'capitaine')) {
    pub.vote = { id: v.id, kind: v.kind, stage: v.stage, tour: v.tour, cands: v.cands, voters: v.voters, fait: v.voters.filter(n => v.b[n] !== undefined) };
    if (v.res && v.res.dict) { pub.vote.dict = v.res.dict; if (g.votes[s.key]) pub.vote.juste = isWolf(seat(g, v.res.elu)) ? 1 : 0; } if (g.anonyme) pub.vote.anon = 1; // anonyme : personne ne reçoit qui a voté pour qui
    if (v.mo) pub.vote.mo = v.mo; if (v.stage === 'clos' && v.res) Object.assign(pub.vote, { mort: v.res.mort, b: v.voters.filter(n => v.b[n] !== undefined).map(n => [g.anonyme ? 0 : n, g.anonyme && v.b[n] ? -1 : v.b[n]]), voix: v.res.voix, corb: v.res.corbeau, elu: v.res.elu, ega: v.res.egalite, bouc: v.res.bouc && g.mode !== 'obscur' ? 1 : 0, cap: (g.seats.find(x => x.capitaine) || {}).n || (v.capN || 0) });
  }
  const mots = motsDuJour(g, s); if (mots.length) pub.mots = mots;
  evPublic(g, s, pub);
  const w = quiManque(g, s); if (w) pub.attend = w;
  if (g.tir && g.tir.key === s.key) pub.tir = { id: g.tir.id, de: g.tir.de, n: g.tir.n };
  if (g.auto) pubAuto(g, s, pub);
  return pub;
}
// Le jour, qui fait attendre le village ? Son rôle n'est dit que si le village le connaît déjà.
function quiManque(g, s) {
  const p = g.prompts[0], x = p && seat(g, p.n); if (!p || p.recu || s.sec === 'nuit') return null;
  if (p.type === 'capitaine') return { k: 'capitaine', n: x.n };
  return x.shown ? { k: p.type, n: x.n } : revelable(g, x.deathCause, x) ? null : { k: 'secret' };
}
function textePublic(g, s) {
  const v = S.soiree.village;
  switch (s.type) {
    case 'dist': return { t: 'Ta carte', s: 'Regarde ton rôle en cachette.' };
    case 'day0': return { t: 'Premier jour', s: 'Le village se réunit avant la première nuit.' };
    case 'dawn': return { t: 'Le soleil se lève', s: !g.dawnDone ? 'Le village se réveille…' : g.dawnInfo && g.dawnInfo.died.length ? 'Cette nuit, le village a perdu :' : 'Personne n’est mort cette nuit.' };
    case 'ours': return g.bear && g.bear.growl ? { t: 'L’ours grogne !', s: 'Un loup est assis à côté du Montreur d’Ours.' } : { t: 'L’ours se tait', s: 'Pas un grognement ce matin.' };
    case 'esprit': return { t: 'Question aux morts', s: '' };
    case 'somna': return { t: 'Somnambulisme', s: 'Cette nuit, la Voyante a vu cette carte :' };
    case 'event': return { t: 'Jour ' + g.night, s: evToday(g) ? '' : 'Un événement va-t-il frapper le village ?' };
    case 'capitaine': return { t: 'Élection du Capitaine', s: 'Sa voix comptera double.' };
    case 'garde': return { t: 'Garde Champêtre', s: 'Il peut lire une carte Événement.' };
    case 'debat': return { t: s.sec === 'jour0' ? 'Premier jour' : 'Jour ' + g.night, s: 'Le village débat. Qui sont les loups ?' };
    case 'vote': return g.ballots[s.key] && g.ballots[s.key].res && g.ballots[s.key].res.dict ? { t: 'Coup d’État', s: `${nm(g, g.ballots[s.key].res.dict)}, le Dictateur, décide seul.` } : { t: s.second ? 'Deuxième vote' : s.fete ? `Vote ${s.fete}/2` : 'Le village vote', s: '' };
    case 'dusk': return { t: 'Le soleil se couche', s: `La nuit va tomber sur ${v}.` };
    default: return { t: 'Nuit ' + g.night, s: `La nuit est tombée sur ${v}.${g.auto ? '' : ' Ferme les yeux.'}` };
  }
}
/* La carte d'un joueur : son rôle et ce qu'il a appris, rien d'autre */
function makePriv(x) {
  const g = S.game; if (!g || !x) return null;
  const s = currentStep(), nuit = s.sec === 'nuit', p = { g: g.id, n: x.n, r: x.role };
  // La nuit, rien ne bouge sur les téléphones : les changements apparaissent au matin
  if (nuit && !g.ended && x.fige && !g.auto) Object.assign(p, x.fige); else {
    if (x.voleur && x.role !== 'voleur') p.vol = 1;
    if (x.infected) p.inf = 1;
    if (x.role === 'enfant') { p.mod = x.model; if (x.converted) p.conv = 1; }
    if (x.role === 'chienloup' && (g.night > 1 || s.sec === 'matin' || s.sec === 'jour')) p.cl = x.wolfChoice ? 1 : 0;
    if (x.lover) { const o = g.seats.find(y => y.lover && y.n !== x.n); if (o) p.amour = o.n; }
    if (x.charmed) p.charme = g.seats.filter(y => y.charmed && y.n !== x.n).map(y => y.n);
    if (x.meute) p.meute = x.meute.filter(n => n !== x.n);
    if ((x.role === 'soeurs' || x.role === 'freres') && (g.night > 1 || s.sec === 'matin' || s.sec === 'jour' || (g.auto && nuit))) p.fam = g.seats.filter(y => y.role === x.role && y.n !== x.n).map(y => y.n);
    if (x.role === 'comedien') p.pow = g.flags.comPow;
    if (x.vu.length) p.vu = x.vu;
  }
  if (nuit) { const me = seatOf(g, 'voyante'); if (g.na.voySent && g.na.voyante != null && me && me.n === x.n) p.vision = { n: g.na.voyante, r: seerSees(seat(g, g.na.voyante).role) }; }
  if (s.type === 'vote' && jugePeut(g, x)) p.juge = g.id + ':' + s.key;
  if (dictaturePossible(g, x, s)) p.dict = g.id + ':' + s.key;
  if (motPossible(g, x)) p.mot = 1;
  if (s.type === 'vote' && x.role === 'mentaliste' && aliveOk(x) && g.ballots[s.key] && g.ballots[s.key].ment) p.ment = g.ballots[s.key].ment;
  const pr = g.prompts[0];
  if (pr && pr.n === x.n && !pr.recu && (pr.type === 'chasseur' || pr.type === 'capitaine')) p.choix = { id: pr.id, k: pr.type };
  return g.auto && !g.ended ? privAuto(g, x, p) : p;
}
// Au coucher, on fige ce que chacun sait déjà : voir makePriv
function figerCartes(g) { const s = currentStep(); for (const x of g.seats) { x.fige = null; const p = makePriv(x); if (p) { delete p.g; delete p.n; delete p.choix; delete p.juge; delete p.vision; x.fige = p; } } return s; }

let pubT = null;
function publierBientot() { if (!hote() || pubT) return; pubT = setTimeout(() => { pubT = null; publier(); }, 60); }
function publier() {
  if (!hote() || !S.soiree || !window.Net) return;
  const maj = {}, texte = JSON.stringify(makePub()), g = S.game;
  if (texte !== OL.dejaPub) maj.pub = texte;
  for (const id of new Set([...Object.keys(OL.joueurs), ...Object.keys(OL.dejaPriv)])) {
    const x = g && OL.joueurs[id] ? g.seats.find(y => y.id === id) : null, t = x ? JSON.stringify(makePriv(x)) : null;
    if ((OL.dejaPriv[id] === undefined ? '' : OL.dejaPriv[id]) !== t) { maj['priv/' + id] = t; OL.dejaPriv[id] = t; }
  }
  if (S.soiree.auto) {
    const C = canauxVoulus(), D = OL.dejaCanaux;
    for (const k of new Set([...Object.keys(C), ...Object.keys(D)])) { const v = k in C ? C[k] : null; if (D[k] !== v) { maj[k] = v; if (v === null) delete D[k]; else D[k] = v; } }
    setTimeout(chezMoi, 0); // après l'envoi : l'hôte s'abonne à ses discussions une fois ses droits écrits
  }
  if (!Object.keys(maj).length) return;
  OL.dejaPub = texte;
  const gid = g ? g.id : '';
  if (OL.gid !== gid) { OL.gid = gid; Net.rafraichir(OL.code).catch(() => {}); } // la partie reste jeune : son code n'est pas repris
  const ici = OL;
  Net.publier(OL.code, maj).catch(() => { if (OL === ici) { OL.dejaPub = null; OL.dejaPriv = {}; OL.dejaCanaux = {}; } });
}

// Sans narrateur : l'écran de jeu de l'hôte reçoit la même chose que les autres téléphones, sans passer par internet
function chezMoi() {
  if (!hote() || !solo()) return;
  const g = S.game, x = g ? g.seats.find(y => y.id === OL.uid) : null;
  surPriv(x ? makePriv(x) : null);
  surPub(JSON.stringify(makePub()));
}

/* ───────── Images des cartes : du narrateur vers les joueurs ───────── */
let envoiImages = false;
async function chargerHeritage(code) { for (const [r, id] of Object.entries(S.soiree.imgs)) { try { await Media.charger(id); } catch (e) { const v = await Net.image(code, r).catch(() => null); if (v && v.i === id) await Media.put(await (await fetch(v.d)).blob(), id); } } render(); }
function imagesChangees() { if (hote()) { S.soiree.herite = 0; pousserImages(); } }
async function vignette(id) {
  const img = await loadImg(Media.url(id)), k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.8);
}
async function pousserImages() {
  if (envoiImages || !hote() || S.soiree.herite) return; // images reçues de l'hôte précédent : on n'y touche pas
  envoiImages = true; const ici = OL;
  try {
    for (let encore = true; encore && OL === ici;) {
      encore = false;
      const utiles = new Set([...Object.keys(compoActuelle()), ...(S.game ? S.game.flags.comPow : []), 'loup', 'villageois']);
      for (const r of Object.keys(OL.imgs)) if (!S.media.images[r]) { delete OL.imgs[r]; publierBientot(); }
      for (const r of utiles) {
        const id = S.media.images[r]; if (!id || OL.imgs[r] === id || !Media.url(id)) continue;
        await Net.poserImage(OL.code, r, { i: id, d: await vignette(id) });
        if (OL !== ici) break;
        OL.imgs[r] = id; encore = true; Store.save(); publierBientot();
      }
    }
  } catch (e) { /* réessayé au prochain changement ou à la prochaine distribution */ }
  envoiImages = false;
}

/* ───────── Côté joueur ───────── */
function surPub(t) {
  const p = t ? lireSur(t) : null; if (!p) return;
  const av = OL.pub; OL.pub = p;
  if (!av || av.pas !== p.pas || (p.vote && (!av.vote || av.vote.id !== p.vote.id))) { OL.sel = null; OL.choix = {}; }
  if (Tavlo.actif && av && av.gid !== p.gid && p.phase === 'jeu') Tavlo.dire({ type: 'tavlo-partie' });
  if (av && av.gid !== p.gid) { OL.envoi = p.phase === 'salon' && OL.envoi.props ? { props: OL.envoi.props } : {}; OL.mini = null; OL.lu = []; S.vues = {}; S.ui.coup = null; }
  if (av && p.tir && !(av.tir && av.tir.id === p.tir.id)) coupDeFeu(p.tir);
  if (!hote()) { recevoirImages(p.imgs || {}); if (p.auto && av) sonsPub(av, p); Audio2.apply(); }
  if (surReclames(p)) return;
  majDiscussions();
  render();
}
function surPriv(v) {
  const id = x => (x && x.act ? x.act.id : '') + (x && x.choix ? x.choix.id : '');
  if (id(OL.priv) !== id(v)) {
    OL.sel = null; OL.choix = {};
    if (OL.pub && OL.pub.auto && id(v)) { try { navigator.vibrate(180); } catch (e) {} if (hote() && (S.screen === 'setup' || S.screen === 'settings')) go('joueur'); } // c'est ton tour
  }
  OL.priv = v;
}
let chargeImg = Promise.resolve();
function recevoirImages(imgs) {
  const ici = OL;
  for (const r of Object.keys(OL.imgs)) if (!imgs[r]) delete OL.imgs[r];
  for (const [r, id] of Object.entries(imgs)) if (OL.imgs[r] !== id) chargeImg = chargeImg.then(async () => {
    if (OL !== ici || OL.imgs[r] === id || !OL.pub.imgs || OL.pub.imgs[r] !== id) return;
    try { await Media.charger(id); } catch (e) { // pas encore dans ce téléphone
      const v = await Net.image(OL.code, r).catch(() => null); if (!v || v.i !== id) return;
      await Media.put(await (await fetch(v.d)).blob(), id);
    }
    OL.imgs[r] = id; render();
  }).catch(() => {});
}
function envoyer(o) {
  if (OL.envoi.mot && !o.mot && !(monPriv() || {}).mot) delete OL.envoi.mot;
  Object.assign(OL.envoi, o); garderSession(); render();
  if (hote()) { if ([recevoirGens(OL.uid, OL.envoi), recevoir(OL.uid, OL.envoi)].some(Boolean)) changed(); return; } // sans narrateur, l'hôte joue aussi
  Net.envoyer(OL.code, JSON.stringify(OL.envoi)).catch(() => toast('Choix non envoyé. Vérifie ta connexion et réessaie.'));
}
