// ===== js/eris.js · V2.16.0.0 · MISIÓN ERIS («Mi dinero» con el tema apagado) =====
// Nada se mueve ni se borra: todo sigue en las colecciones de siempre.
//   plan        lo que se repite o está previsto: ingresos, pagos, presupuestos, deudas y cuotas de misiones
//   months      lo que ha pasado cada mes: ingresos, pagos hechos, gastos de cada presupuesto y lo apartado
//   monthsCasa  lo mismo, para los gastos de casa
//   wallets     misiones (antes, los monederos de Ahorro)
//   gpay        cuentas con otras personas
const m_eris = (() => {
const { store } = m_store;
const { esc, uid, sum, norm, today, dateStr, monthKey, addMonths, fmtMonth, fmtDate, fmtShort, daysInMonth, addDays, diffDays, plural } = m_utils;
const { reg, regChange, openSheet, closeSheet, confirmSheet, toast, field, chips, bar, empty, tabs, reminderEditor, readReminders } = m_ui;
const { icon, svg } = m_icons;
const get = (k, d) => store.getLocal(k, d);
const put = (k, v, o) => store.setLocal(k, v, o);
const gx = () => window.__gx;

// ---------- Nombres: con el tema encendido o apagado ----------
const eris = () => globalThis.__space();
const T = (on, off) => (eris() ? on : off);
const appName = () => globalThis.__name('gastos');
const homeName = () => get('homeName', 'Hogar');
const isTeam = () => householdPeople().length > 0;
const stationName = () => T(isTeam() ? 'Nuestra Estación Espacial' : 'Estación Espacial Personal', isTeam() && homeName() === 'Hogar' ? 'Nuestro hogar' : homeName());
const fuelName = () => T('Combustible', 'Disponible');
const logName = () => T('Bitácora', 'Movimientos');
const radarOn = () => store.settings.erisRadar !== false;
const misName = (n) => (eris() && !/^misi[oó]n\b/i.test(n) ? `Misión ${n}` : n);
// Dónde cuenta cada cosa: [nombre, descripción]
const GRP = () => ({
  sv: [T('Soporte vital', 'Imprescindibles'), 'Lo imprescindible para vivir'],
  art: [T('Actividades Programa Artemisa', 'Día a día y ocio'), 'Ocio, suscripciones, transporte y tus cosas'],
  deu: [T('Financiando cohetes ajenos', 'Deudas'), 'Deudas y préstamos'],
  esc: [T('Escudo protector', 'Cuidado y protección'), 'Salud, seguros y lo que te cuida'],
  mis: [T('Misiones', 'Ahorro'), 'Lo que apartas para tus metas'],
});

// ---------- Números y fechas ----------
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const pad2 = (n) => String(n).padStart(2, '0');
const money = (n, c = 'EUR') => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 });
// Entiende 12,50 · 12.50 · 1.200 · 1.200,50
function euros(v) {
  let t = String(v ?? '').replace(/[€$£\s]/g, '');
  if (t.includes(',') && t.lastIndexOf('.') > t.lastIndexOf(',')) t = t.replace(/,/g, '');
  else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = parseFloat(t);
  return Number.isFinite(n) ? r2(n) : 0;
}
const inEur = (n) => (n === '' || n == null ? '' : String(r2(n)).replace('.', ','));
// ---------- El mes de cada persona: empieza el día que se elija ----------
const startDayOf = (sc) => Number((sc === 'casa' && store.settings.startCasa) || store.settings.startDay) || 1;
const startShift = (sc) => (startDayOf(sc) > 15 ? 1 : 0); // del 16 en adelante, se llama como el mes siguiente
const cut = (m, sc) => Math.min(startDayOf(sc), daysInMonth(m));
const periodOf = (d, sc = 'personal') => { if (!d) return ''; const m = d.slice(0, 7), after = Number(d.slice(8, 10)) >= cut(m, sc); return startShift(sc) ? (after ? addMonths(m, 1) : m) : after ? m : addMonths(m, -1); };
const startOf = (key, sc = 'personal') => { const m = addMonths(key, -startShift(sc)); return `${m}-${pad2(cut(m, sc))}`; };
const dayIn = (key, day, sc = 'personal') => { let m = addMonths(key, -startShift(sc)); if (Math.min(Number(day), daysInMonth(m)) < cut(m, sc)) m = addMonths(m, 1); return `${m}-${pad2(Math.min(Number(day), daysInMonth(m)))}`; };
globalThis.__periodCasa = (d) => periodOf(d, 'casa');
const now = () => periodOf(today());const lastDay = (key, sc = 'personal') => addDays(startOf(addMonths(key, 1), sc), -1);
const lastKey = () => addMonths(now(), 12); // no se presupuesta a más de un año vista
const monthNum = (k) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7));
const monthName = (key) => fmtDate(`${key}-15`, { month: 'long' });
const isMonth = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v || '');
const longDay = (d) => fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' });
const near = (d) => diffDays(today(), d) <= 5;

// ---------- Memoria corta: se vacía con cada cambio ----------
let ver = 0;
{ const emit = store.emit.bind(store); store.emit = (info) => { ver++; emit(info); }; }
const mem = new Map();
function memo(k, f) {
  const tag = `${ver}|${today()}`, c = mem.get(k);
  if (c?.tag === tag) return c.v;
  if (mem.size > 400) mem.clear();
  const v = f();
  mem.set(k, { tag, v });
  return v;
}

// ---------- Categorías (colores elegibles) ----------
const DEF_CATS = [['alimentacion', 'Alimentación', '🛒', '#4caf7a'], ['hogar', 'Hogar', '🏠', '#e0914b'], ['salud', 'Salud', '💊', '#d0665c'], ['transporte', 'Transporte', '🚌', '#4f7cc9'], ['ocio', 'Ocio', '🎉', '#8a6cc9'], ['ropa', 'Ropa', '👕', '#d96aa7'], ['otros', 'Otros', '📦', '#7b8794']];
const CAT_COLORS = ['#4f7cc9', '#4caf7a', '#e0914b', '#8a6cc9', '#d96aa7', '#3aa6a6', '#b5893a'];
function catList() {
  const map = new Map(DEF_CATS.map(([id, name, emoji, color]) => [id, { id, name, emoji, color }]));
  for (const c of store.all('cats')) map.set(c.id, { ...map.get(c.id), ...c });
  return [...map.values()];
}
const catName = (id) => catList().find((c) => c.id === id)?.name || '';
const catGrp = (id) => catList().find((c) => c.id === id)?.grp || (id === 'salud' ? 'esc' : ['alimentacion', 'hogar'].includes(id) ? 'sv' : 'art');
// El grupo se recuerda por nombre: vale para todos los meses
const gk = (t) => String(t || '').trim().toLowerCase();
const grpOf = (name, cat, def) => (gk(name) && (store.settings.erisGrp || {})[gk(name)]) || (cat ? catGrp(cat) : def);
function setGrp(name, g, cat, def) {
  if (!g || grpOf(name, cat, def) === g) return;
  store.setSettings({ erisGrp: { ...(store.settings.erisGrp || {}), [gk(name)]: g } });
}

// ---------- Personas ----------
const JOINT = 'Cuenta conjunta';
const METHODS = ['Tarjeta', 'Bizum', 'Efectivo', 'Transferencia', 'Domiciliado', 'Otro'];
const me = () => String(store.settings.name || '').trim().slice(0, 30);
const nk = (t) => String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const isMe = (n) => !!nk(n) && nk(n) === nk(me());
const cleanName = (t) => String(t || '').replace(/[<>"`]/g, '').trim().slice(0, 30);
const uniqNames = (list) => { const seen = new Map(); for (const n of list.map(cleanName)) if (n && n !== JOINT && !isMe(n) && !seen.has(nk(n))) seen.set(nk(n), n); return [...seen.values()]; };
const homeShare = () => store.settings.homeShare || { sid: '', name: '', names: [] };
const spaces = () => gx()?.spaces() || [];
const writable = () => spaces().filter((s) => s.role !== 'reader');
function members() {
  const out = [];
  for (const sp of spaces()) for (const m of gx().listOf(sp.sid, 'members')) if (!isMe(m.name)) out.push({ name: m.name, sid: sp.sid, space: gx().nameOf(sp), role: sp.role });
  return out;
}
const allPays = () => memo('pays', () => {
  const out = store.all('gpay').map((x) => ({ ...x, sid: '' }));
  for (const sp of spaces()) out.push(...gx().listOf(sp.sid, 'gpay').map((x) => ({ ...x, sid: sp.sid })));
  return out.filter((x) => x.shares);
});
const knownPeople = () => uniqNames([homeShare().name, ...(homeShare().names || []), ...(store.settings.extraPeople || []), ...members().map((m) => m.name), ...allPays().flatMap((x) => [x.payer, ...Object.keys(x.shares)])]);
// Con quién compartes la casa: lo elegido en Ajustes o, si no hay nada, quien está en tu único espacio
function realNames(list) {
  const k = (x) => String(x || '').trim().toLowerCase(), mine = k(globalThis.__myName?.());
  return [...new Set(list.flatMap((n) => {
    const sp = spaces().find((x) => k(x.name) === k(n)); if (!sp) return [n];
    const inside = (globalThis.__gx?.listOf(sp.sid, 'members') || []).map((m) => m.name).filter((x) => x && k(x) !== k(sp.name) && k(x) !== mine);
    return inside.length ? inside : sp.partner ? [sp.partner] : [n];
  }))];
}
globalThis.__realNames = realNames;
function householdPeople() {
  const own = uniqNames(realNames([homeShare().name, ...(homeShare().names || [])])), sps = spaces(); if (own.length || sps.length !== 1) return own;
  const inside = uniqNames(members().map((m) => m.name));
  return inside.length ? inside : uniqNames([sps[0].partner]);
}
function sidFor(names) {
  const can = new Set(writable().map((s) => s.sid));
  for (const n of names || []) {
    const m = members().find((x) => nk(x.name) === nk(n) && can.has(x.sid));
    if (m) return m.sid;
    if (nk(n) === nk(homeShare().name) && can.has(homeShare().sid)) return homeShare().sid;
  }
  return '';
}
function rememberPeople(names) {
  const have = knownPeople().map(nk), add = uniqNames(names).filter((n) => !have.includes(nk(n)));
  if (add.length) store.setSettings({ extraPeople: [...(store.settings.extraPeople || []), ...add].slice(-60) });
}
// Reparto: devuelve { nombre: importe }
function computeShares(total, people, split, raw = {}) {
  const out = {}, keys = Object.keys(raw || {}), vals = {};
  // Empareja por nombre sin fijarse en mayúsculas ni tildes; «Yo» u otro nombre suelto va a quien quede sin emparejar
  people.forEach((p) => { const k = keys.find((x) => nk(x) === nk(p)); if (k !== undefined) vals[p] = raw[k]; });
  const lp = people.filter((p) => !(p in vals)), lk = keys.filter((k) => !people.some((p) => nk(p) === nk(k)));
  if (lp.length === 1 && lk.length === 1) vals[lp[0]] = raw[lk[0]];
  if (split === 'pct') people.forEach((p) => { out[p] = r2((total * (Number(vals[p]) || 0)) / 100); });
  else if (split === 'amt') { const s = people.reduce((a, p) => a + (Number(vals[p]) || 0), 0); people.forEach((p) => { out[p] = s ? r2((total * (Number(vals[p]) || 0)) / s) : 0; }); }
  else people.forEach((p) => { out[p] = r2(total / people.length); });
  const diff = r2(total - Object.values(out).reduce((a, b) => a + b, 0));
  if (diff && Math.abs(diff) < 0.05 * people.length + 0.01) out[people[0]] = r2(out[people[0]] + diff);
  return out;
}
const shareOf = (x) => Object.entries(x.shares || {}).find(([n]) => isMe(n))?.[1] || 0;

// ---------- Planificación: cada cuánto toca cada cosa ----------
const STEP = { dia: 1, semana: 7, quincena: 14 };
const REPS = [['una', 'No se repite'], ['dia', 'Diaria'], ['semana', 'Semanal'], ['quincena', 'Quincenal'], ['1', 'Mensual'], ['3', 'Trimestral'], ['6', 'Semestral'], ['12', 'Anual']];
const repVal = (p) => p.rep || String(Number(p.every) || 1);
const repName = (p) => REPS.find(([v]) => v === repVal(p))?.[1] || `Cada ${p.every} meses`;
// Cada año en el mismo mes. Si antes salía todos los meses, lo anterior a «yr» se queda como estaba
const yearly = (p, key) => ({ rep: '', every: 12, yr: key, date: '', only: '', offFrom: '', ...(!p || p.rep === 'una' ? { anchor: key, start: '' } : {}) });
// De una vez al año a todos los meses: los meses que no tocaba siguen sin salir
const monthly = (p, key) => { const off = { ...p.off }; if (p.yr) for (let k = p.yr; k < key; k = addMonths(k, 1)) if (!activeIn(p, k)) off[k] = true; return { rep: '', every: 1, yr: '', off }; };
const was12 = (p) => !p.rep && Number(p.every) === 12;
const repKind = (p) => (p.rep === 'una' || p.only ? 'una' : !p.rep && Number(p.every) === 12 ? 'anual' : 'mes');
const allPlans = () => store.all('plan', (p) => p.state !== 'dropped');
// Un plan no cuenta antes de existir: así, al darlo de alta no te pide confirmar el mes pasado
const born = (p) => periodOf(p.start, p.scope) || p.anchor || (p.createdAt ? periodOf(dateStr(new Date(p.createdAt)), p.scope) : '');
function activeIn(p, key) {
  if (p.off?.[key] || (p.offFrom && key >= p.offFrom)) return !!p.done?.[key];
  if (p.rep === 'una') return periodOf(p.date, p.scope) === key;
  if (key < born(p)) return !!p.done?.[key];
  if (p.end && key > periodOf(p.end, p.scope)) return false;
  if (STEP[p.rep]) return true;
  const n = p.yr && key < p.yr ? 1 : Number(p.every) || 1;
  if (n > 1 && (((monthNum(key) - monthNum(p.yr || p.anchor || p.start || key)) % n) + n) % n) return false;
  if (p.done?.[key]) return true;
  if (p.debt) return debtLeft(p, key) > 0;
  return !(p.type === 'savings' && p.walletId && store.get('wallets', p.walletId)?.doneAt);
}
const plans = (key, sc) => allPlans().filter((p) => (!sc || p.scope === sc) && activeIn(p, key));
// Lo que quedará de una deuda al llegar a ese mes si se van pagando las cuotas
function debtLeft(p, key) {
  const n = Math.max(0, monthNum(key) - monthNum(now()) - (p.done?.[now()] ? 1 : 0));
  return r2((Number(p.debt.capital) || 0) - n * baseAmt(p, key));
}
function baseAmt(p, key) {
  if (p.ov?.[key] != null) return Number(p.ov[key]) || 0;
  const from = Object.keys(p.steps || {}).filter((k) => k <= key).sort().pop();
  return Number(from ? p.steps[from] : p.amount) || 0;
}
const interest = (p) => r2(((Number(p.debt?.capital) || 0) * (Number(p.debt?.interest) || 0)) / 1200);
const amt = (p, key) => (p.debt ? Math.min(baseAmt(p, key), r2(debtLeft(p, key) * (1 + (Number(p.debt.interest) || 0) / 1200))) : baseAmt(p, key));
// Qué días toca dentro de un mes: [{ k, due }]. «k» identifica cada vez: el mes, o el día si toca varias veces
function slots(p, key) {
  if (!activeIn(p, key)) return [];
  if (p.rep === 'una') return [{ k: key, due: p.varDate ? '' : p.date }];
  const st = STEP[p.rep], end = lastDay(key, p.scope), first = startOf(key, p.scope);
  if (!st) return [{ k: key, due: p.varDate || !Number(p.day) ? '' : dayIn(key, Number(p.day), p.scope) }];
  const out = [];
  let d = p.date || p.start || first;
  if (d < first) d = addDays(d, Math.ceil(diffDays(d, first) / st) * st);
  for (; d <= end; d = addDays(d, st)) if (!p.end || d <= p.end) out.push({ k: d, due: d });
  return out;
}
const isShared = (p) => !!p && (p.type === 'fixed' || p.type === 'variable') && !!(p.with?.length || p.remote);
const payOf = (planId, k) => allPays().find((x) => x.planId === planId && (x.due || x.month) === k);
function myPart(p, total) {
  if (!isShared(p)) return total;
  const mine = me() || 'Yo', people = [mine, ...(p.remote ? p.with : uniqNames(p.with))];
  return computeShares(total, people, p.split, p.vals)[mine] ?? total;
}
// Pagos que ha creado otra persona y comparte conigo (puedo marcarlos)
const wiped = (key) => !!store.settings.erisWiped?.[key]; // mes pasado borrado entero
const remotePlans = (key) => memo(`remote:${key}`, () => {
  if (wiped(key)) return [];
  const mine = new Set(store.all('plan').map((p) => p.id)), out = [];
  for (const sp of writable()) for (const g of gx().listOf(sp.sid, 'gplan')) {
    if (mine.has(g.id) || !activeIn(g, key)) continue;
    out.push({ ...g, type: 'fixed', scope: 'casa', sid: sp.sid, remote: true, with: uniqNames([g.by, ...(g.with || [])]), done: {} });
  }
  return out;
});

// ---------- El mes ----------
const coll = (sc) => (sc === 'casa' ? 'monthsCasa' : 'months');
const emptyMonth = (key) => ({ id: key, income: [], fixed: [], variable: [], savings: [] });
const samePlan = (x, p) => (x.planId ? x.planId === p.id : norm(x.name) === norm(p.name));
// El mes con sus presupuestos siempre puestos, aunque todavía no haya nada apuntado
function mrec(sc, key) {
  const m = { ...emptyMonth(key), ...(store.get(coll(sc), key) || {}) };
  const variable = [...(m.variable || [])];
  for (const p of plans(key, sc)) if (p.type === 'variable' && !variable.some((v) => !v.loose && samePlan(v, p))) variable.push({ id: `v-${p.id}`, planId: p.id, name: p.name, budget: amt(p, key), cat: p.cat || '', entries: [] });
  return { ...m, income: m.income || [], fixed: m.fixed || [], savings: m.savings || [], variable };
}
const putMonth = (sc, m) => store.put(coll(sc), m);

// Todo lo que entra, se paga o se aparta en un mes: de la planificación o apuntado solo en ese mes
// id: «p~plan~vez» o «m~ámbito~mes~id»
function itemsOf(sc, key) {
  return memo(`items:${sc}:${key}`, () => {
    const m = mrec(sc, key), out = [], used = new Set();
    for (const p of [...plans(key, sc), ...(sc === 'casa' ? remotePlans(key) : [])]) {
      if (p.type === 'variable') continue;
      const times = isShared(p) ? 1 : Math.max(1, Number(p.times) || 1);
      for (const s of slots(p, key)) {
        const xs = (m[p.type] || []).filter((x) => !used.has(x) && !x.extra && samePlan(x, p) && (x.k || key) === s.k);
        // Si ese mes se apuntó en el otro sitio (antes era tuyo y ahora es de casa, o al revés), ya cuenta allí
        if (!xs.length && p.done?.[s.k] && (store.get(coll(sc === 'casa' ? 'personal' : 'casa'), key)?.[p.type] || []).some((x) => x.planId === p.id && (x.k || key) === s.k)) continue;
        xs.forEach((x) => used.add(x));
        const paid = xs.filter((x) => p.type !== 'fixed' || x.paid), open = xs.find((x) => p.type === 'fixed' && !x.paid) || null;
        const pay = isShared(p) ? payOf(p.id, s.k) : null;
        const n = Math.max(paid.length, p.done?.[s.k] || pay ? times : 0), done = n >= times;
        if (p.rep === 'dia' && !done && s.k < today()) continue; // lo diario solo se pregunta hoy
        const unit = r2(open ? open.amount : amt(p, key)), skip = !!p.skip?.[s.k] && !done;
        const spent = r2(paid.length ? sum(paid, (x) => x.total ?? x.amount) : pay ? pay.amount : n * unit);
        const mineSpent = pay ? shareOf(pay) : paid.length ? sum(paid, (x) => (x.total != null ? x.amount : myPart(p, x.amount))) : myPart(p, spent);
        const rest = skip ? 0 : unit * (times - n);
        out.push({
          id: `p~${p.id}~${s.k}`, p, open, paid, pay, sc, key, k: s.k, type: p.type, name: p.name, cat: p.cat || open?.cat || '', method: p.method || '', due: s.due,
          unit, times, n, done, skip, spent, amount: r2(spent + rest), mine: r2(mineSpent + (rest ? myPart(p, rest) : 0)), date: paid.at(-1)?.date || pay?.date || p.done?.[s.k] || '',
        });
      }
    }
    for (const type of ['income', 'fixed', 'savings']) for (const x of m[type]) {
      if (used.has(x)) continue;
      const done = type !== 'fixed' || !!x.paid, total = r2(x.total ?? x.amount), p = x.planId ? store.get('plan', x.planId) : null, pay = done && isShared(p) ? payOf(p.id, x.k || key) : null;
      out.push({
        id: `m~${sc}~${key}~${x.id}`, p: null, from: p, open: done ? null : x, paid: done ? [x] : [], pay, sc, key, k: x.k || key, type, name: x.name, cat: x.cat || '', method: x.method || '',
        due: x.day ? dayIn(key, Number(x.day), sc) : '', unit: total, times: 1, n: done ? 1 : 0, done, skip: !!x.skip && !done,
        spent: done ? total : 0, amount: x.skip && !done ? 0 : total, mine: x.skip && !done ? 0 : r2(pay ? shareOf(pay) : x.amount), date: x.date || '', extra: !!x.extra,
      });
    }
    return out;
  });
}
function findItem(id) {
  const [a, b, c] = String(id || '').split('~');
  if (a === 'p') {
    const key = c.length === 10 ? periodOf(c) : c, keyC = c.length === 10 ? periodOf(c, 'casa') : c;
    return [...itemsOf('personal', key), ...itemsOf('casa', keyC)].find((i) => i.id === id) || null;
  }
  return a === 'm' ? itemsOf(b, c).find((i) => i.id === id) || null : null;
}
const isOnce = (i) => i.p?.rep === 'una';
// Al Radar va lo que no es de todos los meses: pagos sueltos, trimestrales, semestrales y anuales
const isRadar = (i) => i.type === 'fixed' && !!i.due && !!i.p && !i.p.debt && (isOnce(i) || (!i.p.rep && Number(i.p.every) > 1));
const isPrev = (i) => i.type === 'fixed' && !i.due && !i.p?.debt;
const grpItem = (i) => (i.type === 'savings' ? 'mis' : (i.p || i.from)?.debt ? 'deu' : grpOf(i.name, i.cat, 'sv'));

// ---------- Presupuestos variables ----------
const fromAccount = (e) => (!e.src || e.src === 'cuenta') && !e.joint;
function budgetsOf(sc, key) {
  return memo(`budgets:${sc}:${key}`, () => mrec(sc, key).variable.filter((v) => !v.loose).map((v) => {
    const p = plans(key, sc).find((x) => x.type === 'variable' && samePlan(v, x)) || null;
    const entries = v.entries || [], budget = Number(v.budget) || 0, spent = r2(sum(entries, (e) => e.amount));
    const acc = Math.max(0, r2(sum(entries.filter(fromAccount), (e) => e.amount) - (Number(v.cover) || 0))), gone = !!v.planId && !p;
    return { id: v.id, v, p, sc, key, name: v.name, cat: v.cat || '', entries, budget, spent, acc, gone, left: r2(budget - spent), g: grpOf(v.name, v.cat, 'art'), commit: key < now() || gone ? acc : Math.max(budget, acc) };
  }).filter((b) => !b.gone || b.entries.length));
}
const looseOf = (sc, key) => mrec(sc, key).variable.filter((v) => v.loose).flatMap((v) => v.entries || []);

// ---------- Presupuestos anuales: un tope para 12 meses ----------
globalThis.__homeNames = () => uniqNames(householdPeople());
// ---------- Apartar poco a poco para lo que no es de cada mes ----------
const reserves = () => store.settings.erisReserve || [];
const savedRaw = (p, k) => r2(reserves().filter((a) => a.p === p && a.k === k).reduce((t, a) => t + a.v, 0));
// Si un pago anual costó menos de lo apartado, lo que sobró pasa al del año siguiente
function savedFor(id, k, deep = 0) {
  const own = savedRaw(id, k), k0 = addMonths(k, -12), p = store.get('plan', id);
  if (deep > 4 || !isYear(p) || k0 > now() || !reserves().some((a) => a.p === id && a.k <= k0)) return own;
  const was = savedFor(id, k0, deep + 1); if (!(was > 0) || (k0 === now() && !p.done?.[k0])) return own;
  const cost = p.type === 'variable' ? budgetsOf('personal', k0).find((b) => b.p?.id === id)?.acc || 0 : p.done?.[k0] ? [...itemsOf('personal', k0), ...itemsOf('casa', k0)].find((i) => i.p?.id === id)?.mine ?? was : 0;
  return r2(own + Math.max(0, was - cost));
}
function reserveOffers() {
  const num = (k) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7)), m = now();
  return radarItems().filter((i) => !inFund(i.p) && i.key > m && i.mine > 0 && (i.p.cur || 'EUR') === 'EUR').map((i) => {
    const mine = reserves().find((a) => a.p === i.p.id && a.k === i.key && a.m === m), saved = savedFor(i.p.id, i.key), left = r2(i.mine - saved);
    return { i, mine, saved, left, share: r2(left / (num(i.key) - num(m))) };
  }).filter((o) => (o.mine ? o.mine.v > 0 : o.left > 0));
}
function reserveBlock() {
  const list = reserveOffers(); if (!list.length) return '';
  return `<section class="block"><h3 class="section-title">Apartar este mes</h3>${list.map(({ i, mine, saved, share }) => { const id = `data-id="${esc(i.id)}"`; return `<div class="card er-apart"><p><b>${esc(nameOf(i))}</b> · ${money(i.mine)} en ${monthName(i.key).toLowerCase()}</p><p class="small muted">${mine ? `Apartado este mes: ${money(mine.v)} ✨` : `Este mes puedes apartar ${money(share)}`}${saved ? ` · llevas ${money(saved)}` : ''}</p><div class="quick-row">${mine ? btn('ap.undo', id, 'Deshacer', 'ghost') : `${btn('ap.ok', id, 'Hecho', 'primary')}${btn('ap.no', id, 'Este mes no', 'ghost')}`}</div></div>`; }).join('')}</section>`;
}
function reserveSet(id, yes) {
  const o = reserveOffers().find((x) => x.i.id === id); if (!o) return;
  store.setSettings({ erisReserve: [...reserves(), { p: o.i.p.id, k: o.i.key, m: now(), v: yes ? o.share : 0, name: nameOf(o.i) }] });
  toast(yes ? 'Guardado para más adelante ✨' : 'Sin problema, lo vemos otro mes.');
}
// ---------- Misiones prioritarias: un solo bote para los pagos de una vez al año (V3.7) ----------
// Lo apartado sigue en `erisReserve`: { p: pago, k: mes en que toca, m: mes en que se aparta, v }. Lo del bote lleva `b: 1`, y `m: ''` si no sale
// de ningún mes (lo que ya se tenía, o lo que se saca). Así, al llegar el pago, `status` ya sabe que ese dinero estaba: nunca cuenta dos veces.
const fundCfg = () => ({ on: false, no: [], ...(store.settings.erisFund || {}) }), fundName = () => T('Misiones prioritarias', 'Reserva para lo anual');
const isYear = (p) => !!p && !p.debt && !p.rep && Number(p.every) === 12 && (p.type === 'fixed' || p.type === 'variable');
const inFund = (p) => fundCfg().on && isYear(p) && !fundCfg().no.includes(p.id);
// El próximo de cada pago anual, mío o de la Estación si es mi parte la que sale de mi dinero
const yearItems = () => memo('years', () => {
  const out = [], seen = new Set(), push = (p, x) => { if (!isYear(p) || seen.has(p.id) || (p.yr && x.key < p.yr) || !(x.need > 0)) return; seen.add(p.id); out.push({ id: p.id, p, ...x }); };
  for (let n = 0; n <= 12; n++) for (const sc of homeMode() === 'parte' ? ['personal', 'casa'] : ['personal']) {
    const key = addMonths(now(), n);
    for (const i of itemsOf(sc, key)) if (i.p && i.type === 'fixed' && open(i)) push(i.p, { key, sc, need: i.mine, name: nameOf(i) });
    if (sc === 'personal' && n) for (const b of budgetsOf(sc, key)) if (b.p) push(b.p, { key, sc, need: b.budget, name: b.name });
  }
  return out.sort((a, b) => a.key.localeCompare(b.key) || b.need - a.need);
});
// Cuánto toca este mes para llegar a cada uno a tiempo
const fundRows = () => memo('fund', () => (fundCfg().on ? yearItems().filter((y) => inFund(y.p)) : []).map((y) => {
  const saved = Math.min(y.need, savedFor(y.id, y.key)), left = r2(y.need - saved), gap = monthNum(y.key) - monthNum(now()), did = reserves().some((a) => a.b && a.p === y.id && a.k === y.key && a.m === now());
  const rest = did ? gap - 1 : gap; // meses que quedan para apartar
  return { ...y, saved, left, gap, did, share: did || gap <= 0 ? 0 : r2(left / gap), pace: rest > 0 ? r2(left / rest) : 0 };
}));
const fundDue = () => r2(sum(fundRows(), (y) => y.share)), fundGave = (m = now()) => r2(sum(reserves().filter((a) => a.b && a.m === m), (a) => a.v));
const fundSaved = () => r2(sum(fundRows(), (y) => y.saved) + fundLoose());
// Lo que se apartó para algo que ya no está o que se ha quitado del bote
const looseKeys = () => { const live = new Set(fundRows().map((y) => `${y.id}|${y.key}`)), t = new Map(); for (const a of reserves()) if (a.b && a.k >= now()) { const p = store.get('plan', a.p), key = `${a.p}|${a.k}`; if (!live.has(key) && !p?.done?.[a.k] && (!p || p.state === 'dropped' || !inFund(p) || !activeIn(p, a.k))) t.set(key, r2((t.get(key) || 0) + a.v)); } return [...t].filter(([, v]) => v > 0); };
const fundLoose = () => (fundCfg().on ? r2(sum(looseKeys(), ([, v]) => v)) : 0);
// Lo previsto en un mes: lo que habrá que apartar y lo que ya estará guardado cuando llegue el pago
function fundAt(key) {
  let give = 0; const use = new Map();
  if (key < now()) return { give, use };
  for (const y of fundRows()) {
    if (key === now()) give += y.share;
    else if (key < y.key) give += y.pace;
    else { if (key === y.key) use.set(y.id, y.left); give += y.need / 12; }
  }
  return { give: r2(give), use };
}
// Reparte una cantidad: si es la que toca, cada pago lo suyo; si no, primero el más cercano
function fundPut(amount, m, t = uid()) {
  const rows = fundRows(), exact = m === now() && Math.abs(amount - fundDue()) < 0.005, out = [], near2 = rows.filter((y) => y.gap >= 0);
  let rest = r2(amount);
  for (const y of near2) { const v = exact ? y.share : Math.min(rest, y.left); if (v > 0) { out.push({ p: y.id, k: y.key, m, v: r2(v), name: y.name, b: 1, t }); rest = r2(rest - v); } }
  store.setSettings({ erisReserve: [...reserves(), ...out] });
  return r2(amount - Math.max(0, rest));
}
// Saca dinero del bote: primero, de lo que más falta para que llegue
function fundTake(amount, t) {
  let rest = r2(amount); const out = [];
  for (const [key, v] of looseKeys()) { const x = Math.min(rest, v), [p, k] = key.split('|'); if (x > 0) { out.push({ p, k, m: '', v: -x, name: '', b: 1, t }); rest = r2(rest - x); } }
  for (const y of fundRows().slice().reverse()) { const x = Math.min(rest, y.saved); if (x > 0) { out.push({ p: y.id, k: y.key, m: '', v: -x, name: y.name, b: 1, t }); rest = r2(rest - x); } }
  store.setSettings({ erisReserve: [...reserves(), ...out] });
}
// «Este mes no»: queda dicho, para no volver a preguntar; lo que falta se reparte solo entre los meses que quedan
const fundSkip = () => store.setSettings({ erisReserve: [...reserves(), ...fundRows().filter((y) => y.share > 0).map((y) => ({ p: y.id, k: y.key, m: now(), v: 0, name: y.name, b: 1 }))] });
const fundDrop = (t) => store.setSettings({ erisReserve: reserves().filter((a) => a.t !== t) });
function fundLine(y) {
  const when = y.gap <= 0 ? (y.left > 0 ? `Toca este mes · faltan ${money(y.left)}` : 'Toca este mes: lo tienes todo ✓') : `${m_utils.cap(monthName(y.key))}${y.key.slice(0, 4) === now().slice(0, 4) ? '' : ` de ${y.key.slice(0, 4)}`} · ${y.left > 0 ? (y.pace ? `${money(y.pace)} al mes` : `faltan ${money(y.left)}`) : 'ya lo tienes todo ✓'}`;
  return `<div class="er-year"><button type="button" class="er-budget-top" data-act="er.planedit" data-id="${esc(y.id)}"><strong>${y.sc === 'casa' ? '<i class="er-dot sc-casa"></i>' : ''}${esc(y.name)}</strong><span>${money(y.saved)} de ${money(y.need)}</span></button>${meter((y.saved / y.need) * 100, 'mis', `${y.name}: ${money(y.saved)} de ${money(y.need)}`)}<p class="small muted">${when}${y.sc === 'casa' ? ` · tu parte de ${esc(T('la Estación', homeName()))}` : ''}</p></div>`;
}
function fundCard() {
  if (!fundCfg().on) return '';
  const rows = fundRows(), due = fundDue(), gave = fundGave(), loose = fundLoose(), all = yearItems();
  const top = due > 0 ? `<div class="er-fund-top"><div><span class="small muted">${gave ? 'Aún puedes apartar' : 'Aparta este mes'}</span><b>${money(due)}</b></div>${btn('fd.ok', '', 'Apartado', 'primary')}</div>`
    : gave > 0 ? `<div class="er-fund-top"><div><span class="small muted">Apartado este mes ✨</span><b>${money(gave)}</b></div>${btn('fd.undo', '', 'Deshacer', 'ghost')}</div>` : rows.length ? '<p><b>Lo tienes todo cubierto ✨</b></p>' : '';
  return `<section class="card er-year-box">${head(fundName(), 'Un poco cada mes para los pagos de una vez al año')}
    ${rows.length ? `${top}<p class="small muted">Llevas guardados <b>${money(fundSaved())}</b></p>${rows.map(fundLine).join('')}` : `<p class="small muted">${all.length ? 'No hay ninguno elegido.' : 'Cuando apuntes un pago «Anual», aparecerá aquí con lo que toca apartar.'}</p>`}
    ${loose ? `<div class="er-q"><b>${money(loose)} sin destino</b><p class="small muted">Eran para un pago que ya no está aquí.</p><div class="quick-row">${rows.some((y) => y.left > 0) ? btn('fd.spread', '', 'Repartirlo entre los demás', 'primary') : ''}${btn('fd.free', '', 'Devolverlo a este mes')}</div></div>` : ''}
    <div class="quick-row">${rows.length ? btn('fd.other', '', 'Otra cantidad') : btn('fd.new', '', 'Añadir un pago anual', 'primary')}${all.length ? btn('fd.pick', '', 'Elegir pagos', 'ghost') : ''}</div></section>`;
}
function fundOther() {
  const left = r2(sum(fundRows(), (y) => y.left)), saved = fundSaved();
  openSheet({
    title: 'Otra cantidad', submit: 'Guardar', size: 'compact',
    body: `${field('¿Qué quieres hacer?', chips('how', [{ v: 'mes', l: 'Apartar de este mes' }, { v: 'antes', l: 'Ya lo tenía guardado' }, ...(saved > 0 ? [{ v: 'sacar', l: 'Sacar del bote' }] : [])], 'mes'))}${eurField('Importe (€)', 'amount', fundDue() || '', 'required')}<small class="hint" data-fdh aria-live="polite"></small>`,
    onOpen(form) { const h = form.querySelector('[data-fdh]'), draw = () => { const k = picked(form, 'how'); h.textContent = k === 'sacar' ? `Hay ${money(saved)}. Entra como ingreso de este mes, y la cuota se recalcula sola.` : k === 'antes' ? 'Se suma al bote sin restarlo de este mes.' : `Va primero al pago más cercano. Para cubrirlos todos faltan ${money(left)}.`; }; form.addEventListener('change', draw); draw(); },
    onSubmit(o) {
      const a = r2(euros(o.amount) || 0); if (!(a > 0)) return bad('Falta el importe.');
      if (o.how === 'sacar') {
        if (a > saved) return bad(`En el bote hay ${money(saved)}.`);
        const undo = undoable(() => fundPull(a, now())); toast(`${money(a)} de vuelta a ${monthName(now())}.`, { emoji: '🪙', undo }); return true;
      }
      if (a > left + 0.005) return bad(left ? `Con ${money(left)} ya los cubres todos.` : 'Ya los tienes todos cubiertos.');
      const undo = undoable(() => fundPut(a, o.how === 'antes' ? '' : now())); toast(`${money(a)} guardados ✨`, { undo }); return true;
    },
  });
}
// Del bote al mes, como ingreso: si se borra ese ingreso, vuelve al bote
function fundPull(a, key) { const id = uid(), m = mrec('personal', key); fundTake(a, id); putMonth('personal', { ...m, income: [...m.income, { id, name: `De ${fundName()}`, amount: a, date: today(), once: true, pull: '@bote' }] }); }
function fundPick() {
  const c = fundCfg(), l = yearItems();
  openSheet({ title: 'Elegir pagos', submit: 'Guardar', size: 'compact', body: `<p class="small muted">Los que marques entran en el bote. Son los que tienes puestos como «Anual».</p><div class="list">${l.map((y) => `<label class="row check-row"><input type="checkbox" name="y[]" value="${esc(y.id)}" ${c.no.includes(y.id) ? '' : 'checked'}><span class="row-main"><span class="row-title">${esc(y.name)}</span><span class="row-meta">${m_utils.cap(monthName(y.key))} · ${money(y.need)}</span></span></label>`).join('')}</div>`,
    onSubmit(o) { const on = [].concat(o.y || []); store.setSettings({ erisFund: { ...c, no: [...c.no.filter((id) => !l.some((y) => y.id === id)), ...l.filter((y) => !on.includes(y.id)).map((y) => y.id)] } }); return true; } });
}
// ---------- Provisional: preparar los próximos meses sin tocar este ----------
const isProv = (p, k) => (k > now() || (k === now() && store.settings.erisReviewed !== k)) && !!(p.prov?.m?.[k] || (p.prov?.from && k >= p.prov.from));
// Creado desde «Preparar próximos meses» (también los de versiones anteriores): se le puede cambiar el nombre y la repetición
const isSim = (p) => !!p.sim || (!!p.prov && p.type !== 'savings' && !p.cat && !!p.varDate && !p.day && (p.rep === 'una' ? !!p.prov.m : p.prov.from === p.anchor));
const PLAN_ORDER = ['sv', 'art', 'deu', 'esc', 'mis'];
const planGrp = (p) => (p.type === 'savings' ? 'mis' : p.debt ? 'deu' : grpOf(p.name, p.cat, p.type === 'variable' ? 'art' : 'sv'));
const byGrp = (a, b) => PLAN_ORDER.indexOf(planGrp(a)) - PLAN_ORDER.indexOf(planGrp(b)) || a.name.localeCompare(b.name, 'es');
const isOff = (p, k) => !!(p.off?.[k] || (p.offFrom && k >= p.offFrom));
const provPlans = (k) => allPlans().filter((p) => activeIn({ ...p, off: null, offFrom: '' }, k) && !(p.closed && isOff(p, k)));
const num = (n) => String(r2(n)).replace('.', ',');
function provBlock(k) {
  if (k < now()) return '';
  const l = allPlans().filter((p) => isProv(p, k) && !(p.closed && isOff(p, k))).sort(byGrp); if (!l.length || l.every((p) => isOff(p, k))) return '';
  return `<section class="card"><h3>📝 Provisional de ${monthName(k)}</h3><p class="small">${l.map((p) => `${esc(p.name)}: ${isOff(p, k) ? 'quitado' : money(baseAmt(p, k))}`).join(' · ')}</p><p class="small muted">Libre con estos cambios: <b>${money(status(k).fuel)}</b></p>${k === now() ? '' : `<div class="quick-row">${btn('sim.open', `data-k="${k}"`, 'Modificar')}</div>`}</section>`;
}
function provForm(key = addMonths(now(), 1), mode = 'one') {
  const list = provPlans(key).filter((p) => !(p.only && key > p.only) && !(isSim(p) && isOff(p, key) && p.rep !== 'una')).sort((a, b) => (b.type === 'income') - (a.type === 'income') || byGrp(a, b));
  const kind = { income: 'Ingreso', fixed: 'Pago', variable: 'Presupuesto', savings: T('Misión', 'Ahorro') };
  const idle = idleMissions(list.filter((p) => p.type === 'savings').map((p) => walletTarget(p)?.id));
  const months = Array.from({ length: 12 }, (_, i) => { const k = addMonths(now(), i + (key === now() ? 0 : 1)); return [k, fmtMonth(k)]; });
  const repSel = (attr, cur, none) => `<label><span>¿Se repite?</span><select ${attr}>${optList([['una', none], ['mes', 'Cada mes'], ['anual', 'Anualmente, en este mismo mes']], cur)}</select></label>`;
  const grpSel = (attr, cur) => `<label data-grp><span>Dónde cuenta</span><select ${attr}>${optList(['sv', 'art', 'esc'].map((k) => [k, GRP()[k][0]]), cur)}</select></label>`;
  const hasGrp = (p) => (p.type === 'fixed' || p.type === 'variable') && !p.debt, grpDef = (t) => (t === 'variable' ? 'art' : 'sv');
  const title = (p) => `${kind[p.type]}${p.scope === 'casa' ? ' · casa' : ''}${isProv(p, key) ? ' · 📝 provisional' : ''}`;
  const gone = new Set();
  const row = (p, i) => `<div class="card" data-row="${i}"><div class="er-rowhead"><b>${esc(p.name)} <small class="muted">${title(p)}</small></b><button type="button" class="er-x" data-x="${i}" aria-label="Quitar ${esc(p.name)}">✕</button></div><p class="small muted" data-goneline hidden>Se quitará al guardar. <button type="button" class="btn ghost sm" data-unx="${i}">Deshacer</button></p><div data-fields>${isSim(p) ? `<label><span>Concepto</span><input name="n${i}" value="${esc(p.name)}"></label>` : ''}<label><span>Importe</span><input name="a${i}" inputmode="decimal" value="${num(baseAmt(p, key))}" data-t="${p.type}" data-n="${Number(p.times) || 1}"></label>${isSim(p) ? repSel(`name="r${i}"`, repKind(p), 'Solo ese mes') : p.type === 'variable' && p.rep !== 'una' ? repSel(`name="r${i}"`, repKind(p), 'No se repite (quitar desde este mes)') : ''}${hasGrp(p) ? grpSel(`name="g${i}"`, planGrp(p) === 'deu' ? 'sv' : planGrp(p)) : ''}<label class="check-line"><input type="checkbox" name="x${i}" ${isOff(p, key) ? 'checked' : ''}> <span>Este mes no</span></label></div></div>`;
  const extra = () => `<div class="card" data-new><input data-f="name" placeholder="Nuevo concepto (ej.: paga extra)" aria-label="Concepto nuevo"><div class="grid2"><select data-f="type" aria-label="Tipo"><option value="income">Ingreso</option><option value="fixed">Pago</option><option value="variable">Presupuesto</option></select><input data-f="amt" inputmode="decimal" placeholder="Importe €" aria-label="Importe"></div>${repSel('data-f="rep"', 'una', 'Solo ese mes')}${grpSel('data-f="grp"', 'sv').replace('data-grp', 'data-grp hidden')}</div>`;
  openSheet({
    title: key === now() ? `Presupuesto de ${monthName(key)}` : 'Preparar próximos meses', submit: key === now() ? 'Guardar cambios' : 'Guardar como provisional',
    body: `<p class="small muted">${key === now() ? 'Ajusta lo que haga falta y después confírmalo.' : 'Este mes no se toca. Puedes volver a modificarlo cuando quieras.'}</p>${field('Mes', `<select name="month">${optList(months, key)}</select>`)}
      ${field('¿Cuánto dura?', chips('mode', [{ v: 'one', l: 'Solo ese mes' }, { v: 'from', l: 'Desde ese mes en adelante' }], mode))}
      <p data-tot></p>${list.map(row).join('')}${idle.map((w, i) => `<div class="card" data-row><label><span>${esc(misName(w.name))} <small class="muted">${kind.savings} · sin aportación</small></span><input name="w${i}" inputmode="decimal" placeholder="0"></label></div>`).join('')}<div data-news>${extra()}</div><button type="button" class="btn soft sm" data-add>+ Añadir otro</button>`,
    onOpen(form) {
      const tot = () => {
        let inc = 0, out = 0;
        const add = (t, v) => { if (t === 'income') inc += v; else out += v; };
        list.forEach((p, i) => { if (!gone.has(i) && !form.elements[`x${i}`].checked) { const e = form.elements[`a${i}`]; add(p.type, (euros(e.value) || 0) * e.dataset.n); } });
        idle.forEach((w, i) => add('savings', euros(form.elements[`w${i}`].value) || 0));
        form.querySelectorAll('[data-new]').forEach((n) => add(n.querySelector('[data-f=type]').value, euros(n.querySelector('[data-f=amt]').value) || 0));
        form.querySelector('[data-tot]').innerHTML = `Ingresos <b>${money(inc)}</b> · Gastos <b>${money(out)}</b><br>Diferencia <b>${money(inc - out)}</b>`;
      };
      form.addEventListener('input', tot);
      form.addEventListener('change', (e) => { if (e.target.name === 'month') { const m = picked(form, 'mode') || mode, k = e.target.value; closeSheet(); setTimeout(() => provForm(k, m), 60); return; }
        const n = e.target.closest('[data-new]');
        if (n && e.target.dataset.f === 'grp') e.target.dataset.mine = '1';
        if (n && e.target.dataset.f === 'type') { const g = n.querySelector('[data-f=grp]'); n.querySelector('[data-grp]').hidden = e.target.value === 'income'; if (!g.dataset.mine) g.value = grpDef(e.target.value); }
        tot(); });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x], [data-unx]'); if (!b) return;
        const i = Number(b.dataset.x ?? b.dataset.unx), off = 'x' in b.dataset, card = form.querySelector(`[data-row="${i}"]`);
        if (off) gone.add(i); else gone.delete(i);
        card.querySelector('[data-fields]').hidden = off; card.querySelector('[data-goneline]').hidden = !off; card.querySelector('[data-x]').hidden = off;
        tot();
      });
      form.querySelector('[data-add]').addEventListener('click', () => form.querySelector('[data-news]').insertAdjacentHTML('beforeend', extra()));
      tot();
    },
    onSubmit(o, form) {
      const from = o.mode === 'from', edits = [], news = [];
      const changes = [], grps = []; // nombre y repetición; dónde cuenta
      for (const [i, p] of list.entries()) {
        if (gone.has(i)) continue;
        const a = euros(form.elements[`a${i}`].value), off = form.elements[`x${i}`].checked;
        if (!off && !(a >= 0)) return bad(`Revisa el importe de ${p.name}.`);
        const name = form.elements[`n${i}`]?.value.trim() || p.name, r = form.elements[`r${i}`]?.value;
        const was = repKind(p), repCh = !!r && r !== was, g = form.elements[`g${i}`]?.value;
        if (g && g !== planGrp({ ...p, name })) grps.push([name, g, p.cat || '', grpDef(p.type)]);
        if (name !== p.name || repCh) changes.push([p, name, repCh ? r : '', a, off]);
        else if (off !== isOff(p, key) || (!off && a !== r2(baseAmt(p, key)))) edits.push([p, a, off]);
      }
      for (const n of form.querySelectorAll('[data-new]')) {
        const v = (f) => n.querySelector(`[data-f=${f}]`).value.trim(), name = v('name'), a = euros(v('amt'));
        if (!name && !v('amt')) continue;
        if (!name || !(a > 0)) return bad('A lo nuevo le falta el concepto o el importe.');
        news.push({ name, a, type: v('type'), rep: v('rep') });
        if (v('type') !== 'income') grps.push([name, v('grp'), '', grpDef(v('type'))]);
      }
      const gives = idle.map((w, i) => ({ w, a: euros(form.elements[`w${i}`].value) || 0 })).filter((x) => x.a > 0);
      if (!edits.length && !news.length && !changes.length && !gives.length && !gone.size && !grps.length) return true;
      const mark = (p) => (from ? { ...p.prov, from: p.prov?.from && p.prov.from < key ? p.prov.from : key } : { ...p.prov, m: { ...p.prov?.m, [key]: true } });
      const before = [], months0 = [], added = [], grp0 = store.settings.erisGrp || {};
      grps.forEach((g) => setGrp(...g));
      const undos = [...gone].map((i) => removeBudgeted(list[i].scope, key, list[i], list[i].name));
      for (const [p, name, r, a, off] of changes) {
        before.push(p);
        const rec = { ...p, name, off: { ...p.off } };
        if (!off) delete rec.off[key];
        if (isSim(p)) {
          rec.sim = true;
          if (r === 'mes' && was12(p)) { Object.assign(rec, monthly(p, key), { prov: { from: key } }); if (!off) { delete rec.off[key]; setAmount(rec, p, a, key, 'from'); } }
          else if (r === 'mes') Object.assign(rec, { rep: '', every: 1, yr: '', anchor: key, start: '', date: '', only: '', prov: { from: key }, offFrom: '', amount: a, ov: {}, steps: {} });
          else if (r === 'anual') { Object.assign(rec, yearly(p, key), { prov: { ...p.prov, m: { ...p.prov?.m, [key]: true } } }); if (!off) setAmount(rec, p, a, key, 'from'); }
          else if (r === 'una' && (p.anchor || key) >= key) Object.assign(rec, { rep: 'una', every: 1, yr: '', date: lastDay(key, p.scope), prov: { m: { [key]: true } }, offFrom: '', amount: a, ov: {}, steps: {} });
          else if (r === 'una') Object.assign(rec, { only: addMonths(key, -1), offFrom: key }); // ya venía de antes: deja de salir desde este mes
          else setAmount(rec, p, a, key, o.mode === 'from' ? 'from' : 'one');
        } else if (r === 'una') Object.assign(rec, { only: addMonths(key, -1), offFrom: key });
        else if (r === 'anual') { Object.assign(rec, yearly(p, key)); if (!off) setAmount(rec, p, a, key, 'from'); }
        else if (r === 'mes') { Object.assign(rec, was12(p) ? monthly(p, key) : {}, { only: '', offFrom: '' }); if (!off) delete rec.off[key]; if (!off) setAmount(rec, p, a, key, o.mode === 'from' ? 'from' : 'one'); }
        if (off) rec.off[key] = true;
        store.put('plan', rec);
        for (let n = 0; n <= 12; n++) { // meses que ya estaban abiertos
          const k = addMonths(key, n), m = store.get(coll(p.scope), k); if (!m?.[p.type]) continue;
          const hit = (x) => !x.loose && !x.paid && samePlan(x, p), gone = !activeIn(rec, k);
          if (!m[p.type].some(hit)) continue;
          months0.push([p.scope, m]);
          putMonth(p.scope, { ...m, [p.type]: m[p.type].flatMap((x) => (!hit(x) ? [x] : gone && !x.entries?.length ? [] : [{ ...x, name, planId: p.id, ...(gone ? {} : { [p.type === 'variable' ? 'budget' : 'amount']: amt(rec, k) }) }])) });
        }
      }
      for (const [p, a, off] of edits) {
        before.push(p);
        const rec = { ...p, prov: mark(p), off: { ...p.off } };
        if (off) rec.off[key] = true;
        else if (from) { rec.offFrom = ''; rec.off = Object.fromEntries(Object.entries(rec.off).filter(([k]) => k < key)); }
        else { delete rec.off[key]; if (rec.offFrom && key >= rec.offFrom) return bad(`${p.name} está quitado en adelante: elige «Desde ese mes».`); }
        if (!off) setAmount(rec, p, a, key, from ? 'from' : 'one');
        store.put('plan', rec);
        // Meses futuros que ya estaban abiertos
        for (let n = 0; n <= (from ? 12 : 0); n++) {
          const k = addMonths(key, n), m = store.get(coll(p.scope), k); if (!m?.[p.type]) continue;
          const hit = (x) => !x.loose && !x.paid && samePlan(x, p);
          if (!m[p.type].some(hit)) continue;
          months0.push([p.scope, m]);
          putMonth(p.scope, { ...m, [p.type]: !activeIn(rec, k) ? m[p.type].flatMap((x) => (!hit(x) ? [x] : x.entries?.length ? [{ ...x, planId: p.id }] : [])) : m[p.type].map((x) => (hit(x) ? { ...x, [p.type === 'variable' ? 'budget' : 'amount']: amt(rec, k) } : x)) });
        }
      }
      for (const n of news) {
        const rec = { id: uid(), type: n.type, name: n.name, amount: n.a, scope: 'personal', state: 'active', cat: '', sim: true, done: {}, ov: {}, start: '', with: [], times: 1, every: 1, reminders: [], varDate: true, day: null,
          ...(n.rep === 'mes' ? { rep: '', anchor: key, prov: { from: key } } : n.rep === 'anual' ? { ...yearly(null, key), prov: { m: { [key]: true } } } : { rep: 'una', date: lastDay(key), prov: { m: { [key]: true } } }) };
        added.push(store.put('plan', rec) || rec);
      }
      for (const { w, a } of gives) {
        const rec = { id: uid(), type: 'savings', name: w.name, walletId: w.id, amount: a, scope: 'personal', state: 'active', cat: '', done: {}, ov: {}, start: '', with: [], times: 1, every: 1, reminders: [], varDate: true, day: null,
          ...(from ? { rep: '', anchor: key, prov: { from: key } } : { rep: 'una', date: lastDay(key), prov: { m: { [key]: true } } }) };
        added.push(store.put('plan', rec) || rec);
      }
      toast(grps.length && !gone.size && !edits.length && !news.length && !changes.length && !gives.length ? 'Cambios guardados.' : gone.size && !edits.length && !news.length && !changes.length && !gives.length ? 'Quitado.' : `Guardado como provisional desde ${monthName(key)}.`, { emoji: '📝', undo: () => { if (grps.length) store.setSettings({ erisGrp: grp0 }); before.forEach((p) => store.put('plan', p)); added.forEach((p) => store.put('plan', { ...p, state: 'dropped' })); months0.reverse().forEach(([sc, m]) => putMonth(sc, m)); undos.reverse().forEach((u) => u()); } });
      return true;
    },
  });
}
// Fija el importe de un presupuesto desde este mes en adelante
function setFromNow(b, a, key) {
  if (!b) return;
  const p = b.p, rec = { ...(p || { id: uid(), type: 'variable', state: 'active', scope: 'personal', done: {}, ov: {}, every: 1, rep: '', anchor: key, with: [] }), name: b.name, cat: b.cat || '' };
  if (p && a === r2(baseAmt(p, key))) rec.ov = Object.fromEntries(Object.entries(p.ov || {}).filter(([k]) => k < key));
  else setAmount(rec, p, a, key, 'from');
  savePlan(rec, p, key);
  // Los meses que ya estaban abiertos se ponen al día
  for (let n = 0; n <= 12; n++) {
    const m = store.get(coll('personal'), addMonths(key, n)); if (!m?.variable) continue;
    const hit = (v) => !v.loose && (v.id === b.id || v.planId === rec.id || nk(v.name) === nk(b.name));
    if (m.variable.some(hit)) putMonth('personal', { ...m, variable: m.variable.map((v) => { if (!hit(v)) return v; const { base, ...rest } = v; return { ...rest, planId: rec.id, budget: r2(a) }; }) });
  }
}
const annuals = () => store.settings.erisAnnual || [];
const annualFrom = (a) => a.from || `${a.month === 12 ? 2026 : 2027}-${pad2(a.month || 1)}`;
const annualOn = (a) => now() >= annualFrom(a);
const annualOf = (...names) => annuals().find((a) => annualOn(a) && names.some((n) => n && nk(n) === nk(a.name)));
const annualStart = (a) => { const f = annualFrom(a), gap = (Number(now().slice(0, 4)) - Number(f.slice(0, 4))) * 12 + Number(now().slice(5, 7)) - Number(f.slice(5, 7)); return addMonths(f, Math.floor(gap / 12) * 12); };
function annualSpent(a) {
  let t = 0;
  const hit = (...n) => n.some((x) => x && nk(x) === nk(a.name));
  for (let i = 0; i < 12; i++) {
    const m = store.get(coll('personal'), addMonths(annualStart(a), i)); if (!m) continue;
    for (const x of m.fixed || []) if (x.paid && hit(x.name)) t += Number(x.amount) || 0;
    for (const v of m.variable || []) for (const e of v.entries || []) if (hit(e.note, v.loose ? catName(e.cat) : v.name)) t += Number(e.amount) || 0;
  }
  return r2(t);
}
const annualBlock = () => `<section class="block">${head('Presupuestos anuales', 'Tu tope para todo el año')}${annuals().filter(annualOn).map((a) => { const sp = annualSpent(a), left = r2(a.max - sp); return `<div class="list">${row(esc(a.name), `${money(sp)} de ${money(a.max)} · desde ${monthName(annualStart(a))}`, left < 0 ? `${money(-left)} de más` : `Quedan ${money(left)}`, { act: `data-act="an.edit" data-id="${esc(a.id)}"` })}</div>${meter((sp / a.max) * 100, a.grp, `${a.name}: ${money(sp)} de ${money(a.max)}`)}`; }).join('')}${annuals().some((a) => !annualOn(a)) ? fold('anwait', 'Programados', `<div class="list">${annuals().filter((a) => !annualOn(a)).map((a) => row(esc(a.name), `Empieza en ${fmtMonth(annualFrom(a)).toLowerCase()}`, money(a.max), { act: `data-act="an.edit" data-id="${esc(a.id)}"` })).join('')}</div>`) : ''}<div class="quick-row">${btn('an.edit', '', 'Añadir presupuesto anual')}</div></section>`;
function annualForm(a) {
  openSheet({
    title: 'Presupuesto anual', submit: 'Guardar',
    body: `<p class="small muted">Se va restando con cada gasto que apuntes con este mismo nombre (en «¿En qué?» o como categoría).</p>
      ${field('Nombre', inp('name', a?.name, 'required placeholder="Ej.: libros"'))}${eurField('Máximo al año (€)', 'max', a?.max, 'required')}
      ${field('El año empieza en', `<select name="from">${optList(Array.from({ length: 24 }, (_, i) => { const k = addMonths(now(), i - 11); return [k, fmtMonth(k)]; }), a ? (annualOn(a) ? annualStart(a) : annualFrom(a)) : now())}</select>`)}
      ${grpChips(a?.grp || 'art', ['sv', 'art', 'esc'])}`,
    footer: a ? quit('Quitar') : '',
    onAction(act) { if (act !== 'er.quit') return false; store.setSettings({ erisAnnual: annuals().filter((x) => x.id !== a.id) }); closeSheet(); return true; },
    onSubmit(o) {
      const max = euros(o.max); if (!o.name || !(max > 0)) return bad('Falta el nombre o el máximo.');
      const rec = { id: a?.id || uid(), name: o.name, max, from: o.from || now(), grp: o.grp || 'art' };
      store.setSettings({ erisAnnual: [...annuals().filter((x) => x.id !== rec.id), rec] });
      return true;
    },
  });
}

// ---------- Lo de casa: qué parte sale de mi dinero ----------
// parte = mi parte de cada gasto · cuenta = solo lo que ingreso en la cuenta común · nada = no lo descuento
const myJoint = (key) => spaces().flatMap((sp) => gx().listOf(sp.sid, 'contrib').filter((c) => c.month === key && (isMe(c.who) || nk(c.who) === nk(get('shareMoney', {}).who || '-'))).map((c) => ({ ...c, sid: sp.sid })));
// Lo que he previsto ingresar en la cuenta común también cuenta (34b_previsto.js)
const myPlan = (key) => memo(`myplan:${key}`, () => m_previsto.mine(key));
const homeMode = (key = now()) => store.settings.erisHome || (myJoint(now()).length || myJoint(addMonths(now(), -1)).length || myPlan(key).some((p) => p.kind === 'in') ? 'cuenta' : 'parte');
function houseOf(key) {
  return memo(`house:${key}`, () => {
    const mode = homeMode(key), out = [];
    if (mode === 'nada') return out;
    const push = (name, full, mine, g, done = true) => { if (r2(mine)) out.push({ name, full: r2(full), mine: r2(mine), g, done }); };
    const joint = (x) => x?.payer === JOINT;
    for (const i of itemsOf('casa', key)) {
      if (i.type === 'income') continue;
      // Lo que paga la cuenta conjunta no sale de mi bolsillo: ya cuento lo que ingreso en ella
      if (joint(i.pay) || (mode === 'cuenta' && (!i.done || !i.pay))) continue;
      push(i.name, i.amount, i.mine, grpItem(i), i.done);
    }
    const people = householdPeople().length, linked = new Set(allPays().filter((x) => x.planId).map((x) => x.id));
    const entryMine = (e) => {
      const x = payFor(e);
      if (x) linked.add(x.id);
      if (!fromAccount(e) || joint(x)) return 0;
      return x ? shareOf(x) : mode === 'cuenta' ? 0 : e.amount;
    };
    if (mode === 'parte') for (const b of budgetsOf('casa', key)) {
      const mine = sum(b.entries, entryMine), frac = b.p?.with?.length ? myPart(b.p, 100) / 100 : 1 / (people + 1);
      push(b.name, b.commit, mine + (key < now() || b.gone ? 0 : Math.max(0, b.left) * frac), b.g);
    } else for (const b of budgetsOf('casa', key)) push(b.name, b.spent, sum(b.entries, entryMine), b.g);
    for (const e of looseOf('casa', key)) push(e.note || catName(e.cat) || 'Gasto de casa', e.total ?? e.amount, entryMine(e), catGrp(e.cat || 'hogar'));
    if (wiped(key)) return out;
    // Lo que ha apuntado otra persona de casa y me toca en parte
    for (const v of mrec('personal', key).variable) for (const e of v.entries || []) { const x = payFor(e); if (x) linked.add(x.id); }
    for (const x of allPays()) {
      if (x.kind !== 'pay' || linked.has(x.id) || joint(x) || (x.month || periodOf(x.date)) !== key || !(x.sid || householdPeople().some((n) => nk(n) === nk(x.payer)))) continue;
      push(x.name || 'Gasto de casa', x.amount, shareOf(x), 'sv');
    }
    if (store.settings.billsMode === 'who') for (const sp of spaces()) for (const b of gx().listOf(sp.sid, 'bills')) if (b.month === key && b.who && (isMe(b.who) || nk(b.who) === nk(get('shareMoney', {}).who || '-'))) push(b.name, b.amount, b.amount, b.g || 'sv');
    myPlan(key).filter((p) => p.kind === 'bill').forEach((p) => push(p.name, p.v, p.v, p.g || 'sv', false));
    if (mode === 'cuenta') {
      const mine = myJoint(key);
      mine.forEach((c) => push('Mi ingreso a la cuenta común', c.amount, c.amount, 'sv'));
      const plan = myPlan(key).filter((p) => p.kind === 'in');
      plan.forEach((p) => push('Mi ingreso a la cuenta común', p.v, p.v, 'sv', false));
      if (!mine.length && !plan.length && key >= now()) myJoint(addMonths(now(), -1)).forEach((c) => push('Mi ingreso a la cuenta común', c.amount, c.amount, 'sv', false));
    }
    // Lo que aporto al ahorro en común (si no viene ya de la cuota de una misión)
    const own = new Set(mrec('personal', key).savings.map((x) => x.sv).filter(Boolean));
    for (const sp of spaces()) for (const s of gx().listOf(sp.sid, 'saving')) if (periodOf(s.date) === key && !own.has(`${sp.sid}~${s.id}`) && (isMe(s.who) || nk(s.who) === nk(get('shareMoney', {}).who || '-'))) push('Ahorro en común', s.amount, s.amount, 'mis');
    return out;
  });
}
// El pago compartido que corresponde a un gasto (los antiguos se reconocen por día, nombre e importe)
function payFor(e) {
  if (e.gp) return allPays().find((x) => x.id === e.gp) || null;
  return allPays().find((x) => x.kind === 'pay' && !x.planId && x.date === e.date && (r2(x.amount) === r2(e.amount) || (shareOf(x) && r2(shareOf(x)) === r2(e.amount))) && (!e.note || norm(x.name) === norm(e.note))) || null;
}

// ---------- Combustible ----------
function status(key) {
  return memo(`status:${key}`, () => {
    const tot = { sv: 0, art: 0, esc: 0, deu: 0, mis: 0 }, g = {};
    for (const k of Object.keys(tot)) g[k] = { lines: [], budgets: [], house: [], also: [] };
    const items = itemsOf('personal', key), income = items.filter((i) => i.type === 'income' && !(i.skip && !i.done));
    const got = r2(sum(income, (i) => i.spent)), wait = r2(sum(income, (i) => i.amount - i.spent));
    for (const i of items) {
      if (i.type === 'income') continue;
      const k = grpItem(i);
      tot[k] += i.mine;
      if (i.extra) g[k].also.push({ name: i.name, amount: i.mine, extra: i });
      else if (isPrev(i) || (radarOn() && isRadar(i))) { if (i.mine) g[k].also.push({ name: i.name, amount: i.mine, tag: i.done ? 'hecho' : isPrev(i) ? 'previsto' : T('Radar', 'próximo') }); }
      else g[k].lines.push(i);
    }
    for (const b of budgetsOf('personal', key)) { tot[b.g] += b.commit; g[b.g].budgets.push(b); }
    const loose = {};
    for (const e of looseOf('personal', key).filter(fromAccount)) { const an = annualOf(e.note, catName(e.cat)), k = an ? an.grp : e.grp && tot[e.grp] != null ? e.grp : catGrp(e.cat || 'otros'); tot[k] += Number(e.amount) || 0; (loose[k] ||= []).push(e); }
    for (const [k, l] of Object.entries(loose)) g[k].also.push({ name: plural(l.length, 'gasto suelto', 'gastos sueltos'), amount: r2(sum(l, (e) => e.amount)) });
    for (const x of houseOf(key)) { tot[x.g] += x.mine; g[x.g].house.push(x); }
    // Lo apartado sale este mes; el mes del pago se usa lo que ya estaba guardado
    for (const a of reserves()) if (!a.b && a.m === key && a.v > 0 && !wiped(key)) { tot.mis += a.v; g.mis.also.push({ name: `Apartado para ${a.name}`, amount: a.v }); }
    for (const i of items) if (i.type !== 'income' && i.p) { const used = Math.min(i.mine, savedFor(i.p.id, i.key)); if (used > 0) { const k = grpItem(i); tot[k] -= used; g[k].also.push({ name: `${i.name}: ya lo tenías apartado`, amount: -used }); } }
    // El bote de los pagos anuales: lo apartado de verdad, lo que falta por apartar y lo que ya estará cuando toque
    const fd = fundAt(key), gave = wiped(key) ? 0 : fundGave(key), cut = (x, k, v, name) => { if (v > 0) { tot[k] -= v; g[k].also.push({ name: `${name}: ya lo tenías apartado`, amount: -v, fund: true }); } };
    if (r2(gave + fd.give)) { tot.mis += gave + fd.give; g.mis.also.push({ name: fundName(), amount: r2(gave + fd.give), fund: true }); }
    for (const i of items) if (i.type !== 'income' && i.p && fd.use.has(i.p.id)) cut(i, grpItem(i), Math.min(r2(i.mine - Math.min(i.mine, savedFor(i.p.id, i.key))), fd.use.get(i.p.id)), i.name);
    for (const b of budgetsOf('personal', key)) if (isYear(b.p)) cut(b, b.g, Math.min(b.commit, r2(savedFor(b.p.id, key) + (fd.use.get(b.p.id) || 0))), b.name);
    const hm = homeMode(key), casa = itemsOf('casa', key).filter((i) => i.type === 'fixed' && isYear(i.p) && !i.skip && i.pay?.payer !== JOINT && (hm === 'parte' || (hm === 'cuenta' && i.done && i.pay)));
    for (const i of casa) cut(i, grpItem(i), Math.min(i.mine, r2(savedFor(i.p.id, i.key) + (fd.use.get(i.p.id) || 0))), i.name);
    // Aportaciones a mano hechas con la versión anterior: también salieron de la cuenta
    for (const x of oldGives(key)) { tot.mis += x.amount; g.mis.also.push({ name: `Aportación a ${x.w.name}`, amount: x.amount }); }
    for (const k of Object.keys(tot)) tot[k] = r2(tot[k]);
    return { key, tot, g, income, got, wait, inc: r2(got + wait), fuel: r2(got + wait - tot.sv - tot.art - tot.esc - tot.deu - tot.mis) };
  });
}
const oldGives = (key) => (wiped(key) ? [] : store.all('wallets')).filter((w) => (w.cur || 'EUR') === 'EUR').flatMap((w) => (w.log || []).filter((l) => !l.ref && l.amount > 0 && l.note === 'Aportación' && periodOf(l.date) === key).map((l) => ({ w, l, amount: r2(l.amount), date: l.date })));

// ---------- Misiones (los monederos de Ahorro) ----------
const wallets = () => store.all('wallets', (w) => !w.doneAt).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
// Una misión compartida vive en el «Ahorro en común» del espacio: «sh~espacio~objetivo»
const sharedGoal = (p) => { const [a, sid, id] = String(p?.walletId || '').split('~'); return a === 'sh' ? { sid, id } : null; };
// A qué misión va una cuota: la elegida o, en automático, la primera que no ha llegado a su objetivo
function walletTarget(p) {
  if (!p || p.walletId === 'none' || sharedGoal(p)) return null;
  return (p.walletId && store.get('wallets', p.walletId)) || wallets().find((w) => !w.target || w.saved < w.target) || null;
}
function walletMove(id, delta, note, date = today(), ref = '') {
  const w = store.get('wallets', id); if (!w) return;
  store.put('wallets', { ...w, saved: r2((Number(w.saved) || 0) + delta), log: [...(w.log || []), { date, amount: r2(delta), note, ...(ref ? { ref } : {}) }].slice(-60) });
}
// Quita un movimiento de una misión (por referencia o, si es antiguo, por fecha, importe y nota)
function walletUndo(id, match, amount) {
  const w = store.get('wallets', id); if (!w) return;
  const log = [...(w.log || [])], n = log.findLastIndex(match);
  if (n >= 0) log.splice(n, 1);
  store.put('wallets', { ...w, saved: r2((Number(w.saved) || 0) - amount), log });
}
const quotasOf = (w) => itemsOf('personal', now()).filter((i) => i.type === 'savings' && i.p && walletTarget(i.p)?.id === w.id);
const contrib = (w) => sum(quotasOf(w), (i) => i.unit * i.times);
const putSaving = (sid, id, r) => gx().putMoney(sid, 'saving', id, r);

// ---------- «Hecho»: apunta el movimiento y deja al día la planificación, la deuda o la misión ----------
const dayFor = (i) => (i.due && i.due <= today() ? i.due : today() > lastDay(i.key, i.sc) ? lastDay(i.key, i.sc) : today());
function settle(i, { amount = i.unit, date = dayFor(i), total } = {}) {
  const { p, sc, key, k, type } = i, m = mrec(sc, key);
  const rec = { ...(i.open || { id: uid() }), name: i.name, amount: r2(amount), date, cat: i.cat, method: i.method || i.open?.method || '' };
  delete rec.skip;
  if (i.open) rec.was = 1; // ya estaba apuntado como pendiente: al desmarcarlo se queda
  if (total != null && r2(total) !== rec.amount) rec.total = r2(total);
  if (p) Object.assign(rec, { planId: p.id, k });
  if (type === 'fixed') Object.assign(rec, { paid: true, day: rec.day || Number(date.slice(8, 10)), reminders: rec.reminders || [] });
  if (p?.debt) { rec.int = Math.min(interest(p), rec.amount); rec.cap = Math.min(r2(p.debt.capital), r2(rec.amount - rec.int)); }
  if (type === 'savings') {
    const sg = sharedGoal(p), w = walletTarget(p);
    if (sg && gx()) { rec.sv = `${sg.sid}~${rec.id}`; putSaving(sg.sid, rec.id, { who: me(), amount: rec.amount, date, g: sg.id }); }
    else if (w) { rec.wid = w.id; walletMove(w.id, rec.amount, i.name, date, rec.id); }
  }
  putMonth(sc, { ...m, [type]: m[type].some((x) => x.id === rec.id) ? m[type].map((x) => (x.id === rec.id ? rec : x)) : [...m[type], rec] });
  const cur = p && store.get('plan', p.id);
  if (cur) {
    const next = { ...cur, skip: { ...(cur.skip || {}) } }, n = i.n + 1;
    delete next.skip[k];
    if (i.times > 1) next.cnt = { ...(cur.cnt || {}), [k]: n };
    if (n >= i.times) next.done = { ...(cur.done || {}), [k]: date };
    if (p.debt) next.debt = { ...cur.debt, capital: r2(Math.max(0, cur.debt.capital - rec.cap)) };
    store.put('plan', next);
  }
  return rec;
}
const planOf = (x, sc, type) => (x.planId ? store.get('plan', x.planId) : allPlans().find((p) => p.type === type && p.scope === sc && samePlan(x, p))) || null;
// Lo contrario de «Hecho»: vuelve a estar pendiente y se quita de la Bitácora
function unsettle(sc, key, type, x) {
  const m = mrec(sc, key), p = planOf(x, sc, type), k = x.k || key, amount = Number(x.amount) || 0;
  // Lo que ya estaba apuntado en el mes se queda ahí, pendiente; lo que sale de la planificación vuelve a salir solo
  if (type === 'fixed' && (!x.planId || x.was)) { const { date, total, was, ...rest } = x; putMonth(sc, { ...m, fixed: m.fixed.map((y) => (y.id === x.id ? { ...rest, amount: r2(total ?? amount), paid: false } : y)) }); }
  else putMonth(sc, { ...m, [type]: m[type].filter((y) => y.id !== x.id) });
  if (type === 'savings') {
    const same = (l) => !l.ref && l.date === x.date && r2(l.amount) === r2(amount) && l.note === x.name;
    if (x.sv) putSaving(x.sv.split('~')[0], x.sv.split('~')[1], { deleted: true });
    else if (x.wid) walletUndo(x.wid, (l) => l.ref === x.id, amount);
    else { const w = store.all('wallets').find((y) => (y.log || []).some(same)); if (w) walletUndo(w.id, same, amount); }
  }
  if (!p) return;
  const next = { ...p, done: { ...(p.done || {}) } };
  delete next.done[k];
  if (next.cnt?.[k]) next.cnt = { ...next.cnt, [k]: next.cnt[k] - 1 };
  if (p.debt) next.debt = { ...p.debt, capital: r2(p.debt.capital + (x.cap ?? amount)) };
  store.put('plan', next);
  const pay = isShared(p) ? payOf(p.id, k) : null;
  if (pay) delPay(pay.id, pay.sid);
}
function undoItem(i) {
  if (i.paid.length) unsettle(i.sc, i.key, i.type, i.paid.at(-1));
  else if (i.pay) { delPay(i.pay.id, i.pay.sid); if (i.p && !i.p.remote) store.put('plan', { ...i.p, done: Object.fromEntries(Object.entries(i.p.done || {}).filter(([k]) => k !== i.k)) }); }
  else if (i.p) store.put('plan', { ...i.p, done: Object.fromEntries(Object.entries(i.p.done || {}).filter(([k]) => k !== i.k)), cnt: { ...(i.p.cnt || {}), [i.k]: 0 } });
  store.emit({ ui: true });
}
function payOk(id) {
  const i = findItem(id); if (!i || i.done) return;
  if (isShared(i.p)) { payShared(i); return; }
  const rec = settle(i), w = rec.wid ? store.get('wallets', rec.wid) : null, left = i.p?.debt ? store.get('plan', i.p.id)?.debt?.capital : null;
  const txt = i.type === 'income' ? `${i.name}: ha entrado.` : i.type === 'savings' ? `Apartado${w ? ` en ${misName(w.name)}` : ''}.` : left === 0 ? `${i.name}: pagada del todo. ¡Enhorabuena!` : `${i.name}: hecho y apuntado.`;
  toast(txt, { emoji: left === 0 ? '🎉' : '✅', undo: () => { const y = findItem(id); if (y) undoItem(y); } });
}
// «No, este mes no»: deja de contar solo esta vez
function skipItem(i, on = true) {
  if (i.p && !i.p.remote) store.put('plan', { ...i.p, skip: { ...(i.p.skip || {}), [i.k]: on } });
  else if (i.open) { const m = mrec(i.sc, i.key); putMonth(i.sc, { ...m, fixed: m.fixed.map((x) => (x.id === i.open.id ? { ...x, skip: on } : x)) }); }
  if (on) toast('Vale, este mes no cuenta.', { emoji: '👌', undo: () => { const y = findItem(i.id); if (y) skipItem(y, false); } });
}
// Pasa un pago suelto al mes siguiente
function laterItem(i) {
  const p = i.p, key = addMonths(i.key < now() ? now() : i.key, 1);
  store.put('plan', { ...p, date: p.varDate ? lastDay(key, p.scope) : dayIn(key, Number((p.date || '').slice(8, 10)) || 1, p.scope) });
  toast(`Pasa a ${monthName(key)}.`, { emoji: '📅', undo: () => store.put('plan', p) });
}

// ---------- Pagos compartidos ----------
function putPay(rec, sid) {
  const id = rec.id || uid(), r = { ...rec, id };
  delete r.sid;
  if (sid && writable().some((s) => s.sid === sid)) gx().putMoney(sid, 'gpay', id, r);
  else store.put('gpay', r);
  return id;
}
function delPay(id, sid) { if (sid) gx().putMoney(sid, 'gpay', id, { deleted: true }); else store.del('gpay', id); }
// Cartel: ¿quién ha pagado? (nunca viene marcado de antemano)
function askPayer(options, done) {
  document.getElementById('gx-ask')?.remove();
  const el = document.createElement('div');
  el.id = 'gx-ask';
  el.innerHTML = `<div class="gx-card" role="dialog" aria-modal="true" aria-label="¿Quién ha pagado?"><h3>¿Quién ha pagado?</h3><div class="stack">${options.map((o, i) => `<button type="button" class="btn soft wide" data-i="${i}">${esc(o)}</button>`).join('')}<button type="button" class="btn ghost wide" data-i="-1">Cancelar</button></div></div>`;
  el.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b && e.target !== el) return; e.stopPropagation(); el.remove(); const i = b ? Number(b.dataset.i) : -1; if (i >= 0) done(options[i]); });
  document.body.appendChild(el);
}
function askName(done) {
  if (me()) return done();
  openSheet({ title: '¿Cómo te llamas?', body: field('Tu nombre', '<input name="n" maxlength="30" required autofocus>', 'Así la otra persona sabe quién ha pagado cada cosa.'), onSubmit(o) { const n = cleanName(o.n); if (!n) return false; store.setSettings({ name: n }); setTimeout(done, 80); } });
}
function payShared(i) {
  const { p } = i;
  askName(() => {
    const others = p.remote ? p.with : uniqNames(p.with || []), amount = i.unit, date = dayFor(i);
    askPayer([me(), ...others, JOINT], (payer) => {
      const shares = computeShares(amount, [me(), ...others], p.split, p.vals), sid = p.remote ? p.sid : (writable().some((s) => s.sid === p.shareId) ? p.shareId : sidFor(others));
      putPay({ id: `${p.id}-${i.k}`, kind: 'pay', planId: p.id, month: i.key, ...(i.k !== i.key ? { due: i.k } : {}), name: p.name, amount, date, payer, method: p.method || '', shares }, sid);
      // En lo mío cuenta solo mi parte; en lo de casa, el gasto entero
      if (!p.remote) settle(i, p.scope === 'casa' ? { amount, date } : { amount: shares[me()], total: amount, date });
      toast(`Apuntado: pagado por ${payer}.`, { emoji: '✅', undo: () => { const y = findItem(i.id); if (y) undoItem(y); } });
      store.emit({ ui: true });
    });
  });
}
// Si la otra persona marca el pago, mi planificación también se da por hecha. Y si lo desmarca, vuelve a estar pendiente
if (!get('erisSince', 0)) put('erisSince', Date.now(), { silent: true });
function reconcile() {
  ver++; // la copia de lo compartido puede haber cambiado sin avisar
  for (const x of allPays()) {
    if (!x.planId || x.kind !== 'pay') continue;
    const p = store.get('plan', x.planId), k = x.due || x.month;
    if (!p || p.state === 'dropped' || p.type !== 'fixed' || !k || p.done?.[k]) continue;
    const i = findItem(`p~${p.id}~${k}`);
    if (i && !i.paid.length) settle({ ...i, n: 0 }, p.scope === 'casa' ? { amount: x.amount, date: x.date || dayFor(i) } : { amount: shareOf(x), total: x.amount, date: x.date || dayFor(i) });
  }
  // Solo lo que se desmarca con esta versión: lo de antes no se toca
  for (const sp of spaces()) for (const x of Object.values(get('shareCache', {})[sp.sid]?.recs || {})) {
    if (x.c !== 'gpay' || !x.r.deleted || !(x.u > get('erisSince', 0))) continue;
    const [, pid, k] = x.id.match(/^(.+?)-(\d{4}-\d{2}(?:-\d{2})?)$/) || [], p = pid && store.get('plan', pid);
    if (!p?.done?.[k] || !isShared(p) || payOf(pid, k)) continue;
    const i = findItem(`p~${pid}~${k}`);
    if (i?.paid.length) undoItem(i);
  }
}

// ---------- Radar: qué impacto tiene cada pago y cómo cubrirlo ----------
const weight = (i) => (i.sc === 'casa' && homeMode() !== 'parte' ? 0 : i.mine);
const radarItems = () => memo('radar', () => {
  const out = [], seen = new Set();
  for (let n = 0; n <= 12; n++) for (const sc of ['personal', 'casa']) for (const i of itemsOf(sc, addMonths(now(), n))) {
    if (i.done || i.skip || !i.p || seen.has(i.p.id) || !(isRadar(i) || (isPrev(i) && isOnce(i)))) continue;
    seen.add(i.p.id);
    out.push(i);
  }
  return out.sort((a, b) => (a.due || lastDay(a.key)).localeCompare(b.due || lastDay(b.key)));
});
const roomOf = (key) => budgetsOf('personal', key).filter((b) => (b.g === 'art' || b.g === 'sv') && !b.gone);
const freeIn = (b) => Math.max(0, b.left);
const impacts = () => memo('impacts', () => {
  const list = radarItems(), base = {}, used = {};
  return list.map((i) => {
    const key = i.key, later = key > now(), s = status(key);
    // Si aún no sabes qué entrará ese mes, cuento con lo de este
    base[key] ??= s.fuel + sum(list.filter((x) => x.key === key), weight) + (later && !s.inc ? status(now()).inc : 0);
    used[key] = (used[key] || 0) + weight(i);
    const need = r2(used[key] - Math.max(0, base[key])), room = sum(roomOf(key), (b) => (later ? b.budget : freeIn(b)));
    return { i, later, need: Math.max(0, need), lvl: need <= 0 ? 0 : need <= room + 0.005 ? 1 : 2 };
  });
});
// Primero se recorta el ocio y, si no llega, lo imprescindible; siempre sin bajar de lo ya gastado
function proposal(need) {
  const plan = [];
  let rest = need;
  for (const g of ['art', 'sv']) {
    const l = roomOf(now()).filter((b) => b.g === g && freeIn(b)), room = sum(l, freeIn), cut = Math.min(rest, room);
    if (cut > 0) l.forEach((b) => plan.push([b, Math.max(b.spent, Math.floor((b.budget - (cut * freeIn(b)) / room) * 100 + 1e-6) / 100)]));
    rest = r2(rest - cut);
  }
  return plan;
}
// Cambia el máximo solo de este mes; «base» guarda el de siempre
function setBudgets(sc, key, changes) {
  const m = mrec(sc, key), map = new Map(changes);
  putMonth(sc, { ...m, variable: m.variable.map((v) => (map.has(v.id) && r2(map.get(v.id)) !== r2(v.budget) ? { ...v, base: v.base ?? v.budget, budget: r2(map.get(v.id)) } : v)) });
}
// Reparte lo que te has pasado entre los demás presupuestos, según lo que les queda
function recalc(sc, key, id) {
  const list = budgetsOf(sc, key), c = list.find((b) => b.id === id); if (!c || c.left >= 0) return false;
  const others = list.filter((b) => b !== c && !b.gone && freeIn(b)), room = sum(others, freeIn); if (!room) return false;
  const cut = Math.min(-c.left, room);
  let done = 0;
  const ch = others.map((b, n) => { const part = n === others.length - 1 ? r2(cut - done) : r2((cut * freeIn(b)) / room); done = r2(done + part); return [b.id, r2(b.budget - part)]; });
  setBudgets(sc, key, [...ch, [c.id, r2(c.budget + cut)]]);
  return true;
}

// ---------- Avisos: cuándo se recuerda cada pago ----------
// Los de cada mes, según tus Ajustes; los sueltos, semanales y quincenales, en su día
function remindOn(i) {
  const f = get('moneyFreq', 'dia'), d = i.due;
  if (!d || f === 'dia' || i.p?.rep) return d;
  if (f === 'mes') return lastDay(i.key, i.sc);
  if (f === 'quincena') return d.slice(8, 10) <= '15' ? `${i.key}-15` : lastDay(i.key);
  return addDays(d, (7 - new Date(`${d}T12:00`).getDay()) % 7);
}
const allItems = (key) => [...itemsOf('personal', key), ...itemsOf('casa', key)];
const open = (i) => !i.done && !i.skip;
// Lo que ya toca confirmar, de este mes y del pasado
const toConfirm = () => memo('confirm', () => {
  const cur = now(), t = today();
  return [addMonths(cur, -1), cur].flatMap(allItems).filter((i) => open(i) && i.due && i.p?.rep !== 'dia' && !(i.key === cur && isRadar(i)) && remindOn(i) <= t).sort((a, b) => a.due.localeCompare(b.due));
});
// Pagos para Avisos: el siguiente de cada uno. Los diarios se quedan fijos y se marcan cada día
const boardPays = () => memo('board', () => {
  const t = today(), cur = now(), lim = addDays(t, 40), seen = new Set(), out = [];
  for (const key of [addMonths(cur, -1), cur, addMonths(cur, 1)]) for (const i of allItems(key).sort((a, b) => a.due.localeCompare(b.due))) {
    if (i.type === 'income' || i.skip || !i.due) continue;
    const daily = i.p?.rep === 'dia', pid = i.p?.id || i.id;
    if (daily ? i.k !== t : i.done || seen.has(pid)) continue;
    const when = daily ? t : remindOn(i); if (when > lim) continue;
    seen.add(pid);
    out.push({ id: i.id, date: when < t ? t : when, due: i.due, late: !daily && i.due < t, daily, done: i.done, monthly: !i.p?.rep && get('moneyFreq', 'dia') === 'mes', title: `${nameOf(i)} (${money(i.unit)})`, rep: i.p && !isOnce(i) ? repName(i.p).toLowerCase() : '' });
  }
  return out;
});
// «¿Repasamos…?» a principios de mes y «¿Has hecho este pago?» el último día (con tres días de margen)
const questions = () => memo('questions', () => {
  const t = today(), cur = now(), d = diffDays(startOf(cur), t) + 1, out = [];
  if (store.settings.erisReviewed !== cur && (allPlans().some((p) => isProv(p, cur)) || (d <= 7 && (allPlans().length || store.all('months').length)))) out.push({ review: true, key: cur });
  const l = leftInfo(); if (l) out.push({ left: true, ...l });
  if (fundDue() > 0 && !fundGave() && diffDays(t, lastDay(cur)) <= 2) out.push({ bote: true, key: cur, v: fundDue() });
  const ask = t === lastDay(cur) ? cur : d <= 3 ? addMonths(cur, -1) : '';
  if (ask) for (const i of allItems(ask)) if (open(i) && !i.due && i.type !== 'income') out.push({ i, key: ask });
  return out;
});

// ---------- Para Hoy, Agenda y notificaciones ----------
const paysOn = (d) => [...new Set([periodOf(d), periodOf(d, 'casa')])].flatMap(allItems).filter((i) => i.type === 'fixed' && !i.skip && i.p?.rep !== 'dia' && (i.done ? i.date || i.due : i.due) === d)
  .map((i) => ({ id: i.id, name: i.name, amount: i.done ? i.spent : i.unit, paid: i.done, month: i.key, date: d }));
function upcoming(days = 3) {
  const out = [];
  for (let n = 0; n <= days; n++) out.push(...paysOn(addDays(today(), n)).filter((p) => !p.paid));
  return out;
}
const schedule = () => [0, 1, 2, 3].map((n) => addMonths(now(), n)).flatMap(allItems).filter((i) => i.type === 'fixed' && open(i) && i.due && i.p?.rep !== 'dia')
  .map((i) => ({ key: `p:${i.id}`, day: i.due, name: i.name, amount: i.unit, url: `#/gastos/${i.key}`, reminders: i.p ? i.p.reminders : i.open?.reminders?.length ? i.open.reminders : store.settings.paymentReminders })).filter((x) => x.reminders?.length);

// ---------- Lo que estaba apuntado solo en un mes pasa a repetirse ----------
// Antes, el alquiler o un presupuesto creados dentro de un mes desaparecían al empezar el siguiente.
// Se crean con fecha antigua para no pisar nunca un cambio tuyo hecho en otro dispositivo.
const FIXED_INCOME = /n[oó]mina|sueldo|salario|pensi[oó]n|beca|paro|prestaci|paga\b/i;
function adopt() {
  const cur = now();
  let made = 0;
  for (const sc of ['personal', 'casa']) {
    const loneIn = (k) => { const m = store.get(coll(sc), k); return m ? ['income', 'fixed', 'variable', 'savings'].flatMap((ty) => (m[ty] || []).filter((x) => !x.planId && !x.loose && !x.extra && !x.once && x.name).map((x) => ({ x, ty }))) : []; };
    const key = [cur, addMonths(cur, -1)].find((k) => loneIn(k).length); if (!key) continue;
    const u = new Date(`${key}-01T00:00:00`).getTime(), prev = loneIn(addMonths(key, -1)), have = store.all('plan'), count = {};
    for (const { x, ty } of loneIn(key)) {
      const amount = r2(ty === 'variable' ? x.budget : x.amount), n = (count[`${ty}${norm(x.name)}`] = (count[`${ty}${norm(x.name)}`] || 0) + 1);
      if (!amount || have.some((p) => p.type === ty && p.scope === sc && !p.auto && norm(p.name) === norm(x.name))) continue;
      if (ty === 'income' && !FIXED_INCOME.test(x.name) && !prev.some((y) => y.ty === ty && norm(y.x.name) === norm(x.name))) continue;
      const id = `auto-${sc}-${ty}-${norm(x.name).replace(/[^a-z0-9]+/g, '-').slice(0, 40)}${n > 1 ? `-${n}` : ''}`;
      const old = store.data.plan[id]; if (old && !old.deleted) continue;
      const at = old ? Date.now() : u; // si se borró todo y se vuelve a empezar, manda lo nuevo
      const day = Number(x.day) || (ty === 'income' && x.date ? Number(x.date.slice(8, 10)) : 0) || null;
      const w = ty === 'savings' ? wallets().find((y) => norm(y.name) === norm(x.name)) : null;
      store.data.plan[id] = {
        id, name: n > 1 ? `${x.name} ${n}` : x.name, scope: sc, type: ty, amount, day, varDate: !day, every: 1, rep: '', times: 1, state: 'active', cat: x.cat || '', method: x.method || '', with: [], split: 'half', vals: {}, ov: {},
        done: ty === 'variable' || n > 1 || (ty === 'fixed' && !x.paid) ? {} : { [key]: x.date || lastDay(key) }, anchor: n > 1 ? addMonths(key, 1) : key,
        walletId: ty === 'savings' ? w?.id || 'none' : '', reminders: ty === 'fixed' && day ? (x.reminders?.length ? x.reminders : store.settings.paymentReminders) : [], auto: 1, createdAt: at, updatedAt: at,
      };
      store.dirty[`plan/${id}`] = at;
      made++;
    }
  }
  if (made) { store.saveNow(); store.emit({ coll: 'plan' }); }
  return made;
}
{
  // Con sincronización, espera a tener lo último de tus otros dispositivos
  const t0 = Date.now(), ready = () => !m_sync.isConfigured() || (m_sync.cfg().lastSync || 0) > t0 || Date.now() - t0 > 15000;
  let timer = null;
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => (ready() ? adopt() : soon()), ready() ? 60 : 1500); };
  store.on((info) => { if (info.data || info.remote) soon(); });
  soon();
}

// =====================================================================
// FORMULARIOS (todos se abren desde el botón + o al tocar algo ya apuntado)
// =====================================================================
const more = (title, html, isOpen = false) => `<details class="er-more" ${isOpen ? 'open' : ''}><summary>${title}</summary>${html}</details>`;
const inp = (name, value, attrs = '') => `<input name="${name}" value="${esc(value ?? '')}" ${attrs}>`;
const DEC = 'inputmode="decimal" autocomplete="off"';
const eurField = (label, name, value, attrs = '', hint = '') => field(label, inp(name, inEur(value), `${DEC} ${attrs}`), hint);
const dateField = (label, name, value, hint = '') => field(label, `<input type="date" name="${name}" value="${esc(value || '')}">`, hint);
const optList = (l, cur) => l.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(t)}</option>`).join('');
const methodChips = (val) => field(T('Maniobra orbital (tipo de pago)', 'Tipo de pago'), chips('method', METHODS.map((m) => ({ v: m, l: m })), val || ''));
const grpChips = (cur, keys = ['sv', 'art', 'esc', 'deu']) => field('Dónde cuenta', chips('grp', keys.map((k) => ({ v: k, l: esc(GRP()[k][0]) })), cur));
const scopeChips = (cur) => field('¿De quién es?', chips('scope', [{ v: 'personal', l: 'Mío' }, { v: 'casa', l: `De ${esc(T('la Estación', homeName()))}` }], cur || 'personal'), 'Lo de casa se ve en la pestaña ' + esc(T('La Estación', homeName())) + '.');
const catBox = () => '<div class="cat-new"><input data-ce class="emoji-input" maxlength="4" placeholder="🏷️" aria-label="Emoji"><input data-cn maxlength="30" placeholder="Nueva categoría" aria-label="Nombre de la categoría"><button type="button" class="btn soft sm" data-act="cat.quick">Añadir</button></div>';
const catSelect = (name, val, blank = '') => `<select name="${name}">${blank ? `<option value="">${blank}</option>` : ''}${catList().map((c) => `<option value="${c.id}" ${val === c.id ? 'selected' : ''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}</select>`;
const catField = (name, val, blank = '') => field('Categoría', catSelect(name, val, blank) + `<details class="er-newcat"><summary>Crear una categoría</summary>${catBox()}</details>`);
const fromWhen = '<div data-when hidden>' + field('¿Desde cuándo es este importe?', chips('scopeAmt', [{ v: 'from', l: 'Desde ahora' }, { v: 'one', l: 'Solo este mes' }, { v: 'all', l: 'Siempre ha sido así' }], 'from')) + '</div>';
const quit = (label) => `<button type="button" class="btn ghost danger-text" data-act="er.quit">${label}</button>`;
const picked = (form, name) => form.querySelector(`input[name=${name}]:checked`)?.value || '';
const bad = (txt) => { toast(txt); return false; };

// Bloque «¿Con quién lo compartes?»
function shareBlock(cur = {}) {
  const people = uniqNames([...knownPeople(), ...(cur.with || [])]);
  return `<div data-share data-vals="${esc(JSON.stringify(cur.vals || {}))}">
    <div class="field"><label>¿Con quién lo compartes?</label>${people.length ? chips('with', people.map((p) => ({ v: p, l: esc(p) })), cur.with || [], { multi: true }) : ''}
      <input name="otherName" maxlength="30" placeholder="Otro nombre" autocomplete="off"></div>
    <div data-sharebox hidden>${field('¿Cómo se reparte?', chips('split', [{ v: 'half', l: 'A medias' }, { v: 'pct', l: 'Según %' }, { v: 'amt', l: 'Cantidades a mano' }], cur.split || 'half'))}<div data-splitvals class="stack"></div></div></div>`;
}
const pickedPeople = (form) => uniqNames([...[...form.querySelectorAll('input[name="with[]"]:checked')].map((i) => i.value), form.elements.otherName?.value || '']);
function wireShare(form) {
  const root = form.querySelector('[data-share]'); if (!root) return;
  const box = root.querySelector('[data-sharebox]'), area = root.querySelector('[data-splitvals]'), vals = JSON.parse(root.dataset.vals || '{}');
  const draw = () => {
    const people = pickedPeople(form), split = picked(form, 'split') || 'half';
    box.hidden = !people.length;
    area.querySelectorAll('input').forEach((i) => { vals[i.dataset.p] = i.value; });
    area.innerHTML = !people.length || split === 'half' ? '' : [me() || 'Yo', ...people].map((p) => `<label class="row gx-val"><span class="row-main">${esc(p)}</span><input inputmode="decimal" data-p="${esc(p)}" value="${esc(vals[p] ?? '')}" placeholder="${split === 'pct' ? '%' : '€'}"></label>`).join('');
  };
  root.addEventListener('change', (e) => { if (e.target.matches('input[name="with[]"], input[name=split], input[name=otherName]')) draw(); });
  draw();
}
// Lee el bloque; devuelve null si el reparto no cuadra
function readShare(form, total) {
  const people = pickedPeople(form); if (!people.length) return { with: [], split: 'half', vals: {} };
  const split = picked(form, 'split') || 'half', vals = {};
  form.querySelectorAll('[data-splitvals] input').forEach((i) => { vals[i.dataset.p] = euros(i.value); });
  const s = r2(Object.values(vals).reduce((a, b) => a + b, 0));
  if (split === 'pct' && Math.abs(s - 100) > 0.5) { toast(`Los porcentajes suman ${s}: tienen que sumar 100.`); return null; }
  if (split === 'amt' && Math.abs(s - total) > 0.01) { toast(`Las cantidades suman ${money(s)} y el gasto es de ${money(total)}.`); return null; }
  return { with: people, split, vals };
}
// En algo nuevo de casa salen marcadas las personas con las que la compartes
function wireHome(form, name = 'scope') {
  const mark = () => {
    const home = householdPeople().map(nk), on = picked(form, name) === 'casa';
    form.querySelectorAll('input[name="with[]"]').forEach((c) => { c.checked = on && home.includes(nk(c.value)); });
    form.querySelector('input[name=otherName]')?.dispatchEvent(new Event('change', { bubbles: true }));
  };
  form.querySelectorAll(`input[name=${name}]`).forEach((r) => r.addEventListener('change', mark));
  if (picked(form, name) === 'casa') mark();
}

// ---------- Guardar en la planificación ----------
function setAmount(rec, old, a, key, how) {
  if (!old || rec.rep === 'una') { rec.amount = a; if (old) { rec.steps = {}; rec.ov = {}; } return; }
  if (a === r2(baseAmt(old, key))) return;
  if (how === 'one') rec.ov = { ...(old.ov || {}), [key]: a };
  else if (how === 'all') { rec.amount = a; rec.steps = {}; rec.ov = {}; }
  else { rec.steps = { ...Object.fromEntries(Object.entries(old.steps || {}).filter(([k]) => k < key)), [key]: a }; rec.ov = Object.fromEntries(Object.entries(old.ov || {}).filter(([k]) => k < key)); }
}
function setRep(rec, old, v, date, shown) {
  const own = v === 'una' || !!STEP[v], same = !!old && repVal(old) === v && date === shown;
  rec.rep = own ? v : '';
  rec.every = own ? 1 : Number(v) || 1;
  rec.varDate = false;
  if (same) return;
  rec.yr = '';
  rec.day = Number(date.slice(8, 10));
  if (own) { rec.date = date; rec.start = STEP[v] ? date : ''; return; }
  if (!old || old.rep || rec.every > 1 || !old.anchor) rec.anchor = periodOf(date, rec.scope);
  // Si la próxima vez es más adelante, hasta entonces no cuenta
  if (!old || old.rep || periodOf(date, rec.scope) > periodOf(shown || date, rec.scope) || (old.start && date < old.start)) rec.start = date;
}
// Deja al día lo que ya estaba guardado en el mes con el nombre o el importe de antes
function savePlan(rec, old, key = now()) {
  const saved = store.put('plan', rec), keys = [...new Set([now(), key])];
  if (old && old.scope !== rec.scope) keys.forEach((k) => moveScope(rec, old, k));
  if (old && rec.type !== 'variable') for (const k of keys) {
    const c = coll(rec.scope), m = store.get(c, k), hit = (m?.[old.type] || []).filter((x) => samePlan(x, old));
    if (hit.length) store.put(c, { ...m, [old.type]: m[old.type].map((x) => (hit.includes(x) ? { ...x, planId: rec.id, name: rec.name, cat: rec.cat || x.cat || '', ...(x.paid === false ? { amount: amt(saved, k), day: rec.varDate ? null : rec.day } : {}) } : x)) });
  }
  if (rec.type === 'variable') for (const k of [key, addMonths(key, 1)]) {
    const m = store.get(coll(rec.scope), k), v = (m?.variable || []).find((x) => !x.loose && samePlan(x, old || rec)); if (!v) continue;
    store.put(coll(rec.scope), { ...m, variable: m.variable.map((x) => (x === v ? { ...x, planId: rec.id, name: rec.name, cat: rec.cat || '', budget: amt(saved, k), base: undefined } : x)) });
  }
  syncEndTask(saved);
  if (rec.with?.length) { rememberPeople(rec.with); if (!me()) setTimeout(() => askName(() => {}), 200); }
  return saved;
}
// Si algo pasa de mío a de casa (o al revés), lo de este mes se va con ello
function moveScope(rec, old, key) {
  const from = store.get(coll(old.scope), key), hit = (from?.[old.type] || []).filter((x) => !x.loose && samePlan(x, old)); if (!hit.length) return;
  const to = mrec(rec.scope, key);
  putMonth(old.scope, { ...from, [old.type]: from[old.type].filter((x) => !hit.includes(x)) });
  putMonth(rec.scope, { ...to, [old.type]: [...to[old.type].filter((x) => !(old.type === 'variable' && x.planId === rec.id && !x.entries?.length)), ...hit.map((x) => ({ ...x, planId: rec.id, name: rec.name, cat: rec.cat || '' }))] });
}
function dropPlan(p, txt = 'Hecho. Dejará de salir.') {
  store.put('plan', { ...p, state: 'dropped' });
  syncEndTask({ ...p, state: 'dropped' });
  purgeAfter(p.scope, now(), p.id, p.name);
  toast(txt, { emoji: '👌', undo: () => { store.put('plan', p); syncEndTask(p); } });
}
function purgeAfter(sc, key, pid, name) {
  for (const m of store.all(coll(sc), (x) => x.id > key)) {
    const c = { ...m };
    for (const t of ['income', 'fixed', 'variable', 'savings']) c[t] = (m[t] || []).filter((x) => x.entries?.length || x.paid || !(x.planId === pid || (!x.planId && x.name === name)));
    putMonth(sc, c);
  }
}
// Quita un presupuesto del mes: lo ya gastado pasa a «Sin presupuesto» y no se pierde
function detach(m, hit) {
  const out = (m.variable || []).filter((v) => !v.loose && hit(v)); if (!out.length) return m;
  let variable = m.variable.filter((v) => !out.includes(v));
  const entries = out.flatMap((v) => v.entries || []), cover = r2(sum(out, (v) => Number(v.cover) || 0));
  if (entries.length || cover) {
    const l = variable.find((v) => v.loose) || { id: uid(), name: 'Gastos sueltos', loose: true, budget: 0, cat: '', entries: [] };
    const next = { ...l, entries: [...(l.entries || []), ...entries], ...(cover ? { cover: r2((Number(l.cover) || 0) + cover) } : {}) };
    variable = variable.includes(l) ? variable.map((v) => (v === l ? next : v)) : [...variable, next];
  }
  return { ...m, variable };
}
// La X: fuera desde ese mes (lo anterior y lo ya pagado se quedan). Devuelve cómo deshacerlo
function removeBudgeted(sc, key, p, name) {
  const before = p && store.get('plan', p.id), hit = (x) => (p && x.planId === p.id) || (!x.planId && norm(x.name) === norm(name)), snaps = [];
  if (before) {
    const all = before.rep === 'una' || born(before) >= key;
    const rec = all ? { ...before, state: 'dropped' } : { ...before, offFrom: before.offFrom && before.offFrom < key ? before.offFrom : key, closed: true };
    store.put('plan', rec);
    if (all || key <= now()) syncEndTask({ ...rec, state: 'dropped' });
  }
  const months = new Set([key, ...store.all(coll(sc), (m) => m.id > key).map((m) => m.id)]);
  for (const k of months) {
    const m = store.get(coll(sc), k); if (!m) continue;
    const c = detach(m, hit);
    const next = { ...c, fixed: (c.fixed || []).filter((x) => x.paid || !hit(x)) };
    if (k > key) for (const t of ['income', 'savings']) next[t] = (c[t] || []).filter((x) => !hit(x));
    snaps.push([k, store.snapshot(coll(sc), k)]);
    putMonth(sc, next);
  }
  return () => { snaps.forEach(([, snap]) => store.restore(coll(sc), snap)); if (before) { store.put('plan', before); syncEndTask(before); } };
}
function removeCard(b) {
  const undo = removeBudgeted(b.sc, b.key, b.p, b.name);
  toast(b.entries.length ? 'Quitado. Lo gastado queda en «Sin presupuesto».' : 'Quitado.', { emoji: '👌', undo });
}
// «Este mes no» en algo que solo existe en este mes (lo apuntado antes de que fuera un plan)
function skipCard(b) {
  const snap = store.snapshot(coll(b.sc), b.key);
  putMonth(b.sc, detach(mrec(b.sc, b.key), (v) => v.id === b.id));
  toast('Este mes no.', { emoji: '👌', undo: () => store.restore(coll(b.sc), snap) });
}
function skipMonth(p, key) {
  // Se apaga en el plan y se limpia lo que ese mes ya tuviera guardado (antes se quedaba pegado)
  const sc = p.scope, m = store.get(coll(sc), key), snap = m && store.snapshot(coll(sc), key);
  store.put('plan', { ...p, off: { ...(p.off || {}), [key]: true } });
  if (m) {
    const hit = (x) => !x.loose && samePlan(x, p);
    putMonth(sc, { ...m, variable: (m.variable || []).flatMap((v) => (!hit(v) ? [v] : v.entries?.length ? [{ ...v, planId: p.id }] : [])), fixed: (m.fixed || []).filter((x) => x.paid || !hit(x)) });
  }
  toast(was12(p) ? 'Este año no. El que viene vuelve a salir.' : 'Este mes no. El que viene vuelve a salir.', { emoji: '👌', undo: () => { store.put('plan', p); if (m) store.restore(coll(sc), snap); } });
}
const kindBtns = '<button type="button" class="btn ghost" data-act="er.month">Este mes no</button><button type="button" class="btn ghost" data-act="er.kind">Cambiar tipo</button>';
function kindSheet(p) {
  openSheet({ title: `¿Qué es «${p.name}»?`, submit: 'Cambiar', body: field('Tipo', chips('to', [{ v: 'income', l: 'Ingreso' }, { v: 'fixed', l: 'Gasto' }, { v: 'variable', l: 'Presupuesto' }, { v: 'savings', l: 'Ahorro' }], p.type)),
    onSubmit(o) {
      const to = o.to; if (!to || to === p.type) return true;
      for (const m of store.all(coll(p.scope))) {
        const x = (m[p.type] || []).find((y) => y.planId === p.id); if (!x || x.entries?.length) continue;
        const amount = x.amount ?? x.budget;
        const y = to === 'variable' ? { id: x.id, planId: p.id, name: x.name, budget: amount, cat: x.cat || '', entries: [] } : { id: x.id, planId: p.id, name: x.name, amount, date: x.date || '', cat: x.cat || '', ...(to === 'fixed' ? { paid: true } : {}) };
        putMonth(p.scope, { ...m, [p.type]: m[p.type].filter((z) => z.id !== x.id), [to]: [...(m[to] || []), y] });
      }
      store.put('plan', { ...p, type: to, only: '', ...(to === 'variable' ? (was12(p) ? {} : { rep: '', every: 1 }) : { rep: p.rep || (was12(p) ? '' : '1') }), ...(to === 'savings' ? { walletId: '' } : {}) });
      toast('Tipo cambiado.');
      return true;
    } });
}
function saveForm(pre = {}) {
  openSheet({ title: 'Ahorro cada mes', submit: 'Guardar',
    body: `${field('Nombre', inp('name', pre.name, 'required'))}${eurField('Apartar al mes (€)', 'amount', pre.amount, 'required')}${field('¿A qué misión va?', `<select name="walletId">${optList([['', 'Automático: la primera sin completar'], ...wallets().map((w) => [w.id, misName(w.name)])], '')}</select>`)}`,
    onSubmit(o) {
      const a = euros(o.amount); if (!o.name || !(a > 0)) return bad('Falta el nombre o el importe.');
      savePlan({ id: uid(), type: 'savings', state: 'active', scope: 'personal', name: o.name, walletId: o.walletId, day: null, varDate: true, done: {}, ov: {}, every: 1, rep: '1', anchor: now(), with: [], times: 1, amount: a }, null);
      toast('Ahorro planificado.', { emoji: '🚀' });
      return true;
    } });
}
// Fin de un gasto: tarea «Anular» con avisos a 14, 7 y 1 días
function syncEndTask(p) {
  const id = `anular-${p.id}`, t = store.get('tasks', id);
  const wanted = p.state !== 'dropped' && p.end && p.end >= today() && (p.type === 'fixed' || p.type === 'variable');
  if (!wanted) { if (t && t.status === 'todo') store.del('tasks', id); return; }
  const date = addDays(p.end, -1);
  if (t && t.date === date && t.title === `Anular ${p.name}`) return;
  store.put('tasks', { notes: `El pago termina el ${p.end.split('-').reverse().join('/')}.`, time: null, duration: null, important: false, basic: false, steps: [], spent: 0, area: 'general', ...(t || {}), id, title: `Anular ${p.name}`, date, status: 'todo', reminders: [18720, 8640, 0], endPlan: p.id });
}
// La próxima vez que toca (o que quedó pendiente)
function nextItem(p) {
  for (let n = -1; n <= 12; n++) { const i = itemsOf(p.scope, addMonths(now(), n)).find((x) => x.p?.id === p.id && open(x) && (n >= 0 || x.due)); if (i) return i; }
  return null;
}
const itemBar = (i) => (i && open(i) && i.key <= now() ? `<div class="quick-row er-now"><button type="button" class="btn primary sm" data-act="er.did">${i.type === 'income' ? 'Ya ha entrado' : 'Ya está hecho'}</button><button type="button" class="btn soft sm" data-act="er.skip">${isOnce(i) ? 'Pasar al mes que viene' : STEP[i.p?.rep] ? 'Esta vez no' : 'Este mes no'}</button></div>` : '');
const itemAct = (act, i) => {
  if (act === 'er.did') { closeSheet(); payOk(i.id); return true; }
  if (act === 'er.skip') { closeSheet(); if (isOnce(i)) laterItem(i); else skipItem(i); return true; }
  return false;
};

// ---------- Pago o ingreso con su día ----------
const REP_HINT = { una: 'Sale una vez, en su día.', dia: 'Se queda fijo en Avisos y lo marcas cada día.', semana: 'Sale en Avisos cada semana, con su «Hecho».', quincena: 'Cada dos semanas, el mismo día de la semana.', 1: 'Cada mes, el mismo día.', 3: 'Te lo enseño con tiempo para prepararlo.', 6: 'Te lo enseño con tiempo para prepararlo.', 12: 'Te lo enseño con tiempo para prepararlo.' };
function planForm(type, p = null, pre = {}) {
  const inc = type === 'income', i = p ? nextItem(p) : null, key = i?.key || now();
  const v = p || { name: pre.name || '', scope: pre.sc || 'personal', cat: pre.cat || '', rep: pre.rep || 'una', with: [], reminders: store.settings.paymentReminders };
  const shown = p ? i?.due || p.date || (p.day ? dayIn(key, p.day, v.scope) : today()) : pre.date || today();
  openSheet({
    title: p ? (inc ? T('Cambiar Energía solar', 'Cambiar ingreso') : 'Cambiar pago') : inc ? T('Energía solar', 'Ingreso') : 'Pago',
    submit: p ? 'Guardar cambios' : 'Guardar',
    body: `${itemBar(i)}${field('Concepto', inp('name', v.name, `required placeholder="${inc ? 'Ej.: nómina' : 'Ej.: seguro del coche'}" ${p ? '' : 'autofocus'}`))}
      <div class="grid2">${eurField('Importe (€)', 'amount', p ? amt(p, key) : pre.amount, 'required')}${dateField(p ? 'Próxima vez' : inc ? 'Día en que entra' : 'Día del pago', 'date', shown)}</div>${p ? fromWhen : ''}
      ${field('¿Se repite?', chips('rep', REPS.filter(([r]) => !inc || r !== 'dia').map(([r, l]) => ({ v: r, l })), repVal(v)))}<small class="hint" data-rephint></small>
      ${inc ? '' : grpChips(grpOf(v.name, v.cat, 'sv'))}
      ${more(inc ? 'Más detalles' : 'Casa, compartir y más detalles', `${scopeChips(v.scope)}${inc ? '' : shareBlock(v) + catField('cat', v.cat, 'Sin categoría') + methodChips(v.method)}
        ${dateField('Hasta (opcional)', 'end', v.end, inc ? '' : 'Un día antes te lo recuerdo con una tarea «Anular».')}
        ${inc ? '' : `<div data-rems>${reminderEditor(v.reminders || [], { label: 'Notificaciones', hint: 'Desde las 10:00 del día del pago. En Avisos sale siempre.' })}</div>`}`, !p && v.scope === 'casa')}`,
    footer: p ? `${quit(inc ? 'Ya no lo tengo' : 'Quitar')}${inc ? '' : '<button type="button" class="btn ghost" data-act="er.noday">Dejarlo sin día</button>'}${kindBtns}` : '',
    onOpen(form) {
      wireShare(form); if (!p) wireHome(form);
      const when = form.querySelector('[data-when]'), hint = form.querySelector('[data-rephint]'), rems = form.querySelector('[data-rems]');
      if (when) form.elements.amount.addEventListener('input', () => { when.hidden = picked(form, 'rep') === 'una' || euros(form.elements.amount.value) === r2(amt(p, key)); });
      let touched = !!p;
      rems?.addEventListener('click', () => { touched = true; });
      rems?.addEventListener('change', () => { touched = true; });
      const draw = () => {
        const r = picked(form, 'rep') || 'una'; hint.textContent = REP_HINT[r] || ''; if (!rems) return;
        rems.hidden = r === 'dia';
        if (!touched) rems.innerHTML = reminderEditor(STEP[r] ? [0] : store.settings.paymentReminders || [], { label: 'Notificaciones', hint: 'Desde las 10:00 del día del pago. En Avisos sale siempre.' });
      };
      form.querySelectorAll('input[name=rep]').forEach((r) => r.addEventListener('change', draw)); draw();
      if (!inc && !p) wireGrp(form, 'sv');
    },
    onAction(act) {
      if (i && itemAct(act, i)) return true;
      if (act === 'er.quit') { closeSheet(); dropPlan(p, inc ? 'Hecho. Ese ingreso dejará de salir.' : undefined); return true; }
      if (act === 'er.month') { closeSheet(); skipMonth(p, key); return true; }
      if (act === 'er.kind') { closeSheet(); setTimeout(() => kindSheet(p), 60); return true; }
      if (act === 'er.noday') { closeSheet(); setTimeout(() => prevForm({ ...p }, { swap: true }), 60); return true; }
      return false;
    },
    onSubmit(o, form) {
      const a = euros(o.amount); if (!o.name || !(a > 0)) return bad('Falta el concepto o el importe.');
      if (!o.date) return bad('Falta el día.');
      const sh = inc ? { with: [], split: 'half', vals: {} } : readShare(form, a); if (!sh) return false;
      const rep = o.rep || 'una';
      // Un ingreso suelto que ya ha entrado va directo a la Bitácora
      if (inc && !p && rep === 'una' && o.date <= today()) {
        const m = mrec(o.scope || 'personal', periodOf(o.date, o.scope));
        putMonth(o.scope || 'personal', { ...m, income: [...m.income, { id: uid(), name: o.name, amount: a, date: o.date, once: true }] });
        toast(`Ingreso apuntado en ${T('la Bitácora', 'Movimientos')}.`, { emoji: '💰' });
        return true;
      }
      const rec = { ...(p || { id: uid(), type, state: 'active', done: {}, ov: {}, times: 1 }), name: o.name, scope: o.scope || 'personal', cat: o.cat || '', method: o.method || '', with: sh.with, split: sh.split, vals: sh.vals, shareId: sh.with.length ? sidFor(sh.with) : '', end: o.end || '', times: 1 };
      setRep(rec, p, rep, o.date, shown);
      setAmount(rec, p, a, key, o.scopeAmt);
      if (!inc) rec.reminders = rep === 'dia' ? [] : readReminders(o);
      if (!inc) setGrp(o.name, o.grp, rec.cat, 'sv');
      const saved = savePlan(rec, p, key);
      // Si el primer cobro ya ha llegado, queda apuntado
      if (inc && !p && o.date <= today()) { const y = findItem(`p~${saved.id}~${STEP[rep] ? o.date : periodOf(o.date, saved.scope)}`); if (y && open(y)) settle(y); }
      toast(p ? 'Cambios guardados.' : inc ? 'Ingreso guardado.' : rep === 'dia' ? 'Guardado. Lo tienes fijo en Avisos.' : 'Pago guardado. Te lo recuerdo en Avisos.', { emoji: inc ? '💰' : '📅' });
      return true;
    },
  });
}
// Al elegir una categoría se propone dónde cuenta, salvo que ya lo hayas elegido tú
function wireGrp(form, def) {
  let mine = false;
  form.querySelectorAll('input[name=grp]').forEach((r) => r.addEventListener('change', () => { mine = true; }));
  const guess = () => { if (mine) return; const r = form.querySelector(`input[name=grp][value=${grpOf(form.elements.name?.value, form.elements.cat?.value || '', def)}]`); if (r) r.checked = true; };
  form.elements.cat?.addEventListener('change', guess);
  form.elements.name?.addEventListener('change', guess);
}

// ---------- Previsto: algo de este mes sin día exacto ----------
function prevForm(p = null, pre = {}) {
  const i = p && !pre.swap ? nextItem(p) : null, key = i?.key || now();
  const v = p || { name: pre.name || '', scope: pre.sc || 'personal', cat: '', rep: 'una', times: 1, with: [] };
  const rep = STEP[v.rep] ? '1' : repVal(v);
  openSheet({
    title: p ? 'Cambiar previsto' : 'Previsto', submit: p ? 'Guardar cambios' : 'Guardar',
    body: `${itemBar(i)}<p class="small muted">Para lo que sabes que pagarás, pero no qué día. A final de mes te pregunto si lo has hecho.</p>
      ${field('Concepto', inp('name', v.name, `required placeholder="Ej.: peluquería" ${p ? '' : 'autofocus'}`))}
      <div class="grid2">${eurField('Importe cada vez (€)', 'amount', p ? amt(p, key) : pre.amount, 'required')}${field('Veces al mes', `<input type="number" name="times" min="1" max="31" value="${Number(v.times) || 1}">`)}</div>${p ? fromWhen : ''}
      ${field('¿Se repite?', chips('rep', [['una', 'Solo este mes'], ['1', 'Cada mes'], ['3', 'Trimestral'], ['6', 'Semestral'], ['12', 'Anual']].map(([r, l]) => ({ v: r, l })), rep))}
      ${grpChips(grpOf(v.name, v.cat, 'sv'))}
      ${more('Casa, compartir y más detalles', `${scopeChips(v.scope)}${shareBlock(v)}${catField('cat', v.cat, 'Sin categoría')}${methodChips(v.method)}`, !p && v.scope === 'casa')}`,
    footer: p ? `${quit('Quitar')}<button type="button" class="btn ghost" data-act="er.day">Ponerle día</button>` : '',
    onOpen(form) {
      wireShare(form); if (!p) { wireHome(form); wireGrp(form, 'sv'); }
      const when = form.querySelector('[data-when]');
      if (when) form.elements.amount.addEventListener('input', () => { when.hidden = picked(form, 'rep') === 'una' || euros(form.elements.amount.value) === r2(amt(p, key)); });
    },
    onAction(act) {
      if (i && itemAct(act, i)) return true;
      if (act === 'er.quit') { closeSheet(); dropPlan(p); return true; }
      if (act === 'er.day') { closeSheet(); setTimeout(() => planForm('fixed', { ...p, varDate: false, day: p.day || Number(today().slice(8, 10)) }), 60); return true; }
      return false;
    },
    onSubmit(o, form) {
      const a = euros(o.amount); if (!o.name || !(a > 0)) return bad('Falta el concepto o el importe.');
      const sh = readShare(form, a); if (!sh) return false;
      const once = (o.rep || 'una') === 'una', old = p && store.get('plan', p.id);
      const rec = { ...(old || { id: uid(), type: 'fixed', state: 'active', done: {}, ov: {}, start: '' }), name: o.name, scope: o.scope || 'personal', cat: o.cat || '', method: o.method || '', with: sh.with, split: sh.split, vals: sh.vals, shareId: sh.with.length ? sidFor(sh.with) : '',
        rep: once ? 'una' : '', every: once ? 1 : Number(o.rep) || 1, yr: o.rep === '12' ? old?.yr || '' : '', varDate: true, day: null, times: sh.with.length ? 1 : Math.max(1, Math.min(31, Number(o.times) || 1)), reminders: [] };
      if (once) rec.date = lastDay(old?.rep === 'una' && old.date ? periodOf(old.date, rec.scope) : key, rec.scope); else if (!old || old.rep) rec.anchor = key;
      setAmount(rec, old, a, key, o.scopeAmt);
      setGrp(o.name, o.grp, rec.cat, 'sv');
      savePlan(rec, old, key);
      toast(p ? 'Cambios guardados.' : `Guardado en Previstos${once ? ` de ${monthName(key)}` : ''}.`, { emoji: '🗓️' });
      return true;
    },
  });
}

// ---------- Presupuesto variable ----------
function budgetForm(b = null, pre = {}) {
  const p = b?.p || null, key = b?.key || now(), sc = b?.sc || pre.sc || 'personal';
  const list = (b?.entries || []).slice().sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  openSheet({
    title: b ? b.name : 'Presupuesto', submit: b ? 'Guardar cambios' : 'Guardar',
    body: `${b ? '' : '<p class="small muted">Un máximo al mes para algo que varía: comida, ocio… Si es cosa de una vez, marca «No se repite».</p>'}
      ${field('Nombre', inp('name', b?.name || pre.name, `required placeholder="Ej.: supermercado" ${b ? '' : 'autofocus'}`))}
      ${eurField('Máximo al mes (€)', 'amount', b ? b.budget : pre.amount, 'required')}
      ${b && p ? fromWhen : ''}${!b || p ? field('¿Se repite?', chips('brep', [{ v: 'mes', l: 'Todos los meses' }, { v: 'anual', l: 'Anualmente, en este mismo mes' }, { v: 'una', l: 'No se repite' }], p ? repKind(p) : 'mes')) : ''}${grpChips(b ? b.g : 'art', ['sv', 'art', 'esc'])}
      ${list.length ? `<div class="field"><label>Gastos de ${monthName(key)}</label><div class="list">${list.map((e) => `<div class="row mini"><button type="button" class="row-main" data-act="mv.edit" data-id="${moveId([sc, key, 'entry', e.id])}"><span class="row-title">${esc(e.note || b.name)}</span><span class="row-meta">${e.date ? fmtShort(e.date) : ''}</span></button><span class="amount">${money(e.amount)}</span></div>`).join('')}</div></div>` : ''}
      ${more('Categoría y más detalles', `${b ? '' : scopeChips(sc)}${catField('cat', b?.cat || '', 'Sin categoría')}`, !b && sc === 'casa')}`,
    footer: b ? `${quit('Quitar')}${p ? kindBtns : '<button type="button" class="btn ghost" data-act="er.month">Este mes no</button>'}` : '',
    onOpen(form) {
      if (!b) wireGrp(form, 'art');
      const when = form.querySelector('[data-when]');
      if (when) form.elements.amount.addEventListener('input', () => { when.hidden = euros(form.elements.amount.value) === b.budget; });
    },
    onAction(act, el) {
      if (act === 'mv.edit') { closeSheet(); setTimeout(() => moveForm(el.dataset.id), 60); return true; }
      if (act === 'er.month') { closeSheet(); if (p) skipMonth(p, key); else skipCard(b); return true; }
      if (act === 'er.kind') { closeSheet(); setTimeout(() => kindSheet(p), 60); return true; }
      if (act !== 'er.quit') return false;
      closeSheet();
      if (b) { removeCard(b); return true; }
      return true;
    },
    onSubmit(o) {
      const a = euros(o.amount); if (!o.name || !(a > 0)) return bad('Falta el nombre o el máximo.');
      setGrp(o.name, o.grp, o.cat || '', 'art');
      const was = p ? repKind(p) : 'mes', brep = o.brep || was;
      if (b && (!p || (brep === was && (o.scopeAmt === 'one' || key < now())))) {
        const m = mrec(sc, key);
        putMonth(sc, { ...m, variable: m.variable.map((v) => (v.id === b.id ? { ...v, name: o.name, cat: o.cat || '', ...(a !== b.budget ? { base: v.base ?? v.budget, budget: a } : {}) } : v)) });
        if (p && (p.name !== o.name || (p.cat || '') !== (o.cat || ''))) store.put('plan', { ...p, name: o.name, cat: o.cat || '' });
        toast('Cambios guardados.');
        return true;
      }
      const rec = { ...(p || { id: uid(), type: 'variable', state: 'active', scope: o.scope || sc, done: {}, ov: {}, every: 1, rep: '', anchor: now(), with: [] }), name: o.name, cat: o.cat || '' };
      if (brep === 'una') {
        if (!p) Object.assign(rec, { rep: 'una', date: lastDay(periodOf(today(), rec.scope), rec.scope), anchor: now() });
        else if (p.rep !== 'una') Object.assign(rec, { only: key, offFrom: addMonths(key, 1) });
      } else if (brep === 'anual') { if (!p || was !== 'anual') Object.assign(rec, yearly(p, p ? key : periodOf(today(), rec.scope)), p && rec.prov ? { prov: { m: { [key]: true } } } : {}); }
      else if (p && was === 'anual') Object.assign(rec, monthly(p, key), rec.prov ? { prov: { from: key } } : {});
      else if (p && was === 'una') Object.assign(rec, { yr: '', rep: '', every: 1, anchor: key, start: '', date: '', only: '', offFrom: '', prov: rec.prov ? { from: key } : undefined });
      // Si este mes estaba ajustado, el importe nuevo manda desde ahora
      if (p && a === b.budget) savePlan({ ...rec, ov: { ...(rec.ov || {}), [key]: a } }, p, key);
      else { setAmount(rec, p, a, key, o.scopeAmt); savePlan(rec, p, key); }
      toast(p ? 'Cambios guardados.' : brep === 'una' ? 'Presupuesto guardado solo para este mes.' : brep === 'anual' ? 'Presupuesto guardado. Volverá cada año, en este mismo mes.' : 'Presupuesto guardado. Estará todos los meses.', { emoji: '👛' });
      return true;
    },
  });
}

// ---------- Deuda: «Financiando cohetes ajenos» ----------
function debtForm(p = null, pre = {}) {
  const d = p?.debt || {}, i = p ? nextItem(p) : null;
  openSheet({
    title: p ? 'Cambiar deuda' : T('Financiando cohetes ajenos', 'Deuda'), submit: p ? 'Guardar cambios' : 'Guardar deuda',
    body: `${itemBar(i)}${p ? '' : '<p class="small muted">Préstamos, financiaciones, tarjetas… Cada cuota que marques como hecha baja lo que queda.</p>'}
      ${field('Nombre', inp('name', p?.name || pre.name, `required placeholder="Ej.: préstamo del coche" ${p ? '' : 'autofocus'}`))}
      <div class="grid2">${eurField('Pendiente (€)', 'capital', p ? d.capital : pre.amount, 'required')}${eurField('Cuota al mes (€)', 'cuota', p ? baseAmt(p, now()) : '', 'required')}</div>
      <div class="grid2">${field('Día del mes', `<input type="number" name="day" min="1" max="31" value="${esc(p?.day || '')}" placeholder="Opcional">`)}${field('Interés anual %', inp('interest', d.interest ? inEur(d.interest) : '', `${DEC} placeholder="Opcional"`))}</div>
      <small class="hint">Si pones interés, descuento de cada cuota la parte que se lleva antes de bajar lo pendiente.</small>
      ${more('Más detalles', methodChips(p?.method || 'Domiciliado') + reminderEditor(p ? p.reminders || [] : store.settings.paymentReminders || [], { label: 'Notificaciones' }))}`,
    footer: p ? quit('Quitar') : '',
    onAction(act) {
      if (i && itemAct(act, i)) return true;
      if (act === 'er.quit') { closeSheet(); dropPlan(p, 'Deuda quitada. Lo pagado sigue en su sitio.'); return true; }
      return false;
    },
    onSubmit(o) {
      const capital = euros(o.capital), cuota = euros(o.cuota); if (!o.name || !(p ? capital >= 0 : capital > 0) || !(cuota > 0)) return bad('Falta el nombre, lo pendiente o la cuota.');
      const day = Math.min(31, Number(o.day) || 0) || null;
      const rec = { ...(p || { id: uid(), type: 'fixed', scope: 'personal', state: 'active', every: 1, rep: '', times: 1, done: {}, ov: {}, with: [], cat: '', anchor: now(), start: '' }), name: o.name, day, varDate: !day, method: o.method || '', reminders: day ? readReminders(o) : [], debt: { start: Math.max(Number(d.start) || 0, capital), capital, interest: euros(o.interest) } };
      setAmount(rec, p, cuota, now(), 'from');
      savePlan(rec, p);
      toast(p ? 'Cambios guardados.' : `Guardada en ${T('Gravedad', 'Va y vuelve')}.`, { emoji: T('🚀', '🧾') });
      return true;
    },
  });
}

// ---------- Me deben / le debo ----------
function oweForm(pre = {}) {
  askName(() => {
    const people = knownPeople();
    openSheet({
      title: pre.dir === 'me' ? 'Le debo a alguien' : T('En órbita: me deben', 'Me deben'),
      body: `${field('¿Quién?', (people.length ? chips('who', people.map((p) => ({ v: p, l: esc(p) })), '') : '') + '<input name="otherName" maxlength="30" placeholder="Otro nombre" autocomplete="off">')}
        ${field('¿Quién debe?', chips('dir', [{ v: 'them', l: 'Me debe' }, { v: 'me', l: 'Le debo' }], pre.dir || 'them'))}
        <div class="grid2">${eurField('Importe (€)', 'amount', pre.amount, 'required')}${field('Concepto', inp('note', pre.name, 'maxlength="60" placeholder="Ej.: entradas"'))}</div>`,
      onSubmit(o) {
        const who = cleanName(o.otherName || o.who), a = euros(o.amount);
        if (!who || !(a > 0) || !o.dir) return bad('Falta la persona, quién debe o el importe.');
        rememberPeople([who]);
        putPay({ kind: 'pay', hand: true, name: o.note || 'Deuda', amount: a, date: today(), payer: o.dir === 'them' ? me() : who, method: '', shares: { [o.dir === 'them' ? who : me()]: a } }, sidFor([who]));
        toast(`Apuntado en ${T('Gravedad', 'Va y vuelve')}.`, { emoji: '🤝' });
        store.emit({ ui: true });
        return true;
      },
    });
    if (pre.kinds) kindBar('medeben');
  });
}

// ---------- Gasto ----------
function addEntry(sc, key, bid, e) {
  const m = mrec(sc, key);
  let v = (bid && m.variable.find((x) => x.id === bid)) || (!bid && m.variable.find((x) => x.loose)), list = m.variable;
  if (!v) { v = { id: uid(), name: 'Gastos sueltos', loose: true, budget: 0, cat: '', entries: [] }; list = [...list, v]; }
  putMonth(sc, { ...m, variable: list.map((x) => (x.id === v.id ? { ...x, entries: [...(x.entries || []), e] } : x)) });
}
const budgetOpts = (sc, key, cur) => `<option value="">Sin presupuesto</option>${budgetsOf(sc, key).filter((b) => !b.gone).map((b) => `<option value="${b.id}" ${b.id === cur ? 'selected' : ''}>${esc(b.name)} · ${b.left >= 0 ? `quedan ${money(b.left)}` : `pasado ${money(-b.left)}`}</option>`).join('')}`;
function spendForm(pre = {}) {
  const ws = wallets(), src = [...new Set([0, -1, -2].flatMap((n) => ['personal', 'casa'].flatMap((sc) => (store.get(coll(sc), addMonths(now(), n))?.variable || []).flatMap((v) => (v.entries || []).map((e) => e.from)))).filter(Boolean))].slice(0, 6);
  openSheet({
    title: 'Gasto',
    body: `<div class="grid2">${eurField('Importe (€)', 'amount', pre.amount, 'required autofocus')}${field('Día', `<input type="date" name="date" value="${today()}" max="${today()}">`)}</div>
      ${field('¿En qué?', inp('note', pre.name, 'placeholder="Ej.: café, pan (opcional)"'))}
      <div data-part>${field('Presupuesto', '<select name="part"></select>')}</div>
      <div data-cat>${catField('cat', pre.cat || 'otros')}${field('Cuenta en', `<select name="grp">${optList(Object.entries(GRP()).map(([k, g]) => [k, g[0]]), catGrp(pre.cat || 'otros'))}</select>`)}</div>
      ${methodChips(get('payMethod', 'Tarjeta'))}
      ${more('Casa, compartir o pagar con ahorro', `${field('¿De quién es?', chips('sc', [{ v: 'personal', l: 'Mío' }, { v: 'casa', l: `De ${esc(T('la Estación', homeName()))}` }], pre.sc || 'personal'))}
        ${field('Sale de', chips('origin', [{ v: 'cuenta', l: 'Mi cuenta' }, ...src.map((s) => ({ v: `de ${s}`, l: esc(s) })), ...(ws.length ? [{ v: 'ahorro', l: T('Una misión', 'Mi ahorro') }] : [])], 'cuenta') + '<input name="fromOther" maxlength="30" placeholder="Otra cuenta o tarjeta" autocomplete="off">')}
        <div data-wallet hidden>${field(T('¿Qué misión?', '¿Qué ahorro?'), `<select name="wid">${ws.map((w) => `<option value="${w.id}">${esc(w.name)} · ${money(w.saved, w.cur)}</option>`).join('')}</select>`)}<div data-cur hidden>${field('Cuánto sale, en su divisa', inp('wamt', '', `${DEC} placeholder="Vacío = mismo importe"`))}</div></div>
        ${shareBlock({ with: [] })}
        <div data-payer hidden><div class="field"><label>¿Quién ha pagado?</label><div class="chips" data-payerchips></div></div></div>`, pre.sc === 'casa')}`,
    onOpen(form) {
      const el = form.elements, q = (s) => form.querySelector(s);
      let own = false;
      const drawCat = () => { q('[data-cat]').hidden = !!el.part.value; };
      const drawParts = () => {
        const sc = picked(form, 'sc') || 'personal', key = periodOf(el.date.value || today(), sc), cur = el.part.value || pre.part || '';
        el.part.innerHTML = budgetOpts(sc, key, cur);
        q('[data-part]').hidden = el.part.options.length < 2;
        drawCat();
      };
      form.querySelectorAll('input[name=sc]').forEach((r) => r.addEventListener('change', drawParts));
      el.date.addEventListener('change', drawParts); el.part.addEventListener('change', drawCat); drawParts();
      el.grp.addEventListener('change', () => { own = true; });
      el.cat.addEventListener('change', () => { if (!own) el.grp.value = catGrp(el.cat.value); });
      const drawWallet = () => { q('[data-wallet]').hidden = picked(form, 'origin') !== 'ahorro'; q('[data-cur]').hidden = (store.get('wallets', el.wid?.value)?.cur || 'EUR') === 'EUR'; };
      form.querySelectorAll('input[name=origin]').forEach((r) => r.addEventListener('change', drawWallet)); el.wid?.addEventListener('change', drawWallet); drawWallet();
      const drawPayer = () => {
        const people = pickedPeople(form), cur = picked(form, 'payer');
        q('[data-payer]').hidden = !people.length;
        q('[data-payerchips]').innerHTML = [me() || 'Yo', ...people, JOINT].map((n) => `<label class="chip"><input type="radio" name="payer" value="${esc(n)}" ${cur === n ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('');
      };
      wireShare(form); q('[data-share]').addEventListener('change', drawPayer); drawPayer(); wireHome(form, 'sc');
    },
    onSubmit(o, form) {
      const a = euros(o.amount); if (!(a > 0)) return bad('Falta el importe.');
      if (!o.date || o.date > today()) return bad('Para un gasto que aún no ha llegado, usa «Pago o fijo».');
      const sh = readShare(form, a); if (!sh) return false;
      const shared = sh.with.length > 0;
      if (shared && !me()) return bad('Primero pon tu nombre en los Ajustes, para que las cuentas salgan bien.');
      if (shared && !o.payer) {
        askPayer([me(), ...sh.with, JOINT], (who) => { const r = [...form.querySelectorAll('input[name=payer]')].find((x) => x.value === who); if (r) r.checked = true; form.requestSubmit(); });
        return false;
      }
      const sc = o.sc === 'casa' ? 'casa' : 'personal', key = periodOf(o.date, sc), b = budgetsOf(sc, key).find((x) => x.id === o.part), iPaid = !shared || o.payer === me();
      const shares = shared ? computeShares(a, [me(), ...sh.with], sh.split, sh.vals) : null, w = o.origin === 'ahorro' && iPaid ? store.get('wallets', o.wid) : null;
      const cat = b ? b.cat || '' : o.cat || 'otros', label = o.note || b?.name || catName(cat) || 'Gasto', from = String(o.fromOther || '').replace(/[<>"`]/g, '').trim() || (String(o.origin || '').startsWith('de ') ? o.origin.slice(3) : '');
      // En lo mío cuenta solo mi parte; en lo de casa, el gasto entero
      const e = { id: uid(), amount: shared && sc === 'personal' ? shares[me()] : a, note: o.note || '', date: o.date, src: w ? w.id : 'cuenta', cat, method: o.method || '' };
      if (from && !w) e.from = from;
      if (!b && o.grp && o.grp !== catGrp(cat)) e.grp = o.grp;
      if (shared) { rememberPeople(sh.with); e.total = a; e.gp = putPay({ kind: 'pay', name: label, amount: a, date: o.date, payer: o.payer, method: o.method || '', shares }, sidFor(sh.with)); if (o.payer === JOINT) e.joint = true; }
      if (w) { e.wamt = euros(o.wamt) || e.amount; walletMove(w.id, -e.wamt, `Gasto: ${label}`, o.date, e.id); }
      addEntry(sc, key, b?.id || '', e);
      put('payMethod', o.method || '', { silent: true });
      if (!w && b && b.budget > 0 && r2(b.spent + e.amount) > b.budget && key === now()) setTimeout(() => overSheet(sc, key, b.id), 300);
      else toast(w ? `Apuntado y restado de ${misName(w.name)}.` : `Apuntado en ${T('la Bitácora', 'Movimientos')}.`, { emoji: '🧾' });
      return true;
    },
  });
}
function overSheet(sc, key, id) {
  const b = budgetsOf(sc, key).find((x) => x.id === id); if (!b || b.left >= 0) return;
  const ws = wallets().filter((w) => (w.cur || 'EUR') === 'EUR' && w.saved > 0);
  openSheet({
    title: `Te has pasado en ${b.name}`, submit: 'Aplicar',
    body: `<p class="lead">Queda apuntado. Son ${money(-b.left)} más de lo previsto: pasa, no pasa nada. ¿Qué prefieres?</p>
      ${chips('how', [{ v: 'keep', l: 'Dejarlo así' }, { v: 'recalc', l: 'Recalcular el resto' }, ...(ws.length ? [{ v: 'wallet', l: T('Cubrirlo con una misión', 'Cubrirlo con mi ahorro') }] : [])], 'keep')}
      ${ws.length ? `<div data-w hidden>${field(T('¿Qué misión?', '¿Qué ahorro?'), `<select name="wid">${ws.map((w) => `<option value="${w.id}">${esc(w.name)} · ${money(w.saved)}</option>`).join('')}</select>`)}</div>` : ''}`,
    onOpen(form) { const box = form.querySelector('[data-w]'); if (box) form.addEventListener('change', () => { box.hidden = picked(form, 'how') !== 'wallet'; }); },
    onSubmit(o) {
      if (o.how === 'recalc' && !recalc(sc, key, id)) toast('No queda margen en los otros presupuestos.');
      else if (o.how === 'recalc') toast('Presupuestos reajustados para este mes.', { emoji: '⚖️' });
      if (o.how === 'wallet') {
        const w = store.get('wallets', o.wid); if (!w) return false;
        walletMove(w.id, b.left, `Extra en ${b.name}`, today(), `extra-${uid()}`);
        const m = mrec(sc, key);
        putMonth(sc, { ...m, variable: m.variable.map((v) => (v.id === id ? { ...v, cover: r2((Number(v.cover) || 0) - b.left) } : v)) });
        toast(`Cubierto con ${misName(w.name)}.`, { emoji: '🌙' });
      }
      return true;
    },
  });
}

// ---------- Misión ----------
const TERM = { corta: ['🌙', 'Corto plazo'], anual: ['☀️', 'Este año'], larga: ['⭐', 'Largo plazo'] };
const monthsTo = (d) => monthNum(d.slice(0, 7)) - monthNum(now());
const termOf = (w) => (TERM[w.term] ? w.term : w.deadline ? (monthsTo(w.deadline) <= 3 ? 'corta' : monthsTo(w.deadline) <= 12 ? 'anual' : 'larga') : 'larga');
const deadDay = (w) => (!w.deadline ? '' : w.deadline.length === 7 ? lastDay(w.deadline) : w.deadline);
const linkOf = (l) => (!l ? null : l[0] === 'p' ? store.get('projects', l.slice(2)) : store.get('goals', l.slice(2)));
const linkOpts = (cur) => [['', 'Con nada'], ...store.all('projects', (p) => p.status !== 'hecho' || `p:${p.id}` === cur).map((p) => [`p:${p.id}`, `Proyecto: ${p.name}`]), ...store.all('goals', (g) => Number(g.year) >= Number(today().slice(0, 4)) || `g:${g.id}` === cur).map((g) => [`g:${g.id}`, `Objetivo: ${g.title}`])];
const CUR = { EUR: '€', GBP: '£', USD: '$' };
const quotaPlan = (w) => allPlans().find((p) => p.type === 'savings' && p.rep !== 'una' && p.walletId === w.id) || null;
// Crea, cambia o quita la cuota mensual de una misión
function setQuota(walletId, name, cuota, day, from = null) {
  const p = from || allPlans().find((x) => x.type === 'savings' && x.rep !== 'una' && x.walletId === walletId);
  if (!cuota) { if (p) store.put('plan', { ...p, state: 'dropped' }); return; }
  const rec = { ...(p || { id: uid(), type: 'savings', scope: 'personal', state: 'active', every: 1, rep: '', times: 1, done: {}, ov: {}, with: [], cat: '', method: '', anchor: now(), start: '' }), name: p?.name || name, walletId, day, varDate: !day };
  setAmount(rec, p, cuota, now(), 'from');
  store.put('plan', rec);
}
function missionForm(w = null, pre = {}) {
  const q = w ? quotaPlan(w) : pre.plan || null, auto = w && !q ? contrib(w) : 0, dl = w?.deadline || '', mode = !dl ? 'none' : w.review ? 'review' : 'date', own = writable();
  openSheet({
    title: w ? misName(w.name) : T('Nueva misión', 'Nueva meta de ahorro'), submit: w ? 'Guardar cambios' : T('Crear misión', 'Crear meta'),
    body: `${field('Nombre', inp('name', w?.name || pre.name, `required placeholder="${T('Misión …', 'Ej.: portátil nuevo')}" ${w ? '' : 'autofocus'}`))}
      <div class="grid2">${eurField('Objetivo', 'target', w ? w.target || '' : pre.amount, 'placeholder="Opcional"')}${eurField('Ya tienes', 'saved', w ? w.saved : pre.saved, 'placeholder="0"')}</div>
      <div class="grid2">${eurField('Apartar al mes', 'cuota', q ? baseAmt(q, now()) : '', 'placeholder="Opcional"')}${field('Día del mes', `<input type="number" name="day" min="1" max="31" value="${esc(q?.day || '')}" placeholder="Sin día">`)}</div>${auto ? `<p class="small muted">Ya recibe ${money(auto)} al mes en automático.</p>` : ''}
      ${field('Plazo', chips('term', Object.entries(TERM).map(([k, [e, l]]) => ({ v: k, l: `${e} ${l}` })), w ? termOf(w) : 'corta'))}
      ${field('¿Cuándo?', `<select name="when">${optList([['none', 'Sin fecha'], ['date', 'Fecha objetivo'], ['review', 'Revisar el…']], mode)}</select>`)}
      <div data-dl ${mode === 'none' ? 'hidden' : ''}>${dateField('Fecha', 'date', w ? deadDay(w) : '')}</div>
      ${!w && own.length ? `<label class="check-line"><input type="checkbox" name="shared" value="1"> <span>Compartida: va al ahorro en común de ${T('la Estación', esc(homeName()))}</span></label>${own.length > 1 ? `<div data-sid hidden>${field('¿Con quién?', `<select name="sid">${own.map((s) => `<option value="${s.sid}" ${s.sid === homeShare().sid ? 'selected' : ''}>${esc(gx().nameOf(s))}</option>`).join('')}</select>`)}</div>` : ''}` : ''}
      ${more('Unir a un objetivo o proyecto, divisa', `${field('Es para', `<select name="link">${optList(linkOpts(w?.link || pre.link || ''), w?.link || pre.link || '')}</select>`)}
        ${field('Divisa', chips('cur', [{ v: 'EUR', l: '€ Euro' }, { v: 'GBP', l: '£ Libra' }, { v: 'USD', l: '$ Dólar' }], w?.cur || 'EUR'))}`, !!pre.link)}`,
    footer: w ? quit('Borrar') : '',
    onOpen(form) {
      form.elements.when.addEventListener('change', () => { form.querySelector('[data-dl]').hidden = form.elements.when.value === 'none'; });
      const box = form.querySelector('[data-sid]'); if (box) form.elements.shared.addEventListener('change', () => { box.hidden = !form.elements.shared.checked; });
    },
    onAction(act) {
      if (act !== 'er.quit') return false;
      closeSheet();
      confirmSheet(`Se borra ${misName(w.name)} con su historial. Lo que ya apartaste sigue en ${T('la Bitácora', 'Movimientos')}.`, { ok: 'Borrar', danger: true, title: T('¿Borrar la misión?', '¿Borrar la meta?') }).then((ok) => { if (ok) { if (q) store.put('plan', { ...q, state: 'dropped' }); store.del('wallets', w.id); } });
      return true;
    },
    onSubmit(o) {
      if (!o.name) return bad('Falta el nombre.');
      if (o.when !== 'none' && !o.date) return bad('Elige la fecha o deja «Sin fecha».');
      const name = o.name.replace(/^misi[oó]n\s+/i, (m) => (eris() ? '' : m)) || o.name, target = euros(o.target), saved = euros(o.saved), cuota = euros(o.cuota), day = Math.min(31, Number(o.day) || 0) || null, deadline = o.when === 'none' ? '' : o.date;
      if (o.shared) {
        if (!(target > 0)) return bad('Una misión compartida necesita un objetivo.');
        const sid = o.sid || own.find((s) => s.sid === homeShare().sid)?.sid || own[0].sid, id = gx().listOf(sid, 'goal').some((g) => g.id === 'goal') ? uid() : 'goal';
        setTimeout(() => askName(() => {
          gx().putMoney(sid, 'goal', id, { name, amount: target, term: o.term || '', deadline, review: o.when === 'review' });
          if (saved > 0) putSaving(sid, uid(), { who: me(), amount: saved, date: '', g: id }); // sin día: no es dinero de este mes
          setQuota(`sh~${sid}~${id}`, name, cuota, day);
          toast(T('Misión compartida creada.', 'Meta compartida creada.'), { emoji: '🤝' });
        }), 60);
        return true;
      }
      const rec = store.put('wallets', { ...(w || { id: uid(), order: store.all('wallets').length, log: [] }), name, cur: o.cur || 'EUR', target, saved, term: o.term || 'larga', deadline: w && deadline && deadline === deadDay(w) ? w.deadline : deadline, review: o.when === 'review', link: o.link || '' });
      setQuota(rec.id, name, cuota, day, q);
      toast(w ? 'Cambios guardados.' : T('Misión creada. ¡A por ella!', 'Meta creada. ¡A por ella!'), { emoji: '🚀' });
      return true;
    },
  });
}
// Aportar a mano: sale de la cuenta y cuenta en el mes
function giveSheet(w) {
  const c = w.cur || 'EUR', other = c !== 'EUR';
  openSheet({
    title: `Aportar a ${misName(w.name)}`, size: 'compact', submit: 'Aportar',
    body: `${field(`Aportación (${CUR[c]})`, inp('a', '', `${DEC} required autofocus`))}${other ? field('Cuánto sale de tu cuenta (€)', inp('e', '', `${DEC} placeholder="Opcional"`)) : ''}
      <label class="check-line"><input type="checkbox" name="out" value="1" ${other ? '' : 'checked'}> <span>Restarlo de mi ${fuelName()} de este mes</span></label>`,
    onSubmit(o) {
      const a = euros(o.a), e = other ? euros(o.e) : a; if (!(a > 0)) return bad('Falta el importe.');
      const id = uid(), key = now();
      walletMove(w.id, a, 'Aportación', today(), id);
      if (o.out && e > 0) { const m = mrec('personal', key); putMonth('personal', { ...m, savings: [...m.savings, { id, name: w.name, amount: e, date: today(), wid: w.id, wamt: a, extra: true }] }); }
      toast('Aportado.', { emoji: '🌙' });
      return true;
    },
  });
}

// ---------- Movimientos ya apuntados: cambiar o borrar ----------
// Corrige el importe de un apunte de una misión
function walletFix(id, ref, diff, note, date) {
  const w = store.get('wallets', id); if (!w) return;
  if (!(w.log || []).some((l) => l.ref === ref)) { walletMove(id, diff, note, date, ref); return; }
  store.put('wallets', { ...w, saved: r2((Number(w.saved) || 0) + diff), log: w.log.map((l) => (l.ref === ref ? { ...l, amount: r2(l.amount + diff), date } : l)) });
}
const moveId = (a) => a.map(encodeURIComponent).join('~');
function findMove(id) {
  const [sc, key, sec, xid] = String(id || '').split('~').map(decodeURIComponent);
  if (sc === 'w') { const w = store.get('wallets', sec), l = (w?.log || [])[Number(xid)]; return l ? { sc, key, sec: 'give', w, l, name: `Aportación a ${misName(w.name)}`, amount: l.amount, date: l.date } : null; }
  const m = mrec(sc, key);
  if (sec !== 'entry') { const x = m[sec]?.find((y) => y.id === xid); return x ? { sc, key, sec, x, p: planOf(x, sc, sec), name: x.name, amount: x.amount, date: x.date || (x.day ? dayIn(key, Number(x.day), sc) : '') } : null; }
  for (const v of m.variable) { const e = (v.entries || []).find((y) => y.id === xid); if (e) return { sc, key, sec, x: e, v, name: e.note || catName(e.cat) || (v.loose ? 'Gasto' : v.name), amount: e.amount, date: e.date || '' }; }
  return null;
}
// Borra un movimiento y deja como estaba lo que tocó: planificación, deuda, misión y cuentas con otras personas
function delMove(id) {
  const f = findMove(id); if (!f) return;
  const refs = [[coll(f.sc), f.key]], pay = f.sec === 'entry' ? payFor(f.x) : f.p && isShared(f.p) ? payOf(f.p.id, f.x.k || f.key) : null;
  if (f.p) refs.push(['plan', f.p.id]);
  store.all('wallets').forEach((w) => refs.push(['wallets', w.id]));
  const snaps = refs.filter(([c]) => c !== 'w').map(([c, i]) => [c, store.snapshot(c, i)]), payCopy = pay && { ...pay };
  if (f.sec === 'give') walletUndo(f.w.id, (l) => l === f.l || (l.date === f.l.date && l.amount === f.l.amount && l.note === f.l.note && !l.ref), f.l.amount);
  else if (f.sec === 'entry') {
    const m = mrec(f.sc, f.key), e = f.x;
    putMonth(f.sc, { ...m, variable: m.variable.map((v) => (v.id === f.v.id ? { ...v, entries: v.entries.filter((y) => y.id !== e.id) } : v)) });
    if (e.src && e.src !== 'cuenta') walletUndo(e.src, (l) => l.ref === e.id || (!l.ref && l.date === e.date && l.amount < 0 && /^Gasto:/.test(l.note || '')), -(e.wamt ?? e.amount));
    if (pay) delPay(pay.id, pay.sid);
  } else if (f.x.pull) {
    const m = mrec(f.sc, f.key);
    putMonth(f.sc, { ...m, income: m.income.filter((y) => y.id !== f.x.id) });
    if (f.x.pull === '@bote') fundDrop(f.x.id); else walletUndo(f.x.pull, (l) => l.ref === f.x.id, -f.x.amount); // vuelve a su misión
  } else if (f.x.extra) {
    const m = mrec(f.sc, f.key);
    putMonth(f.sc, { ...m, savings: m.savings.filter((y) => y.id !== f.x.id) });
    if (f.x.wid) walletUndo(f.x.wid, (l) => l.ref === f.x.id, f.x.wamt ?? f.x.amount);
  } else unsettle(f.sc, f.key, f.sec, f.x);
  store.emit({ ui: true });
  toast('Borrado.', { emoji: '🗑️', undo: () => { snaps.forEach(([c, s]) => { if (s && JSON.stringify(store.data[c][s.id]) !== JSON.stringify(s)) store.restore(c, s); }); if (payCopy) putPay(payCopy, payCopy.sid); store.emit({ ui: true }); } });
}
// Cambia el total de un gasto compartido manteniendo la proporción de cada persona
function rescale(pay, total) {
  const names = Object.keys(pay.shares), was = sum(names, (n) => pay.shares[n]), k = pay.amount ? total / pay.amount : 0, out = Object.fromEntries(names.map((n) => [n, r2(pay.shares[n] * k)]));
  if (names.length) out[names[0]] = r2(out[names[0]] + r2(was * k) - sum(names, (n) => out[n]));
  return out;
}
function moveForm(id) {
  const f = findMove(id); if (!f) return;
  const entry = f.sec === 'entry', inc = f.sec === 'income', free = entry || inc || !f.p, pay = entry ? payFor(f.x) : f.p && isShared(f.p) ? payOf(f.p.id, f.x.k || f.key) : null;
  // «whole»: el apunte guarda el gasto entero (lo de casa); si no, solo mi parte
  const whole = !pay || f.sc === 'casa' || r2(f.amount) === r2(pay.amount), locked = !!pay?.sid && !writable().some((s) => s.sid === pay.sid);
  if (f.sec === 'give') { openSheet({ title: f.name, body: `<p class="lead">${money(f.amount, f.w.cur)} · ${fmtShort(f.date)}</p>`, footer: quit('Borrar'), onAction(act) { if (act !== 'er.quit') return false; closeSheet(); delMove(id); return true; } }); return; }
  openSheet({
    title: inc ? 'Ingreso' : f.sec === 'savings' ? 'Apartado' : entry ? 'Gasto' : 'Pago hecho', submit: 'Guardar cambios',
    body: `${free ? field(entry ? '¿En qué?' : 'Concepto', inp('name', entry ? f.x.note : f.x.name, entry ? 'placeholder="Opcional"' : 'required')) : `<p class="lead">${esc(f.name)}</p>`}
      <div class="grid2">${locked ? field('Importe', `<p>${money(pay.amount)}</p>`) : eurField(pay ? 'Importe total (€)' : 'Importe (€)', 'amount', pay ? pay.amount : f.amount, 'required')}${dateField('Día', 'date', f.date)}</div>
      ${pay ? `<p class="small muted">Lo ha pagado ${esc(pay.payer)}. Tu parte: ${money(shareOf(pay))}.${locked ? '' : ' Si cambias el importe, el reparto se ajusta solo.'}</p>` : ''}
      ${entry ? `${field('Presupuesto', `<select name="part">${budgetOpts(f.sc, f.key, f.v.id)}</select>`)}<div data-cat>${catField('cat', f.x.cat || 'otros')}${field('Cuenta en', `<select name="grp">${optList(Object.entries(GRP()).map(([k, g]) => [k, g[0]]), f.x.grp || catGrp(f.x.cat || 'otros'))}</select>`)}</div>` : ''}
      ${inc ? '' : methodChips(f.x.method)}
      ${f.p && !entry && f.p.state !== 'dropped' && !(f.p.rep === 'una') ? `<button type="button" class="btn soft sm" data-act="er.plan">Cambiar lo que se repite (${esc(repName(f.p).toLowerCase())})</button>` : ''}`,
    footer: quit(f.p && !entry ? 'No estaba hecho' : 'Borrar'),
    onOpen(form) {
      const el = form.elements; if (!entry) return;
      const draw = () => { form.querySelector('[data-cat]').hidden = !!el.part.value; }; el.part.addEventListener('change', draw); draw();
      el.cat.addEventListener('change', () => { el.grp.value = catGrp(el.cat.value); });
    },
    onAction(act) {
      if (act === 'er.plan') { closeSheet(); setTimeout(() => editPlan(f.p), 60); return true; }
      if (act !== 'er.quit') return false;
      closeSheet(); delMove(id); return true;
    },
    onSubmit(o) {
      const total = o.amount == null ? r2(pay ? pay.amount : f.amount) : euros(o.amount); if (!(total > 0)) return bad('Falta el importe.');
      if (!o.date && f.date) return bad('Falta el día.'); // los antiguos que nunca tuvieron día pueden seguir sin él
      const shares = pay && rescale(pay, total), a = whole ? total : r2(sum(Object.keys(shares).filter(isMe), (n) => shares[n])), m = mrec(f.sc, f.key), diff = r2(a - f.amount), ofPay = pay ? { total: whole && f.x.total == null ? undefined : total } : diff ? { total: undefined } : {};
      if (pay && !locked) putPay({ ...pay, amount: total, shares, date: o.date, method: o.method || pay.method || '', name: (entry && o.name) || pay.name }, pay.sid);
      if (entry) {
        const { grp, ...old } = f.x, b = budgetsOf(f.sc, f.key).find((y) => y.id === o.part), cat = b ? b.cat || '' : o.cat || 'otros';
        const e = { ...old, amount: a, note: o.name || '', date: o.date, cat, method: o.method || '', ...(!b && o.grp !== catGrp(cat) ? { grp: o.grp } : {}), ...ofPay, ...(pay ? { gp: pay.id } : {}) };
        if (e.src && e.src !== 'cuenta' && diff) { e.wamt = r2((old.wamt ?? f.amount) * (a / (f.amount || 1))); walletFix(e.src, e.id, -r2(e.wamt - (old.wamt ?? f.amount)), `Gasto: ${e.note || 'cambio de importe'}`, o.date); }
        putMonth(f.sc, { ...m, variable: m.variable.map((v) => (v.id === f.v.id ? { ...v, entries: v.entries.filter((y) => y.id !== e.id) } : v)) });
        // Si cambias el día a otro mes, se va con su presupuesto a ese mes
        const key = o.date ? periodOf(o.date, f.sc) : f.key, to = key === f.key ? b : b && budgetsOf(f.sc, key).find((y) => norm(y.name) === norm(b.name));
        addEntry(f.sc, key, to?.id || '', e);
      } else {
        const x = { ...f.x, name: o.name || f.x.name, amount: a, date: o.date, method: o.method || f.x.method || '', ...ofPay };
        if (f.x.pull === '@bote' && diff) { if (diff > fundSaved()) return bad('En el bote no queda tanto.'); fundDrop(x.id); fundTake(a, x.id); } else if (f.x.pull && diff) {
          if (diff > (store.get('wallets', f.x.pull)?.saved || 0)) return bad('En esa misión no queda tanto.');
          walletFix(f.x.pull, x.id, -diff, `Para ${monthName(f.key)}`, o.date);
        }
        if (f.p?.debt && diff) {
          // De una cuota nunca se descuenta más de lo que se debía
          const owed = r2(f.p.debt.capital + (f.x.cap ?? f.amount));
          x.cap = Math.min(owed, r2(a - Math.min(f.x.int || 0, a)));
          store.put('plan', { ...f.p, debt: { ...f.p.debt, capital: r2(owed - x.cap) } });
        }
        if (f.sec === 'savings' && diff && f.x.wid) { if (f.x.wamt != null) x.wamt = r2(f.x.wamt + diff); walletFix(f.x.wid, x.id, diff, x.name, o.date); }
        else if (f.sec === 'savings' && diff && !f.x.sv) {
          // Los de antes no guardaban de qué misión eran: se reconocen por día, nombre e importe
          const same = (l) => !l.ref && l.date === f.x.date && r2(l.amount) === r2(f.amount) && l.note === f.x.name, w = store.all('wallets').find((y) => (y.log || []).some(same));
          if (w) { const n = w.log.findLastIndex(same); store.put('wallets', { ...w, saved: r2(w.saved + diff), log: w.log.map((l, k) => (k === n ? { ...l, amount: a, date: o.date, note: x.name } : l)) }); }
        }
        if (f.sec === 'savings' && diff && f.x.sv) putSaving(f.x.sv.split('~')[0], f.x.sv.split('~')[1], { who: me(), amount: a, date: o.date, g: sharedGoal(f.p)?.id || '' });
        putMonth(f.sc, { ...m, [f.sec]: m[f.sec].map((y) => (y.id === x.id ? x : y)) });
      }
      toast('Cambios guardados.');
      return true;
    },
  });
}
// Un pago apuntado solo en ese mes (sin planificación detrás)
function loneForm(i) {
  const x = i.open || i.paid[0];
  openSheet({
    title: 'Cambiar pago', submit: 'Guardar cambios',
    body: `${itemBar(i)}${field('Concepto', inp('name', x.name, 'required'))}<div class="grid2">${eurField('Importe (€)', 'amount', x.amount, 'required')}${field('Día del mes', `<input type="number" name="day" min="1" max="31" value="${esc(x.day || '')}">`)}</div>
      ${grpChips(grpItem(i))}<label class="check-line"><input type="checkbox" name="rep" value="1"> <span>Se repite cada mes</span></label>`,
    footer: quit('Quitar'),
    onAction(act) {
      if (itemAct(act, i)) return true;
      if (act !== 'er.quit') return false;
      closeSheet();
      const snap = store.snapshot(coll(i.sc), i.key), m = mrec(i.sc, i.key);
      putMonth(i.sc, { ...m, fixed: m.fixed.filter((y) => y.id !== x.id) });
      toast('Quitado.', { emoji: '👌', undo: () => store.restore(coll(i.sc), snap) });
      return true;
    },
    onSubmit(o) {
      const a = euros(o.amount), day = Math.min(31, Number(o.day) || 0) || null; if (!o.name || !(a > 0)) return bad('Falta el concepto o el importe.');
      const m = mrec(i.sc, i.key), pid = o.rep ? uid() : '';
      setGrp(o.name, o.grp, x.cat, 'sv');
      if (pid) store.put('plan', { id: pid, name: o.name, scope: i.sc, type: 'fixed', amount: a, day, varDate: !day, every: 1, rep: '', times: 1, state: 'active', cat: x.cat || '', method: x.method || '', with: [], split: 'half', vals: {}, ov: {}, done: x.paid ? { [i.key]: x.date || today() } : {}, anchor: i.key, reminders: day ? store.settings.paymentReminders : [] });
      putMonth(i.sc, { ...m, fixed: m.fixed.map((y) => (y.id === x.id ? { ...y, name: o.name, amount: a, day, ...(pid ? { planId: pid } : { once: true }) } : y)) });
      toast('Cambios guardados.');
      return true;
    },
  });
}
// Abre el editor que toca según lo que sea
function editPlan(p) {
  if (p.debt) debtForm(p);
  else if (p.type === 'income') planForm('income', p);
  else if (p.type === 'savings') { const w = walletTarget(p); if (w && p.walletId && p.rep !== 'una') missionForm(w); else quotaForm(p); }
  else if (p.type === 'variable') { let b; for (let n = 0; n <= 12 && !b; n++) b = budgetsOf(p.scope, addMonths(now(), n)).find((x) => x.p?.id === p.id); if (b) budgetForm(b); else toast('Ese presupuesto ya no está en ningún mes próximo.'); }
  else if (p.varDate || (!p.day && !p.rep)) prevForm(p);
  else planForm('fixed', p);
}
function editItem(id) {
  const i = findItem(id); if (!i) return;
  if (i.p?.remote) { openSheet({ title: i.name, body: `${itemBar(i)}<p>${money(i.unit)}${i.due ? ` · ${fmtShort(i.due)}` : ''}</p><p class="small muted">Lo ha creado ${esc((i.p.by || 'otra persona'))}. Solo puede cambiarlo quien lo creó.</p>`, onAction: (act) => itemAct(act, i) }); return; }
  if (i.done && i.paid.length) { moveForm(moveId([i.sc, i.key, i.type, i.paid.at(-1).id])); return; }
  if (i.p) editPlan(i.p); else loneForm(i);
}
// Ahorro mensual que todavía no va a ninguna misión
function quotaForm(p) {
  const i = nextItem(p);
  openSheet({
    title: p.name, submit: 'Guardar cambios',
    body: `${itemBar(i)}${field('Nombre', inp('name', p.name, 'required'))}<div class="grid2">${eurField(p.rep === 'una' ? 'Apartar (€)' : 'Apartar al mes (€)', 'amount', baseAmt(p, now()), 'required')}${p.rep === 'una' ? '' : field('Día del mes', `<input type="number" name="day" min="1" max="31" value="${esc(p.day || '')}" placeholder="Sin día">`)}</div>
      ${sharedGoal(p) ? `<p class="small muted">Va al ahorro en común de ${T('la Estación', esc(homeName()))}.</p>` : `${field(T('¿A qué misión va?', '¿Para qué meta es?'), `<select name="walletId">${optList([['none', 'A ninguna'], ['', 'Automático: la primera sin completar'], ...wallets().map((w) => [w.id, misName(w.name)])], p.walletId)}</select>`)}
      <button type="button" class="btn soft sm" data-act="er.tomis">${T('Crear su misión', 'Crear su meta')}</button>`}`,
    footer: quit('Quitar'),
    onAction(act) {
      if (i && itemAct(act, i)) return true;
      if (act === 'er.quit') { closeSheet(); dropPlan(p); return true; }
      if (act === 'er.tomis') { closeSheet(); setTimeout(() => missionForm(null, { name: p.name, plan: p }), 60); return true; }
      return false;
    },
    onSubmit(o) {
      const a = euros(o.amount), day = Math.min(31, Number(o.day) || 0) || null; if (!o.name || !(a > 0)) return bad('Falta el nombre o el importe.');
      const rec = { ...p, name: o.name, day, varDate: !day, walletId: o.walletId ?? p.walletId };
      setAmount(rec, p, a, now(), 'from');
      savePlan(rec, p);
      return true;
    },
  });
}

// ---------- Un solo punto de entrada: el botón + ----------
const KINDS = () => [['gasto', 'Gasto'], ['ingreso', T('Energía solar', 'Ingreso')], ['pago', 'Pago o fijo'], ['previsto', 'Previsto'], ['presu', 'Presupuesto'], ['mision', T('Misión', 'Meta')], ['ahorro', 'Ahorro mensual'], ['deuda', 'Deuda'], ['medeben', 'Me deben']];
const FORMS = { gasto: spendForm, ingreso: (pre) => planForm('income', null, pre), pago: (pre) => planForm('fixed', null, pre), previsto: (pre) => prevForm(null, pre), presu: (pre) => budgetForm(null, pre), mision: (pre) => missionForm(null, pre), ahorro: saveForm, deuda: (pre) => debtForm(null, pre), medeben: (pre) => oweForm({ ...pre, kinds: true }) };
// Arriba del formulario puedes cambiar de tipo sin perder el nombre ni el importe
function kindBar(kind) {
  const head = document.querySelector('#sheet-root .sheet .sheet-head'); if (!head || document.querySelector('#sheet-root .er-kinds')) return;
  const d = document.createElement('div');
  d.className = 'chips pl-kinds er-kinds'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Qué quieres añadir');
  d.innerHTML = KINDS().map(([k, l]) => `<button type="button" class="chip-btn ${k === kind ? 'on' : ''}" aria-pressed="${k === kind}" data-k="${k}">${l}</button>`).join('');
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]'); if (!b || b.dataset.k === kind) return;
    const f = d.closest('form').elements, pre = { name: (f.note || f.name)?.value || '', amount: euros((f.amount || f.capital || f.target)?.value) || '' };
    closeSheet(); setTimeout(() => add(b.dataset.k, pre), 60);
  });
  head.insertAdjacentElement('afterend', d);
}
function add(kind = 'gasto', pre = {}) { (FORMS[kind] || spendForm)(pre); if (kind !== 'medeben') kindBar(kind); }

// =====================================================================
// PANTALLAS
// =====================================================================
const openD = {}; // desplegables abiertos: se mantienen al repintar
document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches?.('details[data-er]')) openD[d.dataset.er] = d.open; }, true);
const fold = (id, title, html, on = false) => `<details class="card er-fold" data-er="${id}" ${(openD[id] ?? on) ? 'open' : ''}><summary>${title}</summary><div class="er-fold-in">${html}</div></details>`;
const row = (title, meta, amount = '', { act = '', right = '', cls = '' } = {}) => `<div class="row er-row ${cls}"><${act ? `button type="button" ${act}` : 'span'} class="row-main"><span class="row-title">${title}</span>${meta ? `<span class="row-meta">${meta}</span>` : ''}</${act ? 'button' : 'span'}>${amount === '' ? '' : `<span class="amount">${amount}</span>`}${right}</div>`;
const meter = (pct, g, label) => `<div class="er-bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.max(0, Math.min(100, pct)))}"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:var(--${g === 'bad' ? 'red' : `er-${g}`})"></i></div>`;
const btn = (act, data, label, cls = 'soft') => `<button type="button" class="btn ${cls} sm" data-act="${act}" ${data}>${label}</button>`;
const goBtn = (tab, label, cls = 'soft') => btn('er.go', `data-h="#/gastos/${tab}"`, label, cls);
const head = (title, sub = '', total = '') => `<div class="er-head"><h2>${title}</h2>${total === '' ? '' : `<b>${total}</b>`}</div>${sub ? `<p class="small muted er-sub">${sub}</p>` : ''}`;
const doneBtn = (i, cls = 'primary') => btn('pay.ok', `data-id="${esc(i.id)}" aria-label="${esc(`Hecho: ${i.name}`)}"`, 'Hecho', cls);
const okMark = (i) => `<button type="button" class="er-done" data-act="pay.undo" data-id="${esc(i.id)}" aria-label="${esc(i.name)}: hecho. Toca para desmarcarlo">✓ Hecho</button>`;
const TABS = () => [['control', T('🚀 Control', '📊 Resumen')], ['bitacora', T('📓 Bitácora', '🧾 Movimientos')], ...(radarOn() ? [['radar', T('📡 En ruta', '📅 Próximos')]] : []), ['misiones', T('🌙 Misiones', '🐷 Ahorro')], ['estacion', T('🧑‍🚀 La Estación', `🏠 ${esc(homeName())}`)], ['gravedad', T('🪐 Gravedad', '🤝 Va y vuelve')]];
const monthNav = (tab, key) => `<div class="week-nav"><button type="button" class="icon-btn" data-act="er.go" data-h="#/gastos/${tab}/${addMonths(key, -1)}" aria-label="Mes anterior">${svg('left')}</button><strong>${fmtMonth(key)}</strong><button type="button" class="icon-btn" data-act="er.go" data-h="#/gastos/${tab}/${addMonths(key, 1)}" aria-label="Mes siguiente" ${key >= lastKey() ? 'disabled' : ''}>${svg('right')}</button></div>${key === now() ? '' : `<p class="center">${btn('er.go', `data-h="#/gastos/${tab}"`, `Volver a ${monthName(now())}`, 'ghost')}</p>`}`;

// Una cuota de ahorro se llama como su misión
const nameOf = (i) => { const w = i.type === 'savings' ? walletTarget(i.p || i.from) : null; return w ? misName(w.name) : i.type === 'savings' && (sharedGoal(i.p) || i.extra) ? misName(i.name) : i.name; };
// ---------- Una línea por pago (si toca varias veces al mes, van juntas) ----------
function payLine(list) {
  const next = list.find(open), i = next || list.at(-1), p = i.p, meta = [], full = sum(list, (x) => x.amount), mine = sum(list, (x) => x.mine);
  const title = nameOf(i);
  if (p && STEP[p.rep]) {
    meta.push(repName(p));
    if (p.rep === 'dia') meta.push(`${money(i.unit)} al día`);
    else { if (next) meta.push(`próximo: ${fmtShort(next.due)}`); meta.push(`${list.filter((x) => x.done).length} de ${list.length}`); }
  } else if (i.due) meta.push(isRadar(i) ? fmtShort(i.due) : `Día ${Number(i.due.slice(8, 10))}`);
  else if (!i.done) meta.push(i.key < now() ? 'Sin fecha' : 'Sin fecha, se pregunta a final de mes');
  if (i.times > 1) meta.push(`${i.n} de ${i.times}`);
  if (Math.abs(full - mine) > 0.005) meta.push(`tu parte de ${money(full)}`);
  const right = next ? (!next.due || near(next.due) ? doneBtn(next) : '') : i.skip ? `<button type="button" class="er-done muted" data-act="pay.unskip" data-id="${esc(i.id)}" aria-label="Este mes no cuenta. Toca para que vuelva a contar">Este mes no</button>` : okMark(i);
  return row(esc(title), meta.map(esc).join(' · '), money(mine), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right });
}
const payLines = (items) => { const map = new Map(); for (const i of items) { const k = i.p ? i.p.id : i.from ? i.from.id : i.id; (map.get(k) || map.set(k, []).get(k)).push(i); } return [...map.values()].map(payLine).join(''); };
const xBtn = (b, id) => (b.sc === 'personal' || b.sc === 'casa' ? `<button type="button" class="er-x" data-act="bd.gone" data-id="${id}" aria-label="Quitar ${esc(b.name)}">✕</button>` : '');
function budgetCard(b) {
  if (b.gone && b.key >= now()) return `<div class="er-budget"><div class="er-rowhead"><button type="button" class="er-budget-top" data-act="bd.edit" data-id="${esc([b.sc, b.key, b.id].map(encodeURIComponent).join('~'))}"><strong>${esc(b.name)}</strong><span>${money(b.spent)}</span></button>${xBtn(b, esc([b.sc, b.key, b.id].map(encodeURIComponent).join('~')))}</div><p class="small muted">Ya gastado. Este mes no tiene presupuesto.</p></div>`;
  const id = esc([b.sc, b.key, b.id].map(encodeURIComponent).join('~')), over = b.left < 0, was = b.v.base != null && r2(b.v.base) !== b.budget;
  return `<div class="er-budget"><div class="er-rowhead"><button type="button" class="er-budget-top" data-act="bd.edit" data-id="${id}"><strong>${esc(b.name)}</strong><span>${money(b.spent)} de ${money(b.budget)}</span></button>${xBtn(b, id)}</div>
    ${meter(b.budget ? (b.spent / b.budget) * 100 : b.spent ? 100 : 0, over ? 'bad' : b.g, `${b.name}: gastado ${money(b.spent)} de ${money(b.budget)}`)}
    <p class="small muted">${over ? `Te has pasado ${money(-b.left)}. Pasa, no pasa nada.` : `Quedan ${money(b.left)}`}${was ? ` · ajustado este mes (antes ${money(b.v.base)})` : ''}${b.v.cover ? ` · ${money(b.v.cover)} cubiertos con ahorro` : ''}</p>
    ${over && b.key === now() ? `<div class="quick-row">${btn('bd.fuel', `data-id="${id}"`, `Cubrirlo con ${fuelName()}`, 'primary')}${btn('bd.recalc', `data-id="${id}"`, 'Recalcular el resto')}${wallets().some((w) => (w.cur || 'EUR') === 'EUR' && w.saved > 0) ? btn('bd.over', `data-id="${id}"`, T('Cubrirlo con una misión', 'Cubrirlo con mi ahorro'), 'ghost') : ''}</div>` : ''}</div>`;
}

// ---------- Preguntas: repaso del mes y pagos sin día ----------
function questionCards(left = null) { // null: todas · true: solo la del sobrante · false: las demás
  return questions().filter((q) => left === null || !!q.left === left).map((q) => (q.left ? leftCard(q) : q.bote ? `<section class="card er-ask"><h3>${fundText(q)}</h3><p class="small muted">Para tus pagos de una vez al año.</p><div class="quick-row">${fundBtns()}</div></section>` : q.review
    ? `<section class="card er-ask"><h3>¿Confirmamos el presupuesto de ${monthName(q.key)}?</h3><p class="small muted">Libre con lo previsto: <b>${money(status(q.key).fuel)}</b>. Modifica lo que haga falta y confírmalo.</p><div class="quick-row">${btn('er.reviewed', '', 'Confirmar presupuesto', 'primary')}${btn('sim.open', `data-k="${q.key}"`, 'Modificar')}</div></section>`
    : `<section class="card er-ask"><h3>¿Has hecho este pago?</h3><p>${esc(nameOf(q.i))}, ${money(q.i.unit)}${q.key < now() ? ` <span class="muted">(${monthName(q.key)})</span>` : ''}</p><div class="quick-row">${askBtns(q.i)}</div></section>`)).join('');
}
const fundText = (q) => `¿Has apartado los ${money(q.v)} de ${monthName(q.key)}?`;
const fundBtns = () => `${btn('fd.ok', '', 'Apartado', 'primary')}${btn('fd.skip', '', 'Este mes no')}`;
const askBtns = (i) => `${btn('pay.ok', `data-id="${esc(i.id)}"`, 'Sí', 'primary')}${isOnce(i) ? btn('pay.later', `data-id="${esc(i.id)}"`, 'Pasar al mes que viene') : btn('pay.skip', `data-id="${esc(i.id)}"`, 'No, este mes no')}`;

// ---------- Control ----------
const fuelText = (s) => {
  if (!s.inc) return Object.values(s.tot).some(Boolean) ? 'Aún no hay ingresos este mes. Añádelos con el botón +.' : 'Empieza por tu ingreso y tus gastos fijos, con el botón +.';
  if (s.fuel < 0) return T('Combustible en negativo. Toca reajustar la trayectoria.', 'Disponible en negativo. Toca reajustar un poco.');
  if (s.fuel < s.inc * 0.1) return T('Combustible bajo. Limitar Programa Artemisa.', 'Queda poco disponible. Cuidado con el ocio.');
  return T('Todos los sistemas funcionan correctamente.', 'Todo va bien este mes.');
};
const LIGHT = ['🟢', '🟡', '🔴'], LEVEL = ['Impacto bajo', 'Impacto medio', 'Impacto alto'];
// El siguiente pago, sea del tipo que sea
function nextPay() {
  const i = [...toConfirm(), ...[now(), addMonths(now(), 1)].flatMap(allItems)].filter((x) => open(x) && x.due && x.type === 'fixed' && x.p?.rep !== 'dia').sort((a, b) => a.due.localeCompare(b.due))[0]; if (!i) return null;
  const x = impacts().find((y) => y.i.id === i.id);
  return { i, lvl: x ? x.lvl : status(now()).fuel < 0 ? 1 : 0 };
}
// ---------- Control con el tema Misión ERIS ----------
const erSign = (inner, cls = '', label = '') => `<svg class="${cls}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'} ${inner}</svg>`;
function erisRing(seg, base) {
  const R = 86, C = 2 * Math.PI * R, parts = seg.filter((x) => x[1] > 0), total = Math.max(base, sum(parts, (x) => x[1])), gap = parts.length > 1 ? 6 : 0;
  let at = 0;
  const arcs = parts.map((x) => { const len = (x[1] / total) * C, out = `<circle r="${R}" cx="100" cy="100" fill="none" stroke="var(--er-${x[2]})" stroke-width="13" stroke-dasharray="${Math.max(2, len - gap).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at).toFixed(1)}" transform="rotate(-90 100 100)"/>`; at += len; return out; }).join('');
  return erSign(`viewBox="0 0 200 200"><circle r="${R}" cx="100" cy="100" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="13"/><g class="er-gl">${arcs}</g>${arcs}${Array.from({ length: 60 }, (_, i) => `<line class="er-tick" x1="100" x2="100" y1="1" y2="${i % 5 ? -1 : -4}" stroke-opacity="${i % 5 ? .28 : .6}" stroke-width=".7" transform="rotate(${i * 6} 100 100)"/>`).join('')}`, 'er-ring', seg.map((x) => `${x[0]}: ${money(x[1])}`).join(', '));
}
const ERIS_SHORT = { sv: 'Soporte vital', art: 'Artemisa', esc: 'Escudo', deu: 'Cohetes ajenos', mis: 'Misiones', fuel: 'Libre' };
function erisControl(key, p) {
  const { s, G, cur, base, seg, nx, auto, about, prev, group } = p;
  const state = key < now() ? '' : !s.inc ? '' : s.fuel < 0 ? 'toca reajustar la trayectoria' : s.fuel < s.inc * 0.1 ? 'combustible bajo' : 'todos los sistemas bien ✨';
  const month = fmtMonth(key).replace(/ de /i, ' ').replace(new RegExp(` ${now().slice(0, 4)}$`), '');
  const arrow = (d, label, ico) => `<button type="button" class="er-mbtn" data-act="er.go" data-h="#/gastos/control/${addMonths(key, d)}" aria-label="${label}" ${d > 0 && key >= lastKey() ? 'disabled' : ''}>${svg(ico)}</button>`;
  const budgets = Object.keys(G).flatMap((k) => s.g[k].budgets);
  let next = '';
  if (nx) {
    const i = nx.i, when = i.due < today() ? `desde el ${fmtShort(i.due)}` : i.due === today() ? 'hoy' : `día ${Number(i.due.slice(8, 10))}${i.due.slice(0, 7) === now() ? '' : ` de ${monthName(i.due.slice(0, 7))}`}`;
    next = row(`<span data-noemo>${LIGHT[nx.lvl]}</span> ${esc(i.name)}`, `Próximo impacto · ${when} · ${money(i.unit)}`, '', { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: near(i.due) ? doneBtn(i) : goBtn('radar', 'Ver'), cls: 'er-next' });
  }
  const short = shortCard(key), msg = !short && (!s.inc || s.fuel < s.inc * 0.1) ? `<section class="card er-msg">${esc(fuelText(s))}</section>` : '';
  const detail = `${s.income.length ? `<section class="block">${head('Energía solar', '', money(s.inc))}<div class="list">${incomeLines(s.income)}</div></section>` : ''}
    ${Object.keys(G).filter((k) => k !== 'mis').map((k) => group(k, false)).join('')}`;
  return `<header class="er-top"><a class="er-back" href="#/inicio" aria-label="Volver a Mi espacio">${svg('left')}</a><div class="er-title"><h1>Centro de Control</h1>
      <div class="er-month">${arrow(-1, 'Mes anterior', 'left')}<span><b>${esc(month)}</b>${state ? ` · ${state}` : ''}</span>${arrow(1, 'Mes siguiente', 'right')}</div></div><button type="button" class="er-hbtn" data-act="er.hangar">Hangar</button></header><p class="er-motto"><b>Misión ERIS</b> · Exploración Responsable hacia la Independencia y la Sostenibilidad</p>
    ${short}${cur ? questionCards(true) : ''}
    <section class="er-hero"><div class="er-dial">${erisRing(seg, base)}${m_espacio.nave({ fuel: s.inc ? Math.max(0, s.fuel) / s.inc * 2.2 : .3 })}</div>
      <div class="er-big ${s.fuel < 0 ? 'neg' : ''}">${money(s.fuel)}</div>
      <p class="er-about">${s.fuel < 0 || key < now() ? about : `combustible libre de ${money(s.inc)}${s.got < s.inc ? ` · ${money(s.inc - s.got)} por entrar` : ''}`}</p>
      <div class="er-legend">${seg.map((x) => `<span><i style="background:var(--er-${x[2]})"></i>${ERIS_SHORT[x[2]]}</span>`).join('')}</div></section>
    ${msg}
    ${cur ? questionCards(false) : ''}
    ${auto}
    ${cur ? redCards() : ''}
    ${next}
    ${budgets.map(budgetCard).join('')}
    ${missionBlock(key)}
${annualBlock()}
${provBlock(key)}<div class="quick-row er-play">${btn('sim.open', '', 'Preparar próximos meses', 'primary')}</div>
    ${fold('detail', 'Detalle del mes', detail)}
    ${prev}
    ${plansFor(key).length ? fold('all', `Todo lo que se repite o está previsto (${plansFor(key).length})`, planList(key)) : ''}`;
}
function controlView(key) {
  const s = status(key), G = GRP(), cur = key === now(), base = Math.max(s.inc, s.inc - s.fuel, 1);
  const seg = [...Object.keys(G).map((k) => [G[k][0], s.tot[k], k]), [fuelName(), Math.max(0, s.fuel), 'fuel']];
  const nx = cur && radarOn() ? nextPay() : null, auto = cur && !store.settings.erisAutoOk ? allPlans().filter((p) => p.auto) : [];
  const prev = cur || key > now() ? itemsOf('personal', key).filter((i) => isPrev(i) && !i.done) : [];
  const about = s.fuel < 0 ? `${key < now() ? 'Lo que faltó' : 'Es lo que falta'} para cubrir todo, con ${money(s.inc)} de ingresos` : key < now() ? `Lo que quedó de ${money(s.inc)} de ingresos` : `Libre para tu día a día, de ${money(s.inc)} de ingresos${s.wait ? ` (${money(s.wait)} aún por entrar)` : ''}`;
  const group = (k, withBudgets = true) => {
    const g = s.g[k], [name, desc] = G[k], house = g.house, rest = g.also.filter((x) => r2(x.amount));
    const body = [
      g.lines.length ? payLines(g.lines) : '', withBudgets ? g.budgets.map(budgetCard).join('') : '',
      house.length ? row(T('La Estación, tu parte', `${esc(homeName())}, tu parte`), house.slice(0, 4).map((x) => `${esc(x.name)} ${money(x.mine)}${x.done ? '' : ' (previsto)'}`).join(' · ') + (house.length > 4 ? ` · y ${house.length - 4} más` : ''), money(sum(house, (x) => x.mine)), { act: 'data-act="er.go" data-h="#/gastos/estacion"' }) : '',
    ].join('');
    return `<section class="block er-g" style="--g:var(--er-${k})">${head(esc(name), desc, money(s.tot[k]))}
      ${body ? `<div class="list">${body}</div>` : ''}${rest.length ? `<p class="small muted">${body ? 'Además: ' : ''}${rest.map((x) => `${esc(x.name)} ${money(x.amount)}${x.tag ? ` (${esc(x.tag)})` : ''}`).join(' · ')}</p>` : ''}${body || rest.length ? '' : '<p class="small muted">Nada por aquí este mes.</p>'}</section>`;
  };
  const autoCard = auto.length ? `<section class="card er-ask"><h3>He dejado fijo lo que ya tenías</h3><p class="small">${esc(auto.slice(0, 6).map((p) => p.name).join(', '))}${auto.length > 6 ? ` y ${auto.length - 6} más` : ''}. Así ya no desaparece al cambiar de mes. Si algo era solo de este mes, quítalo.</p><div class="quick-row">${btn('er.autook', '', 'Está bien', 'primary')}${btn('er.auto', '', 'Revisar')}</div></section>` : '';
  const prevBlock = prev.length ? `<section class="block">${head('Previstos', 'Este mes, sin día exacto')}<div class="list">${payLines(prev.filter((i) => !isOnce(i)))}</div>${cur && radarOn() ? impacts().filter((x) => !x.i.due && x.i.key === key).map(radarCard).join('') : `<div class="list">${payLines(prev.filter(isOnce))}</div>`}</section>` : '';
  if (eris()) return erisControl(key, { s, G, cur, base, seg, nx, auto: autoCard, about, prev: prevBlock, group });
  return `${monthNav('control', key)}
    ${head(T('Centro de Control', 'Resumen del mes'))}
    ${cur ? questionCards() : ''}
    ${autoCard}
    ${shortCard(key)}
    <section class="card er-fuel"><div class="er-fuel-t">${fuelName()}</div><div class="big-money ${s.fuel < 0 ? 'gx-neg' : ''}">${money(s.fuel)}</div><p class="small muted">${about}</p>
      <div class="er-tank" role="img" aria-label="${esc(seg.map((x) => `${x[0]}: ${money(x[1])}`).join(', '))}">${seg.map((x) => (x[1] > 0 ? `<i style="width:${(x[1] / base) * 100}%;background:var(--er-${x[2]})"></i>` : '')).join('')}</div>
      <div class="er-key">${seg.map((x) => `<span><i style="background:var(--er-${x[2]})"></i>${esc(x[0])} <b>${money(x[1])}</b></span>`).join('')}</div></section>
    ${key < now() || shortCard(key) ? '' : `<section class="card er-msg">${esc(fuelText(s))}</section>`}
    ${cur ? redCards() : ''}
    ${nx ? row(`<span data-noemo>${LIGHT[nx.lvl]}</span> Próximo pago: ${esc(nx.i.name)}`, `${money(nx.i.unit)} · ${nx.i.due < today() ? `desde el ${fmtShort(nx.i.due)}` : nx.i.due === today() ? 'hoy' : `el ${fmtShort(nx.i.due)}`}`, '', { right: goBtn('radar', 'Ver'), cls: 'er-next' }) : ''}
    ${s.income.length ? fold('inc', `${T('Energía solar', 'Ingresos')} · ${money(s.inc)}`, `<div class="list">${incomeLines(s.income)}</div>`) : ''}
    ${Object.keys(G).map((k) => (k === 'mis' ? missionBlock(key) : group(k))).join('')}
${annualBlock()}
${provBlock(key)}<div class="quick-row er-play">${btn('sim.open', '', 'Preparar próximos meses', 'primary')}</div>
    ${prevBlock}
    ${plansFor(key).length ? fold('all', `Todo lo que se repite o está previsto (${plansFor(key).length})`, planList(key)) : ''}`;
}
const incomeLines = (items) => items.map((i) => row(esc(i.name), [i.date ? fmtShort(i.date) : i.due ? `Día ${Number(i.due.slice(8, 10))}` : 'Sin día', i.done ? '' : 'por entrar'].filter(Boolean).join(' · '), money(i.done ? i.spent : i.amount), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: open(i) ? (!i.due || near(i.due) ? doneBtn(i, 'soft') : '') : i.p ? okMark(i) : '' })).join('');
// Solo lo que sigue vigente en el mes que se mira o más adelante dentro del mismo año, y lo que no tiene fecha
function plansFor(key) {
  const year = key.slice(0, 4);
  return allPlans().filter((p) => {
    if (p.rep === 'una') { if (!p.date) return true; const k = periodOf(p.date, p.scope); return k >= key && k.slice(0, 4) === year && !isOff(p, k); }
    if (p.offFrom && p.offFrom <= key) return false;
    if (p.end && periodOf(p.end, p.scope) < key) return false;
    if (p.debt && !(p.debt.capital > 0)) return false;
    return born(p).slice(0, 4) <= year;
  });
}
function planList(key) {
  const all = plansFor(key);
  const line = (p) => row(esc(p.name), [p.debt ? T('Cohete ajeno', 'Deuda') : repName(p), p.varDate || (!p.day && !p.rep) ? (p.type === 'variable' ? '' : 'sin día') : p.rep === 'una' ? fmtShort(p.date) : STEP[p.rep] ? '' : `día ${p.day}`, p.scope === 'casa' ? T('la Estación', homeName()) : '', p.with?.length ? `con ${p.with.join(', ')}` : ''].filter(Boolean).map(esc).join(' · '), money(baseAmt(p, now())), { act: `data-act="er.planedit" data-id="${esc(p.id)}"` });
  const block = (label, list) => (list.length ? `<p class="label">${label}</p><div class="list">${list.map(line).join('')}</div>` : '');
  const inc = all.filter((p) => p.type === 'income').sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const pays = all.filter((p) => p.type === 'fixed' || p.type === 'savings').sort(byGrp);
  return block(T('Energía solar', 'Ingresos'), inc)
    + PLAN_ORDER.map((g) => block(`Pagos · ${ERIS_SHORT[g]}`, pays.filter((p) => planGrp(p) === g))).join('')
    + block('Presupuestos', all.filter((p) => p.type === 'variable').sort(byGrp));
}
// Últimos tres días del mes en números rojos: se puede ajustar el siguiente
function redInfo() {
  const key = now(); if (diffDays(today(), lastDay(key)) > 3) return 0;
  const m = mrec('personal', key), s = status(key), bal = r2(s.got - sum(m.fixed.filter((f) => f.paid), (x) => x.amount) - sum(budgetsOf('personal', key), (b) => b.acc) - sum(looseOf('personal', key).filter(fromAccount), (e) => e.amount) - sum(m.savings, (x) => x.amount) - sum(houseOf(key).filter((x) => x.done), (x) => x.mine));
  return s.got && bal < 0 ? bal : 0;
}
const redCards = () => { const bal = redInfo(); return bal ? `<section class="card er-ask"><h3>Este mes se queda en ${money(bal)}</h3><p class="small">Pasa, y se puede arreglar con calma.</p><div class="quick-row">${btn('er.replan', '', `Replanificar ${monthName(addMonths(now(), 1))}`, 'primary')}</div></section>` : ''; };
function replanSheet() {
  const next = addMonths(now(), 1), deficit = -redInfo(), vars = budgetsOf('personal', next).filter((b) => b.p), tot = sum(vars, (b) => b.budget), cut = tot ? Math.min(deficit / tot, 0.5) : 0, sug = vars.map((b) => ({ b, n: Math.round(b.budget * (1 - cut)) }));
  openSheet({
    title: `Replanificar ${monthName(next)}`, submit: `Aplicar a ${monthName(next)}`,
    body: `<p class="lead">Este mes te quedas ${money(-deficit)} en rojo. Te propongo ajustar un poco los presupuestos de ${monthName(next)} para que no se repita:</p>
      ${sug.length ? `<div class="list">${sug.map((s) => row(esc(s.b.name), '', `${money(s.b.budget)} → ${money(s.n)}`)).join('')}</div>` : '<p class="muted">Todavía no tienes presupuestos variables.</p>'}`,
    onSubmit() { sug.forEach((s) => savePlan({ ...s.b.p, ov: { ...(s.b.p.ov || {}), [next]: s.n } }, s.b.p, next)); toast(`${monthName(next)[0].toUpperCase()}${monthName(next).slice(1)} replanificado.`, { emoji: '🌱' }); return true; },
  });
}

// ---------- Bitácora ----------
function movesOf(key) {
  const out = [];
  // Si es compartido y está apuntado entero, dice cuánto te toca a ti
  const partOf = (sec, x, sc) => { const p = sec === 'fixed' ? planOf(x, sc, sec) : null, pay = sec === 'entry' ? payFor(x) : isShared(p) ? payOf(p.id, x.k || key) : null, v = pay ? shareOf(pay) : 0; return pay && pay.payer !== JOINT && r2(v) !== r2(x.amount) ? `tu parte: ${money(v)}` : ''; };
  let n = 0;
  for (const sc of ['personal', 'casa']) {
    const m = store.get(coll(sc), key); if (!m) continue;
    const push = (sec, x, name, sign, meta) => out.push({ n: n++, id: moveId([sc, key, sec, x.id]), sc, sign, name, amount: Number(x.amount) || 0, date: x.date || (x.day ? dayIn(key, Number(x.day), sc) : ''), meta: [x.method, ...meta, x.total != null && r2(x.total) !== r2(x.amount) ? `tu parte de ${money(x.total)}` : partOf(sec, x, sc)] });
    for (const x of m.income || []) push('income', x, x.name || 'Ingreso', 1, []);
    for (const x of m.fixed || []) if (x.paid) push('fixed', x, x.name, -1, [catName(x.cat)]);
    for (const x of m.savings || []) { const w = x.wid && store.get('wallets', x.wid); push('savings', x, w ? misName(w.name) : x.name, -1, [T('misión', 'ahorro')]); }
    for (const v of m.variable || []) for (const e of v.entries || []) {
      const w = e.src && e.src !== 'cuenta' ? store.get('wallets', e.src) : null;
      push('entry', e, e.note || (v.loose ? catName(e.cat) || 'Gasto' : v.name), -1, [w ? `sale de ${misName(w.name)}` : e.from ? `sale de ${e.from}` : '', v.loose ? catName(e.cat) : v.name]);
    }
  }
  if (!wiped(key)) store.all('wallets').forEach((w) => (w.log || []).forEach((l, idx) => { if (!l.ref && l.amount > 0 && l.note === 'Aportación' && periodOf(l.date) === key) out.push({ n: n++, id: moveId(['w', key, w.id, String(idx)]), sc: 'personal', sign: -1, name: `Aportación a ${misName(w.name)}`, amount: l.amount, cur: w.cur, date: l.date, meta: [T('misión', 'ahorro')] }); }));
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.n - a.n);
}
// Lo mío y lo de la Estación, cada uno de su color (V3.7). Siempre con la palabra al lado: el color solo no basta
let logSc = '';
const scName = (sc) => (sc === 'casa' ? T('la Estación', homeName()) : 'lo mío');
const scBar = (l) => (l.some((x) => x.sc === 'casa') ? `<div class="chips er-scs" role="group" aria-label="Qué movimientos ver">${[['', 'Todo'], ['personal', 'Lo mío'], ['casa', m_utils.cap(esc(scName('casa')))]].map(([v, t]) => `<button type="button" class="chip-btn ${logSc === v ? 'on' : ''}" aria-pressed="${logSc === v}" data-act="bi.sc" data-v="${v}">${v ? `<i class="er-dot sc-${v}"></i>` : ''}${t}</button>`).join('')}</div>` : '');
const moveRow = (x, mix, pre = '', day = '') => row(`${pre}${esc(x.name)}`, [day, ...x.meta].filter(Boolean).map(esc).concat(mix ? `<span class="er-sct">${esc(scName(x.sc))}</span>` : []).join(' · '), `${x.sign > 0 ? '+' : '−'}${money(x.amount, x.cur || 'EUR')}`, { act: `data-act="mv.edit" data-id="${esc(x.id)}"`, right: `<button type="button" class="icon-btn sm" data-act="mv.del" data-id="${esc(x.id)}" aria-label="Borrar ${esc(x.name)}">${svg('x')}</button>`, cls: `${x.sign > 0 ? 'er-in' : ''} ${mix ? `er-sc sc-${x.sc}` : ''}` });
function bitacoraView(key) {
  const l = movesOf(key), mix = l.some((x) => x.sc === 'casa'), seen = mix && logSc ? l.filter((x) => x.sc === logSc) : l, mine = l.filter((x) => x.sc === 'personal' && (x.cur || 'EUR') === 'EUR'), inn = sum(mine.filter((x) => x.sign > 0), (x) => x.amount), out = sum(mine.filter((x) => x.sign < 0), (x) => x.amount), casa = sum(l.filter((x) => x.sc === 'casa' && x.sign < 0), (x) => x.amount);
  if (eris()) return erisLog(key, { l, seen, mix, inn, out, casa });
  return `${monthNav('bitacora', key)}${head(logName())}
    ${l.length ? `<p class="small muted">Han entrado ${money(inn)} y han salido ${money(out)}.${casa ? ` De casa: ${money(casa)}.` : ''}</p>
      ${scBar(l)}<div class="list">${seen.map((x) => moveRow(x, mix, '', x.date ? fmtShort(x.date) : 'Sin día')).join('')}</div>`
      : empty('📓', key === now() ? 'Aún no hay movimientos este mes. Apunta el primero con el botón +.' : 'No hay movimientos en este mes.')}
    ${fold('stats', 'Estadísticas', statsView(key))}`;
}
function erisLog(key, { l, seen, mix, inn, out, casa }) {
  const arrow = (d, label, ico) => `<button type="button" class="er-mbtn" data-act="er.go" data-h="#/gastos/bitacora/${addMonths(key, d)}" aria-label="${label}" ${d > 0 && key >= lastKey() ? 'disabled' : ''}>${svg(ico)}</button>`;
  const days = new Map();
  for (const x of seen) days.set(x.date || '', [...(days.get(x.date || '') || []), x]);
  const item = (x) => moveRow(x, mix, x.sign > 0 ? '<span data-noemo>☀️</span> ' : '');
  const range = startDayOf('personal') > 1 ? ` · ${fmtShort(startOf(key))} al ${fmtShort(lastDay(key))}` : '';
  return `<header class="er-top"><a class="er-back" href="#/inicio" aria-label="Volver a Mi espacio">${svg('left')}</a><div class="er-title"><h1>Bitácora</h1>
    <div class="er-month">${arrow(-1, 'Mes anterior', 'left')}<span><b>${esc(fmtMonth(key).replace(/ de /i, ' '))}</b>${range}</span>${arrow(1, 'Mes siguiente', 'right')}</div></div></header>
    <section class="card er-sum"><div><span><span data-noemo>☀️</span> Energía solar</span><b class="in">${money(inn)}</b></div><div><span><span data-noemo>🚀</span> Ha salido</span><b>${money(out)}</b></div>${casa ? `<p class="small muted">Gastos de la Estación: ${money(casa)}</p>` : ''}</section>
    ${scBar(l)}
    ${[...days].map(([d, list]) => `<section class="block"><h3 class="er-day">${d ? (d === today() ? 'Hoy' : fmtShort(d)) : 'Sin día'}</h3><div class="list">${list.map(item).join('')}</div></section>`).join('') || empty('🌌', 'Aquí se irá escribiendo tu viaje. Apunta con el botón + cuando quieras.')}
    ${fold('stats', 'Estadísticas', statsView(key))}`;
}
// ---------- Piezas del diseño espacial ----------
const erHead = (title, sub) => `<header class="er-top"><a class="er-back" href="#/inicio" aria-label="Volver a Mi espacio">${svg('left')}</a><div class="er-title"><h1>${title}</h1><p class="small muted">${sub}</p></div></header>`;
const erPlanet = (id) => m_espacio.planet(id);
function erTrack(pct, key, label) {
  const p = Math.round(Math.max(0, Math.min(100, Number(pct) || 0)));
  return `<div class="er-track" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><div><i style="width:${p}%"></i><em class="er-go" style="left:${p}%">${m_espacio.nave({ ang: 90 })}</em></div><b>${p}%</b></div>`;
}
function erScope(list) {
  const col = ['#6ff0a5', '#ffc24d', '#ff6b7d'], sorted = list.slice().sort((a, b) => a.i.due.localeCompare(b.i.due)).slice(0, 7);
  const dots = sorted.map(({ i, lvl }, n) => {
    const d = Math.max(0, diffDays(today(), i.due)), r = 38 + (Math.min(d, 60) / 60) * 102, a = (n * 137.5 - 50) * (Math.PI / 180), x = (160 + r * Math.cos(a)).toFixed(0), y = (160 + r * Math.sin(a)).toFixed(0), name = nameOf(i);
    return `<circle cx="${x}" cy="${y}" r="14" fill="${col[lvl]}" opacity=".22"/><circle cx="${x}" cy="${y}" r="7" fill="${col[lvl]}"/><circle cx="${x - 2}" cy="${y - 2}" r="2.4" fill="#fff"/><text x="${x}" y="${y - 17}" text-anchor="middle" font-size="12" font-weight="600" fill="#fff" stroke="#06141f" stroke-width="3" paint-order="stroke">${esc(name.length > 14 ? `${name.slice(0, 13)}…` : name)}</text>`;
  }).join('');
  return `<div class="er-radar rd-scope" role="img" aria-label="Radar de próximos pagos"><span class="rd-me">${m_espacio.nave()}</span><svg viewBox="0 0 320 320">${dots}</svg></div>`;
}
// La base: una ventana con astronauta por cada persona
function erBase() {
  const n = Math.min(3, isTeam() ? Math.max(2, crew().length) : 1), who = avatars();
  const art = `<i class="er-pic base" role="img" aria-label="Tu estación espacial"></i><div class="er-crew">${Array.from({ length: n }, (_, i) => `<span data-noemo>${who[i]}</span>`).join('')}</div>`;
  return `${art}<div class="er-av">${btn('er.avatars', '', 'Cambiar avatares', 'ghost')}</div>`;
}
const crew = () => {
  const own = String(store.settings.erisCrew || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (own.length) return own;
  const inside = uniqNames(members().map((m) => m.name));
  return [me() || 'Tú', ...(inside.length ? inside : householdPeople())];
};
const AVATARS = ['👩‍🚀', '👨‍🚀', '🧑‍🚀', '👽', '🤖', '🐱', '🐶', '🦊', '🐼', '🦄'];
const avatars = () => [0, 1, 2].map((i) => (store.settings.erisAvatars || [])[i] || AVATARS[i]);
function avatarForm() {
  const names = isTeam() ? crew().slice(0, 3) : [crew()[0]], cur = avatars();
  openSheet({
    title: 'Avatares', submit: 'Guardar',
    body: names.map((n, i) => field(esc(n), `<select name="a${i}">${optList(AVATARS.map((e) => [e, e]), cur[i])}</select>`)).join(''),
    onSubmit(o) { store.setSettings({ erisAvatars: cur.map((v, i) => o[`a${i}`] || v) }); return true; },
  });
}
globalThis.__crew = () => crew();
// ---------- Hangar: tu nave, a tu gusto ----------
const HULL = ['#eef0ff', '#ffd66b', '#ff9fc6', '#8ff0c2', '#8fb4ff'], FINS = ['#ff8a5c', '#c168ff', '#4fd1e0', '#ff5f7e', '#5fe39a', '#ffc24d'];
const PILOTS = [['', '➖', 'Nadie'], ['🐶', '🐶', 'Perro'], ['🐱', '🐱', 'Gato'], ['🤖', '🤖', 'Robot'], ['👽', '👽', 'Alien']];
const TRAILS = { fuego: ['🔥', 'Fuego', '#ffb547', '#fff0a8'], arco: ['🌈', 'Arcoíris', '#c168ff', '#5fe39a'], polvo: ['✨', 'Polvo', '#8fe9ff', '#ffffff'], galaxia: ['🌌', 'Galaxia', '#ff79b4', '#8fa2ff', 30] };
const hangar = () => ({ name: 'Perseverancia', hull: HULL[0], fins: FINS[0], pilot: '', trail: 'fuego', owned: [], ...(store.settings.erisShip || {}) });
globalThis.__hangar = hangar;
function hangarForm() {
  const c = hangar(), coins = Number(store.settings.coins) || 0;
  const pick = (name, value, on, html, style = '') => `<label class="er-pick ${style ? 'dot' : ''}"><input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''}><span ${style}>${html}</span></label>`;
  const set = (title, inner) => `<fieldset class="er-set"><legend>${title}</legend>${inner}</fieldset>`;
  const preview = (cfg) => `<div class="er-hang">${m_espacio.nave({ c: cfg })}</div>`;
  openSheet({
    title: 'Hangar', submit: 'Guardar',
    body: `<div data-ship>${preview(c)}</div>${field('Nombre de tu nave', inp('ship', c.name, 'maxlength="24"'))}
      ${set('Casco', HULL.map((v) => pick('hull', v, v === c.hull, '', `style="background:${v}"`)).join(''))}
      ${set('Alerones', FINS.map((v) => pick('fins', v, v === c.fins, '', `style="background:${v}"`)).join(''))}
      ${set('Copiloto', PILOTS.map(([v, e, n]) => pick('pilot', v, v === c.pilot, `<b data-noemo>${e}</b>${n}`)).join(''))}
      ${set('Estela', Object.entries(TRAILS).map(([k, [e, n, , , cost]]) => pick('trail', k, k === c.trail, `<b data-noemo>${cost && !c.owned.includes(k) ? '🔒' : e}</b>${cost && !c.owned.includes(k) ? `${cost} monedas` : n}`)).join(''))}`,
    onOpen(form) { const box = form.querySelector('[data-ship]'), see = (cfg) => { box.innerHTML = preview(cfg); m_espacio.sync(cfg, box); }; see(c); form.addEventListener('change', () => { const f = form.elements; see({ hull: f.hull.value, fins: f.fins.value, pilot: f.pilot.value, trail: f.trail.value }); }); },
    onSubmit(o) {
      const cost = TRAILS[o.trail]?.[4], buy = cost && !c.owned.includes(o.trail);
      if (buy && coins < cost) return bad(`Esta estela te espera: se consigue con ${cost} monedas y llevas ${coins}.`);
      store.setSettings({ erisShip: { name: o.ship || c.name, hull: o.hull, fins: o.fins, pilot: o.pilot, trail: o.trail, owned: buy ? [...c.owned, o.trail] : c.owned }, ...(buy ? { coins: coins - cost } : {}) });
      return true;
    },
  });
}
const erHole = () => '<i class="er-pic hole" role="img" aria-label="Un agujero negro"></i>';
// Estadísticas: monedas por categoría y gastado por año
let statYear = '', statSc = 'personal';
// De lo mío que comparto cuenta solo mi parte; de lo de casa, el gasto entero
const paidOf = (i, sc) => (sc === 'casa' ? i.spent : i.done ? i.mine : i.amount ? r2((i.mine * i.spent) / i.amount) : 0);
function catStats(key, sc) {
  const st = {}, g = (id) => (st[id || 'otros'] ||= { spent: 0, budget: 0 });
  for (const i of itemsOf(sc, key)) if (i.type === 'fixed' && !i.skip) { const x = g(i.cat); x.budget += sc === 'casa' ? i.amount : i.mine; x.spent += paidOf(i, sc); }
  for (const b of budgetsOf(sc, key)) { g(b.cat).budget += b.gone ? 0 : b.budget; for (const e of b.entries) g(e.cat || b.cat).spent += e.amount; }
  for (const e of looseOf(sc, key)) g(e.cat).spent += e.amount;
  return st;
}
function coin(c, s) {
  const pct = s.budget > 0 ? Math.min(100, (s.spent / s.budget) * 100) : (s.spent ? 100 : 0), over = s.budget > 0 && s.spent > s.budget, h = (68 * pct) / 100, col = esc(c.color);
  return `<button type="button" class="coin" data-act="cat.edit" data-id="${c.id}" aria-label="${esc(c.name)}"><svg viewBox="0 0 76 76" width="76" height="76"><defs><clipPath id="cc-${c.id}"><rect x="0" y="${72 - h}" width="76" height="${h}"/></clipPath></defs><circle cx="38" cy="38" r="34" fill="${col}" opacity=".2"/><circle cx="38" cy="38" r="34" fill="${col}" clip-path="url(#cc-${c.id})"/><circle cx="38" cy="38" r="34" fill="none" stroke="${over ? 'var(--red)' : col}" stroke-width="${over ? 4 : 2.5}"/><text x="38" y="47" text-anchor="middle" font-size="24">${esc(c.emoji)}</text></svg><span class="coin-n">${esc(c.name)}</span><span class="coin-s">${money(s.spent)}<br>${s.budget ? (over ? `te pasas ${money(s.spent - s.budget)}` : `quedan ${money(s.budget - s.spent)}`) : 'sin presupuesto'}</span></button>`;
}
function statsView(key) {
  const st = catStats(key, statSc), cl = catList().filter((c) => st[c.id] || !DEF_CATS.some((d) => d[0] === c.id)), tb = sum(Object.values(st), (x) => x.budget), ts = sum(Object.values(st), (x) => x.spent), pct = tb ? Math.min(100, (ts / tb) * 100) : 0;
  const y = statYear || key.slice(0, 4), tot = {}, months = Array(12).fill(0), add2 = (cat, a, i) => { const t = catName(cat) || 'Otros'; tot[t] = (tot[t] || 0) + a; months[i] += a; };
  for (let i = 0; i < 12; i++) { const k = `${y}-${pad2(i + 1)}`, m = store.get(coll(statSc), k); if (!m) continue; for (const f of itemsOf(statSc, k)) if (f.type === 'fixed' && f.spent) add2(f.cat, paidOf(f, statSc), i); for (const v of m.variable || []) for (const e of v.entries || []) add2(e.cat || v.cat, Number(e.amount) || 0, i); }
  const all = sum(months), top = Math.max(1, ...months), line = (t, n, mx) => row(`${esc(t)}<progress max="${mx}" value="${Math.max(0, n)}"></progress>`, '', money(n));
  return `<div class="ag-modes">${tabs([{ id: 'personal', label: 'Lo mío' }, { id: 'casa', label: esc(T('La Estación', homeName())) }], statSc, 'st.sc')}</div>
    <p class="label">${fmtMonth(key)}</p>
    <svg viewBox="0 0 120 70" class="gauge" role="img" aria-label="Gastado ${Math.round(pct)}%"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="var(--border)" stroke-width="12" stroke-linecap="round"/><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="${ts > tb && tb ? 'var(--red)' : 'var(--primary)'}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(157.08 * pct) / 100} 157.08"/><text x="60" y="52" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${money(ts)}</text><text x="60" y="66" text-anchor="middle" font-size="7" fill="currentColor" opacity=".7">de ${money(tb)}</text></svg>
    ${cl.length ? `<div class="coins">${cl.map((c) => coin(c, st[c.id] || { spent: 0, budget: 0 })).join('')}</div>` : '<p class="muted small">Cuando apuntes gastos con su categoría, verás aquí una moneda por cada una.</p>'}
    ${btn('cat.new', '', 'Categorías', 'ghost')} <span class="small muted">Toca una moneda para cambiar su color.</span>
    <p class="label">Gastado de verdad</p>
    <div class="quick-row"><button type="button" class="btn ghost sm" data-act="st.year" data-y="${Number(y) - 1}" aria-label="Año anterior">‹</button><strong>${y} · ${money(all)}</strong><button type="button" class="btn ghost sm" data-act="st.year" data-y="${Number(y) + 1}" aria-label="Año siguiente">›</button></div>
    ${all ? `<p class="label">Por categoría</p><div class="list">${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([t, n]) => line(t, n, all)).join('')}</div><p class="label">Por mes</p><div class="list">${months.map((n, i) => (n ? line(new Date(2000, i, 1).toLocaleDateString('es-ES', { month: 'long' }), n, top) : '')).join('')}</div>` : '<p class="muted small">No hay pagos apuntados este año.</p>'}`;
}

// ---------- Radar ----------
function radarCard({ i, later, need, lvl }) {
  const id = `data-id="${esc(i.id)}"`;
  let panel = '';
  if (lvl && !later) {
    const plan = proposal(need), vital = plan.some(([b]) => b.g === 'sv');
    panel = `<p>${i.due ? 'Para este pago faltan' : 'Faltan'} <b>${money(need)}</b>.</p>${lvl === 1 ? `<div class="er-plan">${plan.map(([b, v]) => `<div><span>${esc(b.name)}</span><span>${money(b.budget)} → <b>${money(v)}</b></span></div>`).join('')}</div>${vital ? `<p class="small gx-neg">Con ${esc(GRP().art[0])} no alcanza: la propuesta también toca ${esc(GRP().sv[0])}.</p>` : ''}` : '<p class="small">No llega ni recortando presupuestos.</p>'}
      <div class="quick-row">${lvl === 1 ? btn('er.apply', id, 'Aplicar propuesta', 'primary') : isOnce(i) ? btn('pay.later', id, 'Aplazar un mes', 'primary') : ''}${roomOf(now()).length ? btn('er.manual', id, 'Ajustar a mano') : ''}</div>`;
  } else if (lvl) panel = `<p class="small muted">Con lo que hay previsto en ${monthName(i.key)} faltarían ${money(need)}. ${lvl === 1 ? 'Se cubre ajustando presupuestos.' : 'Tenlo en cuenta con tiempo.'}</p>`;
  const meta = [i.due ? (i.due < today() ? `desde el ${fmtShort(i.due)}` : longDay(i.due)) : `Sin fecha, en ${monthName(i.key)}`, i.p && !isOnce(i) ? repName(i.p) : '', i.times > 1 ? `${i.n} de ${i.times}` : '', Math.abs(i.amount - i.mine) > 0.005 ? `tu parte: ${money(i.mine)}` : ''].filter(Boolean).join(' · ');
  return `<section class="card er-radar"><div class="er-radar-top"><button type="button" class="row-main" data-act="pay.edit" ${id}><strong>${esc(i.name)}</strong><span class="row-meta">${esc(meta)}</span></button><b>${money(i.amount - i.spent)}</b></div>
    <div class="er-radar-b"><span class="er-lvl l${lvl}" data-noemo>${LIGHT[lvl]} ${LEVEL[lvl]}${later ? ' <small class="muted">(estimado)</small>' : ''}</span>${!i.due || near(i.due) ? doneBtn(i) : ''}</div>${panel}</section>`;
}
function radarView() {
  const conf = toConfirm(), ids = new Set(conf.map((i) => i.id)), imp = impacts().filter((x) => x.i.due && !ids.has(x.i.id)), lim = addDays(today(), 31);
  const ahead = [now(), addMonths(now(), 1)].flatMap(allItems).filter((i) => open(i) && i.due && i.due >= today() && i.due <= lim && !ids.has(i.id) && !isRadar(i) && i.p?.rep !== 'dia').sort((a, b) => a.due.localeCompare(b.due));
  const daily = allItems(now()).filter((i) => i.p?.rep === 'dia' && i.k === today());
  const meta = (i) => [i.due === today() ? 'Hoy' : i.due < today() ? `Desde el ${fmtShort(i.due)}` : fmtShort(i.due), i.type === 'income' ? 'ingreso' : i.type === 'savings' ? T('misión', 'ahorro') : '', i.sc === 'casa' ? T('Estación', homeName()) : '', i.p?.with?.length ? `con ${i.p.with.join(', ')}` : ''].filter(Boolean).map(esc).join(' · ');
  const line = (i) => row(esc(nameOf(i)), meta(i), money(i.unit), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: i.done ? okMark(i) : near(i.due) ? doneBtn(i, 'soft') : '' });
  return `${eris() ? erHead('Radar', 'Cuanto más cerca del centro, antes llega') + erScope([...imp, ...ahead.map((i) => ({ i, lvl: 0 }))]) : head('Próximos pagos', 'Lo que viene y cómo te afecta')}
    ${reserveBlock()}
    ${conf.length ? `<section class="block"><h3 class="section-title">Por confirmar</h3>${conf.map((i) => `<div class="card er-conf">${row(esc(nameOf(i)), meta(i), money(i.unit), { act: `data-act="pay.edit" data-id="${esc(i.id)}"` })}<div class="quick-row">${btn('pay.ok', `data-id="${esc(i.id)}"`, i.type === 'income' ? 'Ha entrado' : 'Hecho', 'primary')}${btn('pay.no', `data-id="${esc(i.id)}"`, i.type === 'income' ? 'No ha entrado' : 'No hecho', 'ghost')}</div></div>`).join('')}</section>` : ''}
    ${daily.length ? `<section class="block"><h3 class="section-title">Cada día</h3><div class="list">${daily.map(line).join('')}</div></section>` : ''}
    ${imp.length ? `<section class="block"><h3 class="section-title">${T('En ruta', 'Pagos especiales')}</h3>${imp.map(radarCard).join('')}</section>` : ''}
    ${ahead.length ? `<section class="block"><h3 class="section-title">Los de siempre, próximos 30 días</h3><div class="list">${ahead.map(line).join('')}</div></section>` : ''}
    ${conf.length || imp.length || ahead.length || daily.length ? '' : empty('📡', T('Ruta despejada. Añade un pago con el botón +.', 'No hay pagos a la vista. Añade uno con el botón +.'))}`;
}
function manualSheet(i) {
  const need = impacts().find((x) => x.i.id === i.id)?.need || 0, list = roomOf(now());
  openSheet({
    title: 'Ajustar a mano', submit: 'Guardar ajuste',
    body: `<p class="small muted">Solo cambia este mes. Para «${esc(i.name)}» faltan ${money(need)}.</p>${list.map((b) => `<label class="row er-row"><span class="row-main"><span class="row-title">${esc(b.name)}</span><span class="row-meta">Gastado ${money(b.spent)}</span></span><input class="er-num" name="${esc(b.id)}" value="${inEur(b.budget)}" ${DEC} aria-label="Máximo de ${esc(b.name)}"></label>`).join('')}<p class="lead" data-miss aria-live="polite">Te faltan ${money(need)}</p>`,
    onOpen(form) {
      form.addEventListener('input', () => { const miss = r2(need - sum(list, (b) => b.budget - euros(form.elements[b.id].value))); form.querySelector('[data-miss]').textContent = miss > 0 ? `Te faltan ${money(miss)}` : 'Cubierto ✓'; });
    },
    onSubmit(o) {
      const low = list.find((b) => euros(o[b.id]) < b.spent && euros(o[b.id]) < b.budget); if (low) return bad(`En ${low.name} ya llevas gastados ${money(low.spent)}: no puede bajar de ahí.`);
      setBudgets('personal', now(), list.map((b) => [b.id, euros(o[b.id])]));
      toast('Presupuestos ajustados para este mes.', { emoji: '⚖️' });
      return true;
    },
  });
}

// ---------- Deshacer de verdad: guarda cómo estaba todo lo que cambia una acción ----------
const TOUCH = ['plan', 'months', 'monthsCasa', 'wallets', 'tasks'], TOUCH_SET = ['erisWiped', 'erisFund', 'erisReserve', 'erisAnnual', 'erisLeft'];
function undoable(run) {
  const was = TOUCH.map((c) => [c, { ...store.data[c] }]), set = store.settings;
  run();
  const diff = was.flatMap(([c, old]) => Object.keys(store.data[c]).filter((id) => store.data[c][id] !== old[id]).map((id) => [c, id, old[id]])), keys = TOUCH_SET.filter((k) => store.settings[k] !== set[k]);
  return () => {
    diff.forEach(([c, id, old]) => (old ? store.restore(c, old) : store.del(c, id)));
    if (keys.length) store.setSettings(Object.fromEntries(keys.map((k) => [k, set[k]])));
    store.emit({ ui: true });
  };
}

// ---------- Las misiones dentro del presupuesto del mes ----------
const inEuros = (w) => (w.cur || 'EUR') === 'EUR';
const idleMissions = (ids) => wallets().filter((w) => inEuros(w) && !(w.target > 0 && w.saved >= w.target) && !ids.includes(w.id));
function missionBlock(key) {
  const s = status(key), g = s.g.mis, extras = g.also.filter((x) => x.extra).map((x) => x.extra), rest = g.also.filter((x) => !x.extra && !x.fund && r2(x.amount)), cur = key === now(), fd = r2(sum(g.also.filter((x) => x.fund), (x) => x.amount)), due = cur ? fundDue() : 0;
  const idle = key < now() ? [] : idleMissions([...g.lines.map((i) => walletTarget(i.p || i.from)?.id), ...extras.map((i) => i.paid[0]?.wid)]);
  const body = [
    fd > 0 ? row(fundName(), cur ? (due ? (fundGave() ? `falta apartar ${money(due)}` : 'Para los pagos de una vez al año') : 'Para los pagos de una vez al año · apartado ✓') : 'Para los pagos de una vez al año', money(fd), { act: 'data-act="er.go" data-h="#/gastos/misiones"', right: due ? btn('fd.ok', '', 'Apartado', 'primary') : '' }) : '',
    payLines(g.lines),
    ...extras.map((i) => row(esc(nameOf(i)), [i.date ? fmtShort(i.date) : '', 'aportación suelta'].filter(Boolean).join(' · '), money(i.mine), { act: `data-act="pay.edit" data-id="${esc(i.id)}"` })),
    ...g.house.map((x) => row(esc(x.name), T('compartida, en la Estación', 'compartido'), money(x.mine))),
    ...idle.map((w) => row(esc(misName(w.name)), 'Sin aportación este mes', '', { act: `data-act="mi.edit" data-id="${w.id}"`, right: cur ? btn('mi.give', `data-id="${w.id}"`, 'Aportar') : btn('sim.open', `data-k="${key}"`, 'Planear') })),
  ].join('');
  if (!body && !rest.length) return '';
  return `<section class="block er-g" style="--g:var(--er-mis)">${head(esc(GRP().mis[0]), 'Lo que apartas este mes para cada una', money(s.tot.mis))}
    ${body ? `<div class="list">${body}</div>` : ''}${rest.length ? `<p class="small muted">${rest.map((x) => `${esc(x.name)} ${money(x.amount)}`).join(' · ')}</p>` : ''}</section>`;
}

// ---------- Mes en negativo: ¿llego a todo el mes tirando de mis misiones? ----------
// Solo las tuyas y en euros: lo compartido también es de otras personas
const pullable = (key) => ({ waits: itemsOf('personal', key).filter((i) => i.type === 'savings' && i.p && open(i) && !sharedGoal(i.p) && i.unit > 0).reverse(), saved: wallets().filter((w) => inEuros(w) && w.saved > 0).reverse() });
const waitOf = (i) => r2(i.unit * (i.times - i.n));
// El bote de lo anual es lo último de lo que tirar: primero, dejar de apartar ese mes y, al final, sacar
const lastResort = (key) => { const cur = key === now(), v = cur ? fundDue() : 0, b = cur && fundCfg().on ? fundSaved() : 0; return { wait: v > 0 ? [{ bote: true, type: 'fixed', name: `${fundName()} (apartar)`, unit: v, times: 1, n: 0 }] : [], pot: b > 0 ? [{ id: '@bote', name: fundName(), saved: b, bote: true }] : [], v, b }; };
function shortCard(key) {
  const s = status(key); if (key < now() || !s.inc || !(s.fuel < 0)) return '';
  const need = r2(-s.fuel), { waits, saved } = pullable(key), a = r2(sum(waits, waitOf)), b = r2(sum(saved, (w) => w.saved)), have = r2(a + b), cur = key === now(), lr = lastResort(key), extra = r2(lr.v + lr.b);
  const from = [b ? `${money(b)} guardados` : '', a ? `${money(a)} que ibas a aportar` : ''].filter(Boolean).join(' y '), mis = T('tus misiones', 'tu ahorro');
  const txt = !have ? `No tienes dinero en ${mis} del que tirar.`
    : have >= need ? `<b>Tirando de ${mis}, llegas a todo el mes.</b> Tienes ${from}${have > need ? `, y te quedarían ${money(have - need)}` : ''}.`
      : `<b>Ni tirando de ${mis} llegas a todo el mes.</b> Tienes ${from}: aún faltarían ${money(need - have)}.`;
  return `<section class="card er-ask er-short"><h3>Te faltan ${money(need)} para todo ${monthName(key)}</h3><p class="small">${txt}${!cur && b ? ` Cuando llegue ${monthName(key)}, podrás sacarlo desde aquí.` : ''}${extra && have < need ? ` Queda ${fundName()}, con ${money(extra)}: mejor lo último, que es para tus pagos anuales.` : ''}</p>
    <div class="quick-row">${cur ? (have || extra ? btn('er.pull', `data-k="${key}"`, T('Tirar de misiones', 'Tirar del ahorro'), 'primary') : '') : a ? btn('er.pull', `data-k="${key}"`, 'No aportar ese mes', 'primary') : ''}${btn('sim.open', `data-k="${key}"`, 'Ajustar el presupuesto')}</div></section>`;
}
function pullSheet(key) {
  const need = r2(-status(key).fuel), cur = key === now(), pl = pullable(key), lr = lastResort(key), waits = [...pl.waits, ...lr.wait], ws = cur ? [...pl.saved, ...lr.pot] : []; if (!(need > 0)) return;
  let left = need; // propuesta: primero dejar de aportar y después sacar, empezando por lo menos prioritario
  const stop = (i) => { const on = left > 0; if (on) left = r2(left - waitOf(i)); return on; }, out = (w) => { const v = Math.max(0, Math.min(left, w.saved)); left = r2(left - v); return r2(v); };
  const preA = pl.waits.map(stop), takeA = (cur ? pl.saved : []).map(out), pre = [...preA, ...lr.wait.map(stop)], take = [...takeA, ...(cur ? lr.pot : []).map(out)];
  openSheet({
    title: T('Tirar de misiones', 'Tirar del ahorro'), submit: 'Aplicar',
    body: `<p>Te faltan <b>${money(need)}</b> para todo ${monthName(key)}, contando lo que queda por pagar y tus presupuestos.</p><p class="lead" data-verdict aria-live="polite"></p>
      ${waits.length ? `<p class="label">No aportar este mes</p>${waits.map((i, n) => `<label class="check-line"><input type="checkbox" name="s${n}" ${pre[n] ? 'checked' : ''}> <span>${esc(nameOf(i))}: ${money(waitOf(i))}</span></label>`).join('')}` : ''}
      ${ws.length ? `<p class="label">Sacar de lo guardado</p>${ws.map((w, n) => `<label class="row er-row"><span class="row-main"><span class="row-title">${esc(misName(w.name))}</span><span class="row-meta">Tienes ${money(w.saved)}${w.bote ? ' · es para tus pagos anuales: mejor lo último' : ''}</span></span><input class="er-num" name="w${n}" value="${take[n] ? inEur(take[n]) : ''}" placeholder="0" ${DEC} aria-label="Cuánto sacar de ${esc(misName(w.name))}"></label>`).join('')}` : ''}
      ${sharedMissions().length ? '<p class="small muted">Las compartidas no salen aquí: ese dinero también es de otras personas.</p>' : ''}`,
    onOpen(form) {
      const draw = () => {
        const d = r2(sum(waits, (i) => (form.elements[`s${waits.indexOf(i)}`].checked ? waitOf(i) : 0)) + sum(ws, (w) => euros(form.elements[`w${ws.indexOf(w)}`].value) || 0) - need);
        form.querySelector('[data-verdict]').textContent = d >= 0 ? `Con esto llegas a todo el mes ✓${d > 0 ? ` y te sobran ${money(d)}` : ''}` : `Con esto aún te faltan ${money(-d)}`;
      };
      form.addEventListener('input', draw); draw();
    },
    onSubmit(o, form) {
      const skips = waits.filter((i, n) => form.elements[`s${n}`].checked), outs = ws.map((w, n) => ({ w, a: r2(euros(form.elements[`w${n}`].value) || 0) })).filter((x) => x.a > 0), over = outs.find((x) => x.a > x.w.saved);
      if (over) return bad(`En ${misName(over.w.name)} solo hay ${money(over.w.saved)}.`);
      if (!skips.length && !outs.length) return bad('Elige de dónde sale.');
      const undo = undoable(() => {
        for (const i of skips) if (i.bote) fundSkip(); else { const p = store.get('plan', i.p.id); store.put('plan', { ...p, skip: { ...(p.skip || {}), [i.k]: true } }); }
        for (const { w, a } of outs) {
          if (w.bote) { fundPull(a, key); continue; }
          const id = uid(), m = mrec('personal', key);
          walletMove(w.id, -a, `Para ${monthName(key)}`, today(), id);
          putMonth('personal', { ...m, income: [...m.income, { id, name: `De ${misName(w.name)}`, amount: a, date: today(), once: true, pull: w.id }] });
        }
      });
      const f = status(key).fuel;
      toast(f >= 0 ? `Listo: llegas a todo ${monthName(key)}.` : `Aplicado. Aún faltan ${money(-f)}.`, { emoji: T('🌙', '🐷'), undo, ms: 7000 });
      return true;
    },
  });
}

// ---------- Si sobró dinero el mes pasado, ¿qué hacemos con él? ----------
// Se pregunta los primeros 15 días, con el mes ya cerrado. Lo que quedó sin confirmar cuenta como gastado
function leftInfo() {
  const cur = now(), key = addMonths(cur, -1);
  if (diffDays(startOf(cur), today()) > 14 || store.settings.erisLeft?.[key] || wiped(key)) return null;
  const s = status(key), amount = r2(s.fuel - s.wait);
  return s.got > 0 && amount >= 1 ? { key, amount, pend: allItems(key).filter((i) => open(i) && i.type !== 'income').length } : null;
}
const leftText = (l) => `Te sobraron ${money(l.amount)} en ${monthName(l.key)}. ¿Qué hacemos con ese dinero?`;
const leftBtns = () => `${btn('left.use', '', `Usarlo en ${monthName(now())}`, 'primary')}${btn('left.mis', '', T('A una misión', 'A mi ahorro'))}${btn('left.no', '', 'Dejarlo así', 'ghost')}`;
const leftCard = (l) => `<section class="card er-ask"><h3>${leftText(l)}</h3><p class="small muted">Según lo que has apuntado.${l.pend ? ` Hay ${plural(l.pend, 'pago sin confirmar', 'pagos sin confirmar')} de ese mes: ${l.pend === 1 ? 'lo he contado como hecho' : 'los he contado como hechos'}.` : ''}</p><div class="quick-row">${leftBtns()}</div></section>`;
const leftDone = (key, how) => store.setSettings({ erisLeft: { ...(store.settings.erisLeft || {}), [key]: how } });
function leftAdd(l, amount) {
  const m = mrec('personal', now());
  putMonth('personal', { ...m, income: [...m.income, { id: uid(), name: `Sobrante de ${monthName(l.key)}`, amount: r2(amount), date: today(), once: true }] });
}
function leftUse() {
  const l = leftInfo(); if (!l) return;
  const undo = undoable(() => { leftAdd(l, l.amount); leftDone(l.key, 'mes'); });
  toast(`${money(l.amount)} más para ${monthName(now())}.`, { emoji: '✨', undo });
}
function leftSheet() {
  const l = leftInfo(), ws = wallets().filter(inEuros); if (!l) return;
  const lr = fundCfg().on ? r2(sum(fundRows(), (y) => y.left)) : 0;
  if (!ws.length && !lr) { missionForm(); toast(T('Crea primero la misión. Después te lo vuelvo a preguntar.', 'Crea primero la meta. Después te lo vuelvo a preguntar.'), { ms: 6000 }); return; }
  openSheet({
    title: T('A una misión', 'A mi ahorro'), submit: 'Guardar', size: 'compact',
    body: `<p>Te sobraron <b>${money(l.amount)}</b> en ${monthName(l.key)}.</p>${field(T('¿A qué misión?', '¿A qué meta?'), `<select name="wid">${lr ? `<option value="@bote">${fundName()} · faltan ${money(lr)}</option>` : ''}${ws.map((w) => `<option value="${w.id}">${esc(misName(w.name))} · ${money(w.saved)}</option>`).join('')}</select>`)}${eurField('¿Cuánto?', 'amount', l.amount, 'required')}
      <label class="check-line" data-rest hidden><input type="checkbox" name="rest" value="1" checked> <span></span></label>`,
    onOpen(form) {
      const box = form.querySelector('[data-rest]'), draw = () => { const r = r2(l.amount - (euros(form.elements.amount.value) || 0)); box.hidden = !(r > 0); box.querySelector('span').textContent = `Usar los otros ${money(r)} en ${monthName(now())}`; };
      form.addEventListener('input', draw); draw();
    },
    onSubmit(o) {
      const a = r2(euros(o.amount) || 0), bote = o.wid === '@bote', w = bote ? { name: fundName() } : store.get('wallets', o.wid); if (!w || !(a > 0)) return bad('Falta el importe.');
      if (a > l.amount) return bad(`Como mucho, ${money(l.amount)}.`);
      if (bote && a > lr) return bad(`Con ${money(lr)} ya cubres todos tus pagos anuales.`);
      const undo = undoable(() => {
        // Cuenta como ahorro del mes que lo sobró, no del que empieza
        const id = uid(), m = mrec('personal', l.key);
        if (bote) fundPut(a, l.key); else walletMove(w.id, a, `Sobrante de ${monthName(l.key)}`, today(), id);
        if (!bote) putMonth('personal', { ...m, savings: [...m.savings, { id, name: w.name, amount: a, date: lastDay(l.key), wid: w.id, wamt: a, extra: true }] });
        if (a < l.amount && o.rest) leftAdd(l, l.amount - a);
        leftDone(l.key, 'mision');
      });
      toast(`${money(a)} para ${misName(w.name)}.`, { emoji: T('🌙', '🐷'), undo });
      return true;
    },
  });
}

// ---------- Misiones ----------
const awake = (x) => !x.snooze || x.snooze <= today();
const isDue = (w) => awake(w) && ((w.target > 0 && w.saved >= w.target) || (!!w.deadline && deadDay(w) <= today()));
function missionCard(w, n, all) {
  const c = w.cur || 'EUR', need = Math.max(0, r2((w.target || 0) - (w.saved || 0))), qs = quotasOf(w), month = contrib(w), lk = linkOf(w.link), [emo, term] = TERM[termOf(w)], left = w.deadline ? Math.max(1, monthsTo(deadDay(w))) : 0;
  const when = !w.deadline ? 'Sin fecha' : `${w.review ? 'Revisar el' : 'Para el'} ${longDay(deadDay(w))}`;
  const pace = !w.target || !need ? '' : month > 0 ? `A este ritmo (${money(month, c)} al mes) llegas en ${plural(Math.ceil(need / month), 'mes', 'meses')}: ${fmtMonth(addMonths(now(), Math.ceil(need / month))).toLowerCase()}.` : '';
  const goal = w.deadline && !w.review && need && deadDay(w) > today() ? `Para llegar a tiempo, ${money(need / left, c)} al mes.` : '';
  return `<section class="card er-mis"><div class="er-mis-top">${eris() ? erPlanet(w.id) : ''}<div class="er-mis-txt"><h3><span data-noemo title="${term}">${emo}</span> ${esc(misName(w.name))}</h3><p class="small muted">${when}${lk ? ` · <a href="${w.link[0] === 'p' ? `#/proyectos/${lk.id}` : '#/objetivos'}">${esc(lk.name || lk.title)}</a>` : ''}</p></div>
      ${all > 1 ? `<span class="er-ord"><button type="button" class="icon-btn sm" data-act="mi.up" data-id="${w.id}" aria-label="Más prioridad" ${n ? '' : 'disabled'}>▲</button><button type="button" class="icon-btn sm" data-act="mi.down" data-id="${w.id}" aria-label="Menos prioridad" ${n < all - 1 ? '' : 'disabled'}>▼</button></span>` : ''}</div>
    ${w.target ? (eris() ? erTrack : meter)((w.saved / w.target) * 100, 'mis', `${misName(w.name)}: ${money(w.saved, c)} de ${money(w.target, c)}`) : ''}<p><b>${money(w.saved, c)}</b>${w.target ? ` de ${money(w.target, c)}` : ''}</p>
    ${pace || goal ? `<p class="small muted">${[pace, goal].filter(Boolean).join(' ')}</p>` : ''}
    ${isDue(w) ? `<div class="er-q"><b>¿Has llegado al objetivo?</b><div class="quick-row">${btn('mi.arch', `data-id="${w.id}"`, 'Sí, archivar', 'primary')}${btn('mi.snooze', `data-id="${w.id}"`, 'Revisar en un mes')}</div></div>` : ''}
    ${qs.length ? `<div class="list">${qs.map((i) => row('Este mes', i.due ? `Día ${Number(i.due.slice(8, 10))}` : 'Sin fecha, se pregunta a final de mes', money(i.unit, c), { act: `data-act="mi.edit" data-id="${w.id}"`, right: open(i) ? (!i.due || near(i.due) ? doneBtn(i) : '') : i.skip ? '<span class="er-done muted">Este mes no</span>' : okMark(i) })).join('')}</div>` : ''}
    <div class="quick-row">${btn('mi.give', `data-id="${w.id}"`, 'Aportar')}${btn('mi.edit', `data-id="${w.id}"`, 'Ajustar', 'ghost')}${(w.log || []).length ? btn('mi.log', `data-id="${w.id}"`, 'Movimientos', 'ghost') : ''}</div></section>`;
}
// Misiones compartidas: el ahorro en común de cada espacio
function sharedMissions() {
  return spaces().flatMap((sp) => gx().goalsOf(sp.sid).filter((g) => g.amount > 0 && !g.done).map((g) => ({ sp, g })));
}
function sharedCard({ sp, g }) {
  const [emo, term] = TERM[g.term] || TERM.larga, due = awake(g) && (g.pot >= g.amount || (g.deadline && g.deadline <= today())), q = itemsOf('personal', now()).filter((i) => i.p?.walletId === `sh~${sp.sid}~${g.id}`), can = sp.role !== 'reader', d = `data-s="${sp.sid}" data-g="${esc(g.id)}"`;
  return `<section class="card er-mis"><div class="er-mis-top">${eris() ? erPlanet(g.id) : ''}<div class="er-mis-txt"><h3><span data-noemo title="${term}">${emo}</span> ${esc(misName(g.name || 'Ahorro en común'))} <span data-noemo title="Compartida">🤝</span></h3><p class="small muted">${g.deadline ? `${g.review ? 'Revisar el' : 'Para el'} ${longDay(g.deadline)}` : 'Sin fecha'} · compartida en ${esc(gx().nameOf(sp))}</p></div></div>
    ${(eris() ? erTrack : meter)((g.pot / g.amount) * 100, 'mis', `${g.name}: ${money(g.pot)} de ${money(g.amount)}`)}<p><b>${money(g.pot)}</b> de ${money(g.amount)}</p>
    ${due && can ? `<div class="er-q"><b>¿Habéis llegado al objetivo?</b><div class="quick-row">${btn('mi.sarch', d, 'Sí, archivar', 'primary')}${btn('mi.ssnooze', d, 'Revisar en un mes')}</div></div>` : ''}
    ${q.length ? `<div class="list">${q.map((i) => row('Tu cuota de este mes', i.due ? `Día ${Number(i.due.slice(8, 10))}` : 'Sin fecha, se pregunta a final de mes', money(i.unit), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: open(i) ? (!i.due || near(i.due) ? doneBtn(i) : '') : okMark(i) })).join('')}</div>` : ''}
    ${can ? `<div class="quick-row">${btn('sh.save', d, 'Aportar')}${btn('sh.goal', d, 'Ajustar', 'ghost')}</div>` : ''}</section>`;
}
function misView() {
  const ws = wallets(), sh = sharedMissions(), done = store.all('wallets', (w) => w.doneAt).sort((a, b) => b.doneAt.localeCompare(a.doneAt)), shDone = spaces().flatMap((sp) => gx().goalsOf(sp.sid).filter((g) => g.done).map((g) => ({ sp, g })));
  const lone = [...new Map(itemsOf('personal', now()).filter((i) => i.type === 'savings' && i.p && !walletTarget(i.p) && !sharedGoal(i.p)).map((i) => [i.p.id, i])).values()];
  return `${eris() ? erHead('Misiones', 'Tu ahorro, rumbo a cada destino') : head('Ahorro', 'Lo que apartas para tus metas')}
    ${fundCard()}${ws.map((w, n) => missionCard(w, n, ws.length)).join('')}${sh.map(sharedCard).join('')}
    ${ws.length || sh.length || fundCfg().on ? '' : empty('🌙', T('Crea tu primera misión con el botón +: un portátil, un viaje, un colchón…', 'Crea tu primera meta con el botón +: un portátil, un viaje, un colchón…'))}
    ${lone.length ? `<section class="block"><h3 class="section-title">${T('Ahorro sin misión', 'Ahorro sin meta')}</h3><div class="list">${lone.map((i) => row(esc(i.name), i.due ? `Día ${Number(i.due.slice(8, 10))}` : 'Sin día', money(i.unit), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: open(i) ? btn('mi.from', `data-id="${esc(i.p.id)}"`, T('Crear misión', 'Crear meta')) : okMark(i) })).join('')}</div></section>` : ''}
    ${eris() && done.length + shDone.length ? `<section class="card er-galaxy"><h3><span data-noemo>🌌</span> Mi galaxia conquistada</h3><div>${[...done.map((w) => w.id), ...shDone.map((x) => x.g.id)].map((id) => erPlanet(id)).join('')}</div></section>` : ''}
    <section class="block"><h3 class="section-title">${T('Archivo de misiones', 'Metas conseguidas')}</h3>${done.length || shDone.length ? `<div class="list">${done.map((w) => row(`<span data-noemo>✨</span> ${esc(misName(w.name))}`, longDay(w.doneAt), money(w.saved, w.cur || 'EUR'), { right: btn('mi.back', `data-id="${w.id}"`, 'Recuperar', 'ghost') })).join('')}${shDone.map(({ sp, g }) => row(`<span data-noemo>✨</span> ${esc(misName(g.name))} <span data-noemo>🤝</span>`, longDay(g.done), money(g.pot))).join('')}</div>` : '<p class="small muted">Aquí aparecerán las que completes.</p>'}</section>`;
}
function logRows(w, from) {
  const l = (w.log || []).filter((x) => !from || x.date >= from).slice().reverse();
  return l.length ? `<div class="list">${l.map((x) => row(esc(x.note || ''), fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' }), `<span class="${x.amount < 0 ? 'gx-neg' : 'gx-pos'}">${x.amount < 0 ? '−' : '+'}${money(Math.abs(x.amount), w.cur || 'EUR')}</span>`)).join('')}</div>` : '<p class="small muted">Sin movimientos.</p>';
}
function moveWallet(id, step) {
  const ws = wallets(), a = ws.findIndex((w) => w.id === id), b = a + step; if (a < 0 || b < 0 || b >= ws.length) return;
  ws.splice(b, 0, ws.splice(a, 1)[0]);
  ws.forEach((w, n) => { if (w.order !== n) store.put('wallets', { ...w, order: n }); });
}
// Para Objetivos y Proyectos: la misión unida a cada uno
globalThis.__erisLink = (link, name) => {
  if (!globalThis.__modOn?.('gastos')) return '';
  const l = store.all('wallets', (w) => w.link === link);
  if (!l.length) return `<p class="er-link">${btn('mi.new', `data-link="${esc(link)}" data-n="${esc(name)}"`, T('Crear una misión para esto', 'Ahorrar para esto'), 'ghost')}</p>`;
  return `<div class="er-link">${l.map((w) => `<a href="#/gastos/misiones"><span>${esc(misName(w.name))}${w.doneAt ? ' · conseguida' : ''}</span><b>${money(w.saved, w.cur || 'EUR')}${w.target ? ` de ${money(w.target, w.cur || 'EUR')}` : ''}</b></a>${w.target ? meter((w.saved / w.target) * 100, 'mis', misName(w.name)) : ''}`).join('')}</div>`;
};
// Un objetivo sin hitos avanza con su misión
globalThis.__erisPct = (link) => { const l = store.all('wallets', (w) => w.link === link && (w.target > 0 || w.doneAt)); return l.length ? Math.round(sum(l, (w) => (w.doneAt ? 100 : Math.min(100, (w.saved / w.target) * 100))) / l.length) : null; };

// ---------- La Estación: la misma pantalla que Compartido → Gastos ----------
const payRow = (x) => row(esc(x.name || 'Gasto'), [x.kind === 'settle' ? `${x.payer} ha saldado` : x.payer ? `Pagado por ${x.payer}` : '', x.method, x.date ? fmtShort(x.date) : '', x.kind === 'pay' && shareOf(x) && x.payer !== JOINT ? `tu parte: ${money(shareOf(x))}` : ''].filter(Boolean).map(esc).join(' · '), money(x.amount), { right: `<button type="button" class="icon-btn sm" data-act="gx.del" data-id="${esc(x.id)}" data-sid="${esc(x.sid)}" aria-label="Quitar ${esc(x.name || 'gasto')}">${svg('x')}</button>` });
const pendRow = (i) => row(esc(i.name), [i.due ? (STEP[i.p.rep] ? fmtShort(i.due) : `Día ${Number(i.due.slice(8, 10))}`) : 'Sin día', 'pendiente', i.p.with?.length ? `con ${i.p.with.join(', ')}` : ''].filter(Boolean).map(esc).join(' · '), money(i.unit), { act: `data-act="pay.edit" data-id="${esc(i.id)}"`, right: doneBtn(i) });
function sharedGroups() {
  const key = now(), groups = new Map(), last = new Set();
  const g = (sid, names) => { const k = sid || `n:${names.map(nk).sort().join('+')}`; if (!groups.has(k)) groups.set(k, { sid, names, pend: [], paid: [] }); return groups.get(k); };
  for (const x of allPays()) if ((x.month || x.date?.slice(0, 7)) === key && x.kind === 'pay') g(x.sid, uniqNames([x.payer, ...Object.keys(x.shares)])).paid.push(x);
  for (const i of allItems(key)) {
    if (!isShared(i.p) || !open(i) || (STEP[i.p.rep] && last.has(i.p.id))) continue; // de los semanales, solo el siguiente
    last.add(i.p.id);
    g(i.p.remote ? i.p.sid : writable().some((s) => s.sid === i.p.shareId) ? i.p.shareId : sidFor(i.p.with), i.p.with).pend.push(i);
  }
  return groups;
}
const groupBody = (gr) => `<div class="list">${gr.pend.map(pendRow).join('')}${gr.paid.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(payRow).join('')}</div>`;
const isHome = (sp) => !sp || spaces().length === 1 || homeShare().sid === sp.sid;
function homeBudget() {
  const key = now(), items = itemsOf('casa', key).filter((i) => !isShared(i.p) && !isShared(i.from)), lines = payLines(items.filter((i) => i.type !== 'income')), bs = budgetsOf('casa', key), loose = looseOf('casa', key).filter((e) => !payFor(e)), inc = items.filter((i) => i.type === 'income');
  if (!lines && !bs.length && !loose.length && !inc.length) return '';
  return `<section class="block"><h3 class="section-title">Presupuesto de casa</h3>${spaces().length ? '<p class="small muted">Esto lo llevas tú: la otra persona no lo ve.</p>' : ''}
    <div class="list">${inc.length ? incomeLines(inc) : ''}${lines}${bs.map(budgetCard).join('')}${loose.length ? loose.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map((e) => row(esc(e.note || catName(e.cat) || 'Gasto'), [e.date ? fmtShort(e.date) : '', catName(e.cat)].filter(Boolean).map(esc).join(' · '), money(e.amount), { act: `data-act="mv.edit" data-id="${esc(moveId(['casa', key, 'entry', e.id]))}"` })).join('') : ''}</div></section>`;
}
const HOME_MODE = [['parte', 'Mi parte de cada gasto'], ['cuenta', 'Lo que ingreso en la cuenta común'], ['nada', 'Nada: lo apunto yo aparte']], HOME_TXT = { parte: 'tu parte de cada gasto', cuenta: 'lo que ingresas en la cuenta común y tu parte de lo que se paga fuera de ella', nada: 'nada, lo apuntas tú aparte' };
function station(sp = null) {
  const key = now(), groups = sharedGroups(), mine = sum(houseOf(key), (x) => x.mine), gr = sp && groups.get(sp.sid), home = householdPeople().map(nk), names = isHome(sp) ? [...groups.values()].filter((x) => !x.sid && (!home.length || x.names.some((n) => home.includes(nk(n))))) : [];
  const own = globalThis.__modOn?.('gastos') !== false, mode = HOME_TXT[homeMode()] || HOME_TXT.parte;
  return `<div class="er-station">${eris() ? erHead(esc(stationName()), isTeam() ? `Vuestra base común · ${esc(crew().join(' y '))}` : 'Tu base, a tu ritmo') + erBase() : head(esc(stationName()), 'Gastos compartidos y de casa')}
${isTeam() ? `<section class="card er-msg">Cada aporte suma. Entre todos, ${T('la Estación', 'el hogar')} está a cubierto. 🤝</section>` : ''}
    ${own && isHome(sp) ? `<section class="card er-mine"><div><span>Tu parte este mes</span><b>${money(mine)}</b></div><p class="small muted">Se descuenta de tu ${fuelName()}: ${mode}. <button type="button" class="link" data-act="er.homemode">Cambiar</button></p></section>` : ''}
    ${gr ? `<section class="block"><h3 class="section-title">Gastos compartidos · ${monthName(key)}</h3>${groupBody(gr)}</section>` : ''}
    ${sp ? gx().moneyView(sp) : ''}
    ${names.map((x) => `<section class="block"><h3 class="section-title">Con ${esc(x.names.join(', ') || 'otras personas')}</h3>${groupBody(x)}</section>`).join('')}
    ${own && isHome(sp) ? homeBudget() : ''}</div>`;
}
let stSid = '';
function stationTab() {
  const sps = spaces(), sp = sps.find((s) => s.sid === (stSid || homeShare().sid)) || sps[0] || null, body = station(sp);
  return `${sps.length > 1 ? `<div class="chips er-sps">${sps.map((s) => `<button type="button" class="chip-btn ${s === sp ? 'on' : ''}" aria-pressed="${s === sp}" data-act="er.space" data-s="${s.sid}">${esc(gx().nameOf(s))}</button>`).join('')}</div>` : ''}${body}
    ${sp ? '' : `<section class="card"><h3>Compártela con otra persona</h3><p class="small muted">Creando un espacio veréis lo mismo en los dos móviles: gastos, cuenta común y ahorro.</p><div class="quick-row">${btn('sh.new', '', 'Crear un espacio', 'primary')}${btn('sh.join', '', 'Tengo un código')}</div></section>`}`;
}

// ---------- Gravedad: lo que tira de ti y lo que está en órbita ----------
function balances() {
  const mine = nk(me()), bal = new Map();
  const add2 = (name, v) => { const k = nk(name), b = bal.get(k) || { name, v: 0, items: [] }; b.v = r2(b.v + v); bal.set(k, b); return b; };
  if (!mine) return bal;
  for (const x of allPays()) {
    if (!x.payer || x.payer === JOINT) continue;
    if (nk(x.payer) === mine) { for (const [n, v] of Object.entries(x.shares)) if (nk(n) !== mine && v) add2(n, v).items.push({ x, v }); }
    else { const v = shareOf(x); if (v) add2(x.payer, -v).items.push({ x, v: -v }); }
  }
  return bal;
}
function debtCard(p) {
  const d = p.debt, i = itemsOf(p.scope, now()).find((x) => x.p?.id === p.id || x.from?.id === p.id), cuota = baseAmt(p, now()), k = cuota - interest(p), n = d.capital > 0 && k > 0 ? Math.ceil(d.capital / k) : 0;
  return `<section class="card er-debt"><div class="er-mis-top"><div><h3>${esc(p.name)}</h3><p class="small muted">${d.capital > 0 ? `Quedan ${money(d.capital)}` : 'Pagada del todo'}${d.interest ? ` · interés ${String(d.interest).replace('.', ',')} %` : ''}</p></div>${btn('er.planedit', `data-id="${esc(p.id)}"`, 'Cambiar', 'ghost')}</div>
    ${meter(d.start ? (eris() ? 1 - d.capital / d.start : d.capital / d.start) * 100 : 0, 'deu', `${p.name}: quedan ${money(d.capital)} de ${money(d.start)}`)}${eris() && d.start ? `<p class="small">${Math.round(Math.max(0, 1 - d.capital / d.start) * 100)}% escapado <span data-noemo>💪</span></p>` : ''}
    ${d.capital > 0 && p.offFrom && p.offFrom <= now() ? `<p class="small muted">Sin cuota en tu presupuesto.</p><div class="quick-row">${btn('er.debton', `data-id="${esc(p.id)}"`, 'Volver a poner la cuota')}</div>` : n ? `<p class="small muted">${n === 1 ? 'Te queda 1 cuota' : `Te quedan unas ${n} cuotas`}: ${n === 1 ? 'este es el último mes' : `hasta ${fmtMonth(addMonths(now(), n - (p.done?.[now()] ? 0 : 1))).toLowerCase()}`}.</p>` : ''}${i && d.start ? `<div class="list">${payLine([i])}</div>` : ''}</section>`;
}
function personCard(b) {
  return `<section class="card er-person"><div class="er-mis-top">${eris() && b.v > 0 ? erPlanet(b.name) : ''}<h3>${esc(b.name)}</h3><strong class="${b.v > 0 ? 'gx-pos' : b.v < 0 ? 'gx-neg' : 'muted'}">${b.v ? money(Math.abs(b.v)) : 'En paz'}</strong></div>
    <details class="er-more" data-er="bal-${esc(nk(b.name))}" ${openD[`bal-${nk(b.name)}`] ? 'open' : ''}><summary>De dónde sale (${b.items.length})</summary><div class="list">${b.items.slice().sort((p, q) => (q.x.date || '').localeCompare(p.x.date || '')).slice(0, 30).map(({ x, v }) => row(esc(x.kind === 'settle' ? 'Saldado' : x.name || 'Gasto'), `${x.date ? `${fmtShort(x.date)} · ` : ''}pagó ${esc(x.payer)}`, `${v > 0 ? '+' : '−'}${money(Math.abs(v))}`, { right: `<button type="button" class="icon-btn sm" data-act="gx.del" data-id="${esc(x.id)}" data-sid="${esc(x.sid)}" aria-label="Quitar">${svg('x')}</button>` })).join('')}</div></details>
    ${b.v ? `<div class="quick-row">${btn('gx.settle', `data-n="${esc(b.name)}"`, b.v > 0 ? 'Devuelto' : 'Ya se lo he pagado')}</div>` : ''}</section>`;
}
function gravView() {
  const debts = allPlans().filter((p) => p.debt).sort((a, b) => b.debt.capital - a.debt.capital), live = debts.filter((p) => p.debt.capital > 0), paid = debts.filter((p) => !(p.debt.capital > 0));
  const bal = [...balances().values()].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), owe = bal.filter((b) => b.v < 0), orb = bal.filter((b) => b.v > 0), even = bal.filter((b) => !b.v);
  const ask = me() ? '' : `<section class="card"><p>Para hacer las cuentas con otras personas necesito saber cómo te llamas.</p>${btn('gx.name', '', 'Poner mi nombre', 'primary')}</section>`;
  return `<section class="block">${eris() ? erHead('Gravedad', 'Lo que tira de ti, cada vez menos') + erHole() : head('Lo que debo', '', live.length || owe.length ? money(sum(live, (p) => p.debt.capital) - sum(owe, (b) => b.v)) : '')}
      <h3 class="section-title">${T('Financiando cohetes ajenos', 'Deudas')}</h3>${live.map(debtCard).join('') || '<p class="small muted">Sin deudas ni préstamos. Si tienes alguna, añádela con el botón +.</p>'}
      ${paid.length ? fold('paid', `Pagadas del todo (${paid.length})`, paid.map(debtCard).join('')) : ''}
      ${owe.length ? `<h3 class="section-title">A otras personas</h3>${owe.map(personCard).join('')}` : ''}</section>
    <section class="block">${head(T('En órbita', 'Me deben'), 'Lo que te deben y va a volver', orb.length ? money(sum(orb, (b) => b.v)) : '')}${ask}${orb.map(personCard).join('') || (me() ? '<p class="small muted">Nadie te debe nada ahora mismo.</p>' : '')}</section>
    ${even.length ? fold('even', `En paz (${even.length})`, even.map(personCard).join('')) : ''}`;
}
function settleSheet(b) {
  const back = b.v > 0, v = Math.abs(b.v);
  // Lo apuntado a mano nunca se restó de tu dinero; lo que viene de un gasto compartido, sí
  const linked = new Set(['months', 'monthsCasa'].flatMap((c) => store.all(c).flatMap((m) => (m.variable || []).flatMap((x) => (x.entries || []).map((e) => payFor(e)?.id))))), hand = b.items.some(({ x }) => x.kind === 'pay' && (x.hand || (!x.planId && !x.sid && !linked.has(x.id))));
  openSheet({
    title: back ? `${b.name} te lo devuelve` : `Pagas a ${b.name}`, submit: back ? 'Devuelto' : 'Pagado', size: 'compact',
    body: `${eurField('Importe (€)', 'amount', v, 'required')}<label class="check-line"><input type="checkbox" name="log" value="1" ${hand ? 'checked' : ''}> <span>${back ? `Sumarlo a mis ingresos en ${T('la Bitácora', 'Movimientos')}` : `Apuntarlo como gasto en ${T('la Bitácora', 'Movimientos')}`}</span></label>
      <small class="hint">${back ? 'Déjalo sin marcar si solo apuntaste tu parte del gasto.' : 'Déjalo sin marcar si tu parte del gasto ya estaba apuntada.'}</small>`,
    onSubmit(o) {
      const a = euros(o.amount); if (!(a > 0)) return bad('Falta el importe.');
      const debtor = back ? b.name : me(), creditor = back ? me() : b.name, key = now();
      putPay({ kind: 'settle', name: 'Saldado', amount: a, date: today(), payer: debtor, method: '', shares: { [creditor]: a } }, sidFor([b.name]));
      if (o.log && back) { const m = mrec('personal', key); putMonth('personal', { ...m, income: [...m.income, { id: uid(), name: `Devuelto: ${b.name}`, amount: a, date: today(), once: true }] }); }
      else if (o.log) addEntry('personal', key, '', { id: uid(), amount: a, note: `Pago a ${b.name}`, date: today(), src: 'cuenta', cat: 'otros', method: '', grp: 'deu' });
      toast(a >= v ? `En paz con ${b.name}.` : 'Apuntado.', { emoji: '🤝' });
      store.emit({ ui: true });
      return true;
    },
  });
}

// ---------- La pantalla ----------
const tabBar = (tab) => `<div class="ag-modes gx-tabs gx-six">${tabs(TABS().map(([id, label]) => ({ id, label })), tab, 'er.tab')}</div>`;
function render({ params = [] }) {
  let [tab, key] = params;
  if (isMonth(tab)) [tab, key] = ['control', tab];
  if (!TABS().some(([id]) => id === tab)) tab = 'control';
  if (!isMonth(key)) key = now();
  if (key > lastKey()) key = lastKey();
  const body = { control: () => controlView(key), bitacora: () => bitacoraView(key), radar: radarView, misiones: misView, estacion: stationTab, gravedad: gravView }[tab]();
  if (eris()) {
    // Sus apartados, arriba, bajo el título: abajo está siempre el menú general de la app
    return `<div class="er" data-tab="${tab}">${body.replace('</header>', () => `</header>${tabBar(tab)}`)}</div>`;
  }
  return `<header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('gastos')} ${appName()}</h1>${eris() ? '<p class="small muted er-slogan">Exploración Responsable hacia la Independencia y la Sostenibilidad</p>' : ''}</div></header>
    ${tabBar(tab)}<div class="er" data-tab="${tab}">${body}</div>`;
}
m_views_money.default.render = render;
Object.defineProperty(m_views_money.default, 'title', { get: appName });

// =====================================================================
// ACCIONES
// =====================================================================
// Cambiar de pestaña no llena el «Atrás»: vuelve directo a donde estabas
const go = (h) => { if (location.hash === h) store.emit({ ui: true }); else location.replace(h); };
const budgetFrom = (id) => { const [sc, key, bid] = String(id).split('~').map(decodeURIComponent); return budgetsOf(sc, key).find((b) => b.id === bid); };
const withItem = (el, f) => { const i = findItem(el.dataset.id); if (i) f(i); else store.emit({ ui: true }); };
reg({
  'fd.ok'() { const v = fundDue(); if (!v) return; const undo = undoable(() => fundPut(v, now())); toast(`${money(v)} apartados ✨`, { undo }); },
  'fd.undo'() { const undo = undoable(() => store.setSettings({ erisReserve: reserves().filter((a) => !(a.b && a.m === now())) })); toast('Vuelve a este mes.', { undo }); },
  'fd.skip'() { const undo = undoable(fundSkip); toast('Sin problema. Se reparte entre los meses que quedan.', { undo }); },
  'fd.other'() { fundOther(); },
  'fd.pick'() { fundPick(); },
  'fd.new'() { planForm('fixed', null, { rep: '12' }); },
  'fd.spread'() { const undo = undoable(() => { const l = looseKeys(), v = r2(sum(l, ([, x]) => x)), put = fundPut(Math.min(v, r2(sum(fundRows(), (y) => y.left))), ''); let rest = put; const t = uid(); store.setSettings({ erisReserve: [...reserves(), ...l.flatMap(([key, x]) => { const [p, k] = key.split('|'), q = Math.min(rest, x); rest = r2(rest - q); return q > 0 ? [{ p, k, m: '', v: -q, name: '', b: 1, t }] : []; })] }); }); toast('Repartido, empezando por el más cercano.', { emoji: '✨', undo }); },
  'fd.free'() { const v = fundLoose(), undo = undoable(() => fundPull(v, now())); toast(`${money(v)} de vuelta a ${monthName(now())}.`, { undo }); },
  'bi.sc'(el) { logSc = el.dataset.v; store.emit({ ui: true }); },
  'er.go'(el) { go(el.dataset.h); },
  'er.tab'(el) { go(`#/gastos/${el.dataset.v}`); },
  'er.reviewed'() { store.setSettings({ erisReviewed: now() }); toast(`Presupuesto de ${monthName(now())} confirmado.`, { emoji: '✅' }); },
  'er.autook'() { store.setSettings({ erisAutoOk: true }); },
  'er.auto'() {
    const l = allPlans().filter((p) => p.auto), type = { income: 'ingreso', fixed: 'pago', variable: 'presupuesto', savings: 'ahorro' };
    openSheet({
      title: '¿Qué se repite cada mes?', submit: 'Guardar',
      body: `<p class="small muted">Desmarca lo que era solo de este mes. Lo apuntado hasta ahora no cambia.</p><div class="list">${l.map((p) => `<label class="row check-row"><input type="checkbox" name="keep[]" value="${esc(p.id)}" checked><span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-meta">${type[p.type]}${p.day ? ` · día ${p.day}` : ''}${p.scope === 'casa' ? ` · ${esc(T('la Estación', homeName()))}` : ''}</span></span><span class="amount">${money(p.amount)}</span></label>`).join('')}</div>`,
      onSubmit(o) { const keep = new Set(o.keep || []); l.filter((p) => !keep.has(p.id)).forEach((p) => store.put('plan', { ...p, state: 'dropped' })); store.setSettings({ erisAutoOk: true }); toast('Guardado.'); return true; },
    });
  },
  'er.replan': () => replanSheet(),
  'er.debton'(el) { const p = store.get('plan', el.dataset.id); if (p) { store.put('plan', { ...p, offFrom: '' }); toast('La cuota vuelve a tu presupuesto.', { undo: () => store.put('plan', p) }); } },
  'er.pull'(el) { pullSheet(el.dataset.k || now()); },
  'left.use'() { leftUse(); },
  'left.mis'() { leftSheet(); },
  'left.no'() { const l = leftInfo(); if (l) { const undo = undoable(() => leftDone(l.key, 'no')); toast('Vale, se queda como está.', { undo }); } },
  'wipe.month'() { wipeSheet('mes'); },
  'wipe.plan'() { wipeSheet('plan'); },
  'er.hangar'() { hangarForm(); },
  'sim.open'(el) { provForm(el?.dataset?.k || addMonths(now(), 1)); },
  'ap.ok'(el) { reserveSet(el.dataset.id, true); },
  'ap.no'(el) { reserveSet(el.dataset.id, false); },
  'ap.undo'(el) { const o = reserveOffers().find((x) => x.i.id === el.dataset.id); if (o) store.setSettings({ erisReserve: reserves().filter((a) => !(a.p === o.i.p.id && a.k === o.i.key && a.m === now())) }); },
  'er.avatars'() { avatarForm(); },
  'er.crew'(el) { store.setSettings({ erisCrew: el.value.trim() }); reopen(); },
  'an.edit'(el) { annualForm(annuals().find((a) => a.id === el.dataset.id)); },
  'er.apply'(el) { const x = impacts().find((y) => y.i.id === el.dataset.id); if (!x) return; const snap = store.snapshot('months', now()); setBudgets('personal', now(), proposal(x.need).map(([b, v]) => [b.id, v])); toast('Presupuestos ajustados para este mes.', { emoji: '⚖️', undo: () => (snap ? store.restore('months', snap) : putMonth('personal', emptyMonth(now()))) }); },
  'er.manual'(el) { withItem(el, manualSheet); },
  'er.planedit'(el) { const p = store.get('plan', el.dataset.id); if (p) editPlan(p); },
  'er.space'(el) { stSid = el.dataset.s; store.emit({ ui: true }); },
  'er.homemode'() {
    openSheet({ title: '¿Qué resta de mi dinero?', submit: 'Guardar', body: `<p class="small muted">Elige cómo pagáis lo de casa, para que tu ${fuelName()} cuadre.</p>${chips('mode', HOME_MODE.map(([v, l]) => ({ v, l })), homeMode())}`, onSubmit(o) { store.setSettings({ erisHome: o.mode || 'parte' }); return true; } });
  },
  'pay.ok'(el) { payOk(el.dataset.id); },
  'pay.edit'(el) { editItem(el.dataset.id); },
  'pay.skip'(el) { withItem(el, (i) => skipItem(i)); },
  'pay.unskip'(el) { withItem(el, (i) => skipItem(i, false)); },
  'pay.later'(el) { withItem(el, laterItem); },
  'pay.undo'(el) {
    withItem(el, (i) => confirmSheet(`«${i.name}» vuelve a estar pendiente y se quita de ${T('la Bitácora', 'Movimientos')}.`, { ok: 'Desmarcar', title: '¿No estaba hecho?' }).then((ok) => { const y = ok && findItem(i.id); if (y) undoItem(y); }));
  },
  // «No»: qué ha pasado con ese pago
  'pay.no'(el) {
    withItem(el, (i) => openSheet({
      title: i.name, body: `<p class="lead">${i.type === 'income' ? 'No ha entrado' : 'No se ha hecho'}. ¿Qué hacemos?</p><div class="stack"><button type="button" class="btn soft" data-act="no.skip">${isOnce(i) ? 'Pasarlo al mes que viene' : STEP[i.p?.rep] ? 'Esta vez no cuenta' : 'Este mes no cuenta'}</button>${i.p?.remote ? '' : `<button type="button" class="btn soft" data-act="no.edit">Cambiar el importe o el día</button><button type="button" class="btn ghost danger-text" data-act="no.gone">Ya no lo tengo</button>`}</div>`,
      onAction(act) {
        if (act === 'no.skip') { closeSheet(); if (isOnce(i)) laterItem(i); else skipItem(i); return true; }
        if (act === 'no.edit') { closeSheet(); setTimeout(() => editItem(i.id), 60); return true; }
        if (act === 'no.gone') { closeSheet(); if (i.p) dropPlan(i.p); else { const m = mrec(i.sc, i.key); putMonth(i.sc, { ...m, [i.type]: m[i.type].filter((x) => x.id !== i.open?.id) }); toast('Quitado.', { emoji: '👌' }); } return true; }
        return false;
      },
    }));
  },
  'bd.edit'(el) { const b = budgetFrom(el.dataset.id); if (b) budgetForm(b); },
  'bd.gone'(el) { const b = budgetFrom(el.dataset.id); if (b) removeCard(b); },
  'bd.recalc'(el) { const b = budgetFrom(el.dataset.id); if (!b) return; const snap = store.snapshot(coll(b.sc), b.key); if (recalc(b.sc, b.key, b.id)) toast('Reajustado entre los demás presupuestos.', { emoji: '⚖️', undo: () => store.restore(coll(b.sc), snap) }); else toast('No queda margen en los otros presupuestos.'); },
  'bd.fuel'(el) { const b = budgetFrom(el.dataset.id); if (b) { setBudgets(b.sc, b.key, [[b.id, b.spent]]); toast(`Cubierto con ${fuelName()}. Todo en orden ✨`); } },
  'bd.over'(el) { const b = budgetFrom(el.dataset.id); if (b) overSheet(b.sc, b.key, b.id); },
  'mv.edit'(el) { moveForm(el.dataset.id); },
  // Dos toques para borrar, sin ventanas de por medio
  'mv.del'(el) { if (!el.dataset.sure) { el.dataset.sure = '1'; el.classList.add('er-sure'); el.textContent = '¿Borrar?'; setTimeout(() => { if (el.isConnected && el.dataset.sure) { delete el.dataset.sure; el.classList.remove('er-sure'); el.innerHTML = svg('x'); } }, 4000); return; } delMove(el.dataset.id); },
  'mi.new'(el) { missionForm(null, { link: el?.dataset?.link || '', name: el?.dataset?.n || '' }); },
  'mi.from'(el) { const p = store.get('plan', el.dataset.id); if (p) missionForm(null, { name: p.name, plan: p }); },
  'mi.edit'(el) { const w = store.get('wallets', el.dataset.id); if (w) missionForm(w); },
  'mi.give'(el) { const w = store.get('wallets', el.dataset.id); if (w) giveSheet(w); },
  'mi.log'(el) { const w = store.get('wallets', el.dataset.id); if (w) openSheet({ title: misName(w.name), body: logRows(w) }); },
  'mi.up'(el) { moveWallet(el.dataset.id, -1); },
  'mi.down'(el) { moveWallet(el.dataset.id, 1); },
  'mi.arch'(el) { const w = store.get('wallets', el.dataset.id); if (!w) return; store.put('wallets', { ...w, doneAt: today() }); toast(T(`¡Misión cumplida! ${misName(w.name)} pasa al archivo.`, `¡Conseguido! ${w.name} pasa a tus metas conseguidas.`), { emoji: '✨', undo: () => store.put('wallets', w) }); },
  'mi.back'(el) { const w = store.get('wallets', el.dataset.id); if (w) { const { doneAt, ...rest } = w; store.put('wallets', { ...rest, deadline: w.deadline && deadDay(w) <= today() ? '' : w.deadline }); toast('Recuperada.', { emoji: '🌙' }); } },
  'mi.snooze'(el) { const w = store.get('wallets', el.dataset.id); if (!w) return; store.put('wallets', { ...w, review: true, deadline: nextMonthDay(), snooze: nextMonthDay() }); toast('Te lo pregunto en un mes.', { emoji: '📅', undo: () => store.put('wallets', w) }); },
  'mi.sarch'(el) { const { s, g } = el.dataset, x = gx().goalsOf(s).find((y) => y.id === g); if (x) { gx().putMoney(s, 'goal', g, { ...x, done: today() }); setQuota(`sh~${s}~${g}`, x.name, 0); toast(T('¡Misión cumplida entre todos!', '¡Conseguido entre todos!'), { emoji: '✨' }); } },
  'mi.ssnooze'(el) { const { s, g } = el.dataset, x = gx().goalsOf(s).find((y) => y.id === g); if (x) gx().putMoney(s, 'goal', g, { ...x, review: true, deadline: nextMonthDay(), snooze: nextMonthDay() }); },
  'st.year'(el) { statYear = el.dataset.y; store.emit({ ui: true }); },
  'st.sc'(el) { statSc = el.dataset.v; store.emit({ ui: true }); },
  'sp.add': () => add('gasto'),
});
const nextMonthDay = () => { const k = addMonths(now(), 1); return `${k}-${pad2(Math.min(Number(today().slice(8, 10)), daysInMonth(k)))}`; };

// ---------- Cuentas con otras personas ----------
const reopen = () => globalThis.__reopenSet('gastos');
const saveHome = (ch) => store.setSettings({ homeShare: { ...homeShare(), ...ch } });
reg({
  'gx.planwith'(el) {
    const p = store.get('plan', el.dataset.id), n = el.dataset.n, has = (p.with || []).some((w) => nk(w) === nk(n)), list = has ? p.with.filter((w) => nk(w) !== nk(n)) : [...(p.with || []), n];
    if (list.length && !me()) toast('Pon tu nombre arriba para que las cuentas salgan bien.');
    store.put('plan', { ...p, with: list, shareId: sidFor(list), split: p.split || 'half', vals: p.vals || {} });
    el.classList.toggle('on', !has); el.setAttribute('aria-pressed', String(!has));
  },
  async 'gx.del'(el) {
    const x = allPays().find((y) => y.id === el.dataset.id), i = x?.planId ? findItem(`p~${x.planId}~${x.due || x.month}`) : null;
    const mine = x && ['months', 'monthsCasa'].some((c) => store.all(c).some((m) => (m.variable || []).some((v) => (v.entries || []).some((e) => payFor(e)?.id === x.id))));
    if (!(await confirmSheet(`Se quita de las cuentas compartidas${i ? ' y el pago vuelve a estar pendiente' : ''}.${mine ? ` En ${T('la Bitácora', 'Movimientos')} sigue apuntado; si sobra, bórralo allí.` : ''}`, { ok: 'Quitar', danger: true, title: '¿Quitar este apunte?' }))) return;
    if (i?.pay && (i.paid.length || !i.p?.remote)) undoItem(i); else delPay(el.dataset.id, el.dataset.sid);
    store.emit({ ui: true });
  },
  'gx.name'() { askName(() => store.emit({ ui: true })); },
  'gx.settle'(el) { const b = balances().get(nk(el.dataset.n)); if (b?.v) settleSheet(b); },
});

// ---------- Categorías ----------
function catManager() {
  const rows = catList().map((c) => { const own = !DEF_CATS.some((d) => d[0] === c.id); return row(`<span style="color:${esc(c.color)}">●</span> ${esc(c.emoji)} ${esc(c.name)}`, `Cuenta en ${esc(GRP()[catGrp(c.id)][0])}`, '', { act: `data-act="cat.open" data-id="${c.id}"`, right: own ? `<button type="button" class="icon-btn sm" data-act="cat.rm" data-id="${c.id}" aria-label="Borrar ${esc(c.name)}">${svg('trash')}</button>` : '' }); }).join('');
  openSheet({
    title: 'Categorías', body: `<div data-catman>${catBox()}</div><div class="list">${rows}</div><p class="small muted">Toca una para cambiar su color o dónde cuenta. Solo se pueden borrar las que has creado tú.</p>`,
    onAction(act, el) {
      if (act === 'cat.open') { catEditor(el.dataset.id); return true; }
      if (act === 'cat.rm') { store.del('cats', el.dataset.id); closeSheet(); setTimeout(catManager, 60); return true; }
      return false;
    },
  });
}
function catEditor(id) {
  const c = catList().find((x) => x.id === id), own = !DEF_CATS.some((d) => d[0] === id); if (!c) return;
  openSheet({
    title: 'Categoría',
    body: `${field('Nombre', inp('name', c.name, 'required'))}<div class="grid2">${field('Emoji', inp('emoji', c.emoji, 'maxlength="4"'))}${field('Color', `<input type="color" name="color" value="${esc(c.color)}">`)}</div>${grpChips(catGrp(id), ['sv', 'art', 'esc'])}`,
    footer: own ? '<button type="button" class="btn ghost danger-text" data-act="cat.gone">Quitar</button>' : '',
    onAction(act) { if (act === 'cat.gone') { store.del('cats', id); closeSheet(); return true; } return false; },
    onSubmit(o) { if (!o.name) return false; store.put('cats', { ...(store.get('cats', id) || {}), id, name: o.name, emoji: o.emoji || '🏷️', color: o.color || c.color, grp: o.grp || catGrp(id) }); return true; },
  });
}
reg({
  'cat.quick'(el) {
    const box = el.closest('.cat-new'), name = box.querySelector('[data-cn]').value.replace(/[<>"`]/g, '').trim().slice(0, 30);
    if (!name) { toast('Escribe el nombre de la categoría.'); return; }
    const emoji = box.querySelector('[data-ce]').value.replace(/[<>"`]/g, '').trim() || '🏷️';
    let c = catList().find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!c) { c = { id: uid(), name, emoji, color: CAT_COLORS[store.all('cats').length % CAT_COLORS.length] }; store.put('cats', c); }
    const sel = el.closest('.field')?.querySelector('select');
    if (sel) {
      if (![...sel.options].some((o) => o.value === c.id)) sel.add(new Option(`${c.emoji} ${c.name}`, c.id));
      sel.value = c.id;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      box.querySelector('[data-cn]').value = ''; box.querySelector('[data-ce]').value = '';
      const d = el.closest('details'); if (d) d.open = false;
    } else if (el.closest('[data-catman]')) { closeSheet(); setTimeout(catManager, 60); }
    else reopen();
    toast('Categoría añadida.', { emoji: c.emoji });
  },
  'cat.edit'(el) { catEditor(el.dataset.id); },
  'cat.new': () => catManager(),
});

// ---------- Borrar meses y presupuestos ----------
// Todo pasa por affected(): lo que se enseña antes de borrar es exactamente lo que se borra
const stays = (p) => !!p && (p.type === 'savings' || !!p.debt || isShared(p)); // en el mes actual, esto no se toca
const notedIn = (p, key) => itemsOf(p.scope, key).filter((i) => i.p?.id === p.id && (i.n > 0 || i.pay));
const pendIn = (p, key) => itemsOf(p.scope, key).filter((i) => i.p?.id === p.id && open(i));
function affected(kind, key) {
  const cur = now();
  return allPlans().filter((p) => {
    if (kind === 'mes') return activeIn(p, key) && !(key === cur && stays(p));
    if (kind === 'plan') return activeIn(p, key) && !isOff(p, key) && !(key === cur && notedIn(p, cur).length && !pendIn(p, cur).length);
    // «Todos»: lo que ya terminó no cuenta, y lo suelto que ya está hecho se queda como está
    if (p.rep === 'una' && p.date) { const k = periodOf(p.date, p.scope); return k >= cur && !isOff(p, k) && !(k === cur && notedIn(p, cur).length); }
    return !(p.end && periodOf(p.end, p.scope) < cur) && !(p.offFrom && p.offFrom <= cur);
  });
}
// Lo apuntado que se queda al borrar el mes actual: misiones, deudas y gastos compartidos
function keptOf(sc, m) {
  return { ...m,
    income: (m.income || []).filter((x) => x.pull || /^Devuelto: /.test(x.name || '')),
    fixed: (m.fixed || []).filter((x) => x.cap != null || stays(planOf(x, sc, 'fixed'))),
    savings: m.savings || [],
    variable: (m.variable || []).flatMap((v) => {
      if (!v.loose && stays(planOf(v, sc, 'variable'))) return [v];
      const entries = (v.entries || []).filter((e) => payFor(e) || e.grp === 'deu');
      return entries.length ? [{ ...v, ...(v.loose ? {} : { planId: v.planId || 'x', budget: 0 }), entries }] : [];
    }) };
}
const isBare = (m) => !['income', 'fixed', 'savings'].some((k) => m[k]?.length) && !(m.variable || []).some((v) => v.entries?.length);
// Lo que estaba apartado para un pago que se quita vuelve a tu dinero de este mes
function freeReserves(hit) {
  const out = reserves().filter(hit); if (!out.length) return;
  const back = out.filter((a) => a.v > 0 && a.m < now()), m = mrec('personal', now());
  store.setSettings({ erisReserve: reserves().filter((a) => !hit(a)) });
  if (back.length) putMonth('personal', { ...m, income: [...m.income, ...[...new Set(back.map((a) => a.name))].map((n) => ({ id: uid(), name: `Apartado para ${n}`, amount: r2(sum(back.filter((a) => a.name === n), (a) => a.v)), date: today(), once: true }))] });
}
const inMonth = (k, key, sc) => k === key || (k.length === 10 && periodOf(k, sc) === key);
const without = (o, key, sc) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !inMonth(k, key, sc)));
const offIn = (p, key) => ({ ...p, off: { ...(p.off || {}), [key]: true }, ...(p.prov?.m ? { prov: { ...p.prov, m: without(p.prov.m, key, p.scope) } } : {}) });
function wipeMonth(key) {
  const cur = key === now(), list = affected('mes', key), ids = new Set(list.map((p) => p.id));
  const kept = ['personal', 'casa'].map((sc) => { const m = store.get(coll(sc), key); return [sc, m, m && cur ? keptOf(sc, m) : null]; });
  list.forEach((p) => store.put('plan', { ...offIn(p, key), done: without(p.done, key, p.scope), skip: without(p.skip, key, p.scope), cnt: without(p.cnt, key, p.scope) }));
  for (const [sc, m, k] of kept) if (m) { if (k && !isBare(k)) putMonth(sc, k); else store.del(coll(sc), key); }
  if (key < now()) store.setSettings({ erisWiped: { ...(store.settings.erisWiped || {}), [key]: 1 } });
  else freeReserves((a) => a.k === key && ids.has(a.p));
}
// Lo ya apuntado se queda. Deudas y misiones conservan su saldo: solo dejan de salir sus cuotas
function wipePlanned(key, all) {
  const cur = now(), list = affected(all ? 'todos' : 'plan', key), ids = new Set(list.map((p) => p.id)), notes = new Map(list.map((p) => [p.id, [notedIn(p, cur).length, pendIn(p, cur).map((i) => i.k)]]));
  const skipRest = (p) => ({ ...p, skip: { ...(p.skip || {}), ...Object.fromEntries(notes.get(p.id)[1].map((k) => [k, true])) } });
  for (const p of list) {
    const noted = notes.get(p.id)[0];
    if (!all) store.put('plan', key === cur && noted ? skipRest(p) : offIn(p, key));
    else if (p.debt) store.put('plan', { ...p, offFrom: cur, prov: null });
    else if (isShared(p) && noted) store.put('plan', { ...skipRest(p), offFrom: addMonths(cur, 1), closed: true, prov: null });
    else { store.put('plan', { ...p, state: 'dropped' }); syncEndTask({ ...p, state: 'dropped' }); }
  }
  for (const sc of ['personal', 'casa']) for (const m of store.all(coll(sc), (x) => (all ? x.id >= cur : x.id === key))) {
    putMonth(sc, { ...m, fixed: (m.fixed || []).filter((x) => x.paid), variable: (m.variable || []).flatMap((v) => (v.loose ? [v] : v.entries?.length ? [{ ...v, planId: v.planId || 'x' }] : [])) });
  }
  freeReserves((a) => ids.has(a.p) && (all ? a.k >= cur : a.k === key));
  if (all && annuals().length) store.setSettings({ erisAnnual: [] });
}
// Qué se borra y qué se queda, contado en claro
function wipeInfo(kind, key) {
  const cur = key === now(), all = kind === 'todos', list = affected(kind, key), out = [], stay = [];
  if (kind === 'mes') {
    let ni = 0, vi = 0, no = 0, vo = 0;
    for (const sc of ['personal', 'casa']) {
      const m = store.get(coll(sc), key); if (!m) continue;
      const k = cur ? keptOf(sc, m) : emptyMonth(key), miss = (t) => (m[t] || []).filter((x) => !k[t].includes(x) && (t !== 'fixed' || x.paid)), es = (x) => (x.variable || []).flatMap((v) => v.entries || []), ke = new Set(es(k).map((e) => e.id));
      for (const x of miss('income')) { ni++; vi += Number(x.amount) || 0; }
      for (const x of [...miss('fixed'), ...miss('savings'), ...es(m).filter((e) => !ke.has(e.id))]) { no++; vo += Number(x.amount) || 0; }
    }
    if (ni) out.push(`${plural(ni, 'ingreso apuntado', 'ingresos apuntados')}: ${money(vi)}`);
    if (no) out.push(`${plural(no, 'gasto o pago apuntado', 'gastos y pagos apuntados')}: ${money(vo)}`);
  }
  const names = (l) => esc(l.slice(0, 6).map((p) => (p.type === 'savings' ? misName(p.name) : p.name)).join(', ')) + (l.length > 6 ? ` y ${l.length - 6} más` : '');
  for (const [t, one, many] of [['income', 'ingreso previsto', 'ingresos previstos'], ['fixed', 'pago previsto', 'pagos previstos'], ['variable', 'presupuesto', 'presupuestos'], ['savings', T('aportación a misiones', 'aportación al ahorro'), T('aportaciones a misiones', 'aportaciones al ahorro')]]) {
    const l = list.filter((p) => p.type === t && !(kind === 'mes' && notedIn(p, key).length)); if (l.length) out.push(`${plural(l.length, one, many)}: ${names(l)}`);
  }
  if (all && annuals().length) out.push(`${plural(annuals().length, 'presupuesto anual', 'presupuestos anuales')}: ${names(annuals())}`);
  if (!out.length) return null;
  if (kind === 'mes' && cur) stay.push(`Aportaciones a ${T('misiones', 'tu ahorro')}, deudas y gastos compartidos de este mes`);
  else if (kind !== 'mes') stay.push('Lo que ya has apuntado');
  stay.push(`El dinero guardado en ${T('tus misiones', 'tu ahorro')} y lo que queda de tus deudas`);
  if (kind === 'mes' && !cur) stay.push('Las cuentas con otras personas');
  if (all) stay.push('Los meses anteriores');
  const shared = all ? list.filter((p) => isShared(p) && p.shareId && p.type === 'fixed') : [];
  const after = all ? `Nada volverá a salir solo en los meses siguientes.${shared.length ? ` También dejará de salirle a quien lo compartes: ${names(shared)}.` : ''}` : key >= now() ? 'Los demás meses no cambian: lo que se repite vuelve a salir en el siguiente.' : 'Los demás meses no cambian.';
  return { out, stay, after };
}
const wipeName = (kind, key) => (kind === 'todos' ? `todo lo previsto desde ${monthName(now())}` : kind === 'mes' ? `${fmtMonth(key).toLowerCase()} entero` : `lo previsto de ${fmtMonth(key).toLowerCase()}`);
const wipeList = (i) => `<p class="label">Se borra</p><ul class="wipe-l">${i.out.map((x) => `<li>${x}</li>`).join('')}</ul><p class="label">Se queda</p><ul class="wipe-l">${i.stay.map((x) => `<li>${x}</li>`).join('')}</ul><p class="small muted">${i.after}</p>`;
function wipeSheet(mode) {
  const cur = now(), ahead = Array.from({ length: 13 }, (_, n) => addMonths(cur, n));
  const past = mode === 'mes' ? [...new Set(['months', 'monthsCasa'].flatMap((c) => store.all(c).map((m) => m.id)))].filter((k) => isMonth(k) && k < cur).sort().reverse() : [];
  const opts = [...ahead, ...past].filter((k) => wipeInfo(mode, k)).map((k) => [k, fmtMonth(k)]);
  if (mode === 'plan' && wipeInfo('todos', cur)) opts.push(['todos', `Todos, de ${monthName(cur)} en adelante`]);
  const title = mode === 'mes' ? 'Borrar un mes completo' : 'Borrar presupuestos', no = '<button type="button" class="btn ghost" data-act="sheet.close">Cancelar</button>';
  if (!opts.length) { openSheet({ title, body: '<p>No hay nada que borrar.</p>' }); return; }
  let pick = opts[0][0];
  const what = () => (pick === 'todos' ? ['todos', cur] : [mode, pick]);
  openSheet({
    title, body: `${field('¿Cuál?', `<select name="m">${optList(opts, pick)}</select>`)}<div data-info></div>`, footer: `${no}<button type="button" class="btn danger" data-act="wipe.next">Borrar…</button>`,
    onOpen(form) { const draw = () => { pick = form.elements.m.value; form.querySelector('[data-info]').innerHTML = wipeList(wipeInfo(...what())); }; form.elements.m.addEventListener('change', draw); draw(); },
    onAction(act) { if (act !== 'wipe.next') return false; closeSheet(); setTimeout(() => sure(...what()), 60); return true; },
  });
}
// La confirmación. «Todos» se pregunta dos veces
function sure(kind, key, again = false) {
  const info = wipeInfo(kind, key); if (!info) return;
  openSheet({
    title: again ? 'Última comprobación' : '¿Seguro que quieres borrarlo?',
    body: `<p class="lead">Vas a borrar ${wipeName(kind, key)}.</p>${again ? '<p>Es todo lo que tienes preparado: ingresos, pagos, presupuestos y aportaciones.</p>' : wipeList(info)}`,
    footer: `<button type="button" class="btn ghost" data-act="sheet.close">No, dejarlo</button><button type="button" class="btn danger" data-act="wipe.yes">${kind === 'todos' && !again ? 'Sí, seguir' : 'Sí, borrar'}</button>`,
    onAction(act) {
      if (act !== 'wipe.yes') return false;
      closeSheet();
      if (kind === 'todos' && !again) { setTimeout(() => sure(kind, key, true), 60); return true; }
      const undo = undoable(() => (kind === 'mes' ? wipeMonth(key) : wipePlanned(key, kind === 'todos')));
      store.emit({ ui: true });
      toast(`Borrado: ${wipeName(kind, key)}.`, { emoji: '🗑️', undo, ms: 12000 });
      return true;
    },
  });
}

// ---------- Ajustes ----------
const setToggle = (change, on, label, hint) => `<label class="toggle"><input type="checkbox" data-change="${change}" ${on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">${label}<small>${hint}</small></span></label>`;
globalThis.__gastosSet = () => {
  const hs = homeShare(), mem2 = members(), sec = globalThis.__setSec;
  const options = [...mem2.map((m) => ({ v: `${m.sid}|${m.name}`, l: `${m.name} (${m.space})` })), ...spaces().filter((s) => !mem2.some((m) => m.sid === s.sid)).map((s) => ({ v: `${s.sid}|${gx().nameOf(s)}`, l: gx().nameOf(s) }))];
  const names = hs.names || [], count = globalThis.__gxCount ?? names.length, people = knownPeople(), known = uniqNames([...mem2.map((m) => m.name), ...people]);
  const homePlans = allPlans().filter((p) => !p.closed && (p.type === 'fixed' || p.type === 'variable') && p.scope === 'casa');
  const days = (cur) => optList(Array.from({ length: 31 }, (_, i) => [i + 1, `Día ${i + 1}`]), cur);
  const range = (sc) => `Ahora: ${monthName(periodOf(today(), sc))}, del ${fmtShort(startOf(periodOf(today(), sc), sc))} al ${fmtShort(lastDay(periodOf(today(), sc), sc))}.`;
  return sec('Cuándo empieza tu mes', field('Tu mes', `<select data-change="er.start">${days(startDayOf('personal'))}</select>`, range('personal')) + field(`El mes de ${T('la Estación', 'casa')}`, `<select data-change="er.startcasa">${days(startDayOf('casa'))}</select>`, range('casa')) + '<small class="hint">Lo que ya tenías apuntado se queda en el mes donde está.</small>')
  + sec('Tema', `<p class="small muted">La temática (clásica o espacial) se elige en Personalización › Apariencia.</p>` + setToggle('eris.radar', radarOn(), T('En ruta (próximos pagos)', 'Próximos pagos'), 'Su pestaña, y el impacto de cada pago'))
    + sec('Recordatorio de los pagos de cada mes', `<div class="ag-modes gx-tabs gx-two">${tabs([{ id: 'dia', label: 'El día del cargo' }, { id: 'semana', label: 'Semanal' }, { id: 'quincena', label: 'Quincenal' }, { id: 'mes', label: 'Mensual' }], get('moneyFreq', 'dia'), 'er.freq')}</div><small class="hint">Cuándo salen en Avisos. Los pagos sueltos, semanales y quincenales salen siempre en su día, y los diarios se quedan fijos.</small>`)
    + sec(fundName(), setToggle('er.fund', fundCfg().on, 'Apartar cada mes para los pagos anuales', `Sale arriba en ${T('Misiones', 'Ahorro')}: una sola cantidad al mes. Si lo apagas, lo guardado no se pierde.`))
    + sec(`Lo de casa en mi ${fuelName()}`, `<select data-change="eris.home" aria-label="Qué se descuenta de lo de casa">${optList(HOME_MODE, homeMode())}</select>`)
    + sec(`Pagos de ${T('la Estación', 'casa')}`, `<select data-change="eris.bills" aria-label="Cómo se hacen los pagos">${optList([['joint', 'Salen de la cuenta conjunta'], ['who', 'Cada pago dice quién lo paga']], store.settings.billsMode || 'joint')}</select>`)
  + sec('Quiénes sois en la Estación', `<input data-change="er.crew" value="${esc(store.settings.erisCrew || '')}" placeholder="${esc(crew().join(', '))}" maxlength="90" aria-label="Nombres separados por comas"><small class="hint">Nombres separados por comas, el tuyo primero.</small>`)
  + sec('Categorías', `<div class="chips">${catList().map((c) => `<button type="button" class="chip-btn" data-act="cat.edit" data-id="${c.id}">${esc(c.emoji)} ${esc(c.name)}</button>`).join('')}</div>${catBox()}<small class="hint">Toca una para cambiar su emoji, su color o dónde cuenta.</small>`)
    + sec('Con quién compartes', `${field('Tu nombre', `<input value="${esc(me())}" maxlength="30" data-change="gx.name">`)}
    ${field('Compartir hogar con…', `<select data-change="gx.home"><option value="">Nadie por ahora</option>${options.map((o) => `<option value="${esc(o.v)}" ${o.v === `${hs.sid}|${hs.name}` ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`, options.length ? '' : 'Aún no compartes con nadie desde la app: puedes añadir nombres abajo.')}
    <details class="card" ${globalThis.__gxMore ? 'open' : ''} ontoggle="globalThis.__gxMore=this.open"><summary>Si compartes con más de una persona</summary>
      ${field('¿Cuántas personas?', `<input type="number" min="0" max="12" value="${count || ''}" data-change="gx.count">`)}
      ${Array.from({ length: count || 0 }, (_, i) => `<input list="gx-known" maxlength="30" placeholder="Persona ${i + 1}" value="${esc(names[i] || '')}" data-change="gx.pname" data-i="${i}">${names[i] ? `<p class="small muted">${sidFor([names[i]]) ? 'Vinculada: también usa la app' : 'Solo el nombre'}</p>` : ''}`).join('')}
      <datalist id="gx-known">${known.map((n) => `<option value="${esc(n)}">`).join('')}</datalist></details>`)
    + sec(`Reparto de gastos de ${esc(T('la Estación', homeName()))}`, homePlans.length ? (people.length ? homePlans.map((p) => `<div class="field"><label>${esc(p.name)}</label><div class="chips">${people.map((n) => { const on = (p.with || []).some((w) => nk(w) === nk(n)); return `<button type="button" class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-act="gx.planwith" data-id="${esc(p.id)}" data-n="${esc(n)}">${esc(n)}</button>`; }).join('')}</div></div>`).join('') : '<p class="small muted">Añade antes a alguien arriba.</p>') : '<p class="small muted">Cuando tengas pagos o presupuestos de casa, saldrán aquí.</p>')
    + sec('Nombre del hogar', `<input value="${esc(homeName())}" maxlength="30" data-change="gx.homename" aria-label="Nombre del hogar">${eris() ? '<small class="hint">Con el tema encendido se llama «La Estación».</small>' : ''}`)
    + sec('Borrar', `<p class="small muted">Antes de borrar nada te enseño qué se quita y te lo vuelvo a preguntar.</p><div class="quick-row">${btn('wipe.month', '', 'Borrar un mes completo')}${btn('wipe.plan', '', 'Borrar presupuestos')}</div>`);
};
reg({ 'er.freq'(el) { put('moneyFreq', el.dataset.v); el.parentElement.querySelectorAll('[data-act="er.freq"]').forEach((b) => { b.classList.toggle('on', b === el); b.setAttribute('aria-selected', String(b === el)); }); } });
regChange({
  'eris.theme'(el) { store.setSettings({ eris: el.checked, skin: el.checked ? 'espacial' : 'clasica' }); reopen(); },
  'eris.radar'(el) { store.setSettings({ erisRadar: el.checked }); },
  'eris.home'(el) { store.setSettings({ erisHome: el.value }); },
  'eris.bills'(el) { store.setSettings({ billsMode: el.value }); reopen(); },
  'er.fund'(el) { store.setSettings({ erisFund: { ...fundCfg(), on: el.checked } }); },
  'er.start'(el) { store.setSettings({ startCasa: startDayOf('casa'), startDay: Number(el.value) }); reopen(); },
  'er.startcasa'(el) { store.setSettings({ startCasa: Number(el.value) }); reopen(); },
  'gx.homename'(el) { const n = cleanName(el.value); if (n) put('homeName', n); },
  'gx.name'(el) { const n = cleanName(el.value); if (n) store.setSettings({ name: n }); },
  'gx.home'(el) { const [sid, ...n] = el.value.split('|'); saveHome({ sid: sid || '', name: n.join('|') }); },
  'gx.count'(el) { const n = Math.max(0, Math.min(12, Number(el.value) || 0)); globalThis.__gxCount = n; globalThis.__gxMore = true; saveHome({ names: (homeShare().names || []).slice(0, n) }); reopen(); },
  'gx.pname'(el) { const names = [...(homeShare().names || [])]; names[Number(el.dataset.i)] = cleanName(el.value); saveHome({ names: Array.from(names, (x) => x || '') }); globalThis.__gxMore = true; reopen(); },
});

// ---------- Ticket de La nevera: ¿lo reflejamos en la Bitácora? ----------
window.__ticketAsk = (total, shop, bought = '') => {
  if (!globalThis.__modOn?.('gastos')) return;
  let payer = '';
  const guess = (sc) => { const l = budgetsOf(sc, now()).filter((b) => !b.gone); return (l.find((b) => b.id === get(`ticketB-${sc}`)) || l.find((b) => /s[uú]per|compra|mercado|aliment|comida/i.test(b.name)) || l.find((b) => b.cat === 'alimentacion'))?.id || ''; };
  openSheet({
    title: T('¿Lo reflejamos en la Bitácora?', '¿Lo apuntamos en Movimientos?'), submit: 'Apuntar',
    body: `${chips('how', [{ v: 'all', l: total ? `El total: ${money(total)}` : 'El total' }, { v: 'part', l: 'Solo una parte' }], 'all')}
      <div data-amt hidden>${eurField('¿Cuánto?', 'amount', '')}</div>
      ${field('Presupuesto', '<select name="part"></select>')}
      ${field('¿De quién es?', chips('sc', [{ v: 'personal', l: 'Mío' }, { v: 'casa', l: `De ${esc(T('la Estación', homeName()))}` }], get('ticketSc', 'personal')))}
      ${methodChips(get('payMethod', 'Tarjeta'))}`,
    footer: '<button type="button" class="btn ghost" data-act="sheet.close">No, gracias</button>',
    onOpen(form) {
      const amount = form.querySelector('[data-amt]'), draw = () => { const sc = picked(form, 'sc') || 'personal'; form.elements.part.innerHTML = budgetOpts(sc, now(), guess(sc)); };
      form.querySelectorAll('input[name=how]').forEach((r) => r.addEventListener('change', () => { amount.hidden = picked(form, 'how') !== 'part' && !!total; if (!amount.hidden) form.elements.amount.focus(); }));
      form.querySelectorAll('input[name=sc]').forEach((r) => r.addEventListener('change', draw));
      amount.hidden = !!total; draw();
    },
    onSubmit(o, form) {
      const a = o.how === 'part' || !total ? euros(o.amount) : total; if (!(a > 0)) return bad('Pon cuánto quieres reflejar.');
      if (total && a > total) return bad(`El ticket es de ${money(total)}: la parte no puede ser mayor.`);
      const sc = o.sc === 'casa' ? 'casa' : 'personal', b = budgetsOf(sc, now()).find((x) => x.id === o.part), people = sc === 'casa' && me() ? (b?.p?.with?.length ? uniqNames(b.p.with) : householdPeople()) : [];
      // Lo de casa se reparte como siempre: falta saber quién lo ha pagado
      if (people.length && !payer) { askPayer([me(), ...people, JOINT], (who) => { payer = who; form.requestSubmit(); }); return false; }
      const e = { id: uid(), amount: a, note: shop || 'Compra', date: bought && periodOf(bought) === now() ? bought : today(), src: 'cuenta', cat: b?.cat || 'alimentacion', method: o.method || '', ...(a < total ? { ticket: total } : {}) };
      if (people.length) { e.total = a; e.gp = putPay({ kind: 'pay', name: e.note, amount: a, date: e.date, payer, method: e.method, shares: computeShares(a, [me(), ...people], b?.p?.split, b?.p?.vals) }, sidFor(people)); if (payer === JOINT) e.joint = true; }
      addEntry(sc, now(), b?.id || '', e);
      put('ticketSc', sc, { silent: true }); if (b) put(`ticketB-${sc}`, b.id, { silent: true });
      if (b && b.budget > 0 && r2(b.spent + a) > b.budget) setTimeout(() => overSheet(sc, now(), b.id), 300);
      else toast(`${money(a)} en ${T('la Bitácora', 'Movimientos')}${b ? `, de ${b.name}` : ''}.`, { emoji: '🧾' });
      return true;
    },
  });
};

// ---------- Lo que usa el resto de la app ----------
// «Hecho» desde una notificación de pago
function payDone(tag) { const i = findItem(tag.replace(/^p:/, '')); if (!i || i.done) return false; payOk(i.id); return true; }
globalThis.__eris = { name: appName, on: eris, add, kinds: KINDS, fuel: () => { const s = status(now()); return s.inc || Object.values(s.tot).some(Boolean) ? `${fuelName()}: ${money(s.fuel)}` : 'Empieza por tu ingreso y tus gastos'; }, paysOn, upcoming, schedule, payDone, pays: boardPays, questions, askBtns, leftText, leftBtns, fundText, fundBtns, nameOf, monthName, euros, money };
globalThis.__catList = () => catList();
// Lo que el diseño necesita saber de la pantalla en la que estás
globalThis.__skinBody = () => {
  document.body.classList.toggle('eris-space', globalThis.__space());
  document.body.dataset.pg = location.hash.replace(/^#\//, '').split('/')[0];
};
window.__gpayReconcile = reconcile;
window.__station = station;
// Las piezas de lo personal, para pintar igual la cuenta común (34b_previsto.js)
const ui = { row, head, meter, btn, ring: erisRing, GRP, SHORT: ERIS_SHORT, eris };
return { status, itemsOf, budgetsOf, impacts, movesOf, adopt, euros, houseOf, ui };
})();

