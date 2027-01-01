// ===== js/widget.js =====
// Los widgets de la app de Android (V2.77, tools/android). Aquí se prepara lo que enseñan: las cosas de siete días y el aspecto de cada hora.
// El móvil elige qué toca (Toca.java) y lo pinta (Widget.java), también con la app cerrada. Con la apk anterior o en la web no hace nada.
const m_widget = (() => {
const { store } = m_store, { today, addDays, at, dateStr, debounce, toMin } = m_utils, { itemsForDate, todayPlan, healthKind, day } = m_core;
const on = () => !!MOVIL && typeof MOVIL.widget === 'function';

// ---------- Qué hay cada día ----------
// Sin dinero, sin preguntas y sin lo que ya sale en su propio sitio. De salud, el nombre de la medicación no se ve si no se pide (`widgetSalud`)
const KINDS = ['task', 'step', 'event', 'cal', 'study', 'exam', 'review', 'plan', 'pstep', 'chore', 'health'];
const PAGE = { event: '#/agenda', cal: '#/agenda', plan: '#/agenda', pstep: '#/agenda', study: '#/estudio', exam: '#/estudio', review: '#/estudio', health: '#/salud' };
function item(i, d) {
  const t = i.time || '', start = t ? at(d, t) : 0, o = { d, at: start, fin: start && i.duration ? start + i.duration * 60000 : 0, h: t, t: i.title, u: PAGE[i.kind] || '#/hoy' };
  if (i.kind === 'task' && !i.shared) Object.assign(o, { k: `t:${i.ref.id}:${d}:${t}|0`, m: [`t:${i.ref.id}:`, `sp:${i.ref.id}:`], b: 'Hecha' });
  else if (i.kind === 'step') Object.assign(o, { k: `sp:${i.ref.id}:${i.step.id}:${d}:${t}|0`, m: [`sp:${i.ref.id}:${i.step.id}:`], b: 'Hecho' });
  else if (i.kind === 'health') {
    const k = healthKind(i.ref), h = i.ref, hide = !store.settings.widgetSalud && ['medicacion', 'compra', 'cita'].includes(k);
    Object.assign(o, { s: 1, k: `h:${h.id}:${d}:${t}|0`, m: [h.one === true ? `h:${h.id}:${d}:` : `h:${h.id}:${d}:${t}|`], b: k === 'medicacion' ? 'Tomada' : 'Hecho', ...(hide && { t: k === 'medicacion' ? `Toma de las ${t}` : k === 'compra' ? 'Recado de la farmacia' : 'Cita de salud' }) });
  }
  return o;
}
function things() {
  const out = [], plan = todayPlan(), order = [plan.now, ...plan.rest].filter(Boolean).map((t) => t.id), saving = !!day()?.battery;
  for (let n = 0; n < 7; n++) {
    const d = addDays(today(), n), rank = (i) => { const q = i.kind === 'task' ? order.indexOf(i.ref.id) : -1; return q < 0 ? 999 : q; };
    let l = itemsForDate(d).filter((i) => !i.done && !i.shared && KINDS.includes(i.kind) && i.title);
    if (!n && saving) l = l.filter((i) => i.kind === 'health' || i.kind === 'event' || (i.kind === 'task' && (i.ref.basic || (day().keep || []).includes(i.ref.id)))); // en ahorro, solo lo esencial
    if (!n) l = l.map((i, k) => [i, k]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
    out.push(...l.slice(0, 40).map((i) => item(i, d)));
  }
  return out;
}

// ---------- Con qué aspecto, según la temática y la hora ----------
// [desde qué hora, clase del CSS con el dibujo, por dónde se recorta]
const ART = {
  rincon: [[0, 'win-noche', 0.25, 0.7], [7, 'win-dia', 0.25, 0.7], [18, 'win-tarde', 0.25, 0.7], [21, 'win-noche', 0.25, 0.7]],
  vid: [[0, 'vid-h'], [7, 'vid-a'], [9, 'vid-b'], [11.5, 'vid-c'], [14, 'vid-d'], [16.5, 'vid-e'], [19, 'vid-f'], [21, 'vid-g'], [22.5, 'vid-h']],
  griega: [[0, 'wi-griega_noche', 0.74], [6, 'wi-griega_alba', 0.2], [9, 'wi-griega_dia', 0.34], [16, 'wi-griega_tarde', 0.53], [18.5, 'wi-griega_ocaso', 0.67], [21.5, 'wi-griega_noche', 0.74]],
  jardin: [[0, 'wi-jardin_noche', 0.24], [6, 'wi-jardin_alba', 0.24], [9, 'wi-jardin_dia', 0.24], [18, 'wi-jardin_tarde', 0.24], [21, 'wi-jardin_noche', 0.24]],
  espacial: [[0, 'wi-espacial_noche', 0.62, 0.38], [6.5, 'wi-espacial_alba', 0.34, 0.42], [11.2, 'wi-espacial_dia', 0.44, 0.38], [17.5, 'wi-espacial_ocaso', 0.66, 0.42], [21, 'wi-espacial_noche', 0.62, 0.38]],
};
const SHIP = { 'wi-espacial_noche': [0.5, 0.4], 'wi-espacial_alba': [0.44, 0.26], 'wi-espacial_dia': [0.33, 0.46], 'wi-espacial_ocaso': [0.56, 0.3] }; // dónde va tu nave en cada cielo
const style = (cls) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = 'position:absolute;width:0;height:0'; document.body.append(e); const u = getComputedStyle(e).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1] || ''; e.remove(); return u; };
const stamp = (u) => (u.match(/\?v=(\w+)/)?.[1] || 'V__VERSION__'.replace(/\W/g, '')).slice(0, 12);
const ship = () => { const c = globalThis.__hangar?.() || {}; return [c.hull, c.fins, c.trail].join('').replace(/\W/g, ''); };
const nameOf = (cls) => `${cls}-${stamp(style(cls))}${SHIP[cls] ? `-${ship()}` : ''}`;
function look(skin) {
  const s = store.settings, vid = skin === 'clasica' && m_theme.back() === 'vidrieras', pal = m_theme.palette(), dark = matchMedia('(prefers-color-scheme: dark)').matches;
  // De noche: siempre, nunca o de nueve a siete, igual que en la app
  const night = vid ? (pal === 'noche' ? true : null) : skin === 'griega' ? (s.greekLight === 'dia' ? false : s.greekLight === 'noche' || dark ? true : null) : skin === 'jardin' ? s.gardenLight === 'noche' || (s.gardenLight !== 'dia' && dark) : false;
  const art = ART[vid ? 'vid' : skin === 'clasica' ? 'rincon' : skin], base = vid ? 'vid' : skin === 'clasica' ? pal : skin, last = (l, h) => l.filter((x) => x[0] <= h).at(-1);
  const hours = [...new Set([...art.map((x) => x[0]), ...(night === null ? [7, 21] : [])])].sort((a, b) => a - b);
  return { horas: hours.map((h) => { const [, cls, x = 0.5, y = 0.5] = last(art, h), n = night === null ? h < 7 || h >= 21 : night; return { h, i: nameOf(cls), cls, x, y, c: WIDGET_COL[n && WIDGET_COL[`${base}-noche`] ? `${base}-noche` : base], ...((skin === 'griega' || skin === 'jardin') && { serif: 1 }), ...(skin === 'espacial' && { cuadro: 1 }), ...(skin === 'griega' && { arriba: 1 }) }; }) };
}
const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
async function picture(cls) {
  const im = await load(style(cls)), k = Math.min(1, 720 / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
  if (SHIP[cls]) try { // tu nave, la del Hangar, con su estela
    const h = globalThis.__hangar(), nave = await load(await m_espacio.paint(h)), fire = await load(style('wi-estelas')), w = c.width * 0.15, tall = w * 450 / 264, n = Math.max(0, ['fuego', 'arco', 'polvo', 'galaxia'].indexOf(h.trail)), [x, y] = SHIP[cls];
    g.translate(c.width * x, c.height * y); g.rotate(1.2); g.drawImage(fire, (n * fire.width) / 4, 0, fire.width / 4, fire.height, -w / 2 + w * 0.158, -tall / 2 + tall * 0.906, w * 0.684, tall * 0.871); g.drawImage(nave, -w / 2, -tall / 2, w, tall);
  } catch {}
  return c.toDataURL('image/webp', 0.86).split(',')[1];
}

// Desde qué hora pregunta por iniciar y por terminar el día: las de sus recordatorios (Ajustes › Avisos). Apagado el recordatorio, tampoco sale aquí
function dayAsk() {
  const s = store.settings, a = toMin(s.remStartAt || '08:30'), b = toMin(s.remEndAt || '21:30');
  return { abre: s.remStartOn === false ? -1 : Math.min(a, toMin(s.dayStart || '08:00')) / 60, cierra: s.remEndOn === false ? -1 : (b < 15 * 60 ? 23 * 60 : b) / 60 };
}

// ---------- Al móvil ----------
let sent = '', going = false, again = false;
async function send(force) {
  if (!on()) return; if (going) { again = true; return; } going = true;
  try {
    const dias = {}, aspectos = {}; for (let n = 0; n < 7; n++) { const d = addDays(today(), n), sk = m_theme.daily() && n ? m_theme.drawn(d) : m_theme.skin(); dias[d] = sk; aspectos[sk] ||= look(sk); }
    const cls = new Map(Object.values(aspectos).flatMap((a) => a.horas.map((x) => [x.i, x.cls]))), need = JSON.parse(MOVIL.widgetFaltan(JSON.stringify([...cls.keys()])) || '[]');
    for (const i of need) try { MOVIL.widgetImagen(i, await picture(cls.get(i))); } catch {}
    Object.values(aspectos).forEach((a) => a.horas.forEach((x) => delete x.cls));
    const json = JSON.stringify({ dias, ultimo: dias[today()], aspectos, cosas: things(), ini: toMin(store.settings.dayStart || '08:00') / 60, fin: toMin(store.settings.dayEnd || '23:00') / 60, acabado: day()?.end ? today() : '', empezado: day()?.started ? today() : '', ...dayAsk() }); if (force === true || need.length || json !== sent) { if (MOVIL.widget(json)) sent = json; }
  } catch (e) { console.warn('widget', e); } finally { going = false; if (again) { again = false; soon(); } }
}
const soon = debounce(send, 1200);
// Lo que se marcó en el widget con la app cerrada, con el día en que se marcó
async function collect() {
  if (!on()) return; let l = []; try { l = JSON.parse(MOVIL.widgetHechos() || '[]'); } catch {}
  if (!l.length) return;
  let n = 0; for (const x of l) try { if (globalThis.__notifDone(x.k, { day: dateStr(new Date(x.at)), quiet: true })) n++; } catch (e) { console.warn('widget', e); }
  await send(true); MOVIL.widgetApuntados(JSON.stringify(l.map((x) => x.k)));
  if (n) m_ui.toast(n === 1 ? 'Apuntado lo que marcaste en el widget.' : `Apuntadas las ${n} cosas que marcaste en el widget.`, { emoji: '✅' });
}
function start() {
  if (!on()) return;
  collect(); setTimeout(send, 1500); store.on(() => soon());
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  globalThis.__movilVuelve = () => { collect(); soon(); };
}
m_ui.reg({ 'widget.add'(el) { if (!MOVIL.widgetPoner(el.dataset.v === '1')) m_ui.toast('Tu móvil no deja ponerlo desde aquí: mantén pulsada la pantalla de inicio y elige Widgets.', { ms: 7000 }); } });
// En Ajustes › Avisos, solo dentro de la app de Android
const settings = () => (!MOVIL ? '' : !on() ? '<p class="small muted">Para tenerlo, instala la última versión de la app de Android.</p>' : `<p class="small muted">Van con tu temática y cambian con la hora. <strong>Ahora toca</strong> enseña una sola cosa y la puedes marcar desde ahí; por la mañana te deja iniciar el día y por la noche, terminarlo. El pequeño tiene dos botones: apuntar y Rescate.</p>
  <div class="quick-row"><button type="button" class="btn soft sm" data-act="widget.add" data-v="1">Poner «Ahora toca»</button><button type="button" class="btn soft sm" data-act="widget.add" data-v="0">Poner el pequeño</button></div>
  <label class="toggle"><input type="checkbox" data-change="set.bool" data-k="widgetSalud" ${store.settings.widgetSalud ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Enseñar los nombres de salud<small>Si no, pone «Toma de las 14:00», sin decir qué es</small></span></label>`);
return { start, settings, on };
})();
