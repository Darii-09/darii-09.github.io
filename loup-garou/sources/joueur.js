/* ═════════ L'écran d'un joueur ═════════ */
const moiPub = () => { const p = OL.pub; return p && p.seats ? p.seats.find(x => x.id === OL.uid) : null; };
const nomPub = n => { const x = OL.pub.seats.find(y => y.n === n); return x ? x.name : '?'; };
const listePub = L => { const t = L.map(nomPub); return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]; };
const local = t => t - (window.Net ? Net.decalage() : 0); // heure du serveur → heure de ce téléphone

/* ───────── Ma carte ───────── */
// Même contenu pour le téléphone du joueur et pour l'appareil du narrateur (joueur sans téléphone)
function maCarteHtml(p, nom) {
  const r = ROLE[p.r], L = [], et = a => a.map(nom).join(', ');
  if (p.inf) L.push(['werewolf', 'Tu as été infecté : tu es maintenant un Loup-Garou. Tu gardes ton pouvoir et tu te réveilles avec les loups.']);
  if (p.conv) L.push(['wolf-head', 'Ton modèle est mort : tu es maintenant un Loup-Garou. Tu te réveilles avec les loups.']);
  if (p.vol) L.push(['robber-mask', 'Tu as échangé ta carte de Voleur contre celle-ci.']);
  if (p.cl != null) L.push([p.cl ? 'wolf-head' : 'farmer', p.cl ? 'Tu as choisi le camp des loups.' : 'Tu as choisi le camp du village.']);
  if (p.meute && p.meute.length) L.push(['wolf-howl', `Les autres loups : ${et(p.meute)}.`]);
  if (p.meute && !p.meute.length) L.push(['wolf-howl', 'Tu es le seul loup.']);
  if (p.fam && p.fam.length) L.push(['two-shadows', `${p.r === 'soeurs' ? 'Ta sœur' : 'Tes frères'} : ${et(p.fam)}.`]);
  if (p.amour) L.push(['hearts', `Tu es amoureux de ${nom(p.amour)}. Si l’un de vous meurt, l’autre meurt aussi.`]);
  if (p.charme) L.push(['musical-notes', p.charme.length ? `Tu es charmé, avec ${et(p.charme)}.` : 'Tu es charmé.']);
  if (p.mod) L.push(['paw-print', `Ton modèle : ${nom(p.mod)}.`]);
  if (p.pow) L.push(['drama-masks', p.pow.length ? `Pouvoirs qui te restent : ${p.pow.map(roleName).join(', ')}.` : 'Tu as utilisé tous tes pouvoirs.']);
  (p.vu || []).forEach(v => L.push(v.k === 'v' ? ['crystal-ball', `Nuit ${v.t} : ${nom(v.n)} est ${roleFull(v.r)}.`] : v.k === 'r' ? ['fox-head', `Nuit ${v.t} : ${et(v.L)}, ${v.ok ? 'il y a un loup parmi eux' : 'aucun loup'}.`] : v.k === 'n' ? ['raise-zombie', `Nuit ${v.t} : ${nom(v.n)} était ${roleFull(v.r)}.`] : ['chef-toque', `Nuit ${v.t} : ${v.p > 1 ? v.p + ' paires' : v.p + ' paire'} de loups côte à côte.`]));
  return `<div class="ma-carte">${gameCard(p.r, { size: 'lg' })}<div class="ma-carte-txt"><div class="present-camp">${esc(campLabel(r))}</div>
    ${L.map(x => `<div class="sais">${icon(x[0])}<span>${esc(x[1])}</span></div>`).join('')}<p>${esc(ROLE_LONG[p.r] || r.desc)}</p></div></div>`;
}
function carteCachee(p) {
  return `<div class="tient" data-tient="1" role="button" tabindex="0" aria-label="Maintenir pour voir ta carte"><div class="dos">${icon('wolf-howl')}<b>Maintiens le doigt pour voir ta carte</b><span>Relâche, et elle se cache.</span></div><div class="front">${maCarteHtml(p, nomPub)}</div></div>`;
}
// Maintenir pour lire : rien ne se redessine pendant ce temps, et tout se cache au moindre relâchement
function lacher() { if (!S.ui.tient) return; S.ui.tient = false; document.querySelectorAll('.tient.vue').forEach(e => e.classList.remove('vue')); if (S.ui.enRetard) { S.ui.enRetard = false; } render(); }
function tenir(el) { S.ui.tient = true; S.ui.aVu = true; el.classList.add('vue'); const b = document.querySelector('[data-a="carteVue"]'); if (b) b.disabled = false; }
document.addEventListener('pointerdown', e => { const el = e.target.closest('[data-tient]'); if (el && e.button === 0) tenir(el); });
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, lacher);
document.addEventListener('visibilitychange', () => { if (document.hidden) lacher(); });
document.addEventListener('keydown', e => { const el = e.target.closest && e.target.closest('[data-tient]'); if (el && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!S.ui.tient) tenir(el); } });
document.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') lacher(); });

/* ───────── Le cercle vu par les joueurs ───────── */
// Tant que la pièce tourne, on ne montre pas encore qui va mourir
function enSursis(p) { const c = p.coin || (p.ev && p.ev.potion && p.ev.potion.coin); return c && p.rev && !coinDone(local(c.t)) ? p.rev.cards.map(x => x.n) : []; }
function rondPub(opt) {
  opt = opt || {};
  const pv = p0 => (p0.auto && p0.phase === 'jeu' ? monPriv() : null), p = OL.pub, moi = pv(p) || {}, sursis = enSursis(p), seats = p.seats || (p.roster || []).map((x, i) => ({ id: x.id, n: i + 1, name: x.name, a: 1, b: x.b })), v = p.vote, badge = opt.badge || {};
  return rondHtml(seats.map(x => {
    if (sursis.includes(x.n)) x = Object.assign({}, x, { a: 1, r: undefined });
    const cache = p.rev && p.rev.cards.find(c => c.n === x.n && !c.u && !c.h), choix = opt.cands && opt.cands.includes(x.n);
    const m = [];
    if (x.c) m.push(icon('crown', 'or')); if (x.g != null) m.push(icon(x.g ? 'sun' : 'moon')); if (x.i) m.push(icon('jester-hat')); if (x.b) m.push(icon('cog'));
    // Ce que ce joueur sait, et lui seul : ces signes n'existent que sur son téléphone
    if (moi.amour === x.n) m.push(icon('hearts', 'secret')); if (moi.meute && moi.meute.includes(x.n)) m.push(icon('wolf-head', 'secret')); if (moi.fam && moi.fam.includes(x.n)) m.push(icon('two-shadows', 'secret')); if (moi.charme && moi.charme.includes(x.n)) m.push(icon('musical-notes', 'secret'));
    if (v && v.stage === 'ouvert' && v.fait.includes(x.n)) m.push(icon('check-mark', 'ok'));
    const zoo = seats.length <= 12 && p.ev && p.ev.zoo && x.a && p.ev.zoo[x.n];
    const corps = x.a ? (x.r ? roleArt(x.r, 'rond') : visage(x.id, x.n)) : x.r && !cache ? `${roleArt(x.r, 'rond')}${tombSvg()}` : photoDe(x.id) ? visage(x.id, x.n) + tombSvg() : tombSvg();
    return { n: x.n, name: x.id === OL.uid ? 'Toi' : x.name, dit: x.name + (x.a ? '' : ', mort') + (x.r && !cache ? ', ' + roleName(x.r) : ''),
      cls: [x.a ? '' : 'mort', x.id === OL.uid ? 'moi' : '', choix ? 'choix' : opt.cands ? 'terne' : '', opt.cands && (opt.pris ? opt.pris.includes(x.n) : OL.sel === x.n) ? 'pris' : '', opt.autour && opt.autour.includes(x.n) ? 'autour' : ''].join(' '),
      dedans: corps + (opt.signe && opt.pris && opt.pris.includes(x.n) ? `<span class="signe ${opt.signe}">${icon(opt.signe)}</span>` : ''), sous: (m.length ? `<span class="marques">${m.join('')}</span>` : '') + (badge[x.n] ? `<span class="badge-voix">${badge[x.n]}</span>` : '') + (zoo ? `<span class="zoo">${esc(zoo)}</span>` : ''),
      act: opt.libre ? `data-a="${opt.libre}" data-n="${x.n}"` : choix ? `data-a="${opt.agir || (opt.max ? 'pointer' : 'choisir')}" data-n="${x.n}" data-max="${opt.max || 1}"` : '' };
  }), Object.assign({ sansMj: p.auto }, opt));
}
A.choisir = d => { OL.sel = OL.sel === +d.n ? null : +d.n; render(); };

/* ───────── L'écran ───────── */
function viewJoueur() {
  const p = OL.pub; if (!p) return `<div class="screen"><div class="tv"><div class="emblem big">${icon('wolf-howl')}</div><div class="occupe">Le village apparaît…</div></div></div>`;
  const moi = moiPub(), pr = OL.priv && OL.priv.g === p.gid ? OL.priv : null;
  const hoteJoue = hote() && p.auto;
  const chip = p.phase === 'jeu' ? phaseLabel(p.nuit, p.sec) : { ic: 'campfire', t: p.phase === 'fin' ? 'Fin' : 'Salon' };
  const c = p.phase === 'fin' ? { corps: `<div class="end">${finHtml(p.gagnant, `${p.village} · ${plural(p.nuits, 'nuit', 'nuits')}`, p.seats, p.pactes, moi ? moi.n : 0, p.raison)}<button class="btn small" data-a="recit">${icon('scroll-unfurled')}Le récit de la partie</button>${hoteJoue ? '' : `<p class="attente">${Tavlo.actif ? `En attente que ${esc(Tavlo.chef())} relance la partie.` : `${p.auto ? esc(nomHote()) : 'Le narrateur'} prépare la suite.`}</p>`}${p.auto ? hDiscussion('v') : ''}</div>`,
      bas: !hoteJoue ? `<button class="btn primary" data-a="tousRoles">${icon('scroll-unfurled')}Proposer des rôles pour la suite</button>` : Tavlo.actif ? Tavlo.basHote() : `<button class="btn primary big" data-a="versSalonOk">${icon('cycle')}Nouvelle partie</button><button class="btn small" data-a="endSoiree">Terminer</button>` }
    : jAttends(p) && !moi ? hVerif() : p.phase === 'salon' || p.present ? salonJoueur(p) : jeuJoueur(p, moi, pr);
  return `<div class="jr ${c.cls || ''}"><header class="topbar"><span class="village">${esc(p.village)}</span><span class="phase-chip">${icon(chip.ic)}${esc(chip.t)}</span>${reseauHtml()}<span class="spacer"></span>${p.auto ? boutonChat() : ''}
      <button class="iconbtn" data-a="voirRoles" aria-label="Rôles de la partie">${icon('scroll-unfurled')}</button><button class="iconbtn" data-a="${hoteJoue ? 'menuHote' : 'menuJoueur'}" aria-label="Menu">${icon('hamburger-menu')}${hoteJoue && p.sec !== 'nuit' && aVoir() ? `<i class="pastille">${aVoir()}</i>` : ''}</button></header>
    ${p.auto ? alerteAuto(p) : ''}${p.phase === 'jeu' ? hAttente(p, moi) : ''}
    ${p.annonce && S.ui.annonceVue !== p.annonce.id ? `<button class="banner" data-a="annonceVue" data-id="${esc(p.annonce.id)}">${icon('scroll-unfurled', 'gold')}<span class="t">${esc(p.annonce.txt)}</span></button>` : ''}
    <main class="jr-scroll" data-keep-scroll="joueur">${c.corps}${hoteJoue && p.phase === 'jeu' && p.sec !== 'nuit' && !(pr && pr.choix) ? hHote() : ''}</main>
    ${c.bas ? `<footer class="jr-bas">${c.bas}</footer>` : ''}
    ${S.ui.carte && pr ? feuilleCarte(pr) : ''}${pr ? hNouvelle(p, moi, pr) : ''}${hCoup()}</div>`;
}
A.annonceVue = d => { S.ui.annonceVue = d.id; render(); };
const fr = s => String(s).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); // pas de « ? » seul en début de ligne
const tete = (t, s) => `<div class="jr-tete"><h1>${esc(fr(t))}</h1>${s ? `<p>${esc(fr(s))}</p>` : ''}</div>`;
const modeHtml = p => { const m = MODES.find(x => x.id === p.mode); return m ? `<div class="info">${icon(p.mode === 'clair' ? 'sun' : p.mode === 'obscur' ? 'moon' : 'candle-flame')} <b>${m.nom}.</b> ${m.d}</div>` : ''; };
const rolesTries = comp => Object.keys(comp).sort((a, b) => ROLES.indexOf(ROLE[a]) - ROLES.indexOf(ROLE[b]));
function rolesChips(p) { return p.cachee ? '<p class="attente">La compo est cachée : vous la découvrirez à la fin.</p>' : `<div class="chips centre">${rolesTries(p.comp).map(id => `<button class="chip mini" data-a="voirRole" data-r="${id}">${roleArt(id)}${esc(roleName(id))}${p.comp[id] > 1 ? ` <span class="n">× ${p.comp[id]}</span>` : ''}</button>`).join('')}</div>`; }
const hVerif = () => ({ corps: `<div class="jr-nuit"><div class="lune">${icon('campfire')}</div>${tete('Un instant', 'On vérifie que c’est bien toi avant de te rendre ta place…')}</div>` });
function salonJoueur(p) {
  if (p.present) return { corps: `<div class="jr-tete"><p>Rôle ${p.present.i} sur ${p.present.t}</p></div>${presentHtml(p.present.r, p.present.n)}` };
  if (Tavlo.actif) return Tavlo.vueInvite(p);
  return { corps: `${tete('Bienvenue', `Tu es dans le village, ${OL.nom}. ${p.auto ? nomHote() : 'Le narrateur'} prépare la partie.`)}${hAppli()}${hEchanges()}${rondPub({ libre: 'demanderPlace' })}<p class="attente">Touche quelqu’un pour demander à échanger vos places, ou touche-toi pour ta photo.</p>${p.auto ? hDiscussion('v') : ''}<h2 class="jr-h">Rôles prévus</h2>${rolesChips(p)}${modeHtml(p)}`,
    bas: `<button class="btn primary big" data-a="tousRoles">${icon('scroll-unfurled')}Voir et proposer des rôles</button>` };
}
function jeuJoueur(p, moi, pr) {
  const carteBtn = `<button class="btn" data-a="ouvrirCarte">${icon('card-play')}Ma carte</button>`;
  if (!moi) return { corps: `${tete(p.type === 'dist' ? 'Partie en cours' : p.titre, 'La partie a commencé sans toi. Tu joueras la prochaine.')}${rondPub()}${p.auto ? hDiscussion('v') : ''}` };
  if (p.type === 'dist') {
    if (!pr) return { corps: tete('Ta carte', 'On te distribue une carte…') };
    const vu = p.vus.includes(moi.n) || OL.envoi.vu === p.gid;
    return { corps: `${tete('Ta carte', vu ? 'Tu l’as vue. Garde le secret.' : 'Regarde ton rôle en cachette.')}${carteCachee(pr)}${moi.g != null ? `<div class="info">Tu es dans le groupe <b>${GROUPES[moi.g]}</b> ${icon(moi.g ? 'sun' : 'moon')}, visible de tous.</div>` : ''}<p class="attente">${p.vus.length} / ${p.seats.length} prêts.${esc(manquants(p.seats.map(x => x.n).filter(n => !p.vus.includes(n)), moi))}</p>`,
      bas: vu ? '' : `<button class="btn primary big" data-a="carteVue" ${S.ui.aVu ? '' : 'disabled'}>${icon('check-mark')}J’ai vu ma carte</button>` };
  }
  if (pr && pr.choix) return choixJour(p, moi, pr.choix);
  if (pr && pr.dict && OL.dict === pr.dict) return ecranDictateur(p, moi);
  const mort = !moi.a;
  if (p.type === 'nuit') return nuitAuto(p, moi, pr);
  if (p.sec === 'nuit') {
    if (pr && pr.vision) return { corps: `${tete('Ce que tu vois', nomPub(pr.vision.n))}<div class="jr-centre">${gameCard(pr.vision.r, { size: 'lg' })}</div>` };
    const ap = mort && p.appel;
    return { corps: `<div class="jr-nuit">${ap ? gameCard(ap.r || null, { name: ap.nom, icon: ap.ic, size: 'md' }) : `<div class="lune">${icon('wolf-howl')}</div>`}${tete('Nuit ' + p.nuit, mort ? 'Tu es mort. Regarde sans rien dire.' : 'Pose ton téléphone et ferme les yeux.')}</div>` };
  }
  let h = '', bas = carteBtn, rond = null; const J = p.auto ? jourAuto(p, moi, pr) : null;
  if (p.rev && !enSursis(p).length && (p.type === 'dawn' || p.type === 'vote' || p.type === 'event')) h += revelation(p);
  h += hMots(p.mots, nomPub) + hMonMot(pr);
  if (p.type === 'ours') h += `<div class="jr-centre"><div class="gros-ico ${p.ours ? 'ours' : ''}">${icon('bear-head')}</div></div>`;
  if (p.somna) h += `<div class="jr-centre">${gameCard(p.somna, { size: 'md' })}</div>`;
  if (p.esprit) h += `<div class="esprit"><p>${p.esprit.n === moi.n ? 'Tu es le Spirite : lis la question à voix haute.' : `${esc(nomPub(p.esprit.n))} est le Spirite et demande :`}</p><blockquote>« ${esc(p.esprit.q)} »</blockquote>${p.esprit.r != null ? `<div class="grand-oui">${p.esprit.r ? 'Oui' : 'Non'}</div>` : ''}</div>`;
  if (p.ev) h += evJoueur(p, moi);
  if (J) h += J.h;
  if (p.type === 'debat') h += bDictateur(pr);
  if (p.fin && p.vote && p.vote.stage === 'ouvert') h += minuteur(p.fin);
  if (p.chrono) { const l = chronoPub(p); h += `<div class="jr-chrono ${l < 15000 ? 'low' : ''}" id="jrChrono">${fmtTime(l)}</div>`; }
  if (p.vote) { const x = voteJoueur(p, moi); h += x.h; rond = x.rond; if (x.bas) bas = x.bas + (x.seul ? '' : carteBtn); }
  if (p.type === 'dawn' && p.seats && (p.cachee || ['ipdl', 'enfant', 'voleur', 'cupidon', 'flute', 'soeurs', 'freres'].some(k => p.comp[k])) && !mort) h += p.auto || !pr ? '' : hNouvellesCachees(p, moi, pr);
  if (p.perdus) h += `<div class="info">${icon('broken-heart')} Les villageois n’ont plus leurs pouvoirs.</div>`;
  if (J && J.bas) bas = J.bas;
  // Pendant le débat, la discussion passe avant le cercle ; le reste du temps, elle vient après
  const disc = J ? (p.sec === 'matin' ? '' : hDiscussion('v', mort ? 'Le village' : '')) + (mort ? hDiscussion('m', 'Entre morts') : '') : '', avant = p.type === 'debat';
  const vivants = p.seats.filter(x => x.a).length;
  return { corps: `${tete(p.titre, mort ? (p.sous || (p.auto ? 'Tu es mort : tu peux parler avec les autres morts.' : 'Tu es mort : tu regardes, sans donner d’indice.')) : p.sous)}${h}${avant ? disc : ''}${rond || rondPub()}<p class="attente">${plural(vivants, 'habitant en vie', 'habitants en vie')}${mort ? ' · tu es mort' : ''}</p>${avant ? '' : disc}`, bas };
}
A.carteVue = () => { S.ui.aVu = false; envoyer({ vu: OL.pub.gid }); };
A.ouvrirCarte = () => { S.ui.carte = true; render(); };
A.fermerCarte = () => { S.ui.carte = false; render(); };
function feuilleCarte(pr) {
  return `<div class="overlay" data-a="fermerCarte" data-self="1"><div class="feuille" role="dialog" aria-modal="true" aria-label="Ma carte">${carteCachee(pr)}
    ${pr.juge ? `<button class="btn small ghost" data-a="demanderVote" data-id="${pr.juge}">Demander un 2e vote</button>` : ''}${pr.dict ? '<button class="btn small ghost" data-a="dictateur">Prendre le pouvoir</button>' : ''}<button class="btn" data-a="fermerCarte">Fermer</button></div></div>`;
}
A.demanderVote = d => { S.ui.carte = false; envoyer({ juge: d.id }); toast('C’est demandé. Il y aura un 2e vote.'); };

/* ───────── Votes ───────── */
function voteJoueur(p, moi) {
  const v = p.vote, elim = v.kind === 'elim';
  if (p.coin) {
    const st = local(p.coin.t);
    return { h: `<p class="attente">Une pièce décide du sort de ${esc(nomPub(p.coin.n))}.</p>${coinHtml(p.coin.res, COIN_FACES.vote, st)}`, rond: null };
  }
  if (v.stage === 'attente') {
    if (!p.eclair) return { h: `<div class="info">Vote éclair : le compte à rebours va partir.</div>`, rond: null };
    return { h: `<div class="ev-eclair" id="jrEclair">${eclairLabel(maintenant() - p.eclair)}</div>`, rond: null };
  }
  if (v.dict) return { h: `<div class="task"><div class="tt">${icon('mailed-fist')}${esc(`${nomPub(v.dict)} condamne ${nomPub(v.elu)}.`)}</div>${v.juste == null ? '' : `<p>${v.juste ? `C’était un loup : ${esc(nomPub(v.dict))} devient Capitaine.` : `Ce n’était pas un loup : ${esc(nomPub(v.dict))} est éliminé aussi.`}</p>`}</div>`, rond: rondPub() };
  if (v.stage === 'clos') {
    const b = {}; v.voix.forEach(([n, x]) => { b[n] = x; });
    const dit = !v.voix.length ? 'Aucune voix.' : v.bouc ? `Égalité : le Bouc émissaire est désigné, c’est ${nomPub(v.elu)}.` : v.ega && !v.elu ? `Égalité entre ${listePub(v.ega)}.` : v.elu ? (elim ? `Le village désigne ${nomPub(v.elu)}.` : `${nomPub(v.elu)} devient Capitaine.`) : '';
    return { h: `${v.b.length ? `<div class="task"><div class="tt">${icon('vote')}${esc(dit)}</div>${voixHtml(nomPub, v.voix, v.b, v.corb, v.cap, v.kind, v.mort, v.anon)}</div>` : ''}`, rond: rondPub({ badge: b }) };
  }
  const ec = p.eclair ? `<div class="ev-eclair go" id="jrEclair">${eclairLabel(maintenant() - p.eclair)}</div>` : '';
  const compte = hMentaliste(monPriv(), v) + `<p class="attente">${v.anon ? 'Vote anonyme. ' : ''}${v.fait.length} / ${v.voters.length} ont voté.${v.fait.length ? esc(manquants(v.voters.filter(n => !v.fait.includes(n)), moi)) : ''}${v.tour > 1 && v.cands.length < p.seats.filter(x => x.a).length ? ` · entre ${esc(listePub(v.cands))}` : ''}</p>`;
  const outre = v.mo && v.mo.includes(moi.n); // la Voix des morts
  if (!v.voters.includes(moi.n) && !outre) return { h: ec + (moi.a ? `<div class="info">${moi.i ? 'L’Idiot du village ne vote plus.' : 'Le Bouc émissaire ne t’a pas donné le droit de voter aujourd’hui.'}</div>` : '') + compte };
  const mien = OL.envoi.vote && OL.envoi.vote.id === v.id ? OL.envoi.vote.t : null;
  if (mien != null && OL.change !== v.id) return { h: `${ec}<div class="info">${icon('check-mark')} ${mien ? `Tu votes ${elim ? 'contre' : 'pour'} <b>${esc(mien === moi.n ? 'toi' : nomPub(mien))}</b>.` : 'Tu votes blanc.'} <button class="lien" data-a="changerVote" data-id="${v.id}">Changer</button></div>${compte}` };
  const L = v.cands.filter(n => !elim || n !== moi.n);
  return { h: ec + (outre ? `<div class="info">${icon('tombstone')} <b>Voix des morts.</b> Vous comptez ensemble pour une voix : la plus choisie.</div>` : '') + compte, rond: rondPub({ cands: L }), seul: true,
    bas: `<button class="btn primary big" data-a="voter" data-id="${v.id}" ${OL.sel ? '' : 'disabled'}>${icon('vote')}${OL.sel ? `Voter ${elim ? 'contre' : 'pour'} ${esc(OL.sel === moi.n ? 'toi' : nomPub(OL.sel))}` : 'Touche quelqu’un'}</button><button class="btn small ghost" data-a="voterBlanc" data-id="${v.id}">Blanc</button><button class="btn small ghost" data-a="ouvrirCarte" aria-label="Ma carte">${icon('card-play')}</button>` };
}
A.voter = d => { if (OL.sel) { const t = OL.sel; OL.sel = null; OL.change = null; envoyer({ vote: { id: d.id, t } }); } };
A.voterBlanc = d => { OL.sel = null; OL.change = null; envoyer({ vote: { id: d.id, t: 0 } }); };
A.changerVote = d => { OL.change = d.id; render(); };

/* ───────── Morts, événements ───────── */
function revelation(p) {
  if (p.rev.idiot) return `<div class="tv-cards"><div class="mort-carte">${gameCard('idiot', { size: 'md' })}<b>${esc(nomPub(p.rev.cards[0].n))}</b><span>survit, mais ne votera plus</span></div></div>`;
  return `<div class="tv-cards">${p.rev.cards.map(c => {
    if (c.h) return `<div class="mort-carte"><div class="tombe">${tombSvg()}</div><b>${esc(nomPub(c.n))}</b><span>rôle secret</span></div>`;
    const key = p.rev.id + ':' + c.n, vu = S.vues && S.vues[key];
    return `<div class="mort-carte"><div class="flip3d ${c.u && vu ? 'up' : ''}" data-flipkey="${key}" data-want="${c.u ? 1 : 0}"><div class="face back"><div class="cardback">${icon('wolf-howl')}</div></div><div class="face front">${c.u ? gameCard(c.r, { size: 'md' }) : ''}</div></div><b>${esc(nomPub(c.n))}</b>${c.u ? `<span>${esc(roleFull(c.r))}</span>` : ''}</div>`;
  }).join('')}</div>`;
}
function evJoueur(p, moi) {
  const e = p.ev; let h = '';
  if (e.carte) {
    h += evCardHtml(e.id, local(e.t), 'ipad');
    if (e.potion) {
      const P = e.potion;
      h += `<div class="info">${P.f === moi.n ? '<b>Tu trouves la potion !</b> Bois-la, ou donne-la à quelqu’un.' : `<b>${esc(nomPub(P.f))}</b> trouve la potion.`}${P.b && P.b !== P.f ? ` ${P.b === moi.n ? '<b>Tu dois la boire.</b>' : `<b>${esc(nomPub(P.b))}</b> doit la boire.`}` : ''}</div>`;
      if (P.coin) h += coinHtml(P.coin.res, COIN_FACES.potion, local(P.coin.t));
    }
  } else h += `<div class="chips centre"><span class="evtag">${icon(EVENT[e.id].icon)}${esc(EVENT[e.id].title)}</span></div>`;
  if (e.zoo && e.zoo[moi.n] && moi.a) h += `<div class="info">Ton animal : <b>${esc(e.zoo[moi.n])}</b>. ${p.auto ? 'Son cri part tout seul devant tes messages.' : 'Fais son cri avant de parler.'}</div>`;
  if (e.zoo && e.carte && p.seats.length > 12) h += `<div class="chips centre">${p.seats.filter(x => x.a && e.zoo[x.n]).map(x => `<span class="chip mini">${esc(x.name)} <span class="n">${esc(e.zoo[x.n])}</span></span>`).join('')}</div>`;
  if (e.perdue) h += `<div class="info">Personne n’a décidé : la potion se renverse.</div>`;
  if (e.immune) h += `<div class="info">${icon('standing-potion')} <b>${esc(nomPub(e.immune))}</b> ne peut pas être éliminé aujourd’hui.</div>`;
  return h;
}

/* ───────── Compteurs ───────── */
function chronoPub(p) { return p.chrono.fin ? Math.max(0, p.chrono.fin - maintenant()) : p.chrono.reste; }
function joueurBouge() { const p = OL.pub; return !!(p && p.phase === 'jeu' && ((p.chrono && p.chrono.fin) || (p.eclair && p.vote && p.vote.stage !== 'clos') || document.querySelector('[data-fin]:not([hidden])'))); }
function tickJoueur() {
  const p = OL.pub, c = document.getElementById('jrChrono'), e = document.getElementById('jrEclair');
  document.querySelectorAll('[data-fin]').forEach(x => { const l = +x.dataset.fin - maintenant(); x.textContent = fmtTime(l); x.classList.toggle('low', l < 10000); });
  if (c && p.chrono) { const l = chronoPub(p); c.textContent = fmtTime(l); c.classList.toggle('low', l < 15000); }
  if (e && p.eclair) { const el = maintenant() - p.eclair; e.textContent = eclairLabel(el); e.className = 'ev-eclair ' + eclairCls(el); }
}

/* ───────── Rôles et menu ───────── */
A.voirRoles = () => openDialog({ title: 'Rôles de la partie', html: `${OL.pub.cachee ? '<p>La compo est cachée : seul l’hôte l’a choisie. Vous la découvrirez à la fin.</p>' : ''}<div class="menu-list">${rolesTries(OL.pub.comp).map(id => `<details class="role-det"><summary>${roleArt(id)}<b>${esc(roleFull(id))}${OL.pub.comp[id] > 1 ? ' × ' + OL.pub.comp[id] : ''}</b></summary><p>${esc(ROLE_LONG[id] || ROLE[id].desc)}</p></details>`).join('')}</div>${OL.pub.comp.voleur ? '<p class="muted">Avec le Voleur, deux de ces cartes sont restées au centre.</p>' : ''}${modeHtml(OL.pub)}`, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
A.voirRole = d => openDialog({ title: roleFull(d.r), text: ROLE_LONG[d.r] || ROLE[d.r].desc, buttons: [{ label: 'Fermer', a: 'closeDialog', cls: 'primary' }] });
A.menuJoueur = () => openDialog({ title: Tavlo.actif ? 'Menu' : `Partie ${OL.code}`, html: `<div class="menu-list">${Tavlo.actif ? '' : `<button class="btn" data-a="partager">${icon('entry-door')}Inviter quelqu’un</button>`}<button class="btn" data-a="photo">${icon('photo-camera')}Ma photo</button>${OL.pub && OL.pub.auto ? `<button class="btn" data-a="menuSon">${icon('sound-on')}Son et musique</button>` : ''}<button class="btn" data-a="${Tavlo.actif ? 'tavloSalon' : 'quitterPartie'}">${icon('exit-door')}${Tavlo.actif ? 'Retour au salon' : 'Quitter la partie'}</button></div>`, buttons: [{ label: 'Fermer', a: 'closeDialog' }] });
A.quitterPartie = () => openDialog({ title: 'Quitter la partie ?', text: 'Tu pourras revenir avec le même code et le même prénom.', buttons: [{ label: 'Rester', a: 'closeDialog' }, { label: 'Quitter', a: 'quitterPartieOk', cls: 'primary' }] });
A.quitterPartieOk = () => { Net.quitter(OL.code).catch(() => {}); sortir(); };
