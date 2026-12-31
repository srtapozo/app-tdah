// ===== js/views/agenda.js =====
const m_views_agenda = (() => {
const { store } = m_store;
const { esc, today, addDays, addMonths, weekday, weekStart, monthKey, daysInMonth, dayOfMonth, fmtMonth, fmtShort, plural, DAYS_SHORT, DAYS_LONG, fmtDate, cap, toMin, fromMin, fmtDur, nowMin, parseDate, num, uid } = m_utils;
const { itemsForDate, inboxTasks, tasksOn, completeTask, hlogId, newTask, HEALTH_KINDS } = m_core;
const { actions, reg, regChange, regSubmit, tabs, openSheet, closeSheet, toast, field, chips, weekdayPicker, confirmSheet, stepLib, setStepLib, allStepRules, STEP_RULES } = m_ui;
const { icon, svg } = m_icons;
const { openEventEditor, openTaskEditor } = m_editors;
// Agenda: lista, horas, semana y mes, sin límite de días. Bloques (trabajo, trayecto…) donde caben eventos y tareas.







const ui = { sel: null, mode: 'lista', start: null, stp: new Set(), mf: new Set(['todo']), doneOpen: false, more: false };
const KIND_LABEL = { step: 'Paso', task: 'Tarea', event: 'Evento', cal: 'Calendario', study: 'Estudio', exam: 'Examen', review: 'Repaso', get chore() { return (globalThis.__space?.() ? 'Hábitat' : 'Hogar'); }, health: 'Salud', payment: 'Pago', plan: 'Plan', notice: 'Aviso', get cosa() { return globalThis.__name('donde'); }, get caduca() { return globalThis.__name('hogar'); }, cycle: '' };
const PX_PER_MIN = 1; // 60px por hora
const COLLAPSED = 34;

const wkIdx = (d) => Math.round((parseDate(weekStart(d)) - parseDate('2000-01-03')) / (7 * 864e5));
const applies = (b, d) => !(b.skip || []).includes(d) && (!b.from || d >= b.from) && (b.dates?.length ? b.dates.includes(d) : b.date ? b.date === d : (b.days || []).map(Number).includes(weekday(d)) && (b.every === 2 ? (wkIdx(d) - wkIdx(b.anchor || d)) % 2 === 0 : true));
globalThis.__blockApplies = applies;
const isBlocked = (d) => store.all('dayblocks').some((b) => d >= b.from && d <= (b.to || b.from) && store.get('events', b.evId));
const blocksOn = (d) => {
  const base = store.all('blocks', (b) => applies(b, d)), v = [];
  for (const b of base) if (b.kind === 'hide' && b.transport?.on) {
    const bf = Number(b.transport.before ?? 60), af = Number(b.transport.after ?? 60), mk = (k, nm, a, z) => ({ id: `${b.id}-${k}`, name: `${nm} · ${b.name}`, kind: 'block', start: fromMin(a), end: fromMin(z), color: '#8ecae6', suggestion: 'Lectura, podcast o repasar', virtual: true });
    if (bf > 0) v.push(mk('ida', 'Transporte ida', Math.max(0, toMin(b.start) - bf), toMin(b.start)));
    if (af > 0) v.push(mk('vuelta', 'Transporte vuelta', toMin(b.end), Math.min(1439, toMin(b.end) + af)));
  }
  return [...base, ...v].sort((a, b) => toMin(a.start) - toMin(b.start));
};
const blockById = (id, d) => store.get('blocks', id) || blocksOn(d).find((b) => b.id === id);

function dayCard(d, sel) {
  const items = itemsForDate(d).filter((i) => !i.done);
  const mins = items.reduce((a, i) => a + (Number(i.duration) || 0), 0);
  const imp = items.some((i) => i.important);
  const dots = Math.min(items.length, 6);
  return `<button class="day-card ${d === sel ? 'on' : ''} ${d === today() ? 'is-today' : ''} ${[0, 6].includes(weekday(d)) ? 'weekend' : ''}" data-act="ag.sel" data-d="${d}" aria-pressed="${d === sel}" aria-label="${esc(cap(fmtDate(d)))}: ${items.length} cosas">

    <span class="dc-wd">${d === today() ? 'Hoy' : DAYS_SHORT[weekday(d)]}</span>
    <span class="dc-n">${parseDate(d).getDate()}</span>
    <span class="dc-dots">${'<i></i>'.repeat(dots)}${imp ? '<b>★</b>' : ''}</span>
    <span class="dc-load">${items.length ? (mins ? fmtDur(mins) : items.length) : '·'}</span>
  </button>`;
}

function itemRowBase(i, d) {
  const dur = i.duration ? fmtDur(i.duration) : '';
  const act = i.kind === 'task' ? `data-act="task.edit" data-id="${i.ref.id}"`
    : i.kind === 'step' ? `data-act="task.edit" data-id="${i.ref.id}"`
    : i.kind === 'event' ? `data-act="event.edit" data-id="${i.ref.id}"`
    : i.kind === 'pstep' ? `data-act="pair.edit" data-id="${i.ref.id}"`
    : i.kind === 'shared' ? (i.ref.can ? `data-act="sh.item2" data-s="${i.ref.sid}" data-c="${i.ref.c || 'events'}" data-id="${i.ref.id}"` : '')
    : i.kind === 'cal' ? `data-act="ag.calInfo" data-key="${esc(i.key)}" data-d="${d}"`
    : i.hueco ? `data-act="sem.go" data-d="${i.ref.date}"`
    : i.kind === 'study' || i.kind === 'exam' ? `data-act="nav" data-href="#/estudio/${i.ref.id}"`
    : i.kind === 'review' ? `data-act="nav" data-href="#/estudio/${i.ref.subjectId}"`
    : i.kind === 'chore' ? 'data-act="nav" data-href="#/hogar"'
    : i.kind === 'health' ? 'data-act="nav" data-href="#/salud"'
    : i.kind === 'payment' ? `data-act="nav" data-href="#/gastos/${i.ref.month}"`
    : i.kind === 'plan' ? `data-act="plan.edit" data-id="${i.ref.id}"`
    : i.kind === 'gente' ? `data-act="nav" data-href="#/gente/${i.ref.id}"`
    : i.kind === 'cosa' ? `data-act="dp.see" data-id="${i.ref.id}"`
    : i.kind === 'caduca' ? globalThis.__caduca.boardAct(i.ref)
    : i.kind === 'cycle' ? 'data-act="nav" data-href="#/salud"'
    : i.kind === 'notice' ? `data-act="notice.edit" data-id="${i.ref.id}"` : '';
  const check = i.shared ? `<button class="check ${i.done ? 'on' : ''}" data-act="${i.shared.step ? 'sh.chorestep' : 'sh.done'}" data-s="${i.shared.sid}" data-id="${i.shared.id}" data-step="${i.shared.step || ''}" aria-label="Hecho"></button>` : i.kind === 'step' ? `<button class="check ${i.done ? 'on' : ''}" data-act="ag.stepCheck" data-id="${i.ref.id}" data-step="${i.step.id}" aria-label="Paso hecho"></button>` : i.kind === 'pstep' && i.can ? `<button class="check" data-act="pair.step" data-id="${i.ref.id}" data-step="${i.step.id}" aria-label="Paso hecho"></button>` : i.kind === 'task' && !i.done ? `<button class="check" data-act="task.done" data-id="${i.ref.id}" aria-label="Hecha"></button>`
    : i.kind === 'health' ? `<button class="check ${i.done ? 'on' : ''}" data-act="health.log" data-hid="${i.ref.id}" data-time="${i.time}" data-date="${d}" aria-label="Hecho"></button>`
    : `<span class="kind-dot" style="${i.color ? `background:${esc(i.color)}` : ''}"></span>`;
  return `<div ${i.kind === 'task' && !i.time && !i.important && !i.done ? `draggable="true" data-oid="${i.ref.id}" data-od="${d}"` : ''} style="${globalThis.__cat(i.kind, i.ref)}" class="row cat ag-row ${hasSteps(i) ? 'has-steps' : ''} ${i.done ? 'is-done' : ''} ${i.important ? 'is-important' : ''}">
    ${i.time ? `<span class="time-pill">${i.time}</span>` : ''}
    ${check}
    <button class="row-main" ${act}>
      <span class="row-title">${i.emoji} ${esc(i.title)}${i.important ? ' <span class="star">★</span>' : ''}${i.kind === 'task' && i.ref.urgent ? ' 🚨' : ''}</span>
      <span class="row-meta">${i.kind === 'pstep' ? `Paso de «${esc(i.sub)}» · Cita${i.late ? ` · desde el ${fmtShort(i.late)}` : ''}` : i.sub ? `Paso de «${esc(i.sub)}» · Hogar` : i.kind === 'step' ? `Paso de «${esc(i.ref.title)}»` : (i.kind === 'task' && globalThis.__areaLabel?.(i.ref)) || KIND_LABEL[i.kind] || `Compartido con ${esc(i.source || 'alguien')}`}${dur ? ` · ${dur}` : ''}${i.source && i.kind !== 'shared' ? ` · ${esc(i.source)}` : ''}${i.kind !== 'cal' && i.ref?.endDate ? ` · hasta ${fmtShort(i.ref.endDate)}` : ''}</span>
    </button>
    ${i.kind === 'task' && !i.done ? `<button class="btn ghost sm" data-act="task.start" data-id="${i.ref.id}" aria-label="Empezar con el cronómetro" title="Empezar con el cronómetro">${m_icons.svg('play')}</button>` : ''}
    ${i.kind === 'task' ? `<button class="btn ghost sm" data-act="task.copy" data-id="${i.ref.id}" aria-label="Copiar a otros días" title="Copiar a otros días">${svg('list')}</button>` : ''}
    ${stepsInCard(i, d)}
  </div>`;
}

// ---- Vista por horas con franjas comprimidas ----
function hourView(d) {
  const s = store.settings;
  let start = toMin(s.dayStart), end = toMin(s.dayEnd);
  const items = itemsForDate(d).filter(agShow);
  const timed = items.filter((i) => i.time);
  for (const i of timed) { start = Math.min(start, Math.floor(toMin(i.time) / 60) * 60); end = Math.max(end, toMin(i.time) + (i.duration || 30)); }
  const bl = blocksOn(d).filter((b) => b.kind !== 'hide' || fixedInHours());
  for (const b of bl) { start = Math.min(start, toMin(b.start)); end = Math.max(end, toMin(b.end)); }
  start = Math.floor(start / 60) * 60; end = Math.ceil(end / 60) * 60;
  const hidden = bl.filter((b) => b.kind === 'hide').map((b) => ({ ...b, a: toMin(b.start), z: toMin(b.end) })).filter((b) => b.z > b.a);
  // Segmentos: normales o comprimidos
  const segs = [];
  let cur = start;
  for (const h of hidden.sort((x, y) => x.a - y.a)) {
    if (h.z <= cur || h.a >= end) continue;
    if (h.a > cur) segs.push({ a: cur, z: h.a, hide: false });
    segs.push({ a: Math.max(h.a, cur), z: Math.min(h.z, end), hide: true, b: h });
    cur = Math.min(h.z, end);
  }
  if (cur < end) segs.push({ a: cur, z: end, hide: false });
  let y = 0;
  for (const sg of segs) { sg.y = y; y += sg.hide ? COLLAPSED : (sg.z - sg.a) * PX_PER_MIN; }
  const H = y;
  const yOf = (m) => {
    for (const sg of segs) if (m >= sg.a && m <= sg.z) return sg.hide ? sg.y + COLLAPSED / 2 : sg.y + (m - sg.a) * PX_PER_MIN;
    return m < start ? 0 : H;
  };
  const inHidden = (m) => segs.some((sg) => sg.hide && m >= sg.a && m < sg.z);

  let html = '';
  for (const sg of segs) {
    if (sg.hide) {
      const inside = timed.filter((i) => inHidden(toMin(i.time)) && toMin(i.time) >= sg.a && toMin(i.time) < sg.z).length;
      html += `<div class="hv-hidden" style="top:${sg.y}px;height:${COLLAPSED}px" data-act="ag.blocks">🙈 ${esc(sg.b.name)} · ${fromMin(sg.a)}–${fromMin(sg.z)}${inside ? ` · ${inside} dentro` : ''}</div>`;
    } else {
      for (let m = Math.ceil(sg.a / 60) * 60; m < sg.z; m += 60) {
        html += `<div class="hv-hour" style="top:${sg.y + (m - sg.a) * PX_PER_MIN}px"><span>${fromMin(m)}</span></div>`;
      }
    }
  }
  for (const b of bl.filter((b) => b.kind !== 'hide')) {
    const a = toMin(b.start), z = toMin(b.end);
    if (z <= a) continue;
    const top = yOf(a), h = Math.max(24, yOf(z) - top);
    html += `<button class="hv-block" style="top:${top}px;height:${h}px;${b.color ? `--bc:${esc(b.color)}` : ''}" data-act="ag.blockUse" data-id="${b.id}" data-d="${d}">
      <strong>${esc(b.name)}</strong>${b.suggestion ? `<span>Ideal para: ${esc(b.suggestion)}</span>` : ''}</button>`;
  }
  // Ítems (columnas simples para solapes)
  const visible = timed.filter((i) => !inHidden(toMin(i.time))).sort((a, b) => toMin(a.time) - toMin(b.time));
  const cols = [];
  for (const i of visible) {
    const a = toMin(i.time), z = a + Math.max(20, Number(i.duration) || 30);
    let c = cols.findIndex((endM) => endM <= a);
    if (c === -1) { c = cols.length; cols.push(z); } else cols[c] = z;
    i._col = c; i._a = a; i._z = z;
  }
  const ncol = Math.max(1, cols.length);
  for (const i of visible) {
    const top = yOf(i._a), h = Math.max(26, yOf(i._z) - top);
    const w = 100 / ncol;
    const act = i.kind === 'task' ? `data-act="task.edit" data-id="${i.ref.id}"` : i.kind === 'event' ? `data-act="event.edit" data-id="${i.ref.id}"` : i.kind === 'pstep' ? `data-act="pair.edit" data-id="${i.ref.id}"` : i.kind === 'health' ? 'data-act="nav" data-href="#/salud"' : `data-act="ag.calInfo" data-key="${esc(i.key)}" data-d="${d}"`;
    html += `<button class="hv-item k-${i.kind} ${i.done ? 'is-done' : ''} ${i.important ? 'is-important' : ''}" style="top:${top}px;height:${h}px;left:calc(${i._col * w}% + 2px);width:calc(${w}% - 4px);${i.color ? `--ic:${esc(i.color)}` : ''};${globalThis.__cat(i.kind, i.ref)}" ${act}>
      <span>${i.time} ${i.emoji} ${esc(i.title)}</span>${i.duration ? `<small>${fmtDur(i.duration)}</small>` : ''}</button>`;
  }
  if (d === today()) {
    const n = nowMin();
    if (n >= start && n <= end) html += `<div class="hv-now ${inHidden(n) ? 'only-dot' : ''}" style="top:${yOf(n)}px"></div>`;
  }
  const untimed = items.filter((i) => !i.time);
  return `${untimed.length ? `<details class="untimed"><summary>${untimed.length} ${untimed.length === 1 ? 'cosa' : 'cosas'} sin hora</summary><div class="list compact">${untimed.map((i) => itemRow(i, d)).join('')}</div></details>` : ''}
    <div class="hours"><div class="hv-canvas" style="height:${H}px">${html}</div></div>`;
}

// ---- Lista con bloques: lo que cae dentro de un bloque se muestra dentro de él ----
function blockCard(b, inside, d) {
  const rows = inside.map((i) => itemRow(i, d)).join('');
  const range = `${b.start}–${b.end}`;
  if (b.kind === 'hide') {
    return `<section class="blk-card locked" style="--bc:${esc(b.color || '#cbd5e1')}"><div class="blk-head"><strong>🔒 ${esc(b.name)}</strong><span class="muted small">${range} · Bloque fijo</span>
      <button type="button" class="btn ghost sm" data-act="blk.skip" data-id="${b.id}" data-d="${d}">Quitar este día</button>
      <button type="button" class="btn ghost sm" data-act="blk.copy" data-id="${b.id}" data-d="${d}">📋 Copiar</button>
      <button type="button" class="btn ${b.transport?.on ? 'primary' : 'ghost'} sm" data-act="blk.tr" data-id="${b.id}">🚌 Transporte ${b.transport?.on ? 'ON' : 'OFF'}</button></div>${rows ? `<div class="list">${rows}</div>` : ''}</section>`;
  }
  return `<section class="blk-card" style="--bc:${esc(b.color || '#8ecae6')}">
    <div class="blk-head"><strong>🧱 ${esc(b.name)}</strong><span class="muted small">${range}</span>
      <button type="button" class="btn soft sm" data-act="ag.blockUse" data-id="${b.id}" data-d="${d}">+ Poner algo</button>
      <button type="button" class="btn ghost sm" data-act="blk.skip" data-id="${b.id}" data-d="${d}">Quitar este día</button>
      <button type="button" class="btn ghost sm" data-act="blk.copy" data-id="${b.id}" data-d="${d}">📋 Copiar</button></div>
    ${b.suggestion && !inside.length ? `<p class="muted small">Ideal para: ${esc(b.suggestion)}</p>` : ''}
    ${rows ? `<div class="list">${rows}</div>` : ''}</section>`;
}
const MF = [['todo', 'Todo'], ['ess', 'Esenciales'], ['ev', 'Eventos'], ['task', 'Tareas'], ['hab', 'Hábitos'], ['gente', 'Gente']];
const isTk = (i) => i.kind === 'task' || i.kind === 'step' || i.kind === 'chore';
const mfTest = (i) => { const f = ui.mf; if (f.has('todo')) return true; return (f.has('gente') && i.kind === 'gente') || (f.has('ess') && i.kind === 'gente' && i.ref.cumple) || (f.has('ess') && isTk(i) && !!i.ref.basic) || (f.has('ev') && ['event', 'cal', 'exam', 'plan', 'pstep'].includes(i.kind)) || (f.has('task') && isTk(i)) || (f.has('hab') && i.kind === 'health'); };
// Lo que se ve en la Agenda: lo oculto en Ajustes no sale nunca; «Ciclo» va aparte de «Todo»
const agHidden = (i) => i.kind === 'health' && (store.settings.agHide || []).includes(m_core.healthKind(i.ref));
const agShow = (i) => !agHidden(i) && (i.kind === 'cycle' ? !!ui.cy : mfTest(i));
const fixedInHours = () => store.settings.hvFixed !== false;
const doneZone = (l, d) => (!l.length ? '' : `<details class="block done-today" data-donez ${ui.doneOpen ? 'open' : ''}><summary>✨ ${d === today() ? 'Hoy has hecho' : 'Este día hiciste'} ${plural(l.length, 'cosa', 'cosas')}. Eso cuenta.</summary><div class="list compact">${l.map((i) => `<div class="row ag-row is-done"><button class="check on" data-act="ag.undo" data-kind="${i.kind}" data-id="${i.ref.id}" ${i.shared ? 'disabled ' : ''}data-step="${i.step?.id || ''}" aria-label="Desmarcar, no estaba hecha"></button><button class="row-main" data-act="task.edit" data-id="${i.ref.id}"><span class="row-title">${i.emoji} ${esc(i.title)}</span></button></div>`).join('')}</div></details>`);
function dayList(d, mf = false) {
  let items = itemsForDate(d);
  const doneT = items.filter((i) => i.done && isTk(i));
  items = items.filter((i) => !doneT.includes(i));
  if (mf) items = items.filter(agShow);
  const doneShown = mf ? doneT.filter(agShow) : doneT;
  const used = new Set();
  const entries = [];
  for (const b of blocksOn(d)) {
    const a = toMin(b.start), z = toMin(b.end);
    const inside = items.filter((i) => i.time && toMin(i.time) >= a && toMin(i.time) < z);
    inside.forEach((i) => used.add(i.key));
    entries.push({ t: a, b, inside });
  }
  for (const i of items) if (!used.has(i.key)) entries.push({ t: i.time ? toMin(i.time) : -1, i });
  entries.sort((x, y) => x.t - y.t || (y.i?.ref?.prio || 0) - (x.i?.ref?.prio || 0) || (x.i?.ref?.order ?? 1e9) - (y.i?.ref?.order ?? 1e9));
  if (!entries.length) return doneShown.length ? doneZone(doneShown, d) : `<div class="empty"><div class="empty-emoji">🌤️</div><p>${mf ? 'Nada con este filtro.' : 'Día libre por ahora.'}</p></div>`;
  return `<div class="list">${capRows(entries.map((e) => (e.b ? blockCard(e.b, e.inside, d) : itemRow(e.i, d))))}</div>${doneZone(doneShown, d)}`;
}

const wkStartOf = (d) => addDays(d, -((weekday(d) - Number(store.getLocal('wkStart', 1)) + 7) % 7));
function weekBody(sel) {
  return Array.from({ length: 8 }, (_, i) => addDays(sel, i)).map((d) => {
    const all = itemsForDate(d).filter(agShow), items = all.filter((i) => !i.done), done = all.filter((i) => i.done);
    return `<section class="wk-day ${d === today() ? 'is-today' : ''}">
      <button type="button" class="wk-head" data-act="ag.pick" data-d="${d}"><strong>${isBlocked(d) ? '🚫 ' : ''}${cap(DAYS_LONG[weekday(d)])} ${parseDate(d).getDate()}</strong>${cyMarks(d)}<span class="muted small">${items.length ? plural(items.length, 'cosa', 'cosas') : 'libre'}</span></button>
      ${items.length ? `<div class="list compact">${capRows(items.map((i) => itemRow(i, d)))}</div>` : ''}
      ${done.length ? `<details><summary class="btn ghost sm">Ver más (${done.length} hechas)</summary><div class="list compact">${done.map((i) => itemRow(i, d)).join('')}</div></details>` : ''}</section>`;
  }).join('');
}

const CY_ICO = '<svg class="cy-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8c3.6 4.3 6.4 7.8 6.4 11.4a6.4 6.4 0 0 1-12.8 0c0-3.6 2.8-7.1 6.4-11.4z"/><path d="M12 17.6s-3-1.8-3-3.8a1.6 1.6 0 0 1 3-.9 1.6 1.6 0 0 1 3 .9c0 2-3 3.8-3 3.8z"/></svg>';
const cySym = (d) => store.all('symptoms', (x) => x.date === d && (x.list || []).length);
const cyMarks = (d) => { if (!ui.cy) return ''; const m = (m_core.periodDay(d) ? '🩸' : '') + m_core.intimOn(d).slice(0, 2).map((x) => esc(x.ico || '🔒')).join('') + (cySym(d).length ? '🩺' : ''); return m ? `<span class="mo-cy" aria-hidden="true">${m}</span>` : ''; };
function cyPanel(d) {
  if (!ui.cy) return '';
  const on = m_core.cycleOn(), p = m_core.periodDay(d), it = m_core.intimOn(d), sy = cySym(d);
  const row = (a, id, t) => `<button type="button" class="chip-btn" data-act="${a}" data-id="${esc(id)}">${t}</button>`;
  const add = (a, t) => `<button type="button" class="btn soft sm" data-act="${a}" data-d="${d}">${t}</button>`;
  const logs = (p ? row('cy.edit', p.id, '🩸 Regla') : '') + sy.map((x) => row('sy.edit', x.id, `🩺 ${x.list.length} ${x.list.length === 1 ? 'síntoma' : 'síntomas'}`)).join('') + it.map((x) => row('in.edit', x.id, `${esc(x.ico || '🔒')} Relación`)).join('');
  return `<section class="card cy-panel"><strong>Ciclo de este día</strong>${logs ? `<div class="chips">${logs}</div>` : '<p class="muted small">Nada apuntado.</p>'}<div class="quick-row">${on ? add('cy.new', '+ Regla') + add('sy.cycle', '+ Síntomas') : ''}${add('in.new', '+ Relación sexual')}</div>${on ? '' : '<p class="muted small">Para apuntar regla y síntomas, actívalo en <a href="#/perfil">Perfil</a>.</p>'}</section>`;
}
globalThis.__agSel = () => ui.sel || today();
reg({ 'ag.fopen'() { ui.fOpen = !ui.fOpen; store.emit({ ui: true }); }, 'ag.cy'() { ui.cy = !ui.cy; store.emit({ ui: true }); } });
function monthBody(sel, below) {
  const key = monthKey(sel);
  const lead = (weekday(`${key}-01`) + 6) % 7;
  const cells = Array.from({ length: lead }, () => '<span class="mo-cell empty"></span>');
  for (let k = 1; k <= daysInMonth(key); k++) {
    const d = `${key}-${String(k).padStart(2, '0')}`;
    const items = itemsForDate(d).filter((i) => !i.done && agShow(i) && !(i.kind === 'health' && m_core.healthKind(i.ref) === 'medicacion' && i.ref.sched === 'daily'));
    const imp = items.some((i) => i.important);
    cells.push(`<button type="button" class="mo-cell ${d === today() ? 'is-today' : ''} ${d === sel ? 'on' : ''} ${[0, 6].includes(weekday(d)) ? 'weekend' : ''}" data-act="ag.sel" data-d="${d}" aria-label="${esc(cap(fmtDate(d)))}: ${items.length} cosas"><span class="mo-n">${k}${isBlocked(d) ? '🚫' : ''}</span><span class="mo-dots">${items.slice(0, 3).map((i) => `<i style="${globalThis.__cat(i.kind, i.ref)}"></i>`).join('')}${imp ? '<b>★</b>' : ''}</span>${cyMarks(d)}</button>`);
  }
  const fchips = `<div class="chips mo-filter" id="ag-filter" role="group" aria-label="Qué mostrar">${MF.map(([k, l]) => `<button type="button" class="chip-btn ${ui.mf.has(k) ? 'on' : ''}" data-act="ag.mf" data-k="${k}" aria-pressed="${ui.mf.has(k)}">${l}</button>`).join('')}<button type="button" class="chip-btn chip-cy ${ui.cy ? 'on' : ''}" data-act="ag.cy" aria-pressed="${!!ui.cy}">${CY_ICO}Ciclo</button></div>`;
  // Los filtros van recogidos; si hay alguno puesto, se dice cuál y se quita de un toque
  const act = ui.mf.has('todo') ? '' : MF.filter(([k]) => ui.mf.has(k)).map(([, l]) => l).join(', ');
  const fbar = ui.fOpen ? fchips : act ? `<p class="ag-filtered"><span>Viendo solo: <strong>${act}</strong></span><button type="button" class="link" data-act="ag.mf" data-k="todo">Ver todo</button></p>` : '';
  return `${fbar}<div class="mo-head">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="mo-grid">${cells.join('')}</div>
    ${cyPanel(sel)}
    ${below}`;
}

const SYM = [['y', 5, 'el año'], ['m', 4, 'el mes'], ['w', 3, 'la semana'], ['d2', 2, '2 días'], ['d1', 1, 'el día']];
function navSym() {
  const b = (u, sg, html, l, cls = 'soft') => `<button type="button" class="btn ${cls} sm" data-act="ag.jump" data-u="${u}" data-s="${sg}" aria-label="${l}">${html}</button>`;
  return `${b('d1', -1, svg('left'), 'Día anterior')}<button type="button" class="btn primary sm" data-act="ag.today">Hoy</button>${b('d1', 1, svg('right'), 'Día siguiente')}
  <details class="ag-jump"><summary class="btn ghost sm" aria-label="Saltar semana, mes o año">${svg('more')}</summary><div class="ag-jump-menu">${[['w', 'Semana'], ['m', 'Mes'], ['y', 'Año']].map(([u, n]) => `${b(u, -1, svg('left'), `${n}: anterior`, 'ghost')}<span>${n}</span>${b(u, 1, svg('right'), `${n}: siguiente`, 'ghost')}`).join('')}</div></details>`;
}
function jumpDate(d, u, sg) {
  if (u === 'd1') return addDays(d, sg);
  if (u === 'd2') return addDays(d, 2 * sg);
  if (u === 'w') return addDays(d, 7 * sg);
  const k = addMonths(monthKey(d), (u === 'm' ? 1 : 12) * sg);
  return `${k}-${String(Math.min(dayOfMonth(d), daysInMonth(k))).padStart(2, '0')}`;
}
const enabledModes = () => { const o = store.getLocal('agViews', {}); const l = MODES.filter((m) => o[m.id] !== false); return l.length ? l : MODES; };
document.addEventListener('toggle', (e) => { if (e.target.matches?.('[data-agset]')) ui.setOpen = e.target.open; }, true);
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.ver-mas')) ui.more = e.target.open; if (e.target.matches?.('details[data-donez]')) ui.doneOpen = e.target.open; }, true);
regChange({ 'ag.view'(el) { const o = { ...store.getLocal('agViews', {}) }; o[el.dataset.v] = el.checked; if (!MODES.some((m) => o[m.id] !== false)) { toast('Necesitas al menos una vista activa.'); o[el.dataset.v] = true; } store.setLocal('agViews', o); } });

function openStepRules() {
  const l = stepLib(), rules = allStepRules();
  openSheet({
    title: '📚 Pasos sugeridos',
    body: `<p class="small muted">Si el título de una tarea contiene una palabra clave, te propongo sus pasos. Si no coincide ninguna, te doy ideas generales.</p>
      <label class="toggle"><input type="checkbox" data-change="stl.on" ${l.on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Sugerir pasos según la tarea</span></label>
      <div class="field"><label>Al elegir una sugerencia</label><div class="chips">
        <label class="chip"><input type="radio" name="stmode" value="one" data-change="stl.mode" ${l.mode !== 'all' ? 'checked' : ''}><span>Uno a uno</span></label>
        <label class="chip"><input type="radio" name="stmode" value="all" data-change="stl.mode" ${l.mode === 'all' ? 'checked' : ''}><span>Todos de golpe</span></label></div></div>
      <div class="stl-list">${rules.map((r) => `<div class="stl-row"><label class="toggle"><input type="checkbox" data-change="stl.rule" data-id="${esc(r.id)}" ${r.on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${r.e || '💡'} ${esc(r.name)}<small>${esc((r.kw || []).join(', '))}</small></span></label><button type="button" class="icon-btn sm" data-act="stl.edit" data-id="${esc(r.id)}" aria-label="Editar regla">✏️</button></div>`).join('')}</div>
      <div class="row-actions"><button type="button" class="btn soft sm" data-act="stl.new">+ Nueva regla</button><button type="button" class="btn ghost sm" data-act="stl.reset">↺ Restaurar originales</button></div>`,
    footer: '<button type="button" class="btn primary" data-act="sheet.close">Listo</button>',
  });
}
function openRuleEditor(id) {
  const r = id ? allStepRules().find((x) => x.id === id) : { name: '', kw: [], steps: [], builtin: false };
  if (!r) return;
  openSheet({
    title: id ? 'Editar regla' : 'Nueva regla',
    body: field('Nombre', `<input name="name" required value="${esc(r.name)}" placeholder="Ej.: Regar las plantas">`)
      + field('Palabras clave', `<textarea name="kw" rows="2" placeholder="regar, plantas, jardín">${esc((r.kw || []).join(', '))}</textarea>`, 'Sepáralas con comas. Puedes juntar varias palabras, como «pedir cita».')
      + field('Pasos sugeridos', `<textarea name="steps" rows="5" placeholder="Un paso por línea">${esc((r.steps || []).join('\n'))}</textarea>`, 'Un paso por línea.'),
    footer: (id && r.builtin ? '<button type="button" class="btn ghost" data-act="stl.orig">↺ Volver al original</button>' : '') + (id && !r.builtin ? '<button type="button" class="btn ghost" data-act="stl.del">🗑 Borrar</button>' : ''),
    submit: 'Guardar',
    onAction(act) {
      if (act === 'stl.orig') { const e = { ...stepLib().edits }; delete e[id]; setStepLib({ edits: e }); closeSheet(); openStepRules(); return true; }
      if (act === 'stl.del') { setStepLib({ custom: stepLib().custom.filter((x) => x.id !== id) }); closeSheet(); openStepRules(); return true; }
      return false;
    },
    onSubmit(o) {
      const kw = (o.kw || '').split(/[,\n]/).map((s) => s.trim()).filter(Boolean), steps = (o.steps || '').split('\n').map((s) => s.trim()).filter(Boolean);
      if (!o.name || !kw.length || !steps.length) { toast('Pon un nombre, al menos una palabra clave y un paso.'); return false; }
      const l = stepLib();
      if (!id) setStepLib({ custom: [...l.custom, { id: `c${uid()}`, name: o.name, e: '💡', kw, steps }] });
      else if (r.builtin) setStepLib({ edits: { ...l.edits, [id]: { name: o.name, kw, steps } } });
      else setStepLib({ custom: l.custom.map((x) => (x.id === id ? { ...x, name: o.name, kw, steps } : x)) });
      setTimeout(openStepRules, 0);
    },
  });
}
regChange({
  'stl.on'(el) { setStepLib({ on: el.checked }); },
  'stl.mode'(el) { if (el.checked) setStepLib({ mode: el.value }); },
  'stl.rule'(el) { const off = new Set(stepLib().off); if (el.checked) off.delete(el.dataset.id); else off.add(el.dataset.id); setStepLib({ off: [...off] }); },
});
reg({
  'ag.steprules'() { openStepRules(); },
  'stl.edit'(el) { openRuleEditor(el.dataset.id); },
  'stl.new'() { openRuleEditor(null); },
  'stl.reset'() { confirmSheet('Las reglas originales vuelven a como estaban (y se reactivan). Las que has creado tú se quedan.', { ok: 'Restaurar', title: 'Restaurar originales' }).then((ok) => { if (ok) setStepLib({ off: stepLib().off.filter((x) => !STEP_RULES.some((r) => r.id === x)), edits: {} }); openStepRules(); }); },
});
globalThis.__agendaSet = () => agendaSettings();
function agendaSettings() {
  const w = Number(store.getLocal('wkStart', 1)), o = store.getLocal('agViews', {});
  const sec = globalThis.__setSec;
  const hid = store.settings.agHide || [];
  const shows = Object.entries(HEALTH_KINDS).map(([k, v]) => `<label class="chip"><input type="checkbox" data-change="ag.show" data-v="${k}" ${hid.includes(k) ? '' : 'checked'}><span>${v.e} ${v.l}</span></label>`).join('');
  return sec('Qué sale en la Agenda', `<p class="small muted">Lo que desmarques deja de verse en el calendario, la lista, las horas y la semana. En «Hoy» sigue saliendo.</p><div class="chips">${shows}</div>`)
    + sec('Vista por horas', `<label class="toggle"><input type="checkbox" data-change="ag.hvfixed" ${fixedInHours() ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Mostrar los bloques fijos<small>Como el trabajo o las clases</small></span></label>`)
    + sec('Vistas visibles', `<div class="chips">${MODES.map((m) => `<label class="chip"><input type="checkbox" data-change="ag.view" data-v="${m.id}" ${o[m.id] !== false ? 'checked' : ''}><span>${m.label}</span></label>`).join('')}</div>`)
    + sec('Bloques y pasos', `<div class="ag-set-row"><span>Bloques fijos y huecos útiles</span><button type="button" class="btn soft sm" data-act="ag.blocks">🧱 Abrir</button></div>
    <div class="ag-set-row"><span>Pasos sugeridos por palabras clave</span><button type="button" class="btn soft sm" data-act="ag.steprules">📚 Abrir</button></div>`)
    + sec('Semana y viajes', `
    <div class="ag-set-row"><label class="toggle board-switch"><input type="checkbox" data-change="trip.auto" ${store.getLocal('tripAuto', false) ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Planificación automática de viajes<small>Al bloquear días por un viaje, crea las tareas de preparación con fechas provisionales editables.</small></span></label></div>
    <div class="ag-set-row"><span>La próxima semana empieza el</span><select class="inline-sel" data-change="ag.wkstart">${[1, 2, 3, 4, 5, 6, 0].map((n) => `<option value="${n}" ${w === n ? 'selected' : ''}>${DAYS_LONG[n]}</option>`).join('')}</select></div>`);
}
reg({
  'ag.jump'(el) { ui.sel = jumpDate(ui.sel || today(), el.dataset.u, Number(el.dataset.s)); ui.start = ui.sel; store.emit({ ui: true }); },
  'blk.copy'(el) { blockCopy(blockById(el.dataset.id, el.dataset.d || ui.sel || today()), el.dataset.d || ui.sel || today()); },
  'blk.tr'(el) { const b = store.get('blocks', el.dataset.id); if (!b) return; const t = b.transport || {}; store.patch('blocks', b.id, { transport: { on: !t.on, before: t.before ?? 60, after: t.after ?? 60 } }); },
  'blk.skip'(el) { const b = store.get('blocks', el.dataset.id.replace(/-(ida|vuelta)$/, '')); if (!b) return; const snap = store.snapshot('blocks', b.id); store.patch('blocks', b.id, { skip: [...(b.skip || []), el.dataset.d] }); toast('Quitado solo ese día.', { undo: () => store.restore('blocks', snap) }); },
});
const hasSteps = (i) => i.kind === 'task' && !i.done && (i.ref.steps || []).length > 0;
function stepsInCard(i, d) {
  if (!hasSteps(i)) return '';
  const t = i.ref, all = t.steps, dn = all.filter((x) => x.done).length, open = ui.stp.has(t.id);
  const multi = !!(t.endDate && t.date && t.endDate > t.date);
  const chip = `<button type="button" class="steps-chip ${dn === all.length ? 'all' : ''}" data-act="ag.stepsOpen" data-id="${t.id}" aria-expanded="${open}">☑ ${dn}/${all.length} pasos ${open ? '▴' : '▾'}</button>`;
  if (!open) return `<div class="ag-steps">${chip}</div>`;
  const list = all;
  const rows = list.map((x) => `<div class="step-line"><label class="check-line"><input type="checkbox" data-change="ag.stepToggle" data-id="${t.id}" data-step="${x.id}" ${x.done ? 'checked' : ''}> <span>${esc(x.text)}</span>${x.time && x.day ? ` <small class="muted">📅 ${x.day === d ? '' : `${fmtShort(x.day)} `}${x.time}${x.alert ? ' 🔔' : ''}</small>` : ''}</label>${multi && addDays(d, -1) >= t.date ? `<button type="button" class="icon-btn sm" data-act="ag.stepMove" data-id="${t.id}" data-step="${x.id}" data-d="${d}" data-dir="-1" aria-label="Pasar al día anterior">◀</button>` : ''}${multi && addDays(d, 1) <= t.endDate ? `<button type="button" class="icon-btn sm" data-act="ag.stepMove" data-id="${t.id}" data-step="${x.id}" data-d="${d}" data-dir="1" aria-label="Pasar al día siguiente">▶</button>` : ''}</div>`).join('');
  return `<div class="ag-steps">${chip}${rows}<form class="ag-step-add" data-submit="ag.stepAdd"><input type="hidden" name="id" value="${t.id}"><input type="hidden" name="d" value="${d}"><input name="text" data-sf="${t.id}" placeholder="Añadir un paso…" autocomplete="off" aria-label="Añadir un paso"><button type="submit" class="icon-btn sm" aria-label="Añadir">＋</button></form></div>`;
}
function itemRow(i, d) { return itemRowBase(i, d); }
function copyTaskTo(t, d) {
  const dd = (a, b) => Math.round((parseDate(a) - parseDate(b)) / 86400000);
  const delta = t.date ? dd(d, t.date) : null;
  const rec = {
    title: t.title, notes: t.notes || '', date: d, time: t.time || null, duration: t.duration || null, important: !!t.important, urgent: !!t.urgent, basic: !!t.basic,
    difficulty: t.difficulty || '', emoji: t.emoji, area: t.area || 'general', reminders: [...(t.reminders || [])], alertSteps: !!t.alertSteps, ...(t.avisos === undefined ? {} : { avisos: t.avisos }),
    steps: (t.steps || []).map((x) => { const s = { id: uid(), text: x.text, done: false }; if (x.time) s.time = x.time; if (x.day && delta !== null) s.day = addDays(x.day, delta); return s; }),
  };
  const end = t.endDate && t.date ? addDays(d, dd(t.endDate, t.date)) : null;
  const nt = newTask(rec);
  if (nt?.id && end) store.patch('tasks', nt.id, { endDate: end });
}
function openCopyTask(t) {
  const days = Array.from({ length: 21 }, (_, k) => addDays(today(), k));
  openSheet({
    title: 'Copiar a otros días',
    body: `<p class="small muted">«${esc(t.title)}». La copia sale sin hacer y con los pasos desmarcados.</p>
      <div class="chips">${days.map((d) => `<label class="chip"><input type="checkbox" name="cd[]" value="${d}"><span>${d === today() ? 'Hoy' : esc(fmtShort(d))}</span></label>`).join('')}</div>
      ${field('Otro día', '<input type="date" name="cx">')}`,
    submit: 'Copiar',
    onSubmit(o) {
      const ds = new Set(o.cd || []); if (o.cx) ds.add(o.cx);
      if (!ds.size) { toast('Elige al menos un día.'); return false; }
      [...ds].sort().forEach((d) => copyTaskTo(t, d));
      toast(`Copiada a ${plural(ds.size, 'día', 'días')}.`, { emoji: '📋' });
    },
  });
}
reg({
  'task.copy'(el) { const t = store.get('tasks', el.dataset.id); if (t) openCopyTask(t); },
  'ag.mf'(el) {
    const k = el.dataset.k;
    if (k === 'todo') ui.mf = new Set(['todo']);
    else { const s = new Set(ui.mf); s.delete('todo'); if (s.has(k)) s.delete(k); else s.add(k); ui.mf = s.size ? s : new Set(['todo']); }
    store.emit({ ui: true });
  },
  'ag.undo'(el) {
    const t = store.get('tasks', el.dataset.id); if (!t) return;
    if (el.dataset.kind === 'step') { store.patch('tasks', t.id, { steps: t.steps.map((x) => (x.id === el.dataset.step ? { ...x, done: false } : x)) }); return; }
    store.patch('tasks', t.id, { status: 'todo', doneAt: null, doneDate: null });
    globalThis.__rewardUndo?.(t.id);
    toast('Vuelve a pendientes. Sin problema.', { emoji: '↩️' });
  },
});
reg({
  'ag.stepsOpen'(el) { const id = el.dataset.id; if (ui.stp.has(id)) ui.stp.delete(id); else ui.stp.add(id); store.emit({ ui: true }); },
  'ag.stepCheck'(el) { const t = store.get('tasks', el.dataset.id); if (!t) return; store.patch('tasks', t.id, { steps: t.steps.map((x) => (x.id === el.dataset.step ? { ...x, done: !x.done } : x)) }); m_core.afterSteps(t.id); },
});
regSubmit({
  'ag.stepAdd'(o) {
    const t = store.get('tasks', o.id);
    if (!t || !o.text) return;
    const st = { id: uid(), text: o.text, done: false };
    if (t.endDate && t.date && t.endDate > t.date && o.d >= t.date && o.d <= t.endDate) st.day = o.d;
    store.patch('tasks', t.id, { steps: [...(t.steps || []), st] });
    setTimeout(() => document.querySelector(`input[data-sf="${t.id}"]`)?.focus(), 60);
  },
});
reg({ 'ag.stepMove'(el) { const t = store.get('tasks', el.dataset.id); if (!t) return; const nd = addDays(el.dataset.d, Number(el.dataset.dir)); if (nd < t.date || nd > t.endDate) return; store.patch('tasks', t.id, { steps: t.steps.map((x) => (x.id === el.dataset.step ? { ...x, day: nd } : x)) }); } });
regChange({ 'ag.stepToggle'(el) { const t = store.get('tasks', el.dataset.id); if (!t) return; const steps = t.steps.map((x) => (x.id === el.dataset.step ? { ...x, done: el.checked } : x)); store.patch('tasks', t.id, { steps }); if (t.choreId) { m_core.afterSteps(t.id); return; } if (steps.every((x) => x.done)) toast('¡Todos los pasos hechos! Ya puedes marcar la tarea como hecha ✔️', { emoji: '👣' }); } });
const capRows = (rows) => (rows.length > 4 ? `${rows.slice(0, 4).join('')}<details class="ver-mas" ${ui.more ? 'open' : ''}><summary class="btn ghost sm">Ver más (${rows.length - 4})</summary>${rows.slice(4).join('')}</details>` : rows.join(''));
function navTabs(d) {
  const t = today(), w = Number(store.getLocal('wkStart', 1)), ns = addDays(weekStart(t), 7);
  const tg = [['Ayer', addDays(t, -1)], ['Hoy', t], ['Mañana', addDays(t, 1)], ['Próxima semana', addDays(ns, (w + 6) % 7)], ['Próximo mes', `${addMonths(monthKey(t), 1)}-01`], ['Próximo año', `${Number(t.slice(0, 4)) + 1}-${t.slice(5, 7)}-01`]];
  return `<div class="seg nav-time" role="tablist" style="flex-wrap:wrap">${tg.map(([l, x]) => `<button type="button" role="tab" class="${x === d ? 'on' : ''}" aria-selected="${x === d}" data-act="ag.sel" data-d="${x}">${l}</button>`).join('')}</div>
    <label class="small muted">La próxima semana empieza el <select data-change="ag.wkstart">${[1, 2, 3, 4, 5, 6, 0].map((n) => `<option value="${n}" ${w === n ? 'selected' : ''}>${DAYS_LONG[n]}</option>`).join('')}</select></label>`;
}
function yesterdayExtra(d) {
  const l = store.all('tasks', (t) => t.status !== 'dropped' && t.date !== d && (t.movedFrom === d || t.origDate === d));
  return l.length ? `<section class="block"><h3 class="section-title">↪️ Pospuestas desde ayer</h3><div class="list">${l.map((t) => `<div class="row"><span class="row-main"><span class="row-title">${esc(t.title)}</span><span class="row-meta">Inicial: ${fmtShort(t.origDate || d)} · Pospuesta a: ${t.date ? fmtShort(t.date) : 'Bandeja'}${t.deadline || t.endDate ? ` · Fin: ${fmtShort(t.deadline || t.endDate)}` : ''}</span></span></div>`).join('')}</div></section>` : '';
}
regChange({
  'ag.show'(el) { const s = new Set(store.settings.agHide || []); if (el.checked) s.delete(el.dataset.v); else s.add(el.dataset.v); store.setSettings({ agHide: [...s] }); },
  'ag.hvfixed'(el) { store.setSettings({ hvFixed: el.checked }); },
});
regChange({ 'ag.wkstart'(el) { store.setLocal('wkStart', Number(el.value)); } });
{
  let drag = null;
  document.addEventListener('dragstart', (e) => { const r = e.target.closest?.('[data-oid]'); if (r) { drag = r.dataset.oid; try { e.dataTransfer.setData('text/plain', drag); } catch {} } });
  document.addEventListener('dragover', (e) => { if (drag && e.target.closest?.('[data-oid]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    const r = e.target.closest?.('[data-oid]'); if (!drag || !r) { drag = null; return; }
    e.preventDefault();
    const d = r.dataset.od, l = store.all('tasks', (t) => t.date === d && !t.time && !t.important && t.status !== 'done' && t.status !== 'dropped').sort((a, b) => (b.prio || 0) - (a.prio || 0) || (a.order ?? 1e9) - (b.order ?? 1e9));
    const a = l.findIndex((t) => t.id === drag), b = l.findIndex((t) => t.id === r.dataset.oid);
    if (a >= 0 && b >= 0 && a !== b) { l.splice(b, 0, l.splice(a, 1)[0]); l.forEach((t, i) => store.patch('tasks', t.id, { order: i, prio: 0 })); }
    drag = null;
  });
}
const MODES = [{ id: 'lista', label: 'Lista' }, { id: 'horas', label: 'Horas' }, { id: 'semana', label: 'Semana' }];

// ---------- Buscar por palabras ----------
const SEARCH_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
function searchPool() {
  const out = [], add = (title, extra, date, time, kind, act) => out.push({ title, date: date || '', time: time || '', kind, act, hay: m_utils.norm(`${title} ${extra || ''} ${kind}`) });
  for (const t of store.all('tasks', (t) => t.status !== 'dropped')) add(t.title, `${t.notes || ''} ${(t.steps || []).map((x) => x.text).join(' ')}`, t.date, t.time, t.status === 'done' ? 'Tarea hecha' : 'Tarea', `data-act="task.edit" data-id="${t.id}"`);
  for (const e of store.all('events')) add(e.title, `${e.location || ''} ${e.notes || ''}`, e.date, e.time, 'Evento', `data-act="event.edit" data-id="${e.id}"`);
  for (const p of store.all('plans')) add(p.title, p.notes, p.date, p.time, 'Plan', `data-act="plan.edit" data-id="${p.id}"`);
  for (const n of store.all('notices')) add(n.title, n.notes, n.date, n.time, 'Aviso', `data-act="notice.edit" data-id="${n.id}"`);
  for (const c of store.all('chores', (c) => !c.archived)) add(c.title, (c.steps || []).map((x) => x.text).join(' '), c.nextDue, c.time, 'Hogar', '');
  for (const h of store.all('health')) add(h.title, h.notes, h.sched === 'once' ? h.date : '', '', 'Salud', `data-act="hl.edit" data-id="${h.id}"`);
  for (const c of store.all('calCache')) { const src = store.get('calSources', c.id); if (src?.enabled === false) continue; for (const ev of c.events || []) add(ev.title, `${ev.location || ''} ${src?.name || ''}`, ev.date, ev.allDay ? '' : ev.time, 'Calendario', ''); }
  return out;
}
function searchHits(pool, q) {
  const words = m_utils.norm(q).split(' ').filter(Boolean);
  if (!words.length) return '<p class="muted small">Escribe una o varias palabras.</p>';
  const t = today(), hits = pool.filter((x) => words.every((w) => x.hay.includes(w)));
  // Primero lo que viene (de más cerca a más lejos), luego lo pasado y al final lo que no tiene fecha
  const rank = (x) => (!x.date ? 2 : x.date >= t ? 0 : 1);
  hits.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || a.time.localeCompare(b.time));
  if (!hits.length) return '<p class="muted">No encuentro nada con esas palabras.</p>';
  return `<div class="list compact">${hits.slice(0, 40).map((x) => `<div class="row ag-hit"><button type="button" class="row-main" ${x.date ? `data-act="ag.found" data-d="${x.date}"` : x.act || 'disabled'}><span class="row-title">${esc(x.title)}</span><span class="row-meta">${x.kind} · ${x.date ? `${cap(fmtShort(x.date))} ${x.date.slice(0, 4) === t.slice(0, 4) ? '' : x.date.slice(0, 4)}${x.time ? ` · ${x.time}` : ''}` : 'sin fecha'}</span></button></div>`).join('')}</div>${hits.length > 40 ? `<p class="muted small">Y ${hits.length - 40} más. Añade otra palabra para afinar.</p>` : ''}`;
}
reg({
  'ag.search'() {
    openSheet({
      title: 'Buscar',
      body: '<input type="search" name="q" placeholder="Ej.: dentista" aria-label="Palabras clave" autofocus><div data-hits aria-live="polite"></div>',
      onOpen(form) {
        const pool = searchPool(), box = form.querySelector('[data-hits]'), draw = () => { box.innerHTML = searchHits(pool, form.elements.q.value); };
        form.elements.q.addEventListener('input', draw); draw();
      },
    });
  },
  'ag.found'(el) { closeSheet(); ui.sel = el.dataset.d; ui.start = ui.sel; store.emit({ ui: true }); },
});

const __default = {
  title: 'Agenda',
  render() {
    if (!ui.sel) ui.sel = today();
    const subs = enabledModes();
    ui.mode = store.getLocal('agSub', 'lista'); if (!subs.some((m) => m.id === ui.mode)) ui.mode = subs[0].id;
    if (!ui.start) ui.start = ui.sel;
    const d = ui.sel;
    
    const ws = wkStartOf(d);
    const below = ui.mode === 'semana' ? weekBody(d) : `
      <div class="day-head"><h2>${isBlocked(d) ? '🚫 ' : ''}${cap(fmtDate(d))}</h2></div>
      ${ui.mode === 'horas' ? hourView(d) : dayList(d, true)}${ui.mode !== 'horas' && d === addDays(today(), -1) ? yesterdayExtra(d) : ''}`;
    return `
      <header class="page-head">
        <div><p class="eyebrow ag-eyebrow">${fmtMonth(monthKey(d))}</p><h1>${icon('agenda')} Agenda</h1></div>
        <button type="button" class="icon-btn" data-act="ag.search" aria-label="Buscar en la Agenda" title="Buscar">${SEARCH_ICO}</button>
        <button type="button" class="icon-btn ag-fbtn ${ui.mf.has('todo') ? '' : 'on'}" data-act="ag.fopen" aria-expanded="${!!ui.fOpen}" aria-controls="ag-filter" aria-label="Filtrar lo que se ve" title="Filtrar">${svg('filter')}</button>
      </header>
      <div class="ag-nav symnav" role="group" aria-label="Moverse en el tiempo">${navSym()}<input type="date" value="${d}" data-change="ag.goto" aria-label="Ir a una fecha"></div>
      ${monthBody(d, `<div class="ag-modes">${tabs(subs, ui.mode, 'ag.mode')}</div>${below}`)}
      `;
  },
};

// ---------- Gestión de bloques ----------
function openBlocks() {
  const list = store.all('blocks').sort((a, b) => toMin(a.start) - toMin(b.start));
  const DL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  openSheet({
    title: 'Franjas y bloques',
    body: `<p class="muted small">Bloques fijos (como el trabajo): no se puede agendar nada dentro. Huecos útiles (como los trayectos): puedes asignarles tareas.</p>
      <div class="list">${list.length ? list.map((b) => `<div class="row">
        <button class="row-main" data-act="blk.edit" data-id="${b.id}">
          <span class="row-title">${b.kind === 'hide' ? '🔒' : '🧱'} ${esc(b.name)}</span>
          <span class="row-meta">${b.start}–${b.end} · ${b.date ? `solo ${fmtShort(b.date)}` : [1, 2, 3, 4, 5, 6, 0].filter((x) => (b.days || []).map(Number).includes(x)).map((x) => DL[x]).join(' ')}${b.suggestion ? ` · ${esc(b.suggestion)}` : ''}</span>
        </button><button type="button" class="btn ghost sm" data-act="blk.copy" data-id="${b.id}" aria-label="Copiar ${esc(b.name)}">📋 Copiar</button></div>`).join('') : '<p class="muted">Aún no hay bloques.</p>'}</div>
      <div class="stack">
        <button type="button" class="btn soft" data-act="blk.new" data-kind="block">+ Hueco útil (ej.: trayecto)</button>
        <button type="button" class="btn ghost" data-act="blk.new" data-kind="hide">+ Bloque fijo (ej.: trabajo)</button>
      </div>`,
    onAction(act, el) {
      if (act === 'blk.edit') { blockEditor(store.get('blocks', el.dataset.id)); return true; }
      if (act === 'blk.new') { blockEditor(null, el.dataset.kind); return true; }
      if (act === 'blk.copy') { blockCopy(store.get('blocks', el.dataset.id)); return true; }
      return false;
    },
  });
}

function calPicker(form) {
  const hid = form.querySelector('[name=dates]'), box = form.querySelector('[data-calbox]'), sel = new Set(hid.value.split(',').filter(Boolean));
  let cur = ([...sel].sort()[0] || today()).slice(0, 7);
  const draw = () => {
    const lead = (weekday(`${cur}-01`) + 6) % 7, cells = Array.from({ length: lead }, () => '<span class="mo-cell empty"></span>');
    for (let k = 1; k <= daysInMonth(cur); k++) { const dd = `${cur}-${String(k).padStart(2, '0')}`; cells.push(`<button type="button" class="mo-cell ${sel.has(dd) ? 'on' : ''}" data-day="${dd}">${k}</button>`); }
    box.innerHTML = `<div class="cal-nav"><button type="button" class="icon-btn" data-c="-1">‹</button><strong>${fmtMonth(cur)}</strong><button type="button" class="icon-btn" data-c="1">›</button></div><div class="mo-head">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="mo-grid">${cells.join('')}</div><p class="small muted">${sel.size} día(s) seleccionado(s)</p>`;
  };
  box.addEventListener('click', (e) => {
    const bt = e.target.closest('button'); if (!bt) return; e.preventDefault();
    if (bt.dataset.c) cur = addMonths(cur, Number(bt.dataset.c)); else if (bt.dataset.day) { sel.has(bt.dataset.day) ? sel.delete(bt.dataset.day) : sel.add(bt.dataset.day); hid.value = [...sel].sort().join(','); }
    draw();
  });
  form.querySelectorAll('[name=rec]').forEach((r) => r.addEventListener('change', () => { box.hidden = form.querySelector('[name=rec]:checked')?.value !== 'manual'; }));
  draw();
}
function blockCopy(src, d) {
  if (!src) return;
  const { id, createdAt, updatedAt, skip, evId, evRole, virtual, ...rest } = src;
  const c = { ...rest, name: `${src.name} (copia)` };
  if (virtual) Object.assign(c, { date: d || '', days: [], dates: [], from: null, every: 1, transport: { on: false } });
  blockEditor(c, c.kind || 'block', true);
}
function blockEditor(b, kind = 'block', copy = false) {
  const v = b || { name: kind === 'hide' ? 'Trabajo' : 'Trayecto', kind, start: kind === 'hide' ? '09:00' : '08:00', end: kind === 'hide' ? '17:00' : '08:40', days: [1, 2, 3, 4, 5], date: '', suggestion: kind === 'hide' ? '' : 'Lectura o repasar', color: '#8ecae6' };
  openSheet({
    title: copy ? 'Copiar bloque' : b ? 'Editar bloque' : 'Nuevo bloque',
    onOpen: calPicker,
    body: `
      ${copy ? '<p class="muted small">Es una copia: cambia los días, la fecha o la hora y pulsa Guardar. El original no se toca.</p>' : ''}
      ${field('Nombre', `<input name="name" required value="${esc(v.name)}">`)}
      ${field('Tipo', chips('kind', [{ v: 'block', l: '🧱 Hueco útil (trayectos…)' }, { v: 'hide', l: '🔒 Bloque fijo (trabajo…)' }], v.kind))}
      <div class="grid2">${field('Desde', `<input type="time" name="start" required value="${v.start}">`)}${field('Hasta', `<input type="time" name="end" required value="${v.end}">`)}</div>
      <div class="field"><label>Días de la semana</label>
        <div class="quick-row">
          <button type="button" class="btn ghost sm" data-act="blk.days" data-v="1,2,3,4,5,6,0">Todos</button>
          <button type="button" class="btn ghost sm" data-act="blk.days" data-v="1,2,3,4,5">L–V</button>
          <button type="button" class="btn ghost sm" data-act="blk.days" data-v="6,0">Fin de semana</button>
        </div>
        ${weekdayPicker('days', v.days || [])}
        <small class="hint">Se repite cada semana y aparece solo en la agenda.</small></div>
      ${field('…o solo un día', `<input type="date" name="date" value="${esc(v.date || '')}">`, 'Si eliges una fecha, el bloque aparece solo ese día.')}
      ${field('Empieza el (opcional)', `<input type="date" name="from" value="${esc(v.from || '')}">`, 'El bloque no aparece antes de esta fecha.')}
      <label class="row check-row"><input type="checkbox" name="trOn" value="1" ${v.transport?.on ? 'checked' : ''}><span class="row-main"><span class="row-title">🚌 Transporte</span><span class="row-meta">Solo en bloques fijos (trabajo): crea huecos útiles de ida y vuelta.</span></span></label>
      <div class="grid2">${field('Ida (min)', `<input type="number" name="trBefore" min="0" value="${v.transport?.before ?? 60}">`)}${field('Vuelta (min)', `<input type="number" name="trAfter" min="0" value="${v.transport?.after ?? 60}">`)}</div>
      ${field('Repetición', chips('rec', [{ v: 'weekly', l: 'Todas las semanas' }, { v: 'alt', l: 'Semanas alternas' }, { v: 'manual', l: 'Seleccionar en calendario' }], v.dates?.length ? 'manual' : v.every === 2 ? 'alt' : 'weekly'), 'Para viernes distintos: crea otro bloque solo con el viernes y elige «Semanas alternas» o fechas manuales.')}
      <div class="grid2">${field('Alternas: empieza el', `<input type="date" name="anchor" value="${esc(v.anchor || '')}">`)}<input type="hidden" name="dates" value="${esc((v.dates || []).join(','))}"></div>
      <div data-calbox class="cal-pick" ${v.dates?.length ? '' : 'hidden'}></div>
      ${field('Ideal para (sugerencia)', `<input name="suggestion" value="${esc(v.suggestion || '')}" placeholder="Ej.: lectura, estudio con tarjetas, podcast">`)}
      ${field('Color', `<input type="color" name="color" value="${esc(v.color || '#8ecae6')}">`)}`,
    footer: b && !copy ? '<button type="button" class="btn ghost danger-text" data-act="blk.del">Borrar</button>' : '',
    onAction(act, el, ev, form) {
      if (act === 'blk.del') { store.del('blocks', b.id); closeSheet(); toast('Bloque borrado.'); return true; }
      if (act === 'blk.days') {
        const set = el.dataset.v.split(',');
        form.querySelectorAll('input[name="days[]"]').forEach((x) => { x.checked = set.includes(x.value); });
        return true;
      }
      return false;
    },
    onSubmit(o) {
      if (!o.name || !o.start || !o.end) return false;
      const dts = (o.dates || '').split(/[ ,;]+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
      if (!(o.days || []).length && !o.date && !dts.length) { toast('Elige algún día de la semana o una fecha.'); return false; }
      store.put('blocks', { ...(copy ? {} : (b || {})), name: o.name, kind: o.kind || 'block', start: o.start, end: o.end, days: (o.days || []).map(Number), date: o.date || null, from: o.from || null, every: o.rec === 'alt' ? 2 : 1, anchor: o.anchor || today(), dates: o.rec === 'manual' ? dts : [], transport: { on: !!o.trOn, before: o.trBefore === '' ? 60 : num(o.trBefore), after: o.trAfter === '' ? 60 : num(o.trAfter) }, suggestion: o.suggestion, color: o.color });
      toast(copy ? 'Bloque copiado.' : 'Bloque guardado.', copy ? { emoji: '📋' } : undefined);
    },
  });
}

{
  let sx = 0, sy = 0, st = 0, ok = false;
  const onAgenda = () => /^#\/agenda/.test(location.hash) && !document.body.classList.contains('sheet-open');
  const noSwipe = (t) => { for (let e = t; e && e !== document.body; e = e.parentElement) { if (e.matches?.('input, select, textarea, .sheet')) return true; if (e.scrollWidth > e.clientWidth + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowX)) return true; } return false; };
  document.addEventListener('touchstart', (e) => { ok = onAgenda() && e.touches.length === 1 && !noSwipe(e.target); if (ok) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); } }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - st > 700) return;
    actions['ag.swipe']?.({ dataset: { v: dx < 0 ? '1' : '-1' } });
  }, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (!onAgenda() || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) return;
    if (e.key === 'ArrowLeft') actions['ag.step']?.({ dataset: { v: '-1' } });
    if (e.key === 'ArrowRight') actions['ag.step']?.({ dataset: { v: '1' } });
  });
}
// Cambia de día con un pequeño desplazamiento hacia el lado que toca
function slide(d, v) {
  ui.more = false; goTo(d); store.emit({ ui: true });
  setTimeout(() => { try { document.getElementById('view').animate([{ opacity: 0, transform: `translateX(${v > 0 ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); } catch {} }, 20);
}
const goTo = (d) => { ui.sel = d; if (!ui.start || d < ui.start || d > addDays(ui.start, 13)) ui.start = d; };
reg({
  'ag.sel'(el) { ui.more = false; goTo(el.dataset.d); store.emit({ ui: true }); },
  'ag.pick'(el) { store.setLocal('agSub', 'lista'); goTo(el.dataset.d); store.emit({ ui: true }); },
  'ag.mode'(el) { store.setLocal('agSub', el.dataset.v); goTo(ui.sel || today()); store.emit({ ui: true }); },
  'ag.today'() { ui.sel = today(); ui.start = today(); store.emit({ ui: true }); },
  'ag.shift'(el) {
    const v = Number(el.dataset.v);
    if (ui.mode === 'mes') {
      const k = addMonths(monthKey(ui.sel), v);
      ui.sel = `${k}-${String(Math.min(dayOfMonth(ui.sel), daysInMonth(k))).padStart(2, '0')}`;
    } else {
      ui.sel = addDays(ui.sel, 7 * v);
      ui.start = addDays(ui.start || ui.sel, 7 * v);
    }
    store.emit({ ui: true });
  },
  // Deslizar: siempre al mes siguiente o al anterior, mires como mires
  'ag.swipe'(el) {
    const v = Number(el.dataset.v), base = ui.sel || today(), k = addMonths(monthKey(base), v);
    slide(`${k}-${String(Math.min(dayOfMonth(base), daysInMonth(k))).padStart(2, '0')}`, v);
  },
  // Flechas del teclado: el día (o la semana) de al lado
  'ag.step'(el) { const v = Number(el.dataset.v); slide(addDays(ui.sel || today(), (ui.mode === 'semana' ? 7 : 1) * v), v); },
  'ag.blockNew'() { blockEditor(null, 'block'); },
  'ag.blocks'() { openBlocks(); },
  'ag.blockUse'(el) {
    const d = el.dataset.d;
    const b = blockById(el.dataset.id, d);
    const pool = store.all('tasks', (t) => !['done', 'dropped'].includes(t.status) && !(t.date === d && t.time && toMin(t.time) >= toMin(b.start) && toMin(t.time) < toMin(b.end))).sort((a, c) => (a.date || '9').localeCompare(c.date || '9')).slice(0, 60);
    const projs = store.all('projects', (p) => !p.status || p.status === 'activo');
    openSheet({
      title: `${b.name} · ${b.start}–${b.end}`,
      body: `${b.suggestion ? `<p class="muted">Ideal para: <strong>${esc(b.suggestion)}</strong></p>` : ''}
        <p class="label">Asignar una tarea a este bloque</p>
        ${pool.length ? `<div class="list">${pool.map((t) => `<div class="row"><button type="button" class="row-main" data-act="blk.assign" data-id="${t.id}"><span class="row-title">${esc(t.title)}</span><span class="row-meta">${t.date ? fmtShort(t.date) + (t.time ? ' · ' + t.time : '') : 'Bandeja'}</span></button></div>`).join('')}</div>` : '<p class="muted">No hay tareas sin hora para asignar.</p>'}
        <button type="button" class="btn soft" data-act="blk.newTask">+ Crear tarea para este bloque</button>
        <button type="button" class="btn ghost" data-act="blk.copyThis">📋 Copiar este hueco útil</button>
        ${projs.length ? `<p class="label">…o un proyecto</p><div class="list">${projs.map((p) => `<div class="row"><button type="button" class="row-main" data-act="blk.assignProj" data-id="${p.id}"><span class="row-title">${p.emoji || '📁'} ${esc(p.name)}</span></button></div>`).join('')}</div>` : ''}`,
      onAction(act, x) {
        const dur = toMin(b.end) - toMin(b.start);
        if (act === 'blk.assignProj') { const pr = store.get('projects', x.dataset.id); store.put('tasks', { title: pr.name, date: d, time: b.start, duration: dur, important: false, basic: false, status: 'todo', steps: [], reminders: [], spent: 0, area: 'proyectos', projectId: pr.id, emoji: pr.emoji || '📁' }); closeSheet(); toast('Proyecto asignado al bloque.', { emoji: '🧱' }); return true; }
        if (act === 'blk.assign') { store.patch('tasks', x.dataset.id, { date: d, time: b.start, duration: store.get('tasks', x.dataset.id).duration || dur }); closeSheet(); toast('Asignada al bloque.', { emoji: '🧱' }); return true; }
        if (act === 'blk.copyThis') { blockCopy(b, d); return true; }
        if (act === 'blk.newTask') { closeSheet(); openTaskEditor(null, { date: d, time: b.start, duration: dur, title: b.suggestion || '' }); return true; }
        return false;
      },
    });
  },
  'ag.calInfo'(el) {
    const it = itemsForDate(el.dataset.d).find((i) => i.key === el.dataset.key);
    if (!it) return;
    const ev = it.ref;
    openSheet({
      title: it.title,
      body: `<p>${cap(fmtDate(el.dataset.d))}${it.time ? ` · ${it.time}` : ' · Todo el día'}${it.duration ? ` · ${fmtDur(it.duration)}` : ''}</p>
        ${ev.location ? `<p>📍 ${esc(ev.location)}</p>` : ''}
        ${it.source ? `<p class="muted small">De tu calendario «${esc(it.source)}» (solo lectura)</p>` : ''}
        ${ev.description ? `<p class="muted small">${esc(ev.description).slice(0, 400)}</p>` : ''}`,
    });
  },
});
regChange({ 'ag.goto'(el) { if (el.value) { ui.sel = el.value; ui.start = el.value; store.emit({ ui: true }); } } });
globalThis.__blockEditor = blockEditor;
return { default: __default, openBlocks, itemRow, KIND_LABEL };
})();

