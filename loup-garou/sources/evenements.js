/* ═════════ Événements aléatoires : tirage et mécaniques (les textes sont dans evenements-textes.js) ═════════ */
const EVCARD_MS = 900, COIN_MS = 1700, ECLAIR_MS = 33000, ECLAIR_FIN = 45000;
function evOn(g) { return !!(g && g.ev && g.ev.on); }
function evToday(g) { const c = g && g.ev && g.ev.cur; return c && c.day === g.night ? c : null; }
function evFamName(id) { const f = EVENT_FAMILIES.find(x => x.id === id); return f ? f.name : ''; }
function evPool(g) { // les événements impossibles aujourd'hui sont écartés
  return EVENTS.filter(e => !g.ev.off[e.id] && !(g.auto && e.present) && (e.mech === 'somna' ? !g.ev.somna && roleAlive(g, 'voyante') : e.mech === 'potion' ? living(g).length >= 2 : e.mech === 'fete' ? living(g).length >= 3 : true));
}
function evImmune(g, n) { const c = evToday(g); return n != null && !!(c && c.data.immune === n); }
function evSomnaActive(g) { return !!(evOn(g) && g.ev.somna && g.night >= g.ev.somnaFrom); }

let evRT = null, evRTdue = 0;
function scheduleRender(ms) { // redessine à la fin d'une animation
  const due = Date.now() + Math.max(30, ms); if (evRT && evRTdue <= due) return;
  clearTimeout(evRT); evRTdue = due; evRT = setTimeout(() => { evRT = null; dernierHtml = null; render(); }, Math.max(30, ms));
}

/* ───────── Morceaux d'affichage, les mêmes pour le narrateur et les joueurs ───────── */
function evCardHtml(id, start, cls) {
  const e = EVENT[id], el = Date.now() - start, anim = el < EVCARD_MS;
  if (anim) scheduleRender(EVCARD_MS - el + 30);
  return `<div class="evcard ${cls || ''} ${anim ? 'anim' : ''}" ${anim ? `style="animation-delay:-${Math.max(0, el)}ms"` : ''}><div class="evcard-fam">${esc(evFamName(e.family))}</div><div class="evcard-ic">${icon(e.icon)}</div><div class="evcard-title">${esc(e.title)}</div><div class="evcard-rule">${esc(e.rule)}</div></div>`;
}
function coinDone(start) { return Date.now() - start >= COIN_MS; }
function coinHtml(res, faces, start) {
  const el = Date.now() - start, done = el >= COIN_MS;
  if (!done) scheduleRender(COIN_MS - el + 30);
  return `<div class="coin-wrap"><div class="coin ${done ? 'done' : 'spin'} r${res}" ${done ? '' : `style="animation-delay:-${Math.max(0, el)}ms"`}><div class="coin-f a"><span>${esc(faces[0])}</span></div><div class="coin-f b"><span>${esc(faces[1])}</span></div></div>
    <div class="coin-res ${done ? 'show r' + res : ''}" role="status">${done ? esc(faces[res]) + ' !' : 'La pièce tourne…'}</div></div>`;
}
function eclairLabel(el) { return el < 30000 ? fmtTime(30000 - el) : el < ECLAIR_MS ? String(3 - Math.floor((el - 30000) / 1000)) : el < ECLAIR_FIN ? 'Votez ! ' + Math.ceil((ECLAIR_FIN - el) / 1000) : 'Terminé'; }
function eclairCls(el) { return el < 30000 ? (el > 20000 ? 'low' : '') : el < ECLAIR_MS ? 'count' : 'go'; }

function viewEvBar(g, s) {
  if (!evOn(g)) return '';
  const items = [], c = evToday(g), jour = s.sec === 'jour';
  if (c && jour && s.type !== 'event') items.push(`${icon(EVENT[c.id].icon)}Aujourd’hui : <b>${esc(EVENT[c.id].title)}</b>`);
  if (g.ev.somna) items.push(`${icon('sleepy')}Somnambulisme`);
  for (const p of g.ev.pacts) items.push(`${icon('devil-mask')}Pacte : <b>${esc(nm(g, p.n))}</b>`);
  if (c && jour && c.data.immune != null) items.push(`${icon('standing-potion')}${esc(nm(g, c.data.immune))} est protégé aujourd’hui`);
  return items.length ? `<div class="evbar" role="status">${items.map(x => `<span class="evtag">${x}</span>`).join('')}</div>` : '';
}

/* ───────── Étape « Événement » ───────── */
function evTasks(g, s) {
  const c = evToday(g), T = [];
  if (!c) {
    const n = evPool(g).length;
    return [tRaw('ev', `<div class="ev-draw"><button class="btn primary big" data-a="evDraw" ${n ? '' : 'disabled'}>${icon('card-random')}Tirer un événement</button><div class="muted" style="font-size:15px">${n ? `${plural(n, 'événement possible', 'événements possibles')}.` : 'Aucun événement possible aujourd’hui.'}</div></div>`)];
  }
  const e = EVENT[c.id], P = c.data; let extra = '';
  const rappel = { zoo: 'Chacun voit son animal sur son téléphone.', piece: 'La pièce se lance à l’étape Vote, une fois le condamné connu.', pacte: 'À l’étape Vote, une fois désigné, le condamné peut accepter le pacte.', eclair: 'Le compte à rebours se lance à l’étape Vote.', fete: 'Deux votes aujourd’hui : Vote 1/2 et Vote 2/2.', somna: 'À partir de la nuit prochaine, la carte vue par la Voyante sera annoncée chaque matin.' }[e.mech];
  if (rappel) extra += reminders([rappel]);
  if (P.zoo && S.phone) extra += `<div class="chips">${living(g).map(x => `<span class="chip mini">${esc(x.name)} <span class="n">${esc(P.zoo[x.n] || '')}</span></span>`).join('')}</div>`;
  if (e.mech === 'potion') extra += potionHtml(g, c);
  T.push(tRaw('ev', `${evCardHtml(c.id, c.t, P.finder != null ? 'ipad mini' : 'ipad')}${extra}${!c.locked ? `<div class="row centre"><button class="btn small ghost" data-a="evRemove">${icon('cross-mark')}Retirer l’événement</button></div>` : ''}`));
  if (e.mech === 'potion' && P.giving && !P.coin) T.push(tPick('ev-potion-to', 'Touche celui qui reçoit la potion', ...un(P, 'drinker'), { need: 1, ok: x => aliveOk(x) && x.n !== P.finder }));
  return T;
}
function potionHtml(g, c) {
  const P = c.data;
  if (P.finder == null) return `<div class="row centre"><button class="btn primary" data-a="evPotionFind">${icon('standing-potion')}Qui trouve la potion ?</button></div>`;
  let h = `<div class="info">${B(nm(g, P.finder))} trouve la potion.</div>`;
  if (!P.coin) {
    h += `<div class="row centre"><button class="btn small ${P.drinker === P.finder && !P.giving ? 'on' : ''}" data-a="evPotionSelf">Il la boit</button><button class="btn small ${P.giving ? 'on' : ''}" data-a="evPotionGive">Il la donne</button></div>`;
    return h + `<div class="row centre"><button class="btn primary" data-a="evPotionCoin" ${P.drinker == null ? 'disabled' : ''}>${icon('coinflip')}Potion bue : lancer la pièce</button></div>`;
  }
  h += `<div class="muted" style="font-size:15px">Bue par ${esc(nm(g, P.drinker))}.</div>` + coinHtml(P.coin.res, COIN_FACES.potion, P.coin.t);
  if (coinDone(P.coin.t)) h += P.coin.res === 0 ? `<div class="info"><b>Vie :</b> ${esc(nm(g, P.drinker))} ne peut pas être éliminé au vote aujourd’hui.</div>` : `<div class="info"><b>Mort :</b> ${esc(nm(g, P.drinker))} meurt sur-le-champ.</div>${viewReveal(g, currentStep())}`;
  return h;
}
A.evDraw = () => {
  const g = S.game; if (!evOn(g) || evToday(g)) return;
  const pool = evPool(g); if (!pool.length) return toast('Aucun événement possible aujourd’hui.');
  const so = S.soiree; so.evDrawn = so.evDrawn || [];
  let cand = pool;
  if (g.ev.noRepeat) { cand = pool.filter(e => !so.evDrawn.includes(e.id)); if (!cand.length) { so.evDrawn = so.evDrawn.filter(id => !pool.some(e => e.id === id)); cand = pool; } }
  const e = cand[auHasard(cand.length)], cur = { id: e.id, day: g.night, t: Date.now(), data: {} };
  so.evDrawn.push(e.id);
  if (e.mech === 'zoo') { const an = shuffled(ZOO_ANIMALS); cur.data.zoo = {}; living(g).forEach((x, i) => { cur.data.zoo[x.n] = an[i % an.length]; }); }
  if (e.mech === 'somna') { g.ev.somna = true; g.ev.somnaFrom = g.night + 1; }
  g.ev.cur = cur; Audio2.cue('evenement'); changed();
};
A.evRemove = () => {
  const g = S.game, c = evToday(g), so = S.soiree; if (!c || c.locked) return;
  const i = (so.evDrawn || []).lastIndexOf(c.id); if (i >= 0) so.evDrawn.splice(i, 1);
  if (c.id === 'somnambule') { g.ev.somna = false; g.ev.somnaFrom = 0; }
  g.ev.cur = null; toast('Événement retiré. Tu peux en tirer un autre.'); changed();
};
const potion = () => { const c = evToday(S.game); return c && c.id === 'potion' ? c : null; };
A.evPotionFind = () => { const c = potion(); if (!c) return; const L = living(S.game); c.data.finder = L[auHasard(L.length)].n; changed(); };
A.evPotionSelf = () => { const P = potion().data; P.drinker = P.finder; P.giving = false; S.ui.activeTask = null; changed(); };
A.evPotionGive = () => { const P = potion().data; P.giving = true; if (P.drinker === P.finder) P.drinker = null; changed(); };
A.evPotionCoin = () => {
  const g = S.game, c = potion(); if (!c || c.data.coin || c.data.drinker == null) return;
  const P = c.data; P.coin = { res: auHasard(2), t: Date.now() }; c.locked = true; Audio2.cue('piece');
  if (P.coin.res === 0) P.immune = P.drinker;
  else { const out = killSeat(g, P.drinker, 'potion'); g.chainNotes = g.chainNotes.concat(out.notes); apresMorts(g, out); checkWin(); }
  changed();
};

/* ───────── Étape Vote : pièce, pacte, vote éclair ───────── */
function evVoteHtml(g, s) {
  const c = evToday(g); if (!c || s.day0) return '';
  const e = EVENT[c.id], done = g.votes[s.key], sel = g.voteSel[s.key], v = g.ballots[s.key], clos = v && v.stage === 'clos'; let h = '';
  if (c.data.immune != null) h += `<div class="info">${icon('standing-potion')} ${B(nm(g, c.data.immune))} a bu la potion de vie : il ne peut pas être éliminé aujourd’hui.</div>`;
  if (e.mech === 'piece') {
    const coin = c.data.coins && c.data.coins[s.key];
    if (coin || (clos && !done)) h += `<div class="task"><div class="tt">${icon('coinflip')}Pile ou face</div>${coin ? coinHtml(coin.res, COIN_FACES.vote, coin.t) : `<div class="row"><button class="btn primary" data-a="evCoinVote" data-k="${s.key}" ${sel == null ? 'disabled' : ''}>${icon('coinflip')}Lancer la pièce${sel != null ? ' pour ' + esc(nm(g, sel)) : ''}</button></div>`}</div>`;
  }
  if (e.mech === 'pacte') {
    const pk = c.data.pacts && c.data.pacts[s.key];
    if (pk) h += `<div class="info">${icon('devil-mask')} Rappel en fin de partie pour ${esc(nm(g, pk.n))}.</div>`;
    else if (clos && !done && sel != null) h += `<div class="task"><div class="tt">${icon('devil-mask')}Pacte avec le Diable</div><div class="muted" style="font-size:15px">Propose-le à ${esc(nm(g, sel))}. S’il refuse, valide le vote.</div><div class="row"><button class="btn small" data-a="evPacte" data-k="${s.key}">${icon('devil-mask')}Pacte accepté</button></div></div>`;
  }
  if (e.mech === 'eclair' && v && !clos) {
    const ec = c.data.eclair && c.data.eclair.key === s.key ? c.data.eclair : null, el = ec ? Date.now() - ec.t : 0;
    h += `<div class="task"><div class="tt">${icon('lightning-trio')}Vote éclair</div>${ec ? `<div class="ev-eclair ${eclairCls(el)}" id="evEclair">${eclairLabel(el)}</div>` : `<div class="row"><button class="btn primary" data-a="evEclair" data-k="${s.key}">${icon('hourglass')}Lancer le vote éclair</button></div><div class="muted" style="font-size:15px">30 secondes pour réfléchir, puis 12 secondes pour voter.</div>`}</div>`;
  }
  return h;
}
function evNeedsCoin(g, s) { const c = evToday(g); return !!(c && c.id === 'piece' && !s.day0 && g.voteSel[s.key] != null && !g.votes[s.key] && !(c.data.coins && c.data.coins[s.key])); }
A.evCoinVote = d => {
  const g = S.game, c = evToday(g), n = g.voteSel[d.k]; if (!c || n == null) return;
  c.data.coins = c.data.coins || {}; if (c.data.coins[d.k]) return;
  const res = auHasard(2); c.data.coins[d.k] = { res, t: Date.now() }; c.locked = true; Audio2.cue('piece');
  if (res === 0) { noter(g, `Le village élimine ${nm(g, n)}, mais la pièce le gracie.`); g.votes[d.k] = { none: true, gracie: n }; changed(); } else confirmVote(stepsNow().find(x => x.key === d.k));
};
A.evPacte = d => {
  const g = S.game, c = evToday(g), n = g.voteSel[d.k]; if (!c || n == null) return;
  noter(g, `Le village élimine ${avecRole(g, n)}, qui pactise avec le Diable et survit.`);
  const p = { n, day: g.night }; g.votes[d.k] = { none: true, pacte: n }; g.ev.pacts.push(p);
  c.data.pacts = Object.assign({}, c.data.pacts, { [d.k]: p }); c.locked = true;
  if (!g.auto) annoncer(`${nm(g, n)} a pactisé avec le Diable : il survit.`); changed();
};
A.evEclair = d => { const c = evToday(S.game); if (!c) return; c.data.eclair = { key: d.k, t: Date.now() }; c.locked = true; changed(); };
function evEclairActive(g) { const c = evToday(g), ec = c && c.data.eclair, v = ec && g.ballots[ec.key]; return !!(v && v.stage !== 'clos'); }
function evEclairTick(g) {
  const ec = evToday(g).data.eclair, v = g.ballots[ec.key], el = Date.now() - ec.t, node = document.getElementById('evEclair');
  if (node) { node.textContent = eclairLabel(el); node.className = 'ev-eclair ' + eclairCls(el); }
  if (v.stage === 'attente' && el >= ECLAIR_MS) { v.stage = 'ouvert'; Audio2.cue('pointez'); changed(); }
  else if (v.stage === 'ouvert' && el >= ECLAIR_FIN) { fermerVote(v); changed(); }
}

function somnaBody(g) {
  const r = evSeen(g); if (r == null) return '<div class="muted">La Voyante n’a rien vu cette nuit.</div>';
  return `<div class="ev-somna">${gameCard(r, { name: roleFull(r), size: 'md' })}<div class="todo">${icon('candle-flame')}<span>Annonce : « Cette nuit, la Voyante a vu la carte ${esc(roleFull(r))}. » Ne dis pas à qui elle appartient.</span></div></div>`;
}
// Ce que les téléphones reçoivent
function evPublic(g, s, pub) {
  if (!evOn(g)) return;
  const c = evToday(g), h = Net.decalage();
  if (s.type === 'somna') { pub.somna = evSeen(g) || null; return; }
  if (s.sec !== 'jour' || !c) return;
  const P = c.data; pub.ev = { id: c.id, t: c.t + h, carte: s.type === 'event' ? 1 : 0 };
  if (P.zoo) pub.ev.zoo = P.zoo;
  if (P.immune != null && (!P.coin || coinDone(P.coin.t))) pub.ev.immune = P.immune;
  if (c.id === 'potion' && s.type === 'event' && P.finder != null) pub.ev.potion = { f: P.finder, b: P.coin || !P.giving ? P.drinker : null, coin: P.coin ? { res: P.coin.res, t: P.coin.t + h } : null };
  if (s.type === 'vote') {
    const cn = P.coins && P.coins[s.key]; if (cn) pub.coin = { res: cn.res, t: cn.t + h, n: g.voteSel[s.key] };
    if (P.eclair && P.eclair.key === s.key) pub.eclair = P.eclair.t + h;
  }
}

/* ───────── Choix des événements ───────── */
function viewEventsSetup(st, comp) {
  const E = st.events, on = !!E.on, off = E.off || {}, ici = EVENTS.filter(e => !(solo() && e.present)), n = ici.filter(e => !off[e.id]).length; // sans narrateur : seulement ceux qui marchent à distance
  const fams = EVENT_FAMILIES.map(f => `<div class="ev-fam"><span class="field-label">${esc(f.name)}</span><div class="chips">${ici.filter(e => e.family === f.id).map(e => `<button class="chip ${off[e.id] ? '' : 'sel'}" data-a="evPick" data-e="${e.id}" aria-pressed="${!off[e.id]}" title="${esc(e.rule)}">${icon(off[e.id] ? 'cross-mark' : 'check-mark')}${esc(e.title)}</button>`).join('')}</div></div>`).join('');
  const notes = []; if (on && !off.somnambule && !comp.voyante) notes.push('Somnambulisme ne sera jamais tiré : il n’y a pas de Voyante.'); if (on && !n) notes.push('Aucun événement coché : il n’y aura rien à tirer.');
  return `<div class="group-title">Événements aléatoires <span class="n">${on ? `${n} / ${ici.length}` : ''}</span></div><div class="panel ev-setup">
    <div class="toggle-row" style="border-top:0"><div><b>Événements aléatoires</b><div class="muted" style="font-size:15px">${solo() ? 'À partir du 2e jour, l’appli en tire un environ un jour sur deux.' : 'À partir du 2e jour, tu peux en tirer un au hasard chaque matin.'}</div></div><button class="switch ${on ? 'on' : ''}" data-a="evToggle" aria-pressed="${on}" aria-label="Événements aléatoires"></button></div>
    ${on ? `${fams}${notes.map(x => `<div class="alert warn">${esc(x)}</div>`).join('')}<div class="toggle-row"><div><b>Pas de répétition</b><div class="muted" style="font-size:15px">Aucun événement ne revient tant que tous n’ont pas été tirés, sur toute la soirée.</div></div><button class="switch ${E.noRepeat !== false ? 'on' : ''}" data-a="evNoRepeat" aria-pressed="${E.noRepeat !== false}" aria-label="Pas de répétition"></button></div>` : ''}</div>`;
}
A.evToggle = () => { S.setup.events.on = !S.setup.events.on; apresReglage(); };
A.evPick = d => { const o = S.setup.events.off; if (o[d.e]) delete o[d.e]; else o[d.e] = true; apresReglage(); };
A.evNoRepeat = () => { const E = S.setup.events; E.noRepeat = E.noRepeat === false; apresReglage(); };

/* ───────── Fin de partie : rappel des pactes ───────── */
function evPactes(g) {
  if (!g.ended || !g.ev.pacts.length) return [];
  const w = g.ended.winner;
  return g.ev.pacts.map(p => {
    const x = seat(g, p.n), wolf = isWolf(x), solo = ROLE[x.role].camp === 'solo' && x.role !== 'ange';
    const perdu = w === 'village' ? wolf || solo : w === 'loups' ? !wolf || x.role === 'lgb' : ['flute', 'lgb', 'assassin', 'ange', 'sectaire'].includes(w) ? x.role !== w : w === 'amoureux' ? !x.lover : null;
    return `${x.name} (${roleName(x.role)}) : ${perdu === true ? 'camp perdant, il est exclu de la partie suivante.' : perdu === false ? 'camp gagnant, pas d’exclusion.' : 's’il a perdu, il est exclu de la partie suivante.'}`;
  });
}
