// ===== V2.53 · ¿DÓNDE PUSE…? (módulo propio, apagado hasta que se activa) =====
// Una sola hoja para buscar y para guardar. Cada cosa (`cosas`) está en un hueco de un mueble (`muebles`) o en un sitio escrito a mano.
// Es de quien la apunta. Si se comparte, la otra persona ve la cosa y su sitio en palabras, nunca lo demás que haya en el mueble.
const m_donde = (() => {
const { store } = m_store;
const { esc, uid, today, addDays, norm, fmtShort, relDay, plural, cap, toMin, nowMin, at } = m_utils;
const { reg, openSheet, closeSheet, confirmSheet, toast, field, chips, empty, bar } = m_ui;
const { icon, svg } = m_icons;

const cfg = () => store.settings.donde || {}, setCfg = (ch) => store.setSettings({ donde: { ...cfg(), ...ch } });
const on = () => !!globalThis.__modOn?.('donde');
const name = () => globalThis.__name('donde');
const clean = (s, n = 120) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- Muebles ----------
const cell = (n) => ({ id: uid(), n });
const R = (t, ...n) => ({ t, n });
// [clave, nombre, huecos de serie, si ya es un sitio por sí mismo (no lleva habitación)]
const KINDS = [
  ['comoda', 'Cómoda', [R('cajon', 'Cajón de arriba'), R('cajon', 'Cajón de en medio'), R('cajon', 'Cajón de abajo')]],
  ['armario', 'Armario', [R('balda', 'Parte de arriba'), R('puerta', 'Puerta izquierda', 'Puerta derecha'), R('cajon', 'Cajón')]],
  ['estanteria', 'Estantería', [R('balda', 'Balda de arriba'), R('balda', 'Segunda balda'), R('balda', 'Tercera balda'), R('balda', 'Balda de abajo')]],
  ['mesilla', 'Mesilla', [R('cajon', 'Cajón de arriba'), R('cajon', 'Cajón de abajo')]],
  ['escritorio', 'Escritorio', [R('balda', 'Encima'), R('cajon', 'Cajón izquierdo', 'Cajón derecho')]],
  ['cocina', 'Mueble de cocina', [R('puerta', 'Arriba izquierda', 'Arriba derecha'), R('cajon', 'Cajón'), R('puerta', 'Abajo izquierda', 'Abajo derecha')]],
  ['caja', 'Caja', [R('caja', 'Dentro')]],
  ['otro', 'Otro mueble', [R('balda', 'Dentro')]],
  ['coche', 'Coche', [R('cajon', 'Guantera'), R('balda', 'Asientos'), R('puerta', 'Maletero')], true],
  ['mochila', 'Mochila o bolso', [R('caja', 'Bolsillo grande'), R('caja', 'Bolsillo pequeño')], true],
  ['trastero', 'Trastero', [R('balda', 'Estantería'), R('caja', 'Cajas'), R('balda', 'Suelo')], true],
  ['sitio', 'Otro sitio', [R('caja', 'Dentro')], true],
];
const kindOf = (k) => KINDS.find((x) => x[0] === k) || KINDS[7];
const solo = (k) => !!kindOf(k)[3], free = (k) => k === 'otro' || k === 'sitio';
const template = (k) => kindOf(k)[2].map((r) => ({ t: r.t, cells: r.n.map(cell) }));
const ROOMS = { Dormitorio: 'del dormitorio', 'Salón': 'del salón', Cocina: 'de la cocina', 'Baño': 'del baño', Entrada: 'de la entrada', Despacho: 'del despacho', 'Habitación de invitados': 'de invitados', Pasillo: 'del pasillo', Terraza: 'de la terraza' };
const muebles = () => store.all('muebles').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const muebleOf = (id) => (id ? store.get('muebles', id) : null);
const cellsOf = (m) => (m.rows || []).flatMap((r) => r.cells || []);
const short = (m) => m.name || m.label || kindOf(m.kind)[1];
// «Cómoda del dormitorio»: el nombre se pone solo; si se escribe otro, se le añade la habitación solo si no la dice ya
const full = (m) => { const b = short(m); return !m.room || norm(b).includes(norm(m.room)) ? b : ROOMS[m.room] ? `${b} ${ROOMS[m.room]}` : `${b} · ${m.room}`; };
const rooms = () => [...new Set([...Object.keys(ROOMS), ...(cfg().rooms || []), ...muebles().map((m) => m.room).filter(Boolean)])];
const pathM = (m, hId) => [m.room, short(m), cellsOf(m).length > 1 && cellsOf(m).find((c) => c.id === hId)?.n].filter(Boolean).join(' › ');

// ---------- Cosas ----------
const mine = () => store.all('cosas');
const theirs = () => globalThis.__shared?.list('cosas') || [];
const all = () => [...mine(), ...theirs()];
// El sitio en palabras: el del mueble, si existe; si no, lo último que se sabía
const homeOf = (r) => { const m = !r.sp && muebleOf(r.mId); return m ? pathM(m, r.hId) : r.place || ''; };
// Lo prestado (`loan`): quién lo tiene, desde cuándo y qué día preguntar si ha vuelto. Su sitio de siempre se conserva
const holder = (r) => (r.loan ? store.get('people', r.loan.pid)?.name || r.loan.name || 'otra persona' : '');
const placeOf = (r) => (r.loan ? `Lo tiene ${holder(r)}` : homeOf(r));
globalThis.__placeOf = placeOf;
// Si el sitio escrito coincide con un hueco mío, se enlaza con él
function linkOf(place) { for (const m of muebles()) for (const c of cellsOf(m)) if (norm(pathM(m, c.id)) === norm(place)) return { mId: m.id, hId: c.id }; return { mId: '', hId: '' }; }
globalThis.__linkPlace = linkOf;
const inside = (mId, hId) => mine().filter((r) => r.mId === mId && (!hId || r.hId === hId));
const other = (r) => !!r.bid && r.bid !== store.settings.pid; // la apuntó otra persona
const whoWith = (r) => (r.sp ? r.con : r.shareId && m_share.spaceById(r.shareId) ? m_share.whoOf(r.shareId) : '');
// Al cambiar un mueble, lo que hay dentro va con él (y quien lo ve compartido, también)
const resync = (mId) => inside(mId).forEach((r) => { const p = homeOf(r); if (p !== r.place) store.patch('cosas', r.id, { place: p }); });

// Cuándo preguntar lo que se dejó a medias: una hora antes de acabar el día o, si ya es tarde, al empezar el siguiente
function askTime() {
  const s = store.settings, a = toMin(s.dayStart || '08:00'); let z = toMin(s.dayEnd || '23:00'); if (z <= a) z += 1440;
  const d0 = at(today(), '00:00'), last = d0 + (z - 60) * 60000;
  if (nowMin() < a) return d0 + a * 60000;
  return Date.now() < last ? last : at(addDays(today(), 1), s.dayStart || '08:00');
}
const pending = () => mine().filter((r) => r.todo).sort((x, y) => (x.askAt || 0) - (y.askAt || 0));
const dueAsk = () => (on() ? pending().filter((r) => (r.askAt || 0) <= Date.now()) : []);
const lent = () => mine().filter((r) => r.loan).sort((a, b) => (a.loan.back || '9').localeCompare(b.loan.back || '9'));
const dueLoan = () => (on() ? lent().filter((r) => r.loan.back && r.loan.back <= today()) : []);
const dueRemind = () => (on() ? mine().filter((r) => r.remind && r.remind <= today() && r.remindOk !== r.remind) : []);

// ---------- Buscar: sin tildes, con plurales, erratas y palabras parecidas ----------
const STOP = new Set('donde puse esta estan estaba el la los las mi mis tu tus un una unos unas de del al en que hay lo le y o a por para con he guarde guardado guardada puesto deje tengo tiene tienen quien busco no encuentro cosa cosas'.split(' '));
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, '') : w.replace(/s$/, ''));
const SYN = ['pasaporte dni carne documentacion documento papeles', 'llave llavero', 'gafas lentes anteojos', 'cargador cable enchufe adaptador', 'pilas baterias', 'medicinas medicamentos pastillas botiquin', 'auriculares cascos', 'cartera monedero billetera tarjetero',
  'bolso mochila bolsa rinonera', 'maleta equipaje', 'celo cinta adhesivo precinto', 'boli boligrafo lapiz rotulador', 'abrigo chaqueta cazadora anorak', 'manta edredon nordico', 'regalo sorpresa detalle', 'factura ticket garantia recibo', 'contrato escrituras papeles', 'movil telefono',
  'ordenador portatil pc', 'navidad adornos belen luces', 'banador bikini playa', 'paraguas chubasquero', 'herramientas destornillador martillo taladro alicates', 'costura hilo agujas costurero', 'mando control', 'usb pendrive pincho disco', 'joyas pendientes anillo collar pulsera', 'cartilla libreta', 'velas mechero cerillas', 'bombilla lampara foco', 'zapatos zapatillas deportivas botas', 'cuadernos apuntes'].map((l) => l.split(' ').map(stem));
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const row = [i]; for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = row; }
  return prev[b.length];
}
// 3: es esa palabra; 2: casi (una errata); 1: se parece en lo que significa
function hit(t, w) {
  if (w.startsWith(t) || (t.length > 2 && (stem(w).startsWith(stem(t)) || (stem(w).length > 3 && stem(t).startsWith(stem(w)))))) return 3;
  if (t.length > 3 && lev(t, w) <= (t.length > 6 ? 2 : 1)) return 2;
  const a = stem(t), b = stem(w); return t.length > 2 && SYN.some((g) => g.includes(a) && g.includes(b)) ? 1 : 0;
}
// «¿Dónde puse el pasaporte?» se apunta como «Pasaporte»
const bare = (q) => { const t = clean(q), u = t.replace(/^[¿¡\s]+|[?!\s]+$/g, '').replace(/^(d[oó]nde\s+(he\s+)?\S+|no\s+encuentro|busco)\s+/i, ''); return u && u !== t.replace(/^[¿¡\s]+|[?!\s]+$/g, '') ? cap(u.replace(/^(el|la|los|las|mi|mis|un|una)\s+/i, '')) : t; };
const key = (q) => { const l = words(q), k = l.filter((w) => !STOP.has(w)); return k.length ? k : l; };
function find(q) {
  const ts = key(q); if (!ts.length) return { direct: [], similar: [] };
  const direct = [], similar = [];
  for (const r of all()) {
    const F = [[words(r.title), 5], [words((r.aka || []).join(' ')), 4], [words(r.first), 2], [words(homeOf(r)), 2], [r.loan ? words(`prestado prestada dejado ${holder(r)}`) : [], 3], [words(r.notes), 1]];
    let min = 3, any = 0, score = 0;
    for (const t of ts) {
      let best = 0, w8 = 0;
      for (const [l, k] of F) for (const w of l) { const h = hit(t, w); if (h > best || (h === best && h && k > w8)) { best = h; w8 = k; } }
      min = Math.min(min, best); if (best && w8 >= 2) any++; score += best * w8;
    }
    if (min === 3) direct.push([score, r]); else if (any) similar.push([score + min * 5, r]);
  }
  const sort = (l) => l.sort((a, b) => b[0] - a[0] || (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).map((x) => x[1]);
  return { direct: sort(direct), similar: sort(similar).slice(0, 4) };
}

// ---------- Dibujo de un mueble ----------
function drawing(m, { sel = '', act = 'dp.cell', count = null, done = [] } = {}) {
  return `<div class="dp-f k-${m.kind}">${(m.rows || []).map((r) => `<div class="dp-r">${r.cells.map((c) => { const n = count ? count(c.id) : 0; return `<button type="button" class="dp-c t-${r.t} ${sel === c.id ? 'on' : ''} ${done.includes(c.id) ? 'looked' : ''}" aria-pressed="${sel === c.id || done.includes(c.id)}" data-act="${act}" data-h="${c.id}"><span>${esc(c.n || 'Sin nombre')}</span>${n ? `<small>${plural(n, 'cosa', 'cosas')}</small>` : ''}</button>`; }).join('')}</div>`).join('')}</div>`;
}
const mini = (m) => `<span class="dp-f mini k-${m.kind}" aria-hidden="true">${(m.rows || []).slice(0, 6).map((r) => `<span class="dp-r">${r.cells.map((c) => `<i class="dp-c t-${r.t} ${inside(m.id, c.id).length ? 'has' : ''}"></i>`).join('')}</span>`).join('')}</span>`;

// ---------- Elegir el sitio: los últimos, un mueble o escribirlo ----------
const spotOf = (r) => ({ mId: r.mId || '', hId: r.hId || '', place: r.mId ? '' : r.place || '', open: r.mId || '', room: '' });
const hasSpot = (s) => !!(s.mId || clean(s.place));
const spotText = (s) => { const m = muebleOf(s.mId); return m ? pathM(m, s.hId) : clean(s.place, 160); };
const spotData = (s) => (muebleOf(s.mId) ? { mId: s.mId, hId: s.hId, place: spotText(s) } : { place: cap(clean(s.place, 160).replace(/[,\s]+$/, '')), ...linkOf(s.place) });
function recentSpots(skip) {
  const seen = new Set(), out = [];
  for (const r of all().filter((x) => !x.todo && !(x.sp && /^Lo tiene /.test(x.place || '')) && homeOf(x)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))) {
    const p = homeOf(r); if (seen.has(p) || p === skip) continue; seen.add(p);
    out.push(muebleOf(r.mId) && !r.sp ? { t: p, mId: r.mId, hId: r.hId } : { t: p, mId: '', hId: '' });
    if (out.length === 3) break;
  }
  return out;
}
function spotHTML(s) {
  const l = muebles(), many = l.length > 6, rs = [...new Set(l.map((m) => m.room || 'Otros sitios'))], shown = many ? l.filter((m) => (m.room || 'Otros sitios') === s.room) : l, open = muebleOf(s.open), last = recentSpots();
  const chip = (cls, act, d, t) => `<button type="button" class="chip-btn ${cls ? 'on' : ''}" aria-pressed="${!!cls}" data-act="${act}" ${d}>${t}</button>`;
  return `${hasSpot(s) ? `<p class="dp-at">${svg('pin')}<span>${esc(spotText(s))}</span></p>` : ''}
    ${last.length ? `<p class="label">Los últimos sitios</p><div class="chips">${last.map((x, i) => chip(spotText(s) === x.t, 'dp.last', `data-i="${i}"`, esc(x.t))).join('')}</div>` : ''}
    <p class="label">${l.length ? 'En un mueble' : '¿En un mueble?'}</p>
    ${many ? `<div class="chips">${rs.map((r) => chip(s.room === r, 'dp.room', `data-v="${esc(r)}"`, esc(r))).join('')}</div>` : ''}
    <div class="chips">${shown.map((m) => chip(s.open === m.id, 'dp.open1', `data-id="${m.id}"`, esc(many ? short(m) : full(m)))).join('')}${chip(false, 'dp.newm', '', '+ Mueble nuevo')}</div>
    ${open ? drawing(open, { sel: s.mId === open.id ? s.hId : '' }) : ''}
    ${field('O escríbelo', `<input name="place" maxlength="160" value="${esc(s.mId ? '' : s.place)}" placeholder="Ej.: encima de la nevera">`)}`;
}
// Devuelve true si la pulsación era del selector de sitio
function spotAct(act, el, s, again, back) {
  if (act === 'dp.last') { const x = recentSpots()[Number(el.dataset.i)]; if (x) Object.assign(s, { mId: x.mId, hId: x.hId, place: x.mId ? '' : x.t, open: x.mId }); again(); return true; }
  if (act === 'dp.room') { s.room = s.room === el.dataset.v ? '' : el.dataset.v; s.open = ''; again(); return true; }
  if (act === 'dp.open1') { s.open = s.open === el.dataset.id ? '' : el.dataset.id; const m = muebleOf(s.open), c = m && cellsOf(m); if (c?.length === 1) Object.assign(s, { mId: m.id, hId: c[0].id, place: '' }); again(); return true; }
  if (act === 'dp.cell') { Object.assign(s, { mId: s.open, hId: el.dataset.h, place: '' }); again(); return true; }
  if (act === 'dp.newm') { muebleEditor(null, { back(m) { if (m) { const c = cellsOf(m); Object.assign(s, { open: m.id, room: m.room || 'Otros sitios', ...(c.length === 1 ? { mId: m.id, hId: c[0].id, place: '' } : {}) }); } back(); } }); return true; }
  return false;
}
const moreFields = (r) => `${field('Otras formas en las que lo llamo', `<input name="aka" maxlength="200" value="${esc((r.aka || []).join(', '))}" placeholder="Ej.: carné, documentación">`, 'Separadas por comas. También las aprende sola cuando buscas.')}
  ${field('¿Dónde lo buscarías primero?', `<input name="first" maxlength="120" value="${esc(r.first || '')}" placeholder="Ej.: en la mesilla">`, 'Si es otro sitio, quizá sea mejor guardarlo ahí. Y si no, también te servirá para encontrarlo.')}
  ${field('Recuérdamelo el…', `<input type="date" name="remind" min="${today()}" value="${esc(r.remind || '')}">`, 'Para regalos comprados con tiempo o ropa de otra temporada.')}
  ${field('Notas', `<textarea name="notes" rows="2" maxlength="600">${esc(r.notes || '')}</textarea>`)}
  ${other(r) ? '' : window.__shareField?.(r.shareId || '') || ''}`;
const readMore = (o) => ({ aka: [...new Set(String(o.aka || '').split(',').map((x) => clean(x, 40)).filter(Boolean))].slice(0, 12), first: clean(o.first), remind: o.remind || '', notes: String(o.notes || '').trim().slice(0, 600), ...('shareId' in o ? { shareId: o.shareId || '' } : {}) });

// ---------- La hoja rápida: escribir busca y, si no está, guarda ----------
// Importante: solo para mí, también en lo que me comparten. De momento, solo en la clásica
const classic = () => globalThis.__skin() === 'clasica';
const impOf = (r) => (r.sp ? (cfg().imp || []).includes(`${r.sp}:${r.id}`) : !!r.imp);
const starBtn = (r) => (classic() ? `<button type="button" class="icon-btn dp-star ${impOf(r) ? 'on' : ''}" data-act="dp.imp" data-id="${r.id}" data-s="${r.sp || ''}" aria-pressed="${impOf(r)}" aria-label="${impOf(r) ? 'Quitar de importantes' : 'Marcar como importante'}: ${esc(r.title)}">${svg('star')}</button>` : '');
function setImp(r) {
  const on = !impOf(r);
  if (r.sp) { const k = `${r.sp}:${r.id}`, l = (cfg().imp || []).filter((x) => x !== k); setCfg({ imp: on ? [...l, k] : l }); } else store.patch('cosas', r.id, { imp: on });
  toast(on ? 'Marcado como importante.' : 'Ya no está en importantes.', { emoji: on ? '⭐' : '' }); return on;
}
const row = (r, extra = '') => `<div class="row"><button type="button" class="row-main" data-act="dp.see" data-id="${r.id}" data-s="${r.sp || ''}"><span class="row-title">${esc(r.title)}</span><span class="row-meta">${[whoWith(r) && `<span class="with-tag">Con ${esc(whoWith(r))}</span>`, r.todo ? 'Falta decir dónde está' : esc(placeOf(r))].filter(Boolean).join(' · ')}</span></button>${extra}</div>`;
let draft = null;
function quick(keep = null, spot = null) {
  const st = draft = keep || { q: '', force: false, miss: '', spot: spot || { mId: '', hId: '', place: '', open: '', room: '' }, more: null };
  let form;
  const hits = () => {
    const q = clean(st.q), box = form.querySelector('[data-hits]'), save = form.querySelector('[data-save]'), foot = form.querySelector('.sheet-foot');
    let saving = false;
    if (!q) {
      const last = all().filter((r) => !r.todo).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 3);
      box.innerHTML = hasSpot(st.spot) ? `<p class="dp-at">${svg('pin')}<span>${esc(spotText(st.spot))}</span></p><p class="muted small">Escribe qué guardas ahí.</p>` : last.length ? `<p class="label">Lo último que guardaste</p><div class="list">${last.map((r) => row(r)).join('')}</div>` : '<p class="muted small">Escribe qué es. Si ya está apuntado, te digo dónde. Si no, lo guardamos en un momento.</p>';
    } else {
      const { direct, similar } = find(q); saving = st.force || !direct.length;
      const w = key(q).join(' ');
      if (!direct.length && w.length > 2 && !st.miss.startsWith(w)) st.miss = w;
      box.innerHTML = `${direct.length ? `<div class="list">${direct.slice(0, 30).map((r) => row(r)).join('')}</div>` : ''}
        ${!direct.length && similar.length ? `<p class="label">¿Será esto?</p><div class="list">${similar.map((r) => row(r)).join('')}</div>` : ''}
        ${saving && !st.force ? `<button type="button" class="btn soft wide dp-help" data-act="dp.hunt">${svg('pasos')} No sé dónde está: ayúdame a buscarlo</button>` : ''}
        ${saving ? `<p class="dp-new">${direct.length ? '' : similar.length ? 'Si no es eso, ' : 'No lo tienes apuntado. '}${similar.length && !direct.length ? 'guárdalo aquí:' : '¿Dónde lo pones?'}</p>` : `<button type="button" class="btn ghost wide" data-act="dp.force">+ Guardar «${esc(q)}» como algo nuevo</button>`}`;
    }
    save.hidden = !saving; foot.hidden = !saving; form.classList.toggle('dp-saving', saving);
  };
  const spotNow = () => { form.querySelector('[data-spot]').innerHTML = spotHTML(st.spot); };
  const stash = () => { const f = new FormData(form); st.more = readMore(Object.fromEntries(f)); st.place = f.get('place'); };
  openSheet({
    title: name(), size: 'dp-sheet', submit: 'Guardar',
    body: `<input id="dp-q" name="title" maxlength="120" value="${esc(st.q)}" placeholder="¿Qué buscas o qué guardas?" aria-label="¿Qué buscas o qué guardas?" enterkeyhint="search" autocapitalize="sentences">
      <div data-hits aria-live="polite"></div>
      <div data-save hidden><div data-spot>${spotHTML(st.spot)}</div><button type="button" class="btn ghost sm" data-act="dp.lend">Se lo dejé a alguien</button><details class="dp-more" ${st.moreOpen ? 'open' : ''}><summary>Más detalles</summary>${moreFields(st.more || {})}</details></div>`,
    footer: '<button type="button" class="btn ghost" data-act="dp.later">Terminar de rellenar más tarde</button>',
    onOpen(f) {
      form = f; const q = f.querySelector('#dp-q');
      q.addEventListener('input', () => { st.q = q.value; st.force = false; hits(); });
      f.addEventListener('input', (e) => { if (e.target.name === 'place') Object.assign(st.spot, { place: e.target.value, ...(e.target.value ? { mId: '', hId: '' } : {}) }); });
      f.querySelector('.dp-more').addEventListener('toggle', (e) => { st.moreOpen = e.target.open; });
      hits(); q.focus();
    },
    onAction(act, el) {
      if (act === 'dp.force') { st.force = true; hits(); return true; }
      if (act === 'dp.hunt') { const q = bare(st.q); draft = null; closeSheet(); setTimeout(() => hunt({ title: q }), 40); return true; }
      if (act === 'dp.lend') { const title = bare(form.querySelector('#dp-q').value); stash(); const more = st.more; closeSheet(); setTimeout(() => lend({ title, ...more, ...(hasSpot(st.spot) ? spotData(st.spot) : {}) }), 40); return true; }
      if (act === 'dp.see') { const m = st.miss, r = getAny(el.dataset.id, el.dataset.s); closeSheet(); if (r) see(r, m); return true; }
      if (act === 'dp.later') {
        const title = bare(form.querySelector('#dp-q').value); if (!title) { toast('Escribe al menos qué es.'); return true; }
        const askAt = askTime(); stash(); store.put('cosas', { title, ...st.more, ...spotData(st.spot), todo: true, askAt, createdAt: Date.now() }); draft = null; closeSheet();
        toast(`Apuntado. ${askAt > at(addDays(today(), 1), '00:00') - 1 ? 'Mañana por la mañana' : new Date(askAt).getHours() < 12 ? 'Por la mañana' : 'Esta noche'} te pregunto dónde está.`, { emoji: '🌙' }); return true;
      }
      return spotAct(act, el, st.spot, () => spotNow(), () => { quick(st); });
    },
    onSubmit(o) {
      const title = bare(o.title); if (!title) { toast('Escribe qué es.'); return false; }
      if (form.querySelector('[data-save]').hidden) { const d = find(title).direct[0]; if (d) { const m = st.miss; setTimeout(() => see(d, m), 60); } return !!d; }
      if (!hasSpot(st.spot)) { toast('Falta el sitio. Si vas con prisa, pulsa «Terminar de rellenar más tarde».'); return false; }
      const d = spotData(st.spot); store.put('cosas', { title, ...readMore(o), ...d, todo: false, createdAt: Date.now() }); draft = null;
      toast(`Guardado: ${d.place}.`, { emoji: '📍' }); return true;
    },
  });
  // Antes de ir a crear un mueble, se guarda lo escrito para seguir donde estaba
  form.addEventListener('click', (e) => { if (e.target.closest('[data-act="dp.newm"]')) stash(); }, true);
}
const getAny = (id, sp) => (sp ? theirs().find((r) => r.id === id && r.sp === sp) : store.get('cosas', id));
const save = (r, ch) => { if (r.sp) m_share.edit(r.sp, 'cosas', r.id, { ...m_share.recOf(r.sp, 'cosas', r.id), ...ch }); else store.patch('cosas', r.id, ch); };

// ---------- Una cosa: dónde está, y si sigue ahí ----------
function see(r, miss = '') {
  if (r.todo && !r.sp) { complete(r); return; }
  const m = !r.sp && muebleOf(r.mId), p = placeOf(r), can = !r.sp || r.can, asks = miss && !r.sp && !words([r.title, ...(r.aka || [])].join(' ')).some((w) => key(miss).some((t) => hit(t, w) > 1));
  const facts = [whoWith(r) && `Con ${esc(whoWith(r))}`, r.loan && `Desde: ${relDay(r.loan.d).toLowerCase()}`, r.loan && homeOf(r) && `Su sitio: ${esc(homeOf(r))}`, r.loan?.back && `Te pregunto el ${fmtShort(r.loan.back)}`, r.seenOn ? `Comprobado: ${relDay(r.seenOn).toLowerCase()}` : r.createdAt && !r.sp ? `Guardado: ${relDay(new Date(r.createdAt).toLocaleDateString('sv')).toLowerCase()}` : '', r.prev && `Antes: ${esc(r.prev)}`, r.remind && r.remindOk !== r.remind && `Te lo recuerdo el ${fmtShort(r.remind)}`, r.aka?.length && `También: ${esc(r.aka.join(', '))}`].filter(Boolean);
  openSheet({
    title: r.title, size: 'compact',
    body: `<p class="dp-at big">${svg('pin')}<span>${esc(p || 'Sin sitio apuntado')}</span></p>${m && !r.loan ? drawing(m, { sel: r.hId, act: 'dp.none' }) : ''}
      ${asks ? `<div class="hint-card dp-also"><p>¿También lo llamas «${esc(miss)}»?</p><div class="quick-row"><button type="button" class="btn soft sm" data-act="dp.also">Sí</button><button type="button" class="btn ghost sm" data-act="dp.noalso">No</button></div></div>` : ''}
      ${facts.length ? `<p class="muted small dp-facts">${facts.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}${r.notes ? `<p class="gt-note">${esc(r.notes)}</p>` : ''}
      ${can && !r.loan ? `<div class="quick-row dp-extra"><button type="button" class="btn ghost sm" data-act="dp.lost">No está ahí</button>${r.sp ? '' : '<button type="button" class="btn ghost sm" data-act="dp.lend1">Se lo dejé a alguien</button>'}</div>` : ''}${classic() ? `<label class="toggle dp-imp"><input type="checkbox" name="imp" ${impOf(r) ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Es importante<small>Sale en «Importante», siempre a mano.</small></span></label>` : ''}`,
    onOpen(f) { f.querySelector('[name=imp]')?.addEventListener('change', () => { const x = getAny(r.id, r.sp); if (x) setImp(x); }); },
    footer: r.loan ? '<button type="button" class="btn ghost" data-act="dp.edit1">Editar</button><button type="button" class="btn soft" data-act="dp.lend1">Cambiar</button><button type="button" class="btn primary" data-act="dp.back">Ha vuelto</button>' : can ? `<button type="button" class="btn ghost" data-act="dp.edit1">Editar</button><button type="button" class="btn soft" data-act="dp.still">Sigue ahí</button><button type="button" class="btn primary" data-act="dp.moved">Lo he movido</button>` : '',
    onAction(act, el) {
      if (act === 'dp.none') return true;
      if (act === 'dp.also') { store.patch('cosas', r.id, { aka: [...(r.aka || []), miss].slice(0, 12) }); el.closest('.dp-also').remove(); toast(`Hecho. Si buscas «${miss}», también sale.`); return true; }
      if (act === 'dp.noalso') { el.closest('.dp-also').remove(); return true; }
      if (act === 'dp.still') { if (!r.sp) store.patch('cosas', r.id, { seenOn: today() }); closeSheet(); toast('Perfecto. Ahí sigue.', { emoji: '📍' }); return true; }
      if (act === 'dp.moved') { closeSheet(); setTimeout(() => move(r), 40); return true; }
      if (act === 'dp.lost') { closeSheet(); setTimeout(() => hunt({ title: r.title, id: r.id, sp: r.sp || '' }), 40); return true; }
      if (act === 'dp.lend1') { closeSheet(); setTimeout(() => lend(r), 40); return true; }
      if (act === 'dp.back') { closeSheet(); setTimeout(() => returned(r), 40); return true; }
      if (act === 'dp.edit1') { closeSheet(); setTimeout(() => (r.sp ? move(r) : edit(r)), 40); return true; }
      return false;
    },
  });
}
// Una hoja con el selector de sitio dentro. Sirve para mover, terminar de rellenar y editar
function spotSheet({ title, r, s, before = '', after = '', footer = '', more = null, onSave, onAct }) {
  let form;
  const again = (o) => spotSheet({ title, r: { ...r, ...(o || {}) }, s, before, after, footer, more, onSave, onAct });
  const draw = () => { form.querySelector('[data-spot]').innerHTML = spotHTML(s); };
  openSheet({
    title, body: `${typeof before === 'function' ? before(r) : before}<div data-spot>${spotHTML(s)}</div>${typeof after === 'function' ? after(r) : after}`, footer,
    onOpen(f) { form = f; f.addEventListener('input', (e) => { if (e.target.name === 'place') Object.assign(s, { place: e.target.value, ...(e.target.value ? { mId: '', hId: '' } : {}) }); }); },
    onAction(act, el) {
      const o = Object.fromEntries(new FormData(form)), typed = more ? { ...('title' in o ? { title: o.title } : {}), ...readMore(o) } : {};
      return spotAct(act, el, s, draw, () => again(typed)) || onAct?.(act, el, r) === true;
    },
    onSubmit(o) { if (!hasSpot(s) && !r.todo && !r.loan) { toast('Falta el sitio: elige uno o escríbelo.'); return false; } return onSave(o, spotData(s)); },
  });
}
function move(r) {
  const p = homeOf(r), out = r.sp && /^Lo tiene /.test(p);
  spotSheet({ title: `¿Dónde está ahora?`, r, s: { ...spotOf({}), open: '' }, before: `<p class="muted">${esc(r.title)}${out ? ` · ${esc(p)}` : r.loan ? ` · Lo tenía ${esc(holder(r))}` : p ? ` · Estaba en ${esc(p)}` : ''}</p>`,
    onSave(o, d) {
      if (r.sp) save(r, { place: d.place, todo: false }); else { const snap = store.snapshot('cosas', r.id); store.patch('cosas', r.id, { ...d, todo: false, loan: null, seenOn: today(), ...(p && p !== d.place ? { prev: p } : {}) }); toast(`Apuntado: ${d.place}.`, { emoji: '📍', undo: () => store.restore('cosas', snap) }); return true; }
      toast(`Apuntado: ${d.place}.`, { emoji: '📍' }); return true;
    } });
}
const titleField = (r) => field('¿Qué es?', `<input name="title" maxlength="120" required value="${esc(r.title || '')}">`);
const del = (act, el, r) => {
  if (act !== 'dp.del') return false;
  const snap = store.snapshot('cosas', r.id); store.del('cosas', r.id); closeSheet(); toast('Quitado.', { undo: () => store.restore('cosas', snap) }); return true;
};
const delBtn = (l) => `<button type="button" class="btn ghost danger-text" data-act="dp.del">${l}</button>`;
function edit(r) {
  spotSheet({ title: 'Editar', r, s: spotOf(r), more: true, before: titleField, after: moreFields, footer: other(r) ? '' : delBtn('Borrar'), onAct: del,
    onSave(o, d) { const title = clean(o.title); if (!title) return false; const p = homeOf(r); store.patch('cosas', r.id, { title, ...readMore(o), ...d, ...(hasSpot(spotOf(d)) ? { todo: false } : {}), ...(p && d.place && p !== d.place ? { prev: p } : {}) }); toast('Cambios guardados.'); return true; } });
}
function complete(r) {
  spotSheet({ title: `¿Dónde está «${r.title}»?`, r, s: spotOf(r), more: true, after: (x) => `<details class="dp-more"><summary>Más detalles</summary>${moreFields(x)}</details><button type="button" class="btn ghost sm" data-act="dp.lend1">Se lo dejé a alguien</button>`, footer: delBtn('Ya no hace falta'),
    onAct(act, el, x) { if (act === 'dp.lend1') { closeSheet(); setTimeout(() => lend(r), 40); return true; } return del(act, el, x); },
    onSave(o, d) { if (!d.place) { toast('Falta el sitio: elige uno o escríbelo.'); return false; } store.patch('cosas', r.id, { ...readMore(o), ...d, todo: false }); toast(`Guardado: ${d.place}.`, { emoji: '📍' }); return true; } });
}

// ---------- Se lo dejé a… ----------
const inDays = (n) => addDays(today(), n);
function lend(r) {
  const ppl = globalThis.__modOn('gente') ? m_gente.people() : [], l = r.loan || {}, back = r.loan ? l.back || '' : inDays(30), d0 = [[inDays(14), 'En 2 semanas'], [inDays(30), 'En un mes'], ['', 'No preguntar']];
  openSheet({
    title: '¿A quién se lo dejaste?', submit: 'Guardar',
    body: `${r.id ? `<p class="muted">${esc(r.title)}</p>` : field('¿Qué es?', `<input name="title" maxlength="120" required value="${esc(r.title || '')}">`)}
      ${field('¿Quién lo tiene?', `${ppl.length ? chips('pid', ppl.map((p) => ({ v: p.id, l: esc(p.name) })), l.pid || '') : ''}<input name="who" maxlength="40" value="${esc(l.pid && ppl.some((p) => p.id === l.pid) ? '' : l.name || '')}" placeholder="${ppl.length ? 'O alguien más' : 'Su nombre'}" aria-label="Nombre de quien lo tiene">`)}
      ${r.id && whoWith(r) ? `<p class="muted small">Está compartido: también se verá quién lo tiene.</p>` : ''}
      <p class="label">Preguntarme si ha vuelto</p><div class="chips">${d0.map(([v, t]) => `<button type="button" class="chip-btn" data-act="dp.bk" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="field"><input type="date" name="back" min="${today()}" value="${esc(back)}" aria-label="Qué día preguntarlo"></div>`,
    onOpen(f) {
      const d = f.elements.back, paint = () => f.querySelectorAll('[data-act="dp.bk"]').forEach((b) => { const x = b.dataset.v === d.value; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); });
      d.addEventListener('change', paint); paint();
      f.elements.who.addEventListener('input', () => { if (f.elements.who.value) f.querySelectorAll('input[name=pid]').forEach((x) => { x.checked = false; }); });
      f.querySelectorAll('input[name=pid]').forEach((x) => x.addEventListener('change', () => { f.elements.who.value = ''; }));
    },
    onAction(act, el) { if (act !== 'dp.bk') return false; const d = document.querySelector('#sheet-root input[name=back]'); d.value = el.dataset.v; d.dispatchEvent(new Event('change')); return true; },
    onSubmit(o) {
      const title = r.id ? r.title : clean(o.title), who = clean(o.who, 40), p = who ? ppl.find((x) => norm(x.name) === norm(who)) : ppl.find((x) => x.id === o.pid);
      if (!title) { toast('Escribe qué es.'); return false; }
      if (!p && !who) { toast('Elige quién lo tiene o escribe su nombre.'); return false; }
      const loan = { pid: p?.id || '', name: p?.name || who, d: l.d || today(), back: o.back || '' };
      if (r.id) { const snap = store.snapshot('cosas', r.id); store.patch('cosas', r.id, { loan, todo: false }); toast(`Apuntado: lo tiene ${loan.name}.`, { emoji: '🤝', undo: () => store.restore('cosas', snap) }); }
      else { const { id, ...rest } = r; store.put('cosas', { place: '', ...rest, title, loan, todo: false, createdAt: Date.now() }); draft = null; toast(`Apuntado: lo tiene ${loan.name}.`, { emoji: '🤝' }); }
      return true;
    },
  });
}
// De vuelta a su sitio de siempre; si nunca tuvo uno, se pregunta
function returned(r) {
  const snap = store.snapshot('cosas', r.id), home = homeOf(r);
  if (!home) { move(r); return; }
  store.patch('cosas', r.id, { loan: null, seenOn: today() });
  toast(`De vuelta en ${home}.`, { emoji: '📍', undo: () => store.restore('cosas', snap) });
}

// ---------- Búsqueda acompañada: un sitio cada vez, sin repetir, y se puede dejar para luego ----------
// Se guarda en este dispositivo: es algo que se hace con el móvil en la mano
const hunts = () => store.getLocal('dpHunts', []), setHunts = (l) => { store.setLocal('dpHunts', l.slice(0, 8), { silent: true }); store.emit({ ui: true }); };
const saveHunt = (h) => setHunts([{ ...h, at: Date.now() }, ...hunts().filter((x) => x.k !== h.k)]);
const dropHunt = (k) => setHunts(hunts().filter((x) => x.k !== k));
const USUAL = [['bolsillos', 'Bolsillos de abrigos y pantalones'], ['bolso', 'El bolso o la mochila de cada día', 'mochila'], ['entrada', 'La entrada: percha, bandeja y zapatero'], ['sofa', 'Entre los cojines del sofá'], ['cama', 'La cama: debajo, detrás y en la mesilla'], ['mesa', 'La mesa donde sueles estar, debajo de los papeles'], ['cocina', 'La cocina: encimera, nevera y encima de los muebles'], ['bano', 'El baño'], ['ropa', 'La ropa sucia y la recién lavada'], ['bolsas', 'Bolsas de la compra o de viaje sin vaciar'], ['coche', 'El coche', 'coche']];
// En qué orden mirar: primero donde hay cosas parecidas o donde lo buscarías, habitación a habitación para no dar vueltas
function huntPlaces(h) {
  const r = h.id && getAny(h.id, h.sp), ts = key(h.title), like = (t) => words(t).some((w) => ts.some((x) => hit(x, w))), ms = muebles();
  const near = [...find(h.title).direct, ...find(h.title).similar].filter((x) => x.id !== h.id), first = words(r?.first).filter((w) => !STOP.has(w));
  const pts = (m) => (r && r.mId === m.id ? 100 : 0) + near.filter((x) => x.mId === m.id).length * 10 + (cellsOf(m).some((c) => like(c.n)) ? 8 : 0) + (first.length && words(pathM(m, '')).some((w) => first.some((f) => hit(f, w) === 3)) ? 12 : 0) + Math.min(5, inside(m.id).length);
  const best = {}; ms.forEach((m) => { const k = m.room || ''; best[k] = Math.max(best[k] ?? -1, pts(m) - (m.room ? 0 : 1)); });
  const fur = ms.slice().sort((a, b) => best[b.room || ''] - best[a.room || ''] || (a.room || '').localeCompare(b.room || '') || pts(b) - pts(a)).map((m) => ({ k: `m:${m.id}`, t: full(m), m }));
  const txt = [...new Map(all().filter((x) => (x.sp || !muebleOf(x.mId)) && !x.loan && x.place && !/^Lo tiene /.test(x.place)).map((x) => [norm(x.place), x.place])).entries()].slice(0, 8).map(([k, t]) => ({ k: `t:${k}`, t }));
  const own = (h.extra || []).map((t) => ({ k: `t:${norm(t)}`, t })), usual = USUAL.filter(([, , kind]) => !kind || !ms.some((m) => m.kind === kind)).map(([k, t]) => ({ k: `u:${k}`, t }));
  const out = [], seen = new Set(); for (const x of [...own, ...fur, ...txt, ...usual]) if (!seen.has(x.k)) { seen.add(x.k); out.push(x); }
  return out;
}
function hunt(o) {
  const k = o.k || (o.id ? `c:${o.id}` : `q:${norm(o.title)}`), old = hunts().find((x) => x.k === k), r = o.id ? getAny(o.id, o.sp) : null;
  const h = old || { k, title: o.title, id: o.id || '', sp: o.sp || '', seen: [], cells: {}, extra: [], start: today() };
  // «No está ahí»: su hueco ya está mirado; lo primero, los de al lado
  if (!old && r && !r.sp) { const m = muebleOf(r.mId); if (m) { if (cellsOf(m).length > 1) h.cells[m.id] = [r.hId]; else h.seen.push(`m:${m.id}`); } else if (r.place) h.seen.push(`t:${norm(r.place)}`); }
  let form, cur = '', rest = false;
  const now = () => { const l = huntPlaces(h), left = l.filter((x) => !h.seen.includes(x.k)); return { l, left, x: left.find((y) => y.k === cur) || left[0] || null }; };
  const paint = () => {
    const { l, left, x } = now(), done = l.length - left.length; cur = x?.k || '';
    form.querySelector('[data-hunt]').innerHTML = `<p class="small muted dp-count" aria-live="polite">${done ? `${done} de ${plural(l.length, 'sitio mirado', 'sitios mirados')}` : 'Vamos sitio a sitio. Piensa en la última vez que lo usaste: ¿dónde estabas?'}</p>${bar((done / Math.max(1, l.length)) * 100, 'thin')}
      ${rest && x ? '<p class="hint-card">Llevas un buen rato. Si te apetece, bebe agua, respira y seguimos.</p>' : ''}
      ${x ? `<div class="dp-step"><p class="eyebrow">Mira en</p><h3>${esc(x.t)}</h3>${x.m ? `${drawing(x.m, { act: 'dp.look', done: h.cells[x.m.id] || [] })}${cellsOf(x.m).length > 1 ? '<p class="muted small">Toca cada hueco cuando lo hayas mirado.</p>' : ''}` : ''}</div>` : '<div class="dp-step"><h3>Ya has mirado en todos</h3><p class="muted">Muchas cosas aparecen al dejar de buscarlas. Puedes añadir otro sitio o dejarlo por ahora: lo mirado se queda apuntado.</p></div>'}
      <div class="dp-add"><input name="extra" maxlength="80" placeholder="Otro sitio donde mirar" aria-label="Otro sitio donde mirar"><button type="button" class="btn soft" data-act="dp.addp" aria-label="Añadir sitio">${svg('plus')}</button></div>
      <details class="dp-more" ${h.open ? 'open' : ''}><summary>Todos los sitios</summary><div class="chips">${l.map((y) => { const s = h.seen.includes(y.k); return `<button type="button" class="chip-btn ${y.k === cur ? 'on' : ''} ${s ? 'dp-seen' : ''}" aria-pressed="${s}" data-act="dp.jump" data-k="${esc(y.k)}">${s ? '✓ ' : ''}${esc(y.t)}</button>`; }).join('')}</div></details>`;
    form.querySelector('[data-act="dp.nope"]').hidden = !x;
    form.querySelector('.dp-more').addEventListener('toggle', (e) => { h.open = e.target.open; });
  };
  const next = () => { if (cur && !h.seen.includes(cur)) h.seen.push(cur); cur = ''; rest = h.seen.length > 0 && h.seen.length % 6 === 0; saveHunt(h); paint(); form.querySelector('.sheet-body').scrollTop = 0; };
  openSheet({
    title: `Buscamos: ${h.title}`, size: 'dp-sheet dp-hunt', body: '<div data-hunt></div>',
    footer: '<button type="button" class="btn ghost" data-act="dp.pause">Dejarlo por ahora</button><button type="button" class="btn soft" data-act="dp.nope">Aquí no</button><button type="button" class="btn primary" data-act="dp.yes">¡Aquí está!</button>',
    onOpen(f) { form = f; paint(); f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.name === 'extra') { e.preventDefault(); f.querySelector('[data-act="dp.addp"]').click(); } }); },
    onAction(act, el) {
      const { x } = now();
      if (act === 'dp.look') {
        const l = h.cells[x.m.id] ||= [], c = el.dataset.h, i = l.indexOf(c); if (i >= 0) l.splice(i, 1); else l.push(c);
        if (cellsOf(x.m).every((y) => l.includes(y.id))) next(); else { saveHunt(h); paint(); } return true;
      }
      if (act === 'dp.nope') { next(); return true; }
      if (act === 'dp.jump') { const kk = el.dataset.k; if (h.seen.includes(kk)) { h.seen = h.seen.filter((y) => y !== kk); if (kk.startsWith('m:')) delete h.cells[kk.slice(2)]; } cur = kk; h.first ||= kk; rest = false; saveHunt(h); paint(); form.querySelector('.sheet-body').scrollTop = 0; return true; }
      if (act === 'dp.addp') { const i = form.elements.extra, t = cap(clean(i.value, 80)); if (!t) { toast('Escribe el sitio.'); return true; } h.extra = [...h.extra.filter((y) => norm(y) !== norm(t)), t]; h.seen = h.seen.filter((y) => y !== `t:${norm(t)}`); cur = `t:${norm(t)}`; h.first ||= cur; saveHunt(h); paint(); return true; }
      if (act === 'dp.pause') { saveHunt(h); closeSheet(); toast('Lo mirado se queda apuntado. Sigues cuando quieras.', { emoji: '🌿' }); return true; }
      if (act === 'dp.yes') { closeSheet(); setTimeout(() => found(h, x), 40); return true; }
      return false;
    },
  });
}
// ¡Apareció! Se apunta dónde se queda. El primer sitio que se le ocurrió mirar suele ser el mejor para la próxima vez
function found(h, x) {
  const r = h.id ? getAny(h.id, h.sp) : null, s = spotOf({}), cs = x?.m ? cellsOf(x.m) : [], left = cs.filter((c) => !(h.cells[x?.m?.id] || []).includes(c.id));
  if (x?.m) Object.assign(s, { open: x.m.id, room: x.m.room || 'Otros sitios', ...(left.length === 1 || cs.length === 1 ? { mId: x.m.id, hId: (left[0] || cs[0]).id } : {}) }); else if (x) s.place = x.t;
  const f = huntPlaces(h).find((y) => y.k === h.first), tip = f && f.k !== x?.k ? f : null;
  spotSheet({
    title: '¡Apareció!', r: r || { title: h.title }, s,
    before: `<p class="lead">${esc(h.title)}. ¿Dónde lo dejas a partir de ahora?</p>${tip ? `<button type="button" class="hint-card dp-tip" data-act="dp.tip">Lo primero que se te ocurrió mirar fue <strong>${esc(tip.t)}</strong>. Quizá sea su mejor sitio.</button>` : ''}`,
    onAct(act) { if (act !== 'dp.tip') return false; const c = tip.m ? cellsOf(tip.m) : []; Object.assign(s, tip.m ? { open: tip.m.id, room: tip.m.room || 'Otros sitios', place: '', mId: c.length === 1 ? tip.m.id : '', hId: c.length === 1 ? c[0].id : '' } : { mId: '', hId: '', open: '', place: tip.t }); document.querySelector('#sheet-root [data-spot]').innerHTML = spotHTML(s); return true; },
    onSave(o, d) {
      const p = r ? homeOf(r) : '';
      if (r?.sp) save(r, { place: d.place, todo: false }); else if (r) store.patch('cosas', r.id, { ...d, todo: false, loan: null, seenOn: today(), ...(p && p !== d.place ? { prev: p } : {}) }); else store.put('cosas', { title: h.title, aka: [], ...d, todo: false, seenOn: today(), createdAt: Date.now() });
      dropHunt(h.k); toast(`¡Bien! Apuntado: ${d.place}.`, { emoji: '🎉' }); return true;
    },
  });
}

// ---------- Crear o cambiar un mueble ----------
const TYPES = [['cajon', '+ Cajón', ['Cajón nuevo']], ['puerta', '+ Puertas', ['Puerta izquierda', 'Puerta derecha']], ['balda', '+ Balda', ['Balda nueva']], ['caja', '+ Caja', ['Caja nueva']]];
function muebleEditor(m = null, { back = null, room = '' } = {}) {
  const st = m ? { ...m, rows: structuredClone(m.rows || []) } : { kind: '', room, name: '', label: '', rows: [] };
  let form, touched = !!m, sel = cellsOf(st)[0]?.id || '', saved = null;
  const auto = () => { const x = { ...st, name: '' }; return st.kind && (!free(st.kind) || st.label) ? short(x) : 'Se pone solo'; };
  const where = () => { for (let i = 0; i < st.rows.length; i++) { const j = st.rows[i].cells.findIndex((c) => c.id === sel); if (j >= 0) return [i, j]; } return [-1, -1]; };
  const parts = () => {
    const k = st.kind, z = form.querySelector('[data-parts]'), [i, j] = where(), c = i >= 0 ? st.rows[i].cells[j] : null;
    form.querySelector('[data-label]').hidden = !free(k); form.querySelector('[data-room]').hidden = !k || solo(k); form.querySelector('[data-rest]').hidden = !k;
    form.querySelector('input[name=name]').placeholder = auto();
    z.innerHTML = k ? `${drawing(st, { sel, count: m ? (h) => inside(m.id, h).length : null })}
      ${c ? `<div class="dp-tools">${field('Nombre del hueco marcado', `<input name="cellname" maxlength="40" value="${esc(c.n)}">`)}<div class="quick-row">${st.rows[i].cells.length < 3 ? '<button type="button" class="btn ghost sm" data-act="dp.split">Partir en dos</button>' : ''}${i ? '<button type="button" class="btn ghost sm" data-act="dp.up">Subir</button>' : ''}${i < st.rows.length - 1 ? '<button type="button" class="btn ghost sm" data-act="dp.down">Bajar</button>' : ''}<button type="button" class="btn ghost sm danger-text" data-act="dp.cut">Quitar</button></div></div>` : ''}
      <div class="chips">${TYPES.map(([t, l]) => `<button type="button" class="chip-btn" data-act="dp.add" data-v="${t}">${l}</button>`).join('')}</div>` : '';
  };
  openSheet({
    title: m ? 'Editar mueble' : 'Mueble nuevo', submit: m ? 'Guardar cambios' : 'Crear',
    body: `${field('¿Qué es?', chips('kind', KINDS.map(([v, l]) => ({ v, l })), st.kind))}
      <div data-label hidden>${field('¿Cómo se llama?', `<input name="label" maxlength="40" value="${esc(st.label || '')}" placeholder="Ej.: vitrina, casa de la playa">`)}</div>
      <div data-room hidden>${field('¿En qué habitación está?', `${chips('room', rooms().map((r) => ({ v: esc(r), l: esc(r) })), esc(st.room))}<input name="room2" maxlength="40" placeholder="Otra habitación" aria-label="Otra habitación">`)}</div>
      <div data-rest hidden><p class="label">Por dentro: toca un hueco para ponerle nombre</p><div data-parts></div>
      ${field('Nombre del mueble', `<input name="name" maxlength="40" value="${esc(st.name || '')}">`, 'Déjalo vacío y se pone solo. Si tienes dos iguales en la misma habitación, distínguelos: «Cómoda blanca».')}</div>`,
    footer: m ? '<button type="button" class="btn ghost danger-text" data-act="dp.mdel">Quitar</button>' : '',
    onOpen(f) {
      form = f;
      f.addEventListener('change', (e) => { if (e.target.name === 'kind') { st.kind = e.target.value; if (!touched) { st.rows = template(st.kind); sel = cellsOf(st)[0].id; } parts(); } if (e.target.name === 'room') { st.room = e.target.value; f.elements.room2.value = ''; } });
      f.addEventListener('input', (e) => {
        if (e.target.name === 'cellname') { const [i, j] = where(); if (i >= 0) { st.rows[i].cells[j].n = e.target.value; touched = true; const b = f.querySelector(`[data-h="${sel}"] span`); if (b) b.textContent = e.target.value || 'Sin nombre'; } }
        if (e.target.name === 'label') { st.label = clean(e.target.value, 40); f.elements.name.placeholder = auto(); }
        if (e.target.name === 'room2' && e.target.value) f.querySelectorAll('input[name=room]').forEach((r) => { r.checked = false; });
      });
      parts();
    },
    onAction(act, el) {
      const [i, j] = where();
      if (act === 'dp.cell') { sel = el.dataset.h; parts(); return true; }
      if (act === 'dp.add') { if (st.rows.length >= 12) { toast('Como mucho, 12 filas.'); return true; } const t = TYPES.find((x) => x[0] === el.dataset.v), r = { t: t[0], cells: t[2].map(cell) }; st.rows.push(r); sel = r.cells[0].id; touched = true; parts(); return true; }
      if (act === 'dp.split') { const c = cell(`${st.rows[i].cells[j].n} 2`.slice(0, 40)); st.rows[i].cells.splice(j + 1, 0, c); sel = c.id; touched = true; parts(); return true; }
      if (act === 'dp.up' || act === 'dp.down') { const k = act === 'dp.up' ? i - 1 : i + 1; [st.rows[i], st.rows[k]] = [st.rows[k], st.rows[i]]; touched = true; parts(); return true; }
      if (act === 'dp.cut') {
        const n = m ? inside(m.id, sel).length : 0;
        if (n) { toast(`Ahí ${n === 1 ? 'hay una cosa' : `hay ${n} cosas`}. Muévelas antes de quitar el hueco.`); return true; }
        if (cellsOf(st).length < 2) { toast('Tiene que quedar al menos un hueco.'); return true; }
        st.rows[i].cells.splice(j, 1); st.rows = st.rows.filter((r) => r.cells.length); sel = cellsOf(st)[0].id; touched = true; parts(); return true;
      }
      if (act === 'dp.mdel') { removeMueble(m); return true; }
      if (act === 'sheet.close' && back) { closeSheet(); setTimeout(() => back(null), 40); return true; }
      return false;
    },
    onSubmit(o) {
      if (!o.kind) { toast('Elige qué es.'); return false; }
      const label = free(o.kind) ? clean(o.label, 40) : '', room = solo(o.kind) ? '' : clean(o.room2, 40) || o.room || '', nm = clean(o.name, 40);
      if (free(o.kind) && !label) { toast('Escribe cómo se llama.'); form.elements.label.focus(); return false; }
      if (!solo(o.kind) && !room) { toast('Elige en qué habitación está.'); return false; }
      const known = rooms().find((r) => norm(r) === norm(room)) || cap(room);
      const rec = { kind: o.kind, label, room: solo(o.kind) ? '' : known, name: nm, rows: st.rows.map((r) => ({ t: r.t, cells: r.cells.map((c) => ({ id: c.id, n: clean(c.n, 40) })) })) };
      const twin = muebles().find((x) => x.id !== m?.id && norm(full(x)) === norm(full(rec)));
      if (twin) { toast(`Ya tienes «${full(twin)}». Ponle otro nombre a este: por su color, por su tamaño…`, { ms: 6000 }); form.elements.name.focus(); return false; }
      saved = m ? store.patch('muebles', m.id, rec) : store.put('muebles', { ...rec, createdAt: Date.now() });
      if (m) resync(m.id);
      toast(m ? 'Cambios guardados.' : `Creado: ${full(saved)}.`, { emoji: m ? '' : '🗄️' });
      if (back) setTimeout(() => back(saved), 40);
      return true;
    },
  });
}
// Quitar un mueble no borra lo que hay dentro: se queda apuntado con el sitio escrito
async function removeMueble(m) {
  const l = inside(m.id);
  if (!(await confirmSheet(l.length ? `Dentro ${l.length === 1 ? 'hay una cosa' : `hay ${l.length} cosas`}. No se ${l.length === 1 ? 'borra: se queda apuntada' : 'borran: se quedan apuntadas'} con el sitio escrito.` : `Se quita «${full(m)}».`, { ok: 'Quitar mueble', title: `¿Quitar «${full(m)}»?` }))) return;
  const snaps = l.map((r) => store.snapshot('cosas', r.id)), sm = store.snapshot('muebles', m.id);
  l.forEach((r) => store.patch('cosas', r.id, { place: homeOf(r), mId: '', hId: '' }));
  store.del('muebles', m.id); if (location.hash.startsWith('#/donde/')) location.hash = '#/donde';
  toast('Mueble quitado.', { undo: () => { store.restore('muebles', sm); snaps.forEach((s) => store.restore('cosas', s)); } });
}

// ---------- Pantallas ----------
// En Hoy lleva al lado un botón directo a todos los muebles
const openBtn = (rooms = false) => { const b = openOne(); return b && rooms && muebles().length ? `<div class="dp-duo">${b}<a class="dp-all" href="#/donde/muebles" aria-label="Ver todos mis muebles">${svg('comoda')}<small>Muebles</small></a></div>` : b; };
const openOne = () => (on() ? `<button type="button" class="dp-open" data-act="dp.open">${svg('lupa')}<span><strong>${name()}</strong><small>${globalThis.__skin() === 'clasica' ? 'Buscar o guardar algo' : '¿Dónde puse…? Buscar o guardar algo'}</small></span></button>` : '');
const askRow = (r) => row(r, `<button type="button" class="btn soft sm" data-act="dp.done" data-id="${r.id}">Completar</button>`);
const remRow = (r) => `<div class="row"><button type="button" class="row-main" data-act="dp.see" data-id="${r.id}"><span class="row-title">${esc(r.title)}</span><span class="row-meta">${esc(placeOf(r) || 'Sin sitio apuntado')}</span></button><button type="button" class="btn soft sm" data-act="dp.seen" data-id="${r.id}">Visto</button></div>`;
const loanRow = (r, ask) => `<div class="row"><button type="button" class="row-main" data-act="dp.see" data-id="${r.id}"><span class="row-title">${ask ? `¿Ha vuelto? ${esc(r.title)}` : esc(r.title)}</span><span class="row-meta">${esc(placeOf(r))}, desde ${esc(relDay(r.loan.d).toLowerCase())}</span></button>${ask ? `<button type="button" class="btn ghost sm" data-act="dp.notyet" data-id="${r.id}">Aún no</button>` : ''}<button type="button" class="btn soft sm" data-act="dp.back1" data-id="${r.id}">Ha vuelto</button></div>`;
const huntRow = (h) => `<div class="row"><button type="button" class="row-main" data-act="dp.go" data-k="${esc(h.k)}"><span class="row-title">${esc(h.title)}</span><span class="row-meta">${h.seen.length ? plural(h.seen.length, 'sitio mirado', 'sitios mirados') : 'Sin empezar'}</span></button><button type="button" class="btn ghost sm" data-act="dp.stop" data-k="${esc(h.k)}">Ya no</button><button type="button" class="btn soft sm" data-act="dp.go" data-k="${esc(h.k)}">Seguir</button></div>`;
// En Hoy: lo que ya toca preguntar, arriba; lo demás, en su sitio de la lista
function todayTop() { const l = dueAsk(); return l.length ? `<section class="block dp-ask"><h3 class="section-title">¿Dónde lo pusiste?</h3><div class="list">${l.map(askRow).join('')}</div></section>` : ''; }
function todayCard() {
  if (!on()) return '';
  // Lo que se busca sale en Hoy tres días; después sigue en el módulo, sin insistir
  const l = pending().filter((r) => (r.askAt || 0) > Date.now()), m = dueRemind(), b = dueLoan(), hs = hunts().filter((h) => h.at > Date.now() - 3 * 86400000); if (!l.length && !m.length && !b.length && !hs.length) return '';
  return `${hs.length ? `<section class="block"><h3 class="section-title">Lo estás buscando</h3><div class="list">${hs.map(huntRow).join('')}</div></section>` : ''}${b.length ? `<section class="block"><h3 class="section-title">Lo dejaste a alguien</h3><div class="list">${b.map((r) => loanRow(r, true)).join('')}</div></section>` : ''}${m.length ? `<section class="block"><h3 class="section-title">Lo tienes guardado para hoy</h3><div class="list">${m.map(remRow).join('')}</div></section>` : ''}${l.length ? `<section class="block"><h3 class="section-title">Falta decir dónde está</h3><div class="list">${l.map(askRow).join('')}</div></section>` : ''}`;
}
// Se ofrece una sola vez, a quien ya usa la app
const offer = () => (on() || cfg().visto || store.count('days') < 3 || store.settings.rt?.mode === 'ritmo' ? '' : `<section class="card dp-offer"><h2>¿Dónde puse…?</h2><p class="muted">Para lo que guardas muy bien y luego no aparece: apuntas dónde está en un momento y, cuando lo busques, te lo digo.</p><div class="quick-row"><button type="button" class="btn primary sm" data-act="dp.on">Activarlo</button><button type="button" class="btn ghost sm" data-act="dp.off">Ahora no</button></div></section>`);
const tile = (m) => { const n = inside(m.id).length; return `<a class="dp-tile" href="#/donde/${m.id}">${mini(m)}<strong>${esc(short(m))}</strong><small>${n ? plural(n, 'cosa', 'cosas') : 'Sin nada apuntado'}</small></a>`; };
let picked = '';
function muebleView(m) {
  const l = inside(m.id), cs = cellsOf(m), c = cs.find((x) => x.id === picked), list = c ? inside(m.id, c.id) : l;
  const lost = l.filter((r) => !cs.some((x) => x.id === r.hId));
  return `<header class="page-head"><div><p class="eyebrow"><a href="#/donde">${name()}</a></p><h1>${esc(full(m))}</h1></div><button type="button" class="icon-btn" data-act="dp.medit" data-id="${m.id}" aria-label="Editar mueble">${svg('edit')}</button></header>
    ${drawing(m, { sel: c?.id || '', act: 'dp.pick', count: (h) => inside(m.id, h).length })}
    <button type="button" class="btn primary wide dp-here" data-act="dp.here" data-m="${m.id}" data-h="${c?.id || (cs.length === 1 ? cs[0].id : '')}">Guardar algo ${c ? 'en este hueco' : 'aquí'}</button>
    <section class="block"><h3 class="section-title">${c ? esc(c.n || 'Este hueco') : 'Todo lo que hay'}</h3>${list.length ? `<div class="list">${(c ? list : [...cs.flatMap((x) => l.filter((r) => r.hId === x.id)), ...lost]).map((r) => row(r)).join('')}</div>` : `<p class="muted">${c ? 'Nada apuntado aquí todavía.' : 'Nada apuntado todavía. Toca un hueco y guarda algo.'}</p>`}</section>`;
}
// Los muebles, habitación por habitación
const roomsHTML = (ms) => [...new Set(ms.map((x) => x.room || ''))].sort((a, b) => (a === '') - (b === '')).map((rm) => `<section class="block"><div class="section-head"><h3 class="section-title">${esc(rm || 'Otros sitios')}</h3>${rm ? `<button type="button" class="icon-btn sm" data-act="dp.rroom" data-v="${esc(rm)}" aria-label="Cambiar el nombre de ${esc(rm)}">${svg('edit')}</button>` : ''}</div><div class="dp-tiles">${ms.filter((x) => (x.room || '') === rm).map(tile).join('')}</div></section>`).join('');
function allMuebles() {
  const ms = muebles();
  return `<header class="page-head"><div><h1>${svg('comoda')} Mis muebles</h1></div><button type="button" class="btn soft sm" data-act="dp.mnew">+ Mueble</button></header>
      ${ms.length ? roomsHTML(ms) : empty('🗄️', 'Dibuja tu primer mueble y sabrás qué hay en cada cajón.', '<button type="button" class="btn soft" data-act="dp.mnew">Crear mi primer mueble</button>')}
      <a class="btn ghost wide" href="#/donde">Todo ${esc(name())}</a>`;
}
// ---------- La clásica: botones para ir directo (lo último, lo importante y cada habitación) ----------
// Una habitación sale si tiene muebles o cosas, o si se ha añadido a mano (`donde.rooms`). «Dormitorio» está siempre, salvo que se quite
const RICO = { Dormitorio: 'cama', 'Salón': 'sofa', Cocina: 'olla', 'Baño': 'banera', Entrada: 'puerta', Despacho: 'estudio', 'Habitación de invitados': 'cama', Pasillo: 'lampara', Terraza: 'sol' };
const roomOf = (r) => { const m = !r.sp && muebleOf(r.mId); if (m) return m.room || ''; const p = norm(homeOf(r)); return roomList(true).find((x) => p.startsWith(norm(x))) || ''; };
const kept = () => cfg().rooms || ['Dormitorio'];
function roomList(bare = false) {
  const l = [...new Set([...kept(), ...muebles().map((m) => m.room).filter(Boolean)])];
  if (bare) return [...new Set([...l, ...Object.keys(ROOMS)])];
  const used = new Set(all().filter((r) => !r.todo && !r.loan).map(roomOf).filter(Boolean));
  return [...new Set([...l, ...used])];
}
let tab = '';
const tabNow = () => { const t = tab || store.getLocal('dpTab', 'ultimo'); return t === 'ultimo' || t === 'importante' || t === 'otros' || roomList().includes(t) ? t : 'ultimo'; };
function roomEditor() {
  const have = roomList(), l = Object.keys(ROOMS).filter((r) => !have.includes(r));
  openSheet({
    title: 'Otra habitación', submit: 'Añadir',
    body: `${l.length ? field('¿Cuál?', chips('room', l.map((r) => ({ v: r, l: r })), '')) : ''}${field(l.length ? 'O escríbela' : '¿Cómo se llama?', '<input name="room2" maxlength="40" placeholder="Ej.: cuarto de juegos">')}`,
    onOpen(f) { f.elements.room2.addEventListener('input', (e) => { if (e.target.value) f.querySelectorAll('[name=room]').forEach((r) => { r.checked = false; }); }); },
    onSubmit(o) {
      const n = clean(o.room2, 40) || o.room; if (!n) { toast('Elige una o escríbela.'); return false; }
      const known = roomList(true).find((r) => norm(r) === norm(n)) || cap(n);
      setCfg({ rooms: [...new Set([...kept(), known])] }); goTab(known); toast(`Añadida: ${known}.`); return true;
    },
  });
}
const goTab = (t) => { tab = t; store.setLocal('dpTab', t, { silent: true }); again(); };
function classicBody() {
  const l = all().filter((r) => !r.todo), t = tabNow(), ms = muebles(), rs = roomList(), byNew = (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0), star = (x) => x.map((r) => row(r, starBtn(r))).join('');
  const inRoom = (r) => l.filter((x) => !x.loan && roomOf(x) === r), stray = l.filter((r) => !r.loan && !roomOf(r)), solos = ms.filter((m) => !m.room);
  const btn = (v, ico, label, n) => `<button type="button" class="dp-tab ${t === v ? 'on' : ''}" aria-pressed="${t === v}" data-act="dp.tab" data-v="${esc(v)}">${svg(ico)}<strong>${esc(label)}</strong>${n === null ? '' : `<small>${n ? plural(n, 'cosa', 'cosas') : 'Vacío'}</small>`}</button>`;
  const grid = `<div class="dp-tabs" role="group" aria-label="Ir a">${btn('ultimo', 'clock', 'Lo último', null).replace('</button>', '<small>Lo reciente</small></button>')}${btn('importante', 'star', 'Importante', l.filter(impOf).length)}${rs.map((r) => btn(r, RICO[r] || 'caja', r, inRoom(r).length)).join('')}${stray.length || solos.length ? btn('otros', 'pin', 'Otros sitios', stray.length) : ''}<button type="button" class="dp-tab add" data-act="dp.addroom">${svg('plus')}<strong>Otra habitación</strong></button></div>`;
  const list = (x) => `<div class="list">${star(x)}</div>`;
  if (t === 'ultimo') { const x = l.slice().sort(byNew).slice(0, 8); return `${grid}<section class="block"><h3 class="section-title">Lo último</h3>${x.length ? list(x) : '<p class="muted">Aquí saldrá lo último que guardes.</p>'}</section>`; }
  if (t === 'importante') { const x = l.filter(impOf).sort((a, b) => a.title.localeCompare(b.title, 'es')); return `${grid}<section class="block"><h3 class="section-title">Importante</h3>${x.length ? list(x) : '<p class="muted">Toca la estrella de lo que no puedes perder: el pasaporte, las llaves del coche… y lo tendrás aquí.</p>'}</section>`; }
  const room = t === 'otros' ? '' : t, mm = room ? ms.filter((m) => m.room === room) : solos, x = (room ? inRoom(room) : stray).sort(byNew);
  return `${grid}<section class="block"><div class="section-head"><h3 class="section-title">${esc(room || 'Otros sitios')}</h3>${room ? `<button type="button" class="icon-btn sm" data-act="dp.rroom" data-v="${esc(room)}" aria-label="Cambiar el nombre de ${esc(room)}">${svg('edit')}</button>` : ''}</div>
    ${mm.length ? `<div class="dp-tiles">${mm.map(tile).join('')}</div>` : ''}
    <div class="quick-row dp-roomacts"><button type="button" class="btn soft sm" data-act="dp.put" data-v="${esc(room)}">+ Guardar algo</button><button type="button" class="btn soft sm" data-act="dp.mroom" data-v="${esc(room)}">+ Mueble</button>${room && !mm.length && !x.length && kept().includes(room) ? `<button type="button" class="btn ghost sm" data-act="dp.delroom" data-v="${esc(room)}">Quitar</button>` : ''}</div>
    ${x.length ? list(x) : `<p class="muted">${room ? `Nada apuntado en ${esc(room)} todavía.` : 'Nada apuntado todavía.'}</p>`}</section>`;
}
const View = {
  title: '¿Dónde puse…?',
  render({ params }) {
    if (!cfg().visto) setTimeout(() => setCfg({ visto: true }), 0);
    const m = params[0] && muebleOf(params[0]); if (m) return muebleView(m);
    if (params[0] === 'muebles') return allMuebles();
    const ms = muebles(), l = all().filter((r) => !r.todo), ask = pending(), hs = hunts(), lo = lent();
    const last = l.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 5), out = l.filter((r) => !r.loan && (r.sp || !muebleOf(r.mId))), abc = l.slice().sort((a, b) => a.title.localeCompare(b.title, 'es'));
    const soon = mine().filter((r) => r.remind && r.remind > today()).sort((a, b) => a.remind.localeCompare(b.remind));
    return `<header class="page-head"><div><h1>${icon('donde')} ${name()}</h1></div><button type="button" class="btn soft sm" data-act="dp.mnew">+ Mueble</button></header>
      <button type="button" class="dp-open" data-act="dp.open">${svg('lupa')}<span><strong>Buscar o guardar algo</strong><small>Pasaporte, pilas, un regalo…</small></span></button>
      ${hs.length ? `<section class="block"><h3 class="section-title">Lo estás buscando</h3><div class="list">${hs.map(huntRow).join('')}</div></section>` : ''}
      ${ask.length ? `<section class="block"><h3 class="section-title">Falta decir dónde está</h3><div class="list">${ask.map(askRow).join('')}</div></section>` : ''}
      ${lo.length ? `<section class="block"><h3 class="section-title">Lo dejaste a alguien</h3><div class="list">${lo.map((r) => loanRow(r)).join('')}</div></section>` : ''}
      ${!l.length && !ms.length && !ask.length ? empty('🔎', 'Para lo que guardas muy bien y luego no aparece. Apunta una cosa o empieza por dibujar un mueble.', '<button type="button" class="btn soft" data-act="dp.mnew">Crear mi primer mueble</button>') : ''}
      ${classic() ? (l.length || ms.length || ask.length || cfg().rooms ? classicBody() : '') : `${last.length ? `<section class="block"><h3 class="section-title">Lo último</h3><div class="list">${last.map((r) => row(r)).join('')}</div></section>` : ''}
      ${roomsHTML(ms)}`}
      ${l.length && !ms.length ? '<button type="button" class="btn soft wide" data-act="dp.mnew">Dibujar un mueble</button>' : ''}
      ${!classic() && out.length && ms.length ? `<section class="block"><h3 class="section-title">Fuera de tus muebles</h3><div class="list">${out.slice(0, 8).map((r) => row(r)).join('')}</div></section>` : ''}
      ${soon.length ? `<section class="block"><h3 class="section-title">Te lo recordaré</h3><div class="list">${soon.map((r) => row(r, `<span class="small muted">${esc(fmtShort(r.remind))}</span>`)).join('')}</div></section>` : ''}
      ${abc.length > 5 ? `<details class="card"><summary>Todo lo guardado (${abc.length})</summary><div class="list">${abc.map((r) => row(r)).join('')}</div></details>` : ''}`;
  },
};
window.addEventListener('hashchange', () => { picked = ''; });

const again = () => store.emit({ ui: true });
reg({
  'dp.open'() { quick(); },
  'dp.tab'(el) { goTab(el.dataset.v); },
  'dp.addroom'() { roomEditor(); },
  'dp.delroom'(el) { const old = kept(); setCfg({ rooms: old.filter((r) => r !== el.dataset.v) }); goTab('ultimo'); toast('Habitación quitada.', { undo: () => setCfg({ rooms: old }) }); },
  'dp.imp'(el) { const r = getAny(el.dataset.id, el.dataset.s); if (r) setImp(r); },
  // Desde una habitación: el sitio empieza por ella y solo hay que terminarlo
  'dp.put'(el) { const v = el.dataset.v, m = muebles().filter((x) => (x.room || '') === v); quick(null, { mId: '', hId: '', place: v && !m.length ? `${v}, ` : '', open: m.length === 1 ? m[0].id : '', room: v || 'Otros sitios' }); },
  'dp.mroom'(el) { muebleEditor(null, { room: el.dataset.v, back: (m) => { if (m) location.hash = `#/donde/${m.id}`; } }); },
  'dp.see'(el) { const r = getAny(el.dataset.id, el.dataset.s); if (r) see(r); },
  'dp.done'(el) { const r = store.get('cosas', el.dataset.id); if (r) complete(r); },
  'dp.seen'(el) { const r = store.get('cosas', el.dataset.id); if (!r) return; const snap = store.snapshot('cosas', r.id); store.patch('cosas', r.id, { remindOk: r.remind }); toast('Visto. Sigue guardado.', { undo: () => store.restore('cosas', snap) }); },
  'dp.back1'(el) { const r = store.get('cosas', el.dataset.id); if (r) returned(r); },
  'dp.notyet'(el) { const r = store.get('cosas', el.dataset.id); if (!r?.loan) return; const d = inDays(14); store.patch('cosas', r.id, { loan: { ...r.loan, back: d } }); toast(`Sin prisa. Te lo vuelvo a preguntar el ${fmtShort(d)}.`); },
  'dp.go'(el) { const h = hunts().find((x) => x.k === el.dataset.k); if (h) hunt(h); },
  'dp.stop'(el) { const l = hunts(); dropHunt(el.dataset.k); toast('Quitado de la lista.', { undo: () => setHunts(l) }); },
  'dp.mnew'() { muebleEditor(null, { back: (m) => { if (m) location.hash = `#/donde/${m.id}`; } }); },
  'dp.medit'(el) { const m = muebleOf(el.dataset.id); if (m) muebleEditor(m); },
  'dp.pick'(el) { picked = picked === el.dataset.h ? '' : el.dataset.h; again(); },
  'dp.here'(el) { const { m, h } = el.dataset; quick(null, { mId: h ? m : '', hId: h, place: '', open: m, room: muebleOf(m)?.room || 'Otros sitios' }); },
  'dp.rroom'(el) {
    const old = el.dataset.v;
    openSheet({ title: 'Habitación', size: 'compact', body: field('Nombre', `<input name="name" maxlength="40" required value="${esc(old)}" autofocus>`, 'Cambia en todos los muebles y en lo que esté apuntado ahí.'),
      onSubmit(o) { const n = clean(o.name, 40); if (!n) return false; muebles().filter((m) => m.room === old).forEach((m) => { store.patch('muebles', m.id, { room: n }); resync(m.id); });
        mine().filter((r) => !muebleOf(r.mId) && norm(r.place).startsWith(norm(old))).forEach((r) => store.patch('cosas', r.id, { place: n + r.place.slice(old.length) }));
        setCfg({ rooms: [...new Set([...kept().map((r) => (r === old ? n : r)), n])] });
        if (tabNow() === old || store.getLocal('dpTab') === old) goTab(n); return true; } });
  },
  'dp.on'() { const cur = {}; globalThis.__MODS_LIST.forEach(([id]) => { if (id !== 'gamify') cur[id] = globalThis.__modOn(id); }); store.setSettings({ mods: { ...cur, donde: true }, donde: { ...cfg(), visto: true } }); toast('Activado. Lo tienes en Hoy y en Mi espacio.', { emoji: '🔎' }); },
  'dp.off'() { setCfg({ visto: true }); toast('Vale. Si lo quieres más adelante, está en Configuración › Módulos.'); },
});

// ---------- Avisos: sin decir qué es ni dónde está, por si alguien ve la pantalla ----------
globalThis.__findSchedule = () => {
  if (!on()) return [];
  const old = Date.now() - 2 * 86400000, out = [];
  for (const t of new Set(pending().map((r) => r.askAt || 0))) if (t > old) out.push({ key: `dp:${t}`, at: t, title: `🔎 ${name()}`, body: 'Te falta decir dónde pusiste algo. Es un momento.', url: '#/hoy' });
  for (const d of new Set(mine().filter((r) => r.remind && r.remindOk !== r.remind).map((r) => r.remind))) { const t = at(d, '09:00'); if (t > old) out.push({ key: `dr:${d}`, at: t, title: `🔎 ${name()}`, body: 'Tienes algo guardado para hoy. Ábrelo y te digo dónde.', url: '#/hoy' }); }
  for (const d of new Set(lent().map((r) => r.loan.back).filter(Boolean))) { const t = at(d, '09:00'); if (t > old) out.push({ key: `dl:${d}`, at: t, title: `🔎 ${name()}`, body: 'Dejaste algo a alguien. ¿Ha vuelto?', url: '#/hoy' }); }
  return out;
};
globalThis.__find = {
  btn: openBtn, top: todayTop, card: todayCard, offer, due: () => dueAsk().length,
  line: () => { const n = all().filter((r) => !r.todo).length; return n ? plural(n, 'cosa apuntada', 'cosas apuntadas') : 'Lo que guardas muy bien'; },
  items: (d) => (on() ? mine().filter((r) => r.remind === d).map((r) => ({ key: `dp-${r.id}`, kind: 'cosa', title: `Lo tienes guardado: ${r.title}`, time: null, duration: null, important: false, done: r.remindOk === r.remind, ref: r, emoji: '🔎' })).concat(lent().filter((r) => r.loan.back === d).map((r) => ({ key: `dl-${r.id}`, kind: 'cosa', title: `¿Ha vuelto? ${r.title} (lo tiene ${holder(r)})`, time: null, duration: null, important: false, done: false, ref: r, emoji: '🤝' }))) : []),
  // En la ficha de cada persona: lo que tiene tuyo
  person: (p) => { const l = on() ? lent().filter((r) => r.loan.pid === p.id) : []; return l.length ? `<section class="block"><h3 class="section-title">Tiene cosas tuyas</h3><div class="list">${l.map((r) => loanRow(r)).join('')}</div></section>` : ''; },
};
return { View, find, on, quick };
})();
