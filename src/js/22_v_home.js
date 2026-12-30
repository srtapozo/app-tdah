// ===== js/views/home.js =====
const m_views_home = (() => {
const { store } = m_store;
const { esc, today, addDays, relDay, weekday, fmtDur, plural, num } = m_utils;
const { freqLabel, nextChoreDate, isOpen, completeTask, ensureGenerated, inboxTasks, choreMine, refreshChore } = m_core;
const { stepsEditor, readSteps } = m_ui;
const { openTaskEditor } = m_editors;
const { repeatField, reg, actions, openSheet, closeSheet, toast, field, chips, weekdayPicker, toggle, empty, confirmSheet, tabs } = m_ui;
const { icon, svg } = m_icons;
const hui = { tab: 'next' };
// Hogar: tareas recurrentes que reaparecen solas, carga rápida y archivo recuperable.






// Plantilla de carga rápida: [emoji, título, cada N días o días de la semana, minutos]
const PRESET = [
  ['🍽️', 'Fregar / poner el lavavajillas', 1, 15],
  ['🗑️', 'Sacar la basura', 2, 5],
  ['👕', 'Poner una lavadora', 3, 10],
  ['🧺', 'Tender y recoger ropa', 3, 15],
  ['🧹', 'Barrer / aspirar', 7, 25],
  ['🚿', 'Limpiar el baño', 7, 30],
  ['🍳', 'Limpiar la cocina a fondo', 7, 30],
  ['🛏️', 'Cambiar las sábanas', 14, 15],
  ['🪴', 'Regar las plantas', 4, 5],
  ['🧽', 'Fregar el suelo', 14, 30],
  ['🧊', 'Revisar la nevera', 7, 10],
  ['🧾', 'Ordenar papeles y correo', 14, 20],
];

const myShort = () => String(store.settings.name || '').trim().slice(0, 30);
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
function homeMembers() {
  const hs = store.settings.homeShare || {}, out = [];
  const add = (n) => { const v = String(n || '').replace(/[<>"`]/g, '').trim().slice(0, 30); if (v && !sameName(v, myShort()) && !out.some((x) => sameName(x, v))) out.push(v); };
  add(hs.name); (hs.names || []).forEach(add);
  for (const sp of window.__gx?.spaces() || []) {
    const real = window.__gx.listOf(sp.sid, 'members').filter((m) => !sameName(m.name, myShort()));
    if (real.length) real.forEach((m) => add(m.name)); else add(sp.partner);
  }
  return out;
}
const whoLabel = (w) => (w === 'equipo' ? '🤝 En equipo' : !w || sameName(w, myShort()) ? `🙋 ${homeMembers().length && myShort() ? myShort() : 'Yo'}` : `👤 ${w}`);
function whoField(cur) {
  const others = homeMembers();
  if (cur && cur !== 'equipo' && !sameName(cur, myShort()) && !others.includes(cur)) others.push(cur);
  const sel = cur === 'equipo' ? 'equipo' : !cur || sameName(cur, myShort()) ? myShort() : cur;
  return field('¿Quién la hace?', chips('who', [{ v: myShort(), l: `🙋 ${others.length && myShort() ? esc(myShort()) : 'Yo'}` }, ...others.map((n) => ({ v: n, l: `👤 ${esc(n)}` })), { v: 'equipo', l: '🤝 En equipo' }], sel)
    + '<input name="whoOther" maxlength="30" placeholder="Otra persona (nombre)" autocomplete="off">', 'En Hoy y Agenda solo salen las tuyas y las de equipo. Para que otra persona la vea en su móvil, elige también «Compartir en».');
}

function choreEditor(c = null) {
  const isNew = !c || !c.id;
  const v = c || { title: '', emoji: '🏠', mode: 'every', every: 7, days: [], nextDue: today(), duration: 15, time: '' };
  openSheet({
    title: isNew ? `Nueva tarea de ${(globalThis.__space?.() ? 'Hábitat' : 'Hogar')}` : `Editar tarea de ${(globalThis.__space?.() ? 'Hábitat' : 'Hogar')}`,
    body: `
      <div class="grid-emoji">${field('Emoji', `<input name="emoji" class="emoji-input" maxlength="4" value="${esc(v.emoji || '🏠')}">`)}
      ${field('Tarea', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: regar plantas" ${isNew ? 'autofocus' : ''}>`)}</div>
      ${repeatField(v.mode, v.every, v.days)}
      <div class="grid2">${field('Fecha de inicio / próxima vez', `<input type="date" name="nextDue" value="${esc(v.nextDue || today())}">`)}${field('Hora', `<input type="time" name="time" value="${esc(v.time || '')}">`, 'Se repite cada vez, salvo que la cambies a mano en una tarea.')}</div>
      ${field('Minutos aprox.', `<input type="number" name="duration" min="1" value="${esc(v.duration || '')}">`)}
      <div class="chore-steps">${stepsEditor(v.steps || [], v.title)}</div>
      ${whoField(v.who || '')}
      ${field('Si es en equipo', `<select name="rotaEvery">${[[0, 'La hacemos a la vez'], [7, 'Alternar cada semana'], [15, 'Cada quince días'], [30, 'Cada mes'], [182, 'Cada seis meses'], [365, 'Cada año']].map(([n, l]) => `<option value="${n}" ${(v.rota?.every || 0) === n ? 'selected' : ''}>${l}</option>`).join('')}</select><input type="number" name="rotaN" min="1" placeholder="O alternar cada N días" value="${[0, 7, 15, 30, 182, 365].includes(v.rota?.every || 0) ? '' : v.rota.every}">`, 'El primer turno es tuyo.')}
      ${m_share.shareField(v.shareId)}`,
    footer: !isNew ? '<button type="button" class="btn ghost" data-act="chore.archive">Desprogramar</button>' : '',
    onAction(act) {
      if (act === 'chore.archive') { archiveChore(c.id); closeSheet(); return true; }
      return false;
    },
    onSubmit(o) {
      if (!o.title) return false;
      const every = o.freq === 'other' ? num(o.nOther) || 7 : num(o.freq) || Number(v.every) || 7;
      const steps = readSteps(o, v.steps || []).map((x) => ({ id: x.id, text: x.text }));
      const who = String(o.whoOther || '').replace(/[<>"`]/g, '').trim().slice(0, 30) || o.who || '';
      const n = num(o.rotaN) || num(o.rotaEvery), others = homeMembers();
      if (who === 'equipo' && n && (!myShort() || !others.length)) { toast('Para alternar, pon tu nombre y el de la otra persona en Ajustes de Hogar.'); return false; }
      const rota = who === 'equipo' && n ? { every: n, start: c?.rota?.start || today(), people: [myShort(), ...others] } : null;
      const saved = store.put('chores', { ...(c || {}), rota, steps, who, shareId: o.shareId ?? c?.shareId ?? '', title: o.title, emoji: o.emoji || '🏠', mode: o.freq === 'weekdays' ? 'weekdays' : 'every', every, days: (o.days || []).map(Number), nextDue: o.nextDue || today(), time: o.time || null, duration: num(o.duration) || null, archived: false });
      if (saved?.id) refreshChore(saved.id);
      ensureGenerated();
      toast('Guardada. Volverá sola cuando toque.', { emoji: '🔁' });
    },
  });
}

function archiveChore(id) {
  store.patch('chores', id, { archived: true });
  store.all('tasks', (t) => t.choreId === id && isOpen(t)).forEach((t) => store.del('tasks', t.id));
  toast('Desprogramada. Puedes volver a ponerla desde «Todas».', { emoji: '🏠' });
}

const turn = (c) => (c.rota ? `Turno de ${globalThis.__turnOf(c, c.nextDue)}` : whoLabel(c.who));
const choreMain = (c, meta) => `<button type="button" class="row-main" data-act="chore.edit" data-id="${c.id}" aria-label="Modificar ${esc(c.title)}"><span class="row-title">${c.emoji || '🏠'} ${esc(c.title)}</span><span class="row-meta">${esc(meta.filter(Boolean).join(' · '))}</span></button>
          <button type="button" class="icon-btn" data-act="chore.menu" data-id="${c.id}" aria-label="Más opciones de ${esc(c.title)}">${svg('more')}</button>`;
// Todo lo que no se usa a diario, en un menú por tarea
function choreMenu(c) {
  if (!c) return;
  const t = store.all('tasks', (x) => x.choreId === c.id && isOpen(x))[0];
  const o = (act, ico, l, sub, id = c.id) => `<button type="button" class="row menu-opt" data-act="${act}" data-id="${id}">${svg(ico)}<span class="row-main"><span class="row-title">${l}</span>${sub ? `<span class="row-meta">${sub}</span>` : ''}</span></button>`;
  openSheet({
    title: `${c.emoji || '🏠'} ${c.title}`, size: 'compact',
    body: `<div class="list">${t ? o('task.postpone', 'agenda', 'Dejarla para otro día', '', t.id) : o('chore.doneNow', 'check', 'La he hecho ahora', 'Volverá cuando toque')}${o('chore.edit', 'edit', 'Modificar', 'Cada cuánto, quién, pasos…')}${o('chore.unplan', 'x', 'Desprogramar', 'Deja de aparecer. La recuperas en «Todas»')}</div>`,
    onAction(act, el) { if (!['task.postpone', 'chore.doneNow', 'chore.edit', 'chore.unplan'].includes(act)) return false; closeSheet(); setTimeout(() => actions[act]?.(el), 60); return true; },
  });
}

// Las que comparten conmigo, en la misma lista. Quien solo mira no tiene botones
const S = () => globalThis.__shared, theirs = () => (S()?.list('chores') || []).filter((c) => !c.archived).sort((a, b) => (a.nextDue || '9').localeCompare(b.nextDue || '9'));
function sharedChore(c, due) {
  const who = c.rota?.every ? turn(c) : c.who === 'equipo' ? '🤝 En equipo' : c.who ? `👤 ${c.who}` : '', at = S().at(c);
  return `<div class="row">${c.can && due ? `<button type="button" class="check" data-act="sh.done" ${at} aria-label="Hecha: ${esc(c.title)}"></button>` : ''}
          <span class="row-main"><span class="row-title">${c.emoji || '🏠'} ${esc(c.title)}</span><span class="row-meta">${[S().tag(c), ...[due ? '' : c.nextDue ? relDay(c.nextDue) : 'Sin fecha', who, due && c.duration ? fmtDur(c.duration) : '', freqLabel(c)].filter(Boolean).map(esc)].join(' · ')}</span></span>
          ${c.can && !due ? `<button type="button" class="btn ghost sm" data-act="sh.done" ${at}>Hecha</button>` : ''}
          ${c.steps?.length ? `<div class="chore-sub">${c.steps.map((x) => { const on = c.prog?.due === c.nextDue && c.prog.done.includes(x.id); return `<div class="chore-step">${c.can && due ? `<button type="button" class="check ${on ? 'on' : ''}" data-act="sh.chorestep" ${at} data-step="${x.id}" aria-label="Paso hecho"></button>` : '👣'}<span class="${on ? 'is-done' : ''}">${esc(x.text)}</span></div>`; }).join('')}</div>` : ''}</div>`;
}

const __default = {
  title: 'Hogar',
  render() {
    const shared = theirs(), sDue = shared.filter((c) => c.nextDue && c.nextDue <= today()), sLater = shared.filter((c) => !sDue.includes(c));
    const active = store.all('chores', (c) => !c.archived).sort((a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''));
    const archived = store.all('chores', (c) => c.archived).sort((a, b) => a.title.localeCompare(b.title));
    const openOf = (c) => store.all('tasks', (t) => t.choreId === c.id && isOpen(t))[0];
    const due = active.filter((c) => openOf(c) || (c.nextDue && c.nextDue <= today()));
    const later = active.filter((c) => !due.includes(c)), exp = globalThis.__caduca?.homeRows() || ''; // lo que caduca hoy
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('hogar')} ${globalThis.__space() ? 'Hábitat' : 'Hogar'}</h1></div>
        <div class="quick-row"><a class="icon-btn" href="#/compartido" aria-label="Compartir" title="Compartir">${svg('send')}</a><button class="btn primary sm" data-act="chore.new">+ Tarea</button></div></header>

      <div class="ag-modes gx-tabs">${tabs([{ id: 'next', label: 'Próximas' }, { id: 'all', label: 'Todas' }], hui.tab, 'chore.tab')}</div>
      ${hui.tab === 'all' ? allChores() : `
      ${!active.length && !shared.length && !exp ? empty('🏠', 'Aquí verás las tareas de casa que elijas. Empieza por una o dos.', '<button class="btn primary" data-act="chore.tab" data-v="all">Elegir tareas</button>') : `
      <section class="block"><h3 class="section-title">Toca hoy</h3>${due.length || sDue.length || exp ? `<div class="list">${exp}${due.map((c) => {
        const t = openOf(c);
        return `<div class="row">
          <button class="check" data-act="${t ? 'task.done' : 'chore.doneNow'}" data-id="${t ? t.id : c.id}" aria-label="Hecha"></button>
          ${choreMain(c, [turn(c), c.duration ? fmtDur(c.duration) : '', freqLabel(c)])}
          ${stepList(c, t)}</div>`;
      }).join('')}${sDue.map((c) => sharedChore(c, true)).join('')}</div>` : '<p class="card">Por hoy la casa está al día. A otra cosa ✨</p>'}</section>
      ${later.length || sLater.length ? `<section class="block"><h3 class="section-title">Más adelante</h3><div class="list">${later.map((c) => `<div class="row">
          ${choreMain(c, [relDay(c.nextDue), turn(c), freqLabel(c)])}
          ${stepList(c, null, true)}</div>`).join('')}${sLater.map((c) => sharedChore(c, false)).join('')}</div></section>` : ''}`}
      <div class="stack"><button type="button" class="btn ghost" data-act="chore.quick">${svg('plus')} Añadir varias de golpe</button></div>
`}`;
  },
};

// Pasos desglosados debajo de cada tarea
function stepList(c, t, plain) {
  const list = t ? t.steps || [] : (c.steps || []).map((x) => ({ ...x, done: !plain && c.prog?.due === c.nextDue && (c.prog.done || []).includes(x.id) }));
  if (!list.length) return '';
  return `<div class="chore-sub">${list.map((x) => (plain ? `<div class="chore-step">👣 <span>${esc(x.text)}</span></div>`
    : `<div class="chore-step"><button class="check ${x.done ? 'on' : ''}" data-act="${t ? 'ag.stepCheck' : 'chore.step'}" data-id="${t ? t.id : c.id}" data-step="${x.id}" aria-label="Paso hecho"></button><span class="${x.done ? 'is-done' : ''}">${esc(x.text)}</span></div>`)).join('')}</div>`;
}

const low = (t) => String(t || '').trim().toLowerCase();
function allChores() {
  const list = store.all('chores').sort((a, b) => a.title.localeCompare(b.title, 'es'));
  const have = new Set(list.flatMap((c) => [low(c.title), c.preset != null ? low(PRESET[c.preset]?.[1]) : '']));
  const chip = (on, act, data) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-act="${act}" ${data}>${on ? 'En tarjetas' : 'Poner'}</button>`;
  const mine = list.map((c) => `<div class="row"><button type="button" class="row-main" data-act="chore.edit" data-id="${c.id}"><span class="row-title">${c.emoji || '🏠'} ${esc(c.title)}</span><span class="row-meta">${freqLabel(c)} · toca para editar</span></button>${chip(!c.archived, 'chore.toggle', `data-id="${c.id}"`)}<button type="button" class="icon-btn sm" data-act="chore.purge" data-id="${c.id}" aria-label="Borrar del todo">${svg('trash')}</button></div>`).join('');
  const presets = PRESET.map((p, i) => [p, i]).filter(([p]) => !have.has(low(p[1]))).map(([p, i]) => `<div class="row"><span class="row-main"><span class="row-title">${p[0]} ${esc(p[1])}</span><span class="row-meta">${freqLabel({ every: p[2] })} · ${p[3]} min</span></span>${chip(false, 'chore.preset', `data-i="${i}"`)}</div>`).join('');
  const loose = inboxTasks();
  return `<p class="small muted">Marca las que quieres ver como tarjetas. Toca el nombre para cambiarlo o programarla.</p>
    ${mine ? `<section class="block"><h3 class="section-title">Las tuyas</h3><div class="list">${mine}</div></section>` : ''}
    ${theirs().length ? `<section class="block"><h3 class="section-title">Compartidas</h3><div class="list">${theirs().map((c) => `<div class="row"><span class="row-main"><span class="row-title">${c.emoji || '🏠'} ${esc(c.title)}</span><span class="row-meta">${S().tag(c)} · ${esc(freqLabel(c))}</span></span></div>`).join('')}</div></section>` : ''}
    ${presets ? `<section class="block"><h3 class="section-title">Habituales</h3><div class="list">${presets}</div></section>` : ''}
    <button type="button" class="btn soft wide" data-act="chore.new">+ Añadir una tarea de casa</button>
    ${loose.length ? `<section class="block"><h3 class="section-title">Tareas sueltas sin fecha</h3><div class="list">${loose.map((t) => `<div class="row"><button type="button" class="row-main" data-act="chore.loose" data-id="${t.id}"><span class="row-title">${esc(t.title)}</span></button><button type="button" class="btn ghost sm" data-act="chore.looseToday" data-id="${t.id}">→ Hoy</button></div>`).join('')}</div></section>` : ''}`;
}

reg({
  'chore.step'(el) {
    const c = store.get('chores', el.dataset.id), set = new Set(c.prog?.due === c.nextDue ? c.prog.done : []);
    if (set.has(el.dataset.step)) set.delete(el.dataset.step); else set.add(el.dataset.step);
    if ((c.steps || []).every((x) => set.has(x.id))) { store.patch('chores', c.id, { lastDone: today(), nextDue: nextChoreDate(c, today()) }); globalThis.__askWho?.(c, {}); toast('¡Hecha entre todos!', { emoji: '✨' }); return; }
    store.patch('chores', c.id, { prog: { due: c.nextDue, done: [...set] } });
  },
  'hogar.addmember'() {
    const i = document.getElementById('hg-name'), n = String(i?.value || '').replace(/[<>"`]/g, '').trim().slice(0, 30); if (!n) return;
    const hs = store.settings.homeShare || { sid: '', name: '', names: [] };
    store.setSettings({ homeShare: { ...hs, names: [...(hs.names || []).filter((x) => x && !sameName(x, n)), n] } });
    globalThis.__reopenSet('hogar');
  },
  'hogar.delmember'(el) {
    const hs = store.settings.homeShare || {}, n = el.dataset.n;
    store.setSettings({ homeShare: { ...hs, names: (hs.names || []).filter((x) => x && !sameName(x, n)), ...(sameName(hs.name, n) ? { name: '', sid: '' } : {}) } });
    globalThis.__reopenSet('hogar');
  },
  'chore.tab'(el) { hui.tab = el.dataset.v; store.emit({ ui: true }); },
  'chore.toggle'(el) {
    const c = store.get('chores', el.dataset.id);
    if (!c.archived) archiveChore(c.id);
    else { store.patch('chores', c.id, { archived: false, nextDue: today() }); refreshChore(c.id); ensureGenerated(); toast('Ya sale en tus tarjetas.', { emoji: '🏠' }); }
  },
  'chore.preset'(el) {
    const i = Number(el.dataset.i), [e, t, n, m] = PRESET[i], k = store.all('chores', (c) => !c.archived).length;
    // Cada una empieza en un día distinto para que no se junten
    store.put('chores', { title: t, emoji: e, preset: i, mode: 'every', every: n, days: [], nextDue: addDays(today(), n === 1 ? 0 : k % Math.min(n, 7)), duration: m, archived: false });
    ensureGenerated();
    toast('Añadida a tus tarjetas.', { emoji: '🏠' });
  },
  'chore.loose'(el) { const t = store.get('tasks', el.dataset.id); if (t) openTaskEditor(t); },
  'chore.looseToday'(el) { store.patch('tasks', el.dataset.id, { date: today() }); toast('Anotada para hoy.', { emoji: '📌' }); },
  'chore.new'() { choreEditor(); },
  'chore.other'() {
    const have = new Set(store.all('chores').map((c) => c.title.toLowerCase()));
    const presets = PRESET.map((p, i) => [p, i]).filter(([p]) => !have.has(p[1].toLowerCase()));
    const noDate = store.all('chores', (c) => !c.archived && !c.nextDue);
    const loose = inboxTasks();
    const none = !presets.length && !noDate.length && !loose.length;
    openSheet({
      title: 'Otras tareas',
      body: `<p class="muted small">Lo que no tiene una próxima fecha: tareas habituales que aún no programaste y tareas sueltas que apuntaste a mano. Sin prisa: elige solo lo que te apetezca.</p>
        ${presets.length ? `<p class="label">Habituales sin programar</p><div class="list">${presets.map(([p, i]) => `<div class="row"><span class="row-main"><span class="row-title">${p[0]} ${esc(p[1])}</span><span class="row-meta">${freqLabel({ every: p[2] })} · ${p[3]} min</span></span><button type="button" class="btn soft sm" data-act="oth.preset" data-i="${i}">Programar</button></div>`).join('')}</div>` : ''}
        ${noDate.length ? `<p class="label">Del hogar, sin próxima fecha</p><div class="list">${noDate.map((c) => `<div class="row"><span class="row-main"><span class="row-title">${c.emoji || '🏠'} ${esc(c.title)}</span></span><button type="button" class="btn soft sm" data-act="oth.chore" data-id="${c.id}">Programar</button></div>`).join('')}</div>` : ''}
        ${loose.length ? `<p class="label">Tareas sueltas sin fecha</p><div class="list">${loose.map((t) => `<div class="row"><button type="button" class="row-main" data-act="oth.task" data-id="${t.id}"><span class="row-title">${esc(t.title)}</span></button><button type="button" class="btn ghost sm" data-act="oth.today" data-id="${t.id}">→ Hoy</button></div>`).join('')}</div>` : ''}
        ${none ? '<p class="muted">Todo tiene su sitio por ahora. 🌿</p>' : ''}`,
      onAction(act, el) {
        if (act === 'oth.preset') { const p = PRESET[Number(el.dataset.i)]; closeSheet(); choreEditor({ title: p[1], emoji: p[0], mode: 'every', every: p[2], days: [], nextDue: today(), duration: p[3], time: '' }); return true; }
        if (act === 'oth.chore') { closeSheet(); choreEditor(store.get('chores', el.dataset.id)); return true; }
        if (act === 'oth.task') { const t = store.get('tasks', el.dataset.id); closeSheet(); if (t) openTaskEditor(t); return true; }
        if (act === 'oth.today') { store.patch('tasks', el.dataset.id, { date: today() }); closeSheet(); toast('Anotada para hoy.', { emoji: '📌' }); return true; }
        return false;
      },
    });
  },
  'chore.edit'(el) { choreEditor(store.get('chores', el.dataset.id)); },
  'chore.unplan'(el) { archiveChore(el.dataset.id); },
  'chore.menu'(el) { choreMenu(store.get('chores', el.dataset.id)); },
  'chore.doneNow'(el) {
    const c = store.get('chores', el.dataset.id);
    const snap = store.snapshot('chores', c.id);
    store.patch('chores', c.id, { lastDone: today(), nextDue: nextChoreDate(c, today()) });
    globalThis.__askWho?.(c, {});
    toast('¡Hecho! Te la recuerdo cuando vuelva a tocar.', { emoji: '✨', undo: () => store.restore('chores', snap) });
  },
  'chore.reactivate'(el) {
    store.patch('chores', el.dataset.id, { archived: false, nextDue: today() });
    ensureGenerated();
    toast('Reactivada para hoy.', { emoji: '🔁' });
  },
  async 'chore.purge'(el) {
    if (await confirmSheet('Se borrará del archivo para siempre.', { ok: 'Borrar', danger: true })) store.del('chores', el.dataset.id);
  },
  'chore.quick'() {
    const existing = new Set(store.all('chores').map((c) => c.title.toLowerCase()));
    openSheet({
      title: '⚡ Carga rápida',
      body: `<p class="muted small">Marca las que quieras. Las reparto en días distintos de la semana para que no se acumulen.</p>
        <div class="list">${PRESET.map(([e, t, n, m], i) => `<label class="row check-row">
          <input type="checkbox" name="p[]" value="${i}" ${existing.has(t.toLowerCase()) ? 'disabled' : (n <= 7 ? 'checked' : '')}>
          <span class="row-main"><span class="row-title">${e} ${esc(t)}</span><span class="row-meta">${freqLabel({ every: n })} · ${m} min${existing.has(t.toLowerCase()) ? ' · ya la tienes' : ''}</span></span></label>`).join('')}</div>`,
      submit: 'Crear y repartir',
      onSubmit(o) {
        const sel = (o.p || []).map(Number);
        if (!sel.length) return false;
        // Reparto: cada tarea empieza en un día distinto, rotando por la semana
        sel.forEach((idx, k) => {
          const [e, t, n, m] = PRESET[idx];
          const offset = n === 1 ? 0 : k % Math.min(n, 7);
          store.put('chores', { title: t, emoji: e, mode: 'every', every: n, days: [], nextDue: addDays(today(), offset), duration: m, archived: false });
        });
        ensureGenerated();
        toast(`${plural(sel.length, 'tarea creada', 'tareas creadas')} y repartidas en la semana.`, { emoji: '🏠' });
      },
    });
  },
});
globalThis.__hogarSet = () => {
  const hs = store.settings.homeShare || {}, saved = [hs.name, ...(hs.names || [])].filter(Boolean);
  const all = homeMembers();
  return globalThis.__setSec('Miembros de casa', `<div class="chips">${all.map((n) => (saved.some((x) => sameName(x, n)) ? `<button type="button" class="chip-btn" data-act="hogar.delmember" data-n="${esc(n)}" aria-label="Quitar ${esc(n)}">${esc(n)} ×</button>` : `<span class="chip-btn">${esc(n)}</span>`)).join('') || '<span class="small muted">Por ahora solo tú.</span>'}</div>
    <div class="row"><input id="hg-name" maxlength="30" placeholder="Nombre"><button type="button" class="btn soft sm" data-act="hogar.addmember">Añadir</button></div>`)
    + globalThis.__setSec('Tu nombre', `<input value="${esc(myShort())}" maxlength="30" data-change="gx.name" aria-label="Tu nombre">`);
};
return { default: __default, weekday };
})();

