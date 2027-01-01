// Prueba el servidor sin salir de este ordenador: node tools/probar_worker.mjs ["servidor TDAH.txt" = el que hubiera antes en la web]
// Empieza con el servidor anterior y sus datos, pone el nuevo encima y publica la app en un GitHub de mentira.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { load, env, subidor, github } from './local.mjs';
let bad = 0; const ok = (name, c, extra = '') => { if (!c) bad++; console.log(`${c ? 'bien ' : 'FALLO'} ${name} ${extra}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tdah-')), gh = github(dir); await new Promise((r) => gh.listen(0, r));
const old = await load(process.argv[2] || 'servidor/worker.txt'), neu = await load('servidor/worker.txt'), e = await env(`http://localhost:${gh.address().port}/app-tdah/`), s = await subidor(old, e);
const get = (w, p, h = {}) => w.fetch(new Request(`http://local${p}`, { headers: h }), e), text = async (w, p) => (await get(w, p)).text(), post = async (w, p, b) => (await w.fetch(new Request(`http://local${p}`, { method: 'POST', body: JSON.stringify(b) }), e)).json();
const plain = (h) => h.replace(/<style>.*?<\/style>/s, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const copia = Buffer.from('<!DOCTYPE html><html><title>App TDAH · subida a mano</title></html>'), root = new URL('../', import.meta.url);
const publica = () => { for (const f of ['index.html', 'web']) fs.cpSync(new URL(f, root), path.join(dir, f), { recursive: true }); };

// Datos, reparto y versión puestos con el servidor de antes
let r = await s.sube(old, copia); ok('versión subida con el servidor de antes', r.status === 200);
await post(old, '/api/sync', { space: 'codigo-de-prueba', since: 0, changes: [{ c: 'tasks', id: 'a1', u: 5, r: { title: 'Dato mío' } }] });
const sp = await post(old, '/api/share', { a: 'create' });
// Servidor nuevo con la misma base de datos, y todavía nada en GitHub
ok('sin nada en GitHub, la app de antes sigue igual', (await text(neu, '/')) === copia.toString());
const d = await post(neu, '/api/sync', { space: 'codigo-de-prueba', since: 0, changes: [] }); ok('los datos siguen', d.records?.[0]?.r?.title === 'Dato mío');
// Primera publicación
publica(); const index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
let p = await get(neu, '/'); const tag = p.headers.get('etag'); ok('al publicar en GitHub sale sola aquí', (await p.text()) === index && p.headers.get('cache-control') === 'no-cache');
ok('sin cambios no descarga nada', (await get(neu, '/', { 'If-None-Match': tag })).status === 304 && (await get(neu, '/', { 'If-None-Match': `W/${tag}` })).status === 304);
const urls = [...index.matchAll(/(?:href|src)="(web\/[^"]+)"/g)].map((m) => m[1]), css = await text(neu, `/${urls.find((u) => u.includes('.css'))}`); urls.push(...[...css.matchAll(/url\(((?:img\/|letra)[^)]+)\)/g)].map((m) => `web/${m[1]}`));
const pieces = await Promise.all([...new Set(urls)].map(async (u) => { const q = await get(neu, `/${u}`); return q.status === 200 && /immutable/.test(q.headers.get('cache-control')) && Buffer.from(await q.arrayBuffer()).equals(fs.readFileSync(path.join(dir, u.split('?')[0]))); })); ok('todas las piezas llegan iguales y se guardan un año', pieces.length === fs.readdirSync(path.join(dir, 'web'), { recursive: true }).filter((f) => /\.\w+$/.test(f)).length && pieces.every(Boolean), `(${pieces.length})`);
ok('una pieza que no existe', (await get(neu, '/web/nada.js?v=0000000000')).status === 404); ok('no enseña nada más de GitHub', (await get(neu, '/servidor/worker.txt')).status === 404 && (await get(neu, '/web/../servidor/worker.txt')).status === 404);
// Versión siguiente
const js = path.join(dir, 'web/app.js'), before = path.join(dir, 'antes.js'), jsUrl = urls.find((u) => u.includes('app.js')); fs.copyFileSync(js, before); fs.appendFileSync(js, '\n// otra versión\n');
fs.writeFileSync(path.join(dir, 'index.html'), index.replace(jsUrl, 'web/app.js?v=aaaaaaaaaa')); p = await get(neu, '/', { 'If-None-Match': tag }); ok('otra versión: se nota al momento', p.status === 200 && /aaaaaaaaaa/.test(await p.text()));
ok('una pieza que no es la de su huella no se guarda', (await get(neu, '/web/app.js?v=aaaaaaaaaa')).headers.get('cache-control') === 'no-cache');
// GitHub caído
gh.down = true; p = await get(neu, '/'); const t = await p.text(); ok('GitHub caído: lo dice y no abre la versión antigua', p.status === 503 && /siguen guardadas/.test(t) && !/subida a mano/.test(t), plain(t).slice(0, 150));
ok('GitHub caído: sincronizar sigue', (await post(neu, '/api/sync', { space: 'codigo-de-prueba', since: 0, changes: [] })).records?.length === 1);
ok('/subir lo explica', /se actualiza sola/.test(await text(neu, '/subir'))); r = await s.mal(neu); ok('contraseña mala no entra', r.status === 403); r = await s.sube(neu, copia); ok('subir a mano mientras tanto', r.status === 200 && (await text(neu, '/')) === copia.toString()); gh.down = false; ok('GitHub vuelve: su versión', /aaaaaaaaaa/.test(await text(neu, '/')));
// Lo demás
const recs = ['notebooks', 'sections', 'dates', 'notes'].map((c, i) => ({ c, id: `x${i}`, u: 9, r: { name: c } })), a = await post(neu, '/api/share', { a: 'sync', code: sp.editor, since: 0, changes: recs }), b = await post(neu, '/api/share', { a: 'sync', code: sp.reader, since: 0, changes: [] }); ok('compartir: cuadernos, apartados e ideas', a.records?.length === 4 && b.records?.length === 4 && b.role === 'reader');
const cors = await neu.fetch(new Request('http://local/api/sync', { method: 'OPTIONS', headers: { Origin: 'https://srtapozo.github.io', 'Access-Control-Request-Method': 'POST' } }), e); ok('la web de GitHub puede usar el servidor', cors.status === 204 && cors.headers.get('access-control-allow-origin') === '*');
const health = await (await get(neu, '/api/health')).json(); ok('salud del servidor', health.version === 'cf-2.4' && health.db && /app-tdah/.test(health.web)); ok('clave de avisos', (await (await get(neu, '/api/push/key')).json()).key?.length > 80); ok('receptor de avisos', /notificationclick/.test(await text(neu, '/sw.js')));
// Páginas vigiladas: se prueba con una página de mentira
const real = globalThis.fetch, pag = '<html><header><a href="/menu.pdf">Menú</a></header><main><h2>Convocatoria</h2><p>Lista provisional de admitidos publicada el 3 de marzo</p><a href="/docs/lista.pdf?VersionId=1">Listado</a><a href="/otra">Bibliotecas públicas</a></main><footer>Cookies</footer></html>';
globalThis.fetch = async (u) => (String(u).includes('salta') ? new Response(null, { status: 302, headers: { Location: 'https://ejemplo.com/' } }) : new Response(pag, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
const w1 = await post(neu, '/api/watch', { url: 'https://www.comunidad.madrid/empleo/x' });
ok('vigilar: saca el documento y la novedad, sin menús ni relleno', w1.items?.length === 2 && w1.items.some((i) => i.u === 'https://www.comunidad.madrid/docs/lista.pdf?VersionId=1') && w1.items.some((i) => /admitidos/.test(i.t)), JSON.stringify(w1.items));
ok('vigilar: la misma página da lo mismo', JSON.stringify(await post(neu, '/api/watch', { url: 'https://www.comunidad.madrid/empleo/x' })) === JSON.stringify(w1));
for (const url of ['http://www.ucm.es/', 'https://ejemplo.com/', 'https://comunidad.madrid.ejemplo.com/', 'https://localhost/', 'file:///etc', 'https://www.ucm.es/salta']) ok(`vigilar: no entra en ${url}`, !!(await post(neu, '/api/watch', { url })).error);
globalThis.fetch = real;
fs.rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); process.exit(bad ? 1 : 0);
