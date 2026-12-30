/* ═════════ Démarrage ═════════ */
$('#barre').innerHTML = REAC.map((e, i) => `<button data-a="reagir" data-e="${i}" aria-label="Réagir avec ${e}">${e}</button>`).join('');
(() => {
  if (Tavlo.actif) { render(); return Tavlo.demarrer(); }
  const h = location.hash.replace('#', '').toUpperCase().replace(/[^A-Z]/g, ''), s = lireJson(CLE.sess, null), frais = s && s.code && Date.now() - s.t < 12 * 36e5;
  if (h.length === 6) { U.code = h; if (frais && s.code === h) { render(); A.reprendre(); return; } U.ecran = 'code'; }
  render();
})();
window.addEventListener('hashchange', () => { const h = location.hash.replace('#', '').toUpperCase(); if (!OL.role && /^[A-Z]{6}$/.test(h)) { U.code = h; U.ecran = 'code'; render(); } });
if (document.fonts && document.fonts.load) document.fonts.load('400 20px Shrikhand').then(() => {}, () => {});
