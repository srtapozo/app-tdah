// Dibuja un shader por trozos y guarda luz real (float) para revelarla después
const { chromium } = require('playwright'); const fs = require('fs');
const [,, file, out, w, h, ...u] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage(); p.on('console', m => console.log(m.text()));
  const common = fs.readFileSync('common.glsl', 'utf8'), src = fs.readFileSync(file, 'utf8');
  const uni = Object.fromEntries(u.map((x) => { const [k, v] = x.split('='); return [k, v.split(',').map(Number)]; }));
  const data = await p.evaluate(async ({ src, W, H, uni }) => {
    const T = 128, c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('webgl2', { antialias: false }); if (!g) return 'no webgl2'; if (!g.getExtension('EXT_color_buffer_float')) return 'no float';
    const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.log(g.getShaderInfoLog(x)); return x; };
    const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); g.attachShader(P, sh(g.FRAGMENT_SHADER, src)); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) return 'link ' + g.getProgramInfoLog(P); g.useProgram(P);
    const B = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, B); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(P, 'a'), 2, g.FLOAT, false, 0, 0);
    const tx = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tx); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA32F, T, T); const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tx, 0); g.viewport(0, 0, T, T);
    const U = (n) => g.getUniformLocation(P, n); g.uniform2f(U('R'), W, H); for (const [k, v] of Object.entries(uni)) g['uniform' + v.length + 'f'](U(k), ...v);
    const o = new Float32Array(W * H * 4), buf = new Float32Array(T * T * 4);
    for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) { g.uniform2f(U('O'), x, y); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, T, T, g.RGBA, g.FLOAT, buf); const ww = Math.min(T, W - x), hh = Math.min(T, H - y); for (let j = 0; j < hh; j++) o.set(buf.subarray(j * T * 4, (j * T + ww) * 4), ((H - 1 - (y + j)) * W + x) * 4); await new Promise((r) => setTimeout(r)); }
    const by = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < by.length; i += 32768) s += String.fromCharCode(...by.subarray(i, i + 32768)); return 'OK' + btoa(s);
  }, { src: common + src, W: +w, H: +h, uni });
  if (!data.startsWith('OK')) { console.log(data.slice(0, 400)); process.exit(1); }
  fs.writeFileSync(out, Buffer.from(data.slice(2), 'base64')); await b.close();
})();
