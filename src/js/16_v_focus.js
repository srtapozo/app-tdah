// ===== js/views/focus.js =====
const m_views_focus = (() => {
const { store } = m_store;
const { esc, today, fmtDur, fmtClock, fromMin, nowMin, pick, uid } = m_utils;
const { tasksOn, overdueTasks, inboxTasks, day, completeTask } = m_core;
const { reg, regSubmit, toast, bar, ideasHtml, stepLib } = m_ui;
let __sug = null;
const { svg } = m_icons;
const { msg } = m_messages;
const { chime, showNow } = m_notify;
const { regChange } = m_ui;
// Modo Enfoque: un solo paso a la vez, temporizador visual y bloques extra de 5 minutos.








const S = () => store.getLocal('focus', null);
const setS = (s, opts) => store.setLocal('focus', s, opts);
const remaining = (s) => (s.endsAt ? s.endsAt - Date.now() : s.left);

function startFocus(taskId, min, { houston = false, excluded = [] } = {}) {
  const total = Math.max(1, Number(min) || 15) * 60000;
  setS({ taskId, total, left: total, endsAt: Date.now() + total, startedAt: Date.now(), houston, excluded, ended: false, logged: 0 });
}

function logTime(s) {
  const elapsed = Math.max(0, s.total - Math.max(0, remaining(s)));
  const newMs = elapsed - (s.logged || 0);
  const t = store.get('tasks', s.taskId);
  if (t && newMs >= 30000) store.patch('tasks', t.id, { spent: (t.spent || 0) + Math.round(newMs / 60000) });
  return { ...s, logged: elapsed };
}

// Llamado cada segundo desde la app: detecta el final del tiempo aunque estés en otra pantalla
function checkFocus() {
  const s = S();
  if (!s || !s.endsAt || s.ended) return;
  if (remaining(s) <= 0) {
    setS({ ...s, ended: true, left: 0, endsAt: null });
    chime();
    try { navigator.vibrate?.([200, 100, 200]); } catch {}
    const t = store.get('tasks', s.taskId);
    if (document.hidden) showNow('⏰ Tiempo cumplido', `${t ? t.title + ' — ' : ''}${msg('timeUp')}`, `#/enfoque/${s.taskId}`, 'focus-end');
  }
}

// «Houston, tengo un problema»: tarea al azar y temporizador directo
function houston(excluded = []) {
  const dd = day();
  const low = dd.energy === 'baja' || dd.battery;
  const notEx = (t) => !excluded.includes(t.id);
  let pool = tasksOn(today()).filter(notEx);
  if (!pool.length) pool = overdueTasks().filter(notEx);
  if (!pool.length) pool = inboxTasks().filter(notEx);
  if (!pool.length && excluded.length) { toast('Ya no quedan más opciones. Puedes descansar o apuntar algo nuevo.', { emoji: '💛' }); return false; }
  if (!pool.length) { toast('No hay tareas pendientes. ¡Buen momento para respirar!', { emoji: '🫧' }); return false; }
  if (low) { const short = pool.filter((t) => !t.duration || t.duration <= 15); if (short.length) pool = short; }
  const t = pick(pool);
  const prev = S();
  if (prev && !prev.pending) logTime(prev); // guarda el tiempo de la sesión anterior
  const min = t.duration ? (low ? Math.min(t.duration, 10) : t.duration) : (low ? 10 : 15);
  // Solo PROPONE la tarea: el cronómetro no arranca (ni cuenta tiempo) hasta que se pulse «Empezar»
  const total = min * 60000;
  setS({ taskId: t.id, pending: true, houston: true, excluded: [...excluded, t.id], total, left: total, endsAt: null, startedAt: null, ended: false, logged: 0 });
  location.hash = `#/enfoque/${t.id}`;
  return true;
}

// Paso actual (uno solo, grande)
function stepNow(t) {
  const steps = t.steps || [];
  const cur = steps.find((x) => !x.done);
  const idx = steps.indexOf(cur);
  const next = idx >= 0 ? steps.slice(idx + 1).find((x) => !x.done) : null;
  if (!steps.length) return '';
  return `<section class="focus-step">
    ${cur ? `<p class="eyebrow">Ahora, solo esto</p>
      <p class="step-now">${esc(cur.text)}</p>
      <button class="btn soft" data-act="focus.stepDone" data-step="${cur.id}">${svg('check')} Paso hecho</button>
      ${next ? `<p class="muted small">Después: ${esc(next.text)}</p>` : ''}`
    : '<p class="step-now">¡Todos los pasos hechos! 🎉</p>'}
  </section>`;
}

// Desglosar en micropasos + lista completa
function stepsBlock(t) {
  const steps = t.steps || [];
  const doneN = steps.filter((x) => x.done).length;
  return `<section class="focus-break">
    ${!steps.length ? '<p class="muted small">¿Se te hace bola? Divide la tarea en pasos ridículamente pequeños.</p>' : ''}
    ${!steps.length && __sug !== t.id && stepLib().on ? '<button type="button" class="btn soft sm" data-act="focus.suggest">💡 ¿Sugerir pasos?</button>' : ''}
    ${__sug === t.id ? `<div class="ideas-wrap">${ideasHtml(t.title, steps.map((x) => x.text), { act: 'focus.sugAdd', allAct: 'focus.sugAll' })}</div>` : ''}
    <form class="capture slim" data-submit="focus.addStep">
      <input id="f-step" name="text" placeholder="Añadir micropaso (ej.: abrir el documento)" aria-label="Nuevo micropaso" autocomplete="off">
      <button class="btn soft" type="submit" aria-label="Añadir">${svg('plus')}</button>
    </form>
    ${steps.length ? `<details class="steps-all"><summary>${doneN} de ${steps.length} pasos</summary>
      <ul>${steps.map((x) => `<li><label class="check-line"><input type="checkbox" data-change="focus.stepToggle" data-step="${x.id}" ${x.done ? 'checked' : ''}> <span>${esc(x.text)}</span></label></li>`).join('')}</ul></details>` : ''}
  </section>`;
}

const __default = {
  title: 'Enfoque',
  render({ params }) {
    const t = store.get('tasks', params[0]);
    if (!t) return `<div class="empty"><p>Esta tarea ya no existe.</p><a class="btn" href="#/hoy">Volver a Hoy</a></div>`;
    const s = S();
    const sess = s && !s.pending ? s : null; // sesión real en marcha
    const pend = s && s.pending && s.taskId === t.id ? s : null; // propuesta de Houston aún sin empezar
    const top = `<div class="focus-top"><a href="#/hoy" class="btn ghost sm">${svg('left')} Salir</a><span class="muted small">Modo enfoque</span></div>`;
    const head = `<h1 class="focus-task">${t.emoji ? `${t.emoji} ` : ''}${esc(t.title)}</h1>`;

    if (sess && sess.taskId !== t.id) {
      const other = store.get('tasks', sess.taskId);
      return `<div class="focus-wrap">${top}${head}
        <div class="card"><p>Tienes otra sesión en marcha${other ? `: <strong>${esc(other.title)}</strong>` : ''}.</p>
        <div class="stack"><a class="btn soft" href="#/enfoque/${sess.taskId}">Volver a esa</a>
        <button class="btn primary" data-act="focus.switch" data-id="${t.id}">Cerrarla y empezar esta</button></div></div></div>`;
    }

    if (!sess) {
      const est = pend ? Math.max(1, Math.round(pend.total / 60000)) : Number(t.duration) || 15;
      const opts = [...new Set([5, 10, 15, 25, 45, est])].sort((a, b) => a - b);
      return `<div class="focus-wrap">${top}
        <p class="eyebrow">${pend ? globalThis.__greek() ? '🏛️ La Pitia te propone' : '🚀 Houston te propone' : 'Vamos a empezar'}</p>${head}
        <p class="muted">${pend ? 'El tiempo no cuenta hasta que pulses «Empezar ya». Si prefieres otra, cámbiala ahora sin culpa.' : msg('start')}</p>
        <button class="btn primary xl wide" data-act="focus.start" data-id="${t.id}" data-min="${est}">${svg('play')} Empezar ya · ${fmtDur(est)}</button>
        <p class="label">¿O prefieres otro tiempo?</p>
        <div class="chips">${opts.map((m) => `<button class="chip-btn" data-act="focus.start" data-id="${t.id}" data-min="${m}">${fmtDur(m)}</button>`).join('')}</div>
        <p class="muted small">Truco: comprométete solo a 5 minutos. Si sigues, genial; si no, también vale.</p>
        ${pend ? `<button class="btn ghost wide" data-act="focus.skip">🔀 Esta no. Proponme otra</button>
        <a class="btn ghost wide" href="#/hoy">Elegir yo otra tarea</a>` : ''}
        ${stepNow(t)}
        ${stepsBlock(t)}
      </div>`;
    }

    const rem = Math.max(0, remaining(s));
    const frac = s.total ? rem / s.total : 0;
    const running = !!s.endsAt;
    return `<div class="focus-wrap ${s.ended ? 'is-ended' : ''}">${top}${head}
      ${stepNow(t)}
      <section class="timer-box" aria-live="off">
        <div class="disk" id="f-disk" style="--deg:${frac * 360}deg"><div class="disk-center">
          <div id="f-time" class="timer-time">${fmtClock(rem)}</div>
          <div id="f-ends" class="muted small">${running ? `Terminas a las ${fromMin(nowMin() + Math.ceil(rem / 60000))}` : s.ended ? '¡Tiempo!' : 'En pausa'}</div>
        </div></div>
        <div class="time-bar" aria-hidden="true"><span id="f-bar" style="width:${frac * 100}%"></span>${Array.from({ length: Math.max(0, Math.floor(s.total / 300000) - 1) }, (_, i) => `<i style="left:${((i + 1) * 300000 / s.total) * 100}%"></i>`).join('')}</div>
        <div class="timer-legend"><span>Llevas <b id="f-elapsed">${fmtDur(Math.floor((s.total - rem) / 60000))}</b></span><span>de ${fmtDur(Math.round(s.total / 60000))}</span></div>
      </section>
      ${s.ended ? `<section class="timeup card">
        <p class="lead">${msg('timeUp')}</p>
        <div class="stack">
          <button class="btn primary" data-act="focus.add5">+5 minutos más</button>
          <button class="btn soft" data-act="focus.finish">${svg('check')} Terminé la tarea</button>
          <button class="btn ghost" data-act="focus.stop">Paro aquí (sin culpa)</button>
        </div></section>` : `
      <div class="focus-actions">
        <button class="btn soft" data-act="focus.toggle" id="f-toggle">${running ? `${svg('pause')} Pausa` : `${svg('play')} Seguir`}</button>
        <button class="btn soft" data-act="focus.add5">+5 min</button>
        <button class="btn primary" data-act="focus.finish">${svg('check')} Terminé</button>
        <button class="btn ghost" data-act="focus.stop">Parar aquí</button>
      </div>`}
      ${s.houston ? `<button class="btn ghost wide" data-act="focus.skip">🔀 Esta no. Pasar a otra sin culpa</button>` : ''}
      ${stepsBlock(t)}
    </div>`;
  },
  mount() {
    this.iv = setInterval(() => {
      const s = S();
      if (!s || !s.endsAt) return;
      const rem = Math.max(0, remaining(s));
      const frac = rem / s.total;
      const time = document.getElementById('f-time');
      if (time) time.textContent = fmtClock(rem);
      const disk = document.getElementById('f-disk');
      if (disk) disk.style.setProperty('--deg', `${frac * 360}deg`);
      const b = document.getElementById('f-bar');
      if (b) b.style.width = `${frac * 100}%`;
      const el = document.getElementById('f-elapsed');
      if (el) el.textContent = fmtDur(Math.floor((s.total - rem) / 60000));
    }, 250);
  },
  unmount() { clearInterval(this.iv); },
};

reg({
  'focus.start'(el) {
    const p = S();
    const keep = p && p.pending && p.taskId === el.dataset.id ? { houston: true, excluded: p.excluded || [] } : {};
    startFocus(el.dataset.id, el.dataset.min, keep); // aquí empieza a contar el tiempo
    toast(msg('start'), { emoji: '🚀' });
  },
  'focus.switch'(el) {
    const s = S();
    if (s) logTime(s);
    setS(null, { silent: true });
    startFocus(el.dataset.id, store.get('tasks', el.dataset.id)?.duration || 15);
  },
  'focus.toggle'() {
    const s = S();
    if (!s) return;
    if (s.endsAt) setS({ ...s, left: s.endsAt - Date.now(), endsAt: null });
    else setS({ ...s, endsAt: Date.now() + s.left });
  },
  'focus.add5'() {
    const s = S();
    if (!s) return;
    const add = 5 * 60000;
    if (s.ended) setS({ ...s, total: s.total + add, left: add, endsAt: Date.now() + add, ended: false });
    else if (s.endsAt) setS({ ...s, total: s.total + add, endsAt: s.endsAt + add });
    else setS({ ...s, total: s.total + add, left: s.left + add });
    toast('+5 minutos. Sin prisa.', { emoji: '⏱️' });
  },
  'focus.finish'() {
    const s = S();
    if (!s) return;
    logTime(s);
    setS(null, { silent: true });
    completeTask(s.taskId);
    location.hash = '#/hoy';
  },
  'focus.stop'() {
    const s = S();
    if (!s) return;
    logTime(s);
    setS(null, { silent: true });
    toast(msg('stop'), { emoji: '💛' });
    location.hash = '#/hoy';
  },
  'focus.skip'() {
    const s = S();
    const excluded = s?.excluded || [];
    if (s) logTime(s);
    setS(null, { silent: true });
    toast(msg('skip'), { emoji: '💛' });
    if (!houston(excluded)) location.hash = '#/rescate';
  },
  'focus.stepDone'(el) {
    const s = S();
    const id = s?.taskId || location.hash.split('/')[2];
    const t = store.get('tasks', id);
    if (!t) return;
    const steps = t.steps.map((x) => (x.id === el.dataset.step ? { ...x, done: true } : x));
    store.patch('tasks', t.id, { steps });
    try { navigator.vibrate?.(20); } catch {}
    toast(steps.every((x) => x.done) ? '¡Todos los pasos hechos! ¿La damos por terminada?' : msg('step'), { emoji: '👣' });
  },
});

regSubmit({
  'focus.addStep'(o, form) {
    if (!o.text) return;
    const id = location.hash.split('/')[2];
    const t = store.get('tasks', id);
    if (!t) return;
    store.patch('tasks', t.id, { steps: [...(t.steps || []), { id: uid(), text: o.text, done: false }] });
    form.reset();
  },
});


regChange({
  'focus.stepToggle'(el) {
    const id = location.hash.split('/')[2];
    const t = store.get('tasks', id);
    if (!t) return;
    store.patch('tasks', t.id, { steps: t.steps.map((x) => (x.id === el.dataset.step ? { ...x, done: el.checked } : x)) });
    m_core.afterSteps(t.id);
  },
});
reg({
  'focus.suggest'() { __sug = location.hash.split('/')[2]; store.emit({ ui: true }); },
  'focus.sugAdd'(el) { const t = store.get('tasks', location.hash.split('/')[2]); if (t) store.patch('tasks', t.id, { steps: [...(t.steps || []), { id: uid(), text: el.dataset.text, done: false }] }); },
  'focus.sugAll'(el) { const t = store.get('tasks', location.hash.split('/')[2]); let l = []; try { l = JSON.parse(el.dataset.texts); } catch {} if (t && l.length) store.patch('tasks', t.id, { steps: [...(t.steps || []), ...l.map((x) => ({ id: uid(), text: x, done: false }))] }); },
});
return { default: __default, bar, startFocus, checkFocus, houston };
})();

