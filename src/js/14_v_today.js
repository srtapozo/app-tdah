// ===== js/views/today.js =====
const m_views_today = (() => {
const { store, noSave } = m_store;
const { ONE_FILE, esc, today, addDays, fmtDate, greeting, cap, fmtDur, toMin, nowMin, fmtUntil, at, fromMin, plural, fmtMoney, relDay } = m_utils;
const { todayPlan, overdueTasks, inboxTasks, doneOn, healthToday, upcomingPayments, itemsForDate, patchDay, hlogId, healthIcon } = m_core;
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
    ${ONE_FILE ? `<p class="small muted">${noSave || '🔒 Lo que apuntes se guarda en este navegador.'}</p>` : ''}
  </section>`;
}

const KIND = { event: 'Evento', cal: 'Calendario', study: 'Estudio', exam: 'Examen', notice: 'Aviso', plan: 'Plan', review: 'Repaso', chore: 'Hogar' };
function dayRow(i) {
  const check = i.kind === 'step' ? `<button class="check" data-act="ag.stepCheck" data-id="${i.ref.id}" data-step="${i.step.id}" aria-label="Paso hecho"></button>`
    : i.kind === 'pstep' ? (i.can ? `<button class="check" data-act="pair.step" data-id="${i.ref.id}" data-step="${i.step.id}" aria-label="Paso hecho"></button>` : '')
    : i.shared ? `<button class="check" data-act="${i.shared.step ? 'sh.chorestep' : 'sh.done'}" data-s="${i.shared.sid}" data-id="${i.shared.id}" data-step="${i.shared.step || ''}" aria-label="Hecho"></button>` : '';
  const meta = [i.time && `🕒 ${i.time}${i.duration ? `–${fromMin(toMin(i.time) + i.duration)}` : ''}`, i.kind === 'step' ? `de «${esc(i.ref.title)}»` : i.kind === 'pstep' ? `${i.late ? `desde el ${m_utils.fmtShort(i.late)} · ` : ''}de «${esc(i.sub)}»` : i.shared ? (i.sub ? `de «${esc(i.sub)}»` : 'En casa') : i.kind === 'shared' ? `Con ${esc(i.source)}` : i.kind === 'plan' && i.ref.pair ? 'Cita' : KIND[i.kind] || ''].filter(Boolean).join(' · ');
  const soon = i.time && at(today(), i.time) > Date.now() ? `<span class="countdown" data-at="${at(today(), i.time)}">${fmtUntil(at(today(), i.time) - Date.now())}</span>` : '';
  const inner = `<span class="row-title">${i.emoji && !check ? `${i.emoji} ` : ''}${esc(i.title)}</span><span class="row-meta">${meta}</span>`;
  const edit = { step: 'task.edit', event: 'event.edit', notice: 'notice.edit', plan: 'plan.edit', pstep: i.can && 'pair.edit', shared: i.ref?.can && 'sh.item2' }[i.kind];
  return `<div class="row cat" style="${globalThis.__cat(i.kind, i.ref)}">${check}${edit && !i.shared ? `<button class="row-main" data-act="${edit}" data-id="${i.ref.id}" data-s="${i.ref.sid || ''}" data-c="${i.ref.c || ''}">${inner}</button>` : `<span class="row-main">${inner}</span>`}${soon}</div>`;
}

// ---------- Autocuidado y agua ----------
const DROP = '<svg class="drop" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8c3.6 4.3 6.4 7.8 6.4 11.4a6.4 6.4 0 0 1-12.8 0c0-3.6 2.8-7.1 6.4-11.4z"/></svg>';
const CARE_TITLE = () => (globalThis.__space() ? 'Soporte vital' : globalThis.__garden() ? 'Tu riego de hoy' : 'Cuidarte hoy');
// Solo lo próximo: la primera hora que viene (con media hora de margen) o, si ya no queda ninguna, la última que pasó
function nextCare(pending) {
  const list = pending.slice().sort((a, b) => toMin(a.time) - toMin(b.time)), coming = list.filter((x) => toMin(x.time) >= nowMin() - 30);
  const time = (coming[0] || list[list.length - 1])?.time;
  return { time, rows: list.filter((x) => x.time === time), before: list.filter((x) => toMin(x.time) < toMin(time || '00:00')).length };
}
function careBlock(all) {
  if (globalThis.__modOn && !globalThis.__modOn('salud')) return '';
  const s = store.settings, glasses = Number(store.get('days', today())?.water) || 0;
  const water = s.hoyWater !== false ? `<div class="water"><button type="button" class="water-btn" data-act="water.add">${DROP}<span><b>Agua</b><small>${glasses ? plural(glasses, 'vaso hoy', 'vasos hoy') : 'Toca al beber un vaso'}</small></span><i aria-hidden="true">+1</i></button>${glasses ? '<button type="button" class="water-undo" data-act="water.undo" aria-label="Quitar un vaso">−</button>' : ''}</div>` : '';
  const pending = all.filter((x) => !x.done), done = all.length - pending.length;
  const card = s.hoyCare !== false && all.length;
  if (!card && !water) return '';
  let body = '';
  if (card) {
    const { time, rows, before } = nextCare(pending);
    body = pending.length ? `<div class="care-next"><p class="care-time"><b>${time}</b><small>${toMin(time) < nowMin() - 30 ? 'sin marcar' : 'lo próximo'}</small></p>
      <div class="care-list">${rows.map((x) => `<button type="button" class="care-item" data-act="health.log" data-hid="${x.h.id}" data-time="${x.time}" aria-pressed="false"><span class="care-ico" data-noemo>${healthIcon(x.h)}</span><span class="care-name">${esc(x.h.title)}${x.left?.length ? `<small class="care-left">Falta: ${esc(x.left.join(', '))}</small>` : ''}</span><span class="care-ok" aria-hidden="true"></span></button>`).join('')}</div></div>`
      : '<p class="care-clear">Todo lo de hoy está hecho. Bien por cuidarte.</p>';
    body += `<p class="care-foot small muted">${done ? `${done} de ${all.length} hechos. ` : ''}${before ? `${plural(before, 'anterior sin marcar', 'anteriores sin marcar')}. ` : ''}<a href="#/salud">Ver todo</a></p>`;
  }
  return `<section class="block care ${card ? '' : 'care-solo'}" aria-label="${CARE_TITLE()}">${card ? `<h3 class="section-title">${CARE_TITLE()}</h3>` : ''}${body}${water}</section>`;
}

// ---------- Paso del día en la temática espacial: tu nave va de la mañana a la noche ----------
function orbit(prog) {
  const t = Math.max(0, Math.min(1, prog.pct / 100)), P = [[26, 92], [170, -22], [314, 92]];
  const at2 = (i) => (1 - t) ** 2 * P[0][i] + 2 * (1 - t) * t * P[1][i] + t ** 2 * P[2][i];
  const dv = (i) => 2 * (1 - t) * (P[1][i] - P[0][i]) + 2 * t * (P[2][i] - P[1][i]);
  const x = at2(0), y = at2(1), ang = (Math.atan2(dv(1), dv(0)) * 180) / Math.PI + 90, s = store.settings;
  return `<div class="sp-orbit"><svg viewBox="0 0 340 112" aria-hidden="true">
      <path class="sp-path" d="M26 92Q170 -22 314 92"/><path class="sp-done" d="M26 92Q170 -22 314 92" pathLength="100" stroke-dasharray="${(t * 100).toFixed(1)} 100"/>
      <circle cx="26" cy="92" r="11" class="sp-sun"/><g class="sp-moon"><circle cx="314" cy="92" r="11"/><circle cx="310" cy="88" r="2.6"/><circle cx="318" cy="96" r="1.8"/></g></svg>
    <button type="button" class="sp-ship" data-act="er.hangar" aria-label="Tu nave: abrir el Hangar" style="left:${((x / 340) * 100).toFixed(2)}%;top:${((y / 112) * 100).toFixed(2)}%">${globalThis.__shipSvg ? globalThis.__shipSvg(ang.toFixed(0)) : '🚀'}</button>
    <span class="sp-from">${s.dayStart}</span><span class="sp-to">${s.dayEnd}</span>
    <div class="sp-now"><span id="clock" class="clock">${fromMin(nowMin())}</span><span class="small" id="dayleft">${prog.txt}</span></div></div>`;
}

const __default = {
  title: 'Hoy',
  render(r) {
    if (r?.params?.[0]) return pastView(r.params[0]);
    const s = store.settings;
    const { now, rest, day: dd } = todayPlan();
    const lv = globalThis.__lvl?.(dd);
    const overdue = overdueTasks();
    const inbox = inboxTasks();
    const done = doneOn(today());
    const healthAll = healthToday();
    const pays = upcomingPayments(3);
    const nm = nowMin();
    // Todo lo de hoy, sin ocultar nada: lo que tiene hora, en orden, y lo que se puede hacer en cualquier momento
    const shownTasks = new Set([now, ...rest].filter(Boolean).map((t) => t.id));
    const ends = ['event', 'cal', 'study', 'exam'];
    // Cada cosa sale una sola vez: la gente tiene su tarjeta, y un aviso por el que ya se pregunta arriba no se repite abajo
    const asked = globalThis.__noticeHide?.() || new Set();
    const extra = itemsForDate(today()).filter((i) => !i.done && !i.hueco && !['task', 'health', 'payment', 'cosa', 'gente', 'caduca'].includes(i.kind) && !(i.kind === 'notice' && asked.has(i.ref.id))
      && !(i.kind === 'step' && !i.time && shownTasks.has(i.ref.id))
      && !(ends.includes(i.kind) && i.time && toMin(i.time) + (i.duration || 0) < nm));
    const dayItems = [...rest.map((t) => ({ time: t.time || null, html: taskRow(t, { actions: `<button class="icon-btn sm" data-act="task.start" data-id="${t.id}" aria-label="Empezar">${svg('play')}</button>` }) })),
      ...extra.map((i) => ({ time: i.time || null, html: dayRow(i) }))];
    const withTime = dayItems.filter((x) => x.time).sort((x, y) => toMin(x.time) - toMin(y.time)), anyTime = dayItems.filter((x) => !x.time);
    const prog = dayProgress();
    const isFresh = !store.all('tasks').length && !store.getLocal('welcomed');
    const saving = !!dd.battery; // En modo ahorro se oculta todo lo que no es esencial
    if (saving && globalThis.__basicHub) return globalThis.__basicHub(); // Modo básico: una sola pantalla
    const follow = store.all('followups', (f) => !f.done && f.date <= today())[0];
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

    const space = globalThis.__space();
    const head = `<header class="page-head">
        <div>
          <p class="eyebrow">${cap(fmtDate(today()))}</p>
          <h1>${space ? 'Órbita de hoy' : `${greeting()}${s.name ? `, ${esc(s.name)}` : ''}`}</h1>
          ${space ? `<p class="muted pm-hi">${greeting()}${s.name ? `, ${esc(s.name)}` : ''}</p>` : ''}
        </div>
        <div class="head-stack"><a class="icon-btn badge-btn" href="#/bandeja" aria-label="Bandeja: ${inbox.length} pendientes">${icon('bandeja')}${inbox.length ? `<span class="badge">${inbox.length}</span>` : ''}</a><a class="icon-btn badge-btn" href="#/bandeja/cuaderno" aria-label="Cuaderno" title="Cuaderno">${icon('cuaderno')}</a></div>
      </header>`;
    const dayCtl = `<section class="day-block" aria-label="Inicio y final del día">
        <div class="day-ctl">
          <button type="button" class="btn ${dd.started ? 'soft' : 'primary'}" data-act="day.start">${svg('sun')} ${dd.started ? `Día iniciado${dd.energy ? ` · ${(ENERGY.find((x) => x.v === dd.energy) || {}).l || ''}` : ''}` : 'Iniciar el día'}</button>
          <button type="button" class="btn ${dd.end ? 'soft' : ''}" data-act="day.end">${svg('moon')} ${dd.end ? 'Día terminado' : 'Terminar el día'}</button>
        </div>
        ${dd.end ? `<p class="small muted day-sum">${endSummary(dd)}</p>` : ''}
        ${dayPrev()}
      </section>`;
    const classic = ['clasica', 'griega'].includes(globalThis.__skin()); // la travesía
    const daybar = space || classic ? '' : `<section class="daybar" aria-label="Paso del tiempo">
        ${globalThis.__garden() ? m_garden.scene({ pct: prog.pct, done: done.length, left: [now, ...rest].filter(Boolean) }) : ''}
        <div class="daybar-top"><span id="clock" class="clock">${fromMin(nm)}</span><span class="day-side">${globalThis.__garden() ? `<strong>${m_garden.capOf(done.length, done.length + rest.length + (now ? 1 : 0))}</strong>` : ''}<span class="muted small" id="dayleft">${prog.txt}</span></span></div>
      </section>`;
    // En la travesía salen como islas las cosas con hora de hoy; las tomas y hábitos diarios no, que la llenarían
    const timed = () => itemsForDate(today()).filter((i) => i.time && !['payment', 'gente', 'cosa', 'caduca', 'notice', 'cycle'].includes(i.kind) && !(i.kind === 'health' && i.ref.sched !== 'once'));

    return `
      ${space ? `<div class="sp-hero">${head}${orbit(prog)}</div>${dayCtl}` : classic ? `${globalThis.__skin() === 'clasica' ? globalThis.__win({ head, pct: prog.pct, done: done.length, txt: prog.txt }) : m_odisea.scene({ head, clock: fromMin(nm), txt: prog.txt, items: timed() })}${dayCtl}` : `${head}
      ${dayCtl}
      ${daybar}`}
      ${globalThis.__find?.btn(true) || ''}
      ${globalThis.__loveCard?.() || ''}
      ${globalThis.__find?.top() || ''}
      ${globalThis.__noticeAskCard?.() || ''}

      ${isFresh ? welcome() : nowCard}

      ${withTime.length ? `<section class="block"><h3 class="section-title">Hoy, con hora</h3><div class="list">${withTime.map((x) => x.html).join('')}</div></section>` : ''}
      ${anyTime.length ? `<section class="block"><h3 class="section-title">Hoy, cuando puedas</h3><div class="list">${anyTime.map((x) => x.html).join('')}</div></section>` : ''}
      ${now && rest.length ? '<p class="small pick-now"><button class="link" data-act="today.all">Elegir otra para «Ahora toca»</button></p>' : ''}

      ${globalThis.__semana?.todayCard() || ''}
      ${careBlock(healthAll)}
      ${globalThis.__routineCard?.() || ''}
      ${globalThis.__gente?.todayCard() || ''}
      ${globalThis.__caduca?.todayCard() || ''}
      ${globalThis.__find?.card() || ''}

      ${pays.length ? `<section class="block">
        <h3 class="section-title">Pagos cerca</h3>
        <div class="list compact">${pays.map((p) => `<div class="row mini cat" style="${globalThis.__cat('payment', p)}"><span class="row-title">💶 ${esc(p.name)} · ${fmtMoney(p.amount)}</span><span class="muted small">${relDay(p.date).toLowerCase()}</span>
          <button class="btn soft sm" data-act="pay.ok" data-id="${esc(p.id)}">Hecho</button></div>`).join('')}</div>
      </section>` : ''}

      ${overdue.length ? `<section class="block leftover">
        <h3 class="section-title">Lo que quedó de otros días</h3>
        <p class="muted small">${msg('overdue')}</p>
        <div class="list">${overdue.slice(0, 3).map((t) => taskRow(t, {
          showDate: true,
          actions: `<div class="row-actions"><button class="btn soft sm" data-act="task.today" data-id="${t.id}">Pasar a Hoy</button><button class="btn ghost sm" data-act="task.inbox" data-id="${t.id}">A Bandeja</button></div>`,
        })).join('')}</div>
        ${overdue.length > 3 ? `<p class="small more-note">Y ${plural(overdue.length - 3, 'más', 'más')}. <a href="#/rescate/urgente?src=overdue">Ordenarlas una a una</a> · <button class="link" data-act="overdue.allInbox">Todo a la Bandeja</button></p>` : ''}
      </section>` : ''}

      ${globalThis.__eveningCard && !dd.closed ? globalThis.__eveningCard() : ''}
      ${follow ? `<div class="hint-card calm">🔋 Hace poco activaste el ahorro de batería y moví ${plural(follow.taskIds.length, 'tarea', 'tareas')}. Cuando quieras, <a href="#/rescate/urgente?src=bateria">las reorganizamos con calma</a> · <button class="link" data-act="followup.done" data-id="${follow.id}">Ahora no</button></div>` : ''}
      ${!lv ? '<div class="hint-card">⚡ ¿Con qué energía vas hoy? <button class="link" data-act="energy.open">Elegir mi energía</button></div>' : ''}
      ${lv === 'media' && !dd.semOk && (rest.length || now) ? '<div class="hint-card">🙂 Energía media: primero lo urgente y lo esencial. <a href="#/rescate/urgente?src=dia">🚦 Confírmalo con el semáforo</a></div>' : ''}
      ${lv === 'alta' && rest.length ? '<div class="hint-card calm">⚡ Con energía alta, si quieres ordenar el día, tienes el <a href="#/rescate/urgente?src=dia">🚦 Semáforo</a></div>' : ''}
      ${dd.rest === 'no' && lv !== 'ahorro' ? '<div class="hint-card">🥱 Si no has descansado, hoy puedes ir con lo justo. <button class="link" data-act="energy.open">Cambiar mi energía</button></div>' : ''}
      ${notifHint()}
      ${globalThis.__lateHint?.() || ''}
      ${globalThis.__restock?.() || ''}
      ${globalThis.__find?.offer() || ''}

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
    const waits = () => (globalThis.__noticeAskCount?.() || 0) + (globalThis.__find?.due() || 0);
    let asks = waits();
    this.timer = setInterval(() => {
      // Si llega la hora de un aviso, sale la pregunta sin recargar
      const na = waits(); if (na !== asks) { asks = na; store.emit({ ui: true }); }
      const c = document.getElementById('clock');
      if (c) c.textContent = fromMin(nowMin());
      const dl = document.getElementById('dayleft');
      if (dl) dl.textContent = dayProgress().txt;
      m_odisea.tick();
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
  ['f8', 'Me encuentro mal', null], // no se tiene en cuenta en los cálculos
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
// Con «Otra» se escribe con palabras propias. Si lo guardado no está entre las opciones, es que era una de esas
function bindEmos(form, cur) {
  const box = form.querySelector('[data-emos]'), own = () => { const l = box.querySelector('[data-emo-own]'); if (l) l.hidden = form.querySelector('input[name=emo]:checked')?.value !== 'Otra'; };
  const draw = () => {
    const m = Number(form.querySelector('input[name=mood]:checked')?.value);
    box.innerHTML = m ? `<p class="label">¿Qué emoción ha predominado?</p><div class="chips">${EMOS5[m].map((x) => `<label class="chip"><input type="radio" name="emo" value="${esc(x)}" ${x === cur || (x === 'Otra' && cur && !EMOS5[m].includes(cur)) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div>
      <div data-emo-own hidden>${m_ui.field('¿Cómo te has sentido?', `<input name="emoText" maxlength="60" value="${esc(cur && !EMOS5[m].includes(cur) ? cur : '')}" placeholder="Con tus palabras" autocomplete="off">`)}</div>`
      : '<p class="muted small">Elige una cara y te propongo emociones.</p>';
  };
  form.addEventListener('change', (ev) => { if (ev.target.name === 'mood') { cur = ''; draw(); } if (ev.target.name === 'emo') { own(); if (ev.target.value === 'Otra') box.querySelector('[name=emoText]').focus(); } });
  draw(); own();
}
const endPatch = (o, at = Date.now()) => {
  const m = Number(o.mood), f = FOOD.find((x) => x[0] === o.food);
  return { end: { mood: m, emo: (o.emo === 'Otra' && String(o.emoText || '').trim().slice(0, 60)) || o.emo || '', food: o.food || '', foodLvl: f ? f[2] : null, at }, moodEnd: mood3(m) };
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
    body: `${facesHtml(e)}${foodHtml(e.food)}${ynRow('¿Sientes mucho cansancio ahora?', 'tired', dd.tired)}`,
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
// ---------- El día anterior: repasar lo que se quedó sin marcar ----------
const BACK = 7; // hasta una semana atrás
const pastTasks = (d) => store.all('tasks', (t) => t.status === 'todo' && (t.date === d || (t.late && !t.date && t.movedFrom === d)));
const pastCare = (d) => (globalThis.__modOn && !globalThis.__modOn('salud') ? [] : healthToday(d).sort((a, b) => a.time.localeCompare(b.time)));
// Avisos sin activar en este móvil (o en esta dirección) y algo por avisar: se ofrece una vez
function notifHint() {
  if (m_notify.permission() !== 'default' || store.getLocal('notifNo') || ONE_FILE && location.protocol !== 'https:') return '';
  return m_notify.computeSchedule(Date.now(), Date.now() + 2 * 86400000).length > 2 ? '<div class="hint-card">🔔 En este móvil los avisos están sin activar. <button class="link" data-act="welcome.notif">Activarlos</button> · <button class="link" data-act="notif.no">Así está bien</button></div>' : '';
}
function dayPrev() {
  const y = addDays(today(), -1), yd = store.get('days', y), n = pastTasks(y).length + pastCare(y).filter((x) => !x.done).length, open = yd && !yd.end;
  return `<a class="day-prev" href="#/hoy/${y}">${svg('left')}<span>Ver ayer</span>${open || n ? `<small>${[open && 'sin cerrar', n && `${n} sin marcar`].filter(Boolean).join(' · ')}</small>` : ''}</a>`;
}
function pastView(p) {
  const t = today(), y = addDays(t, -1), first = addDays(t, -BACK), d = /^\d{4}-\d{2}-\d{2}$/.test(p) && p < t ? (p < first ? first : p) : y;
  const dd = store.get('days', d) || {}, left = pastTasks(d), care = pastCare(d), done = doneOn(d), rout = globalThis.__routinePast?.(d) || '', water = Number(dd.water) || 0, salud = !globalThis.__modOn || globalThis.__modOn('salud');
  const go = (to, l, ico, on) => (on ? `<a class="icon-btn" href="#/hoy/${to}" aria-label="${l}">${svg(ico)}</a>` : `<span class="icon-btn" aria-hidden="true"></span>`);
  return `<header class="page-head"><div><p class="eyebrow">${cap(fmtDate(d))}</p><h1>${d === y ? 'Ayer' : cap(fmtDate(d).split(',')[0])}</h1></div><div class="past-nav">${go(addDays(d, -1), 'Día anterior', 'left', d > first)}${d === y ? `<a class="icon-btn" href="#/hoy" aria-label="Volver a hoy">${svg('right')}</a>` : go(addDays(d, 1), 'Día siguiente', 'right', true)}</div></header>
    <section class="card past-close">${dd.end ? `<p>${endSummary(dd)}</p><button type="button" class="btn soft sm" data-act="past.end" data-d="${d}">Cambiar</button>` : `<p>Este día se quedó sin cerrar. Si quieres, cuéntame cómo fue.</p><button type="button" class="btn primary" data-act="past.end" data-d="${d}">${svg('moon')} Terminar ese día</button>`}</section>
    ${left.length ? `<section class="block"><h3 class="section-title">¿Hiciste algo de esto?</h3><div class="list">${left.map((x) => `<div class="row cat" style="${globalThis.__cat('task', x)}"><button type="button" class="check" data-act="past.task" data-id="${x.id}" data-d="${d}" aria-label="Lo hice: ${esc(x.title)}"></button><span class="row-main"><span class="row-title">${x.emoji ? `${x.emoji} ` : ''}${esc(x.title)}</span></span></div>`).join('')}</div><p class="muted small">Lo que marques cuenta para ese día. Lo demás sigue donde estaba.</p></section>` : ''}
    ${care.length ? `<section class="block"><h3 class="section-title">${CARE_TITLE().replace(/ (de )?hoy$/, '')}</h3><div class="list">${care.map((x) => `<div class="row"><button type="button" class="check ${x.done ? 'on' : ''}" data-act="health.log" data-hid="${x.h.id}" data-time="${x.time}" data-date="${d}" aria-pressed="${x.done}" aria-label="${x.done ? 'Desmarcar' : 'Hecho'}: ${esc(x.h.title)}"></button><span class="row-main"><span class="row-title">${healthIcon(x.h)} ${esc(x.h.title)}</span><span class="row-meta">${x.time}${x.left?.length ? ` · Falta: ${esc(x.left.join(', '))}` : ''}</span></span></div>`).join('')}</div></section>` : ''}
    ${rout}
    ${salud && store.settings.hoyWater !== false ? `<section class="block"><div class="row"><span class="row-main"><span class="row-title">Agua</span><span class="row-meta">${water ? plural(water, 'vaso', 'vasos') : 'Sin apuntar'}</span></span>${water ? `<button type="button" class="icon-btn" data-act="past.water" data-d="${d}" data-v="-1" aria-label="Quitar un vaso">−</button>` : ''}<button type="button" class="icon-btn" data-act="past.water" data-d="${d}" data-v="1" aria-label="Añadir un vaso">${svg('plus')}</button></div></section>` : ''}
    ${done.length ? `<section class="block"><h3 class="section-title">Lo que hiciste</h3><ul class="done-list">${done.map((x) => `<li>✓ ${esc(x.title)}</li>`).join('')}</ul></section>` : ''}
    <a class="btn ghost wide" href="#/hoy">Volver a ${esc(globalThis.__name('hoy'))}</a>`;
}
function openDayPast(d) {
  const dd = store.get('days', d) || {}, e = dd.end || {};
  openSheet({
    title: `Terminar el ${fmtDate(d).split(' de ')[0].replace(',', '')}`, submit: 'Guardar',
    body: `${facesHtml(e)}${foodHtml(e.food).replace('¿Has comido bien hoy?', '¿Comiste bien ese día?')}${ynRow('¿Acabaste con mucho cansancio?', 'tired', dd.tired)}`,
    onOpen(form) { bindEmos(form, e.emo || ''); },
    onSubmit(o) {
      const m = Number(o.mood); if (!m) { toast('Elige una cara para cerrar el día.', { emoji: '🌙' }); return false; }
      patchDay(d, { ...endPatch(o, new Date(`${d}T21:00:00`).getTime()), ...(o.tired !== undefined ? { tired: o.tired === '1' } : {}) });
      toast('Día cerrado. Gracias por completarlo.', { emoji: '💛' });
    },
  });
}
reg({
  'notif.no'() { store.setLocal('notifNo', true); toast('Vale. Se activan cuando quieras en Configuración › Avisos.'); store.emit({ ui: true }); },
  'past.end'(el) { openDayPast(el.dataset.d); },
  'past.task'(el) { m_core.completeTask(el.dataset.id, { day: el.dataset.d }); },
  'past.water'(el) { const { d, v } = el.dataset, n = Math.max(0, (Number(store.get('days', d)?.water) || 0) + Number(v)); patchDay(d, { water: n }); },
});
// Añadir a mano un día que se pasó (desde Estadísticas)
function openDayManual() {
  openSheet({
    title: '📝 Añadir un día que se me pasó',
    submit: 'Guardar el día',
    body: `<div class="field"><label>¿Qué día?</label><input type="date" name="date" max="${today()}" value="${addDays(today(), -1)}" required></div>
      <p class="muted small">Solo se guarda lo que rellenes; lo que ya hubiera ese día no se borra. Con marcar el ánimo basta.</p>
      <p class="label">Energía al empezar (opcional)</p>${energyHtml('')}${restHtml('')}
      ${facesHtml({})}${foodHtml('')}${ynRow('¿Sientes mucho cansancio ahora?', 'tired', null)}`,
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
    const h = store.get('health', el.dataset.hid);
    if (store.get('hlog', id)) { store.del('hlog', id); if (h?.one === true) m_core.doseLogs(h, el.dataset.date || today()).forEach((l) => store.del('hlog', l.id)); }
    else { store.put('hlog', { id, done: true }); if (h?.kind !== 'medicacion') toast('Apuntado. Bien por cuidarte.', { emoji: '💚' }); } // en la medicación, al guardar la pregunta: si no, la tapaba
  },
  // Un vaso más: se cuenta en el día y, si tocaba un recordatorio de agua, queda marcado
  'water.add'() {
    const d = today(), n = (Number(store.get('days', d)?.water) || 0) + 1;
    const due = healthToday().filter((x) => !x.done && x.h.kind === 'hidratacion' && toMin(x.time) <= nowMin() + 30).sort((a, b) => toMin(b.time) - toMin(a.time))[0];
    if (due) store.put('hlog', { id: hlogId(due.h.id, d, due.time), done: true });
    patchDay(d, { water: n });
    toast(n === 1 ? 'Primer vaso del día.' : `Van ${n} vasos.`, { emoji: '💧' });
  },
  'water.undo'() { const d = today(), n = Number(store.get('days', d)?.water) || 0; if (n) patchDay(d, { water: n - 1 }); },
  'welcome.sample'() { loadSample(); toast('Datos de ejemplo cargados. ¡Explora!', { emoji: '✨' }); },
  async 'welcome.notif'() { await requestPermission(); },
});
return { default: __default, energyPicker, MOODS5, mood3, endSummary };
})();

