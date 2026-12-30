// ===== js/utils.js =====
const m_utils = (() => {

// Utilidades generales: fechas, formato, ids, escape de HTML.

// true en la versión de un solo archivo HTML (empaquetar.js): sin servidor, sin service worker.
const ONE_FILE = globalThis.__TDAH_ONE_FILE === true;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const pad = (n) => String(n).padStart(2, '0');
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// Normaliza texto para comparar (sin tildes, minúsculas, sin espacios extra)
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

// ---------- Fechas (cadenas locales YYYY-MM-DD) ----------
function dateStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const today = () => dateStr();
function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}
function addDays(s, n) {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}
function addMonths(key, n) { // key YYYY-MM
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
const diffDays = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000); // b - a
const weekday = (s) => parseDate(s).getDay(); // 0 = domingo
const weekStart = (s) => addDays(s, -((weekday(s) + 6) % 7)); // lunes
const monthKey = (s) => s.slice(0, 7);
const dayOfMonth = (s) => Number(s.slice(8, 10));
function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DAYS_LETTER = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const DAYS_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes primero

function fmtDate(s, opts = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return parseDate(s).toLocaleDateString('es-ES', opts);
}
const fmtShort = (s) => fmtDate(s, { day: 'numeric', month: 'short' });
function fmtMonth(key) {
  const [y, m] = key.split('-').map(Number);
  const t = new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function relDay(s) {
  if (!s) return 'Sin fecha';
  const d = diffDays(today(), s);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  if (d > 1 && d < 7) return cap(DAYS_LONG[weekday(s)]);
  return fmtShort(s);
}
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// ---------- Horas ----------
function toMin(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}
function fromMin(min) {
  min = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function nowHHMM() { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }

// Fecha+hora local -> milisegundos
function at(dateS, timeS = '00:00') {
  const [y, m, d] = dateS.split('-').map(Number);
  const [hh, mm] = (timeS || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0, 0).getTime();
}

function fmtDur(min) {
  min = Math.round(Number(min) || 0);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
function fmtClock(ms) {
  const neg = ms < 0;
  let s = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return (neg ? '-' : '') + (h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`);
}
// "en 2 h 10 min" / "hace 5 min"
function fmtUntil(ms) {
  const min = Math.round(ms / 60000);
  if (Math.abs(min) < 1) return 'ahora';
  return min > 0 ? `en ${fmtDur(min)}` : `hace ${fmtDur(-min)}`;
}

// Etiquetas para avisos (minutos antes)
function fmtOffset(min) {
  min = Number(min);
  if (min === 0) return 'En el momento';
  if (min % 10080 === 0) return `${min / 10080} sem antes`;
  if (min % 1440 === 0) return min === 1440 ? '1 día antes' : `${min / 1440} días antes`;
  if (min % 60 === 0) return `${min / 60} h antes`;
  return `${min} min antes`;
}

function fmtMoney(n) {
  return (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
}
// Un enlace pegado tal cual, con texto alrededor o sin «https://». Vacío si no hay; null si no vale
function linkOf(v) {
  const t = String(v || '').trim(); if (!t) return '';
  const sp = t.match(/^spotify:(track|album|playlist|artist|show|episode):([A-Za-z0-9]+)/); if (sp) return `https://open.spotify.com/${sp[1]}/${sp[2]}`;
  const u = t.match(/https?:\/\/[^\s<>"']+/i)?.[0] || (/^[\w-]+(\.[\w-]+)+([/?#][^\s<>"']*)?$/.test(t) ? `https://${t}` : '');
  try { return ['http:', 'https:'].includes(new URL(u).protocol) ? new URL(u).href.slice(0, 600) : null; } catch { return null; }
}
const num = (v) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'Buenas noches';
  if (h < 13) return 'Buenos días';
  if (h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// Receptor de avisos. Abierta desde un archivo en el móvil, la app puede tener prohibido hasta preguntar por él
const SW = (() => { try { return navigator.serviceWorker || null; } catch { return null; } })();

return { linkOf, ONE_FILE, SW, uid, esc, pad, clamp, pick, sum, debounce, norm, dateStr, today, parseDate, addDays, addMonths, diffDays, weekday, weekStart, monthKey, dayOfMonth, daysInMonth, DAYS_SHORT, DAYS_LETTER, DAYS_LONG, WEEK_ORDER, fmtDate, fmtShort, fmtMonth, relDay, cap, toMin, fromMin, nowMin, nowHHMM, at, fmtDur, fmtClock, fmtUntil, fmtOffset, fmtMoney, num, greeting, plural };
})();

