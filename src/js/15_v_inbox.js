// ===== js/views/inbox.js =====
const m_views_inbox = (() => {
const { store } = m_store;
const { esc, today, addDays } = m_utils;
const { inboxTasks, newTask, addToShopping } = m_core;
const { reg, regSubmit, toast, openSheet, closeSheet, empty } = m_ui;
const { taskRow } = m_editors;
const { icon, svg } = m_icons;
const { msg } = m_messages;
const { regChange } = m_ui;
// Bandeja: captura rápida sin fechas. Vaciar la cabeza sin tener que decidir.








const __default = {
  title: 'Bandeja',
  render() {
    const items = inboxTasks(), sp = globalThis.__space(), jd = globalThis.__garden(), gk = globalThis.__greek();
    return `
      <header class="page-head">
        <div><p class="eyebrow">Captura rápida</p><h1>${icon('bandeja')} Bandeja</h1></div>
      </header>
      <p class="muted">Aquí no hay fechas ni prisas. Apunta y olvídate: ya decidirás cuándo.</p>
      <form class="capture" data-submit="inbox.add">
        <input id="inbox-input" name="title" placeholder="Escribe y pulsa Intro…" aria-label="Nueva idea" autocomplete="off" enterkeyhint="done">
        <button class="btn primary" type="submit" aria-label="Guardar">${svg('plus')}</button>
      </form>
      ${sp ? globalThis.__belt(items) : jd ? m_semillero.view(items) : gk ? m_anforas.view(items) : ''}
      ${items.length ? `<div class="list">${items.map((t) => taskRow(t, {
        actions: `<div class="row-actions">
          <button class="btn soft sm" data-act="${sp ? 'ibx.today' : jd ? 'sm.plant' : gk ? 'anf.go' : 'task.today'}" data-id="${t.id}">${sp ? 'A órbita' : 'Hoy'}</button>
          <button class="icon-btn sm" data-act="inbox.more" data-id="${t.id}" aria-label="Más opciones">${svg('more')}</button>
        </div>`,
      })).join('')}</div>
      <p class="muted small center">No hace falta vaciarla hoy.</p>`
      : empty('🫧', 'Bandeja vacía. Tu cabeza, un poco más ligera.')}
    `;
  },
};

regSubmit({
  'inbox.add'(o, form) {
    if (!o.title) return;
    newTask({ title: o.title, date: null });
    form.reset();
    toast(msg('inbox'), { emoji: '📥' });
  },
});

reg({
  'inbox.more'(el) {
    const t = store.get('tasks', el.dataset.id);
    if (!t) return;
    const projects = store.all('projects', (p) => p.status !== 'hecho');
    openSheet({
      title: t.title,
      size: 'compact',
      body: `<div class="stack">
        <button type="button" class="btn soft" data-act="ib.date" data-v="1">📅 Mañana</button>
        <button type="button" class="btn soft" data-act="ib.date" data-v="7">📅 En una semana</button>
        <button type="button" class="btn soft" data-act="task.edit" data-id="${t.id}">✏️ Elegir fecha y detalles</button>
        <p class="label">Convertir en…</p>
        <button type="button" class="btn ghost" data-act="ib.shop">🛒 Algo de la lista de la compra</button>
        <button type="button" class="btn ghost" data-act="ib.plan">🎉 Idea de plan</button>
        ${projects.length ? `<label class="field"><span class="label">Paso de un proyecto</span><select data-change="ib.project" data-id="${t.id}"><option value="">Elegir proyecto…</option>${projects.map((p) => `<option value="${p.id}">${esc(p.emoji || '🗂️')} ${esc(p.name)}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="btn ghost" data-act="ib.drop">🍃 Soltar (va al Archivo)</button>
      </div>`,
      onAction(act, b) {
        if (act === 'ib.date') { store.patch('tasks', t.id, { date: addDays(today(), Number(b.dataset.v)) }); closeSheet(); toast('Programada.'); return true; }
        if (act === 'ib.shop') { addToShopping(t.title); store.del('tasks', t.id); closeSheet(); toast('Pasada a la lista de la compra.', { emoji: '🛒' }); return true; }
        if (act === 'ib.plan') { store.put('plans', { title: t.title, date: null, notes: t.notes || '' }); store.del('tasks', t.id); closeSheet(); toast(globalThis.__modOn('gente') ? 'Guardada en Mi gente, con los planes.' : 'Guardada en Ocio, con los planes.', { emoji: '🎉' }); return true; }
        if (act === 'ib.drop') { closeSheet(); store.patch('tasks', t.id, { status: 'dropped', droppedAt: Date.now() }); toast(msg('drop'), { emoji: '🍃' }); return true; }
        if (act === 'task.edit') { closeSheet(); return false; }
        return false;
      },
    });
  },
});


regChange({
  'ib.project'(el) {
    if (!el.value) return;
    store.patch('tasks', el.dataset.id, { projectId: el.value, area: 'proyecto' });
    closeSheet();
    toast('Añadida como paso del proyecto.', { emoji: '🗂️' });
  },
});
return { default: __default };
})();

