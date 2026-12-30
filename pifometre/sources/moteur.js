/* ═════════ Le moteur : il tourne sur le téléphone de l'hôte ═════════
   Une manche : annonce → tout le monde crée en même temps → on passe les réponses une par une (deviner, reveal) → classement.
   S est l'état complet (gardé sur ce téléphone). Les autres ne reçoivent que `pub`, sans aucun chiffre secret, et leur `priv`. */
const MODES = {
  dessin: { nom: 'Dessin', d: 'Chacun dessine son chiffre', min: 3, r: 'Dessine ta consigne sans écrire ni chiffre ni mot. Les autres devinent ton pourcentage.' },
  texte: { nom: 'Texte', d: 'Une phrase qui vaut ton chiffre', min: 3, r: 'Écris une réponse qui correspond à ton pourcentage, sans le donner.' },
  emoji: { nom: 'Émojis', d: 'Tout dire en huit émojis', min: 3, r: 'Raconte ta consigne avec huit émojis au plus.' },
  voix: { nom: 'Voix', d: 'Imitation, émotion, baratin', min: 3, r: 'Joue la comédie, réussie juste au bon pourcentage.' },
  intrus: { nom: 'L’intrus', d: 'Quelqu’un a un autre chiffre', min: 4, r: 'Tout le monde a la même consigne et le même pourcentage, sauf une personne. Personne ne sait qui.' },
  nous: { nom: 'Sur nous', d: 'Des questions absurdes sur vous', min: 3, r: 'Une question absurde sur chacun. Réponds pour toi en secret, puis devine le chiffre des autres.' },
  tel: { nom: 'Téléphone cassé', d: 'On redessine à la chaîne', min: 3, r: 'Dessine, puis passe au suivant. Il devine ton chiffre et redessine avec le sien. À la fin, on voit le dérapage.' },
  duel: { nom: 'Duel', d: 'Même consigne, dessins anonymes', min: 4, r: 'Deux personnes ont la même consigne et le même chiffre. Votez pour la plus juste, sans savoir qui a fait quoi.' },
  finale: { nom: 'Le mélange final', d: '', min: 1, r: 'Dessine un mélange de deux choses, dans les bonnes proportions. Les points comptent double.' },
};
const CHOIX_MODES = ['dessin', 'texte', 'emoji', 'voix', 'intrus', 'nous', 'tel', 'duel'];
const TEMPS = { dessin: [45, 60, 90, 120, 180, 0], texte: [30, 45, 60, 90, 120, 0], vote: [15, 20, 30, 45, 60, 0] }; // 0 : temps libre
const MAX = 12, CHANGEMENTS = 2, ROBOTS = ['Bipbop', 'Boulon', 'Pixel', 'Turbine', 'Vis-à-vis', 'Gadget', 'Zinzin', 'Rouage', 'Écrou', 'Bidule', 'Clignote'];
const alea = n => Math.floor(Math.random() * n), parmi = L => L[alea(L.length)];
const melanger = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = alea(i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L; };
const jeton = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
const maintenant = () => Date.now() + Net.decalage();
let S = null; // l'état, seulement chez l'hôte
let aEcrire = {}; // chemins à écrire dans la base avec la prochaine publication

const reglagesDefaut = () => ({ manches: 3, modes: [...CHOIX_MODES], niveau: 'p', dessin: 90, texte: 60, vote: 30, voix: 'enr' });
const nouvelEtat = (id, nom) => ({ v: 1, phase: 'salon', reg: Object.assign(reglagesDefaut(), lireReglages()), js: [nouveauJoueur(id, nom, 0)], perso: lirePerso(), vus: {}, g: null });
const nouveauJoueur = (id, nom, c, robot) => ({ id, nom, c, robot: robot ? 1 : 0, pts: 0, ch: CHANGEMENTS, pass: 0, st: { ec: 0, n: 0, pile: 0, rec: 0, rn: 0, cam: 0, duel: 0, emo: 0, prix: 0 } });
const J = id => S.js.find(j => j.id === id);
const enLigne = j => !!j && !j.parti && (j.robot || !OL.joueurs[j.id] || OL.joueurs[j.id].en !== false);
const couleurLibre = () => { const p = S.js.map(j => j.c); for (let i = 0; i < 12; i++) if (!p.includes(i)) return i; return alea(12); };
const participants = () => S.g.part.map(J).filter(j => j && !j.parti);

/* ───────── Tirage des consignes ───────── */
function tirer(cle) { // cle : dessin, texte, emoji, imite, emotion, baratin, nous. Les consignes validées par l'hôte passent d'abord.
  const vus = S.vus[cle] || (S.vus[cle] = []), type = ['imite', 'emotion', 'baratin'].includes(cle) ? 'imite' : cle;
  const perso = S.perso.filter(x => x.ok && x.ty === type && !vus.includes(x.ph));
  let L = S.reg.niveau === 'a' ? [...CONSIGNES[cle].p, ...CONSIGNES[cle].a, ...CONSIGNES[cle].a] : CONSIGNES[cle].p; // « entre amis » : les plus folles sortent deux fois plus
  let libres = L.filter(x => !vus.includes(x)); if (!libres.length) { vus.length = 0; libres = L; }
  const ph = perso.length && alea(3) ? parmi(perso).ph : parmi(libres); vus.push(ph); return ph;
}
const CHIFFRES = Array.from({ length: 19 }, (_, i) => 5 * (i + 1));
function chiffres(n) { let L = []; while (L.length < n) L = L.concat(melanger(CHIFFRES)); return L.slice(0, n); }
const item = (u, ty, p, x) => Object.assign({ j: jeton(), u, ty, p, v: {}, pts: {} }, x);
function consigneDe(mode, u, p) {
  if (mode === 'finale') { const [a, b] = melanger(CONSIGNES.mots); return item(u, 'dessin', p, { a, b }); }
  if (mode === 'voix') { const g = parmi(['imite', 'imite', 'emotion', 'baratin']); return item(u, 'voix', p, { g, ph: tirer(g) }); }
  return item(u, mode, p, { ph: tirer(mode) });
}

/* ───────── Déroulement ───────── */
function lancerPartie() {
  S.js = S.js.filter(j => !j.parti);
  S.js.forEach(j => Object.assign(j, nouveauJoueur(j.id, j.nom, j.c, j.robot)));
  S.phase = 'jeu'; S.g = { n: 0, N: S.reg.manches, faits: [], part: [], m: null, e: null, rep: {}, rob: {}, histo: [], prix: [], avant: {} };
  aEcrire = {}; Net.publier(OL.code, { oeuvres: null, jetons: null, ouvert: null }).catch(() => {}); // les œuvres de la partie d'avant
  mancheSuivante();
}
function modesPossibles() {
  const n = S.g.part.length, humains = S.g.part.filter(id => !J(id).robot).length;
  return S.reg.modes.filter(m => n >= MODES[m].min && (m !== 'voix' || humains));
}
function mancheSuivante() {
  const g = S.g; g.part = S.js.filter(j => !j.parti && (j.robot || enLigne(j))).map(j => j.id); g.n++;
  g.avant = Object.fromEntries(S.js.map(j => [j.id, j.pts]));
  let mode = 'finale';
  if (g.n < g.N) { // le mode le moins joué, jamais deux fois de suite si on peut l'éviter
    const nb = m => g.faits.filter(x => x === m).length, P = modesPossibles(), L = P.length ? P : ['dessin'], min = Math.min(...L.map(nb)), C = L.filter(m => nb(m) === min), D = C.filter(m => m !== g.faits[g.faits.length - 1]);
    mode = parmi(D.length ? D : C);
  }
  g.faits.push(mode); g.m = preparer(mode); aller('intro', 5);
}
function preparer(mode) {
  const g = S.g, P = melanger(g.part), m = { mode, items: [], i: -1 }, N = chiffres(P.length);
  if (mode === 'intrus') {
    m.ty = parmi(['dessin', 'emoji', 'texte']); const ph = tirer(m.ty), p = parmi(CHIFFRES), autre = parmi(CHIFFRES.filter(x => Math.abs(x - p) >= 40)); m.p = p; m.ph = ph; m.intrus = parmi(P);
    m.items = P.map(u => item(u, m.ty, u === m.intrus ? autre : p, { ph }));
  } else if (mode === 'duel') {
    m.ty = parmi(['dessin', 'dessin', 'texte']); m.duels = [];
    for (let i = 0; i < P.length; i += 2) { const fin = P.length - i === 3, L = P.slice(i, fin ? i + 3 : i + 2), ph = tirer(m.ty), p = N[i]; m.duels.push(L.map(u => { const x = item(u, m.ty, p, { ph }); m.items.push(x); return x.j; })); if (fin) break; }
  } else if (mode === 'tel') {
    m.part = P; m.tours = Math.min(P.length, 4); m.tour = 0; m.chaines = P.map((u, i) => ({ ph: '', p: N[i], et: [] })); m.chaines.forEach(c => { c.ph = tirer('dessin'); });
    m.items = P.map((u, i) => item(u, 'dessin', N[i], { ph: m.chaines[i].ph, c: i }));
  } else if (mode === 'voix') {
    let L = P.filter(u => !J(u).robot); m.direct = S.reg.voix === 'direct';
    if (m.direct) L = L.sort((a, b) => J(a).pass - J(b).pass).slice(0, 6); // en direct on passe un par un : six au plus
    m.items = L.map((u, i) => { J(u).pass++; return consigneDe('voix', u, N[i]); });
  } else m.items = P.map((u, i) => consigneDe(mode, u, N[i]));
  if (!(mode === 'voix' && m.direct)) m.items.forEach(donnerJeton);
  return m;
}
const donnerJeton = x => { if (x.ty !== 'nous') aEcrire['jetons/' + x.j] = x.u; };
const itemDe = u => (S.g.m.items || []).find(x => x.u === u && !x.fait);

function aller(t, sec, x) {
  const g = S.g; g.e = Object.assign({ k: jeton().slice(0, 6), t, t0: maintenant(), fin: sec ? maintenant() + sec * 1000 : null }, x); g.rep = {}; g.rob = {};
  if (t === 'creer') robotsCreent();
  publierBientot(); persister();
}
const tempsCreer = () => { const m = S.g.m, ty = m.items.length ? m.items[0].ty : 'dessin', r = S.reg; return ty === 'dessin' ? r.dessin : ty === 'nous' ? r.vote : ty === 'voix' ? (r.texte && Math.max(45, r.texte)) : r.texte; };
const tempsReveal = () => (S.reg.vote ? 13 : 0);
const ouvrir = j => { aEcrire[`ouvert/${j}/tous`] = true; };

/* Qui doit agir à cette étape ? */
function attendus() {
  const g = S.g, e = g.e, m = g.m, P = g.part, tous = P.filter(u => J(u) && !J(u).parti);
  switch (e.t) {
    case 'creer': return tous.filter(u => itemDe(u));
    case 'scene': return [m.items[m.i].u];
    case 'devine': return tous.filter(u => u !== m.items[m.i].u);
    case 'galerie': case 'prix': return tous;
    case 'duel': return tous.filter(u => !duelEnCours().some(x => x.u === u));
    case 'reveal': case 'finDuel': case 'finIntrus': case 'chaine': return tous.filter(u => !J(u).robot);
    default: return [];
  }
}
const absence = {}; // depuis quand un joueur est hors ligne
const present = u => { const j = J(u); if (enLigne(j)) { delete absence[u]; return true; } if (!absence[u]) absence[u] = Date.now(); return Date.now() - absence[u] < 5000; };
const manquants = () => attendus().filter(u => !S.g.rep[u] && present(u));
const duelEnCours = () => S.g.m.duels[S.g.m.i].map(j => S.g.m.items.find(x => x.j === j)).filter(x => x.fait);

function suite() {
  const g = S.g, e = g.e, m = g.m;
  switch (e.t) {
    case 'intro': if (m.mode === 'voix' && m.direct) return scene(); return aller('creer', tempsCreer());
    case 'creer': return finCreation();
    case 'scene': return aller('devine', S.reg.vote);
    case 'devine': compter(m.items[m.i]); return aller('reveal', tempsReveal());
    case 'reveal': return m.direct ? scene() : reponseSuivante();
    case 'galerie': compterIntrus(); return aller('finIntrus', S.reg.vote ? 15 : 0);
    case 'duel': compterDuel(); return aller('finDuel', S.reg.vote ? 11 : 0);
    case 'finDuel': return duelSuivant();
    case 'chaine': return chaineSuivante();
    case 'finIntrus': return finManche();
    case 'bilan': return g.n < g.N ? mancheSuivante() : lancerPrix();
    case 'prix': compterPrix(); return prixSuivant();
  }
}
function finCreation() {
  const g = S.g, m = g.m, e = g.e;
  if (m.mode === 'nous') m.items.forEach(x => { const r = g.rep[x.u]; if (r && Number.isInteger(r.v)) { x.p = r.v; x.fait = 1; } });
  else m.items.forEach(x => { const r = g.rep[x.u]; if (!x.fait && r) { x.fait = 1; if (m.mode === 'tel' && r.v != null) x.dev = r.v; } });
  if (m.mode === 'tel') return tourSuivant();
  if (m.mode === 'intrus') { const F = m.items.filter(x => x.fait); if (F.length < 3 || !F.some(x => x.u === m.intrus)) return finManche('L’intrus n’a rien rendu : manche annulée.'); melanger(F).forEach(x => ouvrir(x.j)); m.ordre = melanger(F).map(x => x.j); g.histo.push(...F); return aller('galerie', S.reg.vote && Math.round(S.reg.vote * 1.5)); }
  if (m.mode === 'duel') return duelSuivant();
  m.items = melanger(m.items.filter(x => x.fait)); reponseSuivante();
}
function reponseSuivante() {
  const m = S.g.m; m.i++;
  if (m.i >= m.items.length) return finManche(m.items.length ? '' : 'Personne n’a rien rendu.');
  const x = m.items[m.i]; if (x.ty !== 'nous') { ouvrir(x.j); S.g.histo.push(x); }
  aller('devine', S.reg.vote);
}
function scene() {
  const m = S.g.m; do m.i++; while (m.i < m.items.length && !enLigne(J(m.items[m.i].u)));
  if (m.i >= m.items.length) return finManche();
  const x = m.items[m.i]; x.fait = 1; x.direct = 1; S.g.histo.push(x); aller('scene', S.reg.texte && 45);
}
const points = ec => (ec <= 2 ? 100 : Math.max(0, 100 - 2 * ec)); // à deux près, c'est « pile dessus »
function donner(u, n) { const j = J(u); if (j) j.pts += n; }
function compter(x) {
  const g = S.g, k = g.m.mode === 'finale' ? 2 : 1, A0 = attendus(); let tot = 0, n = 0;
  A0.forEach(u => { const r = g.rep[u]; if (!r || !Number.isInteger(r.v)) return; const ec = Math.abs(r.v - x.p), pt = points(ec); x.v[u] = r.v; x.pts[u] = pt * k; donner(u, pt * k); tot += pt; n++; const st = J(u).st; st.ec += ec; st.n++; if (ec <= 2) st.pile++; });
  if (n) { const a = Math.round(tot / n); x.pts[x.u] = a * k; donner(x.u, a * k); if (x.ty !== 'nous') { const st = J(x.u); if (st) { st.st.rec += a; st.st.rn++; } } }
}
/* L'intrus : on vote en voyant tous les travaux */
function compterIntrus() {
  const g = S.g, m = g.m, V = Object.entries(g.rep).filter(([, r]) => r.v), n = V.filter(([u]) => u !== m.intrus).length, ok = V.filter(([u, r]) => u !== m.intrus && r.v === m.intrus);
  m.votes = Object.fromEntries(V.map(([u, r]) => [u, r.v])); m.pts = {};
  ok.forEach(([u]) => { m.pts[u] = 100; }); const cache = n ? Math.round(100 * (1 - ok.length / n)) : 0; m.pts[m.intrus] = (m.pts[m.intrus] || 0) + cache;
  Object.entries(m.pts).forEach(([u, p]) => donner(u, p)); const j = J(m.intrus); if (j && cache >= 60) j.st.cam++;
}
function duelSuivant() {
  const g = S.g, m = g.m; m.i++;
  if (m.i >= m.duels.length) return finManche();
  const L = duelEnCours(); g.histo.push(...L);
  if (L.length < 2) { L.forEach(x => { x.pts[x.u] = 50; donner(x.u, 50); }); return duelSuivant(); }
  L.forEach(x => ouvrir(x.j)); m.ordre = melanger(L).map(x => x.j); aller('duel', S.reg.vote);
}
function compterDuel() {
  const g = S.g, L = duelEnCours(), V = Object.entries(g.rep).filter(([, r]) => L.some(x => x.j === r.v)); g.m.votes = Object.fromEntries(V.map(([u, r]) => [u, r.v])); g.m.pts = {};
  const nb = x => V.filter(([, r]) => r.v === x.j).length, top = Math.max(...L.map(nb));
  L.forEach(x => { const p = V.length ? Math.round(100 * nb(x) / V.length) + (nb(x) === top && L.filter(y => nb(y) === top).length === 1 ? 50 : 0) : 50; g.m.pts[x.u] = p; donner(x.u, p); if (V.length && nb(x) === top) { const j = J(x.u); if (j) j.st.duel++; } });
}
/* Téléphone cassé : à chaque tour, la chaîne passe à la personne suivante */
function tourSuivant() {
  const g = S.g, m = g.m, n = m.part.length;
  m.items.forEach(x => {
    const c = m.chaines[x.c]; if (!x.fait) return; const der = c.et[c.et.length - 1]; if (der) { x.p = Number.isInteger(x.dev) ? x.dev : 50; const pt = points(Math.abs(x.p - der.p)); x.pt = pt; donner(x.u, pt); donner(der.u, Math.round(pt / 2)); const st = J(x.u); if (st) { st.st.ec += Math.abs(x.p - der.p); st.st.n++; } }
    c.et.push({ j: x.j, u: x.u, p: x.p, pt: x.pt });
    g.histo.push(Object.assign({}, x, { suite: der ? 1 : 0 }));
  });
  if (++m.tour >= m.tours) { m.i = -1; m.chaines = m.chaines.filter(c => c.et.length > 1); return chaineSuivante(); }
  m.items = m.part.map((_, ci) => { const c = m.chaines[ci], u = m.part[(ci + m.tour) % n], der = c.et[c.et.length - 1], x = item(u, 'dessin', c.p, { ph: c.ph, c: ci }); if (der) { x.prev = der.j; aEcrire[`ouvert/${der.j}/${u}`] = true; } return x; });
  m.items.forEach(donnerJeton); aller('creer', S.reg.dessin && S.reg.dessin + 15);
}
function chaineSuivante() {
  const m = S.g.m; m.i++; if (m.i >= m.chaines.length) return finManche(m.chaines.length ? '' : 'Aucune chaîne n’est allée au bout.');
  const c = m.chaines[m.i]; c.et.forEach(x => ouvrir(x.j)); aller('chaine', S.reg.vote ? c.et.length * 4 + 6 : 0);
}
function finManche(mot) { S.g.m.items = []; if (S.g.n >= S.g.N) return lancerPrix(); aller('bilan', 9, { mot: mot || '' }); }

/* ───────── Les votes de fin, puis le podium ───────── */
const CATS = [['dessin', 'Le meilleur dessin', ['dessin']], ['texte', 'La meilleure réponse', ['texte', 'emoji']], ['voix', 'Le meilleur doublage', ['voix']]];
function lancerPrix() {
  const g = S.g; g.prix = [];
  CATS.forEach(([id, nom, T]) => { const L = g.histo.filter(x => T.includes(x.ty) && !x.suite && J(x.u)); if (new Set(L.map(x => x.u)).size >= 2) { L.forEach(x => { if (!x.direct) ouvrir(x.j); }); g.prix.push({ id, nom, L: melanger(L).slice(0, 40).map(x => x.j) }); } });
  g.ip = -1; prixSuivant();
}
function prixSuivant() { const g = S.g; if (++g.ip >= g.prix.length) return podium(); aller('prix', S.reg.vote && Math.max(40, Math.min(90, 20 + 3 * g.prix[g.ip].L.length))); }
function compterPrix() {
  const g = S.g, c = g.prix[g.ip], nb = {}; Object.entries(g.rep).forEach(([u, r]) => { const x = g.histo.find(y => y.j === r.v); if (x && c.L.includes(x.j) && x.u !== u) nb[x.j] = (nb[x.j] || 0) + 1; });
  const top = Math.max(0, ...Object.values(nb)); c.n = top; c.g = top ? Object.keys(nb).filter(j => nb[j] === top) : [];
  new Set(c.g.map(j => g.histo.find(x => x.j === j).u)).forEach(u => { donner(u, 100); const j = J(u); if (j) j.st.prix++; });
}
function podium() { S.g.titres = titres(); S.g.histo.forEach(x => { if (!x.direct) ouvrir(x.j); }); aller('podium', 0); }
function titres() {
  const L = S.js.filter(j => !j.parti), out = [], pris = {};
  const tit = (nom, d, f, ok, plusPetit) => { const C = L.filter(ok); if (!C.length) return; const v = C.map(f), b = plusPetit ? Math.min(...v) : Math.max(...v), w = C.filter(j => f(j) === b), j = w.find(x => !pris[x.id]) || w[0]; pris[j.id] = 1; out.push({ nom, u: j.id, d: d(j) }); };
  tit('Le meilleur pif', j => `À ${Math.round(j.st.ec / j.st.n)} près en moyenne`, j => j.st.ec / j.st.n, j => j.st.n >= 2, true);
  tit('Le plus clair', j => `${Math.round(j.st.rec / j.st.rn)} % de réussite pour le deviner`, j => j.st.rec / j.st.rn, j => j.st.rn >= 1);
  if (L.filter(j => j.st.rn).length > 2) tit('Le plus mystérieux', j => `${Math.round(j.st.rec / j.st.rn)} % seulement pour le deviner`, j => j.st.rec / j.st.rn, j => j.st.rn >= 1 && !pris[j.id], true);
  tit('Le sniper', j => `${j.st.pile} fois pile dessus`, j => j.st.pile, j => j.st.pile >= 2);
  tit('Le caméléon', () => 'L’intrus que personne n’a vu', j => j.st.cam, j => j.st.cam);
  tit('Le duelliste', j => plur(j.st.duel, 'duel gagné', 'duels gagnés'), j => j.st.duel, j => j.st.duel);
  tit('Le public en délire', j => `${j.st.emo} réactions envoyées`, j => j.st.emo, j => j.st.emo >= 8);
  return out;
}

/* ───────── Ce que les joueurs envoient ───────── */
function recevoir(u, m) {
  const j = J(u), g = S.g; if (!j || j.parti || !m || typeof m !== 'object') return;
  let bouge = recevoirGens(j, m);
  if (g && S.phase === 'jeu' && g.e) {
    const e = g.e, x = e.t === 'creer' && itemDe(u);
    if (x && m.chg === x.j && !g.rep[u]) { if (peutChanger(j)) { const n = consigneDe(g.m.mode, u, parmi(CHIFFRES.filter(c => c !== x.p))); g.m.items[g.m.items.indexOf(x)] = n; donnerJeton(n); aEcrire['jetons/' + x.j] = null; j.ch--; bouge = true; } }
    if (m.k === e.k && attendus().includes(u)) {
      const r = valider(e, u, m);
      if (r === null && g.rep[u] && e.t === 'creer') { delete g.rep[u]; bouge = true; }
      else if (r && JSON.stringify(r) !== JSON.stringify(g.rep[u])) { g.rep[u] = r; bouge = true; }
    }
  }
  if (bouge) { publierBientot(); persister(); verifier(); }
}
const peutChanger = j => j.ch > 0 && ['dessin', 'texte', 'emoji', 'voix', 'nous', 'finale'].includes(S.g.m.mode);
const pct = v => Number.isInteger(v) && v >= 0 && v <= 100;
function valider(e, u, m) {
  const g = S.g, x = g.m.items.find(y => y.u === u && !y.fait);
  switch (e.t) {
    case 'creer': if (!m.f) return null; if (g.m.mode === 'nous') return pct(m.v) ? { v: m.v } : undefined; if (m.j !== x.j) return undefined; return x.prev ? (pct(m.v) ? { v: m.v } : undefined) : { f: 1 };
    case 'devine': return pct(m.v) ? { v: m.v } : undefined;
    case 'galerie': return m.v !== u && g.m.ordre.some(j => g.m.items.find(y => y.j === j).u === m.v) ? { v: m.v } : undefined;
    case 'duel': return g.m.ordre.includes(m.v) ? { v: m.v } : undefined;
    case 'prix': { if (m.v === 0) return { v: 0 }; const y = g.prix[g.ip].L.includes(m.v) && g.histo.find(z => z.j === m.v); return y && y.u !== u ? { v: m.v } : undefined; }
    default: return m.f ? { f: 1 } : undefined;
  }
}
const DUREE_MIN = { reveal: 6500, finDuel: 4500, finIntrus: 5500, chaine: 3000, prix: 1500 };
function verifier() { // tout le monde a fini ? on n'attend pas la fin du temps
  if (!S || S.phase !== 'jeu' || !S.g.e || ['intro', 'bilan', 'podium'].includes(S.g.e.t)) return;
  if (maintenant() - S.g.e.t0 < (DUREE_MIN[S.g.e.t] || 700)) return;
  if (!manquants().length) suite();
}
function battre() {
  veillerReclames();
  if (!S || S.phase !== 'jeu' || !S.g.e) return; const e = S.g.e, n = maintenant();
  jouerRobots(n);
  const marge = e.t === 'creer' ? 4000 : e.t === 'devine' || e.t === 'duel' || e.t === 'galerie' ? 1200 : 0; // les téléphones rendent tout seuls ce qui est commencé
  if (e.fin && n > e.fin + marge) return suite();
  verifier();
}

/* ───────── Les robots ───────── */
function robotsCreent() {
  const m = S.g.m; m.items.forEach(x => { const j = J(x.u); if (!j || !j.robot || x.fait || x.ty === 'nous') return; const p = x.prev ? Math.max(5, Math.min(95, (m.chaines[x.c].et.slice(-1)[0].p) + alea(51) - 25)) : x.p; x.rp = p; aEcrire['oeuvres/' + x.j] = oeuvreRobot(x, p); });
}
function jouerRobots(n) {
  const g = S.g, e = g.e; let bouge = false;
  attendus().forEach(u => {
    const j = J(u); if (!j.robot || g.rep[u]) return; if (!g.rob[u]) { g.rob[u] = n + 1500 + alea(e.t === 'creer' ? 7000 : 5000); return; } if (n < g.rob[u]) return;
    const m = g.m; let r = { f: 1 };
    if (e.t === 'creer') { const x = itemDe(u); r = m.mode === 'nous' ? { v: 5 * alea(21) } : x.prev ? { v: x.rp } : { f: 1 }; }
    else if (e.t === 'devine') r = { v: Math.max(0, Math.min(100, m.items[m.i].p + alea(61) - 30)) };
    else if (e.t === 'galerie') r = { v: parmi(m.ordre.map(k => m.items.find(y => y.j === k).u).filter(v => v !== u)) };
    else if (e.t === 'duel') r = { v: parmi(m.ordre) };
    else if (e.t === 'prix') { const L = g.prix[g.ip].L.filter(k => g.histo.find(z => z.j === k).u !== u); r = { v: L.length ? parmi(L) : 0 }; }
    g.rep[u] = r; bouge = true;
  });
  if (bouge) { publierBientot(); persister(); }
}

/* ───────── Ce qui est publié ───────── */
const vueItem = (x, avec) => Object.assign({ j: x.j, u: x.u, ty: x.ty }, x.g ? { g: x.g } : {}, x.ph ? { ph: x.ph } : {}, x.b ? { a: x.a, b: x.b } : {}, x.direct ? { direct: 1 } : {}, avec ? { p: x.p } : {});
function faireReg() { const r = S.reg; return { manches: r.manches, modes: r.modes, niveau: r.niveau, dessin: r.dessin, texte: r.texte, vote: r.vote, voix: r.voix }; }
function fairePub() {
  const g = S.g, p = { v: 1, ph: S.phase, h: OL.uid, js: S.js.filter(j => !j.parti).map(j => [j.id, j.nom, j.c, j.pts, j.robot]), reg: faireReg() };
  pubGens(p); if (S.phase === 'salon') { if (Tavlo.actif && !Tavlo.attend) p.arret = 1; p.prop = S.perso.filter(x => !x.ok && x.de).map(x => ({ id: x.id, de: x.de, ty: x.ty, ph: x.ph })); p.nperso = S.perso.filter(x => x.ok).length; return p; }
  const anc = S.js.filter(j => j.parti).map(j => [j.id, j.nom]); if (anc.length) p.anc = anc;
  const e = g.e, m = g.m; Object.assign(p, { n: g.n, N: g.N, mode: m.mode, e: { k: e.k, t: e.t, t0: e.t0, fin: e.fin }, part: g.part, faits: Object.keys(g.rep), att: attendus() });
  if (e.mot) p.mot = e.mot; if (m.direct) p.direct = 1;
  if (e.t === 'creer') { p.ty = m.items[0] && m.items[0].ty; if (m.mode === 'tel') { p.tour = m.tour; p.tours = m.tours; } }
  if (['devine', 'scene'].includes(e.t)) { p.i = vueItem(m.items[m.i]); if (e.t === 'scene') { delete p.i.ph; } p.r = m.i + 1; p.R = m.items.length; }
  if (e.t === 'reveal') { const x = m.items[m.i]; p.i = Object.assign(vueItem(x, true), { v: x.v, pts: x.pts }); p.r = m.i + 1; p.R = m.items.length; }
  if (e.t === 'galerie' || e.t === 'finIntrus') { p.L = m.ordre.map(j => vueItem(m.items.find(x => x.j === j) || g.histo.find(x => x.j === j), e.t === 'finIntrus')); p.phr = m.ph; if (e.t === 'finIntrus') Object.assign(p, { intrus: m.intrus, bon: m.p, votes: m.votes, pts: m.pts }); }
  if (e.t === 'duel' || e.t === 'finDuel') { p.L = m.ordre.map(j => { const x = vueItem(m.items.find(y => y.j === j), true); if (e.t === 'duel') delete x.u; return x; }); p.r = m.i + 1; p.R = m.duels.length; if (e.t === 'finDuel') Object.assign(p, { votes: m.votes, pts: m.pts }); }
  if (e.t === 'chaine') { const c = m.chaines[m.i]; p.ch = { ph: c.ph, et: c.et }; p.r = m.i + 1; p.R = m.chaines.length; }
  if (e.t === 'bilan') p.avant = g.avant;
  if (e.t === 'prix') { const c = g.prix[g.ip]; p.cat = c.nom; p.L = c.L.map(j => vueItem(g.histo.find(x => x.j === j), true)); p.r = g.ip + 1; p.R = g.prix.length; }
  if (e.t === 'podium') { p.titres = g.titres; p.prix = g.prix.map(c => ({ nom: c.nom, n: c.n, g: c.g.map(j => vueItem(g.histo.find(x => x.j === j), true)) })); p.L = g.histo.slice(-90).map(x => vueItem(x, true)); }
  return p;
}
function fairePriv(j) {
  const g = S.g, q = {}; if (S.phase !== 'jeu' || !g.e) return q; q.k = g.e.k; q.ch = j.ch;
  if (g.e.t === 'creer') { const x = itemDe(j.id); if (x) { q.i = vueItem(x, !x.prev && x.ty !== 'nous'); if (x.prev) q.prev = x.prev; if (peutChanger(j)) q.pc = 1; } }
  if (g.e.t === 'scene' && g.m.items[g.m.i].u === j.id) q.i = vueItem(g.m.items[g.m.i], true);
  return q;
}
