// Pinta las acuarelas propias del Jardín (cielo, prado, rama en flor, escena, brotes y semillero) y las guarda en src/img/.
// Uso: node tools/servidor.mjs, abrir /tools/acuarela/index.html y ejecutar await pintarTodo().
let seed = 7;
const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + R() * (b - a), pick = (l) => l[Math.floor(R() * l.length)];
const gauss = () => (R() + R() + R() + R() - 2) / 1.0;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Contorno irregular, como el borde del agua
function wobble(p, amp, n = 2) {
  for (let k = 0; k < n; k++) { const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); q.push(a, [(a[0] + b[0]) / 2 + gauss() * amp * l, (a[1] + b[1]) / 2 + gauss() * amp * l]); }); p = q; }
  return p;
}
const trace = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const smooth = (g, p) => { g.beginPath(); const n = p.length; g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2); p.forEach((a, i) => { const b = p[(i + 1) % n]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }); g.closePath(); };
const ring = (x, y, rx, ry, n = 9, rot = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + rot, k = rr(0.85, 1.15); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });
// Mancha de acuarela: muchas capas casi transparentes con el borde cada vez distinto
function wash(g, x, y, rx, ry, color, { layers = 26, alpha = 0.03, amp = 0.28 } = {}) {
  const base = wobble(ring(x, y, rx, ry, 10), amp, 2); g.fillStyle = color;
  for (let i = 0; i < layers; i++) { g.globalAlpha = alpha; trace(g, wobble(base, amp * 0.8, 2)); g.fill(); }
  g.globalAlpha = 1;
}
// Mancha difusa, para fondos: degradado sin escalones
function bruma(g, x, y, rx, ry, color, a = 0.5) { g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx), h = hex(color).join(','); for (let i = 0; i <= 8; i++) { const t = i / 8; q.addColorStop(t, `rgba(${h},${(a * (1 - t * t * (3 - 2 * t))).toFixed(3)})`); } g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); }
// Ruido suave para el grano del papel
function noise(w, h, cell) {
  const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell) + 2, v = new Float32Array(nx * ny).map(() => R());
  return (x, y) => { const fx = x / w * nx, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), s = (t) => t * t * (3 - 2 * t), a = s(fx - ix), b = s(fy - iy), q = (i, j) => v[((i % nx) + nx) % nx + j * nx]; return (q(ix, iy) * (1 - a) + q(ix + 1, iy) * a) * (1 - b) + (q(ix, iy + 1) * (1 - a) + q(ix + 1, iy + 1) * a) * b; };
}
function grain(c, { paper = 0.05, pool = 0.12, alpha = false } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h), a = d.data, n1 = noise(w, h, 90), n2 = noise(w, h, 22), n3 = noise(w, h, 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!a[i + 3]) continue;
    const p = (n1(x, y) * 0.6 + n2(x, y) * 0.4 - 0.5) * 2, k = 1 + p * pool * 0.5 + (n3(x, y) - 0.5) * paper * 2;
    if (alpha) a[i + 3] = Math.max(0, Math.min(255, a[i + 3] * (1 - Math.max(0, p) * pool * 1.4 + (n3(x, y) - 0.5) * paper * 2))); else for (let j = 0; j < 3; j++) a[i + j] = 255 - (255 - a[i + j]) * k; }
  g.putImageData(d, 0, 0);
}
const guardar = async (c, name, q = 0.82) => { const b = await new Promise((r) => c.toBlob(r, 'image/webp', q)); return `${name} ${await (await fetch(`/guardar/${name}.webp`, { method: 'POST', body: b })).text()}`; };

// ---------- Cielo: luz de una mañana de abril ----------
function cielo() {
  seed = 21; const W = 720, H = 1280, c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, W, H);
  // Azul de mañana a la izquierda, sol entre las ramas a la derecha, rosa y lila al fondo
  [[60, 120, 520, 360, '#bfe0f6', 0.85], [330, 330, 420, 240, '#d3e6f8', 0.6], [690, 60, 520, 420, '#ffe9a6', 0.95], [560, 300, 420, 260, '#ffdcc0', 0.6], [40, 470, 420, 260, '#ffd6dc', 0.7], [660, 620, 420, 260, '#e3d8f7', 0.7], [140, 780, 460, 260, '#d9e8f8', 0.6], [560, 960, 460, 260, '#ffdfe0', 0.55], [120, 1130, 560, 280, '#d5ecc9', 0.75], [640, 1220, 480, 240, '#d9efd2', 0.75]].forEach((q) => bruma(g, ...q));
  // Nubes: bordes de agua, blancas por arriba
  const nube = (x, y, w) => { for (let i = 0; i < 9; i++) { const u = x + (i - 4) * w * 0.12 + rr(-8, 8), r = w * rr(0.13, 0.22) * (1 - Math.abs(i - 4) * 0.12); g.filter = 'blur(7px)'; wash(g, u, y - r * 0.4, r, r * 0.8, '#ffffff', { layers: 7, alpha: 0.13, amp: 0.2 }); } g.filter = 'blur(12px)'; wash(g, x, y + w * 0.05, w * 0.5, w * 0.055, '#c3cdea', { layers: 5, alpha: 0.07 }); g.filter = 'none'; };
  nube(170, 300, 330); nube(560, 560, 300); nube(120, 690, 250);
  // Rayos de sol
  g.filter = 'blur(14px)'; for (let i = 0; i < 6; i++) { const a = 1.75 + i * 0.17, w = rr(0.025, 0.06), l = rr(620, 960), q = g.createRadialGradient(700, 30, 40, 700, 30, l); q.addColorStop(0, 'rgba(255,246,205,.75)'); q.addColorStop(1, 'rgba(255,246,205,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(700, 30); g.lineTo(700 + Math.cos(a - w) * l, 30 + Math.sin(a - w) * l); g.lineTo(700 + Math.cos(a + w) * l, 30 + Math.sin(a + w) * l); g.fill(); } g.filter = 'none';
  grain(c, { paper: 0.3, pool: 0.8 });
  return c;
}

// ---------- Flores ----------
function petal(g, x, y, ang, len, wid, col, { tip = 0.2, notch = 0, deep = null } = {}) {
  const ca = Math.cos(ang), sa = Math.sin(ang), T = ([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca], j = () => rr(-0.05, 0.05) * len;
  const p = [[0, -wid * 0.12], [len * 0.35, -wid * 0.42 + j()], [len * 0.75, -wid * 0.52 + j()], [len * (1 + tip * 0.3), -wid * 0.26 + j()], [len * (1 + tip * 0.3 - notch), j() * 0.4], [len * (1 + tip * 0.3), wid * 0.26 + j()], [len * 0.75, wid * 0.52 + j()], [len * 0.35, wid * 0.42 + j()], [0, wid * 0.12]].map(T);
  g.globalAlpha = 0.92; g.fillStyle = '#fffaf4'; smooth(g, p); g.fill();
  const gr = g.createRadialGradient(x, y, len * 0.1, x, y, len * 1.1), dk = deep || mix(col, '#7a2f55', 0.28); gr.addColorStop(0, dk); gr.addColorStop(0.35, col); gr.addColorStop(0.8, mix(col, '#ffffff', 0.42)); gr.addColorStop(1, mix(col, dk, 0.2));
  g.fillStyle = gr; for (const a of [0.42, 0.34]) { g.globalAlpha = a; smooth(g, p.map(([u, v]) => [u + gauss() * len * 0.04, v + gauss() * len * 0.04])); g.fill(); }
  g.globalAlpha = 0.45; g.strokeStyle = dk; g.lineWidth = Math.max(0.6, len * 0.035); smooth(g, p); g.stroke();
  g.globalAlpha = 0.22; g.lineWidth = Math.max(0.5, len * 0.02); [-0.18, 0, 0.18].forEach((v) => { const a = T([len * 0.2, v * wid * 0.6]), b = T([len * 0.82, v * wid]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); });
  g.globalAlpha = 1;
}
function heart(g, x, y, r, col = '#f2b632') {
  g.fillStyle = col; g.globalAlpha = 0.95; smooth(g, ring(x, y, r, r * 0.85, 8)); g.fill(); g.globalAlpha = 0.6; g.fillStyle = mix(col, '#8a4a10', 0.45);
  for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), d = r * rr(0.3, 0.95); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, r * 0.13, 0, 7); g.fill(); } g.globalAlpha = 1;
}
function stalk(g, x, y, x2, y2, col, w = 2) { const mx = (x + x2) / 2 + rr(-10, 10), my = (y + y2) / 2; g.strokeStyle = col; g.lineCap = 'round'; for (const [k, a] of [[1, 0.55], [0.5, 0.5]]) { g.globalAlpha = a; g.lineWidth = w * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, x2, y2); g.stroke(); } g.globalAlpha = 1; return (t) => [(1 - t) ** 2 * x + 2 * (1 - t) * t * mx + t * t * x2, (1 - t) ** 2 * y + 2 * (1 - t) * t * my + t * t * y2]; }
function hoja(g, x, y, ang, len, wid, col) {
  const ca = Math.cos(ang), sa = Math.sin(ang), T = ([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca], p = [[0, 0], [len * 0.3, -wid * 0.5], [len * 0.7, -wid * 0.36], [len, 0], [len * 0.7, wid * 0.36], [len * 0.3, wid * 0.5]].map(T);
  const gr = g.createLinearGradient(...T([0, 0]), ...T([len, 0])); gr.addColorStop(0, mix(col, '#1f4a44', 0.25)); gr.addColorStop(1, mix(col, '#f5f0a8', 0.3)); g.fillStyle = gr;
  for (const a of [0.5, 0.35]) { g.globalAlpha = a; smooth(g, p.map(([u, v]) => [u + gauss() * 1.2, v + gauss() * 1.2])); g.fill(); }
  g.globalAlpha = 0.35; g.strokeStyle = mix(col, '#1f4a44', 0.5); g.lineWidth = 0.8; g.beginPath(); g.moveTo(...T([0, 0])); g.lineTo(...T([len * 0.9, 0])); g.stroke(); g.globalAlpha = 1;
}
const PINK = ['#f79db5', '#f58aa6', '#fbb9c4', '#f7a6a0'], LILA = ['#b9a0e6', '#a78fdc', '#cdb6ee'], AZUL = ['#8fb4ee', '#7fa2e6', '#a9caf4'], ORO = ['#fbd45e', '#f9c440', '#fde08a'], VERDE = ['#7fae6a', '#94bd72', '#6a9f74', '#a9c878'];
const FLOR = {
  cosmos(g, x, y, s) { const c = pick(PINK), t = rr(0, 6), n = 8; for (let i = 0; i < n; i++) petal(g, x, y, t + (i / n) * 6.283, s * rr(0.92, 1.05), s * 0.66, c, { notch: 0.1 }); heart(g, x, y, s * 0.22); },
  margarita(g, x, y, s) { const t = rr(0, 6), n = 13; for (let i = 0; i < n; i++) petal(g, x, y, t + (i / n) * 6.283, s * rr(0.9, 1.05), s * 0.34, '#fff4ea', { deep: '#d9c3b6' }); heart(g, x, y, s * 0.3); },
  ranunculo(g, x, y, s) { const c = pick(ORO), t = rr(0, 6); for (let i = 0; i < 5; i++) petal(g, x, y, t + (i / 5) * 6.283, s * 0.82, s * 0.95, c, { deep: '#e08a2a', tip: 0 }); heart(g, x, y, s * 0.2, '#e79a2c'); },
  nomeolvides(g, x, y, s) { for (let k = 0; k < 5; k++) { const a = rr(0, 6.28), d = k ? s * 0.75 : 0, u = x + Math.cos(a) * d, v = y + Math.sin(a) * d * 0.8, c = pick(AZUL), t = rr(0, 6); for (let i = 0; i < 5; i++) petal(g, u, v, t + (i / 5) * 6.283, s * 0.36, s * 0.38, c, { deep: '#5d7fd0', tip: 0 }); heart(g, u, v, s * 0.08, '#fbe08a'); } },
  escabiosa(g, x, y, s) { const c = pick(LILA); for (let r = 3; r > 0; r--) { const n = 6 + r * 3, t = rr(0, 6); for (let i = 0; i < n; i++) petal(g, x, y, t + (i / n) * 6.283, s * 0.33 * r, s * 0.3, c, { deep: '#8a6cc6', notch: 0.12 }); } },
  tulipan(g, x, y, s) { const c = pick(['#f7a08c', '#f58aa6', '#fbc06a']); [[-2.05, 0.95], [-1.09, 0.95], [-1.57, 1.1]].forEach(([a, k]) => petal(g, x, y + s * 0.45, a, s * k * 1.25, s * 0.85, c, { deep: '#d8606a', tip: 0.35 })); },
  espiga(g, x, y, s) { const c = pick(LILA); for (let i = 0; i < 8; i++) { const t = i / 7, w = s * (0.1 + 0.2 * Math.sin(Math.min(1, t * 1.15) * 2.2)), v = y - s * 1.1 + t * s * 2.1; for (let k = 0; k < 4; k++) petal(g, x + rr(-1, 1) * w, v + rr(-0.08, 0.08) * s, -1.57 + rr(-1.25, 1.25), s * rr(0.2, 0.32), s * rr(0.16, 0.24), R() < 0.3 ? mix(c, '#7f9be6', 0.5) : c, { deep: '#7d63bd' }); } },
  umbela(g, x, y, s) { g.strokeStyle = '#8fb07a'; for (let i = 0; i < 9; i++) { const a = -1.57 + (i - 4) * 0.27, u = x + Math.cos(a) * s * 1.1, v = y + s * 0.6 + Math.sin(a) * s; g.globalAlpha = 0.6; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y + s * 0.6); g.lineTo(u, v); g.stroke(); for (let k = 0; k < 4; k++) petal(g, u + rr(-3, 3), v + rr(-3, 3), rr(0, 6.28), s * 0.2, s * 0.22, '#fffaf0', { deep: '#cfc7ae' }); } },
};
// ---------- Prado: franja que se repite sin cortes; alta a los lados y baja en el centro ----------
const ladeada = (g, x, y, rot, sq, fn) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, sq); fn(g); g.restore(); };
// Hoja fina y ramificada, como la del cosmos
function pluma(g, x, y, ang, len, col) { g.strokeStyle = col; g.lineCap = 'round'; const ca = Math.cos(ang), sa = Math.sin(ang); g.globalAlpha = 0.55; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + ca * len * 0.5, y + sa * len * 0.5 - 4, x + ca * len, y + sa * len); g.stroke(); for (let i = 1; i < 6; i++) { const t = i / 6, u = x + ca * len * t, v = y + sa * len * t - 4 * t * (1 - t) * 3; for (const k of [-0.7, 0.7]) { const l = len * 0.34 * (1 - t * 0.5); g.lineWidth = 1; g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.cos(ang + k) * l, v + Math.sin(ang + k) * l); g.stroke(); } } g.globalAlpha = 1; }
function mariposa(g, x, y, s, col, rot) { ladeada(g, x, y, rot, 1, () => { [[-2.5, 1], [-0.64, 1], [2.45, 0.72], [0.7, 0.72]].forEach(([a, k]) => petal(g, 0, 0, a, s * k, s * 0.8 * k, col, { deep: mix(col, '#4a4a8a', 0.45), tip: 0 })); g.strokeStyle = '#5b4a52'; g.lineCap = 'round'; g.lineWidth = s * 0.13; g.beginPath(); g.moveTo(0, -s * 0.32); g.lineTo(0, s * 0.4); g.stroke(); g.lineWidth = 0.8; [-1, 1].forEach((d) => { g.beginPath(); g.moveTo(0, -s * 0.32); g.quadraticCurveTo(d * s * 0.1, -s * 0.6, d * s * 0.26, -s * 0.72); g.stroke(); }); }); }
function abeja(g, x, y, s, rot) { ladeada(g, x, y, rot, 1, () => { g.fillStyle = '#ffffff'; g.strokeStyle = '#b9a98a'; g.lineWidth = 0.7; [-0.5, 0.35].forEach((a) => { g.save(); g.translate(0, -s * 0.5); g.rotate(a); g.globalAlpha = 0.8; g.beginPath(); g.ellipse(0, -s * 0.55, s * 0.32, s * 0.6, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }); g.globalAlpha = 0.95; g.fillStyle = '#f3b63a'; g.beginPath(); g.ellipse(0, 0, s, s * 0.62, 0, 0, 7); g.fill(); g.strokeStyle = '#4a3a30'; g.lineWidth = s * 0.24; [-0.3, 0.15, 0.55].forEach((u) => { const h = Math.sqrt(1 - u * u) * s * 0.56; g.beginPath(); g.moveTo(u * s, -h); g.lineTo(u * s, h); g.stroke(); }); g.fillStyle = '#4a3a30'; g.beginPath(); g.arc(-s * 0.95, -s * 0.05, s * 0.36, 0, 7); g.fill(); g.globalAlpha = 1; }); }
function capullo(g, x, y, s, ang, c) { petal(g, x, y, ang - 0.25, s, s * 0.62, c, { tip: 0.3 }); petal(g, x, y, ang + 0.25, s * 0.95, s * 0.6, mix(c, '#ffffff', 0.25), { tip: 0.3 }); hoja(g, x, y, ang - 0.6, s * 0.55, s * 0.3, '#7fae6a'); hoja(g, x, y, ang + 0.6, s * 0.55, s * 0.3, '#7fae6a'); }
function prado() {
  seed = 91; const W = 1080, H = 900, c = canvas(W, H), G = c.getContext('2d');
  const each = (x, m, fn) => { const s0 = seed; for (const d of [0, -W, W]) { if (x + d < -m || x + d > W + m) continue; seed = s0; G.save(); G.translate(d, 0); fn(G); G.restore(); } seed = (s0 * 31 + 7919) >>> 0; };
  const lado = (x) => 0.5 + 0.5 * Math.cos((x / W) * Math.PI * 2); // 1 en los bordes, 0 en el centro
  // Aguadas del fondo: verdes, melocotón y lila, sin borde duro arriba
  // Colinas lejanas y arboledas azuladas, deshaciéndose hacia abajo
  const colina = (base, amp, f, ph, col, al) => { const y = (x) => H - base - amp * Math.cos((x / W) * Math.PI * 2 * f + ph) - amp * 0.4 * Math.cos((x / W) * Math.PI * 4 * f + ph * 2), q = G.createLinearGradient(0, H - base - amp, 0, H - base + 190), h = hex(col).join(','); q.addColorStop(0, `rgba(${h},${al})`); q.addColorStop(1, `rgba(${h},0)`); G.fillStyle = q; G.beginPath(); G.moveTo(0, H); for (let x = 0; x <= W; x += 6) G.lineTo(x, y(x)); G.lineTo(W, H); G.fill(); return y; };
  G.filter = 'blur(3px)'; const y1 = colina(400, 26, 1, 2.2, '#a9c4e2', 0.6);
  G.filter = 'blur(4px)'; for (let i = 0; i < 26; i++) { const x = (i < 14 ? rr(-90, 210) : rr(610, 830)), r = rr(16, 34); each(x, 60, (g) => { g.fillStyle = pick(['#8fb8b4', '#9cc3a8', '#86a9c4']); g.globalAlpha = 0.34; smooth(g, ring(x, y1((x + W) % W) + 6 - r * 0.5, r, r * 1.05, 8)); g.fill(); g.globalAlpha = 1; }); }
  G.filter = 'blur(3px)'; colina(330, 30, 1, 5.1, '#b4d6ae', 0.75); G.filter = 'none';
  // Brumas de color: verdes, melocotón y lila
  for (let i = 0; i < 44; i++) { const x = rr(0, W), y = H - rr(-20, 230 + 120 * lado(x)), a = rr(120, 230), k = y > H - 170 ? pick(['#a3cc84', '#8cc096', '#c0db8c', '#9ccbb4']) : pick(['#cfe3a8', '#f9e2a0', '#f8c6d2', '#d3c8f0', '#bcdcf0', '#bfe0c0']); each(x, 260, (g) => bruma(g, x, y, a, a * 0.6, k, 0.36)); }
  G.filter = 'blur(5px)'; for (let i = 0; i < 110; i++) { const x = rr(0, W), y = H - rr(60, 270 + 330 * lado(x)), r = rr(7, 21), k = pick([...PINK, ...ORO, ...LILA, '#ffffff', '#ffffff', ...AZUL]); each(x, 40, (g) => { g.fillStyle = k; g.globalAlpha = rr(0.25, 0.5); smooth(g, ring(x, y, r, r * rr(0.6, 0.95), 7)); g.fill(); g.globalAlpha = 1; }); }
  const hierba = (cnt, h0, h1, a0, a1, tones) => { for (let i = 0; i < cnt; i++) { const x = rr(0, W), h = rr(h0, h1) * (0.75 + 0.6 * lado(x)), k = pick(tones), b = rr(-0.42, 0.42) * h, w = rr(2.5, 7); each(x, 160, (g) => { const gr = g.createLinearGradient(0, H, 0, H - h); gr.addColorStop(0, mix(k, '#2f6a5a', 0.35)); gr.addColorStop(1, mix(k, '#fbf3b4', 0.4)); g.fillStyle = gr; g.globalAlpha = rr(a0, a1); g.beginPath(); g.moveTo(x - w, H + 4); g.quadraticCurveTo(x - w * 0.5, H - h * 0.62, x + b, H - h); g.quadraticCurveTo(x + w + b * 0.12, H - h * 0.55, x + w, H + 4); g.fill(); g.globalAlpha = 1; }); } };
  const mata = (x, h, s, kind, fino = 1) => each(x, 200, (g) => {
    const k = pick(VERDE), stem = mix(k, '#3d6b52', 0.3), top = H - h, bend = rr(-0.2, 0.2) * h, hx = x + bend, w = rr(2, 3.2) * fino;
    const cx = x + rr(-0.06, 0.06) * h, cy = H - h * 0.55, at = (t) => [(1 - t) ** 2 * x + 2 * (1 - t) * t * cx + t * t * hx, (1 - t) ** 2 * (H + 6) + 2 * (1 - t) * t * cy + t * t * (top + s * 0.3)];
    g.strokeStyle = stem; g.lineCap = 'round'; for (const [q, a] of [[1, 0.5], [0.45, 0.6]]) { g.globalAlpha = a; g.lineWidth = w * q; g.beginPath(); g.moveTo(...at(0)); for (let t = 0.05; t <= 1.001; t += 0.05) g.lineTo(...at(t)); g.stroke(); } g.globalAlpha = 1;
    const fine = ['cosmos', 'escabiosa', 'umbela', 'nomeolvides'].includes(kind);
    for (let i = 0, m = 3 + Math.floor(R() * 3); i < m; i++) { const p = at(rr(0.18, 0.8)), d = R() < 0.5; const a = d ? rr(-1.2, -0.4) : rr(-2.75, -1.95); if (fine) pluma(g, p[0], p[1], a, rr(26, 52), k); else hoja(g, p[0], p[1], a, rr(28, 66), rr(8, 15), k); }
    // Tallos secundarios con flores pequeñas y capullos
    for (let i = 0, m = Math.floor(rr(1, 3.99)); i < m; i++) { const t = rr(0.5, 0.86), p = at(t), d = R() < 0.5 ? -1 : 1, l = rr(0.16, 0.3) * h, e = [p[0] + d * l * rr(0.4, 0.75), p[1] - l]; g.strokeStyle = stem; g.globalAlpha = 0.6; g.lineWidth = w * 0.6; g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(p[0] + d * l * 0.5, p[1] - l * 0.3, ...e); g.stroke(); g.globalAlpha = 1; if (kind === 'espiga' || R() < 0.45) capullo(g, e[0], e[1], s * 0.6, -1.57 + d * 0.35, pick(kind === 'ranunculo' ? ORO : PINK)); else ladeada(g, e[0], e[1], d * rr(0.1, 0.5), rr(0.55, 0.9), (q) => FLOR[kind](q, 0, 0, s * rr(0.5, 0.72))); }
    const recta = kind === 'espiga' || kind === 'tulipan' || kind === 'umbela';
    ladeada(g, hx, top, recta ? Math.atan2(bend, h) * 1.4 : rr(-0.5, 0.5), recta ? 1 : rr(0.5, 0.98), (q) => FLOR[kind](q, 0, 0, s));
  });
  const kinds = Object.keys(FLOR); let n = 0;
  const fila = (cnt, h0, h1, s0, s1) => { const l = Array.from({ length: cnt }, (_, i) => (i + rr(0.05, 0.95)) * (W / cnt)).sort(() => R() - 0.5); for (const x of l) mata(x, rr(h0, h1) * (0.62 + 0.62 * lado(x)), rr(s0, s1), kinds[(n += 1 + Math.floor(R() * 3)) % kinds.length]); };
  G.filter = 'blur(3.5px)'; G.globalAlpha = 1; hierba(70, 150, 380, 0.2, 0.35, VERDE); fila(12, 380, 600, 20, 30);
  G.filter = 'none'; hierba(120, 120, 330, 0.25, 0.45, VERDE); fila(11, 430, 640, 22, 32); hierba(90, 90, 260, 0.35, 0.6, VERDE); fila(13, 250, 430, 26, 38); hierba(80, 60, 190, 0.4, 0.7, VERDE); fila(12, 110, 270, 30, 46); hierba(60, 30, 110, 0.5, 0.8, VERDE);
  mariposa(G, 505, 392, 21, '#a9caf4', -0.35); mariposa(G, 655, 300, 15, '#fbb9c4', 0.5); abeja(G, 392, 330, 11, -0.2);
  grain(c, { paper: 0.06, pool: 0.2, alpha: true });
  return c;
}
// ---------- Rama de cerezo en flor ----------
function rama() {
  seed = 58; const c = canvas(640, 460), g = c.getContext('2d'), wood = '#8d6a5c';
  const branch = (pts, w) => { for (let k = 0; k < 3; k++) { g.strokeStyle = mix(wood, k ? '#5e4356' : '#c79f86', 0.35); g.globalAlpha = 0.5; g.lineCap = 'round'; for (let i = 0; i < pts.length - 1; i++) { g.lineWidth = w * (1 - i / pts.length) * (1 - k * 0.25) + 1; g.beginPath(); g.moveTo(...pts[i]); g.lineTo(pts[i + 1][0] + rr(-1, 1), pts[i + 1][1] + rr(-1, 1)); g.stroke(); } } g.globalAlpha = 1; };
  const curve = (a, b, m, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * m[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * m[1] + t * t * b[1]]; });
  const main = curve([670, 20], [90, 200], [330, 20], 18), s1 = curve(main[5], [330, 300], [470, 190]), s2 = curve(main[8], [190, 60], [300, 60]), s3 = curve(main[2], [520, 330], [590, 170]);
  branch(main, 13); branch(s1, 7); branch(s2, 5); branch(s3, 7);
  const all = [...main.slice(1), ...s1.slice(3), ...s2.slice(3), ...s3.slice(3)];
  all.forEach((p, i) => { if (i % 3 === 0) hoja(g, p[0], p[1], rr(0.2, 2.6), rr(22, 40), rr(9, 14), pick(['#b9cf7c', '#a5c680', '#d3cf86'])); });
  const bloom = (x, y, s) => { const k = pick(['#fbc3cf', '#f9afc0', '#fdd8dd', '#fbc3cf']), t = rr(0, 6); for (let i = 0; i < 5; i++) petal(g, x, y, t + (i / 5) * 6.283, s * rr(0.92, 1.05), s * 0.92, k, { notch: 0.14, deep: '#e0708f', tip: 0.05 }); g.strokeStyle = '#d8607f'; for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), d = s * rr(0.28, 0.5); g.globalAlpha = 0.6; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.stroke(); g.globalAlpha = 0.95; g.fillStyle = '#f0b23e'; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.7, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const bud = (x, y, s, a) => { petal(g, x, y, a, s, s * 0.7, '#f58aa6', { deep: '#c94f72', tip: 0.3 }); petal(g, x, y, a + 0.3, s * 0.85, s * 0.5, '#fbb9c4', { deep: '#c94f72', tip: 0.3 }); heart(g, x, y, s * 0.2, '#a8574f'); };
  all.forEach((p, i) => { if (i % 2 === 0) ladeada(g, p[0] + rr(-20, 20), p[1] + rr(-14, 26), rr(-0.8, 0.8), rr(0.6, 1), () => bloom(0, 0, rr(22, 36))); });
  [main, s1, s2, s3].forEach((b) => { const e = b.at(-1); bud(e[0], e[1], 19, rr(1.2, 2.4)); bud(e[0] + 16, e[1] - 10, 15, rr(1.0, 2.2)); });
  grain(c, { paper: 0.06, pool: 0.14, alpha: true });
  return c;
}
// ---------- Escena de Hoy: casita, sendero y cerezo; el cielo va aparte, según la hora ----------
function escena() {
  seed = 77; const W = 1080, H = 504, c = canvas(W, H), g = c.getContext('2d');
  const loma = (f, col, col2, a) => { const q = g.createLinearGradient(0, H * 0.4, 0, H); q.addColorStop(0, col); q.addColorStop(1, col2); g.fillStyle = q; for (let k = 0; k < 3; k++) { g.globalAlpha = a; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, f(x) + rr(-2.5, 2.5)); g.lineTo(W, H); g.fill(); } g.globalAlpha = 1; };
  const copa = (x, y, r, cols, n = 26) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), d = r * Math.sqrt(R()) * 0.85, u = x + Math.cos(a) * d, v = y + Math.sin(a) * d * 0.8, q = r * rr(0.2, 0.42); g.fillStyle = v < y ? cols[0] : pick(cols); g.globalAlpha = rr(0.35, 0.6); smooth(g, ring(u, v, q, q * 0.9, 8)); g.fill(); } g.globalAlpha = 1; };
  g.filter = 'blur(3px)'; loma((x) => 236 - 34 * Math.sin(x / 175 + 0.6) - 12 * Math.sin(x / 70), '#a9c6de', '#cfe0dc', 0.42);
  g.filter = 'blur(1.6px)'; for (let i = 0; i < 17; i++) copa(rr(300, 800), rr(246, 268), rr(20, 36), ['#a8cbb2', '#8fbdb0', '#b9d6a4'], 9);
  g.filter = 'blur(1px)'; loma((x) => 282 - 20 * Math.sin(x / 230 + 2.2), '#c5dd9d', '#a5ca84', 0.5); g.filter = 'none';
  loma((x) => 330 - 16 * Math.sin(x / 260 + 0.4), '#e6eeb0', '#a3cb80', 0.55);
  g.filter = 'blur(12px)'; for (let i = 0; i < 9; i++) bruma(g, rr(420, 1080), rr(340, 470), rr(90, 170), rr(16, 34), pick(['#f6f3b8', '#eaf2b4', '#8fc08a']), 0.5); g.filter = 'none';
  // Sendero que baja desde la puerta
  g.filter = 'blur(1.5px)'; for (let k = 0; k < 3; k++) { g.fillStyle = pick(['#f6e6c4', '#f0dab2']); g.globalAlpha = 0.6; g.beginPath(); g.moveTo(214, 346); g.bezierCurveTo(260, 372, 420, 366, 440, 398); g.bezierCurveTo(456, 432, 380, 452, 400, 508); g.lineTo(560, 508); g.bezierCurveTo(520, 456, 560, 424, 520, 392); g.bezierCurveTo(470, 352, 300, 362, 240, 344); g.fill(); } g.filter = 'none'; g.globalAlpha = 1;
  // Casita
  const capa = (p, col, a = 0.55, n = 3) => { g.fillStyle = col; for (let k = 0; k < n; k++) { g.globalAlpha = a; trace(g, p.map(([x, y]) => [x + rr(-1.6, 1.6), y + rr(-1.6, 1.6)])); g.fill(); } g.globalAlpha = 1; };
  const linea = (p, col, w, a = 0.6) => { g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = a; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.globalAlpha = 1; };
  copa(100, 300, 66, ['#a3cc84', '#7fb07c', '#b9d68a'], 34); copa(330, 316, 44, ['#a3cc84', '#86b886', '#c4dc92'], 24);
  capa([[268, 172], [294, 172], [294, 226], [268, 226]], '#c98a78', 0.6); linea([[266, 172], [297, 172]], '#8f5a50', 5, 0.7);
  capa([[134, 246], [306, 246], [306, 350], [134, 350]], '#fdf3df', 0.95); capa([[262, 246], [306, 246], [306, 350], [262, 350]], '#ecd3c0', 0.35, 2); linea([[134, 250], [134, 349], [306, 349], [306, 250]], '#b08f78', 1.6, 0.5);
  capa([[112, 256], [152, 184], [288, 184], [330, 256]], '#e29a86', 0.6); capa([[112, 256], [128, 228], [314, 228], [330, 256]], '#c4706a', 0.28, 2);
  for (let r = 0; r < 4; r++) for (let x = 0; x < 13; x++) { const y = 196 + r * 16, l = 148 - r * 9, w = (292 + r * 10 - l) / 13; g.strokeStyle = '#a9595a'; g.globalAlpha = 0.32; g.lineWidth = 1.6; g.beginPath(); g.arc(l + (x + 0.5) * w, y, w * 0.46, 0.25, 2.9); g.stroke(); } linea([[112, 256], [152, 184], [288, 184], [330, 256], [112, 256]], '#93504f', 1.8, 0.55);
  capa([[204, 350], [204, 304], [212, 290], [222, 286], [232, 290], [240, 304], [240, 350]], '#7fa89c', 0.8); linea([[204, 350], [204, 304], [212, 290], [222, 286], [232, 290], [240, 304], [240, 350]], '#4f7a70', 1.8, 0.6); g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(233, 322, 2.6, 0, 7); g.fill();
  for (const x of [154, 256]) { capa([[x, 278], [x + 32, 278], [x + 32, 310], [x, 310]], '#c5e2ee', 0.8); linea([[x, 278], [x + 32, 278], [x + 32, 310], [x, 310], [x, 278]], '#a9826c', 3, 0.7); linea([[x + 16, 278], [x + 16, 310]], '#a9826c', 1.8); linea([[x, 294], [x + 32, 294]], '#a9826c', 1.8); capa([[x - 4, 312], [x + 36, 312], [x + 32, 324], [x, 324]], '#b98a6a', 0.7); for (let i = 0; i < 6; i++) FLOR.cosmos(g, x + i * 6.4, 309 + rr(-3, 3), rr(5, 7)); }
  // Rosal trepador junto a la puerta
  for (let i = 0; i < 26; i++) hoja(g, rr(118, 146), rr(236, 348), rr(0, 6.28), rr(11, 19), rr(6, 9), pick(VERDE)); for (let i = 0; i < 10; i++) FLOR.cosmos(g, rr(116, 146), rr(236, 340), rr(6, 9));
  // Cerezo
  const tronco = [[884, 372], [890, 300], [880, 236], [902, 170]], rm = (p, w) => { for (const [k, col] of [[1, '#a5836f'], [0.6, '#7d5f5c']]) { g.strokeStyle = col; g.globalAlpha = 0.65; g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[2], ...p[3]); g.stroke(); } g.globalAlpha = 1; };
  rm(tronco, 24); capa([[872, 330], [902, 330], [908, 366], [926, 384], [856, 384], [868, 366]], '#94756a', 0.5); rm([[886, 262], [850, 220], [820, 200], [800, 172]], 13); rm([[888, 244], [930, 214], [960, 200], [984, 168]], 13);
  [[812, 158, 62], [896, 116, 84], [984, 154, 64], [900, 178, 66]].forEach(([x, y, r]) => copa(x, y, r, ['#fcd5dc', '#f8b7c5', '#f5a3b5', '#ffe9ea'], 40));
  for (let i = 0; i < 70; i++) { const a = rr(0, 6.28), d = Math.sqrt(R()); FLOR.cosmos(g, 898 + Math.cos(a) * d * 122, 146 + Math.sin(a) * d * 62, rr(6, 10)); }
  for (let i = 0; i < 26; i++) { g.fillStyle = pick(['#f9b9c6', '#fcd5dc']); g.globalAlpha = 0.8; smooth(g, ring(rr(740, 1050), 366 + rr(-8, 34), 5, 3, 6)); g.fill(); } g.globalAlpha = 1;
  // Hierba y florecillas de delante
  for (let i = 0; i < 420; i++) { const x = rr(0, W), y = rr(360, H + 6), h = rr(12, 34) * (0.5 + (y - 330) / 170); if (x > 380 + (y - 390) * 0.1 && x < 545 && R() < 0.85) continue; g.fillStyle = pick(VERDE); g.globalAlpha = rr(0.25, 0.55); g.beginPath(); g.moveTo(x - 2, y); g.quadraticCurveTo(x, y - h * 0.6, x + rr(-9, 9), y - h); g.lineTo(x + 2, y); g.fill(); } g.globalAlpha = 1;
  for (let i = 0; i < 34; i++) { const x = rr(0, W); if (x > 380 && x < 550) continue; FLOR[pick(['cosmos', 'margarita', 'ranunculo'])](g, x, rr(352, 402), rr(4, 7)); }
  grain(c, { paper: 0.07, pool: 0.22, alpha: true });
  return c;
}
// ---------- Flores que crecen en la escena: 7 flores, un brote y una semilla recién salida ----------
function brotes() {
  const CW = 120, CH = 190, K = ['cosmos', 'margarita', 'espiga', 'ranunculo', 'escabiosa', 'tulipan', 'nomeolvides'], c = canvas(CW * 9, CH), g = c.getContext('2d');
  const base = (x) => { g.fillStyle = '#6f9c5c'; for (let i = 0; i < 7; i++) { g.globalAlpha = 0.6; const u = x + rr(-18, 18); g.beginPath(); g.moveTo(u - 2.5, CH); g.quadraticCurveTo(u, CH - 12, u + rr(-8, 8), CH - rr(12, 26)); g.lineTo(u + 2.5, CH); g.fill(); } g.globalAlpha = 1; };
  K.forEach((k, i) => { seed = 300 + i * 17; const x = CW * (i + 0.5), top = k === 'espiga' ? 66 : 46, at = stalk(g, x, CH + 2, x + rr(-4, 4), top + 8, '#5f8f57', 5); [[0.3, 1], [0.42, -1], [0.62, 1]].forEach(([t, d]) => { const p = at(t); hoja(g, p[0], p[1], d > 0 ? -0.75 : -2.4, rr(30, 42), rr(13, 17), pick(VERDE)); }); g.save(); g.translate(x, top); g.scale(1, k === 'espiga' || k === 'tulipan' ? 1 : 0.9); FLOR[k](g, 0, 0, { espiga: 42, nomeolvides: 34, tulipan: 36, ranunculo: 34 }[k] || 38); g.restore(); base(x); });
  seed = 500; let x = CW * 7.5, at = stalk(g, x, CH + 2, x, 104, '#5f8f57', 5); [[0.35, 1], [0.5, -1], [0.72, 1]].forEach(([t, d]) => { const p = at(t); hoja(g, p[0], p[1], d > 0 ? -0.7 : -2.45, 34, 15, pick(VERDE)); }); capullo(g, x, 108, 30, -1.57, '#f58aa6'); base(x);
  x = CW * 8.5; stalk(g, x, CH + 2, x, 146, '#6f9c5c', 5); hoja(g, x, 148, -0.55, 34, 17, '#94bd72'); hoja(g, x, 148, -2.6, 34, 17, '#a9c878'); base(x);
  grain(c, { paper: 0.05, pool: 0.12, alpha: true });
  return c;
}
// ---------- Semillero de la Cesta de semillas: seis plantas (columnas) y cuatro momentos (filas: semilla, brote, plantita y capullo), cada una en su maceta ----------
function semillero() {
  const W = 132, H = 176, c = canvas(W * 6, H * 4), g = c.getContext('2d'), TOP = 118;
  const POT = ['#cf7a4e', '#8fb3a8', '#d9a24e', '#b58ac0', '#c9665a', '#7f9fc4'];
  const maceta = (col, k) => {
    const x = W / 2, w = 34 + k * 2, dk = mix(col, '#4a2a2a', 0.32);
    g.fillStyle = 'rgba(70,45,30,.16)'; g.beginPath(); g.ellipse(x + 4, H - 6, 34, 5, 0, 0, 7); g.fill();
    const body = [[x - w, TOP + 10], [x + w, TOP + 10], [x + w * 0.72, H - 7], [x - w * 0.72, H - 7]], rim = [[x - w - 5, TOP], [x + w + 5, TOP], [x + w + 4, TOP + 13], [x - w - 4, TOP + 13]];
    for (const [p, tone] of [[body, col], [rim, mix(col, '#ffffff', 0.14)]]) {
      g.globalAlpha = 1; g.fillStyle = '#fff8ec'; trace(g, p); g.fill();
      const q = g.createLinearGradient(x - w, 0, x + w, 0); q.addColorStop(0, mix(tone, '#ffffff', 0.34)); q.addColorStop(0.55, tone); q.addColorStop(1, dk); g.fillStyle = q;
      for (const a of [0.55, 0.4, 0.25]) { g.globalAlpha = a; trace(g, p.map(([u, v]) => [u + gauss() * 1.1, v + gauss() * 1.1])); g.fill(); }
      g.globalAlpha = 0.45; g.strokeStyle = dk; g.lineWidth = 1.1; trace(g, p); g.stroke();
    }
    g.save(); trace(g, body); g.clip(); wash(g, x - w * 0.45, TOP + 30, 12, 22, '#ffffff', { layers: 10, alpha: 0.05 }); wash(g, x + w * 0.5, H - 16, 18, 14, dk, { layers: 10, alpha: 0.04 }); g.restore();
    g.globalAlpha = 1; g.fillStyle = '#6b4a36'; g.beginPath(); g.ellipse(x, TOP + 1, w + 1, 5.5, 0, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) { g.globalAlpha = 0.5; g.fillStyle = pick(['#8a6248', '#533625', '#a37a5a']); g.beginPath(); g.arc(x + rr(-w, w) * 0.92, TOP + rr(-3, 4), rr(0.8, 2), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  };
  const X = W / 2, par = (y, len, wid, col, a = 0.62) => { hoja(g, X, y, -a, len, wid, col); hoja(g, X, y, Math.PI + a, len, wid, col); };
  // La semilla, aún encima de la tierra: cada una distinta
  const pepita = (x, y, rx, ry, rot, col, raya) => ladeada(g, x, y, rot, 1, () => { g.fillStyle = 'rgba(50,30,20,.25)'; g.beginPath(); g.ellipse(1.5, 2.5, rx, ry, 0, 0, 7); g.fill(); const q = g.createRadialGradient(-rx * 0.3, -ry * 0.4, 1, 0, 0, rx); q.addColorStop(0, mix(col, '#ffffff', 0.5)); q.addColorStop(1, col); g.fillStyle = q; smooth(g, [[-rx, 0], [-rx * 0.5, -ry], [rx * 0.5, -ry * 0.95], [rx, 0], [rx * 0.5, ry], [-rx * 0.5, ry]]); g.fill(); g.strokeStyle = mix(col, '#2a1a12', 0.5); g.lineWidth = 0.9; g.globalAlpha = 0.6; g.stroke(); if (raya) { g.strokeStyle = raya; g.lineWidth = 1.6; [-0.35, 0, 0.35].forEach((k) => { g.beginPath(); g.moveTo(-rx * 0.75, ry * k); g.quadraticCurveTo(0, ry * k * 1.6, rx * 0.75, ry * k); g.stroke(); }); } g.globalAlpha = 1; });
  const SEM = [
    () => { pepita(X - 9, TOP - 8, 13, 7, -0.5, '#4a4038', '#f4ead6'); pepita(X + 13, TOP - 5, 11, 6, 0.4, '#4a4038', '#f4ead6'); },
    () => { pepita(X - 10, TOP - 7, 12, 8, 0.3, '#b0503f'); pepita(X + 12, TOP - 7, 12, 8, -0.4, '#c96a58'); },
    () => { for (const [a, b, r] of [[-20, -4, 0.2], [-9, -8, 0.9], [2, -4, -0.3], [12, -8, 0.4], [21, -4, -0.8]]) pepita(X + a, TOP + b, 6, 3.4, r, '#7a6a86'); },
    () => { for (const [a, b] of [[-20, -3], [-12, -8], [-3, -4], [5, -9], [13, -4], [21, -7]]) pepita(X + a, TOP + b, 4.6, 3.6, rr(-1, 1), '#e2b65c'); },
    () => { pepita(X, TOP - 13, 14, 17, 0, '#b98a5a'); g.strokeStyle = '#8a5f3c'; g.globalAlpha = 0.5; [-6, 0, 6].forEach((d) => { g.beginPath(); g.moveTo(X + d * 0.3, TOP - 29); g.quadraticCurveTo(X + d * 1.6, TOP - 14, X + d, TOP + 1); g.stroke(); }); g.globalAlpha = 1; hoja(g, X, TOP - 27, -1.57, 10, 6, '#94bd72'); },
    () => { for (const [a, b] of [[-15, -5], [-5, -9], [6, -5], [16, -8]]) pepita(X + a, TOP + b, 5, 4, rr(-1, 1), '#3f3a3a'); },
  ];
  const cact = (y, rx, ry) => { const q = g.createLinearGradient(X - rx, 0, X + rx, 0); q.addColorStop(0, '#a9cf9a'); q.addColorStop(0.5, '#7bb08a'); q.addColorStop(1, '#4f8a72'); g.fillStyle = q; for (const a of [0.8, 0.4]) { g.globalAlpha = a; smooth(g, ring(X, y, rx, ry, 12)); g.fill(); } g.globalAlpha = 0.4; g.strokeStyle = '#3f7560'; g.lineWidth = 1; [-0.62, -0.22, 0.22, 0.62].forEach((k) => { g.beginPath(); g.moveTo(X + k * rx * 0.4, y - ry * 0.95); g.quadraticCurveTo(X + k * rx * 1.5, y, X + k * rx * 0.5, y + ry * 0.95); g.stroke(); }); g.globalAlpha = 0.9; g.strokeStyle = '#fffbe8'; g.lineWidth = 1.1; for (let i = 0; i < 20; i++) { const a = rr(0, 6.28), d = Math.sqrt(R()) * 0.85, u = X + Math.cos(a) * rx * d, v = y + Math.sin(a) * ry * d; g.beginPath(); g.moveTo(u - 2, v - 2); g.lineTo(u + 2, v + 2); g.moveTo(u + 2, v - 2); g.lineTo(u - 2, v + 2); g.stroke(); } g.globalAlpha = 1; };
  const tres = (x, y, s, rot, col) => [-0.75, 0, 0.75].forEach((d) => hoja(g, x, y, -1.57 + rot + d, s, s * 0.72, col));
  // [brote, plantita, capullo] de cada una
  const P = [
    [() => { stalk(g, X, TOP, X, TOP - 26, '#7fae6a', 4); par(TOP - 25, 24, 15, '#a9c878', 0.5); },
     () => { stalk(g, X, TOP, X, TOP - 62, '#6f9c5c', 5); par(TOP - 20, 34, 22, '#7fae6a', 0.35); par(TOP - 42, 32, 22, '#94bd72', 0.55); par(TOP - 60, 20, 13, '#a9c878', 0.9); },
     () => { stalk(g, X, TOP, X, TOP - 78, '#6f9c5c', 5.5); par(TOP - 20, 36, 24, '#7fae6a', 0.3); par(TOP - 44, 35, 23, '#94bd72', 0.45); for (let i = 0; i < 9; i++) petal(g, X, TOP - 84, -1.57 + (i - 4) * 0.3, 19, 9, '#fbd45e', { deep: '#d8902a', tip: 0.4 }); for (let i = 0; i < 7; i++) hoja(g, X, TOP - 78, -1.57 + (i - 3) * 0.42, 17, 8, '#7fae6a'); }],
    [() => { const at = stalk(g, X, TOP, X + 5, TOP - 24, '#94bd72', 4.5); const p = at(1); petal(g, p[0], p[1], 2.7, 12, 9, '#c96a58', { deep: '#8a3a30' }); hoja(g, p[0], p[1], -0.7, 20, 14, '#94bd72'); hoja(g, p[0], p[1], -1.9, 17, 12, '#a9c878'); },
     () => { g.strokeStyle = '#b58a5c'; g.lineWidth = 3; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(X + 4, TOP); g.lineTo(X + 4, TOP - 80); g.stroke(); g.globalAlpha = 1; const at = stalk(g, X - 6, TOP, X + 6, TOP - 68, '#6f9c5c', 4); [[0.3, -1], [0.5, 1], [0.7, -1], [0.95, 1]].forEach(([t, d]) => { const p = at(t); tres(p[0] + d * 5, p[1], 21, d * 1.15, pick(VERDE)); }); },
     () => { g.strokeStyle = '#b58a5c'; g.lineWidth = 3; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(X + 4, TOP); g.lineTo(X + 4, TOP - 104); g.stroke(); g.globalAlpha = 1; const at = stalk(g, X - 6, TOP, X + 6, TOP - 98, '#6f9c5c', 4); [[0.2, -1], [0.38, 1], [0.56, -1], [0.74, 1], [0.95, -1]].forEach(([t, d]) => { const p = at(t); tres(p[0] + d * 5, p[1], 22, d * 1.15, pick(VERDE)); }); [[0.45, 1], [0.66, -1], [0.88, 1]].forEach(([t, d]) => { const p = at(t); capullo(g, p[0] + d * 9, p[1] - 5, 13, -1.57 + d * 0.5, '#e2604f'); }); }],
    [() => { [-9, 0, 9].forEach((d) => { stalk(g, X + d, TOP, X + d * 1.3, TOP - 20, '#8fae8a', 2.6); hoja(g, X + d, TOP - 8, -1.57 + d * 0.05, 18, 5, '#9fbf9a'); }); },
     () => { for (let i = 0; i < 9; i++) { const d = (i - 4) * 5, at = stalk(g, X + d * 0.5, TOP, X + d * 1.5, TOP - rr(44, 62), '#8fae8a', 2.4); [0.35, 0.55, 0.75, 0.95].forEach((t) => { const p = at(t); hoja(g, p[0], p[1], -1.57 + 0.5, 14, 4, '#9fbf9a'); hoja(g, p[0], p[1], -1.57 - 0.5, 14, 4, '#8fb28f'); }); } },
     () => { for (let i = 0; i < 8; i++) { const d = (i - 3.5) * 6, h = rr(66, 84), at = stalk(g, X + d * 0.5, TOP, X + d * 1.5, TOP - h, '#8fae8a', 2.4); [0.25, 0.4, 0.55].forEach((t) => { const p = at(t); hoja(g, p[0], p[1], -1.57 + 0.5, 15, 4, '#9fbf9a'); hoja(g, p[0], p[1], -1.57 - 0.5, 15, 4, '#8fb28f'); }); for (let k = 0; k < 8; k++) { const p = at(0.7 + k * 0.045); petal(g, p[0] + rr(-3, 3), p[1], -1.57 + rr(-0.7, 0.7), rr(6, 9), 5, pick(LILA), { deep: '#7d63bd' }); } } }],
    [() => { tres(X - 8, TOP - 4, 17, -0.4, '#a9c878'); tres(X + 9, TOP - 6, 15, 0.4, '#94bd72'); },
     () => { [[-26, -16, -0.9], [24, -18, 0.9], [-12, -34, -0.3], [14, -36, 0.35], [0, -22, 0]].forEach(([a, b, r]) => { stalk(g, X, TOP, X + a, TOP + b, '#7fae6a', 2.4); tres(X + a, TOP + b, 23, r, pick(VERDE)); }); },
     () => { [[-30, -18, -0.9], [29, -20, 0.9], [-15, -42, -0.3], [16, -44, 0.35], [0, -26, 0]].forEach(([a, b, r]) => { stalk(g, X, TOP, X + a, TOP + b, '#7fae6a', 2.4); tres(X + a, TOP + b, 25, r, pick(VERDE)); }); [[-4, -62], [27, -50], [-30, -46]].forEach(([a, b]) => { stalk(g, X, TOP - 10, X + a, TOP + b, '#94bd72', 1.8); for (let i = 0; i < 5; i++) petal(g, X + a, TOP + b, i * 1.257, 8.5, 8, '#fffaf0', { deep: '#d9cbb4', tip: 0 }); heart(g, X + a, TOP + b, 3.2, '#f2c232'); }); }],
    [() => { hoja(g, X, TOP, -1.57, 34, 13, '#94bd72'); hoja(g, X + 2, TOP, -1.25, 24, 10, '#a9c878'); },
     () => { hoja(g, X, TOP, -2.05, 56, 17, '#7fae6a'); hoja(g, X, TOP, -1.1, 60, 18, '#7fae6a'); hoja(g, X, TOP, -1.62, 66, 18, '#94bd72'); },
     () => { stalk(g, X, TOP, X, TOP - 72, '#6f9c5c', 5); hoja(g, X, TOP, -2.05, 58, 18, '#7fae6a'); hoja(g, X, TOP, -1.1, 62, 19, '#94bd72'); [[-1.8, 0.95], [-1.34, 0.95], [-1.57, 1.1]].forEach(([a, k]) => petal(g, X, TOP - 68, a, 32 * k, 20, '#f7a08c', { deep: '#d8606a', tip: 0.35 })); }],
    [() => { cact(TOP - 12, 13, 13); }, () => { cact(TOP - 26, 24, 27); }, () => { cact(TOP - 32, 28, 33); for (let i = 0; i < 9; i++) petal(g, X + 3, TOP - 66, -1.57 + (i - 4) * 0.28, 18, 8, '#f58aa6', { deep: '#c94f72' }); }],
  ];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) { seed = 900 + i * 31 + k * 7; g.save(); g.translate(i * W, k * H); maceta(POT[i], 0); if (k) P[i][k - 1](); else SEM[i](); g.restore(); }
  grain(c, { paper: 0.05, pool: 0.1, alpha: true });
  // Transparencia por pasos: pesa la mitad
  const d = g.getImageData(0, 0, c.width, c.height); for (let i = 3; i < d.data.length; i += 4) d.data[i] = Math.min(255, Math.round(d.data[i] / 15) * 15); g.putImageData(d, 0, 0);
  return c;
}
window.pintarTodo = async (solo) => { document.querySelectorAll('canvas').forEach((x) => x.remove()); const o = []; for (const [n, f, q] of [['cielo', cielo, 0.88], ['prado', prado, 0.62], ['rama', rama, 0.82], ['escena', escena, 0.7], ['brotes', brotes, 0.78], ['semillero', semillero, 0.72]]) { if (solo && !solo.includes(n)) continue; const c = f(); document.body.append(c); o.push(await guardar(c, n, q)); } return o; };
