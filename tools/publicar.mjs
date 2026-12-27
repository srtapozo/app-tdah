// Publica la app: node tools/publicar.mjs "Qué cambia" ["otro párrafo del mensaje"]
//   construye, prueba, mira que no se cuele nada privado, lo sube a GitHub (rama main) y espera a verlo en la web
// Solo mirar si está todo al día, sin subir nada: node tools/publicar.mjs --estado
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), W = (ms) => new Promise((r) => setTimeout(r, ms));
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(), tryGit = (...a) => { try { return git(...a); } catch { return ''; } };
const stop = (m) => { console.log(`PARADO: ${m}`); process.exit(1); };
const [, owner, repo] = tryGit('config', '--get', 'remote.origin.url').match(/github\.com[/:]([^/]+)\/(.+?)(?:\.git)?$/) || stop('esta carpeta aún no está enlazada con GitHub');
const WEB = `https://${owner.toLowerCase()}.github.io/${repo}/`, SERVER = read('src/servidor.txt').trim();
const mark = (html) => html.match(/web\/app\.js\?v=(\w+)/)?.[1], shown = (html) => (html.match(/App TDAH · V([\d.]+) · Hecha/) || html.match(/<title>App TDAH · V([\d.]+)/))?.[1] || '¿?';
const get = async (u) => { try { const r = await fetch(`${u}${u.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; } catch { return { status: 0, body: Buffer.alloc(0) }; } };

// ---------- ¿Está todo al día? ----------
async function estado() {
  const want = mark(read('index.html')), version = read('src/version.txt').trim(), falta = [], say = (ok, t) => { console.log(`${ok ? 'bien ' : 'FALTA'} ${t}`); if (!ok) falta.push(t); };
  tryGit('fetch', '--quiet', 'origin');
  const changed = git('status', '--porcelain').split('\n').filter(Boolean).length, [behind, ahead] = (tryGit('rev-list', '--left-right', '--count', 'origin/main...HEAD') || '0 ¿?').split(/\s+/);
  say(!changed && ahead === '0' && behind === '0', changed ? `hay ${changed} archivos cambiados sin subir` : behind !== '0' ? `en GitHub hay ${behind} cambios que no están en este ordenador (git pull --ff-only)` : ahead !== '0' ? `cambios guardados sin subir a GitHub: ${ahead}` : 'este ordenador y GitHub tienen lo mismo');
  const [page, health, home] = await Promise.all([get(WEB), get(`${SERVER}/api/health`), get(`${SERVER}/`)]);
  const html = page.body.toString('utf8'), js = page.status === 200 ? await get(`${WEB}web/app.js?v=${mark(html)}`) : null;
  say(page.status === 200 && mark(html) === want, page.status === 404 ? `activar la web en GitHub: Settings › Pages › Branch «main» › Save (${WEB})` : page.status !== 200 ? `la web de GitHub no contesta (${page.status})` : mark(html) === want ? `la web de GitHub enseña la V${version}` : `la web de GitHub enseña todavía la V${shown(html)}`);
  if (js) say(createHash('sha256').update(js.body).digest('hex').startsWith(mark(html)), 'el código de la web llega entero');
  const h = JSON.parse(health.body.toString('utf8') || '{}'), mine = read('servidor/worker.txt').match(/version: '(cf-[\d.]+)'/)[1];
  say(h.ok && h.db, 'el servidor de sincronizar, compartir y avisos funciona');
  say(h.version === mine, h.version === mine ? `el servidor de Cloudflare es el último (${mine})` : `poner en Cloudflare el servidor nuevo, servidor/worker.txt (${mine}; ahora está ${h.version || '¿?'})`);
  const usual = home.body.toString('utf8'); say(mark(usual) === want, mark(usual) === want ? `la dirección de siempre enseña la V${version}` : `la dirección de siempre enseña todavía la V${shown(usual)}`);
  const solo = git('status', '--porcelain', '--ignored').split('\n').filter((l) => l.startsWith('!!')).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((f) => !/^(App-TDAH\.html|original\/|servidor TDAH\.txt)$|node_modules/.test(f));
  if (solo.length) console.log(`      solo en este ordenador, no se sube: ${solo.join(', ')}`);
  console.log(falta.length ? `${falta.length} COSAS POR AJUSTAR` : 'TODO AL DÍA'); return falta;
}
if (process.argv[2] === '--estado') process.exit((await estado()).length ? 1 : 0);

// ---------- Publicar ----------
const msg = process.argv.slice(2); if (!msg.length) stop('falta decir qué cambia: node tools/publicar.mjs "Qué cambia"');
if (git('branch', '--show-current') !== 'main') stop('la web sale de la rama main');
tryGit('fetch', '--quiet', 'origin'); if (+(tryGit('rev-list', '--count', 'HEAD..origin/main') || 0)) stop('en GitHub hay cambios que no están en este ordenador. Primero: git pull --ff-only');
const node = (f) => new Promise((ok) => { let out = ''; const p = spawn(process.execPath, [`tools/${f}`], { cwd: root }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (c) => ok({ f, c, out })); });
const built = await node('construir.mjs'); console.log(built.out.trim()); if (built.c) stop('no construye');
for (const t of await Promise.all(['probar_datos.mjs', 'probar_worker.mjs'].map(node))) { console.log(`${t.f}: ${t.out.trim().split('\n').pop()}`); if (t.c) { console.log(t.out); stop('una prueba falla'); } }
git('add', '-A');
// El repositorio es público: ni claves, ni correos personales, ni archivos que GitHub no admite
const PRIVATE = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'una clave privada'], [/\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}/, 'un acceso de GitHub'], [/"d"\s*:\s*"[\w-]{40,}"/, 'la clave de los avisos'], [/[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud|live|proton)\w*\.\w+/i, 'un correo personal'], [/"app":\s*"App TDAH"[^{}]{0,120}"exportedAt"/, 'una copia de los datos de alguien']];
for (const f of git('-c', 'core.quotepath=off', 'diff', '--cached', '--name-only', '--diff-filter=ACMR').split('\n').filter(Boolean)) {
  const full = path.join(root, f), size = fs.statSync(full).size, why = size > 50e6 ? `pesa ${Math.round(size / 1e6)} MB (GitHub avisa desde 50 y rechaza desde 100)` : /\.(webp|png|jpe?g|woff2|mp[34]|webm)$/.test(f) ? '' : PRIVATE.find(([re]) => re.test(fs.readFileSync(full, 'utf8')))?.[1];
  if (why) { git('reset', '--quiet'); stop(`${f}: ${why}. No se ha subido nada`); }
}
const tag = `v${read('src/version.txt').trim()}`, isNew = !tryGit('tag', '--list', tag);
if (git('diff', '--cached', '--name-only')) { if (!isNew && git('diff', '--cached', '--name-only', '--', 'src')) console.log(`OJO: cambia la app y la versión sigue siendo ${tag} (src/version.txt y CHANGELOG)`); git('commit', '--quiet', ...msg.flatMap((m) => ['-m', m])); if (isNew) git('tag', tag); }
try { git('push', '--quiet', 'origin', 'main', ...(isNew && tryGit('tag', '--list', tag) ? [tag] : [])); } catch (e) { stop(`GitHub no ha aceptado la subida: ${String(e.stderr || e).trim().slice(0, 400)}`); }
console.log(`Subido a GitHub: ${git('log', '-1', '--format=%h %s')}`);
for (let i = 0; i < (process.env.ESPERA ?? 24) && mark((await get(WEB)).body.toString('utf8')) !== mark(read('index.html')); i++) await W(10000); // GitHub tarda uno o dos minutos
await estado();
