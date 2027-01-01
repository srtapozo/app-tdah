// Dibujos y colores del widget de Android, sacados de la propia app: node tools/widget/pintar.mjs   (necesita Playwright)
// Escribe src/img/wi_*.webp y src/js/40a_widget.js. Volver a pasarlo si cambia la cabecera de Hoy o los colores de una temática.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright');
const src = fs.readFileSync(path.join(root, 'App-TDAH.html'), 'utf8'), b = await chromium.launch(), OUT = {};
async function open(skin, set, h) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 1000 }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage(), d = new Date(2027, 3, 15, Math.floor(h), (h % 1) * 60);
  await p.clock.install({ time: d }); await p.route('**/*', (r) => (r.request().url() === 'https://app.test/' ? r.fulfill({ body: src, contentType: 'text/html; charset=utf-8' }) : r.abort()));
  await p.goto('https://app.test/#/hoy'); await p.clock.runFor(1500); await p.evaluate(([skin, set]) => { m_store.store.setSettings({ skin, eris: skin === 'espacial', ...set }); m_ui.closeSheet(); m_theme.applyAppearance(); m_store.store.emit({ ui: true }); }, [skin, set]); await p.clock.runFor(6000); return p;
}
const KEYS = ['surface', 'text', 'muted', 'primary', 'primary-ink', 'primary-soft', 'fab', 'fab-ink'];
for (const [id, skin, set, h] of [['bosque', 'clasica', { theme: 'bosque' }, 12], ['lavanda', 'clasica', { theme: 'lavanda' }, 12], ['noche', 'clasica', { theme: 'noche' }, 12], ['vid', 'clasica', { theme: 'bosque', bg: 'vidrieras' }, 12], ['vid-noche', 'clasica', { theme: 'bosque', bg: 'vidrieras' }, 23],
  ['griega', 'griega', {}, 12], ['griega-noche', 'griega', {}, 23], ['espacial', 'espacial', {}, 12], ['jardin', 'jardin', {}, 12], ['jardin-noche', 'jardin', { gardenLight: 'noche' }, 23]]) {
  const p = await open(skin, set, h);
  OUT[id] = await p.evaluate((ks) => { const c = getComputedStyle(document.body), x = document.createElement('canvas').getContext('2d'); return ks.map((k) => { x.fillStyle = '#000'; x.fillStyle = c.getPropertyValue(`--${k}`).trim(); return x.fillStyle; }); }, KEYS); await p.close();
}
const SHOT = { griega: ['.ody', '.ody .page-head{visibility:hidden}.ody-foot{display:none!important}.ody{border-radius:0!important;margin:0!important}', [['alba', 7.3], ['dia', 12.6], ['tarde', 17], ['ocaso', 20], ['noche', 22.5]]],
  jardin: ['.g-scene', '.g-scene{border-radius:0!important}', [['alba', 7.5], ['dia', 12.5], ['tarde', 19], ['noche', 22]]],
  espacial: ['.orb', '.orb>*:not(.orb-l){visibility:hidden}', [['alba', 8.8], ['dia', 14], ['ocaso', 19.7], ['noche', 23]]] };
for (const [skin, [sel, css, hours]] of Object.entries(SHOT)) for (const [ph, h] of hours) {
  const p = await open(skin, {}, h); await p.addStyleTag({ content: `${css}.topbar,.toast,.fab,.nav,.g-petals{display:none!important}*{animation-play-state:paused!important}` }); await p.waitForTimeout(500);
  const png = (await p.locator(sel).first().screenshot()).toString('base64'), web = await p.evaluate(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const m = 1.5, c = document.createElement('canvas'); c.width = i.width - 2 * m; c.height = i.height - 2 * m; c.getContext('2d').drawImage(i, -m, -m); return c.toDataURL('image/webp', .8).split(',')[1]; }, png);
  fs.writeFileSync(path.join(root, `src/img/wi_${skin}_${ph}.webp`), Buffer.from(web, 'base64')); await p.close();
}
await b.close();
fs.writeFileSync(path.join(root, 'src/js/40a_widget.js'), `// Lo escribe tools/widget/pintar.mjs: no se edita a mano. Colores del widget por aspecto: panel, texto, suave, botón, su texto, botón suave, «+» y su signo
const WIDGET_COL = ${JSON.stringify(OUT, null, 1).replace(/\[\n\s+/g, '[').replace(/,\n\s{2,}/g, ', ').replace(/\n\s+\]/g, ']')};
`);
