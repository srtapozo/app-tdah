// ===== V3.5 · LA CUENTA COMÚN DE LA ESTACIÓN (hasta 12 meses vista) =====
// Ingresos, pagos y presupuestos que se repiten o que vienen, para los dos: los ven y los cambian ambos.
// Colección `previsto` de cada espacio: { kind: 'in' | 'bill' | 'pot', name, who, amount, g, day, from, to, every: 1 | 12, at, ov, steps, off }.
// Lo de verdad sigue en `bills` (cualquier pago, no solo facturas: `g` dice dónde cuenta) y `contrib`: al llegar, se confirma y queda apuntado
// allí con `pid`. Así lo previsto nunca cuenta dos veces.
// V3.7: se ve como lo personal (las piezas son las de Mi dinero, `m_eris.ui`) y lo que pone cada parte sale del presupuesto conjunto (`reparto`).
const m_previsto = (() => {
const { store } = m_store;
const { esc, norm, plural, fmtShort, today } = m_utils;
const { reg, openSheet, closeSheet, toast, field, chips } = m_ui;
const gx = () => window.__gx, U = () => m_eris.ui, JOINT = 'Cuenta conjunta', GRS = ['sv', 'art', 'esc', 'deu'];
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100, sum = (l, f) => r2(l.reduce((t, x) => t + (Number(f(x)) || 0), 0));
const money = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const addM = (k, d) => { const [y, n] = k.split('-').map(Number), x = new Date(Date.UTC(y, n - 1 + d, 1)); return x.toISOString().slice(0, 7); };
const mnum = (k) => Number(k.slice(0, 4)) * 12 + Number(k.slice(5, 7)), maxM = (...l) => l.filter(Boolean).sort().at(-1);
const monthName = (k) => new Date(`${k}-15T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
const cur = () => globalThis.__periodCasa?.(today()) || today().slice(0, 7);
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const KIND = { in: 'Ingreso', bill: 'Pago', pot: 'Presupuesto' }, ORDER = ['in', 'bill', 'pot'];
const REP = [['una', 'Solo ese mes'], ['mes', 'Cada mes'], ['anual', 'Cada año, en ese mes']];
const who = () => store.settings.billsMode === 'who';
const isJoint = (x) => !who() || !x.who || x.who === JOINT;
const gOf = (x) => (GRS.includes(x.g) ? x.g : 'sv');

const plans = (sid) => gx().listOf(sid, 'previsto').sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, 'es'));
const inRange = (p, k) => p.from <= k && (!p.to || k <= p.to) && (p.every !== 12 || p.from.slice(5) === k.slice(5));
const isOff = (p, k) => (p.off || []).includes(k);
const amt = (p, k) => { if (p.ov?.[k] != null) return p.ov[k]; const s = Object.keys(p.steps || {}).filter((x) => x <= k).sort().at(-1); return s ? p.steps[s] : p.amount; };
const repOf = (p) => (p.every === 12 ? 'anual' : p.to && p.to === p.from ? 'una' : 'mes');
const nameOf = (p) => (p.kind === 'in' ? p.who || p.name : p.name);

// ---------- Quién es quién ----------
const myName = () => String(store.getLocal('shareMoney', {}).who || store.settings.name || '').trim();
const mates = (sid) => { const mine = [store.settings.name, myName()].map((x) => norm(x || '')); return gx().listOf(sid, 'members').map((m) => String(m.name || '').trim()).filter((n) => n && !mine.includes(norm(n))); };
const names = (sid) => { const m = mates(sid), l = [myName(), ...(m.length ? m : [gx().partnerOf(sid)])].map((x) => String(x || '').trim()).filter(Boolean); return l.filter((x, i) => l.findIndex((y) => norm(y) === norm(x)) === i); };
function isMine(sid, n) {
  if ([store.settings.name, myName(), globalThis.__myName?.()].some((x) => x && norm(x) === norm(n))) return true;
  // Si me apuntaron con otro nombre: en un reparto de dos, quien no es la otra persona soy yo
  const r = split(sid), m = mates(sid).map(norm), two = r?.who.length === 2 && r.who.find((x) => norm(x.n) !== norm(n));
  return !!two && m.includes(norm(two.n)) && !m.includes(norm(n));
}

// ---------- El presupuesto conjunto y cuánto pone cada parte ----------
const split = (sid) => { const r = gx().listOf(sid, 'reparto').find((x) => x.id === 'reparto'); return r?.mode && r.who.length ? r : null; };
// Lo anual se va dejando poco a poco, desde que se reparte o desde que se apuntó. Devuelve { now: lo que hay que dejar este mes, has: lo que ya estará si toca }
function yearly(p, k, from) {
  const mm = p.from.slice(5), start = (o) => maxM(addM(o, -12), from, p.at || ''), ok = (o) => o >= p.from && (!p.to || o <= p.to) && !isOff(p, o);
  let o = Array.from({ length: 12 }, (_, n) => addM(k, n + 1)).find((x) => x.slice(5) === mm); if (o < p.from) o = p.from;
  const s = start(o), now = ok(o) && s <= k ? r2(amt(p, o) / (mnum(o) - mnum(s))) : 0;
  return { now, has: k.slice(5) === mm && ok(k) && start(k) < k ? r2(amt(p, k)) : 0 };
}
// Lo que cuesta un mes, con lo anual repartido. `list`, para calcularlo antes de guardar
function budget(sid, k, list = plans(sid), from = split(sid)?.from || cur()) {
  const l = list.filter((p) => p.kind !== 'in' && !p.gone); let month = 0, year = 0;
  for (const p of l) {
    if (p.every === 12) { const y = yearly(p, k, from); year += y.now + (inRange(p, k) && !isOff(p, k) ? Math.max(0, amt(p, k) - y.has) : 0); } else if (inRange(p, k) && !isOff(p, k)) month += Number(amt(p, k)) || 0;
  }
  // Sin nada previsto, se parte de lo que se pagó el último mes
  const seen = !l.length && [k, addM(k, -1)].map((m) => gx().listOf(sid, 'bills').filter((b) => b.month === m)).find((b) => b.length);
  if (seen) month = sum(seen, (b) => b.amount);
  return { month: r2(month), year: r2(year), sum: r2(month + year), seen: !!seen };
}
const pcts = (r) => (r.mode === 'igual' ? r.who.map(() => 100 / r.who.length) : r.who.map((x) => x.p));
function shares(r, total) { const P = pcts(r); let left = r2(total); return r.who.map((x, i) => { const v = i === r.who.length - 1 ? left : r2((total * P[i]) / 100); left = r2(left - v); return { n: x.n, p: P[i], v: Math.max(0, v) }; }); }
// Lo que le toca a cada cual un mes. Lo que alguien paga directamente, ya lo ha puesto
function parts(sid, k) {
  const r = split(sid); if (!r || k < r.from) return null;
  const b = budget(sid, k), total = r.base || b.sum, direct = (n) => (who() ? r2(sum(gx().listOf(sid, 'bills').filter((x) => x.month === k && !isJoint(x) && norm(x.who) === norm(n)), (x) => x.amount) + sum(plans(sid).filter((p) => p.kind === 'bill' && !isJoint(p) && norm(p.who) === norm(n) && inRange(p, k) && !isOff(p, k) && !gx().listOf(sid, 'bills').some((x) => x.month === k && (x.pid === p.id || norm(x.name) === norm(p.name)))), (p) => amt(p, k))) : 0);
  return { r, b, total, l: shares(r, total).map((x) => { const d = direct(x.n); return { ...x, d, due: Math.max(0, r2(x.v - d)) }; }) };
}

// Un mes: lo apuntado de verdad, lo que aún se espera y los presupuestos con lo que llevan
function month(sid, k) {
  const bills = gx().listOf(sid, 'bills').filter((b) => b.month === k), contrib = gx().listOf(sid, 'contrib').filter((c) => c.month === k), pt = parts(sid, k);
  const act = plans(sid).filter((p) => inRange(p, k) && !isOff(p, k)).map((p) => ({ ...p, v: r2(amt(p, k)) })), used = new Set(), pots = [], wait = [];
  const take = (p, all) => { // primero lo enlazado y luego lo que se llama igual
    const free = bills.filter((b) => !used.has(b.id)), l = free.filter((b) => b.pid === p.id), same = l.length ? l : free.filter((b) => !b.pid && norm(b.name) === norm(p.name)), hit = all ? same : same.slice(0, 1);
    hit.forEach((b) => used.add(b.id)); return hit;
  };
  for (const p of act.filter((x) => x.kind === 'pot')) { const l = take(p, true); pots.push({ p, l, spent: sum(l, (b) => b.amount) }); }
  const potBills = new Set(used), past = k < cur();
  let res = 0; const hasG = { sv: 0, art: 0, esc: 0, deu: 0 }; // de lo anual: lo que se guarda este mes y lo que ya estaba guardado
  for (const p of act.filter((x) => x.kind === 'bill')) { const [b] = take(p, false); if (!b) wait.push(p); if (pt && p.every === 12 && isJoint(p)) hasG[gOf(p)] += Math.min(yearly(p, k, pt.r.from).has, b ? b.amount : past ? 0 : p.v); }
  if (pt) for (const p of plans(sid)) if (p.every === 12 && p.kind !== 'in' && isJoint(p)) { res += yearly(p, k, pt.r.from).now; if (p.kind === 'pot') { const x = pots.find((y) => y.p.id === p.id); if (x) hasG[gOf(p)] += Math.min(yearly(p, k, pt.r.from).has, past ? x.spent : Math.max(x.p.v, x.spent)); } }
  const inList = (n) => pt?.l.some((x) => norm(x.n) === norm(n));
  for (const p of act.filter((x) => x.kind === 'in')) if (!inList(p.who) && !contrib.some((c) => norm(c.who) === norm(p.who))) wait.push(p);
  if (pt) for (const x of pt.l) if (x.due > 0 && !contrib.some((c) => norm(c.who) === norm(x.n))) wait.push({ id: `rep-${gx().slug(x.n)}`, kind: 'in', who: x.n, name: 'Ingreso', v: x.due, auto: true });
  const w = past ? [] : wait, rest = bills.filter((b) => !potBills.has(b.id)), tot = { sv: 0, art: 0, esc: 0, deu: 0 };
  const potOut = (x) => (past ? x.spent : Math.max(x.p.v, x.spent));
  rest.filter(isJoint).forEach((b) => { tot[gOf(b)] += b.amount; }); w.filter((p) => p.kind === 'bill' && isJoint(p)).forEach((p) => { tot[gOf(p)] += p.v; }); pots.forEach((x) => { tot[gOf(x.p)] += potOut(x); });
  GRS.forEach((g) => { tot[g] = r2(tot[g]); });
  const has = r2(GRS.reduce((t, g) => t + hasG[g], 0));
  const inn = r2(sum(contrib, (c) => c.amount) + sum(w.filter((p) => p.kind === 'in'), (p) => p.v)), out = r2(GRS.reduce((t, g) => t + tot[g], 0) - has + res);
  return { bills: rest, contrib, wait: w, pots, inn, out, tot, has, hasG, res: r2(res), parts: pt, left: r2(inn - out), any: act.length > 0 || !!pt };
}
// Lo que tengo previsto ingresar yo: así Control lo cuenta en los meses que vienen
function mine(k) {
  if (!gx() || k < cur()) return [];
  return gx().spaces().flatMap((sp) => month(sp.sid, k).wait.filter((p) => p.who && isMine(sp.sid, p.who) && (p.kind === 'in' || (who() && p.who !== JOINT))));
}

// ---------- En la pantalla de la Estación: como Control, pero de los dos ----------
const at = (sid, k, id = '') => `data-s="${sid}" data-k="${k}"${id ? ` data-id="${esc(id)}"` : ''}`;
const tick = (sid, k, id, c, label, name) => `<button type="button" class="er-done" data-act="pv.undo" ${at(sid, k, id)} data-c="${c}" aria-label="${esc(name)}: ${label}. Toca para desmarcarlo">✓ ${m_utils.cap(label)}</button>`;
const okBtn = (sid, k, p, label) => U().btn('pv.ok', `${at(sid, k, p.id)} aria-label="${label}: ${esc(nameOf(p))}"`, label, k <= cur() ? 'primary' : 'soft');
const dayTxt = (p) => (p.day ? `Día ${p.day}` : 'Sin día'), payer = (x) => (who() && x.who ? `paga ${esc(x.who)}` : '');
const waitRow = (sid, k, can) => (p) => U().row(esc(p.name), [dayTxt(p), p.every === 12 ? 'cada año' : '', payer(p)].filter(Boolean).join(' · '), money(p.v), { act: can ? `data-act="pv.edit" ${at(sid, k, p.id)}` : '', right: can ? okBtn(sid, k, p, 'Hecho') : '', cls: 'pv-wait' });
const billRow = (sid, k, can) => (b) => U().row(esc(b.name), [b.date ? fmtShort(b.date) : '', payer(b)].filter(Boolean).join(' · '), money(b.amount), { act: can ? `data-act="pv.bill" ${at(sid, k, b.id)}` : '', right: can ? tick(sid, k, b.id, 'bills', 'hecho', b.name) : '' });
function potCard(sid, k, can) {
  return ({ p, l, spent }) => {
    const left = r2(p.v - spent);
    return `<div class="er-budget"><${can ? `button type="button" data-act="pv.edit" ${at(sid, k, p.id)}` : 'div'} class="er-budget-top"><strong>${esc(p.name)}</strong><span>${money(spent)} de ${money(p.v)}</span></${can ? 'button' : 'div'}>
      ${U().meter(p.v ? (spent / p.v) * 100 : spent ? 100 : 0, left < 0 ? 'bad' : gOf(p), `${p.name}: gastado ${money(spent)} de ${money(p.v)}`)}
      <p class="small muted">${left < 0 ? `${money(-left)} por encima. Pasa, no pasa nada.` : `Quedan ${money(left)}`}</p>
      ${l.length ? `<details class="pv-det"><summary>${plural(l.length, 'gasto', 'gastos')}</summary><div class="list">${l.map((b) => U().row(esc(b.name), b.date ? fmtShort(b.date) : '', money(b.amount), { act: can ? `data-act="pv.bill" ${at(sid, k, b.id)}` : '' })).join('')}</div></details>` : ''}
      ${can ? `<div class="quick-row">${U().btn('pv.add', at(sid, k, p.id), 'Apuntar gasto')}</div>` : ''}</div>`;
  };
}
// Cuánto pone cada parte, a partir del presupuesto conjunto
const pctTxt = (n) => `${String(Math.round(n * 10) / 10).replace('.', ',')} %`;
// Sin reparto, si cada pago dice quién lo paga: lo que ha puesto cada cual
function paidBy(m) {
  if (!who()) return ''; const t = new Map(), add = (n, v) => t.set(n, r2((t.get(n) || 0) + v)); m.contrib.forEach((c) => add(c.who, c.amount)); m.bills.filter((b) => !isJoint(b)).forEach((b) => add(b.who, b.amount));
  return t.size ? `<p class="label">Lo que ha puesto cada cual</p><div class="list">${[...t].map(([n, v]) => U().row(esc(n), '', money(v))).join('')}</div>` : '';
}
function partsCard(sid, k, can, m) {
  const pt = m.parts, b = pt?.b || budget(sid, k); if (!pt && !b.sum && !can) return '';
  const top = (v, side) => `<div class="er-fund-top"><div><span class="small muted">Presupuesto conjunto${k === cur() ? '' : ` de ${monthName(k).split(' ')[0]}`}</span><b>${money(v)}</b></div>${side}</div>`, sp = (act, label, cls) => (can ? U().btn(act, at(sid, k), label, cls) : '');
  const year = b.year ? ` Incluye ${money(b.year)} para lo que se paga una vez al año.` : '';
  if (!pt) return `<section class="card pv-split">${top(b.sum, '')}<p class="small muted">${b.sum ? `${b.seen ? 'Lo que pagasteis. ' : 'Lo que suman los pagos y los presupuestos previstos.'}${year}` : 'Apuntad lo que pagáis entre los dos, o poned una cantidad.'} Elegid cómo lo repartís y os digo cuánto pone cada parte.</p>${paidBy(m)}${can ? `<div class="quick-row">${sp('pv.split', 'Elegir el reparto', 'primary')}</div>` : ''}</section>`;
  const line = (x) => { const c = m.contrib.find((y) => norm(y.who) === norm(x.n)), d = c ? r2(c.amount - x.due) : 0, w = m.wait.find((p) => p.auto && norm(p.who) === norm(x.n)); return U().row(`${esc(x.n)} <span class="pv-p">${pctTxt(x.p)}</span>`, [x.d ? `${money(x.d)} los paga directamente` : '', c ? (d < 0 ? `ha puesto ${money(c.amount)}, faltan ${money(-d)}` : d > 0 ? `ha puesto ${money(c.amount)}` : '') : ''].filter(Boolean).join(' · '), money(x.due), { act: can ? `data-act="pv.in" ${at(sid, k)} data-n="${esc(x.n)}"` : '', right: !can ? '' : c ? tick(sid, k, c.id, 'contrib', 'ingresado', x.n) : w ? okBtn(sid, k, w, 'Ingresado') : '' }); };
  return `<section class="card pv-split">${top(pt.total, sp('pv.split', 'Cambiar', 'ghost'))}<p class="small muted">${pt.r.base ? `Puesto a mano: lo previsto suma ${money(b.sum)}.` : 'Lo que suman los pagos y los presupuestos previstos.'}${year}</p><p class="label">Lo que pone cada parte</p><div class="list">${pt.l.map(line).join('')}</div></section>`;
}
function view(sp, k) {
  const sid = sp.sid, can = sp.role !== 'reader', m = month(sid, k), u = U(), G = u.GRP(), eris = u.eris(), T = (a, b) => (eris ? a : b), past = k < cur(), some = m.bills.length || m.pots.length || m.contrib.length || m.wait.length;
  const nav = `<div class="week-nav pv-nav"><button type="button" class="icon-btn" data-act="sh.month" data-d="-1" aria-label="Mes anterior">‹</button><strong>${m_utils.cap(monthName(k))}</strong><button type="button" class="icon-btn" data-act="sh.month" data-d="1" aria-label="Mes siguiente">›</button></div>`;
  const seg = [...GRS.map((g) => [G[g][0], Math.max(0, r2(m.tot[g] - m.hasG[g])), g]), ...(m.res ? [['Para lo anual', m.res, 'mis']] : []), [T('Libre', 'Disponible'), Math.max(0, m.left), 'fuel']];
  const none = !past && !m.inn, big = none ? money(m.out) : money(m.left), neg = !none && m.left < 0; // sin ingresos todavía, lo que cuesta: no un número en rojo
  const about = none ? 'Es lo que cuesta este mes entre los dos' : past ? `Lo que quedó de ${money(m.inn)}` : m.left < 0 ? `Es lo que falta para cubrir todo, con ${money(m.inn)} de ingresos` : `${T('combustible común', 'Libre en la cuenta común')}, de ${money(m.inn)} que entran`;
  const hero = eris ? `<section class="er-hero"><div class="er-dial">${u.ring(seg, Math.max(m.inn, m.out, 1))}${m_espacio.nave({ fuel: m.inn ? Math.max(0, m.left) / m.inn * 2.2 : .3 })}</div><div class="er-big ${neg ? 'neg' : ''}">${big}</div><p class="er-about">${about}</p><div class="er-legend">${seg.map((x) => `<span><i style="background:var(--er-${x[2]})"></i>${u.SHORT[x[2]] && x[2] !== 'mis' ? u.SHORT[x[2]] : x[0]}</span>`).join('')}</div></section>`
    : `<section class="card er-fuel"><div class="er-fuel-t">${none ? 'Entre los dos' : 'Disponible en común'}</div><div class="big-money ${neg ? 'gx-neg' : ''}">${big}</div><p class="small muted">${about}</p><div class="er-tank" role="img" aria-label="${esc(seg.map((x) => `${x[0]}: ${money(x[1])}`).join(', '))}">${seg.map((x) => (x[1] > 0 ? `<i style="width:${(x[1] / Math.max(m.inn, m.out, 1)) * 100}%;background:var(--er-${x[2]})"></i>` : '')).join('')}</div><div class="er-key">${seg.map((x) => `<span><i style="background:var(--er-${x[2]})"></i>${esc(x[0])} <b>${money(x[1])}</b></span>`).join('')}</div></section>`;
  const group = (g) => {
    const l = [...m.bills.filter((b) => gOf(b) === g).sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(billRow(sid, k, can)), ...m.wait.filter((p) => p.kind === 'bill' && gOf(p) === g).sort((a, b) => (a.day || 99) - (b.day || 99)).map(waitRow(sid, k, can)), ...m.pots.filter((x) => gOf(x.p) === g).map(potCard(sid, k, can))];
    return l.length ? `<section class="block er-g" style="--g:var(--er-${g})">${u.head(esc(G[g][0]), G[g][1], money(m.tot[g]))}<div class="list">${l.join('')}</div></section>` : '';
  };
  const ins = m.contrib.filter((c) => !m.parts?.l.some((x) => norm(x.n) === norm(c.who))), winn = m.wait.filter((p) => p.kind === 'in' && !p.auto);
  const incomes = ins.length || winn.length ? `<section class="block">${u.head(T('Energía solar', 'Ingresos'), '', money(sum(ins, (c) => c.amount) + sum(winn, (p) => p.v)))}<div class="list">${ins.map((c) => u.row(esc(c.who), '', money(c.amount), { act: can ? `data-act="pv.in" ${at(sid, k)} data-n="${esc(c.who)}"` : '', right: can ? tick(sid, k, c.id, 'contrib', 'ingresado', c.who) : '' })).join('')}${winn.map((p) => u.row(esc(nameOf(p)), 'por entrar', money(p.v), { act: can ? `data-act="pv.edit" ${at(sid, k, p.id)}` : '', right: can ? okBtn(sid, k, p, 'Ingresado') : '', cls: 'pv-wait' })).join('')}</div></section>` : '';
  const had = m.has ? `<p class="small muted">${money(m.has)} de lo que se paga este mes ya los habíais ido dejando.</p>` : '', b = (act, label, x = '', cls = 'soft') => u.btn(act, `${at(sid, k)} ${x}`, label, cls);
  return `<section class="pv-top">${u.head(T('Cuenta común', 'Cuenta común'), 'La veis y la cambiáis los dos')}${nav}
      ${some ? hero : m_ui.empty('🛰️', 'Aún no hay nada este mes. Apuntad un pago, un presupuesto o preparad los próximos meses.', '')}${had}
      ${partsCard(sid, k, can, m)}
      ${GRS.map(group).join('')}${incomes}
      ${can ? `<div class="quick-row pv-adds">${b('pv.new', '+ Pago', 'data-v="bill"')}${b('pv.new', '+ Presupuesto', 'data-v="pot"')}${b('pv.in', '+ Ingreso')}</div><button type="button" class="btn primary wide" data-act="pv.open" data-s="${sid}" data-k="${k > cur() ? k : addM(cur(), 1)}">Preparar próximos meses</button>` : ''}</section>${ahead(sid)}`;
}
// Los doce meses que vienen, de un vistazo
function ahead(sid) {
  if (!plans(sid).length) return '';
  return `<details class="card er-fold" data-er="pv-next"><summary>Los próximos 12 meses</summary><div class="er-fold-in"><div class="list">${Array.from({ length: 13 }, (_, n) => { const k = addM(cur(), n), m = month(sid, k); return `<div class="row"><button type="button" class="row-main" data-act="pv.go" data-k="${k}"><span class="row-title">${m_utils.cap(monthName(k))}</span><span class="row-meta">Entran ${money(m.inn)} · Salen ${money(m.out)}</span></button><strong class="${m.left < 0 ? 'gx-neg' : 'gx-pos'}">${m.left < 0 ? '−' : ''}${money(Math.abs(m.left))}</strong></div>`; }).join('')}</div></div></details>`;
}

// ---------- Apuntar y cambiar ----------
const euros = (v) => gx().parseEur(v);
const num = (n) => String(r2(n)).replace('.', ',');
const opts = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
const DEC = 'inputmode="decimal" autocomplete="off"', bad = (t) => { toast(t); return false; };
const gList = () => GRS.map((g) => [g, U().GRP()[g][0]]);
const payers = (sid) => [JOINT, ...names(sid)].map((x) => [x, x]);
const put = (sid, l, msg, emoji = '📝') => { if (!l.length) return; const old = l.map(([c, id]) => [c, id, m_share.recOf(sid, c, id)]); l.forEach(([c, id, r]) => gx().putMoney(sid, c, id, r)); toast(msg, { emoji, undo: () => old.forEach(([c, id, r]) => gx().putMoney(sid, c, id, r && !r.deleted ? r : { deleted: true })) }); };
// Cambios de algo previsto a partir de un mes: lo de antes se queda como estaba
function edited(p, key, { name = p.name, a, rep = repOf(p), off = isOff(p, key), from = false, g = gOf(p), day = p.day, payer: pw = p.who }) {
  const cut = (x, f) => Object.fromEntries(Object.entries(x || {}).filter(([k]) => f(k))), prev = addM(key, -1), extra = { ...(p.kind === 'in' ? {} : { g }), ...(day ? { day } : {}), who: pw };
  const offs = [...(p.off || []).filter((k) => k !== key), ...(off ? [key] : [])];
  if (rep !== repOf(p)) { // cambia cada cuánto
    const rec = { kind: p.kind, name, amount: a, from: key, to: rep === 'una' ? key : '', every: rep === 'anual' ? 12 : 1, at: cur(), ov: {}, steps: {}, off: off ? [key] : [], ...extra };
    return p.from < key ? [[p.id, { ...p, to: prev }], [rid(), rec]] : [[p.id, rec]];
  }
  const { day: _, ...base } = p, rec = { ...base, name, off: offs, ...extra };
  if (!off && a !== r2(amt(p, key))) { if (from && rep !== 'una') { rec.ov = cut(p.ov, (k) => k < key); rec.steps = { ...cut(p.steps, (k) => k < key), [key]: a }; } else rec.ov = { ...(p.ov || {}), [key]: a }; }
  return JSON.stringify(m_share.shapeOf('previsto', rec)) !== JSON.stringify(m_share.shapeOf('previsto', p)) ? [[p.id, rec]] : [];
}
const gone = (p, key) => [p.id, p.from >= key ? { deleted: true } : { ...p, to: addM(key, -1) }];
// Un pago o un presupuesto, con lo mismo que en lo personal: importe, día, cada cuánto y dónde cuenta
function payForm(sid, k, kind, p = null) {
  const pot = kind === 'pot', inc = kind === 'in', rep = p ? repOf(p) : pot ? 'mes' : 'una', date0 = k === cur() ? today() : `${k}-01`, was = p ? r2(amt(p, k)) : 0;
  openSheet({
    title: p ? `Cambiar ${KIND[kind].toLowerCase()}` : pot ? 'Nuevo presupuesto' : 'Nuevo pago', submit: p ? 'Guardar cambios' : 'Guardar',
    body: `${p ? `<p class="small muted">${m_utils.cap(monthName(k))} · de los dos</p>` : ''}${inc ? `<p><b>${esc(p.who)}</b></p>` : field('Concepto', `<input name="name" maxlength="60" required value="${esc(p?.name || '')}" placeholder="${pot ? 'Ej.: la compra' : 'Ej.: luz, entradas, dentista'}" ${p ? '' : 'autofocus'}>`)}
      <div class="grid2">${field('Importe (€)', `<input name="amount" ${DEC} required value="${p ? num(was) : ''}">`)}${pot || inc ? '' : p ? field('Día (opcional)', `<input type="number" name="day" min="1" max="31" value="${p.day || ''}" placeholder="Sin día">`) : field('Día', `<input type="date" name="date" value="${date0}">`)}</div>
      ${p && rep !== 'una' ? `<div data-when hidden>${field('¿Cuánto dura este importe?', chips('when', [{ v: 'one', l: 'Solo ese mes' }, { v: 'from', l: 'Desde ese mes en adelante' }], 'one'))}</div>` : ''}
      ${field('¿Se repite?', chips('rep', REP.map(([v, l]) => ({ v, l })), rep))}
      ${inc ? '' : field('Dónde cuenta', chips('g', gList().map(([v, l]) => ({ v, l: esc(l) })), p ? gOf(p) : 'sv'))}
      ${who() && kind === 'bill' ? field('¿Quién lo paga?', `<select name="payer">${opts(payers(sid), p?.who || JOINT)}</select>`) : ''}
      ${p ? (inRange(p, k) ? `<label class="check-line"><input type="checkbox" name="off" ${isOff(p, k) ? 'checked' : ''}> <span>Este mes no</span></label>` : '') : pot ? '' : `<label class="check-line"><input type="checkbox" name="done" ${k <= cur() ? 'checked' : ''}> <span>Ya está pagado</span></label>`}`,
    footer: p ? '<button type="button" class="btn ghost danger-text" data-act="pv.quit">Quitar</button>' : '',
    onOpen(form) {
      const w = form.querySelector('[data-when]'); if (w) form.elements.amount.addEventListener('input', () => { w.hidden = euros(form.elements.amount.value) === was; });
      const d = form.elements.done; if (d) form.elements.date.addEventListener('change', (e) => { d.checked = !!e.target.value && e.target.value <= today(); });
    },
    onAction(act) { if (act !== 'pv.quit') return false; closeSheet(); const [id, r] = gone(p, k); put(sid, [['previsto', id, r]], p.from >= k ? `«${nameOf(p)}», quitado.` : `«${nameOf(p)}» ya no sale desde ${monthName(k)}.`, '🗑️'); return true; },
    onSubmit(o) {
      const a = euros(o.amount), name = inc ? p.name : String(o.name || '').trim(); if (!name || !(a > 0 || (p && a === 0))) return bad('Escribe el concepto y el importe.');
      if (p) { put(sid, edited(p, k, { name, a: r2(a), rep: o.rep, off: !!o.off, from: o.when === 'from', g: o.g, day: pot || inc ? p.day : Number(o.day) || 0, payer: o.payer ?? p.who }).map(([id, r]) => ['previsto', id, r]), 'Cambiado. Lo veis los dos.'); return true; }
      const date = o.date || '', key = date ? globalThis.__periodCasa?.(date) || date.slice(0, 7) : k, id = rid(), day = Number(date.slice(8, 10)) || 0, w = who() && o.payer ? { who: o.payer } : {}, paid = !pot && !!o.done, l = [];
      const rec = { kind, name, amount: r2(a), g: o.g, ...(day ? { day } : {}), from: key, to: o.rep === 'una' ? key : '', every: o.rep === 'anual' ? 12 : 1, at: cur(), ov: {}, steps: {}, off: [], who: '', ...w };
      if (o.rep !== 'una' || !paid) l.push(['previsto', id, rec]);
      if (paid) l.push(['bills', rid(), { name, amount: r2(a), month: key, g: o.g, date, ...w, ...(o.rep === 'una' ? {} : { pid: id }) }]);
      put(sid, l, paid ? `«${name}», apuntado.` : `«${name}», guardado. Lo veis los dos.`, paid ? '✅' : '📝'); return true;
    },
  });
}
// Algo ya pagado
function billForm(sid, k, b) {
  const pot = plans(sid).find((p) => p.id === b.pid && p.kind === 'pot');
  openSheet({
    title: 'Cambiar pago', submit: 'Guardar cambios', size: 'compact',
    body: `${field('Concepto', `<input name="name" maxlength="60" required value="${esc(b.name)}">`)}<div class="grid2">${field('Importe (€)', `<input name="amount" ${DEC} required value="${num(b.amount)}">`)}${field('Día', `<input type="date" name="date" value="${b.date || ''}">`)}</div>${pot ? `<p class="small muted">Del presupuesto «${esc(pot.name)}».</p>` : field('Dónde cuenta', chips('g', gList().map(([v, l]) => ({ v, l: esc(l) })), gOf(b)))}${who() ? field('¿Quién lo paga?', `<select name="payer">${opts(payers(sid), b.who || JOINT)}</select>`) : ''}`,
    footer: '<button type="button" class="btn ghost danger-text" data-act="pv.quit">Borrar</button>',
    onAction(act) { if (act !== 'pv.quit') return false; closeSheet(); put(sid, [['bills', b.id, { deleted: true }]], 'Borrado.', '🗑️'); return true; },
    onSubmit(o) { const a = euros(o.amount), name = String(o.name || '').trim(); if (!name || !(a > 0)) return bad('Escribe el concepto y el importe.'); put(sid, [['bills', b.id, { ...b, name, amount: r2(a), date: o.date || '', month: o.date ? globalThis.__periodCasa?.(o.date) || o.date.slice(0, 7) : b.month, ...(pot ? {} : { g: o.g }), ...(o.payer ? { who: o.payer } : {}) }]], 'Cambiado.'); return true; },
  });
}
// Lo que ingresa alguien. Si hay reparto, ya viene puesto lo que le toca
function inForm(sid, k, n = '') {
  const pt = parts(sid, k), l = names(sid), c = (x) => gx().listOf(sid, 'contrib').find((y) => y.month === k && norm(y.who) === norm(x)), due = (x) => c(x)?.amount ?? pt?.l.find((y) => norm(y.n) === norm(x))?.due ?? '', all = [...new Set([...(pt?.l.map((x) => x.n) || []), ...l, ...(n ? [n] : [])])], first = n || all.find((x) => isMine(sid, x)) || all[0] || '';
  openSheet({
    title: 'Ingreso a la cuenta común', submit: 'Guardar', size: 'compact',
    body: `${all.length ? field('¿Quién lo ingresa?', chips('who', all.map((x) => ({ v: x, l: esc(x) })), first)) : field('Tu nombre', '<input name="who" maxlength="30" required>')}${field('Importe (€)', `<input name="amount" ${DEC} required value="${due(first) === '' ? '' : num(due(first))}">`, pt ? '<span data-due></span>' : '')}${pt ? '' : field('¿Se repite?', chips('rep', REP.slice(0, 2).map(([v, t]) => ({ v, l: t })), 'una'))}`,
    onOpen(form) { const h = form.querySelector('[data-due]'), pick = () => form.querySelector('[name=who]:checked')?.value || first, draw = () => { const x = pt?.l.find((y) => norm(y.n) === norm(pick())); if (h) h.textContent = x ? `Según el reparto, le tocan ${money(x.due)}.` : ''; }; form.addEventListener('change', (e) => { if (e.target.name === 'who') { const v = due(pick()); form.elements.amount.value = v === '' ? '' : num(v); } draw(); }); draw(); },
    onSubmit(o) {
      const a = euros(o.amount), w = String(o.who || '').trim(); if (!w || !(a >= 0)) return bad('Revisa el nombre y el importe.');
      if (isMine(sid, w)) store.setLocal('shareMoney', { ...store.getLocal('shareMoney', {}), who: w }, { silent: true });
      const rec = ['contrib', c(w)?.id || `${k}-${gx().slug(w)}`, { who: w, amount: r2(a), month: k }];
      put(sid, [rec, ...(o.rep === 'mes' ? [['previsto', rid(), { kind: 'in', name: 'Ingreso', who: w, amount: r2(a), from: k, to: '', every: 1, at: cur(), ov: {}, steps: {}, off: [] }]] : [])], `${w}: ${money(a)}, apuntado.`, '✅'); return true;
    },
  });
}
// Cómo se reparte. Viajan los porcentajes; los sueldos se quedan en este dispositivo
function splitForm(sid, k) {
  const old = split(sid), mem = store.getLocal('shareMoney', {}), auto = budget(sid, k).sum, mates2 = names(sid), ppl = old ? [...old.who.map((x) => x.n), ...mates2.filter((n) => mates(sid).includes(n) && !old.who.some((x) => norm(x.n) === norm(n)) && old.who.length < 2)] : mates2;
  const P = old ? pcts(old) : [], sal = mem.sal || {}, start = old ? (old.mode === 'igual' ? 'igual' : mem.by === 'sueldo' ? 'sueldo' : 'pct') : 'igual', even = (i) => (ppl.length === 2 ? 50 : i ? Math.round(10000 / ppl.length) / 100 : r2(100 - Math.round(10000 / ppl.length) / 100 * (ppl.length - 1)));
  openSheet({
    title: 'Cuánto pone cada parte', submit: 'Guardar',
    body: `${field('Presupuesto conjunto al mes (€)', `<input name="base" ${DEC} value="${old?.base ? num(old.base) : ''}" placeholder="${auto ? auto.toFixed(2).replace('.', ',') : 'Ej.: 1200'}">`, auto ? `Vacío, es lo que suma lo previsto: ahora ${money(auto)}. Se ajusta solo si cambia.` : 'Aún no hay nada previsto: pon una cantidad o apunta antes los pagos.')}
      ${ppl.length < 2 ? field('¿Con quién lo repartes?', '<input name="other" maxlength="30" required placeholder="Su nombre">') : ''}
      ${field('¿Cómo lo repartís?', chips('mode', [{ v: 'igual', l: ppl.length > 2 ? 'A partes iguales' : 'A medias' }, { v: 'pct', l: 'Por porcentaje' }, { v: 'sueldo', l: 'Según lo que gana cada uno' }], start))}
      ${['pct', 'sueldo'].map((w) => `<div data-w="${w}" class="grid2">${(ppl.length < 2 ? [...ppl, 'La otra persona'] : ppl).map((n, i) => field(w === 'pct' ? `${esc(n)} (%)` : `Sueldo de ${esc(n)} (€)`, `<input name="${w}${i}" ${DEC} value="${w === 'pct' ? num(P[i] ?? even(i)) : esc(sal[norm(n)] || (i ? '' : mem.salary || ''))}">`)).join('')}</div>`).join('')}
      <p class="lead" data-see aria-live="polite"></p><small class="hint">El reparto lo veis los dos. Los sueldos se quedan en este dispositivo.</small>`,
    footer: old ? '<button type="button" class="btn ghost danger-text" data-act="pv.nosplit">Quitar el reparto</button>' : '',
    onOpen(form) {
      const f = form.elements, n = Math.max(2, ppl.length), see = form.querySelector('[data-see]');
      form._calc = () => {
        const mode = form.querySelector('[name=mode]:checked').value, who2 = [...ppl, ...(ppl.length < 2 ? [String(f.other?.value || '').trim() || 'La otra persona'] : [])], total = euros(f.base.value) > 0 ? r2(euros(f.base.value)) : auto;
        let p = who2.map(() => 100 / n), s = [];
        if (mode === 'pct') p = who2.map((_, i) => euros(f[`pct${i}`].value) || 0);
        if (mode === 'sueldo') { s = who2.map((_, i) => euros(f[`sueldo${i}`].value) || 0); const t = s.reduce((a, b) => a + b, 0); p = s.map((x) => (t ? Math.round((x / t) * 10000) / 100 : 0)); if (t) p[n - 1] = r2(100 - p.slice(0, -1).reduce((a, b) => a + b, 0)); }
        return { mode, who2, total, p, s, ok: Math.abs(p.reduce((a, b) => a + b, 0) - 100) < 0.02 };
      };
      const draw = () => { const c = form._calc(); form.querySelectorAll('[data-w]').forEach((d) => { d.hidden = d.dataset.w !== c.mode; }); see.innerHTML = !c.ok ? (c.mode === 'pct' ? 'Los porcentajes tienen que sumar 100.' : 'Pon lo que gana cada uno.') : shares({ mode: 'pct', who: c.who2.map((x, i) => ({ n: x, p: c.p[i] })) }, c.total).map((x, i) => `${esc(x.n)}: <b>${money(x.v)}</b> <span class="muted">(${pctTxt(x.p)}${c.s[i] ? `, el ${pctTxt((x.v / c.s[i]) * 100)} de su sueldo` : ''})</span>`).join('<br>'); };
      // Con dos, al poner un porcentaje se ajusta el otro
      form.addEventListener('input', (e) => { const m = /^pct([01])$/.exec(e.target.name); if (m && n === 2) { const v = euros(e.target.value); if (v >= 0 && v <= 100) f[`pct${1 - m[1]}`].value = num(100 - v); } draw(); }); form.addEventListener('change', draw); draw();
    },
    onAction(act) { if (act !== 'pv.nosplit') return false; closeSheet(); put(sid, [['reparto', 'reparto', { deleted: true }]], 'Sin reparto. Lo ya ingresado se queda.'); return true; },
    onSubmit(o, form) {
      const c = form._calc(); if (!c.ok) return bad(c.mode === 'pct' ? 'Los porcentajes tienen que sumar 100.' : 'Pon lo que gana cada uno.');
      if (!(c.total > 0)) return bad('Pon el presupuesto conjunto o apunta antes algún pago.');
      if (c.who2.some((n) => !n || n === 'La otra persona')) return bad('Falta el nombre de la otra persona.');
      store.setLocal('shareMoney', { ...store.getLocal('shareMoney', {}), by: c.mode, ...(c.mode === 'sueldo' ? { sal: Object.fromEntries(c.who2.map((n, i) => [norm(n), c.s[i]])) } : {}) }, { silent: true });
      // Lo que cada cual tenía previsto ingresar a mano deja paso al reparto
      const ins = plans(sid).filter((p) => p.kind === 'in' && (!p.to || p.to >= cur()) && c.who2.some((n) => norm(n) === norm(p.who))).map((p) => ['previsto', ...gone(p, cur())]);
      put(sid, [['reparto', 'reparto', { mode: c.mode === 'igual' ? 'igual' : 'pct', who: c.who2.map((n, i) => ({ n, p: c.p[i] })), base: euros(o.base) > 0 ? r2(euros(o.base)) : 0, from: old?.from || cur() }], ...ins], 'Reparto guardado. Lo veis los dos.', '🤝'); return true;
    },
  });
}

// ---------- Preparar los meses ----------
function prep(sid, key, mode = 'one') {
  const l = plans(sid).filter((p) => inRange(p, key)), people = names(sid), sp = split(sid), months = Array.from({ length: 13 }, (_, n) => addM(cur(), n)), gone2 = new Set();
  const payers = [JOINT, ...people];
  const line = (p, i) => `<div class="card" data-row="${i}"><div class="er-rowhead"><b>${esc(nameOf(p))} <small class="muted">${KIND[p.kind]}</small></b><button type="button" class="er-x" data-x="${i}" aria-label="Quitar ${esc(nameOf(p))}">✕</button></div>
    <p class="small muted" data-goneline hidden>Se quitará ${p.from >= key ? '' : `desde ${monthName(key)} `}al guardar. <button type="button" class="btn ghost sm" data-unx="${i}">Deshacer</button></p>
    <div data-fields>${p.kind === 'in' ? '' : `<label><span>Concepto</span><input name="n${i}" maxlength="60" value="${esc(p.name)}"></label>`}<div class="grid2"><label><span>Importe (€)</span><input name="a${i}" data-amt inputmode="decimal" autocomplete="off" value="${num(amt(p, key))}"></label><label><span>¿Se repite?</span><select name="r${i}">${opts(REP, repOf(p))}</select></label></div>${p.kind === 'in' ? '' : `<label><span>Dónde cuenta</span><select name="g${i}">${opts(gList(), gOf(p))}</select></label>`}<label class="check-line"><input type="checkbox" name="x${i}" ${isOff(p, key) ? 'checked' : ''}> <span>Este mes no</span></label></div></div>`;
  const fresh = (v = {}) => `<div class="card" data-new><div class="grid2"><label><span>Qué es</span><select data-f="kind">${opts(Object.entries(KIND), v.kind || 'bill')}</select></label><label><span>¿Se repite?</span><select data-f="rep">${opts(REP, v.rep || 'mes')}</select></label></div>
    <label data-for="bill pot"><span>Concepto</span><input data-f="name" maxlength="60" value="${esc(v.name || '')}" placeholder="Ej.: luz, la compra"></label>
    <label data-for="in" hidden><span>¿Quién lo ingresa?</span><select data-f="who">${opts(people.map((x) => [x, x]), v.who)}</select></label>
    ${who() ? `<label data-for="bill"><span>¿Quién la paga?</span><select data-f="payer">${opts(payers.map((x) => [x, x]), v.payer || JOINT)}</select></label>` : ''}
    <label><span>Importe (€)</span><input data-f="amt" data-amt inputmode="decimal" autocomplete="off" value="${v.amount ? num(v.amount) : ''}" placeholder="0"></label>
    <label data-for="bill pot"><span>Dónde cuenta</span><select data-f="g">${opts(gList(), v.g || 'sv')}</select></label></div>`;
  // Si aún no hay nada previsto, se puede partir de lo del último mes apuntado
  const base = plans(sid).length ? null : [cur(), addM(cur(), -1)].map((k) => month(sid, k)).find((m) => m.bills.length || m.contrib.length);
  openSheet({
    title: 'Preparar próximos meses', submit: 'Guardar',
    body: `<p class="small muted">Lo veréis los dos. Al llegar cada mes, solo hay que confirmar.</p>${field('Mes', `<select name="month">${opts(months.map((k) => [k, m_utils.cap(monthName(k))]), key)}</select>`)}
      ${l.length ? field('Si cambias un importe, ¿cuánto dura?', chips('mode', [{ v: 'one', l: 'Solo ese mes' }, { v: 'from', l: 'Desde ese mes en adelante' }], mode)) : ''}
      <p data-tot aria-live="polite"></p>${base ? `<button type="button" class="btn soft wide" data-base>Partir de lo que ya tenéis apuntado (${base.bills.length + base.contrib.length})</button>` : ''}
      ${l.map(line).join('')}<div data-news>${l.length ? '' : fresh()}</div><button type="button" class="btn soft sm" data-plus>+ Añadir ${l.length ? 'algo' : 'otro'}</button>`,
    onOpen(form) {
      const news = form.querySelector('[data-news]');
      const show = (c) => { const k = c.querySelector('[data-f=kind]').value; c.querySelectorAll('[data-for]').forEach((e) => { e.hidden = !e.dataset.for.split(' ').includes(k); }); };
      const tot = () => {
        let inn = 0, out = 0; const add = (k, v, joint = true) => { if (k === 'in') inn += v; else if (joint) out += v; };
        l.forEach((p, i) => { if (!gone2.has(i) && !form.elements[`x${i}`].checked) add(p.kind, euros(form.elements[`a${i}`].value) || 0, isJoint(p)); });
        news.querySelectorAll('[data-new]').forEach((c) => add(c.querySelector('[data-f=kind]').value, euros(c.querySelector('[data-f=amt]').value) || 0, (c.querySelector('[data-f=payer]')?.value || JOINT) === JOINT));
        if (sp && key >= sp.from) { // con reparto: el presupuesto conjunto y lo que toca a cada parte
          const val = (c, f) => c.querySelector(`[data-f=${f}]`)?.value, list = [...plans(sid).filter((p) => !l.includes(p)), ...l.map((p, i) => ({ ...p, gone: gone2.has(i) || form.elements[`x${i}`].checked, ov: { ...(p.ov || {}), [key]: euros(form.elements[`a${i}`].value) || 0 } })), ...[...news.querySelectorAll('[data-new]')].map((c) => ({ kind: val(c, 'kind'), amount: euros(val(c, 'amt')) || 0, from: key, to: val(c, 'rep') === 'una' ? key : '', every: val(c, 'rep') === 'anual' ? 12 : 1, who: val(c, 'payer') || '', at: cur() }))];
          const b = budget(sid, key, list, sp.from), t = sp.base || b.sum; form.querySelector('[data-tot]').innerHTML = `Presupuesto conjunto: <b>${money(t)}</b>${b.year ? ` <span class="muted">(${money(b.year)} para lo anual)</span>` : ''}<br>${shares(sp, t).map((x) => `${esc(x.n)} <b>${money(x.v)}</b>`).join(' · ')}`; return;
        }
        const d = r2(inn - out); form.querySelector('[data-tot]').innerHTML = `Entran <b>${money(inn)}</b> · Salen <b>${money(out)}</b><br>${d < 0 ? 'Faltan' : 'Sobran'} <b>${money(Math.abs(d))}</b>`;
      };
      form.addEventListener('input', tot);
      form.addEventListener('change', (e) => {
        if (e.target.name === 'month') { const k = e.target.value, m = form.querySelector('[name=mode]:checked')?.value || mode; closeSheet(); setTimeout(() => prep(sid, k, m), 60); return; }
        const c = e.target.closest('[data-new]'); if (c) show(c); tot();
      });
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-plus]')) { news.insertAdjacentHTML('beforeend', fresh()); show(news.lastElementChild); tot(); return; }
        if (e.target.closest('[data-base]')) {
          news.innerHTML = [...base.contrib.map((c) => fresh({ kind: 'in', who: people.find((x) => norm(x) === norm(c.who)) || c.who, amount: c.amount })).slice(0, sp ? 0 : undefined), ...base.bills.map((b) => fresh({ kind: 'bill', name: b.name, payer: b.who || JOINT, amount: b.amount, g: gOf(b) }))].join('');
          if (!sp) base.contrib.forEach((c, i) => { const s = news.children[i].querySelector('[data-f=who]'); if (s.value !== c.who && !people.some((x) => norm(x) === norm(c.who))) s.insertAdjacentHTML('beforeend', `<option selected>${esc(c.who)}</option>`); });
          [...news.children].forEach(show); e.target.closest('[data-base]').remove(); tot(); return;
        }
        const b = e.target.closest('[data-x], [data-unx]'); if (!b) return;
        const i = Number(b.dataset.x ?? b.dataset.unx), off = 'x' in b.dataset, c = form.querySelector(`[data-row="${i}"]`);
        if (off) gone2.add(i); else gone2.delete(i);
        c.querySelector('[data-fields]').hidden = off; c.querySelector('[data-goneline]').hidden = !off; c.querySelector('[data-x]').hidden = off; tot();
      });
      news.querySelectorAll('[data-new]').forEach(show); tot();
    },
    onSubmit(o, form) {
      const l2 = [], from = o.mode === 'from';
      for (const [i, p] of l.entries()) {
        if (gone2.has(i)) { l2.push(gone(p, key)); continue; }
        const f = form.elements, a = euros(f[`a${i}`].value), name = p.kind === 'in' ? p.name : f[`n${i}`].value.trim();
        if (!name && p.kind !== 'in') return bad('A algo le falta el concepto.');
        if (!(a >= 0)) return bad(`Revisa el importe de ${nameOf(p)}.`);
        l2.push(...edited(p, key, { name, a, rep: f[`r${i}`].value, off: f[`x${i}`].checked, from, g: f[`g${i}`]?.value }));
      }
      for (const c of form.querySelectorAll('[data-new]')) {
        const v = (f) => String(c.querySelector(`[data-f=${f}]`)?.value || '').trim(), kind = v('kind'), a = euros(v('amt'));
        if (!v('amt') && (kind === 'in' || !v('name'))) continue;
        if (!(a > 0) || (kind !== 'in' && !v('name')) || (kind === 'in' && !v('who'))) return bad('A lo nuevo le falta el concepto o el importe.');
        l2.push([rid(), { kind, name: kind === 'in' ? 'Ingreso' : v('name'), who: kind === 'in' ? v('who') : kind === 'bill' && who() ? v('payer') : '', amount: a, ...(kind === 'in' ? {} : { g: v('g') }), from: key, to: v('rep') === 'una' ? key : '', every: v('rep') === 'anual' ? 12 : 1, at: cur(), ov: {}, steps: {}, off: [] }]);
      }
      put(sid, l2.map(([id, r]) => ['previsto', id, r]), `Guardado desde ${monthName(key)}. Lo veis los dos.`);
      return true;
    },
  });
}
const canIn = (sid) => gx().spaces().find((s) => s.sid === sid)?.role !== 'reader';
reg({
  'pv.open'(el) { if (canIn(el.dataset.s)) prep(el.dataset.s, el.dataset.k); },
  'pv.go'(el) { gx().setMonth(el.dataset.k); document.querySelector('.pv-top')?.scrollIntoView({ block: 'start' }); },
  'pv.new'(el) { if (canIn(el.dataset.s)) payForm(el.dataset.s, el.dataset.k, el.dataset.v); },
  'pv.edit'(el) { const { s, k, id } = el.dataset, p = plans(s).find((x) => x.id === id); if (p && canIn(s)) payForm(s, k, p.kind, p); },
  'pv.bill'(el) { const { s, k, id } = el.dataset, b = gx().listOf(s, 'bills').find((x) => x.id === id); if (b && canIn(s)) billForm(s, k, b); },
  'pv.in'(el) { if (canIn(el.dataset.s)) inForm(el.dataset.s, el.dataset.k, el.dataset.n || ''); },
  'pv.split'(el) { if (canIn(el.dataset.s)) splitForm(el.dataset.s, el.dataset.k); },
  // Ha llegado: pasa a estar apuntado de verdad
  'pv.ok'(el) {
    const { s: sid, k, id } = el.dataset, p = month(sid, k).wait.find((x) => x.id === id); if (!p) return;
    const date = k === cur() ? today() : p.day ? `${k}-${String(Math.min(p.day, new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0).getDate())).padStart(2, '0')}` : '';
    put(sid, [p.kind === 'in' ? ['contrib', `${k}-${gx().slug(p.who)}`, { who: p.who, amount: p.v, month: k }] : ['bills', rid(), { name: p.name, amount: p.v, month: k, pid: p.id, g: gOf(p), date, ...(p.who ? { who: p.who } : {}) }]], `«${nameOf(p)}», apuntado: ${money(p.v)}.`, '✅');
  },
  // Lo contrario: vuelve a estar por hacer
  'pv.undo'(el) {
    const { s: sid, k, id, c } = el.dataset, x = gx().listOf(sid, c).find((y) => y.id === id); if (!x || !canIn(sid)) return;
    const back = c === 'contrib' ? !parts(sid, k)?.l.some((y) => norm(y.n) === norm(x.who)) && !plans(sid).some((p) => p.kind === 'in' && norm(p.who) === norm(x.who) && inRange(p, k)) : !plans(sid).some((p) => inRange(p, k) && (p.id === x.pid || norm(p.name) === norm(x.name)));
    put(sid, [[c, id, { deleted: true }], ...(back ? [['previsto', rid(), { kind: c === 'contrib' ? 'in' : 'bill', name: x.name || 'Ingreso', who: x.who || '', amount: x.amount, ...(c === 'contrib' ? {} : { g: gOf(x) }), ...(x.date ? { day: Number(x.date.slice(8, 10)) } : {}), from: k, to: k, every: 1, at: cur(), ov: {}, steps: {}, off: [] }]] : [])], `«${x.name || x.who}», por hacer otra vez.`, '↩️');
  },
  'pv.add'(el) {
    const { s: sid, k, id } = el.dataset, p = plans(sid).find((x) => x.id === id); if (!p) return;
    openSheet({ title: `Gasto de «${p.name}»`, size: 'compact', submit: 'Apuntar', body: `<div class="grid2">${field('Importe (€)', `<input name="amount" ${DEC} required autofocus>`)}${field('Día', `<input type="date" name="date" value="${k === cur() ? today() : ''}">`)}</div>${field('Concepto (opcional)', `<input name="name" maxlength="60" placeholder="${esc(p.name)}">`)}`,
      onSubmit(o) { const a = euros(o.amount); if (!(a > 0)) return bad('Escribe el importe.'); put(sid, [['bills', rid(), { name: o.name || p.name, amount: r2(a), month: k, pid: p.id, g: gOf(p), date: o.date || '' }]], 'Apuntado.', '🧾'); return true; } });
  },
});
return { month, mine, view, plans, prep, split, budget, parts };
})();
