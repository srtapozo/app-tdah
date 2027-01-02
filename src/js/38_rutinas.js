// ===== V2.4.4.0 · BIENVENIDA Y MICRORUTINAS =====
const m_routines = (() => {
const { store } = m_store;
const { esc, today, addDays, plural } = m_utils;
const { reg, regSubmit, openSheet, closeSheet, toast, chips } = m_ui;
const { newTask } = m_core;
const { svg } = m_icons;

const AREAS = [
  { id: 'manana', name: 'Empezar el día con calma', steps: [
    { t: 'Beber un vaso de agua' },
    { t: 'Abrir la ventana o las cortinas' },
    { t: 'Mirar la agenda de hoy un minuto', go: '#/agenda' },
    { t: 'Elegir mi única cosa importante (esencial)', sp: 'essential' },
    { t: 'Dejar preparada la ropa de mañana' }] },
  { id: 'cuerpo', name: 'Cuidarme', steps: [
    { t: 'Estirarme 2 minutos' },
    { t: 'Pensar qué me ayuda a estar presente cuando no estoy bien', sp: 'anchor' },
    { t: 'Tomar la medicación o la vitamina (si tomo)' },
    { t: 'Comer algo antes de las 14:00' },
    { t: 'Dejar el móvil lejos de la cama' }] },
  { id: 'casa', name: 'Casa sin acumular', steps: [
    { t: 'Llevar un plato o vaso a la cocina' },
    { t: 'Hacer la cama o estirar la colcha' },
    { t: 'Zona de 5 minutos: una sola superficie' },
    { t: 'Sacar la basura cuando toca' },
    { t: 'Poner una lavadora' }] },
  { id: 'cabeza', name: 'Cabeza despejada', steps: [
    { t: 'Apuntar en la Bandeja lo que me da vueltas', go: '#/bandeja' },
    { t: 'Revisar la Bandeja 5 minutos', go: '#/bandeja' },
    { t: 'Mirar el calendario de mañana', go: '#/agenda' },
    { t: 'Cerrar el día con «Terminar el día»', sp: 'endday' },
    { t: 'Un descanso sin culpa de 10 minutos', go: '#/rescate/descanso' }] },
];
const OFFER_ORDER = ['salud', 'cocina', 'hogar', 'estudio', 'ocio', 'proyectos', 'gastos', 'donde'];
const A = (id) => AREAS.find((a) => a.id === id);
const rt = () => store.settings.rt || null;
const setRt = (p) => store.setSettings({ rt: { ...(rt() || {}), ...p } });
const st = (id) => rt()?.a?.[id];
const setArea = (id, fn) => { const r = rt() || {}; const cur = { ...(r.a?.[id] || {}) }; fn(cur); setRt({ a: { ...(r.a || {}), [id]: cur } }); };
const actives = () => AREAS.filter((a) => st(a.id)?.on);
const anchorOn = (s) => !!s?.anchor && today() < addDays(s.anchor.start, s.anchor.days);
const shown = (a) => { const s = st(a.id); return (s?.shown || []).filter((i) => !(a.steps[i].sp === 'anchor' && !anchorOn(s))); };
const dayOf = (id, d = today()) => st(id)?.days?.[d] || { done: [] };
const isDone = (a, i, d = today()) => (a.steps[i].sp === 'endday' ? !!store.get('days', d)?.end : dayOf(a.id, d).done.includes(i));
const doneN = (a, d = today()) => shown(a).filter((i) => isDone(a, i, d)).length;
const lvl = () => globalThis.__lvl?.();
const gam = () => store.settings.gamify !== false;
const markDone = (id, i, on = true, d = today()) => setArea(id, (s) => {
  const days = { ...(s.days || {}) }; const rec = { done: [...(days[d]?.done || [])] };
  const has = rec.done.includes(i); if (on && !has) rec.done.push(i); if (!on && has) rec.done = rec.done.filter((x) => x !== i);
  days[d] = rec;
  Object.keys(days).sort().slice(0, -40).forEach((k) => delete days[k]);
  s.days = days;
});
const skipped = (d = today()) => !!rt()?.skips?.[d];

function candidate(a) { const s = st(a.id); if (!s) return -1; for (let i = 0; i < a.steps.length; i++) if (!(s.shown || []).includes(i) && !(s.off || []).includes(i)) return i; return -1; }
function eligible(a) {
  const s = st(a.id); if (!s?.on || candidate(a) < 0 || s.snooze === today()) return false;
  let n = 0;
  for (let k = 1; k <= 7; k++) { const d = addDays(today(), -k); if (d >= (s.since || today()) && dayOf(a.id, d).done.length) n++; }
  return n >= 5;
}

// Las rutinas de un día que ya pasó, para marcar lo que se olvidó
globalThis.__routinePast = (d) => {
  const act = rt() && rt().mode !== 'later' ? actives().filter((a) => d >= (st(a.id)?.since || today())) : []; if (!act.length) return '';
  const rows = act.flatMap((a) => shown(a).filter((i) => a.steps[i].sp !== 'endday').map((i) => { const on = isDone(a, i, d); return `<div class="row"><button type="button" class="check ${on ? 'on' : ''}" data-act="rt.past" data-a="${a.id}" data-i="${i}" data-d="${d}" aria-pressed="${on}" aria-label="${on ? 'Desmarcar' : 'Hecho'}: ${esc(a.steps[i].t)}"></button><span class="row-main"><span class="row-title">${esc(a.steps[i].t)}</span></span></div>`; }));
  return rows.length ? `<section class="block"><h3 class="section-title">Mis rutinas</h3><div class="list">${rows.join('')}</div></section>` : '';
};
reg({ 'rt.past'(el) { const { a, i, d } = el.dataset, x = A(a); if (x) markDone(a, Number(i), !isDone(x, Number(i), d), d); } });

// ---------- Tarjeta en Hoy ----------
globalThis.__routineCard = () => {
  const r = rt(); if (!r || r.mode === 'later' || lvl() === 'ahorro') return '';
  const act = actives();
  const offer = offerModule();
  if (!act.length && !offer) return '';
  let h = '';
  if (act.length) {
    const rows = act.map((a) => {
      const sh = shown(a), s = st(a.id);
      return `<div class="rt-area"><div class="rt-head"><strong>${a.name}</strong><small>${doneN(a)}/${sh.length}</small></div>${sh.map((i) => {
        const stp = a.steps[i], d = isDone(a, i);
        const anchorTxt = stp.sp === 'anchor' && !d ? `<button class="link" data-act="rt.anchor">Apuntar una cosa</button>` : '';
        const ess = stp.sp === 'essential' && !d ? `<button class="link" data-act="rt.essential">Elegirla</button>` : '';
        const go = stp.go && !d ? `<a class="link" href="${stp.go}">Abrir</a>` : '';
        const box = stp.sp === 'endday' ? `<span class="check ${d ? 'on' : ''}" aria-hidden="true"></span>` : `<button class="check ${d ? 'on' : ''}" data-act="rt.check" data-a="${a.id}" data-i="${i}" aria-label="Hecho"></button>`;
        return `<div class="row mini rt-step">${box}<span class="row-main"><span class="row-title ${d ? 'rt-done' : ''}">${esc(stp.t)}</span></span>${anchorTxt}${ess}${go}</div>`;
      }).join('')}</div>`;
    }).join('');
    const prop = act.find(eligible), pi = prop ? candidate(prop) : -1;
    const anyFirst = act.some((a) => shown(a).includes(0) && !isDone(a, 0));
    h += `<section class="card rt-card"><div class="section-head"><p class="eyebrow">Mis rutinas</p><button class="btn ghost sm" data-act="rt.manage">Ajustar</button></div>${rows}
      ${prop ? `<div class="rt-new"><p><strong>¿Añadimos algo nuevo?</strong> ${esc(prop.steps[pi].t)}</p><div class="stack row-actions"><button class="btn soft sm" data-act="rt.add" data-a="${prop.id}">Sí, añadir</button><button class="btn ghost sm" data-act="rt.dislike" data-a="${prop.id}">No me gusta</button><button class="btn ghost sm" data-act="rt.snooze" data-a="${prop.id}">Ahora no</button></div></div>` : ''}
      <div class="stack row-actions">${anyFirst ? '<button class="btn soft sm" data-act="rt.first">Hoy solo el primer paso</button>' : ''}${!skipped() && !act.some((a) => doneN(a)) ? '<button class="btn ghost sm" data-act="rt.skip">Saltar hoy</button>' : ''}</div>
      <p class="small muted">Si hoy no puedes, también cuenta intentarlo.</p></section>`;
  }
  if (offer) h += `<section class="hint-card"><p>Ya llevas una semana con la Agenda. ¿Quieres probar <strong>${esc(offer[1])}</strong>?</p><div class="stack row-actions"><button class="btn soft sm" data-act="rt.offerYes" data-k="${offer[0]}">Sí, activarlo</button><button class="btn ghost sm" data-act="rt.offerNo">Ahora no</button></div></section>`;
  return h;
};
function offerModule() {
  const r = rt(); if (r?.mode !== 'ritmo' || !r.start || today() < addDays(r.start, 7) || (r.offerSnooze && today() < r.offerSnooze)) return null;
  const list = globalThis.__MODS_LIST || [];
  for (const k of OFFER_ORDER) { const m = list.find((x) => x[0] === k); if (m && !globalThis.__modOn(k)) return [k, String(m[1]).replace(/^\S+\s/u, '').replace(/^[^\p{L}]+/u, '')]; }
  return null;
}
const setMods = (all) => { const o = {}; (globalThis.__MODS_LIST || []).forEach(([id]) => { if (id !== 'gamify') o[id] = id === 'agenda' ? true : all; }); store.setSettings({ mods: o }); };

// ---------- Bienvenida ----------
function openWelcome() {
  const card = (v, ico, t, s, on) => `<button type="button" class="energy-opt ${on ? 'on' : ''}" data-act="rt.start" data-v="${v}"><span class="eo-e">${svg(ico)}</span><span><strong>${t}</strong><small>${s}</small></span></button>`;
  openSheet({
    title: 'Empecemos a tu ritmo',
    body: `<div class="bh-hello">${m_logo.full()}</div>${m_store.noSave ? `<p class="hint-card">${m_store.noSave}</p>` : ''}<p class="muted">Aquí no hay prisa ni culpa. Puedes cambiarlo cuando quieras en Personalización.</p>
      <p class="label">¿Qué aspecto te gusta más?</p>${globalThis.__skinCards(globalThis.__skin(), true, m_theme.daily())}
<div class="navq" ${globalThis.__skin() === 'clasica' && !m_theme.daily() ? 'hidden' : ''}><p class="label">¿Qué nombres quieres en los menús?</p><div class="chips">${[['', 'Con nombres de la temática'], ['1', 'Con nombres normales']].map(([v, l]) => `<button type="button" class="chip-btn ${!!store.settings.navPlain === !!v ? 'on' : ''}" aria-pressed="${!!store.settings.navPlain === !!v}" data-act="nav.names" data-v="${v}">${l}</button>`).join('')}</div><p class="muted small">Los iconos son los de la temática en los dos casos. Puedes cambiarlo en Personalización.</p></div>
      <p class="label">¿Con cuánto empezamos?</p>
      ${card('minimo', 'heart', 'Lo mínimo', 'Con una rutina pequeña')}
      ${card('ritmo', 'plus', 'A mi ritmo', 'Voy sumando cosas poco a poco (sugerido)', true)}
      ${card('todo', 'list', 'Quiero todo', 'Todos los módulos activos desde ya')}
      <div class="stack"><button type="button" class="btn ghost" data-act="rt.bring">Ya la uso en otro sitio</button><button type="button" class="btn ghost" data-act="rt.later">Decidirlo más tarde</button></div>`,
  });
}
// Estrenar otro móvil, u otra dirección de la app, sin empezar de cero
function openBring() {
  openSheet({
    title: 'Traer mis cosas',
    body: `<p>En el sitio donde ya la usas, entra en <strong>Personalización › Datos y ayuda › Sincronizar</strong> y pon un código. Escribe aquí el mismo y aparecerá todo, con tus ajustes.</p>
      <div class="stack"><button type="button" class="btn primary" data-act="sync.setup" data-have="1">Tengo mi código</button>
      <label class="btn soft file-btn">${svg('upload')} Tengo una copia guardada<input type="file" accept="application/json,.json" data-change="backup.import" hidden></label></div>`,
  });
}
function startAreas(ids) {
  const a = {}; ids.forEach((id) => { a[id] = { on: true, shown: [0], off: [], since: today(), days: {} }; });
  return a;
}
reg({
  'nav.names'(el) {
    store.setSettings({ navPlain: !!el.dataset.v });
    el.parentElement.querySelectorAll('.chip-btn').forEach((c) => { c.classList.toggle('on', c === el); c.setAttribute('aria-pressed', c === el); });
  },
  'skin.set'(el) {
    const q = document.querySelector('.navq'); if (q) q.hidden = el.dataset.v === 'clasica';
    // Con el sorteo diario puesto, la que se toca es solo para hoy
    const v = el.dataset.v, dia = store.settings.skinDia;
    if (v === 'azar') store.setSettings({ skinDia: { ...dia, on: true, d: '', v: '' } });
    else if (el.dataset.first) store.setSettings({ skin: v, eris: v === 'espacial', skinDia: { ...dia, on: false, d: '', v: '' } }); // en la bienvenida se elige para todos los días
    else if (dia?.on) { store.setSettings({ skinDia: { ...dia, d: today(), v } }); toast('Solo por hoy. Mañana, otra vez al azar.', { emoji: '🎲' }); }
    else store.setSettings({ skin: v, eris: v === 'espacial' });
    el.parentElement.querySelectorAll('.skin-card').forEach((c) => { c.classList.toggle('on', c === el); c.setAttribute('aria-pressed', c === el); });
  },
  'rt.start'(el) {
    const v = el.dataset.v; closeSheet();
    m_faro.begin();
    if (v === 'todo') { setMods(true); setRt({ mode: 'todo', start: today(), a: rt()?.a || {} }); toast('Todo activado. Las rutinas pequeñas las tienes en Personalización.', { emoji: '🌱' }); return; }
    setMods(true); setRt({ mode: v, start: today(), a: { ...(rt()?.a || {}), ...startAreas(['manana']) } });
    toast('Listo. Empezamos con una rutina pequeña.', { emoji: '🌱' }); location.hash = '#/hoy';
  },
  'rt.later'() { closeSheet(); setRt({ mode: 'later', start: today() }); m_faro.begin(false); },
  'rt.bring'() { closeSheet(); setTimeout(openBring, 60); },
  'rt.check'(el) { const a = A(el.dataset.a), i = Number(el.dataset.i); markDone(a.id, i, !isDone(a, i)); },
  'rt.first'() { actives().forEach((a) => { if (shown(a).includes(0)) markDone(a.id, 0, true); }); toast('Con eso ya cuenta. Lo demás es un extra.', { emoji: '🌱' }); },
  'rt.skip'() { setRt({ skips: { ...(rt()?.skips || {}), [today()]: true } }); toast('Hoy descansa la rutina. Mañana seguimos.', { emoji: '🌱' }); },
  'rt.snooze'(el) { setArea(el.dataset.a, (s) => { s.snooze = today(); }); },
  'rt.dislike'(el) { const a = A(el.dataset.a), i = candidate(a); if (i > 0) setArea(a.id, (s) => { s.off = [...(s.off || []), i]; }); toast('Vale, probamos otro.', { emoji: '🌱' }); },
  'rt.add'(el) {
    const a = A(el.dataset.a), i = candidate(a); if (i < 0) return;
    if (a.steps[i].sp === 'anchor') {
      openSheet({ title: 'Lista para Anclaje', submit: 'Empezar', body: `<p class="muted">Durante unos días te preguntaré: «¿qué me ayuda a estar presente cuando no estoy bien?». Cada respuesta se guarda en tu Anclaje.</p><p class="label">¿Cuántos días?</p>${chips('days', [{ v: '5', l: '5 días' }, { v: '6', l: '6 días' }, { v: '7', l: '7 días' }], '7')}`,
        onSubmit(o) { setArea(a.id, (s) => { s.shown = [...(s.shown || []), i]; s.since = today(); s.anchor = { start: today(), days: Number(o.days) || 7 }; }); toast('Añadido. Mañana lo verás en tu rutina.', { emoji: '🌱' }); } });
      return;
    }
    setArea(a.id, (s) => { s.shown = [...(s.shown || []), i]; s.since = today(); }); toast('Añadido. Mañana lo verás en tu rutina.', { emoji: '🌱' });
  },
  'rt.essential'() {
    openSheet({ title: 'Mi única cosa importante', submit: 'Marcar como esencial', body: `<p class="lead">Las tareas esenciales son el mínimo que puedes hacer un día que apenas tienes energía.</p><p class="muted">Elige lo único que, si hoy solo haces eso, el día ya cuenta. Se guarda como tarea de hoy y, si bajas a Ahorro de batería, será de lo que se quede.</p><div class="field"><label>¿Qué es?</label><input name="title" required placeholder="Por ejemplo: llamar al médico" autocomplete="off"></div>`,
      onSubmit(o) { const t = String(o.title || '').trim(); if (!t) return false; newTask({ title: t, date: today(), basic: true }); const a = A('manana'); markDone('manana', a.steps.findIndex((x) => x.sp === 'essential'), true); toast('Guardada como esencial de hoy.', { emoji: '🌱' }); } });
  },
  'rt.anchor'() {
    const n = (store.settings.anchor || []).length;
    openSheet({ title: 'Para mi Anclaje', submit: 'Guardar', body: `<p class="lead">Apunta 1 cosa que me ayuda a estar presente cuando no estoy bien.</p><p class="muted">Puede ser pequeña: un olor, una canción, apretar un objeto, mirar una foto. Tienes ${plural(n, 'cosa', 'cosas')} en tu Anclaje.</p><div class="field"><input name="text" required placeholder="Lo que me ayuda…" autocomplete="off"></div><div class="field"><label>Enlace (opcional)</label><input name="link" inputmode="url" placeholder="Una canción, un vídeo…" autocomplete="off"></div>`,
      onSubmit(o) { const t = String(o.text || '').trim(); if (!t) return false; const link = m_utils.linkOf(o.link); if (link === null) { toast('Ese enlace no me vale. Copia y pega el completo.'); return false; } store.setSettings({ anchor: [...(store.settings.anchor || []), { id: Math.random().toString(36).slice(2, 9), emoji: '🌱', text: t, ...(link ? { link } : {}) }] }); const a = A('cuerpo'); markDone('cuerpo', a.steps.findIndex((x) => x.sp === 'anchor'), true); toast('Guardado en tu Anclaje.', { emoji: '🌱' }); } });
  },
  'rt.offerYes'(el) { const k = el.dataset.k; const cur = {}; (globalThis.__MODS_LIST || []).forEach(([id]) => { if (id !== 'gamify') cur[id] = globalThis.__modOn(id); }); store.setSettings({ mods: { ...cur, [k]: true } }); toast('Módulo activado.', { emoji: '🌱' }); },
  'rt.offerNo'() { setRt({ offerSnooze: addDays(today(), 30) }); },
  'rt.manage'() { openManage(); },
  'rt.toggle'(el) { const id = el.dataset.id; if (st(id)) setArea(id, (s) => { s.on = !s.on; }); else setRt({ a: { ...(rt()?.a || {}), ...startAreas([id]) } }); reopen(); },
  'rt.remove'(el) { const a = A(el.dataset.a), i = Number(el.dataset.i); if (i === 0) return; setArea(a.id, (s) => { s.shown = (s.shown || []).filter((x) => x !== i); }); reopen(); },
  'rt.welcome'() { closeSheet(); setTimeout(openWelcome, 60); },
});
const reopen = () => { closeSheet(); setTimeout(openManage, 60); };
function openManage() {
  const r = rt() || {};
  openSheet({ title: 'Mis rutinas pequeñas', body: `<p class="muted">Cada rutina empieza con un solo paso. Cuando la llevas bien, te propongo añadir otro.</p>${AREAS.map((a) => {
    const s = st(a.id), sh = s?.shown || [];
    return `<div class="rt-area"><div class="rt-head"><strong>${a.name}</strong><button class="btn ${s?.on ? 'soft' : 'ghost'} sm" data-act="rt.toggle" data-id="${a.id}">${s?.on ? 'Activa' : 'Activar'}</button></div>${s?.on ? sh.map((i) => `<div class="row mini"><span class="row-main"><span class="row-title">${esc(a.steps[i].t)}</span></span>${i > 0 ? `<button class="btn ghost sm" data-act="rt.remove" data-a="${a.id}" data-i="${i}">Quitar</button>` : '<span class="small muted">Primer paso</span>'}</div>`).join('') : ''}</div>`;
  }).join('')}<div class="stack"><button class="btn ghost" data-act="rt.welcome">Volver a la bienvenida</button></div>${r.mode ? '' : ''}` });
}
globalThis.__rtSettings = () => `<p class="small muted">Rutinas de 1 a 3 pasos que van creciendo contigo. Las monedas del día se suman al terminar el día.</p><button type="button" class="btn soft" data-act="rt.manage">Mis rutinas</button> <button type="button" class="btn ghost" data-act="rt.welcome">Volver a la bienvenida</button>`;

// ---------- Terminar el día: monedas y mensaje ----------
globalThis.__rtEndDay = () => {
  const act = actives(); if (!act.length) return;
  const d = today();
  if (rt()?.paid?.[d] !== undefined) return;
  const counts = act.some((a) => doneN(a, d) > 0) || skipped(d);
  if (!counts) return;
  const coins = act.reduce((n, a) => n + shown(a).length, 0);
  const paid = { ...(rt()?.paid || {}), [d]: coins }; Object.keys(paid).sort().slice(0, -14).forEach((k) => delete paid[k]);
  setRt({ paid });
  if (gam() && coins > 0) globalThis.__addWallet?.(coins, 0, 'Rutinas');
  setTimeout(() => openSheet({ title: 'Enhorabuena', body: `<p class="lead">¡Enhorabuena por construir una rutina!</p>${gam() ? `<p>Hoy sumas <strong>${plural(coins, 'moneda', 'monedas')}</strong>.</p>` : ''}<p class="muted small">Lo importante es seguir volviendo, no hacerlo todo.</p>`, footer: '<button type="button" class="btn primary" data-act="sheet.close">Genial</button>' }), 900);
};

// ---------- Primera vez ----------
setTimeout(() => { if (!rt() && !document.querySelector('.sheet') && !location.hash.startsWith('#/rescate')) openWelcome(); }, 1500);
globalThis.__rtStore = store;
return { AREAS };
})();


const m_turns = (() => {
const { store } = m_store;
const { esc, today, addDays, diffDays, norm } = m_utils;
const { reg, openSheet, toast, field, chips } = m_ui;
const DIFF = [['easy', 'Poco'], ['mid', 'Algo'], ['hard', 'Mucho'], ['vhard', 'Muchísimo']];
const me = () => String(store.settings.name || '').trim().slice(0, 30) || 'Yo';
const same = (a, b) => norm(a) === norm(b);
function people(c, sid) {
  const l = [me(), ...(c.rota?.people || []), c.who === 'equipo' ? '' : c.who, ...(c.hist || []).map((h) => h.by),
    ...(sid ? window.__gx.listOf(sid, 'members').map((m) => m.name) : (window.__gx?.spaces() || []).flatMap((sp) => window.__gx.listOf(sp.sid, 'members').map((m) => m.name))),
    ...(store.settings.homeShare?.names || []), store.settings.homeShare?.name];
  const r = globalThis.__realNames(l.filter(Boolean));
    return r.filter((n, i) => n && r.findIndex((x) => x && same(x, n)) === i);
}
globalThis.__askWho = (c, { taskId, sid, id }) => {
  if (!c.who && !c.shareId && !sid) return;
  const list = people(c, sid);
  if (list.length < 2) return;
  const turn = globalThis.__turnOf(c, c.nextDue), expected = turn === 'equipo' ? '' : turn;
  const other = expected && !same(expected, me());
  setTimeout(() => openSheet({
    title: other ? `Le tocaba a ${expected}` : '¿Quién la ha hecho?', submit: 'Guardar',
    body: `<p class="muted">«${esc(c.title)}»${other ? '. ¿La ha hecho quien tocaba o tú?' : ''}</p>
      ${field('La ha hecho', chips('by', list.map((n) => ({ v: n, l: esc(n) })), list.find((n) => same(n, expected || me()))))}
      ${field('Minutos que ha llevado', `<input type="number" name="min" min="1" value="${c.duration || 15}">`)}
      ${field('¿Cuánto ha costado?', chips('diff', DIFF.map(([v, l]) => ({ v, l })), 'easy'))}`,
    onSubmit(o) {
      const by = o.by || me(), min = Math.max(1, Number(o.min) || c.duration || 15), diff = Math.max(0, DIFF.findIndex((d) => d[0] === o.diff));
      const h = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, by, min, diff, at: today(), give: !same(by, me()) };
      if (sid) {
        window.__gx.addHist(sid, id, h);
        if (same(by, me()) && store.settings.gamify !== false) globalThis.__addWallet?.((min <= 15 ? 1 : min <= 45 ? 3 : min <= 90 ? 5 : 8) + diff * 2, 0, `Tarea: ${c.title}`);
      } else {
        const cur = store.get('chores', c.id);
        store.patch('chores', c.id, { hist: [...(cur.hist || []), h].slice(-40) });
        if (taskId) {
          globalThis.__rewardUndo?.(taskId);
          if (same(by, me())) { store.patch('tasks', taskId, { spent: min, difficulty: o.diff, rewarded: false }); globalThis.__reward?.(taskId); }
        }
      }
      toast(`Apuntado: ${by}.`);
    },
  }), 300);
};
function collect() {
  if (store.settings.gamify === false || !String(store.settings.name || '').trim()) return;
  const got = store.settings.paidHist || [];
  const chores = [...store.all('chores'), ...(window.__gx?.spaces() || []).filter((sp) => sp.role !== 'owner').flatMap((sp) => window.__gx.seen(sp.sid, 'chores'))];
  for (const c of chores) for (const h of c.hist || []) {
    if (!h.give || !h.id || !same(h.by, me()) || got.includes(h.id)) continue;
    const coins = (h.min <= 15 ? 1 : h.min <= 45 ? 3 : h.min <= 90 ? 5 : 8) + h.diff * 2;
    store.setSettings({ paidHist: [...got, h.id].slice(-300) });
    globalThis.__addWallet?.(coins, 0, `Tarea: ${c.title}`);
    toast(`Te han apuntado «${c.title}»: +${coins} 🪙`);
    return; // de una en una; la siguiente pasada recoge el resto
  }
}
setInterval(collect, 5000);
const avg = (l, k) => l.reduce((a, h) => a + h[k], 0) / l.length;
function statsHTML() {
  const asked = store.getLocal('reassign', {});
  let tips = '';
  const rows = store.all('chores', (c) => !c.archived && c.hist?.length).map((c) => {
    const by = {};
    for (const h of c.hist) (by[h.by] ||= []).push(h);
    const l = Object.entries(by).map(([n, x]) => ({ n, count: x.length, diff: avg(x, 'diff'), min: avg(x, 'min') }));
    const easy = [...l].sort((a, b) => a.diff - b.diff || a.min - b.min)[0], most = [...l].sort((a, b) => b.count - a.count)[0];
    if (c.hist.length >= 4 && l.length > 1 && easy.count < most.count && easy.diff < most.diff && !same(c.who || me(), easy.n) && (!asked[c.id] || diffDays(asked[c.id], today()) >= 182)) {
      tips += `<div class="card"><p>Es posible que a <strong>${esc(easy.n)}</strong> le sea más llevadera «${esc(c.title)}», ¿por qué no se la asignamos?</p><div class="quick-row"><button type="button" class="btn ghost sm" data-act="turn.note" data-id="${c.id}" data-n="${esc(easy.n)}">Poner un aviso</button><button type="button" class="btn primary sm" data-act="turn.set" data-id="${c.id}" data-n="${esc(easy.n)}">Sí, cambiar al responsable</button></div></div>`;
    }
    return `<div class="row"><span class="row-main"><span class="row-title">${esc(c.title)}</span>${l.map((p) => `<span class="row-meta">${esc(p.n)}: ${p.count} veces · ${Math.round(p.min)} min · cuesta ${DIFF[Math.round(p.diff)][1].toLowerCase()}</span>`).join('')}</span></div>`;
  }).join('');
  return `${tips}${rows ? `<details class="block"><summary>Quién hace qué</summary><div class="list">${rows}</div></details>` : ''}`;
}
const asked = (id) => store.setLocal('reassign', { ...store.getLocal('reassign', {}), [id]: today() });
reg({
  'turn.set'(el) { asked(el.dataset.id); store.patch('chores', el.dataset.id, { who: el.dataset.n, rota: null }); m_core.refreshChore(el.dataset.id); toast('Responsable cambiado.'); },
  'turn.note'(el) { const c = store.get('chores', el.dataset.id); asked(c.id); store.put('notices', { title: `Hablar de quién hace «${c.title}» (¿${el.dataset.n}?)`, date: addDays(today(), 8), time: null, notes: '' }); toast('Aviso puesto para dentro de 8 días.'); },
});
const Home = m_views_home.default, _r = Home.render;
Home.render = function (r) { return _r.call(this, r) + statsHTML(); };
return {};
})();

const m_types = (() => {
const { store } = m_store;
const { esc } = m_utils;
const { taskRow } = m_editors;
const { Leisure } = m_views_personal;
const MODS = [[m_views_home.default, 'hogar', 'Hogar', false], [m_views_study.default, 'estudio', 'Estudio', true], [m_views_health.default, 'salud', 'Salud', false], [Leisure, 'ocio', 'Ocio', true]];
const block = (area, label) => {
  const list = store.all('tasks', (t) => t.status === 'todo' && t.area === area && !t.choreId && !t.reviewId && !t.projectId)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  if (!list.length) return '';
  return `<section class="block area-block"><h3 class="section-title">Tus tareas de ${esc(label)}</h3><div class="list">${list.map((t) => taskRow(t, { showDate: true })).join('')}</div></section>`;
};
MODS.forEach(([mod, area, label, needsNoParam]) => {
  const _r = mod.render;
  mod.render = function (r) {
    const html = _r.call(this, r);
    if (typeof html !== 'string' || (r?.params && r.params[0])) return html;
    const b = block(area, label);
    if (!b) return html;
    const i = html.indexOf('</header>');
    return i < 0 ? b + html : html.slice(0, i + 9) + b + html.slice(i + 9);
  };
});
return {};
})();

