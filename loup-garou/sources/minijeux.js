/* ═════════ Les mini-jeux des morts : le mouton et le memory ═════════
   Facultatifs. Ils s'ouvrent par-dessus la partie, avec une bande qui dit où elle en est. */
const LOGIQUE = { W: 460 }; // même largeur pour tous : on voit venir les obstacles d'aussi loin sur tous les écrans
let MJ = { ouvert: false, vue: 'menu', jeu: null, stop: null, compte: false };
const miniPriv = () => { const pr = monPriv(); return pr && pr.mini ? pr.mini : null; };
const mesEssais = q => (OL.mini && q && OL.mini.m === q.m ? OL.mini : { m: q ? q.m : 0, e: 0, s: 0 });
const reste = q => Math.max(0, ESSAIS - mesEssais(q).e);
const nomCamp = c => (c === 'loups' ? 'les loups' : 'le village');
function hMini(pr) { // l'invitation, dans l'écran d'un mort
  const q = pr && pr.mini; if (!q) return ''; const d = q.d;
  return `<section class="mini-carte">${icon('sheep')}<div><b>${q.g ? `Joue pour ${nomCamp(q.c)}` : 'Un jeu en attendant ?'}</b><p>${q.g ? `${mesEssais(q).e ? `Ton meilleur score : ${mesEssais(q).s}. ` : ''}Il faut ${q.b} de moyenne.${d ? (d.gain ? ` Dernière manche gagnée : ${esc(RECOMPENSES[d.gain].nom)}.` : ` Dernière manche : ${d.s} sur ${d.b}${d.s < d.b ? ', raté' : ', sans récompense cette fois'}.`) : ''}` : 'Le mouton ou le memory, sans effet sur la partie.'}</p></div><button class="btn small primary" data-a="miniOuvrir">Jouer</button></section>`;
}
A.miniOuvrir = () => { if (!miniPriv()) return; MJ.ouvert = true; MJ.vue = 'menu'; $d('mini').hidden = false; dessinerMini(); majMini(); };
A.miniFermer = () => { arreterJeu(); MJ.ouvert = false; $d('mini').hidden = true; render(); };
function arreterJeu() { if (MJ.stop) MJ.stop(); MJ.stop = null; }
// La bande du haut : où en est la partie, et si on t'attend
function majMini() {
  if (!MJ.ouvert) return; const p = OL.pub, q = miniPriv();
  if (!OL.role || !p || p.phase === 'salon' || (p.phase === 'jeu' && !q)) return A.miniFermer();
  const moi = moiPub(), v = p.vote, aVoter = v && v.stage === 'ouvert' && v.mo && moi && v.mo.includes(moi.n) && !(OL.envoi.vote && OL.envoi.vote.id === v.id), M = (CH.msgs.v || []).filter(m => m.u === '*').pop(), fini = p.phase === 'fin';
  $d('mini-etape').textContent = fini ? 'La partie est finie' : `${phaseLabel(p.nuit, p.sec).t} · ${attenteTexte(p) || (v && v.stage === 'ouvert' ? `vote en cours, ${v.fait.length} sur ${v.voters.length}` : M ? M.m : p.titre)}`;
  const b = $d('mini-retour'); b.textContent = aVoter ? 'Voter avec les morts' : 'Voir la partie'; b.classList.toggle('primary', !!(aVoter || fini));
}
function dessinerMini(score) {
  const c = $d('mini-corps'), q = miniPriv(), r = reste(q), gains = q && q.g;
  const choix = `<div class="mini-choix"><button data-a="miniJeu" data-j="course">${icon('sheep')}<b>Le mouton</b><span>Saute par-dessus les loups</span></button><button data-a="miniJeu" data-j="memoire">${icon('card-random')}<b>Le memory</b><span>Retrouve les paires de rôles</span></button></div>`;
  const essais = !gains ? '' : r ? `<p>${plural(r, 'essai compte', 'essais comptent')} encore pour cette manche.</p>` : '<p>Tes trois essais sont faits. Tu peux encore jouer pour le plaisir.</p>';
  const solo = q && q.solo ? `<div class="mini-camp"><span>Tu jouais seul. Tu aides qui ?</span><button class="btn small ${q.c === 'village' ? 'on' : ''}" data-a="miniCamp" data-c="village">Le village</button><button class="btn small ${q.c === 'loups' ? 'on' : ''}" data-a="miniCamp" data-c="loups">Les loups</button></div>` : '';
  c.className = 'mini-corps' + (MJ.vue === 'menu' ? ' menu' : '');
  c.innerHTML = MJ.vue === 'fin'
    ? `<div class="mini-fin"><small>${MJ.jeu === 'course' ? 'Le mouton' : 'Le memory'}</small><h1>${score}</h1>${gains ? `<div class="mini-barre ${score >= q.b ? 'ok' : ''}"><i style="width:${score}%"></i><u style="left:${q.b}%"></u></div><p>${score >= q.b ? 'Au-dessus de la barre. ' : `La barre est à ${q.b}. `}${MJ.compte ? '' : 'Cet essai ne comptait pas.'}</p>` : ''}${essais}<button class="btn primary big" data-a="miniJeu" data-j="${MJ.jeu}">Rejouer</button><button class="btn" data-a="miniMenu">Choisir un jeu</button></div>`
    : `<div class="mini-menu"><h1>${gains ? `Joue pour ${nomCamp(q.c)}` : 'En attendant l’aube'}</h1>${gains ? `<p>À la tombée de la nuit, ton camp gagne une récompense si la moyenne de ses morts atteint <b>${q.b}</b>.</p>` : ''}${solo}${choix}${essais}</div>`;
}
A.miniMenu = () => { arreterJeu(); MJ.vue = 'menu'; dessinerMini(); };
A.miniCamp = d => { const q = miniPriv(); if (!q) return; envoyer({ mini: Object.assign({}, OL.envoi.mini, { c: d.c }) }); q.c = d.c; dessinerMini(); };
A.miniJeu = d => {
  arreterJeu(); const q = miniPriv(), m = mesEssais(q); MJ.jeu = d.j; MJ.vue = d.j; MJ.compte = !!(q && q.g && m.e < ESSAIS);
  if (MJ.compte) { OL.mini = { m: q.m, e: m.e + 1, s: m.s }; garderSession(); } // un essai commencé est un essai utilisé
  const c = $d('mini-corps'); c.className = 'mini-corps jeu ' + d.j; c.innerHTML = '';
  MJ.stop = (d.j === 'course' ? jeuCourse : jeuMemoire)(c, q && q.g ? q.b : 0, s => { MJ.stop = null; noterScore(s); MJ.vue = 'fin'; dessinerMini(s); });
};
function noterScore(s) {
  const q = miniPriv(); if (!q || !q.g || !MJ.compte) return;
  if (OL.mini.m !== q.m) OL.mini = { m: q.m, e: 1, s: 0 }; // la nuit est tombée pendant l'essai : il compte pour la nouvelle manche
  if (s > OL.mini.s) OL.mini.s = s; garderSession();
  envoyer({ mini: Object.assign({}, OL.envoi.mini && OL.envoi.mini.c ? { c: OL.envoi.mini.c } : {}, { m: q.m, e: OL.mini.e, s: OL.mini.s }) });
}

/* ───────── Le mouton ───────── */
const scoreCourse = t => Math.min(100, Math.round(100 * (1 - Math.exp(-t / 44)))); // 45 secondes : 64
const G_COURSE = 2300, SAUT = 640, PORTE = .17;
const OBST = { souche: { w: 36, h: 32 }, piege: { w: 44, h: 22 }, loup: { w: 70, h: 44, plus: 60 }, barriere: { w: 26, h: 46 }, corbeau: { w: 42, h: 30, y: 26 }, corbeauHaut: { w: 42, h: 30, y: 104 } };
const vitesse = t => Math.min(540, 245 + t * 4.6);
function mondeCourse(alea) { // la logique, sans dessin : elle sert aussi aux tests
  const m = { t: 0, y: 0, vy: 0, tenu: 0, enAir: false, obs: [], prochain: 1.3, d: 0, mort: false };
  m.sauter = () => { if (!m.enAir) { m.enAir = true; m.vy = SAUT; m.tenu = PORTE; } }; m.lacher = () => { m.tenu = 0; };
  m.pas = dt => {
    const v = vitesse(m.t); m.t += dt; m.d += v * dt;
    if (m.enAir) { const leger = m.tenu > 0 && m.vy > 0; if (leger) m.tenu -= dt; m.vy -= G_COURSE * (leger ? .25 : 1) * dt; m.y += m.vy * dt; if (m.y <= 0) { m.y = 0; m.enAir = false; } }
    m.prochain -= dt;
    if (m.prochain <= 0) {
      const L = m.t < 6 ? ['souche', 'piege'] : m.t < 16 ? ['souche', 'piege', 'loup', 'barriere'] : ['souche', 'piege', 'loup', 'loup', 'barriere', 'corbeau', 'corbeauHaut'], k = L[Math.floor(alea() * L.length)];
      m.obs.push({ k, x: LOGIQUE.W + 30, n: Math.floor(alea() * 9) }); m.prochain = .86 + alea() * (m.t < 10 ? 1 : .72) + (k === 'loup' ? .12 : 0);
    }
    for (const o of m.obs) { const T = OBST[o.k]; o.x -= (v + (T.plus || 0)) * dt; const bas = T.y || 0; if (o.x + T.w * .16 < 100 && o.x + T.w * .84 > 66 && m.y < bas + T.h * .82 && m.y + 32 > bas + T.h * .12) m.mort = true; }
    m.obs = m.obs.filter(o => o.x > -90);
  };
  return m;
}
const chemins = n => [...ICONS[n].matchAll(/ d="([^"]+)"/g)].map(x => new Path2D(x[1]));
function lutin(n, taille, couleur, bord, dpr, epais) { // une icône du jeu, avec un contour épais comme sur les cartes
  const m = 6, cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil((taille + 2 * m) * dpr); const c = cv.getContext('2d'), P = chemins(n); c.scale(dpr, dpr); c.translate(m, m); c.scale(taille / 512, taille / 512);
  if (bord) { c.strokeStyle = bord; c.lineWidth = (epais || 4) * 512 / taille; c.lineJoin = 'round'; P.forEach(p => c.stroke(p)); c.fillStyle = bord; P.forEach(p => c.fill(p)); }
  c.fillStyle = couleur; P.forEach(p => c.fill(p)); return { cv, m, taille };
}
const poserLutin = (c, l, x, y) => c.drawImage(l.cv, x - l.m, y - l.m, l.taille + 2 * l.m, l.taille + 2 * l.m);
function loupCourt(c, x, y, ph) { // un loup qui court vers la gauche, 70 × 44, pieds en y
  c.save(); c.translate(x, y - 44); c.lineJoin = c.lineCap = 'round';
  const a = Math.sin(ph) * 9, b = Math.cos(ph) * 9, pattes = [[24, 28, 24 - a, 44], [29, 28, 29 + b, 44], [50, 28, 50 + a, 44], [55, 27, 55 - b, 44]];
  const corps = new Path2D('M2 17 L13 9 L15 1 L20 8 L24 2 L27 10 C34 13 44 11 53 13 C60 12 64 7 70 3 C70 11 66 18 60 21 C61 26 57 31 51 31 C41 32 31 32 24 30 C19 29 18 24 16 21 L7 22 L3 21 Z');
  for (const [w, t] of [[9.5, '#111'], [5, '#8e1a20']]) { c.strokeStyle = t; c.lineWidth = w; for (const p of pattes) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3] - 2); c.stroke(); } }
  c.strokeStyle = '#111'; c.lineWidth = 5; c.stroke(corps); c.fillStyle = '#a3242a'; c.fill(corps);
  c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(15, 13.5, 2.1, 0, 7); c.fill(); c.fillStyle = '#fbf7e4'; c.beginPath(); c.moveTo(5, 19.5); c.lineTo(8, 24); c.lineTo(10, 19.5); c.fill(); c.restore();
}
function jeuCourse(boite, barre, fini) {
  const W = LOGIQUE.W, H = Math.round(Math.max(270, Math.min(560, W * (boite.clientHeight - 130) / Math.max(1, boite.clientWidth)))), sol = H - 74, cv = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), aide = document.createElement('p'); cv.className = 'mini-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Le mouton qui saute'); aide.className = 'mini-aide'; aide.textContent = matchMedia('(pointer: coarse)').matches ? 'Touche l’écran pour sauter. Garde le doigt pour sauter plus haut.' : 'Espace ou clic pour sauter. Garde appuyé pour sauter plus haut.'; boite.append(cv, aide);
  const c = cv.getContext('2d'), ec = 2 * dpr * Math.max(.6, Math.min(1.4, (boite.clientWidth || W) / W)) / 2; cv.width = Math.round(W * ec); cv.height = Math.round(H * ec);
  const L = { mouton: lutin('sheep', 48, '#111', '#fbf7e4', ec, 3), souche: lutin('stump-regrowth', 44, '#6b4a24', '#111', ec), piege: lutin('wolf-trap', 46, '#c9b48a', '#111', ec), barriere: lutin('wooden-fence', 50, '#7a5a30', '#111', ec), corbeau: lutin('crow-dive', 46, '#111', '#fbf7e4', ec, 2.4), pin: lutin('pine-tree', 88, '#14112c', null, ec), mortbois: lutin('dead-wood', 96, '#1a1638', null, ec) };
  const m = mondeCourse(Math.random); let id = 0, av = 0, reste0 = 0, parti = false, pause = false, chute = 0;
  const sauter = e => { if (e) e.preventDefault(); if (!parti) { parti = true; av = performance.now(); } if (pause) { pause = false; av = performance.now(); return; } m.sauter(); }, lache = () => m.lacher();
  const clavier = e => { if (/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return; if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (e.type === 'keydown') { if (!e.repeat) sauter(); } else lache(); } }, cache = () => { if (document.hidden && parti) { pause = true; lache(); } };
  boite.addEventListener('pointerdown', sauter); window.addEventListener('pointerup', lache); window.addEventListener('pointercancel', lache); document.addEventListener('keydown', clavier); document.addEventListener('keyup', clavier); document.addEventListener('visibilitychange', cache);
  const colline = (haut, pas, coef, coul) => { c.fillStyle = coul; c.beginPath(); c.moveTo(0, sol); for (let x = 0; x <= W + 8; x += 8) { const u = (x + m.d * coef) / pas; c.lineTo(x, sol - haut * (.55 + .28 * Math.sin(u) + .17 * Math.sin(u * 2.7 + 1))); } c.lineTo(W, sol); c.fill(); };
  const lune = Math.max(66, sol * .3), etoiles = Array.from({ length: Math.round((H - 260) / 14) }, (_, i) => [(i * 137) % W, 62 + (i * 71) % Math.max(1, sol - 190), 1 + i % 2]);
  function dessin() {
    c.setTransform(ec, 0, 0, ec, 0, 0); c.fillStyle = '#2a2660'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(240,226,189,.7)'; for (const [x, y, r] of etoiles) c.fillRect(x, y, r + 1, r + 1);
    c.fillStyle = '#f0e2bd'; c.beginPath(); c.arc(348, lune, 40, 0, 7); c.fill(); c.fillStyle = 'rgba(122,90,44,.28)'; for (const [x, y, r] of [[336, -12, 8], [360, 12, 6], [362, -14, 4], [340, 18, 4]]) { c.beginPath(); c.arc(x, lune + y, r, 0, 7); c.fill(); }
    colline(96, 120, .1, '#221e50'); for (let i = 0; i < 5; i++) { const x = ((i * 150 - m.d * .22) % 750 + 750) % 750 - 100; poserLutin(c, i % 2 ? L.mortbois : L.pin, x, sol - 84 - (i % 2) * 8); } colline(38, 70, .34, '#191539');
    c.fillStyle = '#d9c493'; c.fillRect(0, sol, W, H - sol); c.fillStyle = '#111'; c.fillRect(0, sol, W, 4); c.fillStyle = 'rgba(80,52,20,.5)'; for (let i = 0; i < 26; i++) { const x = ((i * 67 - m.d) % 520 + 520) % 520 - 30; c.fillRect(x, sol + 13 + (i * 29) % 44, 6 + (i * 13) % 16, 2.5); }
    for (const o of m.obs) { const T = OBST[o.k]; if (o.k === 'loup') loupCourt(c, o.x, sol + 3, m.t * 15 + o.n); else if (o.k.startsWith('corbeau')) poserLutin(c, L.corbeau, o.x - 2, sol - T.y - T.h - 8 + Math.sin(m.t * 9 + o.n) * 3); else { const l = L[o.k]; poserLutin(c, l, o.x + T.w / 2 - l.taille / 2, sol + 4 - l.taille * (o.k === 'piege' ? .8 : .97)); } }
    c.save(); c.translate(84, sol - m.y - 18 + (m.enAir || !parti ? 0 : Math.abs(Math.sin(m.t * 15)) * -3)); c.rotate(m.mort ? .5 : m.enAir ? -m.vy / 3400 : Math.sin(m.t * 15) * .05); poserLutin(c, L.mouton, -24, -24); c.restore();
    const s = scoreCourse(m.t); c.fillStyle = 'rgba(17,17,17,.8)'; c.fillRect(12, 12, 154, 34); c.fillStyle = '#fbf7e4'; c.font = '900 22px Cinzel, serif'; c.textBaseline = 'middle'; c.fillText(s, 20, 30); c.fillStyle = '#5c5442'; c.fillRect(64, 25, 92, 8); c.fillStyle = s >= barre ? '#5fb878' : '#e0484e'; c.fillRect(64, 25, 92 * s / 100, 8); if (barre) { c.fillStyle = '#f0e2bd'; c.fillRect(64 + 92 * barre / 100 - 1, 20, 3, 18); }
    if (!parti || pause) { c.fillStyle = 'rgba(17,17,17,.62)'; c.fillRect(0, sol / 2 - 32, W, 64); c.fillStyle = '#fbf7e4'; c.font = '900 25px Cinzel, serif'; c.textAlign = 'center'; c.fillText(pause ? 'EN PAUSE : TOUCHE' : 'TOUCHE POUR PARTIR', W / 2, sol / 2 + 1); c.textAlign = 'left'; }
  }
  function boucle(now) {
    id = requestAnimationFrame(boucle);
    if (parti && !pause && !m.mort) { reste0 += Math.min(.1, (now - av) / 1000); av = now; while (reste0 >= 1 / 120 && !m.mort) { m.pas(1 / 120); reste0 -= 1 / 120; } }
    dessin(); if (m.mort) { if (!chute) { chute = now; try { navigator.vibrate(90); } catch (e) {} } else if (now - chute > 750) { arret(); fini(scoreCourse(m.t)); } }
  }
  function arret() { cancelAnimationFrame(id); window.removeEventListener('pointerup', lache); window.removeEventListener('pointercancel', lache); document.removeEventListener('keydown', clavier); document.removeEventListener('keyup', clavier); document.removeEventListener('visibilitychange', cache); boite.removeEventListener('pointerdown', sauter); }
  id = requestAnimationFrame(boucle); MJ.monde = m; return arret;
}

/* ───────── Le memory ───────── */
const PAIRES = 8, scoreMemoire = (t, ratees) => Math.max(0, Math.min(100, Math.round(118 - .7 * t - 2.2 * ratees))); // 45 secondes et 10 paires ratées : 64
function jeuMemoire(boite, barre, fini) {
  const vues = new Set(), R = shuffled(ROLES.filter(r => !vues.has(r.icon) && vues.add(r.icon))).slice(0, PAIRES).map(r => r.id), T = shuffled([...R, ...R]); let ouvertes = [], trouve = 0, ratees = 0, t0 = 0, tic = 0, bloque = false;
  boite.innerHTML = `<div class="memo-tete"><span data-t>0:00</span><span data-r>0 ratée</span>${barre ? `<span>Barre : ${barre}</span>` : ''}</div><div class="memo">${T.map((r, i) => `<button data-i="${i}" aria-label="Carte ${i + 1}"><span class="dos">${icon('wolf-howl')}</span><span class="face">${roleArt(r)}<b>${esc(roleName(r))}</b></span></button>`).join('')}</div>`;
  const C = [...boite.querySelectorAll('.memo button')], q = s => boite.querySelector(s), temps = () => (Date.now() - t0) / 1000;
  const toucher = e => {
    const b = e.target.closest('.memo button'); if (!b || bloque || b.classList.contains('vue')) return; if (!t0) { t0 = Date.now(); tic = setInterval(() => { q('[data-t]').textContent = fmtTime(temps() * 1000); }, 500); }
    b.classList.add('vue'); ouvertes.push(+b.dataset.i); if (ouvertes.length < 2) return; const [x, y] = ouvertes; ouvertes = [];
    if (T[x] === T[y]) { C[x].classList.add('ok'); C[y].classList.add('ok'); if (++trouve === PAIRES) { const s = scoreMemoire(temps(), ratees); clearInterval(tic); setTimeout(() => { if (MJ.stop === arret) fini(s); }, 700); } }
    else { ratees++; q('[data-r]').textContent = plural(ratees, 'ratée', 'ratées'); bloque = true; setTimeout(() => { C[x].classList.remove('vue'); C[y].classList.remove('vue'); bloque = false; }, 750); }
  };
  boite.querySelector('.memo').addEventListener('click', toucher); const arret = () => clearInterval(tic); return arret;
}
