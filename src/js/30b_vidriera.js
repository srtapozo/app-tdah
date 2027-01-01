// ===== js/vidriera.js =====
// Ejercicio con el fondo Vidrieras (V2.76): cada actividad es un vidrio. El mes, una ventana que crece de abajo arriba; el año, un rosetón
// con un pétalo por mes que crece desde el sol. El color dice la intensidad y el tamaño, el tiempo. Lo demás es vidrio claro: nunca parece que falte nada.
const m_vidriera = (() => {
const TAU = Math.PI * 2, CAP = 20; // «CAP»: cuánto cabe a tamaño normal; si hay más, los vidrios encogen y siguen cabiendo todos
const rnd = (seed) => { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const COL = { // tonos de cada familia, de oscuro a claro
  m: [['#0d2f9c', '#2f6ae0'], ['#12399f', '#3f86e8'], ['#0a2580', '#2456c8'], ['#1a5fb8', '#66b0ee'], ['#123fb4', '#3a78ea']],
  i: [['#a30f24', '#e8342c'], ['#8a0a26', '#c41f34'], ['#b8201c', '#f2602c'], ['#a30f24', '#dc2a30'], ['#b5300f', '#f5812c']],
  c: [['#a9ad92', '#d6d2b4'], ['#9faea0', '#cbd3c0'], ['#b3a67c', '#dccf9f'], ['#a5ad93', '#d0d0b2']],
  o: [['#d99420', '#ffd968'], ['#c98312', '#f8c848']], w: [['#e4dfcb', '#fdf9ea']],
};

// ---------- Forma de la ventana: ancho a cada altura ----------
const ogive = (half, tall) => { const H = tall / half, q = (1 + H * H) / 2; return (t) => half * Math.max(0, Math.sqrt(Math.max(0, q * q - (t / half) ** 2)) - (q - 1)); };
function lancet({ x, base, half, straight, tall }) {
  const top = ogive(half, tall), L = straight + tall;
  return { L, hw: (d) => (d <= straight ? half : top(d - straight)), at: (d, k) => [x + k, base - d] };
}
function petal({ cx, cy, ang, r0, rs, r1, gap }) {
  const wide = (r) => r * Math.tan(Math.PI / 12) - gap, top = ogive(wide(rs), r1 - rs), c = Math.cos(ang), s = Math.sin(ang);
  return { L: r1 - r0, hw: (d) => (r0 + d <= rs ? wide(r0 + d) : top(r0 + d - rs)), at: (d, k) => { const r = r0 + d, q = Math.sqrt(Math.max(0, r * r - k * k)) * 0 + r - (k * k) / (2 * r) * Math.max(0, 1 - d / (r1 - r0)); return [cx + s * q + c * k, cy - c * q + s * k]; } };
}
const outline = (w, n = 26) => { const a = [], b = []; for (let i = 0; i <= n; i++) { const d = w.L * (1 - (1 - i / n) ** 1.5), h = w.hw(d); a.push(w.at(d, -h)); b.push(w.at(d, h)); } return [...a, ...b.reverse()]; };

// ---------- Reparto: filas de vidrios, cada uno con el área de su tiempo ----------
function pack(w, acts, seed) {
  const r = rnd(seed), N = 240, A = [0]; for (let i = 1; i <= N; i++) A.push(A[i - 1] + (2 * w.hw(((i - 0.5) / N) * w.L) * w.L) / N);
  const used = acts.reduce((a, b) => a + b.u, 0), cap = Math.max(CAP, used), a1 = A[N] / cap, dAt = (area) => { let i = A.findIndex((v) => v >= area - 1e-6); if (i <= 0) return i < 0 ? w.L : 0; return ((i - (A[i] - area) / (A[i] - A[i - 1])) / N) * w.L; };
  const areaAt = (d) => { const q = Math.min(1, d / w.L) * N, i = Math.floor(q); return A[i] + (i < N ? (A[i + 1] - A[i]) * (q - i) : 0); };
  const items = acts.map((b) => ({ ...b })); let left = cap - used;
  while (left > 1e-6) { const u = Math.min(left, left < 1.6 ? left : r() < 0.4 ? 1 : 2); items.push({ k: 'c', u }); left -= u; }
  const rows = []; let area = 0, i = 0;
  while (i < items.length) {
    const d0 = dAt(area), h = Math.sqrt(2.1 * a1), want = Math.max(1.6, (areaAt(d0 + h) - area) / a1); let sum = 0; const row = [];
    while (i < items.length && (sum < want - 0.9 || !row.length)) { row.push(items[i]); sum += items[i].u; i++; }
    const rest = items.slice(i).reduce((a, b) => a + b.u, 0); if (rest && rest < want * 0.4) { while (i < items.length) { row.push(items[i]); sum += items[i].u; i++; } }
    area += sum * a1; rows.push({ row, sum, d0, d1: i >= items.length ? w.L : dAt(area) });
  }
  // El borde de cada fila hace ondas, como escamas: la fila siguiente se apoya en ellas
  let low = () => 0, out = [], joints = [];
  rows.forEach(({ row, sum, d0, d1 }, n) => {
    const cuts = [0]; row.forEach((b) => cuts.push(cuts.at(-1) + b.u / sum)); const last = n === rows.length - 1, next = rows[n + 1] ? rows[n + 1].d1 - d1 : 0, amp = last ? 0 : Math.min(d1 - d0, next) * 0.34;
    const high = last ? () => w.L : (u) => { const j = Math.max(0, Math.min(row.length - 1, cuts.findIndex((c, q) => q && u <= c + 1e-9) - 1)), p = (u - cuts[j]) / (cuts[j + 1] - cuts[j]), e = Math.min(1, (row[j].u / sum) * 2.2); return d1 + amp * e * (1 - Math.abs(2 * p - 1) ** 1.75 - 0.6); };
    const skew = cuts.map((c, j) => (j && j < row.length ? c + (r() - 0.5) * 0.05 : c)), P = (u, d) => w.at(Math.min(w.L, Math.max(0, d)), (u * 2 - 1) * w.hw(Math.min(w.L - 1e-3, Math.max(0, d)))), base = low;
    row.forEach((b, j) => {
      const q = [], m = 18; for (let t = 0; t <= m; t++) { const u = skew[j] + ((skew[j + 1] - skew[j]) * t) / m; q.push(P(u, base(u))); }
      const side = (u0, u1, f, g) => { for (let t = 1; t < 6; t++) { const k = t / 6, u = u0 + (u1 - u0) * k; q.push(P(u, f + (g - f) * k)); } };
      side(skew[j + 1], cuts[j + 1], base(skew[j + 1]), high(cuts[j + 1] - 1e-9));
      for (let t = 0; t <= m; t++) { const u = cuts[j + 1] + ((cuts[j] - cuts[j + 1]) * t) / m; q.push(P(u, high(Math.min(cuts[j + 1] - 1e-9, Math.max(cuts[j] + 1e-9, u))))); }
      side(cuts[j], skew[j], high(cuts[j] + 1e-9), base(skew[j]));
      const mu = (cuts[j] + cuts[j + 1]) / 2, ml = (skew[j] + skew[j + 1]) / 2; out.push({ ...b, q, root: P(ml, base(ml)), tip: P(mu, high(mu)), wd: ((cuts[j + 1] - cuts[j]) * 2) * w.hw((d0 + d1) / 2) });
      if (j) joints.push(P(skew[j], base(skew[j]))); if (!last) joints.push(P(cuts[j + 1], high(cuts[j + 1] - 1e-9)));
    });
    low = high;
  });
  return { pieces: out, joints };
}

// ---------- Escenas ----------
const W = 360, FLOOR = 58;
function build(list, year, tell) {
  const acts = (l) => l.map((b) => ({ id: b.id, k: tell.hard(b) ? 'i' : 'm', u: [1, 2, 3.2][tell.time(b) - 1], b }));
  if (!year) {
    const H = 432, g = { x: 180, base: 372, straight: 158, tall: 184 }, inner = lancet({ ...g, half: 112 }), outer = lancet({ x: 180, base: 383, straight: 169, tall: 199, half: 123 });
    return { h: H, year, wins: [{ w: inner, outer, ...pack(inner, acts(list), 'mes') }] };
  }
  const wins = Array.from({ length: 12 }, (_, m) => { const w = petal({ cx: 180, cy: 180, ang: (m * TAU) / 12, r0: 47, rs: 118, r1: 158, gap: 5 }); return { w, ...pack(w, acts(list.filter((b) => Number(b.date.slice(5, 7)) === m + 1)), `p${m}`) }; });
  return { h: 360 + FLOOR - 6, year, wins };
}

// ---------- Pintura ----------
let tex;
function glass() { // vidrio soplado: vetas, aguas y burbujas en gris, para mezclar con cualquier color
  if (tex) return tex; const S = 512, r = rnd('vidrio'), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, S, S);
  for (const [a, b, al] of [[5, 60, 0.5], [46, 6, 0.38], [22, 22, 0.4], [90, 90, 0.22]]) { const t = document.createElement('canvas'); t.width = a; t.height = b; const y = t.getContext('2d'), d = y.createImageData(a, b); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } y.putImageData(d, 0, 0); x.globalAlpha = al; x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, S, S); }
  x.globalAlpha = 1; for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(255,255,255,${(0.1 + r() * 0.3).toFixed(2)})`; x.beginPath(); x.ellipse(r() * S, r() * S, 0.6 + r() * 1.1, 1 + r() * 2.4, 0, 0, TAU); x.fill(); }
  return (tex = c);
}
const trace = (x, q) => { x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
function pane(x, p, r, S) {
  const xs = p.q.map((a) => a[0]), ys = p.q.map((a) => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), fam = COL[p.k], [a, b] = fam[Math.floor(r() * fam.length)], t = r() * TAU, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2;
  x.save(); trace(x, p.q); x.clip(); const g = x.createLinearGradient(cx - Math.cos(t) * R, cy - Math.sin(t) * R, cx + Math.cos(t) * R, cy + Math.sin(t) * R); g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(x0, y0, x1 - x0, y1 - y0);
  const z = S.year ? 150 : 300; x.globalCompositeOperation = 'overlay'; x.globalAlpha = p.k === 'c' ? 0.8 : 0.95; x.translate(cx, cy); x.rotate((Math.floor(r() * 4) * Math.PI) / 2); const ox = r() * (z - 2 * R > 0 ? z - 2 * R : 0), oy = r() * (z - 2 * R > 0 ? z - 2 * R : 0), zz = Math.max(z, 2 * R + 2); x.drawImage(glass(), -R - ox, -R - oy, zz, zz);
  x.restore(); x.save(); trace(x, p.q); x.clip();
  // Pintura a pincel: nervios de hoja en lo moderado, rombos en lo intenso y una ramita en el vidrio claro
  const [bx, by] = p.root || [cx, cy], [tx, ty] = p.tip || [cx, cy], len = Math.hypot(tx - bx, ty - by), dx = (tx - bx) / (len || 1), dy = (ty - by) / (len || 1), nx = -dy, ny = dx, wd = p.wd || R, L = (f, k) => [bx + dx * len * f + nx * k, by + dy * len * f + ny * k], ln = (pts, w, al) => { x.globalAlpha = al; x.lineWidth = w; x.beginPath(); x.moveTo(...pts[0]); pts.length === 3 ? x.quadraticCurveTo(...pts[1], ...pts[2]) : x.lineTo(...pts[1]); x.stroke(); }, k = S.year ? 0.42 : 1;
  x.lineCap = 'round'; x.strokeStyle = '#1c0e08';
  if (p.k === 'm') { ln([L(0.02, 0), L(0.9, 0)], 1.6 * k, 0.5); for (const f of S.year ? [0.1, 0.4] : [0.02, 0.2, 0.38, 0.56]) for (const s of [-1, 1]) ln([L(f, 0), L(f + 0.16, s * wd * 0.2), L(f + 0.36, s * wd * 0.38)], 1.1 * k, 0.38); }
  else if (p.k === 'i') { const st = S.year ? 7.5 : 17; for (let q = -6; q <= 6; q++) { ln([L(0.5, 0).map((v, i) => v + (i ? -1 : 1) * 0 + q * st * (i ? 0 : 1) - 60 * (i ? 1.5 : 1)), L(0.5, 0).map((v, i) => v + q * st * (i ? 0 : 1) + 60 * (i ? 1.5 : 1))], 0.9 * k, 0.3); ln([L(0.5, 0).map((v, i) => v + q * st * (i ? 0 : 1) + 60 * (i ? -1.5 : 1)), L(0.5, 0).map((v, i) => v + q * st * (i ? 0 : 1) - 60 * (i ? -1.5 : 1))], 0.9 * k, 0.3); } }
  else if (p.k === 'c') { x.strokeStyle = '#4e4022'; const st = S.year ? 6 : 15; for (let q = -12; q <= 12; q++) for (const z of [-1, 1]) ln([[180 + q * st * 2 + Math.round((cx - 180) / (st * 2)) * st * 2 - 300 * z, cy - (cy % (st * 3)) - 450], [180 + q * st * 2 + Math.round((cx - 180) / (st * 2)) * st * 2 + 300 * z, cy - (cy % (st * 3)) + 450]], 0.8 * k, 0.2); const e = Math.min(len, wd) * 0.3, m = [(bx + tx) / 2, (by + ty) / 2], Q = (f, s) => [m[0] + dx * e * f + nx * e * s, m[1] + dy * e * f + ny * e * s]; ln([Q(-1, 0), Q(1, 0)], 1.5 * k, 0.6); for (const f of [-0.6, 0, 0.5]) for (const s of [-1, 1]) ln([Q(f, 0), Q(f + 0.1, s * 0.45), Q(f + 0.5, s * 0.62)], 1.4 * k, 0.55); x.globalAlpha = 0.75; x.fillStyle = '#e0a52c'; x.beginPath(); x.arc(...Q(1, 0), 2.6 * k, 0, TAU); x.fill(); }
  // Pátina: más oscuro junto al plomo
  x.globalAlpha = 1; x.strokeStyle = 'rgba(12,7,4,.055)'; for (const w of (S.year ? [0.36] : [1]).flatMap((z) => [30, 26, 22, 18.5, 15, 12, 9.5, 7.5, 6].map((v) => v * z))) { x.lineWidth = w; trace(x, p.q); x.stroke(); }
  x.restore();
}
function lead(x, lines, w) {
  x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#120e0b'; x.lineWidth = w; lines.forEach((q) => { trace(x, q); x.stroke(); });
  x.save(); x.translate(-w * 0.12, -w * 0.16); x.strokeStyle = 'rgba(196,186,170,.30)'; x.lineWidth = w * 0.24; lines.forEach((q) => { trace(x, q); x.stroke(); }); x.restore();
}
const weld = (x, pts, w) => pts.forEach(([a, b]) => { x.fillStyle = '#15110d'; x.beginPath(); x.arc(a, b, w * 0.78, 0, TAU); x.fill(); x.fillStyle = 'rgba(214,204,188,.34)'; x.beginPath(); x.arc(a - w * 0.18, b - w * 0.24, w * 0.3, 0, TAU); x.fill(); });
// Cenefa de bloques blancos y dorados con perlas pintadas, entre dos contornos
function border(x, out, inn, n, r, S) {
  const per = (q) => { const s = [0]; for (let i = 1; i <= q.length; i++) s.push(s[i - 1] + Math.hypot(q[i % q.length][0] - q[i - 1][0], q[i % q.length][1] - q[i - 1][1])); return s; }, so = per(out), si = per(inn), pt = (q, s, t) => { const d = ((t % 1) + 1) % 1 * s.at(-1), i = Math.max(1, s.findIndex((v) => v >= d)), f = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), a = q[i - 1], b = q[i % q.length]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }, all = [];
  for (let i = 0; i < n; i++) { const q = []; for (let t = 0; t <= 6; t++) q.push(pt(out, so, (i + t / 6) / n)); for (let t = 6; t >= 0; t--) q.push(pt(inn, si, (i + t / 6) / n)); pane(x, { k: i % 2 ? 'o' : 'w', q }, r, S); const c = [0.5].map((f) => { const a = pt(out, so, (i + f) / n), b = pt(inn, si, (i + f) / n); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; })[0]; x.fillStyle = 'rgba(40,24,10,.5)'; x.beginPath(); x.arc(...c, 1.7, 0, TAU); x.fill(); all.push(q); }
  return all;
}
function stone(x, h, r) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a4136'); g.addColorStop(1, '#5d5243'); x.fillStyle = g; x.fillRect(0, 0, W, h);
  for (let y = 0, n = 0; y < h; y += 34, n++) for (let c = -1; c < 7; c++) { const a = c * 64 + (n % 2 ? 32 : 0); x.fillStyle = `rgba(${r() < 0.5 ? '255,236,205' : '20,14,8'},${(r() * 0.07).toFixed(3)})`; x.fillRect(a, y, 64, 34); x.fillStyle = 'rgba(16,11,7,.42)'; x.fillRect(a, y, 64, 1.1); x.fillRect(a, y, 1.1, 34); x.fillStyle = 'rgba(255,240,214,.06)'; x.fillRect(a, y + 1.1, 64, 1); }
  x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.5; x.drawImage(glass(), 0, 0, W, W * 1.4); x.restore();
}
// Moldura de piedra alrededor de un hueco, con la luz de arriba a la izquierda
function mould(x, draw, w) { x.lineJoin = 'round'; for (const [k, c] of [[1, 'rgba(14,9,5,.55)'], [0.82, '#8a7a63'], [0.6, '#a3927a'], [0.4, '#6d5f4c'], [0.22, '#2a211a']]) { x.strokeStyle = c; x.lineWidth = w * 2 * k; draw(); x.stroke(); } }
function sun(x, cx, cy, R, r, S) {
  const ring = (a, b, n, k, off = 0) => Array.from({ length: n }, (_, i) => { const t0 = ((i + off) / n) * TAU, t1 = ((i + 1 + off) / n) * TAU, q = []; for (let t = 0; t <= 6; t++) { const v = t0 + ((t1 - t0) * t) / 6; q.push([cx + Math.sin(v) * b, cy - Math.cos(v) * b]); } for (let t = 6; t >= 0; t--) { const v = t0 + ((t1 - t0) * t) / 6; q.push([cx + Math.sin(v) * a, cy - Math.cos(v) * a]); } return { k: typeof k === 'string' ? k : k[i % k.length], q }; });
  const rays = Array.from({ length: 12 }, (_, i) => { const v = (i / 12) * TAU, h = TAU / 24; return { k: 'o', q: [[cx + Math.sin(v - h) * R * 0.44, cy - Math.cos(v - h) * R * 0.44], [cx + Math.sin(v) * R * 0.84, cy - Math.cos(v) * R * 0.84], [cx + Math.sin(v + h) * R * 0.44, cy - Math.cos(v + h) * R * 0.44]] }; });
  const disc = { k: 'o', q: Array.from({ length: 40 }, (_, i) => [cx + Math.sin((i / 40) * TAU) * R * 0.42, cy - Math.cos((i / 40) * TAU) * R * 0.42]) }, all = [...ring(R * 0.42, R * 0.86, 12, 'c', 0), ...ring(R * 0.86, R, 24, ['w', 'o']), ...rays, disc];
  all.forEach((p) => pane(x, p, r, S)); lead(x, all.map((p) => p.q), 1.7);
  x.strokeStyle = 'rgba(70,36,8,.6)'; x.lineWidth = 0.9; for (const f of [0.3, 0.16]) { x.beginPath(); x.arc(cx, cy, R * f, 0, TAU); x.stroke(); }
}
function paint(cv, S, night) {
  const k = Math.min(3, Math.max(2, globalThis.devicePixelRatio || 2)), r = rnd('mano'); cv.width = W * k; cv.height = S.h * k; const x = cv.getContext('2d'); x.scale(k, k); const top = S.h - FLOOR + (S.year ? 6 : 12);
  stone(x, S.h, r);
  const light = document.createElement('canvas'); light.width = cv.width; light.height = cv.height; const g = light.getContext('2d'); g.scale(k, k); // los vidrios, aparte: luego dan luz al suelo
  if (S.year) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 14 * k; mould(x, () => { x.beginPath(); x.arc(180, 180, 167, 0, TAU); }, 8); x.restore(); x.fillStyle = '#4d4336'; x.beginPath(); x.arc(180, 180, 165, 0, TAU); x.fill();
    x.save(); x.beginPath(); x.arc(180, 180, 165, 0, TAU); x.clip(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.5; x.drawImage(glass(), 0, 0, 360, 360); x.restore();
    S.wins.forEach((v) => mould(x, () => trace(x, outline(v.w)), 4.2));
    // Ojos de piedra entre pétalo y pétalo
    const eyes = Array.from({ length: 12 }, (_, i) => { const a = ((i + 0.5) / 12) * TAU; return [180 + Math.sin(a) * 151, 180 - Math.cos(a) * 151]; }); eyes.forEach(([a, b]) => mould(x, () => { x.beginPath(); x.arc(a, b, 7, 0, TAU); }, 2.6));
    eyes.forEach(([a, b]) => { const q = Array.from({ length: 20 }, (_, i) => [a + Math.sin((i / 20) * TAU) * 7, b - Math.cos((i / 20) * TAU) * 7]); pane(g, { k: 'o', q }, r, S); lead(g, [q], 1.4); });
    mould(x, () => { x.beginPath(); x.arc(180, 180, 40, 0, TAU); }, 4); sun(g, 180, 180, 39, r, S);
  } else { const o = outline(S.wins[0].outer, 40); x.save(); x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = 16 * k; mould(x, () => trace(x, o), 11); x.restore(); }
  S.wins.forEach((v) => {
    const lw = S.year ? 2 : 4.2, all = v.outer ? border(g, outline(v.outer, 40), outline(v.w, 40), 46, r, S) : [];
    v.pieces.forEach((p) => pane(g, p, r, S)); lead(g, [...all, ...v.pieces.map((p) => p.q)], lw); weld(g, v.joints, lw); lead(g, [outline(v.outer || v.w, 40)], lw * 1.25);
  });
  x.drawImage(light, 0, 0, W, S.h);
  // Suelo de losas con los colores de tus vidrios
  const fl = x.createLinearGradient(0, top, 0, S.h); fl.addColorStop(0, '#2c251e'); fl.addColorStop(1, '#4a4034'); x.fillStyle = fl; x.fillRect(0, top, W, S.h - top); x.fillStyle = 'rgba(12,8,5,.7)'; x.fillRect(0, top, W, 2);
  const sm = document.createElement('canvas'); sm.width = 64; sm.height = 40; const s = sm.getContext('2d'); s.imageSmoothingQuality = 'high'; s.translate(0, 40); s.scale(1, -1); s.drawImage(light, 0, 0, light.width, (S.year ? 360 : 392) * k, 0, 0, 64, 40);
  x.save(); x.beginPath(); x.rect(0, top + 2, W, S.h); x.clip(); x.globalCompositeOperation = 'screen'; x.globalAlpha = night ? 0.3 : 0.62; x.imageSmoothingQuality = 'high'; x.drawImage(sm, -14, top + 1, W + 28, S.h - top + 16); x.restore();
  x.strokeStyle = 'rgba(12,8,5,.5)'; x.lineWidth = 1; for (const f of [0.28, 0.62]) { x.beginPath(); x.moveTo(0, top + (S.h - top) * f); x.lineTo(W, top + (S.h - top) * f); x.stroke(); } for (let i = -7; i <= 7; i++) { x.beginPath(); x.moveTo(180 + i * 30, top); x.lineTo(180 + i * 52, S.h); x.stroke(); }
  // Resplandor
  const b = document.createElement('canvas'); b.width = 90; b.height = Math.round((90 * S.h) / W); b.getContext('2d').drawImage(light, 0, 0, b.width, b.height); const b2 = document.createElement('canvas'); b2.width = 30; b2.height = Math.round((30 * S.h) / W); b2.getContext('2d').drawImage(b, 0, 0, b2.width, b2.height);
  x.save(); x.globalCompositeOperation = 'screen'; x.imageSmoothingQuality = 'high'; x.globalAlpha = night ? 0.12 : 0.2; x.drawImage(b, 0, 0, W, S.h); x.globalAlpha = night ? 0.1 : 0.22; x.drawImage(b2, 0, 0, W, S.h); x.restore();
  const v = x.createRadialGradient(180, S.h * 0.45, 120, 180, S.h * 0.5, 320); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(8,5,3,${night ? 0.6 : 0.42})`); x.fillStyle = v; x.fillRect(0, 0, W, S.h);
  if (night) { x.fillStyle = 'rgba(10,12,34,.26)'; x.fillRect(0, 0, W, S.h); }
}

// ---------- En la pantalla ----------
const made = new Map(); // lo último pintado, para no repetirlo si no cambia nada
let jobs = [];
function draw(list, on, year, tell) {
  const S = build(list, !!year, tell), sig = JSON.stringify([!!year, tell.night, S.wins.map((w) => w.pieces.map((p) => (p.id || '') + p.k + p.u.toFixed(1)))]), n = jobs.push({ S, sig, night: tell.night }) - 1;
  const hit = S.wins.flatMap((w) => w.pieces).filter((p) => p.id).map((p) => `<path d="M${p.q.map((a) => a.map((v) => v.toFixed(1)).join(' ')).join('L')}z" class="${p.id === tell.last ? 'vx-new' : ''}" ${tell.tap(p.b, on, year)}/>`).join('');
  return `<div class="vx" data-vx="${n}" style="aspect-ratio:${W}/${S.h}"><svg viewBox="0 0 ${W} ${S.h}" ${on ? '' : 'aria-hidden="true"'}>${hit}</svg></div>`;
}
function mount() {
  document.querySelectorAll('.vx[data-vx]').forEach((el) => {
    const j = jobs[Number(el.dataset.vx)]; if (!j) return; let c = made.get(j.sig);
    if (!c) { c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); paint(c, j.S, j.night); made.set(j.sig, c); if (made.size > 3) made.delete(made.keys().next().value); }
    el.prepend(c);
  });
  jobs = [];
}
return { draw, mount };
})();
