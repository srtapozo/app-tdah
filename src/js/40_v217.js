const m_v217 = (() => {
const { store } = m_store;
const { esc, today, norm, num } = m_utils;
const { actions, reg, regSubmit, openSheet, closeSheet, toast, field, chips, confirmSheet } = m_ui;
const { newTask, inboxTasks, addToShopping, guessSection, hlogId } = m_core;
globalThis.__more = (q, add) => {
  const re = /^\s*(\d+(?:[.,]\d+)?)\s*(.*)$/, a = String(q || '').match(re), b = String(add || '1').match(re);
  if (!q) return String(add || '2');
  if (a && b && (!add || a[2].trim() === b[2].trim())) return `${Number(a[1].replace(',', '.')) + Number(b[1].replace(',', '.'))} ${a[2]}`.trim();
  return `${q} + ${add || 1}`;
};
const same = (coll, name, f = () => true) => store.all(coll, (x) => norm(x.name) === norm(name) && f(x))[0];
regSubmit({
  async 'shop.add'(o, form) {
    if (!o.name) return;
    form.reset();
    const to = globalThis.__shared.destOf('shopping'), size = m_envase.read(o); // en la lista de los dos o solo en la mía
    if (o.store && (o.price || size)) globalThis.__shopLearn(o.name, { store: o.store, ...(o.price ? { price: o.price } : {}), ...(size ? { size } : {}) });
    if (to) { globalThis.__shared.add(to, 'shopping', { name: o.name, price: o.price || '', store: o.store || '', size }); return; }
    const d = same('shopping', o.name, (x) => !x.bought);
    if (d) { const q = globalThis.__more(d.qty); store.patch('shopping', d.id, { qty: q, price: globalThis.__total(globalThis.__one(d.price, d.qty), q) }); toast('Ya estaba en la lista: he sumado uno.'); return; }
    if (same('pantry', o.name) && !(await confirmSheet(`Ya tienes «${o.name}» en la despensa. ¿Lo apunto igualmente?`, { ok: 'Apuntar' }))) return;
    addToShopping(o.name, { price: o.price, store: o.store, size });
  },
  'pantry.add'(o, form) {
    if (!o.name) return;
    const qty = o.qty ? `${o.qty} ${o.unit || ''}`.trim() : '', d = same('pantry', o.name, (x) => !x.loc || x.loc === o.loc), sec = guessSection(o.name);
    const extra = { ...(o.price ? { price: o.price } : {}), ...(o.store ? { store: o.store } : {}), ...(o.expiry ? { expiry: o.expiry } : {}) }, to = globalThis.__shared.destOf('pantry');
    if (to) { globalThis.__shared.add(to, 'pantry', { name: o.name, qty, section: sec, loc: o.loc, ...extra }); form.reset(); return; }
    if (d) { store.patch('pantry', d.id, { ...extra, qty: globalThis.__more(d.qty, qty) }); toast('Ya estaba en la despensa: he sumado la cantidad.'); }
    else store.put('pantry', { name: o.name, qty, expiry: null, section: sec, loc: o.loc, addedAt: today(), ...extra });
    form.reset();
  },
});
reg({ 'pantry.edit'(el) {
  const p = store.get('pantry', el.dataset.id); if (!p) return;
  const f = (l, n, t = 'text') => field(l, `<input type="${t}" name="${n}" value="${esc(p[n] || '')}">`);
  openSheet({ title: 'Editar producto', submit: 'Guardar', body: f('Nombre', 'name') + f('Cantidad', 'qty') + f('Precio (€)', 'price') + m_envase.fields(p.size || '') + f('Supermercado', 'store') + f('Caducidad', 'expiry', 'date'),
    onOpen: m_envase.live,
    onSubmit({ sizeN, sizeU, ...o }) { if (!o.name) return false; const size = m_envase.read({ sizeN, sizeU }); store.patch('pantry', p.id, { ...o, size, expiry: o.expiry || null }); if (o.store && num(o.price)) globalThis.__shopLearn(o.name, { store: o.store, price: o.price, size }); } });
} });

// Bandeja espacial: el cinturón va arriba en la página de la Bandeja. Las 8 primeras ideas giran; todas salen además en la lista
globalThis.__belt = (l) => {
  const rocks = l.slice(0, 8).map((t, i, a) => { const g = (i / a.length) * 2 * Math.PI - 2.4, full = m_semillero.word(t), name = full.length > 14 ? `${full.slice(0, 13)}…` : full;
    return `<button type="button" class="sp-ast" style="left:${(50 + 39 * Math.cos(g)).toFixed(1)}%;top:${(48 + 36 * Math.sin(g)).toFixed(1)}%" data-act="ibx.pick" data-id="${t.id}" aria-label="${esc(t.title)}"><span class="sp-up"><i class="sp-rock"></i><small>${esc(name)}</small></span></button>`; }).join('');
  return `<section class="sp-belt" aria-label="Tus ideas, en el cinturón de asteroides"><div class="sp-radar">${m_espacio.nave({ ang: 28 })}${rocks}</div><div class="sp-pick" aria-live="polite"><p class="small">${l.length ? 'Toca un asteroide' : 'Cinturón despejado'}</p></div></section>`;
};
reg({
  'ibx.pick'(el) {
    const box = el.closest('.sp-belt'), t = store.get('tasks', el.dataset.id); if (!t) return;
    box.querySelectorAll('.sp-ast').forEach((x) => x.classList.toggle('on', x === el));
    box.querySelector('.sp-radar').classList.add('paused');
    box.querySelector('.sp-pick').innerHTML = `<p><b>${esc(t.title)}</b></p><button type="button" class="btn primary sm" data-act="ibx.today" data-id="${t.id}">Traer a órbita</button> <button type="button" class="btn ghost sm" data-act="task.edit" data-id="${t.id}">Editar</button> <button type="button" class="btn ghost sm" data-act="inbox.more" data-id="${t.id}">Más</button><div class="sp-kw"><input name="kwedit" maxlength="14" value="${esc(m_semillero.word(t))}" placeholder="Palabra clave" aria-label="Palabra clave de esta idea"><button type="button" class="btn soft sm" data-act="ibx.kw" data-id="${t.id}">Guardar</button></div>`;
  },
  'ibx.kw'(el) { store.patch('tasks', el.dataset.id, { kw: el.closest('.sp-kw').querySelector('input').value.trim() }); },
  // El asteroide viaja hasta la nave y la idea pasa a hoy
  'ibx.today'(el) {
    const id = el.dataset.id, r = document.querySelector(`.sp-ast[data-id="${id}"]`), go = () => { store.patch('tasks', id, { date: today() }); toast('En órbita: la tienes en Hoy.', { emoji: '🚀' }); };
    el.disabled = true; if (!r) { go(); return; }
    r.style.left = r.style.top = '50%'; r.classList.add('sp-go'); setTimeout(go, 700);
  },
});

// Notas de una tarea
globalThis.__noteLink = (t) => {
  const ids = [...new Set([...(t?.noteIds || []), ...(t ? store.all('notes', (n) => n.taskId === t.id).map((n) => n.id) : [])])];
  return `<input type="hidden" name="noteIds" value="${ids.join(',')}"><button type="button" class="btn soft" data-act="nl.open">📓 Relacionar con una nota (<span data-nl-n>${ids.length}</span>)</button>`;
};
reg({ 'nl.open'(el) {
  const form = el.closest('form'), hid = form.querySelector('[name=noteIds]'), sel = new Set(hid.value.split(',').filter(Boolean));
  const box = document.createElement('div'); box.id = 'gx-ask';
  box.innerHTML = `<div class="gx-card"><h3>Cuaderno</h3><input type="search" placeholder="Buscar por título" aria-label="Buscar nota">${store.all('notes').map((n) => `<label class="check-line"><input type="checkbox" value="${n.id}" ${sel.has(n.id) ? 'checked' : ''}> <span>${esc(n.title || 'Sin título')}</span></label>`).join('') || '<p class="muted">Aún no tienes notas.</p>'}<button type="button" class="btn primary wide">Listo</button></div>`;
  box.querySelector('[type=search]').addEventListener('input', (e) => box.querySelectorAll('label').forEach((l) => { l.hidden = !norm(l.textContent).includes(norm(e.target.value)); }));
  box.querySelector('button').addEventListener('click', () => { const v = [...box.querySelectorAll(':checked')].map((i) => i.value); hid.value = v.join(','); el.querySelector('[data-nl-n]').textContent = v.length; box.remove(); });
  document.body.appendChild(box);
} });

// ¿Te lo has tomado todo?
const prevLog = actions['health.log'];
reg({ 'health.log'(el) {
  const { hid, time } = el.dataset, id = hlogId(hid, el.dataset.date || today(), time), was = !!store.get('hlog', id), h = store.get('health', hid);
  prevLog(el);
  globalThis.__dose?.(hid, el.dataset.date || today(), time);
  if (was || h?.kind !== 'medicacion') return;
  askDose(h, el.dataset.date || today(), time);
} });
// Si la medicación tiene más horas ese día, pregunta una sola vez si son la misma toma o tomas distintas
function askDose(h, d, time) {
  const id = hlogId(h.id, d, time), before = m_core.doseLogs(h, d).filter((l) => l.id !== id), one = h.one === true;
  const meds = one && before.length ? m_core.doseLeft(h, before) : h.meds?.length ? h.meds : [h.title], more = m_core.doseTimes(h).filter((t) => t !== time && !before.some((l) => l.time === t));
  if (!meds.length) return;
  const ask = h.one == null && more.length > 0;
  openSheet({ title: '¿Te lo has tomado todo?', submit: 'Guardar', body: `<p class="muted">Desmarca lo que te haya faltado.</p>${meds.map((m) => `<label class="check-line"><input type="checkbox" name="took[]" value="${esc(m)}" checked> <span>${esc(m)}</span></label>`).join('')}${ask ? field(`También tienes puesta ${more.length > 1 ? 'las' : more[0].startsWith('01') ? 'la' : 'las'} ${more.length > 1 ? `${more.slice(0, -1).join(', ')} y ${more[more.length - 1]}` : more[0]}. ¿Qué ${more.length > 1 ? 'son' : 'es'}?`, chips('one', [{ v: '1', l: 'La misma toma: no me avises más' }, { v: '0', l: more.length > 1 ? 'Otras tomas: avísame también' : 'Otra toma: avísame también' }], '')) + '<p class="muted small">Cuando elijas, no te lo pregunto más. Se cambia al editarla en Salud.</p>' : ''}`,
    onSubmit(o) {
      const missed = meds.filter((m) => !(o.took || []).includes(m)); store.put('hlog', { id, done: true, missed });
      if (ask && o.one) store.patch('health', h.id, { one: o.one === '1' });
      const h2 = store.get('health', h.id), next = m_core.doseTimes(h2).filter((t) => t > time);
      globalThis.__dose?.(h.id, d, time);
      if (h2.one === true && next.length && d === today()) toast(missed.length ? `Apuntado. Te recuerdo lo que falta a las ${next[0]}.` : 'Apuntado. Hoy ya no te lo recuerdo más.', { emoji: '💚' });
      else toast(missed.length ? 'Apuntado lo que ha faltado.' : 'Apuntado. Bien por cuidarte.', { emoji: '💚' });
    } });
}
globalThis.__askDose = askDose;

// Spotify: fuera de la pantalla para que no se corte al cambiar
function player() {
  document.getElementById('spot')?.remove();
  const src = store.getLocal('spotify', ''); if (!src) return;
  const d = document.createElement('div'); d.id = 'spot';
  d.style.cssText = 'position:fixed;left:8px;right:90px;bottom:calc(var(--nav-h) + 8px + var(--safe-b));z-index:19;display:flex;gap:4px;max-width:520px';
  d.innerHTML = `<iframe src="${esc(src)}" height="80" style="flex:1;min-width:0;border:0;border-radius:12px" allow="autoplay; encrypted-media" title="Spotify"></iframe><button type="button" class="icon-btn sm" data-act="spot.off" aria-label="Quitar reproductor">✕</button>`;
  document.body.appendChild(d);
}
reg({
  'spot.off'() { store.setLocal('spotify', undefined); player(); },
  'spot.set'() {
    openSheet({ title: 'Lista de Spotify', submit: 'Poner', body: field('Pega el enlace de Spotify', '<input name="url" placeholder="https://open.spotify.com/playlist/…">'),
      onSubmit(o) { const m = String(o.url).match(/(playlist|album|track|show|episode)[/:]([A-Za-z0-9]+)/); if (!m) { toast('Ese enlace no me vale.'); return false; } store.setLocal('spotify', `https://open.spotify.com/embed/${m[1]}/${m[2]}`); player(); } });
  },
});
player();
return {};
})();

