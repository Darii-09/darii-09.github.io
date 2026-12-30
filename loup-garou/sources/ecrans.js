/* ═════════ Accueil, salon, rôles, présentation, fin ═════════ */
const VILLAGE_IDEAS = ['Médard-Collette', 'Thiercelieux', 'Brumeval', 'Sombrebois', 'Lune-sur-Marne', 'Hurlevent', 'Moncton-la-Sauvage'];
const LIEN_TABLE = /\/loup-garou\/?(index\.html)?$/.test(location.pathname) ? '../' : null;

function viewHome() {
  if (Tavlo.actif) return Tavlo.vueAttente();
  const sess = lireJson(KEY_OL), reprise = sess && (sess.role === 'invite' || S.soiree);
  const img = imgUrl('accueil');
  return `<div class="screen">${LIEN_TABLE ? `<a class="btn small ghost retour-table" href="${LIEN_TABLE}">La Table</a>` : ''}<div class="home">
    <div class="home-left">
      <div class="kicker">Le village sur vos téléphones</div>
      <h1>Loup<br>Garou</h1>
      ${brushSvg('under')}
      <div class="menu">
        ${reprise ? `<button class="btn primary" data-a="reprendre">${icon('play-button')}Reprendre la partie ${esc(sess.code)}</button>` : ''}
        <button class="btn ${reprise ? '' : 'primary'}" data-a="mener">${icon('campfire')}Avec un narrateur</button>
        <button class="btn" data-a="mener" data-auto="1">${icon('three-friends')}Sans narrateur</button>
        <button class="btn" data-a="versRejoindre">${icon('entry-door')}Rejoindre avec un code</button>
        <button class="btn" data-a="settings">${icon('cog')}Images et sons</button>
      </div>
      <p class="muted home-note">Avec un narrateur : vous êtes ensemble, l’un de vous raconte. Sans narrateur : chacun chez soi, l’appli mène la partie et tout le monde joue.</p>
    </div>
    <div class="home-right">${img ? `<img class="home-img" src="${esc(img)}" alt="">` : `<div class="home-emblem"><div class="disc"></div>${icon('wolf-howl')}</div>`}${boltsSvg('home')}</div>
  </div></div>`;
}
A.home = () => { S.ui.dialog = null; go(hote() ? ecranHote() : 'home'); };
A.reprendre = () => { const s = lireJson(KEY_OL); if (s) reprendre(s); };
A.mener = d => {
  S.ui.auto = !!d.auto;
  if (S.soiree) return openDialog({ title: 'Nouvelle soirée ?', text: `La partie ${S.soiree.code} à ${S.soiree.village} sera fermée pour tout le monde.`, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Nouvelle soirée', a: 'menerOk', cls: 'primary' }] });
  A.menerOk();
};
A.menerOk = () => { S.ui.dialog = null; S.ui.villageInput = ''; S.ui.erreur = null; S.ui.nomIn = S.ui.nomIn || lireNom(); go('village'); };
A.versRejoindre = () => { S.ui.erreur = null; S.ui.nomIn = S.ui.nomIn || lireNom(); go('rejoindre'); };
A.settings = () => { S.ui.dialog = null; go('settings'); };
const lireNom = () => { try { return localStorage.getItem(KEY_NOM) || ''; } catch (e) { return ''; } };
const errHtml = () => S.ui.erreur ? `<div class="alert err" role="alert">${esc(S.ui.erreur)}</div>` : '';

/* ───────── Nom du village ───────── */
function viewVillage() {
  return `<div class="screen"><div class="page etroite">
    <div class="page-head"><button class="iconbtn" data-a="quitterEcran" aria-label="Retour à l’accueil">${icon('exit-door')}</button><h2>Ton village</h2></div>
    <div class="panel">
      ${S.ui.auto ? `<label class="field-label" for="nomIn">Ton prénom et ta photo</label><div class="nom-photo" style="margin-bottom:18px">${boutonPhoto()}<input id="nomIn" class="text-input" type="text" maxlength="16" autocomplete="given-name" value="${esc(S.ui.nomIn || '')}" data-in="nomIn" data-enter="villageOk"></div>` : ''}
      <label class="field-label" for="villageName">Nom du village</label>
      <input id="villageName" class="text-input" type="text" maxlength="40" autocomplete="off" placeholder="Thiercelieux" value="${esc(S.ui.villageInput)}" data-in="villageIn" data-enter="villageOk">
      <div class="suggestions">${VILLAGE_IDEAS.map(v => `<button class="btn small" data-a="villagePick" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>
      <p class="muted" style="margin:16px 0 0">${S.ui.auto ? 'Tu joues comme les autres. Mais c’est ton appareil qui fait tourner la partie : garde cette page ouverte jusqu’à la fin.' : 'Tu es le narrateur : garde cet appareil avec toi, c’est lui qui fait tourner la partie.'}</p>
    </div>
    ${errHtml()}
    <div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn primary big" data-a="villageOk">Allumer le feu ${icon('campfire')}</button></div>
  </div></div>`;
}
A.quitterEcran = () => { S.ui.erreur = null; go('home'); };
A.villageIn = (d, el) => { S.ui.villageInput = el.value; };
A.villagePick = d => { S.ui.villageInput = d.v; render(); };
A.villageOk = async () => {
  const auto = S.ui.auto, nom = (S.ui.nomIn || '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (auto && !nom) { S.ui.erreur = 'Écris ton prénom.'; return render(); }
  const vieux = S.soiree && S.soiree.code;
  if (hote()) { const c = OL.code; if (OL.stop) OL.stop(); viderDiscussions(); clearInterval(battement); OL = vide(); Net.fermer(c).catch(() => {}); }
  else if (vieux && CFG) { try { await chargerNet(); await Net.connecter(CFG); Net.fermer(vieux).catch(() => {}); } catch (e) {} }
  creerSoiree((S.ui.villageInput || '').trim() || 'Thiercelieux', auto, nom);
};

/* ───────── Rejoindre ───────── */
function viewRejoindre() {
  const code = S.ui.codeIn != null ? S.ui.codeIn : codeDuLien();
  return `<div class="screen"><div class="page etroite">
    <div class="page-head"><button class="iconbtn" data-a="quitterEcran" aria-label="Retour à l’accueil">${icon('exit-door')}</button><h2>Rejoins le village</h2></div>
    <div class="panel" style="display:grid;gap:18px">
      ${hAppli()}<div><label class="field-label" for="nomIn">Ton prénom et ta photo</label>
        <div class="nom-photo">${boutonPhoto()}<input id="nomIn" class="text-input" type="text" maxlength="16" autocomplete="given-name" value="${esc(S.ui.nomIn || '')}" data-in="nomIn" data-enter="rejoindreOk"></div></div>
      <div><label class="field-label" for="codeIn">Code de la partie</label>
        <input id="codeIn" class="text-input code-input" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCDE" value="${esc(code)}" data-in="codeIn" data-enter="rejoindreOk"></div>
      ${errHtml()}
      <button class="btn primary big" data-a="rejoindreOk">${icon('entry-door')}Entrer dans le village</button>
    </div>
  </div></div>`;
}
A.nomIn = (d, el) => { S.ui.nomIn = el.value; };
A.codeIn = (d, el) => { S.ui.codeIn = el.value.toUpperCase(); };
A.rejoindreOk = () => {
  const nom = (S.ui.nomIn || '').replace(/\s+/g, ' ').trim().slice(0, 16), code = (S.ui.codeIn != null ? S.ui.codeIn : codeDuLien()).toUpperCase().replace(/[^A-Z]/g, '');
  S.ui.erreur = !nom ? 'Écris ton prénom.' : code.length !== 5 ? 'Le code d’une partie de Loup-Garou a 5 lettres.' : null;
  if (S.ui.erreur) return render();
  rejoindre(nom, code);
};

/* ───────── Le cercle autour du feu (salon et téléphones des joueurs) ───────── */
// places : [{ n, name, cls, dedans, sous, act }]
function rondHtml(places, opt) {
  opt = opt || {};
  return `<div class="feu-rond ${opt.cls || ''}" data-n="${places.length}" ${opt.sansMj ? 'data-sans="1"' : ''}><div class="feu-tapis"></div>
    <div class="feu-milieu">${opt.milieu || fireSvg()}</div>
    ${places.map(p => `<${p.act ? 'button' : 'div'} class="place ${p.cls || ''}" data-place="${p.n}" ${p.act || ''} aria-label="${esc(p.dit || p.name)}"><span class="corps">${p.dedans}</span>${p.sous || ''}<span class="nom">${esc(p.name)}</span></${p.act ? 'button' : 'div'}>`).join('')}
    ${opt.sansMj ? '' : '<span class="mj" data-mj="1">Narrateur</span>'}</div>`;
}
// N joueurs et le narrateur, à distance égale sur l'ovale : le narrateur en bas, la place 1 à sa gauche.
// Sans narrateur, la place 1 est en bas. Tous les appareils utilisent ce calcul : le cercle est donc le même partout.
function pointsOvale(N, rx, ry) {
  const M = 720, P = [], L = [0];
  for (let i = 0; i <= M; i++) { const th = (90 + i * 360 / M) * Math.PI / 180; P.push([rx * Math.cos(th), ry * Math.sin(th)]); if (i) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); }
  const out = []; let i = 0;
  for (let k = 0; k <= N; k++) { const but = k / (N + 1) * L[M]; while (L[i] < but) i++; out.push(P[i]); }
  return { pts: out, pas: L[M] / (N + 1) };
}
function layoutRond(el) {
  const N = +el.dataset.n, W = el.clientWidth, sans = el.dataset.sans ? 1 : 0; if (!W || !N) return;
  // Plus il y a de monde, plus l'ovale est haut : chaque prénom garde sa place
  const H = Math.round(W * (N <= 8 ? 1 : Math.min(1.42, 1 + (N - 8) * .033))); el.style.height = H + 'px';
  let sz = Math.min(W * .165, 88), o;
  for (let t = 0; t < 4; t++) { o = pointsOvale(N - sans, W / 2 - sz * .6 - 6, H / 2 - sz * .7 - 10); sz = Math.max(26, Math.min(W * .165, 88, o.pas - 17)); }
  el.style.setProperty('--sz', Math.round(sz) + 'px');
  el.style.setProperty('--large', Math.round(Math.max(sz * 1.5, 58)) + 'px');
  const poser = (x, k) => { x.style.left = (W / 2 + o.pts[k][0]) + 'px'; x.style.top = (H / 2 - 5 + o.pts[k][1]) + 'px'; };
  el.querySelectorAll('[data-place]').forEach(x => poser(x, +x.dataset.place - sans));
  if (!sans) poser(el.querySelector('[data-mj]'), 0);
}
const personne = n => personSvg(PERSON_COLORS[(n - 1) % PERSON_COLORS.length]);

/* ───────── Salon du narrateur ───────── */
function compo() { // réglages de la partie, avec le nombre de joueurs et de loups calculés
  const st = S.setup, players = st.prevu || Math.min(MAXJ, Math.max(MINJ, Tavlo.actif ? Tavlo.combien() : S.players.length)), sug = suggestedWolves(players) + (st.roles.lgb ? 1 : 0);
  const wolves = st.wolvesAuto ? Math.max(sug, Math.min(players - 1, wolfSlotCards(st))) : Math.max(1, Math.min(players - 1, st.wolves));
  return Object.assign({}, st, { players, wolves, sug });
}
function pasPret() {
  const n = S.players.length, st = compo();
  if (n < MINJ) return `Il faut au moins ${MINJ} joueurs : encore ${MINJ - n}.`;
  if (st.players !== n) return n < st.players ? `Encore ${plural(st.players - n, 'joueur', 'joueurs')} : tu en as prévu ${st.players}.` : `${plural(n - st.players, 'joueur', 'joueurs')} de trop : tu en as prévu ${st.players}.`;
  return buildComposition(st).problems[0] || null;
}
function viewSalon() {
  if (!S.soiree) return viewHome();
  if (Tavlo.actif) return Tavlo.vueSalon();
  const st = compo(), c = buildComposition(st), non = pasPret(), pris = S.ui.placePrise;
  const places = S.players.map((p, i) => ({ n: i + 1, name: p.name, cls: (pris === p.id ? 'prise ' : '') + (!p.local && !connecte(p.id) ? 'absent' : ''), dedans: visage(p.id, i + 1), act: `data-a="prendrePlace" data-id="${esc(p.id)}"`, sous: p.local ? `<span class="marque">${icon(p.robot ? 'cog' : 'card-play')}</span>` : '', dit: `${p.name}, place ${i + 1}` }));
  const roles = Object.keys(c.comp).sort((a, b) => ROLES.indexOf(ROLE[a]) - ROLES.indexOf(ROLE[b]));
  return `<div class="screen" data-keep-scroll="salon"><div class="page salon">
    <div class="page-head"><h2>${esc(S.soiree.village)}</h2>${reseauHtml()}${solo() ? boutonChat() : ''}<button class="iconbtn" data-a="settings" aria-label="Images et sons">${icon('cog')}</button><button class="iconbtn" data-a="endSoiree" aria-label="Fermer la soirée">${icon('exit-door')}</button></div>
    <div class="salon-grille">
      <section class="panel inviter">
        <div><span class="field-label">Code de la partie</span><div class="grand-code">${esc(OL.code)}</div>
          <div class="row"><button class="btn small primary" data-a="partager">${icon('entry-door')}Envoyer le lien</button></div></div>
        <div class="qr">${window.Net ? Net.qr(lienPartie()) : ''}</div>
      </section>
      <section class="salon-feu">
        ${solo() ? hEchanges() : ''}${rondHtml(places, { sansMj: solo() })}
        <p class="muted centre">${S.players.length < 2 ? 'Les joueurs apparaissent ici dès qu’ils entrent.' : pris ? 'Touche maintenant l’autre place : les deux joueurs échangent.' : solo() ? 'Ce cercle est le même sur tous les téléphones. Touche deux joueurs pour échanger leurs places. Chacun peut aussi demander à changer.' : 'Mets chacun à sa vraie place : touche un joueur, puis un autre pour les échanger. Le premier est à ta gauche.'}</p>
        <div class="row centre">${pris ? `${pris === OL.uid ? '' : `<button class="btn small" data-a="retirerJoueur">${icon('cross-mark')}Retirer ${esc((S.players.find(p => p.id === pris) || {}).name || '')}</button>`}<button class="btn small ghost" data-a="lacherPlace">Laisser</button>`
          : `${solo() ? `<button class="btn small" data-a="ajouterRobot" ${S.players.length >= MAXJ ? 'disabled' : ''}>${icon('cog')}Ajouter un robot</button>${S.players.some(p => p.robot) ? '<button class="btn small ghost" data-a="retirerRobots">Retirer les robots</button>' : ''}` : `<button class="btn small" data-a="ajouterLocal" ${S.players.length >= MAXJ ? 'disabled' : ''}>${icon('card-play')}Ajouter un joueur sans téléphone</button>`}${S.players.length > 2 ? `<button class="btn small ghost" data-a="melangerPlaces">Mélanger</button>` : ''}`}</div>
        <div class="row centre">${solo() ? `<button class="btn small ghost" data-a="photo">${icon('photo-camera')}Ma photo</button>` : ''}${S.players.some(p => !p.local && p.id !== OL.uid) ? `<button class="btn small ghost" data-a="passerHote">${icon('crown')}Changer d’hôte</button>` : ''}</div>
        ${solo() ? hDiscussion('v') : ''}
      </section>
      <section class="panel">
        <span class="field-label">Quand quelqu’un meurt</span>
        <div class="modes">${MODES.map(m => `<button class="mode-choix ${S.setup.mode === m.id ? 'sel' : ''}" data-a="setMode" data-m="${m.id}" aria-pressed="${S.setup.mode === m.id}"><b>${m.nom}</b><span>${m.d}</span></button>`).join('')}</div>
      </section>
      <section class="panel"><span class="field-label">Le vote et la fin</span>${panneauxPartie()}</section>
      ${solo() ? `<section class="panel"><span class="field-label">Rythme</span><div class="modes quatre">${RYTHMES.map(r => `<button class="mode-choix ${S.setup.rythme === r.id ? 'sel' : ''}" data-a="setRythme" data-r="${r.id}" aria-pressed="${S.setup.rythme === r.id}"><b>${r.nom}</b><span>${r.d}</span></button>`).join('')}</div>
        <p class="muted" style="margin:10px 0 0">Avec un chrono, on passe plus vite dès que tout le monde est prêt. Les robots jouent au hasard, pour essayer ou compléter la table.</p></section>
      <section class="panel"><span class="field-label">Mini-jeux des morts</span><div class="modes lignes">${MINI_MODES.map(m => `<button class="mode-choix ${S.setup.mini === m.id ? 'sel' : ''}" data-a="setMini" data-m="${m.id}" aria-pressed="${S.setup.mini === m.id}"><b>${m.nom}</b><span>${m.d}</span></button>`).join('')}</div></section>` : ''}
      <section class="panel">
        <span class="field-label">Rôles · ${plural(st.players, 'joueur', 'joueurs')}, ${plural(st.wolves, 'loup', 'loups')}</span>
        ${jetons(c, st)}
        <div class="chips roles-choisis">${roles.map(id => `<span class="chip mini">${roleArt(id)}${esc(roleName(id))}${c.comp[id] > 1 ? ` <span class="n">× ${c.comp[id]}</span>` : ''}</span>`).join('')}</div>
        ${S.setup.events.on ? `<p class="muted" style="margin:10px 0 0">Événements aléatoires activés.</p>` : ''}${hPropositions()}
        <div class="row" style="margin-top:14px"><button class="btn small primary" data-a="toSetup">${icon('card-play')}Choisir les rôles</button><button class="btn small" data-a="present">Présenter les rôles</button></div>
      </section>
    </div>
  </div>
  <div class="setup-bar visible"><div class="sb-info"><b>${plural(S.players.length, 'joueur', 'joueurs')}</b><span>${esc(non || 'Tout est prêt.')}</span></div>
    <button class="btn primary" data-a="startGame" ${non ? 'disabled' : ''}>${icon('card-random')}${solo() ? 'Commencer' : S.phone ? 'Distribuer' : 'Distribuer les rôles'}</button></div></div>`;
}
// Le village d'un coup d'œil : un pictogramme par joueur, les simples villageois complètent
const phraseCompo = (c, st) => { const v = Math.max(0, c.simpleVill), sp = Object.keys(c.comp).filter(id => !ROLE[id].multi && ROLE[id].slot !== 'wolf').reduce((n, id) => n + (ROLE[id].cards || 1), 0); return `${plural(st.players, 'joueur', 'joueurs')} : ${plural(st.wolves, 'loup', 'loups')}, ${plural(sp, 'rôle', 'rôles')}, ${v ? `<b>${plural(v, 'simple villageois', 'simples villageois')}</b>` : 'aucun simple villageois'}${c.extra ? ' (dont deux cartes au centre)' : ''}`; };
function jetons(c, st) {
  const L = [], ajoute = (id, n, cls) => { for (let i = 0; i < n; i++) L.push(`<i class="${cls}" title="${esc(roleName(id))}">${icon(ROLE[id].icon)}</i>`); };
  for (const id of rolesTries(c.comp)) if (ROLE[id].slot === 'wolf') ajoute(id, ROLE[id].multi ? c.comp[id] : 1, 'l');
  for (const id of rolesTries(c.comp)) if (ROLE[id].slot !== 'wolf' && !ROLE[id].multi) ajoute(id, ROLE[id].cards || 1, '');
  ajoute('villageois', c.comp.villageois || 0, 'v');
  return `<div class="jetons" aria-hidden="true">${L.join('')}</div><p class="jetons-dit">${phraseCompo(c, st)}</p>`;
}
const choixDe = (L, k, cls) => `<div class="modes ${cls || ''}">${L.map(m => `<button class="mode-choix ${S.setup[k] === m.id ? 'sel' : ''}" data-a="setChoix" data-k="${k}" data-v="${m.id}" aria-pressed="${S.setup[k] === m.id}"><b>${m.nom}</b><span>${m.d}</span></button>`).join('')}</div>`;
const interrupteur = (k, nom, d, non) => `<div class="toggle-row"><div><b>${nom}</b><div class="muted" style="font-size:15px">${d}</div></div><button class="switch ${S.setup[k] ? 'on' : ''}" data-a="toggleOpt" data-o="${k}" aria-pressed="${!!S.setup[k]}" aria-label="${nom}" ${non ? 'disabled' : ''}></button></div>`;
const panneauxPartie = () => choixDe(VOTES, 'votes', 'deux') + '<div style="height:10px"></div>' + choixDe(FINS, 'finir', 'deux') + '<div style="height:6px"></div>' + interrupteur('mot', 'Dernier mot', 'Un mort laisse une phrase au village, sauf quand son rôle reste secret.') + interrupteur('cachee', 'Compo cachée', 'Les joueurs ne savent pas quels rôles sont en jeu avant la fin.');
A.setChoix = d => { S.setup[d.k] = d.v; apresReglage(); };
function reseauHtml() { return OL.perdu ? `<span class="reseau">Hors ligne</span>` : ''; }
A.setMini = d => { S.setup.mini = d.m; apresReglage(); };
A.setMode = d => { S.setup.mode = d.m; apresReglage(); };
A.prendrePlace = d => {
  const L = S.players, a = S.ui.placePrise;
  if (!a || a === d.id) { S.ui.placePrise = a ? null : d.id; return render(); }
  const i = L.findIndex(p => p.id === a), j = L.findIndex(p => p.id === d.id);
  if (i >= 0 && j >= 0) [L[i], L[j]] = [L[j], L[i]];
  S.ui.placePrise = null; if (S.soiree) S.soiree.assis = 1; Store.save(); publierBientot(); render();
};
A.lacherPlace = () => { S.ui.placePrise = null; render(); };
A.retirerJoueur = () => {
  const p = S.players.find(x => x.id === S.ui.placePrise); S.ui.placePrise = null; if (!p) return render();
  S.players = S.players.filter(x => x !== p); if (!p.local) Net.retirer(OL.code, p.id).catch(() => {});
  Store.save(); publierBientot(); render();
};
A.melangerPlaces = () => { S.players = shuffled(S.players); Store.save(); publierBientot(); render(); };
A.ajouterLocal = () => {
  openDialog({ title: 'Joueur sans téléphone', text: 'Tu lui montreras sa carte sur cet appareil, et tu voteras à sa place.', html: `<label class="field-label" for="nomLocal">Prénom</label><input id="nomLocal" class="text-input" type="text" maxlength="16" autocomplete="off" data-enter="ajouterLocalOk">`, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Ajouter', a: 'ajouterLocalOk', cls: 'primary' }] });
  setTimeout(() => { const el = document.getElementById('nomLocal'); if (el) el.focus(); }, 60);
};
A.ajouterLocalOk = () => {
  const el = document.getElementById('nomLocal'), v = el && el.value.trim(); if (!v) { if (el) el.focus(); return; }
  S.players.push({ id: 'L' + uid(), name: nomLibre(v, S.players.map(p => p.name)), local: true });
  S.ui.dialog = null; Store.save(); publierBientot(); render();
};
A.partager = async () => {
  const url = lienPartie(), text = `Rejoins le village ! Code ${OL.code}`;
  try { if (navigator.share) { await navigator.share({ title: 'Loup-Garou', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Lien copié.'); } catch (e) { toast('Donne le code ' + OL.code + ' à tes amis.'); }
};
A.toSetup = () => go('setup');
A.versSalonDirect = () => go(Tavlo.actif ? ecranHote() : 'salon');

/* ───────── Rôles ───────── */
function campLabel(r) { return ({ loups: 'Camp des loups', village: 'Camp du village', ambigu: 'Rôle ambigu', solo: 'Joue seul' })[r.id === 'lgb' ? 'solo' : r.camp] || ''; }
function viewSetup() {
  const st = compo(), R = S.setup.roles, c = buildComposition(st);
  const groups = GROUPS.map(gr => {
    const roles = ROLES.filter(r => r.group === gr.id);
    const rond = S.phone || Tavlo.actif, props = rond ? propositions() : {}, vu = rond && roles.find(r => r.id === S.ui.roleVu);
    if (rond) { // téléphone : des pictogrammes à toucher, et l'explication du dernier touché
      const L = roles.filter(r => !r.multi), nOn = L.filter(r => R[r.id]).length;
      return `<div class="group-title">${esc(gr.name)} <span class="n">${nOn ? nOn + ' choisi' + (nOn > 1 ? 's' : '') : ''}</span></div><div class="role-ronds">${L.map(r => `<button class="role-rond camp-${campOf(r.id)} ${R[r.id] ? 'sel' : ''} ${vu === r ? 'vu' : ''}" data-a="toggleRole" data-r="${r.id}" aria-pressed="${!!R[r.id]}"><span class="p">${icon(r.icon)}${props[r.id] ? `<i class="idee">${props[r.id].length}</i>` : ''}</span><span class="nm">${esc(roleName(r.id)).replace('Nécro', 'Nécro&shy;')}${r.cards > 1 ? ` ×${r.cards}` : ''}</span></button>`).join('')}</div>${vu ? `<p class="role-dit"><b>${esc(vu.name)}.</b> ${esc(vu.desc)}${props[vu.id] ? ` <em>Proposé par ${esc(props[vu.id].join(', '))}.</em>` : ''}</p>` : ''}`;
    }
    const tiles = roles.map(r => {
      if (r.multi) {
        const n = Math.max(0, r.id === 'loup' ? c.simpleWolves : c.simpleVill);
        return `<div class="role-tile camp-${campOf(r.id)} fixed ${n ? 'sel' : ''}">${roleArt(r.id)}<span class="nm">${esc(r.plural)} × ${n}</span><span class="ds">Se complète tout seul.</span></div>`;
      }
      const on = !!R[r.id];
      return `<button class="role-tile camp-${campOf(r.id)} ${on ? 'sel' : ''}" data-a="toggleRole" data-r="${r.id}" aria-pressed="${on}">${r.custom ? '<span class="badge">Tes rôles</span>' : ''}${roleArt(r.id)}<span class="nm">${esc(r.name)}${r.cards > 1 ? ` (${r.cards} joueurs)` : ''}</span><span class="ds">${esc(r.desc)}</span></button>`;
    }).join('');
    const nOn = roles.filter(r => !r.multi && R[r.id]).length;
    return `<div class="group-title">${esc(gr.name)} <span class="n">${nOn ? nOn + ' choisi' + (nOn > 1 ? 's' : '') : ''}</span></div><div class="role-grid">${tiles}</div>`;
  }).join('');
  const conseils = setupAdvice(st), T = Tavlo.actif, suite = T && !enJeu();
  return `<div class="screen" data-keep-scroll="setup"><div class="page">
    <div class="page-head"><button class="iconbtn" data-a="versSalonDirect" aria-label="${T ? 'Retour au jeu' : 'Retour au salon'}">${icon('exit-door')}</button><h2>${T ? 'Réglages' : 'Rôles'}</h2></div>
    <div class="setup">
      <div>
        ${T ? Tavlo.note() : ''}<div class="panel">${jetons(c, st)}</div>
        ${viewSavedComps()}
        <div class="panel counts">
          <div><span class="field-label">Joueurs ${T ? '' : S.setup.prevu ? '(prévus)' : '(dans le salon)'}</span>
            <div class="stepper">${T ? `<span class="val">${st.players}</span>` : `<button class="btn" data-a="players" data-d="-1" aria-label="Un joueur de moins">−</button><span class="val">${st.players}</span><button class="btn" data-a="players" data-d="1" aria-label="Un joueur de plus">+</button>`}</div>
            ${S.setup.prevu ? `<button class="btn small ghost" style="margin-top:8px" data-a="suivreSalon">Suivre le salon (${S.players.length})</button>` : ''}</div>
          <div><span class="field-label">Loups ${S.setup.wolvesAuto ? '(conseillé)' : `(conseillé : ${st.sug})`}</span>
            <div class="stepper"><button class="btn" data-a="wolves" data-d="-1" aria-label="Un loup de moins">−</button><span class="val">${st.wolves}</span><button class="btn" data-a="wolves" data-d="1" aria-label="Un loup de plus">+</button></div>
            ${!S.setup.wolvesAuto ? `<button class="btn small ghost" style="margin-top:8px" data-a="wolvesAuto">Conseillé</button>` : ''}</div>
        </div>
        ${hPropositions() ? `<div class="panel">${hPropositions()}</div>` : ''}${groups}${T ? '<div class="group-title">La partie</div>' + Tavlo.extras() : ''}
        <div class="group-title">Variantes</div>
        <div class="panel">
          <div class="toggle-row" style="border-top:0"><div><b>Capitaine</b><div class="muted" style="font-size:15px">Élu le 1er jour, sa voix compte double.</div></div><button class="switch ${st.capitaine ? 'on' : ''}" data-a="toggleOpt" data-o="capitaine" aria-pressed="${st.capitaine}" aria-label="Capitaine"></button></div>
          ${solo() ? '' : `<div class="toggle-row"><div><b>Garde Champêtre</b><div class="muted" style="font-size:15px">Chaque jour, peut lire une carte Nouvelle Lune. Il te faut les vraies cartes.</div></div><button class="switch ${st.garde ? 'on' : ''}" data-a="toggleOpt" data-o="garde" aria-pressed="${st.garde}" aria-label="Garde Champêtre"></button></div>`}
        </div>
        ${viewEventsSetup(S.setup, c.comp)}
      </div>
      <aside class="summary">
        <div class="panel" style="display:grid;gap:10px">
          <h3>Résumé</h3>
          <div class="sum-line"><span>Joueurs</span><b>${st.players}</b></div>
          <div class="sum-line"><span>Loups</span><b>${st.wolves}</b></div>
          <div class="sum-line"><span>Villageois et autres</span><b>${st.players - st.wolves}</b></div>
          ${c.extra ? `<div class="muted" style="font-size:14px">Avec le Voleur, deux cartes de plus restent au centre.</div>` : ''}
          ${c.problems.map(p => `<div class="alert err">${esc(p)}</div>`).join('')}
          ${conseils.map(p => `<div class="alert tip">${icon('info')}<span>${esc(p)}</span></div>`).join('')}
          ${T ? '' : '<button class="btn primary" data-a="versSalonDirect">Retour au salon</button>'}
          <button class="btn" data-a="compSave">${icon('save')}Enregistrer cette compo</button>
        </div>
      </aside>
    </div>
  </div>${S.phone || T ? `<div class="setup-bar ${T ? 'visible' : ''}"><div class="sb-info"><b>${st.players} joueurs · ${plural(st.wolves, 'loup', 'loups')}</b><span>${esc(c.problems[0] || (c.simpleVill > 0 ? plural(c.simpleVill, 'simple villageois complète', 'simples villageois complètent') : 'La compo est bonne.'))}</span></div>${suite ? `<button class="btn primary" data-a="rejouer">${icon('cycle')}Rejouer</button>` : `<button class="btn primary" data-a="versSalonDirect">${T ? 'Retour au jeu' : 'Au salon'}</button>`}</div>` : ''}</div>`;
}
function wolfSlotCards(st) { return Object.keys(st.roles).filter(id => st.roles[id] && ROLE[id] && ROLE[id].slot === 'wolf').length; }
function setupAdvice(st) {
  const R = st.roles, out = [], sug = st.sug;
  if ((R.lycan || R.wolfman) && !R.voyante) out.push(`${R.lycan && R.wolfman ? 'Le Lycan et le Wolfman ne servent' : R.lycan ? 'Le Lycan ne sert' : 'Le Wolfman ne sert'} à rien sans Voyante.`);
  if (R.necro && st.mode === 'clair') out.push('La Nécromancienne ne sert à rien en mode Clair : tous les rôles des morts sont déjà montrés.');
  if (R.cuisinier && st.wolves < 2) out.push('Le Cuisinier ne verra jamais de paire : il n’y a qu’un loup.');
  if (R.lgb && st.wolves < 2) out.push('Le Loup-Garou Blanc a besoin d’au moins un autre loup à dévorer.');
  if (R.sectaire) out.push('Abominable Sectaire : l’appli coupe le village en deux groupes au hasard, Lune et Soleil, visibles de tous.');
  if (!st.wolvesAuto) {
    if (st.wolves >= Math.ceil(st.players / 2)) out.push(`Beaucoup de loups : ${st.wolves} pour ${st.players} joueurs (conseillé : ${sug}). Ils risquent de gagner très vite.`);
    else if (st.wolves > sug + 1) out.push(`Plus de loups que conseillé (${sug}) : partie difficile pour le village.`);
    else if (st.wolves < sug - 1) out.push(`Moins de loups que conseillé (${sug}) : partie facile pour le village.`);
  }
  return out;
}
const apresReglage = () => { Tavlo.partager(); Store.save(); publierBientot(); render(); };
A.players = d => { const st = S.setup; st.prevu = Math.min(MAXJ, Math.max(MINJ, compo().players + (+d.d))); if (st.prevu === S.players.length) st.prevu = null; apresReglage(); };
A.suivreSalon = () => { S.setup.prevu = null; apresReglage(); };
A.wolves = d => { const c = compo(); S.setup.wolvesAuto = false; S.setup.wolves = Math.min(Tavlo.actif ? 5 : MAXJ, c.players - 1, Math.max(1, c.wolves + (+d.d))); apresReglage(); };
A.wolvesAuto = () => { S.setup.wolvesAuto = true; apresReglage(); };
A.toggleRole = d => { S.ui.roleVu = d.r; const r = S.setup.roles; if (r[d.r]) delete r[d.r]; else r[d.r] = 1; apresReglage(); };
A.toggleOpt = d => { S.setup[d.o] = !S.setup[d.o]; apresReglage(); };

/* ───────── Compos enregistrées ───────── */
function compOf() { const st = compo(); return clone({ players: st.players, wolves: st.wolves, wolvesAuto: st.wolvesAuto, roles: st.roles, capitaine: st.capitaine, garde: st.garde, events: st.events, mode: st.mode }); }
function compSummary(c) { const r = Object.keys(c.roles || {}).filter(id => c.roles[id] && ROLE[id]).map(id => ROLE[id].name); return `${c.players} joueurs · ${plural(c.wolves, 'loup', 'loups')}${r.length ? ' · ' + r.join(', ') : ''}`; }
function viewSavedComps() {
  if (!S.comps.length) return '';
  return `<div class="group-title">Compos enregistrées</div><div class="panel saved-comps">${S.comps.map((c, i) => `<div class="saved-comp">
    <button class="btn small" data-a="compLoad" data-i="${i}">${icon('save')}<span><b>${esc(c.name)}</b><small>${esc(compSummary(c.setup))}</small></span></button>
    <button class="iconbtn small" data-a="compDel" data-i="${i}" aria-label="Supprimer la compo ${esc(c.name)}">${icon('cross-mark')}</button></div>`).join('')}</div>`;
}
A.compLoad = d => {
  const c = S.comps[+d.i]; if (!c) return;
  const x = clone(c.setup), n = x.players; delete x.players;
  const { rythme, mini, votes, finir, mot, cachee } = S.setup;
  S.setup = Object.assign(defaultSetup(), { rythme, mini, votes, finir, mot, cachee }, x, { prevu: n === S.players.length ? null : n });
  toast(`Compo « ${c.name} » chargée.`); apresReglage();
};
A.compDel = d => { const c = S.comps[+d.i]; if (c) openDialog({ title: 'Supprimer cette compo ?', text: `« ${c.name} » sera retirée des compos enregistrées.`, buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Supprimer', a: 'compDelOk', args: { i: d.i }, cls: 'primary' }] }); };
A.compDelOk = d => { S.comps.splice(+d.i, 1); S.ui.dialog = null; Store.save(); render(); };
A.compSave = () => {
  const c = compOf();
  openDialog({ title: 'Enregistrer cette compo', text: compSummary(c), html: `<label class="field-label" for="compName">Nom de la compo</label><input id="compName" class="text-input" type="text" maxlength="40" value="${c.players} joueurs" data-enter="compSaveOk" autocomplete="off">`,
    buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Enregistrer', a: 'compSaveOk', cls: 'primary', icon: 'save' }] });
  setTimeout(() => { const el = document.getElementById('compName'); if (el) { el.focus(); el.select(); } }, 60);
};
A.compSaveOk = () => {
  const el = document.getElementById('compName'), name = (el && el.value.trim()) || compo().players + ' joueurs';
  const i = S.comps.findIndex(c => c.name.toLowerCase() === name.toLowerCase()), item = { name, setup: compOf(), at: Date.now() };
  if (i >= 0) S.comps[i] = item; else S.comps.push(item);
  S.ui.dialog = null; Store.save(); toast(`Compo « ${name} » enregistrée.`);
};

/* ───────── Distribution ───────── */
A.startGame = () => {
  const non = pasPret(); if (non) return toast(non);
  S.ui.placePrise = null; S.present = null; S.ui.showRoles = false; S.ui.pick = null; S.ui.dialog = null;
  Undo.stack = [];
  S.game = newGame(compo(), S.players);
  if (solo()) { // nouvelle partie : les discussions d'avant s'effacent
    S.game.auto = { rythme: S.setup.rythme, mini: S.setup.mini }; OL.envoi = {}; OL.lu = [];
    Net.publier(OL.code, { 'chat/v': null, 'chat/l': null, 'chat/m': null, 'chat/s': null, 'chat/f': null, 'chat/a': null }).catch(() => {}); veillerAuto();
  }
  enterStep('dist'); keepAwake(); pousserImages(); go(ecranHote()); changed();
};

/* ───────── Présentation des rôles (sur tous les téléphones) ───────── */
function presentList() {
  const c = buildComposition(compo()).comp;
  return ['loup', 'gml', 'ipdl', 'lgb', 'wolfman', ...ROLES.filter(r => r.group !== 'loups' && !r.multi).map(r => r.id), 'villageois'].filter(id => c[id] > 0).map(id => ({ id, n: ROLE[id].multi ? c[id] : (ROLE[id].cards || 1) }));
}
A.present = () => { S.present = { list: presentList(), idx: 0 }; pousserImages(); go('present'); };
A.presentNav = d => { const P = S.present; if (!P) return; const i = P.idx + (+d.d); if (i >= P.list.length) return A.presentEnd(); P.idx = Math.max(0, i); publierBientot(); render(); };
A.presentEnd = () => { S.present = null; go('salon'); };
function presentHtml(id, n) { const r = ROLE[id]; return `<div class="present">${gameCard(id, { size: 'lg' })}<div class="present-txt"><h3>${esc(r.name)}${n > 1 ? ` <span class="muted" style="font-size:.5em">× ${n}</span>` : ''}</h3><div class="present-camp">${esc(campLabel(r))}</div><p>${esc(ROLE_LONG[id] || r.desc)}</p></div></div>`; }
function viewPresent() {
  const P = S.present; if (!P) return viewSalon();
  const it = P.list[P.idx], last = P.idx === P.list.length - 1;
  return `<div class="screen"><div class="page" style="max-width:1000px">
    <div class="page-head"><button class="iconbtn" data-a="presentEnd" aria-label="Retour au salon">${icon('exit-door')}</button><h2>Les rôles</h2><span class="soiree-pill">${P.idx + 1} / ${P.list.length}</span></div>
    ${presentHtml(it.id, it.n)}
    <p class="muted centre">Chaque joueur voit la même carte sur son téléphone.</p>
    <div class="row" style="justify-content:space-between;margin-top:20px"><button class="btn big" data-a="presentNav" data-d="-1" ${P.idx === 0 ? 'disabled' : ''}>Précédent</button><button class="btn primary big" data-a="presentNav" data-d="1">${last ? 'Terminer' : 'Suivant'} ${icon('play-button')}</button></div>
  </div></div>`;
}

/* ───────── Fin de partie ───────── */
function viewEnd() {
  const g = S.game; if (!g || !g.ended) return viewSalon();
  return `<div class="screen" data-keep-scroll="fin"><div class="end">
    ${finHtml(g.ended.winner, `${S.soiree ? S.soiree.village : ''} · ${plural(g.night, 'nuit', 'nuits')}`, makePub().seats, evPactes(g), 0, g.ended.text)}
    <div class="row centre"><button class="btn small" data-a="recit">${icon('scroll-unfurled')}Le récit de la partie</button><button class="btn small ghost" data-a="notOver">${icon('anticlockwise-rotation')}Ce n’est pas fini</button><button class="btn small" data-a="compSave">${icon('save')}Enregistrer la compo</button></div>
    <div class="row centre">${Tavlo.actif ? Tavlo.basHote() : `<button class="btn primary big" data-a="versSalonOk">${icon('cycle')}Nouvelle partie</button><button class="btn" data-a="endSoiree">${icon('exit-door')}Terminer la soirée</button>`}</div>
  </div></div>`;
}
// Même écran pour le narrateur et les joueurs : tous les rôles sont révélés
function finHtml(w, sous, seats, pactes, moi, raison) {
  const x0 = moi && seats.find(x => x.n === moi), bilan = !x0 || w === 'egalite' ? '' : `<div class="bilan ${x0.v ? 'gagne' : ''}">${x0.v ? 'Tu as gagné !' : 'Tu as perdu.'}</div>`;
  return `<div class="crown">${icon(w === 'loups' ? 'wolf-howl' : w === 'egalite' ? 'tombstone' : 'crown')}</div>
    <h1>${esc(titreFin(w))}</h1>${bilan}${raison ? `<div class="raison">${esc(raison)}</div>` : ''}<p>${esc(sous)}</p>
    <div class="fin-roles">${seats.map(x => `<div class="fin-role ${x.a ? '' : 'mort'} ${x.n === moi ? 'moi' : ''} ${x.v ? 'gagne' : ''}">${roleArt(x.r)}<span><b>${esc(x.name)}</b>${esc(roleName(x.r))}${x.w && !WOLF_ROLES.has(x.r) ? ' (devenu loup)' : ''}${x.l ? ` ${icon('hearts')}` : ''}</span>${x.a ? '' : icon('tombstone', 'ptombe')}</div>`).join('')}</div>
    ${pactes && pactes.length ? `<div class="panel ev-end"><b>${icon('devil-mask')} Pacte avec le Diable</b>${pactes.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : ''}`;
}
A.versSalonOk = () => { S.game = null; S.ui.dialog = null; S.ui.showRoles = false; rangerJoueurs(); Store.save(); go('salon'); };
A.endSoiree = () => openDialog({ title: 'Terminer la soirée ?', text: 'La partie se ferme pour tout le monde. Tes réglages, tes compos et tes images restent sur cet appareil.', html: peutPasser() && eligibles().length ? `<div class="row"><button class="btn small" data-a="passerHote">${icon('crown')}Laisser la main à quelqu’un</button></div>` : '', buttons: [{ label: 'Annuler', a: 'closeDialog' }, { label: 'Terminer', a: 'endSoireeOk', cls: 'primary' }] });
A.endSoireeOk = () => { Net.fermer(OL.code).catch(() => {}); sortir('Soirée terminée.'); };
