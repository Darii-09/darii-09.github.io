/* ═════════ Dans Tavlo ═════════
   Tavlo (le site d'un ami) ouvre ce jeu dans un cadre, à l'adresse « ?tavlo ». C'est lui qui connaît les joueurs, le
   chef et les réglages : ici, plus de prénom à taper, de code à recopier ni de salon à remplir.
   Tavlo → jeu  { type: 'tavlo', nom, photo, chef, chefNom, hote, hoteNom, lancer, code, mode, options, joueurs, idees }, puis 'tavlo-fin' quand le chef arrête tout
                hote : cet appareil fait tourner la partie. lancer : numéro du dernier « Commencer » touché au salon.
   jeu → Tavlo  'tavlo-pret', 'tavlo-code' (la partie est ouverte), 'tavlo-reglages' (changés en jeu),
                'tavlo-partie' (une partie commence), 'tavlo-salon' (revenir au salon), 'tavlo-idee' (un rôle proposé)
   Hors de Tavlo, rien de tout ça ne sert. */
const ORIGINES_TAVLO = /^(https:\/\/([a-z0-9-]+\.)*jouonsca\.workers\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const ATTENTE_MAX = 15000; // au-delà, on part sans ceux qui n'arrivent pas
const ROBOTS_TAVLO = [0, 5, 6, 8, 10, 12];
const Tavlo = {
  actif: DANS_TAVLO, ici: null, origine: '', photo: '', robots: 0, attend: 0, blocage: '', recu: '', local: 0, enCours: false, sansChef: 0, minuterie: null,

  demarrer() {
    addEventListener('message', e => {
      if (e.source !== window.parent || !ORIGINES_TAVLO.test(e.origin) || !e.data) return;
      if (e.data.type === 'tavlo-fin') { if (hote()) this.fermer(); return; } // arrêtée au salon : on efface la partie du serveur
      if (e.data.type !== 'tavlo') return;
      this.origine = e.origin; this.ici = e.data;
      if (typeof e.data.photo === 'string' && PHOTO_OK.test(e.data.photo) && e.data.photo !== this.photo) { this.photo = e.data.photo; envoyerPhoto(); }
      this.regler(); this.suivre(); render();
    });
    const bonjour = () => { if (this.ici) return; try { window.parent.postMessage({ type: 'tavlo-pret', v: 1 }, '*'); } catch (e) {} setTimeout(bonjour, 1500); }; // « * » : ce message ne contient rien
    bonjour();
    setInterval(() => this.suivre(), 4000); // réessaie tout seul après une coupure
    go('home');
  },
  dire(o) { if (this.origine) window.parent.postMessage(o, this.origine); },

  /* ───────── Être au bon endroit : ouvrir la partie, la rejoindre, ou passer la main ───────── */
  async suivre() {
    if (!this.ici || this.enCours) return;
    this.enCours = true;
    try { await this.pas(this.ici); } catch (e) { console.error(e); }
    this.enCours = false;
  },
  async pas(d) {
    const sess = !OL.role && lireJson(KEY_OL);
    if (d.hote) {
      if (sess && sess.role === 'hote' && S.soiree && S.soiree.code === sess.code && (d.code === sess.code || (!d.code && S.soiree.lance === d.lancer))) {
        await reprendre(sess);
        if (!hote() && lireJson(KEY_OL)) return; // pas de réseau : on réessaie dans un instant
      }
      if (hote() && !d.code && d.lancer > S.soiree.lance) this.fermer(); // le chef a changé de mode : autre village
      if (OL.role === 'invite') { if (d.code === OL.code) return; Net.quitter(OL.code).catch(() => {}); sortir(); }
      if (!hote()) {
        this.regler(true);
        await creerSoiree(VILLAGE_IDEAS[auHasard(VILLAGE_IDEAS.length)], d.mode !== 'mj', d.nom);
        if (!hote()) return;
        S.soiree.lance = 0;
      }
      if (d.code !== OL.code) this.dire({ type: 'tavlo-code', code: OL.code });
      if (d.lancer > (S.soiree.lance || 0)) { S.soiree.lance = d.lancer; Store.save(); this.rassembler(); }
      return this.passer(d);
    }
    if (hote()) {
      if (d.chef) return this.dire({ type: 'tavlo-code', code: OL.code }); // on vient de recevoir la main
      if (!d.code || d.code === OL.code) return;
      this.fermer(); // la partie a repris sur l'appareil de quelqu'un d'autre
    }
    if (!d.code || (OL.role && OL.code === d.code)) return;
    if (OL.role) { Net.quitter(OL.code).catch(() => {}); sortir(); }
    if (sess && sess.role === 'invite' && sess.code === d.code) await reprendre(sess);
    if (!OL.role) await rejoindre(d.nom, d.code, true);
  },
  fermer() { const c = OL.code; this.attend = 0; clearInterval(this.minuterie); sortir(); Net.fermer(c).catch(() => {}); },
  // Le chef de Tavlo a changé : son appareil prend la partie. Avec un narrateur, on attend la fin de la partie.
  passer(d) {
    if (d.chef || !d.chefNom) { this.sansChef = 0; return; }
    if (!this.sansChef) this.sansChef = Date.now();
    if (Date.now() - this.sansChef < 3500 || !peutPasser() || this.attend) return;
    const p = S.players.find(x => !x.local && norm(x.name) === norm(d.chefNom)); if (!p || !connecte(p.id)) return;
    this.sansChef = 0; S.ui.nomIn = d.nom; return A.passerHoteOk({ id: p.id });
  },

  /* ───────── Lancer : on attend que tout le monde soit là, puis les cartes partent ───────── */
  rassembler() {
    clearInterval(this.minuterie); this.attend = Date.now(); this.blocage = ''; S.game = null; S.present = null; S.ui.dialog = null;
    S.players = S.players.filter(p => !p.robot); rangerJoueurs(); Store.save(); go('salon');
    this.minuterie = setInterval(() => this.verifier(), 300); this.verifier();
  },
  attendus() { const d = this.ici || {}; return (d.joueurs || []).filter(n => norm(n) !== norm(d.nom)); },
  present(n) { return S.players.some(p => norm(p.name) === norm(n) && !p.robot && connecte(p.id)); },
  assis: () => !solo() || S.players.some(p => p.id === OL.uid),
  // Combien de joueurs aura la prochaine partie, robots et retardataires compris
  combien() { return Math.max(S.players.filter(p => !p.robot).length + S.attente.length, solo() ? this.robots : 0); },
  verifier() {
    if (!hote() || !this.attend) return clearInterval(this.minuterie);
    if (!this.assis()) return; // l'hôte joue aussi : jamais sans lui
    if (this.attendus().every(n => this.present(n)) || Date.now() - this.attend > ATTENTE_MAX) this.partir();
  },
  partir() {
    clearInterval(this.minuterie); this.attend = 0;
    const L = (this.ici || {}).joueurs || [], place = p => { const i = L.findIndex(n => norm(n) === norm(p.name)); return i < 0 ? 99 : i; };
    S.players = S.players.filter(p => p.local || connecte(p.id));
    if (!S.soiree.assis) { S.players.sort((a, b) => place(a) - place(b)); S.soiree.assis = 1; } // l'ordre du salon, sauf si le chef a déplacé des places
    while (solo() && S.players.length < Math.min(this.robots, MAXJ)) ajouteRobot();
    this.blocage = pasPret() || '';
    if (this.blocage) { S.players = S.players.filter(p => !p.robot); Store.save(); publierBientot(); return go('salon'); }
    A.startGame();
  },

  /* ───────── Les réglages : les mêmes au salon et dans le jeu ───────── */
  regler(force) {
    const d = this.ici, o = d && d.options; if (!o || typeof o !== 'object') return;
    const t = JSON.stringify([d.mode, o]); if (!force && t === this.recu) return;
    if (!force && Date.now() - this.local < 1200) { clearTimeout(this.plusTard); this.plusTard = setTimeout(() => this.regler(), 1300); return; } // on vient d'y toucher ici
    this.recu = t; const s = S.setup, connu = (v, L, d) => (L.some(x => x.id === v) ? v : d), off = {};
    s.prevu = null; s.wolvesAuto = o.loups === 'auto'; if (!s.wolvesAuto) s.wolves = +o.loups || 1;
    s.mode = connu(o.revele, MODES, 'clair'); s.mini = connu(o.mini, MINI_MODES, 'gains'); s.rythme = connu(o.rythme, RYTHMES, 'normal');
    s.votes = connu(o.votes, VOTES, 'visible'); s.finir = connu(o.finir, FINS, 'rapide'); s.mot = o.mot !== false; s.cachee = !!o.cachee;
    s.capitaine = !!o.capitaine; s.garde = !!o.garde;
    EVENTS.forEach(e => { if (Array.isArray(o.evs) && !o.evs.includes(e.id)) off[e.id] = true; });
    s.events = { on: !!o.evenements, off, noRepeat: o.evUnique !== false };
    s.roles = {}; ROLES.forEach(r => { if (!r.multi && o['r_' + r.id]) s.roles[r.id] = 1; });
    this.robots = ROBOTS_TAVLO.includes(o.robots) ? o.robots : 0;
    this.enDirect(); Store.save(); if (hote()) publierBientot(); render();
  },
  options() {
    const s = S.setup, o = { loups: s.wolvesAuto ? 'auto' : String(s.wolves), revele: s.mode, rythme: s.rythme, mini: s.mini, votes: s.votes, finir: s.finir, mot: !!s.mot, cachee: !!s.cachee, robots: this.robots, capitaine: !!s.capitaine, garde: !!s.garde,
      evenements: !!s.events.on, evs: EVENTS.filter(e => !s.events.off[e.id]).map(e => e.id), evUnique: s.events.noRepeat !== false };
    ROLES.forEach(r => { if (!r.multi) o['r_' + r.id] = !!s.roles[r.id]; });
    return o;
  },
  // Appelé après chaque réglage changé dans le jeu : le salon de Tavlo suit
  partager() { if (!this.actif || !hote()) return; S.setup.prevu = null; this.local = Date.now(); this.enDirect(); clearTimeout(this.envoi); this.envoi = setTimeout(() => this.dire({ type: 'tavlo-reglages', options: this.options() }), 250); },
  enDirect() { if (hote() && enJeu() && S.game.auto) { if (S.game.auto.rythme === S.setup.rythme) delete S.game.auto.voulu; else S.game.auto.voulu = S.setup.rythme; } }, // appliqué à l'étape suivante

  /* ───────── Les rôles proposés par les joueurs ───────── */
  idees() { const o = {}, I = (this.ici && this.ici.idees) || {}; Object.keys(I).forEach(r => { if (ROLE[r] && !ROLE[r].multi && Array.isArray(I[r]) && I[r].length) o[r] = I[r].map(String); }); return o; },
  mesIdees() { const I = this.idees(), moi = this.ici && this.ici.nom; return Object.keys(I).filter(r => I[r].includes(moi)); },
  choisi(id) { return !!(this.ici && this.ici.options && this.ici.options['r_' + id]); },

  /* ───────── Écrans ───────── */
  chef() { return (this.ici && this.ici.hoteNom) || 'l’hôte'; },
  vueAttente() {
    const d = this.ici, t = S.ui.erreur || (!d ? 'Le jeu se prépare…' : d.hote ? 'Le village s’installe autour du feu…' : `${this.chef()} allume le feu…`);
    return `<div class="screen"><div class="tv"><div class="emblem big">${icon('wolf-howl')}</div><div class="occupe">${esc(t)}</div></div></div>`;
  },
  // L'hôte, entre deux parties
  vueSalon() {
    const L = this.attendus(), la = L.filter(n => this.present(n)).length, places = S.players.map((p, i) => ({ n: i + 1, name: p.name, cls: !p.local && !connecte(p.id) ? 'absent' : '', dedans: visage(p.id, i + 1) }));
    const [t, s] = this.attend ? ['Le village se réunit', L.length ? `${la} sur ${L.length} ${la > 1 ? 'sont arrivés' : 'est arrivé'}. La partie commence toute seule.` : 'La partie commence.'] : this.blocage ? ['Pas encore prêt', this.blocage] : ['Partie arrêtée', 'Relance quand tu veux, tout le monde est encore là.'];
    return `<div class="jr"><main class="jr-scroll">${tete(t, s)}${places.length ? rondHtml(places, { sansMj: solo() }) : ''}</main><footer class="jr-bas">${this.attend ? `<button class="btn" data-a="tavloSansAttendre">Commencer sans attendre</button>` : this.basHote()}</footer></div>`;
  },
  basHote() { return `<button class="btn primary big" data-a="rejouer">${icon('cycle')}Rejouer</button><button class="btn" data-a="reglages">${icon('cog')}Réglages</button>`; },
  vueInvite(p) { return { corps: `${p.arret ? tete('Partie arrêtée', `En attente que ${this.chef()} relance la partie.`) : tete('Le village se réunit', 'La partie commence dans un instant.')}${rondPub()}${p.auto ? hDiscussion('v') : ''}` }; },
  note() { return enJeu() ? `<div class="alert tip">${icon('info')}<span>La partie continue. ${solo() ? 'Le rythme change dès la prochaine étape. Le reste servira à la partie suivante.' : 'Ces réglages serviront à la partie suivante.'}</span></div>` : ''; },
  // Sous les rôles : tout ce qui se réglait dans le salon
  extras() {
    const choix = (L, k, a, x, cls) => `<div class="modes ${cls || ''}">${L.map(m => `<button class="mode-choix ${S.setup[k] === m.id ? 'sel' : ''}" data-a="${a}" data-${x}="${m.id}" aria-pressed="${S.setup[k] === m.id}"><b>${m.nom}</b><span>${m.d}</span></button>`).join('')}</div>`;
    const pris = S.ui.placePrise, places = S.players.filter(p => !p.robot).map((p, i) => ({ n: i + 1, name: p.name, cls: pris === p.id ? 'prise' : '', dedans: visage(p.id, i + 1), act: `data-a="prendrePlace" data-id="${esc(p.id)}"` }));
    return `<div class="panel"><span class="field-label">Quand quelqu’un meurt</span>${choix(MODES, 'mode', 'setMode', 'm')}</div>
      <div class="panel"><span class="field-label">Le vote et la fin</span>${panneauxPartie()}</div>
      ${solo() ? `<div class="panel"><span class="field-label">Rythme</span>${choix(RYTHMES, 'rythme', 'setRythme', 'r', 'quatre')}</div><div class="panel"><span class="field-label">Mini-jeux des morts</span>${choix(MINI_MODES, 'mini', 'setMini', 'm', 'lignes')}</div>
      <div class="panel"><span class="field-label">Compléter avec des robots</span><div class="chips">${ROBOTS_TAVLO.map(n => `<button class="chip ${this.robots === n ? 'sel' : ''}" data-a="tavloRobots" data-n="${n}" aria-pressed="${this.robots === n}">${n ? 'Jusqu’à ' + n : 'Aucun'}</button>`).join('')}</div></div>` : ''}
      ${!enJeu() && places.length > 2 ? `<div class="panel"><span class="field-label">Places autour du feu</span>${rondHtml(places, { sansMj: solo() })}<p class="muted centre">${pris ? 'Touche maintenant l’autre place.' : 'Touche deux joueurs pour échanger leurs places.'}</p></div>` : ''}`;
  },
};
A.reglages = () => { S.ui.dialog = null; S.ui.placePrise = null; go('setup'); };
A.rejouer = () => { if (hote()) Tavlo.rassembler(); };
A.tavloSansAttendre = () => { if (hote() && Tavlo.attend && Tavlo.assis()) Tavlo.partir(); };
A.tavloRobots = d => { Tavlo.robots = +d.n; apresReglage(); };
A.tavloSalon = () => { S.ui.dialog = null; render(); Tavlo.dire({ type: 'tavlo-salon' }); };
