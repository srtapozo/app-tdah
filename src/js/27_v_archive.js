// ===== js/views/archive.js =====
const m_views_archive = (() => {
const { store } = m_store;
const { esc, today, addDays, relDay, fmtDur, plural } = m_utils;
const { reg, tabs, empty } = m_ui;
const { icon, svg } = m_icons;
// Archivo: lo soltado (recuperable) y lo hecho (para ver todo lo que has avanzado).





const ui = { tab: 'soltadas' };

const __default = {
  title: 'Archivo',
  render() {
    const dropped = store.all('tasks', (t) => t.status === 'dropped').sort((a, b) => (b.droppedAt || 0) - (a.droppedAt || 0));
    const since = addDays(today(), -30);
    const done = store.all('tasks', (t) => t.status === 'done' && (t.doneDate || '') >= since).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const spent = done.reduce((a, t) => a + (t.spent || 0), 0);
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('archivo')} Archivo</h1></div></header>
      ${tabs([{ id: 'soltadas', label: `🍃 Soltadas (${dropped.length})` }, { id: 'hechas', label: `✨ Hechas (${done.length})` }], ui.tab, 'arch.tab')}
      <div class="tab-body">
      ${ui.tab === 'soltadas'
        ? (dropped.length ? `<p class="muted small">Soltar también es decidir. Si alguna vuelve a importar, recupérala.</p>
            <div class="list">${dropped.map((t) => `<div class="row"><span class="row-main"><span class="row-title">${esc(t.title)}</span></span>
              <button class="btn soft sm" data-act="task.restore" data-id="${t.id}">Recuperar</button>
              <button class="icon-btn sm" data-act="task.purge" data-id="${t.id}" aria-label="Borrar para siempre">${svg('trash')}</button></div>`).join('')}</div>`
          : empty('🍃', 'Nada soltado. Cuando sueltes algo, quedará aquí por si acaso.'))
        : (done.length ? `<p class="lead">En los últimos 30 días has hecho <strong>${plural(done.length, 'cosa', 'cosas')}</strong>${spent ? ` y registrado <strong>${fmtDur(spent)}</strong> de trabajo` : ''}. Todo eso cuenta.</p>
            <div class="list compact">${done.map((t) => `<div class="row mini"><span class="time-pill">${relDay(t.doneDate)}</span><span class="row-title">✓ ${esc(t.title)}</span>${t.spent ? `<span class="small muted">${fmtDur(t.spent)}${t.duration ? ` / ${fmtDur(t.duration)}` : ''}</span>` : ''}</div>`).join('')}</div>`
          : empty('✨', 'Aquí verás todo lo que vayas haciendo.'))}
      </div>`;
  },
};

reg({ 'arch.tab'(el) { ui.tab = el.dataset.v; store.emit({ ui: true }); } });
return { default: __default };
})();

