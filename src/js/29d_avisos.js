// ===== js/avisos_movil.js · Que los avisos suenen en la app de Android (V3.2) =====
// Muchos móviles cierran las apps y borran sus alarmas para ahorrar batería. Aquí se mira cómo trata este a la app, se abre justo
// la pantalla de ajustes que hace falta y se comprueba con un aviso de verdad. En la web no sale nada de esto.
const m_avisos = (() => {
const { store } = m_store;
const { esc, plural, today, addDays } = m_utils;
const { reg, regChange, openSheet, closeSheet, toast, isSheetOpen } = m_ui;
const { svg } = m_icons;
const read = () => m_movil.state();
const can = () => !!MOVIL?.estado; // una apk anterior a la V3.2 no lo sabe
// Marcas que piden permiso aparte para arrancar solas
const AUTO = /xiaomi|redmi|poco|huawei|honor|oppo|realme|vivo|oneplus/, XIAOMI = /xiaomi|redmi|poco/;
const past = () => store.getLocal('avPasos', {});
const granted = () => m_notify.permission() === 'granted';
const meds = () => store.all('health', (h) => !h.noAlert && h.times?.length).length;

function steps(s = read()) {
  const p = past(), x = XIAOMI.test(s.marca || '');
  return [
    { id: 'avisos', t: 'Permiso para avisarte', d: granted() && s.canal === 0 ? 'Están silenciados en los ajustes del móvil.' : 'Sin él, el móvil no enseña nada.', ok: granted() && s.canal !== 0, b: 'Permitir' },
    { id: 'bateria', t: x ? 'Batería: «Sin restricciones»' : 'Batería sin límites', d: 'Para que el móvil no duerma la app.', ok: !!s.bateria || !!p.bateria, b: 'Abrir', mine: true },
    AUTO.test(s.marca || '') && { id: 'inicio', t: 'Inicio automático', d: 'Busca BrainHouse en la lista y enciéndelo. Sin esto, al cerrar la app se borran sus alarmas.', ok: s.inicio === 1 || !!p.inicio, b: 'Abrir', mine: true },
  ].filter(Boolean);
}
const missing = (s) => steps(s).filter((x) => !x.ok).length;

// ---------- La prueba: un aviso de verdad dentro de un minuto, con la app cerrada ----------
const test = () => store.getLocal('avPrueba');
function result() {
  const t = test(); if (!t) return null;
  const shown = m_movil.got().keys[`pr:${t.at}`];
  if (shown) return shown - t.at > 90000 ? { k: 'tarde', min: Math.round((shown - t.at) / 60000) } : t.open ? { k: 'abierta' } : { k: 'bien' };
  return Date.now() < t.at + 45000 ? { k: 'espera', left: Math.max(0, Math.ceil((t.at - Date.now()) / 1000)) } : { k: 'no' };
}
const SAY = {
  bien: ['✅ Ha sonado a su hora', 'Con la app cerrada. Ya puedes fiarte de los avisos.'],
  abierta: ['Ha sonado, pero con la app abierta', 'Repítela y esta vez ciérrala del todo: es lo que queremos comprobar.'],
  no: ['No ha sonado', 'El móvil la ha frenado. Repasa los pasos de arriba y repite la prueba.'],
};
function testBox() {
  const r = result();
  if (!r) return `<p class="small muted">Te mando un aviso dentro de un minuto. Cierra la app del todo (sácala de las recientes) y espera.</p><button type="button" class="btn primary" data-act="av.test">Probar ahora</button>`;
  if (r.k === 'espera') return `<p><strong>${r.left ? `Suena en <span id="av-left">${r.left}</span> s` : 'Tiene que estar al caer…'}</strong></p><p class="small muted">Cierra ya la app del todo, sacándola de las recientes. Cuando suene, tócalo para volver.</p>`;
  const [t, d] = r.k === 'tarde' ? [`Ha sonado ${plural(r.min, 'minuto', 'minutos')} tarde`, SAY.no[1]] : SAY[r.k];
  return `<p><strong>${t}</strong></p><p class="small muted">${d}</p><button type="button" class="btn ${r.k === 'bien' ? 'ghost' : 'primary'}" data-act="av.test">Repetir la prueba</button>`;
}
function body() {
  const s = read(), l = steps(s), x = XIAOMI.test(s.marca || ''), seen = store.getLocal('avIdo', {});
  return `<p class="muted">Algunos móviles cierran las apps para ahorrar batería y se llevan por delante sus avisos. Se arregla una vez y ya está.</p>
    <ol class="av-steps">${l.map((i, n) => `<li class="${i.ok ? 'ok' : ''}"><span class="av-n">${i.ok ? svg('check') : n + 1}</span><span class="av-t"><strong>${i.t}</strong>${i.ok ? '' : `<small>${i.d}</small>`}</span>
      ${i.ok ? (i.mine ? `<button type="button" class="btn ghost sm" data-act="av.go" data-v="${i.id}" aria-label="Abrir otra vez: ${esc(i.t)}">Ver</button>` : '') : `<span class="av-b"><button type="button" class="btn ${seen[i.id] && i.mine ? 'soft' : 'primary'} sm" data-act="av.go" data-v="${i.id}">${i.b}</button>${seen[i.id] && i.mine ? `<button type="button" class="btn primary sm" data-act="av.ok" data-v="${i.id}">Ya está</button>` : ''}</span>`}</li>`).join('')}</ol>
    ${s.frenada ? '<p class="hint-card">El móvil tiene esta app como <strong>restringida</strong>. En «Batería», cámbialo.</p>' : ''}
    <section class="av-test"><h3>La prueba de verdad</h3>${testBox()}</section>
    ${x ? `<details class="howto"><summary class="small">¿No encuentras alguna pantalla?</summary><p class="small">Está todo junto en la ficha de la app: mantén pulsado el icono de BrainHouse en la pantalla de inicio y toca <strong>Información de la aplicación</strong>. Ahí están <strong>Inicio automático</strong> y <strong>Ahorro de batería</strong>. En <strong>Notificaciones</strong>, enciende también <strong>Flotantes</strong> y <strong>Pantalla de bloqueo</strong> para verlas sin buscar.</p><button type="button" class="btn soft sm" data-act="av.go" data-v="ficha">Abrir la ficha</button></details>` : ''}`;
}
let timer = 0;
const isOpen = () => !!document.querySelector('.av-steps');
function repaint() { const b = document.querySelector('.sheet-body:has(.av-steps)'); if (b) { const y = b.scrollTop; b.innerHTML = body(); b.scrollTop = y; } }
function openGuide() {
  if (!can()) { openSheet({ title: 'Que los avisos suenen', body: `<p>${OLD}</p>` }); return; }
  openSheet({ title: 'Que los avisos suenen', body: body() });
  clearInterval(timer);
  timer = setInterval(() => {
    if (!isOpen()) { clearInterval(timer); return; }
    const r = result(), e = document.getElementById('av-left');
    if (e && r?.k === 'espera' && r.left) e.textContent = r.left; else if (r && r.k !== last) repaint();
    last = r?.k;
  }, 1000);
}
let last = '';
const OLD = 'En muchos móviles los avisos fallaban con la app cerrada. Está arreglado en la última versión de la app de Android: instálala encima de esta, sin quitarla, y no pierdes nada.';

// ---------- En Hoy, arriba: solo si hay algo que arreglar ----------
const box = (t, d, btns) => `<section class="card av-card"><p class="eyebrow">Avisos</p><h2>${t}</h2><p>${d}</p><div class="quick-row">${btns}</div></section>`;
const later = '<button type="button" class="btn ghost sm" data-act="av.later">Ahora no</button>';
function card() {
  if (!MOVIL) return '';
  const r = result(), t = test();
  if (r && r.k !== 'espera' && !t.seen) return box(r.k === 'tarde' ? `La prueba ha sonado ${plural(r.min, 'minuto', 'minutos')} tarde` : r.k === 'bien' ? 'La prueba ha sonado a su hora' : SAY[r.k][0], r.k === 'tarde' ? SAY.no[1] : SAY[r.k][1], r.k === 'bien' ? '<button type="button" class="btn primary sm" data-act="av.seen">Perfecto</button>' : '<button type="button" class="btn primary sm" data-act="av.open">Ver los pasos</button>');
  if ((store.getLocal('avLuego') || '') > today()) return '';
  const n = meds(), what = n ? 'Ahora mismo no te avisaría ni de la medicación.' : 'Ahora mismo no puede recordarte nada.';
  if (!granted()) return store.getLocal('notifNo') && !n ? '' : box('Los avisos están apagados en este móvil', what, `<button type="button" class="btn primary sm" data-act="av.on">Activarlos</button>${later}`);
  if (!can()) return box('Hay una app nueva para los avisos', OLD, later);
  const s = read();
  if (s.tarde) return box(`Tu móvil ha frenado ${plural(s.tarde, 'aviso', 'avisos')}`, 'Han salido tarde, al abrir la app. Se arregla en un momento.', `<button type="button" class="btn primary sm" data-act="av.open">Arreglarlo</button>${later}`);
  const q = missing(s);
  return q ? box('Que suenen con la app cerrada', `${q === 1 ? 'Falta un ajuste' : `Faltan ${q} ajustes`} del móvil. Te abro cada uno y luego lo probamos.`, `<button type="button" class="btn primary sm" data-act="av.open">Vamos</button>${later}`) : '';
}
// En Personalización › Avisos
function settings() {
  if (!can()) return `<p class="hint-card">${OLD}</p>`;
  const s = read(), q = missing(s);
  return `<p class="small muted push-line">${granted() ? `El móvil los enseña a su hora, aunque la app esté cerrada y sin internet.${s.puestas ? ` Tiene ${plural(s.puestas, 'alarma puesta', 'alarmas puestas')}.` : ''} Abre la app al menos una vez a la semana, para que apunte los siguientes.` : 'Aún no puede avisarte.'}</p>
    <button type="button" class="btn ${q ? 'primary' : 'soft'} sm" data-act="av.open">${q ? `Que suenen: ${plural(q, 'ajuste pendiente', 'ajustes pendientes')}` : 'Comprobar que suenan'}</button>
    <label class="toggle"><input type="checkbox" data-change="av.clock" ${s.despertador ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">La medicación, como un despertador<small>Es lo que el móvil menos retrasa. Verás arriba el iconito de una alarma.</small></span></label>`;
}

reg({
  'av.open'() { openGuide(); },
  async 'av.on'() { const ok = await m_notify.requestPermission(); store.emit({ ui: true }); if (ok && can() && missing(read())) openGuide(); },
  async 'av.go'(el) {
    const v = el.dataset.v; store.setLocal('avIdo', { ...store.getLocal('avIdo', {}), [v]: 1 }, { silent: true });
    if (v === 'avisos' && !granted()) { await m_notify.requestPermission(); repaint(); store.emit({ ui: true }); return; }
    MOVIL.ajuste(v); setTimeout(repaint, 400);
  },
  'av.ok'(el) { store.setLocal('avPasos', { ...past(), [el.dataset.v]: 1 }, { silent: true }); repaint(); store.emit({ ui: true }); },
  'av.test'() {
    if (!granted()) { toast('Antes hace falta el permiso para avisarte.', { emoji: '🔔' }); return; }
    store.setLocal('avPrueba', { at: Date.now() + 60000 }, { silent: true }); MOVIL.olvidarTarde(); m_notify.sendNow(); last = ''; repaint();
  },
  'av.seen'() { store.setLocal('avPrueba', { ...test(), seen: 1 }, { silent: true }); store.emit({ ui: true }); },
  'av.later'() { store.setLocal('avLuego', addDays(today(), 3), { silent: true }); store.emit({ ui: true }); toast('Vale. También está en Personalización › Avisos.'); },
});
regChange({ 'av.clock'(el) { MOVIL.despertador(el.checked); toast(el.checked ? 'La medicación irá como un despertador.' : 'La medicación irá como los demás avisos.', { emoji: '💊' }); } });

if (MOVIL) {
  // Al volver de los ajustes del móvil, o de la prueba
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (isOpen()) repaint(); else if (test() && !test().seen && !isSheetOpen()) store.emit({ ui: true }); });
  // Si suena con la app delante, no demuestra nada
  setInterval(() => { const t = test(); if (t && !t.open && !document.hidden && Date.now() >= t.at && Date.now() < t.at + 3000) store.setLocal('avPrueba', { ...t, open: 1 }, { silent: true }); }, 1000);
}
return { card, settings, openGuide, steps, missing };
})();
