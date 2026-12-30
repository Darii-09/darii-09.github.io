
/* ═════════ Dans Tavlo ═════════
   Tavlo ouvre ce jeu dans un cadre, à l'adresse « ?tavlo ». C'est lui qui connaît les joueurs, le chef et les
   réglages : ici, plus de prénom à taper, de code à recopier ni de salon à remplir. Même langage que le Loup-Garou.
   Tavlo → jeu  { type: 'tavlo', nom, photo, chef, chefNom, hote, hoteNom, lancer, code, options, joueurs }, puis 'tavlo-fin' quand le chef arrête tout
                hote : cet appareil fait tourner la partie. lancer : numéro du dernier « Commencer » touché au salon.
   jeu → Tavlo  'tavlo-pret', 'tavlo-code' (la partie est ouverte), 'tavlo-reglages' (changés en jeu),
                'tavlo-partie' (une partie commence), 'tavlo-salon' (revenir au salon)
   Hors de Tavlo, rien de tout ça ne sert. */
const ORIGINES_TAVLO = /^(https:\/\/([a-z0-9-]+\.)*jouonsca\.workers\.dev|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const ATTENTE_MAX = 15000; // au-delà, on part sans ceux qui n'arrivent pas
const ROBOTS_TAVLO = [0, 4, 6, 8, 10];
const MINJ = 3;
const Tavlo = {
  actif: DANS_TAVLO, ici: null, origine: '', robots: 0, attend: 0, blocage: '', recu: '', local: 0, enCours: false, sansChef: 0, minuterie: null, regl: false,

  demarrer() {
    addEventListener('message', e => {
      if (e.source !== window.parent || !ORIGINES_TAVLO.test(e.origin) || !e.data) return;
      if (e.data.type === 'tavlo-fin') { this.ici = null; if (hote()) this.fermer(); return; } // arrêtée au salon : on efface la partie du serveur
      if (e.data.type !== 'tavlo') return;
      this.origine = e.origin; this.ici = e.data;
      if (typeof e.data.photo === 'string' && PHOTO_OK.test(e.data.photo) && e.data.photo !== maPhoto()) { ecrireCle(CLE.photo, e.data.photo); envoyerPhoto(); }
      this.regler(); this.suivre(); render();
    });
    const bonjour = () => { if (this.ici) return; try { window.parent.postMessage({ type: 'tavlo-pret', v: 1 }, '*'); } catch (e) { /* fermé */ } setTimeout(bonjour, 1500); }; // « * » : ce message ne contient rien
    bonjour(); setInterval(() => this.suivre(), 4000); // réessaie tout seul après une coupure
  },
  dire(o) { if (this.origine) window.parent.postMessage(o, this.origine); },

  /* ───────── Être au bon endroit : ouvrir la partie, la rejoindre, ou passer la main ───────── */
  async suivre() {
    if (!this.ici || this.enCours || U.occupe) return; this.enCours = true;
    try { await this.pas(this.ici); } catch (e) { console.warn('tavlo', e && (e.code || e.message)); } this.enCours = false;
  },
  async pas(d) {
    const nom = propreNom(d.nom), sess = !OL.role && lireJson(CLE.sess, null); U.nom = nom;
    if (d.hote) {
      const g = sess && sess.role === 'hote' && lireJson(CLE.hote, null);
      if (g && g.code === sess.code && (d.code === sess.code || (!d.code && g.S.lance === d.lancer))) {
        await avec(() => reprise(sess)); if (!hote() && lireJson(CLE.sess, null)) return; // pas de réseau : on réessaie dans un instant
      }
      if (hote() && !d.code && d.lancer > (S.lance || 0) && S.lance) this.fermer(); // arrêtée puis relancée : autre partie
      if (OL.role === 'invite') { if (d.code === OL.code) return; this.partirDIci(); }
      if (!hote()) {
        await avec(async () => { S = nouvelEtat(OL.uid, nom); S.lance = 0; this.regler(true); OL.joueurs = {}; const code = await Net.creer(JSON.stringify(fairePub())); await Net.rejoindre(code, nom); entrer(code, 'hote'); persister(); });
        if (!hote()) { S = null; return; }
      }
      if (d.code !== OL.code) this.dire({ type: 'tavlo-code', code: OL.code });
      if (d.lancer > (S.lance || 0)) { S.lance = d.lancer; persister(); this.rassembler(); }
      return this.passer(d);
    }
    if (hote()) {
      if (d.chef) return this.dire({ type: 'tavlo-code', code: OL.code }); // on vient de recevoir la main
      if (!d.code || d.code === OL.code) return;
      this.fermer(); // la partie a repris sur l'appareil de quelqu'un d'autre
    }
    if (!d.code || (OL.role && OL.code === d.code)) return;
    if (OL.role) this.partirDIci();
    U.code = d.code; await avec(async () => {
      if (sess && sess.role === 'invite' && sess.code === d.code) { const i = await Net.lire(d.code); if (i.hote && i.hote !== OL.uid && i.joueurs[OL.uid]) return entrer(d.code, 'invite', sess.envoi); } // même appareil : ma réponse en cours est gardée
      return rejoindre(d.code, nom, true);
    });
  },
  partirDIci() { const c = OL.code; partieFinie(''); Net.quitter(c).catch(() => {}); },
  fermer() { const c = OL.code; this.attend = 0; this.regl = false; clearInterval(this.minuterie); partieFinie(''); Net.fermer(c).catch(() => {}); },
  // Le chef de Tavlo a changé : son appareil prend la partie, points compris
  passer(d) {
    if (d.chef || !d.chefNom) { this.sansChef = 0; return; }
    if (!this.sansChef) this.sansChef = Date.now();
    if (Date.now() - this.sansChef < 3500 || this.attend) return;
    const j = S.js.find(x => x.id !== OL.uid && !x.robot && norm(x.nom) === norm(propreNom(d.chefNom))); if (!j || !this.la(j)) return;
    this.sansChef = 0; this.regl = false; return A.passerHoteOk({ id: j.id });
  },

  /* ───────── Lancer : on attend que tout le monde soit là, puis la partie commence ───────── */
  la: j => !!j && !j.parti && !!OL.joueurs[j.id] && OL.joueurs[j.id].en !== false,
  attendus() { const d = this.ici || {}; return (d.joueurs || []).map(propreNom).filter(n => norm(n) !== norm(propreNom(d.nom))); },
  present(n) { return S.js.some(j => !j.robot && norm(j.nom) === norm(n) && this.la(j)); },
  rassembler() {
    clearInterval(this.minuterie); this.attend = Date.now(); this.blocage = ''; this.regl = false; if (DIAL) A.fermerDial();
    S.phase = 'salon'; S.g = null; S.js = S.js.filter(j => !j.parti && !j.robot); publierBientot(); persister();
    this.minuterie = setInterval(() => this.verifier(), 300); this.verifier();
  },
  verifier() {
    if (!hote() || !this.attend) return clearInterval(this.minuterie);
    if (this.attendus().every(n => this.present(n)) || Date.now() - this.attend > ATTENTE_MAX) this.partir();
  },
  partir() {
    clearInterval(this.minuterie); this.attend = 0;
    S.js.filter(j => j.id !== OL.uid && !this.la(j)).forEach(j => { Net.retirer(OL.code, j.id).catch(() => {}); delete OL.joueurs[j.id]; }); // s'ils reviennent, ils reprennent en cours de route
    S.js = S.js.filter(j => j.id === OL.uid || OL.joueurs[j.id]);
    while (S.js.length < Math.min(this.robots, MAX)) A.robot();
    this.blocage = S.js.length < MINJ ? `Il manque ${plur(MINJ - S.js.length, 'joueur', 'joueurs')}. Invite quelqu’un, ou ajoute des robots dans les réglages.` : '';
    if (this.blocage) { S.js = S.js.filter(j => !j.robot); publierBientot(); persister(); return render(); }
    lancerPartie();
  },

  /* ───────── Les réglages : les mêmes au salon et dans le jeu ───────── */
  regler(force) {
    const d = this.ici, o = d && d.options; if (!o || typeof o !== 'object') return; const t = JSON.stringify(o); if (!force && t === this.recu) return;
    if (!force && Date.now() - this.local < 1200) { clearTimeout(this.plusTard); this.plusTard = setTimeout(() => this.regler(), 1300); return; } // on vient d'y toucher ici
    const D = reglagesDefaut(), un = (v, L, x) => (L.includes(v) ? v : x), M = CHOIX_MODES.filter(m => Array.isArray(o.epreuves) && o.epreuves.includes(m)); this.robots = un(o.robots, ROBOTS_TAVLO, 0);
    if (S) { this.recu = t; S.reg = { manches: un(o.manches, [2, 3, 4, 5, 6], D.manches), modes: M.length ? M : D.modes, niveau: un(o.niveau, ['p', 'a'], D.niveau), dessin: un(o.dessin, TEMPS.dessin, D.dessin), texte: un(o.texte, TEMPS.texte, D.texte), vote: un(o.vote, TEMPS.vote, D.vote), voix: un(o.voix, ['enr', 'direct'], D.voix) }; if (hote()) { publierBientot(); persister(); } }
  },
  options() { const r = S.reg; return { manches: r.manches, epreuves: [...r.modes], niveau: r.niveau, dessin: r.dessin, texte: r.texte, vote: r.vote, voix: r.voix, robots: this.robots }; },
  // Appelé après chaque réglage changé dans le jeu : le salon de Tavlo suit
  partager() { if (!this.actif || !hote()) return; this.local = Date.now(); clearTimeout(this.envoi); this.envoi = setTimeout(() => { if (S) { this.dire({ type: 'tavlo-reglages', options: this.options() }); } }, 250); },

  /* ───────── Écrans ───────── */
  chef() { return (this.ici && (this.ici.hoteNom || this.ici.chefNom)) || 'L’hôte'; },
  vueAttente() {
    const d = this.ici;
    return { c: 'tavlo-attente', cls: 'accueil tavlo', h: `<div class="logo">${teleSvg(68)}<h1>Pifomètre</h1></div>${case_('mot', 'sous')}`, s: { mot: esc(U.err ? `${U.err} On réessaie tout seul.` : !d || d.hote ? 'La partie se prépare…' : `${this.chef()} prépare la partie…`) } };
  },
  // Entre deux parties : qui est là, puis « Rejouer » et « Réglages » pour l'hôte
  vueSalon(p) {
    const h = hote(), L = h ? this.attendus() : [], la = L.filter(n => this.present(n)).length;
    const [t, s] = h ? (this.attend ? ['Tout le monde arrive', L.length ? `${la} sur ${L.length} ${la > 1 ? 'sont là' : 'est là'}. La partie commence toute seule.` : 'La partie commence.'] : this.blocage ? ['Pas encore prêt', this.blocage] : ['Partie arrêtée', 'Relance quand tu veux, tout le monde est encore là.'])
      : p.arret ? ['Partie arrêtée', `${vraiNom(p.h)} peut la relancer.`] : ['Tout le monde arrive', 'La partie commence dans un instant.'];
    return { c: 'tavlo-salon', cls: 'jeu tavlo', barre: true, h: `${haut('Pifomètre')}<div class="bloc">${case_('t', 'tit grand')}${case_('s', 'mot')}</div>${case_('g')}${case_('b', 'pile')}`,
      s: { t: esc(t), s: esc(s), g: `<div class="gens">${p.js.map(j => `<div class="gars">${tete(j[0], 'l')}<b>${esc(nomDe(j[0]))}</b></div>`).join('')}</div>`, b: !h ? '' : this.attend ? '<button class="btn s" data-a="tavloSansAttendre">Commencer sans attendre</button>' : this.basHote() } };
  },
  basHote: () => '<button class="btn" data-a="rejouer">Rejouer</button><button class="btn s" data-a="tavloReglages">Réglages</button>',
  // Les réglages par-dessus le podium ou la partie : les autres ne voient rien bouger
  vueReglages(p) {
    const enJeu = S.phase === 'jeu' && S.g.e.t !== 'podium', n = Math.max(S.js.filter(j => !j.parti && !j.robot).length, this.robots);
    return { c: 'tavlo-reglages', cls: 'salon tavlo', h: `<header class="haut"><span class="ou">Réglages</span><button class="rond-btn" data-a="tavloFermer" aria-label="Fermer les réglages">${ico('croix')}</button></header>${enJeu ? '<p class="note">La partie continue. Le nombre de manches et les robots changeront à la prochaine partie, le reste dès la prochaine manche.</p>' : ''}<div class="cols une">${case_('reg')}</div>${case_('bas', 'bas')}`,
      s: { reg: hReglages(p.reg, Math.max(n, MINJ), S.perso.filter(x => !x.ok && x.de), S.perso.filter(x => x.ok).length, `<h3>Robots</h3><div class="puces">${ROBOTS_TAVLO.map(k => `<button class="puce ${this.robots === k ? 'on' : ''}" data-a="tavloRobots" data-n="${k}" aria-pressed="${this.robots === k}">${k ? `Jusqu’à ${k}` : 'Aucun'}</button>`).join('')}</div><p class="petit">Ils complètent la table quand vous êtes peu.</p>`),
        bas: enJeu ? '<button class="btn" data-a="tavloFermer">Revenir à la partie</button>' : '<button class="btn" data-a="rejouer">Rejouer avec ces réglages</button>' } };
  },
  menu() {
    const h = hote(), n = nonLus(), j = OL.pub && OL.pub.ph === 'jeu', fini = j && OL.pub.e.t === 'podium', b = (a, t, c = 's') => `<button class="btn ${c}" data-a="${a}">${t}</button>`;
    return `<div class="liste">${h && j && !fini ? b('passer', 'Passer cette étape', '') : ''}${h ? b('tavloReglages', 'Réglages') : ''}${b('menuChat', `Discussion${n ? ` (${n})` : ''}`)}${b('regles', 'Comment on joue')}${OL.pub && OL.pub.ph !== 'salon' ? b('proposer', 'Proposer une consigne') : ''}<button class="btn s" data-a="muet" aria-pressed="${muet()}">${muet() ? 'Remettre le son des voix' : 'Couper le son des voix ici'}</button>${h && j && !fini ? b('retirerQui', 'Retirer quelqu’un') + b('retourSalon', 'Arrêter la partie') : ''}${b('tavloSalon', 'Revenir au salon Tavlo')}</div>`;
  },
};
A.tavloReglages = () => { if (!hote()) return; if (DIAL) A.fermerDial(); Tavlo.regl = true; render(); };
A.tavloFermer = () => { Tavlo.regl = false; render(); };
A.tavloSansAttendre = () => { if (hote() && Tavlo.attend) Tavlo.partir(); };
A.tavloRobots = d => { Tavlo.robots = +d.n; Tavlo.partager(); render(); };
A.tavloSalon = () => { if (DIAL) A.fermerDial(); Tavlo.dire({ type: 'tavlo-salon' }); };
if (Tavlo.actif) { const arreter = A.rejouer; A.rejouer = d => { if (!hote()) return; if (d && d.stop) { Tavlo.blocage = ''; return arreter(); } Tavlo.rassembler(); }; }
