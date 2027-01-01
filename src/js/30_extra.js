// ===== js/extra.js · V2.1 =====
const m_extra = (() => {
const { store } = m_store;
const { esc, today, addDays, diffDays, fmtDur, fmtClock, fmtShort, cap, monthKey, addMonths, fmtMonth, num, uid, plural, clamp, nowMin } = m_utils;
const { actions, reg, regChange, regSubmit, openSheet, closeSheet, toast, tabs, bar, field, chips, toggle, empty } = m_ui;
const { icon } = m_icons;
const { completeTask, newTask, patchDay, day, tasksOn, inboxTasks, hlogId } = m_core;
const { chime, showNow } = m_notify;
const VERSION = 'V2.33.0.0';
const get = (k, d) => store.getLocal(k, d);
const put = (k, v, o) => store.setLocal(k, v, o);
const photoNow = () => { try { return localStorage.getItem('tdah.avatar'); } catch { return null; } };
const f1 = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');

// =====================================================================
// GAMIFICACIÓN (se activa en el Perfil)
// =====================================================================
// Dificultad = cuánto cuesta emocionalmente. Las claves se mantienen para no perder lo ya guardado.
const DIFFS = [
  { v: 'easy', l: 'Poco', x: 0 },
  { v: 'mid', l: 'Algo', x: 2 },
  { v: 'hard', l: 'Mucho', x: 4 },
  { v: 'vhard', l: 'Muchísimo', x: 6 },
];
const PER_DIAMOND = 100;
const ENVS = [['🌿', 'Jardín'], ['🏠', 'Casa'], ['🏙️', 'Ciudad']];
const gOn = () => store.settings.gamify !== false;
const wallet = () => ({ c: Number(store.settings.coins) || 0, d: Number(store.settings.diamonds) || 0 });
const timePts = (m) => (m <= 15 ? 1 : m <= 45 ? 3 : m <= 90 ? 5 : 8);
// Monedas = puntos por tiempo (cronómetro y, si no hay, estimado) + puntos por lo que cuesta
function taskReward(t) {
  const spent = Number(t.spent) || 0;
  let extra = (DIFFS.find((x) => x.v === t.difficulty) || DIFFS[0]).x;
  if (spent > 0 && spent < 2) extra = Math.min(extra, 2);
  return { c: timePts(spent || Number(t.duration) || 0) + extra, d: 0 };
}
const rewardTxt = (c, d) => [c ? `${c} 🪙` : '', d ? `${d} 💎` : ''].filter(Boolean).join(' · ');
const awarded = {};

function addWallet(c, d, why) {
  const s = store.settings;
  const log = [{ t: Date.now(), c, d, why }, ...(s.rewardLog || [])].slice(0, 25);
  store.setSettings({ coins: Math.max(0, (Number(s.coins) || 0) + c), diamonds: Math.max(0, (Number(s.diamonds) || 0) + d), rewardLog: log });
}
globalThis.__addWallet = addWallet;
function undoWallet(c, d) {
  const s = store.settings;
  const log = [...(s.rewardLog || [])];
  const i = log.findIndex((x) => x.c === c && x.d === d);
  if (i >= 0) log.splice(i, 1);
  store.setSettings({ coins: Math.max(0, (Number(s.coins) || 0) - c), diamonds: Math.max(0, (Number(s.diamonds) || 0) - d), rewardLog: log });
}

// Ganchos que usa core.completeTask
globalThis.__reward = (id) => {
  if (!gOn()) return '';
  const t = store.get('tasks', id);
  if (!t || t.rewarded) return '';
  const df = taskReward(t);
  store.patch('tasks', id, { rewarded: true });
  addWallet(df.c, df.d, `Tarea: ${t.title}`);
  awarded[id] = { c: df.c, d: df.d };
  return ` · +${rewardTxt(df.c, df.d)}`;
};
globalThis.__rewardUndo = (id) => {
  const a = awarded[id];
  if (!a) return;
  delete awarded[id];
  undoWallet(a.c, a.d);
};
globalThis.__diffField = (v) => (gOn()
  ? field('¿Cuánto te cuesta?', chips('difficulty', DIFFS.map((d) => ({ v: d.v, l: d.l })), v.difficulty || 'easy'),
    'Lo que te cuesta a nivel emocional. El tiempo ya se cuenta aparte.')
  : '');
globalThis.__walletChip = () => { if (!gOn()) return ''; const w = wallet(); return `<a class="wallet-chip" href="#/juego" aria-label="Mis monedas y diamantes">🪙 ${w.c} · 💎 ${w.d}</a>`; };

// Hábitos: hitos por días cumplidos (no hace falta que sean seguidos)
const HABIT_MS = [[7, 10], [30, 30], [100, 100]];
function habitDays(h) {
  const n = {}, need = h.one === true ? 1 : h.times?.length || 1;
  for (const l of store.all('hlog')) { const [hid, d, time] = String(l.id).split('|'); if (hid === h.id) (n[d] ||= new Set()).add(time); }
  return Object.values(n).filter((x) => x.size >= need).length;
}
globalThis.__habitTxt = (h) => {
  if (!gOn() || h.sched === 'once') return '';
  const done = habitDays(h), next = HABIT_MS.find(([d]) => done < d);
  return `<span class="row-meta">🌱 ${next ? `${done} de ${next[0]} días · +${next[1]} 🪙` : `${done} días cuidándote`}</span>`;
};
// Proyectos y objetivos: recompensa al completarlos (una sola vez)
let busy = false;
function bigReward(n, why) {
  addWallet(10 * n, 0, why); return `${10 * n} 🪙`;
}
function checkBig() {
  if (!gOn() || busy) return;
  busy = true;
  try {
    for (const p of store.all('projects', (p) => p.status === 'hecho' && !p.rewarded)) {
      const n = store.count('tasks', (t) => t.projectId === p.id && t.status === 'done');
      const txt = n ? bigReward(n, `Proyecto: ${p.name}`) : '';
      store.patch('projects', p.id, { rewarded: true });
      if (txt) toast(`¡Proyecto completado! +${txt}`, { emoji: '🏆' });
    }
    for (const h of store.all('health', (h) => h.sched !== 'once')) {
      const paid = h.paidMs || [], need = HABIT_MS.filter(([d]) => !paid.includes(d));
      if (!need.length) continue;
      const done = habitDays(h);
      const hit = need.filter(([d]) => done >= d);
      if (!hit.length) continue;
      store.patch('health', h.id, { paidMs: [...paid, ...hit.map(([d]) => d)] });
      const c = hit.reduce((a, x) => a + x[1], 0);
      addWallet(c, 0, `Hábito: ${h.title} (${hit[hit.length - 1][0]} días)`);
      toast(`¡${hit[hit.length - 1][0]} días cuidándote con «${h.title}»! +${c} 🪙`, { emoji: '🌱' });
    }
    for (const g of store.all('goals', (g) => g.milestones?.length && g.milestones.every((m) => m.done) && !g.rewarded)) {
      const txt = bigReward(g.milestones.length, `Objetivo: ${g.title}`);
      store.patch('goals', g.id, { rewarded: true, completed: true, progress: 100 });
      toast(`¡Objetivo completado! +${txt}`, { emoji: '🏆' });
    }
  } finally { busy = false; }
}
store.on((info) => { if (info.data || info.remote) checkBig(); });

// Regalos de bienvenida, primeras tareas y cumpleaños
let busyS = false;
const STARTER = ['Terminar una tarea', 'Revisa en la Configuración si quieres seguir con la Gamificación', 'Ve a Configuración y activa un módulo'];
function checkStarter() {
  if (!gOn() || busyS) return;
  busyS = true;
  try {
    let g = store.settings.gStart;
    if (!g) {
      const ids = STARTER.map((title) => m_core.newTask({ title, date: today(), starter: true, duration: 5 }).id);
      g = { ids, profile: false, tasks: false };
      store.setSettings({ gStart: g });
      addWallet(10, 0, 'Bienvenida: instalar la app');
      toast('¡Bienvenida! +10 🪙 por instalar la app. Tienes 3 tareas de inicio en Hoy, sin prisa.', { emoji: '🎁' });
      return;
    }
    const st = store.settings;
    if (!g.profile && String(st.name || '').trim() && st.birth) {
      store.setSettings({ gStart: { ...g, profile: true } });
      addWallet(10, 0, 'Perfil rellenado');
      toast('Perfil listo: +10 🪙. Gracias por contarme de ti.', { emoji: '🎁' });
      return;
    }
    if (!g.tasks && (g.ids || []).length && g.ids.every((id) => store.get('tasks', id)?.status === 'done')) {
      store.setSettings({ gStart: { ...g, tasks: true } });
      addWallet(15, 0, 'Tus 3 primeras tareas');
      toast('Tus 3 primeras tareas: +15 🪙. ¡Buen comienzo!', { emoji: '🎉' });
      return;
    }
    const yr = new Date().getFullYear();
    if (st.birth && String(st.birth).slice(5) === today().slice(5) && st.bdayYear !== yr) {
      store.setSettings({ bdayYear: yr });
      addWallet(0, 1, '¡Feliz cumpleaños!');
      toast('¡Feliz cumpleaños! +1 💎 de regalo.', { emoji: '🎂' });
    }
  } finally { busyS = false; }
}
store.on(() => { setTimeout(checkStarter, 50); });
setTimeout(checkStarter, 900);

const _goalMs = m_ui.changes['goal.ms'];
regChange({ 'goal.ms'(el, ev) { _goalMs?.(el, ev); } });

reg({
  'proj.complete'(el) { store.patch('projects', el.dataset.id, { status: 'hecho' }); toast('Proyecto marcado como terminado.', { emoji: '✅' }); },
  'prof.mode'(el) {
    const v = el.dataset.v, input = document.querySelector('[data-change="prof.photo"]');
    // Sin foto en este dispositivo, «Foto» y «Ambos» abren directamente la galería
    if (v !== 'icon' && !photoNow() && input) { input.dataset.mode = v; input.click(); return; }
    store.setSettings({ avatarMode: v });
  },
  'prof.emoji'(el) { store.setSettings({ avatar: el.dataset.v }); },
  'game.convert'(el) {
    const w = wallet();
    const n = el.dataset.v === 'all' ? Math.floor(w.c / PER_DIAMOND) : 1;
    if (n < 1 || w.c < PER_DIAMOND * n) { toast('Necesitas 100 monedas para un diamante.', { emoji: '🪙' }); return; }
    const s = store.settings;
    store.setSettings({ coins: w.c - PER_DIAMOND * n, diamonds: w.d + n, rewardLog: [{ t: Date.now(), c: -PER_DIAMOND * n, d: n, why: 'Conversión' }, ...(s.rewardLog || [])].slice(0, 25) });
    toast(`${PER_DIAMOND * n} monedas → ${plural(n, 'diamante', 'diamantes')}.`, { emoji: '💎' });
  },
});
regChange({
  'prof.bio'(el) { store.setSettings({ bio: el.value.trim() }); },
  'game.toggle'(el) {
    if (el.checked) {
      // Lo ya terminado antes de activar no da recompensa retroactiva
      store.all('projects', (p) => p.status === 'hecho' && !p.rewarded).forEach((p) => store.patch('projects', p.id, { rewarded: true }));
      store.all('goals', (g) => g.milestones?.length && g.milestones.every((m) => m.done) && !g.rewarded).forEach((g) => store.patch('goals', g.id, { rewarded: true }));
    }
    store.setSettings({ gamify: el.checked });
    toast(el.checked ? 'Gamificación activada. Cada tarea hecha suma. 🪙' : 'Gamificación desactivada. Tus monedas se guardan.', { emoji: '🎮' });
  },
});

const Game = {
  title: 'Juego',
  render() {
    const head = '<header class="page-head"><div><p class="eyebrow"><a href="#/perfil">Perfil</a></p><h1>Mi espacio de juego</h1></div></header>';
    if (!gOn()) return `${head}${empty('🎮', 'La gamificación está desactivada. Puedes activarla cuando quieras en tu Perfil.', '<a class="btn primary" href="#/perfil">Ir al Perfil</a>')}`;
    const w = wallet();
    const log = (store.settings.rewardLog || []).slice(0, 8);
    return `${head}
      <section class="card wallet-card">
        <div class="wallet-big"><span>🪙 <b>${w.c}</b></span><span>💎 <b>${w.d}</b></span></div>
        <p class="small muted">100 monedas = 1 diamante</p>
        <div class="quick-row">
          <button class="btn soft sm" data-act="game.convert" data-v="one" ${w.c < PER_DIAMOND ? 'disabled' : ''}>100 🪙 → 1 💎</button>
          <button class="btn ghost sm" data-act="game.convert" data-v="all" ${w.c < PER_DIAMOND ? 'disabled' : ''}>Convertir todo lo posible</button>
        </div>
      </section>
      <section class="block"><h3 class="section-title">Tienda y ambientes</h3>
        <p class="muted small">Muy pronto podrás gastar aquí tus monedas y diamantes.</p>
        <div class="env-grid">
          <div class="env-card locked"><span>🛍️</span><b>Tienda</b><small>Próximamente</small></div>
          ${ENVS.map(([e, n]) => `<div class="env-card locked"><span>${e}</span><b>${n}</b><small>Próximamente</small></div>`).join('')}
        </div>
      </section>
      ${log.length ? `<section class="block"><h3 class="section-title">Últimos movimientos</h3><div class="list compact">${log.map((x) => `<div class="row mini"><span class="row-title">${esc(x.why || '')}</span><b>${x.c ? `${x.c > 0 ? '+' : ''}${x.c} 🪙` : ''} ${x.d ? `${x.d > 0 ? '+' : ''}${x.d} 💎` : ''}</b></div>`).join('')}</div></section>` : ''}`;
  },
};

// =====================================================================
// PERFIL: avatar, bio, resumen y gamificación
// =====================================================================
function profileSummary() {
  const goalPct = m_views_personal.goalProgress;
  const yr = new Date().getFullYear();
  const projs = store.all('projects', (p) => p.status !== 'hecho').slice(0, 5);
  const goals = store.all('goals', (g) => Number(g.year) === yr);
  const media = store.all('media', (m) => m.status === 'encurso');
  const seen = store.count('media', (m) => m.status === 'visto');
  const projHtml = projs.length ? projs.map((p) => {
    const open = store.count('tasks', (t) => t.projectId === p.id && t.status === 'todo');
    const done = store.count('tasks', (t) => t.projectId === p.id && t.status === 'done');
    return `<div class="row mini"><span class="row-main"><a href="#/proyectos/${p.id}">${esc(p.emoji || '🗂️')} ${esc(p.name)}</a></span><span class="small muted">${done}/${open + done} pasos</span></div>`;
  }).join('') : '<p class="muted small">Sin proyectos activos.</p>';
  const mediaHtml = media.length ? media.slice(0, 5).map((m) => {
    const lines = globalThis.__mediaLines ? globalThis.__mediaLines(m) : [];
    return `<div class="row mini"><span class="row-main"><a href="#/ocio">${esc(m.title)}</a></span><span class="small muted">${esc(lines[0] || 'En curso')}</span></div>`;
  }).join('') : '<p class="muted small">Nada en curso ahora mismo.</p>';
  const goalHtml = goals.length ? goals.map((g) => `<div class="row mini"><span class="row-main"><a href="#/objetivos">${esc(g.title)}</a></span><span class="small muted">${goalPct(g)}%</span></div>${bar(goalPct(g), 'thin')}`).join('') : '<p class="muted small">Sin objetivos este año.</p>';
  return `<section class="card"><h3 class="section-title">Mi resumen</h3>
    <p class="label">Proyectos personales</p>${projHtml}
    <p class="label">Ocio en curso${seen ? ` <span class="muted small">· ${seen} terminados</span>` : ''}</p>${mediaHtml}
    <p class="label">Objetivos de ${yr}</p>${goalHtml}</section>`;
}
function gameCard() {
  const on = gOn();
  const w = wallet();
  return `<section class="card"><h3 class="section-title">Gamificación</h3>
    <label class="toggle"><input type="checkbox" data-change="game.toggle" ${on ? 'checked' : ''}><span class="switch"></span>
      <span class="toggle-text">Activar monedas y diamantes<small>Las tareas completadas dan monedas según el tiempo y lo que te cuestan. Es opcional.</small></span></label>
    ${on ? `<p class="lead">🪙 <b>${w.c}</b> · 💎 <b>${w.d}</b></p>
      <div class="quick-row"><a class="btn soft sm" href="#/juego">Abrir mi espacio de juego</a>
      <button class="btn ghost sm" data-act="game.convert" data-v="one" ${w.c < PER_DIAMOND ? 'disabled' : ''}>100 🪙 → 1 💎</button></div>
      <p class="small muted">Próximamente: tienda y ambientes (jardín, casa y ciudad).</p>` : ''}</section>`;
}
{
  const Perfil = m_views_board.Perfil;
  const _p = Perfil.render.bind(Perfil);
  Perfil.render = function (r) {
    let h = _p(r);
    const s = store.settings;
    const hasPhoto = !!photoNow();
    const eff = (s.avatarMode || 'auto') === 'auto' ? (hasPhoto ? 'photo' : 'icon') : s.avatarMode;
    const modeChips = `<p class="label">Cómo se ve tu avatar</p><div class="chips">${[['photo', 'Foto'], ['icon', 'Icono'], ['both', 'Ambos']].map(([v, l]) => `<button type="button" class="chip-btn ${eff === v ? 'on' : ''}" data-act="prof.mode" data-v="${v}">${l}</button>`).join('')}</div>${!hasPhoto && eff !== 'icon' ? '<p class="small muted">En este dispositivo no hay foto guardada (no viaja entre dispositivos). Toca «Foto» o «Ambos» para ponerla.</p>' : ''}`;
    const bio = `<div class="field"><label for="prof-bio">Mi bio</label><textarea id="prof-bio" rows="3" maxlength="240" data-change="prof.bio" placeholder="Una frase sobre ti (opcional)">${esc(s.bio || '')}</textarea></div>`;
    const a1 = '<p class="muted small">La foto se queda solo en este dispositivo.</p>';
    h = h.includes(a1) ? h.replace(a1, (m) => m + modeChips) : h + modeChips;
    const a2 = 'placeholder="Tu nombre"></div>';
    h = h.includes(a2) ? h.replace(a2, (m) => m + bio) : h + bio;
    const a3 = '<div class="stack"><a class="btn" href="#/ajustes">';
    const extra = profileSummary() + gameCard();
    h = h.includes(a3) ? h.replace(a3, (m) => extra + m) : h + extra;
    return h;
  };
}
{
  const Projects = m_views_personal.Projects;
  const _p = Projects.render.bind(Projects);
  Projects.render = function (r) {
    let h = _p(r);
    const p = r.params[0] && store.get('projects', r.params[0]);
    if (p && p.status !== 'hecho') h += `<div class="stack"><button class="btn soft" data-act="proj.complete" data-id="${p.id}">✅ Marcar proyecto como terminado${gOn() ? ' (suma recompensa)' : ''}</button></div>`;
    return h;
  };
}

// =====================================================================
// RESCATE: anclaje, cierre de día y sugerencias de apoyo
// =====================================================================
const FACE = { 1: '😞', 2: '😐', 3: '🙂' };
function markRescue() { if (!day().rescue) patchDay(today(), { rescue: true }); }
const _houston = actions['rescue.houston'];
reg({
  'rescue.houston'(el) { markRescue(); _houston?.(el); },
  'mood.end'(el) {
    patchDay(today(), { moodEnd: Number(el.dataset.v) });
    toast('Gracias por contarlo. Descansa. 🌙', { emoji: '💛' });
  },
});
globalThis.__eveningCard = () => {
  const dd = day();
  if (!dd.rescue) return '';
  if (dd.moodEnd) {
    const m = dd.mood;
    const cmp = !m ? '' : dd.moodEnd > m ? 'Has mejorado respecto a esta mañana. 💛' : dd.moodEnd === m ? 'Te mantienes igual: también es información, sin juicio.' : 'Hoy ha costado más. Gracias por contarlo.';
    return `<section class="block evening"><p class="label">Cierre del día</p><p class="small">Ánimo al terminar: ${dd.end ? m_views_today.endSummary(dd) : FACE[dd.moodEnd]} ${cmp}</p></section>`;
  }
  if (nowMin() < 19 * 60) return '';
  return `<section class="block evening"><p class="label">Hoy usaste Rescate. ¿Cómo cierras el día?</p>
    <button type="button" class="btn soft" data-act="day.end">Terminar el día</button></section>`;
};
function needsSupport() {
  const t = today();
  const days = store.all('days', (x) => x.rescue && x.id > addDays(t, -15)).sort((a, b) => a.id.localeCompare(b.id));
  if (days.length < 2 || diffDays(days[0].id, t) < 7) return false;
  if (!days.some((d) => d.id > addDays(t, -8))) return false;
  const withEnd = days.filter((d) => d.moodEnd);
  if (withEnd.length < 2) return false;
  const last = withEnd.filter((d) => d.id > addDays(t, -8));
  const base = last.length ? last : withEnd;
  const avg = base.reduce((a, d) => a + d.moodEnd, 0) / base.length;
  const improved = withEnd.filter((d) => d.mood && d.moodEnd > d.mood).length / withEnd.length;
  return avg <= 2 && improved < 0.5;
}
function supportCards() {
  if (!needsSupport()) return '';
  return `<section class="block"><h3 class="section-title">💛 Por si te ayuda esta semana</h3>
    <p class="muted small">Llevas unos días con Rescate y el ánimo no termina de remontar. No es un fallo: a veces ayuda apoyarse en alguien.</p>
    <div class="rescue-grid">
      <button class="rescue-card r-ancla" data-act="sup.friend"><span class="rc-ico">💬</span><span class="rc-title">Hablar con alguien de confianza</span><span class="rc-sub">Te dejo mensajes listos para enviar.</span></button>
      <button class="rescue-card r-bateria" data-act="sup.specialist"><span class="rc-ico">🩺</span><span class="rc-title">Adelantar cita con el especialista</span><span class="rc-sub">Pedir ayuda antes también es cuidarte.</span></button>
    </div></section>`;
}
{
  const Rescue = m_views_rescue.default;
  const _r = Rescue.render.bind(Rescue);
  Rescue.render = function (r) {
    const h = _r(r);
    if (r.params[0]) { setTimeout(markRescue, 0); return h; }
    return h + supportCards();
  };
}
const FRIEND_MSGS = [
  'Oye, hoy no estoy muy bien y me vendría genial hablar un rato contigo. ¿Tienes un momento?',
  '¿Te apetece que nos veamos o hablemos esta semana? Necesito desahogarme un poco.',
  'No hace falta que me des soluciones, solo que me escuches un ratito. ¿Puedes?',
];
reg({
  'sup.friend'() {
    openSheet({
      title: 'Hablar con alguien de confianza',
      body: `<p class="muted">Escribir el primer mensaje es lo más difícil. Elige uno, ajústalo si quieres y envíalo.</p>
        <div class="list">${FRIEND_MSGS.map((m, i) => `<div class="card"><p>${esc(m)}</p><div class="quick-row">
          <button type="button" class="btn soft sm" data-act="sup.copy" data-i="${i}">📋 Copiar</button>
          <a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m)}">WhatsApp</a></div></div>`).join('')}</div>`,
      onAction(act, el) {
        if (act === 'sup.copy') {
          const m = FRIEND_MSGS[Number(el.dataset.i)];
          (navigator.clipboard?.writeText(m) || Promise.reject()).then(() => toast('Mensaje copiado.', { emoji: '📋' })).catch(() => toast('No se pudo copiar. Selecciónalo a mano.'));
          return true;
        }
        return false;
      },
    });
  },
  'sup.specialist'() {
    const citas = store.all('health', (h) => h.kind === 'cita' && h.sched === 'once' && h.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
    openSheet({
      title: 'Adelantar cita con el especialista',
      body: `<p class="muted">Pedir una cita antes no es exagerar: es cuidarte. Puedes llamar y decir algo así:</p>
        <div class="card"><p>«Hola, tengo cita el día X, pero últimamente me encuentro peor. ¿Hay alguna cancelación para antes?»</p></div>
        ${citas.length ? `<p class="label">Tus próximas citas</p><div class="list">${citas.map((h) => `<div class="row"><span class="row-main"><span class="row-title">🩺 ${esc(h.title)}</span><span class="row-meta">${fmtShort(h.date)} ${esc((h.times || [])[0] || '')}</span></span>
          <button type="button" class="btn soft sm" data-act="sup.edit" data-id="${h.id}">Cambiar fecha</button></div>`).join('')}</div>` : '<p class="muted small">No tienes citas médicas guardadas.</p>'}
        <div class="stack"><button type="button" class="btn primary" data-act="sup.task">📞 Apuntar «llamar para adelantar la cita» hoy</button>
        <button type="button" class="btn ghost" data-act="sup.new">🩺 Guardar una cita nueva</button></div>`,
      onAction(act, el) {
        if (act === 'sup.task') { newTask({ title: 'Llamar para adelantar la cita con el especialista', date: today(), duration: 10, important: true }); closeSheet(); toast('Apuntada en Hoy.', { emoji: '📞' }); return true; }
        if (act === 'sup.edit') { closeSheet(); actions['hl.edit']({ dataset: { id: el.dataset.id } }); return true; }
        if (act === 'sup.new') { closeSheet(); actions['hl.preset']({ dataset: { p: 'cita' } }); return true; }
        return false;
      },
    });
  },
});

// =====================================================================
// EJERCICIO: cielo de estrellas y planetas
// =====================================================================
const KINDS = [['🚶', 'Caminar'], ['🏃', 'Correr'], ['🏋️', 'Gimnasio'], ['🧘', 'Yoga o estiramientos'], ['🏊', 'Natación'], ['🚴', 'Bici'], ['💃', 'Baile'], ['⚽', 'Deporte'], ['🥾', 'Senderismo'], ['✨', 'Otro']];
const MINCOL = [[15, '#8ecbff', 'menos de 15 min'], [30, '#7ef0c0', '15–29 min'], [45, '#ffe27a', '30–44 min'], [60, '#ffb36b', '45–59 min'], [90, '#ff7fa8', '60–89 min'], [Infinity, '#c79bff', '90 min o más']];
const colorOf = (m) => MINCOL.find((x) => (Number(m) || 0) < x[0])[1];
const exui = { view: 'mes', ym: monthKey(today()), y: new Date().getFullYear() };
const starPts = (R) => Array.from({ length: 10 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? R * 0.45 : R; return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`; }).join(' ');
function rng(seed) { let a = 0; for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) | 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function bodySvg(b, interactive) {
  const c = colorOf(b.min);
  const hit = interactive ? `<circle r="9" fill="transparent"/>` : '';
  const inner = b.level === 'int'
    ? `<ellipse rx="9" ry="3.4" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width=".45" stroke-dasharray="1 1" transform="rotate(-20)"/><circle cx="7.6" cy="-3.2" r="1" fill="${c}" opacity=".9"/><circle r="4.6" fill="${c}"/><circle r="4.6" fill="url(#pshade)"/>`
    : `<circle r="6.5" fill="${c}" opacity=".16"/><polygon points="${starPts(3.7)}" fill="${c}"/>`;
  return `<g transform="translate(${b.x} ${b.y})" ${interactive ? `data-act="sky.open" data-id="${esc(b.id)}" style="cursor:pointer"` : ''}>${hit}${inner}</g>`;
}
function skySvg(list, seed, { interactive = false, pending = null, mini = false } = {}) {
  const r = rng(seed);
  const bg = Array.from({ length: mini ? 22 : 46 }, () => `<circle cx="${(r() * 100).toFixed(1)}" cy="${(r() * 120).toFixed(1)}" r="${(0.15 + r() * 0.35).toFixed(2)}" fill="#fff" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`).join('');
  const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
  const line = sorted.length > 1 ? `<polyline points="${sorted.map((b) => `${b.x},${b.y}`).join(' ')}" fill="none" stroke="#cfd8ff" stroke-opacity=".3" stroke-width=".35" stroke-dasharray="1.2 1.2"/>` : '';
  const pend = pending ? `<g opacity=".95">${bodySvg(pending, false)}<circle cx="${pending.x}" cy="${pending.y}" r="8" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".4" stroke-dasharray="1.5 1.5"/></g>` : '';
  return `<svg viewBox="0 0 100 120" class="sky-svg ${mini ? 'mini' : ''}" role="img" aria-label="Cielo de ejercicio"><defs>
    <linearGradient id="skybg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1026"/><stop offset="1" stop-color="#252a62"/></linearGradient>
    <radialGradient id="pshade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>
    <rect width="100" height="120" fill="url(#skybg)"/>${bg}${line}${sorted.map((b) => bodySvg(b, interactive)).join('')}${pend}</svg>`;
}
const skyOf = (ym) => store.all('sky', (b) => b.date.startsWith(ym));
function freeSpot(list) {
  let best = { x: 50, y: 60 }, bestD = -1;
  for (let i = 0; i < 14; i++) {
    const p = { x: 10 + Math.random() * 80, y: 10 + Math.random() * 100 };
    const d = Math.min(...list.map((b) => Math.hypot(b.x - p.x, b.y - p.y)), 99);
    if (d > bestD) { bestD = d; best = p; }
  }
  return { x: +best.x.toFixed(1), y: +best.y.toFixed(1) };
}
// Cada actividad es un apunte: la primera del día es ex-<fecha> (como siempre) y las demás llevan algo detrás.
const exDay = (date) => store.all('sky', (b) => b.date === date);
const exNewId = (date) => (store.get('sky', `ex-${date}`) ? `ex-${date}-${Date.now().toString(36)}` : `ex-${date}`);
const exDays = (l) => new Set(l.map((b) => b.date)).size;
const exCount = (l) => `${plural(exDays(l), 'día', 'días')}${l.length > exDays(l) ? ` · ${l.length} actividades` : ''}`;
function openSky(date = today(), id = null) {
  const ex = id ? store.get('sky', id) : null;
  const ym = monthKey(date);
  const others = () => skyOf(ym).filter((b) => b.id !== ex?.id);
  const v = ex || { date, level: 'mod', kind: '🚶', min: 30, ...freeSpot(skyOf(ym)) };
  const mins = [10, 20, 30, 45, 60, 90, 120];
  openSheet({
    title: ex ? 'Ejercicio de ese día' : exDay(date).length ? 'Otra actividad' : '¡Ejercicio hecho! 🌟',
    body: `${field('Día', `<input type="date" name="date" required value="${esc(v.date)}">`)}
      ${field('¿Qué hiciste?', chips('kind', KINDS.map(([e, l]) => ({ v: e, l: `${e} ${l}` })), v.kind))}
      ${field('Intensidad', chips('level', globalThis.__space() ? [{ v: 'mod', l: '⭐ Moderado (estrella)' }, { v: 'int', l: '🪐 Intenso (planeta)' }] : [{ v: 'mod', l: 'Moderado' }, { v: 'int', l: 'Intenso' }], v.level))}
      ${field(globalThis.__space() ? 'Tiempo (cambia el color)' : 'Tiempo', `${chips('min', mins.map((m) => ({ v: m, l: fmtDur(m) })), mins.includes(Number(v.min)) ? v.min : '')}<input type="number" name="minCustom" min="1" max="600" inputmode="numeric" placeholder="Otro (min)" class="sm-input" value="${mins.includes(Number(v.min)) ? '' : esc(v.min)}">`)}
      <div class="field" ${globalThis.__space() ? '' : 'hidden'}><label>Toca el cielo para elegir dónde va</label><div id="sky-pick" class="sky-wrap"></div>
      <input type="hidden" name="x" value="${v.x}"><input type="hidden" name="y" value="${v.y}"></div>`,
    footer: ex ? '<button type="button" class="btn ghost danger-text" data-act="sky.del">Quitar</button>' : '',
    onAction(act) {
      if (act === 'sky.del') { const snap = store.snapshot('sky', ex.id); store.del('sky', ex.id); closeSheet(); toast(globalThis.__space() ? 'Quitado del cielo.' : 'Quitado.', { undo: () => store.restore('sky', snap) }); return true; }
      return false;
    },
    onSubmit(o) {
      const date2 = o.date || today();
      const min = num(o.minCustom) || num(o.min) || 30;
      const rec = { id: ex && ex.date === date2 ? ex.id : exNewId(date2), date: date2, level: o.level || 'mod', kind: o.kind || '✨', min, x: num(o.x) || 50, y: num(o.y) || 60 };
      if (ex && ex.id !== rec.id) store.del('sky', ex.id);
      store.put('sky', rec);
      exui.ym = monthKey(date2); exui.last = rec.id; setTimeout(() => { if (exui.last === rec.id) exui.last = null; }, 4000);
      toast(!globalThis.__space() ? (exSkin() === 'vidriera' ? 'Un vidrio más en tu ventana.' : 'Apuntado. Cada día suma.') : rec.level === 'int' ? 'Un planeta nuevo en tu cielo. 🪐' : 'Una estrella más en tu cielo. ⭐', { emoji: globalThis.__space() ? '🌌' : '🏃' });
    },
    onOpen(form) {
      const wrap = form.querySelector('#sky-pick');
      const read = () => {
        const c = form.elements.minCustom.value;
        const mm = c ? Number(c) : Number(form.querySelector('[name=min]:checked')?.value) || 30;
        return { id: 'pending', date, level: form.querySelector('[name=level]:checked')?.value || 'mod', min: mm, x: Number(form.elements.x.value), y: Number(form.elements.y.value) };
      };
      const redraw = () => { wrap.innerHTML = skySvg(others(), `pick-${ym}`, { mini: true, pending: read() }); };
      wrap.addEventListener('click', (e) => {
        const svg = wrap.querySelector('svg');
        const r = svg.getBoundingClientRect();
        form.elements.x.value = clamp(((e.clientX - r.left) / r.width) * 100, 6, 94).toFixed(1);
        form.elements.y.value = clamp(((e.clientY - r.top) / r.height) * 120, 6, 114).toFixed(1);
        redraw();
      });
      form.addEventListener('change', redraw);
      form.elements.minCustom.addEventListener('input', redraw);
      redraw();
    },
  });
}
const _hlog = actions['health.log'];
reg({
  'health.log'(el) {
    const d = el.dataset.date || today();
    const was = !!store.get('hlog', hlogId(el.dataset.hid, d, el.dataset.time));
    _hlog?.(el);
    if (!was) {
      const h = store.get('health', el.dataset.hid);
      if (h && h.kind === 'ejercicio' && !exDay(d).length) setTimeout(() => openSky(d), 350);
    }
  },
  'ex.new'() { openSky(today()); },
  'ex.mode'(el) { store.setSettings({ exView: el.dataset.v }); },
  'sky.open'(el) { const b = store.get('sky', el.dataset.id); if (b) openSky(b.date, b.id); },
  'ex.view'(el) { exui.view = el.dataset.v; store.emit({ ui: true }); },
  'ex.shift'(el) {
    const v = Number(el.dataset.v);
    if (exui.view === 'mes' && exMode() !== 'lista') exui.ym = addMonths(exui.ym, v); else exui.y += v;
    store.emit({ ui: true });
  },
});
function exStats(list) {
  if (!globalThis.__space()) return list.length ? `<p class="small"><b>${exCount(list)}</b> · ${fmtDur(list.reduce((a, b) => a + (Number(b.min) || 0), 0))}</p>` : '';
  const st = list.filter((b) => b.level !== 'int').length, pl = list.length - st;
  return `<p class="small">⭐ <b>${st}</b> · 🪐 <b>${pl}</b>${list.length ? ` · ${fmtDur(list.reduce((a, b) => a + (Number(b.min) || 0), 0))}` : ''}</p>`;
}
{ const m = store.settings.mods; if (m && 'ejercicio' in m) { const { ejercicio, ...rest } = m; store.setSettings({ mods: { ...rest, ...(ejercicio ? { salud: true } : {}) } }); } }
globalThis.__exLine = () => { const l = skyOf(monthKey(today())); if (!globalThis.__space()) return l.length ? `${exCount(l)} este mes` : 'Aún sin apuntes este mes'; return l.length ? `${l.filter((b) => b.level !== 'int').length} ⭐ · ${l.filter((b) => b.level === 'int').length} 🪐 este mes` : 'Tu cielo de estrellas y planetas'; };
// Mi galaxia: todo el año en una sola imagen, con los meses en espiral
function galaxySvg(y) {
  const r = rng(`gx-${y}`);
  const bg = Array.from({ length: 260 }, () => `<circle cx="${(r() * 900 - 450).toFixed(0)}" cy="${(r() * 900 - 450).toFixed(0)}" r="${(0.4 + r()).toFixed(1)}" fill="#fff" opacity="${(0.15 + r() * 0.5).toFixed(2)}"/>`).join('');
  const bodies = store.all('sky', (b) => b.date.startsWith(String(y))).map((b) => {
    const i = Number(b.date.slice(5, 7)) - 1, a = i * 0.96, d = 55 + i * 14;
    const x = (d * Math.cos(a) + (b.x - 50) * 0.5).toFixed(1), yy = (d * Math.sin(a) + (b.y - 60) * 0.5).toFixed(1);
    const kind = KINDS.find((k) => k[0] === b.kind)?.[1] || 'Otro';
    return `<g class="gx-b" data-info="${esc(`${cap(fmtMonth(b.date.slice(0, 7)).split(' ')[0])} · ${kind} · ${fmtDur(Number(b.min) || 30)}`)}">${bodySvg({ ...b, x, y: yy }, false)}</g>`;
  }).join('');
  return `<div class="sky-wrap gx-wrap"><svg class="gx" viewBox="-250 -250 500 500" role="img" aria-label="Mi galaxia ${y}"><rect x="-900" y="-900" width="1800" height="1800" fill="#0b1026"/><defs><radialGradient id="pshade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient></defs>${bg}${bodies}</svg></div>
    <div class="quick-row gx-ctl"><button type="button" class="btn ghost sm" data-gx="0.7" aria-label="Acercar">＋</button><button type="button" class="btn ghost sm" data-gx="1.4" aria-label="Alejar">−</button><button type="button" class="btn ghost sm" data-gx="0">Ver todo</button></div>
    <p class="center" data-gx-info aria-live="polite">Pellizca para acercar y toca un astro.</p>`;
}
{
  const pts = new Map(); let moved = 0;
  const get = (g) => g.getAttribute('viewBox').split(' ').map(Number);
  const zoom = (g, k, cx, cy) => {
    const [x, y, w] = get(g), box = g.getBoundingClientRect(), nw = Math.min(700, Math.max(70, w * k)), f = nw / w;
    const px = x + (((cx ?? box.left + box.width / 2) - box.left) / box.width) * w, py = y + (((cy ?? box.top + box.height / 2) - box.top) / box.height) * w;
    g.setAttribute('viewBox', `${px - (px - x) * f} ${py - (py - y) * f} ${nw} ${nw}`);
  };
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest?.('svg.gx')) return;
    if (e.isPrimary) { pts.clear(); moved = 0; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  document.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId), g = document.querySelector('svg.gx'); if (!p || !g) return;
    const before = [...pts.values()].map((q) => ({ ...q }));
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    const now = [...pts.values()];
    if (now.length === 1) { const [x, y, w] = get(g), k = w / g.getBoundingClientRect().width; g.setAttribute('viewBox', `${x - dx * k} ${y - dy * k} ${w} ${w}`); }
    else {
      const dist = (a) => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
      moved += 20; zoom(g, dist(before) / dist(now), (now[0].x + now[1].x) / 2, (now[0].y + now[1].y) / 2);
    }
  });
  const end = (e) => {
    if (!pts.delete(e.pointerId) || e.type !== 'pointerup' || pts.size || moved > 8) return;
    let best = null, d = 26;
    for (const b of document.querySelectorAll('svg.gx .gx-b')) { const q = b.getBoundingClientRect(), n = Math.hypot(q.left + q.width / 2 - e.clientX, q.top + q.height / 2 - e.clientY); if (n < d) { d = n; best = b; } }
    const info = document.querySelector('[data-gx-info]'); if (info && best) info.textContent = best.dataset.info;
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('wheel', (e) => { const g = e.target.closest?.('svg.gx'); if (!g) return; e.preventDefault(); zoom(g, e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY); }, { passive: false });
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-gx]'), g = document.querySelector('svg.gx'); if (!b || !g) return;
    if (b.dataset.gx === '0') g.setAttribute('viewBox', '-250 -250 500 500'); else zoom(g, Number(b.dataset.gx));
  });
}
function exList(all) {
  const months = [...new Set(all.map((b) => b.date.slice(0, 7)))].sort().reverse();
  return months.map((ym, n) => { const l = all.filter((b) => b.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date));
    return `<details class="card" ${n === 0 ? 'open' : ''}><summary><strong>${cap(fmtMonth(ym))}</strong></summary>${exStats(l)}<div class="list compact">${l.map((b) => `<button type="button" class="row mini ex-row" data-act="sky.open" data-id="${esc(b.id)}"><span class="row-main"><span class="row-title">${b.kind} ${KINDS.find((k) => k[0] === b.kind)?.[1] || 'Otro'}</span><span class="row-meta">${fmtShort(b.date)} · ${b.level === 'int' ? 'Intenso' : 'Moderado'} · ${fmtDur(Number(b.min) || 0)}</span></span></button>`).join('')}</div></details>`; }).join('') || '<p class="muted small center">No hay ejercicio registrado este año.</p>';
}
// Fuera de la espacial: manta de retales (clásica), sandalias sobre la isla (griega) y plantas (jardín).
// El color dice la intensidad, el tamaño el tiempo, y la actividad se ve al tocar.
const kindAt = (b) => { const i = KINDS.findIndex((k) => k[0] === b.kind); return i < 0 ? KINDS.length - 1 : i; };
const exTime = (b) => (Number(b.min) >= 60 ? 3 : Number(b.min) >= 30 ? 2 : 1);
const exHard = (b) => b.level === 'int';
const exWhat = (b) => `${KINDS[kindAt(b)][1]} · ${fmtDur(Number(b.min) || 30)} · ${exHard(b) ? 'intenso' : 'moderado'}`;
// En el mes, tocar abre el apunte; en el año, dice primero el mes, la actividad y el tiempo
const exTap = (b, on, year) => (on ? `data-act="${year ? 'ex.info' : 'sky.open'}" data-id="${esc(b.id)}" role="button" tabindex="0" aria-label="${esc(`${fmtShort(b.date)}: ${exWhat(b)}`)}"` : '');
const byDate = (l) => [...l].sort((a, b) => a.date.localeCompare(b.date));
// Moderado e intenso: dos familias de color por temática, con tonos parecidos para que la manta no quede plana
const EXCOL = { clasica: [['#8fa876', '#7f9c80', '#a3b07a'], ['#c9705a', '#b8604f', '#d4825c']], griega: [['#2f8f9d'], ['#c2452f']], jardin: [['#e8ab23'], ['#c4417c']], vidriera: [['#2a5fd6'], ['#d92f2c']] };
const exSkin = () => (globalThis.__greek() ? 'griega' : globalThis.__garden() ? 'jardin' : m_theme.vidOn() ? 'vidriera' : 'clasica');
const exCol = (b, n = 0) => { const l = EXCOL[exSkin()][exHard(b) ? 1 : 0]; return l[n % l.length]; };
function quilt(list, on, year) {
  return `<div class="ex-quilt ${year ? 'all' : ''}">${byDate(list).map((b, n) => `<button type="button" class="ex-patch t${exTime(b)} ${exHard(b) ? 'int' : ''}" style="--c:${exCol(b, n)}" ${exTap(b, on, year)}></button>`).join('')}</div>`;
}
function island(list, on, year) {
  const l = byDate(list), cols = 7, rows = year ? Math.max(5, Math.ceil(l.length / cols)) : 0, up = year ? Math.max(0, rows * 13 - 68) : 0;
  const shoes = l.map((b, n) => {
    const k = [0.7, 1, 1.35][exTime(b) - 1] * (year ? 0.65 : 1);
    const x = year ? 11 + (n % cols) * 13 + (Math.floor(n / cols) % 2) * 3 : Math.max(10, Math.min(90, Number(b.x) || 50));
    const y = year ? 12 - up + Math.floor(n / cols) * 13 + (n % 3) : 10 + (Number(b.y) || 60) * 0.55;
    const c = exCol(b);
    return `<g transform="translate(${x} ${y}) scale(${k})" ${exTap(b, on, year)} ${on ? 'style="cursor:pointer"' : ''}><circle r="9" fill="transparent"/><g class="ex-fly" style="animation-delay:-${n % 5 * 0.4}s">
      <path d="M-6 2q5 3 11 1t5 1q-2 3-9 3t-7-5z" fill="${c}" stroke="#5c3b1c" stroke-width=".5"/><path d="M-2 4q2-6 6 0" fill="none" stroke="#5c3b1c" stroke-width=".8"/>
      <path class="ex-wing ${exHard(b) ? 'fast' : ''}" d="M-2 1q-3-8-11-8q2 2 2 3l-2 1q3 1 4 2l-2 1q4 3 9 1z" fill="${exHard(b) ? '#ffd9cf' : '#e4f6f8'}" stroke="${c}" stroke-width=".9"/></g></g>`;
  }).join('');
  return `<svg viewBox="0 ${-up} 100 ${120 + up}" class="ex-scene" ${on ? '' : 'aria-hidden="true"'}><rect y="${-up}" width="100" height="${120 + up}" fill="#cfe6ed"/><circle cx="90" cy="${6 - up}" r="5" fill="#ffe3a0"/><rect y="86" width="100" height="34" fill="#4f93ad"/><path d="M0 96q12-4 25 0t25 0t25 0t25 0M0 108q12-4 25 0t25 0t25 0t25 0" fill="none" stroke="#bfe0e6" stroke-width=".8"/>
    <path d="M10 98q14-24 34-18q14-12 28 0q14 2 20 18q-42 8-82 0z" fill="#b9a57a"/><path d="M22 92q10-14 24-9q16-6 34 9q-28 5-58 0z" fill="#8a9a5b"/><path d="M50 82v-9M55 82v-9M60 82v-9M65 82v-9M47 82h21M47 73h21l-10.500-7z" fill="#f6efdc" stroke="#d8c9a0" stroke-width="1.4"/>
    <path d="M28 88v-8" stroke="#6b4a32" stroke-width="1.5"/><circle cx="28" cy="78" r="4.500" fill="#6f8a4c"/>${shoes}</svg>`;
}
function plot(list, on, year) {
  const l = byDate(list), cols = year ? 7 : 5, rows = Math.max(year ? 5 : 3, Math.ceil(l.length / cols)), step = year ? 24 : 34, H = 14 + rows * step, gap = year ? 13 : 18;
  const beds = Array.from({ length: rows }, (_, r) => `<ellipse cx="50" cy="${step + 10 + r * step}" rx="47" ry="${year ? 4 : 6}" fill="#9a7250"/>`).join('');
  const plants = l.map((b, n) => {
    const x = (year ? 11 : 14) + (n % cols) * gap, y = step + 9 + Math.floor(n / cols) * step, h = [10, 17, 25][exTime(b) - 1], c = exCol(b), form = kindAt(b) % 3, top = y - h;
    const leaves = `<path d="M${x} ${y}v-${h}" stroke="#4f7a44" stroke-width="1.6"/><path d="M${x} ${y - h * 0.35}q-8 0-8-6q8 0 8 6M${x} ${y - h * 0.55}q8 0 8-6q-8 0-8 6" fill="#77a85c"/>`;
    // Moderado: capullo redondo. Intenso: en plena flor
    const bloom = !exHard(b) ? `<circle cx="${x}" cy="${top}" r="4" fill="${c}"/>`
      : form === 0 ? [0, 60, 120].map((a) => `<ellipse cx="${x}" cy="${top}" rx="2.400" ry="7" fill="${c}" transform="rotate(${a} ${x} ${top})"/>`).join('') + `<circle cx="${x}" cy="${top}" r="2.400" fill="#f6b91f"/>`
        : form === 1 ? `<path d="M${x - 6} ${top - 6}l3 3 3-5 3 5 3-3q1 11-6 11t-6-11z" fill="${c}"/>`
          : [[0, -5], [5, -1], [3, 5], [-3, 5], [-5, -1]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${top + dy}" r="3.200" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${top}" r="2.400" fill="#f6b91f"/>`;
    const art = `<rect x="${x - 9}" y="${y - 30}" width="18" height="32" fill="transparent"/>${leaves}${bloom}`;
    return `<g ${exTap(b, on, year)} ${on ? 'style="cursor:pointer"' : ''}>${year ? `<g transform="translate(${x} ${y}) scale(.68) translate(${-x} ${-y})">${art}</g>` : art}</g>`;
  }).join('');
  return `<svg viewBox="0 0 100 ${H}" class="ex-scene" ${on ? '' : 'aria-hidden="true"'}><rect width="100" height="${H}" fill="#e6f0d8"/>${beds}${plants}</svg>`;
}
const exArt = () => (globalThis.__greek() ? { draw: island, hint: 'Cada sandalia es una actividad. El color dice si fue moderada o intensa; el tamaño, cuánto rato. Toca una para verla.', year: 'Tu año en la isla' }
  : globalThis.__garden() ? { draw: plot, hint: 'Cada planta es una actividad. El color dice si fue moderada o intensa; la altura, cuánto rato. Toca una para verla.', year: 'Tu bancal del año' }
    : m_theme.vidOn() ? { draw: (list, on, year) => m_vidriera.draw(byDate(list), on, year, { hard: exHard, time: exTime, tap: exTap, night: m_theme.vidNight(), last: exui.last }), hint: 'Cada actividad es un vidrio. Los azules son moderados; los rojos y naranjas, intensos; el tamaño, cuánto rato. Toca uno para verlo.', year: 'Tu rosetón del año: un pétalo por mes' }
    : { draw: quilt, hint: 'Cada retal es una actividad. El color dice si fue moderada o intensa; el tamaño, cuánto rato. Toca uno para verlo.', year: 'La colcha del año' });
const exLegend = () => `<div class="sky-legend">${['Moderado', 'Intenso'].map((t, i) => `<span><i style="background:${EXCOL[exSkin()][i][0]}"></i>${t}</span>`).join('')}</div>`;
function exYear(y) {
  const art = exArt(), list = store.all('sky', (b) => b.date.startsWith(String(y)));
  return `<p class="small muted center">${art.year}. Toca para ver mes, ejercicio y tiempo.</p><div class="ex-all">${art.draw(list, true, true)}</div><div class="ex-info" data-ex-info aria-live="polite"></div>`;
}
reg({
  'ex.info'(el) {
    const b = store.get('sky', el.dataset.id), box = document.querySelector('[data-ex-info]'); if (!b || !box) return;
    document.querySelectorAll('.ex-all .on').forEach((x) => x.classList.remove('on'));
    el.classList.add('on');
    box.innerHTML = `<p><b>${cap(fmtMonth(b.date.slice(0, 7)).split(' ')[0])}</b> · ${esc(exWhat(b))}<br><span class="muted small">${fmtShort(b.date)}</span></p><button type="button" class="btn ghost sm" data-act="sky.open" data-id="${esc(b.id)}">Cambiar</button>`;
  },
});
const exMode = () => (globalThis.__space() ? 'galaxia' : globalThis.__isBasic?.() ? 'lista' : 'escena');
const exName = () => (globalThis.__space() ? 'Entrenamiento de astronauta' : 'Ejercicio');
const exSettings = () => '';
globalThis.__ejercicioSet = () => globalThis.__setSec('Temática', '<p class="small muted">Clásica: manta de retales o, con el fondo Vidrieras, una ventana que se va llenando de color y un rosetón con el año. Griega: sandalias sobre la isla. Jardín: plantas. Espacial: Entrenamiento de astronauta. Se elige en Configuración › Apariencia.</p>');
const Exercise = {
  get title() { return exName(); },
  mount() { m_vidriera.mount(); },
  render() {
    const basic = !!globalThis.__isBasic?.();
    if (basic) exui.view = 'anio';
    const space = globalThis.__space();
    const head = `<header class="page-head"><div><p class="eyebrow"><a href="${basic ? '#/hoy' : '#/salud'}">${basic ? '← Modo básico' : `← ${globalThis.__space() ? 'Enfermería' : 'Salud'}`}</a></p><h1>${icon('ejercicio')} ${exName()}</h1></div><button class="btn primary sm" data-act="ex.new">+ Hoy</button></header>
      <p class="muted small">${space ? 'Un cielo para tus días de movimiento: ⭐ moderado, 🪐 intenso. Sin metas ni rachas: cada punto de luz suma y los días sin él no restan.' : 'Tus días de movimiento. Sin metas ni rachas: cada uno suma y los días sin él no restan.'}</p>
      ${basic || !space ? '' : tabs([{ id: 'mes', label: 'Mes' }, { id: 'anio', label: 'Año' }], exui.view, 'ex.view')}`;
    const nav = (label) => `<div class="week-nav"><button class="icon-btn" data-act="ex.shift" data-v="-1" aria-label="Anterior">‹</button><strong>${label}</strong><button class="icon-btn" data-act="ex.shift" data-v="1" aria-label="Siguiente">›</button></div>`;
    const legend = `<div class="sky-legend">${MINCOL.map((c) => `<span><i style="background:${c[1]}"></i>${c[2]}</span>`).join('')}</div>`;
    if (!space && !basic) {
      const year = exui.view === 'anio', list = year ? store.all('sky', (b) => b.date.startsWith(String(exui.y))) : skyOf(exui.ym), art = exArt();
      return `${head}${tabs([{ id: 'mes', label: 'Mes' }, { id: 'anio', label: 'Año' }], exui.view, 'ex.view')}${nav(year ? String(exui.y) : fmtMonth(exui.ym))}
        ${year ? exYear(exui.y) : `${art.draw(list, true)}<p class="small muted">${art.hint}</p>`}${exStats(list)}${exLegend()}
        ${year || list.length ? '' : '<p class="muted small center">Aún no hay nada este mes. Cuando te muevas, añade el primero.</p>'}
        <button class="btn soft wide" data-act="ex.new">+ Añadir actividad</button>${exSettings()}`;
    }
    if (!space) {
      return `${head.slice(0, head.indexOf('</header>') + 9)}${nav(String(exui.y))}${exList(store.all('sky', (b) => b.date.startsWith(String(exui.y))))}${exSettings()}`;
    }
    if (exui.view === 'mes') {
      const list = skyOf(exui.ym);
      return `${head}${nav(fmtMonth(exui.ym))}<div class="sky-wrap">${skySvg(list, exui.ym, { interactive: true })}</div>${exStats(list)}${legend}
        ${list.length ? '' : '<p class="muted small center">Aún no hay luces este mes. Cuando te muevas, añade la primera.</p>'}
        <button class="btn soft wide" data-act="ex.new">+ Añadir actividad</button>${basic ? '' : exSettings()}`;
    }
    const all = store.all('sky', (b) => b.date.startsWith(String(exui.y)));
    return `${head}${nav(String(exui.y))}${exStats(all)}
      ${galaxySvg(exui.y)}${legend}${basic ? '' : exSettings()}`;
  },
};
{
  const base = Exercise.render.bind(Exercise);
  Exercise.render = function (r) {
    const list = globalThis.__isBasic?.() ? [] : store.all('health', (h) => h.kind === 'ejercicio');
    return base(r) + (list.length ? `<section class="block"><h3 class="section-title">Recordatorios</h3><div class="list">${list.map((h) => `<div class="row ${h.active === false ? 'is-done' : ''}"><button type="button" class="row-main" data-act="hl.edit" data-id="${h.id}"><span class="row-title">${esc(h.title)}</span><span class="row-meta">${(h.times || []).join(', ')}${h.active === false ? ' · en pausa' : ''}</span></button></div>`).join('')}</div></section>` : '');
  };
}

// =====================================================================
// V2.4.1: bloqueo de días y planificación automática de viajes
// =====================================================================
{
const { uid, today, addDays, addMonths, fmtShort } = m_utils;
const { openSheet, field, chips, toast, regChange } = m_ui;
const BT = { mudanza: '📦 Mudanza', viaje: '✈️ Viaje', examen: '📝 Examen importante', descanso: '🛌 Día de descanso' };
const blockedSet = () => {
  const set = new Set();
  for (const b of store.all('dayblocks')) {
    if (!store.get('events', b.evId)) continue;
    for (let d = b.from, n = 0; d <= (b.to || b.from) && n < 120; d = addDays(d, 1), n++) set.add(d);
  }
  return set;
};
let busy = false;
function applyDayBlocks() {
  if (busy) return; busy = true;
  try {
    const set = blockedSet(); if (!set.size) return;
    for (const t of store.all('tasks', (t) => t.date && t.date >= today() && !['done', 'dropped'].includes(t.status) && set.has(t.date))) {
      let nd = addDays(t.date, 1), n = 0; while (set.has(nd) && n++ < 120) nd = addDays(nd, 1);
      store.patch('tasks', t.id, { date: nd, origDate: t.origDate || t.date, movedFrom: t.date });
    }
  } finally { busy = false; }
}
const clampD = (d) => (d < today() ? today() : d);
function genTrip(b) {
  const t = today(), dest = b.dest || 'el viaje', mk = (n, title, date, extra = {}) => store.put('tasks', { id: `trip-${b.id}-${n}`, title, date: clampD(date), time: null, duration: null, important: false, basic: false, status: 'todo', steps: [], reminders: [], spent: 0, area: 'ocio', emoji: '✈️', tripId: b.id, ...extra });
  const mon7 = addMonths(b.from.slice(0, 7), -7) + b.from.slice(7), tight = mon7 < t;
  mk('req', `Revisar requisitos para el viaje a ${dest}`, addMonths(b.from.slice(0, 7), -2) + b.from.slice(7), { notes: 'Fechas provisionales: edítalas cuando quieras.', steps: ['Pasaporte o DNI en vigor (muchos países piden 6 meses de validez)', 'Visado, ETA o ESTA según el destino', 'Seguro de viaje', 'Reservas de transporte y alojamiento', 'Vacunas o requisitos sanitarios si hacen falta'].map((x) => ({ id: uid(), text: x, done: false })) });
  mk('pass', `Comprobar pasaporte y visados para ${dest}`, mon7, { important: true, notes: tight ? 'Vas justo de tiempo: mira esto cuanto antes (idealmente se revisa 7 meses antes).' : 'Se revisa al menos 7 meses antes.' });
  mk('wash', 'Lavar la ropa del viaje', addDays(b.from, -3));
  mk('dry', 'Tender y recoger la ropa', addDays(b.from, -2));
  mk('pack', 'Hacer la maleta', addDays(b.from, -1), { important: true });
}
reg({ 'day.block'() {
  openSheet({ title: 'Bloquear días', body: `${field('Motivo', chips('type', Object.entries(BT).map(([v, l]) => ({ v, l })), 'viaje'))}
    <div class="grid2">${field('Desde', `<input type="date" name="from" value="${/^#\/agenda/.test(location.hash) ? globalThis.__agSel() : today()}" required>`)}${field('Hasta', '<input type="date" name="to">')}</div>
    ${field('Destino (viajes)', '<input name="dest" placeholder="Ej.: Londres">', store.getLocal('tripAuto', false) ? 'Se crearán las tareas de preparación.' : 'Activa la planificación de viajes en Ajustes para crear tareas.')}`,
    onSubmit(o) {
      if (!o.from) return false;
      const to = o.to && o.to >= o.from ? o.to : o.from, id = uid(), ev = store.put('events', { title: `🚫 ${BT[o.type || 'viaje']}${o.dest ? ` · ${o.dest}` : ''}${to !== o.from ? ` (hasta ${fmtShort(to)})` : ''}`, date: o.from, time: null, duration: null, important: true, notes: 'Día bloqueado: borra este evento para desbloquearlo.' });
      const b = store.put('dayblocks', { id, type: o.type || 'viaje', from: o.from, to, dest: o.dest || '', evId: ev.id });
      if (b.type === 'viaje' && store.getLocal('tripAuto', false)) genTrip(b);
      applyDayBlocks(); toast('Días bloqueados. Lo programado se mueve al siguiente día libre.', { emoji: '🚫' });
    } });
} });
regChange({ 'trip.auto'(el) { store.setLocal('tripAuto', el.checked); } });
store.on((x) => { if (x.data) applyDayBlocks(); });
const _put = store.put.bind(store), tm = (x) => { const [h, m] = x.split(':'); return h * 60 + Number(m); };
store.put = (c, rec) => {
  if (c === 'tasks' || c === 'events') {
    const prev = store.data[c]?.[rec.id];
    if (c === 'tasks' && prev?.steps && rec.steps) rec = { ...rec, steps: rec.steps.map((x) => { const o = prev.steps.find((y) => y.id === x.id); return o?.day && !x.day ? { ...x, day: o.day } : x; }) };
    if (c === 'tasks' && prev && prev.date && rec.date && rec.date !== prev.date) rec = { ...rec, order: null, prio: (prev.prio || 0) + 1 };
    if (rec.time && rec.date && !(prev && prev.time === rec.time && prev.date === rec.date) && globalThis.__blockApplies) {
      const lock = store.all('blocks', (b) => b.kind === 'hide' && globalThis.__blockApplies(b, rec.date)).find((b) => tm(rec.time) >= tm(b.start) && tm(rec.time) < tm(b.end));
      if (lock) { rec = { ...rec, time: null }; toast(`«${lock.name}» es un bloque fijo: la dejo sin hora.`, { emoji: '🔒' }); }
    }
  }
  return _put(c, rec);
};
applyDayBlocks();
}

// =====================================================================
// CRONÓMETRO LIBRE: cronómetro, pomodoro, hiperfoco y cuenta atrás
// =====================================================================
const ding = (title, body) => { chime(); try { navigator.vibrate?.([200, 100, 200]); } catch {} if (document.hidden) showNow(title, body, '#/crono', 'crono-end'); };
const swEl = (w) => w.acc + (w.since ? Date.now() - w.since : 0);
const remOf = (s) => (s.endsAt ? s.endsAt - Date.now() : s.left || 0);

function assignSheet(min, label) {
  const opts = [...tasksOn(today()), ...inboxTasks()];
  openSheet({
    title: `¿Qué hiciste en ${fmtDur(min)}?`,
    body: `<p class="muted small">Marca una o varias tareas hechas en este tiempo (el tiempo se reparte entre ellas). ${label ? esc(label) : ''}</p>
      ${opts.length ? `<div class="list">${opts.map((t) => `<label class="row check-row"><input type="checkbox" name="taskIds[]" value="${t.id}"><span class="row-main"><span class="row-title">${esc(t.title)}</span></span></label>`).join('')}</div>` : ''}
      ${field('…o crea una nueva', '<input name="newTitle" placeholder="Ej.: ordenar papeles">')}
      ${toggle('markDone', 'Marcarlas como hechas', true)}`,
    submit: 'Guardar tiempo',
    onSubmit(o) {
      const ids = [...(o.taskIds || [])];
      if (o.newTitle) ids.push(newTask({ title: o.newTitle, date: today() }).id);
      const each = ids.length ? Math.max(1, Math.round(min / ids.length)) : 0;
      ids.forEach((id) => {
        const t = store.get('tasks', id);
        if (!t) return;
        store.patch('tasks', id, { spent: (t.spent || 0) + each });
        if (o.markDone) completeTask(id, { silent: true });
      });
      const log = get('swlog', []);
      put('swlog', [{ title: ids.length ? ids.map((id) => store.get('tasks', id)?.title).filter(Boolean).join(', ') : (label || 'Tiempo libre'), min, at: Date.now() }, ...log].slice(0, 20), { silent: true });
      toast(`${fmtDur(min)} registrados. ¡Bien hecho!`, { emoji: '⏱️' });
    },
  });
}

// ---- Pomodoro ----
function pomoAdvance(p, early) {
  const now = Date.now();
  if (p.phase === 'work') {
    const mins = early ? Math.max(0, Math.floor((p.total - remOf(p)) / 60000)) : p.work;
    p = { ...p, workMin: (p.workMin || 0) + mins };
    if (p.taskId && mins > 0) { const t = store.get('tasks', p.taskId); if (t) store.patch('tasks', t.id, { spent: (t.spent || 0) + mins }); }
    if (p.idx >= p.blocks) { p = { ...p, done: true, endsAt: null, left: 0 }; ding('🍅 ¡Pomodoro completado!', `${p.blocks} bloques hechos.`); }
    else if (p.brk > 0) { p = { ...p, phase: 'break', total: p.brk * 60000, endsAt: now + p.brk * 60000 }; ding('☕ Toca pausa', `${p.brk} min para respirar.`); }
    else { p = { ...p, idx: p.idx + 1, phase: 'work', total: p.work * 60000, endsAt: now + p.work * 60000 }; ding('🍅 Siguiente bloque', 'Sin pausa, seguimos.'); }
  } else {
    p = { ...p, idx: p.idx + 1, phase: 'work', total: p.work * 60000, endsAt: now + p.work * 60000 };
    ding('🍅 Vuelta al bloque', `Bloque ${p.idx} de ${p.blocks}.`);
  }
  put('pomo', p);
}
function pomoView() {
  const p = get('pomo', null);
  if (!p) {
    const opts = [...tasksOn(today()), ...inboxTasks()];
    return `<form class="card" data-submit="pomo.start">
      <p class="muted small">Bloques de concentración con pausas. Predefinido: 25 minutos de enfoque y 5 de pausa.</p>
      ${field('Nº de bloques', `${chips('blocks', [1, 2, 3, 4, 6].map((n) => ({ v: n, l: String(n) })), 4)}<input type="number" name="blocksCustom" min="1" max="12" inputmode="numeric" placeholder="Otro" class="sm-input">`)}
      <div class="grid2">${field('Minutos de enfoque', '<input type="number" name="work" min="1" max="180" value="25" inputmode="numeric">')}${field('Minutos de pausa', '<input type="number" name="brk" min="0" max="60" value="5" inputmode="numeric">')}</div>
      ${opts.length ? field('Tarea (opcional)', `<select name="taskId"><option value="">— Sin tarea concreta —</option>${opts.map((t) => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select>`) : ''}
      <button class="btn primary xl wide" type="submit">🍅 Iniciar pomodoro</button></form>`;
  }
  const dots = Array.from({ length: p.blocks }, (_, i) => `<span class="pdot ${i + 1 < p.idx || p.done ? 'done' : i + 1 === p.idx ? 'cur' : ''}"></span>`).join('');
  if (p.done) {
    return `<section class="card center"><div class="empty-emoji">🍅</div><h2>¡Pomodoro completado!</h2>
      <p>${plural(p.blocks, 'bloque', 'bloques')} · ${fmtDur(p.workMin || 0)} de enfoque.</p><div class="pdots">${dots}</div>
      <div class="stack"><button class="btn primary" data-act="pomo.assign">✅ Asignar tiempo a tareas</button><button class="btn ghost" data-act="pomo.close">Cerrar</button></div></section>`;
  }
  const rem = Math.max(0, remOf(p)), frac = p.total ? rem / p.total : 0, running = !!p.endsAt;
  const t = p.taskId && store.get('tasks', p.taskId);
  return `<section class="timer-box"><p class="eyebrow center">${p.phase === 'work' ? `Bloque ${p.idx} de ${p.blocks} · enfoque` : '☕ Pausa'}</p>${t ? `<p class="center"><strong>${esc(t.title)}</strong></p>` : ''}
    <div class="disk" id="p-disk" style="--deg:${frac * 360}deg"><div class="disk-center"><div id="p-time" class="timer-time">${fmtClock(rem)}</div></div></div>
    <div class="pdots">${dots}</div></section>
    <div class="focus-actions"><button class="btn soft" data-act="pomo.toggle">${running ? '⏸ Pausa' : '▶ Seguir'}</button><button class="btn soft" data-act="pomo.skip">⏭ Saltar</button><button class="btn ghost" data-act="pomo.stop">Parar</button></div>`;
}
regSubmit({
  'pomo.start'(o) {
    const work = clamp(num(o.work) || 25, 1, 180), brk = o.brk === '' || o.brk == null ? 5 : clamp(num(o.brk), 0, 60), blocks = clamp(num(o.blocksCustom) || num(o.blocks) || 4, 1, 12);
    put('pomo', { blocks, work, brk, idx: 1, phase: 'work', total: work * 60000, left: 0, endsAt: Date.now() + work * 60000, taskId: o.taskId || '', workMin: 0, done: false });
    toast('¡A por el primer bloque!', { emoji: '🍅' });
  },
  'cd.start'(o) {
    const min = num(o.minCustom) || num(o.min) || 10;
    put('cdown', { total: min * 60000, left: 0, endsAt: Date.now() + min * 60000, label: o.label || '', ended: false });
  },
  'hyper.start'(o) {
    if (!o.target) { toast('Elige en qué te vas a concentrar.'); return; }
    const [kind, id] = o.target.split(':');
    put('hyper', { kind, id, acc: 0, since: Date.now() });
    toast('Hiperfoco en marcha. 🎯', { emoji: '🎯' });
  },
});
reg({
  'pomo.toggle'() { const p = get('pomo'); if (!p) return; put('pomo', p.endsAt ? { ...p, left: p.endsAt - Date.now(), endsAt: null } : { ...p, endsAt: Date.now() + p.left }); },
  'pomo.skip'() { const p = get('pomo'); if (p && !p.done) pomoAdvance(p, true); },
  'pomo.stop'() { const p = get('pomo'); if (!p) return; const done = p.phase === 'work' ? Math.max(0, Math.floor((p.total - remOf(p)) / 60000)) : 0; const total = (p.workMin || 0) + done; put('pomo', null); if (p.taskId && done > 0) { const t = store.get('tasks', p.taskId); if (t) store.patch('tasks', t.id, { spent: (t.spent || 0) + done }); } if (total > 0 && !p.taskId) assignSheet(total, 'Pomodoro'); else toast('Pomodoro parado. Lo que hiciste cuenta.', { emoji: '💛' }); },
  'pomo.assign'() { const p = get('pomo'); if (p) assignSheet(Math.max(1, p.workMin || 1), 'Pomodoro'); put('pomo', null, { silent: true }); },
  'pomo.close'() { put('pomo', null); },
});

// ---- Cuenta atrás ----
function cdView() {
  const c = get('cdown', null);
  if (!c) {
    const mins = [5, 10, 15, 25, 30, 45, 60, 90];
    return `<form class="card" data-submit="cd.start"><p class="muted small">Pon un tiempo y avisa cuando acabe.</p>
      ${field('Minutos', `${chips('min', mins.map((m) => ({ v: m, l: fmtDur(m) })), 10)}<input type="number" name="minCustom" min="1" max="720" inputmode="numeric" placeholder="Otro (min)" class="sm-input">`)}
      ${field('Para qué (opcional)', '<input name="label" placeholder="Ej.: recoger la cocina">')}
      <button class="btn primary xl wide" type="submit">⏳ Empezar cuenta atrás</button></form>`;
  }
  if (c.ended) return `<section class="card center"><div class="empty-emoji">⏰</div><h2>¡Tiempo!</h2>${c.label ? `<p>${esc(c.label)}</p>` : ''}<div class="stack"><button class="btn primary" data-act="cd.again">Otra vez</button><button class="btn ghost" data-act="cd.close">Cerrar</button></div></section>`;
  const rem = Math.max(0, remOf(c)), frac = c.total ? rem / c.total : 0, running = !!c.endsAt;
  return `<section class="timer-box">${c.label ? `<p class="center"><strong>${esc(c.label)}</strong></p>` : ''}
    <div class="disk" id="cd-disk" style="--deg:${frac * 360}deg"><div class="disk-center"><div id="cd-time" class="timer-time">${fmtClock(rem)}</div></div></div></section>
    <div class="focus-actions"><button class="btn soft" data-act="cd.toggle">${running ? '⏸ Pausa' : '▶ Seguir'}</button><button class="btn soft" data-act="cd.add">+1 min</button><button class="btn ghost" data-act="cd.close">Cancelar</button></div>`;
}
reg({
  'cd.toggle'() { const c = get('cdown'); if (c) put('cdown', c.endsAt ? { ...c, left: c.endsAt - Date.now(), endsAt: null } : { ...c, endsAt: Date.now() + c.left }); },
  'cd.add'() { const c = get('cdown'); if (!c) return; if (c.endsAt) put('cdown', { ...c, total: c.total + 60000, endsAt: c.endsAt + 60000 }); else put('cdown', { ...c, total: c.total + 60000, left: c.left + 60000 }); },
  'cd.again'() { const c = get('cdown'); if (c) put('cdown', { ...c, ended: false, left: 0, endsAt: Date.now() + c.total }); },
  'cd.close'() { put('cdown', null); },
});

// ---- Hiperfoco ----
function hyperTarget(h) {
  if (h.kind === 'project') { const p = store.get('projects', h.id); return p ? { rec: p, coll: 'projects', name: `${p.emoji || '🗂️'} ${p.name}` } : null; }
  if (h.kind === 'goal') { const g = store.get('goals', h.id); return g ? { rec: g, coll: 'goals', name: `🎯 ${g.title}` } : null; }
  const x = store.get('health', h.id);
  return x ? { rec: x, coll: 'health', name: `🌱 ${x.title}` } : null;
}
function hyperView() {
  const h = get('hyper', null);
  if (!h) {
    const yr = new Date().getFullYear();
    const projs = store.all('projects', (p) => p.status !== 'hecho');
    const goals = store.all('goals', (g) => Number(g.year) === yr && !g.completed);
    const habits = store.all('health', (x) => x.active !== false);
    if (!projs.length && !goals.length && !habits.length) return empty('🎯', 'Crea antes un proyecto, un objetivo o un hábito (en Salud) para poder concentrarte en él.', '<a class="btn" href="#/inicio">Ir a Inicio</a>');
    return `<form class="card" data-submit="hyper.start"><p class="muted small">Elige UNA cosa y pon el cronómetro. Se irán sumando tus horas y, al parar, marcas los pasos o hitos que alcanzaste.</p>
      <div class="field"><label>¿En qué te concentras?</label><select name="target" required><option value="">— Elige —</option>
      ${projs.length ? `<optgroup label="Proyectos">${projs.map((p) => `<option value="project:${p.id}">${esc(p.emoji || '🗂️')} ${esc(p.name)}${p.focusMin ? ` (${f1(p.focusMin / 60)} h)` : ''}</option>`).join('')}</optgroup>` : ''}
      ${goals.length ? `<optgroup label="Objetivos del año">${goals.map((g) => `<option value="goal:${g.id}">🎯 ${esc(g.title)}${g.focusMin ? ` (${f1(g.focusMin / 60)} h)` : ''}</option>`).join('')}</optgroup>` : ''}
      ${habits.length ? `<optgroup label="Hábitos">${habits.map((x) => `<option value="habit:${x.id}">🌱 ${esc(x.title)}${x.focusMin ? ` (${f1(x.focusMin / 60)} h)` : ''}</option>`).join('')}</optgroup>` : ''}</select></div>
      <button class="btn primary xl wide" type="submit">🎯 Empezar hiperfoco</button></form>`;
  }
  const tg = hyperTarget(h);
  if (!tg) return `<div class="card"><p>Eso ya no existe.</p><button class="btn" data-act="hyper.discard">Cerrar</button></div>`;
  const ms = swEl(h), running = !!h.since;
  return `<section class="stopwatch ${running ? 'running' : ''}"><p class="eyebrow center">Hiperfoco</p><p class="center"><strong>${esc(tg.name)}</strong></p>
    <div id="hy-time" class="sw-time">${fmtClock(ms)}</div>
    ${tg.rec.focusMin ? `<p class="small muted center">Acumulado antes: ${f1(tg.rec.focusMin / 60)} h</p>` : ''}
    <div class="sw-actions">${running ? '<button class="btn soft xl" data-act="hyper.pause">⏸ Pausa</button>' : '<button class="btn primary xl" data-act="hyper.resume">▶ Seguir</button>'}
    <button class="btn soft" data-act="hyper.stop">✅ Terminar y guardar</button><button class="btn ghost" data-act="hyper.discard">Descartar</button></div></section>`;
}
function hyperSheet() {
  const h = get('hyper'); if (!h) return;
  const tg = hyperTarget(h); if (!tg) { put('hyper', null); return; }
  const min = Math.round(h.acc / 60000);
  let list = [];
  if (h.kind === 'project') list = store.all('tasks', (t) => t.projectId === h.id && t.status === 'todo').map((t) => ({ v: t.id, l: t.title }));
  if (h.kind === 'goal') list = (tg.rec.milestones || []).filter((m) => !m.done).map((m) => ({ v: m.id, l: m.text }));
  openSheet({
    title: `Hiperfoco: ${min ? fmtDur(min) : 'menos de 1 min'}`,
    body: `<p class="lead">${esc(tg.name)}</p>
      ${list.length ? `<p class="label">¿Alcanzaste algún paso o hito?</p><div class="list">${list.map((x) => `<label class="row check-row"><input type="checkbox" name="reach[]" value="${esc(x.v)}"><span class="row-main"><span class="row-title">${esc(x.l)}</span></span></label>`).join('')}</div>` : '<p class="muted small">Se sumará este tiempo a tus horas acumuladas.</p>'}`,
    submit: 'Guardar sesión',
    onSubmit(o) {
      const reach = o.reach || [];
      if (min > 0) store.patch(tg.coll, tg.rec.id, { focusMin: (Number(tg.rec.focusMin) || 0) + min });
      if (h.kind === 'project') reach.forEach((id) => completeTask(id, { silent: true }));
      if (h.kind === 'goal' && reach.length) { const g = store.get('goals', h.id); store.patch('goals', h.id, { milestones: g.milestones.map((m) => (reach.includes(m.id) ? { ...m, done: true } : m)) }); }
      put('swlog', [{ title: `Hiperfoco: ${tg.name}`, min: Math.max(1, min), at: Date.now() }, ...get('swlog', [])].slice(0, 20), { silent: true });
      put('hyper', null);
      toast(`${reach.length ? `${plural(reach.length, 'paso alcanzado', 'pasos alcanzados')} · ` : ''}${fmtDur(Math.max(1, min))} sumados.`, { emoji: '🎯' });
    },
  });
}
reg({
  'hyper.pause'() { const h = get('hyper'); if (h) put('hyper', { ...h, acc: swEl(h), since: null }); },
  'hyper.resume'() { const h = get('hyper'); if (h) put('hyper', { ...h, since: Date.now() }); },
  'hyper.stop'() { const h = get('hyper'); if (!h) return; put('hyper', { ...h, acc: swEl(h), since: null }); hyperSheet(); },
  'hyper.discard'() { put('hyper', null); },
});

// ---- Vista principal ----
const CMODES = [{ id: 'crono', label: 'Crono' }, { id: 'pomo', label: 'Pomodoro' }, { id: 'hyper', label: 'Hiperfoco' }, { id: 'cd', label: 'Cuenta atrás' }];
const Crono = {
  title: 'Cronómetro',
  render() {
    const m = get('cronoMode', 'crono');
    let body = '';
    if (m === 'crono') {
      const w = get('stopwatch', { acc: 0, since: null }), ms = swEl(w), running = !!w.since;
      const log = get('swlog', []).slice(0, 5);
      body = `<p class="muted">Dale a empezar y ponte con lo que sea. Luego marcas una o varias tareas que hiciste en ese tiempo.</p>
        <section class="stopwatch ${running ? 'running' : ''}"><div id="sw-time" class="sw-time">${fmtClock(ms)}</div>
        <div class="sw-actions">${running ? '<button class="btn soft xl" data-act="sw.pause">⏸ Pausa</button>' : `<button class="btn primary xl" data-act="sw.start">▶ ${ms ? 'Seguir' : 'Iniciar cronómetro'}</button>`}
        ${ms ? '<button class="btn soft" data-act="sw.assign">✅ Terminar y asignar</button><button class="btn ghost" data-act="sw.reset">Reiniciar</button>' : ''}</div></section>
        ${log.length ? `<section class="block"><h3 class="section-title">Últimos registros</h3><div class="list compact">${log.map((l) => `<div class="row mini"><span class="row-title">${esc(l.title)}</span><span class="muted small">${fmtDur(l.min)}</span></div>`).join('')}</div></section>` : ''}`;
    } else if (m === 'pomo') body = pomoView();
    else if (m === 'hyper') body = hyperView();
    else body = cdView();
    return `<header class="page-head"><div><p class="eyebrow">Sin preparar nada</p><h1>${icon('crono')} Cronómetro libre</h1></div></header>${tabs(CMODES, m, 'crono.mode')}<div class="tab-body">${body}</div>${m === 'crono' || m === 'cd' ? '<button type="button" class="btn ghost wide" data-act="spot.set">🎵 Lista de Spotify</button>' : ''}`;
  },
  mount() { this.iv = setInterval(paint, 250); },
  unmount() { clearInterval(this.iv); },
};
function paint() {
  const set1 = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
  const disk = (id, s) => { const e = document.getElementById(id); if (e && s.total) e.style.setProperty('--deg', `${Math.max(0, remOf(s)) / s.total * 360}deg`); };
  const w = get('stopwatch', null); if (w) set1('sw-time', fmtClock(swEl(w)));
  const h = get('hyper', null); if (h) set1('hy-time', fmtClock(swEl(h)));
  const p = get('pomo', null); if (p && !p.done) { set1('p-time', fmtClock(Math.max(0, remOf(p)))); disk('p-disk', p); }
  const c = get('cdown', null); if (c && !c.ended) { set1('cd-time', fmtClock(Math.max(0, remOf(c)))); disk('cd-disk', c); }
}
setInterval(() => {
  const p = get('pomo', null);
  if (p && p.endsAt && !p.done && Date.now() >= p.endsAt) pomoAdvance(p, false);
  const c = get('cdown', null);
  if (c && c.endsAt && !c.ended && Date.now() >= c.endsAt) { put('cdown', { ...c, ended: true, endsAt: null, left: 0 }); ding('⏰ ¡Tiempo!', c.label || 'Se acabó la cuenta atrás.'); }
}, 500);
reg({
  'crono.mode'(el) { put('cronoMode', el.dataset.v); },
  'crono.goto'(el) { put('cronoMode', el.dataset.v, { silent: true }); location.hash = '#/crono'; },
  'sw.assign'() {
    const w = get('stopwatch', { acc: 0, since: null });
    const min = Math.max(1, Math.round(swEl(w) / 60000));
    put('stopwatch', { acc: swEl(w), since: null });
    assignSheet(min, 'Cronómetro');
    // al guardar se reinicia el cronómetro
    const form = document.querySelector('#sheet-root form');
    form?.addEventListener('submit', () => put('stopwatch', { acc: 0, since: null }, { silent: true }));
  },
});
globalThis.__pillExtra = (r) => {
  if (r.name === 'crono') return null;
  const p = get('pomo', null);
  if (p && !p.done) return `<a href="#/crono" data-act="crono.goto" data-v="pomo">🍅 ${fmtClock(Math.max(0, remOf(p)))} · ${p.phase === 'work' ? `bloque ${p.idx}/${p.blocks}` : 'pausa'}</a>`;
  const h = get('hyper', null);
  if (h && h.since) return `<a href="#/crono" data-act="crono.goto" data-v="hyper">🎯 ${fmtClock(swEl(h))} · Hiperfoco</a>`;
  const c = get('cdown', null);
  if (c && !c.ended) return `<a href="#/crono" data-act="crono.goto" data-v="cd">⏳ ${fmtClock(Math.max(0, remOf(c)))}</a>`;
  return null;
};
{
  const SW = m_views_stopwatch.default;
  SW.render = Crono.render; SW.mount = Crono.mount; SW.unmount = Crono.unmount;
}

// =====================================================================
// OBJETIVOS: plantillas
// =====================================================================
const TPLS = [
  { e: '🏃', title: 'Hacer más ejercicio', why: 'Sentirme con más energía', ms: ['Moverme 2 días por semana durante un mes', 'Subir a 3 días por semana', 'Probar una actividad nueva', 'Mantener la rutina 3 meses', 'Una salida larga (ruta, bici o similar)'] },
  { e: '🐷', title: 'Ahorrar', why: 'Tener tranquilidad y margen', ms: ['Decidir una cantidad objetivo', 'Revisar y recortar suscripciones', 'Automatizar una transferencia mensual', 'Colchón de 1 mes de gastos', 'Colchón de 3 meses de gastos'] },
  { e: '📚', title: 'Leer más', why: 'Desconectar de las pantallas', ms: ['Elegir los libros del año', 'Leer 10 páginas al día durante 2 semanas', 'Terminar el primer libro', 'Leer 6 libros', 'Leer 12 libros'] },
  { e: '😴', title: 'Dormir mejor', why: 'Despertar con más energía', ms: ['Fijar una hora de acostarme', 'Dejar las pantallas 30 min antes', 'Una semana siguiendo la rutina', 'Un mes siguiendo la rutina'] },
  { e: '🥗', title: 'Comer más a gusto y mejor', why: 'Cuidar mi cuerpo sin agobios', ms: ['Planificar el menú semanal', 'Cocinar en casa 3 días por semana', 'Probar 5 recetas nuevas', 'Un mes con el menú planificado'] },
  { e: '🗣️', title: 'Aprender un idioma o una habilidad', why: 'Algo que me ilusiona', ms: ['Elegir método o curso', '10 minutos al día durante 2 semanas', 'Completar el primer bloque', 'Tener una conversación o primera práctica real'] },
  { e: '📵', title: 'Reducir el tiempo de pantalla', why: 'Recuperar atención y tiempo', ms: ['Medir mi uso actual', 'Fijar límites en las apps que más me quitan', 'Un día a la semana con menos pantalla', 'Un mes manteniéndolo'] },
  { e: '🏠', title: 'Ordenar y simplificar mi casa', why: 'Un espacio que me calme', ms: ['Ordenar una superficie al día durante una semana', 'Un armario o cajón por semana', 'Donar o tirar lo que no uso', 'Mantener la zona ordenada un mes'] },
  { e: '💚', title: 'Cuidar mi salud mental', why: 'Estar mejor conmigo', ms: ['Anotar cómo me siento a diario durante 2 semanas', 'Hablar con alguien de confianza', 'Pedir cita con un especialista si lo necesito', 'Mantener una rutina de autocuidado un mes'] },
  { e: '✈️', title: 'Hacer un viaje', why: 'Desconectar y disfrutar', ms: ['Elegir destino y fechas', 'Fijar presupuesto', 'Reservar transporte', 'Reservar alojamiento', 'Preparar la maleta'] },
];
globalThis.__goalTemplates = (open) => {
  openSheet({
    title: 'Empezar un objetivo',
    body: `<p class="muted small">Elige una plantilla de las clásicas (puedes cambiar todo después) o empieza en blanco.</p>
      <div class="list">${TPLS.map((t, i) => `<div class="row"><button type="button" class="row-main" data-act="gt.pick" data-i="${i}"><span class="row-title">${t.e} ${esc(t.title)}</span><span class="row-meta">${t.ms.length} hitos</span></button></div>`).join('')}</div>
      <button type="button" class="btn soft wide" data-act="gt.blank">✏️ En blanco</button>`,
    onAction(act, el) {
      if (act === 'gt.pick') { const t = TPLS[Number(el.dataset.i)]; closeSheet(); open({ title: t.title, why: t.why, milestones: t.ms.map((text) => ({ id: uid(), text, done: false })) }); return true; }
      if (act === 'gt.blank') { closeSheet(); open(null); return true; }
      return false;
    },
  });
};

return { Exercise, Game, VERSION };
})();

