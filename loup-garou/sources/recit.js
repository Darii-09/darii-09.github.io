/* ═════════ Le récit de la partie, le dernier mot des morts, le Mentaliste et le Dictateur ═════════ */

/* ───────── Le récit : écrit au fur et à mesure chez l'hôte, montré à tous seulement une fois la partie finie ───────── */
function noter(g, t, nuit) { if (g && g.recit && t) { const p = (nuit ? 'Nuit ' : 'Jour ') + g.night, d = g.recit[g.recit.length - 1]; if (d && d.p === p) d.L.push(t); else g.recit.push({ p, L: [t] }); } }
const avecRole = (g, n) => `${nm(g, n)} (${roleName(seat(g, n).role)})`;
const listeRoles = (g, L) => { const t = L.map(n => avecRole(g, n)); return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]; };
function raconterNuit(g, res, out) {
  const n = g.na, f = g.flags, P = !g.powersLost, dit = t => noter(g, t, true), qui = id => { const x = seatOf(g, id); return x ? x.name : ''; };
  if (g.night === 1) {
    const v = g.seats.find(x => x.voleur); if (v) dit(f.voleurTook ? `${v.name}, le Voleur, prend la carte ${roleName(f.voleurTook)}.` : `${v.name}, le Voleur, garde sa carte.`);
    const cl = seatOf(g, 'chienloup'); if (cl) dit(`${cl.name}, le Chien-Loup, choisit ${cl.wolfChoice ? 'la meute' : 'le village'}.`);
    const en = seatOf(g, 'enfant'); if (en && en.model) dit(`${en.name}, l’Enfant sauvage, prend ${nm(g, en.model)} pour modèle.`);
  }
  if (g.cupidonCalled === g.night && !g.cupidonSkip) { const L = g.seats.filter(x => x.lover).map(x => x.n); if (L.length === 2) dit(`${qui('cupidon') || 'Cupidon'} unit ${noms(g, L)}.`); }
  if (n.voyante != null) dit(`${qui('voyante')}, la Voyante, regarde ${avecRole(g, n.voyante)}.`);
  if (n.necro != null) dit(`${qui('necro')}, la Nécromancienne, interroge ${avecRole(g, n.necro)}.`);
  if (n.renard != null) dit(`${qui('renard')}, le Renard, flaire près ${de(nm(g, n.renard))} : ${n.renardResult === false ? 'aucun loup' : 'il y a un loup'}.`);
  if (n.com) dit(`${qui('comedien')}, le Comédien, joue ${roleName(n.com.k)}${n.com.n != null ? ' sur ' + nm(g, n.com.n) : ''}.`);
  if (n.corbeau != null && P) dit(`${qui('corbeau')}, le Corbeau, accuse ${nm(g, n.corbeau)}.`);
  if (n.squat != null && P) dit(`${qui('squatteur')}, le Squatteur, dort chez ${nm(g, n.squat)}.`);
  if (n.protect != null && P) dit(`${qui('salvateur')}, le Salvateur, protège ${nm(g, n.protect)}.`);
  if (n.gq && n.gq.n != null) dit(`${qui('gitane')}, la Gitane, confie une question à ${nm(g, n.gq.n)}.`);
  if (n.wolves != null) dit(`Les loups attaquent ${avecRole(g, n.wolves)}.`);
  if (n.gml != null) dit(`${qui('gml')}, le Grand Méchant Loup, attaque aussi ${nm(g, n.gml)}.`);
  if (n.lgb != null) dit(`${qui('lgb')}, le Loup-Garou Blanc, attaque ${nm(g, n.lgb)}.`);
  if (n.assassin != null) dit(`${qui('assassin')}, l’Assassin, vise ${nm(g, n.assassin)}.`);
  if (n.poison != null) dit(`${qui('sorciere')}, la Sorcière, empoisonne ${nm(g, n.poison)}.`);
  if (n.charms.length) dit(`${qui('flute')}, le Joueur de flûte, charme ${noms(g, n.charms)}.`);
  const b = g.auto && g.auto.bonus; if (b) dit(`Les morts ${b.camp === 'loups' ? 'aident les loups' : 'aident le village'} : ${RECOMPENSES[b.id].nom}.`);
  res.notes.forEach(dit); dit(out.died.length ? `Au matin, ${listeRoles(g, out.died.map(d => d.n))} ${out.died.length > 1 ? 'sont morts' : 'est mort'}.` : 'Au matin, personne n’est mort.'); out.notes.forEach(dit);
}
function raconterVote(g, n, v, out) {
  const r = (v && v.res) || {}, voix = (r.voix || []).find(x => x[0] === n);
  if (r.dict) noter(g, `${nm(g, r.dict)}, le Dictateur, prend le pouvoir et condamne ${avecRole(g, n)}.`);
  else noter(g, out.idiot ? `Le village désigne ${nm(g, n)}, l’Idiot du village : il survit.` : `Le village élimine ${avecRole(g, n)}${voix ? `, avec ${plural(voix[1], 'voix', 'voix')}` : ''}.`);
  if (!out.idiot) out.notes.forEach(t => noter(g, t));
}
A.recit = () => openDialog({ title: 'Le récit de la partie', cls: 'recit', vue: () => ((OL.role === 'hote' && !solo() ? S.game && S.game.recit : OL.pub && OL.pub.recit) || []).map(x => `<h4>${esc(x.p)}</h4><ul>${x.L.map(t => `<li>${esc(fr(t))}</li>`).join('')}</ul>`).join('') || '<p>Il ne s’est encore rien passé.</p>', buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });

/* ───────── Le dernier mot : une phrase au village, seulement quand la carte du mort est connue ─────────
   En mode obscur, un mort pourrait dire son rôle : ce serait contourner la règle. */
const MOT_MAX = 80;
const motPossible = (g, x) => !!(g.mot && !g.ended && !aliveOk(x) && !x.out && !x.mot && x.shown && g.night - x.deadNight <= 1);
function recevoirMot(g, x, m) {
  if (!m || m.g !== g.id || typeof m.m !== 'string' || !motPossible(g, x)) return false;
  const t = m.m.replace(/\s+/g, ' ').trim().slice(0, MOT_MAX); if (!t) return false;
  const s = currentStep(); x.mot = t; x.motDe = g.night; x.motJ = s.type === 'vote' || s.type === 'dusk' ? g.night + 1 : g.night; // affiché jusqu'au prochain débat
  noter(g, `Dernier mot ${de(x.name)} : « ${t} »`, s.sec === 'nuit'); return true;
}
const motsDuJour = (g, s) => (s.sec === 'nuit' || (s.sec === 'matin' && !g.dawnDone) ? [] : g.seats.filter(x => x.mot && g.night >= x.motDe && g.night <= x.motJ).map(x => ({ n: x.n, m: x.mot })));
const hMots = (L, nom) => (L || []).map(x => `<blockquote class="mot">« ${esc(x.m)} »<cite>Dernier mot ${esc(de(nom(x.n)))}</cite></blockquote>`).join('');
function hMonMot(pr) { return pr && pr.mot ? `<div class="mon-mot"><label for="motIn">Laisse un dernier mot au village</label><div><input id="motIn" class="text-input" type="text" maxlength="${MOT_MAX}" autocomplete="off" placeholder="Une seule phrase" value="${esc(S.ui.motIn || '')}" data-in="motIn" data-enter="motOk"><button class="btn small primary" data-a="motOk">Laisser</button></div></div>` : ''; }
A.motIn = (d, el) => { S.ui.motIn = el.value; };
A.motOk = () => { const m = (S.ui.motIn || '').replace(/\s+/g, ' ').trim(); if (!m) return; S.ui.motIn = ''; envoyer({ mot: { g: OL.pub.gid, m: m.slice(0, MOT_MAX) } }); toast('Le village lira ton dernier mot.'); };

/* ───────── Mentaliste ───────── */
const PRESSENTIMENTS = { loup: ['wolf-head', 'Le village vise un loup.'], non: ['farmer', 'La personne la plus visée n’est pas un loup.'], egal: ['two-shadows', 'Personne ne se détache : c’est serré.'], rien: ['sleepy', 'Personne n’est encore visé.'] };
const hMentaliste = (pr, v) => (!pr || pr.r !== 'mentaliste' || !v || v.kind !== 'elim' || v.stage !== 'ouvert' ? '' : pr.ment ? `<div class="info pressent">${icon(PRESSENTIMENTS[pr.ment][0])} <b>Ton pressentiment.</b> ${PRESSENTIMENTS[pr.ment][1]}</div>` : `<div class="info">${icon('psychic-waves')} Attends pour voter : quand tous les autres auront voté, tu sentiras si le village vise un loup.</div>`);

/* ───────── Dictateur ───────── */
function prendreLePouvoir(g, x, m) {
  const s = currentStep(); if (!m || m.id !== g.id + ':' + s.key || !dictaturePossible(g, x, s)) return false;
  const t = seat(g, m.t), i = stepsNow().findIndex(y => y.key === s.key), suite = stepsNow()[i + 1]; if (!t || !aliveOk(t) || t.n === x.n || !suite || suite.type !== 'vote') return false;
  g.flags.dictUsed = true; enterStep(suite.key);
  const v = g.ballots[suite.key]; Object.assign(v, { stage: 'clos', b: {}, res: { voix: [], corbeau: [], mort: null, elu: t.n, egalite: null, bouc: false, dict: x.n } }); delete v.mo; g.voteSel[suite.key] = t.n;
  Audio2.cue('pointez'); if (g.auto) parler(`${x.name}, le Dictateur, prend le pouvoir et condamne ${t.name}.`); else annoncer(`${x.name}, le Dictateur, prend le pouvoir et condamne ${t.name}.`);
  return true;
}
// Après la condamnation : un loup le fait Capitaine, sinon il tombe avec sa victime
function jugerDictateur(g, d, n, out) {
  const x = seat(g, d); x.shown = true; if (!aliveOk(x)) return;
  if (isWolf(seat(g, n))) { g.prompts = g.prompts.filter(p => p.type !== 'capitaine'); g.seats.forEach(y => { y.capitaine = y.n === d; }); out.notes.push(`${x.name} avait raison : c’était un loup. Il devient Capitaine.`); } else { out.notes.push(`${x.name} s’est trompé : ce n’était pas un loup. Il est éliminé aussi.`); killSeat(g, d, 'dictature', out); }
}
A.dictateur = () => { S.ui.carte = false; OL.dict = OL.priv && OL.priv.dict; OL.choix = {}; render(); };
A.dictNon = () => { OL.dict = null; OL.choix = {}; render(); };
A.dictOk = d => { const id = OL.dict; OL.dict = null; OL.choix = {}; envoyer({ dict: { id, t: +d.n } }); };
const bDictateur = pr => (pr && pr.dict && !(OL.envoi.dict && OL.envoi.dict.id === pr.dict) ? `<div class="jr-deux">${gros('mailed-fist', 'Prendre le pouvoir', 'une seule fois : tu condamnes sans vote', 'data-a="dictateur"', 'noir')}</div>` : '');
function ecranDictateur(p, moi) {
  const L = choisis(), qui = L.length ? nomPub(L[0]) : '', cands = p.seats.filter(x => x.a && x.n !== moi.n).map(x => x.n);
  return { corps: enTete('mailed-fist', 'Tu es', 'Dictateur', null, 'Touche la personne à condamner. Si c’est un loup, tu deviens Capitaine. Sinon, tu es éliminé avec elle.') + rondChoix(cands, 1, 'mailed-fist'),
    bas: bas2(gros('mailed-fist', qui ? 'Condamner ' + qui : 'Choisis quelqu’un', qui ? 'tout le village saura que c’est toi' : 'touche dans le cercle', `data-a="dictOk" data-n="${L[0] || ''}"`, 'rouge', !qui), '<button class="btn small ghost" data-a="dictNon">Renoncer</button>') };
}
