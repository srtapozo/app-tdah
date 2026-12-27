const m_add = (() => {
const { store } = m_store;
const { today } = m_utils;
const { newTask, itemsForDate } = m_core;
globalThis.__itemsForDate = itemsForDate;
const { msg } = m_messages;
const { openSheet, closeSheet, reg, toast, actions } = m_ui;
const { icon, svg } = m_icons;
const { openTaskEditor, openEventEditor } = m_editors;
const on = (id) => (globalThis.__modOn ? globalThis.__modOn(id) : true);
const route = () => (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'hoy');
const run = (a) => { const f = actions[a]; if (f) f({ dataset: {} }); };
let ctx = {};
// ---- Planificar: un solo punto de entrada con selector de categoría dentro del editor ----
const KINDS = [['tarea', 'Tarea'], ['evento', 'Evento'], ['hogar', 'Hogar'], ['plan', 'Plan'], ['salud', 'Salud']];
const kindOn = (k) => k === 'hogar' ? on('hogar') : k === 'plan' ? on('ocio') : k === 'salud' ? on('salud') : true;
function carryTitle(t) { if (!t) return; const i = document.querySelector('#sheet-root .sheet input[name=title], #sheet-root .sheet input[name=name]'); if (i && !i.value) i.value = t; }
function openKind(kind, title = '') {
  if (kind === 'tarea') openTaskEditor(null, { date: ctx.date, title });
  else if (kind === 'evento') openEventEditor(null, { ...(ctx.date ? { date: ctx.date } : {}), title });
  else if (kind === 'hogar') run('chore.new');
  else if (kind === 'plan') run('plan.new');
  else if (kind === 'salud') run('hl.new');
  setTimeout(() => {
    carryTitle(title);
    const head = document.querySelector('#sheet-root .sheet .sheet-head');
    if (!head || document.querySelector('#sheet-root .pl-kinds')) return;
    const d = document.createElement('div'); d.className = 'chips pl-kinds'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Categoría');
    d.innerHTML = KINDS.filter(([k]) => kindOn(k)).map(([k, l]) => `<button type="button" class="chip-btn ${k === kind ? 'on' : ''}" data-k="${k}">${l}</button>`).join('');
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); if (!b || b.dataset.k === kind) return;
      const inp = document.querySelector('#sheet-root .sheet input[name=title], #sheet-root .sheet input[name=name]');
      const t = inp ? inp.value : '';
      closeSheet(); setTimeout(() => openKind(b.dataset.k, t), 80);
    });
    head.insertAdjacentElement('afterend', d);
  }, 40);
}
// ---- Entradas ----
const E = {
  tarev: ['Tarea o evento', () => icon('agenda'), () => askKind()],
  idea: ['Idea rápida', () => svg('sparkle'), () => ideaSheet()],
  mas: ['Más opciones', () => svg('plus'), () => openBox()],
  planificar: ['Planificar', () => svg('plus'), () => openKind('tarea')],
  aviso: ['Aviso', () => icon('avisos'), () => run('notice.new')],
  bloque: ['Bloque', () => icon('agenda'), () => globalThis.__blockEditor?.(null, 'block')],
  nota: ['Nota', () => svg('notes'), () => run('note.new')],
  estudio: ['Estudio', () => icon('estudio'), () => run('subj.new')],
  gastos: ['Gastos', () => icon('gastos'), () => globalThis.__eris.add('gasto')],
  otros: ['Otra cosa', () => svg('more'), () => openBox(true)],
  media: ['Serie, libro o peli', () => icon('ocio'), () => run('media.new')],
  proyectos: ['Proyectos', () => icon('proyectos'), () => run('proj.new')],
  cocina: ['La nevera', () => icon('cocina'), () => run('rec.new')],
  objetivos: ['Objetivos', () => icon('objetivos'), () => run('goal.new')],
  hogar: ['Hogar', () => icon('hogar'), () => openKind('hogar')],
  salud: ['Salud', () => icon('salud'), () => openKind('salud')],
};
// Todo lo de dinero: gastos, ingresos, pagos, previstos, presupuestos, misiones y deudas
const MONEY = ['gasto', 'ingreso', 'pago', 'previsto', 'presu', 'mision', 'deuda', 'medeben'];
MONEY.forEach((k) => { E[`m_${k}`] = [() => globalThis.__eris.kinds().find(([x]) => x === k)[1], () => svg(`m_${k}`), () => globalThis.__eris.add(k, /^#\/gastos\/estacion/.test(location.hash) ? { sc: 'casa' } : {})]; });
const lab = (id) => (typeof E[id][0] === 'function' ? E[id][0]() : E[id][0]);
// En la pantalla de dinero, el tercer icono cambia con la pestaña
const MONEY_TAB = { radar: 'm_pago', misiones: 'm_mision', gravedad: 'm_deuda' };
const MODOF = { estudio: 'estudio', gastos: 'gastos', media: 'ocio', proyectos: 'proyectos', cocina: 'cocina', objetivos: 'objetivos', hogar: 'hogar', salud: 'salud' };
const ROUTE_ENTRY = { agenda: 'bloque', estudio: 'estudio', gastos: 'gastos', ocio: 'media', proyectos: 'proyectos', cocina: 'cocina', objetivos: 'objetivos', hogar: 'hogar', salud: 'salud' };
const third = (r) => { if (r === 'gastos') return MONEY_TAB[location.hash.split('/')[2]] || 'm_gasto'; if (r === 'bandeja' && location.hash.includes('cuaderno')) return 'nota'; const id = ROUTE_ENTRY[r] || 'aviso'; return (!MODOF[id] || on(MODOF[id])) ? id : 'aviso'; };
const boxIds = (r, th) => ['planificar', 'aviso', 'bloque', 'nota', 'estudio', 'gastos', 'media', 'proyectos', 'cocina', 'objetivos']
  .filter((id) => id !== th && !(id === 'bloque' && r !== 'agenda') && !(id === 'nota' && r === 'agenda') && (!MODOF[id] || on(MODOF[id])));
// ---- Abanico: solo 3 iconos ----
let fan = null;
const closeFan = () => { if (!fan) return; const f = fan; fan = null; document.getElementById('fab')?.classList.remove('open'); f.classList.remove('show'); setTimeout(() => f.remove(), 220); };
function openAdd(c = {}) {
  if (fan) { closeFan(); return; }
  const r = route();
  ctx = { date: c.date === 'today' ? today() : (c.date && c.date !== 'none' ? c.date : (r === 'hoy' && c.date !== 'none' ? today() : null)), route: r };
  const th = third(r); ctx.third = th;
  const ids = ['idea', 'mas', th, ...(r === 'agenda' ? ['tarev'] : [])];
  const big = (id) => id === th || id === 'tarev';
  const fabEl = document.getElementById('fab');
  const rc = fabEl && fabEl.offsetWidth ? fabEl.getBoundingClientRect() : { left: innerWidth - 80, top: innerHeight - 160, width: 60, height: 60 };
  const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
  const el = document.createElement('div');
  el.className = 'add-fan'; el.setAttribute('role', 'menu');
  el.innerHTML = `<div class="af-back"></div><p class="af-cap" aria-live="polite">Toca un icono. Mantén pulsado para ver su nombre.</p>` +
    ids.map((id, i) => { const four = ids.length > 3, ang = (four ? 2 + 30 * i : 6 + 39 * i) * Math.PI / 180, rad = four ? 132 : 100; const dx = Math.round(-rad * Math.cos(ang)), dy = Math.round(-rad * Math.sin(ang)); const ic = E[id][1], l = lab(id);
      return `<button type="button" class="af-item ${big(id) ? 'af-main' : ''}" role="menuitem" data-v="${id}" data-l="${l}" aria-label="${l}" style="left:${cx - 22}px;top:${cy - 22}px;--dx:${dx}px;--dy:${dy}px;--d:${i * 30}ms">${ic()}${big(id) ? `<small>${l}</small>` : ''}</button>`; }).join('');
  document.body.appendChild(el); fan = el; fabEl?.classList.add('on-open'); fabEl?.classList.add('open');
  requestAnimationFrame(() => el.classList.add('show'));
  const cap = el.querySelector('.af-cap'); const hint = cap.textContent;
  let timer = null, held = false;
  el.addEventListener('pointerdown', (e) => { const b = e.target.closest('.af-item'); if (!b) return; held = false; timer = setTimeout(() => { held = true; cap.textContent = b.dataset.l; }, 380); });
  const up = () => { clearTimeout(timer); setTimeout(() => { cap.textContent = hint; }, 900); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('mouseover', (e) => { const b = e.target.closest('.af-item'); if (b) cap.textContent = b.dataset.l; });
  el.addEventListener('mouseout', () => { cap.textContent = hint; });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.af-item');
    if (!b) { closeFan(); return; }
    if (held) { held = false; e.preventDefault(); return; }
    closeFan(); const id = b.dataset.v; setTimeout(() => E[id][2](), 60);
  });
}
// ---- Recuadro con el resto ----
function openBox(all = false) {
  const r = ctx.route || route();
  const ids = r === 'gastos' && !all ? [...MONEY.map((k) => `m_${k}`), 'otros'] : boxIds(r, r === 'gastos' ? 'gastos' : ctx.third);
  const el = document.createElement('div');
  el.className = 'add-box';
  el.innerHTML = `<div class="ab-card" role="dialog" aria-label="Añadir"><p class="ab-title">¿Qué quieres añadir?</p><div class="ab-grid many">${ids.map((id) => `<button type="button" data-v="${id}">${E[id][1]()}<span>${lab(id)}</span></button>`).join('')}</div></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 180); };
  el.addEventListener('click', (e) => {
    const bt = e.target.closest('button[data-v]');
    if (!bt) { if (!e.target.closest('.ab-card')) close(); return; }
    close(); setTimeout(() => E[bt.dataset.v][2](), 60);
  });
}
function askKind() {
  openSheet({ title: '¿Evento o tarea?', size: 'compact', body: '<div class="stack"><button type="button" class="btn primary" data-act="k.tarea">Tarea</button><button type="button" class="btn soft" data-act="k.evento">Evento</button></div>',
    onAction(act) { if (!act.startsWith('k.')) return false; closeSheet(); setTimeout(() => openKind(act.slice(2)), 80); return true; } });
}
function ideaSheet() {
  openSheet({
    title: 'Idea rápida',
    size: 'compact',
    body: '<p class="muted small">Escríbelo tal cual. Ya decidirás cuándo.</p><input name="title" placeholder="¿Qué tienes en mente?" autofocus aria-label="Idea rápida">',
    submit: 'A la Bandeja',
    onSubmit(o) { if (!o.title) return false; newTask({ title: o.title, date: null }); toast(msg('inbox'), { emoji: '📥' }); },
  });
}
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest?.('.step-grip'); if (!g) return;
  const row = g.closest('.step-row'), wrap = row.parentElement; e.preventDefault();
  try { g.setPointerCapture(e.pointerId); } catch (_) {}
  row.classList.add('dragging');
  const move = (ev) => {
    const rows = [...wrap.querySelectorAll(':scope > .step-row')].filter((r) => r !== row);
    let before = null;
    for (const r of rows) { const bb = r.getBoundingClientRect(); if (ev.clientY < bb.top + bb.height / 2) { before = r; break; } }
    if (before) before.before(row); else { const last = rows[rows.length - 1]; if (last) last.after(row); }
  };
  const end = () => { row.classList.remove('dragging'); document.removeEventListener('pointermove', move, true); document.removeEventListener('pointerup', end, true); document.removeEventListener('pointercancel', end, true); };
  document.addEventListener('pointermove', move, true); document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFan(); });
window.addEventListener('hashchange', closeFan);
actions['quick.capture'] = () => openAdd();
reg({ 'add.open'(el) { openAdd({ date: el?.dataset?.date }); } });
globalThis.__openAdd = openAdd;
return { openAdd };
})();

