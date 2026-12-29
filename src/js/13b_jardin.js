// ===== js/jardin.js =====
// Temática Jardín: la escena de Hoy (el sol cruza el día y las tareas florecen), los sobres de semillas y las ilustraciones.
// Aquí nada se marchita: lo pendiente es un brote que espera y lo hecho es una flor.
const m_garden = (() => {
const { today } = m_utils;
const C = { hoja: '#6d9560', oscura: '#3f6b46', teja: '#c4683f', miel: '#f0c25a', lav: '#a98cc9', rosa: '#e58f7b', crema: '#fdf6e3', madera: '#8a5f43', tierra: '#7a553d', cielo: '#8fbcc4' };

// ---------- Plantas de la escena ----------
const stem = (x, y, h) => `<path d="M${x} ${y}q-1.5-${h / 2} 0-${h}" fill="none" stroke="${C.oscura}" stroke-width="1.8" stroke-linecap="round"/>`;
const leaf = (x, y, s, flip = 1, c = C.hoja) => { const n = (v) => +(v * s).toFixed(2), f = (v) => +(v * s * flip).toFixed(2); return `<path d="M${x} ${y}q${f(2)} ${n(-5)} ${f(8)} ${n(-4.5)}q${f(-1.5)} ${n(5.5)} ${f(-8)} ${n(4.5)}z" fill="${c}"/>`; };
const petals = (x, y, n, r, d, c) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return `<circle cx="${(x + Math.cos(a) * d).toFixed(1)}" cy="${(y + Math.sin(a) * d).toFixed(1)}" r="${r}" fill="${c}"/>`; }).join('');
const FLOWERS = [
  (x, y) => stem(x, y, 30) + leaf(x, y - 9, 1) + leaf(x, y - 13, 1, -1) + petals(x, y - 34, 8, 3.2, 5, '#fffaf0') + `<circle cx="${x}" cy="${y - 34}" r="3.6" fill="${C.miel}"/>`,
  (x, y) => stem(x, y, 28) + leaf(x, y - 4, 1.3) + leaf(x, y - 4, 1.3, -1) + `<path d="M${x - 6.5} ${y - 39}l3.5 4 3-5.5 3 5.5 3.5-4v7q0 6.5-6.5 6.5t-6.5-6.5z" fill="${C.rosa}"/>`,
  (x, y) => [-5, 0, 5].map((d, k) => `<path d="M${x} ${y}q${d / 2}-14 ${d}-${k === 1 ? 36 : 29}" fill="none" stroke="${C.oscura}" stroke-width="1.5"/>` + [0, 4.5, 9, 13].map((v, j) => `<ellipse cx="${x + d}" cy="${y - (k === 1 ? 38 : 31) + v}" rx="${2 + j * 0.3}" ry="2.6" fill="${C.lav}"/>`).join('')).join(''),
  (x, y) => stem(x, y, 32) + leaf(x, y - 8, 1.1, -1) + leaf(x, y - 15, 1) + petals(x, y - 36, 5, 4.2, 4, C.teja) + `<circle cx="${x}" cy="${y - 36}" r="2.8" fill="#4a3428"/>`,
  (x, y) => stem(x, y, 38) + leaf(x, y - 11, 1.3) + leaf(x, y - 17, 1.3, -1) + petals(x, y - 43, 10, 3.2, 6.5, C.miel) + `<circle cx="${x}" cy="${y - 43}" r="4.8" fill="${C.madera}"/>`,
];
// Cielo de la escena según la hora; la tierra es la acuarela src/img/escena.webp
const SKY = {
  alba: { a: '#f9cfd0', b: '#fff0cf', sun: '#fff6dc', halo: '#ffe2ae' },
  dia: { a: '#b9dcf3', b: '#fff6df', sun: '#ffe28a', halo: '#fff3c4' },
  tarde: { a: '#c9bfe9', b: '#ffd9b0', sun: '#fff0c9', halo: '#ffcf96' },
  noche: { a: '#141d33', b: '#3a4d68', sun: '#fbf1d3', halo: '#8496a8' },
};
const phase = (h) => (h < 6 || h >= 21 ? 'noche' : h < 9 ? 'alba' : h < 18 ? 'dia' : 'tarde');

const capOf = (done, total) => (!total ? 'Hoy la tierra descansa' : done >= total ? 'Todo lo de hoy está en flor' : !done ? (total === 1 ? '1 semilla para hoy' : `${total} semillas para hoy`) : `${done} de ${total} ya en flor`);
const GROWN = 7; // flores del dibujo; después van el capullo (7) y la semilla recién salida (8)
function scene({ pct = 50, done = 0, left = [] }) {
  const ph = m_theme.gardenNight() ? 'noche' : phase(new Date().getHours()), k = SKY[ph], night = ph === 'noche';
  const p = Math.max(0.04, Math.min(0.96, pct / 100)), sx = 24 + p * 312, sy = 74 - 54 * Math.sin(Math.PI * p);
  const total = done + left.length, room = Math.min(total, 11);
  // Si no caben todas, se reparten manteniendo la proporción
  const blooms = total ? Math.min(room, done ? Math.max(1, Math.round((done / total) * room)) : 0) : 0;
  const seed = Number(today().slice(-2));
  const kind = (i) => (i < blooms ? (i * 3 + seed) % GROWN : left[i - blooms]?.steps?.some((s) => s.done) ? 7 : 8);
  const plant = (n, x, low) => `<i class="g-plant" style="left:${x.toFixed(1)}%;bottom:${low}%;background-position:${n * 12.5}% 0"></i>`;
  const plants = total ? Array.from({ length: room }, (_, i) => plant(kind(i), 3 + (94 / room) * (i + 0.5), i % 2 ? -1 : 4)).join('') : [12, 30, 68, 88].map((x, i) => plant((i * 2 + seed) % GROWN, x, i % 2 ? -1 : 4)).join('');
  const cap = capOf(done, total);
  return `<div class="g-scene is-${ph}" role="img" aria-label="Tu jardín de hoy: ${cap.toLowerCase()}"><svg viewBox="0 0 360 168" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.a}"/><stop offset=".75" stop-color="${k.b}"/></linearGradient><radialGradient id="g-halo"><stop offset="0" stop-color="${k.halo}" stop-opacity=".95"/><stop offset="1" stop-color="${k.halo}" stop-opacity="0"/></radialGradient><filter id="g-blur"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
    <rect width="360" height="168" fill="url(#g-sky)"/>
    ${night ? [[40, 20], [88, 34], [140, 16], [196, 30], [262, 14], [322, 34], [224, 12], [14, 46]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="${i % 3 ? 0.9 : 1.4}" fill="#fff6dc"/>`).join('') : ''}
    <circle cx="${sx}" cy="${sy}" r="46" fill="url(#g-halo)"/><circle cx="${sx}" cy="${sy}" r="11" fill="${k.sun}"/>${night ? `<circle cx="${sx + 5}" cy="${sy - 3}" r="9.5" fill="${k.a}"/>` : ''}
    ${night ? '' : '<g fill="#fff" opacity=".85" filter="url(#g-blur)"><ellipse cx="96" cy="30" rx="20" ry="7"/><ellipse cx="108" cy="25" rx="12" ry="8"/><ellipse cx="84" cy="27" rx="9" ry="6"/><ellipse cx="206" cy="46" rx="18" ry="5.5"/><ellipse cx="198" cy="42" rx="9" ry="6"/></g>'}
    <path class="g-smoke" d="M93 54q-5-6 1-11t0-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55" filter="url(#g-blur)"/>
  </svg><div class="g-land"></div>${night ? '<i class="g-luz" style="left:15.7%"></i><i class="g-luz" style="left:25.2%"></i>' : ''}${plants}${night ? [[30, 60], [42, 46], [54, 66], [65, 50], [77, 68], [93, 58], [7, 66]].map(([a, b], i) => `<i class="g-fly" style="left:${a}%;top:${b}%;animation-delay:-${i * 0.9}s"></i>`).join('') : ''}</div>`;
}

// ---------- Ilustraciones de los sobres de semillas (48 × 48) ----------
const L2 = (x, y, s = 1) => leaf(x, y, s) + leaf(x, y, s, -1);
const ART = {
  hogar: `<path d="M31 8h5v9h-5z" fill="${C.teja}"/><path d="M11 23h26v19H11z" fill="${C.crema}"/><path d="M6 25Q14 20 17 10h14q3 10 11 15z" fill="#b98352"/><path d="M20 32q0-5 4-5t4 5v10h-8z" fill="${C.madera}"/><rect x="13.5" y="29" width="5" height="5" rx="1" fill="${C.cielo}"/><rect x="29.5" y="29" width="5" height="5" rx="1" fill="${C.cielo}"/><path d="M8 42q3-6 6 0M34 42q3-6 6 0" fill="${C.hoja}"/>`,
  cocina: `<path d="M18 13q-3-4 0-7M25 13q-3-4 0-7M32 13q-3-4 0-7" fill="none" stroke="${C.madera}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/><path d="M9 22h32v12q0 8-8 8H17q-8 0-8-8z" fill="${C.teja}"/><path d="M7 19h36v4H7z" fill="#a8552f"/><path d="M22 16h6v3h-6z" fill="#a8552f"/><path d="M4 26h5v4H4zM41 26h5v4h-5z" fill="#a8552f"/>${leaf(25, 36, 1.3, 1, C.crema)}${leaf(25, 36, 1.3, -1, C.crema)}`,
  gastos: `${[[14, -8], [24, 0], [34, 8]].map(([x, r]) => `<g transform="rotate(${r} ${x} 24)"><path d="M${x - 5} 21q5-4 10 0-1 14-5 21-4-7-5-21z" fill="#df8a45"/><path d="M${x - 3} 27h4M${x} 32h3" stroke="#b9652a" stroke-width="1.3" stroke-linecap="round"/><path d="M${x} 20q-6-5-5-12 4 3 5 8 1-6 5-9 2 8-5 13z" fill="${C.hoja}"/></g>`).join('')}`,
  salud: `<ellipse cx="24" cy="38" rx="19" ry="5.5" fill="${C.cielo}"/><ellipse cx="24" cy="37.5" rx="11" ry="2.8" fill="#c5e0dd"/><path d="M24 6q11 13 11 20a11 11 0 0 1-22 0q0-7 11-20z" fill="#76a9b3"/><path d="M18 26a6 6 0 0 0 5 6" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/>${leaf(37, 35, 1.1)}${leaf(11, 35, 1.1, -1)}`,
  estudio: `<path d="M24 20q-8-5-18-3v22q10-2 18 3 8-5 18-3V17q-10-2-18 3z" fill="${C.crema}"/><path d="M24 20v22M10 23q5-.500 10 2M10 29q5-.500 10 2M28 25q5-2.5 10-2M28 31q5-2.5 10-2" fill="none" stroke="#b7a27a" stroke-width="1.5" stroke-linecap="round"/><path d="M24 21V11" stroke="${C.oscura}" stroke-width="2" stroke-linecap="round"/>${L2(24, 14, 1.3)}`,
  proyectos: `${[13, 24, 35].map((x, i) => `<path d="M${x} 30V${i === 1 ? 14 : 19}" stroke="${C.oscura}" stroke-width="1.8" stroke-linecap="round"/>${L2(x, i === 1 ? 17 : 22, i === 1 ? 1.2 : 0.9)}`).join('')}<path d="M5 29h38l-3 12H8z" fill="#b98352"/><path d="M5 29h38v3.5H5z" fill="${C.tierra}"/><path d="M17.5 33v8M30.5 33v8" stroke="${C.madera}" stroke-width="1.5"/>`,
  objetivos: `<path d="M24 43q2-9 0-17" stroke="${C.madera}" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="${C.hoja}"><circle cx="24" cy="15" r="10"/><circle cx="14" cy="22" r="8"/><circle cx="34" cy="22" r="8.5"/></g><g fill="${C.teja}"><circle cx="18" cy="18" r="2.3"/><circle cx="30" cy="14" r="2.3"/><circle cx="34" cy="24" r="2.3"/><circle cx="24" cy="24" r="2.3"/></g>`,
  donde: `<path d="M30 42q13-2 13-15 0-13-9-18-7-4-10 2 8 1 8 9 0 6-5 10z" fill="${C.teja}"/><path d="M31 38q8-3 8-12 0-9-6-13 3 6 1 13-2 5-6 7z" fill="#e2a06c"/><ellipse cx="21" cy="34" rx="9.500" ry="9.500" fill="#b9793f"/><ellipse cx="18.500" cy="36" rx="5" ry="6.500" fill="${C.crema}"/><path d="M12 12l1.500-6 4.500 4zM19 11l4-5 1.500 7z" fill="#b9793f"/><circle cx="17.500" cy="18" r="8.500" fill="#b9793f"/><circle cx="14.500" cy="17" r="1.500" fill="#3b2a1c"/><circle cx="9.800" cy="19.500" r="1.200" fill="#3b2a1c"/><path d="M8 30q0 8 4.500 8.500Q17 38 17 30z" fill="${C.miel}"/><path d="M6.800 30.500q0-4.500 5.700-4.500t5.700 4.500z" fill="${C.madera}"/><path d="M12.500 26v-2.500" stroke="${C.madera}" stroke-width="1.800" stroke-linecap="round"/><path d="M5 43.500h36" stroke="${C.hoja}" stroke-width="2.500" stroke-linecap="round"/>`,
  gente: `<path d="M9 43V20a15 15 0 0 1 30 0v23" fill="none" stroke="#b98352" stroke-width="3.5" stroke-linecap="round"/><path d="M9 39q6-6 0-12t3-14 12-8 13 8 2 14 0 12" fill="none" stroke="${C.oscura}" stroke-width="1.6"/>${leaf(10, 32, 1)}${leaf(9, 24, 0.9, -1)}${leaf(39, 32, 1, -1)}${leaf(39, 23, 0.9)}${petals(14, 11, 5, 2, 2.2, C.rosa)}${petals(34, 11, 5, 2, 2.2, C.lav)}<path d="M24 37s-7-4-7-9a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 5-7 9-7 9z" fill="${C.rosa}"/>`,
  ocio: `<path d="M18 13q-3-4 0-8M26 13q-3-4 0-8" fill="none" stroke="${C.madera}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/><path d="M34 21h4a5 5 0 0 1 0 12h-5" fill="none" stroke="${C.lav}" stroke-width="3.5"/><path d="M9 17h26v13q0 9-9 9h-8q-9 0-9-9z" fill="${C.lav}"/>${petals(22, 27, 6, 2.3, 3.4, '#fffaf0')}<circle cx="22" cy="27" r="2.2" fill="${C.miel}"/><path d="M6 42h32" stroke="${C.madera}" stroke-width="3" stroke-linecap="round"/>`,
  compartido: `<path d="M6 14h36v25H6z" fill="${C.crema}"/><path d="M6 14l18 14 18-14" fill="none" stroke="#c9b78f" stroke-width="2" stroke-linejoin="round"/><path d="M6 39l13-14M42 39L29 25" stroke="#c9b78f" stroke-width="1.5"/><circle cx="24" cy="28" r="5.5" fill="${C.teja}"/><path d="M24 31.5s-3-1.8-3-4a1.7 1.7 0 0 1 3-1 1.7 1.7 0 0 1 3 1c0 2.2-3 4-3 4z" fill="${C.crema}"/>`,
  bandeja: `<path d="M12 22q0-14 12-14t12 14" fill="none" stroke="${C.madera}" stroke-width="3"/><g fill="${C.miel}"><ellipse cx="17" cy="21" rx="4" ry="3"/><ellipse cx="31" cy="21" rx="4" ry="3"/></g><ellipse cx="24" cy="19" rx="4.5" ry="3.5" fill="${C.teja}"/><path d="M7 22h34l-4 17q-1 3-4 3H15q-3 0-4-3z" fill="#c79560"/><path d="M9 29h30M10.5 36h27M17 23l2 18M24 23v18M31 23l-2 18" stroke="${C.madera}" stroke-opacity=".55" stroke-width="1.6"/>`,
  cuaderno: `<rect x="11" y="6" width="28" height="36" rx="3" fill="${C.oscura}"/><rect x="15" y="6" width="24" height="36" rx="3" fill="${C.hoja}"/><path d="M8 13h6M8 20h6M8 27h6M8 34h6" stroke="${C.madera}" stroke-width="2.5" stroke-linecap="round"/><rect x="20" y="13" width="14" height="13" rx="2" fill="${C.crema}"/>${leaf(24, 24, 1.1)}`,
  crono: `<ellipse cx="24" cy="37" rx="18" ry="5.5" fill="#b7a27a"/><ellipse cx="24" cy="34" rx="18" ry="6.5" fill="${C.crema}"/><path d="M24 34V13l11 19z" fill="${C.teja}"/><path d="M10 34h3M24 39v-1.5M36 34h2" stroke="${C.madera}" stroke-width="2" stroke-linecap="round"/><circle cx="11" cy="11" r="5" fill="${C.miel}"/>`,
  agenda: `<rect x="7" y="10" width="34" height="32" rx="5" fill="${C.crema}"/><path d="M7 20v-5q0-5 5-5h24q5 0 5 5v5z" fill="${C.rosa}"/><path d="M16 6v8M32 6v8" stroke="${C.madera}" stroke-width="3" stroke-linecap="round"/>${[[14, 26], [24, 26], [34, 26], [14, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#d9ccae"/>`).join('')}${petals(27, 34, 6, 2.4, 3.6, C.lav)}<circle cx="27" cy="34" r="2.2" fill="${C.miel}"/>`,
  avisos: `<path d="M24 6v5" stroke="${C.madera}" stroke-width="3" stroke-linecap="round"/><path d="M24 9q12 1 12 15 0 8 4 11H8q4-3 4-11Q12 10 24 9z" fill="${C.miel}"/><path d="M17 17q2-4 6-4" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/><path d="M8 35h32" stroke="#d99f36" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="39.5" r="3.5" fill="${C.madera}"/>${leaf(26, 10, 1.1)}${leaf(22, 10, 1.1, -1)}`,
  ejercicio: `<path d="M4 41q8-13 20-13t20 13z" fill="${C.hoja}"/><path d="M21 41q-2-5 3-7t0-6q5 2 3 6t2 7z" fill="${C.crema}"/><path d="M12 31V21" stroke="${C.madera}" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="17" r="7" fill="${C.oscura}"/><path d="M35 33V14" stroke="${C.madera}" stroke-width="3" stroke-linecap="round"/><path d="M28 14h12l4 4-4 4H28z" fill="${C.teja}"/>`,
  rescate: `<path d="M24 8v28q0 6-5 6-4 0-4-4" fill="none" stroke="${C.madera}" stroke-width="3" stroke-linecap="round"/><path d="M5 26Q7 9 24 9t19 17q-3-4-6.5-4T30 26q-3-4-6-4t-6 4q-3-4-6.5-4T5 26z" fill="${C.rosa}"/><path d="M18 26q0-11 6-17 6 6 6 17-3-4-6-4t-6 4z" fill="#f6c2b3"/><path d="M24 9V5" stroke="${C.madera}" stroke-width="2.6" stroke-linecap="round"/>${leaf(35, 42, 1.1)}${leaf(35, 42, 1.1, -1)}`,
  ajustes: `<path d="M7 20L24 8l17 12v3H7z" fill="${C.teja}"/><path d="M10 22h28v20H10z" fill="#c79560"/><path d="M10 28h28M10 35h28" stroke="${C.madera}" stroke-opacity=".4" stroke-width="1.5"/><path d="M19 42V28h10v14z" fill="${C.madera}"/><circle cx="26.5" cy="35" r="1.2" fill="${C.miel}"/><path d="M5 42V31M5 31q-2.5-3 0-7 2.5 4 0 7z" stroke="${C.oscura}" stroke-width="1.6" fill="${C.hoja}" stroke-linecap="round"/><path d="M43 42V30M40 26v4h6v-4" fill="none" stroke="#7f8f95" stroke-width="2" stroke-linecap="round"/>`,
  archivo: `<rect x="13" y="7" width="22" height="7" rx="2" fill="${C.madera}"/><path d="M12 14h24q3 3 3 7v16q0 5-5 5H14q-5 0-5-5V21q0-4 3-7z" fill="#d5e4dc"/><path d="M9 30h30v7q0 5-5 5H14q-5 0-5-5z" fill="${C.miel}"/><rect x="16" y="20" width="16" height="10" rx="2" fill="${C.crema}"/>${leaf(21, 28, 0.9)}`,
};
const art = (id) => (ART[id] ? `<svg viewBox="0 0 48 48" aria-hidden="true">${ART[id]}</svg>` : '');

// Iconos de línea de la barra: misma familia que el resto
const NAV_LINE = {
  hoy: '<path d="M7 10a5 5 0 0 1 10 0"/><path d="M3 10h18l-2 9a2 2 0 0 1-2 1.5H7A2 2 0 0 1 5 19z"/><path d="M9 14v3M12 14v3M15 14v3"/>',
  inicio: '<path d="M6 15h12l-1.5 6h-9z"/><path d="M12 15V8"/><path d="M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 12c0-3-2.5-5-6-5 0 3.5 2.5 5 6 5z"/>',
};
const navIcon = (id) => (NAV_LINE[id] ? `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_LINE[id]}</svg>` : m_icons.icon(id));

const titleIcon = (id) => (ART[id] ? `<span class="t-art">${art(id)}</span>` : id === 'perfil' ? '' : navIcon(id));

// ---------- Cenefas de cabecera ----------
const strip = (inner, label) => `<div class="g-strip g-${label}" aria-hidden="true"><svg viewBox="0 0 360 64" preserveAspectRatio="xMidYMax slice">${inner}</svg></div>`;
const pot = (x, w, h, c) => `<path d="M${x} ${58 - h}h${w}l-${w * 0.14} ${h}h-${w * 0.72}z" fill="${c}"/><path d="M${x - 2} ${55 - h}h${w + 4}v5h-${w + 4}z" fill="${c}"/><path d="M${x - 2} ${59 - h}h${w + 4}" stroke="#000" stroke-opacity=".14" stroke-width="1.5"/>`;
const jar = (x, c, top) => `<rect x="${x + 3}" y="26" width="16" height="5" rx="1.5" fill="${top}"/><path d="M${x + 2} 31h18q2 2 2 5v18q0 4-4 4H${x + 4}q-4 0-4-4V36q0-3 2-5z" fill="#dfe9e0"/><path d="M${x} 42h22v12q0 4-4 4H${x + 4}q-4 0-4-4z" fill="${c}"/><rect x="${x + 5}" y="39" width="12" height="9" rx="1.5" fill="${C.crema}"/>`;
function header(id) {
  if (id === 'cocina') {
    const herb = (x, n) => Array.from({ length: n }, (_, i) => { const d = (i - (n - 1) / 2) * 5; return `<path d="M${x} 40q${d / 2}-9 ${d}-19" fill="none" stroke="${C.oscura}" stroke-width="1.5"/>${leaf(x + d * 0.6, 31, 0.8)}${leaf(x + d * 0.8, 27, 0.8, -1)}${leaf(x + d, 23, 0.7)}`; }).join('');
    const hang = [22, 62, 298, 338].map((x, i) => `<path d="M${x} 4v5" stroke="${C.madera}" stroke-width="1.5"/><g transform="rotate(180 ${x} 9)">${FLOWERS[i % 2 ? 2 : 0](x, 9).replace(/#fffaf0/g, '#e9c7b9')}</g>`).join('');
    return strip(`<path d="M0 4h360" stroke="#b98352" stroke-width="3"/>${hang}${herb(106, 5)}${pot(94, 24, 18, C.teja)}${jar(134, C.miel, C.madera)}${jar(162, C.rosa, C.oscura)}${herb(207, 4)}${pot(196, 22, 16, '#8fa9a0')}<path d="M232 40h32v11q0 7-7 7h-18q-7 0-7-7z" fill="${C.lav}"/><path d="M264 43h4a4 4 0 0 1 0 9h-4" fill="none" stroke="${C.lav}" stroke-width="3"/><path d="M243 35q-3-4 0-8M252 35q-3-4 0-8" fill="none" stroke="${C.madera}" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/><path d="M0 58h360v6H0z" fill="#b98352"/><path d="M0 58h360" stroke="${C.madera}" stroke-width="1.5"/>`, 'repisa');
  }
  return '';
}
return { scene, capOf, art, titleIcon, navIcon, header, phase };
})();
