// ===== js/views/health.js =====
const m_views_health = (() => {
const { store } = m_store;
const { esc, today, fmtShort, DAYS_SHORT, WEEK_ORDER, plural, num, fromMin, toMin, addDays, diffDays, weekday, weekStart } = m_utils;
const { HEALTH_KINDS, isBuy, healthKind, healthIcon, healthToday, healthOn, cycleOn, cycleInfo, phaseOf, perEnd, patchDay } = m_core;
const { repeatField, reg, regChange, openSheet, closeSheet, toast, field, chips, weekdayPicker, toggle, reminderEditor, readReminders, empty } = m_ui;
const { icon, svg } = m_icons;
// Salud: recordatorios flexibles (puntuales, diarios, días concretos o cada N días).






function schedLabel(h) {
  const times = (h.times || []).join(', ') + (h.one === true && h.times?.length > 1 ? ' (hasta apuntarla)' : '');
  if (h.sched === 'once') return `Una vez · ${h.date ? fmtShort(h.date) : ''} ${times}`;
  if (h.sched === 'daily') return `Cada día · ${times}`;
  if (h.sched === 'weekdays') return `${WEEK_ORDER.filter((d) => (h.days || []).map(Number).includes(d)).map((d) => DAYS_SHORT[d]).join(', ')} · ${times}`;
  if (h.sched === 'everyN') return `Cada ${h.n} días · ${times}`;
  return times;
}

function timesInputs(times) {
  return `<div class="times-list">${times.map((t) => `<div class="time-row"><input type="time" name="times[]" value="${t}" required aria-label="Hora"><button type="button" class="icon-btn sm" data-act="ht.del" aria-label="Quitar">${svg('x')}</button></div>`).join('')}
    <button type="button" class="btn ghost sm" data-act="ht.add">+ Otra hora</button></div>`;
}

function healthEditor(h = null, preset = {}) {
  const v = h || { title: '', kind: 'medicacion', sched: 'daily', times: ['09:00'], days: [1, 2, 3, 4, 5], n: 2, date: today(), start: today(), reminders: [0], active: true, notes: '', ...preset };
  openSheet({
    title: h ? 'Editar recordatorio' : 'Nuevo recordatorio de salud',
    body: `
      ${!h && !preset.kind ? `<p class="label">Atajos</p><div class="quick-row">${[['agua', '💧 Agua cada 2 h'], ['med', '💊 Medicación diaria'], ['compra', '🛍️ Comprar medicación'], ['cita', '🩺 Cita médica'], ['ejer', '🏃 Ejercicio']].map(([k, l]) => `<button type="button" class="btn soft sm" data-act="hl.preset" data-p="${k}">${l}</button>`).join('')}</div>` : ''}
      ${field('Tipo', chips('kind', Object.entries(HEALTH_KINDS).map(([k, x]) => ({ v: k, l: `${x.e} ${x.l}` })), healthKind(v)))}
      ${field('¿Qué?', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: medicación de la mañana" ${h ? '' : 'autofocus'}>`)}
      ${repeatField(v.sched === 'daily' ? 'every' : v.sched === 'everyN' ? 'every' : v.sched, v.sched === 'daily' ? 1 : v.n || 2, v.days, [{ v: 'once', l: 'Una vez' }])}
      ${field('Fecha (una vez) / inicio', `<input type="date" name="date" value="${esc(v.sched === 'once' ? v.date : v.start || today())}">`)}
      ${field('Horas', timesInputs(v.times?.length ? v.times : ['09:00']))}
      <div data-one hidden>${field('Esas horas son', chips('one', [{ v: '1', l: 'La misma toma' }, { v: '0', l: 'Tomas distintas' }], v.one === true ? '1' : v.one === false ? '0' : ''))}<p class="muted small">«La misma toma»: te lo recuerdo a cada hora hasta que la apuntes, y ese día no más.</p></div>
      ${reminderEditor(v.reminders || [0], { label: 'Avisos', hint: '«En el momento» avisa a cada hora indicada. Añade otros para citas (ej.: 1 día antes).' })}
      ${toggle('noAlert', 'Sin avisos', !!v.noAlert)}
      <div data-med>${field('¿Qué tomas? (una por línea)', `<textarea name="meds" rows="3" placeholder="Nombre y dosis">${esc((v.meds || []).join('\n'))}</textarea>`)}
      <div class="grid2">${field('🛍️ Recoger medicación el', `<input type="date" name="refill" value="${esc(v.refill || '')}">`)}${field('Cada (días)', `<input type="number" name="refillEvery" min="1" value="${esc(v.refillEvery || 30)}">`)}${field('Avisar desde (días antes)', `<input type="number" name="rBefore" min="0" value="${esc(v.rBefore ?? 10)}">`)}${field('Hasta (días después)', `<input type="number" name="rAfter" min="0" value="${esc(v.rAfter ?? 10)}">`)}</div>
      ${v.refill ? toggle('picked', 'Ya la he recogido (pasa a la siguiente)', false) : ''}</div>
      ${toggle('active', 'Activo', v.active !== false)}
      ${field('Notas', `<textarea name="notes" rows="2" placeholder="Dosis, lugar, preparación…">${esc(v.notes || '')}</textarea>`)}`,
    footer: h ? '<button type="button" class="btn ghost danger-text" data-act="hl.del">Borrar</button>' : '',
    onOpen(form) {
      // Al escribir «comprar», «recoger» o «farmacia», pasa solo a Comprar medicación (si no has elegido tú otro tipo)
      let mine = !!h || !!(v.refill || v.meds?.length); const kind = () => form.querySelector('input[name=kind]:checked')?.value, set = (k) => { const r = form.querySelector(`input[name=kind][value=${k}]`); if (r) r.checked = true; };
      const draw = () => { form.querySelector('[data-med]').hidden = !(kind() === 'medicacion' || v.refill || v.meds?.length); form.querySelector('[data-one]').hidden = !(kind() === 'medicacion' && form.querySelectorAll('.time-row').length > 1); };
      form.addEventListener('click', () => setTimeout(draw, 0));
      form.querySelectorAll('input[name=kind]').forEach((r) => r.addEventListener('change', () => { mine = true; draw(); }));
      form.elements.title.addEventListener('input', () => { if (mine) return; const buy = isBuy(form.elements.title.value); if (buy && kind() === 'medicacion') { set('compra'); draw(); } else if (!buy && kind() === 'compra' && !preset.kind) { set('medicacion'); draw(); } });
      draw();
    },
    onAction(act, el) {
      if (act === 'hl.del') { const snap = store.snapshot('health', h.id); store.del('health', h.id); closeSheet(); toast('Borrado.', { undo: () => store.restore('health', snap) }); return true; }
      return false;
    },
    onSubmit(o) {
      if (!o.title) return false;
      const times = [...new Set((o.times || []).filter(Boolean))].sort();
      const n = o.freq === 'other' ? num(o.nOther) || 2 : num(o.freq) || 1;
      const sched = o.freq === 'once' || o.freq === 'weekdays' ? o.freq : n === 1 ? 'daily' : 'everyN';
      store.put('health', {
        ...(h || {}), title: o.title, one: o.kind === 'medicacion' && times.length > 1 && o.one ? o.one === '1' : undefined, kind: o.kind || 'cuidado', sched, times: times.length ? times : ['09:00'],
        days: (o.days || []).map(Number), n, date: o.date || today(), start: sched === 'once' ? null : (o.date || today()),
        reminders: readReminders(o), active: !!o.active, notes: o.notes, refill: o.refill && o.picked ? addDays(o.refill, Number(o.refillEvery) || 30) : o.refill || '', refillEvery: Number(o.refillEvery) || 30, rBefore: Number(o.rBefore) || 0, rAfter: Number(o.rAfter) || 0, noAlert: !!o.noAlert, meds: String(o.meds || '').split('\n').map((x) => x.trim()).filter(Boolean),
      });
      toast('Guardado. Te aviso cuando toque.', { emoji: '💚' });
    },
  });
}

// ======================= ÁNIMO, PERFIL, CICLO Y ESTADÍSTICAS =======================
const FACES = [[1, '😢', 'Muy mal'], [2, '🙁', 'Mal'], [3, '😐', 'Regular'], [4, '🙂', 'Bien'], [5, '😄', 'Muy bien']];
const moodOf = (x) => x.end?.mood ?? (x.mood ? [0, 2, 3, 4][x.mood] : null); // los ánimos antiguos (3 caras) se pasan a 5
const EMOS = ['Cansancio', 'Estrés', 'Ansiedad', 'Tristeza', 'Enfado', 'Soledad', 'Aburrimiento', 'Otra'];
const SYMP_B = [['migrana', 'Migraña'], ['cabeza', 'Dolor de cabeza'], ['nauseas', 'Náuseas'], ['mareo', 'Mareo'], ['musc', 'Dolor muscular'], ['cansancio', 'Cansancio'], ['sueno', 'Mal sueño'], ['irrit', 'Irritabilidad'], ['tristeza', 'Tristeza'], ['ansiedad', 'Ansiedad']];
const SYMP_C = [['dolor', 'Dolor / cólicos'], ['hinch', 'Hinchazón'], ['antojos', 'Antojos'], ['pecho', 'Pecho sensible'], ['acne', 'Acné']];
const SYMP_ALL = [...SYMP_B, ...SYMP_C];
const symLab = (k) => (SYMP_ALL.find((z) => z[0] === k) || [k, k])[1];
const PICO = ['🌙', '⭐', '🍀', '🔹', '🌸', '🔸'];
const hui = {};
document.addEventListener('toggle', (e) => { const k = e.target?.dataset?.tg; if (k) hui[k] = e.target.open; }, true);
const avg = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : null);
const f1 = (n) => (n == null ? '—' : n.toFixed(1).replace('.', ','));
const faceOf = (n) => (FACES.find((f) => f[0] === Math.round(n)) || [0, f1(n)])[1];

function aboutCard() {
  const s = store.settings;
  const b = (act, v, l, on) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  return `<section class="card"><h3 class="section-title">Sobre ti</h3>
    <p class="label">Eres</p><div class="chips">${b('about.sex', 'm', 'Mujer', s.sex === 'm')}${b('about.sex', 'h', 'Hombre', s.sex === 'h')}${b('about.sex', 'nb', 'NB', s.sex === 'nb')}${b('about.sex', '', 'Prefiero no decirlo', !s.sex)}</div>
    ${field('Fecha de nacimiento', `<input type="date" max="${today()}" value="${esc(s.birth || '')}" data-change="about.birth">`, s.birth ? `Tienes ${Math.floor((Date.now() - new Date(s.birth)) / 31557600000)} años.` : 'Opcional')}
    ${(s.sex === 'm' || s.sex === 'nb') ? `<p class="label">Menstruación</p><div class="chips">${b('about.mens', 'si', 'Con menstruación', s.mens === 'si')}${b('about.mens', 'no', 'Sin menstruación', s.mens === 'no')}</div>` : ''}
    <p class="muted small">Estos datos son tuyos y se quedan en este dispositivo. Si eres mujer con menstruación, en Salud aparecerá el ciclo.</p></section>`;
}

function periodEditor(p = null) {
  const isNew = !p || !p.id, v = p || { date: today(), len: 5, end: '' };
  openSheet({
    title: isNew ? 'Inicio de regla' : 'Regla',
    body: `${field('Primer día', `<input type="date" name="date" required value="${esc(v.date)}">`)}
      ${field('Días de sangrado previstos', `<input type="number" name="len" min="1" max="15" value="${esc(v.len || 5)}">`)}
      ${field('Último día (si ya terminó)', `<input type="date" name="end" value="${esc(v.end || '')}">`, 'A veces dura más: puedes dejarlo vacío y te preguntaré cuando toque.')}`,
    footer: isNew ? '' : '<button type="button" class="btn ghost danger-text" data-act="x.del">Borrar</button>',
    onAction(act) { if (act === 'x.del') { store.del('periods', p.id); closeSheet(); return true; } return false; },
    onSubmit(o) { if (!o.date) return false; store.put('periods', { ...(p || {}), date: o.date, len: num(o.len) || 5, end: o.end || '' }); },
  });
}
function symptomEditor(x = null) {
  const isNew = !x || !x.id, v = x || { date: today(), list: [], note: '' };
  openSheet({
    title: isNew ? 'Síntomas' : 'Síntomas del día',
    body: `${field('Día', `<input type="date" name="date" required value="${esc(v.date)}">`)}
      ${field('¿Qué has notado?', chips('list', (x?.id ? (cycleOn() ? SYMP_ALL : SYMP_B) : x?.scope === 'cycle' ? SYMP_C : SYMP_B).map(([k, l]) => ({ v: k, l })), v.list || [], { multi: true }))}
      ${field('Nota (opcional)', `<input name="note" value="${esc(v.note || '')}">`)}`,
    footer: isNew ? '' : '<button type="button" class="btn ghost danger-text" data-act="x.del">Borrar</button>',
    onAction(act) { if (act === 'x.del') { store.del('symptoms', x.id); closeSheet(); return true; } return false; },
    onSubmit(o) { const { scope, ...prev } = x || {}; store.put('symptoms', { ...prev, date: o.date || today(), list: o.list || [], note: o.note || '' }); toast('Apuntado. Gracias por cuidarte.', { emoji: '💚' }); },
  });
}
function intimEditor(x = null) {
  const past = store.all('intim').sort((a, b) => a.date.localeCompare(b.date)), used = new Map();
  for (const r of past) { const u = used.get(r.ico) || { n: 0, from: r.date, to: r.date }; u.n++; u.to = r.date; used.set(r.ico, u); }
  const mine = store.settings.intimIco || [...used].sort((a, b) => b[1].n - a[1].n)[0]?.[0] || '';
  const isNew = !x || !x.id, v = x?.ico ? x : { ...(x || { date: today() }), ico: mine || PICO[0] };
  const history = used.size > 1 ? `<div class="field"><label>Has usado estos símbolos</label>${[...used].map(([ico, u]) => `<p class="small muted" data-noemo>${esc(ico)} ${plural(u.n, 'vez', 'veces')} · ${u.n > 1 ? `del ${fmtShort(u.from)} al ${fmtShort(u.to)}` : fmtShort(u.from)}${ico === mine ? ' · <b>el tuyo ahora</b>' : ''}</p>`).join('')}</div>` : '';
  openSheet({
    title: 'Relación sexual (registro privado)',
    body: `${field('Día', `<input type="date" name="date" required value="${esc(v.date)}">`)}
      ${field('Elige un icono', chips('ico', PICO.map((e) => ({ v: e, l: e })), v.ico), `En el calendario solo se verá el icono, sin texto, para que solo tú sepas qué significa. ${mine ? 'Sale marcado el tuyo; si eliges otro, ese pasa a ser el predeterminado.' : 'El que elijas saldrá marcado las próximas veces.'}`)}${history}`,
    footer: isNew ? '' : '<button type="button" class="btn ghost danger-text" data-act="x.del">Borrar</button>',
    onAction(act) { if (act === 'x.del') { store.del('intim', x.id); closeSheet(); return true; } return false; },
    onSubmit(o) { const ico = o.ico || mine || PICO[0]; store.put('intim', { ...(x || {}), date: o.date || today(), ico }); if (isNew || !store.settings.intimIco) store.setSettings({ intimIco: isNew ? ico : mine || ico }); },
  });
}

const healthName = () => (globalThis.__space() ? 'Enfermería' : 'Salud');
const HN = (space, plain) => (globalThis.__space() ? space : plain);
const fold = (key, title, sub, body) => `<details class="card hl-card" data-tg="${key}" ${hui[key] ? 'open' : ''}><summary><strong>${title}</strong><small class="muted">${sub}</small></summary>${body}</details>`;
const symChips = (list, keys) => (list.length ? `<div class="chips">${list.slice(0, 6).map((x) => `<button type="button" class="chip-btn" data-act="sy.edit" data-id="${x.id}">${fmtShort(x.date)} · ${esc((x.list || []).filter((k) => keys.some(([id]) => id === k)).map(symLab).slice(0, 2).join(', ') || 'nota')}</button>`).join('')}</div>` : '');
const hasSym = (x, keys) => (x.list || []).some((k) => keys.some(([id]) => id === k));

function symptomsSection() {
  const keys = cycleOn() ? SYMP_B : SYMP_ALL;
  const S = store.all('symptoms', (x) => !cycleOn() || hasSym(x, SYMP_B) || !(x.list || []).length).sort((a, b) => b.date.localeCompare(a.date));
  return fold('sy', `🩺 ${HN('Constantes vitales', 'Síntomas')}`, S.length ? `Último: ${fmtShort(S[0].date)}` : 'Migrañas, dolores, náuseas…',
    `<p class="muted small">Si los apuntas, puedo buscar qué suele coincidir. Sin prisa.</p><div class="quick-row"><button type="button" class="btn soft sm" data-act="sy.new">+ Anotar</button></div>${symChips(S, keys)}`);
}

function cycleSection() {
  if (!cycleOn()) return '';
  const t = today(), ci = cycleInfo(t), ph = phaseOf(ci.n, ci.avg), nx = ci.prev ? addDays(ci.prev.date, ci.avg) : '';
  const lp = ci.ps[ci.ps.length - 1];
  let ask = '';
  if (lp && !lp.end) {
    const pe = addDays(lp.date, (Number(lp.len) || 5) - 1);
    if (t >= pe && t <= addDays(lp.date, 20)) ask = `<div class="hint-card"><p>¿Ha terminado tu regla? Según tus ${lp.len || 5} días, tocaba acabar ${t === pe ? 'hoy' : fmtShort(pe)}. A veces dura más, y está bien.</p><div class="quick-row"><button class="btn soft sm" data-act="cy.end" data-id="${lp.id}">Sí, terminó hoy</button><button class="btn ghost sm" data-act="cy.more" data-id="${lp.id}">Sigue un día más</button></div></div>`;
  }
  const ph2 = {}; const S = store.all('symptoms', (x) => (x.list || []).length);
  S.forEach((x) => { const c = cycleInfo(x.date), p = phaseOf(c.n, ci.avg); if (p) (ph2[p] ||= []).push(x); });
  const lines = Object.entries(ph2).filter(([, xs]) => xs.length >= 2).map(([p, xs]) => { const c = {}; xs.forEach((x) => x.list.forEach((k) => { c[k] = (c[k] || 0) + 1; })); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return `<p class="small muted">Fase ${p.toLowerCase()}: lo más habitual es ${symLab(top[0]).toLowerCase()} (${top[1]})</p>`; }).join('');
  const own = store.all('symptoms', (x) => hasSym(x, SYMP_C)).sort((a, b) => b.date.localeCompare(a.date));
  return fold('cy', `🩸 ${'Ciclo menstrual'}`, ph ? `Día ${ci.n} · ${ph.toLowerCase()}` : 'Tu regla y sus síntomas', `<p>${ci.prev ? `Próxima regla estimada: <strong>${fmtShort(nx >= t ? nx : addDays(nx, ci.avg))}</strong> · ciclo medio ${ci.avg} días${ci.real ? '' : ' (por defecto, hasta tener 2 reglas)'}` : 'Apunta el primer día de tu regla para ver tu ciclo. Las fases son estimaciones, no un diagnóstico.'}</p>
    ${ask}
    <div class="quick-row"><button class="btn primary sm" data-act="cy.new">🩸 Empezó</button><button class="btn soft sm" data-act="sy.cycle">🩺 Síntomas del ciclo</button><button class="btn soft sm" data-act="in.new">🔒 Relación sexual</button></div>
    ${ci.ps.length ? `<div class="chips">${ci.ps.slice(-6).reverse().map((p) => `<button class="chip-btn" data-act="cy.edit" data-id="${p.id}">${fmtShort(p.date)}</button>`).join('')}</div>` : ''}
    ${own.length ? `<p class="label">Síntomas del ciclo</p>${symChips(own, SYMP_C)}` : ''}
    ${lines}<p class="muted small">Tus registros privados se ven en la agenda solo como un icono.</p>`);
}

function statsSection() {
  const D = store.all('days'), M = D.filter(moodOf), dm = {}; D.forEach((x) => { dm[x.id] = x; });
  const bar = (l, v, max, t) => `<div style="display:flex;align-items:center;gap:8px;margin:5px 0"><span style="width:46px;flex:none">${l}</span><div style="flex:1;height:8px;border-radius:6px;background:var(--surface-2)"><div style="width:${v == null ? 0 : Math.min(100, 100 * v / max)}%;height:100%;border-radius:6px;background:var(--primary)"></div></div><b style="width:34px;text-align:right">${t}</b></div>`;
  const card = (t, ...k) => `<div class="card" style="margin:10px 0"><p class="label">${t}</p>${k.join('')}</div>`;
  let out = '';
  if (!M.length) out = '<p class="muted">Cuando cierres el día en Hoy unos días, aquí aparecerán patrones suaves. Sin prisa y sin juicios. También puedes añadir a mano los días que se te pasaron.</p>';
  else {
    out += card('Ánimo por día de la semana', ...WEEK_ORDER.map((w) => { const a = avg(M.filter((x) => weekday(x.id) === w).map(moodOf)); return bar(DAYS_SHORT[w], a, 5, a == null ? '—' : faceOf(a)); }));
    const EN = { alta: 3, media: 2, baja: 1 }, E = D.filter((x) => EN[x.energy]);
    if (E.length) out += card('Energía por día (1 baja · 3 alta)', ...WEEK_ORDER.map((w) => { const a = avg(E.filter((x) => weekday(x.id) === w).map((x) => EN[x.energy])); return bar(DAYS_SHORT[w], a, 3, f1(a)); }));
    const wk = []; for (let i = 7; i >= 0; i--) { const st = weekStart(addDays(today(), -7 * i)); wk.push([fmtShort(st), avg(M.filter((x) => x.id >= st && x.id < addDays(st, 7)).map(moodOf))]); }
    out += card('Evolución semanal (el clima del mes, no un día aislado)', ...wk.map(([l, a]) => bar(l, a, 5, a == null ? '—' : faceOf(a))));
    const rows = [];
    [['¿Has descansado bien?', (x) => { const r = x.rest || x.end?.rest; return r === 'si' ? true : r === 'no' ? false : null; }], ['¿Sientes mucho cansancio ahora?', (x) => (x.tired == null ? null : x.tired)]].forEach(([q, f]) => { const y = [], n = []; M.forEach((x) => { const a = f(x); if (a === true) y.push(moodOf(x)); else if (a === false) n.push(moodOf(x)); }); if (y.length >= 2 && n.length >= 2) rows.push(`<p class="small">${esc(q)}<br><span class="muted">sí ${faceOf(avg(y))} (${y.length} días) · no ${faceOf(avg(n))} (${n.length} días)</span></p>`); });
    const byKind = {}; store.all('hlog').forEach((l) => { const [hid, d] = String(l.id).split('|'), h = store.get('health', hid); if (h && d && h.kind !== 'ejercicio' && healthKind(h) !== 'compra') (byKind[h.kind] ||= new Set()).add(d); });
    Object.entries(byKind).forEach(([k, set]) => { const y = [], n = []; M.forEach((x) => (set.has(x.id) ? y : n).push(moodOf(x))); if (y.length >= 2 && n.length >= 2) rows.push(`<p class="small">${HEALTH_KINDS[k]?.e || ''} ${HEALTH_KINDS[k]?.l || k}<br><span class="muted">hecho ${faceOf(avg(y))} (${y.length} días) · no ${faceOf(avg(n))} (${n.length} días)</span></p>`); });
    const grp = [['más ordenadas', (l) => l >= 4], ['intermedias', (l) => l === 3], ['menos ordenadas', (l) => l <= 2]].map(([t, f]) => [t, M.filter((x) => x.end?.foodLvl != null && f(x.end.foodLvl)).map(moodOf)]).filter(([, a]) => a.length >= 2);
    if (grp.length >= 2) rows.push(...grp.map(([t, a]) => `<p class="small">🍽️ Comidas ${t}<br><span class="muted">${faceOf(avg(a))} (${a.length} días)</span></p>`));
    if (rows.length) out += card('Ánimo según hábitos y respuestas', ...rows, '<p class="muted small">Son coincidencias, no causas.</p>');
    if (cycleOn()) { const ci = cycleInfo(today()), by = {}; M.forEach((x) => { const p = phaseOf(cycleInfo(x.id).n, ci.avg); if (p) (by[p] ||= []).push(moodOf(x)); }); const pk = ['Regla', 'Folicular', 'Ovulación', 'Lútea'].filter((p) => (by[p] || []).length >= 2); if (pk.length) out += card('Ánimo por fase del ciclo', ...pk.map((p) => bar(p.slice(0, 5), avg(by[p]), 5, faceOf(avg(by[p]))))); }
  }
  const fr = []; const t = today();
  Object.entries((() => { const o = {}; store.all('hlog').forEach((l) => { const [hid, d] = String(l.id).split('|'), h = store.get('health', hid); if (h && d && h.kind !== 'ejercicio' && healthKind(h) !== 'compra' && d > addDays(t, -30) && d <= t) (o[h.kind] ||= new Set()).add(d); }); return o; })()).forEach(([k, set]) => fr.push(`<div class="row mini"><span class="row-main">${HEALTH_KINDS[k]?.e || ''} ${HEALTH_KINDS[k]?.l || k}</span><b>${set.size} de 30 días</b></div>`));
  if (fr.length) out += card('Constancia en los últimos 30 días', ...fr, '<p class="muted small">Cada día que aparece suma; los que faltan no restan.</p>');
  const S = store.all('symptoms', (x) => (x.list || []).length), days = [...new Set([...D.map((x) => x.id), ...S.map((x) => x.date)])], ci0 = cycleInfo(today());
  const F = [['ánimo bajo el día anterior', (d) => { const p = dm[addDays(d, -1)]; return p && moodOf(p) ? moodOf(p) <= 2 : null; }], ['energía baja ese día', (d) => { const x = dm[d]; return x && x.energy ? x.energy === 'baja' : null; }]];
  F.push(['mal descanso esa noche', (d) => { const r = dm[d]?.rest || dm[d]?.end?.rest; return r ? r === 'no' : null; }]);
  F.push(['mucho cansancio ese día', (d) => (dm[d]?.tired == null ? null : dm[d].tired)]);
  F.push(['comidas poco ordenadas ese día', (d) => { const l = dm[d]?.end?.foodLvl; return l == null ? null : l <= 2; }]);
  if (cycleOn() && ci0.prev) ['Regla', 'Folicular', 'Ovulación', 'Lútea'].forEach((p) => F.push([`fase ${p.toLowerCase()}`, (d) => phaseOf(cycleInfo(d).n, ci0.avg) === p]));
  const trig = [];
  SYMP_ALL.forEach(([k, l]) => { const sd = new Set(S.filter((x) => x.list.includes(k)).map((x) => x.date)); if (sd.size < 3) return; const res = []; F.forEach(([fl, f]) => { const a = [...sd].map(f).filter((v) => v != null), b = days.filter((d) => !sd.has(d)).map(f).filter((v) => v != null); if (a.length < 3 || b.length < 5) return; const pa = a.filter(Boolean).length / a.length, pb = b.filter(Boolean).length / b.length; if (pa >= pb + 0.25) res.push([pa - pb, `${l}: ${fl} en ${a.filter(Boolean).length} de ${a.length} veces (otros días, ${Math.round(pb * 100)}%)`]); }); res.sort((x, y) => y[0] - x[0]).slice(0, 3).forEach((r) => trig.push(`<p class="small">${r[1]}</p>`)); });
  if (trig.length) out += card('Posibles desencadenantes de síntomas', ...trig, '<p class="muted small">Son coincidencias, no causas. Si algo te preocupa, coméntalo con tu médico.</p>');
  return `<details class="card hl-card" data-tg="st" ${hui.st ? 'open' : ''}><summary><strong>📊 ${HN('Estadísticas a bordo', 'Cómo voy')}</strong><small class="muted">Estadísticas, cuando te apetezca</small></summary><div class="quick-row"><button type="button" class="btn soft sm" data-act="day.manual">＋ Añadir un día que se me pasó</button></div>${out}</details>`;
}

reg({
  'mood.set'(el) { const cur = (store.get('days', today()) || {}).mood, v = Number(el.dataset.v); patchDay(today(), { mood: cur === v ? null : v, moodH: new Date().getHours() }); },
  'emo.set'(el) { const cur = (store.get('days', today()) || {}).emo; patchDay(today(), { emo: cur === el.dataset.v ? null : el.dataset.v }); },
  'about.sex'(el) { const v = el.dataset.v; store.setSettings({ sex: v, mens: (v === 'm' || v === 'nb') ? store.settings.mens || '' : '' }); },
  'about.mens'(el) { store.setSettings({ mens: el.dataset.v }); },
  'cy.new'(el) { periodEditor({ date: el?.dataset?.d || today() }); },
  'cy.edit'(el) { periodEditor(store.get('periods', el.dataset.id)); },
  'cy.end'(el) { store.patch('periods', el.dataset.id, { end: today() }); toast('Apuntado. Gracias por contármelo.', { emoji: '🩸' }); },
  'cy.more'(el) { const p = store.get('periods', el.dataset.id); if (p) store.patch('periods', p.id, { len: diffDays(p.date, today()) + 2 }); },
  'sy.new'() { symptomEditor({ date: today() }); },
  'sy.cycle'(el) { symptomEditor({ date: el?.dataset?.d || today(), scope: 'cycle' }); },
  'sy.edit'(el) { symptomEditor(store.get('symptoms', el.dataset.id)); },
  'in.new'(el) { intimEditor({ date: el?.dataset?.d || today() }); },
  'in.edit'(el) { const x = store.get('intim', el.dataset.id); if (x) intimEditor(x); },
});
regChange({ 'about.birth'(el) { if (el.value && (el.value < '1900-01-01' || el.value > today())) { toast('Revisa el año, no parece correcto.'); el.value = store.settings.birth || ''; return; } store.setSettings({ birth: el.value || '', age: el.value ? Math.floor((Date.now() - new Date(el.value)) / 31557600000) : '' }); } });

const __default = {
  get title() { return healthName(); },
  render() {
    const todayList = healthToday();
    const all = store.all('health').sort((a, b) => a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
    const care = all.filter((h) => h.kind !== 'ejercicio'), move = all.filter((h) => h.kind === 'ejercicio');
    const upcoming = care.filter((h) => h.sched === 'once' && h.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
    const rows = (list) => `<div class="list">${list.map((h) => `<div class="row ${h.active === false ? 'is-done' : ''}">
          <button type="button" class="row-main" data-act="hl.edit" data-id="${h.id}"><span class="row-title">${healthIcon(h)} ${esc(h.title)}</span>
          <span class="row-meta">${schedLabel(h)}${h.reminders?.length ? ` · 🔔 ${h.reminders.length}` : ''}${h.active === false ? ' · en pausa' : ''}</span>${globalThis.__habitTxt?.(h) || ''}</button></div>`).join('')}</div>`;
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('salud')} ${healthName()}</h1></div>
        <button class="btn primary sm" data-act="hl.new">+ Añadir</button></header>
      <section class="card hl-today"><h3 class="section-title">${HN('Ronda de hoy', 'Hoy')}</h3>
        ${todayList.length ? `<div class="chips">${todayList.map((x) => `<button class="chip-btn health ${x.done ? 'on' : ''}" data-act="health.log" data-hid="${x.h.id}" data-time="${x.time}" aria-pressed="${x.done}">${x.done ? '✓' : healthIcon(x.h)} ${x.time} · ${esc(x.h.title)}${x.left?.length ? ` (falta: ${esc(x.left.join(', '))})` : ''}</button>`).join('')}</div>
          <p class="small muted">${todayList.filter((x) => x.done).length} de ${todayList.length} hechos hoy. Cada uno cuenta.</p>` : '<p class="muted">Nada programado para hoy.</p>'}
      </section>
      ${fold('hm', `💊 ${HN('Botiquín y citas', 'Medicación y citas')}`, upcoming.length ? `Próxima cita: ${fmtShort(upcoming[0].date)}` : care.length ? plural(care.length, 'recordatorio', 'recordatorios') : 'Medicación, citas, agua, cuidados',
        `${upcoming.length ? `<p class="label">Próximas citas</p><div class="list compact">${upcoming.map((h) => `<div class="row mini"><span class="time-pill">${fmtShort(h.date)}</span><span class="row-title">${esc(h.title)} · ${(h.times || []).join(', ')}</span></div>`).join('')}</div><p class="label">Todos</p>` : ''}${care.length ? rows(care) : '<p class="muted small">Aún no hay nada. Añádelo con «+ Añadir» y yo me acuerdo por ti.</p>'}`)}
      <a class="card hl-card hl-link" href="#/ejercicio"><strong>🏃 ${HN('Entrenamiento de astronauta', 'Ejercicio')}</strong><small class="muted">${HN('Mes y año · ', '')}${globalThis.__exLine()}</small><span aria-hidden="true">${svg('right')}</span></a>
      ${cycleSection()}
      ${symptomsSection()}
      ${statsSection()}`;
  },
};

const PRESETS = {
  agua: { title: 'Beber agua', kind: 'hidratacion', sched: 'daily', times: ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00'], reminders: [0] },
  med: { title: 'Medicación', kind: 'medicacion', sched: 'daily', times: ['08:30'], reminders: [0, 30] },
  compra: { title: 'Comprar medicación', kind: 'compra', sched: 'everyN', n: 28, times: ['11:00'], reminders: [0] },
  cita: { title: 'Cita médica', kind: 'cita', sched: 'once', times: ['10:00'], reminders: [2880, 1440, 120, 30] },
  ejer: { title: 'Moverme 20 minutos', kind: 'ejercicio', sched: 'weekdays', days: [1, 3, 5], times: ['19:00'], reminders: [15, 0] },
};

reg({
  'hl.new'() { healthEditor(); },
  'hl.edit'(el) { healthEditor(store.get('health', el.dataset.id)); },
  'hl.preset'(el) { healthEditor(null, PRESETS[el.dataset.p]); },
  'ht.add'(el) {
    const prev = el.parentElement.querySelectorAll('input[type=time]');
    const last = prev.length ? toMin(prev[prev.length - 1].value) || 540 : 540;
    el.insertAdjacentHTML('beforebegin', `<div class="time-row"><input type="time" name="times[]" value="${fromMin(Math.min(last + 120, 1380))}" required aria-label="Hora"><button type="button" class="icon-btn sm" data-act="ht.del" aria-label="Quitar">${svg('x')}</button></div>`);
  },
  'ht.del'(el) {
    const list = el.closest('.times-list');
    if (list.querySelectorAll('.time-row').length > 1) el.closest('.time-row').remove();
  },
});
return { aboutCard, default: __default, healthOn, plural };
})();

