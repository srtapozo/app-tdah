// ===== js/notify.js =====
const m_notify = (() => {
const { store } = m_store;
const { ONE_FILE, SW, today, addDays, at, weekday, fmtMoney, debounce, diffDays } = m_utils;
const { healthOn, hlogId, healthIcon, doseOpen } = m_core;
const { apiBase, spaceId } = m_sync;
const { toast } = m_ui;
// Avisos: calcula todos los recordatorios (tareas, eventos, estudio, salud, pagos, ahorro de batería...)
// y los muestra con notificaciones. Si hay servidor, los envía como push para que lleguen con la app cerrada.






const supported = () => !!MOVIL || 'Notification' in window;
const permission = () => (MOVIL ? MOVIL.permiso() : supported() ? Notification.permission : 'unsupported');
const DONE = /^(t|sp|h|p):/; // estos llevan el botón «Hecho»

function inTxt(off) {
  if (off === 0) return 'Ahora';
  if (off < 60) return `En ${off} min`;
  if (off < 1440) return `En ${off / 60 === Math.round(off / 60) ? off / 60 : (off / 60).toFixed(1)} h`;
  if (off === 1440) return 'Mañana';
  if (off % 10080 === 0) return off === 10080 ? 'En una semana' : `En ${off / 10080} semanas`;
  return `En ${Math.round(off / 1440)} días`;
}

// Devuelve [{key, at, title, body, url}] entre from y to (ms)
function computeSchedule(from = Date.now() - 60000, to = Date.now() + 7 * 86400000) {
  const s = store.settings;
  const out = [];
  const add = (key, base, offsets, title, body, url = '#/hoy', zero = 'Ahora') => {
    for (const off of offsets || []) {
      const t = base - Number(off) * 60000;
      const when = Number(off) === 0 ? zero : inTxt(Number(off));
      if (t >= from && t <= to) out.push({ key: `${key}|${off}`, at: t, title, body: `${when}${body ? ` · ${body}` : ''}`, url });
    }
  };
  for (const t of store.all('tasks', (t) => t.status === 'todo' && t.date && t.reminders?.length && (t.avisos === undefined || (t.avisos && t.time)))) {
    add(`t:${t.id}:${t.date}:${t.time || ''}`, at(t.date, t.time || s.defaultHour), t.reminders, `🔔 ${t.title}`, t.time ? `a las ${t.time}` : 'para hoy', '#/hoy');
  }
  for (const t of store.all('tasks', (t) => t.status !== 'done' && t.status !== 'dropped' && (t.steps || []).some((x) => (t.avisos ?? (t.alertSteps || x.alert)) && x.day && x.time && !x.done))) {
    for (const x of t.steps) if ((t.avisos ?? (t.alertSteps || x.alert)) && x.day && x.time && !x.done) add(`sp:${t.id}:${x.id}:${x.day}:${x.time}`, at(x.day, x.time), [0], `👣 ${x.text}`, `paso de «${t.title}»`, '#/agenda');
  }
  for (const e of store.all('events', (e) => e.date && e.reminders?.length)) {
    add(`e:${e.id}:${e.date}:${e.time || ''}`, at(e.date, e.time || s.defaultHour), e.reminders, `📌 ${e.title}`, `${e.time ? `a las ${e.time}` : ''}${e.location ? ` · ${e.location}` : ''}`, '#/agenda');
  }
  for (const n of store.all('notices', (n) => n.date && !n.radarOff)) {
    add(`nq:${n.id}:${n.date}:${n.time || ''}`, at(n.date, n.time || s.defaultHour), [0], `📢 ${n.title}`, '¿Sacar del Radar?', '#/avisos');
    add(`n:${n.id}:${n.date}:${n.time || ''}`, at(n.date, n.time || s.defaultHour), [10080, 1440], `📢 ${n.title}`, n.time ? `a las ${n.time}` : '', '#/avisos');
  }
  const days = Math.min(9, Math.ceil((to - from) / 86400000) + 1);
  const d0 = addDays(today(), -1);
  const reach = (l) => days + Math.min(93, Math.ceil(Math.max(0, ...(l || []).map(Number)) / 1440));
  const far = Math.max(days, ...store.all('subjects').map((x) => reach(x.reminders || s.studyReminders)), ...store.all('health').map((x) => reach(x.reminders)));
  for (let i = 0; i <= far; i++) {
    const d = addDays(d0, i);
    for (const sub of store.all('subjects')) {
      if (i > reach(sub.reminders || s.studyReminders)) continue;
      for (const slot of sub.opo && globalThis.__semana?.junto() ? [] : sub.slots || []) {
        if (Number(slot.wd) === weekday(d) && (!sub.examDate || d <= sub.examDate)) {
          add(`s:${sub.id}:${d}:${slot.start}`, at(d, slot.start), sub.reminders || s.studyReminders, `📚 Estudio: ${sub.name}`, `${slot.start}–${slot.end}`, `#/estudio/${sub.id}`);
        }
      }
    }
    for (const h of store.all('health')) {
      if (h.noAlert || i > reach(h.reminders) || !healthOn(h, d)) continue;
      for (const time of h.times || []) {
        if (!doseOpen(h, d, time)) continue;
        add(`h:${h.id}:${d}:${time}`, at(d, time), h.reminders?.length ? h.reminders : [0], `${healthIcon(h)} ${h.title}`, `a las ${time}`, '#/salud');
      }
    }
  }
  for (const h of globalThis.__semana?.schedule() || []) add(h.key, at(h.day, h.time), [0], h.title, h.body, '#/estudio');
  for (const sub of store.all('subjects', (x) => x.examDate)) {
    add(`x:${sub.id}:${sub.examDate}`, at(sub.examDate, sub.examTime || '09:00'), [10080, 1440], `📝 Examen: ${sub.name}`, sub.examTime ? `a las ${sub.examTime}` : '', `#/estudio/${sub.id}`);
  }
  for (const p of (globalThis.__modOn?.('gastos') && globalThis.__eris?.schedule()) || []) add(p.key, at(p.day, '10:00'), p.reminders, `💶 Pago: ${p.name}`, fmtMoney(p.amount), p.url, 'Vence hoy');
  for (const f of store.all('followups', (f) => !f.done)) {
    const t = at(f.date, f.time || s.batteryHour);
    if (t >= from && t <= to) out.push({ key: `f:${f.id}`, at: t, title: '🔋 Cuando quieras, reorganizamos', body: 'Ayer activaste el ahorro de batería. Ordenamos lo que quedó con calma, sin prisa.', url: '#/rescate/urgente?src=bateria' });
  }
  for (const n of store.all('notes', (n) => n.remind && !n.reviewed)) {
    const t = at(n.remind, '09:00');
    if (t >= from && t <= to) out.push({ key: `n:${n.id}:${n.remind}`, at: t, title: `📓 Revisar nota: ${n.title || 'sin título'}`, body: 'Cuando quieras, échale un vistazo.', url: '#/bandeja/cuaderno' });
  }
  for (const m of [...(globalThis.__loveSchedule?.() || []), ...(globalThis.__pairSchedule?.() || []), ...(globalThis.__findSchedule?.() || []), ...(globalThis.__caduca?.schedule() || [])]) if (m.at >= from && m.at <= to) out.push(m);
  // La prueba de «Que los avisos suenen» (m_avisos): un aviso de verdad dentro de un minuto
  const pr = MOVIL && store.getLocal('avPrueba')?.at;
  if (pr && pr >= from && pr <= to) out.push({ key: `pr:${pr}`, at: pr, title: '🔔 Ha sonado a su hora', body: 'Toca aquí para volver a la app.', url: '#/hoy' });
  const dd0 = store.get('days', today());
  if (s.remEndOn === false && dd0?.rescue && !dd0.moodEnd) { const t0 = at(today(), '21:00'); if (t0 >= from && t0 <= to) out.push({ key: `me:${today()}`, at: t0, title: '🌙 ¿Cómo cierras el día?', body: 'Un momento para anotar cómo te sientes ahora.', url: '#/hoy' }); }
  // Recordatorios de iniciar y terminar el día (se activan y se eligen las horas en Ajustes)
  for (let k = 0; k < 7; k++) {
    const d = addDays(today(), k), dk = store.get('days', d);
    if (s.remStartOn !== false && !(k === 0 && dk?.started)) { const t = at(d, s.remStartAt || '08:30'); if (t >= from && t <= to) out.push({ key: `ds:${d}`, at: t, title: '☀️ Inicio del día', body: 'Un momento para contar cómo empiezas hoy.', url: '#/hoy?dia=iniciar' }); }
    if (s.remEndOn !== false && !(k === 0 && dk?.end)) { const t = at(d, s.remEndAt || '21:30'); if (t >= from && t <= to) out.push({ key: `de:${d}`, at: t, title: '🌙 Terminar el día', body: 'Cuando quieras, cuéntame cómo ha ido el día. Sin prisa.', url: '#/hoy?dia=terminar' }); }
  }
  return out.sort((a, b) => a.at - b.at);
}

async function showNow(title, body, url = '#/hoy', tag) {
  if (permission() !== 'granted') { toast(`${title} — ${body}`, { ms: 6000 }); return; }
  if (MOVIL) { MOVIL.avisar(JSON.stringify({ key: tag || 'aviso', title, body, url })); return; }
  const opts = { body, tag, data: { url }, vibrate: [120, 60, 120] };
  if (DONE.test(tag || '')) opts.actions = [{ action: 'done', title: 'Hecho' }];
  if (!ONE_FILE) Object.assign(opts, { icon: 'icons/icon-192.png', badge: 'icons/badge-96.png' });
  try {
    const reg = await SW?.getRegistration();
    if (reg) await reg.showNotification(title, opts);
    else {
      delete opts.vibrate;
      delete opts.actions;
      const n = new Notification(title, opts);
      n.onclick = () => { window.focus(); location.hash = url; n.close(); };
    }
  } catch (e) { console.warn('Notificación', e); toast(`${title} — ${body}`); }
}

// Mensajitos, pasos de citas y «¿Dónde puse…?»: a su hora o, si la app estaba cerrada, al abrirla. Sin permiso de notificaciones, salen dentro de la app
function loveTick() {
  if (document.hidden && permission() !== 'granted') return;
  const now = Date.now(), fired = { ...store.getLocal('fired', {}), ...(MOVIL && m_movil.got().keys) }, l = (m_core.day()?.battery ? [] : [...(globalThis.__loveSchedule?.(0) || []), ...(globalThis.__pairSchedule?.(0) || []), ...(globalThis.__findSchedule?.() || [])]).filter((x) => x.at <= now + 1000 && !fired[x.key]);
  if (!l.length) return;
  store.setLocal('fired', { ...fired, ...Object.fromEntries(l.map((x) => [x.key, now])) }, { silent: true });
  l.forEach((x) => showNow(x.title, x.body, x.url, x.key));
}
// Lo que ya ha enseñado el receptor con la app cerrada (lo apunta sw.js). null: ese receptor no lo apunta
async function delivered() {
  if (MOVIL) return m_movil.got();
  try { return (await (await (await caches.open('avisos')).match('entregados'))?.json()) || null; } catch { return null; }
}
// Al volver a abrir la app: lo que tocó mientras estaba cerrada y nadie enseñó. Uno, tal cual; varios, en un solo aviso
const LOUD = /^(ds|de|me|nq|love|pr):/;
async function catchUp(from, now, keep) {
  const got = await delivered(); if (store.getLocal('push') && !got) return;
  const fired = store.getLocal('fired', {}), l = computeSchedule(Math.max(from, now - 12 * 3600000), now - 10 * 60000).filter((x) => !fired[x.key] && !got?.keys?.[x.key] && !LOUD.test(x.key) && keep(x));
  if (!l.length) return;
  store.setLocal('fired', { ...fired, ...Object.fromEntries(l.map((x) => [x.key, now])) }, { silent: true });
  if (l.length === 1) showNow(l[0].title, 'Tocaba mientras la app estaba cerrada.', l[0].url, l[0].key);
  else showNow(`Mientras no estabas: ${l.length} avisos`, l.slice(0, 4).map((x) => x.title).join(' · ') + (l.length > 4 ? '…' : ''), '#/hoy', 'perdidos');
}
// Modo básico: solo suenan los avisos de salud, eventos y tareas esenciales
function basicKeep(it) {
  const [kind, id] = String(it.key).split(':');
  if (kind === 'e' || kind === 'h' || kind === 'de') return true; // «Terminar el día» sigue activo; «Inicio del día» (ds) no
  if (kind === 't') { const tk = store.get('tasks', id); return !!tk && (!!tk.basic || (m_core.day().keep || []).includes(tk.id)); }
  return false;
}
// Comprueba cada 30 s si toca algún aviso (cuando la app está abierta o en segundo plano reciente)
function tick() {
  loveTick();
  if (permission() !== 'granted') return;
  const now = Date.now(), last = store.getLocal('tickAt', 0);
  store.setLocal('tickAt', now, { silent: true });
  if (store.getLocal('push')) {
    const s = store.getLocal('pushSent'); // cada seis horas, o a los cinco minutos si el servidor no lo aceptó
    if (!s || now - s.at > (s.ok ? 6 * 3600000 : 300000)) uploadSchedule();
    delivered().then((g) => { if (g?.at && g.at !== store.getLocal('pushGot')) store.setLocal('pushGot', g.at, { silent: true }); });
  }
  const fired = store.getLocal('fired', {});
  const dayNow = m_core.day();
  if (MOVIL) Object.assign(fired, m_movil.got().keys); // el móvil ya los ha enseñado a su hora
  if (last && now - last > 11 * 60000) catchUp(last, now, (x) => !dayNow?.battery || basicKeep(x));
  for (const it of computeSchedule(now - 10 * 60000, now + (MOVIL ? -5000 : 1000))) { // en Android los enseña el móvil a su hora; esto es por si alguno se escapa
    if (dayNow?.battery && !basicKeep(it)) continue;
    if (fired[it.key] || it.key.startsWith('pr:')) continue; // la prueba solo vale si la enseña el móvil
    fired[it.key] = now;
    showNow(it.title, it.body, it.url, it.key);
  }
  for (const k of Object.keys(fired)) if (now - fired[k] > 3 * 86400000) delete fired[k];
  store.setLocal('fired', fired, { silent: true });
}

async function requestPermission() {
  if (!supported()) { toast(ONE_FILE ? (location.protocol === 'https:' ? 'Este navegador no admite notificaciones.' : 'Desde un archivo no puede haber avisos. En la web sí: __WEB__') : 'Este navegador no admite notificaciones. En iPad/iPhone, instala la app en la pantalla de inicio primero.', { ms: 7000 }); return false; }
  const p = MOVIL ? await m_movil.ask() : await Notification.requestPermission();
  if (p === 'granted') {
    store.setLocal('notifOn', true);
    await showNow('¡Avisos activados! 🔔', 'Así te recordaré las cosas, con cariño.', '#/hoy', 'welcome');
    subscribePush();
    store.emit({ local: 'notif' });
    return true;
  }
  toast(`Sin permiso para avisos. Puedes activarlo en los ajustes ${MOVIL ? 'del móvil' : 'del navegador'}.`, { ms: 6000 });
  return false;
}

// ---------- Push (servidor opcional) ----------
const b64ToU8 = (b64) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

async function subscribePush(force = false) {
  const fail = (m) => { store.setLocal('push', false, { silent: true }); store.setLocal('pushErr', m, { silent: true }); return false; };
  let step = 'preparar';
  if (MOVIL) { // en la app de Android no hace falta servidor: el móvil guarda la lista
    if (permission() !== 'granted' && (await m_movil.ask()) !== 'granted') return fail('Falta el permiso de notificaciones en los ajustes del móvil.');
    store.setLocal('push', true, { silent: true }); store.setLocal('pushErr', '', { silent: true }); await sendSchedule(true); return true;
  }
  try {
    if (ONE_FILE && location.protocol !== 'https:') return fail('Los avisos con la app cerrada solo funcionan desde la web: __WEB__');
    if (!supported() || !SW) return fail('Este navegador no admite avisos. Usa Chrome.');
    if (permission() !== 'granted' && (await Notification.requestPermission()) !== 'granted') return fail('Falta el permiso de notificaciones en Chrome.');
    step = 'instalar el receptor';
    if (ONE_FILE) await SW.register('sw.js');
    const reg = await SW.ready;
    if (!reg.pushManager) return fail('Este navegador no admite avisos con la app cerrada.');
    step = 'pedir la clave';
    const r = await fetch(`${apiBase()}/api/push/key`);
    if (!r.ok) return fail(`El servidor respondió ${r.status} al pedir la clave.`);
    const { key } = await r.json();
    step = 'registrar este móvil';
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
    const res = await fetch(`${apiBase()}/api/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ space: spaceId(), sub: sub.toJSON() }) });
    if (!res.ok) return fail(`El servidor respondió ${res.status} al registrar.`);
    store.setLocal('push', true, { silent: true });
    store.setLocal('pushErr', '', { silent: true });
    uploadSchedule(force);
    return true;
  } catch (e) { return fail(`Falló al ${step}: ${e.message}`); }
}

// Solo se envía si ha cambiado algo: el servidor tiene un tope al día, y mandarle la lista entera con cada toque lo gastaba
const sign = (l) => { let h = 5381; for (const x of l) for (const c of `${x.key}${x.at}${x.title}`) h = (h * 33 + c.charCodeAt(0)) >>> 0; return `${l.length}.${h}`; };
async function sendSchedule(force = false) {
  if (!store.getLocal('push')) return;
  const now = Date.now(), note = (o) => store.setLocal('pushSent', { ...(store.getLocal('pushSent') || {}), at: now, ...o }, { silent: true });
  try {
    const items = computeSchedule(now, now + 7 * 86400000), sig = sign(items), old = store.getLocal('pushSent');
    if (MOVIL) {
      const keep = m_core.day()?.battery ? items.filter((x) => m_utils.dateStr(new Date(x.at)) !== today() || basicKeep(x)) : items;
      note({ ok: MOVIL.programar(JSON.stringify(keep)), status: 0 }); return;
    }
    if (force !== true && old?.ok && old.sig === sig && old.space === spaceId() && now - old.at < 6 * 3600000) return;
    const body = JSON.stringify({ space: spaceId(), items });
    const r = await fetch(`${apiBase()}/api/push/schedule`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: new Blob([body]).size < 60000, body });
    note({ ok: r.ok, status: r.status, sig, space: spaceId() });
  } catch { note({ ok: false, status: 0 }); }
}
const uploadSchedule = debounce(sendSchedule, MOVIL ? 500 : 4000);
if (MOVIL) document.addEventListener('visibilitychange', () => {
  // Al salir, la lista se guarda ya: el móvil puede congelar la app antes de que acabe la espera. Al volver, puede que se haya dado el permiso en los ajustes
  if (document.hidden) sendSchedule(); else if (permission() === 'granted' && !store.getLocal('push')) subscribePush();
});
// Al marcar una toma: se avisa al servidor al momento y se retiran sus notificaciones ya mostradas
async function doseDone(hid, d, time) {
  const h = store.get('health', hid), own = `h:${hid}:${d}:`;
  if (!store.get('hlog', hlogId(hid, d, time))) { uploadSchedule(); return; }
  sendSchedule();
  const gone = (tag) => { const t = tag.slice(own.length).split('|')[0]; return tag.startsWith(own) && (h ? !doseOpen(h, d, t) : t === time); };
  if (MOVIL) { m_movil.shown().filter(gone).forEach((k) => MOVIL.cerrar(k)); return; }
  try {
    const sw = await SW?.getRegistration();
    for (const n of (await sw?.getNotifications()) || []) if (gone(n.tag || '')) n.close();
  } catch {}
}
globalThis.__dose = doseDone;

// Sonido suave al acabar el temporizador
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 1046].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const t0 = ctx.currentTime + i * 0.2;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
      o.connect(g).connect(ctx.destination);
      o.start(t0); o.stop(t0 + 0.65);
    });
    setTimeout(() => ctx.close(), 1800);
  } catch {}
}
return { diffDays, permission, computeSchedule, showNow, tick, requestPermission, subscribePush, uploadSchedule, sendNow: () => sendSchedule(true), chime };
})();

