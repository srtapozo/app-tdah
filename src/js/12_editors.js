// ===== js/editors.js =====
const m_editors = (() => {
const { store } = m_store;
const { esc, today, addDays, relDay, fmtDur, num, toMin, fromMin } = m_utils;
const { openSheet, closeSheet, reg, toast, chips, toggle, field, reminderEditor, readReminders, stepsEditor, readSteps, confirmSheet } = m_ui;
const { svg } = m_icons;
const { newTask, completeTask, dropTask, moveTask, patchDay, day, smartPostpone } = m_core;
const { msg } = m_messages;
// Editores compartidos (tarea, evento, captura rápida) y acciones globales sobre tareas.







const DURATIONS = [5, 15, 30, 45, 60, 90];
const AREA_TYPES = [{ v: 'general', l: 'General' }, { v: 'hogar', l: 'Hogar' }, { v: 'estudio', l: 'Estudio' }, { v: 'salud', l: 'Salud' }, { v: 'ocio', l: 'Ocio' }];
globalThis.__areaLabel = (t) => { const a = AREA_TYPES.find((x) => x.v === t?.area); return a && a.v !== 'general' ? a.l : ''; };
const areaChips = (val) => `<div class="field"><label>¿De qué es?</label>${chips('area', AREA_TYPES, val || 'general')}<small class="hint">Así aparece también en su módulo (Hogar, Estudio…).</small></div>`;

// Fila de tarea reutilizable
function taskRow(t, { actions = '', showDate = false } = {}) {
  const meta = [];
  if (showDate && t.date) meta.push(relDay(t.date));
  if (t.time) meta.push(`🕒 ${t.time}`);
  if (t.duration) meta.push(`${fmtDur(t.duration)}`);
  if (t.steps?.length) meta.push(`👣 ${t.steps.filter((s) => s.done).length}/${t.steps.length}`);
  if (t.date && t.avisos !== false && t.reminders?.length) meta.push('🔔');
  if (t.basic) meta.push('🔋 esencial');
  { const al = globalThis.__areaLabel(t); if (al) meta.push(al); }
  return `<div style="${globalThis.__cat('task', t)}" class="row cat task-row ${t.important ? 'is-important' : ''}">
    <button class="check" data-act="task.done" data-id="${t.id}" aria-label="Marcar «${esc(t.title)}» como hecha"></button>
    <button class="row-main" data-act="task.edit" data-id="${t.id}">
      <span class="row-title">${t.emoji ? `${t.emoji} ` : ''}${esc(t.title)}${t.important ? ' <span class="star" title="Importante">★</span>' : ''}${t.urgent ? ' 🚨' : ''}</span>
      ${meta.length ? `<span class="row-meta">${meta.join(' · ')}</span>` : ''}
    </button>
    ${actions}
  </div>`;
}

// ---------- Editor de tarea ----------
// Un solo interruptor de aviso para toda la tarjeta: suena si tiene fecha, hora y el interruptor puesto (y con él, los pasos con hora)
const alertsOn = (t) => t.avisos ?? !!(t.reminders?.length || t.alertSteps || t.steps?.some((x) => x.alert));
const alertHint = (on, date, time) => (!on ? 'Suena si tiene fecha y hora' : !date ? 'Falta la fecha para que suene' : !time ? `Falta la hora para que suene. <button type="button" class="link" data-act="rem.hour">Poner a las ${esc(store.settings.defaultHour || '09:00')}</button>` : 'Sonará también en los pasos que tengan hora');
function alertField(v) {
  const on = alertsOn(v);
  return `<div class="field av-field"><label class="toggle"><input type="checkbox" name="avisos" data-change="rem.on" ${on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">🔔 Avisarme</span></label>
    <small class="hint" data-av-hint>${alertHint(on, v.date, v.time)}</small>
    <div class="av-body" ${on ? '' : 'hidden'}>${reminderEditor(v.reminders?.length ? v.reminders : store.settings.defaultReminders || [1440, 60, 10], { label: '¿Con cuánta antelación?' })}</div></div>`;
}
const alertSync = (form) => { const f = form?.querySelector('.av-field'); if (!f) return; const on = form.elements.avisos.checked; f.querySelector('.av-body').hidden = !on; f.querySelector('[data-av-hint]').innerHTML = alertHint(on, form.elements.date.value, form.elements.time.value); };
document.addEventListener('input', (e) => { if (e.target.matches?.('.sheet [name=date], .sheet [name=time]')) alertSync(e.target.form); });
function openTaskEditor(t = null, defaults = {}) {
  const isNew = !t;
  const v = t || { title: '', date: today(), time: '', duration: null, important: false, basic: false, steps: [], reminders: [], notes: '', ...defaults };
  const durOpts = DURATIONS.map((d) => ({ v: d, l: fmtDur(d) }));
  const set = [v.steps?.length && `${v.steps.length} ${v.steps.length === 1 ? 'paso' : 'pasos'}`, v.important && 'importante', v.urgent && 'urgente', v.basic && 'esencial', v.buro && 'burocracia', v.endDate && 'fecha de fin', v.notes && 'notas'].filter(Boolean);
  const custom = v.duration && !DURATIONS.includes(Number(v.duration)) ? v.duration : '';
  openSheet({
    title: isNew ? 'Nueva tarea' : 'Editar tarea',
    body: `
      ${field('¿Qué quieres hacer?', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: llamar al dentista" ${isNew ? 'autofocus' : ''}>`)}
      <div class="field"><label>¿Cuándo?</label>
        <div class="chips">
          <button type="button" class="chip-btn" data-act="date.quick" data-v="">📥 Sin fecha</button>
          <button type="button" class="chip-btn" data-act="date.quick" data-v="0">Hoy</button>
          <button type="button" class="chip-btn" data-act="date.quick" data-v="1">Mañana</button>
          <button type="button" class="chip-btn" data-act="date.quick" data-v="7">En una semana</button>
        </div>
        <div class="grid2">
          <input type="date" name="date" value="${esc(v.date || '')}" aria-label="Fecha">
          <input type="time" name="time" value="${esc(v.time || '')}" aria-label="Hora (opcional)">
        </div>
        <small class="hint">Sin fecha va a la Bandeja. La hora es opcional.</small>
      </div>
      <div class="field"><label>¿Cuánto crees que te llevará?</label>
        ${chips('duration', durOpts, custom ? '' : v.duration)}
        <input type="number" name="durationCustom" min="1" max="600" inputmode="numeric" placeholder="Otro (min)" value="${esc(custom)}" class="sm-input">
      </div>
      ${alertField(v)}
      <details class="add-more"><summary>Más detalles${set.length ? ` <small>${set.join(' · ')}</small>` : ''}</summary>
        ${stepsEditor(v.steps, v.title)}
        ${toggle('important', 'Importante ⭐', v.important)}
        ${toggle('urgent', 'Urgente 🚨', v.urgent, 'En el semáforo solo tienes que confirmarla: sale la primera')}
        ${toggle('basic', 'Esencial 🔋', v.basic, 'Se propone como mínimo en el modo básico de «Ahorro de batería»')}
        ${toggle('buro', 'Burocracia 🗂️', v.buro, 'DNI, pasaporte, citas en organismos…')}
        ${globalThis.__diffField ? globalThis.__diffField(v) : ''}
        ${field(`Ver en ${m_names.name('avisos')}`, chips('radar', [{ v: 'auto', l: 'Automático' }, { v: 'si', l: 'Sí' }, { v: 'no', l: 'No' }], v.radar || 'auto'))}
        ${field('Fecha de fin', `<input type="date" name="endDate" value="${esc(v.endDate || '')}">`)}
        ${field('Notas', `<textarea name="notes" rows="2" placeholder="Opcional">${esc(v.notes || '')}</textarea>`)}
        ${globalThis.__noteLink(t)}
      </details>
    `,
    footer: isNew ? '' : `<button type="button" class="btn ghost" data-act="taskedit.drop">🍃 Soltar</button>`,
    submit: isNew ? 'Guardar' : 'Guardar cambios',
    onAction(act, el, ev, form) {
      if (act === 'taskedit.drop') { closeSheet(); dropTask(t.id); return true; }
      return false;
    },
    onSubmit(o) {
      if (!o.title) { toast('Ponle un nombre, aunque sea corto.'); return false; }
      const duration = num(o.durationCustom) || num(o.duration) || null;
      const rec = {
        ...(t || {}), ...defaults,
        title: o.title, date: o.date || null, endDate: o.endDate && o.date && o.endDate >= o.date ? o.endDate : null, time: o.date ? (o.time || null) : null, duration,
        area: t?.area || defaults.area || 'general', important: !!o.important, buro: !!o.buro, radar: o.radar || 'auto', urgent: !!o.urgent, avisos: !!o.avisos, alertSteps: !!o.avisos, basic: !!o.basic, difficulty: o.difficulty || '', steps: readSteps(o, t?.steps || []), reminders: readReminders(o), notes: o.notes || '',
      };
      rec.noteIds = String(o.noteIds || '').split(',').filter(Boolean);
      if (t) store.all('notes', (x) => x.taskId === t.id && !rec.noteIds.includes(x.id)).forEach((x) => store.patch('notes', x.id, { taskId: '' }));
      if (isNew) { const nt = newTask(rec); if (nt?.id) store.patch('tasks', nt.id, { buro: rec.buro, radar: rec.radar, avisos: rec.avisos, ...(rec.endDate ? { endDate: rec.endDate } : {}) }); try { globalThis.__newTodayAsk?.({ ...rec, id: nt?.id }); } catch {} toast(rec.date ? `Guardada para ${relDay(rec.date).toLowerCase()}.` : msg('inbox')); }
      else store.put('tasks', rec);
    },
  });
}

reg({
  'date.quick'(el) {
    const form = el.closest('form');
    const inp = form.querySelector('[name=date]');
    inp.value = el.dataset.v === '' ? '' : addDays(today(), Number(el.dataset.v));
    el.parentElement.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('on', b === el));
    alertSync(form);
  },
  'rem.hour'(el) { const f = el.closest('form'); f.elements.time.value = store.settings.defaultHour || '09:00'; alertSync(f); },
});

m_ui.regChange({ 'rem.on'(el) { alertSync(el.form); } });

// ---------- Editor de evento ----------
// Transporte: el tiempo estimado de llegada se guarda como dos bloques (ida antes y vuelta después del evento)
function syncTravel(ev) {
  store.all('blocks', (b) => b.evId === ev.id).forEach((b) => store.del('blocks', b.id));
  const trav = Number(ev.travel) || 0;
  if (!trav || !ev.time || !ev.date) return;
  const t0 = toMin(ev.time), t1 = Math.min(1439, t0 + (Number(ev.duration) || 60));
  const mk = (role, a, b) => {
    if (b - a < 1) return;
    store.put('blocks', { name: `Transporte · ${ev.title}`, kind: 'block', start: fromMin(a), end: fromMin(b), days: [], date: ev.date, suggestion: 'Podcast, lectura o música', color: '#8ecae6', evId: ev.id, evRole: role });
  };
  mk('ida', Math.max(0, t0 - trav), t0);
  mk('vuelta', t1, Math.min(1439, t1 + trav));
}
function openEventEditor(e = null, defaults = {}) {
  const isNew = !e;
  const v = e || { title: '', date: today(), time: '10:00', duration: 60, important: false, reminders: store.settings.defaultReminders, location: '', notes: '', ...defaults };
  openSheet({
    title: isNew ? 'Nuevo evento' : 'Editar evento',
    body: `
      ${field('Evento', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: dentista" ${isNew ? 'autofocus' : ''}>`)}
      <div class="grid3">
        ${field('Día', `<input type="date" name="date" required value="${esc(v.date)}">`)}
        ${field('Hora', `<input type="time" name="time" value="${esc(v.time || '')}">`)}
        ${field('Duración (min)', `<input type="number" name="duration" min="0" inputmode="numeric" value="${esc(v.duration ?? '')}">`)}
      </div>
      ${field('Fecha de fin (opcional)', `<input type="date" name="endDate" value="${esc(v.endDate || '')}">`, 'Para eventos de varios días.')}
      ${toggle('important', 'Importante ⭐', v.important)}
      ${toggle('buro', 'Burocracia 🗂️', v.buro, 'DNI, pasaporte, citas en organismos…')}
      ${field('Ver en Radar', chips('radar', [{ v: 'auto', l: 'Automático' }, { v: 'si', l: 'Sí' }, { v: 'no', l: 'No' }], v.radar || 'auto'))}
      ${field('Lugar', `<input name="location" value="${esc(v.location || '')}" placeholder="Opcional">`)}
      ${field('Tiempo estimado de llegada (min)', `<input type="number" name="travel" min="0" inputmode="numeric" value="${esc(v.travel || '')}" placeholder="Ej.: 25">`, 'Se guarda como bloque «Transporte» antes y después del evento (si no pones duración, cuento 1 h).')}
      ${window.__shareField ? window.__shareField(v.shareId) : ''}
${reminderEditor(v.reminders || [])}
      ${field('Notas', `<textarea name="notes" rows="2">${esc(v.notes || '')}</textarea>`)}
    `,
    footer: isNew ? '' : '<button type="button" class="btn ghost danger-text" data-act="eventedit.del">Borrar</button>',
    onAction(act) {
      if (act === 'eventedit.del') {
        const snap = store.snapshot('events', e.id);
        const bsnap = store.all('blocks', (b) => b.evId === e.id).map((b) => store.snapshot('blocks', b.id));
        bsnap.forEach((b) => store.del('blocks', b.id));
        store.del('events', e.id); closeSheet();
        toast('Evento borrado.', { undo: () => { store.restore('events', snap); bsnap.forEach((b) => store.restore('blocks', b)); } });
        return true;
      }
      return false;
    },
    onSubmit(o) {
      if (!o.title || !o.date) { toast('Falta el nombre o el día.'); return false; }
      const saved = store.put('events', { ...(e || {}), shareId: o.shareId ?? e?.shareId ?? '', title: o.title, date: o.date, endDate: o.endDate && o.endDate > o.date ? o.endDate : null, time: o.time || null, duration: num(o.duration) || null, buro: !!o.buro, radar: o.radar || 'auto', important: !!o.important, location: o.location, travel: num(o.travel) || null, notes: o.notes, reminders: readReminders(o) });
      syncTravel(saved);
      toast(isNew ? 'Evento guardado.' : 'Cambios guardados.');
    },
  });
}

// ---------- Captura rápida (botón +) ----------
function openQuickCapture() {
  openSheet({
    title: 'Sácalo de la cabeza',
    size: 'compact',
    body: `
      <p class="muted small">Escríbelo tal cual. Ya decidirás cuándo.</p>
      <input name="title" placeholder="¿Qué tienes en mente?" autofocus aria-label="Nueva idea o tarea">
      ${areaChips('general')}
      <div class="quick-row">
        <button type="button" class="btn soft" data-act="qc.today">Para hoy</button>
        <button type="button" class="btn soft" data-act="qc.event">📌 Es un evento</button>
        <button type="button" class="btn soft" data-act="qc.more">✏️ Más detalles</button>
      </div>`,
    submit: '📥 A la Bandeja',
    onAction(act, el, ev, form) {
      const title = form.querySelector('[name=title]').value.trim();
      if (act === 'qc.today') {
        if (!title) { toast('Escribe algo primero.'); return true; }
        { const area = form.querySelector('[name=area]:checked')?.value || 'general'; const nt = newTask({ title, date: today(), area }); closeSheet(); toast('Añadida a Hoy.', { emoji: '☀️' }); try { globalThis.__newTodayAsk?.({ title, date: today(), id: nt?.id }); } catch {} } return true;
      }
      if (act === 'qc.more') { closeSheet(); openTaskEditor(null, { title, date: null, area: form.querySelector('[name=area]:checked')?.value || 'general' }); return true; }
      if (act === 'qc.event') { closeSheet(); openEventEditor(null, { title }); return true; }
      return false;
    },
    onSubmit(o) {
      if (!o.title) return false;
      newTask({ title: o.title, date: null, area: o.area || 'general' });
      toast(msg('inbox'), { emoji: '📥' });
    },
  });
}

// ---------- Acciones globales sobre tareas ----------
reg({
  'task.done'(el) { completeTask(el.dataset.id); },
  'task.edit'(el) { const t = store.get('tasks', el.dataset.id); if (t) openTaskEditor(t); },
  'task.new'(el) { openTaskEditor(null, { date: el.dataset.date === 'none' ? null : (el.dataset.date || today()) }); },
  'event.new'(el) { openEventEditor(null, { date: el.dataset.date || today() }); },
  'event.edit'(el) { const e = store.get('events', el.dataset.id); if (e) openEventEditor(e); },
  'task.today'(el) { moveTask(el.dataset.id, today(), { text: 'Pasada a Hoy.' }); },
  'task.inbox'(el) { moveTask(el.dataset.id, null, { text: 'Enviada a la Bandeja. Sin prisa.' }); },
  'task.tomorrow'(el) { moveTask(el.dataset.id, addDays(today(), 1)); },
  'task.postpone'(el) {
    const snap = store.snapshot('tasks', el.dataset.id);
    const [m] = smartPostpone([el.dataset.id]);
    toast(`${msg('postpone')} (${relDay(m.date).toLowerCase()})`, { undo: () => store.restore('tasks', snap) });
  },
  'task.drop'(el) { dropTask(el.dataset.id); },
  'task.start'(el) { location.hash = `#/enfoque/${el.dataset.id}`; },
  'task.pinNow'(el) { patchDay(today(), { nowId: el.dataset.id }); closeSheet(); toast('Ahora toca esta.', { emoji: '👉' }); },
  'task.skip'(el) {
    const d = day();
    const skipped = [...(d.skipped || []).filter((x) => x !== el.dataset.id), el.dataset.id];
    patchDay(today(), { skipped, nowId: null });
    toast(msg('skip'), { emoji: '💛' });
  },
  'task.restore'(el) {
    store.patch('tasks', el.dataset.id, { status: 'todo', date: null, doneAt: null, doneDate: null });
    toast('Recuperada en la Bandeja.', { emoji: '📥' });
  },
  async 'task.purge'(el) {
    if (await confirmSheet('Se borrará para siempre. ¿Seguimos?', { ok: 'Borrar', danger: true })) store.del('tasks', el.dataset.id);
  },
  'quick.capture'() { openQuickCapture(); },
});
return { svg, DURATIONS, taskRow, openTaskEditor, openEventEditor, openQuickCapture };
})();

