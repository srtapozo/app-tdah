// ===== V2.52 · PLANES CON AMIGOS (dentro de Mi gente) =====
// Una tarjeta con un plan al azar y con quién hacerlo. Lo que se elige es un plan normal: sale en la Agenda. Aquí van también los planes sueltos que antes estaban en Ocio (V3.6).
// Es cosa mía: las ideas y estos planes no se comparten con nadie, tampoco con «Compartir todo» (scopeOn, 34_compartido.js).
const m_friends = (() => {
const { store } = m_store;
const { esc, uid, today, addDays, diffDays, weekday, fmtShort, relDay, plural, cap } = m_utils;
const { reg, openSheet, closeSheet, toast, field, chips } = m_ui;
const { svg } = m_icons;
const { PRICE, PLACE, DUR, nameIn } = m_pair;

const KIND = [['charla', 'Charlar'], ['comida', 'Comida'], ['moverse', 'Moverse'], ['cultura', 'Cultura'], ['juego', 'Juegos'], ['crear', 'Crear']];
const SIZE = [['u', 'Cara a cara'], ['g', 'En grupo']];
// [clave, idea, precio por persona, tipo, sitio, tiempo, con cuánta gente ('' = da igual)]. La clave no se cambia nunca.
const IDEAS = [
  ['cafe', 'Tomar algo y ponerse al día', 1, 'charla', 'fuera', 'rato', 'u'], ['paseo', 'Dar un paseo y charlar sin prisa', 0, 'charla', 'fuera', 'rato', 'u'], ['video', 'Una videollamada con algo rico delante', 0, 'charla', 'casa', 'rato', 'u'],
  ['desayuno', 'Quedar a desayunar', 1, 'charla', 'fuera', 'rato', 'u'], ['recados', 'Hacer los recados en compañía', 0, 'charla', 'fuera', 'rato', 'u'], ['mesa', 'Juntarse en la misma mesa y que cada cual haga lo suyo', 0, 'charla', 'casa', 'tarde', 'u'],
  ['atardecer', 'Ver atardecer desde un sitio alto', 0, 'charla', 'fuera', 'rato', ''], ['sofa', 'Tarde de sofá, manta y conversación', 0, 'charla', 'casa', 'tarde', ''], ['fotos', 'Repasar fotos antiguas y reírse un rato', 0, 'charla', 'casa', 'rato', ''],
  ['tapas', 'Una ruta de tapas: una por bar', 2, 'comida', 'fuera', 'tarde', 'g'], ['pizza', 'Hacer pizzas en casa, cada cual la suya', 1, 'comida', 'casa', 'tarde', 'g'], ['traje', 'Cena en casa: cada persona trae un plato', 1, 'comida', 'casa', 'tarde', 'g'],
  ['picnic', 'Un pícnic en el parque', 1, 'comida', 'fuera', 'tarde', ''], ['mercado', 'Ir a un mercado y picar algo allí', 1, 'comida', 'fuera', 'rato', ''], ['brunch', 'Un brunch largo y sin prisa', 2, 'comida', 'fuera', 'rato', ''],
  ['helado', 'Ir a por un helado', 1, 'comida', 'fuera', 'rato', 'u'], ['nuevo', 'Probar un sitio nuevo para cenar', 2, 'comida', 'fuera', 'rato', ''], ['postre', 'Hornear algo dulce y repartirlo', 1, 'comida', 'casa', 'tarde', ''], ['barbacoa', 'Una barbacoa', 2, 'comida', 'fuera', 'dia', 'g'],
  ['ruta', 'Una ruta fácil por el campo con bocadillos', 1, 'moverse', 'fuera', 'dia', ''], ['bici', 'Una vuelta en bici', 0, 'moverse', 'fuera', 'tarde', ''], ['playa', 'Un día de playa, río o pantano', 1, 'moverse', 'fuera', 'dia', 'g'],
  ['clase', 'Probar una clase nueva: baile, yoga, escalada…', 2, 'moverse', 'fuera', 'rato', ''], ['partido', 'Un partido de pádel, baloncesto o lo que apetezca', 1, 'moverse', 'fuera', 'rato', 'g'], ['pueblo', 'Una escapada a un pueblo cercano', 2, 'moverse', 'fuera', 'dia', ''],
  ['patines', 'Ir a patinar', 2, 'moverse', 'fuera', 'rato', ''], ['piscina', 'Ir a la piscina', 1, 'moverse', 'fuera', 'rato', ''], ['bailar', 'Salir a bailar', 2, 'moverse', 'fuera', 'tarde', 'g'], ['entrenar', 'Entrenar en compañía', 0, 'moverse', 'fuera', 'rato', 'u'],
  ['cine', 'Ir al cine y comentar la peli después', 2, 'cultura', 'fuera', 'rato', ''], ['museo', 'Un museo en su día gratuito', 0, 'cultura', 'fuera', 'tarde', ''], ['concierto', 'Un concierto pequeño', 2, 'cultura', 'fuera', 'rato', ''], ['teatro', 'Una obra, un monólogo o improvisación', 2, 'cultura', 'fuera', 'rato', ''],
  ['libro', 'Leer el mismo libro y quedar para comentarlo', 1, 'cultura', 'casa', 'rato', ''], ['turismo', 'Hacer turismo en vuestra propia ciudad', 0, 'cultura', 'fuera', 'tarde', ''], ['feria', 'Ir a una feria, un mercadillo o las fiestas de un barrio', 1, 'cultura', 'fuera', 'tarde', ''], ['peli', 'Noche de peli en casa', 0, 'cultura', 'casa', 'tarde', ''],
  ['tablero', 'Tarde de juegos de mesa', 0, 'juego', 'casa', 'tarde', 'g'], ['escape', 'Una sala de escape', 2, 'juego', 'fuera', 'rato', 'g'], ['bolos', 'Bolos, billar o recreativos', 2, 'juego', 'fuera', 'rato', ''], ['online', 'Jugar a algo en línea, cada cual desde su casa', 0, 'juego', 'casa', 'rato', ''],
  ['rol', 'Probar una partida corta de rol', 0, 'juego', 'casa', 'tarde', 'g'], ['karaoke', 'Un karaoke, en casa o fuera', 1, 'juego', 'fuera', 'rato', 'g'], ['concurso', 'Montar un concurso de preguntas casero', 0, 'juego', 'casa', 'tarde', 'g'],
  ['puzle', 'Un puzle grande entre varias manos', 1, 'crear', 'casa', 'tarde', ''], ['manualidades', 'Una tarde de manualidades o pintura', 1, 'crear', 'casa', 'tarde', ''], ['ceramica', 'Un taller de cerámica', 3, 'crear', 'fuera', 'tarde', ''],
  ['fotografia', 'Un paseo haciendo fotos', 0, 'crear', 'fuera', 'rato', 'u'], ['cambio', 'Intercambiar ropa, libros o plantas', 0, 'crear', 'casa', 'tarde', 'g'], ['macetas', 'Plantar algo y repartir las macetas', 1, 'crear', 'casa', 'rato', ''],
  ['voluntariado', 'Echar una mano en un refugio o limpiando una playa', 0, 'crear', 'fuera', 'tarde', ''], ['canciones', 'Hacer una lista de canciones a medias', 0, 'crear', 'casa', 'rato', 'u'],
];
const CHEER = ['Un rato con alguien que te cae bien cambia el día.', 'No hace falta un gran plan: con un paseo vale.', 'Seguro que se alegra de que le escribas, aunque haga tiempo.', 'Pequeño y pronto suele salir mejor que perfecto.', 'Si le pones día, ya está medio hecho.', 'Lo difícil es proponerlo. Lo demás sale solo.', 'Cualquier excusa es buena para verse.'];

const cfg = () => m_gente.cfg(), setCfg = (ch) => m_gente.setCfg(ch);
const on = () => !!globalThis.__modOn?.('gente');
const every = () => Number(cfg().amigosCada ?? 14);
const name = () => globalThis.__name('amigos');
// Cada día toca lo mismo durante todo el día: así la sugerencia no baila cada vez que se repinta
const seed = (s) => { let h = 7; for (const c of `${today()}${s}`) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pals = () => m_gente.people().filter((p) => !m_gente.isPartner(p));

// ---------- Ideas ----------
function ideas() {
  const rec = new Map(store.all('ideas').map((r) => [r.id, r]));
  const app = IDEAS.map(([k, title, price, kind, place, dur, size]) => { const id = `am-${k}`, r = rec.get(id); rec.delete(id); return { fav: false, hide: false, last: '', ...(r || {}), id, app: k, title, price, kind, place, dur, size }; });
  return [...rec.values()].filter((r) => r.title).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).concat(app);
}
const ideaOf = (id) => ideas().find((i) => i.id === id);
const putIdea = (i, ch) => store.put('ideas', { ...(store.get('ideas', i.id) || {}), id: i.id || uid(), ...(i.app ? { app: i.app } : {}), ...ch });

// ---------- Planes ----------
const plansOf = () => store.all('plans', (p) => p.amigos);
const byDay = (a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`);
const upcoming = () => plansOf().filter((p) => p.date >= today() && !p.done).sort(byDay);
const undated = () => plansOf().filter((p) => !p.date && !p.done);
const waiting = () => plansOf().filter((p) => p.date && p.date < today() && !p.done).sort((a, b) => byDay(b, a));
const lived = () => plansOf().filter((p) => p.done).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const lastWith = (pid) => plansOf().filter((p) => p.date && (!pid || p.con?.includes(pid))).map((p) => p.date).sort().at(-1) || '';
// Los planes sueltos (sin gente apuntada) y los que comparten conmigo. Las citas están en Pareja
const loose = () => [...store.all('plans', (p) => !p.amigos && !p.pair), ...globalThis.__shared.list('plans').filter((p) => !p.pair)].sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
// Con quién comparto yo el ocio: esos planes los ve
const sees = () => m_share.leisureWith();
const names = (p) => (p.con || []).map((id) => store.get('people', id)?.name).filter(Boolean);
const join = (l) => (l.length > 3 ? `${l.slice(0, 2).join(', ')} y ${l.length - 2} más` : l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] || '');
globalThis.__withPeople = (p) => { const l = p.amigos ? names(p) : []; return l.length ? `, con ${join(l)}` : ''; };

// ---------- El plan de hoy: una idea y alguien con quien hace más tiempo que no hay plan ----------
const ui = { pick: '', who: '', tab: 'todas', all: false, f: store.getLocal('amigosF', { price: [], kind: [], place: [], dur: [], size: [] }) };
const fits = (i) => ['price', 'kind', 'place', 'dur', 'size'].every((k) => !ui.f[k]?.length || ui.f[k].includes(String(i[k] ?? '')) || (k === 'size' && !i.size));
const fresh = (i) => !(i.last && diffDays(i.last, today()) < 60);
function whoToday(skip = '') {
  const l = pals().map((p) => ({ p, d: lastWith(p.id) })).sort((a, b) => a.d.localeCompare(b.d) || (seed(a.p.id) - seed(b.p.id))).map((x) => x.p), top = l.slice(0, Math.max(3, Math.ceil(l.length / 3))).filter((p) => p.id !== skip);
  return (top.length ? top : l)[seed('quién') % Math.max(1, (top.length || l.length))] || null;
}
function current() {
  const pool = ideas().filter((i) => !i.hide && fits(i)), chosen = ui.pick && ideaOf(ui.pick), easy = pool.filter((i) => i.size !== 'g' && fresh(i)), l = easy.length ? easy : pool;
  const picked = ui.who && ui.day === today() ? store.get('people', ui.who) : null;
  return { pool, idea: chosen && !chosen.hide ? chosen : l[seed('plan') % Math.max(1, l.length)] || null, who: picked || whoToday() };
}
function draw() {
  const { pool, idea } = current(), rest = pool.filter((i) => i.id !== idea?.id), l = rest.filter(fresh).length ? rest.filter(fresh) : rest;
  if (!l.length) { if (pool.length) toast('Con esos filtros solo queda esta.'); return; }
  ui.pick = l[Math.floor(Math.random() * l.length)].id; ui.day = today(); ui.n = (ui.n || 0) + 1;
  const p = pals().filter((x) => x.id !== ui.who); if (p.length) ui.who = p[Math.floor(Math.random() * p.length)].id;
}
// ¿Toca sugerir uno en Hoy? Solo si no hay ninguno por delante y ha pasado el tiempo elegido
function nudge() {
  if (!on() || !every() || !pals().length || upcoming().length || (cfg().amigosLuego && cfg().amigosLuego > today())) return false;
  const last = lastWith(''); return !last || diffDays(last, today()) >= every();
}
function todayRow() {
  if (!nudge()) return '';
  const { idea, who } = current(); if (!idea || !who) return '';
  return `<div class="row gt-row fr-nudge"><button type="button" class="row-main" data-act="fr.plan" data-id="${idea.id}" data-p="${who.id}"><span class="row-title">¿Y si quedas con ${esc(who.name)}?</span><span class="row-meta">${esc(idea.title)}</span></button><button type="button" class="btn soft sm" data-act="fr.plan" data-id="${idea.id}" data-p="${who.id}">Planearlo</button><button type="button" class="btn ghost sm" data-act="fr.later">Otro día</button></div>`;
}

// ---------- Piezas ----------
const meta = (i) => [Number(i.price) ? `${nameIn(PRICE, i.price)} por persona` : 'Gratis', nameIn(KIND, i.kind), nameIn(PLACE, i.place), nameIn(DUR, i.dur)].filter(Boolean);
const heart = (i) => `<button type="button" class="icon-btn pair-heart ${i.fav ? 'on' : ''}" data-act="fr.fav" data-id="${i.id}" aria-pressed="${!!i.fav}" aria-label="${i.fav ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${svg('heart')}</button>`;
const allNames = (p) => { const l = names(p); return l.length ? `Con ${l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]}` : ''; };
const planRow = (p, extra = '') => `<div class="row"><button type="button" class="row-main" data-act="plan.edit" data-id="${p.id}"><span class="row-title">${esc(p.title)}</span><span class="row-meta">${esc([p.date ? (p.done || p.date < today() ? cap(fmtShort(p.date)) : `${cap(relDay(p.date))}${p.time ? `, a las ${p.time}` : ''}`) : 'Sin día todavía', p.done ? allNames(p) : cap(globalThis.__withPeople(p).slice(2))].filter(Boolean).join(' · '))}</span></button>${extra}</div>`;
const askRows = (l) => (l.length ? `<section class="block"><h3 class="section-title">¿Qué tal fue?</h3><div class="list">${l.slice(0, 3).map((p) => planRow(p, `<button type="button" class="btn soft sm" data-act="fr.done" data-id="${p.id}">Lo hicimos</button>`)).join('')}</div><p class="muted small">Si se movió de día, tócalo y cámbialo.</p></section>` : '');
function drawBox() {
  const { idea, who } = current(), hi = idea && who;
  return `${idea ? `<div class="pair-pick" data-n="${ui.n || 0}"><p class="pp-t">${esc(idea.title)}</p>${who ? `<p class="fr-who">con <button type="button" class="link" data-act="fr.who" aria-label="Cambiar a ${esc(who.name)} por otra persona">${esc(who.name)}</button></p>` : ''}<p class="muted small">${meta(idea).join(' · ')}</p></div>
      <div class="pair-act"><button type="button" class="btn primary" data-act="fr.plan" data-id="${idea.id}" ${hi ? `data-p="${who.id}"` : ''}>Planearlo</button><button type="button" class="btn soft" data-act="fr.draw">${svg('shuffle')} Otro</button>${heart(idea)}</div>`
    : '<p class="muted">Con esos filtros no queda ninguna idea. Prueba a quitar alguno.</p>'}`;
}
// El botón de Mi gente: dentro está todo (sacar un plan, las ideas y lo que ya habéis hecho)
function card() {
  const next = [...upcoming(), ...loose().filter((p) => p.date >= today() && !p.done)].sort(byDay)[0], ask = waiting().length, sub = ask ? `${plural(ask, 'plan', 'planes')} por confirmar: ¿qué tal fue?` : next ? `${cap(relDay(next.date))}: ${next.title}` : 'Saca un plan, mira las ideas o lo que ya habéis hecho';
  return `<a class="fr-door" href="#/gente/amigos"><span class="fr-door-i">${svg('shuffle')}</span><span class="row-main"><span class="row-title">${name()}</span><span class="row-meta">${esc(sub)}</span></span>${svg('right')}</a>`;
}
function filters() {
  const G = [['price', 'Precio por persona (€ hasta 10, €€ hasta 30)', PRICE], ['kind', 'Tipo', KIND], ['size', 'Con cuánta gente', SIZE], ['place', 'Dónde', PLACE], ['dur', 'Cuánto tiempo', DUR]];
  const now = G.flatMap(([k, , l]) => (ui.f[k] || []).map((v) => nameIn(l, v)));
  return `<details class="pair-f" ${ui.open ? 'open' : ''} ontoggle="globalThis.__friendF(this.open)"><summary>${svg('filter')} <span>${now.length ? now.join(' · ') : 'Precio, tipo, gente, sitio y tiempo'}</span></summary>${G.map(([k, t, l]) => `<p class="label">${t}</p><div class="chips">${l.map(([v, x]) => `<button type="button" class="chip-btn ${ui.f[k]?.includes(v) ? 'on' : ''}" aria-pressed="${!!ui.f[k]?.includes(v)}" data-act="fr.f" data-k="${k}" data-v="${v}">${x}</button>`).join('')}</div>`).join('')}${now.length ? '<button type="button" class="btn ghost sm" data-act="fr.fx">Quitar filtros</button>' : ''}</details>`;
}
globalThis.__friendF = (v) => { ui.open = v; };
const ideaRow = (i) => `<div class="row"><button type="button" class="row-main" data-act="fr.idea" data-id="${i.id}"><span class="row-title">${esc(i.title)}</span><span class="row-meta">${[...meta(i), i.last ? `Hecho el ${fmtShort(i.last)}` : ''].filter(Boolean).join(' · ')}</span></button>${heart(i)}</div>`;
// Pantalla propia: todas las ideas, los planes y lo vivido
function view() {
  const all = ideas(), list = all.filter((i) => !i.hide && fits(i) && (ui.tab === 'mias' ? !i.app : ui.tab === 'favoritas' ? i.fav : true)), shown = ui.all ? list : list.slice(0, 12), hid = all.filter((i) => i.hide), done = lived(), others = loose(), todo = others.filter((p) => !p.done), past = others.filter((p) => p.done).reverse(), addBtns = globalThis.__shared.addBtns('plans'), next = [...upcoming(), ...undated()], sec = ui.sec || 'sacar', n = done.filter((p) => p.date?.slice(0, 7) === today().slice(0, 7)).length;
  return `<header class="page-head"><div><p class="eyebrow"><a href="#/gente">Mi gente</a></p><h1>${globalThis.__greek() ? `${m_griega.titleIcon('amigos')} ` : ''}${name()}</h1>${globalThis.__greek() ? `<p class="h-plain">${m_names.plain('amigos')}</p>` : ''}</div><button type="button" class="btn soft sm" data-act="fr.free">+ Plan</button></header>
    <div class="seg" role="group" aria-label="Qué ver">${[['sacar', 'Sacar un plan'], ['ideas', 'Ideas'], ['hechos', 'Ya hechos']].map(([k, l]) => `<button type="button" class="${sec === k ? 'on' : ''}" aria-pressed="${sec === k}" data-act="fr.sec" data-v="${k}">${l}</button>`).join('')}</div>
    ${askRows(waiting())}
    ${sec === 'sacar' ? `<section class="card pair-draw"><h2>Uno al azar</h2><p class="muted">${CHEER[seed('ánimo') % CHEER.length]}</p>${drawBox()}${filters()}</section>
    ${next.length ? `<section class="block"><h3 class="section-title">Próximos planes</h3><div class="list">${next.map((p) => planRow(p)).join('')}</div></section>` : ''}
    ${todo.length || addBtns ? `<section class="block"><h3 class="section-title">${next.length ? 'Otros planes' : 'Planes'}</h3>${todo.length ? `<div class="list">${todo.map(globalThis.__planRow).join('')}</div>` : ''}${addBtns ? `<div class="quick-row">${addBtns}</div>` : ''}</section>` : ''}` : ''}
    ${sec === 'ideas' ? `<section class="block"><div class="section-head"><h3 class="section-title">Ideas</h3><button type="button" class="btn soft sm" data-act="fr.new">+ Idea</button></div>
      <div class="seg small">${[['todas', 'Todas'], ['mias', 'Mías'], ['favoritas', 'Favoritas']].map(([k, l]) => `<button type="button" class="${ui.tab === k ? 'on' : ''}" aria-pressed="${ui.tab === k}" data-act="fr.tab" data-v="${k}">${l}</button>`).join('')}</div>
      ${shown.length ? `<div class="list">${shown.map(ideaRow).join('')}</div>` : `<p class="card">${ui.tab === 'mias' ? 'Aquí van las ideas que añadas. Cualquiera vale, por pequeña que sea.' : ui.tab === 'favoritas' ? 'Toca el corazón de una idea para guardarla aquí.' : 'Ninguna idea con esos filtros.'}</p>`}
      ${list.length > shown.length ? `<button type="button" class="btn ghost wide" data-act="fr.more">Ver las ${list.length}</button>` : ''}${filters()}</section>
    ${hid.length ? `<details class="card"><summary>Ideas ocultas (${hid.length})</summary><div class="list">${hid.map((i) => `<div class="row"><span class="row-main"><span class="row-title">${esc(i.title)}</span></span><button type="button" class="btn ghost sm" data-act="fr.show" data-id="${i.id}">Recuperar</button></div>`).join('')}</div></details>` : ''}` : ''}
    ${sec === 'hechos' ? (done.length || past.length ? `<section class="block"><p class="muted small">${n ? `Este mes llevas ${plural(n, 'plan vivido', 'planes vividos')}. ` : ''}${plural(done.length + past.length, 'plan', 'planes')} en total.</p><div class="list">${done.map((p) => planRow(p)).join('')}${past.map(globalThis.__planRow).join('')}</div></section>` : '<p class="card">Aquí se guardará lo que vayáis haciendo, con quién y qué día.</p>') + '<button type="button" class="btn soft wide" data-act="fr.past">+ Apuntar algo que ya hicimos</button>' : ''}
    <p class="muted small">Estos planes salen en la Agenda. ${others.length && sees().length ? `Solo los ves tú, menos los que pusiste para ver también con ${esc(join(sees()))}.` : 'Solo los ves tú.'}</p>`;
}
// Lo que tiene que ver con un grupo: planes en los que todos son de ahí
function groupBlock(ids) {
  const l = plansOf().filter((p) => p.con?.length && p.con.every((x) => ids.includes(x))), next = l.filter((x) => !x.done && (!x.date || x.date >= today())).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), done = l.filter((x) => x.done).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return `${next.length ? `<section class="block"><h3 class="section-title">Próximos planes</h3><div class="list">${next.map((x) => planRow(x)).join('')}</div></section>` : ''}${done.length ? `<section class="block"><h3 class="section-title">Ya hechos</h3><div class="list">${done.slice(0, 10).map((x) => planRow(x)).join('')}</div></section>` : ''}`;
}
// En la ficha de cada persona: lo que tenéis pensado y lo último que hicisteis
function personBlock(p) {
  const l = plansOf().filter((x) => x.con?.includes(p.id)), next = l.filter((x) => !x.done && (!x.date || x.date >= today())).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), done = l.filter((x) => x.done).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
  return `<section class="block"><h3 class="section-title">Planes con ${esc(p.name)}</h3>${next.length || done.length ? `<div class="list">${next.map((x) => planRow(x)).join('')}${done.map((x) => planRow(x, '<span class="small muted">✓ Hecho</span>')).join('')}</div>` : '<p class="muted small">Un café, un paseo… Lo que os apetezca.</p>'}
    <button type="button" class="btn soft wide" data-act="fr.for" data-p="${p.id}">${svg('shuffle')} Sugerir un plan</button></section>`;
}

// ---------- Hojas ----------
const whoField = (con) => m_circles.picker(pals(), con);
const readWho = (o) => m_circles.read(o);
function planSheet(i = {}, con = [], p = null, group = '') {
  if (p?.done) { doneSheet({ p }); return; }
  const t = today(), next = (wd) => addDays(t, (wd - weekday(t) + 7) % 7 || 7), days = [[t, 'Hoy'], [next(5), 'Viernes'], [next(6), 'Sábado'], [next(0), 'Domingo']], v = p || { title: i.title || '', date: next(6), time: '', notes: i.notes || '', con };
  openSheet({
    title: p ? 'Editar plan' : 'Vamos a ello', submit: p ? 'Guardar cambios' : 'Apuntarlo',
    body: `${field('Plan', `<input name="title" maxlength="120" required value="${esc(v.title)}" placeholder="Ej.: merendar en el parque" ${v.title ? '' : 'autofocus'}>`)}
      ${whoField(v.con || [])}
      ${p ? '' : `<div class="chips">${days.map(([d, l]) => `<button type="button" class="chip-btn" data-act="fr.day" data-v="${d}">${l}</button>`).join('')}</div>`}
      <div class="grid2">${field('Día (opcional)', `<input type="date" name="date" value="${esc(v.date || '')}">`)}${field('Hora', `<input type="time" name="time" value="${esc(v.time || '')}">`)}</div>
      <small class="hint">Sin día, se queda aquí para más adelante.</small>
      ${field('Notas', `<input name="notes" value="${esc(v.notes || '')}">`)}${!p && sees().length ? `<label class="toggle"><input type="checkbox" name="both"><span class="switch"></span><span class="toggle-text">Que lo vea también ${esc(join(sees()))}<small>Sale en su app. Con quién es, no.</small></span></label>` : ''}${p ? `<button type="button" class="btn soft wide" data-act="fr.did">${svg('check')} Ya lo hicimos</button>` : ''}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="fr.gone">Quitar</button>' : '',
    onOpen(form) { m_circles.bind(form, group); const d = form.elements.date, draw2 = () => form.querySelectorAll('[data-act="fr.day"]').forEach((b) => b.classList.toggle('on', b.dataset.v === d.value)); d.addEventListener('change', draw2); draw2(); },
    onAction(act, el) {
      if (act === 'fr.day') { const d = document.querySelector('#sheet-root input[name=date]'); d.value = el.dataset.v; d.dispatchEvent(new Event('change')); return true; }
      if (act === 'fr.did') { closeSheet(); setTimeout(() => doneSheet({ p }), 60); return true; }
      return act === 'fr.gone' ? drop(p) : false;
    },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      const who = readWho(o), r = { title, date: o.date || null, time: o.date ? o.time || null : null, notes: o.notes || '', con: who };
      if (p) { store.patch('plans', p.id, r); return true; }
      if (o.both) { const { con, ...x } = r; store.put('plans', { ...x, done: false }); } else store.put('plans', { ...r, done: false, amigos: true, idea: i.id || '' });
      ui.pick = ''; ui.who = '';
      const l = names(r);
      toast(!o.date ? 'Guardado, sin día.' : l.length ? `¡Apuntado! Ahora escríbele a ${join(l)}.` : '¡Apuntado! Está también en la Agenda.', { emoji: '🎉' });
      return true;
    },
  });
}
function drop(p) { const snap = store.snapshot('plans', p.id); store.del('plans', p.id); closeSheet(); toast('Plan quitado.', { undo: () => store.restore('plans', snap) }); return true; }
// Ya lo hicimos: qué día y con quién
function doneSheet({ i = null, p = null }) {
  const t = today(), v = p || { title: i?.title || '', con: [], notes: '' }, old = p?.done;
  openSheet({
    title: old ? 'Editar plan' : 'Ya lo hicimos',
    body: `${field('¿Qué hicisteis?', `<input name="title" maxlength="120" required value="${esc(v.title)}" ${v.title ? '' : 'autofocus'}>`)}
      ${whoField(v.con || [])}
      ${field('¿Qué día fue?', `<input type="date" name="date" max="${t}" required value="${esc(v.date && v.date <= t ? v.date : t)}">`)}
      ${field('Notas', `<input name="notes" value="${esc(v.notes || '')}">`)}`,
    footer: p ? `${old ? '<button type="button" class="btn ghost" data-act="fr.undone">Aún no lo hemos hecho</button>' : ''}<button type="button" class="btn ghost danger-text" data-act="fr.gone">Quitar</button>` : '',
    onOpen(form) { m_circles.bind(form); },
    onAction(act) {
      if (act === 'fr.undone') { store.patch('plans', p.id, { done: false }); closeSheet(); toast('Vuelve a estar pendiente.'); return true; }
      return act === 'fr.gone' ? drop(p) : false;
    },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      if (!o.date || o.date > t) { toast(o.date ? 'Ese día aún no ha llegado.' : 'Pon qué día fue.'); return false; }
      const r = { title, date: o.date, notes: o.notes || '', con: readWho(o), done: true };
      if (p) store.patch('plans', p.id, r); else store.put('plans', { ...r, time: null, amigos: true, idea: i?.id || '' });
      if (old) toast('Cambios guardados.'); else lived1({ idea: i?.id || p?.idea, date: o.date });
      return true;
    },
  });
}
globalThis.__friendPlan = (id) => { const p = store.get('plans', id); if (!p) return false; planSheet({}, [], p); return true; };
const lived1 = (p) => { const i = p.idea && ideaOf(p.idea); if (i) putIdea(i, { last: p.date || today() }); toast('Qué buen rato. Eso también es cuidarte.', { emoji: '💛' }); };
function ideaEditor(i = null) {
  openSheet({
    title: i ? 'Editar idea' : 'Idea nueva',
    body: `${field('¿Qué te apetece hacer con tu gente?', `<input name="title" maxlength="120" required value="${esc(i?.title || '')}" placeholder="Ej.: volver a aquel karaoke" ${i ? '' : 'autofocus'}>`)}
      ${field('Precio por persona', chips('price', PRICE.map(([v, l]) => ({ v, l })), i?.price ?? 0), '€ hasta 10, €€ hasta 30, €€€ más de 30.')}
      ${field('Tipo', chips('kind', KIND.map(([v, l]) => ({ v, l })), i?.kind || 'charla'))}
      ${field('Con cuánta gente', chips('size', [...SIZE, ['', 'Da igual']].map(([v, l]) => ({ v, l })), i?.size ?? ''))}
      ${field('Dónde', chips('place', PLACE.map(([v, l]) => ({ v, l })), i?.place || 'fuera'))}
      ${field('Cuánto tiempo', chips('dur', DUR.map(([v, l]) => ({ v, l })), i?.dur || 'rato'))}
      ${field('Notas', `<textarea name="notes" rows="2" placeholder="Un enlace, una dirección…">${esc(i?.notes || '')}</textarea>`)}`,
    footer: i ? '<button type="button" class="btn ghost danger-text" data-act="fr.del">Borrar</button>' : '',
    onAction(act) { if (act !== 'fr.del') return false; const snap = store.snapshot('ideas', i.id); store.del('ideas', i.id); if (ui.pick === i.id) ui.pick = ''; closeSheet(); toast('Idea borrada.', { undo: () => store.restore('ideas', snap) }); return true; },
    onSubmit(o) {
      const title = String(o.title || '').trim(); if (!title) return false;
      putIdea(i || {}, { ...(i ? {} : { fav: false, hide: false, last: '' }), title, price: Number(o.price) || 0, kind: o.kind, size: o.size || '', place: o.place, dur: o.dur, notes: String(o.notes || '').trim() });
      if (!i) { ui.tab = 'mias'; toast('Apuntada. Ya entra en el sorteo.', { emoji: '🎉' }); if (!/^#\/gente\/amigos/.test(location.hash)) location.hash = '#/gente/amigos'; }
      return true;
    },
  });
}
const again = () => store.emit({ ui: true });
reg({
  'fr.draw'() { draw(); again(); },
  'fr.who'() { const { idea, who } = current(), l = pals().filter((p) => p.id !== who?.id); if (!l.length) { toast('Añade a más gente y podrás elegir.'); return; } ui.pick = idea?.id || ''; ui.who = l[Math.floor(Math.random() * l.length)].id; ui.day = today(); again(); },
  'fr.plan'(el) { const i = ideaOf(el.dataset.id); if (i) planSheet(i, el.dataset.p ? [el.dataset.p] : []); },
  'fr.free'() { planSheet(); },
  'fr.for'(el) { const l = ideas().filter((i) => !i.hide && i.size !== 'g'), f = l.filter(fresh), x = f.length ? f : l; planSheet(x[Math.floor(Math.random() * x.length)] || {}, [el.dataset.p]); },
  'fr.later'() { setCfg({ amigosLuego: addDays(today(), 7) }); toast('Sin prisa. Las ideas siguen en Mi gente.'); },
  // Con día y gente ya puestos, basta un toque; si falta con quién, se pregunta
  'fr.done'(el) { const p = store.get('plans', el.dataset.id); if (!p) return; if (!names(p).length) { doneSheet({ p }); return; } store.patch('plans', p.id, { done: true }); lived1(p); },
  'fr.past'() { doneSheet({}); },
  'fr.sec'(el) { ui.sec = el.dataset.v; again(); },
  'fr.fav'(el) { const i = ideaOf(el.dataset.id); if (i) putIdea(i, { fav: !i.fav }); },
  'fr.show'(el) { const i = ideaOf(el.dataset.id); if (i) putIdea(i, { hide: false }); },
  'fr.new'() { ui.sec = 'ideas'; ideaEditor(); },
  'fr.tab'(el) { ui.tab = el.dataset.v; ui.all = false; again(); },
  'fr.more'() { ui.all = true; again(); },
  'fr.f'(el) { const { k, v } = el.dataset, l = ui.f[k] || []; ui.f = { ...ui.f, [k]: l.includes(v) ? l.filter((x) => x !== v) : [...l, v] }; ui.pick = ''; ui.open = true; store.setLocal('amigosF', ui.f); },
  'fr.fx'() { ui.f = { price: [], kind: [], place: [], dur: [], size: [] }; ui.pick = ''; store.setLocal('amigosF', ui.f); },
  'fr.idea'(el) {
    const i = ideaOf(el.dataset.id); if (!i) return;
    const o = (act, ico, l) => `<button type="button" class="row menu-opt" data-act="${act}">${svg(ico)}<span class="row-main"><span class="row-title">${l}</span></span></button>`;
    const run = { plan: () => planSheet(i), did: () => doneSheet({ i }), fav: () => putIdea(i, { fav: !i.fav }), edit: () => ideaEditor(i), hide: () => { putIdea(i, { hide: true }); if (ui.pick === i.id) ui.pick = ''; toast('No volverá a salir.', { undo: () => putIdea(i, { hide: false }) }); } };
    openSheet({ title: i.title, size: 'compact', body: `<p class="muted small">${meta(i).join(' · ')}</p>${i.notes ? `<p>${esc(i.notes)}</p>` : ''}<div class="list">${o('plan', 'agenda', 'Planearlo')}${o('did', 'check', 'Ya lo hicimos')}${o('fav', 'heart', i.fav ? 'Quitar de favoritas' : 'Guardar en favoritas')}${i.app ? o('hide', 'x', 'No me va: ocultarla') : o('edit', 'edit', 'Editar')}</div>`,
      onAction(act) { if (!run[act]) return false; closeSheet(); setTimeout(run[act], 60); return true; } });
  },
  'fr.cada'(el) { setCfg({ amigosCada: Number(el.dataset.v), amigosLuego: '' }); globalThis.__reopenSet('gente'); },
});
const settingsHTML = () => globalThis.__setSec(name(), `<p class="label">Si no hay ninguno a la vista, sugerirme uno en ${esc(globalThis.__name('hoy'))}</p><div class="chips">${[[7, 'A la semana'], [14, 'A las 2 semanas'], [30, 'Al mes'], [0, 'Nunca']].map(([v, l]) => `<button type="button" class="chip-btn ${every() === v ? 'on' : ''}" aria-pressed="${every() === v}" data-act="fr.cada" data-v="${v}">${l}</button>`).join('')}</div>`);
const planFor = (id) => planSheet({}, [], null, id);
return { card, view, todayRow, personBlock, groupBlock, planFor, settingsHTML };
})();
