// La app en este ordenador, con sus dos mitades como en internet: node tools/local.mjs
//   http://localhost:8797/app-tdah/   GitHub: sirve la carpeta tal cual, con su caché, y nada más
//   http://localhost:8798/            Cloudflare: servidor/worker.txt, con una base de datos en memoria que imita D1
// http://127.0.0.1:8798/ es la misma app con los datos aparte: sirve para hacer de otra persona. Nada sale de aquí.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { DatabaseSync } from 'node:sqlite';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const body = async (q) => { const p = []; for await (const c of q) p.push(c); return Buffer.concat(p); };

// ---------- GitHub Pages ----------
const TYPE = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', md: 'text/markdown; charset=utf-8', txt: 'text/plain; charset=utf-8' };
// Solo existe lo que se sube: lo que .gitignore deja fuera da 404, como en la web de verdad
const uploaded = (dir) => { try { return new Set(execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '-co', '--exclude-standard'], { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n')); } catch { return null; } };
export function github(dir = root, api = '') {
  const real = fs.readFileSync(path.join(root, 'src/servidor.txt'), 'utf8').trim();
  const s = http.createServer(async (q, r) => {
    const { pathname } = new URL(q.url, 'http://x'), save = pathname.match(/^\/guardar\/([a-z_]+\.(?:webp|png))$/);
    if (q.method === 'POST' && save) { const b = await body(q); fs.writeFileSync(path.join(dir, 'src/img', save[1]), b); return r.end(String(b.length)); } // tools/acuarela
    const f = decodeURIComponent(pathname.replace(/^\/app-tdah\/?/, '')) || 'index.html', full = path.join(dir, f), list = uploaded(dir);
    if (s.down) { r.writeHead(503); return r.end('caído'); }
    if (!pathname.startsWith('/app-tdah/') || q.method !== 'GET' || !full.startsWith(dir) || (list && !list.has(f)) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { r.writeHead(404, { 'content-type': TYPE.html }); return r.end('<h1>404</h1>'); }
    let b = fs.readFileSync(s.stale?.[f] || full);
    // La app de verdad usa aquí el servidor de internet: en las pruebas, el de este ordenador
    if (api && f === 'index.html') b = Buffer.from(b.toString('utf8').replace('<head>', `<head><script>if (location.port === '${s.address().port}') globalThis.__TDAH_SERVER = '${api}'</script>`));
    if (api && f === 'sw.js') b = Buffer.from(b.toString('utf8').replaceAll(real, api));
    const h = { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', etag: `"${createHash('sha1').update(b).digest('hex').slice(0, 16)}"`, 'cache-control': 'max-age=600', 'access-control-allow-origin': '*' };
    if ((q.headers['if-none-match'] || '').replace(/^W\//, '') === h.etag) { r.writeHead(304, h); return r.end(); }
    if (/gzip/.test(q.headers['accept-encoding'] || '') && /text|javascript/.test(h['content-type'])) { b = zlib.gzipSync(b); h['content-encoding'] = 'gzip'; }
    r.writeHead(200, h); r.end(b);
  });
  return s;
}

// ---------- Cloudflare ----------
export function d1() {
  const db = new DatabaseSync(':memory:'), MAX = 2000000;
  const stmt = (sql, args = []) => ({
    sql, args, bind: (...a) => { for (const x of a) if (typeof x === 'string' && Buffer.byteLength(x) > MAX) throw new Error('D1_ERROR: string or blob too big: SQLITE_TOOBIG'); return stmt(sql, a); },
    all: async () => ({ results: db.prepare(sql).all(...args) }), first: async () => db.prepare(sql).get(...args) || null, run: async () => { db.prepare(sql).run(...args); return { success: true }; },
  });
  return { raw: db, prepare: (s) => stmt(s), async batch(list) { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(await (/^\s*select/i.test(s.sql) ? s.all() : s.run())); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
let n = 0;
export const load = async (file) => (await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(fs.readFileSync(path.resolve(root, file), 'utf8'))}#${++n}`)).default;
export async function env(web) {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  return { WEB: web, DB: d1(), SETUP_CODE: crypto.randomUUID(), VAPID_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)), ASSETS: { fetch: async () => new Response('No existe', { status: 404 }) } };
}
// Crea la contraseña de pruebas y hace lo mismo que la página /subir
export async function subidor(worker, e) {
  const pass = crypto.randomUUID(), post = async (w, o) => { const f = new FormData(); for (const [a, b] of Object.entries(o)) f.append(a, b instanceof Buffer ? new Blob([b], { type: 'text/html' }) : b, ...(b instanceof Buffer ? ['app.html'] : [])); const r = await w.fetch(new Request('http://local/subir', { method: 'POST', body: f }), e); return { status: r.status, text: (await r.text()).replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }; };
  await post(worker, { a: 'setup', setup: e.SETUP_CODE, pass });
  return { sube: (w, buf) => post(w, { a: 'upload', pass, file: buf }), atras: (w) => post(w, { a: 'rollback', pass }), mal: (w) => post(w, { a: 'rollback', pass: 'otra-cosa-distinta' }) };
}
export const cloudflare = (w, e) => http.createServer(async (q, r) => {
  try {
    const b = await body(q), res = await w.fetch(new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, ...(b.length ? { body: b } : {}) }), e);
    r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer()));
  } catch (x) { r.writeHead(500); r.end(String(x)); }
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  github(root, 'http://localhost:8798').listen(8797, () => console.log('GitHub      http://localhost:8797/app-tdah/'));
  cloudflare(await load('servidor/worker.txt'), await env('http://localhost:8797/app-tdah/')).listen(8798, () => console.log('Cloudflare  http://localhost:8798/'));
}
