// ===== js/views/personal.js =====
const m_views_personal = (() => {
const { store } = m_store;
const { esc, today, relDay, fmtShort, num, clamp, uid, plural, fmtMonth, addMonths } = m_utils;
const { isOpen, newTask } = m_core;
const { reg, regChange, regSubmit, openSheet, closeSheet, toast, tabs, field, chips, bar, empty, confirmSheet } = m_ui;
const { icon, svg } = m_icons;
const { taskRow } = m_editors;
// Proyectos, Ocio (series, películas, animes, libros, videojuegos y planes) y Objetivos anuales.







// ======================= PROYECTOS =======================
const PSTATUS = { activo: '🟢 Activo', pausa: '⏸️ En pausa', hecho: '✅ Terminado' };

function projectEditor(p = null) {
  const v = p || { name: '', emoji: '🗂️', description: '', status: 'activo' };
  openSheet({
    title: p ? 'Editar proyecto' : 'Nuevo proyecto',
    body: `<div class="grid-emoji">${field('Emoji', `<input name="emoji" class="emoji-input" maxlength="4" value="${esc(v.emoji)}">`)}
      ${field('Nombre', `<input name="name" required value="${esc(v.name)}" placeholder="Ej.: gestión de la asociación" ${p ? '' : 'autofocus'}>`)}</div>
      ${field('¿De qué va?', `<textarea name="description" rows="3">${esc(v.description || '')}</textarea>`)}
      ${field('Estado', chips('status', Object.entries(PSTATUS).map(([k, l]) => ({ v: k, l })), v.status))}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="proj.del">Borrar</button>' : '',
    async onAction(act) {
      if (act === 'proj.del') {
        closeSheet();
        if (await confirmSheet(`¿Borrar «${p.name}» y sus pasos?`, { ok: 'Borrar', danger: true })) {
          store.all('tasks', (t) => t.projectId === p.id).forEach((t) => store.del('tasks', t.id));
          store.del('projects', p.id);
          location.hash = '#/proyectos';
        }
      }
      return false;
    },
    onSubmit(o) {
      if (!o.name) return false;
      const r = store.put('projects', { ...(p || {}), name: o.name, emoji: o.emoji || '🗂️', description: o.description, status: o.status || 'activo' });
      if (!p) location.hash = `#/proyectos/${r.id}`;
    },
  });
}

const Projects = {
  title: 'Proyectos',
  render({ params }) {
    const p = params[0] && store.get('projects', params[0]);
    if (p) {
      const steps = store.all('tasks', (t) => t.projectId === p.id && isOpen(t)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const done = store.all('tasks', (t) => t.projectId === p.id && t.status === 'done').sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
      const next = steps.find((t) => !t.date) || steps[0];
      return `
        <header class="page-head"><div><p class="eyebrow"><a href="#/proyectos">Proyectos</a></p><h1>${esc(p.emoji)} ${esc(p.name)}</h1></div>
          <button class="icon-btn" data-act="proj.edit" data-id="${p.id}" aria-label="Editar">${svg('edit')}</button></header>
        <p class="pill">${PSTATUS[p.status]}</p>
        ${p.description ? `<p class="muted">${esc(p.description)}</p>` : ''}
        ${globalThis.__erisLink?.(`p:${p.id}`, p.name) || ''}
        ${next ? `<section class="card next-step"><p class="eyebrow">Siguiente paso</p><h3>${esc(next.title)}</h3>
          <div class="quick-row"><button class="btn primary sm" data-act="task.today" data-id="${next.id}">Hacerlo hoy</button><button class="btn soft sm" data-act="task.done" data-id="${next.id}">✓ Hecho</button></div></section>` : ''}
        <form class="capture slim" data-submit="proj.step" data-id="${p.id}"><input id="proj-step" name="title" placeholder="Añadir un paso pequeño…" autocomplete="off"><button class="btn soft" type="submit">${svg('plus')}</button></form>
        ${steps.length ? `<div class="list">${steps.map((t) => taskRow(t, { showDate: true, actions: t.date ? '' : `<button class="btn ghost sm" data-act="task.today" data-id="${t.id}">Hoy</button>` })).join('')}</div>` : '<p class="muted">Sin pasos pendientes. ¿Cuál sería el más pequeño posible?</p>'}
        ${done.length ? `<details class="block"><summary>✅ ${plural(done.length, 'paso hecho', 'pasos hechos')}</summary><ul class="done-list">${done.map((t) => `<li>✓ ${esc(t.title)}</li>`).join('')}</ul></details>` : ''}`;
    }
    const list = store.all('projects').sort((a, b) => Object.keys(PSTATUS).indexOf(a.status) - Object.keys(PSTATUS).indexOf(b.status));
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('proyectos')} Proyectos</h1></div>
        <button class="btn primary sm" data-act="proj.new">+ Proyecto</button></header>
      <p class="muted">Para iniciativas largas. Cada proyecto avanza paso a paso, sin prisa.</p>
      ${list.length ? `<div class="list cards">${list.map((p) => {
        const open = store.count('tasks', (t) => t.projectId === p.id && isOpen(t));
        const done = store.count('tasks', (t) => t.projectId === p.id && t.status === 'done');
        return `<a class="card proj-card" href="#/proyectos/${p.id}"><strong>${esc(p.emoji)} ${esc(p.name)}</strong>
          <span class="small muted">${PSTATUS[p.status]} · ${open} pendientes · ${done} hechos</span></a>`;
      }).join('')}</div>` : empty('🗂️', 'Aún no hay proyectos. Escritura, asociación, algo creativo…', '<button class="btn primary" data-act="proj.new">+ Proyecto</button>')}`;
  },
};

reg({
  'proj.new'() { projectEditor(); },
  'proj.edit'(el) { projectEditor(store.get('projects', el.dataset.id)); },
});
regSubmit({
  'proj.step'(o, form) {
    if (!o.title) return;
    newTask({ title: o.title, date: null, projectId: form.dataset.id, area: 'proyecto' });
    form.reset();
  },
});

// ======================= OCIO =======================
const MTYPE = { serie: '📺 Serie', peli: '🎬 Película', anime: '🍥 Anime', libro: '📖 Libro', juego: '🎮 Videojuego' };
// Lo que se ve va en minutos (se guarda en horas), lo que se lee en páginas y lo que se juega en horas
const UNIT = { libro: { k: 1, u: 'págs' }, juego: { k: 1, u: 'h' } }, unitOf = (m) => UNIT[m.type] || { k: 60, u: 'min' };
const isVideo = (m) => !UNIT[m.type];
const MSTATUS = { pendiente: 'Pendiente', encurso: 'En curso', visto: 'Terminado' };
const PLATFORMS = ['Netflix', 'Prime Video', 'Disney+', 'Max', 'Filmin', 'Crunchyroll'], CONSOLES = ['PC', 'Switch', 'PlayStation', 'Xbox', 'Móvil'];
const WHERE = { cine: '🍿 Cine', casa: '🛋️ Casa' };
const platformsNow = (game = false) => [...new Set([...(game ? CONSOLES : PLATFORMS), ...store.all('media', (m) => (m.type === 'juego') === game).map((m) => m.platform).filter(Boolean)])];
const ui = { mtype: 'todos' };
let ficha = null; // la portada elegida en el editor abierto

// ---- Valoración (V3.6): se guarda siempre de 0 a 5 con decimales, así vale igual de 5 o de 10 estrellas, y lo de antes también ----
const rate = {
  cfg: () => ({ stars: 10, half: true, ...(store.settings.ocio || {}) }),
  set: (ch) => store.setSettings({ ocio: { ...rate.cfg(), ...ch } }),
  step: () => (rate.cfg().half ? 0.5 : 1),
  // De lo guardado a mis estrellas, redondeado a lo que se puede poner
  of(v, c = rate.cfg()) { const s = c.half ? 2 : 1; return Math.min(c.stars, Math.round((Number(v) || 0) / 5 * c.stars * s) / s); },
  save: (n) => Math.round(Number(n) / rate.cfg().stars * 5 * 1000) / 1000,
  say: (n) => String(n).replace('.', ','),
  // Una por persona (V3.7). La mía, en lo mío, es `mia` y no viaja en la ficha; en lo compartido, cada cual tiene su apunte en `valora`
  // («<id>-o», quien creó el espacio; «<id>-g», la otra persona). `rating` es la de antes: vale para los dos hasta que cada uno ponga la suya.
  place(m) { const X = m_share, sid = m?.sp, own = X.spaces().filter((x) => x.role === 'owner' && x.leisure), sp = sid ? X.spaceById(sid) : own.length === 1 ? own[0] : null; return sp ? { sid: sp.sid, me: sp.role === 'owner' ? 'o' : 'g', you: sp.role === 'owner' ? 'g' : 'o', can: sp.role !== 'reader', con: X.whoOf(sp.sid) } : null; },
  noted(sp, id, r) { const x = sp && m_share.recOf(sp.sid, 'valora', `${id}-${r}`); return x && !x.deleted ? Number(x.n) || 0 : null; },
  mine(m) { const sp = rate.place(m); return Number((m.sp ? null : m.mia) ?? rate.noted(sp, m.id, sp?.me) ?? m.rating) || 0; },
  theirs(m) { const sp = rate.place(m); return sp ? Number(rate.noted(sp, m.id, sp.you) ?? m.rating) || 0 : 0; },
  put(m, n) { const sp = rate.place(m); if (sp?.can && rate.noted(sp, m.id, sp.me) !== n) m_share.putMoney(sp.sid, 'valora', `${m.id}-${sp.me}`, { n }); },
  // Lo que ya había valorado antes de compartir, para que la otra persona lo vea
  publish() { const own = m_share.spaces().filter((x) => x.role === 'owner' && x.leisure); if (own.length === 1) store.all('media', (m) => m.mia != null && rate.noted({ sid: own[0].sid }, m.id, 'o') !== Number(m.mia)).slice(0, 25).forEach((m) => rate.put(m, Number(m.mia) || 0)); },
  // Si los dos coinciden porque aún es la de antes, sale una sola vez
  both(m) {
    const a = rate.mine(m), b = rate.theirs(m), sp = rate.place(m); if (sp && !sp.can) return [...new Set([b, a])].map(rate.line).filter(Boolean).join(' · ');
    const same = sp && rate.noted(sp, m.id, 'o') == null && rate.noted(sp, m.id, 'g') == null && m.mia == null; return same ? rate.line(a) : [rate.line(a), b ? `${esc(sp.con)} ${rate.line(b)}` : ''].filter(Boolean).join(' · ');
  },
  line: (v) => (Number(v) > 0 ? `<span class="rt" role="img" aria-label="Valoración: ${rate.say(rate.of(v))} de ${rate.cfg().stars}">★ ${rate.say(rate.of(v))}<small>/${rate.cfg().stars}</small></span>` : ''),
  field(m) {
    const c = rate.cfg(), n = rate.of(m ? rate.mine(m) : 0), sp = rate.place(m), b = m ? rate.theirs(m) : 0;
    return `<div class="rt-f" data-rt>${field('Tu valoración', `<div class="rt-row"><button type="button" class="icon-btn" data-rt-d="-1" aria-label="Quitar ${c.half ? 'media estrella' : 'una estrella'}">−</button>
      <span class="rt-stars" style="--n:${n};--t:${c.stars}"><i></i><b></b><input type="range" name="rating" min="0" max="${c.stars}" step="${rate.step()}" value="${n}" aria-label="Valoración" aria-valuetext="${n ? `${rate.say(n)} de ${c.stars}` : 'Sin valorar'}"></span>
      <button type="button" class="icon-btn" data-rt-d="1" aria-label="Añadir ${c.half ? 'media estrella' : 'una estrella'}">+</button></div><output class="rt-out">${n ? `<strong>${rate.say(n)}</strong> de ${c.stars}` : 'Sin valorar'}</output>`, sp ? `${b ? `${esc(sp.con)}: ${rate.line(b)}. ` : ''}Cada cual pone la suya.` : '')}</div>`;
  },
  bind(form) {
    const box = form.querySelector('[data-rt]'); if (!box) return;
    const r = box.querySelector('input'), out = box.querySelector('output'), { stars } = rate.cfg();
    const show = () => { const n = Number(r.value); r.parentElement.style.setProperty('--n', n); r.setAttribute('aria-valuetext', n ? `${rate.say(n)} de ${stars}` : 'Sin valorar'); out.innerHTML = n ? `<strong>${rate.say(n)}</strong> de ${stars}` : 'Sin valorar'; };
    r.addEventListener('input', show);
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-rt-d]'); if (!b) return; r.value = Number(r.value) + Number(b.dataset.rtD) * rate.step(); r.dispatchEvent(new Event('input', { bubbles: true })); });
  },
};
// Si no se ha tocado, se queda tal cual estaba (cambiar de 10 a 5 estrellas no redondea lo ya puesto)
const ratingOf = (n, old) => (old && Number(n) === rate.of(old) ? Number(old) : rate.save(n));

// ---- ¿Con quién la viste? (V3.6, `media.quien`) ----
// Una lista de nombres sueltos. Con quien comparto el ocio va como «@o» (quien creó el espacio) o «@g» (la otra persona), con su nombre
// detrás por si un día se deja de compartir: así cada cual lee el nombre del otro. Nunca la ficha de nadie ni nada de Mi gente.
const withWho = {
  // En qué espacio está y quién soy yo ahí. Si comparto el ocio con varias personas a la vez, van los nombres tal cual
  space(m, into) {
    const sid = into?.sid || m?.sp, own = m_share.spaces().filter((x) => x.role === 'owner' && x.leisure), sp = sid ? m_share.spaceById(sid) : own.length === 1 ? own[0] : null;
    return sp ? { me: sp.role === 'owner' ? '@o' : '@g', con: m_share.whoOf(sp.sid) } : null;
  },
  // Lo apuntado antes de compartir no lleva marcas: quien lo apuntó también estaba
  raw(m) { const l = m_fichas.withOf(m?.quien); return !l.length || l.some((x) => x[0] === '@') ? l : ['@o', ...l]; },
  // ¿Estaba yo? La otra persona puede haberla visto por su cuenta
  me(m, into) { const me = withWho.space(m, into)?.me || '@o', mine = m_utils.norm(store.settings.name); return withWho.raw(m).some((x) => x.startsWith(me) || (mine && m_utils.norm(x) === mine)); },
  names(m, into) {
    const sp = withWho.space(m, into), me = sp?.me || '@o', mine = m_utils.norm(store.settings.name);
    const all = withWho.raw(m).filter((x) => !x.startsWith(me) && !(mine && m_utils.norm(x) === mine)).map((x) => (x[0] === '@' ? sp?.con || x.slice(3) : x)).filter(Boolean);
    return all.filter((x, n) => all.findIndex((y) => m_utils.norm(y) === m_utils.norm(x)) === n);
  },
  text(m, into) { const l = withWho.names(m, into); return l.length ? `${withWho.me(m, into) ? 'Con' : { libro: 'Leído por', juego: 'Jugado por', anime: 'Visto por' }[m.type] || 'Vista por'} ${l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]}` : ''; },
  field(m, into) {
    const sp = withWho.space(m, into), been = withWho.me(m, into), got = been ? withWho.names(m, into) : [], near = m_share.spaces().filter((x) => x.leisure || m_share.flagOn(x, 'leisure')).map((x) => m_share.whoOf(x.sid));
    const used = store.all('media').flatMap((x) => withWho.names(x)), gente = globalThis.__modOn('gente') ? m_gente.people().map((p) => p.name) : [];
    const all = [...(sp ? [sp.con] : []), ...got, ...near, ...used, ...gente].filter((x, n, l) => l.findIndex((y) => m_utils.norm(y) === m_utils.norm(x)) === n), first = all.filter((n, i) => i < 6 || got.includes(n)), rest = all.filter((n) => !first.includes(n));
    const chip = (n) => `<label class="chip"><input type="checkbox" name="con[]" value="${esc(n)}" ${got.includes(n) ? 'checked' : ''}><span>${esc(n)}</span></label>`;
    return `<div class="ocio-con">${field('<span data-con-l>¿Con quién?</span>', `<div class="chips">${first.map(chip).join('')}</div>${rest.length ? `<details class="con-more"><summary>Más gente (${rest.length})</summary><div class="chips">${rest.map(chip).join('')}</div></details>` : ''}<input name="conOther" maxlength="80" placeholder="Otra persona, o varias con comas" autocomplete="off" aria-label="Otra persona">`, [!been && withWho.names(m, into).length && `${esc(withWho.text(m, into))}.`, sp && `${esc(sp.con)} también lo ve, con los nombres que pongas.`].filter(Boolean).join(' '))}</div>`;
  },
  read(o, m, into) {
    const sp = withWho.space(m, into), same = (a, b) => m_utils.norm(a) === m_utils.norm(b), l = [...[].concat(o.con || []), ...String(o.conOther || '').split(',')].map(m_fichas.name).filter((x, i, a) => x && a.findIndex((y) => same(x, y)) === i);
    const old = m_fichas.withOf(m?.quien), been = withWho.me(m, into), was = withWho.names(m, into);
    // Sin cambios, tal cual: si la otra persona la vio sin mí, valorarla no me mete ahí
    if (been ? l.length === was.length && l.every((x) => was.some((y) => same(x, y))) : !l.length) return old;
    if (!l.length || !sp) return l;
    const other = l.some((x) => same(x, sp.con)) ? [`${sp.me === '@o' ? '@g' : '@o'}:${sp.con}`] : [];
    // También quien lo apunta: así la otra persona lee su nombre, y no el suyo propio
    return m_fichas.withOf([...(been ? [] : withWho.raw(m)), `${sp.me}:${store.settings.name || ''}`, ...other, ...l.filter((x) => !same(x, sp.con))]);
  },
};
globalThis.__ocio = { rate, withWho };

// ---- Ocio V2.1: fechas, avance y previsión de fin ----
const { diffDays: _dd, addDays: _ad, fmtDur: _fd } = m_utils;
const f1n = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
function mediaForecast(m) {
  const book = m.type === 'libro', { k, u } = unitOf(m), r1 = (n) => (u === 'h' ? Math.round(n * 10) / 10 : Math.round(n));
  const total = r1(num(m.total) * k), used = r1(num(m.used) * k);
  const f = { book, unit: u, total, used, remaining: Math.max(0, total - used) };
  if (!total) return f;
  if (m.startDate && used > 0) {
    const days = Math.max(1, _dd(m.startDate, today()) + 1);
    f.rate = used / days;
    if (f.remaining > 0) { f.left = Math.ceil(f.remaining / f.rate); f.eta = _ad(today(), f.left); }
  }
  if (book) { f.p10 = num(store.settings.readMin10); if (f.p10) f.remMin = Math.round(f.remaining / 10 * f.p10); }
  if (m.endDate && f.remaining > 0) { f.dl = _dd(today(), m.endDate); if (f.dl > 0) f.need = f.remaining / f.dl; }
  return f;
}
function mediaLines(m) {
  const f = mediaForecast(m), L = [];
  if (m.status === 'visto' && m.startDate && m.endDate) L.push(`Lo terminaste en ${plural(Math.max(1, _dd(m.startDate, m.endDate) + 1), 'día', 'días')}.`);
  if (!f.total) return L;
  L.push(`Llevas ${f1n(f.used)} de ${f1n(f.total)} ${f.unit} (${Math.round(clamp(f.used / f.total * 100, 0, 100))}%)`);
  if (f.remaining <= 0) { L.push('¡Completado!'); return L; }
  if (f.rate) L.push(`Ritmo: ${f1n(f.rate)} ${f.unit}/día desde el ${fmtShort(m.startDate)}`);
  if (f.eta) L.push(`A este ritmo, unos ${plural(f.left, 'día', 'días')} más (hacia el ${fmtShort(f.eta)})`);
  else L.push(m.startDate ? 'Registra tu avance para calcular el ritmo.' : 'Pon una fecha de inicio y registra avance para calcular el ritmo.');
  if (f.remMin != null) L.push(`Lectura restante: ~${_fd(f.remMin)} (a ${f1n(f.p10)} min por 10 págs)`);
  if (m.endDate) {
    if (f.dl > 0) L.push(`Para el ${fmtShort(m.endDate)} necesitarías ~${f1n(f.need)} ${f.unit}/día${f.rate ? (f.rate >= f.need ? ' · vas con margen ✓' : ' · algo por encima de tu ritmo; puedes mover la fecha sin culpa') : ''}`);
    else L.push(`La fecha prevista (${fmtShort(m.endDate)}) ya pasó: puedes moverla cuando quieras.`);
  }
  return L;
}
globalThis.__mediaLines = mediaLines;
function forecastCard() {
  const list = store.all('media', (m) => m.status === 'encurso');
  if (!list.length) return '';
  return `<section class="block"><h3 class="section-title">⏳ Previsión según tu ritmo</h3>
    ${list.map((m) => { const L = mediaLines(m); return `<div class="card"><strong>${MTYPE[m.type].split(' ')[0]} ${esc(m.title)}</strong>
      ${L.length ? `<ul class="small">${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="small muted">Añade total, fecha de inicio y avance (✏️) para calcular cuánto te queda.</p>'}
      <div class="quick-row"><button class="btn soft sm" data-act="media.log" data-id="${m.id}">+ Registrar avance</button><button class="btn ghost sm" data-act="media.edit" data-id="${m.id}">✏️ Editar</button></div></div>`; }).join('')}</section>`;
}

// En lo de otra persona (`into`), se guarda en lo compartido en vez de en lo mío
function mediaEditor(m = null, into = null) {
  const v = m || { type: 'serie', title: '', status: 'pendiente', rating: 0, notes: '', startDate: '', endDate: '', total: '', used: '' };
  const rm = store.settings.readMin10 || '';
  openSheet({
    title: m ? 'Editar' : into ? `Añadir con ${into.con}` : 'Añadir a mi lista',
    body: `${field('Tipo', chips('type', Object.entries(MTYPE).map(([k, l]) => ({ v: k, l })), v.type))}
      ${field('Título', `<input name="title" required value="${esc(v.title)}" ${m ? '' : 'autofocus'}>`)}
      <div class="ocio-ficha" data-fichas></div>
      ${field('Estado', chips('status', Object.entries(MSTATUS).map(([k, l]) => ({ v: k, l })), v.status))}
      <div class="grid2">${field('Fecha de inicio', `<input type="date" name="startDate" value="${esc(v.startDate || '')}">`)}${field('Fecha final (prevista o real)', `<input type="date" name="endDate" value="${esc(v.endDate || '')}">`)}</div>
      <div class="grid2 ocio-video">${field('Minutos totales', `<input name="totalH" inputmode="numeric" value="${isVideo(v) && v.total ? Math.round(num(v.total) * 60) : ''}" placeholder="Ej.: 120">`)}${field('Minutos ya vistos', `<input name="usedH" inputmode="numeric" value="${isVideo(v) && v.used ? Math.round(num(v.used) * 60) : ''}" placeholder="Ej.: 45">`)}</div>
      <details class="add-more ocio-gen"><summary>Género <small data-gens></small></summary><div>${chips('gen', Object.entries(m_fichas.GEN).map(([k, l]) => ({ v: k, l })), m_fichas.gens(v.gen), { multi: true })}</div></details>
      <div class="ocio-libro">${field('Autor', `<input name="author" maxlength="120" value="${esc(v.author || '')}" placeholder="Opcional">`)}<div class="grid2">${field('Páginas totales', `<input name="totalP" inputmode="numeric" value="${v.type === 'libro' ? esc(v.total || '') : ''}" placeholder="Ej.: 320">`)}${field('Páginas leídas', `<input name="usedP" inputmode="numeric" value="${v.type === 'libro' ? esc(v.used || '') : ''}" placeholder="Ej.: 80">`)}</div>
      ${field('Minutos que tardo en leer 10 páginas', `<input name="min10" inputmode="decimal" value="${esc(rm)}" placeholder="Ej.: 15">`, 'Se guarda para todos tus libros.')}</div>
      <div class="ocio-juego"><div class="grid2">${field('Horas que dura (aprox.)', `<input name="totalG" inputmode="decimal" value="${v.type === 'juego' ? esc(f1n(num(v.total)) || '') : ''}" placeholder="Ej.: 30">`)}${field('Horas jugadas', `<input name="usedG" inputmode="decimal" value="${v.type === 'juego' && v.used ? esc(f1n(num(v.used))) : ''}" placeholder="Ej.: 4,5">`)}</div>
      ${field('¿Dónde juegas?', chips('consola', platformsNow(true).map((x) => ({ v: x, l: esc(x) })), v.type === 'juego' ? v.platform || '' : '') + '<input name="consolaOther" maxlength="30" placeholder="Otra" autocomplete="off">')}</div>
      <div class="ocio-where">${field('¿Dónde?', chips('where', Object.entries(WHERE).map(([k, l]) => ({ v: k, l })), v.where || ''))}
      <div class="ocio-platform">${field('Plataforma', chips('platform', platformsNow().map((x) => ({ v: x, l: esc(x) })), v.type === 'juego' ? '' : v.platform || '') + '<input name="platformOther" maxlength="30" placeholder="Otra plataforma" autocomplete="off">')}</div></div>
      ${m ? `<div class="hint-card calm" id="ocio-prev">${mediaLines(m).map((x) => esc(x)).join('<br>') || 'Rellena total, inicio y avance para ver la previsión.'}</div>` : ''}
      ${withWho.field(m, into)}
      ${rate.field(m || (into ? { sp: into.sid } : null))}
      ${field('Notas', `<input name="notes" value="${esc(v.notes || '')}" placeholder="Por dónde voy, quién me lo recomendó…">`)}`,
    footer: m ? '<button type="button" class="btn ghost danger-text" data-act="media.del">Quitar</button>' : '',
    onAction(act) { if (act === 'media.del') { if (into) into.del(); else store.del('media', m.id); closeSheet(); return true; } return false; },
    onOpen(form) {
      const sync = () => {
        const type = form.querySelector('[name=type]:checked')?.value, book = type === 'libro', game = type === 'juego';
        const cr = form.querySelector('[name=platform][value=Crunchyroll]'); if (cr) cr.closest('label').hidden = type !== 'anime' && !cr.checked;
        form.querySelector('.ocio-juego').hidden = !game;
        form.querySelector('.ocio-libro').hidden = !book;
        form.querySelector('.ocio-video').hidden = form.querySelector('.ocio-gen').hidden = book || game;
        form.querySelector('[data-gens]').textContent = [...form.querySelectorAll('[name="gen[]"]:checked')].map((x) => m_fichas.GEN[x.value]).join(', ') || '(opcional)';
        form.querySelector('.ocio-where').hidden = book || game;
        const st = form.querySelector('[name=status]:checked')?.value; form.querySelector('[data-con-l]').textContent = `¿Con quién ${st === 'visto' ? (book ? 'lo has leído' : game ? 'has jugado' : 'la has visto') : book ? 'lo lees' : game ? 'juegas' : 'la ves'}? (opcional)`;
        form.querySelector('.ocio-platform').hidden = form.querySelector('[name=where]:checked')?.value === 'cine';
      };
      form.addEventListener('change', sync); form.addEventListener('gen', sync);
      ficha = m_fichas.mount(form, m); rate.bind(form);
      sync();
    },
    onSubmit(o) {
      if (!o.title) return false;
      const book = (o.type || 'serie') === 'libro', game = o.type === 'juego', clean = (x) => String(x || '').replace(/[<>"`]/g, '').trim().slice(0, 30);
      if (book && num(o.min10)) store.setSettings({ readMin10: num(o.min10) });
      const where = book || game ? '' : o.where || '';
      const platform = game ? clean(o.consolaOther) || o.consola || '' : book || where === 'cine' ? '' : clean(o.platformOther) || o.platform || '';
      const justDone = o.status === 'visto' && m?.status !== 'visto';
      const gen = m_fichas.gens([].concat(o.gen || [])), seen = !book && !game;
      const was = m ? rate.mine(m) : 0, nota = ratingOf(o.rating, was), voted = !m ? nota > 0 : nota !== was, id = m?.id || uid();
      (into ? into.save : (r) => store.put('media', r))({
        ...(m || {}), id, ...(voted && !into ? { mia: nota } : {}), ...(seen && (gen.length || Array.isArray(m?.gen) || ficha.known()) ? { gen, genMine: ficha.genMine() } : m?.gen ? { gen: null, genMine: false } : {}), type: o.type || 'serie', title: o.title, status: o.status || 'pendiente', rating: Number(m?.rating) || 0, notes: o.notes, quien: withWho.read(o, m, into),
        where: where || (platform && !game ? 'casa' : ''), platform,
        ...(m ? { author: '', src: '', temp: 0, fd: '' } : {}), ...ficha.data(), ...(book ? { author: String(o.author || '').trim() } : {}),
        startDate: o.startDate || null, endDate: o.endDate || (justDone ? today() : null),
        total: game ? num(o.totalG) || '' : book ? num(o.totalP) || '' : num(o.totalH) / 60 || '', used: game ? num(o.usedG) || '' : book ? num(o.usedP) || '' : num(o.usedH) / 60 || '',
      });
      if (voted) rate.put({ id, ...(into ? { sp: into.sid } : {}) }, nota);
    },
  });
}
reg({
  'media.log'(el) {
    const m = store.get('media', el.dataset.id);
    if (!m) return;
    const { k, u } = unitOf(m);
    openSheet({
      title: `Avance: ${m.title}`,
      size: 'compact',
      body: `${field({ 'págs': 'Páginas leídas hoy', h: 'Horas jugadas hoy', min: 'Minutos vistos hoy' }[u], '<input name="add" inputmode="decimal" required autofocus>')}<p class="small muted">Se suma a lo que ya llevas (${u === 'min' ? Math.round(num(m.used) * 60) : f1n(num(m.used))} ${u}).</p>`,
      submit: 'Sumar',
      onSubmit(o) {
        const add = num(o.add);
        if (!add) return false;
        store.patch('media', m.id, { used: num(m.used) + add / k, startDate: m.startDate || today() });
        toast('Avance apuntado.', { emoji: '📈' });
      },
    });
  },
});

function planEditor(p = null) {
  const v = p || { title: '', date: '', time: '', notes: '' };
  openSheet({
    title: p ? 'Editar plan' : 'Nuevo plan',
    body: `${field('Plan', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: ir a la playa, cena con amigos" ${p ? '' : 'autofocus'}>`)}
      <div class="grid2">${field('Día (opcional)', `<input type="date" name="date" value="${esc(v.date || '')}">`)}${field('Hora', `<input type="time" name="time" value="${esc(v.time || '')}">`)}</div>
      <small class="hint">Sin día queda como idea para más adelante.</small>
      ${field('Notas', `<input name="notes" value="${esc(v.notes || '')}">`)}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="plan.del">Quitar</button>' : '',
    onAction(act) { if (act === 'plan.del') { store.del('plans', p.id); closeSheet(); return true; } return false; },
    onSubmit(o) {
      if (!o.title) return false;
      store.put('plans', { ...(p || {}), title: o.title, date: o.date || null, time: o.date ? o.time || null : null, notes: o.notes, done: p?.done || false });
    },
  });
}

// ---------- Estadísticas de Ocio ----------
const ost = { by: 'mes', at: '' };
function leisureStats() {
  const at = ost.at || today().slice(0, 7), key = ost.by === 'mes' ? at : at.slice(0, 4);
  const dayOf = (m) => m.endDate || new Date(m.createdAt || Date.now()).toLocaleDateString('sv-SE');
  const all = store.all('media');
  const done = all.filter((m) => m.status === 'visto' && dayOf(m).startsWith(key));
  const active = today().startsWith(key) ? all.filter((m) => m.status === 'encurso') : [];
  const seen = [...done, ...active].filter(isVideo), played = [...done, ...active].filter((m) => m.type === 'juego');
  const hours = (l) => Math.round(l.reduce((a, m) => a + num(m.used), 0) * 60);
  const label = ost.by === 'mes' ? fmtMonth(at) : at.slice(0, 4);
  const bar = (name, l, max) => `<div class="row"><span class="row-main"><span class="row-title">${esc(name)}</span><progress max="${max}" value="${l.length}" style="width:100%"></progress><span class="row-meta">${plural(l.length, 'título', 'títulos')} · ${hours(l)} min</span></span></div>`;
  const places = Object.entries(WHERE).map(([k, l]) => [l, seen.filter((m) => m.type === 'peli' && m.where === k)]);
  const noPlace = seen.filter((m) => m.type === 'peli' && !m.where).length;
  const byPlat = {};
  for (const m of seen) if (m.platform) (byPlat[m.platform] ||= []).push(m);
  const plats = Object.entries(byPlat).sort((a, b) => b[1].length - a[1].length);
  const unused = platformsNow().filter((x) => !byPlat[x] && all.some((m) => m.platform === x));
  const best = done.map((m) => ({ m, n: rate.mine(m) })).filter((x) => x.n >= 4).sort((a, b) => b.n - a.n).slice(0, 5);
  const count = (t) => done.filter((m) => m.type === t);
  const sec = (t, body) => `<section class="block"><h3 class="section-title">${t}</h3>${body}</section>`;
  const none = (t) => `<p class="muted small">${t}</p>`;
  return `<div class="seg small">${[['mes', 'Por mes'], ['año', 'Por año']].map(([k, l]) => `<button type="button" class="${ost.by === k ? 'on' : ''}" data-act="ocio.by" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="week-nav"><button type="button" class="icon-btn" data-act="ocio.move" data-v="-1" aria-label="Anterior">‹</button><strong>${label}</strong><button type="button" class="icon-btn" data-act="ocio.move" data-v="1" aria-label="Siguiente">›</button></div>
    ${sec('Terminado', `<div class="list"><div class="row"><span class="row-main">📺 Series</span><strong>${count('serie').length} · ${hours(count('serie'))} min</strong></div><div class="row"><span class="row-main">🎬 Películas</span><strong>${count('peli').length} · ${hours(count('peli'))} min</strong></div><div class="row"><span class="row-main">🍥 Animes</span><strong>${count('anime').length} · ${hours(count('anime'))} min</strong></div><div class="row"><span class="row-main">🎮 Videojuegos</span><strong>${count('juego').length} · ${f1n(count('juego').reduce((a, m) => a + num(m.used), 0))} h</strong></div><div class="row"><span class="row-main">📖 Libros</span><strong>${count('libro').length} · ${f1n(count('libro').reduce((a, m) => a + num(m.used), 0))} págs</strong></div></div>`)}
    ${sec('Películas: cine o casa', places.some(([, l]) => l.length) ? `<div class="list">${places.map(([n, l]) => bar(n, l, Math.max(1, ...places.map((x) => x[1].length)))).join('')}</div>` : none('Marca «¿Dónde?» en tus películas para verlo aquí.'))}
    ${noPlace ? none(`${plural(noPlace, 'película sin', 'películas sin')} indicar dónde.`) : ''}
    ${sec('Plataformas', plats.length ? `<div class="list">${plats.map(([n, l]) => bar(n, l, plats[0][1].length)).join('')}</div>` : none('Elige la plataforma al apuntar una serie, una película o un anime.'))}
    ${played.some((m) => m.platform) ? sec('Dónde juegas', `<div class="list">${Object.entries(played.filter((m) => m.platform).reduce((a, m) => { (a[m.platform] ||= []).push(m); return a; }, {})).sort((a, b) => b[1].length - a[1].length).map(([n, l]) => `<div class="row"><span class="row-main">${esc(n)}</span><strong>${l.length} · ${f1n(l.reduce((a, m) => a + num(m.used), 0))} h</strong></div>`).join('')}</div>`) : ''}
    ${plats.length && unused.length ? none(`Sin usar en este periodo: ${esc(unused.join(', '))}.`) : ''}
    ${sec('Lo mejor valorado', best.length ? `<div class="list">${best.map(({ m, n }) => `<div class="row"><span class="row-main">${MTYPE[m.type].split(' ')[0]} ${esc(m.title)}</span>${rate.line(n)}</div>`).join('')}</div>` : none(`Aún no hay nada con ${rate.cfg().stars === 10 ? '8 estrellas' : '4 estrellas'} o más en este periodo.`))}
    ${none('Los minutos, páginas y horas cuentan en la fecha en que terminas cada título; lo que está en curso suma en el periodo actual.')}`;
}
reg({
  'ocio.by'(el) { ost.by = el.dataset.v; store.emit({ ui: true }); },
  'ocio.move'(el) { ost.at = addMonths(ost.at || today().slice(0, 7), Number(el.dataset.v) * (ost.by === 'mes' ? 1 : 12)); store.emit({ ui: true }); },
});

// Un plan sin gente apuntada, o compartido: se marca con su casilla
globalThis.__planRow = (p) => { const X = globalThis.__shared; return `<div class="row"><label class="check-wrap"><input type="checkbox" ${p.sp ? `data-change="sh.plandone" ${X.at(p)} ${p.can ? '' : 'disabled'}` : `data-change="plan.done" data-id="${p.id}"`} ${p.done ? 'checked' : ''} aria-label="Hecho"><span class="check ${p.done ? 'on' : ''}"></span></label>
        <button class="row-main" ${p.sp ? (p.can ? `data-act="sh.item2" ${X.at(p, 'plans')}` : 'disabled') : `data-act="plan.edit" data-id="${p.id}"`}><span class="row-title">${esc(p.title)}</span>${p.sp || p.date || p.pair || p.con?.length ? `<span class="row-meta">${[p.sp && X.tag(p), p.date && relDay(p.date), p.time, p.pair && 'En pareja', p.amigos && esc(m_utils.cap(globalThis.__withPeople(p).slice(2)))].filter(Boolean).join(' · ')}</span>` : ''}</button></div>`; };
const planRow = globalThis.__planRow;
const Leisure = {
  title: 'Ocio',
  render({ params }) {
    const tab = params[0] || 'cultura';
    let body = '';
    setTimeout(() => { m_fichas.renew(); rate.publish(); }, 1500);
    // Los planes están en Mi gente. Solo si ese módulo está apagado se quedan aquí, para que nadie los pierda de vista
    const noPeople = !globalThis.__modOn('gente');
    if (tab === 'planes' && !noPeople) { setTimeout(() => { if (/^#\/ocio\/planes/.test(location.hash)) location.replace('#/gente/amigos'); }, 0); return ''; }
    if (tab === 'vemos') return m_vemos.view();
    if (tab === 'stats') {
      body = leisureStats();
    } else if (tab === 'planes') {
      const X = globalThis.__shared, plans = [...store.all('plans'), ...X.list('plans')];
      const dated = plans.filter((p) => p.date && !p.done).sort((a, b) => a.date.localeCompare(b.date));
      const ideas = plans.filter((p) => !p.date && !p.done);
      const done = plans.filter((p) => p.done);
      const row = planRow;
      body = `<div class="quick-row"><button class="btn primary sm" data-act="plan.new">+ Plan</button>${X.addBtns('plans')}</div>
        <h3 class="section-title">📅 Agendados</h3>${dated.length ? `<div class="list">${dated.map(row).join('')}</div>` : '<p class="muted small">Ninguno con fecha.</p>'}
        <h3 class="section-title">💭 Ideas para algún día</h3>${ideas.length ? `<div class="list">${ideas.map(row).join('')}</div>` : '<p class="muted small">Apunta aquí planes que te apetezcan.</p>'}
        ${done.length ? `<details class="block"><summary>✅ Hechos (${done.length})</summary><div class="list">${done.map(row).join('')}</div></details>` : ''}`;
    } else {
      const X = globalThis.__shared, all = [...store.all('media'), ...X.list('media').map((m) => ({ ...m, type: MTYPE[m.type] ? m.type : 'serie', status: MSTATUS[m.status] ? m.status : 'pendiente' }))].filter((m) => ui.mtype === 'todos' || m.type === ui.mtype);
      body = `${m_vemos.door()}<div class="quick-row"><button class="btn primary sm" data-act="media.new">+ Añadir</button>${X.addBtns('media')}
        ${chipsFilter()}</div>
        ${Object.entries(MSTATUS).map(([k, l]) => {
          const list = all.filter((m) => m.status === k);
          return `<h3 class="section-title">${l} <span class="muted small">(${list.length})</span></h3>
          ${list.length ? `<div class="list">${list.map((m) => `<div class="row media-row">${m_fichas.cover(m)}
            <button class="row-main" ${m.sp ? (m.can ? `data-act="sh.item2" ${X.at(m, 'media')}` : 'disabled') : `data-act="media.edit" data-id="${m.id}"`}><span class="row-title">${esc(m.title)}</span>
            <span class="row-meta">${m.sp ? `${X.tag(m)} · ` : ''}${m_fichas.byline(m) || MTYPE[m.type].split(' ')[1]}${withWho.text(m) ? ` · ${esc(withWho.text(m))}` : ''}${rate.both(m) ? ` · ${rate.both(m)}` : ''}${m.notes ? ` · ${esc(m.notes)}` : ''}</span></button>
            ${k !== 'visto' && (!m.sp || m.can) ? `<button class="btn ghost sm" ${m.sp ? `data-act="sh.mnext" ${X.at(m)}` : `data-act="media.next" data-id="${m.id}"`}>${k === 'pendiente' ? '▶ Empezar' : '✓ Terminar'}</button>` : ''}</div>`).join('')}</div>` : ''}`;
        }).join('')}`;
    }
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('ocio')} Ocio</h1></div></header>
      ${tabs([{ id: 'cultura', label: 'Mi lista' }, ...(noPeople ? [{ id: 'planes', label: 'Planes' }] : []), { id: 'stats', label: 'Estadísticas' }], tab, 'ocio.tab')}
      <div class="tab-body">${body}</div>${tab === 'cultura' ? forecastCard() : ''}${tab === 'planes' ? '' : m_fichas.credits([...store.all('media'), ...globalThis.__shared.list('media')])}`;
  },
};
function chipsFilter() {
  return `<div class="seg small">${[['todos', 'Todo'], ['serie', 'Series'], ['peli', 'Películas'], ['anime', 'Animes'], ['libro', 'Libros'], ['juego', 'Juegos']].map(([k, l]) => `<button type="button" class="${ui.mtype === k ? 'on' : ''}" data-act="media.filter" data-v="${k}">${l}</button>`).join('')}</div>`;
}

reg({
  'ocio.tab'(el) { location.hash = `#/ocio/${el.dataset.v}`; },
  'media.new'() { mediaEditor(); },
  // Quien entra con código busca y apunta igual que quien creó el espacio
  'media.shared'(el) { const { s, id } = el.dataset, old = id ? m_share.recOf(s, 'media', id) : null; mediaEditor(old ? { ...old, id, sp: s } : null, { sid: s, con: m_share.whoOf(s), save: ({ id: x, ...r }) => m_share.edit(s, 'media', x || m_utils.uid(), r), del: () => m_share.edit(s, 'media', id, { deleted: true }) }); },
  'media.edit'(el) { mediaEditor(store.get('media', el.dataset.id)); },
  'media.filter'(el) { ui.mtype = el.dataset.v; store.emit({ ui: true }); },
  'media.next'(el) {
    const m = store.get('media', el.dataset.id);
    store.patch('media', m.id, { status: m.status === 'pendiente' ? 'encurso' : 'visto', ...(m.status === 'pendiente' ? { startDate: m.startDate || today() } : { endDate: today(), ...(num(m.total) ? { used: num(m.total) } : {}) }) });
    if (m.status === 'encurso') toast('¡Terminado! ¿Qué te pareció? Puedes valorarlo.', { emoji: MTYPE[m.type]?.split(' ')[0] || '🎬' });
  },
  'plan.new'() { if (globalThis.__modOn('gente')) m_ui.actions['fr.free']({ dataset: {} }); else planEditor(); },
  'plan.edit'(el) { const p = store.get('plans', el.dataset.id); if ((p?.pair && globalThis.__pairPlan?.(p.id)) || (p?.amigos && globalThis.__friendPlan?.(p.id))) return; planEditor(p); },
});
regChange({
  'plan.done'(el) { if (el.checked && store.get('plans', el.dataset.id)?.pair && globalThis.__pairDone?.(el.dataset.id)) { store.emit({ ui: true }); return; } store.patch('plans', el.dataset.id, { done: el.checked }); if (el.checked) toast('¡Disfrutado! Eso también es importante.', { emoji: '🎉' }); },
});

// ======================= OBJETIVOS ANUALES =======================
const gui = { year: new Date().getFullYear() };
let msForm = null;
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const msRow = (m) => `<div class="ms-row" data-id="${m.id || ''}"><b></b><input type="checkbox" class="ms-done" ${m.done ? 'checked' : ''} aria-label="Cumplido"><input class="ms-text" value="${esc(m.text)}" placeholder="Nuevo hito" aria-label="Hito"><div class="ms-tools"><select aria-label="Mes"><option value="0">Sin mes</option>${MESES.map((x, n) => `<option value="${n + 1}" ${m.month === n + 1 ? 'selected' : ''}>${x}</option>`).join('')}</select><button type="button" data-ms-do="up" aria-label="Subir">↑</button><button type="button" data-ms-do="down" aria-label="Bajar">↓</button><button type="button" data-ms-do="del" aria-label="Borrar">×</button></div></div>`;
function msView(g) {
  const now = Number(today().slice(5, 7)), thisYear = String(g.year) === today().slice(0, 4);
  const at = (m) => (m.month && thisYear && !m.done && m.month < now ? now : m.month || 0);
  const li = (m) => `<li value="${g.milestones.indexOf(m) + 1}"><label class="check-line"><input type="checkbox" data-change="goal.ms" data-id="${g.id}" data-ms="${m.id}" ${m.done ? 'checked' : ''}> <span>${esc(m.text)}${at(m) !== (m.month || 0) ? ` <small class="muted">(de ${MESES[m.month - 1].toLowerCase()})</small>` : ''}</span></label></li>`;
  return [...new Set(g.milestones.map(at))].sort((a, b) => a - b).map((n) => {
    const list = `<ol class="milestones ms-num">${g.milestones.filter((m) => at(m) === n).map(li).join('')}</ol>`;
    return n ? `<details ${n === now || !thisYear ? 'open' : ''}><summary>${MESES[n - 1]}</summary>${list}</details>` : list;
  }).join('');
}
// Con hitos cuentan los hitos; sin ellos, la misión de ahorro que tenga unida o el avance a mano
const goalProgress = (g) => (g.milestones?.length ? Math.round((g.milestones.filter((m) => m.done).length / g.milestones.length) * 100) : globalThis.__erisPct?.(`g:${g.id}`) ?? (Number(g.progress) || 0));

function goalEditor(g = null, preset = null) {
  const v = g || { title: '', year: gui.year, progress: 0, milestones: [], why: '', ...(preset || {}) };
  openSheet({
    title: g ? 'Editar objetivo' : 'Nuevo objetivo',
    body: `${field('Objetivo', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: leer 12 libros" ${g ? '' : 'autofocus'}>`)}
      ${field('¿Por qué me importa?', `<input name="why" value="${esc(v.why || '')}" placeholder="Opcional, pero ayuda a recordarlo">`)}
      <p class="label">Hitos</p><div id="ms-list">${(g ? v.milestones || [] : ['Decidir cómo sabré que lo he conseguido', 'Dar el primer paso', 'Revisar cómo voy'].map((text) => ({ text }))).concat({ text: '' }).map(msRow).join('')}</div>
      ${field(`Avance manual: <output id="gp-out">${v.progress || 0}</output>%`, `<input type="range" name="progress" min="0" max="100" step="5" value="${v.progress || 0}" oninput="document.getElementById('gp-out').textContent=this.value">`, 'Solo se usa si no hay hitos.')}`,
    footer: g ? '<button type="button" class="btn ghost danger-text" data-act="goal.del">Quitar</button>' : '',
    onAction(act) { if (act === 'goal.del') { store.del('goals', g.id); closeSheet(); return true; } return false; },
    onOpen(form) {
      msForm = form;
      const list = form.querySelector('#ms-list');
      const number = () => [...list.children].forEach((r, n) => { r.querySelector('b').textContent = `${n + 1}.`; });
      const blank = () => { if (list.lastElementChild?.querySelector('.ms-text').value.trim() || !list.children.length) list.insertAdjacentHTML('beforeend', msRow({ text: '' })); number(); };
      list.addEventListener('input', blank);
      list.addEventListener('click', (e) => {
        const bt = e.target.closest('[data-ms-do]'); if (!bt) return;
        const r = bt.closest('.ms-row'), what = bt.dataset.msDo;
        if (what === 'del') r.remove();
        else if (what === 'up' && r.previousElementSibling) list.insertBefore(r, r.previousElementSibling);
        else if (what === 'down' && r.nextElementSibling) list.insertBefore(r.nextElementSibling, r);
        blank();
      });
      number();
    },
    onSubmit(o) {
      if (!o.title) return false;
      const milestones = [...msForm.querySelectorAll('.ms-row')].map((r) => ({ id: r.dataset.id || uid(), text: r.querySelector('.ms-text').value.trim(), done: r.querySelector('.ms-done').checked, month: Number(r.querySelector('select').value) || 0 })).filter((m) => m.text);
      store.put('goals', { ...(g || {}), title: o.title, why: o.why, year: g?.year || gui.year, progress: clamp(num(o.progress), 0, 100), milestones });
    },
  });
}

const Goals = {
  title: 'Objetivos',
  render() {
    const goals = store.all('goals', (g) => Number(g.year) === gui.year);
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('objetivos')} Objetivos ${gui.year}</h1></div>
        <button class="btn primary sm" data-act="goal.new">+ Objetivo</button></header>
      <div class="week-nav"><button class="icon-btn" data-act="goal.year" data-v="-1" aria-label="Año anterior">${svg('left')}</button><strong>${gui.year}</strong><button class="icon-btn" data-act="goal.year" data-v="1" aria-label="Año siguiente">${svg('right')}</button></div>
      ${goals.length ? `<div class="list cards">${goals.map((g) => {
        const pct = goalProgress(g);
        return `<div class="card goal-card">
          <button class="row-main" data-act="goal.edit" data-id="${g.id}"><strong>${esc(g.title)}</strong>${g.why ? `<span class="small muted">${esc(g.why)}</span>` : ''}</button>
          ${bar(pct)}<span class="small">${pct}%</span>
          ${globalThis.__erisLink?.(`g:${g.id}`, g.title) || ''}
          ${g.milestones?.length ? msView(g)
            : globalThis.__erisPct?.(`g:${g.id}`) != null ? '' : `<div class="quick-row"><button class="btn ghost sm" data-act="goal.step" data-id="${g.id}" data-v="-10">−10%</button><button class="btn soft sm" data-act="goal.step" data-id="${g.id}" data-v="10">+10%</button></div>`}
        </div>`;
      }).join('')}</div>` : empty('🎯', 'Pocas metas y con avance sencillo. Sin presión: es una brújula, no un examen.', '<button class="btn primary" data-act="goal.new">+ Objetivo</button>')}`;
  },
};

reg({
  'goal.new'() { globalThis.__goalTemplates((p) => goalEditor(null, p)); },
  'goal.edit'(el) { goalEditor(store.get('goals', el.dataset.id)); },
  'goal.year'(el) { gui.year += Number(el.dataset.v); store.emit({ ui: true }); },
  'goal.step'(el) {
    const g = store.get('goals', el.dataset.id);
    const p = clamp((Number(g.progress) || 0) + Number(el.dataset.v), 0, 100);
    store.patch('goals', g.id, { progress: p });
    if (p === 100) toast('¡Objetivo cumplido! 🎉 Celébralo de verdad.', { emoji: '🏆' });
  },
});
regChange({
  'goal.ms'(el) {
    const g = store.get('goals', el.dataset.id);
    const milestones = g.milestones.map((m) => (m.id === el.dataset.ms ? { ...m, done: el.checked } : m));
    store.patch('goals', g.id, { milestones });
    if (el.checked) toast('¡Hito conseguido!', { emoji: '🎯' });
  },
});
return { fmtShort, today, Projects, Leisure, Goals, goalProgress };
})();

