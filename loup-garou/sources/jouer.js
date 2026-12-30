/* ═════════ Jouer sans narrateur : ce que le téléphone demande à chacun ═════════ */
// Pour chaque rôle : la question, le bouton une fois la cible touchée (n : prénoms), sa couleur, et le signe posé sur la cible
const DEMANDES = {
  voyante: { q: 'Touche quelqu’un pour voir sa carte.', b: n => 'Voir la carte ' + de(n), s: 'crystal-ball', c: 'bleu' },
  renard: { q: 'Touche quelqu’un : tu sentiras s’il y a un loup chez lui ou ses deux voisins.', b: n => 'Flairer ' + n, s: 'fox-head', c: 'orange', voisins: 1 },
  cupidon: { q: 'Touche deux personnes : elles tomberont amoureuses.', b: n => 'Unir ' + n, non: 'Pas cette nuit', s: 'hearts', c: 'rouge', ic: 'heart-wings' },
  enfant: { q: 'Touche ton modèle. S’il meurt, tu deviens loup.', b: n => 'Prendre ' + n + ' pour modèle', s: 'paw-print', c: 'bleu' },
  corbeau: { q: 'Touche quelqu’un : il aura deux voix de plus contre lui demain.', b: n => 'Accuser ' + n, s: 'raven', c: 'noir' },
  squatteur: { q: 'Touche la personne chez qui tu dors. Si elle est attaquée, tu meurs à sa place.', b: n => 'Dormir chez ' + n, s: 'entry-door', c: 'orange' },
  salvateur: { q: 'Touche quelqu’un : cette nuit, les loups ne pourront pas le tuer.', b: n => 'Protéger ' + n, s: 'shield', c: 'vert' },
  protecteur: { q: 'Les morts te donnent un pouvoir pour une seule nuit : touche quelqu’un à protéger des loups.', b: n => 'Protéger ' + n, s: 'shield', c: 'vert' },
  assassin: { q: 'Touche ta victime. Tu gagnes si tu restes seul en vie.', b: n => 'Tuer ' + n, s: 'hooded-assassin', c: 'rouge' },
  flute: { q: 'Touche deux personnes à charmer. Tu gagnes quand tous les vivants sont charmés.', b: n => 'Charmer ' + n, s: 'musical-notes', c: 'bleu' },
  gml: { q: 'Touche une deuxième victime, en plus de celle de la meute.', b: n => 'Dévorer ' + n, s: 'direwolf', c: 'rouge' },
  lgb: { q: 'Touche un loup à dévorer. La meute ne saura pas que c’est toi.', b: n => 'Dévorer ' + n, s: 'wolf-howl', c: 'rouge' },
};
const roleActe = k => ROLE[k] || { icon: 'shield', nom: 'Protecteur d’un soir' }; // les récompenses des morts ne sont pas des rôles
const COM_DIT = { voyante: 'Voir la carte de quelqu’un', salvateur: 'Protéger quelqu’un des loups', renard: 'Flairer trois voisins', corbeau: 'Deux voix de plus contre quelqu’un', cuisinier: 'Compter les paires de loups assis côte à côte' };
const de = n => (/^[aeiouyhâàéèêëîïôöûùœæ]/i.test(n) ? 'd’' : 'de ') + n;
const nomHote = () => { const j = OL.joueurs[OL.pub.hid]; return j ? j.nom : 'l’hôte'; };
const minuteur = fin => (fin ? `<div class="jr-minute" data-fin="${fin}">${fmtTime(fin - maintenant())}</div>` : ''); // rien en Temps libre
const prendre = (n, max) => { const c = OL.choix || (OL.choix = {}), L = c.L || (c.L = []); if (L.includes(n)) c.L = L.filter(x => x !== n); else if (max === 1) c.L = [n]; else if (L.length < max) L.push(n); else toast(`${max} au plus. Touche quelqu’un déjà choisi pour le retirer.`); };
A.pointer = d => { prendre(+d.n, +d.max || 1); render(); };
const choisis = () => (OL.choix && OL.choix.L) || [];
const rondChoix = (cands, max, signe, extra) => rondPub(Object.assign({ cands, max: max || 1, pris: choisis(), signe }, extra));
// Les gros boutons de pouvoir, dans l'esprit des potions de la V4
const gros = (ic, t, sous, attrs, cls, off) => `<button class="btn potion pv ${cls || ''}" ${attrs} ${off ? 'disabled' : ''}>${icon(ic)}<span>${esc(t)}${sous ? `<small>${esc(sous)}</small>` : ''}</span></button>`;
const agirAvec = v => `data-a="agir" data-v="${esc(JSON.stringify(v))}"`;
const btnPasser = txt => `<button class="btn small ghost" ${agirAvec(null)}>${esc(txt)}</button>`;
const petiteCarte = () => `<button class="btn small ghost" data-a="ouvrirCarte">${icon('card-play')}Ma carte</button>`;
const bas2 = (h, petits) => `<div class="jr-bas2">${h}<div class="petits">${petits}</div></div>`;
A.agir = d => { const pr = monPriv(); if (!pr || !pr.act) return; OL.choix = {}; envoyer({ act: { id: pr.act.id, v: JSON.parse(d.v) } }); };
A.opter = d => { (OL.choix || (OL.choix = {}))[d.k] = d.v; if (d.k === 'pow') OL.choix.L = []; render(); };
const enTete = (ic, petit, grand, fin, q, r) => `<div class="jr-tour">${icon(ic)}<div><small>${esc(petit)}</small><h1>${esc(grand)}</h1></div>${minuteur(fin)}</div>${q ? `<p class="jr-q">${esc(fr(q))}${r ? ` <button class="lien" data-a="voirRole" data-r="${r}">Mon rôle</button>` : ''}</p>` : ''}`;

/* ───────── Prévenir : ce qui arrive à un joueur s'affiche en grand, une fois ───────── */
function nouvelles(p, moi, pr) {
  if (!pr || !moi || p.phase !== 'jeu') return [];
  const L = [], plus = (id, ic, t, s) => L.push({ id: id + '', ic, t, s });
  if (!moi.a) { // une fois la carte retournée, et le dernier choix fait
    if (p.auto && !moi.o && !pr.choix && !(p.rev && p.rev.cards.some(c => c.n === moi.n && !c.u && !c.h)) && !enSursis(p).includes(moi.n)) plus('mort', 'tombstone', 'Tu es mort', 'Si vous vous parlez en vocal, coupe ton micro : les vivants ne doivent plus t’entendre. Tu peux suivre la partie, écrire aux autres morts' + (pr.mini ? (pr.mini.g ? ', et jouer pour aider ton camp.' : ', et jouer en attendant.') : '.'));
    return L;
  }
  if (pr.amour) plus('amour' + pr.amour, 'lovers', 'Tu es amoureux ' + de(nomPub(pr.amour)), 'Si l’un de vous meurt, l’autre meurt aussi. Et si l’un est loup et l’autre non, vous gagnez en restant les deux derniers.' + (p.auto ? ' Vous pouvez vous parler en secret chaque nuit.' : ''));
  if (pr.inf) plus('inf', 'werewolf', 'Tu as été infecté', 'Tu es maintenant un loup, et le village ne le sait pas. Tu gardes ton pouvoir, et tu chasses avec la meute dès la nuit prochaine.');
  if (pr.conv) plus('conv', 'wolf-head', 'Tu deviens loup', `${pr.mod ? nomPub(pr.mod) + ', ton modèle, est mort. ' : 'Ton modèle est mort. '}Tu chasses avec la meute dès la nuit prochaine.`);
  if (pr.charme) plus('charme', 'musical-notes', 'Tu es charmé', `Le Joueur de flûte t’a ensorcelé${pr.charme.length ? ', avec ' + listePub(pr.charme) : ''}. Il gagne quand tous les vivants sont charmés.`);
  (pr.vu || []).filter(v => v.k === 'c').forEach(v => plus('c' + v.t, 'chef-toque', v.p > 1 ? `${v.p} paires de loups` : v.p ? 'Une paire de loups' : 'Aucune paire de loups', v.p ? 'Des loups sont assis côte à côte autour du feu.' : 'Aucun loup n’est assis à côté d’un autre loup.'));
  return L;
}
const nouvelle = (p, moi, pr) => (p.auto ? nouvelles(p, moi, pr).find(x => !OL.lu.includes(x.id)) : null);
let nouvelleVue = { id: null, t: 0 };
function hNouvelle(p, moi, pr) {
  const x = nouvelle(p, moi, pr); if (!x) return '';
  if (nouvelleVue.id !== x.id) nouvelleVue = { id: x.id, t: Date.now() };
  return `<div class="jr-annonce ${x.id.startsWith('amour') ? 'coeur' : ''}" role="alertdialog" aria-label="${esc(x.t)}"><div class="jr-annonce-in">${icon(x.ic)}<h1>${esc(x.t)}</h1><p>${esc(fr(x.s))}</p></div><button class="btn primary big" data-a="compris" data-id="${esc(x.id)}">J’ai compris</button></div>`;
}
A.compris = d => { if (nouvelleVue.id === d.id && Date.now() - nouvelleVue.t < 700) return; OL.lu.push(d.id); garderSession(); render(); majChat(); }; // pas de fermeture par un doigt déjà en route
// Avec un narrateur, on est côte à côte : tout le monde a le même encart au matin, à lire en cachette
function hNouvellesCachees(p, moi, pr) {
  const L = nouvelles(p, moi, pr);
  return `<div class="tient mini" data-tient="1" role="button" tabindex="0" aria-label="Maintenir pour lire ce que la nuit a changé pour toi"><div class="dos"><b>La nuit a-t-elle changé quelque chose pour toi ?</b><span>Maintiens le doigt pour lire en cachette.</span></div><div class="front">${L.length ? L.map(x => `<div class="sais">${icon(x.ic)}<span>${esc(x.t)}. ${esc(fr(x.s))}</span></div>`).join('') : `<div class="sais">${icon('check-mark')}<span>Rien n’a changé pour toi.</span></div>`}</div></div>`;
}

/* ───────── La nuit ───────── */
function nuitAuto(p, moi, pr) {
  const act = pr && pr.act, carte = `<button class="btn" data-a="ouvrirCarte">${icon('card-play')}Ma carte</button>`, amour = pr && pr.can && pr.can.a ? hDiscussion('a', 'Avec ' + nomPub(pr.amour)) : '';
  if (!moi.a) return { corps: `<div class="jr-nuit basse"><div class="lune">${icon('tombstone')}</div>${tete('Nuit ' + p.nuit, 'Tu es mort. La nuit se joue sans toi.')}</div>${hMini(pr)}${hDiscussion('m', 'Entre morts')}`, bas: carte };
  if (act && act.k === 'loups') return acteLoups(p, moi, act);
  if (act && !act.fait && !(OL.envoi.act && OL.envoi.act.id === act.id)) return acteJoueur(p, moi, act);
  if (pr && pr.dort) return { corps: `<div class="jr-nuit ${amour ? 'basse' : ''}"><div class="lune">${icon('sleepy')}</div>${tete('Tu dors trop bien', 'Des loups morts t’ont jeté un sort : ton pouvoir ne marche pas cette nuit. Il reviendra demain.')}</div>${amour}`, bas: carte };
  const res = pr && pr.res;
  if (res) return { corps: `<div class="jr-res">${resultat(p, res)}</div><p class="attente">Attends l’aube. Les autres terminent leur nuit.</p>${amour}`, bas: carte };
  const r = pr ? pr.r : null, agit = pr && (CALLS.some(c => c.role === r && c.key !== 'juge') || WOLF_ROLES.has(r) || pr.meute || pr.inf || pr.conv);
  return { corps: `<div class="jr-nuit ${amour ? 'basse' : ''}"><div class="lune">${icon('wolf-howl')}</div>${tete('Nuit ' + p.nuit, act ? 'C’est noté.' : agit ? 'Le village dort. Quand ce sera à toi, l’écran changera tout seul.' : `Tu n’as rien à faire cette nuit. Attends l’aube.`)}</div>${amour}`, bas: carte };
}
const oui = L => listePub(L);
function resultat(p, r) {
  const v = r.v, x = r.r, dit = (ic, t, s) => `<div class="jr-centre"><div class="gros-ico">${icon(ic)}</div></div>${tete(t, s)}`;
  const vu = q => q.b ? dit('crystal-ball', 'Du brouillard', `Quelque chose te cache la carte ${de(nomPub(q.n))} cette nuit.`) : `${tete(nomPub(q.n), 'est ' + roleFull(q.r))}<div class="jr-centre">${gameCard(q.r, { size: 'lg' })}</div>`;
  const flair = q => `<div class="jr-centre"><div class="gros-ico ${q.ok ? 'ours' : ''}">${icon('fox-head')}</div></div>${tete(q.ok ? 'Ça sent le loup' : 'Aucun loup', q.ok ? `Il y a au moins un loup parmi ${oui(q.L)}.` : `Ni loup chez ${oui(q.L)}. Tu perds ton flair.`)}`;
  if (r.k === 'soeurs' || r.k === 'freres') return dit(ROLE[r.k].icon, 'Bonne nuit', 'Vous vous êtes reconnus.');
  if (r.k === 'loups') return v == null ? dit('wolf-howl', 'Personne', 'La meute n’a pas choisi de victime.') : dit('wolf-head', nomPub(v), 'La meute a choisi sa victime.');
  if (r.k === 'sorciere') return dit(v.p != null ? 'poison-bottle' : v.s != null ? 'health-potion' : 'witch-face', 'C’est fait', [v.s != null && `Tu sauves ${nomPub(v.s)}.`, v.p != null && `Tu empoisonnes ${nomPub(v.p)}.`].filter(Boolean).join(' ') || 'Tu gardes tes potions.');
  if (r.k === 'voleur') return v ? `${tete('Ta nouvelle carte', roleFull(v))}<div class="jr-centre">${gameCard(v, { size: 'lg' })}</div>` : dit('robber-mask', 'C’est noté', 'Tu gardes ta carte de Voleur.');
  if (r.k === 'chienloup') return v ? dit('wolf-head', 'Tu es un loup', 'Tu chasses avec la meute dès cette nuit.') : dit('sitting-dog', 'Tu es villageois', 'Tu restes fidèle au village.');
  if (r.k === 'ipdl') return dit('werewolf', v ? 'Infecté' : 'C’est noté', v ? 'Ta victime rejoindra la meute au matin.' : 'Tu gardes ton pouvoir.');
  if (v == null) return dit(roleActe(r.k).icon, 'C’est noté', 'Tu passes ton tour cette nuit.');
  if (r.k === 'voyante') return vu(x);
  if (r.k === 'renard') return flair(x);
  if (r.k === 'comedien') return x ? (v.k === 'voyante' ? vu(x) : flair(x)) : dit(ROLE[v.k].icon, 'C’est joué', `Tu as joué ${roleFull(v.k)}${v.k === 'cuisinier' ? ' : tu auras la réponse au matin' : ' sur ' + nomPub(v.n)}.`);
  if (r.k === 'gitane') return dit('candle-flame', 'C’est noté', `Demain, ${nomPub(v.n)} posera ta question aux morts.`);
  const T = { cupidon: L => `${oui(L)} sont amoureux. Ils viennent d’être prévenus.`, enfant: n => `Ton modèle est ${nomPub(n)}.`, corbeau: n => `${nomPub(n)} aura deux voix de plus contre lui demain.`, squatteur: n => `Tu dors chez ${nomPub(n)}.`, salvateur: n => `Tu veilles sur ${nomPub(n)} jusqu’au matin.`, protecteur: n => `Tu veilles sur ${nomPub(n)} jusqu’au matin.`,
    assassin: n => `Tu as visé ${nomPub(n)}.`, flute: L => `Tu as charmé ${oui(L)}.`, gml: n => `Tu dévores aussi ${nomPub(n)}.`, lgb: n => `Tu dévores ${nomPub(n)}.` };
  return dit((DEMANDES[r.k] || {}).s || roleActe(r.k).icon, 'C’est noté', T[r.k] ? T[r.k](v) : '');
}
const voisinsPub = n => { const V = OL.pub.seats.filter(x => x.a).map(x => x.n), i = V.indexOf(n), N = V.length; return [...new Set([V[(i + 1) % N], V[(i - 1 + N) % N]])].filter(x => x !== n); };
function acteJoueur(p, moi, a) {
  const C = OL.choix || {}, L = choisis(), qui = L.length ? oui(L) : '', r = roleActe(a.k), T = q => enTete(r.icon, r.nom ? 'Cette nuit, tu es' : 'Tu es', r.nom || roleFull(a.k), a.fin, q, r.nom ? '' : a.k), D = DEMANDES[a.k];
  if (D) {
    const max = a.max || 1, besoin = a.k === 'cupidon' ? 2 : 1, manque = besoin === 2 && L.length === 1, pret = L.length >= besoin;
    return { corps: T(D.q) + rondChoix(a.c, max, D.s, D.voisins && L.length ? { autour: voisinsPub(L[0]) } : {}),
      bas: bas2(gros(D.ic || r.icon, pret ? D.b(qui) : manque ? `${nomPub(L[0])} et qui d’autre ?` : besoin === 2 ? 'Choisis deux personnes' : 'Choisis quelqu’un', pret ? '' : 'touche dans le cercle', agirAvec(max > 1 ? L : L[0]), D.c, !pret), (a.oblige ? '' : btnPasser(D.non || 'Personne cette nuit')) + petiteCarte()) };
  }
  switch (a.k) {
    case 'voleur': return { corps: `${T(a.force ? 'Il y a deux loups au centre : tu dois en prendre un.' : 'Voici les deux cartes du centre. Tu peux en échanger une contre la tienne.')}<div class="centre-cartes">${a.cartes.map((c, i) => `<button class="carte-choix ${C.v === String(i) ? 'sel' : ''}" data-a="opter" data-k="v" data-v="${i}">${gameCard(c, { size: 'md' })}</button>`).join('')}</div>`,
      bas: bas2(gros('robber-mask', C.v != null ? 'Prendre ' + roleName(a.cartes[+C.v]) : 'Choisis une carte', C.v != null ? '' : 'touche l’une des deux', agirAvec(C.v != null ? a.cartes[+C.v] : null), 'bleu', C.v == null), (a.force ? '' : btnPasser('Garder ma carte')) + petiteCarte()) };
    case 'chienloup': return { corps: T('Choisis ton camp pour toute la partie. Personne ne le saura.') + `<div class="jr-deux">${gros('sitting-dog', 'Rester villageois', 'tu gagnes avec le village', agirAvec(0), 'vert')}${gros('wolf-head', 'Devenir loup', 'tu chasses avec la meute', agirAvec(1), 'rouge')}</div>`, bas: petiteCarte() };
    case 'ipdl': return { corps: T(`La meute a choisi ${nomPub(a.vict)}. Une seule fois dans la partie, tu peux transformer la victime en loup au lieu de la tuer.`) + `<div class="jr-deux">${gros('werewolf', 'Infecter ' + nomPub(a.vict), 'il survit et devient loup', agirAvec(1), 'rouge')}${gros('death-skull', 'Le laisser mourir', 'tu gardes ton pouvoir', agirAvec(0), 'noir')}</div>`, bas: petiteCarte() };
    case 'soeurs': case 'freres': return { corps: T(a.k === 'soeurs' ? 'Voici ta sœur. Parlez-vous en secret, puis touche « J’ai fini ».' : 'Voici tes frères. Parlez-vous en secret, puis touche « J’ai fini ».') + hDiscussion(a.k[0], 'Entre vous') + rondPub(), bas: bas2(gros('check-mark', 'J’ai fini', '', agirAvec(1), 'vert'), petiteCarte()) };
    case 'comedien': {
      const k = C.pow, cands = (a.c || []).filter(n => k !== 'voyante' || n !== moi.n), pret = k === 'cuisinier' || (k && L.length), Dk = DEMANDES[k];
      if (!k) return { corps: T('Choisis le pouvoir que tu joues cette nuit. Chacun ne sert qu’une fois.') + `<div class="jr-deux">${a.pow.map(x => gros(ROLE[x].icon, roleName(x), COM_DIT[x], `data-a="opter" data-k="pow" data-v="${x}"`, (DEMANDES[x] || {}).c || 'orange')).join('')}</div>`, bas: bas2('', btnPasser('Aucun cette nuit') + petiteCarte()) };
      return { corps: T(Dk ? `Tu joues ${roleName(k)}. ${Dk.q}` : 'Tu sauras au matin combien de paires de loups sont assises côte à côte.') + (Dk ? rondChoix(cands, 1, Dk.s, Dk.voisins && L.length ? { autour: voisinsPub(L[0]) } : {}) : ''),
        bas: bas2(gros(ROLE[k].icon, !Dk ? 'Compter les paires' : pret ? Dk.b(qui) : 'Choisis quelqu’un', pret ? '' : 'touche dans le cercle', agirAvec({ k, n: L[0] }), Dk ? Dk.c : 'orange', !pret), `<button class="btn small ghost" data-a="opter" data-k="pow" data-v="">Autre pouvoir</button>` + btnPasser('Aucun')) };
    }
    case 'gitane': return C.q ? { corps: T(`« ${QUESTION[C.q].q} » Touche le Spirite : il posera cette question demain, devant tout le monde.`) + rondChoix(a.c, 1, 'candle-flame'),
        bas: bas2(gros('candle-flame', L.length ? 'Confier à ' + qui : 'Choisis le Spirite', L.length ? '' : 'touche dans le cercle', agirAvec({ q: C.q, n: L[0] }), 'bleu', !L.length), `<button class="btn small ghost" data-a="opter" data-k="q" data-v="">Autre question</button>` + petiteCarte()) }
      : { corps: T('Choisis une question. Les morts y répondront par oui ou non, demain matin.') + `<div class="questions">${a.q.map(q => `<button class="chip" data-a="opter" data-k="q" data-v="${q}">${esc(fr(QUESTION[q].q))}</button>`).join('')}</div>`, bas: bas2('', btnPasser('Pas cette nuit') + petiteCarte()) };
    case 'sorciere': {
      const s = C.s ? +C.s : null, tue = C.tue === '1' && a.mort, m = tue && L.length ? L[0] : null, rien = s === null && m === null;
      const vie = !a.vie ? gros('health-potion', 'Potion de vie', 'déjà utilisée', '', 'used', true) : !a.vict.length ? gros('health-potion', 'Sauver', 'personne n’est attaqué', '', 'life', true)
        : a.vict.map(n => gros('health-potion', (s === n ? 'Sauvé : ' : 'Sauver ') + nomPub(n), s === n ? 'touche pour annuler' : 'potion de vie', `data-a="opter" data-k="s" data-v="${s === n ? '' : n}"`, 'life' + (s === n ? ' on' : ''))).join('');
      const mort = !a.mort ? gros('poison-bottle', 'Potion de mort', 'déjà utilisée', '', 'used', true) : gros('poison-bottle', m !== null ? 'Tuer ' + nomPub(m) : 'Tuer', tue ? 'touche pour annuler' : 'potion de mort', `data-a="poison" data-v="${tue ? '' : 1}"`, 'death' + (tue ? ' on' : ''));
      return { corps: T(a.vict.length ? `Cette nuit, les loups attaquent ${oui(a.vict)}. Chaque potion ne sert qu’une fois dans la partie.` : 'Cette nuit, les loups n’attaquent personne. Chaque potion ne sert qu’une fois dans la partie.') + `<div class="potions">${vie}${mort}</div>` + (tue ? `<p class="jr-q">Touche la personne à empoisonner.</p>${rondChoix(a.c, 1, 'poison-bottle')}` : ''),
        bas: bas2(gros('check-mark', rien ? 'Garder mes potions' : 'Valider', rien ? 'ne rien faire cette nuit' : [s !== null && 'sauver ' + nomPub(s), m !== null && 'tuer ' + nomPub(m)].filter(Boolean).join(' et '), agirAvec({ s, p: m }), rien ? 'noir' : 'vert', tue && m === null), petiteCarte()) };
    }
  }
  return { corps: T('') + rondPub(), bas: petiteCarte() };
}
A.poison = d => { (OL.choix || (OL.choix = {})).tue = d.v; OL.choix.L = []; render(); };
// Les loups voient en direct qui vise qui, et la nuit avance dès qu'ils sont tous d'accord
function acteLoups(p, moi, a) {
  const V = Object.assign({}, a.vise), e = OL.envoi.act, mien = e && e.id === a.id ? e.v : V[moi.n] || null, voix = {}, meute = (OL.priv.meute || []).filter(n => (p.seats.find(x => x.n === n) || {}).a); if (mien) V[moi.n] = mien;
  const ens = Object.entries(V).filter(x => x[1]); ens.forEach(([, v]) => { voix[v[0]] = (voix[v[0]] || 0) + 1; });
  const n = mien && mien[0], ok = mien && mien[1];
  return { corps: enTete('wolf-howl', meute.length ? 'Avec ' + oui(meute) : 'Seul cette nuit', meute.length ? 'La meute chasse' : 'Tu chasses', a.fin, meute.length ? 'Touchez votre victime. Il faut être tous d’accord, sinon la majorité décide.' : 'Touche ta victime.') +
      (OL.priv.aide ? `<div class="info">${icon('tombstone')} <b>${esc(RECOMPENSES[OL.priv.aide].nom)}.</b> ${esc(RECOMPENSES[OL.priv.aide].d)}</div>` : '') +
      rondPub({ cands: a.c, max: 1, pris: n ? [n] : [], badge: meute.length ? voix : {}, agir: 'viser', signe: 'wolf-head' }) +
      (meute.length && ens.length ? `<div class="chips centre">${ens.map(([x, v]) => `<span class="chip mini">${esc(+x === moi.n ? 'Toi' : nomPub(+x))} : ${esc(nomPub(v[0]))}${v[1] ? icon('check-mark') : ''}</span>`).join('')}</div>` : '') + (meute.length ? hDiscussion('l', 'Entre loups') : ''),
    bas: bas2(gros(ok ? 'check-mark' : 'wolf-head', ok ? (meute.length ? 'Tu as validé ' : 'C’est noté : ') + nomPub(n) : n ? 'Dévorer ' + nomPub(n) : 'Choisis une victime', ok ? 'touche quelqu’un d’autre pour changer' : n ? '' : 'touche dans le cercle', 'data-a="viserOk"', 'rouge', !n || ok), (meute.length ? `<button class="btn small ghost" data-a="chatOuvrir" data-c="l" data-f="1">${icon('talk')}Parler</button>` : '') + petiteCarte()) };
}
A.viser = d => { const a = monPriv() && monPriv().act; if (a && a.k === 'loups') envoyer({ act: { id: a.id, v: [+d.n, 0] } }); };
A.viserOk = () => { const a = monPriv() && monPriv().act, e = OL.envoi.act; if (a && a.k === 'loups') { const v = e && e.id === a.id ? e.v : a.vise[moiPub().n]; if (v) envoyer({ act: { id: a.id, v: [v[0], 1] } }); } };

/* ───────── Choix en plein jour : Chasseur, Capitaine, Bouc, pacte, potion (avec ou sans narrateur) ───────── */
function choixJour(p, moi, c) {
  const vifs = p.seats.filter(x => x.a).map(x => x.n), autres = vifs.filter(n => n !== moi.n), L = choisis(), qui = L.length ? oui(L) : '', trancher = v => `data-a="trancher" data-id="${c.id}" data-v="${esc(JSON.stringify(v))}"`;
  const petit = (t, v) => `<button class="btn small ghost" ${trancher(v)}>${esc(t)}</button>`;
  if (OL.envoi.choix && OL.envoi.choix.id === c.id) return { corps: `${tete('C’est noté', p.auto ? 'La partie reprend.' : 'Le narrateur s’occupe de la suite.')}${rondPub()}` };
  switch (c.k) {
    case 'chasseur': return { cls: 'chasse', corps: `<div class="jr-fusil">${icon('musket')}</div>` + enTete('crosshair', 'Tu es mort, mais tu es', 'Chasseur', c.fin, 'Il te reste une balle. Vise quelqu’un, puis tire : il meurt avec toi.') + rondChoix(autres, 1, 'crosshair'),
      bas: bas2(gros('musket', qui ? 'Tirer sur ' + qui : 'Vise quelqu’un', qui ? '' : 'touche dans le cercle', trancher({ t: L[0] }), 'rouge tir', !qui), p.auto ? petit('Ne pas tirer', { t: 0 }) : '') };
    case 'capitaine': return { corps: enTete('crown', 'Tu étais', 'Capitaine', c.fin, 'Avant de partir, touche la personne qui prend ta place.') + rondChoix(autres, 1, 'crown'), bas: bas2(gros('crown', qui ? 'Nommer ' + qui : 'Choisis ton successeur', qui ? '' : 'touche dans le cercle', trancher({ t: L[0] }), 'orange', !qui), '') };
    case 'bouc': return { corps: enTete('goat', 'Égalité : tu es', 'Bouc émissaire', c.fin, 'Tu meurs à la place des autres. Touche tous ceux qui auront le droit de voter demain.') + rondChoix(vifs, 99, 'vote'), bas: bas2(gros('vote', L.length ? `${plural(L.length, 'votant', 'votants')} demain` : 'Choisis les votants', L.length ? qui : 'touche dans le cercle', trancher({ L }), 'orange', !L.length), petit('Tout le monde votera', { L: vifs })) };
    case 'pacte': return { corps: enTete('devil-mask', 'Le village veut t’éliminer', 'Le Diable te parle', c.fin, 'Pactise, et tu survis. Mais si ton camp perd, tu es exclu de la partie suivante.') + `<div class="jr-deux">${gros('devil-mask', 'Pactiser', 'tu survis aujourd’hui', trancher({ t: 1 }), 'rouge')}${gros('tombstone', 'Refuser', 'tu meurs dignement', trancher({ t: 0 }), 'noir')}</div>` };
    case 'potion': return { corps: enTete('standing-potion', 'Tu trouves', 'Une potion', c.fin, 'Touche la personne qui la boit : toi, ou quelqu’un d’autre. Une pièce décidera entre la vie et la mort.') + rondChoix(vifs, 1, 'standing-potion'), bas: bas2(gros('standing-potion', !qui ? 'Qui boit ?' : L[0] === moi.n ? 'Boire la potion' : 'La donner à ' + qui, qui ? '' : 'touche dans le cercle', trancher({ t: L[0] }), 'bleu', !qui), '') };
  }
  return { corps: rondPub() };
}
A.trancher = d => { OL.choix = {}; envoyer({ choix: Object.assign({ id: d.id }, JSON.parse(d.v)) }); };
// Le tir du Chasseur, vu et entendu par tout le monde
const COUP_MS = 1900;
function coupDeFeu(t) { S.ui.coup = Object.assign({ fin: Date.now() + COUP_MS }, t); if (OL.pub.auto && !hote()) Audio2.cue('tir'); try { navigator.vibrate([60, 40, 160]); } catch (e) {} setTimeout(render, COUP_MS + 40); }
function hCoup() { const c = S.ui.coup; return c && c.fin > Date.now() && OL.pub.seats ? `<div class="jr-coup" aria-live="assertive"><div class="eclat"></div>${icon('musket')}<p><b>${esc(nomPub(c.de))}</b> tire sur <b>${esc(nomPub(c.n))}</b></p></div>` : ''; }

/* ───────── En attente de… ───────── */
const ATTENTES = { capitaine: ', le Capitaine', chasseur: ', le Chasseur', bouc: ', le Bouc émissaire', pacte: ', face au Diable', potion: ', qui a trouvé la potion' };
function attenteTexte(p) { const w = p && p.attend; return !w ? '' : w.k === 'secret' ? 'Un instant, quelqu’un doit faire un choix' : `En attente ${de(nomPub(w.n))}${ATTENTES[w.k] || ''}`; }
const hAttente = (p, moi) => (p.attend && !(moi && p.attend.n === moi.n) ? `<div class="jr-attend">${icon('hourglass')}<span>${esc(attenteTexte(p))}</span></div>` : '');
// Quand il ne manque plus que quelques personnes, on dit qui
const manquants = (L, moi) => { const M = L.filter(n => n !== moi.n); return M.length && M.length <= 3 ? ` En attente ${de(listePub(M))}.` : ''; };

/* ───────── Le jour ───────── */
A.refaire = d => envoyer({ refaire: d.id });
A.pretAVoter = () => envoyer({ pret: OL.pub.gid + ':' + OL.pub.pas });
const lienHote = '<button class="lien discret" data-a="commandes">commandes de l’hôte</button>';
function jourAuto(p, moi, pr) { // s'ajoute à l'écran de jour habituel
  let h = '', bas = null; const h0 = hote(), mene = h0 ? 'toi' : nomHote();
  if (p.morts && !p.indice) h += `<div class="info">${icon('tombstone')} ${esc(p.morts)}</div>`;
  if (p.indice) h += `<div class="indice"><b>Indice des morts</b><p>Il y a au moins un loup parmi ces quatre.</p><div class="chips centre">${p.indice.map(n => `<span class="chip mini">${esc(nomPub(n))}</span>`).join('')}</div></div>`.replace('ces quatre', p.indice.length === 4 ? 'ces quatre' : 'eux');
  if (p.refaire) { const dit = OL.envoi.refaire === p.refaire.id, vote = p.vote && p.vote.voters.includes(moi.n); h += `<div class="jr-deux">${vote ? gros('cycle', dit ? 'Tu veux refaire le vote' : 'Refaire le vote', `${p.refaire.n} sur ${p.refaire.sur} nécessaires`, `data-a="refaire" data-id="${p.refaire.id}"`, 'bleu', dit) : `<div class="info">Deuxième chance : ${p.refaire.n} sur ${p.refaire.sur} veulent refaire le vote.</div>`}${minuteur(p.refaire.fin)}</div>`; }
  if (!moi.a && !(p.vote && p.vote.stage === 'ouvert' && p.vote.mo && p.vote.mo.includes(moi.n))) h += hMini(pr); // d'abord le vote des morts
  if (p.verdict) h += `<div class="info">${esc(p.verdict)}</div>`;
  if (pr && pr.juge && moi.a) h += OL.envoi.juge === pr.juge ? `<div class="info">${icon('gavel')} Il y aura un deuxième vote.</div>` : `<div class="jr-deux">${gros('gavel', 'Exiger un 2e vote', 'pouvoir du Juge, une seule fois', `data-a="demanderVote" data-id="${pr.juge}"`, 'noir')}</div>`;
  if (p.type === 'dusk' && p.libre) h += `<p class="attente">${h0 ? `Tu fais tomber la nuit quand tu veux, dans les ${lienHote}` : `${esc(mene)} fera tomber la nuit. Vous pouvez encore parler.`}</p>`;
  if (p.type === 'debat') {
    const pret = p.prets.includes(moi.n) || OL.envoi.pret === p.gid + ':' + p.pas, n = p.prets.length;
    h += p.libre ? `<p class="attente">Temps libre. ${n > 1 ? n + ' joueurs sont prêts' : n ? 'Un joueur est prêt' : 'Personne n’est encore prêt'} à voter. ${h0 ? `Tu ouvres le vote dans les ${lienHote}` : esc(mene) + ' ouvrira le vote.'}</p>` : `<p class="attente">${n} sur ${p.quota} prêts à voter${n >= p.quota ? '. Le vote commence.' : ''}</p>`;
    bas = `<button class="btn primary big" data-a="chatOuvrir" data-c="v" data-f="1">${icon('talk')}${moi.a ? 'Parler' : 'Lire'}</button>${moi.a ? `<button class="btn small" data-a="pretAVoter" ${pret ? 'disabled' : ''}>${pret ? 'Prêt' : 'Prêt à voter'}</button>` : `<button class="btn small" data-a="chatOuvrir" data-c="m" data-f="1">Entre morts</button>`}<button class="btn small ghost" data-a="ouvrirCarte" aria-label="Ma carte">${icon('card-play')}</button>`;
  }
  return { h, bas };
}
// En haut de l'écran : pause, ou l'appareil qui fait tourner la partie ne répond plus
function alerteAuto(p) {
  if (p.pause) return `<div class="jr-alerte">Partie en pause</div>`;
  const j = OL.joueurs[p.hid];
  if (!hote() && j && j.en === false) return `<div class="jr-alerte">On attend le retour ${esc(de(j.nom))} : son téléphone fait tourner la partie.</div>`;
  return '';
}

/* ───────── L'hôte : robots, rythme, menu ───────── */
function ajouteRobot() {
  const pris = S.players.map(p => p.name), nom = shuffled(NOMS_ROBOTS).find(n => !pris.some(x => norm(x) === norm(n))) || 'Robot';
  S.players.push({ id: 'R' + uid(), name: nomLibre(nom, pris), local: true, robot: true });
}
A.ajouterRobot = () => { if (S.players.length >= MAXJ) return; ajouteRobot(); Store.save(); publierBientot(); render(); };
A.retirerRobots = () => { S.players = S.players.filter(p => !p.robot); Store.save(); publierBientot(); render(); };
A.setRythme = d => { S.setup.rythme = d.r; apresReglage(); };
const absents = () => (enJeu() ? S.game.seats.filter(horsLigne) : []), aVoir = () => S.attente.length + absents().length;
A.menuHote = () => openDialog({ title: Tavlo.actif ? 'Menu' : `Partie ${OL.code}`, vue: () => {
  const T = Tavlo.actif, en = enJeu() && S.game.auto;
  return `<div class="menu-list">${en ? `<button class="btn" data-a="commandes">${icon('hourglass')}Commandes de l’hôte</button>` : ''}
    <button class="btn" data-a="gens">${icon('three-friends')}Joueurs${aVoir() ? ` (${[S.attente.length && S.attente.length + ' en attente', absents().length && absents().length + ' hors ligne'].filter(Boolean).join(', ')})` : ''}</button>${en ? `<button class="btn" data-a="autoRetirer">${icon('exit-door')}Un joueur s’en va</button>` : ''}
    ${T ? `<button class="btn" data-a="reglages">${icon('cog')}Réglages</button>` : `<button class="btn" data-a="passerHote">${icon('crown')}Changer d’hôte</button><button class="btn" data-a="partager">${icon('entry-door')}Inviter quelqu’un</button>`}<button class="btn" data-a="photo">${icon('photo-camera')}Ma photo</button><button class="btn" data-a="menuSon">${icon('sound-on')}Son et musique</button>${T ? `<button class="btn" data-a="settings">${icon('card-play')}Images des cartes</button>` : ''}${T && !en ? '' : `<button class="btn" data-a="versSalon">${icon('campfire')}${T ? 'Arrêter la partie' : 'Arrêter et revenir au salon'}</button>`}</div>`; }, buttons: [{ label: 'Fermer', a: 'closeDialog' }] });
/* Les commandes de l'hôte, au second plan : un lien discret en bas de l'écran ou le menu, puis un appui long */
const maintien = (a, t, cls, attrs) => `<button class="btn maintien ${cls || ''}" data-hold="${a}" ${attrs || ''}><i></i><span>${esc(t)}</span></button>`;
A.commandes = () => { if (enJeu() && S.game.auto) openDialog({ title: 'Commandes de l’hôte', cls: 'commandes', vue: () => {
  if (!enJeu()) return '<p>La partie est finie.</p>';
  const g = S.game, a = g.auto, E = etapeHote(), chrono = (g.prompts[0] || a.choix || a).fin;
  return `<p>${esc(E.etat)}</p>${maintien('autoPasser', E.bouton, 'primary big', `data-sur="${esc(E.id)}"`)}<p class="muted">Garde le doigt appuyé une seconde.</p>
    <div class="row centre">${maintien('autoPause', a.pause ? 'Reprendre' : 'Pause', 'small')}${chrono && !a.pause ? maintien('autoPlus', '+ 1 minute', 'small') : ''}</div>`; }, buttons: [{ label: 'Fermer', a: 'closeDialog' }] }); };
const hHote = p => { const l = p.libre && ['dist', 'debat', 'vote', 'capitaine', 'dusk'].includes(p.type); return `<button class="lien discret" data-a="commandes">Commandes de l’hôte${l ? ' : ' + esc(etapeHote().bouton.toLowerCase()) : ''}</button>`; };
// Appui long : le bouton se remplit, et rien ne se redessine pendant ce temps
let appui = null; const APPUI_MS = 900;
function lacherAppui() { if (!appui) return; clearTimeout(appui.t); appui.el.classList.remove('appuie'); appui = null; }
function appuyer(el) {
  lacherAppui(); S.ui.tient = true; el.classList.add('appuie');
  appui = { el, t: setTimeout(() => { const d = Object.assign({}, el.dataset); lacherAppui(); S.ui.tient = false; try { navigator.vibrate(40); } catch (e) {} A[d.hold](d); render(); }, APPUI_MS) };
}
document.addEventListener('pointerdown', e => { const el = e.target.closest('[data-hold]'); if (el && e.button === 0) appuyer(el); });
document.addEventListener('pointermove', e => { if (appui && !(document.elementFromPoint(e.clientX, e.clientY) || document.body).closest('[data-hold]')) { lacherAppui(); lacher(); } });
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, lacherAppui);
document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('[data-hold]'); if (el && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!appui && !e.repeat) appuyer(el); } });
document.addEventListener('keyup', lacherAppui);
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
