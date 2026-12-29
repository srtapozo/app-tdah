// ===== V2.53 · ¿DÓNDE PUSE…? (módulo propio, apagado hasta que se activa) =====
// Una sola hoja para buscar y para guardar. Cada cosa (`cosas`) está en un hueco de un mueble (`muebles`) o en un sitio escrito a mano.
// Es de quien la apunta. Si se comparte, la otra persona ve la cosa y su sitio en palabras, nunca lo demás que haya en el mueble.
const m_donde = (() => {
const { store } = m_store;
const { esc, uid, today, addDays, norm, fmtShort, relDay, plural, cap, toMin, nowMin, at } = m_utils;
const { reg, openSheet, closeSheet, confirmSheet, toast, field, chips, empty } = m_ui;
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
const rooms = () => [...new Set([...Object.keys(ROOMS), ...muebles().map((m) => m.room).filter(Boolean)])];
const pathM = (m, hId) => [m.room, short(m), cellsOf(m).length > 1 && cellsOf(m).find((c) => c.id === hId)?.n].filter(Boolean).join(' › ');

// ---------- Cosas ----------
const mine = () => store.all('cosas');
const theirs = () => globalThis.__shared?.list('cosas') || [];
const all = () => [...mine(), ...theirs()];
// El sitio en palabras: el del mueble, si existe; si no, lo último que se sabía
const placeOf = (r) => { const m = !r.sp && muebleOf(r.mId); return m ? pathM(m, r.hId) : r.place || ''; };
globalThis.__placeOf = placeOf;
// Si el sitio escrito coincide con un hueco mío, se enlaza con él
function linkOf(place) { for (const m of muebles()) for (const c of cellsOf(m)) if (norm(pathM(m, c.id)) === norm(place)) return { mId: m.id, hId: c.id }; return { mId: '', hId: '' }; }
globalThis.__linkPlace = linkOf;
const inside = (mId, hId) => mine().filter((r) => r.mId === mId && (!hId || r.hId === hId));
const other = (r) => !!r.bid && r.bid !== store.settings.pid; // la apuntó otra persona
const whoWith = (r) => (r.sp ? r.con : r.shareId && m_share.spaceById(r.shareId) ? m_share.whoOf(r.shareId) : '');
// Al cambiar un mueble, lo que hay dentro va con él (y quien lo ve compartido, también)
const resync = (mId) => inside(mId).forEach((r) => { const p = placeOf(r); if (p !== r.place) store.patch('cosas', r.id, { place: p }); });

// Cuándo preguntar lo que se dejó a medias: una hora antes de acabar el día o, si ya es tarde, al empezar el siguiente
function askTime() {
  const s = store.settings, a = toMin(s.dayStart || '08:00'); let z = toMin(s.dayEnd || '23:00'); if (z <= a) z += 1440;
  const d0 = at(today(), '00:00'), last = d0 + (z - 60) * 60000;
  if (nowMin() < a) return d0 + a * 60000;
  return Date.now() < last ? last : at(addDays(today(), 1), s.dayStart || '08:00');
}
const pending = () => mine().filter((r) => r.todo).sort((x, y) => (x.askAt || 0) - (y.askAt || 0));
const dueAsk = () => (on() ? pending().filter((r) => (r.askAt || 0) <= Date.now()) : []);
const dueRemind = () => (on() ? mine().filter((r) => r.remind && r.remind <= today() && r.remindOk !== r.remind) : []);

// ---------- Buscar: sin tildes, con plurales, erratas y palabras parecidas ----------
const STOP = new Set('donde puse esta estan estaba el la los las mi mis tu tus un una unos unas de del al en que hay lo le y o a por para con he guarde guardado guardada puesto deje tengo busco no encuentro cosa cosas'.split(' '));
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
const key = (q) => { const l = words(q), k = l.filter((w) => !STOP.has(w)); return k.length ? k : l; };
function find(q) {
  const ts = key(q); if (!ts.length) return { direct: [], similar: [] };
  const direct = [], similar = [];
  for (const r of all()) {
    const F = [[words(r.title), 5], [words((r.aka || []).join(' ')), 4], [words(r.first), 2], [words(placeOf(r)), 2], [words(r.notes), 1]];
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
function drawing(m, { sel = '', act = 'dp.cell', count = null } = {}) {
  return `<div class="dp-f k-${m.kind}">${(m.rows || []).map((r) => `<div class="dp-r">${r.cells.map((c) => { const n = count ? count(c.id) : 0; return `<button type="button" class="dp-c t-${r.t} ${sel === c.id ? 'on' : ''}" aria-pressed="${sel === c.id}" data-act="${act}" data-h="${c.id}"><span>${esc(c.n || 'Sin nombre')}</span>${n ? `<small>${plural(n, 'cosa', 'cosas')}</small>` : ''}</button>`; }).join('')}</div>`).join('')}</div>`;
}
const mini = (m) => `<span class="dp-f mini k-${m.kind}" aria-hidden="true">${(m.rows || []).slice(0, 6).map((r) => `<span class="dp-r">${r.cells.map((c) => `<i class="dp-c t-${r.t} ${inside(m.id, c.id).length ? 'has' : ''}"></i>`).join('')}</span>`).join('')}</span>`;

// ---------- Elegir el sitio: los últimos, un mueble o escribirlo ----------
const spotOf = (r) => ({ mId: r.mId || '', hId: r.hId || '', place: r.mId ? '' : r.place || '', open: r.mId || '', room: '' });
const hasSpot = (s) => !!(s.mId || clean(s.place));
const spotText = (s) => { const m = muebleOf(s.mId); return m ? pathM(m, s.hId) : clean(s.place, 160); };
const spotData = (s) => (muebleOf(s.mId) ? { mId: s.mId, hId: s.hId, place: spotText(s) } : { place: cap(clean(s.place, 160)), ...linkOf(s.place) });
function recentSpots(skip) {
  const seen = new Set(), out = [];
  for (const r of all().filter((x) => !x.todo && placeOf(x)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))) {
    const p = placeOf(r); if (seen.has(p) || p === skip) continue; seen.add(p);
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
      <div data-save hidden><div data-spot>${spotHTML(st.spot)}</div><details class="dp-more" ${st.moreOpen ? 'open' : ''}><summary>Más detalles</summary>${moreFields(st.more || {})}</details></div>`,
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
      if (act === 'dp.see') { const m = st.miss, r = getAny(el.dataset.id, el.dataset.s); closeSheet(); if (r) see(r, m); return true; }
      if (act === 'dp.later') {
        const title = clean(form.querySelector('#dp-q').value); if (!title) { toast('Escribe al menos qué es.'); return true; }
        const askAt = askTime(); stash(); store.put('cosas', { title, ...st.more, ...spotData(st.spot), todo: true, askAt, createdAt: Date.now() }); draft = null; closeSheet();
        toast(`Apuntado. ${askAt > at(addDays(today(), 1), '00:00') - 1 ? 'Mañana por la mañana' : new Date(askAt).getHours() < 12 ? 'Por la mañana' : 'Esta noche'} te pregunto dónde está.`, { emoji: '🌙' }); return true;
      }
      return spotAct(act, el, st.spot, () => spotNow(), () => { quick(st); });
    },
    onSubmit(o) {
      const title = clean(o.title); if (!title) { toast('Escribe qué es.'); return false; }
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
  const facts = [whoWith(r) && `Con ${esc(whoWith(r))}`, r.seenOn ? `Comprobado: ${relDay(r.seenOn).toLowerCase()}` : r.createdAt && !r.sp ? `Guardado: ${relDay(new Date(r.createdAt).toLocaleDateString('sv')).toLowerCase()}` : '', r.prev && `Antes: ${esc(r.prev)}`, r.remind && r.remindOk !== r.remind && `Te lo recuerdo el ${fmtShort(r.remind)}`, r.aka?.length && `También: ${esc(r.aka.join(', '))}`].filter(Boolean);
  openSheet({
    title: r.title, size: 'compact',
    body: `<p class="dp-at big">${svg('pin')}<span>${esc(p || 'Sin sitio apuntado')}</span></p>${m ? drawing(m, { sel: r.hId, act: 'dp.none' }) : ''}
      ${asks ? `<div class="hint-card dp-also"><p>¿También lo llamas «${esc(miss)}»?</p><div class="quick-row"><button type="button" class="btn soft sm" data-act="dp.also">Sí</button><button type="button" class="btn ghost sm" data-act="dp.noalso">No</button></div></div>` : ''}
      ${facts.length ? `<p class="muted small dp-facts">${facts.map((x) => `<span>${x}</span>`).join('')}</p>` : ''}${r.notes ? `<p class="gt-note">${esc(r.notes)}</p>` : ''}`,
    footer: can ? `<button type="button" class="btn ghost" data-act="dp.edit1">Editar</button><button type="button" class="btn soft" data-act="dp.still">Sigue ahí</button><button type="button" class="btn primary" data-act="dp.moved">Lo he movido</button>` : '',
    onAction(act, el) {
      if (act === 'dp.none') return true;
      if (act === 'dp.also') { store.patch('cosas', r.id, { aka: [...(r.aka || []), miss].slice(0, 12) }); el.closest('.dp-also').remove(); toast(`Hecho. Si buscas «${miss}», también sale.`); return true; }
      if (act === 'dp.noalso') { el.closest('.dp-also').remove(); return true; }
      if (act === 'dp.still') { if (!r.sp) store.patch('cosas', r.id, { seenOn: today() }); closeSheet(); toast('Perfecto. Ahí sigue.', { emoji: '📍' }); return true; }
      if (act === 'dp.moved') { closeSheet(); setTimeout(() => move(r), 40); return true; }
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
    onSubmit(o) { if (!hasSpot(s) && !r.todo) { toast('Falta el sitio: elige uno o escríbelo.'); return false; } return onSave(o, spotData(s)); },
  });
}
function move(r) {
  const p = placeOf(r);
  spotSheet({ title: `¿Dónde está ahora?`, r, s: { ...spotOf({}), open: '' }, before: `<p class="muted">${esc(r.title)}${p ? ` · Estaba en ${esc(p)}` : ''}</p>`,
    onSave(o, d) {
      if (r.sp) save(r, { place: d.place, todo: false }); else { const snap = store.snapshot('cosas', r.id); store.patch('cosas', r.id, { ...d, todo: false, seenOn: today(), ...(p && p !== d.place ? { prev: p } : {}) }); toast(`Apuntado: ${d.place}.`, { emoji: '📍', undo: () => store.restore('cosas', snap) }); return true; }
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
    onSave(o, d) { const title = clean(o.title); if (!title) return false; const p = placeOf(r); store.patch('cosas', r.id, { title, ...readMore(o), ...d, ...(hasSpot(spotOf(d)) ? { todo: false } : {}), ...(p && d.place && p !== d.place ? { prev: p } : {}) }); toast('Cambios guardados.'); return true; } });
}
function complete(r) {
  spotSheet({ title: `¿Dónde está «${r.title}»?`, r, s: spotOf(r), more: true, after: (x) => `<details class="dp-more"><summary>Más detalles</summary>${moreFields(x)}</details>`, footer: delBtn('Ya no hace falta'), onAct: del,
    onSave(o, d) { if (!d.place) { toast('Falta el sitio: elige uno o escríbelo.'); return false; } store.patch('cosas', r.id, { ...readMore(o), ...d, todo: false }); toast(`Guardado: ${d.place}.`, { emoji: '📍' }); return true; } });
}

// ---------- Crear o cambiar un mueble ----------
const TYPES = [['cajon', '+ Cajón', ['Cajón nuevo']], ['puerta', '+ Puertas', ['Puerta izquierda', 'Puerta derecha']], ['balda', '+ Balda', ['Balda nueva']], ['caja', '+ Caja', ['Caja nueva']]];
function muebleEditor(m = null, { back = null } = {}) {
  const st = m ? { ...m, rows: structuredClone(m.rows || []) } : { kind: '', room: '', name: '', label: '', rows: [] };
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
  l.forEach((r) => store.patch('cosas', r.id, { place: placeOf(r), mId: '', hId: '' }));
  store.del('muebles', m.id); if (location.hash.startsWith('#/donde/')) location.hash = '#/donde';
  toast('Mueble quitado.', { undo: () => { store.restore('muebles', sm); snaps.forEach((s) => store.restore('cosas', s)); } });
}

// ---------- Pantallas ----------
const openBtn = () => (on() ? `<button type="button" class="dp-open" data-act="dp.open">${svg('lupa')}<span><strong>${name()}</strong><small>${globalThis.__skin() === 'clasica' ? 'Buscar o guardar algo' : '¿Dónde puse…? Buscar o guardar algo'}</small></span></button>` : '');
const askRow = (r) => row(r, `<button type="button" class="btn soft sm" data-act="dp.done" data-id="${r.id}">Completar</button>`);
const remRow = (r) => `<div class="row"><button type="button" class="row-main" data-act="dp.see" data-id="${r.id}"><span class="row-title">${esc(r.title)}</span><span class="row-meta">${esc(placeOf(r) || 'Sin sitio apuntado')}</span></button><button type="button" class="btn soft sm" data-act="dp.seen" data-id="${r.id}">Visto</button></div>`;
// En Hoy: lo que ya toca preguntar, arriba; lo demás, en su sitio de la lista
function todayTop() { const l = dueAsk(); return l.length ? `<section class="block dp-ask"><h3 class="section-title">¿Dónde lo pusiste?</h3><div class="list">${l.map(askRow).join('')}</div></section>` : ''; }
function todayCard() {
  if (!on()) return '';
  const l = pending().filter((r) => (r.askAt || 0) > Date.now()), m = dueRemind(); if (!l.length && !m.length) return '';
  return `${m.length ? `<section class="block"><h3 class="section-title">Lo tienes guardado para hoy</h3><div class="list">${m.map(remRow).join('')}</div></section>` : ''}${l.length ? `<section class="block"><h3 class="section-title">Falta decir dónde está</h3><div class="list">${l.map(askRow).join('')}</div></section>` : ''}`;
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
const View = {
  title: '¿Dónde puse…?',
  render({ params }) {
    if (!cfg().visto) setTimeout(() => setCfg({ visto: true }), 0);
    const m = params[0] && muebleOf(params[0]); if (m) return muebleView(m);
    const ms = muebles(), l = all().filter((r) => !r.todo), ask = pending(), byRoom = [...new Set(ms.map((x) => x.room || ''))].sort((a, b) => (a === '') - (b === ''));
    const last = l.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 5), out = l.filter((r) => r.sp || !muebleOf(r.mId)), abc = l.slice().sort((a, b) => a.title.localeCompare(b.title, 'es'));
    const soon = mine().filter((r) => r.remind && r.remind > today()).sort((a, b) => a.remind.localeCompare(b.remind));
    return `<header class="page-head"><div><h1>${icon('donde')} ${name()}</h1></div><button type="button" class="btn soft sm" data-act="dp.mnew">+ Mueble</button></header>
      <button type="button" class="dp-open" data-act="dp.open">${svg('lupa')}<span><strong>Buscar o guardar algo</strong><small>Pasaporte, pilas, un regalo…</small></span></button>
      ${ask.length ? `<section class="block"><h3 class="section-title">Falta decir dónde está</h3><div class="list">${ask.map(askRow).join('')}</div></section>` : ''}
      ${!l.length && !ms.length && !ask.length ? empty('🔎', 'Para lo que guardas muy bien y luego no aparece. Apunta una cosa o empieza por dibujar un mueble.', '<button type="button" class="btn soft" data-act="dp.mnew">Crear mi primer mueble</button>') : ''}
      ${last.length ? `<section class="block"><h3 class="section-title">Lo último</h3><div class="list">${last.map((r) => row(r)).join('')}</div></section>` : ''}
      ${byRoom.map((rm) => `<section class="block"><div class="section-head"><h3 class="section-title">${esc(rm || 'Otros sitios')}</h3>${rm ? `<button type="button" class="icon-btn sm" data-act="dp.rroom" data-v="${esc(rm)}" aria-label="Cambiar el nombre de ${esc(rm)}">${svg('edit')}</button>` : ''}</div><div class="dp-tiles">${ms.filter((x) => (x.room || '') === rm).map(tile).join('')}</div></section>`).join('')}
      ${l.length && !ms.length ? '<button type="button" class="btn soft wide" data-act="dp.mnew">Dibujar un mueble</button>' : ''}
      ${out.length && ms.length ? `<section class="block"><h3 class="section-title">Fuera de tus muebles</h3><div class="list">${out.slice(0, 8).map((r) => row(r)).join('')}</div></section>` : ''}
      ${soon.length ? `<section class="block"><h3 class="section-title">Te lo recordaré</h3><div class="list">${soon.map((r) => row(r, `<span class="small muted">${esc(fmtShort(r.remind))}</span>`)).join('')}</div></section>` : ''}
      ${abc.length > 5 ? `<details class="card"><summary>Todo lo guardado (${abc.length})</summary><div class="list">${abc.map((r) => row(r)).join('')}</div></details>` : ''}`;
  },
};
window.addEventListener('hashchange', () => { picked = ''; });

const again = () => store.emit({ ui: true });
reg({
  'dp.open'() { quick(); },
  'dp.see'(el) { const r = getAny(el.dataset.id, el.dataset.s); if (r) see(r); },
  'dp.done'(el) { const r = store.get('cosas', el.dataset.id); if (r) complete(r); },
  'dp.seen'(el) { const r = store.get('cosas', el.dataset.id); if (!r) return; const snap = store.snapshot('cosas', r.id); store.patch('cosas', r.id, { remindOk: r.remind }); toast('Visto. Sigue guardado.', { undo: () => store.restore('cosas', snap) }); },
  'dp.mnew'() { muebleEditor(null, { back: (m) => { if (m) location.hash = `#/donde/${m.id}`; } }); },
  'dp.medit'(el) { const m = muebleOf(el.dataset.id); if (m) muebleEditor(m); },
  'dp.pick'(el) { picked = picked === el.dataset.h ? '' : el.dataset.h; again(); },
  'dp.here'(el) { const { m, h } = el.dataset; quick(null, { mId: h ? m : '', hId: h, place: '', open: m, room: muebleOf(m)?.room || 'Otros sitios' }); },
  'dp.rroom'(el) {
    const old = el.dataset.v;
    openSheet({ title: 'Habitación', size: 'compact', body: field('Nombre', `<input name="name" maxlength="40" required value="${esc(old)}" autofocus>`, 'Cambia en todos los muebles que están ahí.'),
      onSubmit(o) { const n = clean(o.name, 40); if (!n) return false; muebles().filter((m) => m.room === old).forEach((m) => { store.patch('muebles', m.id, { room: n }); resync(m.id); }); return true; } });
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
  return out;
};
globalThis.__find = {
  btn: openBtn, top: todayTop, card: todayCard, offer, due: () => dueAsk().length,
  line: () => { const n = all().filter((r) => !r.todo).length; return n ? plural(n, 'cosa apuntada', 'cosas apuntadas') : 'Lo que guardas muy bien'; },
  items: (d) => (on() ? mine().filter((r) => r.remind === d).map((r) => ({ key: `dp-${r.id}`, kind: 'cosa', title: `Lo tienes guardado: ${r.title}`, time: null, duration: null, important: false, done: r.remindOk === r.remind, ref: r, emoji: '🔎' })) : []),
};
return { View, find, on, quick };
})();
