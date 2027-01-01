// La app en un solo archivo, para pasársela a alguien: node tools/archivo.mjs [carpeta para capturas]
//   construye, la abre suelta como lo haría un móvil (Edge o Chrome ocultos, sin tocar internet)
//   y la deja en «para probar/» con su versión en el nombre. Esa carpeta no se sube a GitHub
import { execFileSync, spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { cloudflare, load, env } from './local.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), shots = process.argv[2] && path.resolve(process.argv[2]), W = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = [process.env.NAVEGADOR, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((f) => f && fs.existsSync(f));
if (!browser) { console.log('PARADO: para probarlo hace falta Edge o Chrome (o decir dónde está, con la variable NAVEGADOR)'); process.exit(1); }
console.log(execFileSync(process.execPath, ['tools/construir.mjs'], { cwd: root }).toString().trim());
const file = path.join(root, 'App-TDAH.html'), url = pathToFileURL(file).href, bad = [], check = (ok, what) => { console.log(`${ok ? 'bien ' : 'FALLA'} ${what}`); if (!ok) bad.push(what); };

// ---------- Navegador oculto y servidor de mentira ----------
const server = cloudflare(await load('servidor/worker.txt'), await env('')), SERVER = await new Promise((r) => { server.listen(0, () => r(`http://localhost:${server.address().port}`)); });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'app-tdah-')), port = 9400 + Math.floor(Math.random() * 500);
const app = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', '--mute-audio', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
const end = async (code) => { app.kill(); server.close(); await W(300); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} process.exit(code); };
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, (x) => { console.log('PARADO:', x.message); end(1); });
setTimeout(() => { console.log('PARADO: tarda demasiado'); end(1); }, 55000);
let info; for (let i = 0; i < 60 && !info; i++) { await W(200); info = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(info.webSocketDebuggerUrl), waiting = new Map(), events = []; let n = 0; await new Promise((r) => { ws.onopen = r; });
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (!d.id) { events.push(d); return; } const [yes, no] = waiting.get(d.id); d.error ? no(new Error(d.error.message)) : yes(d.result); };
const cdp = (method, params = {}, sessionId) => new Promise((yes, no) => { waiting.set(++n, [yes, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

// Un móvil nuevo (390 × 844, táctil, con sus propios datos) que abre el archivo
async function phone(before = '') {
  const { browserContextId } = await cdp('Target.createBrowserContext'), { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  for (const d of ['Page', 'Runtime', 'Network', 'Log']) await cdp(`${d}.enable`, {}, s);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, s); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true }, s);
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.__TDAH_SERVER = '${SERVER}'; ${before}` }, s);
  const p = {
    open: async () => { await cdp('Page.navigate', { url }, s); await W(700); },
    run: async (code) => { const r = await cdp('Runtime.evaluate', { expression: `(async () => { const W = (ms) => new Promise((r) => setTimeout(r, ms)), { store } = m_store; ${code} })()`, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    shot: async (name) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, `${name}.png`), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')); } },
    errors: () => events.filter((e) => e.sessionId === s && (e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'))).map((e) => (e.params.exceptionDetails?.exception?.description || e.params.exceptionDetails?.text || `${e.params.entry.text} ${e.params.entry.url || ''}`).split('\n')[0].slice(0, 180)),
    outside: () => events.filter((e) => e.sessionId === s && e.method === 'Network.requestWillBeSent').map((e) => e.params.request.url).filter((u) => u !== url && !/^(data|blob):/.test(u) && !u.startsWith(SERVER)),
  };
  await p.open(); return p;
}
const ROUTES = 'hoy,hoy/ayer,inicio,agenda,avisos,bandeja,bandeja/cuaderno,crono,archivo,hogar,cocina,cocina/recetas,cocina/despensa,cocina/compra,gastos,gastos/radar,gastos/misiones,gastos/movimientos,salud,ejercicio,estudio,proyectos,objetivos,gente,gente/amigos,gente/pareja,gente/pareja/mensajitos,gente/pareja/hitos,ocio,ocio/planes,donde,donde/muebles,compartido,rescate,perfil,ajustes'.split(',');
const tour = `const mal = []; for (const r of ${JSON.stringify(ROUTES)}) { location.hash = '#/' + r; await W(90); if (document.querySelector('#view').innerText.trim().length < 20) mal.push(r + ' sale vacía'); if (document.documentElement.scrollWidth > innerWidth + 1) mal.push(r + ' se sale de ancho'); }`;
const clean = (p, mal) => { const all = [...mal, ...p.errors(), ...p.outside().map((u) => `pide ${u}`)]; return all.length ? `: ${all.slice(0, 4).join(' · ')}` : ''; };

// ---------- Pruebas (a la vez, cada una en su móvil) ----------
const skin = async (id, name) => {
  const p = await phone(), r = await p.run(`m_ui.closeSheet(); store.setSettings({ skin: '${id}', eris: ${id === 'espacial'} }); m_sample.loadSample(); await W(300); ${tour}
    const pics = new Set([...document.querySelector('style').textContent.matchAll(/url\\((data:image\\/webp;base64,[^)]+)\\)/g)].map((m) => m[1])); let ok = 0; for (const u of pics) { const i = new Image(); i.src = u; try { await i.decode(); ok++; } catch {} }
    const [type] = document.fonts; await type?.load(); if (!pics.size || ok < pics.size) mal.push('imágenes: ' + ok + ' de ' + pics.size); if (type?.status !== 'loaded') mal.push('falta la letra manuscrita'); location.hash = '#/hoy'; await W(500); return mal;`);
  await p.shot(id); const c = clean(p, r); check(!c, `${name}: ${ROUTES.length} pantallas, con sus imágenes y su letra${c}`);
};
const keeps = async () => {
  const p = await phone(); await p.run(`store.put('tasks', { title: 'Se queda', status: 'todo', date: m_utils.today(), steps: [], reminders: [] }); store.saveNow();`); await p.open();
  check(await p.run(`return store.all('tasks').some((t) => t.title === 'Se queda');`), 'lo apuntado sigue ahí al volver a abrir el archivo');
};
const syncs = async () => {
  const code = 'prueba-luna-tortuga', [a, b] = await Promise.all([phone(), phone()]);
  await a.run(`store.put('tasks', { title: 'Viaja', status: 'todo', date: m_utils.today(), steps: [], reminders: [] }); m_sync.setupSync('${code}'); await m_sync.syncNow({ quiet: false });`);
  await b.run(`m_sync.setupSync('${code}'); await m_sync.syncNow({ quiet: false });`); check(await b.run(`return store.all('tasks').some((t) => t.title === 'Viaja');`), 'sincroniza con otro móvil');
};
const locked = async () => { // Chrome en Android puede abrir los archivos sin dejar guardar ni usar el receptor de avisos
  const no = "{ get() { throw new DOMException('Access is denied for this document.', 'SecurityError'); } }", p = await phone(`Object.defineProperty(window, 'localStorage', ${no}); Object.defineProperty(Navigator.prototype, 'serviceWorker', ${no});`);
  const start = await p.run(`return !/^Cargando/.test(document.querySelector('#view').innerText.trim());`); for (let i = 0; i < 20 && !await p.run(`return !!document.querySelector('.sheet');`); i++) await W(250); await p.shot('sin_guardar'); const told = await p.run(`return !!document.querySelector('.sheet .hint-card a[href*="github.io"]');`), mal = await p.run(`m_ui.closeSheet(); ${tour} return mal;`), c = clean(p, mal);
  check(start && told && !c, `si el móvil no deja guardar, arranca igual y lo dice${start ? '' : ': se queda en «Cargando…»'}${told ? '' : ': no lo dice'}${c}`);
};
await Promise.all([skin('clasica', 'Clásica'), skin('espacial', 'Espacial'), skin('jardin', 'Jardín'), skin('griega', 'Griega'), keeps(), syncs(), locked()]);
if (bad.length) { console.log(`${bad.length} COSAS FALLAN. No se ha dejado ningún archivo`); await end(1); }
const version = fs.readFileSync(path.join(root, 'src/version.txt'), 'utf8').trim(), out = path.join(root, 'para probar', `BrainHouse-V${version.replaceAll('.', '_')}.html`);
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.copyFileSync(file, out); console.log(`LISTO: ${path.relative(root, out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`); await end(0);
