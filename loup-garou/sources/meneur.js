/* ═════════ Le meneur automatique (parties sans narrateur) ═════════
   L'appareil de l'hôte fait tourner la partie toute seule. La nuit se joue par vagues : les rôles qui ne
   dépendent pas les uns des autres agissent en même temps, puis les loups, puis ceux qui réagissent aux
   loups, puis la Sorcière. Chaque étape a un chrono ; un joueur absent ne bloque jamais la partie. */
const RYTHMES = [
  { id: 'rapide', nom: 'Rapide', d: 'Débat de 2 minutes', acte: 25, loups: 45, debat: 120, vote: 40 },
  { id: 'normal', nom: 'Normal', d: 'Débat de 3 minutes', acte: 40, loups: 75, debat: 180, vote: 60 },
  { id: 'calme', nom: 'Tranquille', d: 'Débat de 5 minutes', acte: 60, loups: 120, debat: 300, vote: 90 },
  { id: 'libre', nom: 'Temps libre', d: 'Aucun chrono, la majorité ouvre le vote et la nuit', acte: null, loups: null, debat: null, vote: null },
];
const libre = g => g.auto.rythme === 'libre';
// a.fin = null : pas de chrono, on attend les joueurs ou l'hôte
const passe = (t, now) => t != null && now >= t;
const solo = () => !!(S.soiree && S.soiree.auto);
const rythme = g => RYTHMES.find(r => r.id === g.auto.rythme) || RYTHMES[1];
const VAGUES = [['voleur'], ['comedien', 'cupidon', 'voyante', 'necro', 'renard', 'soeurs', 'freres', 'enfant', 'chienloup', 'corbeau', 'squatteur', 'salvateur', 'assassin', 'gitane', 'flute'], ['loups'], ['ipdl', 'gml', 'lgb'], ['sorciere']];

/* ───────── Ce que chaque rôle peut faire ─────────
   prep : ce que son téléphone doit savoir ; ok : vérifie et applique son choix ; defaut : s'il n'a rien choisi */
const vifs = (g, f) => living(g).filter(f || (() => true)).map(x => x.n);
const parmi = L => (L.length ? L[auHasard(L.length)] : null);
const pasMoi = x => y => y.n !== x.n;
function acteSimple(cands, poser, res) {
  return { prep: (g, x) => ({ c: cands(g, x) }), ok(g, x, v) { if (v !== null && !cands(g, x).includes(v)) return false; poser(g, x, v); return res && v !== null ? res(g, x, v) : true; }, defaut(g, x) { poser(g, x, null); }, robot: (g, x) => parmi(cands(g, x)) };
}
const voirCarte = (g, x, n) => { const r = vueVoyante(g, n); return r ? { n, r } : { n, b: 1 }; };
const flairer = (g, x, n) => { const r = renardSniff(g, n); return { L: r.seats, ok: r.found ? 1 : 0 }; };
const ACTES = {
  voleur: {
    prep: g => ({ cartes: g.flags.center, force: g.flags.center.every(r => WOLF_ROLES.has(r)) ? 1 : 0 }),
    ok(g, x, v) { const f = g.flags; if (v ? !f.center.includes(v) : this.prep(g).force) return false; f.voleurDecided = true; f.voleurTook = v || null; x.voleur = true; if (v) x.role = v; return true; },
    defaut(g, x) { this.ok(g, x, this.prep(g).force ? parmi(g.flags.center) : null); }, robot: g => parmi(g.flags.center),
  },
  comedien: {
    prep: (g, x) => ({ pow: g.flags.comPow, c: vifs(g), moi: x.n }),
    ok(g, x, v) {
      if (v === null) { g.na.com = null; return true; }
      if (!v || !g.flags.comPow.includes(v.k)) return false;
      if (v.k === 'cuisinier') { g.na.com = { k: v.k, n: null }; return true; }
      if (!vifs(g).includes(v.n) || (v.k === 'voyante' && v.n === x.n)) return false;
      g.na.com = { k: v.k, n: v.n }; return v.k === 'voyante' ? voirCarte(g, x, v.n) : v.k === 'renard' ? flairer(g, x, v.n) : true;
    },
    defaut(g) { g.na.com = null; }, robot: (g, x) => ({ k: parmi(g.flags.comPow), n: parmi(vifs(g, pasMoi(x))) }),
  },
  cupidon: {
    prep: g => ({ c: vifs(g), max: 2 }),
    ok(g, x, v) { if (v === null) { g.cupidonSkip = true; return true; } if (!Array.isArray(v) || v.length !== 2 || v[0] === v[1] || !v.every(n => vifs(g).includes(n))) return false; g.seats.forEach(y => { y.lover = v.includes(y.n); }); return true; },
    defaut(g) { g.cupidonSkip = true; }, robot: g => shuffled(vifs(g)).slice(0, 2),
  },
  voyante: acteSimple((g, x) => vifs(g, pasMoi(x)), (g, x, v) => { g.na.voyante = v; }, voirCarte),
  renard: acteSimple(g => vifs(g), (g, x, v) => { g.na.renard = v; g.na.renardResult = v === null ? null : renardSniff(g, v).found; }, flairer),
  soeurs: { prep: () => ({}), ok: () => true, defaut() {}, robot: () => 1 },
  freres: { prep: () => ({}), ok: () => true, defaut() {}, robot: () => 1 },
  enfant: { prep: (g, x) => ({ c: vifs(g, pasMoi(x)), oblige: 1 }), ok(g, x, v) { if (!vifs(g, pasMoi(x)).includes(v)) return false; x.model = v; return true; }, defaut(g, x) { x.model = parmi(vifs(g, pasMoi(x))); }, robot: (g, x) => parmi(vifs(g, pasMoi(x))) },
  chienloup: { prep: () => ({}), ok(g, x, v) { if (v !== 0 && v !== 1) return false; x.wolfChoice = v === 1; return true; }, defaut() {}, robot: () => auHasard(2) },
  necro: acteSimple(g => mortsSecrets(g), (g, x, v) => { g.na.necro = v; }, (g, x, n) => ({ n, r: seat(g, n).role })),
  corbeau: acteSimple(g => vifs(g), (g, x, v) => { g.na.corbeau = v; }),
  squatteur: acteSimple((g, x) => vifs(g, y => y.n !== x.n && y.n !== g.flags.squatLast), (g, x, v) => { g.na.squat = v; }),
  salvateur: acteSimple(g => vifs(g, y => y.n !== g.flags.salvLast), (g, x, v) => { g.na.protect = v; }),
  protecteur: acteSimple(g => vifs(g), (g, x, v) => { g.na.garde1 = v; }), // récompense des morts
  assassin: acteSimple((g, x) => vifs(g, pasMoi(x)), (g, x, v) => { g.na.assassin = v; }),
  gitane: {
    prep: (g, x) => ({ q: questionsLibres(g).map(q => q.id), c: vifs(g, pasMoi(x)) }),
    ok(g, x, v) { if (v === null) { g.na.gq = null; return true; } if (!v || !questionsLibres(g).some(q => q.id === v.q) || !vifs(g, pasMoi(x)).includes(v.n)) return false; g.na.gq = { q: v.q, n: v.n }; return true; },
    defaut(g) { g.na.gq = null; }, robot: (g, x) => (auHasard(2) ? null : { q: parmi(questionsLibres(g)).id, n: parmi(vifs(g, pasMoi(x))) }),
  },
  flute: {
    prep: (g, x) => ({ c: vifs(g, y => y.n !== x.n && !y.charmed), max: 2 }),
    ok(g, x, v) { const c = this.prep(g, x).c; if (v === null) return true; if (!Array.isArray(v) || !v.length || v.length > 2 || v[0] === v[1] || !v.every(n => c.includes(n))) return false; g.na.charms = v; v.forEach(n => { seat(g, n).charmed = true; }); return true; },
    defaut() {}, robot(g, x) { const L = shuffled(this.prep(g, x).c).slice(0, 2); return L.length ? L : null; },
  },
  ipdl: { prep: g => ({ vict: g.na.wolves }), ok(g, x, v) { if (v !== 0 && v !== 1) return false; g.na.infect = v === 1; return true; }, defaut() {}, robot: () => (auHasard(3) ? 0 : 1) },
  gml: acteSimple(g => vifs(g, y => !isWolf(y) && y.n !== g.na.wolves), (g, x, v) => { g.na.gml = v; }),
  lgb: acteSimple((g, x) => vifs(g, y => y.n !== x.n && isWolf(y)), (g, x, v) => { g.na.lgb = v; }),
  sorciere: {
    prep: g => ({ vict: witchPreview(g).map(d => d.n), vie: g.flags.witchLife ? 1 : 0, mort: g.flags.witchDeath ? 1 : 0, c: g.flags.witchDeath ? vifs(g) : [] }),
    ok(g, x, v) {
      const p = this.prep(g); if (!v || typeof v !== 'object') return false;
      const s = v.s == null ? null : v.s, m = v.p == null ? null : v.p;
      if ((s !== null && (!p.vie || !p.vict.includes(s))) || (m !== null && !p.c.includes(m))) return false;
      g.na.save = s; g.na.poison = m; return true;
    },
    defaut() {}, robot(g) { const p = this.prep(g); return { s: p.vie && p.vict.length && auHasard(2) ? p.vict[0] : null, p: p.mort && !auHasard(4) ? parmi(p.c) : null }; },
  },
};

/* L'hôte joue aussi : rien ne doit l'obliger à intervenir. Un joueur déconnecté est passé au bout de quelques secondes ; en
   Temps libre, un garde-fou invisible débloque la nuit et les choix, et la majorité des présents ouvre le vote et la nuit. */
const ABSENT_MS = 12000, SECOURS_NUIT = 120000, SECOURS_LOUPS = 180000, SECOURS_CHOIX = 90000, FIN_VOTE = 60000;
const parti = (g, n) => { const x = seat(g, n); return !x.robot && !x.remplace && !connecte(x.id); };
const presents = g => living(g).filter(x => !parti(g, x.n));
const quota = g => Math.max(1, Math.ceil(presents(g).length * 2 / 3));
const prets = g => g.auto.prets.filter(n => aliveOk(seat(g, n)) && !parti(g, n)).length;
const finir = (a, s) => { a.fin = s == null ? null : Date.now() + s * 1000; };
const cartesAttendues = g => !!(g.reveal && g.reveal.cards.some(c => !c.up && !c.hid));

/* ───────── La nuit ───────── */
function acteurs(g, v) {
  const out = [];
  for (const k of VAGUES[v]) {
    if (!callActive(g, CALL[k], g.night) || (k === 'ipdl' && g.na.wolves == null)) continue;
    (k === 'loups' ? living(g).filter(isWolf) : living(g).filter(x => x.role === k)).forEach(x => out.push({ n: x.n, k }));
  }
  const p = bonusActif(g, 'protecteur'), s = bonusActif(g, 'sommeil');
  if (v === 1 && p && p.n && aliveOk(seat(g, p.n))) out.push({ n: p.n, k: 'protecteur' });
  return s && s.n ? out.filter(x => x.n !== s.n) : out;
}
function lancerVague(v) {
  const g = S.game, a = g.auto, now = Date.now(), r = rythme(g);
  a.act = {}; a.rob = {}; a.calme = 0; a.accord = 0; a.secours = libre(g) ? now + (v >= 2 ? SECOURS_LOUPS : SECOURS_NUIT) : 0; a.patience = ABSENT_MS + auHasard(6000);
  for (; v < VAGUES.length; v++) {
    const L = acteurs(g, v); a.vague = v; a.t0 = now;
    if (L.length) {
      if (v === 2) L.forEach(x => { seat(g, x.n).meute = L.map(y => y.n); });
      if (L.some(x => x.k === 'cupidon')) g.cupidonCalled = g.night;
      L.forEach(x => { a.act[x.n] = { id: uid(), k: x.k, fait: 0, v: null }; });
      finir(a, v === 2 ? r.loups : r.acte); return;
    }
    // Rôle mort en secret : la nuit garde une longueur normale, pour ne rien trahir
    const dort = bonusActif(g, 'sommeil');
    if (VAGUES[v].some(k => appelFantome(g, CALL[k], g.night) || (dort && dort.n && seat(g, dort.n).role === k))) { a.fin = now + 6000 + auHasard(9000); return; }
  }
  suivantAuto();
}
function agir(g, x, act, v) {
  if (act.fait) return false;
  if (act.k === 'loups') { // [cible, validé] : chacun peut changer d'avis jusqu'à l'accord
    if (!Array.isArray(v) || !vifs(g, y => !isWolf(y)).includes(v[0])) return false;
    const n = [v[0], v[1] ? 1 : 0]; if (JSON.stringify(act.v) === JSON.stringify(n)) return false;
    act.v = n; return true;
  }
  const r = ACTES[act.k].ok(g, x, v); if (!r) return false;
  act.fait = 1; act.v = v; x.resNuit = { k: act.k, v, r: r === true ? null : r };
  g.auto.calme = Math.max(g.auto.calme, Date.now() + (r === true ? 1500 : 7000)); // le temps de lire le résultat
  return true;
}
function finVague() {
  const g = S.game, a = g.auto;
  if (a.vague === 2) {
    const voix = {}; Object.values(a.act).forEach(x => { if (x.v) voix[x.v[0]] = (voix[x.v[0]] || 0) + 1; });
    const max = Math.max(0, ...Object.values(voix)); g.na.wolves = max ? +parmi(Object.keys(voix).filter(n => voix[n] === max)) : null;
    Object.keys(a.act).forEach(n => { seat(g, +n).resNuit = { k: 'loups', v: g.na.wolves }; });
  } else for (const [n, x] of Object.entries(a.act)) if (!x.fait) ACTES[x.k].defaut(g, seat(g, +n));
  lancerVague(a.vague + 1);
}

/* ───────── Étapes ───────── */
function suivantAuto() {
  const g = S.game, st = stepsNow(), i = st.findIndex(x => x.key === g.stepKey);
  if (st[i].type === 'dusk') { tournerRestantes(g); nextNight(g); enterStep(stepsNow()[0].key); } else enterStep(st[i + 1].key);
  changed();
}
function entrerAuto(s) { // appelé à la fin de enterStep
  const g = S.game, a = g.auto; if (a.voulu) { a.rythme = a.voulu; delete a.voulu; } // changé par l'hôte pendant l'étape d'avant
  const r = rythme(g), now = Date.now();
  Object.assign(a, { t0: now, fin: null, act: {}, prets: [], choix: null, verdict: 0, tourne: 0, rob: {}, rep: 0, secours: 0 });
  switch (s.type) {
    case 'dist': finir(a, libre(g) ? null : 90); break;
    case 'nuit': finManche(g); g.seats.forEach(x => { x.resNuit = null; }); a.vague = -1; finir(a, 4); parler(`Nuit ${g.night}`); break;
    case 'dawn': {
      confirmDawn(); const D = g.dawnInfo.died;
      a.evJour = evOn(g) && g.night >= 2 && evPool(g).length && auHasard(2) ? g.night : 0;
      a.tourne = now + 2500; finir(a, D.length ? 7 + 2.5 * D.length : 5);
      parler(`Matin ${g.night} : ${D.length ? `le village a perdu ${noms(g, D.map(d => d.n))}` : 'personne n’est mort'}.`); { const t = aubeBonus(g); if (t) { parler(t); a.fin += 3000; } } break;
    }
    case 'ours': finir(a, 7); break;
    case 'esprit': if (aliveOk(seat(g, g.na.gq.n))) { a.rep = now + 4500; finir(a, 12); } else finir(a, 0); break;
    case 'somna': finir(a, 9); break;
    case 'event': {
      A.evDraw(); const c = evToday(g); if (!c) { finir(a, 0); break; }
      parler(`Événement : ${EVENT[c.id].title}.`);
      if (c.id === 'potion') { c.data.finder = parmi(vifs(g)); c.data.giving = true; a.choix = { id: uid(), k: 'potion', n: c.data.finder, fin: libre(g) ? null : now + 40000 }; } else finir(a, 10);
      break;
    }
    case 'capitaine': finir(a, r.vote); break;
    case 'debat': finir(a, r.debat && (s.sec === 'jour0' ? r.debat / 2 : r.debat)); break;
    case 'vote': if (g.ballots[s.key].stage === 'attente') { evToday(g).data.eclair = { key: s.key, t: now }; evToday(g).locked = true; } else finir(a, r.vote); break;
    case 'dusk': finir(a, libre(g) ? null : 4); break; // en Temps libre, l'hôte fait tomber la nuit
    default: finir(a, 4);
  }
}

/* ───────── Le battement : deux fois par seconde, l'hôte fait avancer la partie ───────── */
let battement = null;
function veillerAuto() { clearInterval(battement); battement = setInterval(() => { try { tickAuto(); } catch (e) { console.error(e); } }, 400); }
const tousVote = (g, v) => v.voters.every(n => v.b[n] !== undefined || (Date.now() - g.auto.t0 > ABSENT_MS && parti(g, n))) && mortsOntVote(v);
function tickAuto() {
  const g = S.game; if (!hote() || !g || !g.auto || g.ended || g.auto.pause || g.finAt) return;
  const a = g.auto, s = currentStep(), now = Date.now();
  robots(g, s, now);
  if (a.tourne && now >= a.tourne) { a.tourne = 0; if (cartesAttendues(g)) A.flipAll(); }
  const p = g.prompts[0];
  if (p) { // tir du Chasseur, successeur du Capitaine, choix du Bouc
    if (p.fin === undefined) { p.fin = libre(g) ? null : now + 35000; p.t0 = now; return changed(); }
    if (!p.recu && !passe(p.fin, now) && now - p.t0 < (parti(g, p.n) ? ABSENT_MS : libre(g) ? SECOURS_CHOIX : Infinity)) return;
    if (p.type === 'capitaine' && p.sel == null) p.sel = parmi(vifs(g));
    const qui = nm(g, p.n), cible = p.sel != null ? nm(g, p.sel) : '';
    if (p.type === 'bouc' || p.sel != null) A.promptOk(); else A.skipPrompt();
    if (p.type === 'chasseur' && p.sel != null) parler(revelable(g, seat(g, p.n).deathCause, seat(g, p.n)) ? `${qui}, le Chasseur, a tiré sur ${cible}.` : `${cible} tombe à son tour.`);
    if (p.type === 'capitaine' && p.sel != null) parler(`${cible} devient Capitaine.`);
    a.tourne = now + 1500; a.fin = Math.max(a.fin || 0, now + 6500); return changed();
  }
  const c = a.choix;
  if (c) { if (!c.t0) c.t0 = now; if (c.r === undefined && !passe(c.fin, now) && now - c.t0 < (parti(g, c.n) ? ABSENT_MS : libre(g) ? SECOURS_CHOIX : Infinity)) return; a.choix = null; return choixRendu(g, s, c); }
  switch (s.type) {
    case 'dist': { const L = pasVus(g), t = now - a.t0; if (!L.length || passe(a.fin, now) || (t > ABSENT_MS && L.every(n => parti(g, n))) || (libre(g) && t > SECOURS_NUIT)) suivantAuto(); return; }
    case 'nuit': {
      if (a.vague < 0) { if (now >= a.fin) { lancerVague(0); changed(); } return; }
      const tous = Object.entries(a.act), t = now - a.t0, L = tous.filter(([n]) => t < a.patience || !parti(g, +n)).map(e => e[1]); let fini = passe(a.fin, now) || (a.secours && now > a.secours) || (tous.length && !L.length); // absents : on ne les attend pas toute la nuit
      if (a.vague === 2 && L.length) { const accord = L.every(x => x.v && x.v[1] && x.v[0] === L[0].v[0]); if (!accord) a.accord = 0; else if (!a.accord) a.accord = now; else fini = fini || now - a.accord > 1500; }
      else if (L.length && L.every(x => x.fait) && now >= a.calme) fini = true;
      if (fini) { finVague(); changed(); }
      return;
    }
    case 'debat': if (prets(g) >= quota(g) && (!a.fin || a.fin > now + 3000)) { a.fin = now + 3000; changed(); } if (passe(a.fin, now)) suivantAuto(); return;
    case 'esprit': if (a.rep && now >= a.rep) { a.rep = 0; A.espritRep(); } if (now >= a.fin) suivantAuto(); return;
    case 'capitaine': case 'vote': return tickVote(g, s, now);
    default: if (s.type === 'dusk' && libre(g) && !a.fin && prets(g) >= quota(g)) { a.fin = now + 1500; changed(); } if (a.fin && now >= a.fin) suivantAuto();
  }
}
function tickVote(g, s, now) {
  const a = g.auto, v = g.ballots[s.key], ec = s.type === 'vote' && evToday(g) && evToday(g).data.eclair, eclair = ec && ec.key === s.key;
  if (v.stage === 'attente') { if (now >= ec.t + ECLAIR_MS) { v.stage = 'ouvert'; a.t0 = now; a.fin = ec.t + ECLAIR_FIN; Audio2.cue('pointez'); changed(); } return; }
  if (v.stage === 'ouvert') { if (pressentir(g, v, !!a.fin && a.fin - now < 15000)) changed();
    // Temps libre : quand les deux tiers ont voté, ou au bout de trois minutes, les derniers ont une minute
    const nv = v.voters.filter(n => v.b[n] !== undefined).length;
    if (libre(g) && !a.fin && nv && (nv >= Math.ceil(v.voters.length * 2 / 3) || now - a.t0 > SECOURS_LOUPS) && !tousVote(g, v)) { a.fin = now + FIN_VOTE; changed(); }
    if (passe(a.fin, now) || (!eclair && tousVote(g, v))) { fermerVote(v); changed(); } return; }
  const ch = s.type === 'vote' && !s.day0 && !v.res.dict && v.res.elu != null && bonusActif(g, 'chance');
  if (ch && !ch.fait && !a.refaire && !a.verdict) { a.refaire = { id: uid(), fin: libre(g) ? now + 30000 : now + 18000, oui: [], sur: Math.floor(v.voters.length / 2) + 1 }; a.fin = null; return changed(); }
  if (a.refaire) { // Deuxième chance : la majorité peut refaire le vote
    const oui = a.refaire.oui.length >= a.refaire.sur; if (!oui && !passe(a.refaire.fin, now)) return;
    ch.fait = 1; a.refaire = null; if (!oui) { a.verdict = now + 1500; return changed(); }
    if (ec) delete evToday(g).data.eclair; ouvrirVote(s, v.tour + 1, null, 'ouvert'); Object.assign(a, { t0: now, verdict: 0, rob: {} }); finir(a, rythme(g).vote); parler('Le village refait son vote.'); return changed();
  }
  if (!a.verdict) { a.verdict = now + (v.res.dict ? 5000 : 7000); a.fin = null; return changed(); } // le temps de lire qui a voté pour qui
  if (g.votes[s.key]) { if (now >= a.fin) suivantAuto(); return; }
  if (now < a.verdict) return;
  const r = v.res;
  if (r.egalite && !r.bouc && v.tour === 1) { if (ec) delete evToday(g).data.eclair; ouvrirVote(s, 2, r.egalite, 'ouvert'); Object.assign(a, { t0: now, verdict: 0, rob: {} }); finir(a, rythme(g).vote && rythme(g).vote * .6); parler(`Égalité entre ${noms(g, r.egalite)} : on revote.`); return changed(); }
  if (s.type === 'capitaine') {
    let n = r.elu; if (n == null) { n = parmi(r.egalite || vifs(g)); r.elu = n; g.seats.forEach(x => { x.capitaine = x.n === n; }); }
    noter(g, `${nm(g, n)} devient Capitaine.`); g.votes[s.key] = { n }; finir(a, 5); parler(`Le village choisit son Capitaine : ${nm(g, n)}.`); return changed();
  }
  const n = g.voteSel[s.key], ev = evToday(g);
  if (n == null) { noter(g, 'Le village n’élimine personne.'); g.votes[s.key] = { none: true }; finir(a, 4); parler('Le village n’élimine personne.'); return changed(); }
  if (ev && ev.id === 'pacte' && !s.day0 && a.pacte !== v.id) { a.pacte = v.id; a.choix = { id: uid(), k: 'pacte', n, fin: libre(g) ? null : now + 25000 }; return changed(); }
  rendreVerdict(g, s, n);
}
function rendreVerdict(g, s, n) {
  const a = g.auto, now = Date.now(), ev = evToday(g), coin = ev && ev.id === 'piece' && !s.day0;
  if (coin) { A.evCoinVote({ k: s.key }); if (g.votes[s.key].gracie) { finir(a, 7); setTimeout(() => parler(`La pièce gracie ${nm(g, n)}.`), COIN_MS); return changed(); } } else confirmVote(s);
  if (g.ballots[s.key].res.dict) { const t = isWolf(seat(g, n)) ? 'avait raison : c’était un loup. Il devient Capitaine.' : 's’est trompé : il est éliminé aussi.', qui = nm(g, g.ballots[s.key].res.dict); setTimeout(() => parler(`${qui} ${t}`), 60); }
  const v = g.votes[s.key]; a.tourne = now + (coin ? COIN_MS : 0) + 2000; finir(a, coin ? 10 : 8);
  const dit = !v.idiot && !v.died.length ? 'Le village n’élimine personne.' : v.idiot ? `${nm(g, n)} est l’Idiot du village : il survit.` : `Le village élimine ${noms(g, v.died.map(d => d.n))}.`;
  setTimeout(() => parler(dit), coin ? COIN_MS : 0); // la discussion n'annonce rien avant la fin de la pièce
  changed();
}
function choixRendu(g, s, c) { // potion perdue ou pacte
  const a = g.auto;
  if (c.k === 'pacte') {
    if (c.r === 1) { A.evPacte({ k: s.key }); parler(`${nm(g, c.n)} pactise avec le Diable et survit.`); finir(a, 6); return changed(); }
    return rendreVerdict(g, s, c.n);
  }
  const P = evToday(g).data;
  if (c.r === undefined) { P.perdue = 1; finir(a, 5); return changed(); }
  P.drinker = c.r; P.giving = c.r !== P.finder; A.evPotionCoin();
  a.tourne = Date.now() + COIN_MS + 1500; finir(a, COIN_MS / 1000 + 7); changed();
}

/* ───────── Messages du village ───────── */
function parler(txt) { if (hote() && solo() && window.Net) Net.systeme(OL.code, txt).catch(() => {}); }

/* ───────── Choix reçus des téléphones ───────── */
function recevoirAuto(g, x, m) {
  const a = g.auto; let ok = recevoirMini(g, x, m.mini);
  if (a.refaire && m.refaire === a.refaire.id && !a.refaire.oui.includes(x.n) && g.ballots[g.stepKey].voters.includes(x.n)) { a.refaire.oui.push(x.n); ok = true; }
  if (m.act && a.act[x.n] && a.act[x.n].id === m.act.id) ok = agir(g, x, a.act[x.n], m.act.v === undefined ? null : m.act.v);
  if (m.pret === g.id + ':' + g.stepKey && aliveOk(x) && ['debat', 'dusk'].includes(currentStep().type) && !a.prets.includes(x.n)) { a.prets.push(x.n); ok = true; }
  if (m.choix) {
    const p = g.prompts.find(y => y.id === m.choix.id && y.n === x.n);
    if (p && !p.recu && m.choix.t === 0 && p.type === 'chasseur') { p.sel = null; p.recu = true; ok = true; }
    if (p && !p.recu && p.type === 'bouc' && Array.isArray(m.choix.L)) { const L = m.choix.L.filter(n => vifs(g).includes(n)); if (L.length) { p.L = L; p.recu = true; ok = true; } }
    const c = a.choix;
    if (c && c.id === m.choix.id && c.n === x.n && c.r === undefined) { if (c.k === 'pacte' ? m.choix.t === 0 || m.choix.t === 1 : vifs(g).includes(m.choix.t)) { c.r = m.choix.t; ok = true; } }
  }
  return ok;
}
// Ce que le téléphone d'un joueur doit savoir pour jouer
function privAuto(g, x, p) {
  const a = g.auto, act = a.act[x.n], h = Net.decalage(), can = {}, heure = t => (t == null ? null : t + h);
  if (act) {
    p.act = Object.assign({ id: act.id, k: act.k, fin: heure(a.fin), fait: act.fait }, act.fait ? {} : act.k === 'loups' ? { c: vifs(g, y => !isWolf(y)), vise: Object.fromEntries(Object.entries(a.act).filter(e => e[1].v).map(e => [e[0], e[1].v])) } : ACTES[act.k].prep(g, x));
  }
  if (x.resNuit && currentStep().type === 'nuit') p.res = x.resNuit;
  const pr = g.prompts[0], c = a.choix;
  if (pr && pr.n === x.n && !pr.recu) p.choix = { id: pr.id, k: pr.type, fin: heure(pr.fin) };
  else delete p.choix;
  if (c && c.n === x.n && c.r === undefined) p.choix = { id: c.id, k: c.k, fin: heure(c.fin) };
  if (!aliveOk(x)) can.m = 1; else if (a.vague === 2 && a.act[x.n] && act.k === 'loups') can.l = 1; else if (act && !act.fait && (act.k === 'soeurs' || act.k === 'freres')) can[act.k[0]] = 1;
  if (aliveOk(x) && x.lover && currentStep().type === 'nuit' && living(g).some(y => y.lover && y.n !== x.n)) can.a = 1; // les amoureux se parlent la nuit
  privMorts(g, x, p);
  if (Object.keys(can).length) p.can = can;
  return p;
}
// Ce que tout le village voit en plus : les chronos et ce qu'on attend. Jamais quel rôle joue la nuit.
function pubAuto(g, s, pub) {
  const a = g.auto, h = Net.decalage(), v = g.ballots[s.key], r = g.votes[s.key]; if (libre(g)) pub.libre = 1;
  const reste = t => (a.pause ? { reste: Math.max(0, t - a.pause) } : { fin: t + h });
  if (a.pause) pub.pause = 1;
  if (s.type === 'debat') { delete pub.chrono; if (a.fin) pub.chrono = reste(a.fin); pub.prets = a.prets.slice(); pub.quota = quota(g); }
  if (s.type === 'dusk' && libre(g)) { pub.prets = a.prets.slice(); pub.quota = quota(g); }
  if (!a.pause && a.fin && (s.type === 'dist' || (v && v.stage === 'ouvert' && !pub.eclair))) pub.fin = a.fin + h;
  if (a.choix && a.choix.r === undefined) pub.attend = { k: a.choix.k, n: a.choix.n };
  if (pub.ev && evToday(g).data.perdue) pub.ev.perdue = 1;
  pubMorts(g, s, pub);
  if (r) pub.verdict = r.pacte ? `${nm(g, r.pacte)} pactise avec le Diable et survit.` : r.none && !r.gracie ? 'Personne n’est éliminé.' : '';
}
// Qui peut lire (0) ou écrire (1) dans chaque discussion : v village, l loups, m morts, s sœurs, f frères, a amoureux
function canauxVoulus() {
  const g = S.game, L = {}, en = !!(g && !g.ended);
  for (const id of Object.keys(OL.joueurs)) {
    const x = en ? g.seats.find(y => y.id === id) : null;
    L['canaux/v/' + id] = !en || (x && aliveOk(x)) ? 1 : 0;
    if (x) Object.keys(privAuto(g, x, {}).can || {}).forEach(k => { L[`canaux/${k}/${id}`] = 1; });
  }
  Object.keys(CANAUX).forEach(k => { L['ouvert/' + k] = k !== 'v' || !en || currentStep().type !== 'nuit'; });
  return L;
}

/* ───────── Robots : ils jouent au hasard, pour compléter une table ou essayer seul ───────── */
const NOMS_ROBOTS = ['Alcide', 'Berthe', 'Cyprien', 'Dorine', 'Edgar', 'Fanette', 'Gaspard', 'Hortense', 'Isidore', 'Juliette', 'Lazare', 'Margot', 'Octave', 'Perrine', 'Quentin', 'Rosalie', 'Sylvain', 'Tatiana', 'Ulysse', 'Violette', 'Wilfrid', 'Yvonne', 'Zacharie'];
const horsLigne = x => !x.local && aliveOk(x) && !connecte(x.id);
A.remplacer = d => { const x = seat(S.game, +d.n); x.remplace = !x.remplace; toast(x.remplace ? `Un robot joue pour ${x.name} jusqu’à son retour.` : `Plus de robot pour ${x.name}.`); changed(); };
function robots(g, s, now) {
  const a = g.auto, R = g.seats.filter(x => x.robot || (x.remplace && horsLigne(x))); if (!R.length) return;
  let ok = false;
  const du = (x, k, min, max) => { const c = k + x.n; if (!a.rob[c]) a.rob[c] = now + min + auHasard(max - min); return now >= a.rob[c]; };
  for (const x of R) {
    if (s.type === 'dist' && !g.vus[x.n] && du(x, 'd', 1500, 6000)) { g.vus[x.n] = 1; ok = true; }
    const act = a.act[x.n];
    if (act && !act.fait && du(x, 'a', 2500, 9000)) {
      if (act.k === 'loups') { // il suit la meute, sinon il choisit au hasard
        const autres = Object.entries(a.act).filter(e => +e[0] !== x.n && e[1].v).sort((p, q) => (seat(g, +p[0]).robot ? 1 : 0) - (seat(g, +q[0]).robot ? 1 : 0) || q[1].v[1] - p[1].v[1])[0];
        ok = agir(g, x, act, [autres ? autres[1].v[0] : act.v ? act.v[0] : parmi(vifs(g, y => !isWolf(y))), 1]) || ok;
      } else ok = agir(g, x, act, ACTES[act.k].robot(g, x)) || ok;
    }
    if ((s.type === 'debat' || (s.type === 'dusk' && libre(g))) && aliveOk(x) && !a.prets.includes(x.n) && du(x, 'p', 4000, 14000)) { a.prets.push(x.n); ok = true; }
    const v = g.ballots[s.key];
    if (v && v.stage === 'ouvert' && v.voters.includes(x.n) && v.b[x.n] === undefined && du(x, 'v' + v.tour, 2500, 11000)) {
      const L = v.cands.filter(n => v.kind === 'cap' || (n !== x.n && !(isWolf(x) && isWolf(seat(g, n)))));
      ok = voterPour(g, v, x.n, parmi(L) || parmi(v.cands.filter(n => n !== x.n)) || 0) || ok; // il n'épargne les loups que s'il a le choix
    }
    if (a.refaire && v && v.voters.includes(x.n) && !a.refaire.oui.includes(x.n) && !a.rob['r' + a.refaire.id + x.n]) { a.rob['r' + a.refaire.id + x.n] = now; if (!auHasard(3)) { a.refaire.oui.push(x.n); ok = true; } }
    const p = g.prompts[0];
    if (p && p.n === x.n && !p.recu && du(x, 'c' + p.id, 2500, 6000)) { if (p.type !== 'bouc') p.sel = parmi(vifs(g, pasMoi(x))); p.recu = true; ok = true; }
    const c = a.choix; if (c && c.n === x.n && c.r === undefined && du(x, 'e' + c.id, 2500, 6000)) { c.r = c.k === 'pacte' ? auHasard(2) : parmi(vifs(g)); ok = true; }
  }
  if (ok) changed();
}

/* ───────── Commandes de l'hôte ───────── */
A.autoPause = () => {
  const g = S.game, a = g.auto, now = Date.now(); S.ui.dialog = null;
  const T = o => ['fin', 'tourne', 'verdict', 'rep', 'calme', 'secours'].filter(k => o[k]);
  if (!a.pause) { a.pause = now; toast('Partie en pause.'); } else { // on décale tous les chronos de la durée de la pause
    const d = now - a.pause; a.pause = 0; T(a).forEach(k => { a[k] += d; }); g.prompts.forEach(p => { if (p.fin) p.fin += d; if (p.t0) p.t0 += d; }); if (a.choix) { if (a.choix.fin) a.choix.fin += d; if (a.choix.t0) a.choix.t0 += d; } if (a.refaire && a.refaire.fin) a.refaire.fin += d; Object.values(g.ballots).forEach(v => { v.t0 += d; }); a.t0 += d; a.rob = {};
    const ec = evToday(g) && evToday(g).data.eclair; if (ec) ec.t += d;
  }
  changed();
};
// L'hôte fait avancer : on n'attend plus personne. d.sur : l'étape affichée quand il a appuyé.
A.autoPasser = d => {
  const g = S.game, a = g && g.auto, now = Date.now(); if (!a || g.ended) return;
  if (d && d.sur && d.sur !== etapeHote().id) return toast('L’étape vient de changer.');
  S.ui.dialog = null; if (a.pause) A.autoPause();
  const s = currentStep(), v = g.ballots[s.key], ec = evToday(g) && evToday(g).data.eclair;
  if (g.prompts[0]) g.prompts[0].fin = now; else if (a.choix) a.choix.fin = now; else if (a.refaire) a.refaire.fin = now;
  else if (v && v.stage === 'attente' && ec) ec.t = now - ECLAIR_MS;
  else if (v && v.stage === 'clos' && !g.votes[s.key]) a.verdict = now;
  else { a.fin = now; a.calme = 0; }
  changed();
};
A.autoPlus = () => { const g = S.game, a = g.auto, o = g.prompts[0] || a.choix || a; if (o.fin) { o.fin += 60000; toast('Une minute de plus.'); changed(); } };
// Ce que l'hôte peut faire maintenant. La nuit, rien n'indique quel rôle on attend : il joue aussi.
function etapeHote() {
  const g = S.game, a = g.auto, s = currentStep(), v = g.ballots[s.key], p = g.prompts[0], c = a.choix, nb = x => x.length;
  const E = (id, bouton, etat) => ({ id: s.key + ':' + id, bouton, etat });
  if (p || c) return E('choix' + (p || c).id, 'Ne plus attendre', attenteTexte(OL.pub) || 'Quelqu’un doit faire un choix.');
  switch (s.type) {
    case 'dist': return E('', 'Commencer la nuit', `${g.seats.length - nb(pasVus(g))} sur ${g.seats.length} ont vu leur carte.`);
    case 'nuit': return E(a.vague, 'Avancer la nuit', 'La nuit avance toute seule. Appuie seulement si elle semble bloquée.');
    case 'debat': return E('', 'Ouvrir le vote', a.prets.length ? `${plural(nb(a.prets), 'joueur est prêt', 'joueurs sont prêts')} à voter.` : 'Personne n’est encore prêt à voter.');
    case 'capitaine': case 'vote': return v && v.stage === 'ouvert' ? E('ouvert' + v.tour, 'Fermer le vote', `${nb(Object.keys(v.b))} sur ${nb(v.voters)} ont voté.`) : v && v.stage === 'attente' ? E('attente', 'Voter tout de suite', 'Le vote éclair se prépare.') : E('clos', 'Continuer', 'Le résultat est affiché.');
    case 'dusk': return E('', 'Faire tomber la nuit', 'Le jour est fini.');
    default: return E('', 'Continuer', s.title);
  }
}
A.autoRetirer = () => openDialog({ title: 'Qui s’en va ?', text: 'Il quitte le village sans effet : ni tir, ni chagrin d’amour.', html: `<div class="chips">${living(S.game).filter(x => x.id !== OL.uid).map(x => `<button class="chip" data-a="autoRetirerOk" data-n="${x.n}">${esc(x.name)}</button>`).join('')}</div>`, buttons: [{ label: 'Annuler', a: 'closeDialog' }] });
A.autoRetirerOk = d => { const g = S.game; S.ui.dialog = null; S.ui.pick = { mode: 'quit' }; delete g.auto.act[+d.n]; g.auto.prets = g.auto.prets.filter(n => n !== +d.n); parler(`${nm(g, +d.n)} quitte le village.`); specialPick(+d.n); changed(); };
