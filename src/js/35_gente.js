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

// Una fecha que se repite cada año, en ese año (el 29 de febrero pasa al 28 si no es bisiesto)
function yearly(date, year) {
  const [, m, d] = String(date || '').split('-');
  if (!m || !d) return '';
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${m}-${m === '02' && d === '29' && !leap ? '28' : d}`;
}
const nextOf = (date) => { const y = Number(today().slice(0, 4)), a = yearly(date, y); return !a ? '' : a >= today() ? a : yearly(date, y + 1); };
const nextBday = (p) => nextOf(p.birthday), nextAnniv = (p) => nextOf(p.anniv);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function dateBox(name, label, val, hint) {
  const ny = String(val || '').startsWith('1904-'), [, m, d] = String(val || '').split('-').map(Number);
  const sel = (k, first, l, v) => `<select name="${name}_${k}" aria-label="${first} de ${label}"><option value="">${first}</option>${l.map((t, i) => `<option value="${i + 1}" ${v === i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return `<div class="field dt" data-dt="${name}"><span>${label}</span><input type="date" name="${name}" aria-label="${label}" max="${today()}" value="${ny ? '' : esc(val || '')}" ${ny ? 'hidden' : ''}>
    <div class="grid2" data-md ${ny ? '' : 'hidden'}>${sel('d', 'Día', Array.from({ length: 31 }, (_, i) => i + 1), d)}${sel('m', 'Mes', MESES, m)}</div>
    <div class="dt-act"><label><input type="checkbox" name="${name}_ny" ${ny ? 'checked' : ''}> Sin año</label><button type="button" class="btn ghost sm" data-act="dt.clear" data-n="${name}">Borrar fecha</button></div><small class="hint">${hint}</small></div>`;
}
function setDate(form, name, val) {
  const f = form.elements, ny = String(val || '').startsWith('1904-'), [, m, d] = String(val || '').split('-').map(Number), box = form.querySelector(`[data-dt="${name}"]`);
  f[name].value = ny ? '' : val || ''; f[`${name}_d`].value = d || ''; f[`${name}_m`].value = m || ''; f[`${name}_ny`].checked = ny;
  f[name].hidden = ny; box.querySelector('[data-md]').hidden = !ny;
}
const bindDates = (form) => form.querySelectorAll('[data-dt]').forEach((box) => {
  const name = box.dataset.dt, f = form.elements;
  f[`${name}_ny`].addEventListener('change', () => {
    const on = f[`${name}_ny`].checked, [, m, d] = f[name].value.split('-').map(Number);
    if (on && m) { f[`${name}_m`].value = m; f[`${name}_d`].value = d; }
    f[name].hidden = on; box.querySelector('[data-md]').hidden = !on;
  });
});
function readDate(o, name) {
  if (!o[`${name}_ny`]) return o[name] || '';
  const m = Number(o[`${name}_m`]), d = Math.min(Number(o[`${name}_d`]), new Date(1904, m, 0).getDate());
  return m && d ? `1904-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
}
// Años que se cumplen en esa fecha, si se puso el año de verdad
const yearsAt = (p, d) => { const n = Number(d.slice(0, 4)) - Number(String(p.anniv || '').slice(0, 4)); return n > 0 && n < 100 ? n : 0; };
const isPartner = (p) => !!p && cfg().parejaPid === p.id;
const annivTitle = (p, d) => `Aniversario ${isPartner(p) ? 'con' : 'de'} ${p.name}${yearsAt(p, d) ? ` (${plural(yearsAt(p, d), 'año', 'años')})` : ''}`;

// Lo que tiene fecha en un día concreto
function onDate(d) {
  const out = [];
  for (const p of people()) {
    const y = Number(d.slice(0, 4));
    if (p.birthday && yearly(p.birthday, y) === d) out.push({ kind: 'cumple', id: 'cumple', pid: p.id, date: d, title: `Cumple de ${p.name}`, emoji: '🎂' });
    if (p.anniv && d >= p.anniv && yearly(p.anniv, y) === d) out.push({ kind: 'aniv', id: 'aniv', pid: p.id, date: d, title: annivTitle(p, d), emoji: isPartner(p) ? '💞' : '🥂' });
    for (const t of p.things || []) if (t.date === d && t.ok !== d) out.push({ kind: 'cosa', id: t.id, pid: p.id, date: d, title: `${p.name}: ${t.text}` });
    for (const w of p.wishes || []) if (w.freq === 'fecha' && w.date === d && w.ok !== d) out.push({ kind: 'wish', id: w.id, pid: p.id, date: d, title: `Me gustaría ${VERB[w.action]} a ${p.name}` });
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
// «Ya está» en un cumpleaños o un aniversario: antes de su día, descansa hasta que llegue; el mismo día, hasta el año que viene
const greeted = (x) => { const v = x.emoji && store.get('people', x.pid)?.ok?.[x.kind]; return !!v && v.date === x.date && (v.on === x.date || x.date !== today()); };
// «Esta semana» es de hoy al domingo. Lo que viene después (los próximos siete días, y los cumpleaños con la antelación elegida) va aparte
const sunday = () => addDays(m_utils.weekStart(today()), 6);
function soonItems() {
  const limit = Math.max(7, Number(cfg().days) || 7);
  return between(0, limit).filter((x) => (x.emoji || diffDays(today(), x.date) <= 7) && !greeted(x));
}
const when = (d) => (d === today() ? 'Hoy' : d === addDays(today(), 1) ? 'Mañana' : cap(fmtShort(d)));
// En lo que se puede marcar, también cuánto falta: así no parece de ya
const far = (d) => (diffDays(today(), d) > 1 ? `${when(d)} · en ${diffDays(today(), d)} días` : when(d));
const phrase = (x) => (x.emoji ? `${x.emoji} ${x.title}` : x.kind === 'cosa' ? `${x.title}. ¿Preguntas qué tal?` : x.title);
const laterRow = (x) => `<a class="row gt-row" href="#/gente/${x.pid}"><span class="time-pill">${when(x.date)}</span><span class="row-main"><span class="row-title">${esc(phrase(x))}</span></span></a>`;
// Todos los recordatorios, iguales: qué, cuándo y «Ya está»
const askRow = (pid, title, meta, attrs) => `<div class="row gt-row"><a class="row-main" href="#/gente/${pid}"><span class="row-title">${title}</span><span class="row-meta">${meta}</span></a><button type="button" class="btn soft sm" ${attrs}>Ya está 💛</button></div>`;
const itemRow = (x) => askRow(x.pid, esc(phrase(x)), far(x.date), `data-act="gt.ok" data-id="${x.pid}" data-k="${x.kind}" data-i="${x.id}" data-d="${x.date}"`);
const wishRow = ({ p, w }) => askRow(p.id, `Me gustaría ${VERB[w.action]} a ${esc(p.name)}`, FREQ[w.freq], `data-act="gt.done" data-id="${p.id}" data-w="${w.id}"`);

// ---------- tarjeta en Hoy ----------
function todayCard() {
  if (!on() || !cfg().hoy) return '';
  // Lo de hoy, siempre; de lo demás, poco: una propuesta, un «me gustaría» y lo siguiente. El resto está en Mi gente
  const dated = soonItems(), now = dated.filter((x) => x.date === today()), rest = [m_pair.todayRow() || m_friends.todayRow(), ...softWishes().map(wishRow).slice(0, 1), ...dated.filter((x) => x.date !== today()).map(itemRow)].filter(Boolean);
  if (!now.length && !rest.length) return '';
  const show = rest.slice(0, Math.max(1, 3 - now.length)), more = rest.length - show.length + Math.max(0, softWishes().length - 1);
  return `<section class="block gt-today"><h3 class="section-title">💛 Con tu gente</h3><div class="list">${now.map(itemRow).join('')}${show.join('')}</div>${more ? `<p class="small more-note"><a href="#/gente">Y ${more} más en ${esc(globalThis.__name('gente'))}</a></p>` : ''}</section>`;
}

// ---------- editores ----------
function personEditor(p = null) {
  openSheet({
    title: p ? 'Editar persona' : 'Nueva persona',
    body: `${field('Nombre', `<input name="name" maxlength="40" required value="${esc(p?.name || '')}" ${p ? '' : 'autofocus'}>`)}
      ${dateBox('birthday', 'Cumpleaños (opcional)', p?.birthday, 'Si no sabes el año, marca «Sin año».')}
      ${dateBox('anniv', isPartner(p) ? 'Vuestro aniversario (opcional)' : 'Aniversario (opcional)', p?.anniv, 'Con el año, te dice también cuántos son.')}
      ${m_circles.personField(p)}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="gt.drop">Quitar</button>' : '',
    onOpen: bindDates,
    onAction(act, el) {
      if (act === 'dt.clear') { setDate(el.closest('form') || document.querySelector('#sheet-root form'), el.dataset.n, ''); return true; }
      if (act === 'gt.drop') { closeSheet(); confirmSheet(`Se borrará la ficha de ${p.name}.`, { ok: 'Borrar', danger: true }).then((ok) => { if (ok) { store.del('people', p.id); location.hash = '#/gente'; } }); return true; }
      return false;
    },
    onSubmit(o) {
      const name = clean(o.name, 40); if (!name) return false;
      store.put('people', { things: [], wishes: [], ...(p || { id: uid() }), name, birthday: readDate(o, 'birthday'), anniv: readDate(o, 'anniv'), circ: m_circles.readPerson(o) });
    },
  });
}
// Notas de una persona: lo que le gusta, ideas de regalo… Son solo mías, no se comparten nunca
const NOTE = [['gusta', '💚', 'Le gusta'], ['nogusta', '🙅', 'No le gusta'], ['regalo', '🎁', 'Idea de regalo'], ['otra', '📝', 'Otra cosa']];
function noteEditor(pid, nid) {
  const p = store.get('people', pid), n = (p.notas || []).find((x) => x.id === nid);
  openSheet({
    title: n ? 'Editar nota' : `Nota sobre ${p.name}`,
    body: `${field('¿Qué quieres recordar?', `<textarea name="text" rows="3" maxlength="600" required placeholder="Ej.: el chocolate negro, los libros de misterio…" ${n ? '' : 'autofocus'}>${esc(n?.text || '')}</textarea>`)}
      ${field('¿Qué es?', chips('kind', NOTE.map(([v, e, l]) => ({ v, l: `${e} ${l}` })), n?.kind || 'gusta'))}
      <small class="hint">Solo la ves tú.</small>`,
    footer: n ? '<button type="button" class="btn ghost danger-text" data-act="gt.ndel">Borrar</button>' : '',
    onAction(act) {
      if (act !== 'gt.ndel') return false;
      const snap = store.snapshot('people', p.id);
      store.put('people', { ...p, notas: p.notas.filter((x) => x.id !== nid) }); closeSheet();
      toast('Nota borrada.', { undo: () => store.restore('people', snap) });
      return true;
    },
    onSubmit(o) {
      const text = clean(o.text, 600); if (!text) return false;
      const rec = { id: n?.id || uid(), text, kind: o.kind || 'otra' };
      store.put('people', { ...p, notas: n ? p.notas.map((x) => (x.id === nid ? rec : x)) : [...(p.notas || []), rec] });
      toast(n ? 'Cambios guardados.' : 'Apuntado.', { emoji: '💛' });
    },
  });
}
const notesBlock = (p) => `<section class="block"><div class="section-head"><h3 class="section-title">Notas</h3><button type="button" class="btn soft sm" data-act="gt.note" data-id="${p.id}">+ Nota</button></div>
    ${(p.notas || []).length ? `<div class="list">${NOTE.flatMap(([k, e, l]) => p.notas.filter((n) => n.kind === k).map((n) => `<div class="row"><button type="button" class="row-main" data-act="gt.note" data-id="${p.id}" data-n="${n.id}"><span class="row-title gt-note">${esc(n.text)}</span><span class="row-meta">${e} ${l}</span></button></div>`)).join('')}</div>` : '<p class="muted small">Lo que le gusta, ideas de regalo, su talla de zapatos… Solo lo ves tú.</p>'}</section>`;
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
  const things = (p.things || []).filter((t) => !t.date || (t.date >= today() && t.ok !== t.date)).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  return `${head(esc(p.name), '#/gente', 'Mi gente', `<button class="btn soft sm" data-act="gt.edit" data-id="${p.id}">Editar</button>`)}
    ${p.birthday || p.anniv ? `<p class="small muted gt-dates">${[p.birthday && `Cumpleaños: ${esc(fmtShort(nextBday(p)))}`, p.anniv && `Aniversario: ${esc(fmtShort(nextAnniv(p)))}`].filter(Boolean).map((x) => `<span>${x}</span>`).join('')}</p>` : ''}
    ${m_circles.tags(p)}
    ${isPartner(p) && m_pair.on() ? `<a class="row love-link" href="#/gente/pareja"><span class="row-main"><span class="row-title">💞 Vuestro rincón de pareja</span></span>${svg('right')}</a>` : ''}
    ${notesBlock(p)}
    <section class="block"><h3 class="section-title">Quiero tener presente</h3>
      <div class="list">${things.map((t) => `<div class="row"><button type="button" class="row-main" data-act="gt.thing" data-id="${p.id}" data-t="${t.id}"><span class="row-title">${esc(t.text)}</span>${t.date ? `<span class="row-meta">${when(t.date)}</span>` : ''}</button></div>`).join('') || '<p class="muted small">Lo que quieras recordar de esta persona.</p>'}</div>
      <button class="btn soft wide" data-act="gt.thing" data-id="${p.id}">+ Añadir</button></section>
    <section class="block"><h3 class="section-title">Me gustaría</h3>
      <div class="list">${(p.wishes || []).map((w) => `<div class="row"><button type="button" class="row-main" data-act="gt.wish" data-id="${p.id}" data-w="${w.id}"><span class="row-title">${cap(VERB[w.action])}</span><span class="row-meta">${w.freq === 'fecha' ? `${when(w.date)}${w.ok === w.date ? ' · Hecho 💛' : ''}` : FREQ[w.freq]}</span></button></div>`).join('')}</div>
      <button class="btn soft wide" data-act="gt.wish" data-id="${p.id}">+ Llamar o escribir</button></section>
    ${globalThis.__find?.person(p) || ''}
    ${isPartner(p) ? '' : m_friends.personBlock(p)}`;
}
const View = {
  title: 'Mi gente',
  render({ params }) {
    const p = params[0] && store.get('people', params[0]);
    if (p) return detail(p);
    const two = m_pair.on(), tab = two && params[0] === 'pareja' ? 'pareja' : 'gente', bar = two ? tabs([{ id: 'gente', label: 'Personas' }, { id: 'pareja', label: 'Pareja' }], tab, 'gt.tab') : '';
    if (params[0] === 'amigos') return m_friends.view();
    if (params[0] === 'circulo') return m_circles.view(params[1]) || `${head('💛 Mi gente', '#/inicio', 'Mi espacio', '')}${empty('💛', 'Este grupo ya no está.', '<a class="btn" href="#/gente">Volver a Mi gente</a>')}`;
    if (tab === 'pareja' && params[1] === 'hitos') return m_pair.hitosView();
    if (tab === 'pareja' && params[1] === 'mensajitos') return m_pair.notesView();
    if (tab === 'pareja') return `${head('💛 Mi gente', '#/inicio', 'Mi espacio', '')}${bar}<div class="tab-body">${m_pair.view()}</div>`;
    const near = soonItems(), week = near.filter((x) => x.date <= sunday()), soon = near.filter((x) => x.date > sunday()), soft = softWishes(), ids = new Set(near.map((x) => x.pid + x.date + x.title));
    const later = between(8, 60).filter((x) => !ids.has(x.pid + x.date + x.title));
    const list = people();
    return `${head('💛 Mi gente', '#/inicio', 'Mi espacio', '<button class="btn primary sm" data-act="gt.new">+ Persona</button>')}${bar}
      ${week.length ? `<section class="block"><h3 class="section-title">Esta semana</h3><div class="list">${week.map(itemRow).join('')}</div></section>` : ''}
      ${soft.length || m_pair.todayRow() ? `<section class="block"><h3 class="section-title">Cuando te apetezca</h3><div class="list">${soft.map(wishRow).join('')}${m_pair.todayRow()}</div></section>` : ''}
      ${soon.length ? `<section class="block"><h3 class="section-title">Dentro de poco</h3><div class="list">${soon.map(itemRow).join('')}</div></section>` : ''}
      ${list.length ? m_friends.card() : ''}
      ${later.length ? `<section class="block"><h3 class="section-title">Más adelante</h3><div class="list">${later.slice(0, 12).map(laterRow).join('')}</div></section>` : ''}
      ${list.length ? m_circles.block(list) : empty('💛', 'Un sitio para cuidar a tu gente: cumpleaños, cosas que quieres preguntar y ganas de llamar.', '<button class="btn primary" data-act="gt.new">Añadir a alguien</button>')}${m_pair.offer()}`;
  },
};

reg({
  'gt.tab'(el) { location.hash = el.dataset.v === 'pareja' ? '#/gente/pareja' : '#/gente'; },
  'gt.new'() { personEditor(); },
  'gt.edit'(el) { personEditor(store.get('people', el.dataset.id)); },
  'gt.note'(el) { noteEditor(el.dataset.id, el.dataset.n); },
  'gt.thing'(el) { thingEditor(el.dataset.id, el.dataset.t); },
  'gt.wish'(el) { wishEditor(el.dataset.id, el.dataset.w); },
  'gt.done'(el) {
    const p = store.get('people', el.dataset.id), snap = store.snapshot('people', el.dataset.id);
    store.put('people', { ...p, wishes: p.wishes.map((w) => (w.id === el.dataset.w ? { ...w, snooze: addDays(today(), STEP[w.freq] || 1) } : w)) });
    toast('Qué bien cuidar a tu gente.', { emoji: '💛', undo: () => store.restore('people', snap) });
  },
  'gt.ok'(el) {
    const { id, k, i, d } = el.dataset, p = store.get('people', id); if (!p) return;
    const snap = store.snapshot('people', id), mark = (l) => l.map((x) => (x.id === i ? { ...x, ok: d } : x)), early = d > today();
    if (k === 'wish') store.put('people', { ...p, wishes: mark(p.wishes) });
    else if (k === 'cosa') store.put('people', { ...p, things: mark(p.things) });
    else store.put('people', { ...p, ok: { ...(p.ok || {}), [k]: { date: d, on: today() } } });
    toast((k === 'cumple' || k === 'aniv') && early ? `Listo. Ese día (${when(d).toLowerCase()}) te lo recuerdo.` : 'Qué bien cuidar a tu gente.', { emoji: '💛', undo: () => store.restore('people', snap) });
  },
  'gt.cfg'(el) { setCfg({ [el.dataset.k]: el.dataset.k === 'days' ? Number(el.dataset.v) : !cfg()[el.dataset.k] }); el.parentElement.querySelectorAll('.chip-btn').forEach((b) => { const v = b.dataset.k === 'days' ? cfg().days === Number(b.dataset.v) : !!cfg()[b.dataset.k]; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }); },
});

const settingsHTML = () => {
  const c = cfg(), chip = (k, l, onv, v = '') => `<button type="button" class="chip-btn ${onv ? 'on' : ''}" aria-pressed="${onv}" data-act="gt.cfg" data-k="${k}" data-v="${v}">${l}</button>`;
  return globalThis.__setSec('Dónde quiero verlo', `<div class="chips">${chip('hoy', 'En Hoy', c.hoy)}${chip('cal', 'En el calendario', c.cal)}${chip('avisos', 'En Avisos', c.avisos)}${chip('bat', 'Cumpleaños y aniversarios en ahorro de batería', c.bat)}</div>`)
    + globalThis.__setSec('Cumpleaños y aniversarios: avisarme con', `<div class="chips">${[7, 14, 30].map((n) => chip('days', `${n} días`, c.days === n, n)).join('')}</div>`)
    + m_friends.settingsHTML() + m_pair.settingsHTML();
};

// Para el calendario, los Avisos y el modo ahorro
globalThis.__gente = {
  items: (d) => (on() && cfg().cal ? onDate(d).map((x, i) => agendaItem(x, i)) : []),
  board: (d) => (on() && cfg().avisos ? onDate(d).filter((x) => !greeted(x)).map((x, i) => agendaItem(x, i)) : []),
  birthdays: (d) => (on() && cfg().bat ? onDate(d).filter((x) => x.emoji) : []),
  todayCard,
};
const agendaItem = (x, i) => ({ key: `g-${x.pid}-${x.date}-${i}`, kind: 'gente', title: x.title, time: null, duration: null, important: !!x.emoji, ref: { id: x.pid, cumple: x.kind === 'cumple', gk: x.kind, gi: x.id }, emoji: x.emoji || '💛' });

return { dateBox, setDate, bindDates, readDate, View, settingsHTML, cfg, setCfg, people, nextBday, nextAnniv, yearsAt, isPartner };
})();

