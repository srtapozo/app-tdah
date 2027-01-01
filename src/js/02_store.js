// ===== js/store.js =====
const m_store = (() => {
const { uid, debounce } = m_utils;
// Almacén local-first. Cada colección guarda registros {id, ..., updatedAt, deleted?}.
// Los cambios se marcan como "pendientes" para la sincronización (last-write-wins por registro).


const KEY = 'tdah.data.v1';
const LOCAL_KEY = 'tdah.local.v1';

// ¿Deja este navegador guardar datos? (algunos lo bloquean en modo privado o al abrir archivos sueltos)
const storageOK = (() => {
  try { localStorage.setItem('tdah.test', '1'); localStorage.removeItem('tdah.test'); return true; } catch { return false; }
})();

const noSave = storageOK ? '' : /^https?:$/.test(location.protocol) ? '⚠️ <strong>Este navegador no deja guardar datos</strong>: al cerrar la pestaña se perderá lo que apuntes.'
  : '⚠️ Abierta desde un archivo, aquí la app no puede guardar: sirve para probarla, pero al cerrarla empieza de cero. Para que se quede lo que apuntes, entra en <a href="https://__WEB__/">__WEB__</a>.';

const COLLECTIONS = [
  'huecos',
  'tasks', 'events', 'days', 'followups',
  'chores', 'subjects', 'topics', 'reviews', 'mocks',
  'menus', 'pantry', 'shopping', 'months', 'recipes', 'notes', 'prodmem',
  'health', 'hlog', 'projects', 'media', 'plans', 'goals',
  'blocks', 'notices', 'calSources', 'calCache', 'settings', 'periods', 'symptoms', 'intim',
  'sky', 'monthsCasa', 'plan', 'wallets', 'cats', 'dayblocks', 'gpay', 'people',
  'notebooks', 'sections', 'dates',
  'mensajes', 'ideas', 'muebles', 'cosas',
  'hitos', 'circulos', 'vigias',
];

const DEFAULT_SETTINGS = {
  id: 'main',
  name: '',
  theme: 'auto',
  bg: 'liso',
  iconStyle: 'line',
  avatar: '🙂',
  avatarMode: 'auto',
  bio: '',
  gamify: true,
  coins: 0,
  diamonds: 0,
  rewardLog: [],
  readMin10: 0,
  linkBoard: true,
  fontScale: 1,
  reduceMotion: false,
  dayStart: '08:00',
  dayEnd: '23:00',
  defaultHour: '09:00',
  batteryHour: '09:00',
  remStartOn: true,
  remStartAt: '08:30',
  remEndOn: true,
  remEndAt: '21:30',
  defaultReminders: [1440, 60, 10],
  paymentReminders: [4320, 1440, 0],
  studyReminders: [30, 5],
  moduleEmoji: {},
  anchor: [
    { id: 'a1', emoji: '🌬️', text: 'Respirar despacio 1 minuto', kind: 'breath' },
    { id: 'a2', emoji: '🖐️', text: 'Ejercicio 5-4-3-2-1 (volver al presente)', kind: 'grounding' },
    { id: 'a3', emoji: '💧', text: 'Beber un vaso de agua fresca' },
    { id: 'a4', emoji: '🎵', text: 'Poner una canción que me guste' },
    { id: 'a5', emoji: '🧘', text: 'Estirarme 2 minutos' },
    { id: 'a6', emoji: '🚶', text: 'Caminar 5 minutos, aunque sea por casa' },
    { id: 'a7', emoji: '🪟', text: 'Mirar por la ventana y nombrar 3 colores' },
    { id: 'a8', emoji: '🧊', text: 'Lavarme la cara con agua fría' },
    { id: 'a9', emoji: '🍫', text: 'Un tentempié que me guste' },
    { id: 'a10', emoji: '🧹', text: 'Ordenar UNA sola superficie pequeña' },
  ],
};

class Store {
  constructor() {
    this.data = {};
    this.dirty = {}; // 'coll/id' -> updatedAt
    this.listeners = new Set();
    this.local = {};
    this._save = debounce(() => this.saveNow(), 250);
    this._emitQueued = false;
    this.load();
  }

  load() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { raw = {}; }
    this.data = { ...raw.data }; // también lo que no conozca: si alguna vez se vuelve a una versión anterior, no se pierde
    for (const c of COLLECTIONS) this.data[c] ||= {};
    this.dirty = raw.dirty || {};
    try { this.local = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); } catch { this.local = {}; }
    if (!this.local.deviceId) { this.local.deviceId = uid(); this.saveLocal(); }
  }

  saveNow() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ data: this.data, dirty: this.dirty }));
    } catch (e) {
      console.error('No se pudo guardar', e);
    }
  }
  saveLocal() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(this.local)); } catch {} }

  // Datos solo de este dispositivo (sesión de enfoque, cronómetro, config. de sync...)
  getLocal(key, def) { return this.local[key] ?? def; }
  setLocal(key, val, { silent = false } = {}) {
    if (val === undefined) delete this.local[key]; else this.local[key] = val;
    this.saveLocal();
    if (!silent) this.emit({ local: key });
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  // Agrupa los cambios de un mismo instante en una sola notificación: {data, remote, local, ui}
  emit(info = {}) {
    const p = (this._pend ||= {});
    if (info.coll || info.import) p.data = true;
    if (info.remote) p.remote = true;
    if (info.local) p.local = true;
    if (info.ui) p.ui = true;
    if (this._emitQueued) return;
    this._emitQueued = true;
    queueMicrotask(() => {
      this._emitQueued = false;
      const x = this._pend || {};
      this._pend = null;
      for (const fn of this.listeners) { try { fn(x); } catch (e) { console.error(e); } }
    });
  }

  // ---------- Lectura ----------
  all(coll, filter) {
    const out = [];
    for (const r of Object.values(this.data[coll] || {})) {
      if (r.deleted) continue;
      if (!filter || filter(r)) out.push(r);
    }
    return out;
  }
  get(coll, id) {
    const r = this.data[coll]?.[id];
    return r && !r.deleted ? r : null;
  }
  count(coll, filter) { return this.all(coll, filter).length; }

  // ---------- Escritura ----------
  _stamp(coll, id) {
    const prev = this.data[coll]?.[id]?.updatedAt || 0;
    return Math.max(Date.now(), prev + 1);
  }
  put(coll, rec) {
    if (!rec.id) rec.id = uid();
    const prev = this.data[coll][rec.id];
    const r = { ...rec, createdAt: rec.createdAt || prev?.createdAt || Date.now(), updatedAt: this._stamp(coll, rec.id) };
    delete r.deleted;
    this.data[coll][r.id] = r;
    this.dirty[`${coll}/${r.id}`] = r.updatedAt;
    this._save();
    this.emit({ coll, id: r.id });
    return r;
  }
  patch(coll, id, changes) {
    const cur = this.get(coll, id);
    if (!cur) return null;
    return this.put(coll, { ...cur, ...changes });
  }
  del(coll, id) {
    if (!this.data[coll][id]) return;
    const r = { id, deleted: true, updatedAt: this._stamp(coll, id) };
    this.data[coll][id] = r;
    this.dirty[`${coll}/${id}`] = r.updatedAt;
    this._save();
    this.emit({ coll, id });
  }
  // Copia profunda para poder deshacer
  snapshot(coll, id) {
    const r = this.data[coll]?.[id];
    return r ? JSON.parse(JSON.stringify(r)) : null;
  }
  restore(coll, snap) {
    if (!snap) return;
    if (snap.deleted) this.del(coll, snap.id); else this.put(coll, snap);
  }

  // ---------- Ajustes (sincronizados) ----------
  get settings() {
    const s = this.data.settings.main;
    return { ...DEFAULT_SETTINGS, ...(s && !s.deleted ? s : {}) };
  }
  setSettings(patch) {
    this.put('settings', { ...this.settings, ...patch, id: 'main' });
  }

  // ---------- Sincronización ----------
  pendingChanges() {
    const out = [];
    for (const key of Object.keys(this.dirty)) {
      const [c, ...rest] = key.split('/');
      const id = rest.join('/');
      const r = this.data[c]?.[id];
      if (r) out.push({ c, id, u: r.updatedAt, r });
    }
    return out;
  }
  markSynced(changes) {
    for (const ch of changes) {
      const key = `${ch.c}/${ch.id}`;
      if (this.dirty[key] === ch.u) delete this.dirty[key];
    }
    this._save();
  }
  applyRemote(records) {
    let changed = 0;
    for (const { c, id, u, r } of records) {
      if (!this.data[c]) continue;
      const cur = this.data[c][id];
      if (!cur || u > (cur.updatedAt || 0)) {
        this.data[c][id] = { ...r, updatedAt: u };
        delete this.dirty[`${c}/${id}`];
        changed++;
      }
    }
    if (changed) { this._save(); this.emit({ remote: true }); }
    return changed;
  }

  // Juntar por primera vez dos sitios: una copia, o un código que ya tenía cosas.
  // En lo que existe en los dos (los ajustes, sobre todo) manda el que tiene mucha más vida: si no, un móvil recién
  // estrenado pisaría los ajustes de siempre. Si están parecidos, lo más reciente. Los espacios compartidos se suman.
  meet(records) {
    const live = (r) => r && !r.deleted && !r.starter, shares = (r) => (live(r) && Array.isArray(r.shares) ? r.shares : []);
    const mine = Object.entries(this.data).reduce((n, [c, recs]) => n + (c === 'settings' ? 0 : Object.values(recs).filter(live).length), 0);
    const theirs = records.filter((x) => x.c !== 'settings' && live(x.r)).length;
    const known = [...shares(this.data.settings.main), ...shares(records.find((x) => x.c === 'settings' && x.id === 'main')?.r)];
    const isNew = theirs > mine * 4, isMain = mine > theirs * 4;
    if (isNew) for (const t of Object.values(this.data.tasks)) if (t.starter && t.status === 'todo') { delete this.data.tasks[t.id]; delete this.dirty[`tasks/${t.id}`]; }
    for (const { c, id, u } of records) {
      const cur = this.data[c]?.[id];
      if (!cur) continue;
      if (isNew) cur.updatedAt = Math.min(cur.updatedAt || 0, u - 1);
      else if (isMain) { cur.updatedAt = Math.max(cur.updatedAt || 0, u + 1); this.dirty[`${c}/${id}`] = cur.updatedAt; }
    }
    const n = this.applyRemote(records), now = shares(this.settings);
    const lost = known.filter((s, i) => ![...now, ...known.slice(0, i)].some((x) => x.sid === s.sid));
    if (lost.length) this.setSettings({ shares: [...now, ...lost] });
    return n;
  }

  // ---------- Copia de seguridad ----------
  exportJSON() {
    return { app: 'BrainHouse', version: 1, appVersion: 'V__VERSION__', exportedAt: new Date().toISOString(), data: this.data };
  }
  importJSON(obj) {
    if (!obj?.data) throw new Error('Archivo no válido');
    const recs = COLLECTIONS.flatMap((c) => Object.values(obj.data[c] || {}).map((r) => ({ c, id: r.id, u: r.updatedAt || 0, r })));
    this.meet(recs);
    for (const { c, id, u } of recs) if (this.data[c][id]?.updatedAt === u) this.dirty[`${c}/${id}`] = u;
    this.saveNow();
    this.emit({ import: true });
  }
  resetAll() {
    for (const c of COLLECTIONS) {
      for (const id of Object.keys(this.data[c])) {
        if (!this.data[c][id].deleted) this.del(c, id);
      }
    }
    this.saveNow();
  }
}

const store = new Store();
return { noSave, COLLECTIONS, DEFAULT_SETTINGS, store };
})();

