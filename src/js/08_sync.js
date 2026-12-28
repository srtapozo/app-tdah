// ===== js/sync.js =====
const m_sync = (() => {
const { store, COLLECTIONS } = m_store;
const { debounce } = m_utils;
// Sincronización entre dispositivos (iPad, Android, PC) con el servidor de Cloudflare (servidor/worker.txt).
// Local-first: todo funciona sin conexión; al sincronizar se fusiona registro a registro (gana el cambio más reciente).



const cfg = () => store.getLocal('sync', { server: '', code: '', auto: true, lastSeq: 0, lastSync: null, status: '' });
const setCfg = (patch) => store.setLocal('sync', { ...cfg(), ...patch }, { silent: true });

// Ni GitHub ni un archivo suelto guardan datos o mandan avisos: desde ahí se usa el servidor de Cloudflare.
// En cualquier otra dirección, el servidor es el de la propia dirección.
const HOME = globalThis.__TDAH_SERVER ?? (/\.github\.io$/.test(location.hostname) || !/^https?:$/.test(location.protocol) ? '__SERVER__' : '');
function apiBase() {
  const s = cfg().server?.trim().replace(/\/+$/, '');
  return s || HOME;
}
const spaceId = () => cfg().code?.trim() || `dev-${store.local.deviceId}`;
const isConfigured = () => !!cfg().code?.trim();

let running = false;
let lastError = '';

async function syncNow({ quiet = true } = {}) {
  if (!isConfigured() || running || !navigator.onLine) return { ok: false, skipped: true };
  running = true;
  try {
    const c = cfg();
    const post = async (since, changes) => {
      const res = await fetch(`${apiBase()}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ space: c.code.trim(), since, device: store.local.deviceId, changes }),
      });
      if (!res.ok) throw new Error(res.status === 404 ? 'El servidor no tiene sincronización (¿usas el servidor de Node?)' : `Error ${res.status}`);
      return res.json();
    };
    // La primera vez con un código, antes de enviar nada se mira lo que ya tiene y se junta con lo de aquí
    let since = c.lastSeq || 0, joined = 0;
    if (c.join) { const first = await post(0, []); joined = store.meet(first.records || []); since = first.seq; }
    // Lo nuevo de la V2.48 va en un segundo envío: si un servidor antiguo no lo admite, el resto se sincroniza igual
    const all = store.pendingChanges(), extra = all.filter((x) => ['notebooks', 'sections', 'dates', 'mensajes'].includes(x.c));
    let changes = all.filter((x) => !extra.includes(x)), data = await post(since, changes);
    if (extra.length) {
      try { const more = await post(data.seq, extra); data = { ...more, records: [...(data.records || []), ...(more.records || [])] }; changes = all; } catch (e) { console.warn('Cuadernos y Pareja, sin sincronizar:', e.message); }
    }
    store.markSynced(changes);
    const n = store.applyRemote(data.records || []);
    setCfg({ join: false, lastSeq: data.seq, lastSync: Date.now(), status: 'ok' });
    lastError = '';
    return { ok: true, sent: changes.length, received: n + joined };
  } catch (e) {
    lastError = e.message || 'Sin conexión con el servidor';
    setCfg({ status: lastError });
    if (!quiet) throw e;
    return { ok: false, error: lastError };
  } finally {
    running = false;
  }
}

const syncSoon = debounce(() => { if (cfg().auto !== false) syncNow(); }, 2500);

function setupSync(code, server) {
  setCfg({ code: code.trim(), server: (server || '').trim(), lastSeq: 0, join: true, cols: COLLECTIONS.length });
  // Marca todo como pendiente para subir lo que ya hay en este dispositivo
  for (const [c, recs] of Object.entries(store.data)) for (const id of Object.keys(recs)) store.dirty[`${c}/${id}`] = recs[id].updatedAt;
  store.saveNow();
}
function disableSync() { setCfg({ code: '', lastSeq: 0, status: '' }); }

async function serverAvailable() {
  try {
    const r = await fetch(`${apiBase()}/api/health`, { cache: 'no-store' });
    if (!r.ok) return false;
    return await r.json();
  } catch { return false; }
}

function startAutoSync() {
  // Si esta versión trae colecciones nuevas, se pide todo una vez: la anterior pudo recibirlas sin saber guardarlas
  if (isConfigured() && cfg().cols !== COLLECTIONS.length) setCfg({ cols: COLLECTIONS.length, lastSeq: 0 });
  store.on((info) => { if (info?.data) syncSoon(); });
  setInterval(() => { if (!document.hidden && cfg().auto !== false) syncNow(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  window.addEventListener('online', () => syncNow());
  syncNow();
}

const getLastError = () => lastError;
return { cfg, apiBase, spaceId, isConfigured, syncNow, syncSoon, setupSync, disableSync, serverAvailable, startAutoSync, getLastError };
})();

