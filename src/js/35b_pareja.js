// ===== V2.48 · PAREJA (dentro de Mi gente) =====
// Ideas para citas y planes, un sorteo y una sugerencia suave. Lo que se elige es un plan normal: sale en Ocio › Planes y en la Agenda.
const m_pair = (() => {
const { store } = m_store;
const { esc, uid, at, today, addDays, diffDays, weekday, dayOfMonth, daysInMonth, monthKey, addMonths, fmtShort, relDay, plural, cap } = m_utils;
const { reg, regChange, openSheet, closeSheet, confirmSheet, toast, field, chips, empty, actions } = m_ui;
const { svg } = m_icons;

const PRICE = [['0', 'Gratis'], ['1', '€'], ['2', '€€'], ['3', '€€€']];
const KIND = [['tranqui', 'Tranquilo'], ['romance', 'Romántico'], ['comida', 'Comida'], ['cultura', 'Cultura'], ['aventura', 'Aventura'], ['crear', 'Creativo'], ['juego', 'Juegos']];
const PLACE = [['casa', 'En casa'], ['fuera', 'Fuera']];
const DUR = [['rato', 'Un rato'], ['tarde', 'Una tarde'], ['dia', 'Un día']];
const nameIn = (l, v) => l.find(([k]) => k === String(v))?.[1] || '';
// Ideas de la app: [clave, idea, precio, tipo, sitio, tiempo]. La clave no se cambia nunca: con ella se guardan favoritas y hechas.
const IDEAS = [
  ['desayuno', 'Desayunar en la cama sin mirar la hora', 0, 'tranqui', 'casa', 'rato'], ['estrellas', 'Buscar un sitio oscuro y mirar las estrellas', 0, 'romance', 'fuera', 'rato'], ['atardecer', 'Ver atardecer desde un sitio alto', 0, 'romance', 'fuera', 'rato'],
  ['cartas', 'Escribirse una carta y leerla en voz alta', 0, 'romance', 'casa', 'rato'], ['fotos', 'Repasar fotos antiguas y elegir vuestras diez favoritas', 0, 'romance', 'casa', 'rato'], ['masaje', 'Un masaje por turnos, con música suave', 0, 'romance', 'casa', 'rato'],
  ['baile', 'Aprender un baile con un vídeo en el salón', 0, 'juego', 'casa', 'rato'], ['cabana', 'Montar una cabaña con sábanas y ver una peli dentro', 0, 'juego', 'casa', 'tarde'], ['paseo', 'Pasear sin rumbo: en cada cruce decide una persona', 0, 'aventura', 'fuera', 'rato'],
  ['ruta', 'Una ruta fácil por el campo con bocadillos', 1, 'aventura', 'fuera', 'dia'], ['bici', 'Una vuelta en bici con parada para merendar', 1, 'aventura', 'fuera', 'tarde'], ['playa', 'Un día de playa, río o pantano', 1, 'aventura', 'fuera', 'dia'],
  ['pueblo', 'Visitar un pueblo cercano donde no hayáis estado', 1, 'aventura', 'fuera', 'dia'], ['turistas', 'Hacer turismo en vuestra propia ciudad', 0, 'aventura', 'fuera', 'tarde'], ['tren', 'Subir a un tren y bajar en una parada que no conocéis', 2, 'aventura', 'fuera', 'dia'],
  ['picnic', 'Un pícnic en un parque con manta y altavoz', 1, 'comida', 'fuera', 'tarde'], ['pizza', 'Hacer pizza casera: cada persona decora una mitad', 1, 'comida', 'casa', 'rato'], ['pais', 'Cocinar un plato de un país que os llame', 1, 'comida', 'casa', 'tarde'],
  ['cata', 'Una cata casera de chocolate, queso o zumos con los ojos tapados', 1, 'comida', 'casa', 'rato'], ['mercado', 'Ir al mercado y cocinar solo con lo que compréis allí', 1, 'comida', 'fuera', 'tarde'], ['brunch', 'Un brunch largo y sin prisa', 2, 'comida', 'fuera', 'rato'],
  ['tapas', 'Una ruta de tapas: una por bar', 2, 'comida', 'fuera', 'tarde'], ['nuevo', 'Probar un restaurante de una cocina que no conozcáis', 2, 'comida', 'fuera', 'rato'], ['cenavelas', 'Cena en casa con velas y ropa bonita', 1, 'romance', 'casa', 'rato'],
  ['cenaespecial', 'Reservar en ese restaurante que lleváis tiempo mirando', 3, 'comida', 'fuera', 'rato'], ['helado', 'Ir a por un helado y que cada persona elija el sabor de la otra', 1, 'comida', 'fuera', 'rato'], ['fondue', 'Una fondue o raclette en casa', 2, 'comida', 'casa', 'rato'],
  ['cine', 'Ir al cine a ver lo primero que os llame', 2, 'cultura', 'fuera', 'rato'], ['autocine', 'Ir a un autocine o a un cine de verano', 2, 'cultura', 'fuera', 'tarde'], ['maraton', 'Maratón de una saga con palomitas y manta', 0, 'tranqui', 'casa', 'tarde'],
  ['museo', 'Un museo en su día gratuito', 0, 'cultura', 'fuera', 'tarde'], ['teatro', 'Una obra de teatro, monólogo o improvisación', 2, 'cultura', 'fuera', 'rato'], ['concierto', 'Un concierto pequeño de alguien que no conozcáis', 2, 'cultura', 'fuera', 'rato'],
  ['libreria', 'Ir a una librería y regalarse un libro mutuamente', 2, 'cultura', 'fuera', 'rato'], ['planetario', 'Visitar un planetario, acuario o jardín botánico', 2, 'cultura', 'fuera', 'tarde'], ['festival', 'Ir a un festival o a las fiestas de un pueblo', 2, 'cultura', 'fuera', 'dia'],
  ['documental', 'Ver un documental y comentarlo con algo rico', 0, 'cultura', 'casa', 'rato'], ['pintar', 'Pintaros un retrato sin levantar el lápiz', 0, 'crear', 'casa', 'rato'], ['ceramica', 'Un taller de cerámica', 3, 'crear', 'fuera', 'tarde'],
  ['album', 'Hacer un álbum con entradas, fotos y recuerdos', 1, 'crear', 'casa', 'tarde'], ['plantas', 'Plantar algo y ponerle nombre', 1, 'crear', 'casa', 'rato'], ['lista', 'Hacer vuestra lista de canciones', 0, 'crear', 'casa', 'rato'],
  ['mueble', 'Darle otra vida a un mueble o a un rincón de casa', 1, 'crear', 'casa', 'tarde'], ['fotosciudad', 'Un paseo de fotos: diez fotos cada persona y luego se comparan', 0, 'crear', 'fuera', 'tarde'], ['postre', 'Hacer un postre que nunca hayáis hecho', 1, 'crear', 'casa', 'rato'],
  ['mesa', 'Tarde de juegos de mesa', 0, 'juego', 'casa', 'tarde'], ['puzle', 'Empezar un puzle grande con música de fondo', 1, 'tranqui', 'casa', 'tarde'], ['escape', 'Una sala de escape', 2, 'juego', 'fuera', 'rato'],
  ['bolos', 'Bolos, billar o recreativos', 2, 'juego', 'fuera', 'rato'], ['minigolf', 'Una partida de minigolf', 2, 'juego', 'fuera', 'rato'], ['videojuego', 'Jugar a un videojuego en equipo', 0, 'juego', 'casa', 'rato'],
  ['preguntas', 'Hacerse diez preguntas que nunca os hayáis hecho', 0, 'romance', 'casa', 'rato'], ['karaoke', 'Un karaoke, en casa o fuera', 1, 'juego', 'casa', 'rato'], ['parque', 'Un parque de atracciones o acuático', 3, 'juego', 'fuera', 'dia'],
  ['spa', 'Un circuito de spa o aguas termales', 3, 'tranqui', 'fuera', 'tarde'], ['spacasa', 'Spa en casa: baño caliente, mascarilla y móviles lejos', 1, 'tranqui', 'casa', 'rato'], ['nada', 'Una tarde sin planes ni pantallas, solo estar', 0, 'tranqui', 'casa', 'tarde'],
  ['cafe', 'Un café largo en un sitio bonito', 1, 'tranqui', 'fuera', 'rato'], ['yoga', 'Una sesión de yoga o estiramientos a dúo', 0, 'tranqui', 'casa', 'rato'], ['leer', 'Leer cada persona su libro, compartiendo sofá', 0, 'tranqui', 'casa', 'rato'],
  ['primera', 'Repetir vuestra primera cita', 2, 'romance', 'fuera', 'tarde'], ['noche', 'Una noche fuera, aunque sea cerca', 3, 'romance', 'fuera', 'dia'], ['kayak', 'Kayak, pádel surf o una actividad en el agua', 3, 'aventura', 'fuera', 'tarde'],
  ['escalada', 'Probar un rocódromo', 2, 'aventura', 'fuera', 'tarde'], ['voluntariado', 'Echar una mano a dúo: un refugio, limpiar una playa…', 0, 'aventura', 'fuera', 'tarde'], ['sorpresa', 'Una persona prepara la cita y la otra no sabe nada hasta llegar', 1, 'romance', 'fuera', 'tarde'],
];

// ---------- Dónde viven las ideas y las citas ----------
const cfg = () => m_gente.cfg(), setCfg = (ch) => m_gente.setCfg(ch);
const space = () => m_share.spaces().find((sp) => m_share.flagOn(sp, 'pair'));
const theirs = () => { const sp = space(); return sp && sp.role !== 'owner' ? sp.sid : ''; }; // entré con código: están en el espacio de la otra persona
const target = () => { const sp = space(); return sp?.role === 'editor' ? sp.sid : ''; };
const on = () => !!globalThis.__modOn?.('gente') && (cfg().pareja ?? !!space());
const who = () => { const sp = space(); return sp ? m_share.whoOf(sp.sid) : ''; };
const every = () => Number(cfg().cada ?? 21);
function ideas() {
  const sid = theirs(), rec = new Map();
  for (const r of store.all('dates')) rec.set(r.id, { ...r, src: '' });
  if (sid) for (const r of m_share.listOf(sid, 'dates')) if (target() || !rec.has(r.id)) rec.set(r.id, { ...r, src: sid }); // en solo lectura, mis favoritas son mías
  const app = IDEAS.map(([k, title, price, kind, place, dur]) => { const id = `app-${k}`, r = rec.get(id); rec.delete(id); return { fav: false, hide: false, last: '', ...(r || { src: sid }), id, app: k, title, price, kind, place, dur }; });
  return [...rec.values()].filter((r) => !r.app).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).concat(app);
}
const ideaOf = (id) => ideas().find((i) => i.id === id);
function putIdea(i, ch) {
  const sid = i.id && !i.app ? i.src : target(), cur = i.id ? (sid ? m_share.recOf(sid, 'dates', i.id) : store.get('dates', i.id)) : null;
  const r = { ...(cur && !cur.deleted ? cur : {}), ...(i.app ? { app: i.app } : {}), ...ch };
  if (sid) m_share.edit(sid, 'dates', i.id || uid(), r); else store.put('dates', { ...r, ...(i.id ? { id: i.id } : {}) });
}
const plansOf = () => { const sid = theirs(); return [...store.all('plans', (p) => p.pair).map((p) => ({ ...p, src: '' })), ...(sid ? m_share.listOf(sid, 'plans').filter((p) => p.pair).map((p) => ({ ...p, src: sid })) : [])]; };
const patchPlan = (p, ch) => { if (p.src) m_share.edit(p.src, 'plans', p.id, { ...m_share.recOf(p.src, 'plans', p.id), ...ch }); else store.patch('plans', p.id, ch); };
const upcoming = () => plansOf().filter((p) => p.date >= today() && !p.done).sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`));
const waiting = () => plansOf().filter((p) => p.date && p.date < today() && !p.done).sort((a, b) => b.date.localeCompare(a.date));
const lived = () => plansOf().filter((p) => p.done).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
// ¿Toca sugerir una cita? Solo si no hay ninguna por delante y ha pasado el tiempo elegido desde la última (o desde que se activó)
function nudge() {
  if (!on() || !every() || upcoming().length || (cfg().parejaLuego && cfg().parejaLuego > today())) return false;
  const last = plansOf().map((p) => p.date).filter((d) => d && d <= today()).sort().at(-1) || cfg().parejaDesde || '';
  return !!last && diffDays(last, today()) >= every();
}
const invite = (extra = '') => `<div class="row gt-row"><a class="row-main" href="#/gente/pareja"><span class="row-title">¿Os apetece planear una cita?</span><span class="row-meta">Hay ideas para todos los gustos</span></a><button type="button" class="btn soft sm" data-act="pair.later">Ahora no</button>${extra}</div>`;
const todayRow = () => (nudge() ? invite() : '');

// ---------- Mensajitos: los escribe una persona y la otra los ve en «Hoy» ----------
const EVERY = [['u', 'Solo un día'], ['1', 'Cada día'], ['7', 'Cada semana'], ['14', 'Cada 15 días'], ['m', 'Cada mes'], ['n', 'Cada … días']];
const me = () => m_share.pid();
const msgs = () => { const sid = theirs(); return (sid ? m_share.listOf(sid, 'mensajes') : store.all('mensajes')).filter((m) => m.text && m.from); };
const myMsgs = () => msgs().filter((m) => m.bid === me()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
const toca = (m, d) => {
  if (!m.from || d < m.from || (m.start && d < m.start) || (m.end && d > m.end)) return false;
  if (m.every === 'u') return d === m.from;
  if (m.every === 'm') return dayOfMonth(d) === Math.min(dayOfMonth(m.from), daysInMonth(monthKey(d)));
  return diffDays(m.from, d) % (Number(m.every) || 1) === 0;
};
const everyLabel = (v) => (v === 'm' ? 'Cada mes' : Number(v) === 1 ? 'Cada día' : Number(v) === 7 ? 'Cada semana' : Number(v) === 14 ? 'Cada 15 días' : `Cada ${v} días`);
const hourNow = () => new Date().toTimeString().slice(0, 5);
const nextDay = (m) => { if (m.end && m.end < today()) return ''; if (m.every === 'u') return m.from >= today() ? m.from : ''; for (let i = 0; i < 370; i++) { const d = addDays(today(), i); if (toca(m, d)) return d; } return ''; };
// Cuántas veces ha llegado ya y cuándo fue la última
const hasCome = (m, d) => d < today() || (d === today() && (!m.time || m.time <= hourNow()));
function comes(m) {
  let n = 0, last = '';
  const t = today(), to = m.end && m.end < t ? m.end : t, add = (d) => { if (toca(m, d) && hasCome(m, d)) { n++; last = d; } };
  if (!m.from || m.from > to) return { n, last };
  if (m.every === 'u') add(m.from);
  else if (m.every === 'm') for (let k = m.from.slice(0, 7), i = 0; k <= to.slice(0, 7) && i < 600; k = addMonths(k, 1), i++) add(`${k}-${String(Math.min(dayOfMonth(m.from), daysInMonth(k))).padStart(2, '0')}`);
  else for (let d = m.from, i = 0; d <= to && i < 4000; d = addDays(d, Number(m.every) || 1), i++) add(d);
  return { n, last };
}
// Los que me tocan hoy. Con hora puesta, no salen hasta que llega
const forMe = (d = today()) => (on() ? msgs().filter((m) => m.bid !== me() && toca(m, d)) : []);
const arrived = () => forMe().filter((m) => !m.time || m.time <= hourNow());
const loveKey = (m, d = today()) => `love:${m.id}:${d}`;
const seen = () => store.getLocal('loveSeen', {});
// Corazoncito en «Hoy» mientras haya alguno sin ver; se quita al abrir esa pantalla
let shown = '';
globalThis.__loveDot = () => {
  const keys = arrived().map((m) => loveKey(m)), old = seen();
  shown = keys.join();
  if (keys.length && !document.hidden && !globalThis.__isBasic?.() && /^(#\/(hoy.*|gente\/pareja\/mensajitos)?)?$/.test(location.hash) && keys.some((k) => !old[k])) {
    store.setLocal('loveSeen', Object.fromEntries(keys.map((k) => [k, old[k] || Date.now()])), { silent: true });
    return false;
  }
  return keys.some((k) => !old[k]);
};
globalThis.__loveNew = () => arrived().map((m) => loveKey(m)).join() !== shown;
// Para las notificaciones: a su hora o, si no tiene, a las 9:00. No enseñan el texto, por si alguien mira la pantalla
globalThis.__loveSchedule = (days = 7) => {
  const old = seen(), out = [];
  for (let i = 0; i <= days; i++) {
    const d = addDays(today(), i);
    for (const m of forMe(d)) { const key = loveKey(m, d), t = at(d, m.time || '09:00'), by = m.by || who(); if (!(old[key] < t)) out.push({ key, at: t, title: by ? `💌 ${by} te ha dejado un mensajito` : '💌 Tienes un mensajito', body: 'Ábrelo cuando quieras.', url: '#/hoy' }); }
  }
  return out;
};
globalThis.__loveCard = () => {
  if (!on()) return '';
  const list = arrived();
  return list.length ? `<section class="love" aria-label="Mensajitos">${list.map((m) => `<p class="love-note"><span class="love-h" aria-hidden="true">${svg('heart')}</span><span class="love-t">${esc(m.text)}</span>${m.by ? `<small>${esc(m.by)}</small>` : ''}</p>`).join('')}</section>` : '';
};
const whenLabel = (m) => {
  const n = nextDay(m), h = m.time ? `, a las ${m.time}` : '';
  if (m.every === 'u') return n ? `Solo un día · ${relDay(n).toLowerCase()}${h}` : `Solo un día · fue el ${fmtShort(m.from)}`;
  return `${everyLabel(m.every)}${n ? ` · le toca ${relDay(n).toLowerCase()}${h}` : ''}`;
};
const place = () => globalThis.__name('mensajitos');
function msgBlock() {
  const sp = space(), ro = sp?.role === 'reader', l = myMsgs().filter((m) => nextDay(m)), kept = msgs().filter((m) => comes(m).n).length;
  return `<section class="block"><div class="section-head"><h3 class="section-title">${place()}</h3>${ro ? '' : '<button type="button" class="btn soft sm" data-act="love.new">+ Mensajito</button>'}</div>
    <div class="list"><a class="row love-link" href="#/gente/pareja/mensajitos"><span class="row-main"><span class="row-title">Enviados y recibidos</span><span class="row-meta">${kept ? plural(kept, 'mensajito guardado', 'mensajitos guardados') : 'Aquí se irán guardando'}</span></span>${svg('right')}</a>
    ${l.map((m) => `<div class="row"><button type="button" class="row-main" data-act="love.edit" data-id="${m.id}"><span class="row-title">${esc(m.text)}</span><span class="row-meta">${whenLabel(m)}</span></button></div>`).join('')}</div>
    <p class="muted small">${ro ? 'Con tu código de solo lectura puedes ver los suyos, pero no escribir.' : sp ? `${esc(who())} los verá en su pantalla «${globalThis.__name('hoy')}» cuando toquen, con un corazoncito y un aviso. Tú no los ves en la tuya.` : 'Para que le lleguen, comparte Pareja con tu persona desde Ajustes, aquí abajo.'}</p></section>`;
}
// ---------- El sitio de los mensajitos: los enviados y los recibidos ----------
function notesView() {
  const f = ui.notes || 'todos', ro = space()?.role === 'reader', l = msgs().map((m) => ({ m, mine: m.bid === me(), ...comes(m) })).filter((x) => x.n).sort((a, b) => `${b.last}${b.m.time || ''}`.localeCompare(`${a.last}${a.m.time || ''}`) || (b.m.updatedAt || 0) - (a.m.updatedAt || 0));
  const shown = l.filter((x) => f === 'todos' || x.mine === (f === 'enviados')), wait = f === 'recibidos' ? [] : myMsgs().filter((m) => !comes(m).n && nextDay(m)).sort((a, b) => nextDay(a).localeCompare(nextDay(b)));
  const day = (d) => (diffDays(d, today()) < 2 ? relDay(d) : cap(fmtShort(d)) + (d.slice(0, 4) === today().slice(0, 4) ? '' : ` de ${d.slice(0, 4)}`));
  const note = (x) => {
    const { m, mine, n, last } = x, off = mine && m.every !== 'u' && !nextDay(m);
    const meta = [mine ? 'Tú' : m.by || who(), n > 1 ? `${n} veces, la última ${diffDays(last, today()) < 2 ? relDay(last).toLowerCase() : `el ${day(last).toLowerCase()}`}` : day(last), m.time, off && 'ya no se envía'].filter(Boolean).join(' · ');
    const inner = `<span class="lm-t">${esc(m.text)}</span><small>${esc(meta)}</small>`;
    return mine && !ro ? `<button type="button" class="love-msg me" data-act="love.see" data-id="${m.id}">${inner}</button>` : `<div class="love-msg ${mine ? 'me' : ''}">${inner}</div>`;
  };
  return `<header class="page-head"><div><h1>${svg('heart')} ${place()}</h1></div>${ro ? '' : '<button type="button" class="btn soft sm" data-act="love.new">+ Mensajito</button>'}</header>
    <div class="seg small" role="group" aria-label="Qué mensajitos ver">${[['todos', 'Todos'], ['recibidos', 'Recibidos'], ['enviados', 'Enviados']].map(([k, t]) => `<button type="button" class="${f === k ? 'on' : ''}" aria-pressed="${f === k}" data-act="love.f" data-v="${k}">${t}</button>`).join('')}</div>
    ${wait.length ? `<section class="block"><h3 class="section-title">Por llegar</h3><div class="list">${wait.map((m) => `<div class="row"><button type="button" class="row-main" data-act="love.edit" data-id="${m.id}"><span class="row-title">${esc(m.text)}</span><span class="row-meta">${whenLabel(m)}</span></button></div>`).join('')}</div><p class="muted small">Estos solo los ves tú hasta que lleguen.</p></section>` : ''}
    ${shown.length ? `<div class="love-log">${shown.map(note).join('')}</div>` : empty('💌', f === 'enviados' ? 'Los que envíes se guardarán aquí cuando lleguen.' : f === 'recibidos' ? 'Los que te lleguen se guardarán aquí.' : 'Aquí se guardarán los mensajitos que os mandéis.')}`;
}
const putMsg = (id, r) => { const sid = theirs(); if (sid) m_share.edit(sid, 'mensajes', id, r); else if (r.deleted) store.del('mensajes', id); else store.put('mensajes', { ...r, id }); };
// Último día en que cuenta si se deja de enviar ahora: hoy, si el de hoy ya ha llegado; si no, ayer
const lastNow = (m) => (toca(m, today()) && hasCome(m, today()) ? today() : addDays(today(), -1));
function stopMsg(m) {
  putMsg(m.id, { ...m, end: lastNow(m) }); store.emit({ ui: true });
  toast(`Ya no se enviará. Sigue guardado en ${place()}.`, { undo: () => { putMsg(m.id, m); store.emit({ ui: true }); } });
}
function wipeMsg(m) {
  const sp = space(), come = comes(m).n;
  const go = () => { putMsg(m.id, { deleted: true }); store.emit({ ui: true }); toast('Mensajito borrado.', { undo: () => { putMsg(m.id, m); store.emit({ ui: true }); } }); };
  if (!come) { go(); return; } // aún no lo ha recibido nadie
  setTimeout(() => confirmSheet(sp ? `Desaparece de aquí y también de la app de ${who()}.` : 'Desaparece también de aquí.', { ok: 'Borrarlo del todo', danger: true, title: '¿Borrar el mensajito?' }).then((ok) => { if (ok) go(); }), 60);
}
function msgEditor(m = null, pre = null) {
  const x = m || pre || {}, v = x.every ? (['u', '1', '7', '14', 'm'].includes(String(x.every)) ? String(x.every) : 'n') : '1', come = m ? comes(m).n : 0;
  openSheet({
    title: m ? 'Editar mensajito' : 'Mensajito nuevo',
    body: `${field('¿Qué le quieres decir?', `<textarea name="text" rows="3" maxlength="200" required ${m || pre ? '' : 'autofocus'}>${esc(x.text || '')}</textarea>`)}
      ${field('¿Cada cuánto?', chips('every', EVERY.map(([k, l]) => ({ v: k, l })), v))}
      <div data-ndays ${v === 'n' ? '' : 'hidden'}>${field('Cada cuántos días', `<input type="number" name="ndays" min="2" max="365" inputmode="numeric" value="${v === 'n' ? Number(x.every) : 3}">`)}</div>
      <div class="grid2"><div class="field"><label data-from>${v === 'u' ? '¿Qué día?' : 'Desde el día'}</label><input type="date" name="from" value="${esc(m?.from || today())}"></div>${field('Hora (opcional)', `<input type="time" name="time" value="${esc(x.time || '')}">`)}</div>
      <small class="hint">Con hora, aparece y avisa a esa hora. Sin hora, se ve desde que empieza el día y avisa a las 9:00.${come ? ' Ya ha llegado alguna vez: lo que cambies vale desde ahora, y lo anterior se guarda como estaba.' : ''}</small>`,
    footer: m ? `${come ? '<button type="button" class="btn ghost" data-act="love.stop">Dejar de enviarlo</button>' : ''}<button type="button" class="btn ghost danger-text" data-act="love.del">${come ? 'Borrarlo del todo' : 'Borrar'}</button>` : '',
    onOpen(form) { const box = form.querySelector('[data-ndays]'); form.querySelectorAll('input[name=every]').forEach((el) => el.addEventListener('change', () => { box.hidden = el.value !== 'n'; form.querySelector('[data-from]').textContent = el.value === 'u' ? '¿Qué día?' : 'Desde el día'; })); },
    onAction(act) {
      if (act === 'love.stop') { closeSheet(); stopMsg(m); return true; }
      if (act === 'love.del') { closeSheet(); wipeMsg(m); return true; }
      return false;
    },
    onSubmit(o) {
      const text = String(o.text || '').trim(); if (!text) { toast('Escribe el mensajito.'); return false; }
      const from = o.from || today(), time = o.time || '';
      if (o.every === 'u' && `${from}${time || '24:00'}` < `${today()}${hourNow()}` && !(m?.every === 'u' && m.from === from && (m.time || '') === time)) { toast(from < today() ? 'Ese día ya ha pasado: elige otro.' : 'Esa hora ya ha pasado: elige otra.'); return false; }
      const every = ['u', 'm'].includes(o.every) ? o.every : o.every === 'n' ? Math.max(2, Math.min(365, Math.round(Number(o.ndays) || 2))) : Number(o.every) || 1;
      if (m && m.text === text && String(m.every) === String(every) && m.from === from && (m.time || '') === time) return true;
      const rec = { text, every, from, time, bid: me(), by: store.settings.name || '' };
      if (come) { // lo recibido no se reescribe: el de antes se cierra y empieza uno nuevo
        const end = lastNow(m);
        putMsg(m.id, { ...m, end }); putMsg(uid(), every === 'u' ? rec : { ...rec, start: addDays(end, 1) });
      } else putMsg(m?.id || uid(), every !== 'u' && from < today() ? { ...rec, start: m?.start > today() ? m.start : today() } : rec);
      store.emit({ ui: true });
      toast(m ? 'Cambios guardados.' : 'Guardado.', { emoji: '💌' });
      return true;
    },
  });
}
reg({
  'love.new'() { msgEditor(); },
  'love.edit'(el) { const m = myMsgs().find((x) => x.id === el.dataset.id); if (m && space()?.role !== 'reader') msgEditor(m); },
  'love.f'(el) { ui.notes = el.dataset.v; store.emit({ ui: true }); },
  // Uno ya enviado: qué hacer con él
  'love.see'(el) {
    const m = myMsgs().find((x) => x.id === el.dataset.id); if (!m) return;
    const live = !!nextDay(m) && m.every !== 'u', o = (act, ico, l, sub, cls = '') => `<button type="button" class="row menu-opt ${cls}" data-act="${act}">${svg(ico)}<span class="row-main"><span class="row-title">${l}</span><span class="row-meta">${sub}</span></span></button>`;
    const run = { edit: () => msgEditor(m), again: () => msgEditor(null, { ...m, every: m.every }), stop: () => stopMsg(m), wipe: () => wipeMsg(m) };
    openSheet({ title: 'Mensajito enviado', size: 'compact', body: `<p class="lead">${esc(m.text)}</p><p class="muted small">${whenLabel(m)}</p><div class="list">${live ? o('edit', 'edit', 'Cambiarlo', 'Vale desde ahora; lo anterior se guarda como estaba') + o('stop', 'pause', 'Dejar de enviarlo', `Se queda guardado en ${place()}`) : o('again', 'send', 'Volver a enviarlo', 'Con otro día u otra hora')}${o('wipe', 'trash', 'Borrarlo del todo', space() ? `También desaparece de la app de ${esc(who())}` : 'Desaparece también de aquí', 'danger-text')}</div>`,
      onAction(act) { if (!run[act]) return false; closeSheet(); setTimeout(run[act], 60); return true; } });
  },
});

// ---------- Pasos de una cita: reservar, comprar entradas… ----------
// Quién se encarga: 'o' = quien creó el espacio, 'g' = la otra persona, '' = los dos. Así vale igual en las dos apps
const side = (p) => (p?.src ? 'g' : 'o');
const myTurn = (p, x) => !x.who || x.who === side(p);
const otherName = () => who() || 'Mi pareja';
const turnName = (p, x) => (!x.who ? 'Los dos' : x.who === side(p) ? 'Tú' : otherName());
const canStep = (p) => !p.src || !!target();
const stepWhen = (x) => [x.day && cap(relDay(x.day)), x.time].filter(Boolean).join(', ');
function stepRows(p) {
  const can = canStep(p);
  return (p.steps || []).map((x) => `<div class="row pair-step ${x.done ? 'is-done' : ''}">${can ? `<button type="button" class="check ${x.done ? 'on' : ''}" data-act="pair.step" data-id="${p.id}" data-step="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? 'Desmarcar' : 'Hecho'}: ${esc(x.text)}"></button>` : ''}<span class="row-main"><span class="row-title">${esc(x.text)}</span><span class="row-meta">${esc([turnName(p, x), stepWhen(x)].filter(Boolean).join(' · '))}</span></span></div>`).join('');
}
// En Hoy y en la Agenda solo salen los que me tocan. Si se pasa el día, siguen en Hoy hasta que se hacen o llega la cita
const liveSteps = () => (on() ? plansOf().filter((p) => !p.done && p.steps?.length).flatMap((p) => p.steps.filter((x) => x.day && !x.done && myTurn(p, x)).map((x) => ({ p, x }))) : []);
globalThis.__pairSteps = (d) => {
  const t = today();
  return liveSteps().filter(({ p, x }) => x.day === d || (d === t && x.day < t && !(p.date && p.date < t)))
    .map(({ p, x }) => ({ key: `ps-${p.id}-${x.id}`, kind: 'pstep', title: x.text, time: x.day === d ? x.time || null : null, duration: null, important: false, ref: p, step: x, sub: p.title, late: x.day < d ? x.day : '', can: canStep(p), emoji: '👣' }));
};
globalThis.__pairSchedule = (days = 7) => {
  const to = addDays(today(), days), t = today();
  return liveSteps().filter(({ x }) => x.day >= t && x.day <= to).map(({ p, x }) => ({ key: `ps:${p.id}:${x.id}:${x.day}:${x.time || ''}`, at: at(x.day, x.time || store.settings.defaultHour || '09:00'), title: `💞 ${x.text}`, body: `${x.time ? `A las ${x.time}` : 'Para hoy'} · ${p.title}`, url: '#/gente/pareja' }));
};
const stepForm = (x, mine) => `<div class="card pstep"><input type="hidden" name="pid[]" value="${esc(x.id)}"><input type="hidden" name="pdone[]" value="${x.done ? 1 : ''}">
    <div class="pstep-top"><input name="ptxt[]" maxlength="120" value="${esc(x.text || '')}" placeholder="Ej.: reservar mesa" aria-label="Qué hay que hacer"><button type="button" class="icon-btn" data-act="pstep.del" aria-label="Quitar paso">${svg('x')}</button></div>
    <div class="grid2"><label><span>Día</span><input type="date" name="pday[]" value="${esc(x.day || '')}"></label><label><span>Hora</span><input type="time" name="ptime[]" value="${esc(x.time || '')}"></label></div>
    <label><span>¿Quién se encarga?</span><select name="pwho[]">${[['', 'Los dos'], [mine, 'Yo'], [mine === 'o' ? 'g' : 'o', otherName()]].map(([v, l]) => `<option value="${v}" ${(x.who || '') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>`;
const stepsField = (steps, mine) => `<div class="field"><label>Pasos <small class="muted">(reservar, comprar entradas…)</small></label><div class="psteps" data-mine="${mine}">${(steps || []).map((x) => stepForm(x, mine)).join('')}<button type="button" class="btn soft sm" data-act="pstep.add">+ Añadir paso</button></div>
    <small class="hint">Los veis los dos. En Hoy, en la Agenda y como aviso solo le salen a quien se encarga.</small></div>`;
const stepAct = (act, el) => {
  if (act === 'pstep.add') { el.insertAdjacentHTML('beforebegin', stepForm({ id: uid() }, el.parentElement.dataset.mine)); el.previousElementSibling.querySelector('[name="ptxt[]"]').focus(); return true; }
  if (act === 'pstep.del') { el.closest('.pstep').remove(); return true; }
  return false;
};
function readSteps(o) {
  const out = [];
  (o.ptxt || []).forEach((t, i) => {
    const text = t.trim(); if (!text) return;
    const time = o.ptime?.[i] || '', day = o.pday?.[i] || (time ? o.date || today() : '');
    out.push({ id: o.pid?.[i] || uid(), text, day, time, who: o.pwho?.[i] || '', done: o.pdone?.[i] === '1' });
  });
  return out;
}

// ---------- La ficha de mi pareja en Mi gente: su cumpleaños, vuestro aniversario y mis notas ----------
const partner = () => (cfg().parejaPid ? store.get('people', cfg().parejaPid) : null);
function annivLine(p) {
  const d = m_gente.nextAnniv(p), n = diffDays(today(), d), y = m_gente.yearsAt(p, d), age = y ? ` ${n ? 'Haréis' : 'Hacéis'} ${plural(y, 'año', 'años')}.` : '';
  return n ? `<strong>${cap(fmtShort(d))}</strong><span>${n === 1 ? 'Es mañana.' : `Faltan ${n} días.`}${age}</span>` : `<strong>¡Es hoy!</strong><span>Feliz aniversario.${age}</span>`;
}
function linkCard() {
  const p = partner();
  if (!p) return `<section class="card pair-link"><p>¿Tienes su ficha en ${esc(globalThis.__name('gente'))}? Vincúlala y verás aquí su cumpleaños, vuestro aniversario y tus notas.</p><button type="button" class="btn soft wide" data-act="pair.link">Vincular su ficha</button></section>`;
  const b = m_gente.nextBday(p), n = (p.notas || []).length;
  return `<section class="card pair-link"><a class="pl-who" href="#/gente/${p.id}"><span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-meta">${[b && `Cumple: ${fmtShort(b)}`, n ? plural(n, 'nota', 'notas') : 'Apunta lo que le gusta'].filter(Boolean).join(' · ')}</span></span>${svg('right')}</a>
    <button type="button" class="pl-day" data-act="pair.link">${svg('heart')}${p.anniv ? `<span class="pl-txt"><small>Vuestro aniversario</small>${annivLine(p)}</span>` : '<span class="pl-txt"><strong>+ Poner vuestro aniversario</strong></span>'}</button></section>`;
}
function linkSheet() {
  const cur = partner(), l = m_gente.people(), name = who(), same = !cur && l.find((x) => x.name.trim().toLowerCase() === String(name).trim().toLowerCase()), v = cur?.id || same?.id || (l.length ? '' : 'nueva');
  openSheet({
    title: 'Su ficha', submit: 'Guardar',
    body: `${field('¿Quién es?', chips('pid', [...l.map((x) => ({ v: x.id, l: esc(x.name) })), { v: 'nueva', l: '+ Ficha nueva' }], v))}
      <div data-new ${v === 'nueva' ? '' : 'hidden'}>${field('Nombre', `<input name="name" maxlength="40" value="${esc(name)}">`)}</div>
      ${field('Vuestro aniversario (opcional)', `<input type="date" name="anniv" max="${today()}" value="${esc((cur || same)?.anniv || '')}">`, 'Con el año, te dice también cuántos hacéis. Sale en la Agenda y en Avisos.')}`,
    footer: cur ? '<button type="button" class="btn ghost" data-act="pair.unlink">Desvincular</button>' : '',
    onOpen(form) {
      let mine = false; const day = form.elements.anniv; day.addEventListener('input', () => { mine = true; });
      form.querySelectorAll('input[name=pid]').forEach((r) => r.addEventListener('change', () => { form.querySelector('[data-new]').hidden = r.value !== 'nueva'; if (!mine) day.value = store.get('people', r.value)?.anniv || ''; }));
    },
    onAction(act) { if (act !== 'pair.unlink') return false; const old = cfg().parejaPid; setCfg({ parejaPid: '' }); closeSheet(); toast('Desvinculada. La ficha sigue en su sitio.', { undo: () => setCfg({ parejaPid: old }) }); return true; },
    onSubmit(o) {
      if (!o.pid) { toast('Elige quién es.'); return false; }
      const nm = String(o.name || '').trim(); if (o.pid === 'nueva' && !nm) { toast('Escribe su nombre.'); return false; }
      const p = o.pid === 'nueva' ? store.put('people', { id: uid(), name: nm, birthday: '', things: [], wishes: [], anniv: o.anniv || '' }) : store.patch('people', o.pid, { anniv: o.anniv || '' });
      setCfg({ parejaPid: p.id }); store.emit({ ui: true });
      toast('Guardado.', { emoji: '💞' });
    },
  });
}
reg({ 'pair.link'() { linkSheet(); }, 'pair.linkset'() { closeSheet(); setTimeout(linkSheet, 80); } });

// ---------- Pantalla ----------
const ui = { pick: '', tab: 'todas', all: false, f: store.getLocal('pairF', { price: [], kind: [], place: [], dur: [] }) };
const fits = (i) => ['price', 'kind', 'place', 'dur'].every((k) => !ui.f[k]?.length || ui.f[k].includes(String(i[k] ?? '')));
const meta = (i) => [nameIn(PRICE, i.price || 0), nameIn(KIND, i.kind), nameIn(PLACE, i.place), nameIn(DUR, i.dur)].filter(Boolean);
const when = (p) => `${cap(relDay(p.date))}${p.time ? `, a las ${p.time}` : ''}`;
const edit = (p) => (canStep(p) ? `data-act="pair.edit" data-id="${p.id}"` : 'disabled');
function filters() {
  const g = (k, label, l) => `<p class="label">${label}</p><div class="chips">${l.map(([v, t]) => `<button type="button" class="chip-btn ${ui.f[k]?.includes(v) ? 'on' : ''}" aria-pressed="${!!ui.f[k]?.includes(v)}" data-act="pair.f" data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const now = [['price', PRICE], ['kind', KIND], ['place', PLACE], ['dur', DUR]].flatMap(([k, l]) => (ui.f[k] || []).map((v) => nameIn(l, v)));
  return `<details class="pair-f" ${ui.open ? 'open' : ''} ontoggle="globalThis.__pairF(this.open)"><summary>${svg('filter')} <span>${now.length ? now.join(' · ') : 'Precio, tipo, sitio y tiempo'}</span></summary>${g('price', 'Precio para dos (€ hasta 20, €€ hasta 60)', PRICE)}${g('kind', 'Tipo', KIND)}${g('place', 'Dónde', PLACE)}${g('dur', 'Cuánto tiempo', DUR)}${now.length ? '<button type="button" class="btn ghost sm" data-act="pair.fx">Quitar filtros</button>' : ''}</details>`;
}
globalThis.__pairF = (v) => { ui.open = v; };
const heart = (i) => `<button type="button" class="icon-btn pair-heart ${i.fav ? 'on' : ''}" data-act="pair.fav" data-id="${i.id}" aria-pressed="${!!i.fav}" aria-label="${i.fav ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${svg('heart')}</button>`;
const TITLE = () => (globalThis.__space() ? 'Rumbo para dos' : globalThis.__garden() ? 'Una semilla para dos' : 'Una idea para dos');
function drawCard(pool) {
  const i = ui.pick && ideaOf(ui.pick);
  return `<section class="card pair-draw"><h2>${TITLE()}</h2>
    ${i ? `<div class="pair-pick" data-n="${ui.n || 0}"><p class="pp-t">${esc(i.title)}</p><p class="muted small">${meta(i).join(' · ')}</p></div>
      <div class="pair-act"><button type="button" class="btn primary" data-act="pair.plan" data-id="${i.id}">La hacemos</button><button type="button" class="btn soft" data-act="pair.draw">${svg('shuffle')} Otra</button>${heart(i)}</div>`
    : pool.length ? `<p class="muted">${plural(pool.length, 'idea posible', 'ideas posibles')}. Que decida el azar.</p><button type="button" class="btn primary wide" data-act="pair.draw">${svg('shuffle')} Sacar una al azar</button>` : '<p class="muted">Con esos filtros no queda ninguna idea. Prueba a quitar alguno.</p>'}
    ${filters()}</section>`;
}
const row = (i) => `<div class="row"><button type="button" class="row-main" data-act="pair.idea" data-id="${i.id}"><span class="row-title">${esc(i.title)}</span><span class="row-meta">${[...meta(i), i.by && i.by !== store.settings.name ? `De ${esc(i.by)}` : '', i.last ? `Hecha el ${fmtShort(i.last)}` : ''].filter(Boolean).join(' · ')}</span></button>${heart(i)}</div>`;
// Una cita con sus pasos debajo
function citaCard(p) {
  const n = p.steps?.length || 0, k = n ? p.steps.filter((x) => x.done).length : 0;
  return `<div class="list pair-cita"><button type="button" class="row pair-next" ${edit(p)}><span class="row-main"><span class="row-title">${esc(p.title)}</span><span class="row-meta">${[p.date ? when(p) : 'Sin día todavía', n && `${k} de ${plural(n, 'paso', 'pasos')}`].filter(Boolean).join(' · ')}</span></span>${svg('heart')}</button>${stepRows(p)}${canStep(p) ? `<button type="button" class="btn ghost sm" data-act="pair.addstep" data-id="${p.id}">+ Paso</button>` : ''}</div>`;
}
function view() {
  const open = plansOf().filter((p) => !p.date && !p.done).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const all = ideas(), live = all.filter((i) => !i.hide), pool = live.filter(fits), next = upcoming(), ask = waiting(), done = lived(), sp = space();
  const list = pool.filter((i) => (ui.tab === 'nuestras' ? !i.app : ui.tab === 'favoritas' ? i.fav : true)), shown = ui.all ? list : list.slice(0, 8);
  const mine = target() ? store.all('dates', (r) => !r.app) : [], hid = all.filter((i) => i.hide);
  const TAB = [['todas', 'Todas'], ['nuestras', 'Nuestras'], ['favoritas', 'Favoritas']];
  return `${linkCard()}${ask.length ? `<section class="block"><h3 class="section-title">¿Qué tal fue?</h3><div class="list">${ask.slice(0, 3).map((p) => `<div class="row"><button type="button" class="row-main" ${edit(p)}><span class="row-title">${esc(p.title)}</span><span class="row-meta">${cap(fmtShort(p.date))}</span></button>${p.src && !target() ? '' : `<button type="button" class="btn soft sm" data-act="pair.done" data-id="${p.id}">La hicimos</button>`}</div>`).join('')}</div><p class="muted small">Si se movió de día, tócala y cámbialo.</p></section>` : ''}
    ${next.length || open.length ? `<section class="block"><h3 class="section-title">${next.length + open.length > 1 ? 'Próximas citas' : 'Próxima cita'}</h3>${[...next, ...open].map(citaCard).join('')}</section>` : nudge() ? `<section class="block"><h3 class="section-title">Un hueco para dos</h3><div class="list">${invite()}</div></section>` : ''}
    ${msgBlock()}
    ${drawCard(pool)}
    <section class="block"><div class="section-head"><h3 class="section-title">Ideas</h3><button type="button" class="btn soft sm" data-act="pair.new">+ Idea</button></div>
      <div class="seg small">${TAB.map(([k, l]) => `<button type="button" class="${ui.tab === k ? 'on' : ''}" data-act="pair.tab" data-v="${k}">${l}</button>`).join('')}</div>
      ${shown.length ? `<div class="list">${shown.map(row).join('')}</div>` : `<p class="card">${ui.tab === 'nuestras' ? 'Aquí van las ideas que añadáis. Cualquiera vale, por pequeña que sea.' : ui.tab === 'favoritas' ? 'Toca el corazón de una idea para guardarla aquí.' : 'Ninguna idea con esos filtros.'}</p>`}
      ${list.length > shown.length ? `<button type="button" class="btn ghost wide" data-act="pair.more">Ver las ${list.length}</button>` : ''}
      ${mine.length ? `<button type="button" class="btn soft wide" data-act="pair.bring">Pasar ${mine.length === 1 ? 'mi idea' : `mis ${mine.length} ideas`} a lo compartido con ${esc(who())}</button>` : ''}</section>
    ${done.length ? `<details class="card"><summary>Lo que ya habéis vivido (${done.length})</summary><div class="list">${done.map((p) => `<button type="button" class="row" ${edit(p)}><span class="row-main"><span class="row-title">${esc(p.title)}</span>${p.date ? `<span class="row-meta">${cap(fmtShort(p.date))} ${p.date.slice(0, 4)}</span>` : ''}</span></button>`).join('')}</div></details>` : ''}
    ${hid.length ? `<details class="card"><summary>Ideas ocultas (${hid.length})</summary><div class="list">${hid.map((i) => `<div class="row"><span class="row-main"><span class="row-title">${esc(i.title)}</span></span><button type="button" class="btn ghost sm" data-act="pair.show" data-id="${i.id}">Recuperar</button></div>`).join('')}</div></details>` : ''}
    <p class="muted small">${sp ? `Lo veis ${esc(who())} y tú, en vuestras dos apps.` : 'De momento solo lo ves tú. Puedes compartirlo desde Ajustes, aquí abajo.'}</p>`;
}

// ---------- Acciones ----------
function ideaEditor(i = null) {
  openSheet({
    title: i ? 'Editar idea' : 'Idea nueva',
    body: `${field('¿Qué os apetece?', `<input name="title" maxlength="120" required value="${esc(i?.title || '')}" placeholder="Ej.: volver a aquella cala" ${i ? '' : 'autofocus'}>`)}
      ${field('Precio para dos', chips('price', PRICE.map(([v, l]) => ({ v, l })), i?.price ?? 0), '€ hasta 20, €€ hasta 60, €€€ más de 60.')}
      ${field('Tipo', chips('kind', KIND.map(([v, l]) => ({ v, l })), i?.kind || 'tranqui'))}
      ${field('Dónde', chips('place', PLACE.map(([v, l]) => ({ v, l })), i?.place || 'fuera'))}
      ${field('Cuánto tiempo', chips('dur', DUR.map(([v, l]) => ({ v, l })), i?.dur || 'tarde'))}
      ${field('Notas', `<textarea name="notes" rows="2" placeholder="Un enlace, una dirección…">${esc(i?.notes || '')}</textarea>`)}`,
    footer: i ? '<button type="button" class="btn ghost danger-text" data-act="pair.del">Borrar</button>' : '',
    onAction(act) { if (act !== 'pair.del') return false; const r = { ...i }; if (i.src) m_share.edit(i.src, 'dates', i.id, { deleted: true }); else store.del('dates', i.id); if (ui.pick === i.id) ui.pick = ''; closeSheet(); toast('Idea borrada.', { undo: () => (r.src ? m_share.edit(r.src, 'dates', r.id, r) : store.put('dates', r)) }); return true; },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      const ch = { title, price: Number(o.price) || 0, kind: o.kind, place: o.place, dur: o.dur, notes: String(o.notes || '').trim() };
      putIdea(i || {}, i ? ch : { ...ch, by: store.settings.name || '', fav: false, hide: false, last: '' });
      if (!i) { ui.tab = 'nuestras'; store.emit({ ui: true }); toast('Apuntada. Ya entra en el sorteo.', { emoji: '💞' }); }
    },
  });
}
function planSheet(i) {
  const t = today(), next = (wd) => addDays(t, (wd - weekday(t) + 7) % 7 || 7), days = [[t, 'Hoy'], [next(5), 'Viernes'], [next(6), 'Sábado'], [next(0), 'Domingo']];
  openSheet({
    title: '¿Cuándo?', submit: 'Apuntarla',
    body: `${field('Plan', `<input name="title" maxlength="120" required value="${esc(i.title)}">`)}
      <div class="chips">${days.map(([d, l]) => `<button type="button" class="chip-btn" data-act="pair.day" data-v="${d}">${l}</button>`).join('')}</div>
      <div class="grid2">${field('Día', `<input type="date" name="date" min="${t}" value="${next(6)}">`)}${field('Hora (opcional)', '<input type="time" name="time">')}</div>
      <small class="hint">Sin día, se queda como idea en Planes.</small>
      ${stepsField([], target() ? 'g' : 'o')}
      ${field('Notas', `<input name="notes" value="${esc(i.notes || '')}">`)}`,
    onOpen(form) { const d = form.elements.date, draw = () => form.querySelectorAll('[data-act="pair.day"]').forEach((b) => b.classList.toggle('on', b.dataset.v === d.value)); d.addEventListener('change', draw); draw(); },
    onAction(act, el) { if (stepAct(act, el)) return true; if (act !== 'pair.day') return false; const d = document.querySelector('#sheet-root input[name=date]'); d.value = el.dataset.v; d.dispatchEvent(new Event('change')); return true; },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      const r = { title, date: o.date || null, time: o.date ? o.time || null : null, notes: o.notes || '', done: false, pair: true, idea: i.id, by: store.settings.name || '', steps: readSteps(o) }, sid = target();
      if (sid) m_share.edit(sid, 'plans', uid(), r); else store.put('plans', r);
      ui.pick = ''; store.emit({ ui: true });
      const w = space() && who();
      toast(o.date ? `¡Cita apuntada! Está en Planes y en la Agenda${w ? `, también para ${w}` : ''}.` : 'Guardada en Planes, sin día.', { emoji: '💞' });
    },
  });
}
// Cambiar una cita que ya existe, sea mía o del espacio compartido
function citaEditor(p, add = false) {
  openSheet({
    title: 'Editar cita', submit: 'Guardar cambios',
    body: `${field('Plan', `<input name="title" maxlength="120" required value="${esc(p.title)}">`)}
      <div class="grid2">${field('Día (opcional)', `<input type="date" name="date" value="${esc(p.date || '')}">`)}${field('Hora', `<input type="time" name="time" value="${esc(p.time || '')}">`)}</div>
      ${stepsField(p.steps, side(p))}
      ${field('Notas', `<input name="notes" value="${esc(p.notes || '')}">`)}
      ${m_ui.toggle('done', 'Ya la hicimos', !!p.done)}`,
    footer: '<button type="button" class="btn ghost danger-text" data-act="pair.gone">Quitar</button>',
    onOpen(form) { if (add) form.querySelector('[data-act="pstep.add"]').click(); },
    onAction(act, el) {
      if (stepAct(act, el)) return true;
      if (act !== 'pair.gone') return false;
      const { src, ...rec } = p;
      if (src) m_share.edit(src, 'plans', p.id, { deleted: true }); else store.del('plans', p.id);
      closeSheet(); store.emit({ ui: true });
      toast('Cita quitada.', { undo: () => { if (src) m_share.edit(src, 'plans', p.id, rec); else store.put('plans', rec); } });
      return true;
    },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      patchPlan(p, { title, date: o.date || null, time: o.date ? o.time || null : null, notes: o.notes || '', done: !!o.done, steps: readSteps(o) });
      store.emit({ ui: true });
      return true;
    },
  });
}
const planOf = (id) => plansOf().find((p) => p.id === id);
globalThis.__pairPlan = (id) => { const p = planOf(id); if (!p || !canStep(p)) return false; citaEditor(p); return true; };
reg({
  'pair.edit'(el) { const p = planOf(el.dataset.id); if (p && canStep(p)) citaEditor(p); },
  'pair.addstep'(el) { const p = planOf(el.dataset.id); if (p && canStep(p)) citaEditor(p, true); },
  'pair.step'(el) {
    const p = planOf(el.dataset.id), x = p?.steps?.find((y) => y.id === el.dataset.step); if (!x || !canStep(p)) return;
    patchPlan(p, { steps: p.steps.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }); store.emit({ ui: true });
    if (!x.done) toast('Un paso menos.', { emoji: '💞' });
  },
  'pair.tab'(el) { ui.tab = el.dataset.v; ui.all = false; store.emit({ ui: true }); },
  'pair.more'() { ui.all = true; store.emit({ ui: true }); },
  'pair.f'(el) { const { k, v } = el.dataset, l = ui.f[k] || []; ui.f = { ...ui.f, [k]: l.includes(v) ? l.filter((x) => x !== v) : [...l, v] }; ui.pick = ''; ui.open = true; store.setLocal('pairF', ui.f); },
  'pair.fx'() { ui.f = { price: [], kind: [], place: [], dur: [] }; ui.pick = ''; store.setLocal('pairF', ui.f); },
  'pair.draw'() {
    const pool = ideas().filter((i) => !i.hide && fits(i)), fresh = pool.filter((i) => i.id !== ui.pick && !(i.last && diffDays(i.last, today()) < 60)), from = fresh.length ? fresh : pool.filter((i) => i.id !== ui.pick);
    if (!from.length) { if (pool.length) toast('Con esos filtros solo queda esta.'); return; }
    ui.pick = from[Math.floor(Math.random() * from.length)].id; ui.n = (ui.n || 0) + 1; store.emit({ ui: true });
  },
  'pair.fav'(el) { const i = ideaOf(el.dataset.id); if (i) putIdea(i, { fav: !i.fav }); },
  'pair.show'(el) { const i = ideaOf(el.dataset.id); if (i) putIdea(i, { hide: false }); },
  'pair.new'() { ideaEditor(); },
  'pair.plan'(el) { const i = ideaOf(el.dataset.id); if (i) planSheet(i); },
  'pair.idea'(el) {
    const i = ideaOf(el.dataset.id); if (!i) return;
    const o = (act, ico, l) => `<button type="button" class="row menu-opt" data-act="${act}">${svg(ico)}<span class="row-main"><span class="row-title">${l}</span></span></button>`;
    const run = { plan: () => planSheet(i), fav: () => putIdea(i, { fav: !i.fav }), edit: () => ideaEditor(i), hide: () => { putIdea(i, { hide: true }); if (ui.pick === i.id) ui.pick = ''; toast('No volverá a salir.', { undo: () => putIdea(i, { hide: false }) }); } };
    openSheet({ title: i.title, size: 'compact', body: `<p class="muted small">${meta(i).join(' · ')}</p>${i.notes ? `<p>${esc(i.notes)}</p>` : ''}<div class="list">${o('plan', 'agenda', 'La hacemos')}${o('fav', 'heart', i.fav ? 'Quitar de favoritas' : 'Guardar en favoritas')}${i.app ? o('hide', 'x', 'No nos va: ocultarla') : o('edit', 'edit', 'Editar')}</div>`,
      onAction(act) { if (!run[act]) return false; closeSheet(); setTimeout(run[act], 60); return true; } });
  },
  'pair.done'(el) {
    const p = plansOf().find((x) => x.id === el.dataset.id), i = p?.idea && ideaOf(p.idea); if (!p) return;
    patchPlan(p, { done: true }); if (i) putIdea(i, { last: p.date });
    toast('Un recuerdo más para guardar.', { emoji: '💞' });
  },
  'pair.later'() { setCfg({ parejaLuego: addDays(today(), 7) }); toast('Sin prisa. Las ideas siguen aquí.'); },
  'pair.bring'() {
    const l = store.all('dates', (r) => !r.app); l.forEach((r) => { m_share.edit(target(), 'dates', r.id, r); store.del('dates', r.id); });
    toast(`Ya las ve ${who()}.`, { emoji: '💞' });
  },
  'pair.on'() { setCfg({ pareja: true, parejaDesde: cfg().parejaDesde || today() }); location.hash = '#/gente/pareja'; },
  'pair.off'() { setCfg({ pareja: false }); toast('Hecho. Si cambias de idea, está en Ajustes.'); },
  'pair.cada'(el) { setCfg({ cada: Number(el.dataset.v) }); globalThis.__reopenSet('gente'); },
  'pair.with'(el) { shareWith(el.dataset.v); globalThis.__reopenSet('gente'); },
  'pair.space'() { closeSheet(); setTimeout(() => actions['sh.new']({ dataset: {} }), 80); },
});
regChange({ 'pair.toggle'(el) { setCfg({ pareja: el.checked, ...(el.checked ? { parejaDesde: cfg().parejaDesde || today() } : {}) }); globalThis.__reopenSet('gente'); } });
// «Pareja» se comparte con una sola persona a la vez
function shareWith(sid) {
  m_share.spaces().filter((sp) => sp.role === 'owner').forEach((sp) => { if (!!sp.pair !== (sp.sid === sid)) m_share.patchSpace(sp.sid, { pair: sp.sid === sid }); });
  if (sid && !cfg().pareja) setCfg({ pareja: true, parejaDesde: cfg().parejaDesde || today() });
}
function settingsHTML() {
  const chip = (act, v, l, is) => `<button type="button" class="chip-btn ${is ? 'on' : ''}" aria-pressed="${is}" data-act="${act}" data-v="${v}">${l}</button>`;
  const own = m_share.spaces().filter((sp) => sp.role === 'owner'), sp = space();
  return globalThis.__setSec('Pareja', `<label class="toggle"><input type="checkbox" data-change="pair.toggle" ${on() ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Rincón de pareja<small>Ideas para citas y planes, un sorteo y vuestras próximas citas</small></span></label>
    ${on() ? `<p class="label">Si no hay ninguna cita a la vista, sugerírmelo</p><div class="chips">${[[14, 'A las 2 semanas'], [21, 'A las 3 semanas'], [30, 'Al mes'], [60, 'A los 2 meses'], [0, 'Nunca']].map(([v, l]) => chip('pair.cada', v, l, every() === v)).join('')}</div>
    <p class="label">Su ficha de Mi gente</p><div class="quick-row">${partner() ? `<span class="small">${esc(partner().name)}</span>` : ''}<button type="button" class="btn soft sm" data-act="pair.linkset">${partner() ? 'Cambiar' : 'Vincular'}</button></div>
    <p class="label">Compartirlo con</p>${sp && sp.role !== 'owner' ? `<p class="small">Ya lo compartes con ${esc(who())}.</p>` : own.length ? `<div class="chips">${chip('pair.with', '', 'Nadie', !sp)}${own.map((s) => chip('pair.with', s.sid, esc(m_share.whoOf(s.sid)), sp?.sid === s.sid)).join('')}</div>` : '<p class="small muted">Crea un espacio con tu pareja y le llegará a su app, en su Mi gente.</p><button type="button" class="btn soft sm" data-act="pair.space">Crear un espacio</button>'}` : ''}`);
}
// La primera vez, se ofrece en Mi gente; con «No, gracias» no vuelve a salir
const offer = () => (cfg().pareja === undefined && !space() ? `<section class="card pair-offer"><h2>¿Un rincón para dos?</h2><p class="muted">Ideas para citas y planes en pareja, con un sorteo para cuando no sepáis qué hacer.</p><div class="quick-row"><button type="button" class="btn primary sm" data-act="pair.on">Activarlo</button><button type="button" class="btn ghost sm" data-act="pair.off">No, gracias</button></div></section>` : '');
return { on, view, notesView, todayRow, settingsHTML, offer, shareWith, PRICE, PLACE, DUR, nameIn };
})();
