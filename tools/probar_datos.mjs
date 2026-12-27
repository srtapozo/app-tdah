// Comprueba que nadie pierde nada al sincronizar, traer una copia o cambiar de versión: node tools/probar_datos.mjs
// Cada «móvil» es la parte de datos de la app (src/js) con su propia memoria; el servidor es el de verdad, con una base de datos de mentira.
import fs from 'node:fs'; import vm from 'node:vm'; import { load, env } from './local.mjs';
const root = new URL('../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
const code = ['00_arranque', '01_utils', '02_store', '08_sync'].map((f) => read(`src/js/${f}.js`)).join('\n');
const w = await load('servidor/worker.txt'), e = await env('http://localhost:1/');
let bad = 0; const ok = (name, c, extra = '') => { if (!c) bad++; console.log(`${c ? 'bien ' : 'FALLO'} ${name} ${extra}`); };
function movil(mem = new Map(), src = code) {
  const localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const c = vm.createContext({ localStorage, location: { hostname: 'local', protocol: 'https:' }, navigator: { onLine: true }, document: { addEventListener() {}, hidden: false }, window: { addEventListener() {} }, setTimeout: (f, ms) => setTimeout(f, ms).unref(), clearTimeout, setInterval: () => 0, queueMicrotask, console, crypto, URL, structuredClone, fetch: (u, o) => w.fetch(new Request(`http://local${u}`, o), e) });
  vm.runInContext(`${src}\n;globalThis.out = { store: m_store.store, sync: m_sync, COLLECTIONS: m_store.COLLECTIONS };`, c);
  return { ...c.out, mem, une: async (k) => { c.out.sync.setupSync(k); return c.out.sync.syncNow({ quiet: false }); }, syn: () => c.out.sync.syncNow({ quiet: false }), cierra: () => { c.out.store.saveNow(); return mem; } };
}
// Lo que la app crea sola la primera vez que se abre (30_extra.js y la bienvenida)
const nuevo = (m = movil()) => { for (const t of ['Terminar una tarea', 'Mirar los ajustes', 'Activar un módulo']) m.store.put('tasks', { title: t, status: 'todo', starter: true }); m.store.setSettings({ coins: 10, rt: { mode: 'ritmo' } }); return m; };
const vivido = (n = 60) => { const m = movil(); for (let i = 0; i < n; i++) m.store.put(i % 3 ? 'tasks' : 'notes', { title: `Cosa ${i}`, status: 'todo' }); m.store.setSettings({ name: 'Ana', skin: 'jardin', coins: 340, rt: { mode: 'todo' }, shares: [{ sid: 's1', name: 'Casa', code: 'x' }] }); return m; };
const es = (m) => { const s = m.store.settings; return s.name === 'Ana' && s.skin === 'jardin' && s.coins === 340 && s.rt.mode === 'todo' && s.shares?.length === 1; };
const espera = () => new Promise((r) => setTimeout(r, 6)); // que «lo más reciente» sea de verdad más reciente

let a = vivido(), b; await espera(); await a.une('codigo-numero-uno'); b = nuevo(); await b.une('codigo-numero-uno'); await a.syn();
ok('móvil nuevo con el código: recibe todo', es(b) && b.store.all('tasks').length === 40 && b.store.all('notes').length === 20); ok('el de siempre conserva sus ajustes', es(a)); ok('sin tareas de bienvenida de más', a.store.all('tasks', (t) => t.starter).length === 0);
a = vivido(); await espera(); b = nuevo(); await b.une('codigo-numero-dos'); await a.une('codigo-numero-dos'); await b.syn(); ok('al revés (el nuevo pone el código primero)', es(a) && es(b) && b.store.all('notes').length === 20);
a = vivido(4); await espera(); await a.une('codigo-numero-tres'); b = nuevo(); await b.une('codigo-numero-tres'); await a.syn(); ok('con pocas cosas también', es(a) && es(b));
a = vivido(); b = vivido(); b.store.setSettings({ shares: [{ sid: 's2', name: 'Pareja', code: 'y' }] }); await espera(); a.store.setSettings({ skin: 'espacial' }); await a.une('codigo-numero-cuatro'); await b.une('codigo-numero-cuatro'); await a.syn(); ok('dos móviles con vida: lo más reciente, y los espacios de los dos', [a, b].every((m) => m.store.settings.skin === 'espacial' && m.store.settings.shares.map((x) => x.sid).sort().join() === 's1,s2'), JSON.stringify([a, b].map((m) => m.store.settings.shares.map((x) => x.sid))));
b.sync.disableSync(); b.store.setSettings({ name: 'Ana María' }); await espera(); await b.une('codigo-numero-cuatro'); await a.syn(); ok('desconectar y volver: gana lo último', a.store.settings.name === 'Ana María' && a.store.settings.shares.length === 2);
a = vivido(); await espera(); const copia = JSON.parse(JSON.stringify(a.store.exportJSON())); b = nuevo(); b.store.importJSON(copia); ok('traer una copia a un móvil nuevo', es(b) && b.store.all('tasks').length === 40 && b.store.all('tasks', (t) => t.starter).length === 0); await b.une('codigo-numero-cinco'); const c = nuevo(); await c.une('codigo-numero-cinco'); ok('y lo de la copia se sincroniza', es(c) && c.store.all('notes').length === 20);
a = vivido(); const vieja = JSON.parse(JSON.stringify(a.store.exportJSON())); await espera(); a.store.setSettings({ skin: 'espacial' }); a.store.importJSON(vieja); ok('una copia antigua no pisa lo de ahora', a.store.settings.skin === 'espacial');
// Versiones: una que no conoce los cuadernos y otra que sí
const antigua = code.replace(/\n\s*'notebooks', 'sections', 'dates',\n/, '\n'); if (antigua === code) ok('versión antigua de prueba', false);
a = vivido(); a.store.put('notebooks', { id: 'n1', name: 'Recetas' }); await a.une('codigo-numero-seis'); b = movil(new Map(), antigua); await b.une('codigo-numero-seis'); ok('la antigua no los conoce', !b.COLLECTIONS.includes('notebooks')); b.store.setLocal('sync', { ...b.store.getLocal('sync'), lastSeq: Date.now() + 60000 }); b = movil(b.cierra()); b.sync.startAutoSync(); await new Promise((r) => setTimeout(r, 60)); ok('al actualizar, llegan los cuadernos que no entendía', b.store.all('notebooks').length === 1);
const mem = a.cierra(), atras = movil(mem, antigua); atras.store.put('tasks', { title: 'Otra' }); ok('volver a una versión anterior no borra los cuadernos', movil(atras.cierra()).store.all('notebooks').length === 1);
console.log(bad ? `${bad} FALLOS` : 'TODO BIEN'); process.exit(bad ? 1 : 0);
