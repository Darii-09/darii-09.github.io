/* ═════════ Démarrage ═════════ */
(function () {
  Store.load(); Media.demarrer();
  if (Tavlo.actif) return Tavlo.demarrer();
  const sess = lireJson(KEY_OL), lien = codeDuLien();
  S.ui.nomIn = lireNom();
  render();
  if (sess && (!lien || lien === sess.code) && (sess.role === 'invite' || S.soiree)) reprendre(sess);
  else if (lien) go('rejoindre');
  window.addEventListener('hashchange', () => { const c = codeDuLien(); if (c && c !== OL.code && !OL.role) { S.ui.codeIn = null; go('rejoindre'); } });
})();
