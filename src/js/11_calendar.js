// ===== js/calendar.js =====
const m_calendar = (() => {
const { store } = m_store;
const { today, addDays } = m_utils;
const { parseICS } = m_ics;
const { apiBase } = m_sync;
// Importación de calendarios de Google (Gmail) mediante su dirección iCal secreta o un archivo .ics.





async function fetchICS(url) {
  const clean = url.trim().replace(/^webcal:/i, 'https:');
  // 1) A través del servidor (evita el bloqueo CORS de Google)
  try {
    const r = await fetch(`${apiBase()}/api/ics`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: clean }) });
    if (r.ok) return await r.text();
    if (r.status !== 404) throw new Error((await r.text()) || `Error ${r.status}`);
  } catch (e) {
    if (!/Failed to fetch|NetworkError|404/i.test(e.message)) throw e;
  }
  // 2) Directo (solo funciona si el servidor del calendario permite CORS)
  const r2 = await fetch(clean);
  if (!r2.ok) throw new Error(`Error ${r2.status}`);
  return await r2.text();
}

async function refreshSource(src) {
  if (!src.url) return;
  try {
    const text = await fetchICS(src.url);
    if (!/BEGIN:VCALENDAR/.test(text)) throw new Error('La dirección no devuelve un calendario .ics');
    const events = parseICS(text, addDays(today(), -7), addDays(today(), 90));
    store.put('calCache', { id: src.id, events });
    store.patch('calSources', src.id, { lastSync: Date.now(), error: '', count: events.length });
    return events.length;
  } catch (e) {
    const msg = /Failed to fetch|NetworkError/i.test(e.message)
      ? 'No se pudo descargar. Para direcciones de Google hace falta el servidor de la app (server.js).'
      : e.message;
    store.patch('calSources', src.id, { error: msg });
    throw new Error(msg);
  }
}

async function refreshAll({ onlyStale = false } = {}) {
  const sources = store.all('calSources', (s) => s.url && s.enabled !== false);
  let total = 0;
  for (const s of sources) {
    if (onlyStale && s.lastSync && Date.now() - s.lastSync < 3 * 3600000) continue;
    try { total += (await refreshSource(s)) || 0; } catch {}
  }
  return total;
}

function importICSFile(name, text) {
  if (!/BEGIN:VCALENDAR/.test(text)) throw new Error('El archivo no parece un calendario .ics');
  const events = parseICS(text, addDays(today(), -7), addDays(today(), 365));
  const src = store.put('calSources', { name: name.replace(/\.ics$/i, ''), url: '', color: '#a78bfa', enabled: true, lastSync: Date.now(), count: events.length, kind: 'file' });
  store.put('calCache', { id: src.id, events });
  return events.length;
}
return { refreshSource, refreshAll, importICSFile };
})();

