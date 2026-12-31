// ===== js/vigia.js =====
// Páginas vigiladas (Estudio): el servidor lee cada página oficial (/api/watch) y aquí se compara con lo ya visto.
// Cuando aparece algo nuevo se crea una tarea «OPOS · …» esencial, importante y urgente, que sale en Radar.
(() => {
  const { store } = m_store;
  const { esc, today, plural, linkOf } = m_utils;
  const { reg, openSheet, toast, field } = m_ui;
  const { svg } = m_icons;
  const HOUR = 3600000, busy = new Set();
  const all = () => store.all('vigias').sort((a, b) => a.name.localeCompare(b.name, 'es'));

  function task(v, fresh) {
    const id = `opos-${v.id}-${fresh[0].k}`;
    if (store.get('tasks', id)) return;
    const list = fresh.slice(0, 8).map((i) => `• ${i.t}${i.u ? `\n  ${i.u}` : ''}`).join('\n');
    store.put('tasks', {
      id, title: `OPOS · ${v.name}: hay novedades`, notes: `${list}${fresh.length > 8 ? `\n… y ${fresh.length - 8} más en la página.` : ''}`, link: v.url,
      date: today(), time: null, duration: null, important: true, basic: true, urgent: true, radar: 'si', opos: true, status: 'todo', steps: [], reminders: [], spent: 0, area: 'general',
    });
  }

  async function check(id) {
    const v = store.get('vigias', id);
    if (!v || busy.has(id) || !navigator.onLine) return;
    busy.add(id);
    let res;
    try {
      const r = await fetch(`${m_sync.apiBase()}/api/watch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: v.url }) });
      res = await r.json();
      if (!r.ok && !res.error) res = { error: `Error ${r.status}` };
      if (res.error === 'No disponible en este servidor') res = { error: 'Falta actualizar el servidor' };
    } catch { res = { error: 'Sin conexión con el servidor' }; }
    busy.delete(id);
    const now = store.get('vigias', id);
    if (!now || now.url !== v.url) return;
    // Una página vacía no borra lo ya visto: puede ser un fallo de la web
    if (res.error || !res.items?.length) { store.patch('vigias', id, { tried: Date.now(), error: res.error || 'No encuentro documentos ni novedades en la página' }); return; }
    const seen = new Set(now.seen || []), fresh = res.items.filter((i) => !seen.has(i.k));
    if (now.seen && fresh.length) { task(now, fresh); toast(`OPOS · ${now.name}: hay novedades. La tienes en Hoy.`, { emoji: '📣', ms: 6000 }); }
    store.patch('vigias', id, { seen: [...fresh.map((i) => i.k), ...(now.seen || [])].slice(0, 700), checked: today(), tried: Date.now(), count: res.items.length, error: '', ...(now.seen && fresh.length ? { news: today() } : {}) });
  }
  // Una vez al día; si falló, se vuelve a probar pasada una hora
  async function checkAll(force = false) {
    if (globalThis.__modOn && !globalThis.__modOn('estudio')) return;
    for (const v of all()) if (force || (v.checked !== today() && Date.now() - (v.tried || 0) > HOUR)) await check(v.id);
  }

  const status = (v) => (v.error ? `⚠️ ${v.error}` : v.checked ? `Revisada ${v.checked === today() ? 'hoy' : `el ${v.checked.split('-').reverse().join('/')}`} · ${plural(v.count || 0, 'cosa vigilada', 'cosas vigiladas')}${v.news ? ` · última novedad: ${v.news.split('-').reverse().join('/')}` : ''}` : 'Sin revisar todavía');
  const card = () => {
    const list = all();
    return `<section class="card vg-card"><div class="vg-head"><strong>👀 Páginas vigiladas</strong><button type="button" class="btn soft sm" data-act="vg.new">+ Página</button></div>
      <p class="small muted">Pega la página de una convocatoria o bolsa. La miro una vez al día, al abrir la app, y si hay algo nuevo te dejo una tarea «OPOS».</p>
      ${list.length ? `<div class="list">${list.map((v) => `<div class="row"><button type="button" class="row-main" data-act="vg.edit" data-id="${v.id}"><span class="row-title">${esc(v.name)}</span><span class="row-meta">${esc(status(v))}</span></button>
        <a class="icon-btn sm" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="${esc(`Abrir la página de ${v.name}`)}">${svg('enlace')}</a></div>`).join('')}</div>
      <button type="button" class="btn ghost sm" data-act="vg.check">Revisar ahora</button>` : ''}</section>`;
  };
  function edit(v = null) {
    openSheet({
      title: v ? 'Página vigilada' : 'Vigilar una página',
      body: field('Nombre', `<input name="name" required maxlength="40" value="${esc(v?.name || '')}" placeholder="Ej.: UCM, Bolsa SERMAS" ${v ? '' : 'autofocus'}>`)
        + field('Dirección de la página', `<input name="url" required inputmode="url" value="${esc(v?.url || '')}" placeholder="https://…">`),
      footer: v ? '<button type="button" class="btn ghost danger-text" data-act="vg.del">Dejar de vigilar</button>' : '',
      onAction(act) {
        if (act !== 'vg.del') return false;
        const snap = store.snapshot('vigias', v.id);
        store.del('vigias', v.id); m_ui.closeSheet();
        toast('Ya no la vigilo.', { undo: () => store.restore('vigias', snap) });
        return true;
      },
      onSubmit(o) {
        const url = linkOf(o.url || '');
        if (!o.name?.trim() || !url) { toast('Revisa la dirección: tiene que empezar por https://'); return false; }
        const changed = v && v.url !== url;
        const rec = store.put('vigias', { ...(v || {}), name: o.name.trim(), url, ...(changed ? { seen: null, checked: '', count: 0, news: '' } : {}), tried: 0, error: '' });
        setTimeout(() => check(rec.id), 50);
      },
    });
  }
  reg({
    'vg.new'() { edit(); },
    'vg.edit'(el) { edit(store.get('vigias', el.dataset.id)); },
    async 'vg.check'() { toast('Mirando las páginas…', { emoji: '👀' }); await checkAll(true); },
  });
  globalThis.__vigia = { card, checkAll, check };
  setTimeout(() => checkAll(), 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAll(); });
})();
