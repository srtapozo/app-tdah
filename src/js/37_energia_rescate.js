// ===== V2.4.3.0 · ENERGÍA Y RESCATE =====
const m_energy = (() => {
const { store } = m_store;
const { esc, today, addDays, plural, fmtShort, fmtClock } = m_utils;
const { day, patchDay } = m_core;
const { itemsForDate } = m_core;
const { reg, regSubmit, openSheet, closeSheet, toast, chips, actions } = m_ui;
const { icon, svg } = m_icons;
const { MOODS5 } = m_views_today;
const Rescue = m_views_rescue.default;

const ld = () => globalThis.__bday?.() || today();
const lvl = (dd = day()) => (dd.battery ? 'ahorro' : dd.energy === 'alta' ? 'alta' : dd.energy ? 'media' : null);
globalThis.__lvl = lvl;
const ORD = { ahorro: 0, media: 1, alta: 2 };
const LV = { alta: ['⚡', 'Alta'], media: ['🙂', 'Media'], ahorro: ['🔋', 'Ahorro'] };
const setLevel = (ch) => [...new Set([today(), ld()])].forEach((d) => patchDay(d, ch));
globalThis.__energyChip = () => { const l = lvl(); const t = l ? LV[l][1] : 'Energía'; return `<button type="button" class="energy-chip lv-${l || 'none'}" data-act="energy.open" aria-label="Energía: ${t}. Cambiarla" title="Cambiar mi energía"><i class="edot"></i>${t}</button>`; };

// ---------- Selector de energía (desde cualquier pantalla) ----------
function openEnergy() {
  const l = lvl();
  const opt = (v, e, t, s) => `<button type="button" class="energy-opt ${l === v ? 'on' : ''}" data-act="energy.pick" data-v="${v}"><span class="eo-e"><i class="edot lv-${v}"></i></span><span><strong>${t}</strong><small>${s}</small></span></button>`;
  openSheet({
    title: 'Tu energía ahora',
    body: `<p class="muted">Puedes cambiarla cuando quieras durante el día. Si no la cambias, se queda así hasta mañana.</p>
      ${opt('alta', '⚡', 'Alta', 'Todo en una sola lista')}
      ${opt('media', '🙂', 'Media', 'Urgentes y esenciales primero, con semáforo')}
      ${opt('ahorro', '🔋', 'Ahorro de batería', 'Solo esenciales, calendario y cosas amables')}`,
    footer: '<button type="button" class="btn ghost" data-act="sheet.close">Cerrar</button>',
  });
}
function askMood(from, to) {
  openSheet({
    title: 'Has subido de energía',
    submit: 'Guardar',
    body: `<p class="muted">¿Cómo estás ahora? Lo guardo para ver cómo cambia tu ánimo a lo largo del día.</p>
      ${chips('mood', MOODS5.map(([v, em, l]) => ({ v, l: `${em} ${l}` })), '')}`,
    onSubmit(o) {
      if (!o.mood) { toast('Elige una cara.', { emoji: '🙂' }); return false; }
      const m = Number(o.mood), dd = day();
      setLevel({ moodLog: [...(dd.moodLog || []), { at: Date.now(), mood: m, from, to }] });
      if (m <= 2) setTimeout(lowMood, 60);
    },
  });
}
function lowMood() {
  openSheet({
    title: 'Gracias por contarlo',
    body: '<p class="lead">¿Prefieres terminar el día o hacemos un par de tareas?</p><p class="muted small">Las dos opciones valen.</p>',
    footer: '<button type="button" class="btn ghost" data-act="mood.end">Terminar el día</button><button type="button" class="btn primary" data-act="mood.two">Un par de tareas</button>',
    onAction(act) {
      if (act === 'mood.end') { closeSheet(); actions['day.end']?.(); return true; }
      if (act === 'mood.two') { closeSheet(); toast('Vale: solo un par, sin prisa.', { emoji: '💛' }); location.hash = '#/hoy'; return true; }
      return false;
    },
  });
}
reg({
  'energy.open'() { openEnergy(); },
  'energy.pick'(el) {
    const v = el.dataset.v, prev = lvl();
    closeSheet();
    if (v === prev) return;
    if (v === 'ahorro') { location.hash = '#/rescate/bateria'; return; }
    setLevel({ energy: v, battery: false });
    toast(v === 'alta' ? 'Energía alta. Todo a la vista.' : 'Energía media. Primero lo urgente y lo esencial.', { emoji: v === 'alta' ? '⚡' : '🙂' });
    if (prev && ORD[v] > ORD[prev]) askMood(prev, v);
  },
  'battery.off'() {
    setLevel({ battery: false, energy: 'media' });
    toast('Has salido del modo ahorro. A tu ritmo.', { emoji: '🔋' });
    askMood('ahorro', 'media');
  },
});

// ---------- Tarea nueva para hoy: ¿urgente o mañana? ----------
globalThis.__newTodayAsk = (t) => {
  const l = lvl();
  if (!t?.id || t.urgent || t.date !== today() || (l !== 'media' && l !== 'ahorro')) return;
  setTimeout(() => openSheet({
    title: 'Tarea nueva para hoy',
    body: `<p class="lead">¿Esta tarea es urgente o puede esperar a mañana?</p><p class="muted">«${esc(t.title)}»</p>`,
    footer: `<button type="button" class="btn ghost" data-act="na.wait" data-id="${t.id}">Puede esperar a mañana</button><button type="button" class="btn primary" data-act="na.urgent" data-id="${t.id}">🚨 Es urgente</button>`,
    onAction(act, el) {
      if (act === 'na.urgent') { store.patch('tasks', el.dataset.id, { urgent: true }); closeSheet(); toast('Anotada como urgente.', { emoji: '🚨' }); return true; }
      if (act === 'na.wait') { store.patch('tasks', el.dataset.id, { date: addDays(today(), 1) }); closeSheet(); toast('Pasada a mañana. Sin prisa.', { emoji: '🌙' }); return true; }
      return false;
    },
  }), 60);
};

// ---------- Día anterior sin cerrar: tareas atrasadas a la Bandeja ----------
function rollover() {
  try {
    const d = ld();
    const late = store.all('tasks', (t) => t.status === 'todo' && t.date && t.date < d && !(t.endDate && t.endDate >= d) && !t.choreId && !t.reviewId && !t.projectId);
    // Las novedades de las oposiciones no se van a la Bandeja: siguen en Hoy y en Radar hasta marcarlas
    late.filter((t) => t.opos).forEach((t) => store.patch('tasks', t.id, { date: d }));
    const rest = late.filter((t) => !t.opos);
    if (!rest.length) return;
    rest.forEach((t) => store.patch('tasks', t.id, { date: null, time: null, endDate: null, origDate: t.origDate || t.date, movedFrom: t.date, late: true }));
    if (store.getLocal('lateToast') !== d) { store.setLocal('lateToast', d, { silent: true }); toast('Lo de otros días te espera en la Bandeja, sin prisa.', { emoji: '📥', ms: 6000 }); }
  } catch (e) { console.error(e); }
}
setTimeout(rollover, 1500);
setInterval(rollover, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) rollover(); });

// ---------- Rescate nuevo ----------
const IDEAS = ['Tumbarme sin pantalla', 'Beber agua o té despacio', 'Escuchar una canción entera', 'Mirar por la ventana', 'Estirarme con calma', 'Echarme agua fresca en la cara', 'Cerrar los ojos con música suave', 'Salir un momento al aire libre', 'Abrazar a alguien, a una mascota o a un cojín', 'Garabatear sin objetivo'];
const PHRASES = [
  'Hoy no tienes que poder con todo. Con hacer una cosa pequeña ya es suficiente.',
  'El cansancio no es un fallo: es información. Tu cuerpo te está pidiendo algo.',
  'Un día difícil no borra todo lo que ya has hecho.',
  'No tienes que merecerte el descanso. Descansar también es necesario.',
  'Lo estás intentando en condiciones que no siempre son fáciles. Eso cuenta.',
  'Puedes ir despacio. Despacio también es avanzar.',
  'Si hoy solo has sobrevivido, hoy has hecho bastante.',
  'Háblate como le hablarías a alguien a quien quieres.',
  'Empezar es lo más difícil, y ya estás aquí, leyendo esto. Es un comienzo.',
  'Esto es una mala racha, no es quién eres.',
  'Los días malos pasan, aunque ahora no lo parezca.',
  'Una respiración lenta ya es un cuidado. Puedes hacer una ahora mismo.',
  'No hace falta que salga perfecto. A medias también sirve.',
  'Pedir ayuda no es rendirse. Es una forma de seguir.',
  'Tus límites de hoy son reales. Respetarlos no es debilidad.',
  'No vas tarde: vas a tu propio ritmo.',
  'Mañana puede ser distinto, y hoy puede ser suficiente tal y como es.',
  'Cuidarte también es una tarea, y de las importantes.',
  'No tienes que resolverlo todo ahora.',
  'Sentir mucho no significa hacerlo mal. Significa que te importa.',
  'Si no puedes con la lista, quédate con una sola cosa. Solo una.',
  'Cada vez que paras a cuidarte, aprendes algo sobre lo que necesitas.',
  'Eres más que lo que consigues hacer hoy.',
  'A veces lo mejor es parar, beber agua y volver cuando se pueda.',
  'No tienes que explicarle a nadie por qué hoy cuesta más.',
  'Lo que hoy pesa, repartido en pasos pequeños, pesa menos.',
  'Has pasado por días difíciles antes y has llegado hasta aquí.',
  'Tu valor no depende de lo productiva que seas.',
  'Está bien no estar bien. Y está bien pedir un rato de calma.',
  'Estás haciendo lo que puedes con lo que tienes hoy, y eso basta.',
];
const back = '<div class="focus-top"><a href="#/rescate" class="btn ghost sm">' + svg('left') + ' Rescate</a></div>';
const restIdeas = () => [...IDEAS, ...(store.settings.restIdeas || [])];
let phr = -1, restT = null;

function hubNew() {
  const l = lvl(), full = l !== 'ahorro';
  const card = (cls, ico, title, sub, el) => el.replace('>', ` class="rescue-card ${cls}"><span class="rc-ico">${ico}</span><span class="rc-title">${title}</span><span class="rc-sub">${sub}</span>`);
  const cards = [
    full && card('r-houston', globalThis.__greek() ? m_griega.art('houston') : icon('houston'), globalThis.__name('houston'), 'No consigo empezar. Elige tú por mí; el tiempo solo corre cuando pulse «Empezar».', '<button data-act="rescue.houston">') + (full ? '</button>' : ''),
    full && card('r-urgente', icon('urgente'), 'Semáforo', 'Tengo demasiado. Ayúdame a decidir: hoy, después o soltar.', '<a href="#/rescate/urgente">') + (full ? '</a>' : ''),
    card('r-ancla', icon('ancla'), 'Anclaje', 'Necesito volver al presente o un chute de dopamina.', '<a href="#/rescate/ancla">') + '</a>',
    globalThis.__modOn('donde') && card('r-ancla', icon('donde'), 'No encuentro algo', 'Míralo entre lo que guardaste, sin dar vueltas.', '<button data-act="dp.open">') + '</button>',
    card('r-bateria', svg('sofa'), 'Descanso sin culpa', 'Parar también suma: un rato de descanso con temporizador.', '<a href="#/rescate/descanso">') + '</a>',
    card('r-ancla', svg('chat'), 'Necesito unas palabras de ánimo', 'Una frase amable, y las que quieras después.', '<a href="#/rescate/animo">') + '</a>',
    full && card('r-urgente', svg('notes'), 'Vaciar la cabeza', 'Escribirlo todo sin orden. Se guarda en tu cuaderno.', '<a href="#/rescate/cabeza">') + (full ? '</a>' : ''),
  ].filter(Boolean);
  return `<header class="page-head"><div><p class="eyebrow">Zona de rescate</p><h1>${icon('rescate')} ¿Qué necesitas ahora?</h1></div></header>
    <p class="muted">Elige lo que más se parezca a este momento. No hay respuesta incorrecta.</p>
    <div class="rescue-grid">${cards.join('')}</div>
    <div class="stack"><button class="btn ghost" data-act="energy.open">⚡ Cambiar mi energía</button></div>`;
}
function restView() {
  const st = store.getLocal('rest', null), min = Number(store.getLocal('restMin', 10));
  if (st) {
    const left = st.endsAt - Date.now();
    return `${back}<section class="card calm center"><h1>🛋️ ${left > 0 ? 'Descansando' : 'Descanso completado'}</h1><p class="lead">${esc(st.idea)}</p>
      <p class="clock-big" id="rest-clock">${left > 0 ? fmtClock(left) : '00:00'}</p>
      <p class="muted">${left > 0 ? 'Este rato es tuyo. No hay nada que demostrar.' : 'Lo has hecho: parar también es avanzar.'}</p>
      <div class="stack"><button class="btn primary" data-act="rest.finish">${left > 0 ? 'He terminado' : 'Recoger mi descanso'}</button>${left > 0 ? '<button class="btn ghost" data-act="rest.cancel">Cancelar</button>' : ''}</div></section>`;
  }
  const ideas = restIdeas();
  return `${back}<h1>🛋️ Descanso sin culpa</h1>
    <p class="muted">Parar también es parte del plan. Cada descanso suma <strong>1 🪙</strong> y un punto de descanso.</p>
    <p class="label">¿Cuánto rato?</p><div class="chips">${[5, 10, 15, 20, 30].map((m) => `<button type="button" class="chip-btn ${m === min ? 'on' : ''}" data-act="rest.min" data-v="${m}">${m} min</button>`).join('')}</div>
    <p class="label">Elige uno</p><div class="list">${ideas.map((t, i) => `<div class="row"><button class="row-main" data-act="rest.start" data-i="${i}"><span class="row-title">${esc(t)}</span></button></div>`).join('')}</div>
    <form class="capture slim" data-submit="rest.add"><input name="text" placeholder="Añadir mi propio descanso" aria-label="Nuevo descanso" autocomplete="off"><button class="btn soft" type="submit" aria-label="Añadir">${svg('plus')}</button></form>
    <p class="small muted">Puntos de descanso: <strong>${store.settings.restPts || 0}</strong></p>`;
}
function headView() {
  return `${back}<h1>📝 Vaciar la cabeza</h1><p class="muted">Escribe todo lo que te da vueltas, sin orden y sin filtro. Se guarda en tu cuaderno, con fecha, y solo lo ves tú.</p>
    <form data-submit="head.save" class="block"><textarea name="body" rows="9" placeholder="Lo que sea…" aria-label="Lo que me da vueltas" autofocus></textarea>
      <p class="label">Etiqueta (opcional)</p>${chips('tag', [{ v: '', l: 'Ninguna' }, { v: 'psi', l: '🩺 Para el psicólogo/psiquiatra' }], '')}
      <button class="btn primary wide" type="submit">Guardar en el cuaderno</button></form>`;
}
function animoView() {
  if (phr < 0) phr = Math.floor(Math.random() * PHRASES.length);
  return `${back}<section class="card calm center"><p class="eyebrow">Para ti, ahora</p><p class="lead quote">${esc(PHRASES[phr])}</p>
    <div class="stack"><button class="btn soft" data-act="animo.next">Otra frase</button></div></section>
    ${lvl() !== 'ahorro' ? `<section class="card"><p>¿Quieres bajar a <strong>Ahorro de batería</strong> y quedarte solo con lo esencial?</p>
      <div class="stack"><a class="btn primary" href="#/rescate/bateria">Sí, bajar a ahorro</a><a class="btn ghost" href="#/hoy">Ahora no, gracias</a></div></section>` : ''}`;
}
const _render = Rescue.render, _mount = Rescue.mount, _unmount = Rescue.unmount;
Rescue.render = function (r) {
  const sub = r.params[0];
  if (r.fresh && sub === 'animo') phr = -1;
  if (!sub) return hubNew();
  if (sub === 'descanso') return restView();
  if (sub === 'cabeza') return headView();
  if (sub === 'animo') return animoView();
  return _render.call(Rescue, r);
};
Rescue.mount = function (root, r) {
  _mount.call(Rescue, root, r);
  clearInterval(restT);
  if (r?.params?.[0] === 'descanso' && store.getLocal('rest', null)) {
    restT = setInterval(() => {
      const st = store.getLocal('rest', null);
      if (!st) { clearInterval(restT); return; }
      const left = st.endsAt - Date.now(), el = document.getElementById('rest-clock');
      if (left <= 0) { clearInterval(restT); try { m_notify.chime?.(); } catch {} store.emit({ ui: true }); } else if (el) el.textContent = fmtClock(left);
    }, 1000);
  }
};
Rescue.unmount = function () { clearInterval(restT); _unmount?.call(Rescue); };
function finishRest() {
  const st = store.getLocal('rest', null);
  if (!st) return;
  const ok = true;
  store.setLocal('rest', undefined);
  if (!ok) { toast('Si paras antes de 2 minutos no suma, pero está bien parar.', { emoji: '💛' }); return; }
  store.setSettings({ restPts: (Number(store.settings.restPts) || 0) + 1 });
  if (store.settings.gamify !== false) globalThis.__addWallet?.(1, 0, 'Descanso sin culpa');
  toast(`Descanso apuntado${store.settings.gamify !== false ? ': +1 🪙' : ''}. Parar también suma.`, { emoji: '🛋️' });
  location.hash = '#/rescate';
}
reg({
  'rest.min'(el) { store.setLocal('restMin', Number(el.dataset.v)); },
  'rest.start'(el) {
    const idea = restIdeas()[Number(el.dataset.i)]; if (!idea) return;
    const min = Number(store.getLocal('restMin', 10));
    store.setLocal('rest', { idea, startAt: Date.now(), endsAt: Date.now() + min * 60000 });
  },
  'rest.finish'() { finishRest(); },
  'rest.cancel'() { store.setLocal('rest', undefined); },
  'animo.next'() { let n; do { n = Math.floor(Math.random() * PHRASES.length); } while (n === phr && PHRASES.length > 1); phr = n; store.emit({ ui: true }); },
  'fb.del'(el) { const l = [...(store.settings.feedback || [])]; l.splice(Number(el.dataset.i), 1); store.setSettings({ feedback: l }); },
  'fb.copy'() {
    const t = (store.settings.feedback || []).map((x) => `- [${x.kind === 'fallo' ? 'Fallo' : 'Mejora'}] ${x.text} (${x.date})`).join('\n');
    try { navigator.clipboard.writeText(t); toast('Copiado. Ya puedes pegarlo donde quieras.', { emoji: '📋' }); } catch { toast('No he podido copiar. Selecciona el texto a mano.'); }
  },
});
regSubmit({
  'rest.add'(o) { if (!o.text) return; store.setSettings({ restIdeas: [...(store.settings.restIdeas || []), o.text] }); toast('Añadido a tus descansos.', { emoji: '🛋️' }); },
  'head.save'(o) {
    if (!String(o.body || '').trim()) { toast('Escribe algo, aunque sea una línea.'); return; }
    store.put('notes', { title: `Vaciar la cabeza · ${fmtShort(today())}`, kind: 'text', body: String(o.body).trim(), items: [], links: [], remind: '', tag: o.tag || '', shared: false, source: 'cabeza', createdAt: Date.now(), updatedAt: Date.now() });
    toast('Guardado en tu cuaderno. Ya no tienes que sostenerlo todo en la cabeza.', { emoji: '📝' });
    location.hash = '#/rescate';
  },
  'fb.add'(o) { if (!o.text) return; store.setSettings({ feedback: [...(store.settings.feedback || []), { kind: o.kind || 'mejora', text: o.text, date: today() }] }); toast('Apuntado.', { emoji: '🛠️' }); },
});
globalThis.__helpBlock = () => {
  const l = store.settings.feedback || [];
  return `<p class="small muted">Apunta aquí fallos de la app o ideas para mejorarla. Se guardan en tu configuración y puedes copiarlo todo para enviarlo.</p>
    <form class="capture slim" data-submit="fb.add"><select name="kind" aria-label="Tipo"><option value="fallo">Fallo</option><option value="mejora">Mejora</option></select><input name="text" placeholder="Cuéntalo con tus palabras" aria-label="Qué ha pasado o qué mejorarías" autocomplete="off"><button class="btn soft" type="submit" aria-label="Añadir">${svg('plus')}</button></form>
    ${l.length ? `<div class="list">${l.map((x, i) => `<div class="row mini"><span class="row-main"><span class="row-title">${x.kind === 'fallo' ? '🐞' : '💡'} ${esc(x.text)}</span><span class="row-meta">${esc(x.date)}</span></span><button class="icon-btn sm" data-act="fb.del" data-i="${i}" aria-label="Quitar">${svg('x')}</button></div>`).join('')}</div><button type="button" class="btn soft sm" data-act="fb.copy">📋 Copiar todo</button>` : ''}`;
};

// ---------- Modo ahorro: rutas permitidas, salida siempre visible, comidas de hoy ----------
const _allowed = globalThis.__basicAllowed;
globalThis.__basicAllowed = (r) => {
  if (r.name === 'rescate') { const sub = r.params[0]; return !sub || ['ancla', 'descanso', 'animo', 'bateria'].includes(sub) || (sub === 'urgente' && r.query.get('src') === 'esencial'); }
  if (r.name === 'inicio' || r.name === 'ocio') return true;
  if (r.name === 'cocina') return (r.params[0] || 'menu') === 'menu';
  return _allowed(r);
};
const MEALS = [['desayuno', '🥣 Desayuno'], ['almuerzo', '🍎 Almuerzo'], ['comida', '🍽️ Comida'], ['merienda', '🍪 Merienda'], ['cena', '🌙 Cena']];
function mealsBlock() {
  if (!globalThis.__modOn('cocina')) return '';
  const { weekStart } = m_utils;
  const rec = store.get('menus', weekStart(today())), i = (new Date().getDay() + 6) % 7, dm = rec?.days?.[i] || {};
  const rows = MEALS.filter(([k]) => dm[k]?.name && !dm[k].done).map(([k, l]) => `<div class="row mini"><span class="time-pill">${l.split(' ')[0]}</span><span class="row-main"><span class="row-title">${esc(dm[k].name)}</span></span><span class="row-meta">${l.split(' ').slice(1).join(' ')}</span></div>`).join('');
  return `<section class="block"><h3 class="section-title">🍽️ Hoy toca comer</h3>${rows ? `<div class="list compact">${rows}</div>` : '<p class="muted small">No hay comidas programadas para hoy.</p>'}
    <a class="btn soft" href="#/cocina/menu">Mirar menú semanal</a></section>`;
}
const _hub = globalThis.__basicHub;
globalThis.__basicHub = () => {
  let h = _hub();
  h = h.replace('<div class="hint-card calm basic-banner">', '<div class="stack"><button class="btn primary wide" data-act="battery.off">🔋 Salir del modo ahorro</button></div><div class="hint-card calm basic-banner">');
  h = h.replace('Salir del modo básico</button>', 'Salir del modo ahorro</button>').replace('<div class="module-grid basic-grid">', `${mealsBlock()}<div class="module-grid basic-grid">`);
  h = h.replace(/(<div class="module-grid basic-grid">)/, '$1' + (globalThis.__modOn('ocio') ? '<a class="module-card" href="#/ocio"><span class="mc-ico">🎬</span><span class="mc-title">Ocio</span><span class="mc-sub">Algo agradable</span></a>' : ''));
  return h;
};
{
  const Life = m_views_life.default, _l = Life.render;
  Life.render = function (r) {
    if (!globalThis.__isBasic?.()) return _l.call(Life, r);
    const t = (id, ico, n, sub) => globalThis.__modOn(id) ? `<a class="module-card" href="#/${id}"><span class="mc-ico">${ico}</span><span class="mc-title">${n}</span><span class="mc-sub">${sub}</span></a>` : '';
    return `<header class="page-head"><div><p class="eyebrow"><a href="#/hoy">← Modo ahorro</a></p><h1>${icon('inicio')} Mi espacio</h1></div></header>
      <p class="muted">En ahorro de batería solo quedan las cosas amables.</p>
      <div class="module-grid">${t('ocio', '🎬', 'Ocio', 'Algo agradable')}${t('ejercicio', '✨', globalThis.__space() ? 'Entrenamiento de astronauta' : 'Ejercicio', globalThis.__space() ? 'Tu cielo del año' : 'Tu lista')}${t('juego', '🛍️', 'Juego', 'Monedas y diamantes')}</div>`;
  };
}
globalThis.__lateHint = () => store.all('tasks', (t) => t.late && !t.date && t.status === 'todo').length ? `<div class="hint-card">📥 Hay cosas esperándote en ${globalThis.__name('bandeja')}, sin prisa. <a href="#/bandeja">Verlas</a></div>` : '';
return { lvl };
})();


