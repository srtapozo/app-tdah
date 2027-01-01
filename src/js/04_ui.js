// ===== js/ui.js =====
const m_ui = (() => {
const { esc, fmtOffset, WEEK_ORDER, DAYS_SHORT, uid, clamp } = m_utils;
const { store: __st } = m_store;
const { svg } = m_icons;
// Componentes de interfaz reutilizables: hojas (modales), avisos tipo toast, editores, chips...



// ---------- Registro de acciones (delegación de eventos) ----------
const actions = {};      // click -> data-act
const changes = {};      // change -> data-change
const submits = {};      // submit -> data-submit
const reg = (o) => Object.assign(actions, o);
const regChange = (o) => Object.assign(changes, o);
const regSubmit = (o) => Object.assign(submits, o);

function formData(form) {
  const o = {};
  for (const [k, v] of new FormData(form).entries()) {
    if (k.endsWith('[]')) (o[k.slice(0, -2)] ||= []).push(v);
    else o[k] = typeof v === 'string' ? v.trim() : v;
  }
  return o;
}

// ---------- Hoja inferior (modal) ----------
let current = null;
function openSheet({ title, body, submit = 'Guardar', onSubmit, onAction, footer = '', size = '', onOpen }) {
  const root = document.getElementById('sheet-root');
  root.innerHTML = `
    <div class="sheet-backdrop" data-act="sheet.close"></div>
    <form class="sheet ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate autocomplete="off">
      <header class="sheet-head">
        <h2>${esc(title)}</h2>
        <button type="button" class="icon-btn" data-act="sheet.close" aria-label="Cerrar">${svg('x')}</button>
      </header>
      <div class="sheet-body">${body}</div>
      ${onSubmit || footer ? `<footer class="sheet-foot">${footer}${onSubmit ? `<button class="btn primary" type="submit">${esc(submit)}</button>` : ''}</footer>` : ''}
    </form>`;
  root.classList.add('open');
  document.body.classList.add('sheet-open');
  const form = root.querySelector('form');
  current = { onAction, form };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!onSubmit) return;
    const res = onSubmit(formData(form), form);
    if (res !== false) closeSheet();
  });
  const first = form.querySelector('[autofocus]');
  if (first) setTimeout(() => first.focus(), 60);
  onOpen?.(form);
  return form;
}
function closeSheet() {
  const root = document.getElementById('sheet-root');
  root.classList.remove('open');
  root.innerHTML = '';
  document.body.classList.remove('sheet-open');
  current = null;
}
const sheetHandles = (act, el, ev) => current?.onAction?.(act, el, ev, current.form) === true;
const isSheetOpen = () => !!current;

function confirmSheet(text, { ok = 'Sí', cancel = 'Cancelar', danger = false, title = '¿Seguro?' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    openSheet({
      title,
      body: `<p class="lead">${esc(text)}</p>`,
      footer: `<button type="button" class="btn ghost" data-act="sheet.close">${esc(cancel)}</button>
               <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-act="confirm.ok">${esc(ok)}</button>`,
      onAction(act) {
        if (act === 'confirm.ok') { done = true; closeSheet(); resolve(true); return true; }
        if (act === 'sheet.close') { closeSheet(); if (!done) resolve(false); return true; }
        return false;
      },
    });
  });
}

// ---------- Toast ----------
let toastTimer;
function toast(text, { undo, ms = 3800, emoji = '' } = {}) {
  const el = document.getElementById('toast');
  clearTimeout(toastTimer);
  el.innerHTML = `<span>${emoji ? `<span class="toast-emoji">${emoji}</span>` : ''}${esc(text)}</span>${undo ? '<button type="button" class="toast-undo">Deshacer</button>' : ''}`;
  el.classList.add('show');
  if (undo) {
    el.querySelector('.toast-undo').onclick = () => { undo(); el.classList.remove('show'); };
  }
  toastTimer = setTimeout(() => el.classList.remove('show'), undo ? ms + 2000 : ms);
}

function buzz(pattern = 18) { try { navigator.vibrate?.(pattern); } catch {} }

// ---------- Piezas pequeñas ----------
const empty = (emoji, text, extra = '') =>
  `<div class="empty"><div class="empty-art" aria-hidden="true">${globalThis.__emptyArt?.() || emoji}</div><p>${esc(text)}</p>${extra}</div>`;

const bar = (pct, cls = '') =>
  `<div class="bar ${cls}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${clamp(pct, 0, 100)}%"></span></div>`;

function tabs(items, active, act) {
  return `<div class="seg" role="tablist">${items.map((t) =>
    `<button type="button" role="tab" class="${t.id === active ? 'on' : ''}" aria-selected="${t.id === active}" data-act="${act}" data-v="${t.id}">${String(t.label).replace(/^[^\p{L}\p{N}<]+/u, '')}</button>`).join('')}</div>`;
}

// Chips tipo radio (una opción) o checkbox (varias si multi)
function chips(name, options, value, { multi = false } = {}) {
  const vals = multi ? (value || []).map(String) : [String(value ?? '')];
  return `<div class="chips">${options.map((o) => {
    const v = String(o.v);
    const on = vals.includes(v);
    return `<label class="chip"><input type="${multi ? 'checkbox' : 'radio'}" name="${name}${multi ? '[]' : ''}" value="${esc(v)}" ${on ? 'checked' : ''}><span>${o.l}</span></label>`;
  }).join('')}</div>`;
}

function weekdayPicker(name, selected = []) {
  return chips(name, WEEK_ORDER.map((d) => ({ v: d, l: DAYS_SHORT[d] })), selected.map(String), { multi: true });
}

const FREQS = [{ v: 1, l: 'Diaria' }, { v: 7, l: 'Semanal' }, { v: 14, l: '2 semanas' }, { v: 30, l: 'Mensual' }, { v: 'other', l: 'Otro' }, { v: 'weekdays', l: 'Días concretos' }];
function repeatField(mode, every, days, extra = []) {
  const n = Number(every) || 7;
  const sel = mode === 'weekdays' || mode === 'once' ? mode : [1, 7, 14, 30].includes(n) ? n : 'other';
  const btn = (d, t, l) => `<button type="button" class="btn soft" aria-label="${l}" onclick="this.parentNode.querySelector('input').${d}()">${t}</button>`;
  return `<div class="rep"><div class="freq">${field('¿Cada cuánto?', chips('freq', [...extra, ...FREQS], sel))}</div>
    <div class="rep-other">${field('Cada', `<div class="stepper">${btn('stepDown', '−', 'Menos días')}<input type="number" name="nOther" min="1" max="365" value="${n}" aria-label="Número de días">${btn('stepUp', '+', 'Más días')}<span>días</span></div>`)}</div>
    <div class="rep-days">${field('Días concretos', weekdayPicker('days', days || []))}</div></div>`;
}

const field = (label, input, hint = '') =>
  `<div class="field"><label>${label}</label>${input}${hint ? `<small class="hint">${hint}</small>` : ''}</div>`;

const toggle = (name, label, checked, hint = '') =>
  `<label class="toggle"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;

// ---------- Editor de avisos (hasta 5 por elemento, como mucho 3 meses antes) ----------
const REM_UNITS = [[1, 'minutos'], [60, 'horas'], [1440, 'días'], [10080, 'semanas']];
const REM_MAX = 92 * 1440;
function remRow(v) {
  const min = Math.max(0, Number(v) || 0), unit = min ? [10080, 1440, 60, 1].find((u) => min % u === 0) || 1 : 1;
  return `<div class="rem-row">${svg('bell')}<input type="number" name="remn[]" min="0" step="1" inputmode="numeric" value="${min / unit}" aria-label="Cantidad">
    <select name="remu[]" aria-label="Unidad">${REM_UNITS.map(([u, l]) => `<option value="${u}" ${u === unit ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="rem-before">antes</span>
    <button type="button" class="icon-btn sm" data-act="rem.del" aria-label="Quitar aviso">${svg('x')}</button></div>`;
}
function reminderEditor(list = [], { label = 'Avisos', hint = '' } = {}) {
  return `<div class="field"><label>${label} <small class="muted">(hasta 5)</small></label>
    <div class="rem-editor">${list.slice(0, 5).map(remRow).join('')}
      <button type="button" class="btn ghost sm add-rem" data-act="rem.add" ${list.length >= 5 ? 'hidden' : ''}>+ Añadir aviso</button>
    </div><small class="hint">${hint ? `${hint} ` : ''}0 = en el momento. Como mucho, 3 meses antes.</small></div>`;
}
const remMin = (n, u) => Math.min(REM_MAX, Math.max(0, Math.round((Number(n) || 0) * (Number(u) || 1))));
const readReminders = (o) => [...new Set((o.remn || []).map((n, i) => (String(n).trim() === '' ? null : remMin(n, o.remu?.[i]))).filter((x) => x !== null))].sort((a, b) => b - a).slice(0, 5);

reg({
  'rem.add'(el) {
    const ed = el.closest('.rem-editor');
    const used = [...ed.querySelectorAll('.rem-row')].map((r) => remMin(r.querySelector('input').value, r.querySelector('select').value));
    const next = [10, 60, 1440, 30, 0, 120, 2880].find((o) => !used.includes(o)) ?? 15;
    el.insertAdjacentHTML('beforebegin', remRow(next));
    if (ed.querySelectorAll('.rem-row').length >= 5) el.hidden = true;
  },
  'rem.del'(el) {
    const ed = el.closest('.rem-editor');
    el.closest('.rem-row').remove();
    ed.querySelector('.add-rem').hidden = false;
  },
});
// Si se pasan de 3 meses, se recorta a la vista
document.addEventListener('change', (e) => {
  const row = e.target.closest?.('.rem-row'); if (!row) return;
  const n = row.querySelector('input'), u = Number(row.querySelector('select').value);
  if (n.value !== '' && Number(n.value) * u > REM_MAX) { n.value = Math.floor(REM_MAX / u); toast('Como mucho, 3 meses antes.'); }
  else if (Number(n.value) < 0) n.value = 0;
});

// ---------- Editor de micropasos + biblioteca de reglas por palabras clave ----------
const STEP_IDEAS = ['Abrir el documento', 'Reunir lo que necesito', 'Hacer solo 2 minutos', 'Escribir la primera frase', 'Poner un temporizador de 5 min', 'Despejar la mesa', 'Leer lo que hay', 'Hacer una lista rápida'];
const STEP_RULES = [
  { id: 'msg', e: '✉️', name: 'Responder mensajes y correos', kw: ['correo', 'email', 'mail', 'mensaje', 'whatsapp', 'wasap', 'telegram', 'contestar', 'responder'], steps: ['Abrir la app correspondiente', 'Leerlo entero', 'Escribir 3 frases', 'Enviar'] },
  { id: 'call', e: '📞', name: 'Llamadas', kw: ['llamar', 'llamada', 'teléfono', 'pedir cita'], steps: ['Buscar el número', 'Apuntar 2 cosas que quiero decir', 'Llamar', 'Apuntar lo acordado'] },
  { id: 'clean', e: '🧹', name: 'Limpieza', kw: ['limpiar', 'limpieza', 'ordenar', 'recoger', 'fregar', 'barrer', 'aspirar', 'baño'], steps: ['Poner música', 'Elegir UN solo rincón', 'Temporizador de 10 min', 'Tirar lo que sobre'] },
  { id: 'laundry', e: '🧺', name: 'Colada', kw: ['lavadora', 'colada', 'ropa', 'tender', 'planchar'], steps: ['Meter la ropa y poner el programa', 'Poner alarma para tender', 'Tender', 'Doblar y guardar'] },
  { id: 'shop', e: '🛒', name: 'Compra', kw: ['comprar', 'súper', 'supermercado', 'lista de la compra'], steps: ['Mirar la despensa', 'Escribir la lista', 'Coger bolsas y cartera', 'Guardar lo comprado'] },
  { id: 'cook', e: '🍳', name: 'Cocinar', kw: ['cocinar', 'cena', 'receta', 'preparar comida'], steps: ['Elegir qué hacer', 'Sacar los ingredientes', 'Cocinar', 'Recoger la cocina'] },
  { id: 'study', e: '📚', name: 'Estudio', kw: ['estudiar', 'repasar', 'tema', 'apuntes', 'examen', 'asignatura'], steps: ['Despejar la mesa', 'Abrir el tema', 'Leer solo un apartado', 'Resumir en 5 líneas', 'Preguntarme 3 cosas'] },
  { id: 'write', e: '✍️', name: 'Escritura', kw: ['escribir', 'redactar', 'capítulo', 'informe', 'carta', 'artículo'], steps: ['Abrir el documento', 'Escribir la primera frase, aunque sea mala', 'Esquema de 3 puntos', 'Escribir 10 min sin corregir'] },
  { id: 'paper', e: '🗂️', name: 'Papeleo', kw: ['factura', 'gestoría', 'trámite', 'formulario', 'papeles', 'hacienda', 'renovar'], steps: ['Reunir los papeles', 'Abrir la web o el documento', 'Rellenar lo fácil primero', 'Enviar y guardar el justificante'] },
  { id: 'pay', e: '💶', name: 'Pagos', kw: ['pagar', 'recibo', 'transferencia', 'presupuesto', 'bizum'], steps: ['Abrir la app o web del banco', 'Revisar el importe', 'Pagar', 'Guardar el justificante'] },
  { id: 'health', e: '🩺', name: 'Salud', kw: ['médico', 'dentista', 'analítica', 'revisión', 'farmacia'], steps: ['Apuntar qué quiero contar o preguntar', 'Reservar cita', 'Apuntarla en la Agenda', 'Dejar los documentos a mano'] },
  { id: 'shower', e: '🚿', name: 'Ducha', kw: ['ducha', 'ducharme', 'ducharse', 'lavarme el pelo'], steps: ['Preparar ropa y toalla', 'Poner música', 'Entrar', 'Salir y vestirme'] },
  { id: 'sport', e: '🏃', name: 'Ejercicio', kw: ['ejercicio', 'entrenar', 'gimnasio', 'correr', 'yoga', 'estiramientos'], steps: ['Ponerme la ropa de deporte', 'Preparar agua', 'Hacer solo 5 minutos', 'Decidir si sigo'] },
  { id: 'trip', e: '🧳', name: 'Viaje', kw: ['viaje', 'maleta', 'vuelo', 'reserva', 'hotel'], steps: ['Revisar requisitos y documentos', 'Lista de imprescindibles', 'Reservar o confirmar', 'Preparar la maleta por categorías'] },
  { id: 'meet', e: '🎤', name: 'Reunión', kw: ['reunión', 'presentación', 'exposición', 'entrevista'], steps: ['Escribir 3 ideas clave', 'Preparar lo que necesito', 'Ensayar una vez', 'Revisar hora y lugar'] },
  { id: 'proj', e: '🎯', name: 'Proyecto', kw: ['proyecto', 'planificar', 'organizar'], steps: ['Escribir el objetivo en una frase', 'Listar todo lo que se me ocurra', 'Elegir el primer paso', 'Ponerle fecha'] },
];
const stNorm = (s) => String(s || '').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'ñ');
const ST_SUF = ['aciones', 'acion', 'ando', 'iendo', 'amos', 'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida', 'ar', 'er', 'ir', 'os', 'as', 'es', 'o', 'a', 'e', 's'];
function stStem(w) { for (const s of ST_SUF) if (w.length - s.length >= 3 && w.endsWith(s)) return w.slice(0, -s.length); return w; }
const stToks = (s) => stNorm(s).split(/[^a-z0-9ñ]+/).filter(Boolean).map(stStem);
const stepLib = () => ({ on: true, mode: 'one', off: [], edits: {}, custom: [], ...(__st.getLocal('stepLib', {}) || {}) });
const setStepLib = (p) => __st.setLocal('stepLib', { ...stepLib(), ...p });
// Reglas activas (las originales con tus cambios + las tuyas, sin las desactivadas)
function allStepRules() {
  const l = stepLib();
  return [...STEP_RULES.map((r) => ({ ...r, ...(l.edits[r.id] || {}), builtin: true, on: !l.off.includes(r.id) })), ...l.custom.map((r) => ({ ...r, builtin: false, on: !l.off.includes(r.id) }))];
}
// Devuelve { texts, generic }: pasos sugeridos para un título (los que ya existen se quitan)
function suggestSteps(title, have = []) {
  const toks = stToks(title);
  const hits = [];
  for (const r of allStepRules()) {
    if (!r.on) continue;
    let n = 0;
    for (const k of r.kw || []) {
      const ks = stToks(k);
      if (!ks.length) continue;
      for (let i = 0; i + ks.length <= toks.length; i++) if (ks.every((x, j) => toks[i + j] === x)) { n++; break; }
    }
    if (n) hits.push({ r, n });
  }
  hits.sort((a, b) => b.n - a.n);
  let texts = [];
  if (hits.length) for (const h of hits.slice(0, 2)) for (const t of h.r.steps || []) if (!texts.includes(t)) texts.push(t);
  const generic = !texts.length;
  if (generic) texts = [...STEP_IDEAS];
  const h = new Set(have.map(stNorm));
  return { texts: texts.slice(0, 8).filter((t) => !h.has(stNorm(t))), generic };
}
function ideasHtml(title, have = [], { act = 'step.idea', allAct = 'step.all' } = {}) {
  if (!stepLib().on) return '';
  const { texts, generic } = suggestSteps(title, have);
  if (!texts.length) return '';
  const l = stepLib();
  const head = `<small class="muted">${generic ? 'Ideas para empezar' : 'Sugeridos para esta tarea'}</small>`;
  if (l.mode === 'all') return `${head}<button type="button" class="btn soft sm" data-act="${allAct}" data-texts="${esc(JSON.stringify(texts))}">➕ Añadir los ${texts.length} pasos</button><ul class="ideas-list">${texts.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  return `${head}<div class="chips ideas">${texts.map((t) => `<button type="button" class="chip-btn" data-act="${act}" data-text="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
}
function stepRow(s) {
  const prog = !!(s.day || s.time);
  const lab = prog ? ` ${s.day ? esc(s.day.slice(8, 10) + '/' + s.day.slice(5, 7)) : ''}${s.time ? ' ' + esc(s.time) : ''}` : '';
  return `<div class="step-row"><input type="hidden" name="stepId[]" value="${esc(s.id)}"><input type="hidden" name="stepDone[]" value="${s.done ? 1 : 0}">
    <button type="button" class="step-grip" aria-label="Arrastrar para reordenar" title="Arrastrar">⋮⋮</button>
    <input type="checkbox" class="step-chk" aria-label="Paso hecho" ${s.done ? 'checked' : ''}>
    <input type="text" name="step[]" value="${esc(s.text)}" placeholder="Ej.: abrir el documento" aria-label="Micropaso">
    <button type="button" class="btn ghost sm step-prog-btn ${prog ? 'on' : ''}" data-act="step.prog" aria-label="Programar paso">📅${lab}</button>
    <button type="button" class="icon-btn sm step-mv" data-act="step.up" aria-label="Subir paso">▲</button><button type="button" class="icon-btn sm step-mv" data-act="step.down" aria-label="Bajar paso">▼</button>
    <button type="button" class="icon-btn sm" data-act="step.del" aria-label="Quitar paso">${svg('x')}</button>
    <div class="step-prog" ${prog ? '' : 'hidden'}>
      <input type="date" name="stepDay[]" value="${esc(s.day || '')}" aria-label="Día del paso"><input type="time" name="stepTime[]" value="${esc(s.time || '')}" aria-label="Hora del paso">
    </div></div>`;
}
function stepsEditor(steps = [], title = '') {
  return `<div class="field"><label>Micropasos <small class="muted">(pasos tan pequeños que den risa)</small></label>
    <div class="steps-editor">${steps.map(stepRow).join('')}
      <button type="button" class="btn ghost sm" data-act="step.add">+ Añadir paso</button>
      <div class="ideas-wrap">${ideasHtml(title, steps.map((x) => x.text))}</div>
    </div></div>`;
}
function readSteps(o, prev = []) {
  const out = [];
  const fall = o.date || new Date().toISOString().slice(0, 10);
  (o.step || []).forEach((text, i) => {
    if (!text || !text.trim()) return;
    const id = o.stepId?.[i] || uid();
    const st = { ...(prev.find((x) => x.id === id) || {}), id, text: text.trim(), done: o.stepDone?.[i] === '1' };
    let day = o.stepDay?.[i] || '';
    const time = o.stepTime?.[i] || '';
    if (time && !day) day = fall;
    if (day) st.day = day; else delete st.day;
    if (time) st.time = time; else delete st.time;
    delete st.alert;
    out.push(st);
  });
  return out;
}
function refreshIdeas(form) {
  const w = form?.querySelector('.ideas-wrap');
  if (!w) return;
  const have = [...form.querySelectorAll('input[name="step[]"]')].map((i) => i.value).filter((v) => v.trim());
  w.innerHTML = ideasHtml(form.querySelector('[name=title]')?.value || '', have);
}
function addStepRow(ed, text) {
  const empty = [...ed.querySelectorAll('input[name="step[]"]')].find((i) => !i.value.trim());
  if (empty) empty.value = text;
  else ed.querySelector('[data-act="step.add"]').insertAdjacentHTML('beforebegin', stepRow({ id: uid(), text }));
}
reg({
  'step.add'(el) {
    el.insertAdjacentHTML('beforebegin', stepRow({ id: uid(), text: '' }));
    el.previousElementSibling.querySelector('input[type=text]').focus();
  },
  'step.idea'(el) { const ed = el.closest('.steps-editor'); addStepRow(ed, el.dataset.text); refreshIdeas(el.closest('form')); },
  'step.all'(el) { const ed = el.closest('.steps-editor'); let l = []; try { l = JSON.parse(el.dataset.texts); } catch {} l.forEach((t) => addStepRow(ed, t)); refreshIdeas(el.closest('form')); },
  'step.del'(el) { const f = el.closest('form'); el.closest('.step-row').remove(); refreshIdeas(f); },
  'step.up'(el) { const r = el.closest('.step-row'), p = r.previousElementSibling; if (p && p.classList.contains('step-row')) p.before(r); },
  'step.down'(el) { const r = el.closest('.step-row'), n = r.nextElementSibling; if (n && n.classList.contains('step-row')) n.after(r); },
  'step.prog'(el) { const p = el.closest('.step-row').querySelector('.step-prog'); p.hidden = !p.hidden; },
});
function stepLabelSync(row) {
  const d = row.querySelector('[name="stepDay[]"]').value, t = row.querySelector('[name="stepTime[]"]').value, b = row.querySelector('.step-prog-btn');
  b.classList.toggle('on', !!(d || t));
  b.textContent = `📅${d ? ` ${d.slice(8, 10)}/${d.slice(5, 7)}` : ''}${t ? ` ${t}` : ''}`;
}
document.addEventListener('change', (e) => {
  const row = e.target.closest?.('.step-row');
  if (!row) return;
  if (e.target.matches('.step-chk')) row.querySelector('[name="stepDone[]"]').value = e.target.checked ? '1' : '0';
  else if (e.target.matches('.step-al-chk')) row.querySelector('[name="stepAlert[]"]').value = e.target.checked ? '1' : '0';
  else stepLabelSync(row);
});
document.addEventListener('input', (e) => {
  if (e.target.matches?.('input[name=title]') && e.target.closest('form')?.querySelector('.steps-editor')) {
    clearTimeout(refreshIdeas.t);
    const f = e.target.closest('form');
    refreshIdeas.t = setTimeout(() => refreshIdeas(f), 250);
  } else if (e.target.matches?.('input[name="step[]"]')) {
    const f = e.target.closest('form');
    clearTimeout(refreshIdeas.t);
    refreshIdeas.t = setTimeout(() => refreshIdeas(f), 400);
  }
});

// Lee un archivo como texto
const readFileText = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = rej;
  r.readAsText(file);
});

// Comprime una imagen a JPEG (para fondos personalizados)
function compressImage(file, maxSide = 1400, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', quality));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function download(filename, text, type = 'application/json') {
  if (MOVIL) { m_movil.save(filename, new Blob([text], { type })).then((ok) => toast(ok ? 'Guardado en Descargas.' : 'No se ha podido guardar.')); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
return { actions, changes, submits, reg, regChange, regSubmit, formData, openSheet, closeSheet, sheetHandles, isSheetOpen, confirmSheet, toast, buzz, empty, bar, tabs, chips, weekdayPicker, repeatField, field, toggle, reminderEditor, readReminders, STEP_IDEAS, STEP_RULES, stepLib, setStepLib, allStepRules, suggestSteps, ideasHtml, stepsEditor, readSteps, readFileText, compressImage, download };
})();

