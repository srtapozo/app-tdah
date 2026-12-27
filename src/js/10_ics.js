// ===== js/ics.js =====
const m_ics = (() => {
const { pad, dateStr, addDays } = m_utils;
// Lector de calendarios iCalendar (.ics), como los de Google Calendar / Gmail.
// Soporta eventos de día completo, zonas horarias, repeticiones (RRULE), excepciones (EXDATE) y cambios puntuales.


function unfold(text) { return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, ''); }

function parseLine(line) {
  const i = line.indexOf(':');
  if (i < 0) return null;
  const head = line.slice(0, i), value = line.slice(i + 1);
  const [name, ...ps] = head.split(';');
  const params = {};
  for (const p of ps) { const [k, v] = p.split('='); params[k.toUpperCase()] = (v || '').replace(/^"|"$/g, ''); }
  return { name: name.toUpperCase(), params, value };
}
const unescapeText = (s) => (s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

// ---------- Zonas horarias ----------
const dtfCache = {};
function tzOffset(utcMs, tz) {
  const f = (dtfCache[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - utcMs;
}
function wallToMs(w, tz) {
  if (tz === 'UTC') return Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  if (tz === 'local' || !tz) return new Date(w.y, w.mo - 1, w.d, w.h, w.mi, w.s).getTime();
  try {
    const guess = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
    const o1 = tzOffset(guess, tz);
    let utc = guess - o1;
    const o2 = tzOffset(utc, tz);
    if (o2 !== o1) utc = guess - o2;
    return utc;
  } catch {
    return new Date(w.y, w.mo - 1, w.d, w.h, w.mi, w.s).getTime();
  }
}

function parseDT(prop) {
  if (!prop) return null;
  const v = prop.value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
  if (!m) return null;
  const allDay = prop.params.VALUE === 'DATE' || !m[4];
  const w = { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) };
  const tz = allDay ? 'local' : m[7] ? 'UTC' : prop.params.TZID || 'local';
  return { w, tz, allDay };
}
function parseDuration(v) {
  const m = (v || '').match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/);
  if (!m) return 0;
  return ((+m[2] || 0) * 10080 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0) + (+m[6] || 0) / 60);
}

// Aritmética de calendario sobre "fecha de pared" (sin DST)
const wallDate = (w) => new Date(Date.UTC(w.y, w.mo - 1, w.d));
const withDate = (w, dt) => ({ ...w, y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
const addD = (dt, n) => new Date(dt.getTime() + n * 86400000);
const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

function expandRRule(start, rule, fromMs, toMs, maxN = 800) {
  const r = Object.fromEntries(rule.split(';').map((p) => p.split('=')).map(([k, v]) => [k.toUpperCase(), v]));
  const freq = r.FREQ, interval = Math.max(1, +r.INTERVAL || 1);
  const count = r.COUNT ? +r.COUNT : Infinity;
  let until = Infinity;
  if (r.UNTIL) { const u = parseDT({ value: r.UNTIL, params: {} }); until = wallToMs(u.w, u.tz === 'local' && start.tz !== 'local' ? start.tz : u.tz) + (u.allDay ? 86399000 : 0); }
  const byday = r.BYDAY ? r.BYDAY.split(',') : null;
  const bymd = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null;
  const out = [];
  let n = 0;
  const startMs = wallToMs(start.w, start.tz);
  const emit = (w) => {
    const ms = wallToMs(w, start.tz);
    if (ms < startMs) return true;
    if (ms > until || n >= count) return false;
    n++;
    if (ms >= fromMs && ms <= toMs) out.push(w);
    return ms <= toMs;
  };
  const base = wallDate(start.w);
  let guard = 0;
  if (freq === 'DAILY') {
    for (let dt = base; guard++ < 5000; dt = addD(dt, interval)) if (!emit(withDate(start.w, dt))) break;
  } else if (freq === 'WEEKLY') {
    const days = (byday || [Object.keys(WD).find((k) => WD[k] === base.getUTCDay())]).map((x) => WD[x.slice(-2)]).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const weekMon = addD(base, -((base.getUTCDay() + 6) % 7));
    outer: for (let wk = weekMon; guard++ < 3000; wk = addD(wk, 7 * interval)) {
      for (const d of days) if (!emit(withDate(start.w, addD(wk, (d + 6) % 7)))) break outer;
    }
  } else if (freq === 'MONTHLY') {
    outer2: for (let k = 0; guard++ < 1200; k += interval) {
      const y = base.getUTCFullYear(), mo = base.getUTCMonth() + k;
      const first = new Date(Date.UTC(y, mo, 1));
      const dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      let dates = [];
      if (byday) {
        for (const bd of byday) {
          const mm = bd.match(/^([+-]?\d+)?(\w\w)$/);
          if (!mm) continue;
          const wd = WD[mm[2]], nth = mm[1] ? +mm[1] : 0;
          const all = [];
          for (let d = 1; d <= dim; d++) if (new Date(Date.UTC(y, mo, d)).getUTCDay() === wd) all.push(d);
          if (nth > 0 && all[nth - 1]) dates.push(all[nth - 1]);
          else if (nth < 0 && all[all.length + nth]) dates.push(all[all.length + nth]);
          else if (!nth) dates.push(...all);
        }
      } else dates = (bymd || [base.getUTCDate()]).map((d) => (d < 0 ? dim + d + 1 : d)).filter((d) => d >= 1 && d <= dim);
      for (const d of dates.sort((a, b) => a - b)) if (!emit(withDate(start.w, new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), d))))) break outer2;
    }
  } else if (freq === 'YEARLY') {
    for (let k = 0; guard++ < 200; k += interval) {
      const dt = new Date(Date.UTC(base.getUTCFullYear() + k, base.getUTCMonth(), base.getUTCDate()));
      if (dt.getUTCDate() !== base.getUTCDate()) continue;
      if (!emit(withDate(start.w, dt))) break;
    }
  }
  return out.slice(0, maxN);
}

function toLocal(ms) {
  const d = new Date(ms);
  return { date: dateStr(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

// Devuelve eventos concretos entre fromDate y toDate (YYYY-MM-DD)
function parseICS(text, fromDate, toDate) {
  const lines = unfold(text).split('\n');
  const vevents = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line === 'BEGIN:VEVENT') { cur = { props: {}, exdates: [] }; continue; }
    if (line === 'END:VEVENT') { if (cur) vevents.push(cur); cur = null; continue; }
    if (!cur) continue;
    const p = parseLine(line);
    if (!p) continue;
    if (p.name === 'EXDATE') { for (const v of p.value.split(',')) cur.exdates.push(parseDT({ value: v, params: p.params })); }
    else if (!cur.props[p.name]) cur.props[p.name] = p;
  }
  const fromMs = new Date(`${fromDate}T00:00:00`).getTime();
  const toMs = new Date(`${toDate}T23:59:59`).getTime();
  const overrides = new Set();
  for (const v of vevents) {
    if (v.props['RECURRENCE-ID']) {
      const r = parseDT(v.props['RECURRENCE-ID']);
      if (r) overrides.add(`${v.props.UID?.value}|${wallToMs(r.w, r.tz)}`);
    }
  }
  const out = [];
  for (const v of vevents) {
    const P = v.props;
    if (P.STATUS?.value === 'CANCELLED') continue;
    const start = parseDT(P.DTSTART);
    if (!start) continue;
    const uid = P.UID?.value || Math.random().toString(36).slice(2);
    let durMin = 0;
    const end = parseDT(P.DTEND);
    if (end) durMin = (wallToMs(end.w, end.tz) - wallToMs(start.w, start.tz)) / 60000;
    else if (P.DURATION) durMin = parseDuration(P.DURATION.value);
    else if (start.allDay) durMin = 1440;
    const base = {
      uid, title: unescapeText(P.SUMMARY?.value) || '(Sin título)', location: unescapeText(P.LOCATION?.value),
      description: unescapeText(P.DESCRIPTION?.value).slice(0, 500),
    };
    const exSet = new Set(v.exdates.filter(Boolean).map((e) => wallToMs(e.w, e.tz === 'local' && !e.allDay ? start.tz : e.tz)));
    const exDays = new Set(v.exdates.filter((e) => e?.allDay).map((e) => `${e.w.y}-${pad(e.w.mo)}-${pad(e.w.d)}`));
    const walls = P.RRULE && !P['RECURRENCE-ID']
      ? expandRRule(start, P.RRULE.value, fromMs - Math.max(0, durMin) * 60000, toMs)
      : [start.w];
    for (const w of walls) {
      const ms = wallToMs(w, start.tz);
      if (P.RRULE && !P['RECURRENCE-ID']) {
        if (exSet.has(ms) || overrides.has(`${uid}|${ms}`)) continue;
        if (start.allDay && exDays.has(`${w.y}-${pad(w.mo)}-${pad(w.d)}`)) continue;
      }
      if (start.allDay) {
        const date = `${w.y}-${pad(w.mo)}-${pad(w.d)}`;
        const days = Math.max(1, Math.round(durMin / 1440));
        const endDate = addDays(date, days - 1);
        if (endDate < fromDate || date > toDate) continue;
        out.push({ ...base, date, endDate: days > 1 ? endDate : null, allDay: true, time: null, duration: null });
      } else {
        const endMs = ms + durMin * 60000;
        if (endMs < fromMs || ms > toMs) continue;
        const loc = toLocal(ms);
        out.push({ ...base, date: loc.date, time: loc.time, duration: Math.round(durMin) || null, allDay: false });
      }
    }
  }
  return out.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}
return { parseICS };
})();

