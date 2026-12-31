// ===== js/views/study.js =====
const m_views_study = (() => {
const { store } = m_store;
const { esc, today, relDay, fmtShort, fmtDate, cap, DAYS_SHORT, DAYS_LONG, WEEK_ORDER, toMin, fmtDur, plural, num, uid } = m_utils;
const { studyStats, topicsOf, createReviews, removeFutureReviews, spreadReviews, REVIEW_STEPS } = m_core;
const { reg, regChange, regSubmit, openSheet, closeSheet, toast, tabs, bar, field, reminderEditor, readReminders, empty, confirmSheet } = m_ui;
const { icon, svg } = m_icons;
// Estudio: asignaturas > temas, temario pegado, repasos espaciados, cuenta atrás, ritmo, horario y simulacros.






const COLORS = ['#7aa6f0', '#f29e8e', '#8fd1a8', '#c3a6f0', '#f5c26b', '#6cc4c9', '#f08fb7'];

function subjectEditor(s = null, opo = !!s?.opo) {
  const v = s || { name: '', color: COLORS[store.count('subjects') % COLORS.length], examDate: '', examTime: '', reminders: store.settings.studyReminders, notes: '' };
  const what = opo ? 'oposición' : 'asignatura';
  openSheet({
    title: s ? `Editar ${what}` : `Nueva ${what}`,
    body: `
      ${field('Nombre', `<input name="name" required value="${esc(v.name)}" placeholder="${opo ? 'Ej.: UCM Auxiliar' : 'Ej.: Historia'}" ${s ? '' : 'autofocus'}>`)}
      ${s && globalThis.__opo.modes().opo ? m_ui.toggle('opo', 'Es una oposición', !!s.opo, 'Sus temas se cruzan con los de las otras') : ''}
      <div class="grid2">${field('Fecha de examen', `<input type="date" name="examDate" value="${esc(v.examDate || '')}">`)}${field('Hora', `<input type="time" name="examTime" value="${esc(v.examTime || '')}">`)}</div>
      ${field('Color', `<input type="color" name="color" value="${esc(v.color)}">`)}
      ${reminderEditor(v.reminders || [], { label: 'Avisos antes de cada sesión de estudio' })}
      ${field('Notas', `<textarea name="notes" rows="2">${esc(v.notes || '')}</textarea>`)}`,
    footer: s ? `<button type="button" class="btn ghost danger-text" data-act="subj.del">Borrar ${what}</button>` : '',
    async onAction(act) {
      if (act === 'subj.del') {
        closeSheet();
        if (await confirmSheet(s.opo ? `Se borrará «${s.name}». Los temas que también están en otras oposiciones se quedan.` : `Se borrarán «${s.name}», sus temas y repasos.`, { ok: 'Borrar', danger: true })) {
          if (s.opo) globalThis.__opo.drop(s.id);
          else {
            store.all('topics', (t) => t.subjectId === s.id).forEach((t) => store.del('topics', t.id));
            store.all('reviews', (r) => r.subjectId === s.id).forEach((r) => store.del('reviews', r.id));
          }
          store.del('subjects', s.id);
          location.hash = '#/estudio';
        }
        return true;
      }
      return false;
    },
    onSubmit(o) {
      if (!o.name) return false;
      const isOpo = s && 'opo' in o ? !!o.opo : s && !globalThis.__opo.modes().opo ? !!s.opo : s ? false : opo;
      const rec = store.put('subjects', { ...(s || { slots: [] }), opo: isOpo, name: o.name, examDate: o.examDate || null, examTime: o.examTime || null, color: o.color, reminders: readReminders(o), notes: o.notes });
      if (s && isOpo && !s.opo) store.all('topics', (t) => t.subjectId === rec.id).forEach((t) => store.patch('topics', t.id, { opos: [rec.id] }));
      if (s && !isOpo && s.opo) {
        store.all('topics', (t) => (t.opos || []).includes(rec.id)).forEach((t) => {
          const rest = t.opos.filter((x) => x !== rec.id);
          // Si solo estaba aquí, sigue siendo de esta asignatura; si estaba en más, se queda en las otras
          store.patch('topics', t.id, rest.length ? { opos: rest, subjectId: t.subjectId === rec.id ? rest[0] : t.subjectId } : { opos: [], subjectId: rec.id });
        });
      }
      if (!s) location.hash = `#/estudio/${rec.id}`;
    },
  });
}

const LV = [['1', 'Flojo'], ['2', 'Regular'], ['3', 'Bien']];
// Cómo llevas un tema: manda el último test o simulacro; si no, lo que marques
function mastery(t) {
  const m = store.all('mocks', (x) => x.topicId === t.id && String(x.score).trim()).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (m) return Math.min(1, num(m.score) / 10);
  return { 1: 0.2, 2: 0.5, 3: 0.85 }[t.level] ?? (t.studied ? 0.5 : 0);
}
const urgency = (t) => (t.prio ? 1e6 : 0) + (num(t.weight) || 1) * (1 - mastery(t));
const topicInfo = (t) => [t.prio ? '⭐ Prioritario' : '', num(t.weight) ? `peso ${t.weight}` : '', `lo llevas al ${Math.round(mastery(t) * 100)}%`].filter(Boolean).join(', ');
function focusCard(topics) {
  const top = topics.filter((t) => t.prio || mastery(t) < 0.8).sort((a, b) => urgency(b) - urgency(a)).slice(0, 3);
  return top.length ? `<section class="card ac-focus"><strong>${globalThis.__space() ? '🚀 Siguiente misión' : 'Por dónde empezar'}</strong>${top.map((t) => `<button type="button" class="ac-next" data-act="topic.edit" data-id="${t.id}"><b>${esc(t.name)}</b><small>${esc(topicInfo(t))}</small><i style="width:${Math.round(mastery(t) * 100)}%"></i></button>`).join('')}</section>` : '';
}
const xlsBtn = (sid, mode = '') => `<label class="btn soft sm file-btn">Subir Excel<input type="file" accept=".xlsx,.xls,.csv,.ods" data-change="st.xls" data-id="${sid}" data-mode="${mode}" hidden></label>`;
function topicRow(t, reviews) {
  const next = reviews.filter((r) => r.topicId === t.id && !r.done).sort((a, b) => a.date.localeCompare(b.date))[0];
  const doneR = reviews.filter((r) => r.topicId === t.id && r.done).length;
  const opo = t.opos?.length;
  return `<div class="row ${t.studied ? 'is-studied' : ''}">
    <label class="check-wrap"><input type="checkbox" data-change="topic.studied" data-id="${t.id}" ${t.studied ? 'checked' : ''} aria-label="Estudiado"><span class="check ${t.studied ? 'on' : ''}"></span></label>
    <button class="row-main" data-act="topic.edit" data-id="${t.id}"><span class="row-title">${esc(t.name)}</span>
    <span class="row-meta">${opo ? `${globalThis.__opo.tag(t)}${esc(globalThis.__opo.names(t))} · ` : ''}${esc(topicInfo(t))} · ${t.studied ? `Estudiado${next ? ` · próximo repaso ${relDay(next.date).toLowerCase()}` : ''}${doneR ? ` · ${doneR} repasos hechos` : ''}` : opo && globalThis.__semana.junto() ? `Toca: ${esc(globalThis.__semana.nextStep(t)?.name.toLowerCase() || 'repasar')}` : 'Pendiente'}</span></button></div>`;
}
function reviewList(reviews) {
  const pending = reviews.filter((r) => !r.done).sort((a, b) => a.date.localeCompare(b.date));
  return `<p class="muted small">Al marcar un tema como estudiado, programo repasos a los ${REVIEW_STEPS.join(', ')} días (antes del examen)${(store.settings.reviewsDay ?? 2) ? `, como mucho ${store.settings.reviewsDay ?? 2} al día` : ''}. Los que tocan aparecen en Hoy.</p>
    ${pending.length ? `<div class="list">${pending.slice(0, 40).map((r) => {
      const t = store.get('topics', r.topicId);
      return `<div class="row"><span class="time-pill">${relDay(r.date)}</span><span class="row-main"><span class="row-title">${esc(t?.name || 'Tema')}</span><span class="row-meta">Repaso ${r.n} · ${fmtShort(r.date)}</span></span>
      <button class="btn ghost sm" data-act="review.done" data-id="${r.id}">Hecho</button></div>`;
    }).join('')}</div>` : '<p class="muted">No hay repasos pendientes.</p>'}
    <p class="small muted">Repasos completados: ${reviews.filter((r) => r.done).length}</p>`;
}
function subjCard(s) {
  const st = studyStats(s);
  return `<a class="card subj-card" href="#/estudio/${s.id}" style="--sc:${esc(s.color)}">
    <div class="subj-top"><strong>${esc(s.name)}</strong>${st.daysLeft !== null ? `<span class="pill">${st.daysLeft > 0 ? `Examen en ${plural(st.daysLeft, 'día', 'días')}` : st.daysLeft === 0 ? '¡Examen hoy!' : 'Examen pasado'}</span>` : ''}</div>
    ${bar(st.pct)}
    <p class="small muted">${st.done}/${st.total} temas estudiados${st.pace ? ` · ritmo: ${st.pace.toFixed(1)} temas/semana` : ''}</p>
  </a>`;
}
globalThis.__studyKit = { reviewsFor, focusCard, topicRow, reviewList, card: subjCard, xlsBtn };
let xlsLib = null;
const loadXls = () => xlsLib || (xlsLib = new Promise((ok, ko) => {
  const t = document.createElement('script');
  t.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  t.onload = () => ok(window.XLSX); t.onerror = () => { xlsLib = null; ko(new Error('red')); };
  document.head.appendChild(t);
}));
// Columnas: Tema, y opcionales Peso, Nivel, Prioritario y Asignatura
// «Estudiado»: sí, x, hecho o la fecha en que se estudió. Vacío no desmarca nada
function studiedOn(v) {
  const s = String(v ?? '').trim();
  if (typeof v === 'number' && v > 40000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const d = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/), iso = s.match(/^\d{4}-\d\d-\d\d$/);
  if (d) return `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
  if (iso) return s;
  return /^(s[ií]|x|1|true|hecho|✓|✔|✅)/i.test(s) ? today() : '';
}
// Al cargar temas ya estudiados, sus repasos quedan programados (una sola vez)
function reviewsFor(id) {
  const t = store.get('topics', id);
  if (t?.studied && !store.count('reviews', (r) => r.topicId === id)) createReviews(t);
}
async function importXls(file, sid, mode) {
  const X = await loadXls(), wb = X.read(await file.arrayBuffer(), { type: 'array', raw: file.name.endsWith('.csv'), codepage: 65001 });
  let n = 0;
  const opoRows = [], crossRows = [], target = sid && store.get('subjects', sid);
  const split = (v) => v.split(/[,;|]+/).map((x) => x.trim()).filter(Boolean);
  for (const sheet of wb.SheetNames) {
    const rows = X.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: '' }).filter((r) => r.some((c) => String(c).trim()));
    if (!rows.length) continue;
    const h = rows[0].map((c) => String(c).trim().toLowerCase()), col = (re) => h.findIndex((c) => re.test(c));
    const head = col(/^(tema|nombre|t[ií]tulo|unidad)/) >= 0;
    const c = head ? { name: col(/^(tema|nombre|t[ií]tulo|unidad)/), weight: col(/peso|%|pondera/), level: col(/nivel|llevo|dominio/), prio: col(/priori/), sub: col(/asignatura|materia/), opos: col(/oposici|convocatoria/), part: col(/parte|parcial/), done: col(/estudiad|hecho/) } : { name: 0, weight: 1, level: -1, prio: -1, sub: -1, opos: -1, part: -1, done: -1 };
    for (const r of rows.slice(head ? 1 : 0)) {
      const get = (k) => (c[k] >= 0 ? String(r[c[k]] ?? '').trim() : ''), name = get('name');
      if (!name) continue;
      const data = {}, w = num(get('weight').replace('%', '')), lv = get('level').toLowerCase();
      if (w) data.weight = w <= 1 && /%|peso|pondera/.test(h[c.weight] || '') && typeof r[c.weight] === 'number' && w < 1 ? Math.round(w * 100) : w;
      if (lv) data.level = /bien|^3/.test(lv) ? '3' : /regular|medio|^2/.test(lv) ? '2' : '1';
      if (get('prio')) data.prio = /^(s[ií]|x|1|true|alta)/i.test(get('prio'));
      const on = c.done >= 0 ? studiedOn(r[c.done]) : '';
      if (on) Object.assign(data, { studied: true, studiedAt: on });
      if (c.opos >= 0 && get('opos')) { opoRows.push({ name, data, opos: split(get('opos')), part: split(get('part')) }); continue; }
      if (target?.opo) { crossRows.push({ name, data }); continue; }
      let subject = sid;
      if (!subject) {
        const sn = get('sub') || (wb.SheetNames.length > 1 ? sheet : file.name.replace(/\.\w+$/, ''));
        subject = (store.all('subjects', (x) => x.name.toLowerCase() === sn.toLowerCase())[0] || store.put('subjects', { name: sn, color: '#6c8cff', slots: [], reminders: [] })).id;
      }
      const old = store.all('topics', (t) => t.subjectId === subject && t.name.toLowerCase() === name.toLowerCase())[0];
      if (old?.studied) { delete data.studied; delete data.studiedAt; }
      reviewsFor((old ? store.patch('topics', old.id, data) : store.put('topics', { subjectId: subject, name, order: store.count('topics', (t) => t.subjectId === subject), studied: false, ...data })).id);
      n++;
    }
  }
  if (opoRows.length) n += globalThis.__opo.importRows(opoRows);
  spreadReviews();
  if (crossRows.length) { globalThis.__opo.cross(sid, crossRows); return; }
  if (mode === 'opo' && !opoRows.length) { toast('Para cargarlo aquí, el Excel necesita una columna «Oposiciones».', { ms: 6000 }); return; }
  toast(n ? `${plural(n, 'tema cargado', 'temas cargados')}.` : 'No he encontrado temas. La primera columna debe ser «Tema».');
}
regChange({ async 'st.xls'(el) { const f = el.files?.[0]; if (!f) return; try { await importXls(f, el.dataset.id, el.dataset.mode); } catch { toast('No se pudo leer el archivo. La primera vez hace falta conexión.'); } el.value = ''; } });
function list() {
  const { modes, view, page } = globalThis.__opo, m = modes(), v = view();
  const subs = store.all('subjects', (x) => !x.opo).sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'));
  const ask = m.chosen ? '' : `<section class="card"><strong>¿Qué estás estudiando?</strong><p class="small muted">Se cambia cuando quieras en «⚙️ Ajustes», al final de esta pantalla.</p><div class="quick-row">${[['reg', 'Estudios reglados'], ['opo', 'Oposiciones'], ['dos', 'Las dos cosas']].map(([k, l]) => `<button type="button" class="btn soft sm" data-act="opo.mode" data-v="${k}">${l}</button>`).join('')}</div></section>`;
  return `
    <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${globalThis.__space() ? 'Academia espacial' : `${icon('estudio')} Estudio`}</h1></div>
      <button class="btn primary sm" data-act="subj.new">${v === 'opo' ? '+ Oposición' : '+ Asignatura'}</button></header>
    ${ask}
    ${m.reg && m.opo ? `<div class="quick-row">${[['reg', 'Reglados'], ['opo', 'Oposiciones']].map(([k, l]) => `<button type="button" class="chip-btn ${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-act="opo.view" data-v="${k}">${l}</button>`).join('')}</div>` : ''}
    ${v === 'opo' ? page() : `<div class="quick-row">${xlsBtn('')}</div>
    ${subs.length ? `<div class="list cards">${subs.map(subjCard).join('')}</div>` : empty('📚', 'Añade tu primera asignatura y pega el temario: yo me encargo de los repasos.', '<button class="btn primary" data-act="subj.new">+ Asignatura</button>')}`}`;
}

function detail(s, tab) {
  const st = studyStats(s);
  const topics = topicsOf(s).sort(s.opo ? globalThis.__opo.order : (a, b) => (a.order ?? 0) - (b.order ?? 0));
  const mineIds = new Set(topics.map((t) => t.id));
  const reviews = store.all('reviews', (r) => mineIds.has(r.topicId));
  const mocks = store.all('mocks', (m) => m.subjectId === s.id).sort((a, b) => b.date.localeCompare(a.date));
  const only = s.opo && globalThis.__semana.junto();
  if (only) tab = 'temas';
  let body = '';
  if (tab === 'temas') {
    body = `
      <div class="quick-row"><button class="btn soft sm" data-act="study.paste" data-id="${s.id}">📋 Pegar temario</button>${xlsBtn(s.id)}</div>
      <p class="small muted">Excel con columnas Tema, Peso, Nivel (flojo, regular, bien), Prioritario (sí) y Estudiado (sí o la fecha).</p>
      ${focusCard(topics)}
      <form class="capture slim" data-submit="topic.add" data-id="${s.id}"><input id="topic-in" name="name" placeholder="Añadir tema…" autocomplete="off"><button class="btn soft" type="submit">${svg('plus')}</button></form>
      ${topics.length ? `<div class="list">${topics.map((t) => topicRow(t, reviews)).join('')}</div>` : '<p class="muted">Sin temas. Pega el temario entero y se crean solos (uno por línea).</p>'}`;
  } else if (tab === 'horario') {
    const slots = [...(s.slots || [])].sort((a, b) => (WEEK_ORDER.indexOf(Number(a.wd)) - WEEK_ORDER.indexOf(Number(b.wd))) || toMin(a.start) - toMin(b.start));
    const weekMin = slots.reduce((a, x) => a + (toMin(x.end) - toMin(x.start)), 0);
    body = `<p class="muted small">Tu horario semanal de estudio. Aparece en la Agenda y te avisa antes de cada sesión.</p>
      ${slots.length ? `<div class="list">${slots.map((x, i) => `<div class="row"><span class="row-main"><span class="row-title">${cap(DAYS_LONG[x.wd])}</span><span class="row-meta">${x.start}–${x.end} · ${fmtDur(toMin(x.end) - toMin(x.start))}</span></span>
        <button class="icon-btn sm" data-act="slot.del" data-id="${s.id}" data-i="${i}" aria-label="Quitar">${svg('trash')}</button></div>`).join('')}</div>
        <p class="small muted">Total semanal: ${fmtDur(weekMin)}</p>` : ''}
      <form class="slot-form" data-submit="slot.add" data-id="${s.id}">
        <select name="wd" aria-label="Día">${WEEK_ORDER.map((d) => `<option value="${d}">${cap(DAYS_LONG[d])}</option>`).join('')}</select>
        <input type="time" name="start" value="17:00" required aria-label="Desde"><input type="time" name="end" value="18:00" required aria-label="Hasta">
        <button class="btn soft" type="submit">Añadir</button>
      </form>`;
  } else if (tab === 'repasos') {
    body = reviewList(reviews);
  } else {
    const scores = mocks.map((m) => num(m.score)).filter((x) => x > 0);
    body = `<form class="slot-form" data-submit="mock.add" data-id="${s.id}">
        <input type="date" name="date" value="${today()}" required aria-label="Fecha"><input name="score" inputmode="decimal" placeholder="Nota sobre 10" aria-label="Nota sobre 10"><select name="topicId" aria-label="Tema"><option value="">${s.opo ? 'Todo el temario' : 'Toda la asignatura'}</option>${topics.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><input name="notes" placeholder="Comentario" aria-label="Comentario">
        <button class="btn soft" type="submit">Registrar</button></form>
      ${scores.length ? `<p class="small">Media: <strong>${(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)}</strong> · Último: <strong>${scores[0]}</strong></p>` : ''}
      ${mocks.length ? `<div class="list">${mocks.map((m) => `<div class="row"><span class="time-pill">${fmtShort(m.date)}</span><span class="row-main"><span class="row-title">${m.score ? `Nota: ${esc(m.score)}` : 'Simulacro'}${m.topicId ? ` · ${esc(store.get('topics', m.topicId)?.name || '')}` : ''}</span>${m.notes ? `<span class="row-meta">${esc(m.notes)}</span>` : ''}</span>
        <button class="icon-btn sm" data-act="mock.del" data-id="${m.id}" aria-label="Borrar">${svg('trash')}</button></div>`).join('')}</div>` : '<p class="muted">Aún no has registrado simulacros.</p>'}`;
  }
  return `
    <header class="page-head"><div><p class="eyebrow"><a href="#/estudio">Estudio</a></p><h1 style="color:${esc(s.color)}">${esc(s.name)}</h1></div>
      <button class="icon-btn" data-act="subj.edit" data-id="${s.id}" aria-label="Editar">${svg('edit')}</button></header>
    <section class="card study-summary" style="--sc:${esc(s.color)}">
      ${st.daysLeft !== null ? `<div class="countdown-big"><strong>${Math.max(0, st.daysLeft)}</strong><span>${st.daysLeft === 1 ? 'día' : 'días'} para el examen${s.examDate ? ` (${fmtDate(s.examDate, { day: 'numeric', month: 'long' })}${s.examTime ? `, ${s.examTime}` : ''})` : ''}</span></div>` : '<p class="muted small">Sin fecha de examen. <button class="link" data-act="subj.edit" data-id="' + s.id + '">Añadir</button></p>'}
      ${bar(st.pct)}
      <p class="small">${st.done} de ${st.total} temas estudiados${st.remaining ? ` · quedan ${st.remaining}` : st.total ? ' · ¡todo visto!' : ''}</p>
      ${st.pace ? `<p class="pace">Ritmo necesario: <strong>${st.pace.toFixed(1)} temas/semana</strong> <span class="muted small">(${st.paceNote})</span></p>` : ''}
    </section>
    ${only ? '' : tabs([{ id: 'temas', label: 'Temas' }, { id: 'horario', label: 'Horario' }, { id: 'repasos', label: 'Repasos' }, { id: 'simulacros', label: 'Simulacros' }], tab, 'study.tab')}
    <div class="tab-body">${body}</div>`;
}

const __default = {
  title: 'Estudio',
  render({ params }) {
    if (!params[0]) return list();
    const s = store.get('subjects', params[0]);
    if (!s) return list();
    return detail(s, params[1] || 'temas');
  },
};

const curSubject = () => location.hash.split('/')[2];

reg({
  'subj.new'() { subjectEditor(null, !curSubject() && globalThis.__opo.view() === 'opo'); },
  'opo.new'() { subjectEditor(null, true); },
  'subj.edit'(el) { subjectEditor(store.get('subjects', el.dataset.id)); },
  'study.tab'(el) { location.hash = `#/estudio/${curSubject()}/${el.dataset.v}`; },
  'study.paste'(el) {
    const sid = el.dataset.id;
    openSheet({
      title: 'Pegar temario',
      body: `<p class="muted small">Pega el índice o temario completo. Cada línea será un tema.</p>
        <textarea name="text" rows="10" placeholder="Tema 1. Introducción&#10;Tema 2. …" autofocus></textarea>`,
      submit: 'Crear temas',
      onSubmit(o) {
        const lines = (o.text || '').split(/\r?\n/).map((l) => l.replace(/^\s*[-•*·]\s*/, '').trim()).filter((l) => l.length > 1);
        if (!lines.length) return false;
        if (store.get('subjects', sid)?.opo) { setTimeout(() => globalThis.__opo.cross(sid, lines.map((name) => ({ name, data: {} }))), 60); return; }
        const start = store.count('topics', (t) => t.subjectId === sid);
        lines.forEach((name, i) => store.put('topics', { subjectId: sid, name, order: start + i, studied: false }));
        toast(`${plural(lines.length, 'tema creado', 'temas creados')}.`, { emoji: '📚' });
      },
    });
  },
  'topic.edit'(el) {
    const t = store.get('topics', el.dataset.id);
    const O = globalThis.__opo, list = t.opos?.length ? O.opos() : [];
    const others = list.length ? O.topics().filter((x) => x.id !== t.id) : [];
    const crossBody = list.length ? `<fieldset class="op-in"><legend>Oposiciones que lo tienen</legend>${list.map((s) => `<label>${esc(s.name)}<select name="in_${s.id}"><option value="">No</option><option value="si" ${t.opos.includes(s.id) && !(t.part || []).includes(s.id) ? 'selected' : ''}>Sí</option><option value="parte" ${(t.part || []).includes(s.id) ? 'selected' : ''}>En parte</option></select></label>`).join('')}</fieldset>
      ${others.length ? field('Es el mismo tema que… (se juntan en uno)', `<select name="same"><option value="">—</option>${others.map((x) => `<option value="${x.id}">${esc(x.name)} (${esc(O.names(x))})</option>`).join('')}</select>`) : ''}` : '';
    openSheet({
      title: 'Tema',
      body: field('Nombre', `<input name="name" value="${esc(t.name)}" required>`) + field('Peso en el examen (% o puntos)', `<input name="weight" inputmode="decimal" value="${esc(t.weight || '')}">`) + field('¿Cómo lo llevas?', m_ui.chips('level', LV.map(([v, l]) => ({ v, l })), t.level || '')) + m_ui.toggle('prio', 'Tema prioritario ⭐', t.prio) + crossBody,
      footer: '<button type="button" class="btn ghost danger-text" data-act="topic.del">Borrar tema</button>',
      onAction(act) {
        if (act === 'topic.del') { removeFutureReviews(t.id); store.del('topics', t.id); closeSheet(); toast('Tema borrado.'); return true; }
        return false;
      },
      onSubmit(o) {
        if (!o.name) return false;
        const data = { name: o.name, weight: num(o.weight) || '', level: o.level || '', prio: !!o.prio };
        if (list.length) {
          data.opos = list.filter((s) => o[`in_${s.id}`]).map((s) => s.id);
          if (!data.opos.length) { toast('Tiene que estar en alguna oposición.'); return false; }
          data.part = list.filter((s) => o[`in_${s.id}`] === 'parte').map((s) => s.id);
          if (!data.opos.includes(t.subjectId)) data.subjectId = data.opos[0];
        }
        const up = store.patch('topics', t.id, data), other = o.same && store.get('topics', o.same);
        if (other) { O.merge(up, other); toast('Juntados en un solo tema.'); }
      },
    });
  },
  'slot.del'(el) {
    const s = store.get('subjects', el.dataset.id);
    const slots = [...(s.slots || [])];
    slots.splice(Number(el.dataset.i), 1);
    store.patch('subjects', s.id, { slots });
  },
  'review.done'(el) {
    store.patch('reviews', el.dataset.id, { done: true });
    const t = store.get('tasks', `rev-${el.dataset.id}`);
    if (t && t.status === 'todo') store.patch('tasks', t.id, { status: 'done', doneAt: Date.now(), doneDate: today() });
    toast('Repaso hecho. ¡Tu memoria te lo agradece!', { emoji: '🔁' });
  },
  'mock.del'(el) { store.del('mocks', el.dataset.id); },
});

regChange({
  'topic.studied'(el) {
    const t = store.get('topics', el.dataset.id);
    if (!t) return;
    if (el.checked) {
      const up = store.patch('topics', t.id, { studied: true, studiedAt: today() });
      createReviews(up);
      spreadReviews();
      toast('¡Tema estudiado! Repasos programados.', { emoji: '📚' });
    } else {
      store.patch('topics', t.id, { studied: false, studiedAt: null });
      removeFutureReviews(t.id);
    }
  },
});

regSubmit({
  'topic.add'(o, form) {
    if (!o.name) return;
    const sid = form.dataset.id;
    if (store.get('subjects', sid)?.opo) globalThis.__opo.newTopic(o.name, sid);
    else store.put('topics', { subjectId: sid, name: o.name, order: store.count('topics', (t) => t.subjectId === sid), studied: false });
    form.reset();
  },
  'slot.add'(o, form) {
    if (toMin(o.end) <= toMin(o.start)) { toast('La hora de fin debe ser posterior.'); return; }
    const s = store.get('subjects', form.dataset.id);
    store.patch('subjects', s.id, { slots: [...(s.slots || []), { wd: Number(o.wd), start: o.start, end: o.end }] });
    toast('Sesión añadida al horario.', { emoji: '🗓️' });
  },
  'mock.add'(o, form) {
    store.put('mocks', { subjectId: form.dataset.id, date: o.date || today(), score: o.score, notes: o.notes, topicId: o.topicId || '' });
    toast('Simulacro registrado. ¡Cada uno suma!', { emoji: '📝' });
  },
});
return { default: __default, uid };
})();

