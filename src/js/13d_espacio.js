// ===== V2.72 · Espacial: la nave, los mundos y la órbita de Hoy =====
// Las imágenes salen de tools/espacio. La nave es una sola en toda la app: se pinta aquí con los colores del Hangar
// (nave.webp trae por separado los brillos, la luz del casco, la de los alerones y la del motor).
const m_espacio = (() => {
const { store } = m_store;
const { esc } = m_utils;

// ---------- La nave ----------
const W = 264, H = 450, GAIN = [1.6, 2.4, 2.4, 4];
const TRAIL = { fuego: [1, .46, .14], arco: [.3, .95, .6], polvo: [.4, .85, 1], galaxia: [1, .36, .72] };
const lin = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
let sheet = null; const done = new Map();
const load = () => sheet || (sheet = new Promise((ok, ko) => {
  const e = document.createElement('i'); e.className = 'nave-src'; document.body.append(e);
  const url = getComputedStyle(e).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1]; e.remove();
  const im = new Image(); im.onerror = ko;
  im.onload = () => { const c = document.createElement('canvas'); c.width = W * 4; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W * 4, H); ok(g.getImageData(0, 0, W * 4, H).data); };
  if (url) im.src = url; else ko();
}));
const tone = (x) => { x *= .66; return Math.min(1, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)) ** (1 / 2.2) * 255; };
function paint(c) {
  const key = `${c.hull} ${c.fins} ${c.trail}`;
  if (!done.has(key)) done.set(key, load().then((d) => new Promise((ok) => {
    const lut = GAIN.map((g) => Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2 * g)), hull = lin(c.hull).map((v) => v * .92), fin = lin(c.fins).map((v) => v * .95), fire = TRAIL[c.trail] || TRAIL.fuego;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), o = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = (y * W * 4 + x) * 4, q = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) o.data[q + k] = tone(lut[0][d[p + k]] + lut[1][d[p + W * 4 + k]] * hull[k] + lut[2][d[p + W * 8 + k]] * fin[k] + lut[3][d[p + W * 12 + k]] * fire[k]);
      o.data[q + 3] = d[p + 3];
    }
    g.putImageData(o, 0, 0); cv.toBlob((b) => ok(URL.createObjectURL(b)));
  })));
  return done.get(key);
}
// Pone la nave del Hangar en toda la app (o solo dentro de un elemento, para probar colores)
let now = '';
function sync(c = globalThis.__hangar?.(), el = document.documentElement) {
  if (!c) return;
  const key = `${c.hull} ${c.fins} ${c.trail}`; if (el === document.documentElement) { if (key === now) return; now = key; }
  paint(c).then((u) => el.style.setProperty('--nave', `url("${u}")`)).catch(() => {});
}
// fuel: cuánto empuja el motor, de 0 a 1
function nave({ ang = 0, fuel = 1, cls = '', c = globalThis.__hangar?.() } = {}) {
  return `<span class="nave ${cls}" style="--g:${Number(ang) || 0}deg;--f:${(.28 + .72 * Math.max(0, Math.min(1, fuel))).toFixed(2)}" aria-hidden="true"><i class="nave-f e-${esc(c?.trail || 'fuego')}"></i><i class="nave-c"></i>${c?.pilot ? `<b data-noemo>${esc(c.pilot)}</b>` : ''}</span>`;
}

// ---------- Mundos: uno distinto para cada módulo ----------
const WORLDS = ['hogar', 'cocina', 'gastos', 'salud', 'estudio', 'gente', 'ocio', 'proyectos', 'objetivos', 'agenda', 'avisos', 'bandeja', 'cuaderno', 'crono', 'archivo', 'donde', 'ejercicio', 'ajustes', 'compartido', 'rescate'];
const at = (n) => `style="background-position:${(n % 5) * 25}% ${Math.floor(n / 5) * 33.333}%"`;
const world = (n) => `<i class="mundo-i" ${at(n)}></i>`;
const badge = (id, ico) => { const n = WORLDS.indexOf(id === 'juego' ? 'ocio' : id); return id === 'inicio' ? `<span class="mundo es-nave">${nave({ ang: 38 })}</span>` : `<span class="mundo">${world(n < 0 ? 18 : n)}<em>${ico}</em></span>`; };
// Una misión, siempre el mismo mundo
const planet = (id) => `<i class="er-world" ${at([...String(id)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7) % WORLDS.length)} aria-hidden="true"></i>`;

// ---------- La órbita de Hoy ----------
// Cuatro cielos (alba, día, ocaso y noche) que se funden; el sol va por encima del horizonte y la nave, por su arco
const SKY = [[0, 'noche'], [5.5, 'noche'], [7.5, 'alba'], [10, 'alba'], [12.5, 'dia'], [16, 'dia'], [19, 'ocaso'], [20.3, 'ocaso'], [21.8, 'noche'], [24, 'noche']];
const CX = 195, CY = 576, PR = 360, AR = 426, A = .395, VW = 390, VH = 358;
const pc = (v, t) => `${((v / t) * 100).toFixed(2)}%`;
function orbit({ head, pct, clock, txt, from, to }) {
  const d = new Date(), t = d.getHours() + d.getMinutes() / 60, i = SKY.findLastIndex(([h]) => t >= h), a = SKY[i], b = SKY[Math.min(i + 1, SKY.length - 1)], mix = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
  const lay = (k) => `<i class="${k}-${a[1]}"></i>${a[1] !== b[1] && mix > .02 ? `<i class="${k}-${b[1]}" style="opacity:${mix.toFixed(2)}"></i>` : ''}`;
  const s = (t - 7) / 14, sun = s > -.03 && s < 1.03, sx = 30 + s * 330, sy = CY - Math.sqrt(PR * PR - (sx - CX) ** 2) + 8 - Math.sin(Math.PI * Math.max(0, Math.min(1, s))) * 118, low = Math.abs(s - .5) * 2;
  const pos = `left:${pc(sx, VW)};top:${pc(sy, VH)};--sc:color-mix(in srgb,#ff8a3c ${Math.round(low ** 2 * 100)}%,#fff2d8)`;
  const u = Math.max(0, Math.min(1, pct / 100)), an = -A + 2 * A * u, x = CX + AR * Math.sin(an), y = CY - AR * Math.cos(an), P = (q) => `${(CX + AR * Math.sin(q)).toFixed(1)} ${(CY - AR * Math.cos(q)).toFixed(1)}`;
  return `<section class="orb" aria-label="Tu día, en órbita"><div class="orb-l" aria-hidden="true">${lay('cielo')}${sun ? `<b class="orb-sun" style="${pos}"></b>` : ''}${lay('globo')}${sun ? `<b class="orb-sun over" style="${pos}"></b>` : ''}</div>
    <svg viewBox="0 0 ${VW} ${VH}" aria-hidden="true"><path class="orb-path" d="M${P(-A)}A${AR} ${AR} 0 0 1 ${P(A)}"/><path class="orb-done" d="M${P(-A)}A${AR} ${AR} 0 0 1 ${P(A)}" pathLength="100" stroke-dasharray="${Math.max(0, u * 100 - 7).toFixed(1)} 200"/><circle class="orb-a" cx="${CX - AR * Math.sin(A)}" cy="${CY - AR * Math.cos(A)}" r="3.2"/><circle class="orb-b" cx="${CX + AR * Math.sin(A)}" cy="${CY - AR * Math.cos(A)}" r="3.6"/></svg>
    ${head}<button type="button" class="orb-ship" data-act="er.hangar" aria-label="Tu nave: abrir el Hangar" style="left:${pc(x, VW)};top:${pc(y, VH)}">${nave({ ang: (90 + (an * 180) / Math.PI).toFixed(1) })}</button>
    <span class="orb-from">${esc(from)}</span><span class="orb-to">${esc(to)}</span><div class="orb-now"><span id="clock" class="clock">${clock}</span><span id="dayleft">${txt}</span></div></section>`;
}

// ---------- Menú: los cuatro objetos de siempre, con un mismo trazo ----------
const NAVI = {
  hoy: '<path d="m9.2 11.2 3.6-3.6 3.6 3.6-3.6 3.6z" fill="currentColor" fill-opacity=".25"/><path d="M8 3.6 11.4 7 8.6 9.8 5.2 6.4zM17 12.6l3.4 3.4-2.8 2.8-3.4-3.4z"/><path d="M8.4 15.4a3.6 3.6 0 0 1-3.6-3.6M8.4 19.2A7.4 7.4 0 0 1 1.6 12"/>',
  agenda: '<path d="M3 6.2 9 4l6 2.2L21 4v13.8L15 20l-6-2.2L3 20z" fill="currentColor" fill-opacity=".14"/><path d="M9 4v13.8M15 6.2V20"/><path d="M5.6 14.6c1.6-3.6 4-1.4 6-3.4s2.6-2.4 6.6-2" stroke-dasharray="1.6 2.2"/>',
  avisos: '<path d="M5.2 6.2a8.2 8.2 0 0 0 11.4 11.6z" fill="currentColor" fill-opacity=".22"/><path d="m10.9 12 3.4-3.4"/><circle cx="15" cy="7.9" r="1.2" fill="currentColor"/><path d="M15.4 3.4a5 5 0 0 1 5 5M8.6 17.6 6.4 21h7.2l-1.8-2.6"/>',
  inicio: '<path d="M20.4 3.6c-5-.3-8.8 1.8-11.2 6.2l-.9 3.6 2.3 2.3 3.6-.9c4.4-2.4 6.5-6.2 6.2-11.2z" fill="currentColor" fill-opacity=".2"/><circle cx="14.9" cy="9.1" r="1.7"/><path d="M9.4 9.6 5.8 10 3.6 13l4.2.2M14.4 14.6 14 18.2 11 20.4l-.2-4.2M6.4 16.2c-1.6.6-2 2.6-2 3.4.8 0 2.8-.4 3.4-2"/>',
};
const navIcon = (id) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${NAVI[id] || ''}</svg>`;

// ---------- Un destello al marcar algo como hecho ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.check:not(.on), [data-act="task.done"], [data-act="av.done"], [data-act="sem.all"]');
  if (!b || !globalThis.__space?.() || store.settings.reduceMotion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const r = b.getBoundingClientRect(), f = document.createElement('i'); f.className = 'flash'; f.style.cssText = `left:${r.left + Math.min(r.width / 2, 60)}px;top:${r.top + r.height / 2}px`;
  document.body.append(f); setTimeout(() => f.remove(), 800);
}, true);
return { nave, sync, paint, badge, planet, orbit, navIcon };
})();
