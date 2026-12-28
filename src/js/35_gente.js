// ===== V2.6.0.0 · MI GENTE =====
const m_gente = (() => {
const { store } = m_store;
const { esc, uid, today, addDays, diffDays, fmtShort, fmtDate, cap, plural } = m_utils;
const { reg, openSheet, closeSheet, toast, field, chips, empty, confirmSheet, tabs } = m_ui;
const { icon, svg } = m_icons;

const on = () => !!globalThis.__modOn?.('gente');
const cfg = () => ({ hoy: true, cal: true, avisos: true, bat: true, days: 7, ...(store.settings.gente || {}) });
const setCfg = (ch) => store.setSettings({ gente: { ...cfg(), ...ch } });
const clean = (t, n = 80) => String(t || '').trim().slice(0, n);
const people = () => store.all('people').sort((a, b) => a.name.localeCompare(b.name, 'es'));
const FREQ = { dia: 'A diario', semana: 'Cada semana', mes: 'Cada mes', fecha: 'Un día concreto' };
const STEP = { dia: 1, semana: 7, mes: 30 };
const VERB = { llamar: 'llamar', escribir: 'escribir' };

// Cumpleaños de ese año (el 29 de febrero pasa al 28 si no es bisiesto)
function bdayIn(p, year) {
  const [, m, d] = String(p.birthday || '').split('-');
  if (!m || !d) return '';
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${m}-${m === '02' && d === '29' && !leap ? '28' : d}`;
}
const nextBday = (p) => { const y = Number(today().slice(0, 4)); const a = bdayIn(p, y); return !a ? '' : a >= today() ? a : bdayIn(p, y + 1); };

// Lo que tiene fecha en un día concreto
function onDate(d) {
  const out = [];
  for (const p of people()) {
    if (p.birthday && bdayIn(p, Number(d.slice(0, 4))) === d) out.push({ kind: 'cumple', pid: p.id, date: d, title: `Cumple de ${p.name}` });
    for (const t of p.things || []) if (t.date === d) out.push({ kind: 'cosa', pid: p.id, date: d, title: `${p.name}: ${t.text}` });
    for (const w of p.wishes || []) if (w.freq === 'fecha' && w.date === d) out.push({ kind: 'wish', pid: p.id, date: d, title: `Me gustaría ${VERB[w.action]} a ${p.name}` });
  }
  return out;
}
function between(from, to) {
  const out = [];
  for (let i = from; i <= to; i++) out.push(...onDate(addDays(today(), i)));
  return out;
}
// «Me gustaría» sin fecha: se ofrece con suavidad y, al hacerlo, descansa hasta la siguiente vez
function softWishes() {
  return people().flatMap((p) => (p.wishes || []).filter((w) => w.freq !== 'fecha' && (!w.snooze || w.snooze <= today())).map((w) => ({ p, w })));
}
function weekItems() {
  const limit = Math.max(7, Number(cfg().days) || 7);
  return between(0, limit).filter((x) => x.kind === 'cumple' || diffDays(today(), x.date) <= 7);
}
const when = (d) => (d === today() ? 'Hoy' : d === addDays(today(), 1) ? 'Mañana' : cap(fmtShort(d)));
const phrase = (x) => (x.kind === 'cumple' ? `🎂 ${x.title}` : x.kind === 'cosa' ? `${x.title}. ¿Preguntas qué tal?` : x.title);
const itemRow = (x) => `<a class="row gt-row" href="#/gente/${x.pid}"><span class="time-pill">${when(x.date)}</span><span class="row-main"><span class="row-title">${esc(phrase(x))}</span></span></a>`;
const wishRow = ({ p, w }) => `<div class="row gt-row"><a class="row-main" href="#/gente/${p.id}"><span class="row-title">Me gustaría ${VERB[w.action]} a ${esc(p.name)}</span><span class="row-meta">${FREQ[w.freq]}</span></a><button type="button" class="btn soft sm" data-act="gt.done" data-id="${p.id}" data-w="${w.id}">Ya está 💛</button></div>`;

// ---------- tarjeta en Hoy ----------
function todayCard() {
  if (!on() || !cfg().hoy) return '';
  const dated = weekItems(), soft = softWishes(), pair = m_pair.todayRow();
  if (!dated.length && !soft.length && !pair) return '';
  return `<section class="block gt-today"><h3 class="section-title">💛 Esta semana con tu gente</h3><div class="list">${dated.map(itemRow).join('')}${soft.slice(0, 3).map(wishRow).join('')}${pair}</div></section>`;
}

// ---------- editores ----------
function personEditor(p = null) {
  openSheet({
    title: p ? 'Editar persona' : 'Nueva persona',
    body: `${field('Nombre', `<input name="name" maxlength="40" required value="${esc(p?.name || '')}" ${p ? '' : 'autofocus'}>`)}
      ${field('Cumpleaños (opcional)', `<input type="date" name="birthday" value="${esc(p?.birthday || '')}">`, 'Si no sabes el año, pon cualquiera: solo cuentan el día y el mes.')}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="gt.drop">Quitar</button>' : '',
    onAction(act) {
      if (act === 'gt.drop') { closeSheet(); confirmSheet(`Se borrará la ficha de ${p.name}.`, { ok: 'Borrar', danger: true }).then((ok) => { if (ok) { store.del('people', p.id); location.hash = '#/gente'; } }); return true; }
      return false;
    },
    onSubmit(o) {
      const name = clean(o.name, 40); if (!name) return false;
      store.put('people', { things: [], wishes: [], ...(p || { id: uid() }), name, birthday: o.birthday || '' });
    },
  });
}
function thingEditor(pid, tid) {
  const p = store.get('people', pid), t = (p.things || []).find((x) => x.id === tid);
  openSheet({
    title: 'Algo que quiero tener presente',
    body: `${field('¿Qué?', `<input name="text" maxlength="80" value="${esc(t?.text || '')}" placeholder="Ej.: tiene médico" autofocus>`)}${field('¿Qué día? (opcional)', `<input type="date" name="date" value="${esc(t?.date || '')}">`, 'Con fecha sale en el calendario y en Avisos.')}`,
    footer: t ? '<button type="button" class="btn ghost danger-text" data-act="gt.tdel">Quitar</button>' : '',
    onAction(act) { if (act === 'gt.tdel') { store.put('people', { ...p, things: p.things.filter((x) => x.id !== tid) }); closeSheet(); return true; } return false; },
    onSubmit(o) {
      const text = clean(o.text); if (!text) return false;
      const rec = { id: t?.id || uid(), text, date: o.date || '' };
      store.put('people', { ...p, things: t ? p.things.map((x) => (x.id === tid ? rec : x)) : [...(p.things || []), rec] });
    },
  });
}
function wishEditor(pid, wid) {
  const p = store.get('people', pid), w = (p.wishes || []).find((x) => x.id === wid);
  openSheet({
    title: 'Me gustaría…',
    body: `${field('', chips('action', [{ v: 'llamar', l: 'Llamar' }, { v: 'escribir', l: 'Escribir' }], w?.action || 'escribir'))}
      ${field('¿Cuándo?', chips('freq', Object.entries(FREQ).map(([v, l]) => ({ v, l })), w?.freq || 'semana'))}
      <div data-gtdate ${w?.freq === 'fecha' ? '' : 'hidden'}>${field('Día', `<input type="date" name="date" value="${esc(w?.date || '')}">`)}</div>`,
    footer: w ? '<button type="button" class="btn ghost danger-text" data-act="gt.wdel">Quitar</button>' : '',
    onOpen(form) { const box = form.querySelector('[data-gtdate]'); form.querySelectorAll('input[name=freq]').forEach((r) => r.addEventListener('change', () => { box.hidden = r.value !== 'fecha'; })); },
    onAction(act) { if (act === 'gt.wdel') { store.put('people', { ...p, wishes: p.wishes.filter((x) => x.id !== wid) }); closeSheet(); return true; } return false; },
    onSubmit(o) {
      if (o.freq === 'fecha' && !o.date) { toast('Elige el día.'); return false; }
      const rec = { id: w?.id || uid(), action: o.action || 'escribir', freq: o.freq || 'semana', date: o.freq === 'fecha' ? o.date : '', snooze: '' };
      store.put('people', { ...p, wishes: w ? p.wishes.map((x) => (x.id === wid ? rec : x)) : [...(p.wishes || []), rec] });
    },
  });
}

// ---------- pantalla ----------
const head = (title, back, label, btn) => `<header class="page-head"><div><p class="eyebrow"><a href="${back}">${label}</a></p><h1>${title}</h1></div>${btn}</header>`;
function detail(p) {
  const things = (p.things || []).filter((t) => !t.date || t.date >= today()).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  return `${head(esc(p.name), '#/gente', 'Mi gente', `<button class="btn soft sm" data-act="gt.edit" data-id="${p.id}">Editar</button>`)}
    ${p.birthday ? `<p class="small muted">🎂 ${esc(fmtShort(nextBday(p)))}</p>` : ''}
    <section class="block"><h3 class="section-title">Quiero tener presente</h3>
      <div class="list">${things.map((t) => `<div class="row"><button type="button" class="row-main" data-act="gt.thing" data-id="${p.id}" data-t="${t.id}"><span class="row-title">${esc(t.text)}</span>${t.date ? `<span class="row-meta">${when(t.date)}</span>` : ''}</button></div>`).join('') || '<p class="muted small">Lo que quieras recordar de esta persona.</p>'}</div>
      <button class="btn soft wide" data-act="gt.thing" data-id="${p.id}">+ Añadir</button></section>
    <section class="block"><h3 class="section-title">Me gustaría</h3>
      <div class="list">${(p.wishes || []).map((w) => `<div class="row"><button type="button" class="row-main" data-act="gt.wish" data-id="${p.id}" data-w="${w.id}"><span class="row-title">${cap(VERB[w.action])}</span><span class="row-meta">${w.freq === 'fecha' ? when(w.date) : FREQ[w.freq]}</span></button></div>`).join('')}</div>
      <button class="btn soft wide" data-act="gt.wish" data-id="${p.id}">+ Llamar o escribir</button></section>`;
}
const View = {
  title: 'Mi gente',
  render({ params }) {
    const p = params[0] && store.get('people', params[0]);
    if (p) return detail(p);
    const two = m_pair.on(), tab = two && params[0] === 'pareja' ? 'pareja' : 'gente', bar = two ? tabs([{ id: 'gente', label: 'Personas' }, { id: 'pareja', label: 'Pareja' }], tab, 'gt.tab') : '';
    if (tab === 'pareja' && params[1] === 'mensajitos') return m_pair.notesView();
    if (tab === 'pareja') return `${head('💛 Mi gente', '#/inicio', 'Mi espacio', '')}${bar}<div class="tab-body">${m_pair.view()}</div>`;
    const week = weekItems(), soft = softWishes(), ids = new Set(week.map((x) => x.pid + x.date + x.title));
    const later = between(8, 60).filter((x) => !ids.has(x.pid + x.date + x.title));
    const list = people();
    return `${head('💛 Mi gente', '#/inicio', 'Mi espacio', '<button class="btn primary sm" data-act="gt.new">+ Persona</button>')}${bar}
      ${week.length || soft.length || m_pair.todayRow() ? `<section class="block"><h3 class="section-title">Esta semana</h3><div class="list">${week.map(itemRow).join('')}${soft.map(wishRow).join('')}${m_pair.todayRow()}</div></section>` : ''}
      ${later.length ? `<section class="block"><h3 class="section-title">Más adelante</h3><div class="list">${later.slice(0, 12).map(itemRow).join('')}</div></section>` : ''}
      ${list.length ? `<section class="block"><h3 class="section-title">Personas</h3><div class="chips">${list.map((x) => `<a class="chip-btn" href="#/gente/${x.id}">${esc(x.name)}</a>`).join('')}</div></section>` : empty('💛', 'Un sitio para cuidar a tu gente: cumpleaños, cosas que quieres preguntar y ganas de llamar.', '<button class="btn primary" data-act="gt.new">Añadir a alguien</button>')}${m_pair.offer()}`;
  },
};

reg({
  'gt.tab'(el) { location.hash = el.dataset.v === 'pareja' ? '#/gente/pareja' : '#/gente'; },
  'gt.new'() { personEditor(); },
  'gt.edit'(el) { personEditor(store.get('people', el.dataset.id)); },
  'gt.thing'(el) { thingEditor(el.dataset.id, el.dataset.t); },
  'gt.wish'(el) { wishEditor(el.dataset.id, el.dataset.w); },
  'gt.done'(el) {
    const p = store.get('people', el.dataset.id);
    store.put('people', { ...p, wishes: p.wishes.map((w) => (w.id === el.dataset.w ? { ...w, snooze: addDays(today(), STEP[w.freq] || 1) } : w)) });
    toast('Qué bien cuidar a tu gente.', { emoji: '💛' });
  },
  'gt.cfg'(el) { setCfg({ [el.dataset.k]: el.dataset.k === 'days' ? Number(el.dataset.v) : !cfg()[el.dataset.k] }); el.parentElement.querySelectorAll('.chip-btn').forEach((b) => { const v = b.dataset.k === 'days' ? cfg().days === Number(b.dataset.v) : !!cfg()[b.dataset.k]; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }); },
});

const settingsHTML = () => {
  const c = cfg(), chip = (k, l, onv, v = '') => `<button type="button" class="chip-btn ${onv ? 'on' : ''}" aria-pressed="${onv}" data-act="gt.cfg" data-k="${k}" data-v="${v}">${l}</button>`;
  return globalThis.__setSec('Dónde quiero verlo', `<div class="chips">${chip('hoy', 'En Hoy', c.hoy)}${chip('cal', 'En el calendario', c.cal)}${chip('avisos', 'En Avisos', c.avisos)}${chip('bat', 'Cumpleaños en ahorro de batería', c.bat)}</div>`)
    + globalThis.__setSec('Cumpleaños: avisarme con', `<div class="chips">${[7, 14, 30].map((n) => chip('days', `${n} días`, c.days === n, n)).join('')}</div>`)
    + m_pair.settingsHTML();
};

// Para el calendario, los Avisos y el modo ahorro
globalThis.__gente = {
  items: (d) => (on() && cfg().cal ? onDate(d).map((x, i) => agendaItem(x, i)) : []),
  board: (d) => (on() && cfg().avisos ? onDate(d).map((x, i) => agendaItem(x, i)) : []),
  birthdays: (d) => (on() && cfg().bat ? onDate(d).filter((x) => x.kind === 'cumple') : []),
  todayCard,
};
const agendaItem = (x, i) => ({ key: `g-${x.pid}-${x.date}-${i}`, kind: 'gente', title: x.title, time: null, duration: null, important: x.kind === 'cumple', ref: { id: x.pid, cumple: x.kind === 'cumple' }, emoji: x.kind === 'cumple' ? '🎂' : '💛' });

return { View, settingsHTML, cfg, setCfg };
})();

