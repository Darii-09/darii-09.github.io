/* ═════════ Moteur de partie ═════════
   Logique pure, sans affichage : reprise du mode Expert de la V4. Ce qui change ici :
   les rôles sont distribués au hasard, les votes arrivent des téléphones, et le mode de
   révélation (clair, obscur, clair-obscur) décide des rôles que le village apprend. */
const MINJ = 5, MAXJ = 24;
const MODES = [
  { id: 'clair', nom: 'Clair', d: 'Le rôle de chaque mort est révélé à tout le village.' },
  { id: 'mixte', nom: 'Clair-obscur', d: 'Seuls les éliminés du vote sont révélés. Les morts de la nuit gardent leur secret.' },
  { id: 'obscur', nom: 'Obscur', d: 'Aucun rôle n’est révélé avant la fin de la partie.' },
];
const VOTES = [
  { id: 'visible', nom: 'Votes visibles', d: 'Après le vote, tout le monde voit qui a voté pour qui.' },
  { id: 'anonyme', nom: 'Votes anonymes', d: 'On voit seulement le nombre de voix.' },
];
const FINS = [
  { id: 'rapide', nom: 'Fin rapide', d: 'La partie s’arrête dès que les loups ne peuvent plus perdre.' },
  { id: 'bout', nom: 'Jusqu’au bout', d: 'Les loups doivent éliminer tous les autres.' },
];
const GROUPES = ['Lune', 'Soleil'];

function uid() { return Math.random().toString(36).slice(2, 10); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function auHasard(n) { return crypto.getRandomValues(new Uint32Array(1))[0] % n; }
function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = auHasard(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ───────── Composition ───────── */
// setup : { players, wolves, roles: { id: 1 }, capitaine, garde, mode, events }
function buildComposition(setup) {
  const comp = {};
  let wolfSpecials = 0, villSpecials = 0;
  for (const [id, on] of Object.entries(setup.roles || {})) {
    if (!on || !ROLE[id] || ROLE[id].multi) continue;
    comp[id] = 1;
    const cards = ROLE[id].cards || 1;
    if (ROLE[id].slot === 'wolf') wolfSpecials += cards; else villSpecials += cards;
  }
  const simpleWolves = setup.wolves - wolfSpecials;
  const villSlots = setup.players - setup.wolves;
  const simpleVill = villSlots - villSpecials;
  const extra = comp.voleur ? 2 : 0; // les deux cartes du centre
  if (simpleWolves > 0) comp.loup = simpleWolves;
  if (simpleVill + extra > 0) comp.villageois = simpleVill + extra;
  const problems = [];
  if (simpleWolves < 0) problems.push(`Trop de loups spéciaux : ${wolfSpecials} pour ${setup.wolves} ${setup.wolves > 1 ? 'places' : 'place'} de loup.`);
  if (simpleVill < 0) problems.push(`Trop de rôles villageois : ${villSpecials} pour ${villSlots} places. Retire ${-simpleVill} ${simpleVill < -1 ? 'rôles' : 'rôle'}.`);
  if (setup.wolves < 1) problems.push('Il faut au moins un loup.');
  return { comp, problems, simpleWolves, simpleVill: simpleVill + extra, extra };
}
// Distribution au hasard. Avec le Voleur, deux cartes restent au centre (jamais le Voleur, ni une Sœur, ni un Frère).
const JAMAIS_AU_CENTRE = new Set(['voleur', 'soeurs', 'freres']);
function distribuerRoles(comp) {
  const cartes = [];
  for (const [id, n] of Object.entries(comp)) for (let i = 0; i < n * (ROLE[id].cards || 1); i++) cartes.push(id);
  for (let essai = 0; ; essai++) {
    const sieges = shuffled(cartes), centre = [];
    if (comp.voleur) for (let i = 0; i < sieges.length && centre.length < 2; i++) if (!JAMAIS_AU_CENTRE.has(sieges[i])) { centre.push(sieges[i]); sieges.splice(i--, 1); }
    // On remélange : sinon, retirer les cartes du centre favoriserait certaines places
    if (sieges.some(id => WOLF_ROLES.has(id)) || essai > 300) return { sieges: shuffled(sieges), centre };
  }
}
// Comédien : trois pouvoirs que l'appli sait appliquer, de préférence absents de la partie
const POUVOIRS = ['voyante', 'salvateur', 'renard', 'corbeau', 'cuisinier'];
function pouvoirsComedien(comp) {
  const p = shuffled(POUVOIRS);
  return [...p.filter(id => !comp[id]), ...p.filter(id => comp[id])].slice(0, 3);
}

/* ───────── Création d'une partie ───────── */
// joueurs : [{ id, name, local }] dans l'ordre du cercle (la place 1 est à gauche du narrateur)
function newGame(setup, joueurs) {
  const { comp } = buildComposition(setup);
  const { sieges, centre } = distribuerRoles(comp);
  const g = {
    id: uid(), players: joueurs.length, wolves: setup.wolves, comp, mode: setup.mode || 'clair',
    capitaine: setup.capitaine !== false, garde: !!setup.garde,
    finir: setup.finir || 'rapide', anonyme: setup.votes === 'anonyme', mot: setup.mot !== false, cachee: !!setup.cachee, recit: [],
    night: 1, stepKey: null, started: Date.now(), powersLost: false, ended: null, pendingDawn: [],
    angeDay: !!comp.ange, dawnDone: false, juge2: false, announce: null, suggest: null, vus: {},
    ev: evInit(setup.events),
    seats: joueurs.map((j, i) => Object.assign(newSeat(i + 1), { id: j.id, name: j.name, local: !!j.local, robot: !!j.robot, role: sieges[i] })),
    flags: { gmlActive: true, infectUsed: false, witchLife: true, witchDeath: true, renardOn: true, judgeUsed: false, dictUsed: false,
      salvLast: null, squatLast: null, center: centre, voleurTook: null, comPow: comp.comedien ? pouvoirsComedien(comp) : [], questions: [] },
    na: newNightActions(), prompts: [], ballots: {}, votes: {}, voteSel: {}, chainNotes: [], dernierVote: null, votants: null,
  };
  // Abominable Sectaire : deux groupes visibles de tous, tirés au sort
  if (comp.sectaire) shuffled(g.seats).forEach((s, i) => { s.grp = i % 2; });
  return g;
}
function newSeat(n) { return { n, id: null, name: '', local: false, role: null, alive: true, out: false, lover: false, charmed: false, infected: false, capitaine: false,
  converted: false, wolfChoice: false, model: null, lives: 2, idiot: false, shown: false, grp: null, meute: null, vu: [], deathCause: null, deadNight: null }; }
function newNightActions() { return { squat: null, protect: null, garde1: null, wolves: null, infect: false, gml: null, lgb: null,
  save: null, poison: null, assassin: null, renard: null, renardResult: null, corbeau: null, charms: [], voyante: null, voySent: false, necro: null, com: null, gq: null }; }

/* ───────── Places ───────── */
function seat(g, n) { return g.seats[n - 1]; }
function nm(g, n) { const s = seat(g, n); return s ? s.name : '?'; }
function noms(g, L) { const t = L.map(n => nm(g, n)); return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]; }
function living(g) { return g.seats.filter(s => s.alive && !s.out); }
function aliveOk(s) { return s.alive && !s.out; }
function isWolf(s) {
  return !!s && (s.infected || WOLF_ROLES.has(s.role) || (s.role === 'enfant' && s.converted) || (s.role === 'chienloup' && s.wolfChoice));
}
function roleAlive(g, id) { return g.seats.some(s => aliveOk(s) && s.role === id); }
function seatOf(g, id) { return g.seats.find(s => s.role === id) || null; }
// voisin de gauche = sens des numéros croissants ; les morts sont sautés
function neighborDir(g, n, dir) {
  const N = g.seats.length;
  for (let i = 1; i < N; i++) { const s = g.seats[((n - 1 + dir * i) % N + N) % N]; if (aliveOk(s) && s.n !== n) return s; }
  return null;
}
function neighbors(g, n) {
  const l = neighborDir(g, n, +1), r = neighborDir(g, n, -1), out = [];
  if (l) out.push(l);
  if (r && (!l || r.n !== l.n)) out.push(r);
  return out;
}
function bearGrowls(g) {
  const m = g.seats.find(s => s.role === 'montreur' && aliveOk(s));
  if (!m || g.powersLost) return null;
  return isWolf(m) || neighbors(g, m.n).some(isWolf);
}
function renardSniff(g, center) {
  const group = [seat(g, center), ...neighbors(g, center)];
  return { found: group.some(isWolf), seats: group.map(s => s.n) };
}
function firstWolfLeft(g, n) {
  const N = g.seats.length;
  for (let i = 1; i < N; i++) { const s = g.seats[(n - 1 + i) % N]; if (aliveOk(s) && isWolf(s)) return s; }
  return null;
}
// Cuisinier : paires de loups vivants assis côte à côte (la table est un cercle)
function wolfPairs(g) {
  const ring = living(g), L = ring.length;
  if (L < 2) return 0;
  if (L === 2) return isWolf(ring[0]) && isWolf(ring[1]) ? 1 : 0;
  return ring.filter((s, i) => isWolf(s) && isWolf(ring[(i + 1) % L])).length;
}

/* ───────── Gitane : questions aux morts ───────── */
// ok : la question a-t-elle un sens maintenant ? r : la réponse, au matin
const QUESTIONS = [
  { id: 'voisin', q: 'Suis-je assis à côté d’un loup ?', r: (g, n) => neighbors(g, n).some(isWolf) },
  { id: 'deux', q: 'Reste-t-il au moins deux loups ?', r: g => living(g).filter(isWolf).length >= 2 },
  { id: 'vote', q: 'Le dernier éliminé par le vote était-il un loup ?', ok: g => g.dernierVote != null, r: g => isWolf(seat(g, g.dernierVote)) },
  { id: 'capitaine', q: 'Le Capitaine est-il un loup ?', ok: g => g.seats.some(s => s.capitaine && aliveOk(s)), r: g => living(g).some(s => s.capitaine && isWolf(s)) },
  { id: 'solo', q: 'Quelqu’un joue-t-il seul contre tous ?', r: g => living(g).some(s => ROLE[s.role].camp === 'solo' && s.role !== 'ange') },
];
const QUESTION = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));
function questionsLibres(g) { return QUESTIONS.filter(q => !g.flags.questions.includes(q.id) && (!q.ok || q.ok(g))); }

/* ───────── Mentaliste : le village vise-t-il un loup ? ─────────
   La réponse est figée la première fois : sinon, en changeant sa voix, il testerait tout le monde un par un. */
function pressentir(g, v, presque) {
  const x = g.seats.find(s => s.role === 'mentaliste' && aliveOk(s));
  if (!x || g.powersLost || !v || v.kind !== 'elim' || v.stage !== 'ouvert' || v.ment != null || !v.voters.includes(x.n)) return false;
  if (!presque && !v.voters.every(n => n === x.n || v.b[n] !== undefined)) return false;
  const voix = {}; for (const [n, t] of Object.entries(v.b)) if (t) voix[t] = (voix[t] || 0) + (seat(g, +n).capitaine ? 2 : 1);
  const max = Math.max(0, ...Object.values(voix)), L = Object.keys(voix).filter(t => voix[t] === max);
  v.ment = !max ? 'rien' : L.length > 1 ? 'egal' : isWolf(seat(g, +L[0])) ? 'loup' : 'non'; return true;
}

/* ───────── Dictateur ───────── */
// Pendant le débat, sauf les jours où un événement change déjà le vote
function dictaturePossible(g, x, s) { const ev = g.ev && g.ev.cur && g.ev.cur.day === g.night ? g.ev.cur.id : null; return x.role === 'dictateur' && aliveOk(x) && !g.flags.dictUsed && !g.powersLost && !!s && s.type === 'debat' && s.sec === 'jour' && !['eclair', 'fete', 'piece', 'pacte'].includes(ev); }

/* ───────── Résolution de la nuit ───────── */
const WOLF_ATTACKS = new Set(['loups', 'gml', 'lgb']);
function resolveNight(g) {
  const na = g.na, notes = [], atk = [];
  if (na.wolves != null) atk.push({ src: 'loups', t: na.wolves });
  if (na.gml != null) atk.push({ src: 'gml', t: na.gml });
  if (na.lgb != null) atk.push({ src: 'lgb', t: na.lgb });
  if (na.poison != null) atk.push({ src: 'poison', t: na.poison });
  if (na.assassin != null) atk.push({ src: 'assassin', t: na.assassin });
  // Squatteur : absent de chez lui, prend ce qui vise son hôte
  const sq = g.seats.find(s => s.role === 'squatteur' && aliveOk(s));
  if (sq && na.squat != null && !g.powersLost) {
    for (const a of atk) {
      if (a.t === sq.n) { a.cancel = 'absent'; notes.push(`Le Squatteur (${sq.name}) n’était pas chez lui : l’attaque contre lui échoue (${causeLabel(a.src)}).`); }
      else if (a.t === na.squat) { a.t = sq.n; notes.push(`Le Squatteur (${sq.name}) dormait chez ${nm(g, na.squat)} : il prend l’attaque à sa place (${causeLabel(a.src)}).`); }
    }
  }
  const infections = [];
  if (na.infect) { // la victime principale des loups devient loup
    const main = atk.find(a => a.src === 'loups' && !a.cancel);
    if (main) { main.cancel = 'infect'; infections.push(main.t); notes.push(`Infection : ${nm(g, main.t)} devient loup en secret.`); }
  }
  if (na.save != null) {
    for (const a of atk) if (!a.cancel && (a.src === 'loups' || a.src === 'gml') && a.t === na.save) a.cancel = 'save';
    notes.push(`La Sorcière a sauvé ${nm(g, na.save)}.`);
  }
  // Salvateur, ou Comédien avec ce pouvoir : protège des loups et de l'Assassin
  const proteges = [!g.powersLost ? na.protect : null, na.com && na.com.k === 'salvateur' ? na.com.n : null, na.garde1].filter(n => n != null);
  for (const a of atk) if (!a.cancel && (WOLF_ATTACKS.has(a.src) || a.src === 'assassin') && proteges.includes(a.t)) {
    a.cancel = 'protect'; notes.push(`${nm(g, a.t)} était sous protection cette nuit.`);
  }
  // Ancien : 2 vies contre les loups et l'Assassin
  const deaths = [], lives = {};
  for (const a of atk) {
    if (a.cancel) continue;
    const s = seat(g, a.t);
    if (!s || !aliveOk(s)) continue;
    if (s.role === 'ancien' && (WOLF_ATTACKS.has(a.src) || a.src === 'assassin')) {
      const l = lives[s.n] != null ? lives[s.n] : s.lives;
      if (l > 1) { lives[s.n] = l - 1; notes.push(`L’Ancien (${s.name}) perd une vie mais survit.`); continue; }
    }
    if (!deaths.some(d => d.n === s.n)) deaths.push({ n: s.n, cause: a.src });
  }
  for (const p of g.pendingDawn) if (aliveOk(seat(g, p.n)) && !deaths.some(d => d.n === p.n)) deaths.push({ n: p.n, cause: p.cause });
  return { deaths, notes, infections, lives };
}
function causeLabel(c) {
  return ({ loups: 'loups', gml: 'Grand Méchant Loup', lgb: 'Loup Blanc', poison: 'poison', assassin: 'Assassin', vote: 'vote', dictature: 'abus de pouvoir',
    chasseur: 'Chasseur', amour: 'chagrin d’amour', explosion: 'explosion', chevalier: 'épée rouillée', mj: 'narrateur', potion: 'potion perdue' })[c] || c;
}
// Ce que la Sorcière voit : les victimes des loups, avant ses potions
function witchPreview(g) {
  const fake = Object.assign({}, g, { na: Object.assign({}, g.na, { save: null, poison: null, assassin: null, lgb: null }), pendingDawn: [] });
  return resolveNight(fake).deaths.filter(d => d.cause === 'loups' || d.cause === 'gml');
}
// Infections et vies, avant les morts confirmées
function applyNightEffects(g, res) {
  for (const n of res.infections) seat(g, n).infected = true;
  if (g.na.infect && res.infections.length) g.flags.infectUsed = true;
  for (const [n, l] of Object.entries(res.lives)) seat(g, +n).lives = l;
  g.pendingDawn = [];
}

/* ───────── Morts et réactions en chaîne ───────── */
const VILLAGE_KILLS = new Set(['vote', 'poison', 'chasseur', 'explosion']);
function killSeat(g, n, cause, out) {
  out = out || { died: [], notes: [] };
  const s = seat(g, n);
  if (!s || !aliveOk(s)) return out;
  s.alive = false; s.deathCause = cause; s.deadNight = g.night;
  out.died.push({ n, role: s.role, cause });
  if (isWolf(s)) g.flags.gmlActive = false;
  if (s.role === 'ancien' && VILLAGE_KILLS.has(cause) && !g.powersLost) {
    g.powersLost = true; out.notes.push('L’Ancien a été tué par le village : les villageois perdent leurs pouvoirs.');
  }
  for (const e of g.seats) if (e.role === 'enfant' && aliveOk(e) && e.model === n && !e.converted) {
    e.converted = true; out.notes.push(`Le modèle de l’Enfant sauvage est mort : ${e.name} devient loup.`);
  }
  if (s.role === 'chevalier' && (cause === 'loups' || cause === 'gml') && !g.powersLost) {
    const w = firstWolfLeft(g, n);
    if (w) { g.pendingDawn.push({ n: w.n, cause: 'chevalier' }); out.notes.push(`Épée rouillée : ${w.name}, le premier loup à gauche, mourra la nuit prochaine.`); }
  }
  if (s.capitaine) { s.capitaine = false; g.prompts.push({ type: 'capitaine', n, id: uid() }); }
  if (s.role === 'chasseur' && !g.powersLost) g.prompts.push({ type: 'chasseur', n, id: uid() });
  if (s.lover) {
    const p = g.seats.find(o => o.lover && o.n !== n);
    if (p && aliveOk(p)) { out.notes.push(`${p.name} meurt de chagrin d’amour.`); killSeat(g, p.n, 'amour', out); }
  }
  if (s.role === 'kamikaze' && !g.powersLost) {
    const nb = neighbors(g, n);
    if (nb.length) out.notes.push(`Le Kamikaze explose : ${noms(g, nb.map(x => x.n))} ${nb.length > 1 ? 'meurent' : 'meurt'} aussi.`);
    for (const x of nb) killSeat(g, x.n, 'explosion', out);
  }
  return out;
}
// Départ du village : aucun effet de mort, amoureux séparés
function quitSeat(g, n) {
  const s = seat(g, n); if (!s) return;
  s.out = true; s.alive = false; s.deathCause = 'quit';
  if (s.lover) for (const o of g.seats) o.lover = false;
  if (s.capitaine) { s.capitaine = false; g.prompts.push({ type: 'capitaine', n, id: uid() }); }
  for (const e of g.seats) if (e.role === 'enfant' && e.model === n && !e.converted) e.model = null;
}
function reviveSeat(g, n) { const s = seat(g, n); if (s) { s.alive = true; s.out = false; s.deathCause = null; s.shown = false; } }
function voteSeat(g, n, day0) {
  const s = seat(g, n), out = { died: [], notes: [] };
  if (!s || !s.alive) return out;
  if (s.role === 'idiot' && !g.powersLost && !s.idiot) {
    s.idiot = true; s.shown = true; out.idiot = true; out.notes.push(`${s.name} est l’Idiot du village : il se révèle, survit et ne votera plus.`); return out;
  }
  if (day0 && s.role === 'ange') out.ange = true;
  g.dernierVote = n;
  return killSeat(g, n, 'vote', out);
}
// Le village apprend-il ce rôle ?
// Ce que la Voyante voit. Dans une partie sans narrateur, les loups morts peuvent la tromper (null : elle ne voit rien)
function vueVoyante(g, n) {
  const r = seerSees(seat(g, n).role), b = g.auto && g.auto.bonus;
  return b && b.id === 'brouillard' ? null : b && b.id === 'piste' && WOLF_ROLES.has(r) ? 'villageois' : r;
}
function revelable(g, cause, x) { return x && x.cache ? false : g.mode === 'clair' || (g.mode === 'mixte' && (cause === 'vote' || cause === 'dictature')); }
// Les morts dont le village ne connaît pas la carte : ceux que la Nécromancienne peut interroger
const mortsSecrets = g => g.seats.filter(s => !s.alive && !s.out && !s.shown).map(s => s.n);

/* ───────── Votes sur les téléphones ───────── */
// kind : 'elim' (élimination) ou 'cap' (Capitaine). stage : attente, ouvert, clos. b : { place du votant: place visée ou 0 (blanc) }
function peutVoter(g, s) {
  if (!aliveOk(s) || s.idiot) return false;
  return !(g.votants && g.votants.night === g.night && !g.votants.L.includes(s.n));
}
function newBallot(g, key, kind, cands, tour, stage) {
  return { id: uid(), key, kind, tour, cands, stage: stage || 'ouvert', b: {}, res: null,
    t0: Date.now(), voters: g.seats.filter(s => kind === 'cap' ? aliveOk(s) : peutVoter(g, s)).map(s => s.n) };
}
function voterPour(g, v, n, t) { // renvoie vrai si le bulletin est accepté
  if (!v || v.stage !== 'ouvert' || !v.voters.includes(n)) return false;
  if (t !== 0 && (!v.cands.includes(t) || (t === n && v.kind === 'elim'))) return false;
  if (v.b[n] === t) return false;
  v.b[n] = t; return true;
}
// Voix des morts : ils votent à part et comptent ensemble pour une voix. On ne les attend jamais plus de 20 secondes.
function voterMort(v, n, t) { if (!v || v.stage !== 'ouvert' || !v.mo || !v.mo.includes(n) || (t !== 0 && !v.cands.includes(t)) || v.bm[n] === t) return false; v.bm[n] = t; return true; }
const mortsOntVote = v => !v.mo || v.mo.every(n => v.bm[n] !== undefined) || Date.now() - v.t0 > 20000;
function corbeaux(g) { return [!g.powersLost ? g.na.corbeau : null, g.na.com && g.na.com.k === 'corbeau' ? g.na.com.n : null].filter(n => n != null && aliveOk(seat(g, n))); }
// premier : le premier vote du jour (le Corbeau ne compte que là)
function depouiller(g, v, premier) {
  const voix = {}, plus = [];
  for (const [n, t] of Object.entries(v.b)) if (t) { const p = v.kind === 'elim' && seat(g, +n).capitaine ? 2 : 1; voix[t] = (voix[t] || 0) + p; }
  if (v.kind === 'elim' && premier && v.tour === 1) for (const c of corbeaux(g)) if (v.cands.includes(c)) { voix[c] = (voix[c] || 0) + 2; plus.push(c); }
  let mort = null; if (v.mo) { const c = {}; Object.values(v.bm).forEach(t => { if (t) c[t] = (c[t] || 0) + 1; }); const m = Math.max(0, ...Object.values(c)), L = Object.keys(c).filter(t => c[t] === m); if (m) { mort = +L[auHasard(L.length)]; voix[mort] = (voix[mort] || 0) + 1; } }
  const T = Object.entries(voix).map(([n, x]) => [+n, x]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const max = T.length ? T[0][1] : 0, tete = T.filter(x => x[1] === max).map(x => x[0]);
  const res = { voix: T, corbeau: plus, mort, elu: tete.length === 1 ? tete[0] : null, egalite: tete.length > 1 ? tete : null, bouc: false };
  if (v.kind === 'elim' && res.egalite && !g.powersLost) {
    const b = g.seats.find(s => s.role === 'bouc' && aliveOk(s));
    if (b) { res.elu = b.n; res.bouc = true; }
  }
  v.stage = 'clos'; v.res = res;
  return res;
}

/* ───────── Victoire ───────── */
// Le camp pour lequel quelqu'un joue vraiment, ses changements compris
const SOLITAIRES = ['assassin', 'flute', 'sectaire'];
const campJeu = s => (s.role === 'lgb' ? 'lgb' : isWolf(s) ? 'loups' : SOLITAIRES.includes(s.role) ? s.role : 'village');
// Deux amoureux de camps différents : ils n'ont plus qu'un but, rester les deux derniers
function coupleMixte(g) { const L = g.seats.filter(s => s.lover); return L.length === 2 && campJeu(L[0]) !== campJeu(L[1]) ? L : null; }
/* Fin rapide : les loups aussi nombreux que les autres ont gagné, sauf si quelqu'un peut encore renverser la partie :
   un pouvoir qui tue ou protège, un rôle solitaire, un couple de camps différents, ou une majorité au prochain vote. */
function renversable(g, alive, wolves) {
  const autres = alive.filter(s => !isWolf(s)), P = !g.powersLost, f = g.flags;
  if ((coupleMixte(g) || []).some(aliveOk)) return true;
  for (const s of autres) {
    if (SOLITAIRES.includes(s.role)) return true;
    if (s.role === 'comedien' && f.comPow.some(k => k === 'salvateur' || k === 'corbeau')) return true;
    if (P && (['chasseur', 'salvateur', 'chevalier', 'kamikaze', 'corbeau', 'squatteur'].includes(s.role) || (s.role === 'sorciere' && f.witchDeath && g.na.poison == null) || (s.role === 'dictateur' && !f.dictUsed))) return true;
  }
  if (g.pendingDawn.some(p => p.cause === 'chevalier' && aliveOk(seat(g, p.n)))) return true; // l'épée rouillée n'a pas encore frappé
  // Le soir, une fois les votes finis, la meute frappe avant le prochain vote : il y aura un villageois de moins
  const soir = g.dawnDone && Object.keys(g.votes).length > 0 && buildSteps(g).filter(x => x.type === 'vote').every(x => g.votes[x.key]) && !autres.some(s => s.role === 'ancien' && s.lives > 1);
  const cap = alive.find(s => s.capitaine), voix = autres.filter(s => !s.idiot).length - (soir ? 1 : 0), b = g.auto && g.auto.bonus;
  const plus = (voix > 0 && cap && !isWolf(cap) ? 1 : 0) + (!soir && b && b.id === 'voix' && b.nuit === g.night ? 1 : 0); // Capitaine, et voix gagnée par les morts
  return voix + plus > wolves.length + (cap && isWolf(cap) ? 1 : 0);
}
function checkVictory(g) {
  const alive = living(g);
  if (alive.length === 0) return { winner: 'egalite', text: 'Plus personne en vie : égalité.' };
  const mx = coupleMixte(g), couple = mx && mx.every(aliveOk) ? mx : [], seul = alive.length === 1 ? campJeu(alive[0]) : null;
  if (couple.length && alive.length === 2) return { winner: 'amoureux', text: 'Il ne reste que les amoureux.' };
  if (seul === 'lgb') return { winner: 'lgb', text: 'Le Loup-Garou Blanc est le dernier survivant.' };
  if (seul === 'assassin') return { winner: 'assassin', text: 'L’Assassin est le dernier survivant.' };
  const flute = alive.find(s => campJeu(s) === 'flute'), avecLui = flute && couple.includes(flute);
  if (flute && alive.every(s => s.n === flute.n || s.charmed || (avecLui && couple.includes(s)))) return avecLui ? { winner: 'amoureux', text: 'Tous les survivants sont charmés : le Joueur de flûte gagne avec son amour.' } : { winner: 'flute', text: 'Tous les survivants sont charmés.' };
  const sect = alive.find(s => campJeu(s) === 'sectaire' && !couple.includes(s));
  if (sect && sect.grp != null && !alive.some(s => s.grp !== sect.grp)) return { winner: 'sectaire', text: `Tout le groupe ${GROUPES[1 - sect.grp]} est éliminé.` };
  const wolves = alive.filter(isWolf), blanc = alive.some(s => s.role === 'lgb');
  if (!wolves.length && !flute && !alive.some(s => campJeu(s) === 'assassin')) return { winner: 'village', text: 'Il n’y a plus aucun loup.' };
  if (blanc || !wolves.length) return null;
  if (wolves.length === alive.length) return { winner: 'loups', text: 'Il ne reste que des loups.' };
  if (g.finir !== 'bout' && wolves.length * 2 >= alive.length && !renversable(g, alive, wolves)) return { winner: 'loups', text: 'Les loups sont au moins aussi nombreux que les autres : le village ne peut plus gagner.' };
  return null;
}
// Qui a gagné, personne par personne : les morts gagnent avec leur camp, un couple de camps différents ne gagne qu'ensemble
function gagnants(g, w) {
  const mx = coupleMixte(g) || [], L = g.seats.filter(s => !s.out);
  if (w === 'amoureux') return L.filter(s => s.lover).map(s => s.n);
  if (w === 'ange') return L.filter(s => s.role === 'ange').map(s => s.n);
  return L.filter(s => campJeu(s) === w && !mx.includes(s)).map(s => s.n);
}
const WINNERS = [
  { id: 'village', name: 'Le village' }, { id: 'loups', name: 'Les Loups-Garous' }, { id: 'amoureux', name: 'Les amoureux' },
  { id: 'flute', name: 'Le Joueur de flûte' }, { id: 'lgb', name: 'Le Loup-Garou Blanc' }, { id: 'assassin', name: 'L’Assassin' },
  { id: 'ange', name: 'L’Ange' }, { id: 'sectaire', name: 'L’Abominable Sectaire' }, { id: 'egalite', name: 'Égalité' },
];
function titreFin(w) { const x = WINNERS.find(y => y.id === w); return !x ? 'Partie terminée' : w === 'egalite' ? 'Égalité' : x.name + (w === 'loups' || w === 'amoureux' ? ' gagnent' : ' gagne'); }

/* ───────── Appels de nuit ───────── */
function roleInPlay(g, id) {
  if (id === '*loups') return living(g).some(isWolf);
  if (id === 'voleur' && g.night === 1) return !!g.comp.voleur; // reste appelé même après l'échange
  return roleAlive(g, id);
}
function auCalendrier(g, c, night) {
  if (c.when === 'first') return night === 1;
  if (c.when === 'afterFirst') return night > 1;
  if (c.when === 'even') return night % 2 === 0;
  if (c.when === 'firstOdd') return night % 2 === 1;
  if (c.when === 'untilUsed') return !g.cupidonUsed;
  if (c.when === 'cupidonNight') return !g.cupidonSkip && callActive(g, CALL.cupidon, night);
  return true;
}
function callActive(g, c, night) {
  if (!auCalendrier(g, c, night) || !roleInPlay(g, c.role) || (c.power && g.powersLost)) return false;
  const f = g.flags;
  if (c.key === 'juge') { const s = seatOf(g, 'juge'); return !!(s && s.local); } // sinon il a son bouton
  if (c.key === 'ipdl' && f.infectUsed) return false;
  if (c.key === 'necro' && !mortsSecrets(g).length) return false;
  if (c.key === 'gml' && !f.gmlActive) return false;
  if (c.key === 'renard' && !f.renardOn) return false;
  if (c.key === 'sorciere' && !f.witchLife && !f.witchDeath) return false;
  if (c.key === 'comedien' && !f.comPow.length && !g.na.com) return false;
  if (c.key === 'gitane' && !questionsLibres(g).length && !g.na.gq) return false;
  if (c.key === 'lgb' && !living(g).some(s => isWolf(s) && s.role !== 'lgb')) return false;
  return true;
}
/* Modes obscur et clair-obscur : ne plus appeler un rôle dirait à tout le monde qu'il est mort ou sans
   pouvoir. Le narrateur continue donc de l'appeler, tant que le village ne sait pas. */
function appelFantome(g, c, night) {
  if (g.mode === 'clair' || night === 1 || c.when === 'first' || c.when === 'cupidonNight') return false;
  if (!auCalendrier(g, c, night) || (c.power && g.powersLost)) return false;
  if (c.role === '*loups') return true;
  const L = g.seats.filter(s => s.role === c.role);
  return L.length > 0 && !L.every(s => s.shown || s.out);
}

/* ───────── Étapes d'un cycle : (Jour 0 si Ange) + Nuit + Matin + Jour ───────── */
function buildSteps(g) {
  const steps = [], N = g.night;
  if (N === 1) steps.push({ key: 'dist', sec: 'prep', type: 'dist', title: 'Distribution des rôles' });
  if (g.angeDay && N === 1) {
    steps.push({ key: 'j0-debut', sec: 'jour0', type: 'day0', title: 'L’Ange : premier jour' });
    steps.push({ key: 'j0-debat', sec: 'jour0', type: 'debat', title: 'Débat' });
    steps.push({ key: 'j0-vote', sec: 'jour0', type: 'vote', title: 'Vote', day0: true });
  }
  // Sans narrateur, la nuit est une seule étape : meneur.js y fait agir les rôles par vagues
  steps.push(g.auto ? { key: `n${N}-nuit`, sec: 'nuit', type: 'nuit', title: 'La nuit' } : { key: `n${N}-tombe`, sec: 'nuit', type: 'nightfall', title: 'La nuit tombe' });
  const calls = [];
  if (!g.auto) for (const c of CALLS) { if (callActive(g, c, N)) calls.push({ c }); else if (appelFantome(g, c, N)) calls.push({ c, ghost: true }); }
  calls.sort((a, b) => a.c.order - b.c.order);
  // 1re nuit : le Cuisinier et la Voyante en dernier (le Voleur et le Chien-Loup ont alors choisi)
  if (N === 1) for (const k of ['cuisinier', 'voyante']) { const i = calls.findIndex(x => x.c.key === k); if (i >= 0) calls.push(calls.splice(i, 1)[0]); }
  for (const { c, ghost } of calls) steps.push({ key: `n${N}-${c.key}`, sec: 'nuit', type: 'call', call: c.key, role: c.role, title: callTitle(c), ghost: !!ghost });
  steps.push({ key: `n${N}-aube`, sec: 'matin', type: 'dawn', title: 'Le village se réveille' });
  const ours = seatOf(g, 'montreur');
  if (ours && !g.powersLost && (aliveOk(ours) || (g.mode !== 'clair' && !ours.shown && !ours.out))) steps.push({ key: `n${N}-ours`, sec: 'matin', type: 'ours', title: 'L’ours grogne ?' });
  if (g.na.gq && g.na.gq.q && g.na.gq.n != null) steps.push({ key: `n${N}-esprit`, sec: 'matin', type: 'esprit', title: 'Question aux morts' });
  const ev = g.ev && g.ev.on ? g.ev : null;
  if (ev && evSeen(g) != null) steps.push({ key: `n${N}-somna`, sec: 'matin', type: 'somna', title: 'Somnambulisme' });
  if (ev && N >= 2 && (!g.auto || g.auto.evJour === N)) steps.push({ key: `j${N}-event`, sec: 'jour', type: 'event', title: 'Événement' });
  const evJour = ev && ev.cur && ev.cur.day === N ? ev.cur.id : null;
  if (g.capitaine && N === 1) steps.push({ key: `j${N}-capitaine`, sec: 'jour', type: 'capitaine', title: 'Élection du Capitaine' });
  if (g.garde && !g.auto) steps.push({ key: `j${N}-garde`, sec: 'jour', type: 'garde', title: 'Garde Champêtre' });
  steps.push({ key: `j${N}-debat`, sec: 'jour', type: 'debat', title: 'Débat' });
  if (evJour === 'fete') {
    steps.push({ key: `j${N}-vote`, sec: 'jour', type: 'vote', title: 'Vote 1/2', fete: 1 });
    steps.push({ key: `j${N}-voteF`, sec: 'jour', type: 'vote', title: 'Vote 2/2', fete: 2 });
  } else steps.push({ key: `j${N}-vote`, sec: 'jour', type: 'vote', title: 'Vote' });
  if (g.juge2) steps.push({ key: `j${N}-vote2`, sec: 'jour', type: 'vote', title: '2e vote (Juge)', second: true });
  steps.push({ key: `j${N}-fin`, sec: 'jour', type: 'dusk', title: 'Fin du jour' });
  return steps;
}
function evInit(E) {
  E = E || {};
  const off = Object.assign({}, E.off);
  return { on: !!E.on && EVENTS.some(e => !off[e.id]), off, noRepeat: E.noRepeat !== false, cur: null, somna: false, somnaFrom: 0, pacts: [] };
}
// Somnambulisme : rôle vu par la Voyante cette nuit (undefined = rien à annoncer)
function evSeen(g) {
  const ev = g.ev;
  if (!ev || !ev.on || !ev.somna || g.night < ev.somnaFrom) return undefined;
  const t = g.na.voyante != null ? seat(g, g.na.voyante) : null;
  return t ? vueVoyante(g, t.n) || undefined : undefined;
}
function callTitle(c) { return ({ loups: 'Loups-Garous', amoureux: 'Amoureux', charmes: 'Charmés', lgb: 'Loup-Garou Blanc' })[c.key] || roleName(c.role); }
const CALL = Object.fromEntries(CALLS.map(c => [c.key, c]));

/* ───────── Passage à la nuit suivante ───────── */
function nextNight(g) {
  if (g.cupidonCalled === g.night && !g.cupidonSkip) g.cupidonUsed = true;
  if (g.seats.some(s => s.lover)) g.cupidonUsed = true;
  g.cupidonSkip = false; g.reveal = null;
  const f = g.flags, na = g.na;
  if (na.save != null) { f.witchLife = false; f.witchLifeN = g.night; }
  if (na.poison != null) { f.witchDeath = false; f.witchDeathN = g.night; }
  if (na.renardResult === false) f.renardOn = false;
  if (na.com) f.comPow = f.comPow.filter(k => k !== na.com.k);
  if (na.gq && na.gq.dit) f.questions.push(na.gq.q);
  f.salvLast = na.protect != null ? na.protect : null;
  f.squatLast = na.squat != null ? na.squat : null;
  g.night += 1;
  g.dawnDone = false; g.juge2 = false; g.angeDay = false;
  g.na = newNightActions();
  g.dawnRes = null; g.dawnInfo = null; g.chainNotes = []; g.votes = {}; g.voteSel = {}; g.ballots = {}; g.bear = null;
}
