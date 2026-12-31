// ===== js/semana.js =====
// Estudio, «todo junto»: se ponen huecos semana a semana y se llenan solos con lo que toca, paso a paso.
// Solo se guarda el hueco (colección `huecos`) y lo ya hecho en él; lo que queda se calcula al mirarlo.
(() => {
  const { store } = m_store;
  const { esc, today, addDays, weekday, fmtShort, cap, DAYS_LONG, toMin, fromMin, fmtDur, plural, num } = m_utils;
  const { reg, regChange, regSubmit, openSheet, closeSheet, toast, field, chips, empty } = m_ui;
  const { svg } = m_icons;

  const PASOS = [{ id: 'leer', name: 'Leer', min: 45 }, { id: 'sub', name: 'Subrayar', min: 30 }, { id: 'res', name: 'Resumir', min: 45 }, { id: 'flash', name: 'Flashcards', min: 20 }, { id: 'test', name: 'Test', min: 20 }];
  const KINDS = [['estudio', 'Tema nuevo'], ['repaso', 'Repaso'], ['test', 'Test'], ['simulacro', 'Simulacro'], ['ofimatica', 'Ofimática'], ['supuesto', 'Supuesto práctico']];
  const kindName = (k) => (KINDS.find((x) => x[0] === k) || KINDS[0])[1];
  const steps = () => (store.settings.studySteps?.length ? store.settings.studySteps : PASOS);
  const simEvery = () => store.settings.simEvery ?? 5;
  const junto = () => store.settings.studyOrg !== 'opo';
  const on = () => junto() && globalThis.__opo.modes().opo && (!globalThis.__modOn || globalThis.__modOn('estudio'));
  const isOfi = (t) => /ofim[aá]tica|\bword\b|excel|access|windows|inform[aá]tica|internet|correo/i.test(t.name);
  const order = (a, b) => String(a.date).localeCompare(b.date) || String(a.start).localeCompare(b.start);
  const all = (f) => store.all('huecos', f).sort(order);
  const stepMin = () => steps().find((s) => s.id === 'test')?.min || 20;
  const spent = (h) => (h.log || []).reduce((a, x) => a + num(x.min), 0);
  const nextStep = (t) => steps().find((s) => !(t.hechos || []).includes(s.id));

  // ---------- Qué toca en cada hueco ----------
  // Se recorren en orden, así cada uno empieza donde acaba el anterior. Lo que no se marcó pasa solo al siguiente.
  function plan(list) {
    const topics = globalThis.__opo.topics(); // primero lo que está en más oposiciones y pesa más
    const st = new Map(topics.map((t) => [t.id, { t, studied: !!t.studied, hechos: new Set(t.hechos || []), min: t.pasoMin ? { [t.pasoMin.id]: t.pasoMin.min } : {} }]));
    const started = (x) => (x.hechos.size || Object.keys(x.min).length ? 0 : 1);
    const pend = topics.filter((t) => t.simPend).map((t) => t.id), seen = new Set(), tested = new Set();
    const anyOfi = store.count('huecos', (h) => h.kind === 'ofimatica' && !h.done && h.date >= today()) > 0;
    const every = simEvery(), P = steps(), out = new Map();
    for (const h of list) {
      let left = num(h.min) - spent(h);
      const lines = [];
      if (h.done) { out.set(h.id, lines); continue; }
      if (h.kind === 'estudio' || h.kind === 'ofimatica') {
        const pool = [...st.values()].filter((x) => (h.kind === 'ofimatica' ? isOfi(x.t) : !anyOfi || !isOfi(x.t)));
        while (left >= 10) {
          if (every && pend.length >= every && h.kind === 'estudio') {
            if (left < 30) break;
            const ids = pend.splice(0, every), min = Math.min(60, left);
            lines.push({ type: 'sim', ids, min }); left -= min; continue;
          }
          const queue = pool.filter((x) => !x.studied).sort((a, b) => (b.t.id === h.pick) - (a.t.id === h.pick) || started(a) - started(b));
          const x = queue[0]; if (!x) break;
          const s = P.find((p) => !x.hechos.has(p.id));
          if (!s) { x.studied = true; continue; }
          const need = Math.max(5, num(s.min) - (x.min[s.id] || 0)), min = Math.min(need, left), full = min >= need;
          lines.push({ type: 'paso', topicId: x.t.id, step: s.id, min, full });
          left -= min;
          if (!full) { x.min[s.id] = (x.min[s.id] || 0) + min; break; }
          x.hechos.add(s.id);
          if (P.every((p) => x.hechos.has(p.id))) { x.studied = true; pend.push(x.t.id); }
        }
      } else if (h.kind === 'repaso') {
        for (const r of store.all('reviews', (r) => !r.done && r.date <= h.date && st.has(r.topicId)).sort((a, b) => a.date.localeCompare(b.date))) {
          if (left < 10) break;
          if (seen.has(r.id)) continue;
          seen.add(r.id);
          const min = Math.min(20, left); lines.push({ type: 'review', reviewId: r.id, topicId: r.topicId, n: r.n, min }); left -= min;
        }
      } else if (h.kind === 'test') {
        const done = [...st.values()].filter((x) => x.studied && !tested.has(x.t.id)).sort((a, b) => String(a.t.testAt || '').localeCompare(String(b.t.testAt || '')));
        for (const x of done) {
          if (left < 10) break;
          tested.add(x.t.id);
          const min = Math.min(stepMin(), left); lines.push({ type: 'test', topicId: x.t.id, min }); left -= min;
        }
      } else if (left >= 10) lines.push({ type: h.kind, opo: h.opo || '', min: left });
      out.set(h.id, lines);
    }
    return out;
  }
  // Los que vienen, encadenados; uno de un día que ya pasó se calcula solo
  const planAll = () => plan(all((h) => !h.done && h.date >= today()));
  const linesOf = (h, p = planAll()) => (h.done ? [] : p.get(h.id) || plan([h]).get(h.id) || []);

  const topicName = (id) => store.get('topics', id)?.name || 'Tema';
  const opoName = (id) => store.get('subjects', id)?.name || '';
  function text(l) {
    if (l.type === 'paso') { const s = steps().find((x) => x.id === l.step); return [topicName(l.topicId), `${s?.name || 'Paso'}${l.full ? '' : ' (empezar)'}`]; }
    if (l.type === 'review') return [topicName(l.topicId), `Repaso ${l.n}`];
    if (l.type === 'test') return [topicName(l.topicId), 'Test'];
    if (l.type === 'sim') return [`Simulacro de ${l.ids.length} temas`, l.ids.map(topicName).join(' · ')];
    return [`${l.type === 'simulacro' ? 'Simulacro' : 'Supuesto práctico'}${l.opo ? ` de ${opoName(l.opo)}` : ''}`, l.opo ? '' : 'De la oposición que elijas'];
  }

  // ---------- Marcar ----------
  function apply(h, l) {
    const e = { type: l.type, min: l.min, label: text(l) };
    if (l.type === 'paso') {
      const t = store.get('topics', l.topicId); if (!t) return e;
      e.topicId = t.id;
      e.prev = { hechos: t.hechos || [], pasoMin: t.pasoMin || null, studied: !!t.studied, studiedAt: t.studiedAt || null, simPend: !!t.simPend };
      if (!l.full) { store.patch('topics', t.id, { pasoMin: { id: l.step, min: (t.pasoMin?.id === l.step ? t.pasoMin.min : 0) + l.min } }); return e; }
      const hechos = [...new Set([...(t.hechos || []), l.step])];
      store.patch('topics', t.id, { hechos, pasoMin: null });
      if (!t.studied && steps().every((s) => hechos.includes(s.id))) {
        m_core.createReviews(store.patch('topics', t.id, { studied: true, studiedAt: h.date < today() ? h.date : today(), simPend: true }));
        m_core.spreadReviews();
        e.finished = true;
      }
    } else if (l.type === 'review') {
      e.reviewId = l.reviewId;
      store.patch('reviews', l.reviewId, { done: true });
      const task = store.get('tasks', `rev-${l.reviewId}`);
      if (task && task.status === 'todo') store.patch('tasks', task.id, { status: 'done', doneAt: Date.now(), doneDate: today() });
    } else if (l.type === 'test') {
      e.topicId = l.topicId; e.prev = { testAt: store.get('topics', l.topicId)?.testAt || null };
      store.patch('topics', l.topicId, { testAt: today() });
    } else if (l.type === 'sim') {
      e.ids = l.ids;
      l.ids.forEach((id) => store.patch('topics', id, { simPend: false }));
    }
    return e;
  }
  function mark(id, upTo) {
    const h = store.get('huecos', id); if (!h || h.done) return;
    const lines = linesOf(h), take = upTo == null ? lines : lines.slice(0, upTo + 1);
    if (!take.length) return;
    const entries = take.map((l) => apply(h, l));
    const log = [...(h.log || []), ...entries];
    store.patch('huecos', id, { log, done: upTo == null || num(h.min) - log.reduce((a, x) => a + x.min, 0) < 10 });
    const fin = entries.filter((x) => x.finished).length;
    toast(fin ? `${plural(fin, 'tema estudiado', 'temas estudiados')}. Repasos programados.` : 'Hecho. Vas avanzando.', { emoji: fin ? '📚' : '✅', undo: () => reopen(id) });
  }
  function reopen(id) {
    const h = store.get('huecos', id); if (!h) return;
    for (const e of [...(h.log || [])].reverse()) {
      if (e.type === 'paso' && e.prev && store.get('topics', e.topicId)) {
        if (e.finished) m_core.removeFutureReviews(e.topicId);
        store.patch('topics', e.topicId, e.prev);
      } else if (e.type === 'review' && store.get('reviews', e.reviewId)) {
        store.patch('reviews', e.reviewId, { done: false });
        const task = store.get('tasks', `rev-${e.reviewId}`);
        if (task && task.status === 'done') store.patch('tasks', task.id, { status: 'todo', doneAt: null, doneDate: null });
      } else if (e.type === 'test' && store.get('topics', e.topicId)) store.patch('topics', e.topicId, { testAt: e.prev?.testAt || null });
      else if (e.type === 'sim') (e.ids || []).forEach((x) => store.get('topics', x) && store.patch('topics', x, { simPend: true }));
    }
    store.patch('huecos', id, { log: [], done: false });
  }

  // ---------- Pintar ----------
  const timeOf = (h) => `${h.start}–${fromMin(Math.min(1439, toMin(h.start) + num(h.min)))}`;
  function card(h, p) {
    const lines = linesOf(h, p), log = h.log || [];
    const row = (label, sub, btn, cls = '') => `<div class="row sem-line ${cls}">${btn}<span class="row-main"><span class="row-title">${esc(label)}</span>${sub ? `<span class="row-meta">${esc(sub)}</span>` : ''}</span></div>`;
    const why = h.done || log.length || lines.length ? '' : `<p class="small muted">${{ repaso: 'Ningún repaso para este día.', test: 'Cuando tengas temas estudiados, saldrán aquí.' }[h.kind] || 'No queda nada pendiente para este hueco.'}</p>`;
    return `<section class="card sem-slot ${h.done ? 'is-done' : ''}">
      <div class="sem-head"><span><strong>${kindName(h.kind)}</strong><small>${timeOf(h)} · ${fmtDur(num(h.min))}</small></span>
        <button type="button" class="icon-btn sm" data-act="sem.edit" data-id="${h.id}" aria-label="Cambiar el hueco">${svg('edit')}</button></div>
      ${log.map((e) => row(e.label[0], e.label[1], '<span class="check on" aria-hidden="true"></span>', 'done')).join('')}
      ${lines.map((l, i) => { const [a, b] = text(l); return row(a, `${b ? `${b} · ` : ''}${fmtDur(l.min)}`, `<button type="button" class="check" data-act="sem.line" data-id="${h.id}" data-i="${i}" aria-label="${esc(`Hecho: ${a}`)}"></button>`); }).join('')}
      ${why}
      ${h.done ? `<div class="quick-row"><span class="small">Hecho 💛</span><button type="button" class="btn ghost sm" data-act="sem.reopen" data-id="${h.id}">Reabrir</button></div>`
        : lines.length ? `<div class="quick-row"><button type="button" class="btn soft sm" data-act="sem.all" data-id="${h.id}">Todo hecho</button>
          <button type="button" class="btn ghost sm" data-act="sem.next" data-id="${h.id}">Sigo en el próximo</button></div>` : ''}
    </section>`;
  }

  // Semana vista: de hoy al mismo día de la semana que viene. Las flechas saltan de siete en siete
  const off = () => Number(store.getLocal('semOff') || 0);
  const weekStart = () => addDays(today(), off());
  const inRange = (a, b) => all((h) => h.date >= a && h.date <= b);
  const viewDays = () => Array.from({ length: 8 }, (_, i) => addDays(weekStart(), i));
  function tab() {
    const days = viewDays(), from = days[0], to = days[7], list = inRange(from, to), prev = inRange(addDays(from, -7), from), p = planAll();
    const head = `<div class="sem-nav"><button type="button" class="icon-btn" data-act="sem.week" data-v="-7" aria-label="Semana anterior">‹</button>
        <strong>${off() === 0 ? 'Semana vista' : off() > 0 ? 'Más adelante' : 'Antes'}<small>${fmtShort(from)} – ${fmtShort(to)}</small></strong>
        <button type="button" class="icon-btn" data-act="sem.week" data-v="7" aria-label="Semana siguiente">›</button></div>
      <div class="quick-row"><button type="button" class="btn primary sm" data-act="sem.add">+ Hueco</button>${prev.length ? '<button type="button" class="btn soft sm" data-act="sem.copy">Copiar la semana anterior</button>' : ''}</div>
      ${list.length ? '' : '<p class="muted">Pon los huecos en los que vas a estudiar. Yo escribo en cada uno qué toca.</p>'}`;
    const total = list.reduce((a, h) => a + num(h.min), 0);
    return `${head}${days.map((d) => { const mine = list.filter((h) => h.date === d), name = `${cap(DAYS_LONG[weekday(d)])} ${fmtShort(d)}`;
      return `<div class="sem-day"><h3 class="section-title">${name}${d === today() ? ' · hoy' : ''}</h3><button type="button" class="btn ghost sm" data-act="sem.add" data-d="${d}" aria-label="Poner un hueco el ${name}">+</button></div>${mine.map((h) => card(h, p)).join('')}`; }).join('')}
      ${total ? `<p class="small muted">En total, ${fmtDur(total)} en estos días.</p>` : ''}`;
  }
  function todayCard() {
    if (!on()) return '';
    const list = all((h) => h.date === today());
    if (!list.length) return '';
    const p = planAll();
    return `<section class="block"><h3 class="section-title">Hoy estudias</h3>${list.map((h) => card(h, p)).join('')}</section>`;
  }
  // Para la Agenda y el calendario
  function items(d) {
    if (!on()) return [];
    const list = all((h) => h.date === d);
    if (!list.length) return [];
    const p = planAll();
    return list.map((h) => {
      const first = h.done ? h.log?.[0]?.label : linesOf(h, p).map(text)[0];
      return { key: `hu-${h.id}`, kind: 'study', hueco: true, title: !first ? kindName(h.kind) : first[0].startsWith(kindName(h.kind)) ? first[0] : `${kindName(h.kind)}: ${first[0]}`, time: h.start, duration: num(h.min), important: false, done: !!h.done, ref: h, emoji: '📚' };
    });
  }

  // ---------- Simulacros comunes ----------
  function mocksTab() {
    const list = globalThis.__opo.opos(), ids = new Set(list.map((s) => s.id));
    if (!list.length) return empty('📝', 'Añade tus oposiciones y aquí llevarás sus notas.');
    const mocks = store.all('mocks', (m) => ids.has(m.subjectId)).sort((a, b) => b.date.localeCompare(a.date));
    const avg = list.map((s) => { const n = mocks.filter((m) => m.subjectId === s.id).map((m) => num(m.score)).filter((x) => x > 0); return n.length ? `${esc(s.name)}: ${(n.reduce((a, b) => a + b, 0) / n.length).toFixed(1)}` : ''; }).filter(Boolean);
    return `<form class="slot-form" data-submit="sem.mock">
        <input type="date" name="date" value="${today()}" required aria-label="Fecha"><select name="opo" aria-label="Oposición">${list.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
        <input name="score" inputmode="decimal" placeholder="Nota sobre 10" aria-label="Nota sobre 10"><input name="notes" placeholder="Comentario" aria-label="Comentario">
        <button class="btn soft" type="submit">Apuntar</button></form>
      ${avg.length ? `<p class="small">Media · ${avg.join(' · ')}</p>` : ''}
      ${mocks.length ? `<div class="list">${mocks.map((m) => `<div class="row"><span class="time-pill">${fmtShort(m.date)}</span><span class="row-main"><span class="row-title"><span class="op-tag">${esc(opoName(m.subjectId))}</span> ${m.score ? `Nota ${esc(m.score)}` : 'Hecho'}</span>${m.notes ? `<span class="row-meta">${esc(m.notes)}</span>` : ''}</span>
        <button type="button" class="icon-btn sm" data-act="mock.del" data-id="${m.id}" aria-label="Borrar">${svg('trash')}</button></div>`).join('')}</div>` : '<p class="muted">Todavía no hay ninguno.</p>'}`;
  }

  // ---------- Poner y cambiar huecos ----------
  function editor(h = null, day = '') {
    const days = viewDays();
    if (h && !days.includes(h.date)) days.unshift(h.date);
    const last = all().slice(-1)[0];
    const v = h || { date: day || days[0], start: last?.start || '17:00', min: last?.min || 120, kind: 'estudio', opo: '' };
    const opos = globalThis.__opo.opos();
    const picks = h && !h.done && (h.kind === 'estudio' || h.kind === 'ofimatica') ? globalThis.__opo.topics().filter((t) => !t.studied && (h.kind !== 'ofimatica' || isOfi(t))) : [];
    openSheet({
      title: h ? 'Cambiar el hueco' : 'Nuevo hueco',
      body: `<div class="field"><label>${h ? 'Día' : 'Qué días'}</label>${chips('days', days.map((d) => ({ v: d, l: `${cap(DAYS_LONG[weekday(d)]).slice(0, 3)} ${Number(d.slice(8))}` })), h ? v.date : [v.date], { multi: !h })}</div>
        ${field('Empieza a las', `<input type="time" name="start" value="${v.start}" required>`)}
        <div class="field"><label>Cuánto dura</label>${chips('min', [...new Set([30, 60, 90, 120, 180, num(v.min)])].sort((a, b) => a - b).map((n) => ({ v: n, l: fmtDur(n) })), v.min)}</div>
        <div class="field"><label>Para qué</label>${chips('kind', KINDS.map(([k, l]) => ({ v: k, l })), v.kind)}</div>
        ${field('Oposición (solo simulacro y supuesto)', `<select name="opo"><option value="">Sin decidir</option>${opos.map((s) => `<option value="${s.id}" ${v.opo === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`)}
        ${picks.length ? field('Empezar por este tema', `<select name="pick"><option value="">El que toque</option>${picks.map((t) => `<option value="${t.id}" ${h.pick === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`) : ''}`,
      footer: h ? '<button type="button" class="btn ghost danger-text" data-act="sem.del">Quitar</button>' : '',
      onAction(act) {
        if (act !== 'sem.del') return false;
        const snap = store.snapshot('huecos', h.id);
        store.del('huecos', h.id); closeSheet();
        toast('Hueco quitado. Lo que tenía pasa al siguiente.', { undo: () => store.restore('huecos', snap) });
        return true;
      },
      onSubmit(o) {
        const chosen = [].concat(o.days || []);
        if (!chosen.length || !o.start) { toast('Elige el día y la hora.'); return false; }
        const data = { start: o.start, min: num(o.min) || 60, kind: o.kind || 'estudio', opo: o.opo || '', pick: o.pick || '' };
        if (h) store.patch('huecos', h.id, { ...data, date: chosen[0] });
        else chosen.forEach((date) => store.put('huecos', { ...data, date, done: false, log: [] }));
        toast(h ? 'Cambiado.' : plural(chosen.length, 'hueco puesto', 'huecos puestos') + '.', { emoji: '🗓️' });
      },
    });
  }

  // ---------- Ajustes ----------
  function settingsHTML() {
    const sec = globalThis.__setSec, s = store.settings;
    const org = sec('¿Cómo te organizas?', `<div class="chips">${[['junto', 'Todo junto'], ['opo', 'Oposición por oposición']].map(([v, l]) => { const sel = (junto() ? 'junto' : 'opo') === v; return `<button type="button" class="chip-btn ${sel ? 'on' : ''}" aria-pressed="${sel}" data-act="sem.org" data-v="${v}">${l}</button>`; }).join('')}</div>
      <p class="small muted">${junto() ? 'Una sola semana, y repasos y simulacros para todas.' : 'Cada oposición con su horario, sus repasos y sus simulacros.'}</p>`);
    if (!junto()) return org;
    return org + sec('Qué pasos das con cada tema', `<p class="small muted">En este orden. Con los minutos que tardas, lleno tus huecos.</p>
        ${steps().map((p, i) => `<div class="sem-step"><input value="${esc(p.name)}" data-change="sem.stepname" data-i="${i}" aria-label="Nombre del paso ${i + 1}"><input inputmode="numeric" value="${esc(p.min)}" data-change="sem.stepmin" data-i="${i}" aria-label="Minutos de ${esc(p.name)}"><small>min</small>
          <button type="button" class="icon-btn sm" data-act="sem.stepdel" data-i="${i}" aria-label="Quitar ${esc(p.name)}">${svg('trash')}</button></div>`).join('')}
        <div class="quick-row"><button type="button" class="btn soft sm" data-act="sem.stepadd">+ Paso</button></div>
        <label class="field">Simulacro cada<select data-change="sem.every">${[0, 3, 5, 10].map((n) => `<option value="${n}" ${simEvery() === n ? 'selected' : ''}>${n ? `${n} temas terminados` : 'No ponerlo solo'}</option>`).join('')}</select></label>`)
      + sec('Avisos', `<label class="toggle"><input type="checkbox" data-change="sem.notify" ${s.studyNotify ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Avisarme al empezar cada hueco<small>Las tarjetas de «Hoy» salen igual</small></span></label>`);
  }

  const saveSteps = (l) => store.setSettings({ studySteps: l });
  const redraw = () => globalThis.__reopenSet('estudio');
  reg({
    'sem.go'(el) { store.setLocal('semOff', Math.floor(m_utils.diffDays(today(), el.dataset.d) / 7) * 7); store.setLocal('opoTab', 'semana'); location.hash = '#/estudio'; },
    'sem.week'(el) { store.setLocal('semOff', off() + Number(el.dataset.v)); store.emit({ ui: true }); },
    'sem.add'(el) { editor(null, el.dataset.d || ''); },
    'sem.edit'(el) { const h = store.get('huecos', el.dataset.id); if (h) editor(h); },
    'sem.line'(el) { mark(el.dataset.id, Number(el.dataset.i)); },
    'sem.all'(el) { mark(el.dataset.id); },
    'sem.next'(el) { const id = el.dataset.id; store.patch('huecos', id, { done: true }); toast('Lo que falta pasa al siguiente hueco.', { emoji: '💛', undo: () => store.patch('huecos', id, { done: false }) }); },
    'sem.reopen'(el) { reopen(el.dataset.id); },
    'sem.copy'() {
      // Día a día y en orden: cada uno toma lo de siete días antes (el último, lo del primero)
      let n = 0;
      for (const date of viewDays()) {
        const have = new Set(inRange(date, date).map((h) => h.start));
        for (const h of inRange(addDays(date, -7), addDays(date, -7))) {
          if (have.has(h.start)) continue;
          store.put('huecos', { date, start: h.start, min: h.min, kind: h.kind, opo: h.opo || '', done: false, log: [] }); n++;
        }
      }
      toast(n ? `${plural(n, 'hueco copiado', 'huecos copiados')}.` : 'Ya los tenías.', { emoji: '🗓️' });
    },
    'sem.org'(el) { store.setSettings({ studyOrg: el.dataset.v }); store.setLocal('opoTab', el.dataset.v === 'junto' ? 'semana' : 'temario'); redraw(); },
    'sem.stepadd'() { saveSteps([...steps(), { id: m_utils.uid(), name: 'Nuevo paso', min: 30 }]); redraw(); },
    'sem.stepdel'(el) { if (steps().length < 2) { toast('Deja al menos un paso.'); return; } saveSteps(steps().filter((_, i) => i !== Number(el.dataset.i))); redraw(); },
  });
  const editStep = (el, key, value) => { if (value) saveSteps(steps().map((p, i) => (i === Number(el.dataset.i) ? { ...p, [key]: value } : p))); };
  regChange({
    'sem.stepname'(el) { editStep(el, 'name', el.value.trim().slice(0, 30)); },
    'sem.stepmin'(el) { editStep(el, 'min', Math.max(5, Math.min(480, Math.round(num(el.value))))); },
    'sem.every'(el) { store.setSettings({ simEvery: Number(el.value) }); },
    'sem.notify'(el) { store.setSettings({ studyNotify: el.checked }); },
  });
  regSubmit({
    'sem.mock'(o) {
      store.put('mocks', { subjectId: o.opo, date: o.date || today(), score: o.score, notes: o.notes, topicId: '' });
      toast('Simulacro apuntado. ¡Cada uno suma!', { emoji: '📝' });
    },
  });

  // Aviso al empezar, solo si se ha activado
  const schedule = () => (on() && store.settings.studyNotify ? items(today()).concat(...Array.from({ length: 8 }, (_, i) => items(addDays(today(), i + 1)))).filter((x) => !x.done).map((x) => ({ key: `hu:${x.ref.id}:${x.ref.date}:${x.time}`, day: x.ref.date, time: x.time, title: '📚 Hora de estudiar', body: x.title })) : []);

  globalThis.__semana = { junto, on, plan, planAll, linesOf, mark, reopen, tab, mocksTab, todayCard, items, settingsHTML, schedule, nextStep, steps };
})();
