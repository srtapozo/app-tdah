// ===== js/views/today.js =====
const m_views_today = (() => {
const { store, storageOK } = m_store;
const { ONE_FILE, esc, today, addDays, fmtDate, greeting, cap, fmtDur, toMin, nowMin, fmtUntil, at, fromMin, plural, fmtMoney, relDay } = m_utils;
const { todayPlan, overdueTasks, inboxTasks, doneOn, healthToday, upcomingPayments, itemsForDate, patchDay, hlogId, HEALTH_KINDS } = m_core;
const { reg, toast, openSheet, closeSheet, bar } = m_ui;
const { taskRow } = m_editors;
const { icon, svg } = m_icons;
const { msg } = m_messages;
const { loadSample } = m_sample;
const { requestPermission } = m_notify;
// Pantalla «Hoy» («Ahora toca»): una tarea grande, máximo 3 después, lo que quedó sin alertas.










const ENERGY = [
  { v: 'alta', e: '⚡', l: 'Alta' },
  { v: 'media', e: '🙂', l: 'Media' },
  { v: 'baja', e: '🔋', l: 'Ahorro de batería' },
];

function energyPicker(current) {
  return `<div class="energy" role="group" aria-label="Nivel de energía">
    ${ENERGY.map((x) => `<button type="button" class="energy-btn ${current === x.v ? 'on' : ''}" data-act="energy.set" data-v="${x.v}" aria-pressed="${current === x.v}"><span>${x.e}</span>${x.l}</button>`).join('')}
  </div>`;
}

function dayProgress() {
  const s = store.settings;
  const start = toMin(s.dayStart), end = toMin(s.dayEnd), n = nowMin();
  const pct = ((n - start) / Math.max(1, end - start)) * 100;
  const left = end - n;
  const txt = left > 0 ? `Quedan ~${fmtDur(Math.round(left / 15) * 15)} de día` : 'El día ya está terminando. Descansa.';
  return { pct, txt };
}

function welcome() {
  return `<section class="card welcome">
    <h2>Hola 👋</h2>
    <p>Esta app está para ayudarte, no para juzgarte. Aquí nada «se suspende»: las cosas se mueven, se sueltan o se hacen, y todo vale.</p>
    <div class="stack">
      <button class="btn primary" data-act="welcome.sample">✨ Probar con datos de ejemplo</button>
      <button class="btn soft" data-act="quick.capture">📥 Empezar apuntando algo</button>
      <button class="btn ghost" data-act="welcome.notif">🔔 Activar avisos</button>
    </div>
    ${ONE_FILE ? `<p class="small muted">${storageOK ? '🔒 Versión de prueba: lo que apuntes se guarda solo en este navegador.' : '⚠️ Este navegador no deja guardar datos: al cerrar la pestaña se perderá lo que apuntes.'}</p>` : ''}
  </section>`;
}

const __default = {
  title: 'Hoy',
  render() {
    const s = store.settings;
    const { now, rest, day: dd } = todayPlan();
    const lv = globalThis.__lvl?.(dd);
    const limit = lv === 'alta' ? 999 : (dd.battery ? 1 : 3);
    const after = rest.slice(0, limit);
    const hiddenN = rest.length - after.length;
    const overdue = overdueTasks();
    const inbox = inboxTasks();
    const done = doneOn(today());
    // Salud: solo la próxima toma pendiente de cada recordatorio (para no saturar)
    const healthAll = healthToday();
    const health = [];
    for (const x of healthAll) if (!x.done && !health.some((y) => y.h.id === x.h.id)) health.push(x);
    const healthDone = healthAll.filter((x) => x.done).length;
    const pays = upcomingPayments(3);
    const nm = nowMin();
    const stepsHoy = itemsForDate(today()).filter((i) => i.kind === 'step' && !i.done);
    const sharedHome = itemsForDate(today()).filter((i) => i.shared && !i.done);
    const timed = itemsForDate(today()).filter((i) => i.time && !['task', 'health', 'step'].includes(i.kind) && !i.shared && !i.done && toMin(i.time) + (i.duration || 0) >= nm);
    const prog = dayProgress();
    const isFresh = !store.all('tasks').length && !store.getLocal('welcomed');
    const saving = !!dd.battery; // En modo ahorro se oculta todo lo que no es esencial
    if (saving && globalThis.__basicHub) return globalThis.__basicHub(); // Modo básico: una sola pantalla
    const follow = store.all('followups', (f) => !f.done && f.date <= today())[0];
    // Modo básico: los mínimos de hoy son las tareas «Esencial» y las elegidas al activar el ahorro.
    // Directriz pendiente de ajustes propios: cuando existan configuraciones de mínimos, saldrán aquí solas.
    const isEss = (t) => t.basic || (dd.keep || []).includes(t.id);
    const essPend = [now, ...rest].filter((t) => t && isEss(t));
    const essDone = done.filter(isEss);
    const essTotal = essPend.length + essDone.length;
    const basicCard = !saving ? '' : dd.closed ? `<section class="now-card is-empty basic-card">
        <p class="eyebrow">Día cerrado por hoy</p>
        <h2 class="now-title">Hoy ya has hecho bastante</h2>
        <p class="muted">Descansar también es parte del plan. Mañana lo retomamos con calma.</p>
        ${dd.end ? `<p class="small">${endSummary(dd)}</p>` : `<div class="now-actions"><button class="btn soft" data-act="day.end">Contar cómo ha ido el día</button></div>`}
        <div class="now-actions"><button class="btn ghost sm" data-act="basic.reopen">Reabrir el día</button></div>
      </section>` : essPend.length ? `<section class="now-card basic-card">
        <p class="eyebrow">🔋 Modo básico · ${essDone.length} de ${essTotal} mínimos hechos</p>
        <h2 class="now-title">Solo lo esencial de hoy</h2>
        <div class="list">${essPend.map((t) => taskRow(t, { actions: `<button class="icon-btn sm" data-act="task.start" data-id="${t.id}" aria-label="Empezar">${svg('play')}</button>` })).join('')}</div>
        <p class="muted small">Cuando termines estos mínimos te propongo un anclaje o cerrar el día. Lo demás puede esperar.</p>
      </section>` : `<section class="now-card is-empty basic-card">
        <p class="eyebrow">🔋 Modo básico${essDone.length ? ' · mínimos hechos 💛' : ''}</p>
        <h2 class="now-title">${essDone.length ? 'Has terminado lo esencial' : 'Hoy basta con cuidarte'}</h2>
        <p class="muted">${essDone.length ? 'Ya has cumplido con lo mínimo. Ahora toca cuidarte: un anclaje o cerrar el día por hoy.' : 'Aún no tienes mínimos definidos. Marca tareas como «Esencial 🔋» (o elígelas al activar el ahorro) y saldrán aquí. Mientras, puedes anclarte o cerrar el día.'}</p>
        <div class="now-actions">
          <a class="btn primary" href="#/rescate/ancla">⚓ Hacer un anclaje</a>
          <button class="btn soft" data-act="basic.finish">🌙 Terminar el día por hoy</button>
        </div>
      </section>`;

    const nowCard = now ? (() => {
      const step = (now.steps || []).find((x) => !x.done);
      const meta = [];
      if (now.time) meta.push(`🕒 ${now.time}`);
      if (now.duration) meta.push(`${fmtDur(now.duration)}`);
      if (now.important) meta.push('⭐ Importante');
      return `<section class="now-card cat" style="${globalThis.__cat('task', now)}" aria-labelledby="now-title">
        <p class="eyebrow">Ahora toca · ${globalThis.__catName('task', now)}</p>
        <h2 id="now-title" class="now-title">${now.emoji ? `${now.emoji} ` : ''}${esc(now.title)}</h2>
        ${meta.length ? `<p class="now-meta">${meta.join(' · ')}</p>` : ''}
        ${step ? `<p class="now-step">Primer paso: <strong>${esc(step.text)}</strong></p>` : ''}
        <div class="now-actions">
          <button class="btn primary xl" data-act="task.start" data-id="${now.id}">${svg('play')} Empezar</button>
          <button class="btn soft" data-act="task.done" data-id="${now.id}">${svg('check')} Hecha</button>
          <button class="btn ghost" data-act="task.skip" data-id="${now.id}" title="Pasar a otra sin culpa">${svg('skip')} Otra</button>
          <button class="icon-btn" data-act="task.edit" data-id="${now.id}" aria-label="Editar">${svg('edit')}</button>
        </div>
      </section>`;
    })() : `<section class="now-card is-empty">
        <p class="eyebrow">Ahora toca</p>
        <h2 class="now-title">${done.length ? '¡Lo de hoy está hecho!' : 'Nada en la lista para ahora'}</h2>
        <p class="muted">${done.length ? 'Puedes descansar o, si te apetece, mirar la Bandeja.' : msg('empty')}</p>
        <div class="now-actions">
          <button class="btn primary" data-act="add.open" data-date="today">+ Algo para hoy</button>
          ${inbox.length ? `<a class="btn soft" href="#/bandeja">📥 Mirar la Bandeja (${inbox.length})</a>` : ''}
          <a class="btn ghost" href="#/crono">Cronómetro libre</a>
        </div>
      </section>`;

    return `
      <header class="page-head">
        <div>
          <p class="eyebrow">${cap(fmtDate(today()))}</p>
          <h1>${globalThis.__space() ? 'Puente de mando' : `${greeting()}${s.name ? `, ${esc(s.name)}` : ''}`}</h1>
          ${globalThis.__space() ? `<p class="muted pm-hi">${greeting()}${s.name ? `, ${esc(s.name)}` : ''}</p>` : ''}
        </div>
        <div class="head-stack"><a class="icon-btn badge-btn" href="#/bandeja" aria-label="Bandeja: ${inbox.length} pendientes">${icon('bandeja')}${inbox.length ? `<span class="badge">${inbox.length}</span>` : ''}</a><a class="icon-btn badge-btn" href="#/bandeja/cuaderno" aria-label="Cuaderno" title="Cuaderno">${icon('cuaderno')}</a></div>
      </header>

      ${globalThis.__space() ? globalThis.__bridgeShip() : ''}
      <section class="daybar" aria-label="Paso del tiempo">
        <div class="daybar-top"><span id="clock" class="clock">${fromMin(nm)}</span><span class="muted small" id="dayleft">${prog.txt}</span></div>
        ${bar(prog.pct, 'thin time')}
      </section>

      ${globalThis.__gente?.todayCard() || ''}
      <section class="block" aria-label="Inicio y final del día">
        <div class="day-ctl">
          <button type="button" class="btn ${dd.started ? 'soft' : 'primary'}" data-act="day.start">${svg('sun')} ${dd.started ? `Día iniciado${dd.energy ? ` · ${(ENERGY.find((x) => x.v === dd.energy) || {}).l || ''}` : ''}` : 'Inicio del día'}</button>
          <button type="button" class="btn ${dd.end ? 'soft' : 'ghost'}" data-act="day.end">${svg('moon')} ${dd.end ? 'Día terminado' : 'Terminar el día'}</button>
        </div>
        ${dd.end ? `<p class="small muted day-sum">${endSummary(dd)}</p>` : ''}
      </section>

      ${isFresh ? welcome() : ''}

      ${follow && !saving ? `<div class="hint-card calm">🔋 Hace poco activaste el ahorro de batería y moví ${plural(follow.taskIds.length, 'tarea', 'tareas')}. Cuando quieras, <a href="#/rescate/urgente?src=bateria">las reorganizamos con calma</a> · <button class="link" data-act="followup.done" data-id="${follow.id}">Ahora no</button></div>` : ''}

      <section class="block">
        ${!lv ? '<div class="hint-card">⚡ ¿Con qué energía vas hoy? <button class="link" data-act="energy.open">Elegir mi energía</button></div>' : ''}
        ${lv === 'media' && !dd.semOk && (rest.length || now) ? '<div class="hint-card">🙂 Energía media: primero lo urgente y lo esencial. <a href="#/rescate/urgente?src=dia">🚦 Confírmalo con el semáforo</a></div>' : ''}
        ${lv === 'alta' ? '<div class="hint-card calm">⚡ Energía alta: tienes todo a la vista. <a href="#/rescate/urgente?src=dia">🚦 Semáforo</a></div>' : ''}
        ${dd.rest === 'no' && lv !== 'ahorro' ? '<div class="hint-card">🥱 Si no has descansado, hoy puedes ir con lo justo. <button class="link" data-act="energy.open">Cambiar mi energía</button></div>' : ''}
        ${globalThis.__lateHint?.() || ''}
      </section>
      ${globalThis.__routineCard?.() || ''}
      ${saving ? '' : globalThis.__restock?.() || ''}
      ${saving ? '' : globalThis.__paper?.() || ''}

      ${globalThis.__eveningCard && !dd.closed ? globalThis.__eveningCard() : ''}
      ${saving ? basicCard : nowCard}

      ${after.length && !saving ? `<section class="block">
        <h3 class="section-title">Después</h3>
        <div class="list">${after.map((t) => taskRow(t, { actions: `<button class="icon-btn sm" data-act="task.start" data-id="${t.id}" aria-label="Empezar">${svg('play')}</button>` })).join('')}</div>
        ${hiddenN > 0 ? `<p class="muted small more-note">Hay ${plural(hiddenN, 'cosa más', 'cosas más')} para hoy. No hace falta verlas ahora. <button class="link" data-act="today.all">Verlas igualmente</button></p>` : ''}
      </section>` : ''}

      ${stepsHoy.length && !saving ? `<section class="block">
        <h3 class="section-title">👣 Pasos de hoy</h3>
        <div class="list compact">${stepsHoy.map((i) => `<div class="row mini cat" style="${globalThis.__cat(i.kind, i.ref)}"><button class="check" data-act="ag.stepCheck" data-id="${i.ref.id}" data-step="${i.step.id}" aria-label="Paso hecho"></button><span class="time-pill ${i.time ? '' : 'none'}">${i.time || 'Sin hora'}</span><button class="row-main" data-act="task.edit" data-id="${i.ref.id}"><span class="row-title">${esc(i.title)}</span><span class="row-meta">de «${esc(i.ref.title)}»</span></button></div>`).join('')}</div>
      </section>` : ''}

      ${sharedHome.length && !saving ? `<section class="block">
        <h3 class="section-title">🤝 En casa hoy</h3>
        <div class="list compact">${sharedHome.map((i) => `<div class="row mini cat" style="${globalThis.__cat(i.kind, i.ref)}"><button class="check" data-act="${i.shared.step ? 'sh.chorestep' : 'sh.done'}" data-s="${i.shared.sid}" data-id="${i.shared.id}" data-step="${i.shared.step || ''}" aria-label="Hecho"></button><span class="time-pill ${i.time ? '' : 'none'}">${i.time || 'Sin hora'}</span><span class="row-main"><span class="row-title">${esc(i.title)}</span><span class="row-meta">${i.sub ? `de «${esc(i.sub)}»` : 'Hogar'}</span></span></div>`).join('')}</div>
      </section>` : ''}

      ${timed.length && !saving ? `<section class="block">
        <h3 class="section-title">Con hora hoy</h3>
        <div class="list compact">${timed.slice(0, 3).map((i, idx) => `<div class="row mini cat" style="${globalThis.__cat(i.kind, i.ref)}">
          <span class="time-pill">${i.time}</span><span class="row-title">${i.emoji} ${esc(i.title)}</span>
          ${idx === 0 ? `<span class="countdown" data-at="${at(today(), i.time)}">${fmtUntil(at(today(), i.time) - Date.now())}</span>` : ''}
        </div>`).join('')}</div>
      </section>` : ''}

      ${health.length ? `<section class="block">
        <h3 class="section-title">Cuidarte hoy</h3>
        <div class="chips">${health.map((x) => `<button class="chip-btn health ${x.done ? 'on' : ''}" data-act="health.log" data-hid="${x.h.id}" data-time="${x.time}" aria-pressed="${x.done}">
          ${HEALTH_KINDS[x.h.kind]?.e || '💚'} ${x.time} · ${esc(x.h.title)}</button>`).join('')}</div>
        <p class="small muted">${healthDone ? `${healthDone} de ${healthAll.length} hechos hoy. ` : ''}Toca cuando lo hagas. <a href="#/salud">Ver todo</a></p>
      </section>` : ''}

      ${pays.length && !saving ? `<section class="block">
        <h3 class="section-title">Pagos cerca</h3>
        <div class="list compact">${pays.map((p) => `<div class="row mini cat" style="${globalThis.__cat('payment', p)}"><span class="row-title">💶 ${esc(p.name)} · ${fmtMoney(p.amount)}</span><span class="muted small">${relDay(p.date).toLowerCase()}</span>
          <button class="btn soft sm" data-act="pay.ok" data-id="${esc(p.id)}">Hecho</button></div>`).join('')}</div>
      </section>` : ''}

      ${overdue.length && !saving ? `<section class="block leftover">
        <h3 class="section-title">Lo que quedó de otros días</h3>
        <p class="muted small">${msg('overdue')}</p>
        <div class="list">${overdue.slice(0, 3).map((t) => taskRow(t, {
          showDate: true,
          actions: `<div class="row-actions"><button class="btn soft sm" data-act="task.today" data-id="${t.id}">Pasar a Hoy</button><button class="btn ghost sm" data-act="task.inbox" data-id="${t.id}">A Bandeja</button></div>`,
        })).join('')}</div>
        ${overdue.length > 3 ? `<p class="small more-note">Y ${plural(overdue.length - 3, 'más', 'más')}. <a href="#/rescate/urgente?src=overdue">Ordenarlas una a una</a> · <button class="link" data-act="overdue.allInbox">Todo a la Bandeja</button></p>` : ''}
      </section>` : ''}

      <section class="block tools">
        <a class="tool" href="#/crono">${icon('crono')}<span>Cronómetro libre</span></a>
        <button class="tool" data-act="task.new">${svg('plus')}<span>Tarea para hoy</span></button>
        <a class="tool" href="#/rescate">${icon('rescate')}<span>Necesito ayuda</span></a>
      </section>

      ${done.length ? `<details class="block done-today">
        <summary>✨ Hoy has hecho ${plural(done.length, 'cosa', 'cosas')}. Eso cuenta.</summary>
        <ul class="done-list">${done.map((t) => `<li>✓ ${esc(t.title)}${t.spent ? ` <span class="muted small">(${fmtDur(t.spent)}${t.duration ? ` de ${fmtDur(t.duration)} previstos` : ''})</span>` : ''}</li>`).join('')}</ul>
      </details>` : ''}
    `;
  },
  mount() {
    this.timer = setInterval(() => {
      const c = document.getElementById('clock');
      if (c) c.textContent = fromMin(nowMin());
      const dl = document.getElementById('dayleft');
      if (dl) dl.textContent = dayProgress().txt;
      document.querySelectorAll('.countdown[data-at]').forEach((el) => { el.textContent = fmtUntil(Number(el.dataset.at) - Date.now()); });
    }, 15000);
  },
  unmount() { clearInterval(this.timer); },
};

// ---------- Inicio y cierre del día ----------
const MOODS5 = [[1, '😢', 'Muy mal'], [2, '🙁', 'Mal'], [3, '😐', 'Regular'], [4, '🙂', 'Bien'], [5, '😄', 'Muy bien']];
const EMOS5 = {
  1: ['Tristeza', 'Ansiedad', 'Agobio', 'Agotamiento', 'Enfado', 'Soledad', 'Otra'],
  2: ['Cansancio', 'Estrés', 'Frustración', 'Tristeza', 'Preocupación', 'Aburrimiento', 'Otra'],
  3: ['Calma', 'Cansancio', 'Aburrimiento', 'Indiferencia', 'Preocupación', 'Otra'],
  4: ['Calma', 'Satisfacción', 'Alivio', 'Gratitud', 'Motivación', 'Otra'],
  5: ['Alegría', 'Ilusión', 'Orgullo', 'Gratitud', 'Energía', 'Cariño', 'Otra'],
};
const REST5 = [['si', '😴', 'Sí'], ['medio', '😶', 'Más o menos'], ['no', '🥱', 'No']];
const mood3 = (n) => (n <= 2 ? 1 : n === 3 ? 2 : 3); // compatibilidad con la escala de 3 caras (estadísticas y apoyo)
const pickBtn = (name, v, e, l, on) => `<label class="energy-btn pick"><input type="radio" name="${name}" value="${esc(String(v))}" ${on ? 'checked' : ''}><span>${e}</span>${l}</label>`;
function endSummary(dd) {
  const e = dd.end; if (!e) return '';
  const m = MOODS5.find((x) => x[0] === e.mood), r = REST5.find((x) => x[0] === (dd.rest || e.rest));
  return `${m ? `${m[1]} ${m[2]}` : ''}${e.emo ? ` · ${esc(e.emo)}` : ''}${r ? ` · Descanso: ${r[2].toLowerCase()}` : ''}${dd.tired === true ? ' · Con mucho cansancio' : ''}`;
}
const FOOD = [
  ['f1', 'He comido 4-5 comidas y a buena hora', 5],
  ['f2', 'He comido bien 4-5 comidas, pero los horarios se me han ido de las manos', 4],
  ['f3', 'He comido 3 comidas y en buen horario', 5],
  ['f4', 'He comido 2 comidas en buen horario', 3],
  ['f5', 'He comido 2 comidas en mal horario', 2],
  ['f6', 'No he comido', 1],
  ['f7', 'Me he dado un atracón', 1],
  ['f8', 'Estoy enferma', null], // no se tiene en cuenta en los cálculos
];
const ynChips = (name, cur) => [[1, 'Sí'], [0, 'No']].map(([v, l]) => `<label class="chip"><input type="radio" name="${name}" value="${v}" ${cur != null && cur === !!v ? 'checked' : ''}><span>${l}</span></label>`).join('');
const ynRow = (label, name, cur) => `<div class="row mini"><span class="row-main">${esc(label)}</span><span class="chips">${ynChips(name, cur)}</span></div>`;
const energyHtml = (cur) => `<div class="energy" role="group" aria-label="Nivel de energía">${ENERGY.map((x) => pickBtn('energy', x.v, x.e, x.l, cur === x.v)).join('')}</div>`;
const facesHtml = (e = {}) => `<p class="label">¿Cómo ha ido el día?</p>
  <div class="energy face-grid" role="group" aria-label="Cómo ha ido el día">${MOODS5.map(([v, em, l]) => pickBtn('mood', v, em, l, e.mood === v)).join('')}</div>
  <div data-emos></div>`;
const restHtml = (cur) => `<p class="label">¿Has descansado bien?</p><div class="energy" role="group" aria-label="Descanso">${REST5.map(([v, em, l]) => pickBtn('rest', v, em, l, cur === v)).join('')}</div>`;
const foodHtml = (cur) => `<p class="label">¿Has comido bien hoy?</p><p class="muted small">A las horas adecuadas y mínimo 3 comidas.</p>
  <div class="opt-list" role="radiogroup" aria-label="Comidas de hoy">${FOOD.map(([k, l]) => `<label class="opt-row"><input type="radio" name="food" value="${k}" ${cur === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
function bindEmos(form, cur) {
  const box = form.querySelector('[data-emos]');
  const draw = () => {
    const m = Number(form.querySelector('input[name=mood]:checked')?.value);
    box.innerHTML = m ? `<p class="label">¿Qué emoción ha predominado?</p><div class="chips">${EMOS5[m].map((x) => `<label class="chip"><input type="radio" name="emo" value="${esc(x)}" ${x === cur ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>`
      : '<p class="muted small">Elige una cara y te propongo emociones.</p>';
  };
  form.addEventListener('change', (ev) => { if (ev.target.name === 'mood') { cur = ''; draw(); } });
  draw();
}
const endPatch = (o, at = Date.now()) => {
  const m = Number(o.mood), f = FOOD.find((x) => x[0] === o.food);
  return { end: { mood: m, emo: o.emo || '', food: o.food || '', foodLvl: f ? f[2] : null, at }, moodEnd: mood3(m) };
};
const moodToast = (m) => (m <= 2 ? 'Gracias por contarlo. Hoy ha costado y también cuenta. Descansa. 🌙' : m === 3 ? 'Gracias por cerrar el día. Un día normal también suma. 🌙' : 'Qué bien. Gracias por cerrar el día. 🌙');

function openDayStart() {
  const dd = store.get('days', today()) || {};
  openSheet({
    title: 'Inicio del día',
    submit: 'Empezar el día',
    body: `<p class="muted">¿Con cuánta energía empiezas hoy? No hay respuesta incorrecta.</p>
      ${energyHtml(dd.energy)}
      ${restHtml(dd.rest || dd.end?.rest)}`,
    onSubmit(o) {
      if (!o.energy) { toast('Elige cómo vas de energía para empezar.', { emoji: '☀️' }); return false; }
      patchDay(today(), { energy: o.energy, started: true, startAt: Date.now(), rest: o.rest || dd.rest || '', ...(o.energy === 'baja' ? {} : { battery: false }) });
      if (o.energy === 'baja') setTimeout(() => { location.hash = '#/rescate/bateria'; }, 80);
      toast(o.energy === 'baja' || o.rest === 'no' ? 'Gracias por decírtelo. Hoy vamos con lo mínimo.' : 'Buen comienzo. A tu ritmo.', { emoji: o.energy === 'baja' || o.rest === 'no' ? '💛' : '☀️' });
    },
  });
}
function openDayEnd({ close = false } = {}) {
  const dd = store.get('days', today()) || {}, e = dd.end || {};
  openSheet({
    title: 'Terminar el día',
    submit: close ? 'Cerrar el día' : 'Terminar el día',
    body: `${facesHtml(e)}${foodHtml(e.food)}${ynRow('¿Estás muy cansada ahora?', 'tired', dd.tired)}`,
    onOpen(form) { bindEmos(form, e.emo || ''); },
    onSubmit(o) {
      const m = Number(o.mood);
      if (!m) { toast('Elige una cara para cerrar el día.', { emoji: '🌙' }); return false; }
      patchDay(today(), { ...endPatch(o), ...(o.tired !== undefined ? { tired: o.tired === '1' } : {}), ...(close ? { closed: true, rescue: true } : {}) });
      toast(moodToast(m), { emoji: '💛' });
      try { globalThis.__rtEndDay?.(); } catch {}
    },
  });
}
// Añadir a mano un día que se pasó (desde Estadísticas)
function openDayManual() {
  openSheet({
    title: '📝 Añadir un día que se me pasó',
    submit: 'Guardar el día',
    body: `<div class="field"><label>¿Qué día?</label><input type="date" name="date" max="${today()}" value="${addDays(today(), -1)}" required></div>
      <p class="muted small">Solo se guarda lo que rellenes; lo que ya hubiera ese día no se borra. El ánimo es lo único obligatorio.</p>
      <p class="label">Energía al empezar (opcional)</p>${energyHtml('')}${restHtml('')}
      ${facesHtml({})}${foodHtml('')}${ynRow('¿Estás muy cansada ahora?', 'tired', null)}`,
    onOpen(form) { bindEmos(form, ''); },
    onSubmit(o) {
      if (!o.date || o.date > today()) { toast('Elige un día que ya haya pasado (o hoy).', { emoji: '📝' }); return false; }
      const m = Number(o.mood);
      if (!m) { toast('Elige una cara para guardar ese día.', { emoji: '📝' }); return false; }
      const prev = store.get('days', o.date) || {};
      const ch = { ...endPatch(o, new Date(`${o.date}T21:00:00`).getTime()), manual: true };
      if (o.energy) ch.energy = o.energy;
      if (o.rest) ch.rest = o.rest;
      if (o.tired !== undefined) ch.tired = o.tired === '1';
      patchDay(o.date, ch);
      toast('Día añadido. Gracias por completarlo.', { emoji: '📝' });
    },
  });
}
reg({
  'day.start'() { openDayStart(); },
  'day.end'() { openDayEnd(); },
  'day.manual'() { openDayManual(); },
  'basic.finish'() { openDayEnd({ close: true }); },
  'basic.reopen'() { patchDay(today(), { closed: false }); toast('Día reabierto. A tu ritmo.', { emoji: '🔋' }); },
  'energy.set'(el) {
    const v = el.dataset.v;
    const cur = store.get('days', today());
    patchDay(today(), { energy: cur?.energy === v ? null : v });
    if (v === 'baja') toast('Gracias por decírtelo. Hoy vamos con lo mínimo.', { emoji: '💛' });
  },
  'followup.done'(el) { store.patch('followups', el.dataset.id, { done: true }); toast('Vale. Lo tienes todo en sus días, sin prisa.', { emoji: '💛' }); },
  'today.all'() {
    const { now, rest } = todayPlan();
    openSheet({
      title: 'Todo lo de hoy',
      body: `<p class="muted small">Toca 👉 para elegir cuál es la de «Ahora toca».</p>
        <div class="list">${[now, ...rest].filter(Boolean).map((t) => taskRow(t, { actions: `<button class="icon-btn sm" data-act="task.pinNow" data-id="${t.id}" aria-label="Que sea la de ahora">👉</button>` })).join('')}</div>`,
    });
  },
  'overdue.allInbox'() {
    const ids = overdueTasks().map((t) => t.id);
    const snaps = ids.map((id) => store.snapshot('tasks', id));
    ids.forEach((id) => store.patch('tasks', id, { date: null, time: null }));
    toast(`${ids.length} a la Bandeja. Ya decidirás con calma.`, { undo: () => snaps.forEach((s) => store.restore('tasks', s)) });
  },
  'health.log'(el) {
    const id = hlogId(el.dataset.hid, el.dataset.date || today(), el.dataset.time);
    if (store.get('hlog', id)) store.del('hlog', id);
    else { store.put('hlog', { id, done: true }); toast('Apuntado. Bien por cuidarte.', { emoji: '💚' }); }
  },
  'welcome.sample'() { loadSample(); toast('Datos de ejemplo cargados. ¡Explora!', { emoji: '✨' }); },
  async 'welcome.notif'() { await requestPermission(); },
});
return { default: __default, energyPicker, MOODS5, mood3, endSummary };
})();

