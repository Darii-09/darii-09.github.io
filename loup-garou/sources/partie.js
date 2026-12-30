/* ═════════ La partie, côté narrateur ═════════ */
function stepsNow() { return S.game ? buildSteps(S.game) : []; }
function currentStep() {
  const g = S.game; if (!g) return null;
  const st = stepsNow();
  let s = st.find(x => x.key === g.stepKey);
  if (!s) { s = st[Math.min(g.stepIdx || 0, st.length - 1)]; g.stepKey = s.key; }
  return s;
}
function enterStep(key) {
  const g = S.game; if (!g) return;
  tournerRestantes(g);
  const st = stepsNow(), idx = Math.max(0, st.findIndex(x => x.key === key)), s = st[idx];
  // Une annonce reste affichée pendant son étape et la suivante
  if (g.announce && g.stepKey !== s.key) { if (g.announce.vu) g.announce = null; else g.announce.vu = 1; }
  g.stepKey = s.key; g.stepIdx = idx;
  S.ui.activeTask = null; S.ui.witchKill = false;
  if (s.type === 'nightfall') { if (g.figeN !== g.night) { figerCartes(g); g.figeN = g.night; } Audio2.cue('nuit'); }
  if (s.type === 'call') { if (s.call === 'cupidon' && !s.ghost) g.cupidonCalled = g.night; Audio2.cue(CALL_SOUND[s.call] || ('role:' + (s.role === '*loups' ? 'loup' : s.role))); }
  if (s.type === 'dawn') { Audio2.cue('aube'); if (!g.dawnDone) g.dawnRes = resolveNight(g); }
  if (s.type === 'ours') { const gr = !!bearGrowls(g); g.bear = { night: g.night, growl: gr }; if (gr) Audio2.cue('ours'); }
  if (s.type === 'vote') { Audio2.cue('vote'); if (!g.ballots[s.key]) ouvrirVote(s); }
  if (s.type === 'capitaine' && !g.ballots[s.key] && !g.seats.some(x => x.capitaine)) ouvrirVote(s);
  if (s.type === 'nuit') Audio2.cue('nuit');
  if (g.auto) entrerAuto(s);
}
function goStep(delta, force) {
  const g = S.game, st = stepsNow(), idx = st.findIndex(x => x.key === g.stepKey), cur = st[idx];
  if (delta > 0 && g.finAt && g.suggest) return endGame(g.suggest.winner); // inutile d'attendre
  if (delta < 0) { if (idx > 0) enterStep(st[idx - 1].key); return changed(); }
  const block = blockNext(cur);
  if (block) return toast(block);
  if (cur.type === 'dist' && !force) {
    const L = pasVus(g);
    if (L.length) return openDialog({ title: 'Commencer quand même ?', text: `${noms(g, L)} ${L.length > 1 ? 'n’ont' : 'n’a'} pas encore regardé sa carte.`.replace('n’ont pas encore regardé sa', 'n’ont pas encore regardé leur'), buttons: [{ label: 'Attendre', a: 'closeDialog' }, { label: 'Commencer', a: 'distOk', cls: 'primary' }] });
  }
  if (cur.type === 'dawn' && !g.dawnDone) return confirmDawn();
  if (cur.type === 'vote' && !g.votes[cur.key]) return confirmVote(cur);
  if (cur.type === 'dusk' || idx === st.length - 1) { tournerRestantes(g); nextNight(g); enterStep(stepsNow()[0].key); return changed(); }
  enterStep(st[idx + 1].key); changed();
}
const pasVus = g => g.seats.filter(x => !g.vus[x.n]).map(x => x.n);
A.distOk = () => { S.ui.dialog = null; goStep(1, true); };
function blockNext(s) {
  const g = S.game, p = g.prompts[0];
  if (p) return p.type === 'chasseur' ? 'Le Chasseur doit d’abord tirer (ou touche « Il ne tire pas »).' : p.type === 'capitaine' ? 'Le Capitaine doit d’abord désigner son successeur (ou « Pas de successeur »).' : 'Le Bouc émissaire doit d’abord choisir qui votera demain.';
  const v = g.ballots[s.key];
  if (v && v.stage !== 'clos' && !g.votes[s.key]) return v.stage === 'attente' ? 'Lance d’abord le vote éclair.' : 'Le vote n’est pas fini. Touche « Clore le vote » pour avancer sans attendre.';
  if (s.type === 'vote' && evNeedsCoin(g, s)) return 'Pile ou face : lance d’abord la pièce.';
  if (s.type === 'vote' && evImmune(g, g.voteSel[s.key])) return 'Ce joueur a bu la potion de vie : il ne peut pas être éliminé aujourd’hui.';
  return null;
}
A.next = () => goStep(1);
A.prev = () => goStep(-1);
A.goto = d => {
  const g = S.game, st = stepsNow(), i = st.findIndex(x => x.key === d.k), aube = st.findIndex(x => x.type === 'dawn');
  S.ui.sideOpen = false;
  if (!g.dawnDone && i > aube) { toast('Confirme d’abord les morts de la nuit.'); enterStep(st[aube].key); return changed(); }
  enterStep(d.k); changed();
};
A.sideToggle = () => { S.ui.sideOpen = !S.ui.sideOpen; render(); };

/* ───────── Vue ───────── */
function viewGame() {
  const g = S.game; if (!g) return viewSalon();
  const s = currentStep();
  if (!S.phone) S.ui.sideOpen = false;
  return `<div class="game">
    ${viewTopbar(g, s)}
    ${S.phone ? viewStepbar(g, s) : ''}
    ${viewSide(g, s)}
    ${S.phone && S.ui.sideOpen ? '<div class="side-backdrop" data-a="sideToggle" aria-hidden="true"></div>' : ''}
    <main class="stage">${viewBanner(g)}${viewEvBar(g, s)}${viewCamp(g, s)}${viewNavbar(g, s)}</main>
    ${S.ui.soundPanel ? viewSoundPanel() : ''}
  </div>`;
}
function phaseLabel(night, sec) {
  return sec === 'prep' ? { ic: 'card-random', t: 'Distribution' } : sec === 'nuit' ? { ic: 'moon', t: 'Nuit ' + night } : sec === 'matin' ? { ic: 'sunrise', t: 'Matin ' + night } : { ic: 'sun', t: sec === 'jour0' ? 'Jour 0' : 'Jour ' + night };
}
function viewTopbar(g, s) {
  const p = phaseLabel(g.night, s.sec), abs = g.seats.filter(x => !x.local && aliveOk(x) && !connecte(x.id)).length + S.attente.length;
  return `<header class="topbar">
    <span class="village">${esc(S.soiree.village)}</span><span class="phase-chip">${icon(p.ic)}${esc(p.t)}</span>${reseauHtml()}<span class="spacer"></span>
    <button class="iconbtn" data-a="gens" aria-label="Joueurs et téléphones${abs ? `, ${abs} à vérifier` : ''}">${icon('three-friends')}${abs ? `<i class="pastille">${abs}</i>` : ''}</button>
    <button class="iconbtn ${S.ui.showRoles ? 'on' : ''}" data-a="toggleRoles" aria-label="${S.ui.showRoles ? 'Masquer' : 'Afficher'} les rôles" aria-pressed="${!!S.ui.showRoles}">${icon('eye-target')}</button>
    <button class="iconbtn" data-a="stopSfx" aria-label="Couper le bruitage en cours">${icon('speaker-off')}</button>
    <button class="iconbtn ${S.ui.soundPanel ? 'on' : ''}" data-a="soundPanel" aria-label="Son et musique">${icon(S.settings.amb || S.settings.mus ? 'sound-on' : 'sound-off')}</button>
    <button class="iconbtn" data-a="menu" aria-label="Menu du narrateur">${icon('hamburger-menu')}</button>
  </header>`;
}
function stepIcon(s) {
  if (s.type === 'call') { if (s.call === 'amoureux') return 'hearts'; if (s.call === 'charmes') return 'musical-notes'; return ROLE[s.role === '*loups' ? 'loup' : s.role].icon; }
  return ({ dist: 'card-random', nightfall: 'night-sky', dawn: 'sunrise', ours: 'bear-head', esprit: 'candle-flame', capitaine: 'crown', garde: 'scroll-unfurled', debat: 'hourglass', vote: s.fete ? 'party-popper' : 'vote', dusk: 'moon', day0: 'angel-wings', event: 'card-random', somna: 'sleepy' })[s.type] || 'moon';
}
function viewStepbar(g, s) {
  const st = stepsNow();
  return `<button class="stepbar ${S.ui.sideOpen ? 'open' : ''}" data-a="sideToggle" aria-expanded="${!!S.ui.sideOpen}" aria-label="Voir toutes les étapes">
    ${icon(stepIcon(s))}<span class="sb-sec">${esc(phaseLabel(g.night, s.sec).t)}</span><span class="sb-t">${esc(s.title)}</span><span class="sb-n">${st.findIndex(x => x.key === s.key) + 1}/${st.length}</span><span class="sb-arrow" aria-hidden="true">▾</span></button>`;
}
function viewSide(g, cur) {
  const st = stepsNow(), curIdx = st.findIndex(x => x.key === cur.key);
  let lastSec = null, html = '';
  st.forEach((x, i) => {
    if (x.sec !== lastSec) { const p = phaseLabel(g.night, x.sec); html += `<div class="side-sec">${icon(p.ic)}${p.t}</div>`; lastSec = x.sec; }
    html += `<button class="side-item ${i === curIdx ? 'cur' : i < curIdx ? 'past' : ''}" data-a="goto" data-k="${x.key}">${icon(stepIcon(x))}<span>${esc(x.title)}${x.ghost ? ' <small>(faux appel)</small>' : ''}</span>${i < curIdx ? `<span class="tick">${icon('check-mark')}</span>` : ''}</button>`;
  });
  return `<aside class="side ${S.ui.sideOpen ? 'open' : ''}" data-keep-scroll="side" aria-label="Déroulé">${html}</aside>`;
}
function viewNavbar(g, s) {
  const idx = stepsNow().findIndex(x => x.key === s.key);
  let label = 'Suivant';
  if (s.type === 'dist') label = 'Commencer';
  if (s.type === 'dusk') label = 'Nuit suivante';
  if (s.type === 'dawn' && !g.dawnDone) label = 'Confirmer les morts';
  if (s.type === 'vote' && !g.votes[s.key]) label = 'Valider le vote';
  return `<div class="navbar">
    <button class="btn nav-prev" data-a="prev" ${idx <= 0 ? 'disabled' : ''} aria-label="Précédent">${S.phone ? `<span class="prev-ic">${icon('play-button')}</span>` : 'Précédent'}</button>
    ${viewUndoBtn()}
    <button class="btn primary big" data-a="next">${esc(label)} ${icon('play-button')}</button>
  </div>`;
}
function viewUndoBtn() {
  const t = Undo.top();
  return `<button class="btn small ghost undo-btn" data-a="undo" ${t ? '' : 'disabled'}>${icon('anticlockwise-rotation')}<span>${t ? 'Annuler : ' + esc(t.label) : 'Annuler'}</span></button>`;
}
A.stopSfx = () => { Audio2.play('__stop'); toast('Bruitage coupé.'); };

/* ───────── Victoire ───────── */
const FIN_MS = 4000; // le temps que tout le monde voie les derniers morts
function viewBanner(g) {
  if (!g.suggest) return '';
  const tir = g.prompts.some(p => p.type === 'chasseur');
  return `<div class="banner">${icon('crown', 'gold')}<span class="t"><b>${esc(titreFin(g.suggest.winner))}.</b> ${tir ? 'Le Chasseur tire d’abord : son tir peut tout changer.' : 'La partie se termine toute seule…'}</span>${g.finAt ? `<button class="btn small" data-a="notOver">Ce n’est pas fini</button>` : ''}</div>`;
}
function winSig(g) { return g.seats.map(s => s.alive ? 1 : 0).join(''); }
function checkWin() {
  const g = S.game;
  if (g.suggest && g.suggest.winner === 'ange') return; // l'Ange a déjà gagné
  const r = checkVictory(g);
  g.suggest = r && g.suggestOff === winSig(g) ? null : r;
  if (!g.suggest) g.finAt = null;
}
/* Dès qu'une victoire est sûre, l'appli retourne les dernières cartes, laisse voir les morts, puis finit la partie.
   Seul le tir du Chasseur la retient, car il peut changer le gagnant. */
let autoWinT = null;
function autoWinSoon(ms) { clearTimeout(autoWinT); autoWinT = setTimeout(autoWin, ms || 0); }
function autoWin() {
  const g = S.game;
  if (!hote() || !g || g.ended || !g.suggest || !(S.screen === 'game' || g.auto) || g.prompts.some(p => p.type === 'chasseur') || g.suggestOff === winSig(g)) return;
  if (!g.finAt) {
    g.prompts = []; S.ui.pick = null; // plus besoin d'un nouveau Capitaine
    if (g.reveal && g.reveal.cards.some(c => !c.up && !c.hid)) { tournerRestantes(g); Audio2.cue('mort'); }
    g.finAt = Date.now() + (g.reveal && g.reveal.cards.length ? FIN_MS : 1500);
    Store.save(); publierBientot(); render();
  }
  const reste = g.finAt - Date.now();
  if (reste > 0) return autoWinSoon(reste + 20);
  endGame(g.suggest.winner);
}
A.notOver = () => { const g = S.game; if (!g) return; clearTimeout(autoWinT); g.ended = null; g.finAt = null; g.suggestOff = winSig(g); g.suggest = null; if (!g.auto) go('game'); changed(); };
function endGame(w) {
  const g = S.game;
  tournerRestantes(g);
  g.ended = { winner: w, at: Date.now(), text: g.suggest && g.suggest.winner === w ? g.suggest.text : '' }; g.finAt = null; S.ui.dialog = null;
  Audio2.cue('victoire'); changed(); go(g.auto ? 'joueur' : 'end');
}
A.confirmWin = d => endGame(d.w);

/* ───────── Textes à dire ───────── */
function stepCard(g, s) {
  let roleId = null, name = s.title;
  if (s.type === 'call') { if (s.call === 'amoureux') name = 'Amoureux'; else if (s.call === 'charmes') name = 'Charmés'; else roleId = s.role === '*loups' ? 'loup' : s.role; }
  if (s.type === 'dist') name = 'Rôles';
  return gameCard(roleId, { name: roleId ? roleName(roleId) : name, icon: roleId ? null : stepIcon(s), size: s.type === 'call' || s.type === 'nightfall' ? 'md' : 'sm' });
}
function stepTexts(g, s) {
  const v = S.soiree.village, t = { say: '', sleep: '', todo: '' };
  switch (s.type) {
    case 'dist': t.say = 'Chacun regarde sa carte sur son téléphone, sans la montrer.'; t.todo = 'Les rôles viennent d’être tirés au sort. Vérifie que chacun est assis à la bonne place.'; break;
    case 'nightfall': t.say = `La nuit tombe sur ${v}. Tout le monde pose son téléphone et ferme les yeux.`; break;
    case 'call': { const c = CALL[s.call]; t.say = g.night > 1 && c.sayLater ? c.sayLater : c.say; t.sleep = c.sleep; t.todo = s.ghost || s.call === 'sorciere' || (s.call === 'voyante' && g.na.voyante != null) ? '' : c.todo; break; }
    case 'dawn': t.say = `Le soleil se lève sur ${v}. Tout le monde ouvre les yeux.`; break;
    case 'ours': t.say = g.bear && g.bear.growl ? 'Écoutez… l’ours grogne !' : 'Écoutez… l’ours se tait.'; break;
    case 'esprit': t.say = `${nm(g, g.na.gq.n)}, tu es le Spirite. Pose la question aux morts.`; break;
    case 'capitaine': t.say = 'Le village élit son Capitaine. Votez sur vos téléphones.'; t.todo = 'Il ne peut pas refuser. S’il meurt, il désigne son successeur.'; break;
    case 'garde': t.say = 'Garde Champêtre, veux-tu lire une carte Événement ?'; t.todo = 'Le Capitaine le nomme et peut le révoquer.'; break;
    case 'debat': t.say = 'Le village débat. Qui sont les loups ?'; break;
    case 'event': { const d = evToday(g); t.say = d ? '' : 'Un événement va-t-il frapper le village aujourd’hui ?'; t.todo = d ? 'Lis la carte à voix haute.' : 'Tire un événement, ou passe avec « Suivant ».'; break; }
    case 'somna': t.say = 'Cette nuit, la Voyante a fait un rêve…'; break;
    case 'vote': t.say = s.second ? 'Le Juge demande un deuxième vote, sans débat. Votez !' : s.fete === 2 ? 'Deuxième vote de la fête, sans débat. Votez !' : s.fete === 1 ? 'Fête au village : premier des deux votes. Votez !' : 'Le village vote. Choisissez sur vos téléphones.'; break;
    case 'dusk': t.say = `Le soleil se couche sur ${v}. La nuit va tomber.`; break;
    case 'day0': t.say = 'Avant la première nuit, le village se réunit. Débattez, puis votez.'; t.todo = 'Si l’Ange est éliminé à ce vote, il gagne.'; break;
  }
  return t;
}
function reminders(list) { return list.length ? `<div class="remind">${list.map(x => `<div>${icon('candle-flame')}<span>${esc(x)}</span></div>`).join('')}</div>` : ''; }

/* ───────── Révélations ───────── */
// Chaque mort a une carte. hid : son rôle reste secret (mode obscur ou clair-obscur). up : le narrateur l'a retournée.
const carteMort = (g, d) => ({ n: d.n, role: d.role, up: false, hid: !revelable(g, d.cause, seat(g, d.n)) });
function revealSet(died, extra) { const g = S.game; g.reveal = Object.assign({ id: uid(), key: g.stepKey, cards: died.map(d => carteMort(g, d)) }, extra || {}); }
function revealAdd(died) { const g = S.game; if (!died.length) return; if (!g.reveal || g.reveal.key !== g.stepKey) revealSet([]); g.reveal.cards.push(...died.map(d => carteMort(g, d))); }
function tourner(g, c) { if (c.up || c.hid) return false; c.up = true; const x = seat(g, c.n); if (x && !x.alive) x.shown = true; return true; }
function tournerRestantes(g) { if (g.reveal) g.reveal.cards.forEach(c => tourner(g, c)); }
function viewReveal(g, s) {
  const R = g.reveal; if (!R || R.key !== s.key || !R.cards.length || R.idiot) return '';
  const vis = R.cards.map((c, i) => ({ c, i })).filter(x => !x.c.hid), up = vis.filter(x => x.c.up).length, sec = R.cards.filter(c => c.hid);
  return `${vis.length ? `<div class="task"><div class="tt">${icon('card-play')}Révéler sur les téléphones<span class="cnt">${up} / ${vis.length}</span></div>
    <div class="chips">${vis.map(({ c, i }) => c.up ? `<span class="chip dead">${roleArt(c.role)}${esc(nm(g, c.n))} : ${esc(roleName(c.role))}</span>` : `<button class="chip" data-a="flipCard" data-i="${i}">${icon('card-play')}Retourner : ${esc(nm(g, c.n))}</button>`).join('')}</div>
    ${vis.length - up > 1 ? `<div class="row"><button class="btn small" data-a="flipAll">Tout retourner</button></div>` : ''}</div>` : ''}
    ${sec.length ? `<div class="info">${icon('padlock')} Ne dis pas le rôle de <b>${esc(noms(g, sec.map(c => c.n)))}</b> : il reste secret jusqu’à la fin.</div>` : ''}`;
}
A.flipCard = d => { const R = S.game.reveal, c = R && R.cards[+d.i]; if (c && tourner(S.game, c)) { Audio2.cue('mort'); changed(); } };
A.flipAll = () => { tournerRestantes(S.game); Audio2.cue('mort'); changed(); };
function annoncer(txt) { S.game.announce = { seq: uid(), txt }; }

/* ───────── Votes ───────── */
function ouvrirVote(s, tour, cands, stage) {
  const g = S.game, kind = s.type === 'capitaine' ? 'cap' : 'elim';
  if (!stage && kind === 'elim' && evToday(g) && evToday(g).id === 'eclair' && !s.second) stage = 'attente';
  g.ballots[s.key] = newBallot(g, s.key, kind, cands || living(g).filter(x => kind === 'cap' || !evImmune(g, x.n)).map(x => x.n), tour || 1, stage);
  if (kind === 'elim') g.voteSel[s.key] = null;
  if (g.auto && kind === 'elim' && !s.day0 && !s.second && s.fete !== 2 && (tour || 1) === 1 && bonusActif(g, 'voix')) Object.assign(g.ballots[s.key], { mo: g.seats.filter(x => !aliveOk(x) && !x.out && !x.local).map(x => x.n), bm: {} });
}
function fermerVote(v) {
  const g = S.game, s = stepsNow().find(x => x.key === v.key);
  v.capN = (g.seats.find(x => x.capitaine) || {}).n || 0;
  const r = depouiller(g, v, !s || (!s.second && s.fete !== 2));
  if (v.kind === 'cap') g.seats.forEach(x => { x.capitaine = x.n === r.elu; }); else g.voteSel[v.key] = r.elu;
}
const etapeVote = () => { const s = currentStep(); return s && (s.type === 'vote' || s.type === 'capitaine') ? s : null; };
A.clore = () => { const g = S.game, s = etapeVote(), v = s && g.ballots[s.key]; if (v && v.stage === 'ouvert') { fermerVote(v); changed(); } };
A.sansVote = () => { const s = etapeVote(), v = s && S.game.ballots[s.key]; if (v) { v.stage = 'clos'; v.b = {}; v.res = { voix: [], corbeau: [], elu: null, egalite: null, sans: true }; changed(); } };
A.revoter = () => { const g = S.game, s = etapeVote(), v = s && g.ballots[s.key]; if (v && v.res && v.res.egalite) { ouvrirVote(s, v.tour + 1, v.res.egalite, 'ouvert'); changed(); } };
A.refaireVote = () => { const g = S.game, s = etapeVote(), v = s && g.ballots[s.key]; if (!v || g.votes[s.key]) return; if (v.kind === 'cap') g.seats.forEach(x => { x.capitaine = false; }); ouvrirVote(s, v.tour + 1, null, 'ouvert'); changed(); };
// Le narrateur vote pour quelqu'un sans téléphone, ou dont le téléphone est en panne
A.voterPourLui = d => {
  const g = S.game, s = etapeVote(), v = s && g.ballots[s.key]; if (!v || v.stage !== 'ouvert') return;
  openDialog({ title: `Le vote de ${nm(g, +d.n)}`, html: `<div class="chips">${v.cands.filter(n => v.kind === 'cap' || n !== +d.n).map(n => `<button class="chip" data-a="voterPourLuiOk" data-n="${d.n}" data-t="${n}">${esc(nm(g, n))}</button>`).join('')}</div>`, buttons: [{ label: 'Fermer', a: 'closeDialog' }, { label: 'Vote blanc', a: 'voterPourLuiOk', args: { n: d.n, t: 0 } }] });
};
A.voterPourLuiOk = d => {
  const g = S.game, s = etapeVote(), v = s && g.ballots[s.key]; S.ui.dialog = null; if (!v) return render();
  const ok = voterPour(g, v, +d.n, +d.t); if (ok) pressentir(g, v);
  if (ok && v.voters.every(n => v.b[n] !== undefined)) fermerVote(v);
  changed();
};
// Résultat : combien de voix, et qui a voté pour qui. Le même pour le narrateur et les joueurs.
// anon : vote anonyme. On compte les voix, sans dire à qui elles sont.
function voixHtml(nom, voix, b, corb, capN, kind, mort, anon) {
  const blancs = b.filter(x => !x[1]).map(x => nom(x[0]));
  if (!voix.length && !blancs.length) return '';
  const max = voix.length ? voix[0][1] : 0;
  return `<div class="voix">${voix.map(([n, x]) => {
    const qui = anon ? [] : b.filter(y => y[1] === n).map(y => nom(y[0]) + (kind === 'elim' && y[0] === capN ? ' (Capitaine, ×2)' : ''));
    if (corb.includes(n)) qui.push('le Corbeau (+2)'); if (mort === n) qui.push('les morts (+1)');
    return `<div class="voix-l ${x === max ? 'max' : ''}"><b>${esc(nom(n))}</b><i style="--p:${Math.round(100 * x / max)}%"></i><span class="nb">${x}</span><small>${esc(qui.join(', '))}</small></div>`;
  }).join('')}${blancs.length ? `<div class="voix-l blanc"><b>Blanc</b><i style="--p:0%"></i><span class="nb">${blancs.length}</span><small>${anon ? '' : esc(blancs.join(', '))}</small></div>` : ''}</div>`;
}
function voteTache(g, s) {
  const v = g.ballots[s.key]; if (!v) return '';
  if (v.stage === 'attente') return '';
  if (v.stage === 'ouvert') {
    const fait = v.voters.filter(n => v.b[n] !== undefined).length, manque = v.voters.filter(n => v.b[n] === undefined);
    return `<div class="task"><div class="tt">${icon('vote')}${v.tour > 1 && v.cands.length < living(g).length ? `Nouveau vote entre ${esc(noms(g, v.cands))}` : 'Votes reçus'}<span class="cnt">${fait} / ${v.voters.length}</span></div>
      ${manque.length ? `<div class="muted" style="font-size:15px">On attend encore. Touche un nom pour voter à sa place.</div><div class="chips">${manque.map(n => `<button class="chip" data-a="voterPourLui" data-n="${n}">${seat(g, n).local ? icon('card-play') : ''}${esc(nm(g, n))}</button>`).join('')}</div>` : ''}
      <div class="row"><button class="btn small" data-a="clore">Clore le vote</button><button class="btn small ghost" data-a="sansVote">Sans les téléphones</button></div></div>`;
  }
  const r = v.res, h = voixHtml(n => nm(g, n), r.voix, Object.entries(v.b).map(([n, t]) => [+n, t]), r.corbeau, v.capN, v.kind, r.mort, g.anonyme);
  return `<div class="task"><div class="tt">${icon('vote')}${r.dict ? 'Le Dictateur décide' : r.sans ? 'Vote sans les téléphones' : g.anonyme ? 'Résultat du vote anonyme' : 'Résultat du vote'}</div>${h}${r.dict ? `<div class="alert warn">${esc(nm(g, r.dict))} prend le pouvoir et condamne ${esc(nm(g, r.elu))}. Valide pour voir la suite.</div>` : ''}
    ${r.bouc ? `<div class="alert warn">Égalité : c’est le Bouc émissaire, ${esc(nm(g, r.elu))}, qui est éliminé.</div>` : r.egalite ? `<div class="alert warn">Égalité entre ${esc(noms(g, r.egalite))}.</div>` : ''}
    ${!g.votes[s.key] && !r.dict ? `<div class="row">${r.egalite && !r.bouc ? `<button class="btn small primary" data-a="revoter">Revoter entre eux</button>` : ''}<button class="btn small ghost" data-a="refaireVote">Refaire le vote</button></div>` : ''}</div>`;
}
function declencherJuge(msg) { const g = S.game; g.juge2 = true; g.flags.judgeUsed = true; toast(msg || 'Un 2e vote est ajouté, juste après celui-ci.'); }
A.juge2 = () => { declencherJuge(); changed(); };

/* ───────── Tâches de l'étape ───────── */
function rolesVisible() { return S.ui.showRoles || currentStep().sec === 'nuit'; }
function tPick(id, title, get, set, opt) {
  const g = S.game, sel = get().filter(n => n != null), max = opt.max || 1, need = opt.need || 0;
  return { id, kind: 'seats', title, need, max, sel, ok: opt.ok, optional: !need,
    toggle: n => {
      let cur = get().filter(x => x != null);
      if (cur.includes(n)) cur = cur.filter(x => x !== n); else if (max === 1) cur = [n]; else if (cur.length < max) cur.push(n);
      else return toast(`${max} au maximum. Touche quelqu’un déjà choisi pour le retirer.`);
      set(cur);
    },
    done: sel.length >= (need || max), cnt: sel.length ? noms(g, sel) : '' };
}
const un = (o, k) => [() => [o[k]], v => { o[k] = v[0] == null ? null : v[0]; }]; // choix unique rangé dans o[k]
function tButtons(id, title, html) { return { id, kind: 'buttons', title, html }; }
function tInfo(id, html) { return { id, kind: 'info', html }; }
function tRaw(id, html) { return { id, kind: 'raw', html }; }
const B = t => `<b>${esc(t)}</b>`;

function gameTasks(g, s, noPrompt) {
  const T = [], na = g.na, f = g.flags;
  if (!noPrompt && S.ui.pick) { // choix demandé depuis le menu : prioritaire
    const m = S.ui.pick.mode;
    return [{ id: 'pk', kind: 'seats', title: m === 'eliminate' ? 'Touche le joueur à éliminer' : m === 'quit' ? 'Touche le joueur qui quitte le village' : 'Touche le joueur à ajouter aux morts', need: 1, max: 1, sel: [], ok: aliveOk, toggle: n => specialPick(n), done: false, prompt: true, skip: 'Annuler' }];
  }
  const p = !noPrompt && g.prompts[0];
  if (p) {
    if (p.type === 'bouc') T.push({ id: 'pr-bouc', kind: 'seats', urgent: true, prompt: true, need: 1, max: 99, sel: p.L, title: `${nm(g, p.n)}, le Bouc émissaire, choisit qui votera demain`, ok: aliveOk, toggle: n => { p.L = p.L.includes(n) ? p.L.filter(x => x !== n) : [...p.L, n]; }, done: false, cnt: `${p.L.length} / ${living(g).length}`,
      btns: `<button class="btn small primary" data-a="promptOk" ${p.L.length ? '' : 'disabled'}>${icon('vote')}Valider</button><button class="btn small ghost" data-a="skipPrompt">Tout le monde</button>` });
    else {
      const h = p.type === 'chasseur';
      T.push({ id: 'pr-' + p.type, kind: 'seats', urgent: true, prompt: true, need: 1, max: 1, sel: p.sel != null ? [p.sel] : [],
        title: (h ? `${nm(g, p.n)}, le Chasseur, tire` : `${nm(g, p.n)}, le Capitaine, désigne son successeur`) + (p.recu ? ' (choisi sur son téléphone)' : seat(g, p.n).local ? '' : ' : sur son téléphone, ou touche sa cible'),
        ok: x => aliveOk(x) && x.n !== p.n, toggle: n => { p.sel = p.sel === n ? null : n; }, done: false, cnt: p.sel != null ? nm(g, p.sel) : '',
        btns: `<button class="btn small primary" data-a="promptOk" ${p.sel == null ? 'disabled' : ''}>${icon(h ? 'crossbow' : 'crown')}${h ? 'Valider le tir' : 'Valider le successeur'}</button><button class="btn small ghost" data-a="skipPrompt">${h ? 'Il ne tire pas' : 'Pas de successeur'}</button>` });
    }
    return T.concat(gameTasks(g, s, true).filter(t => t.kind !== 'seats'));
  }
  if (s.type === 'event') return evTasks(g, s);
  if (s.type === 'somna') return [tRaw('somna', somnaBody(g))];
  if (s.type === 'dist') {
    const L = pasVus(g), loc = g.seats.filter(x => x.local);
    T.push(tInfo('i-dist', L.length ? `${icon('eye-target')} ${B(`${g.seats.length - L.length} / ${g.seats.length}`)} ont vu leur carte. On attend ${esc(noms(g, L))}.` : `${icon('check-mark')} Tout le monde a vu sa carte.`));
    if (loc.length) T.push(tButtons('locaux', 'Sans téléphone : montre-leur leur carte', `<div class="chips">${loc.map(x => `<button class="chip ${g.vus[x.n] ? 'sel' : ''}" data-a="carteLocale" data-n="${x.n}">${icon(g.vus[x.n] ? 'check-mark' : 'card-play')}${esc(x.name)}</button>`).join('')}</div>`));
    if (g.comp.sectaire) T.push(tInfo('i-grp', `Deux groupes, visibles de tous. ${GROUPES.map((G, i) => `${B(G)} : ${esc(noms(g, g.seats.filter(x => x.grp === i).map(x => x.n)))}`).join('. ')}.`));
    T.push(tRaw('redis', `<div class="row centre"><button class="btn small ghost" data-a="redistribute">${icon('cycle')}Redistribuer</button></div>`));
    return T;
  }
  if (s.type === 'call') {
    if (s.ghost) return [tInfo('i-ghost', `${icon('padlock')} <b>Faux appel.</b> Ce rôle est mort ou n’a plus de pouvoir, mais le village ne le sait pas. Appelle-le, attends quelques secondes, puis rendors-le.`)];
    const me = s.role === '*loups' ? null : seatOf(g, s.role), pas = x => aliveOk(x) && (!me || x.n !== me.n);
    switch (s.call) {
      case 'voleur': T.push(voleurTask(g)); break;
      case 'comedien': T.push(...comedienTasks(g, me)); break;
      case 'cupidon':
        if (!g.cupidonSkip) T.push(tPick('lovers', 'Touche les deux amoureux', () => g.seats.filter(x => x.lover).map(x => x.n), v => g.seats.forEach(x => { x.lover = v.includes(x.n); }), { max: 2, need: 2, ok: aliveOk }));
        T.push(tRaw('cup-skip', `<div class="row"><button class="btn small ${g.cupidonSkip ? 'on' : ''}" data-a="cupidonSkip">${icon('heart-wings')}${g.cupidonSkip ? 'Il attend une autre nuit (annuler)' : 'Pas cette nuit'}</button></div>`)); break;
      case 'amoureux': { const L = g.seats.filter(x => x.lover).map(x => x.n); T.push(tInfo('i-lov', L.length === 2 ? `Touche l’épaule de ${B(nm(g, L[0]))} et de ${B(nm(g, L[1]))}.` : 'Les amoureux n’ont pas été désignés (étape Cupidon).')); break; }
      case 'cuisinier': { const n = wolfPairs(g); T.push(tInfo('i-cuis', `Montre-lui avec tes doigts : <b>${n}</b> ${n > 1 ? 'paires' : 'paire'} de loups assis côte à côte.`)); break; }
      case 'voyante':
        if (na.voyante != null) T.push(...regard(g, na.voyante, me));
        T.push(tPick('voy', 'Touche le joueur qu’elle regarde', () => [na.voyante], v => { na.voyante = v[0] == null ? null : v[0]; na.voySent = false; }, { ok: pas }));
        if (evSomnaActive(g)) T.push(tInfo('i-somna', `${icon('sleepy')} Somnambulisme : au matin, cette carte sera annoncée, sans dire à qui elle appartient.`));
        break;
      case 'necro':
        if (na.necro != null) T.push(tInfo('i-nec', `${B(nm(g, na.necro))} était ${B(roleFull(seat(g, na.necro).role))}.`), tRaw('nec-show', `<div class="row"><button class="btn small primary" data-a="voyanteBig" data-r="${seat(g, na.necro).role}">${icon('eye-target')}Montrer la carte ici</button></div>`));
        T.push(tPick('nec', 'Touche le mort qu’elle interroge', ...un(na, 'necro'), { ok: x => mortsSecrets(g).includes(x.n) })); break;
      case 'renard':
        if (na.renard != null) { const r = renardSniff(g, na.renard); T.push(tInfo('i-ren', r.found ? `${esc(noms(g, r.seats))} : il y a un loup. Fais signe <b>OUI</b>.` : `${esc(noms(g, r.seats))} : aucun loup. Fais signe <b>NON</b>. Le Renard perd son pouvoir.`)); }
        T.push(tPick('ren', 'Touche le joueur au centre des trois', () => [na.renard], v => { na.renard = v[0] == null ? null : v[0]; na.renardResult = na.renard == null ? null : renardSniff(g, na.renard).found; }, { ok: aliveOk }));
        break;
      case 'soeurs': case 'freres': break;
      case 'enfant': T.push(tPick('mod', 'Touche son modèle', ...un(me, 'model'), { need: 1, ok: pas })); break;
      case 'chienloup': T.push(tButtons('cl', 'Son choix', `<div class="row"><button class="btn small ${!me.wolfChoice ? 'on' : ''}" data-a="chienChoice" data-v="0">Villageois</button><button class="btn small ${me.wolfChoice ? 'on' : ''}" data-a="chienChoice" data-v="1">${icon('wolf-head')}Loup-Garou</button></div>`)); break;
      case 'corbeau': T.push(tPick('cor', 'Touche le joueur désigné (facultatif)', ...un(na, 'corbeau'), { ok: aliveOk })); break;
      case 'squatteur': T.push(tPick('sq', 'Touche la maison où il dort', ...un(na, 'squat'), { ok: x => pas(x) && x.n !== f.squatLast })); if (f.squatLast) T.push(tInfo('i-sq', `La nuit dernière, il dormait chez ${B(nm(g, f.squatLast))} : interdit cette nuit.`)); break;
      case 'salvateur': T.push(tPick('salv', 'Touche le joueur protégé', ...un(na, 'protect'), { ok: x => aliveOk(x) && x.n !== f.salvLast })); if (f.salvLast) T.push(tInfo('i-salv', `La nuit dernière, il protégeait ${B(nm(g, f.salvLast))} : interdit cette nuit.`)); break;
      case 'loups':
        T.push(tPick('vic', 'Touche la victime des loups', () => [na.wolves], v => { na.wolves = v[0] == null ? null : v[0]; if (na.wolves == null) na.infect = false; }, { ok: x => aliveOk(x) && !isWolf(x) })); break;
      case 'lgb': T.push(tPick('lgb', 'Touche le loup qu’il dévore (facultatif)', ...un(na, 'lgb'), { ok: x => pas(x) && isWolf(x) })); break;
      case 'ipdl':
        if (na.wolves == null) T.push(tInfo('i-ipdl', 'Pas de victime des loups cette nuit : pas d’infection possible.'));
        else T.push(tButtons('inf', `Infecter ${nm(g, na.wolves)} ?`, `<div class="row"><button class="btn small ${!na.infect ? 'on' : ''}" data-a="infect" data-v="0">Non</button><button class="btn small ${na.infect ? 'on' : ''}" data-a="infect" data-v="1">${icon('werewolf')}Oui, l’infecter</button></div><div class="muted" style="font-size:14px">Une seule fois par partie. La victime ne meurt pas : au matin, sa carte lui dira qu’elle est devenue loup.</div>`)); break;
      case 'gml': T.push(tPick('gml', 'Touche sa deuxième victime', ...un(na, 'gml'), { ok: x => aliveOk(x) && !isWolf(x) && x.n !== na.wolves })); break;
      case 'sorciere': {
        const prev = witchPreview(g);
        T.push(tInfo('i-sor', prev.length ? `${prev.length > 1 ? 'Victimes' : 'Victime'} : ${B(noms(g, prev.map(d => d.n)))}.` : na.infect ? 'La victime a été infectée : personne ne meurt par les loups.' : 'Personne n’est attaqué par les loups cette nuit.'));
        T.push(tRaw('witch', witchButtons(g, prev)));
        if (f.witchDeath && (S.ui.witchKill || na.poison != null)) T.push(tPick('poison', 'Potion de mort : touche sa cible', () => [na.poison], v => { na.poison = v[0] == null ? null : v[0]; if (na.poison == null) S.ui.witchKill = false; }, { ok: aliveOk }));
        break;
      }
      case 'assassin': T.push(tPick('ass', 'Touche sa cible (facultatif)', ...un(na, 'assassin'), { ok: pas })); if (na.assassin != null && na.assassin === na.protect && !g.powersLost) T.push(tInfo('i-ass', 'Ce joueur est protégé par le Salvateur : l’Assassin ne pourra pas le tuer.')); break;
      case 'gitane': {
        const q = na.gq || {};
        T.push(tButtons('gq', 'Sa question aux morts', `<div class="questions">${questionsLibres(g).map(x => `<button class="chip ${q.q === x.id ? 'sel' : ''}" data-a="gitaneQ" data-q="${x.id}">${esc(x.q)}</button>`).join('')}</div>`));
        if (q.q) T.push(tPick('spi', 'Touche le Spirite', () => [na.gq.n], v => { na.gq.n = v[0] == null ? null : v[0]; }, { need: 1, ok: pas }));
        break;
      }
      case 'flute': T.push(tPick('ch', 'Touche les deux joueurs charmés', () => na.charms.slice(), v => { na.charms.forEach(n => { if (!v.includes(n)) seat(g, n).charmed = false; }); v.forEach(n => { seat(g, n).charmed = true; }); na.charms = v; }, { max: 2, ok: x => pas(x) && (!x.charmed || na.charms.includes(x.n)) })); break;
      case 'charmes': { const C = living(g).filter(x => x.charmed).map(x => x.n); T.push(tInfo('i-ch', C.length ? `Touche la tête de ${B(noms(g, C))}.` : 'Personne n’est charmé.')); break; }
    }
  }
  if (s.type === 'dawn') {
    if (!g.dawnDone && g.dawnRes) {
      const D = g.dawnRes.deaths;
      T.push(tButtons('deaths', 'Morts de la nuit, à confirmer', `${D.length ? `<div class="chips">${D.map((d, i) => `<button class="chip dead" data-a="dawnRemove" data-i="${i}" aria-label="Retirer ${esc(nm(g, d.n))} des morts">${esc(nm(g, d.n))} <span class="n">${esc(causeLabel(d.cause))}</span> ${icon('cross-mark')}</button>`).join('')}</div>` : '<div class="muted">Personne n’est mort cette nuit.</div>'}<div class="row"><button class="btn small" data-a="dawnAdd">${icon('death-skull')}Ajouter un mort</button></div>`));
      if (g.dawnRes.notes.length) T.push(tInfo('i-dn', g.dawnRes.notes.map(esc).join('<br>')));
    } else if (g.dawnInfo) {
      T.push(tInfo('i-dd', deathsHtml(g, g.dawnInfo.died)));
      T.push(tRaw('reveal', viewReveal(g, s)));
      const notes = g.dawnInfo.notes.concat(g.chainNotes); if (notes.length) T.push(tInfo('i-dn2', notes.map(esc).join('<br>')));
    }
  }
  { const M = motsDuJour(g, s); if (M.length) T.push(tInfo('i-mots', hMots(M, n => nm(g, n)))); }
  if (s.type === 'ours') { const m = seatOf(g, 'montreur'); if (m && !aliveOk(m)) T.push(tInfo('i-bear', `${icon('padlock')} Le Montreur d’Ours est mort, mais le village ne le sait pas : l’ours se tait, comme s’il n’avait rien senti.`)); else if (g.bear && g.bear.growl) T.push(tInfo('i-bear', `${icon('bear-head')} <b>L’ours grogne !</b> Un voisin de ${esc(m.name)} est un loup.`)); }
  if (s.type === 'esprit') {
    const q = na.gq, sp = seat(g, q.n);
    if (!aliveOk(sp)) T.push(tInfo('i-esp', `${esc(sp.name)} est mort cette nuit : pas de question ce matin. La Gitane garde sa question.`));
    else T.push(tButtons('esp', `« ${QUESTION[q.q].q} »`, q.dit ? `<div class="grand-oui">${q.rep ? 'Oui' : 'Non'}</div>` : `<div class="row"><button class="btn small primary" data-a="espritRep">Les morts répondent</button></div><div class="muted" style="font-size:14px">L’appli connaît la vraie réponse. Elle s’affichera chez tout le monde.</div>`));
  }
  if (s.type === 'capitaine') {
    const v = g.ballots[s.key], cap = g.seats.find(x => x.capitaine);
    T.push(tRaw('vote', voteTache(g, s)));
    if (!v || v.stage === 'clos') { if (cap) T.push(tInfo('i-cap', `${icon('crown')} ${B(cap.name)} est Capitaine.`)); T.push(tPick('cap', cap ? 'Changer de Capitaine' : 'Touche le Capitaine', () => g.seats.filter(x => x.capitaine).map(x => x.n), v2 => g.seats.forEach(x => { x.capitaine = x.n === v2[0]; }), { ok: aliveOk })); }
  }
  if (s.type === 'vote') {
    const done = g.votes[s.key], v = g.ballots[s.key];
    if (!done) {
      const eh = evVoteHtml(g, s); T.push(tRaw('vote', voteTache(g, s)));
      if (v && v.stage === 'clos') T.push(tPick('sel', g.voteSel[s.key] != null ? 'Le condamné' : 'Touche le joueur éliminé', ...un(g.voteSel, s.key), { ok: x => aliveOk(x) && !evImmune(g, x.n) }));
      if (eh) T.push(tRaw('ev-vote', eh));
      const info = [];
      for (const c of corbeaux(g)) if (!s.second && s.fete !== 2) info.push(`Corbeau : ${B(nm(g, c))} a deux voix de plus contre lui.`);
      if (g.votants && g.votants.night === g.night) info.push(`Choix du Bouc émissaire : seuls ${B(noms(g, g.votants.L.filter(n => aliveOk(seat(g, n)))))} votent aujourd’hui.`);
      const idiots = g.seats.filter(x => x.idiot && aliveOk(x)); if (idiots.length) info.push(`${esc(idiots[0].name)}, l’Idiot du village, ne vote plus.`);
      if (info.length) T.push(tInfo('i-vote', info.join('<br>')));
    } else {
      if (done.gracie != null || done.pacte != null) T.push(tRaw('ev-vote', evVoteHtml(g, s)));
      T.push(tInfo('i-vres', done.gracie != null ? `${B(nm(g, done.gracie))} est gracié par la pièce : il reste en vie.` : done.pacte != null ? `${B(nm(g, done.pacte))} a pactisé avec le Diable : il survit.` : done.none ? 'Personne n’a été éliminé.' : done.idiot ? `${B(nm(g, done.n))} est l’Idiot du village : il se révèle et survit.` : deathsHtml(g, done.died || [])));
      T.push(tRaw('reveal', viewReveal(g, s)));
      if (g.chainNotes.length) T.push(tInfo('i-vn', g.chainNotes.map(esc).join('<br>')));
      if (v && !v.res.sans) T.push(tRaw('vote', voteTache(g, s)));
    }
    const jg = seatOf(g, 'juge');
    if (!s.second && !s.day0 && jg && aliveOk(jg) && !f.judgeUsed && !g.powersLost) T.push(tRaw('juge', `<div class="row"><button class="btn small ghost" data-a="juge2">${icon('gavel')}Le Juge demande un 2e vote</button></div>`));
  }
  return T;
}
// La carte vue par la Voyante (ou par le Comédien avec son pouvoir)
function regard(g, n, me) {
  const t = seat(g, n), vu = seerSees(t.role);
  return [tInfo('i-voy', `${B(t.name)} : ${B(roleFull(t.role))}${t.infected ? ' (infecté, loup en secret)' : ''}.${vu !== t.role ? ` Mais la Voyante voit : ${B(roleFull(vu))}. C’est cette carte-là que l’appli montre.` : ''}`),
    tRaw('voy-show', `<div class="row"><button class="btn small primary" data-a="voyanteBig" data-r="${vu}">${icon('eye-target')}Montrer la carte ici</button>${me && !me.local && currentStep().call === 'voyante' ? `<button class="btn small ${g.na.voySent ? 'on' : ''}" data-a="voyanteTel">${icon('check-mark')}${g.na.voySent ? 'Affichée sur son téléphone' : 'Ou sur son téléphone'}</button>` : ''}</div>`)];
}
A.voyanteTel = () => { const na = S.game.na; na.voySent = !na.voySent; changed(); };
A.voyanteBig = d => openDialog({ title: 'Carte regardée', cls: 'carte-seule', html: gameCard(d.r, { size: 'lg' }), buttons: [{ label: 'Cacher', a: 'closeDialog', cls: 'primary' }] });
function comedienTasks(g, me) {
  const c = g.na.com, T = [tButtons('com', 'Pouvoir utilisé cette nuit', `<div class="chips">${g.flags.comPow.map(k => `<button class="chip ${c && c.k === k ? 'sel' : ''}" data-a="comPouvoir" data-k="${k}">${roleArt(k)}${esc(roleName(k))}</button>`).join('')}<button class="chip ${!c ? 'sel' : ''}" data-a="comPouvoir" data-k="">Aucun</button></div>`)];
  if (!c) return T;
  const pas = x => aliveOk(x) && x.n !== me.n;
  if (c.k === 'cuisinier') { const n = wolfPairs(g); T.push(tInfo('i-com', `Montre-lui avec tes doigts : <b>${n}</b> ${n > 1 ? 'paires' : 'paire'} de loups assis côte à côte.`)); return T; }
  const titre = { voyante: 'Touche le joueur qu’il regarde', salvateur: 'Touche le joueur qu’il protège', renard: 'Touche le joueur au centre des trois', corbeau: 'Touche le joueur qu’il désigne' }[c.k];
  T.push(tPick('com-n', titre, ...un(c, 'n'), { need: 1, ok: c.k === 'voyante' ? pas : aliveOk }));
  if (c.n == null) return T;
  if (c.k === 'voyante') T.push(...regard(g, c.n, null));
  if (c.k === 'renard') { const r = renardSniff(g, c.n); T.push(tInfo('i-com', `${esc(noms(g, r.seats))} : fais signe <b>${r.found ? 'OUI' : 'NON'}</b>${r.found ? ', il y a un loup' : ', aucun loup'}.`)); }
  return T;
}
A.comPouvoir = d => { S.game.na.com = d.k ? { k: d.k, n: null } : null; S.ui.activeTask = null; changed(); };
A.gitaneQ = d => { const na = S.game.na; na.gq = na.gq && na.gq.q === d.q ? null : { q: d.q, n: na.gq ? na.gq.n : null }; changed(); };
A.espritRep = () => { const g = S.game, q = g.na.gq; q.rep = !!QUESTION[q.q].r(g, q.n); q.dit = true; changed(); };
function deathsHtml(g, died) { return !died.length ? 'Personne n’est mort.' : died.map(d => `${icon('death-skull')} ${B(nm(g, d.n))} · ${esc(roleFull(d.role))} <span class="muted">(${esc(causeLabel(d.cause))})</span>`).join('<br>'); }
function voleurTask(g) {
  const f = g.flags, deuxLoups = f.center.every(x => WOLF_ROLES.has(x)), vs = g.seats.find(x => x.voleur || x.role === 'voleur');
  return tButtons('vol', 'Les deux cartes du centre', `<div class="centre-cartes">${f.center.map(id => gameCard(id, { size: 'sm' })).join('')}</div>
    <div class="row"><button class="btn small primary" data-a="voleurBig">${icon('eye-target')}Montrer à ${esc(vs ? vs.name : 'lui')}</button></div>
    <div class="row">${[...new Set(f.center)].map(id => `<button class="btn small ${f.voleurTook === id ? 'on' : ''}" data-a="voleurTake" data-r="${id}">Il prend : ${esc(roleName(id))}</button>`).join('')}<button class="btn small ${f.voleurDecided && !f.voleurTook ? 'on' : ''}" data-a="voleurTake" data-r="" ${deuxLoups ? 'disabled' : ''}>Il garde le Voleur</button></div>
    ${deuxLoups ? '<div class="muted" style="font-size:14px">Deux loups au centre : il doit en prendre un.</div>' : ''}`);
}
A.voleurBig = () => openDialog({ title: 'Cartes du centre', cls: 'carte-seule', html: `<div class="centre-cartes">${S.game.flags.center.map(id => gameCard(id, { size: 'md' })).join('')}</div>`, buttons: [{ label: 'Cacher', a: 'closeDialog', cls: 'primary' }] });
A.voleurTake = d => {
  const g = S.game, f = g.flags, vs = g.seats.find(x => x.voleur || x.role === 'voleur'); if (!vs) return;
  f.voleurDecided = true; f.voleurTook = d.r || null; vs.voleur = true; vs.role = d.r || 'voleur'; vs.wolfChoice = false; vs.model = null; changed();
};
function activeSeatTask(tasks) {
  const L = tasks.filter(t => t.kind === 'seats');
  return (S.ui.activeTask && L.find(x => x.id === S.ui.activeTask)) || L.find(t => !t.done) || (L.length === 1 ? L[0] : null);
}

/* ───────── Le feu de camp ───────── */
function viewCamp(g, s) {
  const tasks = gameTasks(g, s), act = activeSeatTask(tasks), vis = rolesVisible(), na = g.na, nuit = s.sec === 'nuit';
  const v = g.ballots[s.key], evz = s.sec === 'jour' && evToday(g);
  const seatsHtml = g.seats.map(x => {
    const pickable = act && act.ok(x), picked = act && act.sel.includes(x.n), dead = !aliveOk(x), tags = [];
    if (x.out) tags.push(`<span class="tag skull">${icon('exit-door')}</span>`);
    if (x.capitaine) tags.push(`<span class="tag cap">${icon('crown')}</span>`);
    if (x.grp != null) tags.push(`<span class="tag">${icon(x.grp ? 'sun' : 'moon')}</span>`);
    if (vis) {
      if (x.lover) tags.push(`<span class="tag love">${icon('hearts')}</span>`);
      if (x.charmed) tags.push(`<span class="tag charm">${icon('musical-notes')}</span>`);
      if (isWolf(x) && !WOLF_ROLES.has(x.role)) tags.push(`<span class="tag inf">${icon('wolf-head')}</span>`);
      if (nuit && na.protect === x.n) tags.push(`<span class="tag cap">${icon('shield')}</span>`);
      if (nuit && na.squat === x.n) tags.push(`<span class="tag">${icon('entry-door')}</span>`);
    }
    if (!dead && (nuit || (s.type === 'dawn' && !g.dawnDone))) for (const [k, ic] of [['wolves', 'wolf-head'], ['gml', 'direwolf'], ['lgb', 'wolf-howl'], ['poison', 'poison-bottle'], ['assassin', 'hooded-assassin']]) if (na[k] === x.n) tags.push(`<span class="tag target">${icon(ic)}</span>`);
    if (s.type === 'dist' && g.vus[x.n]) tags.push(`<span class="tag vu">${icon('check-mark')}</span>`);
    if (v && v.stage === 'ouvert' && v.b[x.n] !== undefined) tags.push(`<span class="tag vu">${icon('check-mark')}</span>`);
    if (evz && evz.data.zoo && !dead && evz.data.zoo[x.n] && !S.phone) tags.push(`<span class="tag zoo">${esc(evz.data.zoo[x.n])}</span>`);
    if (!x.local && !dead && !connecte(x.id)) tags.push(`<span class="tag absent" title="Téléphone hors ligne">!</span>`);
    const show = vis || dead;
    const cls = ['seat', dead ? 'dead' : '', pickable ? 'pickable' : '', picked ? 'picked' : '', act && !pickable && !picked ? 'dim' : '', vis && isWolf(x) && !dead ? 'wolf' : ''].join(' ');
    return `<button class="${cls}" data-a="seat" data-n="${x.n}" data-seat="${x.n}" aria-label="${esc(x.name + (show ? ', ' + roleName(x.role) : '') + (dead ? ', mort' : ''))}"><span class="sc">${show ? roleArt(x.role) : (photoDe(x.id) ? `<img src="${photoDe(x.id)}" alt="" class="rart photo" draggable="false">` : `<span>${esc(x.name[0].toUpperCase())}</span>`)}</span>${dead && !x.out ? `<span class="deadmark">${tombSvg()}</span>` : ''}${tags.length ? `<span class="tags">${tags.join('')}</span>` : ''}<span class="rn"><b>${esc(x.name)}</b>${show && (!S.phone || innerWidth > 720) ? `<small>${esc(roleName(x.role))}</small>` : ''}</span></button>`;
  }).join('');
  const t = stepTexts(g, s), qui = quiSeReveille(g, s);
  const tasksHtml = tasks.map(tk => {
    if (tk.kind === 'info') return `<div class="info">${tk.html}</div>`;
    if (tk.kind === 'raw') return tk.html;
    if (tk.kind === 'buttons') return `<div class="task"><div class="tt">${esc(tk.title)}</div>${tk.html}</div>`;
    const isAct = act && act.id === tk.id;
    return `<div class="task ${tk.urgent ? 'urgent' : ''} ${isAct ? '' : 'calme'}"><div class="tt">${icon(tk.done ? 'check-mark' : tk.urgent ? 'crossbow' : 'eye-target')}${esc(tk.title)}<span class="cnt">${esc(tk.cnt || '')}</span></div>
      ${!isAct || (tk.optional && tk.sel.length) || tk.btns || tk.skip ? `<div class="row">${!isAct ? `<button class="btn small" data-a="activateTask" data-t="${tk.id}">Modifier</button>` : ''}${tk.optional && tk.sel.length ? `<button class="btn small ghost" data-a="clearTask" data-t="${tk.id}">Personne</button>` : ''}${tk.btns || ''}${tk.skip ? `<button class="btn small ghost" data-a="skipPrompt">${esc(tk.skip)}</button>` : ''}</div>` : ''}</div>`;
  }).join('');
  const noCard = (s.type === 'event' && evToday(g)) || s.type === 'somna';
  return `<div class="camp" style="flex:1;position:relative">
    <div class="camp-ring"><div class="camp-glow"></div>${S.phone && !noCard ? `<div class="camp-mid" data-mid="1">${stepCard(g, s)}</div>` : ''}${seatsHtml}<span class="mj" data-mj="1">Toi</span></div>
    <div class="camp-center" data-keep-scroll="center">
      <div class="camp-head">${noCard || S.phone ? '' : stepCard(g, s)}<div>${t.say ? `<div class="say">${esc(t.say)}</div>` : ''}${t.sleep ? `<div class="sleep">puis : « ${esc(t.sleep)} »</div>` : ''}${qui ? `<div class="qui">${icon('eye-target')} ${esc(qui)}</div>` : ''}</div></div>
      ${t.todo ? `<div class="todo">${icon('candle-flame')}<span>${esc(t.todo)}</span></div>` : ''}
      <div class="body">${tasksHtml}${s.type === 'debat' ? viewChrono() : ''}</div>
    </div>
  </div>`;
}
// Qui doit ouvrir les yeux : le narrateur vérifie d'un coup d'œil
function quiSeReveille(g, s) {
  if (s.type !== 'call' || s.ghost || s.call === 'amoureux' || s.call === 'charmes') return '';
  const L = s.call === 'loups' ? living(g).filter(isWolf) : s.call === 'voleur' ? g.seats.filter(x => x.voleur || x.role === 'voleur') : g.seats.filter(x => x.role === s.role && aliveOk(x));
  return noms(g, L.map(x => x.n));
}
function layoutCamp() {
  const camp = document.querySelector('.camp'); if (!camp || !S.game) return;
  const N = S.game.seats.length, ring = camp.querySelector('.camp-ring'), c = camp.querySelector('.camp-center');
  let sz, W, H, o;
  if (S.phone) { // cercle compact en haut (ou à gauche, téléphone couché), consignes dessous
    const CW = camp.clientWidth, CH = camp.clientHeight;
    if (CW > CH * 1.15) { ring.style.width = Math.round(Math.min(CH, CW * 0.48)) + 'px'; ring.style.height = CH + 'px'; }
    else { ring.style.width = ''; ring.style.height = Math.round(Math.min(CW * (N > 14 ? 1.02 : 0.86), CH * (N > 14 ? 0.58 : 0.48))) + 'px'; }
    W = ring.clientWidth; H = ring.clientHeight; sz = 50;
    for (let t = 0; t < 4; t++) { o = pointsOvale(N, W / 2 - sz * .55 - 9, H / 2 - sz * .55 - 13); sz = Math.max(28, Math.min(W > 600 ? 78 : 54, (o.pas - 13) * (N > 14 ? 1 : .9))); }
    const mid = ring.querySelector('[data-mid]');
    if (mid) mid.style.setProperty('--midw', Math.round(Math.max(46, Math.min(W > 600 ? 150 : 96, (Math.min(W, H) / 2 - sz * 1.5) * 0.8))) + 'px');
    c.style.width = ''; c.style.maxHeight = ''; c.style.top = '';
  } else {
    W = camp.clientWidth; H = camp.clientHeight; sz = 70;
    for (let t = 0; t < 4; t++) { o = pointsOvale(N, W / 2 - Math.max(sz * .62, 52) - 8, H / 2 - sz * .62 - 24); sz = Math.max(40, Math.min(78, (o.pas - 36) * .9)); }
    placerPanneau(c, W, H, o.pts, sz);
  }
  sz = Math.round(sz); ring.style.setProperty('--sz', sz + 'px'); camp.style.setProperty('--sz', sz + 'px');
  const poser = (el, k) => { el.style.left = (W / 2 + o.pts[k][0]) + 'px'; el.style.top = (H / 2 - (S.phone ? 5 : 8) + o.pts[k][1]) + 'px'; };
  ring.querySelectorAll('[data-seat]').forEach(el => poser(el, +el.dataset.seat));
  poser(ring.querySelector('[data-mj]'), 0);
}
// Grand écran : le plus grand panneau central qui ne recouvre aucun joueur
function placerPanneau(c, W, H, P, sz) {
  const pts = P.map((p, k) => [W / 2 + p[0], H / 2 - 8 + p[1], k]);
  let best = null;
  for (let w = 340; w <= Math.min(640, W - 40); w += 20) {
    let haut = 10, bas = H - 10;
    for (const [x, y, k] of pts) {
      if (Math.abs(x - W / 2) > w / 2 + (k ? Math.max(sz / 2, 50) : 50) + 6) continue;
      if (y < H / 2 - 8) haut = Math.max(haut, y + sz / 2 + 38); else bas = Math.min(bas, y - (k ? sz / 2 : 14) - 10);
    }
    const h = bas - haut; if (h < 200) continue;
    const note = Math.min(h, 520) * Math.min(w, 540);
    if (!best || note > best.note) best = { note, w, h, haut };
  }
  if (!best) best = { w: 340, h: Math.max(240, H * .5), haut: H * .25 };
  c.style.width = best.w + 'px'; c.style.maxHeight = best.h + 'px'; c.style.top = (best.haut + best.h / 2) + 'px';
}

/* ───────── Actions autour du feu ───────── */
A.seat = d => {
  const g = S.game, n = +d.n, x = seat(g, n), act = activeSeatTask(gameTasks(g, currentStep()));
  if (act && (act.ok(x) || act.sel.includes(n))) {
    act.toggle(n);
    const t2 = S.game && gameTasks(g, currentStep()).find(t => t.id === act.id);
    if (t2 && t2.done) S.ui.activeTask = null;
    return changed();
  }
  openSeatPanel(n);
};
A.activateTask = d => { S.ui.activeTask = d.t; render(); };
A.clearTask = d => { const t = gameTasks(S.game, currentStep()).find(x => x.id === d.t); if (t) t.sel.slice().forEach(n => t.toggle(n)); S.ui.activeTask = d.t; changed(); };
A.chienChoice = d => { seatOf(S.game, 'chienloup').wolfChoice = d.v === '1'; changed(); };
A.infect = d => { S.game.na.infect = d.v === '1'; changed(); };
A.cupidonSkip = () => { const g = S.game; g.cupidonSkip = !g.cupidonSkip; if (g.cupidonSkip) g.seats.forEach(x => { x.lover = false; }); changed(); };
A.witchSave = d => { const na = S.game.na; na.save = d.n === '' || +d.n === na.save ? null : +d.n; changed(); };
A.witchKill = () => {
  const na = S.game.na;
  if (na.poison != null) { na.poison = null; S.ui.witchKill = false; S.ui.activeTask = null; return changed(); }
  S.ui.witchKill = !S.ui.witchKill; S.ui.activeTask = S.ui.witchKill ? 'poison' : null; render();
};
function witchButtons(g, prev) {
  const f = g.flags, na = g.na, bt = (cls, act, ic, t, s, off) => `<button class="btn potion ${cls}" ${act} ${off ? 'disabled' : ''}>${icon(ic)}<span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</span></button>`;
  const life = !f.witchLife ? bt('life used', '', 'health-potion', `Potion de vie utilisée (nuit ${f.witchLifeN})`, '', true)
    : na.save != null ? bt('life on', 'data-a="witchSave" data-n=""', 'health-potion', 'Sauvé : ' + nm(g, na.save), 'toucher pour annuler')
    : !prev.length ? bt('life', '', 'health-potion', 'Sauver', 'personne n’est attaqué', true)
    : `<div class="potion-pick">${prev.map(d => bt('life', `data-a="witchSave" data-n="${d.n}"`, 'health-potion', 'Sauver', nm(g, d.n))).join('')}</div>`;
  const death = !f.witchDeath ? bt('death used', '', 'poison-bottle', `Potion de mort utilisée (nuit ${f.witchDeathN})`, '', true)
    : na.poison != null ? bt('death on', 'data-a="witchKill"', 'poison-bottle', 'Tuer : ' + nm(g, na.poison), 'toucher pour annuler')
    : bt('death' + (S.ui.witchKill ? ' on' : ''), 'data-a="witchKill"', 'poison-bottle', 'Tuer', S.ui.witchKill ? 'touche sa cible autour du feu' : 'potion de mort');
  return `<div class="potions">${life}${death}</div>`;
}
A.promptOk = () => {
  const g = S.game, p = g.prompts[0]; if (!p) return;
  S.ui.activeTask = null;
  if (p.type === 'bouc') { g.prompts.shift(); g.votants = { night: g.night + 1, L: p.L.slice() }; g.chainNotes.push(`Demain, seuls ${noms(g, p.L.slice().sort((a, b) => a - b))} voteront.`); return changed(); }
  if (p.sel == null) return toast('Touche d’abord quelqu’un.');
  g.prompts.shift();
  if (p.type === 'chasseur') {
    const out = killSeat(g, p.sel, 'chasseur');
    if (revelable(g, seat(g, p.n).deathCause, seat(g, p.n))) { g.tir = { id: uid(), key: g.stepKey, de: p.n, n: p.sel }; Audio2.cue('tir'); } else Audio2.cue('mort');
    { const L = [`${nm(g, p.n)}, le Chasseur, a tiré sur ${nm(g, p.sel)} (${roleName(seat(g, p.sel).role)}).`, ...out.notes]; g.chainNotes.push(...L); L.forEach(t => noter(g, t)); }
    apresMorts(g, out); checkWin();
  } else { g.seats.forEach(x => { x.capitaine = x.n === p.sel; }); g.chainNotes.push(`${nm(g, p.sel)} devient Capitaine.`); }
  changed();
};
A.skipPrompt = () => { if (S.ui.pick) { S.ui.pick = null; return render(); } S.game.prompts.shift(); changed(); };
// Morts ajoutées à la révélation en cours, et pouvoirs perdus annoncés à tous
function apresMorts(g, out) { revealAdd(out.died); if (out.notes.some(t => t.startsWith('L’Ancien a été tué'))) annoncer('Les villageois ont perdu leurs pouvoirs.'); }

/* ───────── Matin ───────── */
function confirmDawn() {
  const g = S.game, res = g.dawnRes || resolveNight(g), na = g.na;
  // Ce que chacun a appris cette nuit, écrit sur sa carte
  const meute = g.seats.filter(isWolf).map(x => x.n);
  g.seats.forEach(x => { if (isWolf(x) && aliveOk(x)) x.meute = meute; });
  const voit = (x, n) => { const r = vueVoyante(g, n); if (x && r) x.vu.push({ k: 'v', t: g.night, n, r }); }, flaire = (x, n) => { const r = renardSniff(g, n); if (x) x.vu.push({ k: 'r', t: g.night, L: r.seats, ok: r.found ? 1 : 0 }); };
  if (na.voyante != null) voit(seatOf(g, 'voyante'), na.voyante);
  if (na.necro != null) { const x = seatOf(g, 'necro'); if (x) x.vu.push({ k: 'n', t: g.night, n: na.necro, r: seat(g, na.necro).role }); }
  if (na.renard != null) flaire(seatOf(g, 'renard'), na.renard);
  if (g.night === 1 && roleAlive(g, 'cuisinier')) seatOf(g, 'cuisinier').vu.push({ k: 'c', t: 1, p: wolfPairs(g) });
  if (na.com) { const me = seatOf(g, 'comedien'); if (na.com.k === 'cuisinier') { if (me) me.vu.push({ k: 'c', t: g.night, p: wolfPairs(g) }); } else if (na.com.n != null) { if (na.com.k === 'voyante') voit(me, na.com.n); if (na.com.k === 'renard') flaire(me, na.com.n); } }
  applyNightEffects(g, res);
  const out = { died: [], notes: [] };
  for (const d of res.deaths) killSeat(g, d.n, d.cause, out);
  if (g.auto && bonusActif(g, 'noire')) out.died.forEach(d => { seat(g, d.n).cache = 1; });
  raconterNuit(g, res, out);
  g.dawnDone = true; g.dawnInfo = { died: out.died, notes: res.notes.concat(out.notes) }; g.chainNotes = [];
  revealSet([]); apresMorts(g, out);
  if (g.night === 1 && out.died.some(d => d.role === 'ange')) g.suggest = { winner: 'ange', text: 'L’Ange est mort pendant la première nuit.' }; else checkWin();
  if (out.died.length) Audio2.cue('mort');
  changed();
}
A.dawnRemove = d => { const g = S.game, r = g.dawnRes.deaths.splice(+d.i, 1)[0]; if (r) g.pendingDawn = g.pendingDawn.filter(p => p.n !== r.n); changed(); };
A.dawnAdd = () => startSeatPick('addDeath');

/* ───────── Verdict ───────── */
function confirmVote(step) {
  const g = S.game, n = g.voteSel[step.key];
  if (n == null) return openDialog({ title: 'Personne n’est éliminé ?', buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Personne', a: 'voteNone', args: { k: step.key }, cls: 'primary' }] });
  const v = g.ballots[step.key], out = voteSeat(g, n, !!step.day0);
  if (v && v.res && v.res.dict) jugerDictateur(g, v.res.dict, n, out);
  raconterVote(g, n, v, out);
  g.votes[step.key] = { n, died: out.died, idiot: !!out.idiot };
  g.chainNotes = g.chainNotes.concat(out.notes);
  if (out.idiot) { revealSet([{ n, role: 'idiot', cause: 'vote' }], { idiot: true }); g.reveal.cards[0].hid = false; g.reveal.cards[0].up = true; }
  else {
    revealSet([]); apresMorts(g, out);
    if (v && v.res && v.res.bouc && v.res.elu === n && living(g).length) g.prompts.push({ type: 'bouc', n, id: uid(), L: living(g).map(x => x.n) });
  }
  if (out.ange) g.suggest = { winner: 'ange', text: 'L’Ange a été éliminé au premier vote.' }; else checkWin();
  if (!out.idiot) Audio2.cue('mort');
  changed();
}
A.voteNone = d => { noter(S.game, 'Le village n’élimine personne.'); S.game.votes[d.k] = { none: true }; S.ui.dialog = null; goStep(1); };

/* ───────── Éliminer, quitter, corriger ───────── */
function startSeatPick(mode) { S.ui.dialog = null; S.ui.pick = { mode }; S.ui.activeTask = null; render(); }
function specialPick(n) {
  const g = S.game, mode = S.ui.pick.mode, s = currentStep(), aube = s.type === 'dawn' && !g.dawnDone && g.dawnRes; S.ui.pick = null;
  if (mode === 'quit') {
    quitSeat(g, n); Object.values(g.ballots).forEach(v => { if (v.stage !== 'clos') { v.voters = v.voters.filter(x => x !== n); v.cands = v.cands.filter(x => x !== n); delete v.b[n]; } });
    noter(g, `${nm(g, n)} quitte le village.`); annoncer(`${nm(g, n)} a quitté le village.`); toast(`${nm(g, n)} a quitté le village.`); return checkWin();
  }
  if (aube) { if (!g.dawnRes.deaths.some(d => d.n === n)) g.dawnRes.deaths.push({ n, cause: 'mj' }); if (mode === 'eliminate') toast('Ajouté aux morts de ce matin.'); return; }
  if (!g.pendingDawn.some(p => p.n === n)) { g.pendingDawn.push({ n, cause: 'mj' }); toast(`${nm(g, n)} sera annoncé mort au prochain matin.`); }
}
function openSeatPanel(n) {
  const x = seat(S.game, n), ids = ['villageois', 'loup', ...Object.keys(S.game.comp).filter(id => id !== 'villageois' && id !== 'loup')];
  const flags = [['lover', 'Amoureux', 'hearts'], ['capitaine', 'Capitaine', 'crown'], ['charmed', 'Charmé', 'musical-notes'], ['infected', 'Infecté (loup)', 'werewolf']];
  openDialog({ title: x.name, vue: () => { const y = seat(S.game, n); return `<p><b>${esc(roleFull(y.role))}</b> · ${esc(ROLE[y.role].desc)}</p>
    <details class="corriger"><summary>Corriger une erreur</summary><h4>Rôle</h4>
    <div class="chips">${ids.map(id => `<button class="chip ${y.role === id ? 'sel' : ''}" data-a="seatRole" data-n="${n}" data-r="${id}">${roleArt(id)}${esc(roleName(id))}</button>`).join('')}</div>
    <h4>État</h4><div class="chips"><button class="chip ${aliveOk(y) ? 'sel' : ''}" data-a="seatAlive" data-n="${n}" data-v="1">Vivant</button><button class="chip ${!y.alive && !y.out ? 'dead' : ''}" data-a="seatAlive" data-n="${n}" data-v="0">${icon('death-skull')}Mort (sans effet)</button>
      ${flags.map(([k, l, ic]) => `<button class="chip ${y[k] ? 'sel' : ''}" data-a="seatFlag" data-n="${n}" data-k="${k}">${icon(ic)}${l}</button>`).join('')}</div>
    <p class="muted" style="font-size:14px">Une mort ajoutée ici ne déclenche rien (ni Chasseur, ni amoureux).</p></details>`; }, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
}
A.seatRole = d => { seat(S.game, +d.n).role = d.r; checkWin(); changed(); };
A.seatAlive = d => { const g = S.game, x = seat(g, +d.n); if (d.v === '1') reviveSeat(g, x.n); else { x.alive = false; x.out = false; x.deathCause = 'mj'; } checkWin(); changed(); };
A.seatFlag = d => {
  const g = S.game, x = seat(g, +d.n);
  if (d.k === 'capitaine' && !x.capitaine) g.seats.forEach(o => { o.capitaine = false; });
  if (d.k === 'lover' && !x.lover && g.seats.filter(o => o.lover).length >= 2) return toast('Il y a déjà deux amoureux.');
  x[d.k] = !x[d.k]; changed();
};

/* ───────── Joueurs et téléphones ───────── */
A.gens = () => openDialog({ title: 'Joueurs', vue: () => {
  const g = S.game; if (!g) return '<p>La partie n’a pas commencé.</p>';
  return `${S.attente.map(p => { const L = g.seats.filter(x => !x.local && !connecte(x.id)).sort((a, b) => (norm(b.name) === norm(p.name)) - (norm(a.name) === norm(p.name)));
    return `<div class="alert warn"><b>${esc(p.name)}</b> ${Tavlo.actif ? 'vient d’arriver' : 'vient d’entrer avec le code'}.${L.length ? ` Si c’est quelqu’un de la partie sur un autre téléphone, donne-lui sa place :<div class="chips" style="margin-top:8px">${L.map(x => `<button class="chip" data-a="donnerPlace" data-id="${esc(p.id)}" data-n="${x.n}">${esc(x.name)}</button>`).join('')}</div>` : ' Il jouera à la prochaine partie.'}</div>`; }).join('')}
    <div class="gens">${g.seats.map(x => `<div class="gens-l"><i class="point ${x.local ? 'local' : connecte(x.id) ? 'on' : ''}"></i><span>${esc(x.name)}</span><small>${x.robot ? 'robot' : x.local ? 'sans téléphone' : connecte(x.id) ? 'connecté' : 'hors ligne'}</small>${g.auto ? (horsLigne(x) ? `<button class="btn small ${x.remplace ? 'on' : 'ghost'}" data-a="remplacer" data-n="${x.n}">${x.remplace ? 'Un robot joue' : 'Mettre un robot'}</button>` : '<i></i>') : `<button class="btn small ghost" data-a="carteLocale" data-n="${x.n}">Sa carte</button>`}</div>`).join('')}</div>
    ${Tavlo.actif ? '' : `<div class="row"><span class="grand-code petit">${esc(OL.code)}</span><button class="btn small" data-a="partager">Envoyer le lien</button></div>`}`; }, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
A.donnerPlace = d => {
  const g = S.game, x = seat(g, +d.n), p = S.players.find(y => y.id === x.id), vieux = x.id;
  x.id = d.id; if (p) p.id = d.id; S.attente = S.attente.filter(y => y.id !== d.id);
  if (OL.joueurs[vieux]) Net.retirer(OL.code, vieux).catch(() => {});
  toast(`${x.name} a retrouvé sa place.`); changed();
};
// Montrer sa carte à quelqu'un sur l'appareil du narrateur
A.carteLocale = d => { const x = seat(S.game, +d.n); openDialog({ title: `Passe l’appareil à ${x.name}`, text: 'Personne d’autre ne doit regarder.', dismiss: false, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: `Je suis ${x.name}`, a: 'montrerCarte', args: { n: x.n }, cls: 'primary' }] }); };
A.montrerCarte = d => { const x = seat(S.game, +d.n); openDialog({ title: x.name, cls: 'carte-seule', dismiss: false, vue: () => maCarteHtml(makePriv(x), n => nm(S.game, n)), buttons: [{ label: 'J’ai vu, cacher', a: 'carteLocaleVue', args: { n: x.n }, cls: 'primary' }] }); };
A.carteLocaleVue = d => { S.game.vus[+d.n] = 1; S.ui.dialog = null; changed(); };

/* ───────── Chrono ───────── */
function chrono() { const g = S.game; if (!g.chrono) g.chrono = { dur: 180000, left: 180000, running: false, endsAt: 0 }; return g.chrono; }
function chronoLeft(c) { return c.running ? Math.max(0, c.endsAt - Date.now()) : c.left; }
function viewChrono() {
  const c = chrono(), left = chronoLeft(c);
  return `<div class="chrono"><div class="time ${left < 15000 && (c.running || left < c.dur) ? 'low' : ''}" id="chronoTime">${fmtTime(left)}</div>
    <div class="row centre">${[1, 2, 3, 5].map(m => `<button class="btn small ${c.dur === m * 60000 ? 'on' : ''}" data-a="chronoSet" data-m="${m}">${m} min</button>`).join('')}<button class="btn small" data-a="chronoAdd" data-s="-30">− 30 s</button><button class="btn small" data-a="chronoAdd" data-s="30">+ 30 s</button></div>
    <div class="row centre">${c.running ? `<button class="btn big" data-a="chronoPause">Pause</button>` : `<button class="btn big primary" data-a="chronoStart">${icon('hourglass')}${left < c.dur ? 'Reprendre' : 'Lancer le chrono'}</button>`}<button class="btn big" data-a="chronoReset">Remettre à zéro</button></div>
    <div class="muted" style="font-size:15px">Facultatif. Il s’affiche aussi sur les téléphones.</div></div>`;
}
A.chronoSet = d => { const c = chrono(); c.dur = c.left = (+d.m) * 60000; c.running = false; changed(); };
A.chronoAdd = d => { const c = chrono(), ms = (+d.s) * 1000; if (c.running) c.endsAt = Math.max(Date.now(), c.endsAt + ms); else { c.left = Math.max(0, c.left + ms); if (c.left > c.dur) c.dur = c.left; } changed(); };
A.chronoStart = () => { const c = chrono(); if (c.left <= 0) c.left = c.dur; c.running = true; c.endsAt = Date.now() + c.left; changed(); };
A.chronoPause = () => { const c = chrono(); c.left = chronoLeft(c); c.running = false; changed(); };
A.chronoReset = () => { const c = chrono(); c.left = c.dur; c.running = false; changed(); };
let timerInt = null;
function updateTimers() {
  clearInterval(timerInt); timerInt = null;
  const g = S.game;
  if (S.screen === 'joueur') { if (joueurBouge()) timerInt = setInterval(tickJoueur, 250); return; }
  if (S.screen !== 'game' || !g) return;
  if (evEclairActive(g)) timerInt = setInterval(() => evEclairTick(g), 200);
  else if (g.chrono && g.chrono.running) timerInt = setInterval(() => {
    const c = g.chrono, left = chronoLeft(c), el = document.getElementById('chronoTime');
    if (el) { el.textContent = fmtTime(left); el.classList.toggle('low', left < 15000); }
    if (left <= 0 && c.running) { c.running = false; c.left = 0; Audio2.cue('chrono'); changed(); }
  }, 250);
}

/* ───────── Son et menu ───────── */
function sonReglages() {
  const st = S.settings, l = (k, v, t) => `<div class="toggle-row"><b>${t}</b><button class="switch ${st[k] ? 'on' : ''}" data-a="sndToggle" data-k="${k}" aria-pressed="${st[k]}" aria-label="${t}"></button></div><input type="range" min="0" max="1" step="0.05" value="${st[v]}" data-in="sndVol" data-k="${v}" aria-label="Volume : ${t}">`;
  return l('amb', 'ambVol', 'Ambiance et bruitages') + l('mus', 'musVol', 'Musique');
}
function viewSoundPanel() { return `<div class="sound-panel" role="dialog" aria-label="Son et musique">${sonReglages()}<div class="muted" style="font-size:14px">Le son sort de cet appareil seulement.</div></div>`; }
A.soundPanel = () => { S.ui.soundPanel = !S.ui.soundPanel; render(); };
A.sndToggle = d => { S.settings[d.k] = !S.settings[d.k]; Audio2.apply(); Store.save(); render(); };
A.sndVol = (d, el) => { S.settings[d.k] = +el.value; el.setAttribute('value', el.value); Audio2.apply(); Store.save(); };
A.menu = () => openDialog({ title: 'Menu du narrateur', html: `<div class="menu-list">
    ${S.phone ? `<button class="btn" data-a="menuRoles">${icon('eye-target')}${S.ui.showRoles ? 'Masquer les rôles' : 'Afficher les rôles'}</button><button class="btn" data-a="menuSound">${icon('sound-on')}Son et musique</button>` : ''}
    <button class="btn" data-a="eliminate">${icon('death-skull')}Éliminer un joueur</button><button class="btn" data-a="quit">${icon('exit-door')}Un joueur s’en va</button>
    <button class="btn" data-a="redistribute">${icon('cycle')}Redistribuer les rôles</button><button class="btn" data-a="endPick">${icon('crown')}Finir la partie</button>
    ${Tavlo.actif ? `<button class="btn" data-a="reglages">${icon('cog')}Réglages</button>` : ''}<button class="btn" data-a="versSalon">${icon('campfire')}${Tavlo.actif ? 'Arrêter la partie' : 'Arrêter et revenir au salon'}</button></div>`, buttons: [{ label: 'Fermer', a: 'closeDialog' }] });
A.menuRoles = () => { S.ui.dialog = null; S.ui.showRoles = !S.ui.showRoles; render(); };
A.menuSound = () => { S.ui.dialog = null; S.ui.soundPanel = true; render(); };
A.toggleRoles = () => { S.ui.showRoles = !S.ui.showRoles; render(); };
A.eliminate = () => startSeatPick('eliminate');
A.quit = () => startSeatPick('quit');
A.endPick = () => openDialog({ title: 'Fin de partie', text: 'Qui a gagné ?', html: `<div class="chips">${WINNERS.map(w => `<button class="chip" data-a="confirmWin" data-w="${w.id}">${esc(w.name)}</button>`).join('')}</div>`, buttons: [{ label: 'Annuler', a: 'closeDialog' }] });
A.redistribute = () => openDialog({ title: 'Redistribuer les rôles ?', text: 'La partie en cours s’arrête et de nouveaux rôles sont tirés au sort.', buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Redistribuer', a: 'redistSame', cls: 'primary' }] });
A.redistSame = () => { if (Tavlo.actif) return Tavlo.rassembler(); S.game = null; rangerJoueurs(); const non = pasPret(); if (non) { S.ui.dialog = null; go('salon'); return toast(non); } A.startGame(); };
A.versSalon = () => openDialog({ title: 'Arrêter la partie ?', text: Tavlo.actif ? 'Les rôles de cette partie sont oubliés. Tu pourras en relancer une tout de suite.' : 'Tout le monde revient au salon. Les rôles de cette partie sont oubliés.', buttons: [{ label: 'Continuer la partie', a: 'closeDialog' }, { label: 'Arrêter', a: 'versSalonOk', cls: 'primary' }] });

/* ───────── Libellé du bouton Annuler ───────── */
function undoLabel(p, B0, G) {
  const d = p.d, n = p.name, pt = B0.prompts[0] ? B0.prompts[0].type : null, qui = x => nm(G, +x);
  if (n === 'next' || n === 'distOk') {
    if (G.night !== B0.night) return 'passage à la nuit ' + G.night;
    if (!B0.dawnDone && G.dawnDone) return 'réveil du village';
    return JSON.stringify(B0.votes) !== JSON.stringify(G.votes) ? 'verdict' : null;
  }
  const L = { seat: () => qui(d.n), promptOk: () => ({ capitaine: 'successeur', bouc: 'choix du Bouc' })[pt] || 'tir du Chasseur', skipPrompt: () => pt === 'chasseur' ? 'le Chasseur ne tire pas' : 'choix passé',
    witchSave: () => 'potion de vie', witchKill: () => 'potion de mort', voteNone: () => 'vote sans éliminé', clore: () => 'fin du vote', sansVote: () => 'vote sans téléphones', revoter: () => 'nouveau vote', refaireVote: () => 'nouveau vote', voterPourLuiOk: () => 'vote de ' + qui(d.n),
    evDraw: () => 'tirage d’un événement', evRemove: () => 'retrait de l’événement', evCoinVote: () => 'pile ou face', evPotionCoin: () => 'pièce de la potion', evPacte: () => 'pacte', evPotionFind: () => 'potion', evPotionSelf: () => 'potion', evPotionGive: () => 'potion', evEclair: () => 'vote éclair',
    cupidonSkip: () => 'Cupidon', juge2: () => '2e vote du Juge', seatRole: () => 'rôle de ' + qui(d.n), seatAlive: () => 'état de ' + qui(d.n), seatFlag: () => 'marque de ' + qui(d.n), dawnRemove: () => 'retrait d’un mort',
    infect: () => 'infection', chienChoice: () => 'Chien-Loup', voleurTake: () => 'Voleur', comPouvoir: () => 'Comédien', gitaneQ: () => 'Gitane', espritRep: () => 'réponse des morts', clearTask: () => 'choix effacé', confirmWin: () => 'fin de partie' };
  return L[n] ? L[n]() : 'dernière action';
}
