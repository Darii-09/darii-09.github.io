/* ═════════ Jouer sans narrateur : ce que le téléphone demande à chacun ═════════ */
// Pour chaque rôle : la question, et le bouton une fois la cible touchée (n : prénoms choisis)
const DEMANDES = {
  voyante: { q: 'Qui veux-tu regarder cette nuit ?', b: n => 'Regarder ' + n },
  renard: { q: 'Qui veux-tu flairer ? Tu sentiras aussi ses deux voisins.', b: n => 'Flairer ' + n },
  cupidon: { q: 'Choisis les deux amoureux.', b: n => 'Unir ' + n, non: 'Pas cette nuit' },
  enfant: { q: 'Choisis ton modèle. S’il meurt, tu deviens loup.', b: n => 'Prendre ' + n },
  corbeau: { q: 'Qui aura deux voix de plus contre lui demain ?', b: n => 'Désigner ' + n },
  squatteur: { q: 'Chez qui dors-tu cette nuit ?', b: n => 'Dormir chez ' + n },
  salvateur: { q: 'Qui protèges-tu cette nuit ?', b: n => 'Protéger ' + n },
  assassin: { q: 'Qui veux-tu tuer cette nuit ?', b: n => 'Tuer ' + n },
  flute: { q: 'Qui veux-tu charmer ? Deux personnes au plus.', b: n => 'Charmer ' + n },
  gml: { q: 'Tu peux dévorer une deuxième victime.', b: n => 'Dévorer ' + n },
  lgb: { q: 'Tu peux dévorer un autre loup, sans que la meute le sache.', b: n => 'Dévorer ' + n },
};
const COM_QUI = { voyante: 'Qui veux-tu regarder ?', salvateur: 'Qui protèges-tu ?', renard: 'Qui veux-tu flairer ?', corbeau: 'Qui aura deux voix de plus demain ?' };
const nomHote = () => { const j = OL.joueurs[OL.pub.hid]; return j ? j.nom : 'l’hôte'; };
const minuteur = fin => `<div class="jr-minute" data-fin="${fin}">${fmtTime(fin - maintenant())}</div>`;
const prendre = (n, opt) => { const c = OL.choix || (OL.choix = {}), L = c.L || (c.L = []); if (L.includes(n)) c.L = L.filter(x => x !== n); else if (opt === 1) c.L = [n]; else if (L.length < opt) L.push(n); else toast(`${opt} au plus. Touche quelqu’un déjà choisi pour le retirer.`); };
A.pointer = d => { prendre(+d.n, +d.max || 1); render(); };
const choisis = () => (OL.choix && OL.choix.L) || [];
const rondChoix = (cands, max, extra) => rondPub(Object.assign({ cands, max: max || 1, pris: choisis() }, extra));
const btnAgir = (txt, v, off, ic) => `<button class="btn primary big" data-a="agir" data-v="${esc(JSON.stringify(v))}" ${off ? 'disabled' : ''}>${ic ? icon(ic) : ''}${esc(txt)}</button>`;
const btnPasser = txt => `<button class="btn small ghost" data-a="agir" data-v="null">${esc(txt)}</button>`;
A.agir = d => { const pr = monPriv(); if (!pr || !pr.act) return; OL.choix = {}; envoyer({ act: { id: pr.act.id, v: JSON.parse(d.v) } }); };
A.opter = d => { (OL.choix || (OL.choix = {}))[d.k] = d.v; if (d.k === 'pow') OL.choix.L = []; render(); };

/* ───────── La nuit ───────── */
function nuitAuto(p, moi, pr) {
  const act = pr && pr.act, carte = `<button class="btn" data-a="ouvrirCarte">${icon('card-play')}Ma carte</button>`;
  if (!moi.a) return { corps: `<div class="jr-nuit basse"><div class="lune">${icon('tombstone')}</div>${tete('Nuit ' + p.nuit, 'Tu es mort. La nuit se joue sans toi.')}</div>${hDiscussion('m', 'Entre morts')}`, bas: carte };
  if (act && act.k === 'loups') return acteLoups(p, moi, act, carte);
  if (act && !act.fait && !(OL.envoi.act && OL.envoi.act.id === act.id)) return acteJoueur(p, moi, act, carte);
  const res = pr && pr.res;
  if (res) return { corps: `<div class="jr-res">${resultat(p, res)}</div><p class="attente">Attends l’aube. Les autres terminent leur nuit.</p>`, bas: carte };
  return { corps: `<div class="jr-nuit"><div class="lune">${icon('wolf-howl')}</div>${tete('Nuit ' + p.nuit, act ? 'C’est noté.' : 'Tout le village dort. L’aube approche.')}</div>`, bas: carte };
}
const oui = L => listePub(L);
function resultat(p, r) {
  const v = r.v, x = r.r, dit = t => tete(t[0], t[1]);
  const vu = q => `${tete(nomPub(q.n), 'est ' + roleFull(q.r))}<div class="jr-centre">${gameCard(q.r, { size: 'lg' })}</div>`;
  const flair = q => `<div class="jr-centre"><div class="gros-ico ${q.ok ? 'ours' : ''}">${icon('fox-head')}</div></div>${tete(q.ok ? 'Ça sent le loup' : 'Aucun loup', q.ok ? `Il y a au moins un loup parmi ${oui(q.L)}.` : `Ni loup chez ${oui(q.L)}. Tu perds ton flair.`)}`;
  if (r.k === 'soeurs' || r.k === 'freres') return dit(['Bonne nuit', 'Vous vous êtes reconnus.']);
  if (r.k === 'loups') return dit(v == null ? ['Personne', 'La meute n’a pas choisi de victime.'] : [nomPub(v), 'La meute a choisi sa victime.']);
  if (r.k === 'sorciere') return dit(['C’est fait', [v.s != null && `Tu sauves ${nomPub(v.s)}.`, v.p != null && `Tu empoisonnes ${nomPub(v.p)}.`].filter(Boolean).join(' ') || 'Tu gardes tes potions.']);
  if (r.k === 'voleur') return v ? `${tete('Ta nouvelle carte', roleFull(v))}<div class="jr-centre">${gameCard(v, { size: 'lg' })}</div>` : dit(['C’est noté', 'Tu gardes ta carte de Voleur.']);
  if (r.k === 'chienloup') return dit(v ? ['Tu es un loup', 'Tu chasses avec la meute dès cette nuit.'] : ['Tu es villageois', 'Tu restes fidèle au village.']);
  if (r.k === 'ipdl') return dit(v ? ['Infecté', 'Ta victime rejoindra la meute au matin.'] : ['C’est noté', 'Tu gardes ton pouvoir.']);
  if (v == null) return dit(['C’est noté', 'Tu passes ton tour cette nuit.']);
  if (r.k === 'voyante') return vu(x);
  if (r.k === 'renard') return flair(x);
  if (r.k === 'comedien') return x ? (v.k === 'voyante' ? vu(x) : flair(x)) : dit(['C’est joué', `Tu as joué ${roleFull(v.k)}${v.k === 'cuisinier' ? ' : la réponse sera sur ta carte au matin' : ' sur ' + nomPub(v.n)}.`]);
  if (r.k === 'gitane') return dit(['C’est noté', `Demain, ${nomPub(v.n)} posera ta question aux morts.`]);
  const T = { cupidon: L => `${oui(L)} sont amoureux.`, enfant: n => `Ton modèle est ${nomPub(n)}.`, corbeau: n => `${nomPub(n)} aura deux voix de plus demain.`, squatteur: n => `Tu dors chez ${nomPub(n)}.`, salvateur: n => `Tu veilles sur ${nomPub(n)}.`,
    assassin: n => `Tu as visé ${nomPub(n)}.`, flute: L => `Tu as charmé ${oui(L)}.`, gml: n => `Tu dévores aussi ${nomPub(n)}.`, lgb: n => `Tu dévores ${nomPub(n)}.` };
  return dit(['C’est noté', T[r.k] ? T[r.k](v) : '']);
}
function acteJoueur(p, moi, a, carte) {
  const C = OL.choix || {}, L = choisis(), qui = L.length ? oui(L) : '', r = ROLE[a.k], T = s => `<div class="jr-tour">${icon(r.icon)}<h1>${esc(roleFull(a.k))}</h1>${minuteur(a.fin)}</div><p class="jr-q">${esc(fr(s))}</p>`;
  const petite = `<button class="btn small ghost" data-a="ouvrirCarte" aria-label="Ma carte">${icon('card-play')}</button>`;
  const D = DEMANDES[a.k];
  if (D) {
    const max = a.max || 1, besoin = a.k === 'cupidon' ? 2 : 1;
    return { corps: T(D.q) + rondChoix(a.c, max), bas: btnAgir(L.length >= besoin ? D.b(qui) : besoin === 2 ? `Touche ${L.length ? 'encore une personne' : 'deux personnes'}` : 'Touche quelqu’un', max > 1 ? L : L[0], L.length < besoin) + (a.oblige ? '' : btnPasser(D.non || 'Personne')) + petite };
  }
  switch (a.k) {
    case 'voleur': return { corps: `${T(a.force ? 'Deux loups au centre : tu dois en prendre un.' : 'Voici les deux cartes du centre. Tu peux en prendre une.')}<div class="centre-cartes">${a.cartes.map((c, i) => `<button class="carte-choix ${C.v === String(i) ? 'sel' : ''}" data-a="opter" data-k="v" data-v="${i}">${gameCard(c, { size: 'md' })}</button>`).join('')}</div>`,
      bas: btnAgir(C.v != null ? 'Prendre ' + roleName(a.cartes[+C.v]) : 'Touche une carte', C.v != null ? a.cartes[+C.v] : null, C.v == null) + (a.force ? '' : btnPasser('Garder la mienne')) + petite };
    case 'chienloup': return { corps: T('Choisis ton camp pour toute la partie.') + `<div class="jr-deux"><button class="btn big" data-a="agir" data-v="0">${icon('farmer')}Rester villageois</button><button class="btn big primary" data-a="agir" data-v="1">${icon('wolf-head')}Devenir loup</button></div>`, bas: carte };
    case 'ipdl': return { corps: T(`La meute a choisi ${nomPub(a.vict)}. Une seule fois dans la partie, tu peux l’infecter : il ne meurt pas et devient loup.`) + `<div class="jr-deux"><button class="btn big primary" data-a="agir" data-v="1">${icon('werewolf')}Infecter ${esc(nomPub(a.vict))}</button><button class="btn big" data-a="agir" data-v="0">Le laisser mourir</button></div>`, bas: carte };
    case 'soeurs': case 'freres': return { corps: T(a.k === 'soeurs' ? 'Vous êtes les Deux Sœurs. Parlez-vous en secret.' : 'Vous êtes les Trois Frères. Parlez-vous en secret.') + rondPub() + hDiscussion(a.k[0], 'Entre vous'), bas: btnAgir('J’ai fini', 1) + petite };
    case 'comedien': {
      const k = C.pow, cands = (a.c || []).filter(n => k !== 'voyante' || n !== moi.n), pret = k === 'cuisinier' || (k && L.length);
      return { corps: T('Quel pouvoir joues-tu cette nuit ? Chacun ne sert qu’une fois.') + `<div class="chips centre">${a.pow.map(x => `<button class="chip ${k === x ? 'sel' : ''}" data-a="opter" data-k="pow" data-v="${x}">${roleArt(x)}${esc(roleName(x))}</button>`).join('')}</div>${k && k !== 'cuisinier' ? `<p class="jr-q">${fr(COM_QUI[k])}</p>${rondChoix(cands)}` : ''}`,
        bas: btnAgir(pret ? 'Jouer ' + roleName(k) + (k === 'cuisinier' ? '' : ' sur ' + qui) : k ? 'Touche quelqu’un' : 'Choisis un pouvoir', { k, n: L[0] }, !pret) + btnPasser('Aucun') + petite };
    }
    case 'gitane': return { corps: T('Choisis une question pour les morts, puis le Spirite qui la posera demain devant tous.') + `<div class="questions">${a.q.map(q => `<button class="chip ${C.q === q ? 'sel' : ''}" data-a="opter" data-k="q" data-v="${q}">${esc(QUESTION[q].q)}</button>`).join('')}</div>${C.q ? rondChoix(a.c) : ''}`,
      bas: btnAgir(!C.q ? 'Choisis une question' : L.length ? `Confier à ${qui}` : 'Touche le Spirite', { q: C.q, n: L[0] }, !C.q || !L.length) + btnPasser('Pas cette nuit') + petite };
    case 'sorciere': {
      const s = C.s ? +C.s : null, m = L.length ? L[0] : null, rien = s === null && m === null;
      const h = a.vict.length ? (a.vie ? `<div class="potion-pick">${a.vict.map(n => `<button class="btn potion life ${s === n ? 'on' : ''}" data-a="opter" data-k="s" data-v="${s === n ? '' : n}">${icon('health-potion')}<span>${s === n ? 'Sauvé : ' : 'Sauver '}${esc(nomPub(n))}</span></button>`).join('')}</div>` : `<div class="info">${icon('health-potion')} Tu as déjà utilisé ta potion de vie.</div>`) : '';
      return { corps: T(a.vict.length ? `Cette nuit, les loups attaquent ${oui(a.vict)}.` : 'Cette nuit, les loups n’attaquent personne.') + h + (a.mort ? `<p class="jr-q">Potion de mort : touche quelqu’un pour l’empoisonner.</p>${rondChoix(a.c)}` : `<div class="info">${icon('poison-bottle')} Tu as déjà utilisé ta potion de mort.</div>`),
        bas: btnAgir(rien ? 'Ne rien faire' : [s !== null && 'Sauver ' + nomPub(s), m !== null && 'tuer ' + nomPub(m)].filter(Boolean).join(' et ').replace(/^t/, 'T'), { s, p: m }) + petite };
    }
  }
  return { corps: T('') + rondPub(), bas: carte };
}
// Les loups voient en direct qui vise qui, et la nuit avance dès qu'ils sont tous d'accord
function acteLoups(p, moi, a, carte) {
  const V = a.vise || {}, e = OL.envoi.act, mien = e && e.id === a.id ? e.v : V[moi.n] || null, voix = {}; V[moi.n] = mien || V[moi.n];
  const ens = Object.entries(V).filter(x => x[1]); ens.forEach(([, v]) => { voix[v[0]] = (voix[v[0]] || 0) + 1; });
  const n = mien && mien[0], ok = mien && mien[1];
  return { corps: `<div class="jr-tour">${icon('wolf-howl')}<h1>${(OL.priv.meute || []).length ? 'La meute chasse' : 'Tu chasses seul'}</h1>${minuteur(a.fin)}</div><p class="jr-q">${n ? '' : 'Qui dévorez-vous cette nuit ? '}${(OL.priv.meute || []).length ? 'Mettez-vous tous d’accord, sinon la majorité décide.' : ''}</p>
      ${rondPub({ cands: a.c, max: 1, pris: n ? [n] : [], badge: voix, agir: 'viser' })}
      ${ens.length ? `<div class="chips centre">${ens.map(([x, v]) => `<span class="chip mini">${esc(+x === moi.n ? 'Toi' : nomPub(+x))} : ${esc(nomPub(v[0]))}${v[1] ? icon('check-mark') : ''}</span>`).join('')}</div>` : ''}${(OL.priv.meute || []).length ? hDiscussion('l', 'Entre loups') : ''}`,
    bas: `<button class="btn primary big" data-a="viserOk" ${n && !ok ? '' : 'disabled'}>${icon(ok ? 'check-mark' : 'wolf-head')}${ok ? 'Tu as validé' : n ? 'Valider ' + esc(nomPub(n)) : 'Touche une victime'}</button><button class="btn small ghost" data-a="ouvrirCarte" aria-label="Ma carte">${icon('card-play')}</button>` };
}
A.viser = d => { const a = monPriv() && monPriv().act; if (a && a.k === 'loups') envoyer({ act: { id: a.id, v: [+d.n, 0] } }); };
A.viserOk = () => { const a = monPriv() && monPriv().act, e = OL.envoi.act; if (a && a.k === 'loups') { const v = e && e.id === a.id ? e.v : a.vise[moiPub().n]; if (v) envoyer({ act: { id: a.id, v: [v[0], 1] } }); } };

/* ───────── Choix en plein jour : Chasseur, Capitaine, Bouc, pacte, potion ───────── */
function choixAuto(p, moi, c) {
  const vifs = p.seats.filter(x => x.a).map(x => x.n), autres = vifs.filter(n => n !== moi.n), L = choisis(), qui = L.length ? oui(L) : '';
  const tour = (ic, t, s) => `<div class="jr-tour">${icon(ic)}<h1>${esc(t)}</h1>${minuteur(c.fin)}</div><p class="jr-q">${esc(fr(s))}</p>`, b = (txt, v, off, cls) => `<button class="btn ${cls || 'primary big'}" data-a="trancher" data-id="${c.id}" data-v="${esc(JSON.stringify(v))}" ${off ? 'disabled' : ''}>${esc(txt)}</button>`;
  if (OL.envoi.choix && OL.envoi.choix.id === c.id) return { corps: `${tete('C’est noté', 'La partie reprend.')}${rondPub()}` };
  switch (c.k) {
    case 'chasseur': return { corps: tour('crossbow', 'Tu es mort', 'Tu es le Chasseur : tu peux emporter quelqu’un avec toi.') + rondChoix(autres), bas: b(qui ? 'Tirer sur ' + qui : 'Touche quelqu’un', { t: L[0] }, !qui) + b('Ne pas tirer', { t: 0 }, false, 'small ghost') };
    case 'capitaine': return { corps: tour('crown', 'Ton successeur', 'Tu étais Capitaine : qui prend ta place ?') + rondChoix(autres), bas: b(qui ? 'Nommer ' + qui : 'Touche quelqu’un', { t: L[0] }, !qui) };
    case 'bouc': return { corps: tour('goat', 'Bouc émissaire', 'Tu meurs à cause de l’égalité. Choisis qui aura le droit de voter demain.') + rondChoix(vifs, 99), bas: b(L.length ? `${plural(L.length, 'votant', 'votants')} demain` : 'Touche des joueurs', { L }, !L.length) + b('Tout le monde', { L: vifs }, false, 'small ghost') };
    case 'pacte': return { corps: tour('devil-mask', 'Le Diable te parle', 'Le village veut t’éliminer. Pactise, et tu survis. Mais si ton camp perd, tu es exclu de la partie suivante.') + `<div class="jr-deux">${b('Pactiser et survivre', { t: 1 })}${b('Refuser et mourir', { t: 0 }, false, 'big')}</div>` };
    case 'potion': return { corps: tour('standing-potion', 'Tu trouves une potion', 'Bois-la, ou donne-la à quelqu’un qui devra la boire. Une pièce décidera : vie ou mort.') + rondChoix(vifs), bas: b(!qui ? 'Touche quelqu’un' : L[0] === moi.n ? 'Boire la potion' : 'La donner à ' + qui, { t: L[0] }, !qui) };
  }
  return { corps: rondPub() };
}
A.trancher = d => { OL.choix = {}; envoyer({ choix: Object.assign({ id: d.id }, JSON.parse(d.v)) }); };

/* ───────── Le jour ───────── */
A.pretAVoter = () => envoyer({ pret: OL.pub.gid + ':' + OL.pub.pas });
function jourAuto(p, moi, pr) { // s'ajoute à l'écran de jour habituel
  let h = '', bas = null;
  if (p.attend && p.attend.n !== moi.n) h += `<div class="info">${icon(p.attend.k === 'pacte' ? 'devil-mask' : 'standing-potion')} ${p.attend.k === 'pacte' ? `Le Diable propose un pacte à <b>${esc(nomPub(p.attend.n))}</b>…` : `<b>${esc(nomPub(p.attend.n))}</b> décide quoi faire de la potion…`}</div>`;
  if (p.verdict) h += `<div class="info">${esc(p.verdict)}</div>`;
  if (p.type === 'debat') {
    const pret = p.prets.includes(moi.n) || OL.envoi.pret === p.gid + ':' + p.pas;
    h += `<p class="attente">${p.prets.length} sur ${p.quota} prêts à voter${p.prets.length >= p.quota ? '. Le vote commence.' : ''}</p>`;
    bas = `<button class="btn primary big" data-a="chatOuvrir" data-c="v" data-f="1">${icon('shouting')}${moi.a ? 'Parler' : 'Lire'}</button>${moi.a ? `<button class="btn small" data-a="pretAVoter" ${pret ? 'disabled' : ''}>${pret ? 'Prêt' : 'Prêt à voter'}</button>` : `<button class="btn small" data-a="chatOuvrir" data-c="m" data-f="1">Entre morts</button>`}<button class="btn small ghost" data-a="ouvrirCarte" aria-label="Ma carte">${icon('card-play')}</button>`;
  }
  return { h, bas };
}
// En haut de l'écran : pause, ou l'appareil qui fait tourner la partie ne répond plus
function alerteAuto(p) {
  if (p.pause) return `<div class="jr-alerte">Partie en pause</div>`;
  const j = OL.joueurs[p.hid];
  if (!hote() && j && j.en === false) return `<div class="jr-alerte">On attend le retour de ${esc(j.nom)} : son téléphone fait tourner la partie.</div>`;
  return '';
}

/* ───────── L'hôte : robots, rythme, menu ───────── */
A.ajouterRobot = () => {
  if (S.players.length >= MAXJ) return;
  const pris = S.players.map(p => p.name), nom = shuffled(NOMS_ROBOTS).find(n => !pris.some(x => norm(x) === norm(n))) || 'Robot';
  S.players.push({ id: 'R' + uid(), name: nomLibre(nom, pris), local: true, robot: true }); Store.save(); publierBientot(); render();
};
A.retirerRobots = () => { S.players = S.players.filter(p => !p.robot); Store.save(); publierBientot(); render(); };
A.setRythme = d => { S.setup.rythme = d.r; Store.save(); render(); };
const absents = () => (enJeu() ? S.game.seats.filter(horsLigne) : []), aVoir = () => S.attente.length + absents().length;
A.menuHote = () => openDialog({ title: `Partie ${OL.code}`, vue: () => {
  const g = S.game, en = enJeu() && g.auto;
  return `<div class="menu-list">${en ? `<button class="btn" data-a="autoPause">${icon(g.auto.pause ? 'play-button' : 'hourglass')}${g.auto.pause ? 'Reprendre la partie' : 'Mettre en pause'}</button><button class="btn" data-a="autoPasser">${icon('play-button')}Passer cette étape</button>` : ''}
    <button class="btn" data-a="gens">${icon('three-friends')}Joueurs${aVoir() ? ` (${[S.attente.length && S.attente.length + ' en attente', absents().length && absents().length + ' hors ligne'].filter(Boolean).join(', ')})` : ''}</button>${en ? `<button class="btn" data-a="autoRetirer">${icon('exit-door')}Un joueur s’en va</button>` : ''}
    <button class="btn" data-a="partager">${icon('entry-door')}Inviter quelqu’un</button><button class="btn" data-a="menuSon">${icon('sound-on')}Son et musique</button><button class="btn" data-a="versSalon">${icon('campfire')}Arrêter et revenir au salon</button></div>`; }, buttons: [{ label: 'Fermer', a: 'closeDialog' }] });
A.menuSon = () => openDialog({ title: 'Son et musique', vue: () => `<div class="sons-dial">${sonReglages()}</div>`, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
// Les invités entendent les sons du village : ils suivent ce qui change à l'écran, jamais un rôle
function sonsPub(a, b) {
  const joue = k => Audio2.cue(k);
  if (b.phase === 'fin' && a.phase !== 'fin') return joue('victoire');
  if (b.phase !== 'jeu') return;
  if (a.pas !== b.pas) ({ nuit: () => joue('nuit'), dawn: () => joue('aube'), vote: () => joue('vote'), ours: () => b.ours && joue('ours') }[b.type] || (() => {}))();
  const up = p => (p.rev ? p.rev.cards.filter(c => c.u || c.h).length : 0);
  if (up(b) > (a.rev && b.rev && a.rev.id === b.rev.id ? up(a) : 0)) joue('mort');
  if (b.ev && b.ev.carte && !(a.ev && a.ev.carte)) joue('evenement');
  if ((b.coin && !a.coin) || (b.ev && b.ev.potion && b.ev.potion.coin && !(a.ev && a.ev.potion && a.ev.potion.coin))) joue('piece');
  if (b.eclair && b.vote && b.vote.stage === 'ouvert' && a.vote && a.vote.stage === 'attente') joue('pointez');
}
