// ===== js/opos.js =====
// Estudio, modo oposiciones: cada oposición es una asignatura con `opo: true`; un tema puede estar en varias (`topics.opos`).
// TRONCAL, COINCIDENTE ALTO y COINCIDENTE salen solos de en cuántas está. El peso lo pone quien oposita.
(() => {
  const { store } = m_store;
  const { esc, num, plural, today } = m_utils;
  const { reg, regChange, openSheet, toast, tabs, empty } = m_ui;

  const modes = () => {
    const m = store.settings.study;
    return { chosen: !!m, reg: m ? !!m.reg : true, opo: m ? !!m.opo : store.count('subjects', (s) => s.opo) > 0 || store.count('vigias') > 0 };
  };
  // Sin haber elegido pestaña, se abre donde ya haya cosas: nadie debe creer que ha perdido sus asignaturas
  const view = () => {
    const m = modes();
    if (!(m.reg && m.opo)) return m.opo ? 'opo' : 'reg';
    return store.getLocal('stView') || (store.count('subjects', (s) => s.opo) || !store.count('subjects', (s) => !s.opo) ? 'opo' : 'reg');
  };
  const opos = () => store.all('subjects', (s) => s.opo).sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999') || a.name.localeCompare(b.name, 'es'));
  const idsOf = (t) => (t.opos || []).filter((id) => store.get('subjects', id)?.opo);
  // En cuántas está → cómo se llama. Troncal desde el 75 %; alto, si es más de la mitad.
  function tier(count, total = opos().length) {
    if (count < 2) return { k: 'uno', l: '' };
    if (count / total >= 0.75) return { k: 'tron', l: 'TRONCAL' };
    return count / total > 0.5 ? { k: 'alto', l: 'COINCIDENTE ALTO' } : { k: 'coin', l: 'COINCIDENTE' };
  }
  const names = (t) => idsOf(t).map((id) => `${store.get('subjects', id).name}${(t.part || []).includes(id) ? ' (en parte)' : ''}`).join(', ');
  const tag = (t) => { const x = tier(idsOf(t).length); return x.l ? `<span class="op-tag ${x.k}">${x.l}</span> ` : ''; };
  const order = (a, b) => idsOf(b).length - idsOf(a).length || num(b.weight) - num(a.weight) || (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || (a.order ?? 0) - (b.order ?? 0);
  const topics = () => store.all('topics', (t) => idsOf(t).length).sort(order);

  // ---------- Cruzar temarios: proponer qué temas son el mismo ----------
  const STOP = new Set('tema ley real decreto legislativo organica orden de del la las los el en y o por para que con su sus al un una se sobre como entre comunidad madrid texto refundido aprueba aprobado general regimen concepto principios clases'.split(' '));
  const ALIAS = [[/constitucion/, 'ce'], [/estatuto basico/, '5/2015'], [/estatuto marco/, '55/2003'], [/procedimiento administrativo comun/, '39/2015'], [/regimen juridico del sector publico/, '40/2015'], [/transparencia/, '19/2013'], [/prevencion de riesgos/, '31/1995'], [/proteccion de datos/, '3/2018'], [/igualdad efectiva/, '3/2007'], [/contratos del sector publico/, '9/2017']];
  const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^\s*(tema\s*)?\d{1,3}\s*[.):\-–]\s*/, '');
  function print(name) {
    const s = plain(name), laws = new Set(s.match(/\b\d{1,4}\/(?:19|20)\d\d\b/g) || []);
    for (const [re, k] of ALIAS) if (re.test(s)) laws.add(k);
    const words = new Set(s.replace(/\b\d{1,4}\/\d{4}\b/g, ' ').split(/[^a-z0-9ñ]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(es|s)$/, '')));
    return { s: s.replace(/[^a-z0-9/]+/g, ' ').trim(), laws, words };
  }
  function likeness(a, b) {
    if (a.s === b.s) return 1;
    const both = [...a.words].filter((w) => b.words.has(w)).length, dice = a.words.size + b.words.size ? (2 * both) / (a.words.size + b.words.size) : 0;
    if (!a.laws.size || !b.laws.size) return dice;
    const same = [...a.laws].filter((l) => b.laws.has(l)).length;
    return same ? Math.max(dice, 0.5 * dice + 0.5 * (same / Math.max(a.laws.size, b.laws.size))) : dice * 0.5;
  }

  // ---------- Guardar ----------
  const newTopic = (name, sid, extra = {}) => store.put('topics', { subjectId: sid, opos: [sid], name, order: store.count('topics'), studied: false, ...extra });
  function join(t, sid, partly) {
    const list = [...new Set([...idsOf(t), sid])];
    store.patch('topics', t.id, { opos: list, part: partly ? [...new Set([...(t.part || []), sid])] : (t.part || []).filter((x) => x !== sid) });
  }
  // Junta dos temas en uno: no se pierde nada estudiado
  function merge(keep, other) {
    store.patch('topics', keep.id, {
      opos: [...new Set([...idsOf(keep), ...idsOf(other)])], part: [...new Set([...(keep.part || []), ...(other.part || [])])],
      studied: keep.studied || other.studied, studiedAt: keep.studiedAt || other.studiedAt || null,
      weight: Math.max(num(keep.weight), num(other.weight)) || '', prio: keep.prio || other.prio, level: keep.level || other.level || '',
    });
    const has = store.count('reviews', (r) => r.topicId === keep.id);
    for (const r of store.all('reviews', (r) => r.topicId === other.id)) { if (has) store.del('reviews', r.id); else store.patch('reviews', r.id, { topicId: keep.id }); }
    store.all('mocks', (m) => m.topicId === other.id).forEach((m) => store.patch('mocks', m.id, { topicId: keep.id }));
    store.del('topics', other.id);
  }
  // Quitar una oposición: los temas que también están en otras se quedan
  function drop(sid) {
    for (const t of store.all('topics', (t) => (t.opos || []).includes(sid) || t.subjectId === sid)) {
      const rest = idsOf(t).filter((x) => x !== sid);
      if (rest.length) store.patch('topics', t.id, { opos: rest, part: (t.part || []).filter((x) => x !== sid), subjectId: t.subjectId === sid ? rest[0] : t.subjectId });
      else { store.all('reviews', (r) => r.topicId === t.id).forEach((r) => store.del('reviews', r.id)); store.del('topics', t.id); }
    }
  }

  // Temario pegado (o Excel sin columna de oposiciones) en una oposición: antes de guardar, se confirman las coincidencias
  function cross(sid, rows) {
    const s = store.get('subjects', sid);
    const pool = store.all('topics', (t) => idsOf(t).length && !idsOf(t).includes(sid)).map((t) => ({ t, p: print(t.name) }));
    const mine = new Set(store.all('topics', (t) => idsOf(t).includes(sid)).map((t) => print(t.name).s));
    const used = new Set();
    const list = rows.filter((r) => !mine.has(print(r.name).s)).map((r) => {
      const p = print(r.name), found = pool.filter((x) => !used.has(x.t.id)).map((x) => ({ t: x.t, v: likeness(p, x.p) })).filter((x) => x.v >= 0.45).sort((a, b) => b.v - a.v).slice(0, 3);
      const sure = found[0]?.v >= 0.75;
      if (sure) used.add(found[0].t.id);
      return { ...r, found, sure };
    });
    const save = (choice) => {
      let same = 0;
      list.forEach((r, i) => {
        const [how, id] = String(choice[`m${i}`] || 'new').split(':'), t = id && store.get('topics', id);
        if (t) {
          join(t, sid, how === 'part');
          if (r.data.weight && !num(t.weight)) store.patch('topics', t.id, { weight: r.data.weight });
          if (r.data.studied && !t.studied) store.patch('topics', t.id, { studied: true, studiedAt: r.data.studiedAt });
          globalThis.__studyKit.reviewsFor(t.id); same++;
        } else globalThis.__studyKit.reviewsFor(newTopic(r.name, sid, r.data).id);
      });
      m_core.spreadReviews();
      toast(`${plural(list.length, 'tema añadido', 'temas añadidos')}${same ? ` · ${plural(same, 'coincidía con otra oposición', 'coincidían con otra oposición')}` : ''}.`, { emoji: '📚' });
    };
    if (!list.length) { toast('Esos temas ya estaban.'); return; }
    const doubt = list.map((r, i) => ({ r, i })).filter((x) => x.r.found.length);
    if (!doubt.length) { save({}); return; }
    openSheet({
      title: `Cruzar con ${s.name}`,
      body: `<p class="muted small">${doubt.length === 1 ? 'Revisa este: ¿ya lo tienes' : `Revisa estos ${doubt.length}: ¿ya los tienes`} en otra oposición? Lo demás (${list.length - doubt.length}) entra como tema nuevo.</p>
        ${doubt.map(({ r, i }) => `<label class="op-cross"><b>${esc(r.name)}</b><select name="m${i}">
          <option value="new">Es un tema nuevo</option>
          ${r.found.map((f, j) => `<option value="same:${f.t.id}" ${r.sure && !j ? 'selected' : ''}>Es el mismo: ${esc(f.t.name)} (${esc(names(f.t))})</option><option value="part:${f.t.id}">Coincide en parte: ${esc(f.t.name)}</option>`).join('')}</select></label>`).join('')}`,
      submit: 'Guardar temario',
      onSubmit(o) { save(o); },
    });
  }

  // Excel con columna «Oposiciones» (separadas por comas): crea las que falten y aprovecha los temas que ya hubiera
  function importRows(rows) {
    const byName = (n) => store.all('subjects', (x) => x.name.trim().toLowerCase() === n.toLowerCase())[0];
    const subject = (n) => {
      const s = byName(n);
      if (s?.opo) return s.id;
      if (!s) return store.put('subjects', { name: n, opo: true, color: '#6c8cff', slots: [], reminders: [...(store.settings.studyReminders || [])] }).id;
      store.patch('subjects', s.id, { opo: true });
      store.all('topics', (t) => t.subjectId === s.id && !(t.opos || []).length).forEach((t) => store.patch('topics', t.id, { opos: [s.id] }));
      return s.id;
    };
    const all = new Map();
    for (const t of store.all('topics')) if (!all.has(print(t.name).s)) all.set(print(t.name).s, t);
    const before = new Set([...all.values()].map((t) => t.subjectId));
    let n = 0;
    for (const r of rows) {
      const ids = r.opos.map(subject), part = r.part.map(subject);
      if (!ids.length) continue;
      const old = all.get(print(r.name).s);
      const data = { ...r.data, opos: ids, part, subjectId: ids[0] };
      if (old?.studied) { delete data.studied; delete data.studiedAt; }
      const rec = old ? store.patch('topics', old.id, data) : store.put('topics', { name: r.name, order: store.count('topics'), studied: false, ...data });
      store.all('reviews', (x) => x.topicId === rec.id).forEach((x) => store.patch('reviews', x.id, { subjectId: ids[0] }));
      globalThis.__studyKit.reviewsFor(rec.id);
      all.set(print(r.name).s, rec);
      n++;
    }
    // Una asignatura que se ha quedado sin temas (p. ej. «TRONCALES») y sin nada propio, sobra
    for (const s of store.all('subjects', (x) => !x.opo && before.has(x.id))) {
      if (!store.count('topics', (t) => t.subjectId === s.id) && !(s.slots || []).length && !s.examDate && !store.count('mocks', (m) => m.subjectId === s.id)) store.del('subjects', s.id);
    }
    const m = modes();
    // Lo que ya se hubiera elegido se respeta
    store.setSettings({ study: { reg: m.chosen ? m.reg : store.count('subjects', (s) => !s.opo) > 0, opo: true } });
    return n;
  }

  const perDay = () => `<label class="field">Repasos al día, como mucho<select data-change="opo.perday">${[1, 2, 3, 4, 5, 0].map((n) => `<option value="${n}" ${(store.settings.reviewsDay ?? 2) === n ? 'selected' : ''}>${n || 'Sin límite'}</option>`).join('')}</select></label>`;
  const modeToggles = () => ['reg', 'opo'].map((k) => `<label class="toggle"><input type="checkbox" data-change="opo.modeset" data-k="${k}" ${modes()[k] ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${k === 'reg' ? 'Estudios reglados<small>Asignaturas, temas, horario, repasos y simulacros</small>' : 'Oposiciones<small>Temarios cruzados, cuenta atrás y páginas vigiladas</small>'}</span></label>`).join('');

  const settingsHTML = () => (modes().opo ? globalThis.__semana.settingsHTML() : '') + globalThis.__setSec('Repasos', perDay()) + globalThis.__setSec('Qué estás estudiando', modeToggles());

  // ---------- Pantalla ----------
  const filterOf = () => store.getLocal('opoFilter') || '';
  // Un desplegable por grupo; cada uno recuerda si estaba abierto
  const GROUPS = [['tron', 'Troncales'], ['alto', 'Coincidentes altos'], ['coin', 'Coincidentes'], ['uno', 'De una sola oposición']];
  const openGroups = () => store.getLocal('opoOpen', ['tron']);
  globalThis.__opoFold = (el, k) => { const l = openGroups().filter((x) => x !== k); store.setLocal('opoOpen', el.open ? [...l, k] : l, { silent: true }); };
  function groups(show) {
    return GROUPS.map(([k, label]) => {
      const l = show.filter((t) => tier(idsOf(t).length).k === k);
      if (!l.length) return '';
      return `<details class="card op-group" data-g="${k}" ${openGroups().includes(k) ? 'open' : ''} ontoggle="globalThis.__opoFold(this,'${k}')"><summary><strong>${label}</strong><small>${l.filter((t) => t.studied).length} de ${l.length} estudiados</small></summary><div class="list">${l.map((t) => globalThis.__studyKit.topicRow(t, store.all('reviews', (r) => r.topicId === t.id))).join('')}</div></details>`;
    }).join('');
  }
  function temario() {
    const list = opos(), all = topics(), f = filterOf();
    const chips = [['', 'Todas', all.length], ...list.map((s) => [s.id, s.name, all.filter((t) => idsOf(t).includes(s.id)).length])].filter(([k, , n]) => !k || n);
    const show = list.some((s) => s.id === f) ? all.filter((t) => idsOf(t).includes(f)) : all;
    const kit = globalThis.__studyKit;
    if (!all.length) return empty('📚', 'Añade tus oposiciones en la pestaña «Oposiciones» y pega sus temarios, o sube un Excel con las columnas Tema, Peso y Oposiciones.', `<button type="button" class="btn primary" data-act="opo.new">+ Oposición</button> ${kit.xlsBtn('', 'opo')}`);
    const done = all.filter((t) => t.studied).length;
    return `<section class="card">${m_ui.bar((done / all.length) * 100)}<p class="small">${done} de ${all.length} temas estudiados. Cada uno cuenta para todas las oposiciones que lo tienen.</p></section>
      ${kit.focusCard(all)}
      <div class="quick-row op-filter">${chips.map(([k, l, n]) => `<button type="button" class="chip-btn ${f === k ? 'on' : ''}" aria-pressed="${f === k}" data-act="opo.filter" data-v="${k}">${esc(l)} · ${n}</button>`).join('')}</div>
      ${groups(show)}
      <div class="quick-row">${kit.xlsBtn('', 'opo')}</div>
      <p class="small muted">Excel con columnas Tema, Peso, Oposiciones (separadas por comas) y, si quieres, En parte, Prioritario y Estudiado (sí o la fecha).</p>`;
  }
  function convocatorias() {
    const list = opos(), all = topics();
    return `<div class="quick-row"><button type="button" class="btn primary sm" data-act="opo.new">+ Oposición</button></div>
      ${list.length ? `<p class="small muted">${globalThis.__semana.junto() ? 'Dentro de cada una: su temario, fecha de examen y cuenta atrás.' : 'Dentro de cada una: su temario, horario, repasos, simulacros y cuenta atrás.'}</p><div class="list cards">${list.map((s) => globalThis.__studyKit.card(s)).join('')}</div>` : '<p class="muted">Todavía no hay ninguna.</p>'}`;
  }
  function repasos() {
    const ids = new Set(topics().map((t) => t.id));
    return globalThis.__studyKit.reviewList(store.all('reviews', (r) => ids.has(r.topicId)));
  }
  function page() {
    const sem = globalThis.__semana, junto = sem.junto();
    const list = [...(junto ? [{ id: 'semana', label: 'Mi semana' }] : []), { id: 'temario', label: 'Temario' }, { id: 'repasos', label: 'Repasos' }, ...(junto ? [{ id: 'simulacros', label: 'Simulacros' }] : []), { id: 'opos', label: 'Oposiciones' }, { id: 'vigiladas', label: 'Vigiladas' }];
    const saved = store.getLocal('opoTab'), tab = list.some((x) => x.id === saved) ? saved : junto && topics().length ? 'semana' : 'temario';
    const body = tab === 'semana' ? sem.tab() : tab === 'simulacros' ? sem.mocksTab() : tab === 'opos' ? convocatorias() : tab === 'repasos' ? repasos() : tab === 'vigiladas' ? globalThis.__vigia?.card() || '' : temario();
    return `${tabs(list, tab, 'opo.tab')}<div class="tab-body">${body}</div>`;
  }

  const set = (k, v) => { store.setLocal(k, v); store.emit({ ui: true }); };
  reg({
    'opo.tab'(el) { set('opoTab', el.dataset.v); },
    'opo.view'(el) { set('stView', el.dataset.v); },
    'opo.filter'(el) { set('opoFilter', el.dataset.v); },
    'opo.mode'(el) {
      const v = el.dataset.v;
      store.setLocal('stView', v === 'reg' ? 'reg' : 'opo', { silent: true });
      store.setSettings({ study: { reg: v !== 'opo', opo: v !== 'reg' } });
    },
  });
  regChange({
    'opo.perday'(el) { store.setSettings({ reviewsDay: Number(el.value) }); m_core.spreadReviews(); },
    'opo.modeset'(el) {
      const m = modes(), next = { reg: m.reg, opo: m.opo, [el.dataset.k]: el.checked };
      if (!next.reg && !next.opo) { el.checked = true; toast('Deja al menos uno marcado.'); return; }
      store.setSettings({ study: next });
    },
  });
  globalThis.__opo = { modes, view, opos, idsOf, tier, tag, names, order, topics, cross, importRows, merge, drop, newTopic, page, likeness, print, settingsHTML, modeToggles };
})();
