// ===== js/views/rescue.js =====
const m_views_rescue = (() => {
const { store } = m_store;
const { esc, today, addDays, relDay, fmtDur, fmtShort, pick, uid, plural } = m_utils;
const { tasksOn, overdueTasks, inboxTasks, day, patchDay, smartPostpone, isOpen } = m_core;
const { reg, regSubmit, regChange, toast, openSheet, closeSheet, bar, empty, field } = m_ui;
const { icon, svg } = m_icons;
const { msg } = m_messages;
const { houston } = m_views_focus;
const { energyPicker } = m_views_today;
// Modos de rescate: Houston (bloqueo), Lo urgente manda (priorizar), Ahorro de batería, Anclaje.









const ui = { queue: null, idx: 0, res: { hoy: 0, pos: 0, sol: 0 }, last: [], src: '', breath: false, ground: 0, anchorPick: null, editAnchor: false };
const leftFrom = (d) => (relDay(d) === 'Ayer' ? 'Quedó de ayer' : `Quedó del ${fmtShort(d)}`);

// ================= Centro de rescate =================
function hub() {
  const dd = day();
  return `
    <header class="page-head"><div><p class="eyebrow">Zona de rescate</p><h1>${icon('rescate')} ¿Cómo estás ahora?</h1></div></header>
    <p class="muted">Elige lo que más se parezca a este momento. No hay respuesta incorrecta.</p>
    ${energyPicker(dd.energy)}
    <div class="rescue-grid">
      <button class="rescue-card r-houston" data-act="rescue.houston">
        <span class="rc-ico">${icon('houston')}</span>
        <span class="rc-title">${globalThis.__name('houston')}</span>
        <span class="rc-sub">No consigo empezar. Elige tú por mí; el tiempo solo corre cuando pulse «Empezar».</span>
      </button>
      <a class="rescue-card r-urgente" href="#/rescate/urgente">
        <span class="rc-ico">${icon('urgente')}</span>
        <span class="rc-title">Lo urgente manda</span>
        <span class="rc-sub">Tengo demasiado. Ayúdame a decidir: hoy, después o soltar.</span>
      </a>
      <a class="rescue-card r-bateria" href="#/rescate/bateria">
        <span class="rc-ico">${icon('bateria')}</span>
        <span class="rc-title">Ahorro de batería</span>
        <span class="rc-sub">Hoy todo pesa o tengo poca energía. Solo lo básico.</span>
      </a>
      <a class="rescue-card r-ancla" href="#/rescate/ancla">
        <span class="rc-ico">${icon('ancla')}</span>
        <span class="rc-title">Anclaje</span>
        <span class="rc-sub">Necesito volver al presente o un chute de dopamina.</span>
      </a>
    </div>`;
}

// ================= Lo urgente manda =================
function buildQueue(src) {
  let ids = [];
  if (src === 'bateria') {
    const f = latestFollowup();
    ids = (f?.taskIds || []).filter((id) => { const t = store.get('tasks', id); return t && isOpen(t); });
  } else if (src === 'overdue') ids = overdueTasks().map((t) => t.id);
  else if (src === 'dia') ids = [...tasksOn(today())].map((t) => t.id);
  else if (src === 'esencial') { const dd = day(); ids = tasksOn(today()).filter((t) => t.basic || (dd.keep || []).includes(t.id)).map((t) => t.id); }
  else ids = [...overdueTasks(), ...tasksOn(today()), ...inboxTasks()].map((t) => t.id);
  ui.queue = [...new Set(ids)].sort((a, b) => (store.get('tasks', b)?.urgent ? 1 : 0) - (store.get('tasks', a)?.urgent ? 1 : 0));
  ui.idx = 0; ui.res = { hoy: 0, pos: 0, sol: 0 }; ui.last = []; ui.src = src;
}

function urgent() {
  const q = ui.queue || [];
  while (ui.idx < q.length && !(store.get('tasks', q[ui.idx]) && isOpen(store.get('tasks', q[ui.idx])))) ui.idx++;
  const back = `<div class="focus-top"><a href="${day().battery ? '#/hoy' : '#/rescate'}" class="btn ghost sm">${svg('left')} ${day().battery ? 'Modo básico' : 'Rescate'}</a><span class="muted small">Lo urgente manda</span></div>`;
  if (!q.length) return `${back}${empty('🌿', 'No hay nada pendiente que ordenar. ¡Qué paz!', '<a class="btn" href="#/hoy">Ir a Hoy</a>')}`;
  if (ui.idx >= q.length) {
    if (ui.src === 'dia' && !day().semOk) patchDay(today(), { semOk: true });
    if (ui.src === 'bateria') { const f = latestFollowup(); if (f && !f.done) store.patch('followups', f.id, { done: true }); }
    return `${back}<section class="card center">
      <div class="empty-emoji">🎉</div>
      <h2>¡Ordenado!</h2>
      <p>Hoy: <strong>${ui.res.hoy}</strong> · Pospuestas: <strong>${ui.res.pos}</strong> · Soltadas: <strong>${ui.res.sol}</strong></p>
      <p class="muted">${ui.res.sol ? 'Soltar también es decidir. ' : ''}Lo que elegiste para hoy ya está en tu pantalla de Hoy.</p>
      <div class="stack"><a class="btn primary" href="#/hoy">Ir a Hoy</a>${ui.last.length ? '<button class="btn ghost" data-act="urg.undo">← Deshacer la última</button>' : ''}</div>
    </section>`;
  }
  const t = store.get('tasks', q[ui.idx]);
  const where = t.date ? (t.date < today() ? leftFrom(t.date) : relDay(t.date)) : 'De la Bandeja';
  return `${back}
    <p class="muted small center">${ui.idx + 1} de ${q.length}</p>
    ${bar((ui.idx / q.length) * 100, 'thin')}
    <section class="triage-card">
      <p class="eyebrow">${t.urgent ? '🚨 Urgente · ' : ''}${where}</p>
      <h2>${t.emoji ? `${t.emoji} ` : ''}${esc(t.title)}</h2>
      <p class="muted">${[t.duration ? `${fmtDur(t.duration)}` : '', t.important ? '⭐ importante' : ''].filter(Boolean).join(' · ')}</p>
    </section>
    <div class="traffic">
      <button class="tl tl-red" data-act="urg.do" data-v="hoy"><span class="tl-dot"></span>${t.urgent ? '<strong>Confirmar: hacer hoy</strong><small>Marcada como urgente</small>' : '<strong>Hacer hoy</strong><small>Importa y toca ya</small>'}</button>
      <button class="tl tl-amber" data-act="urg.do" data-v="pos"><span class="tl-dot"></span><strong>Posponer</strong><small>Otro día, sin culpa</small></button>
      <button class="tl tl-green" data-act="urg.do" data-v="sol"><span class="tl-dot"></span><strong>Soltar</strong><small>No hace falta (va al Archivo)</small></button>
    </div>
    ${ui.last.length ? '<button class="btn ghost sm" data-act="urg.undo">← Deshacer la anterior</button>' : ''}`;
}

// ================= Ahorro de batería =================
const latestFollowup = () => store.all('followups').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];

function battery() {
  const dd = day();
  const s = store.settings;
  const back = `<div class="focus-top"><a href="${day().battery ? '#/hoy' : '#/rescate'}" class="btn ghost sm">${svg('left')} ${day().battery ? 'Modo básico' : 'Rescate'}</a><span class="muted small">Ahorro de batería</span></div>`;
  if (dd.battery) {
    const f = latestFollowup();
    return `${back}<section class="card calm">
      <h2>🔋 Modo ahorro activo</h2>
      <p>${msg('battery')}</p>
      <p class="muted small">La app está en modo básico: solo se muestran tus mínimos. Al terminarlos te propongo un anclaje o cerrar el día.</p>
      ${f && !f.done ? `<p>Moví ${plural(f.taskIds.length, 'tarea', 'tareas')} a próximos días, sin marcar nada como fallado. <strong>${relDay(f.date)} a las ${f.time}</strong> te aviso para reorganizarlo con calma.</p>` : ''}
      <div class="stack">
        <a class="btn primary" href="#/hoy">Ver lo esencial de hoy</a>
        <button class="btn ghost" data-act="battery.off">Desactivar modo ahorro</button>
      </div></section>`;
  }
  const list = [...tasksOn(today()), ...overdueTasks()];
  const pre = list.filter((t) => t.basic).concat(list.filter((t) => !t.basic && t.important)).slice(0, 3).map((t) => t.id);
  return `${back}
    <h1>${icon('bateria')} Ahorro de batería</h1>
    <p class="muted">Elige lo mínimo imprescindible de hoy (máximo 3). Todo lo demás lo reparto en los próximos días, <strong>sin marcarlo como fallado</strong>.</p>
    <p class="muted small">La app pasa al <strong>modo básico</strong>: solo verás tus mínimos. Cuando los termines, te propondré un anclaje o cerrar el día por hoy.</p>
    <form data-submit="battery.on" class="block">
      ${list.length ? `<div class="list">${list.map((t) => `<label class="row check-row">
        <input type="checkbox" name="keep[]" value="${t.id}" ${pre.includes(t.id) ? 'checked' : ''} data-change="battery.limit">
        <span class="row-main"><span class="row-title">${t.basic ? '🔋 ' : ''}${esc(t.title)}${t.important ? ' <span class="star">★</span>' : ''}</span>
        <span class="row-meta">${t.date < today() ? leftFrom(t.date) : 'Hoy'}${t.duration ? ` · ${fmtDur(t.duration)}` : ''}</span></span></label>`).join('')}</div>`
      : '<p class="muted">Hoy no tienes tareas. Activa el modo igualmente para darte permiso de ir despacio.</p>'}
      <div class="field inline"><label>Mañana te aviso para reorganizar a las</label>
        <input type="time" name="hour" value="${s.batteryHour}"></div>
      <button class="btn primary wide" type="submit">🔋 Activar ahorro de batería</button>
    </form>`;
}

// ================= Anclaje =================
const GROUND = [
  { n: 5, t: 'cosas que puedes VER', e: '👀' },
  { n: 4, t: 'cosas que puedes TOCAR', e: '✋' },
  { n: 3, t: 'sonidos que puedes OÍR', e: '👂' },
  { n: 2, t: 'olores que puedes NOTAR', e: '👃' },
  { n: 1, t: 'sabor que puedes SENTIR (o una respiración profunda)', e: '👅' },
];

// Música, vídeo o lo que sea: el icono dice qué se abre
const MUSIC = /(^|\.)(spotify\.com|spotify\.link|music\.youtube\.com|music\.apple\.com|music\.amazon\.\w+|soundcloud\.com|deezer\.com|tidal\.com|bandcamp\.com)$/i, VIDEO = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|tiktok\.com|twitch\.tv|netflix\.com)$/i;
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const linkIcon = (u) => (MUSIC.test(hostOf(u)) ? 'musica' : VIDEO.test(hostOf(u)) ? 'play' : 'enlace');
const goLink = (a, big = false) => (/^https?:\/\//i.test(a.link || '') ? `<a class="${big ? 'btn primary' : 'icon-btn anchor-go'}" href="${esc(a.link)}" target="_blank" rel="noopener noreferrer" ${big ? '' : `aria-label="Abrir el enlace de «${esc(a.text)}»" title="Abrir"`}>${svg(linkIcon(a.link))}${big ? ' Abrir' : ''}</a>` : '');
function anchorEditor(a) {
  openSheet({
    title: 'Editar', size: 'compact',
    body: `<div class="anchor-form">${field('Dibujo', `<input name="emoji" maxlength="4" class="emoji-input" value="${esc(a.emoji || '')}">`)}${field('¿Qué te ayuda?', `<input name="text" maxlength="120" required value="${esc(a.text)}">`)}</div>
      ${a.kind ? '' : field('Enlace (opcional)', `<input name="link" inputmode="url" value="${esc(a.link || '')}" placeholder="Una canción, un vídeo…" autocomplete="off">`, 'Pega aquí el enlace. Saldrá un icono al lado para abrirlo de un toque.')}`,
    footer: '<button type="button" class="btn ghost danger-text" data-act="anc.gone">Quitar</button>',
    onAction(act) { if (act !== 'anc.gone') return false; closeSheet(); dropAnchor(a.id); return true; },
    onSubmit(o) {
      const text = String(o.text || '').trim(), link = m_utils.linkOf(o.link); if (!text) return false;
      if (link === null) { toast('Ese enlace no me vale. Copia y pega el completo.'); return false; }
      store.setSettings({ anchor: (store.settings.anchor || []).map((x) => { if (x.id !== a.id) return x; const { link: old, ...r } = x; return { ...r, emoji: String(o.emoji || '').trim() || x.emoji, text, ...(link ? { link } : {}) }; }) });
      return true;
    },
  });
}
function dropAnchor(id) { const old = store.settings.anchor || []; store.setSettings({ anchor: old.filter((a) => a.id !== id) }); toast('Quitado de tu lista.', { undo: () => store.setSettings({ anchor: old }) }); }

function anchor() {
  const list = store.settings.anchor || [];
  const back = `<div class="focus-top"><a href="${day().battery ? '#/hoy' : '#/rescate'}" class="btn ghost sm">${svg('left')} ${day().battery ? 'Modo básico' : 'Rescate'}</a><span class="muted small">Anclaje</span></div>`;
  const pk = ui.anchorPick ? list.find((a) => a.id === ui.anchorPick) : null;
  let tool = '';
  if (ui.breath) {
    tool = `<section class="card center breath-card">
      <div class="breath" id="breath"><span id="breath-txt">Inspira…</span></div>
      <p class="muted small">Inspira 4 · Mantén 4 · Suelta 6. Sigue el círculo.</p>
      <button class="btn ghost" data-act="anc.breathStop">Terminar</button></section>`;
  } else if (ui.ground) {
    const g = GROUND[ui.ground - 1];
    tool = `<section class="card center">
      <div class="empty-emoji">${g.e}</div>
      <h2>Nombra ${g.n} ${g.t}</h2>
      <p class="muted">Sin prisa. Dilo en voz baja o mentalmente.</p>
      <div class="stack"><button class="btn primary" data-act="anc.groundNext">${ui.ground < 5 ? 'Siguiente' : 'Terminar'}</button>
      <button class="btn ghost" data-act="anc.groundStop">Salir</button></div></section>`;
  } else if (pk) {
    tool = `<section class="card center pick-card">
      <div class="empty-emoji">${pk.emoji}</div><h2>${esc(pk.text)}</h2>
      <div class="stack">${goLink(pk, true)}<button class="btn ${pk.link ? 'soft' : 'primary'}" data-act="anc.done">Hecho 💛</button>
      <button class="btn ghost" data-act="anc.random">Otra</button></div></section>`;
  }
  return `${back}
    <h1>${icon('ancla')} Anclaje</h1>
    <div class="hint-card calm anchor-msg">⚓ <strong>Este es el mejor momento para centrarte en el aquí y el ahora.</strong> Lo demás puede esperar unos minutos. Elige una cosa, o deja que elija yo.</div>
    ${tool || `<button class="btn primary xl wide" data-act="anc.random">🎲 Dame una al azar</button>`}
    <div class="anchor-tools">
      <button class="btn soft" data-act="anc.breath">🌬️ Respirar conmigo</button>
      <button class="btn soft" data-act="anc.ground">🖐️ 5-4-3-2-1</button>
    </div>
    <div class="section-head"><h3 class="section-title">Mi lista</h3><button class="link" data-act="anc.edit">${ui.editAnchor ? 'Listo' : 'Editar'}</button></div>
    <div class="anchor-list">${list.map((a) => `<div class="anchor-item">
        <button class="anchor-btn" data-act="anc.pick" data-id="${a.id}"><span>${a.emoji}</span>${esc(a.text)}</button>
        ${ui.editAnchor ? '' : goLink(a)}
        ${ui.editAnchor ? `<button class="icon-btn sm" data-act="anc.one" data-id="${a.id}" aria-label="Cambiar «${esc(a.text)}» o ponerle un enlace">${svg('edit')}</button><button class="icon-btn sm" data-act="anc.del" data-id="${a.id}" aria-label="Quitar">${svg('x')}</button>` : ''}
      </div>`).join('')}</div>
    ${ui.editAnchor ? `<form class="capture" data-submit="anc.add">
      <input name="emoji" class="emoji-input" maxlength="4" placeholder="🙂" aria-label="Emoji">
      <input id="anc-text" name="text" placeholder="Nueva actividad rápida" aria-label="Actividad">
      <button class="btn primary" type="submit" aria-label="Añadir">${svg('plus')}</button>
      <input name="link" class="anc-link" inputmode="url" placeholder="Enlace (opcional): música, vídeo…" aria-label="Enlace opcional" autocomplete="off"></form>` : ''}`;
}

const __default = {
  title: 'Rescate',
  render(r) {
    const sub = r.params[0];
    if (sub === 'urgente') {
      const src = r.query.get('src') || '';
      if (r.fresh || !ui.queue || ui.src !== src) buildQueue(src);
      return urgent();
    }
    if (sub === 'bateria') return battery();
    if (sub === 'ancla') {
      if (r.fresh) { ui.breath = false; ui.ground = 0; ui.anchorPick = null; }
      return anchor();
    }
    return hub();
  },
  mount() {
    if (ui.breath) {
      const phases = [['Inspira…', 4000, 'in'], ['Mantén…', 4000, 'hold'], ['Suelta…', 6000, 'out']];
      let i = 0;
      const step = () => {
        const el = document.getElementById('breath');
        const tx = document.getElementById('breath-txt');
        if (!el) return;
        const [label, ms, cls] = phases[i % 3];
        tx.textContent = label;
        el.className = `breath ${cls}`;
        el.style.transitionDuration = `${ms}ms`;
        i++;
        this.bt = setTimeout(step, ms);
      };
      step();
    }
  },
  unmount() { clearTimeout(this.bt); },
};

reg({
  'rescue.houston'() { houston(); },
  'urg.do'(el) {
    const id = ui.queue[ui.idx];
    const snap = store.snapshot('tasks', id);
    const v = el.dataset.v;
    if (v === 'hoy') store.patch('tasks', id, { date: today() });
    if (v === 'pos') smartPostpone([id]);
    if (v === 'sol') store.patch('tasks', id, { status: 'dropped', droppedAt: Date.now() });
    ui.res[v]++;
    ui.last.push({ snap, v, idx: ui.idx });
    ui.idx++;
    if (v === 'sol') toast(msg('drop'), { emoji: '🍃' });
    store.emit({ ui: true });
  },
  'urg.undo'() {
    const l = ui.last.pop();
    if (!l) return;
    store.restore('tasks', l.snap);
    ui.res[l.v]--;
    ui.idx = l.idx;
    store.emit({ ui: true });
  },
  'battery.off'() { patchDay(globalThis.__bday?.() || today(), { battery: false }); toast('Modo ahorro desactivado. A tu ritmo.'); },
  'anc.random'() {
    const list = store.settings.anchor || [];
    if (!list.length) return;
    const pool = list.filter((a) => a.id !== ui.anchorPick);
    const a = pick(pool.length ? pool : list);
    if (a.kind === 'breath') { ui.breath = true; ui.ground = 0; ui.anchorPick = null; }
    else if (a.kind === 'grounding') { ui.ground = 1; ui.breath = false; ui.anchorPick = null; }
    else { ui.anchorPick = a.id; ui.breath = false; ui.ground = 0; }
    store.emit({ ui: true });
  },
  'anc.pick'(el) {
    if (ui.editAnchor) return;
    const a = (store.settings.anchor || []).find((x) => x.id === el.dataset.id);
    if (!a) return;
    if (a.kind === 'breath') { ui.breath = true; ui.ground = 0; ui.anchorPick = null; }
    else if (a.kind === 'grounding') { ui.ground = 1; ui.breath = false; ui.anchorPick = null; }
    else { ui.anchorPick = a.id; ui.breath = false; ui.ground = 0; }
    store.emit({ ui: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  'anc.done'() { ui.anchorPick = null; toast('Bien hecho. Vuelve cuando lo necesites.', { emoji: '💛' }); store.emit({ ui: true }); },
  'anc.breath'() { ui.breath = true; ui.ground = 0; ui.anchorPick = null; store.emit({ ui: true }); },
  'anc.breathStop'() { ui.breath = false; toast('Bien. Un poco más presente.', { emoji: '🌬️' }); store.emit({ ui: true }); },
  'anc.ground'() { ui.ground = 1; ui.breath = false; ui.anchorPick = null; store.emit({ ui: true }); },
  'anc.groundNext'() { ui.ground = ui.ground >= 5 ? 0 : ui.ground + 1; if (!ui.ground) toast('Ya estás aquí. Bien hecho.', { emoji: '🌱' }); store.emit({ ui: true }); },
  'anc.groundStop'() { ui.ground = 0; store.emit({ ui: true }); },
  'anc.edit'() { ui.editAnchor = !ui.editAnchor; store.emit({ ui: true }); },
  'anc.del'(el) { dropAnchor(el.dataset.id); },
  'anc.one'(el) { const a = (store.settings.anchor || []).find((x) => x.id === el.dataset.id); if (a) anchorEditor(a); },
});

regSubmit({
  'anc.add'(o, form) {
    if (!o.text) return;
    const link = m_utils.linkOf(o.link); if (link === null) { toast('Ese enlace no me vale. Copia y pega el completo.'); return; }
    store.setSettings({ anchor: [...(store.settings.anchor || []), { id: uid(), emoji: o.emoji || (link && linkIcon(link) === 'musica' ? '🎵' : '✨'), text: o.text, ...(link ? { link } : {}) }] });
    form.reset();
  },
  'battery.on'(o) {
    const keep = o.keep || [];
    if (keep.length > 3) { toast('Mejor solo 3 como mucho. Lo demás puede esperar.'); return; }
    const list = [...tasksOn(today()), ...overdueTasks()];
    keep.forEach((id) => store.patch('tasks', id, { date: today() }));
    const toMove = list.filter((t) => !keep.includes(t.id)).map((t) => t.id);
    const moved = smartPostpone(toMove, today(), 5);
    const hour = o.hour || store.settings.batteryHour;
    if (hour !== store.settings.batteryHour) store.setSettings({ batteryHour: hour });
    const tomorrow = addDays(today(), 1);
    if (moved.length) store.put('followups', { id: `bat-${tomorrow}`, date: tomorrow, time: hour, taskIds: moved.map((m) => m.id), done: false });
    patchDay(globalThis.__bday?.() || today(), { battery: true, energy: 'baja', keep, closed: false });
    toast(moved.length ? `Listo. ${plural(moved.length, 'tarea movida', 'tareas movidas')} con calma.` : 'Modo ahorro activado.', { emoji: '🔋' });
    location.hash = '#/hoy';
    setTimeout(offerAnchor, 300);
  },
});

regChange({
  'battery.limit'(el) {
    const form = el.closest('form');
    const n = form.querySelectorAll('input[name="keep[]"]:checked').length;
    if (n > 3) { el.checked = false; toast('Máximo 3. Lo demás puede esperar.', { emoji: '🔋' }); }
  },
});
// Al activar el modo básico: ofrecer empezar con un anclaje
function startAnchor(v) {
  location.hash = '#/rescate/ancla';
  setTimeout(() => {
    const list = store.settings.anchor || [];
    ui.breath = false; ui.ground = 0; ui.anchorPick = null;
    if (v === 'breath') ui.breath = true;
    else if (v === 'ground') ui.ground = 1;
    else {
      const a = list.length ? pick(list) : null;
      if (!a || a.kind === 'breath') ui.breath = true; else if (a.kind === 'grounding') ui.ground = 1; else ui.anchorPick = a.id;
    }
    store.emit({ ui: true });
  }, 120);
}
function offerAnchor() {
  openSheet({
    title: '⚓ ¿Empezamos con un anclaje?',
    body: `<p class="muted">Modo básico activado. Antes de nada, un momento para volver al presente puede ayudarte. Tú eliges.</p>
      <div class="stack">
        <button type="button" class="btn primary" data-act="basic.anc" data-v="breath">🌬️ Respirar</button>
        <button type="button" class="btn soft" data-act="basic.anc" data-v="ground">👀 5-4-3-2-1</button>
        <button type="button" class="btn soft" data-act="basic.anc" data-v="random">🎲 Algo de mi lista</button>
        <button type="button" class="btn ghost" data-act="basic.ancNo">Ahora no</button>
      </div>`,
    onAction(act, el) {
      if (act === 'basic.anc') { closeSheet(); startAnchor(el.dataset.v); return true; }
      if (act === 'basic.ancNo') { closeSheet(); return true; }
      return false;
    },
  });
}
return { default: __default, latestFollowup };
})();

