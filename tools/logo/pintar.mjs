// El logo de BrainHouse, de un solo sitio a todos: node tools/logo/pintar.mjs
//   partes.json: el dibujo original pasado a vectores, por partes (1024 x 1024; los rayos, [distancia al centro, y, distancia, y])
// Escribe src/js/03b_logo.js, el icono de la pestaña (src/plantilla.html), los dibujos de la app de Android y los SVG de esta carpeta. Nada de eso se edita a mano.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), P = JSON.parse(fs.readFileSync(path.join(here, 'partes.json'), 'utf8'));
const NOCHE = '#080d20', AMBAR = '#ffb201', BLANCO = '#ffffff', write = (f, t) => { fs.writeFileSync(path.join(root, f), t); console.log(f); };

// ---- El de siempre ----
const rayos = P.rayos.flatMap(([a, b, c, d]) => [-1, 1].map((s) => `M${+(512 + s * a).toFixed(1)},${b}L${+(512 + s * c).toFixed(1)},${d}`)).join('');
const full = [{ d: rayos, s: AMBAR, w: 5.2 }, { d: P.cerebro, f: AMBAR }, { d: P.blanco, f: BLANCO }, { d: P.ambar, f: AMBAR }], word = [{ d: P.brain, f: BLANCO }, { d: P.house, f: AMBAR }];

// ---- El pequeño (barra de arriba, pestaña del navegador y avisos): las mismas piezas con menos detalle, en 32 x 32 ----
const K = 0.098, brain = { d: P.cerebro, f: AMBAR, k: K, x: +(16 - 512 * K).toFixed(3), y: +(2.2 - 153 * K).toFixed(3) };
const mini = [
  { d: 'M6.3,6.2L1.8,4.7M6,9.4L1.2,9.4M6.3,12.6L1.8,14.1M25.7,6.2L30.2,4.7M26,9.4L30.8,9.4M25.7,12.6L30.2,14.1', s: AMBAR, w: 1.25 }, brain,
  { d: 'M10.9,20.3A5.1,4.1 0 0 1 21.1,20.3z', f: BLANCO }, { d: 'M9.3,21L22.7,21L22.7,22.5L9.3,22.5z', f: BLANCO },
  { d: 'M11.2,23.2L20.8,23.2L21,25L11,25z', f: BLANCO }, { d: 'M10.9,25.8L21.1,25.8L21.5,29.2L10.5,29.2z', f: AMBAR }, { d: 'M10.4,30L21.6,30L22,34L10,34z', f: BLANCO },
];

// ---- SVG ----
const svgPath = (p) => { const t = `<path d="${p.d}" ${p.s ? `fill="none" stroke="${p.s}" stroke-width="${p.w}" stroke-linecap="round"` : `fill="${p.f}"`}/>`; return p.k ? `<g transform="translate(${p.x} ${p.y}) scale(${p.k})">${t}</g>` : t; };
const svg = (box, parts, back = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${back}${parts.map(svgPath).join('')}</svg>\n`;
const ICONO = [252, 100, 520]; // lo que se ve del logo en el icono del móvil
write('tools/logo/BrainHouse.svg', svg('0 0 1024 1024', [...full, ...word], `<path fill="${NOCHE}" d="M0 0h1024v1024H0z"/>`));
write('tools/logo/BrainHouse-icono.svg', svg(`${ICONO[0]} ${ICONO[1]} ${ICONO[2]} ${ICONO[2]}`, full, `<path fill="${NOCHE}" d="M0 0h1024v1024H0z"/>`));
const fav = svg('0 0 32 32', mini, `<defs><clipPath id="c"><rect width="32" height="32" rx="7"/></clipPath></defs><g clip-path="url(#c)"><path fill="${NOCHE}" d="M0 0h32v32H0z"/>`).replace('</svg>', '</g></svg>').trim();
const tpl = fs.readFileSync(path.join(root, 'src/plantilla.html'), 'utf8'), re = /(<link rel="icon" href="data:image\/svg\+xml;base64,)[^"]+/; if (!re.test(tpl)) throw new Error('no encuentro el icono en la plantilla');
write('src/plantilla.html', tpl.replace(re, `$1${Buffer.from(fav).toString('base64')}`));

// ---- La app ----
write('src/js/03b_logo.js', `// ===== js/logo.js =====
// Lo escribe tools/logo/pintar.mjs: no se edita a mano.
const m_logo = (() => {
const mark = () => \`<svg class="bh-mark" viewBox="0 0 32 32" aria-hidden="true">${mini.map(svgPath).join('')}</svg>\`;
const word = () => \`<svg class="bh-word" viewBox="286 876 456 59" aria-hidden="true"><path class="b" d="${P.brain}"/><path class="h" d="${P.house}"/></svg>\`;
const full = () => \`<svg class="bh-full" viewBox="172 104 680 872" role="img" aria-label="BrainHouse">${[...full, ...word].map(svgPath).join('')}</svg>\`;
return { mark, word, full };
})();
`);

// ---- Android ----
const A = 'tools/android/res/drawable', argb = (c, mono) => (mono ? BLANCO : c);
const vPath = (p, mono) => { const t = `<path android:pathData="${p.d}" ${p.s ? `android:strokeColor="${argb(p.s, mono)}" android:strokeWidth="${p.w}" android:strokeLineCap="round"` : `android:fillColor="${argb(p.f, mono)}"`}/>`; return p.k ? `<group android:translateX="${p.x}" android:translateY="${p.y}" android:scaleX="${p.k}" android:scaleY="${p.k}">${t}</group>` : t; };
const vector = (dp, view, group, parts, mono) => `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${view}" android:viewportHeight="${view}">\n  <group ${group}>\n    ${parts.map((p) => vPath(p, mono)).join('\n    ')}\n  </group>\n</vector>\n`;
const at = (k, x, y) => `android:scaleX="${+k.toFixed(5)}" android:scaleY="${+k.toFixed(5)}" android:translateX="${+x.toFixed(3)}" android:translateY="${+y.toFixed(3)}"`;
const k = 72 / ICONO[2]; // de los 108, el móvil enseña 72
write(`${A}/icono_dibujo.xml`, vector(108, 108, at(k, 18 - ICONO[0] * k, 18 - ICONO[1] * k), full));
// De un solo color: aquí el cerebro y la cúpula se separan un poco, que si no se pegan
const solo = mini.map((p) => (p.k ? { ...p, y: +(p.y - 0.9).toFixed(3) } : p));
write(`${A}/icono_mono.xml`, vector(108, 108, at(1.9, 54 - 16 * 1.9, 54 - 16.5 * 1.9), solo.map((p, i) => (i === solo.length - 1 ? { ...p, d: 'M10.4,30L21.6,30L21.9,32L10.1,32z' } : p)), true));
write(`${A}/aviso.xml`, vector(24, 32, at(0.94, 1, 1), solo.map((p, i) => (i === solo.length - 1 ? { ...p, d: 'M10.4,30L21.6,30L21.8,31.6L10.2,31.6z' } : p)), true));
write(`${A}/icono_fondo.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><solid android:color="${NOCHE}"/></shape>\n`);
