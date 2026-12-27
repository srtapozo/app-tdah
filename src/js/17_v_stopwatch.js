// ===== js/views/stopwatch.js =====
const m_views_stopwatch = (() => {
const { store } = m_store;
const { esc, today, fmtClock, fmtDur } = m_utils;
const { tasksOn, inboxTasks, newTask, completeTask } = m_core;
const { reg, toast, openSheet, toggle } = m_ui;
const { icon, svg } = m_icons;
// Cronómetro libre: empezar YA y decidir después a qué tarea asignar el tiempo.






const W = () => store.getLocal('stopwatch', { acc: 0, since: null });
const elapsed = (w) => w.acc + (w.since ? Date.now() - w.since : 0);

const __default = {
  title: 'Cronómetro',
  render() {
    const w = W();
    const ms = elapsed(w);
    const running = !!w.since;
    const log = store.getLocal('swlog', []).slice(0, 5);
    return `
      <header class="page-head"><div><p class="eyebrow">Sin preparar nada</p><h1>${icon('crono')} Cronómetro libre</h1></div></header>
      <p class="muted">Dale a empezar y ponte con lo que sea. Luego decides a qué tarea asignar el tiempo.</p>
      <section class="stopwatch ${running ? 'running' : ''}">
        <div id="sw-time" class="sw-time">${fmtClock(ms)}</div>
        <div class="sw-actions">
          ${running
            ? `<button class="btn soft xl" data-act="sw.pause">${svg('pause')} Pausa</button>`
            : `<button class="btn primary xl" data-act="sw.start">${svg('play')} ${ms ? 'Seguir' : 'Empezar'}</button>`}
          ${ms ? `<button class="btn soft" data-act="sw.assign">✅ Terminar y asignar</button><button class="btn ghost" data-act="sw.reset">Reiniciar</button>` : ''}
        </div>
      </section>
      ${log.length ? `<section class="block"><h3 class="section-title">Últimos registros</h3>
        <div class="list compact">${log.map((l) => `<div class="row mini"><span class="row-title">${esc(l.title)}</span><span class="muted small">${fmtDur(l.min)}</span></div>`).join('')}</div></section>` : ''}
    `;
  },
  mount() {
    this.iv = setInterval(() => {
      const el = document.getElementById('sw-time');
      if (el) el.textContent = fmtClock(elapsed(W()));
    }, 500);
  },
  unmount() { clearInterval(this.iv); },
};

reg({
  'sw.start'() { const w = W(); store.setLocal('stopwatch', { ...w, since: Date.now() }); },
  'sw.pause'() { const w = W(); store.setLocal('stopwatch', { acc: elapsed(w), since: null }); },
  'sw.reset'() { store.setLocal('stopwatch', { acc: 0, since: null }); },
  'sw.assign'() {
    const w = W();
    const min = Math.max(1, Math.round(elapsed(w) / 60000));
    store.setLocal('stopwatch', { acc: elapsed(w), since: null });
    const options = [...tasksOn(today()), ...inboxTasks()];
    openSheet({
      title: `¿A qué asignamos ${fmtDur(min)}?`,
      body: `
        ${options.length ? `<div class="field"><label>Tarea</label><select name="taskId"><option value="">— Ninguna (solo registrar) —</option>
          ${options.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select></div>` : ''}
        <div class="field"><label>…o crea una nueva</label><input name="newTitle" placeholder="Ej.: ordenar papeles"></div>
        ${toggle('markDone', 'Marcarla como hecha', true)}`,
      submit: 'Guardar tiempo',
      onSubmit(o) {
        let t = o.taskId ? store.get('tasks', o.taskId) : null;
        if (!t && o.newTitle) t = newTask({ title: o.newTitle, date: today() });
        if (t) {
          store.patch('tasks', t.id, { spent: (t.spent || 0) + min });
          if (o.markDone) completeTask(t.id, { silent: true });
        }
        const log = store.getLocal('swlog', []);
        store.setLocal('swlog', [{ title: t?.title || 'Tiempo libre', min, at: Date.now() }, ...log].slice(0, 20), { silent: true });
        store.setLocal('stopwatch', { acc: 0, since: null });
        toast(`${fmtDur(min)} registrados. ¡Bien hecho!`, { emoji: '⏱️' });
      },
    });
  },
});
return { default: __default };
})();

