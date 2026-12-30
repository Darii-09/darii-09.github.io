/* ===== V3 : style « affiche sérigraphiée » (papier crème, cadre noir déchiré, éclairs, bichromie corail / indigo) ===== */
const INK = '#111111';
const CORAL = '#b3262b';
const INDIGO = '#2e2a8c';
const PAPER = '#fbf7e4';
const PERSON_COLORS = [INDIGO, CORAL, INDIGO, CORAL];

// Cadre noir aux bords déchirés (tracé une fois, avec un aléa fixe)
function tornFrameSvg() {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pts = [];
  const edge = (x0, y0, x1, y1, n, nx, ny) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n, j = (rnd() - 0.35) * 10 + (rnd() < 0.12 ? rnd() * 14 : 0);
      pts.push([(x0 + (x1 - x0) * t + nx * j).toFixed(1), (y0 + (y1 - y0) * t + ny * j).toFixed(1)]);
    }
  };
  const m = 16;
  edge(m, m, 1000 - m, m, 60, 0, 1);
  edge(1000 - m, m, 1000 - m, 1000 - m, 60, -1, 0);
  edge(1000 - m, 1000 - m, m, 1000 - m, 60, 0, -1);
  edge(m, 1000 - m, m, m, 60, 1, 0);
  const inner = 'M' + pts.map(p => p.join(' ')).join(' L') + ' Z';
  return `<svg class="torn" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path fill-rule="evenodd" fill="${INK}" d="M-10 -10 H1010 V1010 H-10 Z ${inner}"/></svg>`;
}
function boltsSvg(cls) {
  return `<svg class="bolts ${cls || ''}" viewBox="0 0 140 120" aria-hidden="true"><g fill="${INK}">
    <path d="M8 30 L26 26 L20 52 L32 50 L14 96 L18 62 L6 64 Z"/>
    <path d="M58 6 L82 2 L72 40 L88 38 L62 112 L66 58 L50 60 Z"/>
    <path d="M108 30 L128 26 L120 54 L134 52 L108 104 L112 66 L98 68 Z"/></g></svg>`;
}
function clawSvg(cls) {
  return `<svg class="claw ${cls || ''}" viewBox="0 0 90 90" aria-hidden="true"><g fill="none" stroke="${CORAL}" stroke-width="7" stroke-linecap="round">
    <path d="M14 10 Q30 40 22 80"/><path d="M38 6 Q54 40 46 84"/><path d="M62 10 Q78 40 70 80"/></g></svg>`;
}
function brushSvg(cls, color) {
  return `<svg class="brush ${cls || ''}" viewBox="0 0 400 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 18 C60 6 120 22 190 12 C260 4 320 20 396 10 L394 22 C320 28 250 16 190 24 C120 30 60 18 6 26 Z" fill="${color || CORAL}"/></svg>`;
}
function mountDecor() {
  const el = document.getElementById('decor');
  if (!el || el.dataset.ready) return;
  el.dataset.ready = '1';
  el.innerHTML = `<div class="paper"></div><div class="grain"></div>${tornFrameSvg()}${boltsSvg('deco')}`;
}

/* ---------- Carte de jeu ---------- */
function campOf(roleId) {
  const r = ROLE[roleId]; if (!r) return 'special';
  if (roleId === 'lgb') return 'solo';
  return ({ loups: 'loups', village: 'village', ambigu: 'ambigu', solo: 'solo' })[r.camp] || 'special';
}
function gameCard(roleId, opt) {
  opt = opt || {};
  const name = opt.name || (roleId ? (ROLE[roleId] ? ROLE[roleId].name : roleId) : '');
  const u = roleId ? imgUrl(roleId) : null;
  const art = u ? `<img src="${esc(u)}" alt="">` : `<span class="medal">${icon(opt.icon || (roleId && ROLE[roleId] ? ROLE[roleId].icon : 'moon'))}</span>`;
  const mot = Math.max(...name.split(/[\s-]/).map(m => m.length)); // un mot très long se fait plus petit
  return `<div class="gcard camp-${roleId ? campOf(roleId) : 'special'} sz-${opt.size || 'md'} ${u ? 'has-img' : ''} ${opt.cls || ''}">
    <div class="gcard-art">${art}</div><div class="gcard-name"><span${mot > 11 ? ` style="font-size:${Math.round(850 / mot) / 100}em"` : ''}>${esc(name)}</span></div></div>`;
}

/* ---------- Feu de camp en aplats (corail, indigo, crème) ---------- */
function fireSvg() {
  return `<svg class="cfire" viewBox="0 0 220 200" aria-hidden="true">
    <g class="logs"><path d="M34 170 L186 150 L190 166 L38 186 Z" fill="${INK}"/><path d="M30 152 L182 172 L178 188 L26 168 Z" fill="${INK}"/></g>
    <g class="fl fl1"><path d="M110 14 C124 56 160 70 162 114 C164 150 140 170 110 170 C80 170 56 150 58 116 C60 88 82 80 86 54 C96 72 98 82 102 90 C104 60 98 44 110 14 Z" fill="${CORAL}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>
    <g class="fl fl2"><path d="M110 56 C122 86 144 98 143 126 C142 152 128 166 110 166 C92 166 77 152 78 128 C79 108 94 100 99 84 C104 98 105 104 107 110 C108 88 104 76 110 56 Z" fill="${INDIGO}"/></g>
    <g class="fl fl3"><path d="M110 100 C117 118 127 126 126 142 C125 156 118 163 110 163 C102 163 94 156 95 143 C96 131 104 124 110 100 Z" fill="${PAPER}"/></g>
    <path class="ember e1" d="M84 58 l4 -8 l4 8 l-4 8 Z" fill="${CORAL}"/><path class="ember e2" d="M138 44 l3 -6 l3 6 l-3 6 Z" fill="${CORAL}"/><path class="ember e3" d="M118 26 l3 -6 l3 6 l-3 6 Z" fill="${INK}"/>
  </svg>`;
}
// Silhouette de villageois (buste) pour la télé
function personSvg(color) {
  return `<svg class="person" viewBox="0 0 100 110" aria-hidden="true">
    <path d="M50 10 C64 10 72 20 72 33 C72 44 66 52 60 56 C80 60 94 72 96 100 L4 100 C6 72 20 60 40 56 C34 52 28 44 28 33 C28 20 36 10 50 10 Z" fill="${color}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M18 100 C22 84 34 74 50 72 C66 74 78 84 82 100" fill="none" stroke="${INK}" stroke-width="3" opacity=".35"/>
  </svg>`;
}
function tombSvg() {
  return `<svg class="tomb" viewBox="0 0 100 110" aria-hidden="true">
    <path d="M22 100 L22 44 C22 22 36 10 50 10 C64 10 78 22 78 44 L78 100 Z" fill="${INK}" stroke="${PAPER}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 30 L50 66 M37 43 L63 43" stroke="${PAPER}" stroke-width="7" stroke-linecap="round"/>
    <path d="M12 102 L88 102" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
  </svg>`;
}
