// ===== js/core.js =====
const m_core = (() => {
const { store } = m_store;
const { today, addDays, diffDays, weekday, toMin, nowMin, monthKey, dayOfMonth, daysInMonth, fmtMoney, uid, norm } = m_utils;
const { toast } = m_ui;
const { msg } = m_messages;
// Lógica de dominio: tareas, recurrencias, generación automática, agenda combinada.





// ======================= TAREAS =======================
const isOpen = (t) => t.status === 'todo';
const tasksOn = (d) => store.all('tasks', (t) => isOpen(t) && t.date === d);
const overdueTasks = () => store.all('tasks', (t) => isOpen(t) && t.date && t.date < today());
const inboxTasks = () => store.all('tasks', (t) => isOpen(t) && !t.date && !t.projectId)
  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const doneOn = (d) => store.all('tasks', (t) => t.status === 'done' && t.doneDate === d);

// Día «lógico»: antes de la hora de inicio del día (Personalización) todavía cuenta el día anterior para el modo ahorro
const bday = () => {
  const n = new Date(), st = String(store.settings.dayStart || '08:00').split(':');
  return n.getHours() * 60 + n.getMinutes() < Number(st[0]) * 60 + Number(st[1] || 0) - 60 ? m_utils.addDays(today(), -1) : today();
};
globalThis.__bday = bday;
function rawDay(d) { return store.get('days', d) || { id: d, energy: null, battery: false, nowId: null, skipped: [] }; }
function day(d = today()) {
  const r = rawDay(d);
  if (d === today() && !r.battery) {
    const b = bday();
    if (b !== d) { const p = store.get('days', b); if (p?.battery) return { ...r, battery: true, keep: p.keep || r.keep, closed: p.closed, carried: true }; }
  }
  return r;
}
const patchDay = (d, ch) => store.put('days', { ...rawDay(d), ...ch, id: d });

function newTask(fields) {
  return store.put('tasks', {
    title: 'Tarea', notes: '', date: null, time: null, duration: null,
    important: false, basic: false, status: 'todo', steps: [], reminders: [], spent: 0,
    area: 'general', ...fields,
  });
}

// Orden de "Ahora toca": lo que tiene hora cercana, luego importante, esencial, y lo demás
function rankTasks(list, d = today()) {
  const now = nowMin();
  const dd = day(d);
  const skipped = dd.skipped || [];
  const score = (t) => {
    let s = 50;
    if (t.time && d === today()) {
      const diff = toMin(t.time) - now;
      if (diff <= 60) s = 0 + Math.max(-30, diff) / 1000;
      else s = 30 + diff / 1000;
    } else if (t.time) s = 30 + toMin(t.time) / 1000;
    if (t.urgent) s -= 25;
    if (t.important) s -= 15;
    if (t.basic) s -= 8;
    if (globalThis.__lvl?.(dd) === 'media') { if (t.urgent) s -= 15; if (t.basic) s -= 12; }
    if (skipped.includes(t.id)) s += 100 + skipped.indexOf(t.id);
    return s;
  };
  return [...list].sort((a, b) => score(a) - score(b) || (a.order ?? a.createdAt ?? 0) - (b.order ?? b.createdAt ?? 0));
}

function todayPlan() {
  const d = today();
  const dd = day(d);
  const ranked = rankTasks(tasksOn(d), d);
  let now = ranked[0] || null;
  if (dd.nowId) {
    const pinned = ranked.find((t) => t.id === dd.nowId);
    if (pinned) now = pinned;
  }
  const rest = ranked.filter((t) => t !== now);
  return { now, rest, day: dd };
}

function completeTask(id, { silent = false, day: d = today() } = {}) {
  const t = store.get('tasks', id);
  if (!t) return;
  const snaps = [['tasks', store.snapshot('tasks', id)]];
  // Se puede apuntar en un día que ya pasó
  store.patch('tasks', id, { status: 'done', doneAt: d === today() ? Date.now() : new Date(`${d}T21:00:00`).getTime(), doneDate: d });
  const __rw = globalThis.__reward ? globalThis.__reward(id) : '';
  if (t.choreId) {
    const c = store.get('chores', t.choreId);
    if (c) {
      snaps.push(['chores', store.snapshot('chores', c.id)]);
      store.patch('chores', c.id, { lastDone: d, nextDue: nextChoreDate(c, d) });
      globalThis.__askWho?.(c, { taskId: id });
    }
  }
  if (t.reviewId) {
    const r = store.get('reviews', t.reviewId);
    if (r) { snaps.push(['reviews', store.snapshot('reviews', r.id)]); store.patch('reviews', r.id, { done: true }); }
  }
  const dd = day();
  if (dd.nowId === id) patchDay(today(), { nowId: null });
  try { navigator.vibrate?.([15, 40, 25]); } catch {}
  if (!silent) toast(msg('done') + __rw, { emoji: '✨', undo: () => { snaps.forEach(([c, s]) => store.restore(c, s)); globalThis.__rewardUndo?.(id); } });
}

function dropTask(id) {
  const t = store.get('tasks', id);
  if (!t) return;
  const snaps = [['tasks', store.snapshot('tasks', id)]];
  store.patch('tasks', id, { status: 'dropped', droppedAt: Date.now() });
  if (t.choreId) {
    const c = store.get('chores', t.choreId);
    if (c) { snaps.push(['chores', store.snapshot('chores', c.id)]); store.patch('chores', c.id, { nextDue: nextChoreDate(c, today()) }); }
  }
  toast(msg('drop'), { emoji: '🍃', undo: () => snaps.forEach(([c, s]) => store.restore(c, s)) });
}

function moveTask(id, date, { quiet = false, text } = {}) {
  const snap = store.snapshot('tasks', id);
  { const cur = store.get('tasks', id); store.patch('tasks', id, { date, ...(cur?.date && date && cur.date !== date ? { origDate: cur.origDate || cur.date, movedFrom: cur.date } : {}), ...(date ? {} : { time: null }) }); }
  if (!quiet) toast(text || (date ? msg('postpone') : 'Enviada a la Bandeja.'), { undo: () => store.restore('tasks', snap) });
}

// Carga (nº de tareas) de un día, para repartir sin amontonar
const loadOn = (d) => tasksOn(d).length;

// Pospone repartiendo entre los próximos días el que tenga menos carga
function smartPostpone(ids, from = today(), span = 5) {
  const extra = {};
  const moved = [];
  for (const id of ids) {
    let best = addDays(from, 1), bestLoad = Infinity;
    for (let i = 1; i <= span; i++) {
      const d = addDays(from, i);
      const l = loadOn(d) + (extra[d] || 0) + (i - 1) * 0.35; // ligera preferencia por días cercanos
      if (l < bestLoad) { bestLoad = l; best = d; }
    }
    extra[best] = (extra[best] || 0) + 1;
    store.patch('tasks', id, { date: best });
    moved.push({ id, date: best });
  }
  return moved;
}

// ======================= HOGAR (recurrentes) =======================
function nextChoreDate(c, from) {
  if (c.mode === 'weekdays' && c.days?.length) {
    for (let i = 1; i <= 14; i++) {
      const d = addDays(from, i);
      if (c.days.map(Number).includes(weekday(d))) return d;
    }
  }
  return addDays(from, Math.max(1, Number(c.every) || 7));
}
function choreOccurrences(c, fromD, toD) {
  const out = [];
  let d = c.nextDue;
  if (!d) return out;
  let guard = 0;
  while (d <= toD && guard++ < 60) {
    if (d >= fromD) out.push(d);
    d = nextChoreDate(c, d);
  }
  return out;
}
function freqLabel(c) {
  const DL = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  if (c.mode === 'weekdays' && c.days?.length) return [1, 2, 3, 4, 5, 6, 0].filter((x) => c.days.map(Number).includes(x)).map((x) => DL[x]).join(' · ');
  const n = Number(c.every) || 7;
  return ({ 1: 'Cada día', 2: 'Cada 2 días', 7: 'Cada semana', 14: 'Cada 2 semanas', 30: 'Cada mes' })[n] || `Cada ${n} días`;
}

// Quién hace cada tarea de casa: '' = yo (quien la creó), un nombre, o 'equipo'
const whoKey = (t) => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const myName = () => whoKey(String(store.settings.name || '').slice(0, 30));
const turnOf = (c, d) => { const r = c.rota; if (!r?.every || !r.people?.length) return c.who; return r.people[Math.floor(Math.max(0, diffDays(r.start, d || today())) / r.every) % r.people.length]; };
globalThis.__turnOf = turnOf;
const choreMine = (c) => (c.rota?.every ? whoKey(turnOf(c, c.nextDue)) === myName() : !c.who || c.who === 'equipo' || whoKey(c.who) === myName());
const choreSteps = (c) => (c.steps || []).map((x) => ({ id: x.id, text: x.text, done: c.prog?.due === c.nextDue && (c.prog.done || []).includes(x.id) }));
function choreTask(c, id, d) {
  store.put('tasks', {
    id, title: c.title, date: d, time: c.time || null, duration: c.duration || null, important: false, basic: !!c.basic,
    status: 'todo', steps: choreSteps(c), reminders: c.reminders || [], spent: 0, area: 'hogar', choreId: c.id, emoji: c.emoji,
  });
}
// Al cambiar pasos o persona: la tarea abierta se pone al día (o desaparece si ya no es mía)
function refreshChore(cid) {
  const c = store.get('chores', cid); if (!c) return;
  const open = store.all('tasks', (t) => t.choreId === cid && isOpen(t));
  if (c.archived || !choreMine(c) || (c.nextDue && c.nextDue > today())) { open.forEach((t) => store.del('tasks', t.id)); return; }
  for (const t of open) {
    const old = new Map((t.steps || []).map((x) => [x.id, x]));
    store.patch('tasks', t.id, { title: c.title, emoji: c.emoji, duration: c.duration || null, time: c.time || t.time || null, steps: choreSteps(c).map((x) => ({ ...x, ...(old.get(x.id) || {}), text: x.text })) });
  }
  const d = today();
  if (!open.length && c.nextDue && c.nextDue <= d && c.lastDone !== d) choreTask(c, `chore-${c.id}-${c.nextDue}`, d);
}
// Tras marcar un paso de una tarea de casa: se comparte el avance y, con todos, queda hecha
function afterSteps(id) {
  const t = store.get('tasks', id); if (!t?.choreId || !isOpen(t)) return;
  const c = store.get('chores', t.choreId), st = t.steps || []; if (!c || !st.length) return;
  store.patch('chores', c.id, { prog: { due: c.nextDue, done: st.filter((x) => x.done).map((x) => x.id) } });
  if (st.every((x) => x.done)) completeTask(id);
}

// ======================= ESTUDIO =======================
const REVIEW_STEPS = [1, 3, 7, 14, 30];
function createReviews(topic) {
  const base = today();
  // Un tema compartido por varias oposiciones se repasa pensando en el examen más cercano
  const examDate = (topic.opos?.length ? topic.opos : [topic.subjectId]).map((id) => store.get('subjects', id)?.examDate).filter((d) => d && d > base).sort()[0];
  REVIEW_STEPS.forEach((n, i) => {
    const date = addDays(base, n);
    if (examDate && date >= examDate) return;
    store.put('reviews', { id: `${topic.id}-r${i + 1}`, topicId: topic.id, subjectId: topic.subjectId, date, n: i + 1, done: false });
  });
}
// Como mucho N repasos al día (Ajustes de Estudio; 0, sin límite): los que sobran pasan al siguiente hueco, sin amontonarse.
// Solo se mueven los que aún no han llegado, y cada tema conserva el orden de sus repasos.
function spreadReviews() {
  const max = store.settings.reviewsDay ?? 2;
  if (!max) return;
  const t = today(), all = store.all('reviews'), used = {}, last = {};
  const rank = (r) => { const x = store.get('topics', r.topicId) || {}; return (x.opos?.length || 1) * 1000 + (Number(x.weight) || 0); };
  const later = all.filter((r) => !r.done && r.date > t).sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n || rank(b) - rank(a));
  for (const r of all.filter((r) => !later.includes(r))) {
    if (!r.done) used[r.date] = (used[r.date] || 0) + 1;
    if (!last[r.topicId] || r.date > last[r.topicId]) last[r.topicId] = r.date;
  }
  for (const r of later) {
    let d = last[r.topicId] && last[r.topicId] >= r.date ? addDays(last[r.topicId], 1) : r.date;
    while ((used[d] || 0) >= max) d = addDays(d, 1);
    const topic = store.get('topics', r.topicId), exam = (topic?.opos?.length ? topic.opos : [r.subjectId]).map((id) => store.get('subjects', id)?.examDate).filter((x) => x && x > t).sort()[0];
    if (exam && d >= exam) d = r.date; // antes del examen, aunque ese día haya más
    used[d] = (used[d] || 0) + 1; last[r.topicId] = d;
    if (d !== r.date) store.patch('reviews', r.id, { date: d });
  }
}
function removeFutureReviews(topicId) {
  for (const r of store.all('reviews', (r) => r.topicId === topicId && !r.done)) {
    store.del('reviews', r.id);
    const t = store.get('tasks', `rev-${r.id}`);
    if (t && isOpen(t)) store.del('tasks', t.id);
  }
}
const topicsOf = (s) => store.all('topics', (t) => (s.opo && t.opos?.length ? t.opos.includes(s.id) : t.subjectId === s.id));
function studyStats(s) {
  const topics = topicsOf(s);
  const total = topics.length;
  const done = topics.filter((t) => t.studied).length;
  const remaining = total - done;
  const daysLeft = s.examDate ? diffDays(today(), s.examDate) : null;
  let pace = null, paceNote = '';
  if (daysLeft !== null && daysLeft > 0 && remaining > 0) {
    const reserve = daysLeft > 21 ? 7 : 0; // última semana para repasar
    const weeks = Math.max((daysLeft - reserve) / 7, 1 / 7);
    pace = remaining / weeks;
    paceNote = reserve ? 'dejando la última semana para repasar' : 'hasta el examen';
  }
  return { total, done, remaining, daysLeft, pace, paceNote, pct: total ? (done / total) * 100 : 0 };
}

// ======================= SALUD =======================
const HEALTH_KINDS = {
  medicacion: { e: '💊', l: 'Medicación' },
  compra: { e: '🛍️', l: 'Comprar medicación' },
  cita: { e: '🩺', l: 'Cita médica' },
  ejercicio: { e: '🏃', l: 'Ejercicio' },
  hidratacion: { e: '💧', l: 'Hidratación' },
  cuidado: { e: '🧴', l: 'Cuidado personal' },
};
// Lo que es para comprar o recoger se reconoce por el nombre, aunque se guardara como medicación
const BUY_RE = /(^|[^\p{L}])(comprar|recoger|reponer|farmacia)([^\p{L}]|$)|(^|[^\p{L}])pedir[^\p{L}].*(receta|medicaci|medicament|pastilla)/iu;
const isBuy = (t) => BUY_RE.test(String(t || ''));
const healthKind = (h) => (h?.kind === 'medicacion' && isBuy(h.title) ? 'compra' : h?.kind);
const healthIcon = (h) => HEALTH_KINDS[healthKind(h)]?.e || '💚';
function healthOn(h, d) {
  if (h.active === false) return false;
  if (h.sched === 'once') return h.date === d;
  if (h.start && d < h.start) return false;
  if (h.sched === 'daily') return true;
  if (h.sched === 'weekdays') return (h.days || []).map(Number).includes(weekday(d));
  if (h.sched === 'everyN') return h.start ? diffDays(h.start, d) % Math.max(1, Number(h.n) || 1) === 0 : true;
  return false;
}
const hlogId = (hid, d, time) => `${hid}|${d}|${time}`;
// Varias horas en una medicación pueden ser varias tomas o la misma, recordada hasta apuntarla (`one: true`).
// Solo cuenta como una si la persona lo ha dicho: dar por hecha una toma que sí tocaba sería peor que avisar de más
const doseTimes = (h) => (h.times?.length ? h.times : ['09:00']).slice().sort();
const doseLogs = (h, d) => store.all('hlog', (l) => String(l.id).startsWith(`${h.id}|${d}|`)).map((l) => ({ ...l, time: String(l.id).split('|')[2] })).sort((a, b) => a.time.localeCompare(b.time));
// Lo que sigue sin tomarse de una misma toma, si al apuntarla se desmarcó algo
const doseLeft = (h, logs) => (h.meds?.length ? h.meds : [h.title]).filter((m) => logs.every((l) => (l.missed || []).includes(m)));
function dosesOn(h, d) {
  const times = doseTimes(h);
  if (h.one !== true) return times.map((time) => ({ time, done: !!store.get('hlog', hlogId(h.id, d, time)) }));
  const logs = doseLogs(h, d), last = logs[logs.length - 1]?.time, left = logs.length ? doseLeft(h, logs) : [], next = last ? times.filter((t) => t > last) : times;
  if (last && (!left.length || !next.length || d !== today())) return [{ time: last, done: true }];
  return [{ time: d === today() ? next.find((t) => toMin(t) >= nowMin() - 30) || next[next.length - 1] : next[0], done: false, left }];
}
// ¿Hay que seguir recordando esta hora?
function doseOpen(h, d, time) {
  if (h.one !== true) return !store.get('hlog', hlogId(h.id, d, time));
  const logs = doseLogs(h, d);
  return !logs.length || (time > logs[logs.length - 1].time && doseLeft(h, logs).length > 0);
}
function healthToday(d = today()) {
  const out = [];
  for (const h of store.all('health')) {
    if (!healthOn(h, d)) continue;
    for (const x of dosesOn(h, d)) out.push({ h, ...x });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

// ======================= GASTOS =======================
function monthRec(key) { return store.get('months', key); }
// Los pagos salen siempre de la misma lista (Misión ERIS / Mi dinero): Hoy, Agenda, Avisos y notificaciones
const paymentsOn = (d) => (globalThis.__modOn?.('gastos') && globalThis.__eris?.paysOn(d)) || [];
const upcomingPayments = (days = 3) => (globalThis.__modOn?.('gastos') && globalThis.__eris?.upcoming(days)) || [];

// ======================= GENERACIÓN AUTOMÁTICA =======================
// Crea tareas reales para tareas del hogar y repasos que "tocan" hoy. Ids deterministas:
// si dos dispositivos las generan a la vez, la sincronización no duplica.
function ensureGenerated() {
  const d = today();
  for (const c of store.all('chores', (c) => !c.archived && c.nextDue && c.nextDue <= d && choreMine(c))) {
    const id = `chore-${c.id}-${c.nextDue}`;
    if (store.data.tasks[id]) continue;
    if (store.all('tasks', (t) => t.choreId === c.id && isOpen(t)).length) continue;
    choreTask(c, id, d);
  }
  for (const r of store.all('reviews', (r) => !r.done && r.date <= d)) {
    const id = `rev-${r.id}`;
    if (store.data.tasks[id]) continue;
    const topic = store.get('topics', r.topicId);
    const subj = store.get('subjects', r.subjectId);
    if (!topic || !subj) continue;
    store.put('tasks', {
      id, title: `Repasar: ${topic.name}`, notes: `${subj.name} · repaso ${r.n} de ${REVIEW_STEPS.length}`,
      date: d, time: null, duration: 20, important: false, basic: false, status: 'todo', steps: [], reminders: [], spent: 0,
      area: 'estudio', reviewId: r.id, emoji: '🔁',
    });
  }
}

// ======================= CICLO =======================
const cycleOn = () => { const s = store.settings; return (s.sex === 'm' || s.sex === 'nb') && s.mens === 'si'; };
const perEnd = (p) => (p.end ? addDays(p.end, 1) : addDays(p.date, Number(p.len) || 5));
const periodDay = (d) => store.all('periods', (p) => d >= p.date && d < perEnd(p))[0] || null;
const intimOn = (d) => store.all('intim', (x) => x.date === d);
function cycleInfo(d) {
  const ps = store.all('periods').sort((a, b) => a.date.localeCompare(b.date)), ls = [];
  for (let i = 1; i < ps.length; i++) { const n = diffDays(ps[i - 1].date, ps[i].date); if (n >= 15 && n <= 60) ls.push(n); }
  const avg = ls.length ? Math.round(ls.reduce((a, b) => a + b, 0) / ls.length) : 28;
  const prev = ps.filter((p) => p.date <= d).pop();
  return { ps, avg, prev, n: prev ? diffDays(prev.date, d) + 1 : 0, real: ls.length };
}
function phaseOf(n, avg) {
  if (!n || n > avg + 10) return '';
  if (n <= 5) return 'Regla';
  if (n <= avg - 16) return 'Folicular';
  if (n <= avg - 12) return 'Ovulación';
  return 'Lútea';
}

// ======================= AGENDA COMBINADA =======================
// Devuelve todo lo de un día: tareas, eventos, calendario importado, estudio, salud, pagos, planes...
function stepDays(t) {
  const st = t.steps || [], eff = new Array(st.length).fill(null);
  if (t.choreId && t.date) return st.map((x) => x.day || (t.status === 'todo' && t.date < today() ? today() : t.date));
  const dated = st.filter((x) => x.day);
  if (!dated.length) return eff;
  const tail = t.endDate || dated[dated.length - 1].day;
  let next = null;
  for (let i = st.length - 1; i >= 0; i--) { if (st[i].day) next = st[i].day; eff[i] = st[i].day || next; }
  for (let i = 0; i < st.length; i++) if (!eff[i]) eff[i] = tail;
  return eff;
}
function itemsForDate(d) {
  const items = [];
  const isFuture = d > today();
  const stepItems = [];
  for (const t of store.all('tasks', (t) => t.status !== 'done' && t.status !== 'dropped' && (t.steps || []).length)) {
    const eff = stepDays(t);
    t.steps.forEach((x, i) => { if (eff[i] === d) stepItems.push({ key: `sp-${t.id}-${x.id}`, kind: 'step', title: x.text, time: x.time || null, duration: null, important: false, done: !!x.done, ref: t, step: x, emoji: '👣' }); });
  }
  const withSteps = new Set(stepItems.map((s) => s.ref.id));
  for (const t of store.all('tasks', (t) => t.status !== 'dropped' && (t.date === d || (t.endDate && t.endDate === d)))) {
    if (withSteps.has(t.id)) continue;
    items.push({ key: `t-${t.id}`, kind: 'task', title: t.title, time: t.time, duration: t.duration, important: t.important, done: t.status === 'done', ref: t, emoji: t.emoji || '', stepsToday: null });
  }
  items.push(...stepItems);
  for (const e of store.all('events', (e) => e.date === d || (e.endDate && e.date < d && e.endDate >= d))) {
    items.push({ key: `e-${e.id}`, kind: 'event', title: e.title, time: e.time, duration: e.duration, important: e.important, ref: e, emoji: '📌' });
  }
  items.push(...(window.__sharedEvents?.(d) || []));
  items.push(...(globalThis.__semana?.items(d) || []));
  items.push(...(globalThis.__gente?.items(d) || []));
  items.push(...(globalThis.__pairSteps?.(d) || []));
  items.push(...(globalThis.__find?.items(d) || []));
  items.push(...(globalThis.__caduca?.items(d) || []));
  for (const cache of store.all('calCache')) {
    const src = store.get('calSources', cache.id);
    if (src && src.enabled === false) continue;
    for (const ev of cache.events || []) {
      const end = ev.endDate || ev.date;
      if (ev.date <= d && end >= d) {
        items.push({ key: `c-${cache.id}-${ev.uid}-${ev.date}-${ev.time || ''}`, kind: 'cal', title: ev.title, time: ev.allDay ? null : ev.time, duration: ev.duration, important: false, ref: ev, emoji: '📅', color: src?.color, source: src?.name });
      }
    }
  }
  for (const s of store.all('subjects')) {
    for (const slot of s.opo && globalThis.__semana?.junto() ? [] : s.slots || []) {
      if (Number(slot.wd) === weekday(d) && (!s.examDate || d <= s.examDate)) {
        items.push({ key: `s-${s.id}-${slot.start}`, kind: 'study', title: `Estudio: ${s.name}`, time: slot.start, duration: toMin(slot.end) - toMin(slot.start), ref: s, emoji: '📚', color: s.color });
      }
    }
    if (s.examDate === d) items.push({ key: `x-${s.id}`, kind: 'exam', title: `Examen: ${s.name}`, time: s.examTime || null, important: true, ref: s, emoji: '📝', color: s.color });
  }
  if (isFuture) {
    for (const r of store.all('reviews', (r) => !r.done && r.date === d)) {
      const tp = store.get('topics', r.topicId);
      if (tp) items.push({ key: `r-${r.id}`, kind: 'review', title: `Repasar: ${tp.name}`, duration: 20, ref: r, emoji: '🔁' });
    }
    for (const c of store.all('chores', (c) => !c.archived && choreMine(c))) {
      if (!choreOccurrences(c, d, d).length) continue;
      const base = { kind: 'chore', time: c.time || null, ref: c };
      if (c.steps?.length) c.steps.forEach((x) => items.push({ ...base, key: `h-${c.id}-${d}-${x.id}`, title: x.text, sub: c.title, duration: null, emoji: '👣' }));
      else items.push({ ...base, key: `h-${c.id}-${d}`, title: c.title, duration: c.duration, emoji: c.emoji || '🏠' });
    }
  }
  items.push(...(window.__sharedChores?.(d) || []));
  for (const h of store.all('health')) {
    if (!healthOn(h, d)) continue;
    for (const { time, done } of dosesOn(h, d)) {
      items.push({ key: `m-${h.id}-${time}`, kind: 'health', title: h.title, time, duration: h.duration || null, important: h.sched === 'once', ref: h, emoji: healthIcon(h), done });
    }
  }
  for (const p of paymentsOn(d)) {
    items.push({ key: `p-${p.id}-${d}`, kind: 'payment', title: `Pago: ${p.name} (${fmtMoney(p.amount)})`, time: null, important: true, ref: p, emoji: '💶', done: !!p.paid });
  }
  for (const pl of store.all('plans', (p) => p.date === d)) {
    items.push({ key: `l-${pl.id}`, kind: 'plan', title: (pl.pair && globalThis.__pairNum?.(pl) || '') + pl.title + (globalThis.__withPeople?.(pl) || ''), time: pl.time || null, duration: pl.duration || null, ref: pl, emoji: pl.pair ? '💞' : '🎉', done: !!pl.done });
  }
  if (store.settings.linkBoard !== false) {
    for (const n of store.all('notices', (n) => n.date === d)) {
      items.push({ key: `n-${n.id}`, kind: 'notice', title: n.title, time: n.time || null, duration: null, important: false, ref: n, emoji: '📢', done: !!n.done });
    }
  }
  return items.sort((a, b) => (a.time ? toMin(a.time) : -1) - (b.time ? toMin(b.time) : -1));
}

// ======================= COMPRA =======================
const SECTIONS = [
  { id: 'fruta', l: 'Frutas y verduras', k: 'manzana platano plátano pera naranja limon limón fresa uva melon melón sandia sandía kiwi aguacate tomate lechuga cebolla ajo patata zanahoria pimiento calabacin calabacín berenjena espinaca brocoli brócoli pepino champiñon champiñón seta fruta verdura judia judía puerro calabaza mandarina piña mango' },
  { id: 'carne', l: 'Carne y pescado', k: 'pollo ternera cerdo carne pavo cordero hamburguesa salchicha jamon jamón chorizo lomo pescado salmon salmón merluza atun atún gamba bacalao sardina dorada lubina marisco pechuga filete bacon beicon embutido' },
  { id: 'lacteos', l: 'Lácteos y huevos', k: 'leche yogur yogurt queso mantequilla nata huevo huevos kefir kéfir requeson requesón batido' },
  { id: 'pan', l: 'Panadería', k: 'pan baguette barra tostada bolleria bollería croissant galleta galletas magdalena bizcocho' },
  { id: 'despensa', l: 'Despensa', k: 'arroz pasta macarron macarrones espagueti fideo legumbre lenteja lentejas garbanzo garbanzos alubia aceite vinagre sal azucar azúcar harina tomate frito conserva atun lata cafe café te té cacao cereal cereales avena especia especias pimienta oregano orégano caldo miel mermelada chocolate frutos secos nueces almendra' },
  { id: 'congelados', l: 'Congelados', k: 'congelado congelada congelados helado pizza croquetas guisantes' },
  { id: 'bebidas', l: 'Bebidas', k: 'agua zumo refresco cerveza vino bebida cola tonica tónica' },
  { id: 'limpieza', l: 'Limpieza', k: 'detergente lavavajillas suavizante lejia lejía friegasuelos estropajo bayeta bolsa basura papel cocina limpiador fregona' },
  { id: 'higiene', l: 'Higiene', k: 'champu champú gel jabon jabón desodorante pasta dientes cepillo papel higienico higiénico compresa tampon tampón crema maquinilla colonia' },
  { id: 'otros', l: 'Otros', k: '' },
];
function guessSection(name) {
  const n = norm(name);
  for (const s of SECTIONS) {
    if (!s.k) continue;
    for (const w of s.k.split(' ')) {
      const nw = norm(w);
      if (nw && (n === nw || n.startsWith(nw + ' ') || n.includes(' ' + nw) || n.startsWith(nw))) return s.id;
    }
  }
  return 'otros';
}
// Cuántas unidades dice la cantidad (500 g o 1 l cuentan como 1)
globalThis.__units = (q) => { const m = String(q || '').match(/^\s*(\d+)\s*(uds?|unidades|latas|raciones|packs?|x)?\s*$/i); return m ? Math.max(1, Number(m[1])) : 1; };
globalThis.__one = (price, q) => { const v = parseFloat(String(price || '').replace(',', '.')); return v ? String(Math.round((v / globalThis.__units(q)) * 100) / 100).replace('.', ',') : ''; };
globalThis.__total = (one, q) => { const v = parseFloat(String(one || '').replace(',', '.')); return v ? String(Math.round(v * globalThis.__units(q) * 100) / 100).replace('.', ',') : ''; };
function addToShopping(name, extra = {}) {
  const n = norm(name);
  if (!n) return false;
  const exists = store.all('shopping', (s) => !s.bought && norm(s.name) === n)[0];
  if (exists) return false;
  const mem = store.get('prodmem', n);
  if (extra.auto && mem?.re === 'no') return false; // lo que se acaba solo no vuelve si se dijo que no se compra más
  store.put('shopping', { name: name.trim(), section: extra.section || guessSection(name), qty: extra.qty || '', price: extra.price || mem?.price || '', store: extra.store || mem?.store || '', size: extra.size || mem?.sizes?.[extra.store || mem?.store] || mem?.size || '', bought: false, ...(extra.today ? { today: extra.today } : {}) });
  return true;
}
const inPantry = (name) => store.all('pantry', (p) => norm(p.name) === norm(name)).length > 0;
return { cycleOn, cycleInfo, phaseOf, periodDay, intimOn, perEnd, uid, isOpen, tasksOn, overdueTasks, inboxTasks, doneOn, day, patchDay, newTask, rankTasks, todayPlan, completeTask, dropTask, moveTask, smartPostpone, nextChoreDate, choreOccurrences, freqLabel, REVIEW_STEPS, createReviews, spreadReviews, removeFutureReviews, studyStats, topicsOf, HEALTH_KINDS, isBuy, healthKind, healthIcon, healthOn, hlogId, healthToday, doseTimes, doseLogs, doseLeft, doseOpen, monthRec, paymentsOn, upcomingPayments, ensureGenerated, itemsForDate, SECTIONS, guessSection, addToShopping, inPantry, choreMine, refreshChore, afterSteps };
})();

