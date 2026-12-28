/* ═════════ Ce que gagnent les morts (parties sans narrateur) ═════════
   Une manche va d'une tombée de la nuit à la suivante. Les morts jouent pour leur camp, trois essais chacun,
   le meilleur compte. À la nuit, le camp qui a la meilleure moyenne gagne une petite récompense, s'il a passé
   la barre. La barre monte après chaque récompense. */
const MINI_MODES = [
  { id: 'gains', nom: 'Avec récompenses', d: 'Les morts peuvent aider leur camp' },
  { id: 'simple', nom: 'Pour patienter', d: 'Aucun effet sur la partie' },
  { id: 'non', nom: 'Désactivés', d: 'Pas de mini-jeux' },
];
const BARRE = 64, BARRE_PAS = 6, BARRE_MAX = 90, ESSAIS = 3;
const campMort = (g, x) => { const M = g.auto.morts; return ROLE[x.role].camp === 'solo' ? (M && M.choix[x.n]) || 'village' : isWolf(x) ? 'loups' : 'village'; };
const nouvelleManche = (g, m) => { const A0 = g.auto.morts || { b: BARRE, choix: {}, dernier: null }; g.auto.morts = Object.assign(A0, { m, s: {} }); };
const bonusActif = (g, id) => { const b = g && g.auto && g.auto.bonus; return b && b.id === id ? b : null; };

/* ok : la récompense a-t-elle un sens maintenant ? pose : la prépare. d : ce que lisent les morts qui l'ont gagnée */
const enVoyante = g => callActive(g, CALL.voyante, g.night);
const RECOMPENSES = {
  protecteur: { camp: 'village', nom: 'Protecteur d’un soir', d: 'Un villageois au hasard protège quelqu’un cette nuit.',
    ok: g => oisifs(g).length > 0, pose: (g, b) => { b.n = parmi(oisifs(g)); } },
  indice: { camp: 'village', nom: 'Indice des morts', d: 'Au matin, le village lira quatre prénoms, dont au moins un loup.', ok: g => living(g).length >= 6, pose() {} },
  voix: { camp: 'village', nom: 'Voix des morts', d: 'Demain, les morts auront une voix ensemble au vote.', ok: () => true, pose() {} },
  chance: { camp: 'village', nom: 'Deuxième chance', d: 'Demain, le village pourra refaire son vote une fois.', ok: () => true, pose() {} },
  brouillard: { camp: 'loups', nom: 'Brouillard', d: 'La Voyante ne verra rien cette nuit.', ok: enVoyante, pose() {} },
  piste: { camp: 'loups', nom: 'Fausse piste', d: 'Cette nuit, la Voyante prendra un loup pour un villageois.', ok: enVoyante, pose() {} },
  sommeil: { camp: 'loups', nom: 'Sommeil', d: 'Un rôle spécial du village perd son pouvoir cette nuit.', ok: g => endormables(g).length > 0, pose: (g, b) => { b.n = parmi(endormables(g)); } },
  noire: { camp: 'loups', nom: 'Nuit noire', d: 'Les rôles des morts de cette nuit resteront cachés.', ok: g => g.mode === 'clair', pose() {} },
};
const actifsCetteNuit = g => VAGUES.flatMap((_, v) => acteurs(g, v));
function oisifs(g) { const L = actifsCetteNuit(g).map(x => x.n); return living(g).filter(x => !isWolf(x) && ROLE[x.role].camp !== 'solo' && !L.includes(x.n)).map(x => x.n); }
function endormables(g) { const non = ['voleur', 'cupidon', 'enfant', 'chienloup', 'soeurs', 'freres', 'flute', 'assassin']; return actifsCetteNuit(g).filter(x => !non.includes(x.k) && !isWolf(seat(g, x.n))).map(x => x.n); }

function finManche(g) { // appelé à la tombée de la nuit
  const a = g.auto, M = a.morts; a.bonus = null; a.refaire = null;
  if (a.mini === 'non') return;
  if (M && a.mini === 'gains' && g.night >= 2) {
    const L = { village: [], loups: [] }; for (const [n, s] of Object.entries(M.s)) L[campMort(g, seat(g, +n))].push(s.s);
    M.der = {}; const moy = c => (L[c].length ? L[c].reduce((x, y) => x + y, 0) / L[c].length : -1);
    for (const c of ['village', 'loups']) if (L[c].length) M.der[c] = { s: Math.round(moy(c)), b: M.b };
    const c = parmi(['village', 'loups'].filter(x => moy(x) >= M.b && moy(x) === Math.max(moy('village'), moy('loups'))));
    if (c && living(g).length > 4) {
      const id = parmi(Object.keys(RECOMPENSES).filter(r => RECOMPENSES[r].camp === c && r !== M.dernier && RECOMPENSES[r].ok(g)));
      if (id) { const b = { id, camp: c, nuit: g.night }; RECOMPENSES[id].pose(g, b); a.bonus = b; M.dernier = id; M.der[c].gain = id; M.b = Math.min(BARRE_MAX, M.b + BARRE_PAS); }
    }
  }
  nouvelleManche(g, g.night);
}
function recevoirMini(g, x, m) { // un score ne vaut que pour la manche en cours, trois fois au plus
  const M = g.auto.morts; if (!m || !M || g.auto.mini === 'non' || aliveOk(x) || x.out) return false; let ok = false;
  if (ROLE[x.role].camp === 'solo' && (m.c === 'village' || m.c === 'loups') && M.choix[x.n] !== m.c) { M.choix[x.n] = m.c; ok = true; }
  if (m.m !== M.m || !Number.isInteger(m.s) || m.s < 0 || m.s > 100 || !Number.isInteger(m.e) || m.e < 1 || m.e > ESSAIS) return ok;
  const d = M.s[x.n]; if (d && (m.e <= d.e || m.s <= d.s)) return ok;
  M.s[x.n] = { s: m.s, e: m.e }; return true;
}

/* ───────── Au matin ───────── */
function aubeBonus(g) {
  const b = g.auto.bonus; if (!b) return '';
  if (b.id === 'indice') { const V = living(g), w = parmi(V.filter(isWolf)); if (w) b.L = shuffled([w.n, ...shuffled(V.filter(x => x.n !== w.n)).slice(0, 3).map(x => x.n)]); }
  // En clair-obscur et en obscur, dire quel camp a gagné trahirait le rôle d'un mort
  b.dit = g.mode !== 'clair' ? 'Les morts ont agi cette nuit.' : b.camp === 'loups' ? 'Les morts ont aidé les loups cette nuit.' : `Les morts ont aidé le village : ${RECOMPENSES[b.id].nom}.`;
  return b.dit + (b.L ? ` Ils murmurent : il y a au moins un loup parmi ${noms(g, b.L)}.` : '');
}
/* ───────── Ce que voient les téléphones ───────── */
function pubMorts(g, s, pub) {
  const a = g.auto, b = a.bonus, h = Net.decalage(); if (!b || !g.dawnDone || s.sec === 'nuit') return;
  if (s.type === 'dawn' && b.dit) pub.morts = b.dit; if (b.L) pub.indice = b.L;
  if (a.refaire) pub.refaire = { id: a.refaire.id, fin: a.refaire.fin == null ? null : a.refaire.fin + h, n: a.refaire.oui.length, sur: a.refaire.sur };
}
function privMorts(g, x, p) {
  const a = g.auto, M = a.morts, b = a.bonus, nuit = currentStep().type === 'nuit';
  if (nuit && b && b.id === 'sommeil' && b.n === x.n) p.dort = 1;
  if (nuit && b && b.camp === 'loups' && aliveOk(x) && isWolf(x)) p.aide = b.id;
  if (a.mini === 'non' || aliveOk(x) || x.out || !M || !x.shown && cartesAttendues(g) && g.reveal.cards.some(c => c.n === x.n)) return;
  const c = campMort(g, x), d = M.der && M.der[c], s = M.s[x.n];
  p.mini = Object.assign({ m: M.m, c, b: M.b }, a.mini === 'gains' ? { g: 1 } : {}, ROLE[x.role].camp === 'solo' ? { solo: 1 } : {}, s ? { s: s.s } : {}, d ? { d } : {});
}
