// ===== js/basic.js · V2.4.1.8 MODO BÁSICO =====
const m_basic = (() => {
const { store } = m_store;
const { esc, today, fmtDate, cap, greeting, plural, fmtShort } = m_utils;
const { tasksOn, doneOn, healthToday, HEALTH_KINDS, itemsForDate, day } = m_core;
const { reg, regChange, toast, empty } = m_ui;
const { icon, svg } = m_icons;
const { msg } = m_messages;
const { taskRow } = m_editors;
const { endSummary } = m_views_today;
// Modo básico: una sola pantalla (como Inicio) y desde ahí solo se accede a lo que está activo en este modo.

const isBasic = () => !!day().battery;
const ld = () => globalThis.__bday?.() || today();
// Módulos activables (Personalización): por defecto solo Agenda y Gamificación
const MODS_LIST = [['agenda', '🗓️ Agenda'], ['estudio', '📚 Estudio'], ['hogar', '🏠 Hogar'], ['cocina', '🛒 La nevera'], Object.defineProperty(['gastos', ''], 1, { get: () => `💶 ${globalThis.__eris.name()}` }), Object.defineProperty(['salud', ''], 1, { get: () => `💚 ${globalThis.__space() ? 'Enfermería' : 'Salud'}` }), ['gente', '💛 Mi gente'], ['donde', '🔎 ¿Dónde puse…?'], ['proyectos', '🗂️ Proyectos'], ['ocio', '🎬 Ocio'], ['objetivos', '🎯 Objetivos del año'], ['crono', '⏱️ Cronómetro'], ['archivo', '🗃️ Archivo'], ['gamify', '🎮 Gamificación']];
globalThis.__MODS_LIST = MODS_LIST;
const OFF = ['donde']; // los módulos que llegan después vienen apagados: nadie se los encuentra puestos
globalThis.__modOn = (id) => {
  if (id === 'juego') id = 'gamify';
  if (id === 'ejercicio') id = 'salud'; // Ejercicio vive dentro de Salud
  if (!MODS_LIST.some((m) => m[0] === id)) return true;
  const st = store.settings;
  if (id === 'gamify') return st.gamify !== false;
  const m = st.mods || {};
  return id in m ? !!m[id] : !OFF.includes(id);
};
globalThis.__isBasic = isBasic;
const OPEN = ['hoy', 'agenda', 'salud', 'crono', 'ejercicio', 'juego', 'enfoque'];
globalThis.__basicAllowed = (r) => {
  if (OPEN.includes(r.name)) return true;
  if (r.name === 'rescate') {
    const sub = r.params[0];
    return sub === 'ancla' || (sub === 'urgente' && r.query.get('src') === 'esencial');
  }
  return false;
};
globalThis.__basicBlocked = () => toast('Estás en el modo básico: aquí solo está lo necesario. Puedes salir desde Hoy.', { emoji: '🔋' });

const isEss = (t, dd) => !!t.basic || (dd.keep || []).includes(t.id);
const essPending = () => { const dd = day(); return tasksOn(ld()).filter((t) => isEss(t, dd)); };
const KL = { event: 'Evento', cal: 'Calendario', exam: 'Examen', health: 'Cita' };
function todayBlock(d) {
  const items = itemsForDate(d).filter((i) => i.kind === 'event' || i.kind === 'cal' || i.kind === 'exam' || (i.kind === 'health' && /cita/i.test(String(i.ref?.kind || '')))).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  for (const b of globalThis.__gente?.birthdays(d) || []) items.push({ time: null, emoji: b.emoji, title: b.title, kind: 'gente' });
  if (!items.length) return '';
  return `<section class="block"><h3 class="section-title">📅 Hoy en tu agenda</h3><div class="list compact">${items.map((i) => `<div class="row mini"><span class="time-pill">${i.time || '—'}</span><span class="row-main"><span class="row-title">${i.emoji || ''} ${esc(i.title)}</span></span><span class="row-meta">${KL[i.kind] || ''}</span></div>`).join('')}</div></section>`;
}
const playBtn = (t) => `<button class="icon-btn sm" data-act="task.start" data-id="${t.id}" aria-label="Empezar">${svg('play')}</button>`;
const backLink = '<p class="eyebrow"><a href="#/hoy">← Modo básico</a></p>';

// ---------- Pantalla única ----------
globalThis.__basicHub = () => {
  const dd = day(), s = store.settings;
  const pend = essPending();
  const doneN = doneOn(ld()).filter((t) => isEss(t, dd)).length;
  const hp = healthToday().filter((x) => !x.done).length;
  const tile = (href, ico, title, sub) => `<a class="module-card" href="${href}"><span class="mc-ico">${ico}</span><span class="mc-title">${title}</span><span class="mc-sub">${sub}</span></a>`;
  const tiles = [
    !globalThis.__modOn('agenda') ? '' : tile('#/agenda', icon('agenda'), 'Agenda', pend.length ? `${plural(pend.length, 'esencial pendiente', 'esenciales pendientes')}` : (doneN ? 'Lo esencial está hecho 💛' : 'Sin esenciales hoy')),
    !globalThis.__modOn('salud') ? '' : tile('#/salud', icon('salud'), globalThis.__space() ? 'Enfermería' : 'Salud', hp ? `${plural(hp, 'recordatorio pendiente', 'recordatorios pendientes')}` : 'Todo apuntado por ahora'),
    !globalThis.__modOn('crono') ? '' : tile('#/crono', icon('crono'), 'Cronómetro', 'Sin preparar nada'),
    tile('#/rescate/ancla', icon('ancla'), 'Anclaje', 'Volver al presente'),
    !globalThis.__modOn('ejercicio') ? '' : tile('#/ejercicio', icon('ejercicio'), globalThis.__space() ? 'Entrenamiento de astronauta' : 'Ejercicio', globalThis.__space() ? 'Tu cielo del año' : 'Tu lista'),
    globalThis.__modOn('gamify') ? tile('#/juego', '🛍️', 'Tienda y ambientes', 'Monedas, diamantes y más') : '',
  ].join('');
  const closed = dd.closed ? `<section class="now-card is-empty basic-card">
      <p class="eyebrow">Día cerrado por hoy</p><h2 class="now-title">Hoy ya has hecho bastante</h2>
      <p class="muted">Descansar también es parte del plan. Mañana lo retomamos con calma.</p>
      ${dd.end ? `<p class="small">${endSummary(dd)}</p>` : '<div class="now-actions"><button class="btn soft" data-act="day.end">Contar cómo ha ido el día</button></div>'}
      <div class="now-actions"><button class="btn ghost sm" data-act="basic.reopen">Reabrir el día</button></div></section>` : '';
  const hints = dd.closed ? '' : (pend.length > 3
    ? `<div class="hint-card">Tienes ${pend.length} esenciales para hoy, son bastantes. <a href="#/rescate/urgente?src=esencial">¿Las ordenamos con «Lo urgente manda»?</a></div>`
    : !pend.length ? `<div class="hint-card calm">${doneN ? 'Has terminado lo esencial.' : 'Hoy basta con cuidarte.'} Ahora toca cuidarte: <a href="#/rescate/ancla">un anclaje</a> o <button class="link" data-act="basic.finish">terminar el día por hoy</button>.</div>` : '');
  return `
    <header class="page-head"><div><p class="eyebrow">${cap(fmtDate(today()))}</p><h1>${greeting()}${s.name ? `, ${esc(s.name)}` : ''}</h1></div></header>
    <div class="hint-card calm basic-banner">🔋 <strong>Modo básico.</strong> ${msg('battery')}</div>
    <section class="block" aria-label="Inicio y final del día"><div class="day-ctl">
      <button type="button" class="btn ${dd.started ? 'soft' : 'primary'}" data-act="day.start">${svg('sun')} ${dd.started ? 'Día iniciado' : 'Inicio del día'}</button>
      <button type="button" class="btn ${dd.end ? 'soft' : 'ghost'}" data-act="day.end">${svg('moon')} ${dd.end ? 'Día terminado' : 'Terminar el día'}</button></div>
      ${dd.end ? `<p class="small muted day-sum">${endSummary(dd)}</p>` : ''}</section>
    ${closed}${hints}
    ${todayBlock(ld())}
    <div class="module-grid basic-grid">${tiles}</div>
    <div class="stack"><button class="btn ghost" data-act="battery.off">Salir del modo básico</button></div>`;
};

// ---------- Agenda reducida ----------
let adate = null;
reg({ 'basic.today'() { adate = null; store.emit({ ui: true }); } });
regChange({ 'basic.date'(el) { adate = el.value || null; store.emit({ ui: true }); } });
function basicAgenda() {
  const dd = day(), d = adate || today(), isT = d === today();
  const head = `<header class="page-head"><div>${backLink}<h1>${icon('agenda')} Agenda</h1></div></header>
    <div class="field inline"><label for="b-date">Ver otro día</label><input id="b-date" type="date" value="${d}" data-change="basic.date">${isT ? '' : '<button type="button" class="btn ghost sm" data-act="basic.today">Hoy</button>'}</div>`;
  if (isT) {
    const pend = essPending();
    const done = doneOn(ld()).filter((t) => isEss(t, dd));
    return `${head}${todayBlock(d === today() ? ld() : d)}<section class="block"><h3 class="section-title">Esencial de hoy</h3>
      ${pend.length ? `<div class="list">${pend.map((t) => taskRow(t, { actions: playBtn(t) })).join('')}</div>` : `<p class="muted">${done.length ? 'Has terminado lo esencial. 💛' : 'No hay nada marcado como esencial para hoy.'}</p>`}
      ${pend.length > 3 ? `<div class="hint-card">Son más de 3. <a href="#/rescate/urgente?src=esencial">¿Las ordenamos con «Lo urgente manda»?</a></div>` : ''}
      ${done.length ? `<p class="small muted">✓ ${plural(done.length, 'esencial hecho', 'esenciales hechos')}: ${done.map((t) => esc(t.title)).join(', ')}</p>` : ''}</section>`;
  }
  const items = itemsForDate(d).filter((i) => i.kind === 'step' || i.kind === 'pstep' ? false : (i.kind !== 'task' || i.ref.basic) && i.kind !== 'caduca').sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  const tasks = items.filter((i) => i.kind === 'task'), others = items.filter((i) => i.kind !== 'task');
  return `${head}<section class="block"><h3 class="section-title">${cap(fmtDate(d))}</h3>
    ${tasks.length ? `<p class="label">Esenciales</p><div class="list">${tasks.map((i) => taskRow(i.ref, {})).join('')}</div>` : ''}
    ${others.length ? `<p class="label">Eventos y citas</p><div class="list compact">${others.map((i) => `<div class="row mini"><span class="time-pill">${i.time || '—'}</span><span class="row-title">${i.emoji || ''} ${esc(i.title)}</span></div>`).join('')}</div>` : ''}
    ${!items.length ? '<p class="muted">Nada para ese día.</p>' : ''}</section>`;
}
{
  const Agenda = m_views_agenda.default, _a = Agenda.render.bind(Agenda);
  Agenda.render = function (r) { return isBasic() ? basicAgenda() : _a(r); };
}

// ---------- Salud reducida: solo recordatorios y su categoría ----------
function basicHealth() {
  const list = healthToday();
  const groups = Object.keys(HEALTH_KINDS).map((k) => [k, list.filter((x) => m_core.healthKind(x.h) === k)]).filter(([, a]) => a.length);
  return `<header class="page-head"><div>${backLink}<h1>${icon('salud')} Salud</h1></div></header>
    ${groups.length ? groups.map(([k, a]) => `<section class="block"><h3 class="section-title">${HEALTH_KINDS[k].e} ${HEALTH_KINDS[k].l}</h3>
      <div class="chips">${a.map((x) => `<button class="chip-btn health ${x.done ? 'on' : ''}" data-act="health.log" data-hid="${x.h.id}" data-time="${x.time}" aria-pressed="${x.done}">${x.time} · ${esc(x.h.title)}</button>`).join('')}</div></section>`).join('')
      : empty('💚', 'No tienes recordatorios para hoy.', '')}
    <p class="small muted">Toca cuando lo hagas.</p>`;
}
{
  const Health = m_views_health.default, _h = Health.render.bind(Health);
  Health.render = function (r) { return isBasic() ? basicHealth() : _h(r); };
}

// ---------- Volver al modo básico desde las demás pantallas permitidas ----------
{
  const SW = m_views_stopwatch.default, _s = SW.render;
  SW.render = function (r) { const h = _s.call(SW, r); return isBasic() ? `<p><a class="btn ghost sm" href="#/hoy">← Modo básico</a></p>${h}` : h; };
}
{
  const G = m_extra.Game, _g = G.render.bind(G);
  G.render = function (r) { const h = _g(r); return isBasic() ? h.replace('<a href="#/perfil">Perfil</a>', '<a href="#/hoy">Modo básico</a>') : h; };
}

regChange({
  'set.modall'(el) {
    const mods = {}; MODS_LIST.forEach(([id]) => { if (id !== 'gamify') mods[id] = el.checked || id === 'agenda'; });
    store.setSettings({ mods, gamify: el.checked });
    toast(el.checked ? 'Todos los módulos activados.' : 'Solo queda la Agenda. Tus datos siguen guardados.', { emoji: '🧩' });
  },
  'set.mod'(el) {
    const k = el.dataset.k;
    if (k === 'gamify') { store.setSettings({ gamify: el.checked }); return; }
    const cur = {}; MODS_LIST.forEach(([id]) => { if (id !== 'gamify') cur[id] = globalThis.__modOn(id); });
    store.setSettings({ mods: { ...cur, [k]: el.checked } });
    toast(el.checked ? 'Módulo activado.' : 'Módulo oculto. Tus datos siguen guardados.', { emoji: '🧩' });
  },
});
// Ajustes de cada módulo: botón abajo de la pantalla
const tg = (k, label, on) => `<label class="toggle"><input type="checkbox" data-change="set.bool" data-k="${k}" ${on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${label}</span></label>`;
const MSET = {
  hoy: () => { const s = store.settings; return globalThis.__setSec('Avisos del día', `<p class="small muted">Avisos del día. En modo ahorro de batería suena «Terminar el día», pero no «Inicio del día».</p>
    ${tg('remStartOn', 'Aviso de «Inicio del día»', s.remStartOn !== false)}<div class="field"><input type="time" value="${s.remStartAt || '08:30'}" data-change="set.field" data-k="remStartAt" aria-label="Hora del aviso de inicio"></div>
    ${tg('remEndOn', 'Aviso de «Terminar el día»', s.remEndOn !== false)}<div class="field"><input type="time" value="${s.remEndAt || '21:30'}" data-change="set.field" data-k="remEndAt" aria-label="Hora del aviso de fin"></div>`); },
  rescate: () => { const s = store.settings; return globalThis.__setSec('Modo ahorro de batería', `<p class="small muted">El modo ahorro de batería se reinicia a la hora de inicio del día, no a las 00:00.</p>
    <div class="field"><label>Inicio del día</label><input type="time" value="${s.dayStart}" data-change="set.field" data-k="dayStart"></div>
    <div class="field"><label>Aviso tras «Ahorro de batería»</label><input type="time" value="${s.batteryHour}" data-change="set.field" data-k="batteryHour"></div>`); },
  gastos: () => globalThis.__gastosSet(),
  salud: () => { const s = store.settings; return globalThis.__setSec('En la pantalla «Hoy»', `${tg('hoyCare', 'Tarjeta de autocuidado<small>Solo el próximo recordatorio, o los de la misma hora</small>', s.hoyCare !== false)}${tg('hoyWater', 'Botón de agua<small>Para contar vasos, tengas o no recordatorio</small>', s.hoyWater !== false)}`); },
  gente: () => m_gente.settingsHTML(),
  juego: () => globalThis.__setSec('Gamificación', tg('gamify', 'Gamificación activada', store.settings.gamify !== false).replace('data-change="set.bool"', 'data-change="set.mod"')),
  agenda: () => globalThis.__agendaSet(),
  avisos: () => globalThis.__avisosSet(),
  ejercicio: () => globalThis.__ejercicioSet(),
  hogar: () => globalThis.__hogarSet(),
  cocina: () => globalThis.__cocinaSet(),
  estudio: () => globalThis.__opo.settingsHTML(),
  ocio: () => { const { rate } = globalThis.__ocio, c = rate.cfg(), b = (k, v, l) => `<button type="button" class="chip-btn ${c[k] === v ? 'on' : ''}" aria-pressed="${c[k] === v}" data-act="ocio.rate" data-k="${k}" data-v="${v}">${l}</button>`;
    return globalThis.__setSec('Valoraciones', `<p class="label">Cuántas estrellas</p><div class="chips">${b('stars', 10, 'De 10')}${b('stars', 5, 'De 5')}</div><p class="label">Medias estrellas</p><div class="chips">${b('half', true, `Sí (${c.stars === 10 ? '7,5' : '3,5'})`)}${b('half', false, 'No, enteras')}</div><small class="hint">Puedes cambiarlo cuando quieras: lo que ya tienes valorado se pasa solo.</small>`); },
};
globalThis.__modSetBtn = (r) => (MSET[r.name] && !globalThis.__isBasic?.() ? `<div class="stack"><button type="button" class="btn ghost" data-act="mset.open" data-m="${r.name}">⚙️ Ajustes</button></div>` : '');
const SET_NAMES = { get salud() { return globalThis.__space() ? 'Enfermería' : 'Salud'; }, hoy: 'Hoy', rescate: 'Rescate', get gastos() { return globalThis.__eris.name(); }, gente: 'Mi gente', ocio: 'Ocio', juego: 'Gamificación', agenda: 'Agenda', avisos: 'Avisos', ejercicio: 'Ejercicio', hogar: 'Hogar', estudio: 'Estudio', get cocina() { return globalThis.__name('cocina'); } };
globalThis.__setSec = (title, body) => `<section class="set-sec"><h4>${title}</h4>${body}</section>`;
globalThis.__reopenSet = (m) => { const f = MSET[m]; if (f) m_ui.openSheet({ title: `⚙️ Ajustes de ${SET_NAMES[m]}`, body: f(), submit: 'Listo', onSubmit() {} }); };
reg({ 'ocio.rate'(el) { const { k, v } = el.dataset; globalThis.__ocio.rate.set({ [k]: k === 'stars' ? Number(v) : v === 'true' }); globalThis.__reopenSet('ocio'); }, 'mset.open'(el) { globalThis.__reopenSet(el.dataset.m); } });
return { isBasic };
})();

