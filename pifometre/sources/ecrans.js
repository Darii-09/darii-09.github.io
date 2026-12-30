/* ═════════ Les écrans ═════════ */
const mesChiffres = {}; // ce que j'avais comme chiffre, pour me le rappeler pendant que les autres devinent
const haut = g => `<header class="haut"><span class="ou">${g}</span><span class="chrono" data-chrono aria-live="off"></span><button class="rond-btn" data-a="menu" aria-label="Menu">${ico('menu')}<i class="badge" data-badge hidden></i></button></header>`;
const laManche = p => (p.n >= p.N ? 'Dernière manche' : `Manche ${p.n} sur ${p.N}`);
const NOMS_O = { dessin: 'dessin', texte: 'texte', emoji: 'texte en émojis', voix: 'doublage' };
const deQui = n => (/^[aeiouyhâàéèêëîïôöùûü]/i.test(n) ? 'd’' : 'de ') + n;
const titreItem = x => (x.ty === 'nous' ? `La question sur ${x.u === OL.uid ? 'toi' : vraiNom(x.u)}` : x.u === OL.uid ? `Ton ${NOMS_O[x.ty]}` : `Le ${NOMS_O[x.ty]} ${deQui(vraiNom(x.u))}`);
const quest = x => phrase(x, vraiNom(x.u), false), dire = x => phrase(x, vraiNom(x.u), true);
const colle = t => esc(t).replace(/ %/g, '\u00a0%');
const gras = (t, p) => esc(t).replace(`${p} %`, `<strong>${p} %</strong>`);
const attendue = p => p.att && p.att.includes(OL.uid), present_ = u => { const j = jp(u); return j && (j.robot || !OL.joueurs[u] || OL.joueurs[u].en !== false); };

function vue() {
  if (Tavlo.actif && U.ecran !== 'jeu') return Tavlo.vueAttente();
  if (U.ecran !== 'jeu') return U.ecran === 'accueil' ? vAccueil() : vEntree();
  const p = OL.pub; if (!p) return { c: 'attente-pub', cls: 'centre', h: '<div class="bloc"><p class="tit">On entre…</p></div>' };
  if (!moi()) return { c: 'verif', cls: 'centre', h: `${haut('Un instant')}<div class="bloc"><p class="tit">On vérifie que c’est toi</p><p>Ta place va t’être rendue dans quelques secondes.</p></div>` };
  if (Tavlo.regl && hote() && S) return Tavlo.vueReglages(p);
  if (p.ph === 'salon') return vSalon(p);
  const e = p.e, f = { intro: vIntro, creer: vCreer, scene: vScene, devine: vDevine, reveal: vReveal, galerie: vGalerie, finIntrus: vFinIntrus, duel: vDuel, finDuel: vFinDuel, chaine: vChaine, bilan: vBilan, prix: vPrix, podium: vPodium }[e.t];
  if (OL.priv && OL.priv.i && OL.priv.i.p != null) mesChiffres[OL.priv.i.j] = OL.priv.i.p;
  return f(p, e);
}

/* ───────── Accueil et entrée ───────── */
function vAccueil() {
  const s = lireJson(CLE.sess, null), ok = s && s.code && Date.now() - s.t < 12 * 36e5;
  return { c: 'accueil', cls: 'accueil', h: `<a class="lien retour" href="../">La Table</a><div class="logo">${teleSvg(68)}<h1>Pifomètre</h1></div><p class="sous">Dessine, écris ou joue la comédie. Les autres devinent ton chiffre au pif.</p>${hAppli()}<div class="pile">${case_('rep')}<button class="btn" data-a="versCreer">Créer une partie</button><button class="btn s" data-a="versCode">J’ai un code</button><button class="lien" data-a="regles">Comment on joue</button></div>`, s: { rep: ok ? `<button class="btn m" data-a="reprendre" ${U.occupe ? 'disabled' : ''}>Reprendre la partie ${esc(s.code)}</button>${U.err ? `<p class="err" role="alert">${esc(U.err)}</p>` : ''}` : '' } };
}
A.versCreer = () => { U.ecran = 'creer'; U.err = ''; render(); }; A.versCode = () => { U.ecran = 'code'; U.err = ''; render(); }; A.versAccueil = () => { U.ecran = 'accueil'; U.err = ''; render(); };
function vEntree() {
  const c = U.ecran === 'code';
  return { c: 'entree-' + U.ecran, cls: 'centre', h: `<button class="lien retour" data-a="versAccueil">Retour</button><form class="bloc" data-f="${c ? 'rejoindre' : 'creer'}"><p class="tit">${c ? 'Rejoindre une partie' : 'Créer une partie'}</p>${hAppli()}${c ? `<label class="champ code"><span>Le code</span><input id="codeIn" data-i="codeIn" maxlength="6" placeholder="ABCDEF" value="${esc(U.code)}" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"></label>` : ''}<div class="nom-photo"><label class="champ"><span>Ton prénom</span><input id="nomIn" data-i="nomIn" maxlength="14" value="${esc(U.nom)}" autocomplete="given-name" autocorrect="off"></label>${case_('photo')}</div>${case_('err')}${case_('bt')}</form>`,
    s: { photo: boutonPhoto(), err: U.err ? `<p class="err" role="alert">${esc(U.err)}</p>` : '', bt: `<button class="btn" ${U.occupe ? 'disabled' : ''}>${U.occupe ? 'Un instant…' : c ? 'Entrer' : 'Créer'}</button>` }, m: () => { const i = c && !U.code ? $('#codeIn') : U.nom ? null : $('#nomIn'); if (i) i.focus(); } };
}
A.nomIn = v => { U.nom = v; }; A.codeIn = (v, e) => { U.code = v.toUpperCase().replace(/[^A-Z]/g, ''); if (e.value !== U.code) e.value = U.code; };

/* ───────── Le salon ───────── */
const secs = s => (!s ? 'Libre' : s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s / 60} min`);
function duree(r, n) { const cr = (r.dessin || 100) * .85, dv = (r.vote || 25) * .55 + 11; return Math.max(5, 5 * Math.round((r.manches * (cr + n * dv + 14) + 90) / 300)); }
const choix = (k, v, L, f) => `<label class="choix"><span>${f}</span><select data-ch="reg" data-k="${k}">${L.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${secs(x)}</option>`).join('')}</select></label>`;
const hReglages = (r, n, props, nperso, plus) => `<section class="carte"><h2>La partie</h2><div class="ligne"><span>Manches</span><span class="pas"><button class="rond-btn" data-a="manches" data-d="-1" ${r.manches <= 2 ? 'disabled' : ''} aria-label="Une de moins">${ico('moins')}</button><b>${r.manches}</b><button class="rond-btn" data-a="manches" data-d="1" ${r.manches >= 6 ? 'disabled' : ''} aria-label="Une de plus">${ico('plus')}</button></span></div><p class="petit">Environ ${duree(r, n)} minutes à ${n}. La dernière manche est toujours le mélange final.${n >= 9 && r.manches > 3 ? ' Vous êtes nombreux : 3 manches suffisent.' : ''}</p>
      <h3>Modes</h3><div class="modes">${CHOIX_MODES.map(m => `<button data-a="mode" data-m="${m}" aria-pressed="${r.modes.includes(m)}" class="${r.modes.includes(m) ? 'on' : ''}"><b>${MODES[m].nom}</b><span>${n < MODES[m].min ? `Dès ${MODES[m].min} joueurs` : MODES[m].d}</span></button>`).join('')}</div>
      <h3>Consignes</h3><div class="puces"><button class="puce ${r.niveau === 'p' ? 'on' : ''}" data-a="niveau" data-n="p" aria-pressed="${r.niveau === 'p'}">Tout public</button><button class="puce ${r.niveau === 'a' ? 'on' : ''}" data-a="niveau" data-n="a" aria-pressed="${r.niveau === 'a'}">Entre amis</button></div>
      ${props.map(x => `<div class="ligne prop"><span><small>${esc(x.de)} propose</small>${colle(phrase({ ty: x.ty === 'imite' ? 'voix' : x.ty, g: x.ty === 'imite' ? 'imite' : '', ph: x.ph, p: 60 }, '(prénom)', true))}</span><button class="rond-btn oui" data-a="propJuge" data-id="${x.id}" data-ok="1" aria-label="Accepter">${ico('ok')}</button><button class="rond-btn" data-a="propJuge" data-id="${x.id}" data-ok="0" aria-label="Refuser">${ico('croix')}</button></div>`).join('')}
      <div class="deux"><button class="btn s mini" data-a="proposer">Ajouter la vôtre</button>${nperso ? `<button class="btn s mini" data-a="voirPerso">Voir vos ${nperso}</button>` : ''}</div>
      <h3>Temps</h3><div class="temps">${choix('dessin', r.dessin, TEMPS.dessin, 'Dessiner')}${choix('texte', r.texte, TEMPS.texte, 'Écrire, parler')}${choix('vote', r.vote, TEMPS.vote, 'Deviner')}</div><p class="petit">Quand tout le monde a fini, on avance sans attendre. En temps libre, on attend tout le monde.</p>
      <h3>Voix</h3><div class="puces"><button class="puce ${r.voix === 'enr' ? 'on' : ''}" data-a="regVoix" data-v="enr" aria-pressed="${r.voix === 'enr'}">Enregistrée</button><button class="puce ${r.voix === 'direct' ? 'on' : ''}" data-a="regVoix" data-v="direct" aria-pressed="${r.voix === 'direct'}">En direct</button></div><p class="petit">${r.voix === 'enr' ? 'Tout le monde s’enregistre en même temps. En appel sur le même téléphone, le micro peut être bloqué : choisis alors « En direct ».' : 'Chacun son tour, à voix haute ou dans l’appel. Six personnes au plus par manche.'}</p>${plus || ''}</section>`;
function vSalon(p) {
  if (Tavlo.actif) return Tavlo.vueSalon(p);
  const h = hote(), r = p.reg, n = p.js.length, url = location.origin + location.pathname + '#' + OL.code;
  const gens = p.js.map(j => `<div class="gars">${tete(j[0], 'l')}<b>${esc(nomDe(j[0]))}</b>${j[0] === p.h ? `<small>Hôte</small>` : j[4] ? '<small>Robot</small>' : ''}${h && j[0] !== p.h ? `<button class="ote" data-a="oter" data-id="${j[0]}" aria-label="Retirer ${esc(j[1])}">${ico('croix')}</button>` : ''}</div>`).join('');
  const reglages = h ? hReglages(r, n, p.prop || [], p.nperso)
    : `<section class="carte"><h2>La partie</h2><p>${r.manches} manches, environ ${duree(r, n)} minutes. ${r.niveau === 'a' ? 'Consignes entre amis.' : 'Consignes tout public.'}</p><div class="puces fixes">${r.modes.map(m => `<span class="puce on">${MODES[m].nom}</span>`).join('')}</div><button class="btn s mini" data-a="proposer">Proposer une consigne</button></section>`;
  return { c: 'salon' + (h ? 'H' : ''), cls: 'salon', h: `${haut('Le salon')}<div class="cols"><section class="carte invite"><h2 class="code">${esc(OL.code)}</h2>${case_('part')}</section>${case_('gens')}${case_('reg')}</div>${case_('bas', 'bas')}`,
    s: { part: `<button class="btn" data-a="partager">${ico('partage')}Inviter</button><button class="lien" data-a="qr">QR code</button>`,
      gens: `<section class="carte"><h2>${plur(n, 'joueur', 'joueurs')}</h2><div class="gens">${gens}${h && n < MAX ? `<button class="gars robot" data-a="robot"><span class="tete l">${ico('robot')}</span><b>Robot</b><small>Ajouter</small></button>` : ''}</div>${maPhotoUrl() ? '' : `<button class="lien" data-a="photo">Ajouter ma photo</button>`}</section>`,
      reg: reglages, bas: h ? `<button class="btn" data-a="lancer" ${n < 3 ? 'disabled' : ''}>${n < 3 ? `Il manque ${plur(3 - n, 'joueur', 'joueurs')}` : 'Commencer'}</button>` : `<p>${esc(vraiNom(p.h))} prépare la partie.</p>` } };
}
const regler = f => { if (!hote() || (S.phase !== 'salon' && !Tavlo.actif)) return; f(S.reg); Tavlo.partager(); ecrireCle(CLE.reg, JSON.stringify(S.reg)); publierBientot(); persister(); };
A.manches = d => regler(r => { r.manches = Math.max(2, Math.min(6, r.manches + +d.d)); });
A.mode = d => regler(r => { if (r.modes.includes(d.m)) { if (r.modes.length > 1) r.modes = r.modes.filter(m => m !== d.m); else toast('Garde au moins un mode.'); } else r.modes = CHOIX_MODES.filter(m => m === d.m || r.modes.includes(m)); });
A.niveau = d => regler(r => { r.niveau = d.n; }); A.regVoix = d => regler(r => { r.voix = d.v; }); A.reg = (d, e) => regler(r => { r[d.k] = +e.value; });
A.robot = () => { if (!hote() || S.js.length >= MAX) return; const nom = ROBOTS.find(x => !S.js.some(j => norm(j.nom) === norm(x))) || 'Robot ' + S.js.length; S.js.push(nouveauJoueur('robot-' + jeton(), nom, couleurLibre(), true)); publierBientot(); persister(); };
A.oter = d => { const j = J(d.id); if (!j) return; if (S.phase === 'salon') S.js.splice(S.js.indexOf(j), 1); else j.parti = 1; if (!j.robot) Net.retirer(OL.code, j.id).catch(() => {}); delete OL.joueurs[j.id]; publierBientot(); persister(); verifier(); };
A.lancer = () => { if (S.js.filter(j => !j.parti).length >= 3) lancerPartie(); };
A.partager = async () => { const url = location.origin + location.pathname + '#' + OL.code; try { if (navigator.share) await navigator.share({ title: 'Pifomètre', text: `Rejoins ma partie de Pifomètre, code ${OL.code}`, url }); else { await navigator.clipboard.writeText(url); toast('Lien copié.'); } } catch (e) { if (e && e.name !== 'AbortError') ouvrirDial({ titre: 'Le lien', vue: () => `<p class="url">${esc(url)}</p>` }); } };
A.qr = () => ouvrirDial({ titre: `Code ${OL.code}`, vue: () => `<div class="qr">${Net.qr(location.origin + location.pathname + '#' + OL.code)}</div>` });
A.regles = () => ouvrirDial({ titre: 'Comment on joue', vue: () => `<p>Tu reçois une consigne avec un pourcentage secret, par exemple « Dessine un chat fâché à 60 % ». Tu dessines, tu écris ou tu parles. Ensuite, on passe les réponses une par une, et les autres devinent ton chiffre.</p><p>Plus on est proche, plus on marque : 100 points pile dessus, 80 à dix près. Tu marques aussi quand les autres devinent bien ton chiffre.</p><dl>${CHOIX_MODES.concat('finale').map(m => `<dt>${MODES[m].nom}</dt><dd>${MODES[m].r}</dd>`).join('')}</dl><p>À la fin, on vote pour la meilleure réponse de chaque sorte. Chaque prix vaut 100 points.</p>` });
A.menu = () => ouvrirDial({ titre: 'Menu', boutons: [{ t: 'Fermer', a: 'fermerDial' }], vue: () => { if (Tavlo.actif) return Tavlo.menu(); const h = hote(), n = nonLus(), j = OL.pub && OL.pub.ph === 'jeu';
  return `<div class="liste">${h && j && !['podium'].includes(OL.pub.e.t) ? `<button class="btn" data-a="passer">Passer cette étape</button>` : ''}<button class="btn s" data-a="menuChat">Discussion${n ? ` (${n})` : ''}</button><button class="btn s" data-a="regles">Comment on joue</button><button class="btn s" data-a="photo">Ma photo</button>${OL.pub && OL.pub.ph !== 'salon' ? '<button class="btn s" data-a="proposer">Proposer une consigne</button>' : ''}<button class="btn s" data-a="muet" aria-pressed="${muet()}">${muet() ? 'Remettre le son des voix' : 'Couper le son des voix ici'}</button>${h ? `<button class="btn s" data-a="passerHote">Changer d’hôte</button>${j ? '<button class="btn s" data-a="retourSalon">Revenir au salon</button><button class="btn s" data-a="retirerQui">Retirer quelqu’un</button>' : ''}` : ''}<button class="btn rouge" data-a="quitter">${h ? 'Fermer la partie' : 'Quitter la partie'}</button></div>`; } });
A.menuChat = () => { A.fermerDial(); A.chat(); };
A.passer = () => { A.fermerDial(); if (S && S.g && S.g.e && S.g.e.t !== 'podium') suite(); };
A.retourSalon = () => ouvrirDial({ titre: Tavlo.actif ? 'Arrêter la partie ?' : 'Revenir au salon ?', vue: () => '<p>La partie en cours s’arrête et les points sont perdus.</p>', boutons: [{ t: Tavlo.actif ? 'Oui, arrêter' : 'Oui, revenir', c: 'rouge', a: 'rejouer', d: { stop: 1 } }, { t: 'Continuer', a: 'fermerDial' }] });
A.retirerQui = () => ouvrirDial({ titre: 'Retirer quelqu’un', vue: () => `<div class="liste">${S.js.filter(j => !j.parti && j.id !== OL.uid).map(j => `<button class="btn s" data-a="oterDial" data-id="${j.id}">${esc(j.nom)}</button>`).join('')}</div>` });
A.oterDial = d => { A.fermerDial(); A.oter(d); };
A.rejouer = () => { if (!hote()) return; if (DIAL) A.fermerDial(); S.phase = 'salon'; S.g = null; S.js = S.js.filter(j => !j.parti); publierBientot(); persister(); };

/* ───────── Morceaux communs ───────── */
function hQui(p) { // qui a fini, qui on attend
  const at = p.att || [], faits = p.faits || [];
  return `<div class="qui">${(p.part || []).filter(jp).map(u => `<div class="${at.includes(u) && !faits.includes(u) ? 'pas' : ''}">${tete(u, 'm')}${faits.includes(u) ? `<i class="coche">${ico('ok')}</i>` : !at.includes(u) ? `<i class="coche a">${ico('crayon')}</i>` : ''}</div>`).join('')}</div>`;
}
function hAttend(p, verbe) { const L = (p.att || []).filter(u => !p.faits.includes(u) && present_(u)); return !L.length ? 'Tout le monde a fini !' : L.length > 3 ? `Encore ${L.length} joueurs` : `${et(L.map(u => (u === OL.uid ? 'toi' : vraiNom(u))))} ${L.length > 1 ? verbe[1] : verbe[0]}`; }
const hPasser = () => (hote() ? '<button class="lien" data-a="passer">Ne plus attendre</button>' : '');
function vAttente(p, e, cle, tv, titre, verbe, plus) {
  return { c: `att-${e.k}-${cle}`, cls: 'jeu attente', barre: true, h: `${haut(laManche(p))}${case_('tv', 'z-tv')}<p class="tit">${titre}</p>${case_('mot', 'mot')}${case_('qui')}${case_('plus', 'mot')}`, s: { tv: tv || '', mot: esc(hAttend(p, verbe)), qui: hQui(p), plus: (plus || '') + hPasser() } };
}
const suiteBt = p => { const r = maRep(), n = (p.faits || []).length, N = (p.att || []).length; return attendue(p) ? `<button class="btn s suite" data-a="suite" ${r && r.f ? 'disabled' : ''}>${r && r.f ? `On attend les autres (${n} sur ${N})` : 'Suite'}</button>` : ''; };
A.suite = () => repondre({ f: 1 });

function vIntro(p, e) { const m = MODES[p.mode]; return { c: 'intro-' + e.k, cls: 'jeu intro', barre: true, h: `${haut(laManche(p))}<div class="bloc"><h1>${m.nom}</h1><p>${m.r}</p>${p.direct ? '<p>Chacun son tour, en direct.</p>' : ''}${pifSeul()}</div>` }; }
const pifSeul = () => `<svg class="pif" viewBox="-60 -50 120 100" aria-hidden="true">${pif(0, 0, 1)}</svg>`;

/* ───────── Créer ───────── */
const TEL = { k: '', v: null }; const BR = { j: '', t: '' }; let enEnvoi = '';
function brouillon(j) { if (BR.j !== j) { const b = lireJson('pifometre.brouillon', null); BR.j = j; BR.t = b && b.j === j && b.t ? b.t : ''; } return BR; }
const noterBrouillon = t => { BR.t = t; ecrireCle('pifometre.brouillon', JSON.stringify({ j: BR.j, t })); };
function vCreer(p, e) {
  const q = OL.priv && OL.priv.k === e.k ? OL.priv : null, x = q && q.i, r = maRep();
  if (!p.part.includes(OL.uid)) return vAttente(p, e, 'tard', '', 'Tu joues dès la prochaine manche', ['n’a pas fini', 'n’ont pas fini']);
  if (!x) return attendue(p) ? { c: 'prep' + e.k, cls: 'centre', h: `${haut(laManche(p))}<div class="bloc"><p class="tit">Ta consigne arrive…</p></div>` } : vAttente(p, e, 'spect', '', 'Les autres se préparent', ['n’a pas fini', 'n’ont pas fini']);
  if (r && r.f) return vAttente(p, e, 'fini', x.ty === 'nous' ? tele(`<div class="o-nous"><b class="gros-pct">${r.v} %</b></div>`) : tele(hMienne(x)), p.mode === 'nous' ? 'C’est noté' : 'C’est envoyé', ['n’a pas fini', 'n’ont pas fini'], `<button class="lien" data-a="modifier">${p.mode === 'nous' ? 'Changer mon chiffre' : 'Modifier'}</button>`);
  const chg = q.pc && q.ch ? `<button class="chg" data-a="changer" data-j="${x.j}">Changer <b>${q.ch}</b></button>` : '';
  if (x.ty === 'nous') return { c: `nous-${x.j}`, cls: 'jeu', h: `${haut(laManche(p))}<div class="q"><p>${esc(quest(x))}</p>${chg}</div><p class="mot">Réponds pour toi, en secret. Les autres devineront.</p>${hCadran(x.j)}<button class="btn" data-a="nousOk">C’est <span data-pct></span></button>`, m: monterCadran };
  if (q.prev && !(TEL.k === e.k && TEL.v != null)) return { c: `tel-${x.j}`, cls: 'jeu', h: `${haut(`Passage ${p.tour + 1} sur ${p.tours}`)}<div class="q"><p>${esc(quest(x))}</p></div>${case_('tv', 'z-tv')}${hCadran(x.j)}<button class="btn" data-a="telOk">Je vois <span data-pct></span></button>`, s: { tv: tele(hOeuvre({ j: q.prev, ty: 'dessin' })) }, m: monterCadran };
  const pc = q.prev ? TEL.v : x.p, cons = q.prev ? `Redessine ${esc(x.ph.replace('#', pc + ' %')).replace(`${pc} %`, `<strong>${pc} %</strong>`)}` : x.b ? `Dessine un mélange : <strong>${x.p} % ${esc(sansArticle(x.a))}</strong>, ${100 - x.p} % ${esc(sansArticle(x.b))}` : gras(dire(x), x.p);
  const tete0 = `${haut(p.mode === 'tel' ? `Passage ${p.tour + 1} sur ${p.tours}` : laManche(p))}<div class="q"><p>${cons}</p>${chg}</div>`, bas = `<div class="pied">${case_('nb', 'nb')}${case_('bt')}</div>`, S0 = { nb: `${p.faits.length} sur ${p.att.length}<br>ont fini`, bt: `<button class="btn" data-a="rendre" ${enEnvoi === e.k ? 'disabled' : ''}>${enEnvoi === e.k ? 'Envoi…' : 'J’ai fini'}</button>` };
  if (x.ty === 'dessin') return { c: `des-${x.j}`, cls: 'jeu dessiner', h: `${tete0}<div class="z-tv"><div class="tele"><div class="ecran" id="atelier"></div></div></div>${hOutils()}${bas}`, s: S0, m: () => monterAtelier($('#atelier'), x.j) };
  if (x.ty === 'emoji') { brouillon(x.j); const n = graphs(BR.t).length; return { c: `emo-${x.j}`, cls: 'jeu', h: `${tete0}<div class="tele"><div class="ecran">${case_('vu', 'o-emoji saisie')}</div></div><div class="palette">${EMOJIS.map(g => `<button data-a="emo" data-e="${g}">${g}</button>`).join('')}</div>${bas}`, s: Object.assign(S0, { vu: `${n ? esc(BR.t) : '<small>Choisis jusqu’à huit émojis</small>'}${n ? `<button class="rond-btn" data-a="emoMoins" aria-label="Effacer le dernier">${ico('retour')}</button>` : ''}` }) }; }
  if (x.ty === 'voix') { preparerVoix(x.j); if (!VX.d) { const b = lireJson('pifometre.brouillon', null); if (b && b.j === x.j && b.v) { VX.d = b.v; VX.etat = 'fait'; } } const rec = VX.etat === 'rec';
    return { c: `voix-${x.j}`, cls: 'jeu', h: `${tete0}<div class="tele"><div class="ecran">${case_('vx', 'o-voix')}</div></div>${case_('mic', 'mic')}${bas}`, s: Object.assign(S0, { vx: rec ? `<b class="rec">Ça enregistre</b><i class="jauge" style="--s:${VOIX_MAX}s;--e:-${Date.now() - VX.t0 < 400 ? 0 : (Date.now() - VX.t0) / 1000 | 0}s"></i><small>${VOIX_MAX} secondes au plus</small>` : VX.d ? `${onde(VX.d)}<button class="btn mini" data-a="ecouter" data-j="moi">${ico('lire')}Réécouter</button>` : `<small>${VX.etat === 'calcul' ? 'Un instant…' : 'Rien d’enregistré pour l’instant'}</small>`, mic: `<button class="micro ${rec ? 'on' : ''}" data-a="enregistrer" aria-label="${rec ? 'Arrêter' : 'Enregistrer'}">${ico(rec ? 'stop' : 'micro')}</button><span>${rec ? 'Touche pour arrêter' : VX.etat === 'demande' ? 'Autorise le micro' : VX.d ? 'Recommencer' : 'Touche pour parler'}</span>${VX.err ? `<p class="err" role="alert">${esc(VX.err)}</p>` : ''}` }), m: () => () => arreterEnreg(true) }; }
  brouillon(x.j); return { c: `txt-${x.j}`, cls: 'jeu', h: `${tete0}<div class="tele"><div class="ecran o-ecrire"><textarea id="texteIn" data-i="texteIn" maxlength="140" placeholder="Écris ici, sans donner le chiffre" aria-label="Ta réponse">${esc(BR.t)}</textarea></div></div>${bas}`, s: S0, m: () => { if (matchMedia('(pointer: fine)').matches) $('#texteIn').focus(); } };
}
const graphs = t => [...new Intl.Segmenter('fr', { granularity: 'grapheme' }).segment(t || '')].map(x => x.segment || x[0]);
const EMOJIS = graphs('😀😂🥹😍😎🤔😐🙄😴🥱😬😳😱😭😤😡🤬🤯🥴🤢🤮🤧😷🥳🤩😇🤠🤡👻💀👽🤖💩👀👋👍👎👏🙏💪🤝🧠❤️💔💯💥💨💤🔥⭐✨🌈☀️🌧️⛈️❄️🌊🌵🌲🌹🍀🍄🐶🐱🐭🐻🐼🐸🐔🐧🦆🦉🐴🦄🐝🐌🐢🐍🦖🐙🦈🐟🍎🍌🍕🍔🌮🍝🧀🥦🍰🍩☕🍺🧃⚽🏀🎮🎲🎸🎤🎧🎬📚✏️💻📱⏰💡🔨🧨💣🔑🚗🚌🚲✈️🚀⛵🏠🏫🏥🏖️⛺🏔️🗿👑🎩👟🎁🎈🏆🥇💰✅❌❓❗➡️⬆️⬇️🔄');
A.emo = d => { if (graphs(BR.t).length >= 8) return toast('Huit émojis, c’est le maximum.'); noterBrouillon(BR.t + d.e); render(); }; A.emoMoins = () => { noterBrouillon(graphs(BR.t).slice(0, -1).join('')); render(); }; A.texteIn = v => noterBrouillon(v);
A.changer = d => envoyer({ chg: d.j }); A.modifier = () => repondre({ f: 0 }); A.nousOk = () => repondre({ v: CD.v, f: 1 });
A.telOk = () => { TEL.k = OL.pub.e.k; TEL.v = CD.v; render(); };
const contenu = x => (x.ty === 'dessin' ? (AT.j === x.j && AT.T.length ? coder(AT.T) : '') : x.ty === 'voix' ? (VX.j === x.j ? VX.d : '') : BR.j === x.j ? BR.t.trim().slice(0, 200) : '');
const hMienne = x => { const c = OEU.d[x.j] || contenu(x); if (c) OEU.d[x.j] = c; return hOeuvre(x, true); };
A.rendre = async (d, b, ev, auto) => {
  const p = OL.pub, e = p && p.e, x = OL.priv && OL.priv.i; if (!e || e.t !== 'creer' || !x || enEnvoi === e.k) return; let c = contenu(x);
  if (x.ty === 'voix' && VX.etat === 'rec') { VX.attend = () => A.rendre(d, b, ev, auto); return arreterEnreg(); }
  if (!c) { if (!auto) toast({ dessin: 'Ta toile est vide.', emoji: 'Choisis au moins un émoji.', voix: 'Enregistre-toi d’abord.' }[x.ty] || 'Écris quelque chose d’abord.'); return; }
  if (c.length > 160000) return toast('Ton dessin est trop chargé. Annule quelques traits.');
  enEnvoi = e.k; if (OEU.img[x.j]) { URL.revokeObjectURL(OEU.img[x.j]); delete OEU.img[x.j]; } OEU.d[x.j] = c; render();
  try { await Net.deposer(OL.code, x.j, c); enEnvoi = ''; if (OL.pub && OL.pub.e && OL.pub.e.k === e.k) repondre({ j: x.j, f: 1, v: OL.priv.prev ? (TEL.k === e.k && TEL.v != null ? TEL.v : CD.v) : undefined }); }
  catch (z) { enEnvoi = ''; if (!auto) toast('L’envoi n’a pas marché. Réessaie.'); }
  render();
};
/* Le temps est écoulé : ce qui est commencé part tout seul */
let autoK = '';
function finDuTemps() {
  const p = OL.pub, e = p && p.ph === 'jeu' && p.e; if (!e || !e.fin || autoK === e.k || maintenant() < e.fin || !attendue(p) || (maRep() && (maRep().f || maRep().v != null))) return; autoK = e.k;
  if (e.t === 'creer') { const x = OL.priv && OL.priv.k === e.k && OL.priv.i; if (!x) return; if (x.ty === 'nous') { if (CD.cle === x.j && CD.touche) A.nousOk(); } else A.rendre({}, null, null, true); }
  else if (e.t === 'devine' && CD.touche && CD.cle === 'd' + p.i.j) A.voter();
  else if (['galerie', 'duel', 'prix'].includes(e.t) && CH.k === e.k && CH.v) A.choisirOk();
}

/* ───────── Voix en direct ───────── */
function vScene(p, e) {
  const x = p.i, q = OL.priv && OL.priv.k === e.k && OL.priv.i;
  if (x.u === OL.uid) return { c: 'scene-' + e.k, cls: 'jeu', h: `${haut(`${p.r} sur ${p.R}`)}<p class="tit">À toi de jouer</p>${tele(`<div class="o-texte" style="--fs:7.6cqw"><p>${q ? gras(dire(q), q.p) : '…'}</p></div>`)}<p class="mot">Joue-le à voix haute, dans l’appel ou devant tout le monde. Personne d’autre ne voit cet écran.</p><button class="btn" data-a="suite">J’ai fini</button>` };
  return { c: 'scene-' + e.k, cls: 'jeu attente', barre: true, h: `${haut(`${p.r} sur ${p.R}`)}${tele(`<div class="o-nous">${tete(x.u, 'xl')}</div>`)}<p class="tit">Écoute bien ${esc(vraiNom(x.u))}</p><p class="mot">Tu devineras son chiffre juste après.</p><div class="mot">${hPasser()}</div>` };
}

/* ───────── Deviner ───────── */
const entendu = {}; const jouerUne = x => { if (x.ty !== 'voix' || x.direct || entendu[x.j]) return; const d = OEU.d[x.j]; if (d) { entendu[x.j] = 1; jouerSon(d); } };
const bouts = x => (x.b ? [`0 % ${sansArticle(x.a)}`, `100 % ${sansArticle(x.a)}`] : null);
const hSon = x => (x.ty === 'voix' && !x.direct ? `<button class="rond-btn son" data-a="muet" aria-label="${muet() ? 'Remettre le son' : 'Couper le son sur ce téléphone'}" aria-pressed="${muet()}">${ico(muet() ? 'muet' : 'son')}</button>` : '');
function vDevine(p, e) {
  const x = p.i, r = maRep(), T0 = `${esc(titreItem(x))} <small>${p.r} sur ${p.R}</small>`, tv = tele(hOeuvre(x)) + hSon(x); jouerUne(x);
  if (x.u === OL.uid || (r && r.v != null) || !attendue(p)) { const v = vAttente(p, e, r && r.v != null ? 'v' : 'a', tv, x.u === OL.uid ? (mesChiffres[x.j] != null ? `Tu avais ${mesChiffres[x.j]} %` : 'On devine ton chiffre') : r && r.v != null ? `Tu as dit ${r.v} %` : 'Les autres devinent', ['hésite encore', 'hésitent encore'], `<p>${esc(quest(x))}</p>`); v.h = v.h.replace(esc(laManche(p)), T0); return v; }
  return { c: `dev-${e.k}`, cls: 'jeu deviner', barre: true, h: `${haut(T0)}${case_('tv', 'z-tv')}<div class="cote"><p class="tit">${esc(quest(x))}</p>${hCadran('d' + x.j, null, bouts(x))}<button class="btn" data-a="voter">Je vote <span data-pct></span></button></div>`, s: { tv }, m: monterCadran };
}
A.voter = () => repondre({ v: CD.v });

function rangs(pts, ligne, max) { // les meilleurs, plus moi si je n'y suis pas
  let L = Object.entries(pts).filter(([u]) => jp(u)).sort((a, b) => b[1] - a[1]); const m = L.find(([u]) => u === OL.uid); L = L.slice(0, max || (innerHeight < 700 && innerWidth < 900 ? 3 : 4)); if (m && !L.includes(m)) L.splice(-1, 1, m);
  return `<div class="rangs">${L.map(([u, n], i) => `<div style="--i:${i}"><b>${esc(nomDe(u))}</b><span>${ligne(u)}</span><em>+${n}</em></div>`).join('')}</div>`;
}
const auteurDit = x => { const n = x.pts[x.u] / (x.b ? 2 : 1); return n >= 70 ? 'bien deviné' : n >= 45 ? 'à moitié deviné' : 'pas deviné du tout'; };
function vReveal(p, e) {
  const x = p.i, tv = tele(hOeuvre(x, true)), n = Object.keys(x.v).length; jouerUne(x);
  return { c: 'rev-' + e.k, cls: 'jeu reveler', barre: true, h: `${haut(`${esc(titreItem(x))} <small>${p.r} sur ${p.R}</small>`)}${case_('tv', 'z-tv petite')}<div class="cote">${n ? hReveal(x, bouts(x)) : hReveal(Object.assign({}, x, { v: {} }), bouts(x))}<div class="dit-apres"><p class="tit grand">${x.b ? `${x.p} % ${esc(sansArticle(x.a))}` : `C’était ${x.p} %`}</p>${n ? rangs(x.pts, u => (u === x.u ? auteurDit(x) : Math.abs(x.v[u] - x.p) <= 2 ? 'pile dessus' : `à ${Math.abs(x.v[u] - x.p)} près`)) : '<p class="mot">Personne n’a voté.</p>'}</div>${case_('bt', 'bt-suite')}</div>`, s: { tv, bt: suiteBt(p) }, m: () => animerReveal(x.p, e.t0) };
}

/* ───────── Choisir parmi des œuvres : l'intrus, le duel, les prix ───────── */
const CH = { k: '', v: null };
A.choisir = d => { const e = OL.pub.e; CH.k = e.k; CH.v = d.v; render(); }; A.choisirOk = () => { if (CH.v != null) repondre({ v: CH.v }); }; A.passePrix = () => repondre({ v: 0 });
const vignette = (x, v, o = {}) => `<button class="vig ${CH.k === OL.pub.e.k && CH.v === v ? 'on' : ''}" data-a="choisir" data-v="${v}" ${o.non ? 'disabled' : ''} aria-pressed="${CH.k === OL.pub.e.k && CH.v === v}"><span class="mini-ecran">${hOeuvre(x, true).replace(/<button[\s\S]*?<\/button>/, '')}</span><b>${o.t || ''}</b>${o.s ? `<small>${o.s}</small>` : ''}</button>`;
const sonVig = x => (x.ty === 'voix' && !x.direct ? `<button class="btn s mini" data-a="ecouter" data-j="${x.j}">${ico('lire')}Écouter</button>` : '');
function vGalerie(p, e) {
  const r = maRep(), mien = p.L.find(x => x.u === OL.uid);
  if ((r && r.v) || !attendue(p)) return vAttente(p, e, 'vote', '', r && r.v ? `Tu soupçonnes ${esc(vraiNom(r.v))}` : 'Les autres cherchent l’intrus', ['cherche encore', 'cherchent encore']);
  const a = CH.k === e.k && CH.v;
  return { c: 'gal-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut('L’intrus')}<p class="tit">Qui avait un autre chiffre ?</p><p class="mot">${esc(maj1(p.phr.replace('#', 'combien')))} ?${mien && mesChiffres[mien.j] != null ? ` Toi, tu avais ${mesChiffres[mien.j]} %, et tu es peut-être l’intrus.` : ''}</p>${case_('L', 'vigs')}${case_('bt', 'colle')}`, s: { L: p.L.map(x => vignette(x, x.u, { t: esc(nomDe(x.u)), non: x.u === OL.uid })).join(''), bt: `<button class="btn" data-a="choisirOk" ${a ? '' : 'disabled'}>${a ? `C’est ${esc(vraiNom(CH.v))} !` : 'Choisis quelqu’un'}</button>` } };
}
function vFinIntrus(p, e) {
  const x = p.L.find(y => y.u === p.intrus), ok = Object.keys(p.votes).filter(u => p.votes[u] === p.intrus && u !== p.intrus), n = Object.keys(p.votes).filter(u => u !== p.intrus).length;
  return { c: 'fint-' + e.k, cls: 'jeu reveler', barre: true, h: `${haut('L’intrus')}${case_('tv', 'z-tv')}<div class="cote"><p class="tit grand">${p.intrus === OL.uid ? 'C’était toi !' : `C’était ${esc(vraiNom(p.intrus))} !`}</p><p class="mot">${p.intrus === OL.uid ? 'Tu avais' : esc(vraiNom(p.intrus)) + ' avait'} <b>${x ? x.p : '?'} %</b>, tous les autres <b>${p.bon} %</b>.</p><div class="qui serre">${ok.map(u => `<div>${tete(u, 'm')}</div>`).join('')}</div><p class="mot">${!ok.length ? 'Personne n’a trouvé !' : ok.length === n ? 'Tout le monde a trouvé.' : `${plur(ok.length, 'personne a trouvé', 'personnes ont trouvé')}.`}</p>${rangs(p.pts, u => (u === p.intrus ? 'intrus bien caché' : 'bien vu'))}${case_('bt')}</div>`, s: { tv: x ? tele(hOeuvre(x, true)) : '', bt: suiteBt(p) } };
}
const LET = ['A', 'B', 'C'];
function vDuel(p, e) {
  const r = maRep(), x0 = p.L[0], ph = gras(maj1(x0.ph.replace('#', x0.p + ' %')), x0.p), T0 = p.R > 1 ? `Duel ${p.r} sur ${p.R}` : 'Duel', q = `<div class="q"><p>${ph}</p></div>`;
  const cartes = non => p.L.map((x, i) => vignette(x, x.j, { t: `Réponse ${LET[i]}`, non })).join('');
  if (!attendue(p) || (r && r.v)) { const mien = p.L.some(x => mesChiffres[x.j] != null); return { c: 'dua-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut(T0)}${q}${case_('L', 'vigs duel')}<p class="tit">${r && r.v ? `Tu as choisi ${LET[p.L.findIndex(x => x.j === r.v)]}` : mien ? 'C’est ton duel, ne dis rien !' : 'Les autres votent'}</p>${case_('mot', 'mot')}${case_('qui')}<div class="mot">${hPasser()}</div>`, s: { L: cartes(true), mot: esc(hAttend(p, ['hésite encore', 'hésitent encore'])), qui: hQui(p).replace(/<i class="coche a">[\s\S]*?<\/i>/g, '') } }; }
  const a = CH.k === e.k ? p.L.findIndex(x => x.j === CH.v) : -1;
  return { c: 'duel-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut(T0)}${q}<p class="mot">Laquelle tombe le plus juste ? Les noms sortent après le vote.</p>${case_('L', 'vigs duel')}${case_('bt', 'colle')}`, s: { L: cartes(false), bt: `<button class="btn" data-a="choisirOk" ${a < 0 ? 'disabled' : ''}>${a < 0 ? 'Choisis une réponse' : `Je vote ${LET[a]}`}</button>` } };
}
function vFinDuel(p, e) {
  const nb = x => Object.values(p.votes).filter(j => j === x.j).length, top = Math.max(...p.L.map(nb)), g = p.L.filter(x => nb(x) === top);
  return { c: 'fdu-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut('Duel')}<p class="tit grand">${g.length === 1 && top ? `${g[0].u === OL.uid ? 'Tu gagnes' : esc(vraiNom(g[0].u)) + ' gagne'} !` : 'Égalité !'}</p>${case_('L', 'vigs duel fini')}${case_('bt')}`, s: { L: p.L.map(x => `<div class="vig ${g.length === 1 && g[0] === x ? 'on' : ''}"><span class="mini-ecran">${hOeuvre(x, true)}</span><b>${esc(nomDe(x.u))}</b><small>${plur(nb(x), 'vote', 'votes')}, +${p.pts[x.u] || 0}</small><span class="qui serre">${Object.keys(p.votes).filter(u => p.votes[u] === x.j).map(u => tete(u, 's')).join('')}</span></div>`).join(''), bt: suiteBt(p) } };
}
function vPrix(p, e) {
  const r = maRep(); if ((r && r.v != null) || !attendue(p)) return vAttente(p, e, 'vote', '', r && r.v ? 'C’est voté' : 'On vote', ['choisit encore', 'choisissent encore']);
  const a = CH.k === e.k && CH.v;
  return { c: 'prix-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut(`Prix ${p.r} sur ${p.R}`)}<p class="tit">${esc(p.cat)}</p><p class="mot">Vote pour ta réponse préférée. Le prix vaut 100 points.</p>${case_('L', 'vigs')}${case_('bt', 'colle')}`, s: { L: p.L.map(x => `<div class="avec-son">${vignette(x, x.j, { t: esc(nomDe(x.u)), s: colle(dire(x)), non: x.u === OL.uid })}${sonVig(x)}</div>`).join(''), bt: `<button class="btn" data-a="choisirOk" ${a ? '' : 'disabled'}>${a ? 'Je vote pour cette réponse' : 'Choisis une réponse'}</button><button class="lien" data-a="passePrix">Je ne vote pas</button>` } };
}

/* ───────── Téléphone cassé ───────── */
function vChaine(p, e) {
  const E = p.ch.et, i = Math.min(E.length, Math.max(0, Math.floor((maintenant() - e.t0) / 4000))), fini = i >= E.length, x = E[Math.min(i, E.length - 1)], a = E[0], z = E[E.length - 1], d = Math.abs(a.p - z.p); E.forEach(q => charger(q.j));
  const mot = k => (k ? `${esc(nomDe(E[k].u))} ${E[k].u === OL.uid ? 'as' : 'a'} cru voir <strong>${E[k].p} %</strong>, et ${E[k].u === OL.uid ? 'as' : 'a'} redessiné ça` : `Au départ, ${E[0].u === OL.uid ? 'tu avais' : esc(vraiNom(E[0].u)) + ' avait'} <strong>${E[0].p} %</strong>`);
  return { c: 'cha-' + e.k, cls: 'jeu choisir', barre: true, h: `${haut(p.R > 1 ? `Chaîne ${p.r} sur ${p.R}` : 'Téléphone cassé')}<div class="q"><p>${esc(maj1(p.ch.ph.replace('#', '…')))}</p></div>${case_('tv', 'z-tv')}${case_('mot', 'tit')}${case_('fil', 'fil')}${case_('bt')}`,
    s: { tv: fini ? '' : tele(hOeuvre({ j: x.j, ty: 'dessin' }, true)), mot: fini ? `${d <= 5 ? 'Aucun dérapage !' : `Dérapage de ${d} points`}` : mot(i), fil: E.slice(0, fini ? E.length : i).map(q => `<div><span class="mini-ecran">${hOeuvre({ j: q.j, ty: 'dessin' }, true)}</span><b>${q.p} %</b><small>${esc(nomDe(q.u))}</small></div>`).join(''), bt: fini ? suiteBt(p) : '' }, m: () => { const t = setInterval(render, 500); return () => clearInterval(t); } };
}

/* ───────── Classement, podium, galerie ───────── */
function vBilan(p, e) {
  const L = [...p.js].sort((a, b) => b[3] - a[3]), max = Math.max(1, L[0][3]), av = [...p.js].sort((a, b) => (p.avant[b[0]] || 0) - (p.avant[a[0]] || 0)).map(j => j[0]);
  return { c: 'bil-' + e.k, cls: 'jeu bilan', barre: true, h: `${haut(laManche(p))}<p class="tit">Le classement</p>${p.mot ? `<p class="mot">${esc(p.mot)}</p>` : ''}<ol class="cl">${L.map((j, i) => { const g = j[3] - (p.avant[j[0]] || 0), mv = p.n > 1 ? av.indexOf(j[0]) - i : 0; return `<li class="${j[0] === OL.uid ? 'moi' : ''}" style="--i:${i};--w:${Math.max(4, 100 * j[3] / max)}%"><i>${i + 1}</i>${tete(j[0], 's')}<b>${esc(nomDe(j[0]))}</b><small>${mv > 0 ? `monte de ${mv}` : mv < 0 ? `descend de ${-mv}` : ''}</small><span>+${g}</span><em>${j[3]}</em></li>`; }).join('')}</ol>` };
}
function vPodium(p, e) {
  const L = [...p.js].sort((a, b) => b[3] - a[3]), rg = i => L.findIndex(j => j[3] === L[i][3]) + 1, P = [1, 0, 2].filter(i => L[i]);
  return { c: 'pod-' + e.k, cls: 'jeu podium', barre: true, h: `${haut('Le podium')}<div class="marches">${P.map(i => `<div class="m${i}">${i ? '' : `<span class="cour">${ico('couronne')}</span>`}${tete(L[i][0], 'l')}<b>${esc(nomDe(L[i][0]))}</b><div><strong>${rg(i)}</strong><span>${L[i][3]}</span></div></div>`).join('')}</div>${L.length > 3 ? `<ol class="cl court" start="4">${L.slice(3).map((j, i) => `<li class="${j[0] === OL.uid ? 'moi' : ''}" style="--i:0;--w:0%"><i>${rg(i + 3)}</i>${tete(j[0], 's')}<b>${esc(nomDe(j[0]))}</b><small></small><em>${j[3]}</em></li>`).join('')}</ol>` : ''}
    ${p.prix.filter(c => c.g.length).length ? `<h2>Les prix</h2>${case_('prix', 'vigs')}` : ''}${p.titres.length ? `<h2>Les titres</h2><ul class="titres">${p.titres.map(t => `<li>${tete(t.u, 'm')}<div><b>${esc(t.nom)}</b><span>${esc(nomDe(t.u))}</span><small>${esc(t.d)}</small></div></li>`).join('')}</ul>` : ''}${case_('bt', 'pile')}`,
    s: { prix: p.prix.flatMap(c => c.g.map(x => `<div class="avec-son"><button class="vig on" data-a="voirO" data-j="${x.j}"><span class="mini-ecran">${hOeuvre(x, true).replace(/<button[\s\S]*?<\/button>/, '')}</span><b>${esc(c.nom)}</b><small>${esc(vraiNom(x.u))}, ${plur(c.n, 'vote', 'votes')}</small></button>${sonVig(x)}</div>`)).join(''), bt: `${hote() ? (Tavlo.actif ? Tavlo.basHote() : '<button class="btn" data-a="rejouer">Rejouer</button>') : `<p class="mot">${esc(vraiNom(p.h))} peut relancer une partie.</p>`}${p.L.some(x => x.ty !== 'nous' && !x.direct) ? '<button class="btn s" data-a="galerie">Voir la galerie</button>' : ''}` }, m: () => { confettis(); } };
}
function confettis() { if (reduit()) return; const z = $('#vol'); for (let i = 0; i < 46; i++) { const x = document.createElement('i'); x.className = 'conf'; x.style.cssText = `left:${alea(100)}%;background:${parmi([O, K, Y, M, W])};--d:${2400 + alea(2600)}ms;--l:${alea(900)}ms;--r:${alea(900) - 450}deg;--dx:${alea(120) - 60}px;border-radius:${alea(2) ? '50%' : '2px'}`; z.appendChild(x); setTimeout(() => x.remove(), 6200); } }
A.galerie = () => ouvrirDial({ titre: 'La galerie', vue: () => `<p class="petit">Touche une réponse pour la voir en grand et l’enregistrer.</p><div class="vigs">${OL.pub.L.filter(x => x.ty !== 'nous' && !x.direct).map(x => `<button class="vig" data-a="voirO" data-j="${x.j}"><span class="mini-ecran">${hOeuvre(x, true).replace(/<button[\s\S]*?<\/button>/, '')}</span><b>${esc(vraiNom(x.u))}</b><small>${colle(dire(x))}</small></button>`).join('')}</div>` });
A.voirO = d => { const x = OL.pub.L.find(y => y.j === d.j); if (!x) return; ouvrirDial({ titre: vraiNom(x.u), vue: () => `${tele(hOeuvre(x, x.ty === 'voix'))}<p class="mot">${gras(dire(x), x.p)}</p>`, boutons: [...(x.ty === 'voix' ? [] : [{ t: 'Enregistrer', c: '', a: 'enregistrerO', d: { j: x.j } }]), { t: 'Galerie', a: 'galerie' }, { t: 'Fermer', a: 'fermerDial' }] }); };
/* Une image à garder : la réponse dans la télé, la consigne et l'auteur */
A.enregistrerO = async d => {
  const x = OL.pub.L.find(y => y.j === d.j), t = OEU.d[d.j]; if (!x || !t) return; const cv = document.createElement('canvas'), c = cv.getContext('2d'), RR = (x0, y0, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x0 + r, y0); c.arcTo(x0 + w, y0, x0 + w, y0 + h, r); c.arcTo(x0 + w, y0 + h, x0, y0 + h, r); c.arcTo(x0, y0 + h, x0, y0, r); c.arcTo(x0, y0, x0 + w, y0, r); c.fill(); };
  cv.width = 1080; cv.height = 1240; c.fillStyle = V; c.fillRect(0, 0, 1080, 1240); RR(40, 50, 1000, 830, 110, O); RR(66, 76, 948, 778, 92, K); RR(90, 100, 900, 730, 74, x.ty === 'dessin' ? '#fff' : W); c.textAlign = 'center';
  const lignes = (txt, police, y, l, h, max) => { c.font = police; const L = ['']; txt.split(' ').forEach(m => { const q = (L[L.length - 1] + ' ' + m).trim(); if (c.measureText(q).width > l && L[L.length - 1]) L.push(m); else L[L.length - 1] = q; }); L.slice(0, max || 9).forEach((s, i) => c.fillText(s, 540, y + i * h)); return L.length; };
  if (x.ty === 'dessin') { const [tl, tc] = toile(); decoder(t).forEach(q => trait(tc, q)); c.save(); c.beginPath(); c.moveTo(164, 100); c.arcTo(990, 100, 990, 830, 74); c.arcTo(990, 830, 90, 830, 74); c.arcTo(90, 830, 90, 100, 74); c.arcTo(90, 100, 990, 100, 74); c.clip(); c.drawImage(tl, 90, 105, 900, 720); c.restore(); } else { c.fillStyle = V; const s = x.ty === 'emoji' ? 120 : t.length > 80 ? 54 : 72; c.font = `700 ${s}px Figtree, sans-serif`; const n = x.ty === 'emoji' ? graphs(t) : null; if (n) { const l = Math.ceil(n.length / 2); [n.slice(0, l), n.slice(l)].filter(q => q.length).forEach((q, i, T1) => c.fillText(q.join(''), 540, (T1.length > 1 ? 440 : 510) + i * 150)); } else lignes(t, c.font, 500 - Math.min(5, Math.ceil(t.length * s * .5 / 780) - 1) * s * .6, 780, s * 1.2); }
  c.fillStyle = Y; const n = lignes(dire(x), '400 50px Shrikhand, serif', 960, 980, 62, 3); c.fillStyle = W; c.font = '700 36px Figtree, sans-serif'; c.fillText(`${vraiNom(x.u)}, au Pifomètre`, 540, 960 + n * 62 + 14);
  cv.toBlob(async b => { const nom = `pifometre-${norm(vraiNom(x.u)).replace(/[^a-z0-9]+/g, '-') || 'dessin'}.png`, f = new File([b], nom, { type: 'image/png' }); try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) return void await navigator.share({ files: [f] }); } catch (e) { if (e && e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }, 'image/png');
};
