// Asteroides de la Bandeja espacial: rocas 3D con cráteres, dibujadas píxel a píxel. await pintarRocas()
window.pintarRocas = async () => {
  const S = 132, N = 4, SS = 2, W = S * SS, big = document.createElement('canvas'); big.width = W * N; big.height = W; const bg = big.getContext('2d');
  const h3 = (x, y, z) => { let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); };
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  for (let n = 0; n < N; n++) {
    let sd = 11 + n * 37; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < 9; i++) r();
    const ax = [[1.12, 0.78, 0.9], [0.86, 1.02, 0.9], [1.18, 0.7, 0.85], [0.98, 0.88, 1]][n], o = [r() * 40, r() * 40, r() * 40];
    // Caras planas que cortan la bola y la vuelven angulosa
    const cuts = Array.from({ length: 13 }, () => [norm([r() * 2 - 1, r() * 2 - 1, r() * 1.7 - 0.6]), 0.66 + r() * 0.17]);
    const crat = Array.from({ length: 9 }, (_, i) => [norm([r() * 1.7 - 0.85, r() * 1.7 - 0.85, 0.55 + r() * 0.6]), i < 2 ? 0.3 + r() * 0.1 : 0.1 + r() * 0.12]);
    const rad = (d) => { let q = 1 / Math.hypot(d[0] / ax[0], d[1] / ax[1], d[2] / ax[2]); for (const [c, k] of cuts) { const t = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (t > 0.05) q = Math.min(q, k / t); }
      q *= 1 + (noise(d[0] * 2.6 + o[0], d[1] * 2.6 + o[1], d[2] * 2.6 + o[2]) - 0.5) * 0.16 + (noise(d[0] * 7 + o[1], d[1] * 7, d[2] * 7) - 0.5) * 0.06 + (noise(d[0] * 17, d[1] * 17 + o[2], d[2] * 17) - 0.5) * 0.03;
      for (const [c, w] of crat) { const e = Math.acos(Math.min(1, d[0] * c[0] + d[1] * c[1] + d[2] * c[2])) / w; if (e < 1.35) q += e < 1 ? -w * 0.34 * (1 - e * e) + w * 0.07 * e ** 6 : w * 0.07 * (1.35 - e) / 0.35; } return q * 0.86; };
    const sdf = (p) => { const l = Math.hypot(...p); return l < 0.01 ? -0.5 : (l - rad([p[0] / l, p[1] / l, p[2] / l])) * 0.6; };
    const im = bg.createImageData(W, W), D = im.data, L1 = norm([-0.62, -0.62, 0.55]), L2 = norm([0.85, 0.5, 0.1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const u = (x + 0.5) / W * 2.1 - 1.05, v = (y + 0.5) / W * 2.1 - 1.05; if (u * u + v * v > 1.1) continue; let z = 1.2, hit = 0; for (let i = 0; i < 70 && z > -1.2; i++) { const d = sdf([u, v, z]); if (d < 0.004) { hit = 1; break; } z -= Math.max(0.006, d); } if (!hit) continue;
      const e = 0.013, p = [u, v, z], g = norm([sdf([u + e, v, z]) - sdf([u - e, v, z]), sdf([u, v + e, z]) - sdf([u, v - e, z]), sdf([u, v, z + e]) - sdf([u, v, z - e])]);
      const q1 = g[0] * L1[0] + g[1] * L1[1] + g[2] * L1[2], dif = q1 > 0.25 ? q1 : Math.max(0, (q1 + 0.35) / 0.6) ** 2 * 0.25, rim = Math.max(0, g[0] * L2[0] + g[1] * L2[1] + g[2] * L2[2]), occ = 0.55 + 0.45 * Math.min(1, Math.max(0, Math.hypot(...p) / 0.8)), m = noise(u * 5 + o[0], v * 5, z * 5 + n), f = noise(u * 26, v * 26, z * 26);
      const base = [[150, 139, 132], [142, 128, 122], [158, 143, 126], [136, 134, 142]][n], lum = (0.26 + dif * 1.06) * occ * (0.8 + m * 0.3 + f * 0.16), i = (y * W + x) * 4;
      D[i] = Math.min(255, base[0] * lum + rim * 16); D[i + 1] = Math.min(255, base[1] * lum + rim * 14); D[i + 2] = Math.min(255, base[2] * lum + rim * 34 + 4); D[i + 3] = 255; }
    bg.putImageData(im, n * W, 0);
  }
  const c = document.createElement('canvas'); c.width = S * N; c.height = S; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, S * N, S); document.body.append(c);
  const b = await new Promise((q) => c.toBlob(q, 'image/webp', 0.86)); return (await fetch('/guardar/rocas.webp', { method: 'POST', body: b })).text();
};
