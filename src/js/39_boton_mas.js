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
const kindOn = (k) => k === 'hogar' ? on('hogar') : k === 'plan' ? on('gente') || on('ocio') : k === 'salud' ? on('salud') : true;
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
// ---- Entradas: [nombre, icono, qué abre] ----
const parts = () => location.hash.replace(/^#\/?/, '').split('?')[0].split('/');
const focusIn = (id, hash) => { if (!document.getElementById(id) && hash) location.hash = hash; setTimeout(() => document.getElementById(id)?.focus(), 120); };
const E = {
  tareahoy: ['Tarea para hoy', () => svg('check'), () => { ctx.date = today(); openKind('tarea'); }],
  tarev: ['Tarea o evento', () => icon('agenda'), () => openKind('tarea')],
  idea: ['Idea rápida', () => svg('sparkle'), () => ideaSheet()],
  mas: ['Más opciones', () => svg('more'), () => openBox()],
  planificar: ['Tarea o evento', () => svg('check'), () => openKind('tarea')],
  aviso: ['Aviso', () => icon('avisos'), () => actions['notice.new']?.({ dataset: ctx.route === 'agenda' && ctx.date ? { date: ctx.date } : {} })],
  bloque: ['Bloque', () => icon('agenda'), () => globalThis.__blockEditor?.(null, 'block')],
  dias: ['Bloquear días', () => icon('agenda'), () => run('day.block')],
  nota: ['Nota', () => svg('notes'), () => run('note.new')],
  estudio: ['Asignatura', () => icon('estudio'), () => run('subj.new')],
  tema: ['Tema', () => svg('list'), () => focusIn('topic-in', `#/estudio/${parts()[1]}/temas`)],
  gastos: ['Gasto', () => icon('gastos'), () => globalThis.__eris.add('gasto')],
  otros: ['Otra cosa', () => svg('more'), () => openBox(true)],
  media: ['Serie, película, anime, libro o juego', () => icon('ocio'), () => run('media.new')],
  plan: ['Plan', () => svg('heart'), () => run('plan.new')],
  proyectos: ['Proyecto', () => icon('proyectos'), () => run('proj.new')],
  paso: ['Siguiente paso', () => svg('list'), () => focusIn('proj-step')],
  cocina: ['Receta', () => svg('notes'), () => run('rec.new')],
  comida: ['Comida', () => icon('cocina'), () => run('menu.next')],
  producto: ['Producto', () => icon('archivo'), () => { if (document.getElementById('pantry-in')?.closest('form').hidden) run('pa.add'); else focusIn('pantry-in'); }],
  compra: ['Añadir a la compra', () => svg('compra'), () => { if (parts()[1] !== 'compra' || parts()[0] !== 'cocina') location.hash = '#/cocina/compra'; setTimeout(() => run('shop.focus'), 120); }],
  objetivos: ['Objetivo', () => icon('objetivos'), () => run('goal.new')],
  hogar: ['Tarea de casa', () => icon('hogar'), () => openKind('hogar')],
  salud: ['Recordatorio de salud', () => icon('salud'), () => openKind('salud')],
  sesion: ['Sesión', () => icon('ejercicio'), () => run('ex.new')],
  persona: ['Persona', () => icon('gente'), () => run('gt.new')],
  guardado: ['He guardado algo', () => icon('donde'), () => run('dp.open')],
  quedada: ['Plan con amigos', () => svg('heart'), () => run('fr.free')],
  cita: ['Idea para dos', () => svg('heart'), () => run('pair.new')],
  espacio: ['Espacio compartido', () => svg('send'), () => run('sh.new')],
};
// Todo lo de dinero: gastos, ingresos, pagos, previstos, presupuestos, misiones y deudas
const MONEY = ['gasto', 'ingreso', 'pago', 'previsto', 'presu', 'mision', 'deuda', 'medeben'];
MONEY.forEach((k) => { E[`m_${k}`] = [() => globalThis.__eris.kinds().find(([x]) => x === k)[1], () => svg(`m_${k}`), () => globalThis.__eris.add(k, /^#\/gastos\/estacion/.test(location.hash) ? { sc: 'casa' } : {})]; });
const lab = (id) => (typeof E[id][0] === 'function' ? E[id][0]() : E[id][0]);
// El icono grande de arriba es siempre lo propio de la pantalla (y de la pestaña) en la que estás
const MONEY_TAB = { radar: 'm_pago', misiones: 'm_mision', gravedad: 'm_deuda' };
const FOOD_TAB = { recetas: 'cocina', despensa: 'producto', compra: 'compra' };
const MODOF = { guardado: 'donde', estudio: 'estudio', gastos: 'gastos', media: 'ocio', plan: 'gente', proyectos: 'proyectos', cocina: 'cocina', objetivos: 'objetivos', hogar: 'hogar', salud: 'salud' };
const MAIN = { donde: 'guardado', hoy: 'tareahoy', agenda: 'tarev', avisos: 'aviso', objetivos: 'objetivos', hogar: 'hogar', salud: 'salud', ejercicio: 'sesion', gente: 'persona', compartido: 'espacio' };
const third = (r) => {
  const [, a] = parts();
  if (r === 'gastos') return MONEY_TAB[a] || 'm_gasto';
  if (r === 'cocina') return FOOD_TAB[a] || 'comida';
  if (r === 'estudio') return a ? 'tema' : 'estudio';
  if (r === 'proyectos') return a && document.getElementById('proj-step') ? 'paso' : 'proyectos';
  if (r === 'ocio') return a === 'planes' ? 'plan' : 'media';
  if (r === 'bandeja' && a === 'cuaderno') return 'nota';
  if (r === 'gente' && a === 'pareja') return 'cita';
  if (r === 'gente' && a === 'amigos') return 'quedada';
  return MAIN[r] || 'idea';
};
const boxIds = (r, th) => ['planificar', 'aviso', 'bloque', 'dias', 'nota', 'hogar', 'salud', 'gastos', 'compra', 'cocina', 'estudio', 'proyectos', 'objetivos', 'media', 'plan', 'guardado']
  .filter((id) => id !== th && !(id === 'planificar' && ['tareahoy', 'tarev'].includes(th)) && !(id === 'gastos' && r === 'gastos') && !(id === 'compra' && !on('cocina')) && !(['bloque', 'dias'].includes(id) && r !== 'agenda') && !(id === 'nota' && r === 'agenda') && !(id === 'plan' && th === 'quedada') && (!MODOF[id] || on(MODOF[id]) || (id === 'plan' && on('ocio'))));
// ---- Abanico: solo 3 iconos ----
let fan = null;
const closeFan = () => { if (!fan) return; const f = fan; fan = null; document.getElementById('fab')?.classList.remove('open'); f.classList.remove('show'); setTimeout(() => f.remove(), 220); };
function openAdd(c = {}) {
  if (fan) { closeFan(); return; }
  const r = route();
  ctx = { date: c.date === 'today' ? today() : (c.date && c.date !== 'none' ? c.date : (c.date === 'none' ? null : r === 'hoy' ? today() : r === 'agenda' ? globalThis.__agSel?.() : null)), route: r };
  const th = third(r); ctx.third = th;
  // Tres iconos: a la izquierda, algo rápido; en medio, el resto; arriba y en grande, lo de esta pantalla
  const ids = [th === 'idea' ? 'tareahoy' : 'idea', 'mas', th];
  const spot = [[-124, -6], [-92, -84], [0, -142]];
  const fabEl = document.getElementById('fab');
  const rc = fabEl && fabEl.offsetWidth ? fabEl.getBoundingClientRect() : { left: innerWidth - 80, top: innerHeight - 160, width: 60, height: 60 };
  const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
  const el = document.createElement('div');
  el.className = 'add-fan'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', 'Añadir');
  el.innerHTML = '<div class="af-back"></div>' + ids.map((id, i) => `<button type="button" class="af-item ${id === th ? 'af-main' : ''}" role="menuitem" data-v="${id}" style="left:${cx}px;top:${cy}px;--dx:${spot[i][0]}px;--dy:${spot[i][1]}px;--d:${i * 30}ms"><i>${E[id][1]()}</i><span>${lab(id)}</span></button>`).join('');
  document.body.appendChild(el); fan = el; fabEl?.classList.add('on-open'); fabEl?.classList.add('open');
  requestAnimationFrame(() => el.classList.add('show'));
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.af-item');
    closeFan(); if (b) setTimeout(() => E[b.dataset.v][2](), 60);
  });
}
// ---- Recuadro con el resto ----
function openBox(all = false) {
  const r = ctx.route || route();
  const ids = r === 'gastos' && !all ? [...MONEY.map((k) => `m_${k}`).filter((k) => k !== ctx.third), 'otros'] : boxIds(r, ctx.third);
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
function ideaSheet() {
  openSheet({
    title: 'Idea rápida',
    size: 'compact',
    body: '<p class="muted small">Escríbelo tal cual. Ya decidirás cuándo.</p><input name="title" placeholder="¿Qué tienes en mente?" autofocus aria-label="Idea rápida">',
    submit: `Guardar en ${m_names.name('bandeja')}`,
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

