// ===== V2.4.7.0 · COMPARTIDO (lector / editor) =====
const m_share = (() => {
const { store } = m_store;
const { esc, today, uid, norm, fmtShort } = m_utils;
const { reg, regSubmit, regChange, openSheet, closeSheet, confirmSheet, toast, field, empty, toggle, tabs } = m_ui;
const { icon, svg } = m_icons;
const { nextChoreDate, guessSection, isOpen } = m_core;
const { apiBase, syncNow } = m_sync;

const ROLE = { owner: 'Lo creaste tú', editor: 'Puedes ver y cambiar', reader: 'Solo lectura' };
const spaces = () => (Array.isArray(store.settings.shares) ? store.settings.shares : []);
const spaceById = (sid) => spaces().find((s) => s.sid === sid);
const saveSpaces = (list) => store.setSettings({ shares: list });
const patchSpace = (sid, ch) => saveSpaces(spaces().map((s) => (s.sid === sid ? { ...s, ...ch } : s)));
const allCache = () => store.getLocal('shareCache', {});
const cacheOf = (sid) => ({ seq: 0, recs: {}, dirty: {}, error: '', ...(allCache()[sid] || {}) });
const putCache = (sid, c) => store.setLocal('shareCache', { ...allCache(), [sid]: c }, { silent: true });
const dropCache = (sid) => { const a = { ...allCache() }; delete a[sid]; store.setLocal('shareCache', a, { silent: true }); };

// ---------- Limpieza: lo que llega de otra persona se trata siempre como texto ----------
const str = (v, n = 200) => String(v ?? '').replace(/[<>"`]/g, '').slice(0, n);
const word = (v) => String(v ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 30);
// Quién creó cada cosa: un identificador al azar, el mismo en todos mis dispositivos
const pid = () => { if (!store.settings.pid) store.setSettings({ pid: uid() }); return store.settings.pid; };
const by = (r) => (r.bid ? { bid: word(r.bid), by: str(r.by, 30) } : {});
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const time = (v) => (/^\d{2}:\d{2}$/.test(v) ? v : null);
const int = (v) => (Number(v) > 0 ? Math.round(Number(v)) : null);
const eurNum = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.max(-1e9, Math.min(1e9, n)) * 100) / 100 : 0; };
const ym = (v) => (/^\d{4}-\d{2}$/.test(v) ? v : null);
const MONEY = ['bills', 'contrib', 'saving', 'goal', 'members', 'gpay', 'gplan'];
const long = (v, n) => String(v || '').slice(0, n);
const MEALKEYS = ['desayuno', 'almuerzo', 'comida', 'merienda', 'cena'];
const menuDays = (d) => {
  const out = {};
  for (let i = 0; i < 7; i++) for (const k of MEALKEYS) {
    const m = d?.[i]?.[k];
    if (m?.name) (out[i] ||= {})[k] = { name: str(m.name, 120), ing: (Array.isArray(m.ing) ? m.ing : []).slice(0, 60).map((x) => str(x, 80)), ...(m.recipeId ? { recipeId: word(m.recipeId) } : {}), ...(m.done ? { done: true } : {}), ...(m.frozen ? { frozen: true } : {}) };
  }
  return out;
};
const names = (l) => (Array.isArray(l) ? l : []).slice(0, 12).map((x) => str(x, 30)).filter(Boolean);
const nums = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 40).map(([k, v]) => [str(k, 30), eurNum(v)]));
const SHAPE = {
  members: (r) => ({ name: str(r.name, 30) }),
  gpay: (r) => ({ kind: r.kind === 'settle' ? 'settle' : 'pay', planId: word(r.planId), month: ym(r.month), ...(r.due ? { due: date(r.due) } : {}), ...(r.hand ? { hand: true } : {}), name: str(r.name, 60), amount: eurNum(r.amount), date: date(r.date), payer: str(r.payer, 30), method: str(r.method, 20), shares: nums(r.shares) }),
  gplan: (r) => ({ name: str(r.name, 60), amount: eurNum(r.amount), day: int(r.day), every: int(r.every) || 1, anchor: ym(r.anchor), start: date(r.start) || '', end: date(r.end) || '', method: str(r.method, 20), by: str(r.by, 30), with: names(r.with), split: word(r.split), vals: nums(r.vals), ov: nums(r.ov), steps: nums(r.steps), varDate: !!r.varDate, ...(r.rep ? { rep: word(r.rep), date: date(r.date) || '' } : {}) }),
  notebooks: (r) => ({ name: str(r.name, 60), color: word(r.color), order: int(r.order) || 0, ...by(r) }),
  sections: (r) => ({ nbId: word(r.nbId), name: str(r.name, 60), order: int(r.order) || 0, ...by(r) }),
  dates: (r) => ({ ...(r.app ? { app: word(r.app) } : { title: str(r.title, 120), price: Math.min(3, int(r.price) || 0), kind: word(r.kind), place: word(r.place), dur: word(r.dur), notes: long(r.notes, 1000), by: str(r.by, 30) }), fav: !!r.fav, hide: !!r.hide, last: date(r.last) }),
  mensajes: (r) => ({ text: str(r.text, 200), every: r.every === 'm' || r.every === 'u' ? r.every : Math.min(365, int(r.every) || 1), from: date(r.from), ...(time(r.time) ? { time: r.time } : {}), ...(date(r.start) ? { start: r.start } : {}), ...(date(r.end) ? { end: r.end } : {}), bid: word(r.bid), by: str(r.by, 30) }),
  events: (r) => ({ ...by(r), title: str(r.title), date: date(r.date), endDate: date(r.endDate), time: time(r.time), duration: int(r.duration), important: !!r.important, location: str(r.location, 120), notes: long(r.notes, 4000) }),
  menus: (r) => ({ days: menuDays(r.days) }),
  recipes: (r) => ({ name: str(r.name, 120), servings: int(r.servings) || 2, minutes: int(r.minutes) || 0, ingText: long(r.ingText, 5000), notes: long(r.notes, 5000) }),
  media: (r) => ({ where: r.where === 'cine' || r.where === 'casa' ? r.where : '', platform: str(r.platform, 30), type: word(r.type), title: str(r.title), status: word(r.status), rating: Math.min(5, int(r.rating) || 0), notes: long(r.notes, 2000), startDate: date(r.startDate), endDate: date(r.endDate), total: str(r.total, 12), used: str(r.used, 12) }),
  plans: (r) => ({ title: str(r.title), date: date(r.date), time: time(r.time), notes: long(r.notes, 2000), done: !!r.done, ...(r.pair ? { pair: true, idea: word(r.idea), by: str(r.by, 30), ...(Array.isArray(r.steps) ? { steps: r.steps.slice(0, 30).map((x) => ({ id: word(x?.id), text: str(x?.text, 120), day: date(x?.day) || '', time: time(x?.time) || '', who: ['o', 'g'].includes(x?.who) ? x.who : '', done: !!x?.done })) } : {}) } : {}) }),
  meta: (r) => ({ name: str(r.name, 40), ...(Array.isArray(r.on) ? { on: r.on.slice(0, 20).map(word) } : {}) }),
  bills: (r) => ({ ...(r.who ? { who: str(r.who, 30) } : {}), name: str(r.name, 60), amount: eurNum(r.amount), month: ym(r.month) }),
  contrib: (r) => ({ who: str(r.who, 30), amount: eurNum(r.amount), month: ym(r.month) }),
  saving: (r) => ({ who: str(r.who, 30), amount: eurNum(r.amount), date: date(r.date), ...(r.g ? { g: word(r.g) } : {}) }),
  goal: (r) => ({ name: str(r.name, 60), amount: eurNum(r.amount), ...(r.term ? { term: word(r.term) } : {}), ...(r.review ? { review: true } : {}), ...Object.fromEntries(['deadline', 'snooze', 'done'].filter((k) => date(r[k])).map((k) => [k, r[k]])) }),
  notes: (r) => ({ ...by(r), ...('nbId' in r ? { nbId: word(r.nbId), secId: word(r.secId) } : {}), title: str(r.title), kind: r.kind === 'list' ? 'list' : 'text', body: String(r.body || '').slice(0, 20000), items: (Array.isArray(r.items) ? r.items : []).slice(0, 300).map((i) => ({ t: str(i?.t, 300), done: !!i?.done })), links: (Array.isArray(r.links) ? r.links : []).slice(0, 30).map((l) => str(l, 500)) }),
  chores: (r) => ({ ...by(r), ...(r.rota?.every ? { rota: { every: int(r.rota.every), start: date(r.rota.start), people: names(r.rota.people) } } : {}), ...(r.hist?.length ? { hist: r.hist.slice(-40).map((h) => ({ id: word(h.id), give: !!h.give, by: str(h.by, 30), min: int(h.min), diff: Math.min(3, Number(h.diff) || 0), at: date(h.at) })) } : {}), title: str(r.title), emoji: str(r.emoji, 8), who: str(r.who, 30), steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 40).map((x) => ({ id: word(x?.id), text: str(x?.text, 120) })), prog: { due: date(r.prog?.due), done: (Array.isArray(r.prog?.done) ? r.prog.done : []).slice(0, 40).map(word) }, mode: r.mode === 'weekdays' ? 'weekdays' : 'every', every: int(r.every) || 7, days: (Array.isArray(r.days) ? r.days : []).map(Number).filter((d) => d >= 0 && d <= 7), nextDue: date(r.nextDue), time: time(r.time), duration: int(r.duration), lastDone: date(r.lastDone), archived: !!r.archived }),
  shopping: (r) => ({ name: str(r.name), section: word(r.section), qty: str(r.qty, 40), price: str(r.price, 20), store: str(r.store, 60), bought: !!r.bought }),
  pantry: (r) => ({ price: str(r.price, 20), store: str(r.store, 60), name: str(r.name), section: word(r.section), qty: str(r.qty, 40), loc: word(r.loc), expiry: date(r.expiry), addedAt: date(r.addedAt) }),
};
const shape = (c, r) => (r?.deleted ? { deleted: true, ...(r.unshared ? { unshared: true } : {}) } : SHAPE[c](r || {}));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function api(body) {
  let res;
  try { res = await fetch(`${apiBase()}/api/share`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('Sin conexión. Se enviará cuando vuelvas a tener internet.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) { const e = new Error(data?.error || 'El servidor todavía no permite compartir.'); e.status = res.status; throw e; }
  return data;
}

// Mezcla lo recibido en la copia local del espacio
function merge(c, records) {
  for (const x of records || []) {
    if (!SHAPE[x.c] || !/^[\w-]{1,100}$/.test(x.id)) continue;
    const k = `${x.c}/${x.id}`;
    if (c.dirty[k] && c.recs[k] && c.recs[k].u > x.u) continue;
    c.recs[k] = { c: x.c, id: x.id, u: x.u, r: shape(x.c, x.r) };
    delete c.dirty[k];
  }
}

// ---------- Quien creó el espacio: sus datos <-> espacio ----------
// Lo que se elige pieza a pieza (LIVE) puede compartirlo cualquiera que pueda cambiar cosas; lo demás son listas enteras de quien creó el espacio
const LIVE = ['notebooks', 'sections', 'notes', 'chores', 'events'];
const NEWER = ['notebooks', 'sections', 'dates', 'mensajes']; // colecciones nuevas (V2.48 y V2.49): van en un envío aparte
const FLAG = { dates: 'pair', mensajes: 'pair', shopping: 'shop', pantry: 'pantry', menus: 'menus', recipes: 'recipes', media: 'leisure', plans: 'leisure' };
const collOn = (sp, c) => !!sp[FLAG[c]];
// Los planes en pareja viajan solo con «Pareja»: quien ve tu ocio no ve tus citas
const scopeOn = (sp, c, r) => (c === 'plans' && r?.pair ? !!sp.pair : collOn(sp, c));
const ALL = { chores: 'allChores', events: 'allEvents' };
const inScope = (sp, c, r) => {
  if (!r || r.deleted) return false;
  // Una nota se ve si se comparte ella, su apartado o su cuaderno; un apartado, si se comparte él o su cuaderno
  const own = r.shareId === sp.sid, up = (coll, id) => !!id && store.get(coll, id)?.shareId === sp.sid;
  if (c === 'notes') return !m_notes.isPsi(r) && (own || up('notebooks', m_notes.nbIdOf(r)) || up('sections', m_notes.secIdOf(r)));
  if (c === 'sections') return own || up('notebooks', r.nbId);
  if (LIVE.includes(c)) return own || !!sp[ALL[c]];
  return scopeOn(sp, c, r);
};
// Lo mío, listo para enviar: con quién lo creó y, en las notas, dónde está
const pub = (c, r) => (!LIVE.includes(c) ? r : { ...r, bid: r.bid || pid(), by: r.by || str(store.settings.name, 30).trim(), ...(c === 'notes' ? { nbId: m_notes.nbIdOf(r) || r.nbId || '', secId: m_notes.secIdOf(r) || (m_notes.other(r) ? r.secId : '') || '' } : {}) });
// Al llegar algo nuevo, primero el cuaderno y luego lo de dentro; al irse, al revés
const rank = (x) => { const k = { notebooks: 0, sections: 1 }[x.c] ?? 2; return x.r.deleted ? -k : k + 1; };

// Lo que llega del espacio, a mis datos. Quien creó el espacio lo recibe todo; quien entró con código, solo lo suyo y lo que cuelga de ello.
function applyToMine(sp, c) {
  const guest = sp.role !== 'owner';
  for (const x of Object.values(c.recs).sort((a, b) => rank(a) - rank(b))) {
    if (x.c === 'meta' || !store.data[x.c]) continue;
    const local = store.data[x.c][x.id];
    if (local && x.u <= (local.updatedAt || 0)) continue;
    let next;
    if (LIVE.includes(x.c)) {
      const inMine = inScope(sp, x.c, local);
      if (x.r.deleted) {
        if (!inMine || (x.r.unshared && !m_notes.other(local))) continue; // dejar de compartir solo quita lo que era de la otra persona
        next = { id: x.id, deleted: true };
      } else if (inMine) {
        next = { ...local, ...x.r };
        if (same(shape(x.c, pub(x.c, local)), x.r)) continue;
      } else {
        if (local && !(local.deleted && m_notes.other(x.r))) continue;
        const known = x.c !== 'notes' || (x.r.nbId && store.get('notebooks', x.r.nbId)) || (x.r.secId && store.get('sections', x.r.secId));
        const inherits = !!known && inScope(sp, x.c, { ...x.r, shareId: '' });
        if (guest && !inherits) continue;
        next = { ...x.r, id: x.id, shareId: inherits ? '' : sp.sid, reminders: [], createdAt: x.u }; // lo creó la otra persona
      }
    } else {
      if (guest || x.r.unshared || !scopeOn(sp, x.c, { pair: x.r.pair || local?.pair })) continue;
      if (x.r.deleted && (!local || local.deleted)) continue;
      if (local && !x.r.deleted && same(shape(x.c, local), x.r)) continue;
      next = x.r.deleted ? { id: x.id, deleted: true } : { ...(local?.deleted ? {} : local), id: x.id, createdAt: local?.createdAt || x.u, ...x.r };
    }
    if (x.c === 'recipes' && !next.deleted && window.__parseIng) next.ings = next.ingText.split('\n').filter(Boolean).map(window.__parseIng);
    const done = x.c === 'chores' && x.r.lastDone && x.r.lastDone !== local?.lastDone ? x.r.lastDone : null;
    store.applyRemote([{ c: x.c, id: x.id, u: x.u, r: next }]);
    store.dirty[`${x.c}/${x.id}`] = x.u; // para que llegue también a tus otros dispositivos
    store.saveNow();
    // La otra persona ya la ha hecho: se cierra tu tarea pendiente, sin monedas
    if (done) store.all('tasks', (t) => t.choreId === x.id && isOpen(t)).forEach((t) => store.patch('tasks', t.id, { status: 'done', doneAt: Date.now(), doneDate: done, rewarded: true }));
    // Avance de los pasos marcado por la otra persona
    else if (x.c === 'chores' && next.prog?.due && next.prog.due === next.nextDue) store.all('tasks', (t) => t.choreId === x.id && isOpen(t)).forEach((t) => store.patch('tasks', t.id, { steps: (t.steps || []).map((s) => ({ ...s, done: next.prog.done.includes(s.id) })) }));
  }
}

function myChanges(sp, c) {
  const out = [], guest = sp.role !== 'owner', want = new Map();
  // La otra persona sabe así qué zonas se comparten, aunque estén vacías
  if (!guest) want.set('meta/space', { c: 'meta', id: 'space', r: { name: sp.name, on: [...SWITCHES.map(([k]) => k), 'pair'].filter((k) => sp[k]) }, at: 1 });
  for (const coll of guest ? LIVE : [...LIVE, 'shopping', 'pantry', 'menus', 'recipes', 'media', 'plans', 'dates', 'mensajes']) {
    for (const r of store.all(coll, (r) => inScope(sp, coll, r))) want.set(`${coll}/${r.id}`, { c: coll, id: r.id, r: shape(coll, pub(coll, r)), at: r.updatedAt || 1 });
  }
  for (const [k, w] of want) {
    const m = c.recs[k];
    if (!m || m.r.deleted) out.push({ c: w.c, id: w.id, u: Math.max(w.at, (m?.u || 0) + 1), r: w.r });
    else if (!same(w.r, m.r) && (w.c === 'meta' || w.at > m.u)) out.push({ c: w.c, id: w.id, u: Math.max(w.at, m.u + 1), r: w.r });
  }
  for (const [k, m] of Object.entries(c.recs)) {
    if (m.r.deleted || want.has(k) || m.c === 'meta' || MONEY.includes(m.c) || (guest && !LIVE.includes(m.c))) continue;
    const local = store.data[m.c]?.[m.id];
    const off = !LIVE.includes(m.c) && !scopeOn(sp, m.c, m.r);
    if (off) out.push({ c: m.c, id: m.id, u: m.u + 1, r: { deleted: true, unshared: true } });
    else if (!local) continue; // este dispositivo aún no lo conoce: no se toca
    else if (local.deleted) out.push({ c: m.c, id: m.id, u: Math.max(local.updatedAt, m.u + 1), r: { deleted: true } });
    else if ((local.updatedAt || 0) >= m.u) out.push({ c: m.c, id: m.id, u: Math.max(local.updatedAt, m.u + 1), r: { deleted: true, unshared: true } });
  }
  return out;
}

// ---------- Sincronizar ----------
// Mi nombre y mis gastos compartidos viajan al espacio
function publishMine(sp) {
  if (sp.role === 'reader') return;
  const c = cacheOf(sp.sid), myName = str(store.settings.name, 30).trim();
  let touched = false;
  const set = (coll, id, r) => {
    const k = `${coll}/${id}`, old = c.recs[k];
    if (old && same(old.r, r)) return;
    c.recs[k] = { c: coll, id, u: Math.max(Date.now(), (old?.u || 0) + 1), r }; c.dirty[k] = 1; touched = true;
  };
  if (myName) set('members', slug(myName), shape('members', { name: myName }));
  if (myName) {
    for (const p of store.all('plan')) {
      const on = p.shareId === sp.sid && p.state !== 'dropped' && p.type === 'fixed' && p.with?.length;
      if (on) set('gplan', p.id, shape('gplan', { ...p, by: myName }));
      else if (c.recs[`gplan/${p.id}`] && !c.recs[`gplan/${p.id}`].r.deleted && c.recs[`gplan/${p.id}`].r.by === myName) set('gplan', p.id, { deleted: true });
    }
  }
  if (touched) putCache(sp.sid, c);
}
// Lo nuevo va en un segundo envío: si un servidor antiguo no lo admite, el resto se comparte igual
async function send(sp, since, changes) {
  const base = changes.filter((x) => !NEWER.includes(x.c)), extra = changes.filter((x) => NEWER.includes(x.c));
  const res = await api({ a: 'sync', code: sp.code, since, changes: base });
  if (!extra.length) return res;
  try {
    const more = await api({ a: 'sync', code: sp.code, since: res.seq, changes: extra });
    return { ...more, records: [...(res.records || []), ...(more.records || [])] };
  } catch (e) {
    if (!e.status) throw e;
    return { ...res, note: 'El servidor todavía no admite cuadernos, apartados ni Pareja. Lo demás sí se comparte.' };
  }
}
async function syncSpace(sp) {
  const before = JSON.stringify(cacheOf(sp.sid));
  if (cacheOf(sp.sid).v !== 4) putCache(sp.sid, { ...cacheOf(sp.sid), seq: 0, v: 4 });
  try {
    publishMine(spaceById(sp.sid) || sp);
    if (sp.role === 'reader') {
      const res = await api({ a: 'sync', code: sp.code, since: cacheOf(sp.sid).seq, changes: [] });
      const c = cacheOf(sp.sid); merge(c, res.records); c.seq = res.seq; c.error = ''; putCache(sp.sid, c);
    } else {
      let res = await api({ a: 'sync', code: sp.code, since: cacheOf(sp.sid).seq, changes: [] });
      let c = cacheOf(sp.sid); merge(c, res.records); c.seq = res.seq; c.error = ''; putCache(sp.sid, c);
      applyToMine(sp, c);
      const mine = Object.keys(c.dirty).map((k) => c.recs[k]).filter(Boolean);
      const changes = [...myChanges(spaceById(sp.sid) || sp, c), ...mine];
      if (changes.length) {
        res = await send(sp, c.seq, changes);
        c = cacheOf(sp.sid);
        for (const x of mine) { const k = `${x.c}/${x.id}`; if (c.recs[k]?.u === x.u && !(res.note && NEWER.includes(x.c))) delete c.dirty[k]; }
        merge(c, res.records); c.seq = res.seq; c.error = res.note || ''; putCache(sp.sid, c);
      }
    }
  } catch (e) {
    const c = cacheOf(sp.sid);
    c.error = e.status === 404 ? 'El código ya no vale. Pide uno nuevo a quien te lo dio.' : e.message;
    putCache(sp.sid, c);
  }
  return JSON.stringify(cacheOf(sp.sid)) !== before;
}

let running = false, again = false;
async function syncAll() {
  if (!spaces().length) return;
  if (running) { again = true; return; }
  running = true;
  let changed = false;
  try {
    await syncNow(); // primero tus propios dispositivos
    for (const sp of spaces()) changed = (await syncSpace(sp)) || changed;
    window.__gpayReconcile?.();
  } finally {
    running = false;
    if (changed) store.emit({ ui: true });
    if (again) { again = false; setTimeout(syncAll, 500); }
  }
}
let timer;
const soon = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(syncAll, ms); };
store.on((info) => { if (info.data) soon(); });
setInterval(() => { if (!document.hidden) syncAll(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(200); });
window.addEventListener('online', () => soon(200));
setTimeout(() => {
  for (const sp of spaces().filter((x) => x.allNotes)) {
    patchSpace(sp.sid, { allNotes: false });
    store.all('notes', (n) => n.shareId !== sp.sid).forEach((n) => store.patch('notes', n.id, {}));
  }
}, 1200);
setTimeout(syncAll, 1800);

// Cambio hecho por una persona editora
function edit(sid, c, id, r) {
  const sp = spaceById(sid);
  if (!sp || sp.role === 'reader') return;
  const cache = cacheOf(sid), k = `${c}/${id}`, old = cache.recs[k]?.r;
  if (LIVE.includes(c) && !r.deleted) r = { ...r, ...(old?.bid ? by(old) : r.bid ? {} : !old || old.deleted ? { bid: pid(), by: store.settings.name } : {}) };
  cache.recs[k] = { c, id, u: Math.max(Date.now(), (cache.recs[k]?.u || 0) + 1), r: shape(c, r) };
  cache.dirty[k] = 1;
  putCache(sid, cache);
  if (sp.role === 'owner') applyToMine(sp, cache);
  store.emit({ ui: true });
  soon(800);
}
const recOf = (sid, c, id) => cacheOf(sid).recs[`${c}/${id}`]?.r;
const listOf = (sid, coll) => Object.values(cacheOf(sid).recs).filter((x) => x.c === coll && !x.r.deleted).map((x) => ({ id: x.id, updatedAt: x.u, ...x.r }));
// Lo de otra persona que no está ya en mis datos (lo que comparto yo, vuelve también por el espacio)
const seen = (sid, coll) => listOf(sid, coll).filter((x) => !store.get(coll, x.id));
// Con quién es el espacio, por su nombre
const whoOf = (sid) => {
  const me = norm(str(store.settings.name, 30)), l = [...new Set(listOf(sid, 'members').map((m) => m.name).filter((n) => n && norm(n) !== me))], sp = spaceById(sid);
  return sp?.partner || l.join(' y ') || (sp ? nameOf(sp) : 'otra persona');
};
const whoSees = (c, r) => spaces().filter((sp) => sp.role !== 'reader' && inScope(sp, c, r)).map((sp) => whoOf(sp.sid));
const targets = () => spaces().filter((s) => s.role !== 'reader');
const nameOf = (sp) => (sp.role === 'owner' && sp.name) || cacheOf(sp.sid).recs['meta/space']?.r?.name || sp.name || 'Espacio compartido';

// ---------- Presupuesto y ahorro en común ----------
function putMoney(sid, c, id, r) {
  const sp = spaceById(sid);
  if (!sp || sp.role === 'reader') return;
  const cache = cacheOf(sid), k = `${c}/${id}`;
  cache.recs[k] = { c, id, u: Math.max(Date.now(), (cache.recs[k]?.u || 0) + 1), r: r.deleted ? { deleted: true } : shape(c, r) };
  cache.dirty[k] = 1;
  putCache(sid, cache);
  store.emit({ ui: true });
  soon(800);
}
const parseEur = (v) => { let t = String(v || '').replace(/[€\s]/g, ''); if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); return t ? Number(t) : NaN; };
let monthShown = '';
const curMonth = () => monthShown || globalThis.__periodCasa?.(today()) || today().slice(0, 7);
const addMonth = (m, d) => { const [y, n] = m.split('-').map(Number); const x = new Date(Date.UTC(y, n - 1 + d, 1)); return x.toISOString().slice(0, 7); };
const monthName = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
// Solo en este dispositivo: nombre, sueldo y porcentaje nunca se envían
const myMoney = () => store.getLocal('shareMoney', {});
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '').slice(0, 30) || 'yo';

const money = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const sumOf = (l) => l.reduce((t, x) => t + x.amount, 0);
// Objetivos del ahorro en común, cada uno con lo que lleva (lo que no dice para qué es va al primero)
function goalsOf(sid) {
  const goals = listOf(sid, 'goal'), saving = listOf(sid, 'saving'), of = (s) => (s.g && goals.some((g) => g.id === s.g) ? s.g : 'goal');
  const list = [...(goals.some((g) => g.id === 'goal') || saving.some((s) => of(s) === 'goal') || !goals.length ? [goals.find((g) => g.id === 'goal') || { id: 'goal', name: '', amount: 0 }] : []), ...goals.filter((g) => g.id !== 'goal')];
  return list.map((g) => { const l = saving.filter((s) => of(s) === g.id).sort((a, b) => (b.date || '').localeCompare(a.date || '')); return { ...g, saving: l, pot: Math.round(sumOf(l) * 100) / 100 }; });
}
// Lo que pone cada parte: ingresos a la cuenta y facturas pagadas directamente
function partsView(bills, contrib) {
  if (store.settings.billsMode !== 'who') return '';
  const paid = bills.filter((b) => b.who && b.who !== 'Cuenta conjunta');
  const sums = new Map(), add = (who, v) => sums.set(who, (sums.get(who) || 0) + v);
  contrib.forEach((c) => add(c.who, c.amount)); paid.forEach((b) => add(b.who, b.amount));
  if (!sums.size) return '';
  let owe = '';
  if (store.settings.billsOwe) {
    const own = new Map((globalThis.__homeNames?.() || []).concat(myMoney().who || store.settings.name || []).map((n) => [n, 0]));
    paid.forEach((b) => own.set(b.who, (own.get(b.who) || 0) + b.amount));
    const avg = sumOf(paid) / (own.size || 1);
    owe = `<p class="muted small">Para ir a partes iguales en las facturas: ${[...own].map(([n, v]) => `${esc(n)} ${v >= avg ? 'ha adelantado' : 'puede completar'} ${money(Math.abs(v - avg))}`).join(' · ')}</p>`;
  }
  return `<p class="label">Lo que pone cada parte</p><div class="list">${[...sums].map(([n, v]) => `<div class="row"><span class="row-main">${esc(n)}</span><strong>${money(v)}</strong></div>`).join('')}</div>${owe}`;
}
function moneyView(sp) {
  const sid = sp.sid, can = sp.role !== 'reader', m = curMonth();
  const bills = listOf(sid, 'bills').filter((b) => b.month === m);
  const contrib = listOf(sid, 'contrib').filter((b) => b.month === m);
  const fromJoint = bills.filter((b) => store.settings.billsMode !== 'who' || !b.who || b.who === 'Cuenta conjunta');
  const diff = Math.round((sumOf(contrib) - sumOf(fromJoint)) * 100) / 100, goals = goalsOf(sid).filter((g) => !g.done);
  const del = (c, id) => (can ? `<button class="icon-btn sm" data-act="sh.mdel" data-s="${sid}" data-c="${c}" data-id="${id}" aria-label="Quitar">${svg('x')}</button>` : '');
  const row = (title, meta, amount, c, id) => `<div class="row"><span class="row-main"><span class="row-title">${esc(title)}</span>${meta ? `<span class="row-meta">${esc(meta)}</span>` : ''}</span><strong>${money(amount)}</strong>${del(c, id)}</div>`;
  const btn = (act, label, cls = 'soft', g = '') => (can ? `<button class="btn ${cls} sm" data-act="${act}" data-s="${sid}" data-g="${g}">${label}</button>` : '');
  const list = (rows) => (rows ? `<div class="list">${rows}</div>` : '<p class="muted small">Nada por aquí todavía.</p>');
  return `${globalThis.__erisFund?.(bills, contrib) || ''}<section class="block"><h3 class="section-title">Cuenta común</h3>
      <div class="quick-row"><button class="btn ghost sm" data-act="sh.month" data-d="-1" aria-label="Mes anterior">‹</button><strong>${monthName(m)}</strong><button class="btn ghost sm" data-act="sh.month" data-d="1" aria-label="Mes siguiente">›</button></div>
      <p class="muted small">Facturas: ${money(sumOf(bills))} · Ingresado: ${money(sumOf(contrib))} · ${diff < 0 ? `Faltan ${money(-diff)}` : `Sobran ${money(diff)}`}</p>
      <p class="label">Cargos en la cuenta (facturas)</p>${list(bills.map((b) => row(b.name, store.settings.billsMode === 'who' && b.who ? `Paga ${b.who}` : '', b.amount, 'bills', b.id)).join(''))}
      ${partsView(bills, contrib)}<p class="label">Ingresos a la cuenta</p>${list(contrib.map((c) => row(c.who, '', c.amount, 'contrib', c.id)).join(''))}
      <div class="quick-row">${btn('sh.bill', 'Añadir factura')}${btn('sh.contrib', 'Mi ingreso a la cuenta', 'primary')}${!bills.length && listOf(sid, 'bills').some((b) => b.month === addMonth(m, -1)) ? btn('sh.copym', 'Copiar mes anterior', 'ghost') : ''}</div></section>
    <section class="block"><h3 class="section-title">Ahorro en común</h3>${goals.map((g) => `
      <p><strong>${money(g.pot)}</strong>${g.amount > 0 ? ` de ${money(g.amount)}${g.name ? ` · ${esc(g.name)}` : ''}` : ''}</p>
      ${g.amount > 0 ? `<div class="er-bar" role="progressbar" aria-label="${esc(g.name || 'Ahorro en común')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.max(0, Math.min(100, (g.pot / g.amount) * 100)))}"><i style="width:${Math.max(0, Math.min(100, (g.pot / g.amount) * 100))}%;background:var(--er-mis)"></i></div>` : ''}
      ${list(g.saving.slice(0, 30).map((x) => row(x.who, x.date ? fmtShort(x.date) : '', x.amount, 'saving', x.id)).join(''))}
      <div class="quick-row">${btn('sh.save', 'Aportar al bote', 'primary', g.id)}${g.saving.some((x) => x.who === 'Ya estaba en el bote') ? '' : btn('sh.start', 'Ya había en el bote', 'ghost', g.id)}${btn('sh.goal', 'Objetivo', 'ghost', g.id)}</div>`).join('')}</section>`;
}

const inp = (name, value, extra = '') => `<input name="${name}" value="${esc(value ?? '')}" ${extra}>`;
const dec = 'inputmode="decimal" autocomplete="off"';
reg({
  'sh.month'(el) { monthShown = addMonth(curMonth(), Number(el.dataset.d)); store.emit({ ui: true }); },
  'sh.mdel'(el) { putMoney(el.dataset.s, el.dataset.c, el.dataset.id, { deleted: true }); },
  'sh.bill'(el) {
    const sid = el.dataset.s, month = curMonth();
    openSheet({ title: 'Añadir factura', body: field('Concepto', inp('name', '', 'maxlength="60" placeholder="Ej.: Luz"')) + field('Importe (€)', inp('amount', '', dec))
      + (store.settings.billsMode === 'who' ? field('¿Quién la paga?', `<select name="who">${[...new Set([myMoney().who || store.settings.name, ...(globalThis.__homeNames?.() || []), 'Cuenta conjunta'])].filter(Boolean).map((n) => `<option>${esc(n)}</option>`).join('')}</select>`) : ''), submit: 'Añadir',
      onSubmit(o) { const amount = parseEur(o.amount); if (!String(o.name).trim() || !(amount > 0)) { toast('Escribe el concepto y el importe.'); return false; } putMoney(sid, 'bills', rid(), { name: o.name.trim(), amount, month, ...(o.who ? { who: o.who } : {}) }); } });
  },
  'sh.copym'(el) {
    const sid = el.dataset.s, m = curMonth();
    for (const b of listOf(sid, 'bills').filter((x) => x.month === addMonth(m, -1))) putMoney(sid, 'bills', `${m}-${b.id}`.slice(0, 100), { ...b, month: m });
  },
  'sh.contrib'(el) {
    const sid = el.dataset.s, month = curMonth(), my = myMoney();
    openSheet({ title: 'Mi ingreso a la cuenta', submit: 'Guardar',
      body: field('Tu nombre', inp('who', my.who || store.settings.name, 'maxlength="30"'))
        + field('Cuánto ingresas', `<select name="mode"><option value="fixed">Cantidad fija</option><option value="pct" ${my.mode === 'pct' ? 'selected' : ''}>% de mi sueldo</option></select>`)
        + '<div data-m="fixed">' + field('Cantidad fija (€)', inp('fixed', my.fixed, dec)) + '</div><div data-m="pct">'
        + + field('Ingresos (€) y porcentaje a aportar', inp('salary', my.salary, `${dec} placeholder="Sueldo"`) + inp('pct', my.pct, `${dec} placeholder="%"`), 'El sueldo y el % se quedan en este dispositivo. Solo se comparte el importe.') + '</div>',
    onOpen(form) { const sel = form.elements.mode, draw = () => form.querySelectorAll('[data-m]').forEach((d) => { d.hidden = d.dataset.m !== sel.value; }); sel.addEventListener('change', draw); draw(); },
      onSubmit(o) {
        const who = String(o.who || '').trim();
        const amount = o.mode === 'pct' ? Math.round(parseEur(o.salary) * parseEur(o.pct)) / 100 : parseEur(o.fixed);
        if (!who || !(amount >= 0) || (o.mode === 'pct' && !(parseEur(o.pct) <= 100))) { toast('Revisa el nombre y las cantidades.'); return false; }
        store.setLocal('shareMoney', { who, mode: o.mode, fixed: o.fixed, salary: o.salary, pct: o.pct }, { silent: true });
        putMoney(sid, 'contrib', `${month}-${slug(who)}`, { who, amount, month });
      } });
  },
  'sh.save'(el) {
    const sid = el.dataset.s, g = el.dataset.g && el.dataset.g !== 'goal' ? el.dataset.g : '', goal = g && recOf(sid, 'goal', g);
    openSheet({ title: goal?.name ? `Aportar a ${goal.name}` : 'Aportar al bote', body: field('Tu nombre', inp('who', myMoney().who || store.settings.name, 'maxlength="30"')) + field('Importe (€)', inp('amount', '', dec), 'Para sacar dinero, pon un signo menos.'), submit: 'Guardar',
      onSubmit(o) { const who = String(o.who || '').trim(), amount = parseEur(o.amount); if (!who || !amount) { toast('Escribe tu nombre y el importe.'); return false; } store.setLocal('shareMoney', { ...myMoney(), who }, { silent: true }); putMoney(sid, 'saving', rid(), { who, amount, date: today(), g }); } });
  },
  'sh.start'(el) {
    const sid = el.dataset.s, g = el.dataset.g && el.dataset.g !== 'goal' ? el.dataset.g : '';
    openSheet({ title: 'Lo que ya había en el bote', body: field('Importe (€)', inp('amount', '', dec), 'Cuenta para el total, sin asignarse a nadie.'), submit: 'Guardar',
      onSubmit(o) { const amount = parseEur(o.amount); if (!(amount > 0)) { toast('Escribe el importe.'); return false; } putMoney(sid, 'saving', rid(), { who: 'Ya estaba en el bote', amount, date: today(), g }); } });
  },
  'sh.goal'(el) {
    const sid = el.dataset.s, id = el.dataset.g || 'goal', g = recOf(sid, 'goal', id) || {}, name = globalThis.__eris?.on() ? 'Misión compartida' : 'Objetivo de ahorro';
    openSheet({ title: name, body: field('Para qué', inp('name', g.name, 'maxlength="60"')) + field('Cantidad (€)', inp('amount', g.amount || '', dec), 'Déjalo vacío para quitar el objetivo.') + field('Fecha (opcional)', `<input type="date" name="deadline" value="${esc(g.deadline || '')}">`), submit: 'Guardar',
      onSubmit(o) { const amount = parseEur(o.amount) || 0; if (!amount && id !== 'goal') putMoney(sid, 'goal', id, { deleted: true }); else putMoney(sid, 'goal', id, { ...g, name: o.name, amount, deadline: o.deadline, snooze: '' }); } });
  },
});

// ---------- Eventos, menús, recetas y ocio para quien entra con código ----------
const MEALNAME = { desayuno: 'Desayuno', almuerzo: 'Almuerzo', comida: 'Comida', merienda: 'Merienda', cena: 'Cena' };
const MSTAT = { pendiente: 'Pendiente', encurso: 'En curso', visto: 'Terminado' };
const F = (k, label, type = 'text') => ({ k, label, type });
const KINDS = {
  events: { title: 'Eventos y citas', fields: [F('title', 'Nombre'), F('date', 'Día', 'date'), F('time', 'Hora', 'time'), F('duration', 'Duración (min)', 'number'), F('location', 'Lugar'), F('notes', 'Notas', 'area')], need: ['title', 'date'], label: (r) => r.title, meta: (r) => [r.date && fmtShort(r.date), r.time, r.location].filter(Boolean).join(' · '), sort: (r) => `${r.date} ${r.time || ''}` },
  recipes: { title: 'Recetas', fields: [F('name', 'Nombre'), F('servings', 'Raciones', 'number'), F('minutes', 'Tiempo (minutos)', 'number'), F('ingText', 'Ingredientes (uno por línea)', 'area'), F('notes', 'Preparación y notas', 'area')], need: ['name'], label: (r) => r.name, meta: (r) => `${r.minutes ? `${r.minutes} min · ` : ''}${r.servings} raciones`, sort: (r) => r.name },
  media: { title: 'Series, libros y pelis', fields: [F('title', 'Título'), F('type', 'Tipo', { serie: 'Serie', libro: 'Libro', peli: 'Peli' }), F('status', 'Estado', MSTAT), F('notes', 'Notas', 'area')], need: ['title'], label: (r) => r.title, meta: (r) => [MSTAT[r.status], r.notes].filter(Boolean).join(' · '), sort: (r) => r.title },
  plans: { title: 'Planes', fields: [F('title', 'Plan'), F('date', 'Día (opcional)', 'date'), F('time', 'Hora', 'time'), F('notes', 'Notas', 'area'), F('done', 'Estado', { '': 'Por hacer', 1: 'Hecho' })], need: ['title'], label: (r) => `${r.done ? '✓ ' : ''}${r.title}`, meta: (r) => [r.date ? fmtShort(r.date) : 'Sin día', r.time, r.pair && 'En pareja', r.done && 'Hecho'].filter(Boolean).join(' · '), sort: (r) => `${r.done ? 1 : 0}${r.date || '9'}` },
};
function extraView(sp, only) {
  const sid = sp.sid, can = sp.role === 'editor' || (sp.role === 'owner' && !!sp[FLAG[only?.[0]]]);
  const sec = (title, rows, kind) => `<section class="block"><h3 class="section-title">${title}</h3>${rows ? `<div class="list">${rows}</div>` : '<p class="muted small">Nada por aquí todavía.</p>'}${can ? `<div class="quick-row"><button class="btn soft sm" data-act="${kind === 'menus' ? 'sh.meal' : 'sh.item2'}" data-s="${sid}" data-c="${kind}">Añadir</button></div>` : ''}</section>`;
  const row = (act, attrs, t, m) => `<div class="row"><${can ? `button data-act="${act}" data-s="${sid}" ${attrs}` : 'span'} class="row-main"><span class="row-title">${esc(t)}</span><span class="row-meta">${esc(m)}</span></${can ? 'button' : 'span'}></div>`;
  const generic = (c) => { const k = KINDS[c]; return sec(k.title, seen(sid, c).sort((a, b) => String(k.sort(a)).localeCompare(String(k.sort(b)), 'es')).map((r) => row('sh.item2', `data-c="${c}" data-id="${r.id}"`, k.label(r), k.meta(r))).join(''), c); };
  const week = weekOf(today());
  const meals = listOf(sid, 'menus').filter((m) => m.id >= week).sort((a, b) => a.id.localeCompare(b.id)).flatMap((w) => Object.entries(w.days).flatMap(([i, d]) => MEALKEYS.filter((k) => d[k]).map((k) => { const day = plusDays(w.id, Number(i)); return row('sh.meal', `data-day="${day}" data-meal="${k}"`, d[k].name, `${fmtShort(day)} · ${MEALNAME[k]}`); }))).join('');
  const part = { events: () => generic('events'), menus: () => globalThis.__menuWrap(sec('Menús', meals, 'menus')), recipes: () => generic('recipes'), media: () => generic('media'), plans: () => generic('plans') };
  return (only || Object.keys(part)).map((k) => part[k]()).join('');
}
const plusDays = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const weekOf = (d) => plusDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
const options = (map, v) => Object.entries(map).map(([k, l]) => `<option value="${k}" ${String(v ?? '') === k ? 'selected' : ''}>${l}</option>`).join('');
reg({
  'sh.item2'(el) {
    const { s: sid, c, id } = el.dataset, k = KINDS[c], old = (id && recOf(sid, c, id)) || {};
    if (c === 'plans' && old.pair && globalThis.__pairPlan?.(id)) return;
    const control = (f) => {
      const v = f.k === 'done' ? (old.done ? '1' : '') : old[f.k];
      if (typeof f.type === 'object') return `<select name="${f.k}">${options(f.type, v)}</select>`;
      if (f.type === 'area') return `<textarea name="${f.k}" rows="3">${esc(v || '')}</textarea>`;
      return `<input type="${f.type}" name="${f.k}" value="${esc(v ?? '')}">`;
    };
    openSheet({ title: k.title, submit: 'Guardar', body: k.fields.map((f) => field(f.label, control(f))).join(''),
      footer: id ? '<button type="button" class="btn ghost danger-text" data-act="sh.gone">Borrar</button>' : '',
      onAction(act) { if (act !== 'sh.gone') return false; edit(sid, c, id, { deleted: true }); closeSheet(); return true; },
      onSubmit(o) {
        if (k.need.some((n) => !String(o[n] || '').trim())) { toast('Faltan datos.'); return false; }
        edit(sid, c, id || rid(), { ...old, ...o, ...(c === 'plans' ? { done: !!o.done } : {}) });
      } });
  },
  'sh.meal'(el) {
    const { s: sid, day, meal } = el.dataset;
    const old = day ? recOf(sid, 'menus', weekOf(day))?.days?.[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7]?.[meal] : null;
    openSheet({ title: 'Plato', submit: 'Guardar',
      body: (day ? '' : field('Día', `<input type="date" name="day" value="${today()}">`) + field('Comida', `<select name="meal">${options(MEALNAME, 'comida')}</select>`))
        + field('Plato', `<input name="name" value="${esc(old?.name || '')}">`, 'Déjalo vacío para quitarlo.')
        + field('Ingredientes (separados por comas)', `<input name="ing" value="${esc((old?.ing || []).join(', '))}">`),
      onSubmit(o) {
        const d = day || o.day, key = meal || o.meal;
        if (!d) return false;
        const id = weekOf(d), i = (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
        const days = JSON.parse(JSON.stringify(recOf(sid, 'menus', id)?.days || {}));
        days[i] = { ...(days[i] || {}) };
        const name = String(o.name || '').trim();
        if (name) days[i][key] = { ...(old || {}), name, ing: String(o.ing || '').split(/[,;]+/).map((x) => x.trim()).filter(Boolean) };
        else delete days[i][key];
        edit(sid, 'menus', id, { days });
      } });
  },
});

const guests = () => spaces().filter((sp) => sp.role !== 'owner');
// Cada cosa compartida, en su sitio de la app: [interruptor, colecciones, nombre, dónde, módulo]
const ZONES = [
  ['menus', ['menus'], 'Menú', '#/cocina/menu', 'cocina'], ['recipes', ['recipes'], 'Recetas', '#/cocina/recetas', 'cocina'], ['pantry', ['pantry'], 'Despensa', '#/cocina/despensa', 'cocina'], ['shop', ['shopping'], 'Compra', '#/cocina/compra', 'cocina'],
  ['allChores', ['chores'], 'Tareas de casa', '#/hogar', 'hogar'], ['allEvents', ['events'], 'Eventos', '#/agenda', 'agenda'], ['leisure', ['media'], 'Series, libros y pelis', '#/ocio/cultura', 'ocio'], ['leisure', ['plans'], 'Planes', '#/ocio/planes', 'ocio'],
  ['pair', ['dates', 'mensajes'], 'Pareja', '#/gente/pareja', 'gente'], ['', ['notebooks', 'sections', 'notes'], 'Cuadernos', '#/bandeja/cuaderno', 'cuaderno'],
];
const flagsOf = (sp) => (sp.role === 'owner' ? null : cacheOf(sp.sid).recs['meta/space']?.r?.on);
const flagOn = (sp, k) => !!k && (sp.role === 'owner' ? !!sp[k] : !!flagsOf(sp)?.includes(k));
const countOf = (sp, colls) => (colls[0] === 'notebooks' ? 0 : colls.reduce((a, c) => a + listOf(sp.sid, c).filter((r) => !r.bought && !r.archived && !r.done && !r.hide).length, 0));
const zoneOn = (sp, z) => flagOn(sp, z[0]) || z[1].some((c) => listOf(sp.sid, c).length);
function zonesCard(sp) {
  const l = ZONES.filter((z) => zoneOn(sp, z)), off = l.filter((z) => !globalThis.__modOn(z[4])), n = (z) => countOf(sp, z[1]);
  if (!l.length) return sp.role === 'owner' ? '<p class="hint-card">Aún no compartes nada. Elige qué en «Ajustes», aquí abajo.</p>' : '<p class="hint-card">Todavía no hay nada compartido aquí.</p>';
  return `<section class="block"><h3 class="section-title">Dónde lo ves en tu app</h3><div class="chips zone-links">${l.filter((z) => !off.includes(z)).map((z) => `<a class="chip-btn" href="${z[3]}">${z[2]}${n(z) ? ` <b>${n(z)}</b>` : ''}</a>`).join('')}</div>
    ${off.length ? `<p class="muted small">También se comparte ${off.map((z) => z[2].toLowerCase()).join(', ')}, pero tienes ese módulo desactivado. <a href="#/ajustes">Activarlo</a></p>` : ''}</section>`;
}
// Lo que comparten conmigo sale dentro de la pestaña que le toca, encima de lo mío
const ZONE_AT = { cocina: { menu: 'menus', recetas: 'recipes', despensa: 'pantry', compra: 'shopping' }, ocio: { cultura: 'media', planes: 'plans' }, hogar: { x: 'chores' } };
globalThis.__sharedZone = (r) => {
  const c = ZONE_AT[r.name]?.[r.name === 'hogar' ? 'x' : r.params[0] || Object.keys(ZONE_AT[r.name] || {})[0]]; if (!c) return '';
  const z = ZONES.find((x) => x[1].includes(c));
  return guests().map((sp) => {
    const n = LIVE.includes(c) ? seen(sp.sid, c).length : countOf(sp, [c]), key = `${sp.sid}/${c}`, shut = store.getLocal('zoneShut', []);
    if (!listOf(sp.sid, c).length && !(sp.role === 'editor' && flagOn(sp, z[0]))) return '';
    if (LIVE.includes(c) && !n && sp.role !== 'editor') return '';
    return `<details class="zone-sh" data-zone="${key}" ${shut.includes(key) ? '' : 'open'}><summary>${svg('send')}<strong>${z[2]} con ${esc(whoOf(sp.sid))}</strong>${n && c !== 'menus' ? `<small>${n}</small>` : ''}<i>${svg('right')}</i></summary>${['menus', 'recipes', 'media', 'plans'].includes(c) ? extraView(sp, [c]) : guestView(sp, [c])}</details>`;
  }).join('');
};
document.addEventListener('toggle', (e) => {
  const k = e.target.dataset?.zone; if (!k) return;
  const l = store.getLocal('zoneShut', []).filter((x) => x !== k); store.setLocal('zoneShut', e.target.open ? l : [...l, k], { silent: true });
}, true);
const sharedItem = (sp, c, r, emoji) => ({ key: `s-${sp.sid}-${r.id}`, kind: 'shared', title: r.title, time: r.time, duration: r.duration, important: r.important, done: !!r.done, ref: { id: r.id, sid: sp.sid, c, can: sp.role === 'editor' }, emoji, source: whoOf(sp.sid) });
window.__sharedEvents = (d) => guests().flatMap((sp) => [
  ...seen(sp.sid, 'events').filter((e) => e.date === d || (e.endDate && e.date < d && e.endDate >= d)).map((e) => sharedItem(sp, 'events', e, '🤝')),
  ...listOf(sp.sid, 'plans').filter((p) => p.date === d).map((p) => sharedItem(sp, 'plans', p, p.pair ? '💞' : '🎉')),
]);
// Tareas de casa que comparten conmigo: en Hoy y Agenda solo las mías o las de equipo
window.__sharedChores = (d) => {
  const meName = norm(String(store.settings.name || '').slice(0, 30)), t = today();
  return guests().flatMap((sp) => seen(sp.sid, 'chores').filter((c) => !c.archived && c.nextDue && (c.rota?.every ? norm(globalThis.__turnOf(c, c.nextDue) || '') === meName : c.who === 'equipo' || (meName && norm(c.who || '') === meName))).flatMap((c) => {
    const first = c.nextDue <= t ? t : c.nextDue;
    let hit = d === first;
    for (let x = first, n = 0; !hit && x < d && n < 60; n++) { x = nextChoreDate(c, x); hit = x === d; }
    if (!hit) return [];
    const can = sp.role === 'editor' && d === t, base = { kind: 'chore', time: c.time || null, ref: c };
    const share = (step) => (can ? { sid: sp.sid, id: c.id, step } : null);
    if (c.steps?.length) return c.steps.map((x) => ({ ...base, key: `sc-${c.id}-${d}-${x.id}`, title: x.text, sub: c.title, emoji: '👣', done: d === t && c.prog?.due === c.nextDue && c.prog.done.includes(x.id), shared: share(x.id) }));
    return [{ ...base, key: `sc-${c.id}-${d}`, title: c.title, duration: c.duration, emoji: c.emoji || '🏠', shared: share('') }];
  }));
};
window.__gx = { spaces, listOf, seen, putMoney, nameOf, soon, moneyView, goalsOf, addHist: (sid, id, h) => { const c = recOf(sid, 'chores', id); if (c) edit(sid, 'chores', id, { ...c, hist: [...(c.hist || []), h] }); } };
// ---------- Pantallas ----------
const linkify = (t) => esc(t).replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const head = (title, back, backLabel, actions = '') => `<header class="page-head"><div><p class="eyebrow"><a href="${back}">${backLabel}</a></p><h1>${title}</h1></div>${actions}</header>`;

function home() {
  const list = spaces();
  return `${head(`${svg('send')} Compartido`, '#/inicio', 'Mi espacio')}
    <div class="quick-row"><button class="btn primary sm" data-act="sh.new">Crear un espacio</button><button class="btn soft sm" data-act="sh.join">Tengo un código</button></div>
    ${list.length ? `<div class="space-list">${list.map((sp) => `<a class="space-row" href="#/compartido/${sp.sid}"><span class="sr-ico">${svg('send')}</span><span class="sr-main"><strong>${esc(nameOf(sp))}</strong><small>${ROLE[sp.role]}${cacheOf(sp.sid).error ? ' · sin actualizar' : ''}</small></span><span class="sr-go">${svg('right')}</span></a>`).join('')}</div>`
      : empty('', 'Aquí puedes compartir cuadernos, la compra, tareas de casa, planes y más. Lo demás sigue siendo solo tuyo.')}`;
}

function guestView(sp, only) {
  const can = sp.role === 'editor' || (sp.role === 'owner' && !!sp[FLAG[only?.[0]]]), sid = sp.sid;
  const off = can ? '' : 'disabled';
  const chores = seen(sid, 'chores').filter((c) => !c.archived).sort((a, b) => (a.nextDue || '').localeCompare(b.nextDue || ''));
  const shop = listOf(sid, 'shopping').sort((a, b) => Number(a.bought) - Number(b.bought) || a.name.localeCompare(b.name, 'es'));
  const pantry = listOf(sid, 'pantry').sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const x = (c, id) => (can ? `<button class="icon-btn sm" data-act="sh.del" data-s="${sid}" data-c="${c}" data-id="${id}" aria-label="Quitar">${svg('x')}</button>` : '');
  const add = (c, ph) => (can ? `<form class="capture slim" data-submit="sh.add" data-s="${sid}" data-c="${c}"><input id="sh-add-${c}" name="name" placeholder="${ph}" autocomplete="off">${c === 'chores' ? `<select name="every" aria-label="Cada cuánto">${[[1, 'Diaria'], [7, 'Semanal'], [14, 'Quincenal'], [30, 'Mensual'], [182, 'Semestral'], [365, 'Anual']].map(([v, l]) => `<option value="${v}" ${v === 7 ? 'selected' : ''}>${l}</option>`).join('')}</select>` : ''}<button class="btn soft" type="submit">Añadir</button></form>` : '');
  const sec = (t, body) => `<section class="block"><h3 class="section-title">${t}</h3>${body}</section>`;
  const none = '<p class="muted small">Nada por aquí todavía.</p>';
  const parts = { chores: sec('Tareas del hogar', add('chores', 'Nueva tarea…') + (chores.length ? `<div class="list">${chores.map((c) => `<div class="row"><span class="row-main"><span class="row-title">${esc(c.title)}</span><span class="row-meta">${c.who === 'equipo' ? '🤝 En equipo · ' : c.who ? `👤 ${esc(c.who)} · ` : ''}${c.nextDue ? (c.nextDue <= today() ? 'Toca hoy' : `Próxima: ${fmtShort(c.nextDue)}`) : 'Sin fecha'}${c.lastDone ? ` · última: ${fmtShort(c.lastDone)}` : ''}</span></span>${can ? `<button class="btn ghost sm" data-act="sh.done" data-s="${sid}" data-id="${c.id}">Hecha</button>` : ''}${c.steps?.length ? `<div class="chore-sub">${c.steps.map((s) => { const on = c.prog?.due === c.nextDue && c.prog.done.includes(s.id), due = c.nextDue && c.nextDue <= today(); return `<div class="chore-step">${can && due ? `<button class="check ${on ? 'on' : ''}" data-act="sh.chorestep" data-s="${sid}" data-id="${c.id}" data-step="${s.id}" aria-label="Paso hecho"></button>` : '👣'}<span class="${on ? 'is-done' : ''}">${esc(s.text)}</span></div>`; }).join('')}</div>` : ''}</div>`).join('')}</div>` : none)), shopping: sec('Lista de la compra', `${add('shopping', 'Añadir a la compra…')}${shop.length ? `<div class="list">${shop.map((p) => `<div class="row"><label class="row-main" style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-change="sh.buy" data-s="${sid}" data-id="${p.id}" ${p.bought ? 'checked' : ''} ${off}><span class="row-title ${p.bought ? 'is-done' : ''}">${esc(p.name)}${p.qty ? ` <span class="muted small">${esc(p.qty)}</span>` : ''}</span></label>${x('shopping', p.id)}</div>`).join('')}</div>` : none}`), pantry: sec('Despensa', `${add('pantry', 'Añadir a la despensa…')}${pantry.length ? `<div class="list">${pantry.map((p) => `<div class="row"><span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-meta">${esc(p.qty || '')}${p.expiry ? ` · caduca ${fmtShort(p.expiry)}` : ''}</span></span>${can ? `<button class="icon-btn sm" data-act="sh.pan" data-s="${sid}" data-id="${p.id}" aria-label="Editar">✏️</button>` : ''}${x('pantry', p.id)}</div>`).join('')}</div>` : none}`) };
  return (only || Object.keys(parts)).map((k) => parts[k]).join('');
}

const TABS = [['tablon', 'Tablón'], ['menu', 'La nevera'], ['compra', 'Lista de la compra'], ['gastos', 'Gastos'], ['cuaderno', 'Cuadernos']];
const SWITCHES = [['menus', 'Menú'], ['pantry', 'Despensa'], ['recipes', 'Recetas'], ['shop', 'Lista de la compra'], ['allChores', 'Tareas del hogar'], ['allEvents', 'Eventos y citas'], ['leisure', 'Ocio y planes']];
let shTab = 'tablon';
// Todo lo del Cuaderno que se ve en este espacio: cuadernos, apartados sueltos y notas sueltas
function sharedNotebooks(sp) {
  const sid = sp.sid, own = sp.role !== 'reader', out = [];
  for (const b of m_notes.books()) if (b.src === sid || (!b.src && b.kind === 'nb' && b.rec.shareId === sid)) out.push({ k: { sec: 'Apartado', loose: 'Notas' }[b.kind] || 'Cuaderno', t: b.name, n: m_notes.notesOf(b).length, href: m_notes.bookHref(b) });
  if (own) {
    store.all('sections', (s) => s.shareId === sid && !inScope(sp, 'sections', { ...s, shareId: '' })).forEach((s) => out.push({ k: 'Apartado', t: s.name, n: store.count('notes', (n) => m_notes.secIdOf(n) === s.id), href: m_notes.bookHref({ ref: store.get('notebooks', s.nbId) ? s.nbId : `~s~${s.id}` }) }));
    store.all('notes', (n) => n.shareId === sid && !inScope(sp, 'notes', { ...n, shareId: '' }) && !m_notes.isPsi(n)).forEach((n) => out.push({ k: 'Nota', t: n.title || 'Sin título', href: m_notes.hrefById(n.id, '') }));
  }
  return out;
}
function boardTab(sp) {
  const own = sp.role === 'owner', ed = sp.role === 'editor', sid = sp.sid, t = today();
  const get = (c) => (own ? store.all(c, (r) => inScope(sp, c, r)) : listOf(sid, c));
  const open = (act, c, id) => (own ? `data-act="${act}" data-id="${id}"` : ed && c ? `data-act="sh.item2" data-s="${sid}" data-c="${c}" data-id="${id}"` : '');
  const items = [
    ...get('chores').filter((c) => !c.archived && c.nextDue).map((c) => ({ d: c.nextDue, k: 'hogar', title: c.title, act: own ? open('chore.edit', '', c.id) : '', done: ed && c.nextDue <= t ? c.id : '' })),
    ...get('events').filter((e) => (e.endDate || e.date) >= t).map((e) => ({ d: e.date, time: e.time, k: 'evento', title: e.title, act: open('event.edit', 'events', e.id) })),
    ...get('plans').filter((p) => p.date >= t && !p.done).map((p) => ({ d: p.date, time: p.time, k: 'plan', title: p.title, act: open('plan.edit', 'plans', p.id) })),
  ].sort((a, b) => `${a.d}${a.time || ''}`.localeCompare(`${b.d}${b.time || ''}`));
  const limit = new Date(`${t}T12:00:00`); limit.setDate(limit.getDate() + 7);
  const big = items.filter((x) => x.d <= limit.toISOString().slice(0, 10)).slice(0, 5), rest = items.filter((x) => !big.includes(x));
  const card = (x) => ({ k: x.k, t: x.title, act: x.act, w: `${x.d <= t ? 'Hoy' : fmtShort(x.d)}${x.time ? ` · ${x.time}` : ''}`, extra: x.done ? `<button class="btn soft sm" data-act="sh.done" data-s="${sid}" data-id="${x.done}">Hecha</button>` : '' });
  return globalThis.__cork([
    { h: 'Cuadernos y notas', small: true, items: sharedNotebooks(sp).map((x) => ({ k: 'nota', tag: x.k, w: x.n === undefined ? '' : x.n === 1 ? '1 nota' : `${x.n} notas`, t: x.t, act: `data-act="nav" data-href="${x.href}"` })) },
    { h: 'Lo próximo', items: big.map(card) },
    { h: 'Más adelante', small: true, items: rest.map(card) },
  ]);
}
function bookTab(sp) {
  const l = sharedNotebooks(sp), rest = sp.role === 'reader' ? [] : m_notes.books().filter((b) => !b.src && b.kind === 'nb' && !b.rec.shareId && !m_notes.other(b.rec));
  return `${l.length ? `<div class="list">${l.map((x) => `<a class="row" href="${x.href}"><span class="row-main"><span class="row-title">${esc(x.t)}</span><span class="row-meta">${x.k}${x.n === undefined ? '' : ` · ${x.n === 1 ? '1 nota' : `${x.n} notas`}`}</span></span>${svg('right')}</a>`).join('')}</div>` : '<p class="card">Aún no hay cuadernos compartidos.</p>'}
    ${rest.length ? `<details class="card"><summary>Compartir otro cuaderno</summary><form data-submit="sh.addbooks" data-s="${sp.sid}">${rest.map((b) => `<label class="row check-row"><input type="checkbox" name="nb[]" value="${b.id}"><span class="row-main"><span class="row-title">${esc(b.name)}</span></span></label>`).join('')}<button class="btn primary wide" type="submit">Compartir</button></form></details>` : ''}
    ${sp.role === 'reader' ? '' : '<p class="muted small">Para compartir solo un apartado o una nota, ábrelo en Cuadernos y elige «···» › Compartir.</p>'}`;
}
function settingsBox(sp) {
  const own = sp.role === 'owner';
  const sw = (k, label, on) => `<label class="toggle"><input type="checkbox" data-change="sh.sw" data-s="${sp.sid}" data-k="${k}" ${on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${label}</span></label>`;
  return `<details class="set-sec" ${globalThis.__shOpen ? 'open' : ''} ontoggle="globalThis.__shOpen=this.open"><summary><strong>Ajustes</strong></summary>
    ${own ? `${sw('all', 'Compartir todo', SWITCHES.every(([k]) => sp[k]))}<hr>${SWITCHES.map(([k, l]) => sw(k, l, !!sp[k])).join('')}
      <hr>${sw('pair', 'Pareja: citas e ideas<small>Solo para tu pareja: no entra en «Compartir todo»</small>', !!sp.pair)}
      <div class="row"><span class="row-main">Cuadernos, apartados y notas</span><button class="btn soft sm" data-act="sh.tab" data-v="cuaderno">Elegir</button></div>
      <p class="label">Códigos para invitar</p>${[['Editor', sp.editor], ['Lector', sp.reader]].filter((x) => x[1]).map(([l, v]) => `<div class="row"><span class="row-main">${l}: <strong>${esc(v)}</strong></span><button class="btn soft sm" data-act="sh.copy" data-v="${esc(v)}">Copiar</button></div>`).join('')}
      <div class="quick-row"><button class="btn soft sm" data-act="sh.rename" data-id="${sp.sid}">Cambiar nombres</button><button class="btn ghost sm" data-act="sh.rotate" data-id="${sp.sid}">Cambiar códigos</button><button class="btn ghost sm danger-text" data-act="sh.delete" data-id="${sp.sid}">Dejar de compartir</button></div>`
    : `<p class="small muted">Qué se comparte lo decide quien creó el espacio.</p><button class="btn ghost sm danger-text" data-act="sh.leave" data-id="${sp.sid}">Salir de este espacio</button>`}</details>`;
}
reg({ 'sh.tab'(el) { shTab = el.dataset.v; store.emit({ ui: true }); } });
regSubmit({
  'sh.addbooks'(o, form) {
    const ids = o.nb || [];
    if (!ids.length) { toast('Elige al menos un cuaderno.'); return; }
    ids.forEach((id) => m_notes.setShare('notebooks', id, form.dataset.s)); soon(200);
  },
});
regChange({
  'sh.sw'(el) {
    const sp = spaceById(el.dataset.s), keys = el.dataset.k === 'all' ? SWITCHES.map(([k]) => k) : [el.dataset.k];
    patchSpace(sp.sid, Object.fromEntries(keys.map((k) => [k, el.checked])));
    if (el.dataset.k === 'pair') m_pair.shareWith(el.checked ? sp.sid : '');
    if (!el.checked) for (const [coll, flag] of Object.entries(ALL)) {
      // Se actualiza la fecha para que la retirada llegue a la otra persona
      if (keys.includes(flag)) store.all(coll, (r) => r.shareId !== sp.sid).forEach((r) => store.patch(coll, r.id, {}));
    }
    soon(200);
  },
});

// Al terminar un espacio, lo que está en mis datos se queda conmigo y deja de compartirse
function keepMine(sp) {
  LIVE.flatMap((c) => store.all(c, (r) => r.shareId === sp.sid || (m_notes.other(r) && inScope(sp, c, r))).map((r) => [c, r.id])).forEach(([c, id]) => store.patch(c, id, { ...(store.get(c, id).shareId === sp.sid ? { shareId: '' } : {}), bid: '', by: '' }));
}

const View = {
  title: 'Compartido',
  render({ params }) {
    const sp = params[0] && spaceById(params[0]);
    if (!sp) return home();
    const c = cacheOf(sp.sid), own = sp.role === 'owner';
    const go = (href, label) => (own ? `<a class="btn soft wide" href="${href}">${label}</a>` : '');
    const body = {
      tablon: () => zonesCard(sp) + boardTab(sp),
      menu: () => extraView(sp, ['menus']) + guestView(sp, ['pantry']) + go('#/cocina/menu', 'Abrir La nevera'),
      recetas: () => extraView(sp, ['recipes']) + go('#/cocina/recetas', 'Abrir Recetas'),
      compra: () => guestView(sp, ['shopping']) + go('#/cocina/compra', 'Abrir mi lista'),
      gastos: () => window.__station(sp), // la misma pantalla que la pestaña La Estación
      cuaderno: () => bookTab(sp),
    }[shTab]();
    return `${head(esc(nameOf(sp)), '#/compartido', 'Compartido', `<button class="btn soft sm" data-act="sh.refresh">${svg('sync')} Actualizar</button>`)}
      ${c.error ? `<p class="hint-card">${esc(c.error)}</p>` : ''}
      ${tabs(TABS.map(([id, label]) => ({ id, label })), shTab, 'sh.tab')}
      <div class="tab-body">${body}</div>${settingsBox(sp)}`;
  },
  mount() { soon(300); },
};
// mount se llama en cada repintado: solo pide datos al entrar
let shown = '';
View.mount = () => { if (shown !== location.hash) { shown = location.hash; soon(300); } };
window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/compartido')) shown = ''; });

window.__shareField = (cur) => (targets().length ? shareField(cur) : '');
// Selector «Compartir con» para eventos, tareas de casa, cuadernos, apartados y notas
function shareField(current, psi) {
  const own = targets(), name = (s) => (own.filter((x) => whoOf(x.sid) === whoOf(s.sid)).length > 1 ? `${whoOf(s.sid)} · ${nameOf(s)}` : whoOf(s.sid));
  if (!own.length) return '<p class="muted small">Para compartirlo, crea antes un espacio en Mi espacio → Compartido.</p>';
  return field('Compartir con', `<select name="shareId"><option value="">No compartir</option>${own.map((s) => `<option value="${s.sid}" ${s.sid === current ? 'selected' : ''}>${esc(name(s))}</option>`).join('')}</select>`,
    psi ? 'Las notas para el psicólogo/psiquiatra no se comparten nunca.' : '');
}

reg({
  'sh.new'() {
    openSheet({
      title: 'Crear un espacio',
      body: field('Tu nombre', `<input name="me" required maxlength="30" value="${esc(store.settings.name || '')}">`)
        + field('Nombre de la otra persona', '<input name="partner" required maxlength="30">')
        + field('Nombre del espacio', '<input name="name" maxlength="40" placeholder="Ej.: Casa">'),
      submit: 'Crear',
      onSubmit(o) {
        const me = str(o.me, 30).trim(), partner = str(o.partner, 30).trim();
        if (!me || !partner) return false;
        const name = str(o.name, 40).trim() || `Con ${partner}`;
        store.setSettings({ name: me });
        api({ a: 'create' }).then((r) => {
          saveSpaces([...spaces(), { sid: r.sid, role: 'owner', name, partner, code: r.owner, editor: r.editor, reader: r.reader, shop: false, pantry: false }]);
          location.hash = `#/compartido/${r.sid}`;
          soon(100);
        }).catch((e) => toast(e.message));
      },
    });
  },
  'sh.join'() {
    openSheet({
      title: 'Tengo un código',
      body: field('Código', '<input name="code" placeholder="E-XXXX-XXXX-XXXX" autocapitalize="characters" autofocus>'),
      submit: 'Entrar',
      onSubmit(o) {
        const code = String(o.code || '').toUpperCase().replace(/\s+/g, '');
        if (!code) return false;
        api({ a: 'sync', code, since: 0 }).then((r) => {
          const old = spaceById(r.sid);
          if (old?.role === 'owner') { toast('Ese espacio es tuyo: ya lo tienes.'); return; }
          const c = { seq: r.seq, recs: {}, dirty: {}, error: '' };
          merge(c, r.records); putCache(r.sid, c);
          const sp = { sid: r.sid, role: r.role, code, name: c.recs['meta/space']?.r?.name || '' };
          saveSpaces(old ? spaces().map((s) => (s.sid === r.sid ? sp : s)) : [...spaces(), sp]);
          location.hash = `#/compartido/${r.sid}`;
        }).catch((e) => toast(e.message));
      },
    });
  },
  'sh.summary'() { store.setLocal('shareSummary', !store.getLocal('shareSummary'), { silent: true }); store.emit({ ui: true }); },
  'sh.rename'(el) {
    const sp = spaceById(el.dataset.id), own = sp.role === 'owner';
    const oldMe = str(store.settings.name, 30).trim();
    const oldOther = sp.partner || listOf(sp.sid, 'members').map((m) => m.name).find((n) => norm(n) !== norm(oldMe)) || '';
    openSheet({ title: 'Nombres', submit: 'Guardar',
      body: field('Tu nombre', `<input name="me" required maxlength="30" value="${esc(oldMe)}">`)
        + field('Nombre de la otra persona', `<input name="partner" required maxlength="30" value="${esc(oldOther)}">`)
        + (own ? field('Nombre del espacio', `<input name="name" maxlength="40" value="${esc(sp.name)}">`) : ''),
      onSubmit(o) {
        const me = str(o.me, 30).trim(), partner = str(o.partner, 30).trim();
        if (!me || !partner) return false;
        const moved = (w) => (oldMe && w === oldMe ? me : oldOther && w === oldOther ? partner : w);
        store.all('chores').forEach((c) => { if (moved(c.who) !== c.who) store.patch('chores', c.id, { who: moved(c.who) }); });
        store.all('chores', (c) => c.rota).forEach((c) => store.patch('chores', c.id, { rota: { ...c.rota, people: c.rota.people.map(moved) } }));
        store.setSettings({ name: me });
        patchSpace(sp.sid, own ? { partner, name: str(o.name, 40).trim() || sp.name } : { partner });
        store.emit({ ui: true }); soon(200);
      } });
  },
  'sh.refresh'() { syncAll().then(() => toast('Actualizado.')); },
  async 'sh.copy'(el) { try { await navigator.clipboard.writeText(el.dataset.v); toast('Código copiado.'); } catch { toast('Mantén pulsado el código para copiarlo.'); } },
  async 'sh.rotate'(el) {
    const sp = spaceById(el.dataset.id);
    if (!(await confirmSheet('Los códigos actuales dejan de valer. Quien quieras que siga tendrá que escribir el nuevo.', { ok: 'Cambiar' }))) return;
    try { const r = await api({ a: 'rotate', code: sp.code }); patchSpace(sp.sid, r); toast('Códigos nuevos listos.'); } catch (e) { toast(e.message); }
  },
  async 'sh.delete'(el) {
    const sp = spaceById(el.dataset.id);
    if (!(await confirmSheet('Las otras personas dejarán de verlo. Tus notas, tareas y listas se quedan contigo.', { ok: 'Dejar de compartir', danger: true }))) return;
    try {
      await api({ a: 'delete', code: sp.code });
      keepMine(sp);
      saveSpaces(spaces().filter((s) => s.sid !== sp.sid)); dropCache(sp.sid); location.hash = '#/compartido';
    } catch (e) { toast(e.message); }
  },
  async 'sh.leave'(el) {
    const sid = el.dataset.id;
    if (!(await confirmSheet('Dejarás de ver este espacio. Para volver necesitarás el código.', { ok: 'Salir' }))) return;
    keepMine(spaceById(sid)); saveSpaces(spaces().filter((s) => s.sid !== sid)); dropCache(sid); location.hash = '#/compartido';
  },
  'sh.del'(el) { edit(el.dataset.s, el.dataset.c, el.dataset.id, { deleted: true }); },
  'sh.done'(el) {
    const c = recOf(el.dataset.s, 'chores', el.dataset.id);
    if (!c) return;
    edit(el.dataset.s, 'chores', el.dataset.id, { ...c, lastDone: today(), nextDue: nextChoreDate(c, today()) });
    globalThis.__askWho?.(c, { sid: el.dataset.s, id: el.dataset.id });
    toast('Marcada como hecha.');
  },
  'sh.chorestep'(el) {
    const { s, id, step } = el.dataset, c = recOf(s, 'chores', id);
    if (!c) return;
    const set = new Set(c.prog?.due === c.nextDue ? c.prog.done : []);
    if (set.has(step)) set.delete(step); else set.add(step);
    if (c.steps.every((x) => set.has(x.id))) { edit(s, 'chores', id, { ...c, lastDone: today(), nextDue: nextChoreDate(c, today()) }); globalThis.__askWho?.(c, { sid: s, id }); toast('¡Hecha!', { emoji: '✨' }); return; }
    edit(s, 'chores', id, { ...c, prog: { due: c.nextDue, done: [...set] } });
  },
});
regChange({
  'sh.buy'(el) { const p = recOf(el.dataset.s, 'shopping', el.dataset.id); if (p) edit(el.dataset.s, 'shopping', el.dataset.id, { ...p, bought: el.checked }); },
});
regSubmit({
  'sh.add'(o, form) {
    const name = str(o.name).trim();
    if (!name) return;
    const { s, c } = form.dataset;
    const dup = listOf(s, c).find((p) => norm(p.name) === norm(name) && !p.bought);
    if (dup) { if (c === 'shopping' || c === 'pantry') { form.reset(); edit(s, c, dup.id, { ...dup, qty: globalThis.__more(dup.qty) }); toast('Ya estaba: he sumado uno.'); } else toast('Ya estaba en la lista.'); return; }
    form.reset();
    edit(s, c, uid(), c === 'chores' ? { title: name, who: 'equipo', every: Number(o.every) || 7, nextDue: today() } : { name, section: guessSection(name), qty: '', bought: false, addedAt: today() });
  },
});
reg({ 'sh.pan'(el) {
  const { s: sid, id } = el.dataset, p = recOf(sid, 'pantry', id); if (!p) return;
  const f = (l, n, t = 'text') => field(l, `<input type="${t}" name="${n}" value="${esc(p[n] || '')}">`);
  openSheet({ title: 'Producto', submit: 'Guardar', body: f('Nombre', 'name') + f('Cantidad', 'qty') + f('Precio (€)', 'price') + f('Supermercado', 'store') + f('Caducidad', 'expiry', 'date'), onSubmit(o) { if (!o.name) return false; edit(sid, 'pantry', id, { ...p, ...o }); } });
} });
window.__sharedRecipes = () => guests().flatMap((sp) => {
  const from = listOf(sp.sid, 'members').map((m) => m.name).find((n) => norm(n) !== norm(store.settings.name || '')) || nameOf(sp);
  return listOf(sp.sid, 'recipes').map((r) => ({ ...r, key: `sh:${sp.sid}:${r.id}`, from }));
});
return { View, shareField, spaces, guests, targets, pid, seen, listOf, recOf, edit, whoOf, whoSees, flagOn, patchSpace, spaceById };
})();

