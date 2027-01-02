// ===== V3.5 · ¿LA VEMOS? (elegir película entre los dos) =====
// Las películas pendientes de lo compartido, una a una: «Me apetece» o «Ahora no». Salen las que apetecen a los dos.
// Al espacio solo viajan los síes (`votos/<peli>-<o|g>`). Un «ahora no» no sale nunca de mis datos (`settings.vemos.no`) y vale solo para esa ronda (V3.6):
// ese día y con ese filtro. Si luego se elige su género, vuelve a salir; al día siguiente, también.
const m_vemos = (() => {
const { store } = m_store;
const { esc, today } = m_utils;
const { reg, regChange, toast } = m_ui;
const { svg } = m_icons;
const gx = () => window.__gx;
const set = () => store.settings.vemos || {}, save = (p) => store.setSettings({ vemos: { ...set(), ...p } });
const ui = { sid: '', gen: new Set(), info: {}, last: '' };

// Espacios donde se comparte el ocio
const spaces = () => (gx()?.spaces() || []).filter((sp) => m_share.flagOn(sp, 'leisure'));
const space = () => { const l = spaces(); return l.find((s) => s.sid === ui.sid) || l[0] || null; };
const role = (sp) => (sp.role === 'owner' ? 'o' : sp.role === 'editor' ? 'g' : '');
const VIS = ['peli', 'serie', 'anime'];
const items = (sp) => (sp.role === 'owner' ? store.all('media') : gx().listOf(sp.sid, 'media')).filter((m) => (set().all ? VIS.includes(m.type) : m.type === 'peli') && m.status !== 'encurso' && m.status !== 'visto');
const yes = (sp, r) => new Set(gx().listOf(sp.sid, 'votos').filter((v) => v.id.endsWith(`-${r}`)).map((v) => v.m));
// { peli: { d: día, g: [filtros con los que dije que no] } }
const key = () => [...ui.gen].sort().join('+');
const noes = () => Object.fromEntries(Object.entries(set().no || {}).filter(([, x]) => x?.d === today() && Array.isArray(x.g)));
const noNow = (k = key()) => Object.fromEntries(Object.entries(noes()).filter(([, x]) => x.g.includes(k)));
const has = (m, g) => (g === 'romcom' ? ['romance', 'comedia'].every((x) => m.gen?.includes(x)) : m.gen?.includes(g));
const fits = (m) => !ui.gen.size || [...ui.gen].some((g) => has(m, g));
// Cada día en otro orden, pero el mismo todo el día
const seed = (t) => { let h = 7; for (const c of t + today()) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
function state(sp, k) {
  const all = items(sp), r = role(sp), mine = r ? yes(sp, r) : new Set(), other = yes(sp, r === 'o' ? 'g' : 'o'), no = noNow(k);
  return { all, mine, no, deck: r ? all.filter((m) => !mine.has(m.id) && !no[m.id]).sort((a, b) => seed(a.id) - seed(b.id)) : [], both: all.filter((m) => (r ? mine.has(m.id) : yes(sp, 'o').has(m.id)) && other.has(m.id)) };
}
const tonight = (sp) => { const v = gx().listOf(sp.sid, 'votos').find((x) => x.id === 'hoy'); return v?.d === today() ? items(sp).find((m) => m.id === v.m) || null : null; };

// La puerta, en «Mi lista». Solo si hay con quién y algo que elegir
function door() {
  const sp = space(); if (!sp) return '';
  const s = state(sp, ''); if (!s.all.length) return '';
  const now = tonight(sp);
  return `<a class="card vm-door" href="#/ocio/vemos"><span class="vm-pop" aria-hidden="true">🍿</span><span class="row-main"><strong>¿La vemos?</strong><span class="small muted">${now ? `Hoy toca: ${esc(now.title)}` : [s.both.length && `Coincidís en ${s.both.length}`, s.deck.length && `${s.deck.length} por mirar`].filter(Boolean).join(' · ') || `Elegid película con ${esc(m_share.whoOf(sp.sid))}`}</span></span>${svg('right')}</a>`;
}

const mins = (m) => (Number(m.total) > 0 ? m_fichas.hm(Math.round(Number(String(m.total).replace(',', '.')) * 60)) : '');
const meta = (m) => [m.year, mins(m), m.platform].filter(Boolean).map((x) => esc(String(x))).join(' · ');
const tags = (m) => (m.gen?.length ? `<p class="vm-tags">${m.gen.slice(0, 4).map((g) => `<span>${m_fichas.GEN[g]}</span>`).join('')}</p>` : '');
function genres(list) {
  const on = ['romcom', ...Object.keys(m_fichas.GEN)].filter((g) => list.some((m) => has(m, g)));
  ui.gen.forEach((g) => { if (!on.includes(g)) ui.gen.delete(g); });
  if (!on.length) return '';
  on.sort((a, b) => ui.gen.has(b) - ui.gen.has(a)); // lo elegido, a la vista
  return `<div class="chips vm-gen" role="group" aria-label="Género"><button type="button" class="chip-btn ${ui.gen.size ? '' : 'on'}" aria-pressed="${!ui.gen.size}" data-act="vm.gen" data-v="">Todo</button>${on.map((g) => `<button type="button" class="chip-btn ${ui.gen.has(g) ? 'on' : ''}" aria-pressed="${ui.gen.has(g)}" data-act="vm.gen" data-v="${g}">${g === 'romcom' ? 'Romcom' : m_fichas.GEN[g]}</button>`).join('')}</div>`;
}
function cardHtml(m, n) {
  const i = ui.info[m.id];
  return `<article class="card vm-card" data-vm="${esc(m.id)}" aria-label="${esc(m.title)}">${m_fichas.cover(m, 'big')}<div class="vm-side"><h2>${esc(m.title)}</h2><p class="small muted">${meta(m)}</p>${tags(m)}
      ${i?.sinop ? `<p class="small vm-sin">${esc(i.sinop)}</p>` : m.src ? `<button type="button" class="btn ghost sm" data-act="vm.info" data-id="${esc(m.id)}" ${i?.busy ? 'disabled' : ''}>${i?.busy ? 'Mirando…' : i?.fail ? 'Ahora no puedo mirarlo' : 'De qué va'}</button>` : m.notes ? `<p class="small muted">${esc(m.notes)}</p>` : ''}</div>
      <span class="vm-mark si" aria-hidden="true">Me apetece</span><span class="vm-mark no" aria-hidden="true">Ahora no</span></article>
    <div class="vm-btns"><button type="button" class="btn soft" data-act="vm.no" data-id="${esc(m.id)}">${svg('x')} Ahora no</button><button type="button" class="btn primary" data-act="vm.si" data-id="${esc(m.id)}"><span aria-hidden="true">♥</span> Me apetece</button></div>
    <p class="small muted vm-n">${n > 1 ? `Quedan ${n}` : 'Es la última'}${ui.last ? ' · <button type="button" class="link" data-act="vm.back">Deshacer la anterior</button>' : ''}</p>`;
}
function view() {
  const sp = space(), head = `<header class="page-head"><div><p class="eyebrow"><a href="#/ocio">Ocio</a></p><h1>¿La vemos?</h1></div></header>`;
  if (!sp) return `${head}${m_ui.empty('🍿', 'Para elegir entre los dos, comparte tu ocio con alguien. Las películas pendientes saldrán aquí solas.', '<a class="btn primary" href="#/compartido">Ir a Compartido</a>')}`;
  const who = esc(m_share.whoOf(sp.sid)), s = state(sp), r = role(sp), deck = s.deck.filter(fits), both = s.both.filter(fits), now = tonight(sp), sps = spaces();
  setTimeout(() => { m_fichas.renew(); near(); }, 1200);
  const match = (m) => `<div class="row media-row">${m_fichas.cover(m)}<span class="row-main"><span class="row-title">${esc(m.title)}</span><span class="row-meta">${meta(m)}</span></span>${r ? `<button type="button" class="btn soft sm" data-act="vm.hoy" data-id="${esc(m.id)}">Esta</button>` : ''}</div>`;
  const mineL = s.all.filter((m) => s.mine.has(m.id) || s.no[m.id]);
  return `${head}<p class="muted vm-sub">Con ${who}. Solo veréis las que os apetezcan a los dos.</p>
    ${sps.length > 1 ? `<div class="chips">${sps.map((x) => `<button type="button" class="chip-btn ${x === sp ? 'on' : ''}" aria-pressed="${x === sp}" data-act="vm.sp" data-v="${x.sid}">Con ${esc(m_share.whoOf(x.sid))}</button>`).join('')}</div>` : ''}
    ${now ? `<section class="card vm-hoy"><p class="label">Hoy toca</p><div class="fi-now">${m_fichas.cover(now, 'big')}<div class="fi-side"><strong>${esc(now.title)}</strong><span class="small muted">${meta(now)}</span>${r ? `<div class="quick-row"><button type="button" class="btn primary sm" data-act="vm.vista" data-id="${esc(now.id)}">Ya la hemos visto</button><button type="button" class="btn ghost sm" data-act="vm.otra">Mejor otra</button></div>` : ''}</div></div></section>` : ''}
    ${s.all.length ? genres(s.all) : ''}
    ${!s.all.length ? m_ui.empty('🍿', `No hay ${set().all ? 'nada pendiente' : 'películas pendientes'} en lo compartido. Añadid las que os llamen y volved.`, '<a class="btn primary" href="#/ocio">Ir a la lista</a>')
      : deck.length ? `<section class="vm-deck">${cardHtml(deck[0], deck.length)}</section>`
      : r ? `<section class="card vm-fin"><h2>Ya las has mirado todas</h2><p class="muted">${both.length ? 'Abajo tenéis las que os apetecen a los dos.' : ui.gen.size ? 'De este género, de momento no coincidís. Probad con otro.' : `De momento no coincidís en ninguna. En cuanto ${who} mire las suyas, saldrán aquí.`}</p>${s.all.some((m) => s.no[m.id] && fits(m)) ? '<button type="button" class="btn soft" data-act="vm.ronda">Otra ronda</button>' : ''}</section>` : ''}
    ${both.length ? `<section class="block"><h3 class="section-title">Os apetecen a los dos <span class="muted small">(${both.length})</span></h3>${r && both.length > 1 ? '<button type="button" class="btn primary wide" data-act="vm.azar">🎲 Elegid por nosotros</button>' : ''}<div class="list">${both.map(match).join('')}</div></section>` : ''}
    ${r && mineL.length ? `<details class="card er-fold"><summary>Lo que he dicho yo (${mineL.length})</summary><div class="er-fold-in"><p class="small muted">Solo lo ves tú. Toca para cambiar de idea. «Ahora no» vale para este rato: vuelven si eliges su género, en otra ronda o mañana.</p><div class="list">${mineL.map((m) => `<div class="row mini"><span class="row-main"><span class="row-title">${esc(m.title)}</span></span><button type="button" class="btn ${s.mine.has(m.id) ? 'soft' : 'ghost'} sm" data-act="vm.flip" data-id="${esc(m.id)}" aria-label="${esc(m.title)}: ${s.mine.has(m.id) ? 'me apetece' : 'ahora no'}. Toca para cambiarlo">${s.mine.has(m.id) ? '♥ Me apetece' : 'Ahora no'}</button></div>`).join('')}</div></div></details>` : ''}
    <label class="toggle vm-all"><input type="checkbox" data-change="vm.all" ${set().all ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">También series y animes</span></label>
    ${m_fichas.credits(s.all)}`;
}

// ---------- Votar ----------
function vote(id, v) {
  const sp = space(), r = sp && role(sp); if (!r) return;
  const no = { ...noes() }, k = key(), said = no[id]?.g || []; delete no[id];
  const was = yes(sp, r).has(id);
  if (v === 0) no[id] = { d: today(), g: [...new Set([...said, k])].slice(0, 20) };
  if (v !== 1 && was) gx().putMoney(sp.sid, 'votos', `${id}-${r}`, { deleted: true });
  save({ no });
  if (v === 1) {
    gx().putMoney(sp.sid, 'votos', `${id}-${r}`, { m: id, d: today() });
    if (yes(sp, r === 'o' ? 'g' : 'o').has(id)) { const m = items(sp).find((x) => x.id === id); toast(`¡Os apetece a los dos! ${m?.title || ''}`, { emoji: '🍿' }); }
  }
}
function done(id, patch) {
  const sp = space(); if (!sp) return;
  if (sp.role === 'owner') store.patch('media', id, patch); else { const old = m_share.recOf(sp.sid, 'media', id); if (old) m_share.edit(sp.sid, 'media', id, { ...old, ...patch }); }
}
const pick = (id) => { const sp = space(); gx().putMoney(sp.sid, 'votos', 'hoy', id ? { m: id, d: today() } : { deleted: true }); if (id) document.getElementById('view')?.scrollIntoView({ block: 'start' }); };
reg({
  'vm.si'(el) { ui.last = el.dataset.id; vote(el.dataset.id, 1); },
  'vm.no'(el) { ui.last = el.dataset.id; vote(el.dataset.id, 0); },
  'vm.back'() { const id = ui.last; ui.last = ''; if (id) vote(id, null); },
  'vm.flip'(el) { const sp = space(), id = el.dataset.id; vote(id, yes(sp, role(sp)).has(id) ? 0 : 1); },
  'vm.gen'(el) { const g = el.dataset.v; if (!g) ui.gen.clear(); else if (ui.gen.has(g)) ui.gen.delete(g); else ui.gen.add(g); store.emit({ ui: true }); },
  'vm.sp'(el) { ui.sid = el.dataset.v; ui.last = ''; store.emit({ ui: true }); },
  'vm.ronda'() { const k = key(), no = noes(); ui.last = ''; save({ no: Object.fromEntries(Object.entries(no).map(([id, x]) => [id, { ...x, g: x.g.filter((g) => g !== k) }]).filter(([, x]) => x.g.length)) }); },
  'vm.hoy'(el) { pick(el.dataset.id); },
  'vm.azar'() { const l = state(space()).both.filter(fits), old = tonight(space())?.id, rest = l.filter((m) => m.id !== old), m = (rest.length ? rest : l)[Math.floor(Math.random() * (rest.length || l.length))]; if (!m) return; pick(m.id); toast(`Hoy toca: ${m.title}.`, { emoji: '🎲' }); },
  'vm.otra'() { pick(''); },
  'vm.vista'(el) {
    const id = el.dataset.id, sp = space(), m = items(sp).find((x) => x.id === id); if (!m) return;
    // La han visto los dos: se apunta con quién
    const W = globalThis.__ocio.withWho, x = sp.role === 'owner' ? m : { ...m, sp: sp.sid }, quien = W.read({ con: [m_share.whoOf(sp.sid), ...W.names(x)] }, x);
    done(id, { status: 'visto', endDate: today(), quien, ...(m.total ? { used: m.total } : {}) }); pick('');
    toast('¡Una menos! Podéis valorarla en la lista.', { emoji: '🎬', undo: () => { done(id, { status: 'pendiente', endDate: null, quien: m.quien || [], used: m.used || '' }); pick(id); } });
  },
  async 'vm.info'(el) {
    const id = el.dataset.id, m = items(space()).find((x) => x.id === id); if (!m?.src) return;
    ui.info[id] = { busy: true }; store.emit({ ui: true });
    try { const f = await m_fichas.detail(m.src); ui.info[id] = { sinop: f.sinop || 'No dice de qué va.' }; } catch { ui.info[id] = { fail: true }; }
    store.emit({ ui: true });
  },
});
regChange({ 'vm.all'(el) { save({ all: el.checked }); } });

// ---------- Deslizar ----------
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const c = e.target.closest?.('.vm-card'); if (!c || e.button || e.target.closest('button, a')) return;
  drag = { c, x: e.clientX, y: e.clientY, dx: 0, on: false };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (Math.abs(dy) > 14) drag = null; return; } drag.on = true; drag.c.classList.add('drag'); try { drag.c.setPointerCapture(e.pointerId); } catch {} }
  drag.dx = dx; drag.c.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`; drag.c.style.setProperty('--si', String(Math.max(0, Math.min(1, dx / 90)))); drag.c.style.setProperty('--no', String(Math.max(0, Math.min(1, -dx / 90))));
});
function drop(e) {
  if (!drag) return; const { c, dx, on } = drag; drag = null; if (!on) return;
  c.classList.remove('drag');
  if (e.type === 'pointerup' && Math.abs(dx) > 90 && c.isConnected) { const id = c.dataset.vm; ui.last = id; vote(id, dx > 0 ? 1 : 0); return; }
  c.style.transform = ''; c.style.setProperty('--si', '0'); c.style.setProperty('--no', '0');
}
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);

// Con la pantalla abierta, se mira más a menudo si la otra persona ha votado: tres minutos como mucho
let until = 0, timer = null;
function near() {
  if (!/^#\/ocio\/vemos/.test(location.hash) || timer) return;
  until = Date.now() + 180000;
  timer = setInterval(() => { if (Date.now() > until || !/^#\/ocio\/vemos/.test(location.hash)) { clearInterval(timer); timer = null; return; } if (!document.hidden && !drag) gx()?.soon(50); }, 8000);
}
return { door, view, state, space };
})();
