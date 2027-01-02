// ===== V3.5 · LO PREVISTO EN LA ESTACIÓN (la cuenta común, hasta 12 meses vista) =====
// Ingresos, facturas y presupuestos que se repiten o que vienen, para los dos: los ven y los cambian ambos.
// Colección `previsto` de cada espacio: { kind: 'in' | 'bill' | 'pot', name, who, amount, from, to, every: 1 | 12, ov, steps, off }.
// Lo de verdad sigue en `bills` y `contrib`: al llegar, se confirma y queda apuntado allí con `pid`. Así lo previsto nunca cuenta dos veces.
const m_previsto = (() => {
const { store } = m_store;
const { esc, norm, plural } = m_utils;
const { reg, openSheet, closeSheet, toast, field, chips } = m_ui;
const gx = () => window.__gx, JOINT = 'Cuenta conjunta';
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100, sum = (l, f) => r2(l.reduce((t, x) => t + (Number(f(x)) || 0), 0));
const money = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const addM = (k, d) => { const [y, n] = k.split('-').map(Number), x = new Date(Date.UTC(y, n - 1 + d, 1)); return x.toISOString().slice(0, 7); };
const monthName = (k) => new Date(`${k}-15T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
const cur = () => globalThis.__periodCasa?.(m_utils.today()) || m_utils.today().slice(0, 7);
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const KIND = { in: 'Ingreso', bill: 'Factura', pot: 'Presupuesto' }, ORDER = ['in', 'bill', 'pot'];
const REP = [['una', 'Solo ese mes'], ['mes', 'Cada mes'], ['anual', 'Cada año, en ese mes']];
const who = () => store.settings.billsMode === 'who';
const isJoint = (x) => !who() || !x.who || x.who === JOINT;

const plans = (sid) => gx().listOf(sid, 'previsto').sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, 'es'));
const inRange = (p, k) => p.from <= k && (!p.to || k <= p.to) && (p.every !== 12 || p.from.slice(5) === k.slice(5));
const isOff = (p, k) => (p.off || []).includes(k);
const amt = (p, k) => { if (p.ov?.[k] != null) return p.ov[k]; const s = Object.keys(p.steps || {}).filter((x) => x <= k).sort().at(-1); return s ? p.steps[s] : p.amount; };
const repOf = (p) => (p.every === 12 ? 'anual' : p.to && p.to === p.from ? 'una' : 'mes');
const nameOf = (p) => (p.kind === 'in' ? p.who || p.name : p.name);

// Un mes: lo apuntado de verdad, lo que aún se espera y los presupuestos con lo que llevan
function month(sid, k) {
  const bills = gx().listOf(sid, 'bills').filter((b) => b.month === k), contrib = gx().listOf(sid, 'contrib').filter((c) => c.month === k);
  const act = plans(sid).filter((p) => inRange(p, k) && !isOff(p, k)).map((p) => ({ ...p, v: r2(amt(p, k)) })), used = new Set(), pots = [], wait = [];
  const take = (p, all) => { // primero lo enlazado y luego lo que se llama igual
    const free = bills.filter((b) => !used.has(b.id)), l = free.filter((b) => b.pid === p.id), same = l.length ? l : free.filter((b) => !b.pid && norm(b.name) === norm(p.name)), hit = all ? same : same.slice(0, 1);
    hit.forEach((b) => used.add(b.id)); return hit;
  };
  for (const p of act.filter((x) => x.kind === 'pot')) { const l = take(p, true); pots.push({ p, l, spent: sum(l, (b) => b.amount) }); }
  const potBills = new Set(used);
  for (const p of act.filter((x) => x.kind === 'bill')) if (!take(p, false).length) wait.push(p);
  for (const p of act.filter((x) => x.kind === 'in')) if (!contrib.some((c) => norm(c.who) === norm(p.who))) wait.push(p);
  const past = k < cur(), w = past ? [] : wait, rest = bills.filter((b) => !potBills.has(b.id));
  const inn = r2(sum(contrib, (c) => c.amount) + sum(w.filter((p) => p.kind === 'in'), (p) => p.v));
  const out = r2(sum(rest.filter(isJoint), (b) => b.amount) + sum(w.filter((p) => p.kind === 'bill' && isJoint(p)), (p) => p.v) + sum(pots, (x) => (past ? x.spent : Math.max(x.p.v, x.spent))));
  return { bills: rest, contrib, wait: w, pots, inn, out, left: r2(inn - out), any: act.length > 0 };
}
// Lo que tengo previsto ingresar yo: así Control lo cuenta en los meses que vienen
function mine(k) {
  if (!gx() || k < cur()) return [];
  const me = [store.settings.name, store.getLocal('shareMoney', {}).who, globalThis.__myName?.()].map((x) => norm(x || '')).filter(Boolean);
  return gx().spaces().flatMap((sp) => month(sp.sid, k).wait.filter((p) => me.includes(norm(p.who || '')) && (p.kind === 'in' || (who() && p.who !== JOINT))));
}

// ---------- En la pantalla de la Estación ----------
const btn = (act, sid, label, cls = 'soft', x = '') => `<button type="button" class="btn ${cls} sm" data-act="${act}" data-s="${sid}" ${x}>${label}</button>`;
const waitRow = (sid, k, can) => (p) => `<div class="row pv-wait"><${can ? `button type="button" data-act="pv.open" data-s="${sid}" data-k="${k}"` : 'span'} class="row-main"><span class="row-title">${esc(nameOf(p))}</span><span class="row-meta">previsto${p.kind === 'bill' && who() && p.who ? ` · paga ${esc(p.who)}` : ''}</span></${can ? 'button' : 'span'}><strong>${money(p.v)}</strong>${can ? btn('pv.ok', sid, 'Ya está', 'soft', `data-k="${k}" data-id="${p.id}" aria-label="Ya está: ${esc(nameOf(p))}"`) : ''}</div>`;
function potCard(sid, k, can, del) {
  return ({ p, l, spent }) => {
    const left = r2(p.v - spent), pct = p.v ? Math.max(0, Math.min(100, (spent / p.v) * 100)) : 0;
    return `<div class="er-budget"><div class="er-budget-top"><strong>${esc(p.name)}</strong><span>${money(spent)} de ${money(p.v)}</span></div>
      <div class="er-bar" role="progressbar" aria-label="${esc(p.name)}: ${money(spent)} de ${money(p.v)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><i style="width:${pct}%;background:var(--er-art)"></i></div>
      <p class="small muted">${left < 0 ? `${money(-left)} por encima. Pasa, no pasa nada.` : `Quedan ${money(left)}`}</p>
      ${l.length ? `<details class="pv-det"><summary>${plural(l.length, 'gasto', 'gastos')}</summary><div class="list">${l.map((b) => `<div class="row"><span class="row-main"><span class="row-title">${esc(b.name)}</span></span><strong>${money(b.amount)}</strong>${del('bills', b.id)}</div>`).join('')}</div></details>` : ''}
      ${can ? `<div class="quick-row">${btn('pv.add', sid, 'Apuntar gasto', 'soft', `data-k="${k}" data-id="${p.id}"`)}</div>` : ''}</div>`;
  };
}
// Los doce meses que vienen, de un vistazo
function ahead(sid, can) {
  if (!plans(sid).length) return '';
  return `<details class="card er-fold" data-er="pv-next"><summary>Los próximos 12 meses</summary><div class="er-fold-in"><div class="list">${Array.from({ length: 13 }, (_, n) => { const k = addM(cur(), n), m = month(sid, k); return `<div class="row"><button type="button" class="row-main" data-act="pv.go" data-k="${k}"><span class="row-title">${m_utils.cap(monthName(k))}</span><span class="row-meta">Entran ${money(m.inn)} · Salen ${money(m.out)}</span></button><strong class="${m.left < 0 ? 'gx-neg' : 'gx-pos'}">${m.left < 0 ? '−' : ''}${money(Math.abs(m.left))}</strong></div>`; }).join('')}</div></div></details>`;
}
const prepBtn = (sid, k, can) => (can ? `<button type="button" class="btn primary wide" data-act="pv.open" data-s="${sid}" data-k="${k > cur() ? k : addM(cur(), 1)}">Preparar próximos meses</button>` : '');

// ---------- Preparar los meses ----------
const names = (sid) => { const l = [store.getLocal('shareMoney', {}).who || store.settings.name, ...gx().listOf(sid, 'members').map((m) => m.name), gx().partnerOf(sid)].map((x) => String(x || '').trim()).filter(Boolean); return l.filter((x, i) => l.findIndex((y) => norm(y) === norm(x)) === i); };
const euros = (v) => gx().parseEur(v);
const num = (n) => String(r2(n)).replace('.', ',');
const opts = (l, v) => l.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
const pctBox = () => { const my = store.getLocal('shareMoney', {}); return `<details class="pv-pct" data-pct hidden><summary>Calcularlo con un % del sueldo</summary><div class="grid2"><label><span>Sueldo (€)</span><input data-p="salary" inputmode="decimal" autocomplete="off" value="${esc(my.salary || '')}" placeholder="Ej.: 1500"></label><label><span>% que aporta</span><input data-p="pct" inputmode="decimal" autocomplete="off" value="${esc(my.pct || '')}" placeholder="Ej.: 40"></label></div><small class="hint">El sueldo y el % se quedan en este dispositivo.</small></details>`; };
function prep(sid, key, mode = 'one') {
  const l = plans(sid).filter((p) => inRange(p, key)), people = names(sid), months = Array.from({ length: 13 }, (_, n) => addM(cur(), n)), gone = new Set();
  const payers = [JOINT, ...people];
  const line = (p, i) => `<div class="card" data-row="${i}"><div class="er-rowhead"><b>${esc(nameOf(p))} <small class="muted">${KIND[p.kind]}</small></b><button type="button" class="er-x" data-x="${i}" aria-label="Quitar ${esc(nameOf(p))}">✕</button></div>
    <p class="small muted" data-goneline hidden>Se quitará ${p.from >= key ? '' : `desde ${monthName(key)} `}al guardar. <button type="button" class="btn ghost sm" data-unx="${i}">Deshacer</button></p>
    <div data-fields>${p.kind === 'in' ? '' : `<label><span>Concepto</span><input name="n${i}" maxlength="60" value="${esc(p.name)}"></label>`}<div class="grid2"><label><span>Importe (€)</span><input name="a${i}" data-amt inputmode="decimal" autocomplete="off" value="${num(amt(p, key))}"></label><label><span>¿Se repite?</span><select name="r${i}">${opts(REP, repOf(p))}</select></label></div>${p.kind === 'in' ? pctBox().replace(' hidden', '') : ''}<label class="check-line"><input type="checkbox" name="x${i}" ${isOff(p, key) ? 'checked' : ''}> <span>Este mes no</span></label></div></div>`;
  const fresh = (v = {}) => `<div class="card" data-new><div class="grid2"><label><span>Qué es</span><select data-f="kind">${opts(Object.entries(KIND), v.kind || 'bill')}</select></label><label><span>¿Se repite?</span><select data-f="rep">${opts(REP, v.rep || 'mes')}</select></label></div>
    <label data-for="bill pot"><span>Concepto</span><input data-f="name" maxlength="60" value="${esc(v.name || '')}" placeholder="Ej.: luz, la compra"></label>
    <label data-for="in" hidden><span>¿Quién lo ingresa?</span><select data-f="who">${opts(people.map((x) => [x, x]), v.who)}</select></label>
    ${who() ? `<label data-for="bill"><span>¿Quién la paga?</span><select data-f="payer">${opts(payers.map((x) => [x, x]), v.payer || JOINT)}</select></label>` : ''}
    <label><span>Importe (€)</span><input data-f="amt" data-amt inputmode="decimal" autocomplete="off" value="${v.amount ? num(v.amount) : ''}" placeholder="0"></label>${pctBox()}</div>`;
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
      const show = (c) => { const k = c.querySelector('[data-f=kind]').value; c.querySelectorAll('[data-for]').forEach((e) => { e.hidden = !e.dataset.for.split(' ').includes(k); }); c.querySelector('[data-pct]').hidden = k !== 'in'; };
      const tot = () => {
        let inn = 0, out = 0; const add = (k, v, joint = true) => { if (k === 'in') inn += v; else if (joint) out += v; };
        l.forEach((p, i) => { if (!gone.has(i) && !form.elements[`x${i}`].checked) add(p.kind, euros(form.elements[`a${i}`].value) || 0, isJoint(p)); });
        news.querySelectorAll('[data-new]').forEach((c) => add(c.querySelector('[data-f=kind]').value, euros(c.querySelector('[data-f=amt]').value) || 0, (c.querySelector('[data-f=payer]')?.value || JOINT) === JOINT));
        const d = r2(inn - out); form.querySelector('[data-tot]').innerHTML = `Entran <b>${money(inn)}</b> · Salen <b>${money(out)}</b><br>${d < 0 ? 'Faltan' : 'Sobran'} <b>${money(Math.abs(d))}</b>`;
      };
      form.addEventListener('input', (e) => {
        const box = e.target.closest('[data-pct]');
        if (box) { const g = (k) => euros(box.querySelector(`[data-p=${k}]`).value), v = r2((g('salary') * g('pct')) / 100); if (v > 0) box.closest('.card').querySelector('[data-amt]').value = num(v); }
        tot();
      });
      form.addEventListener('change', (e) => {
        if (e.target.name === 'month') { const k = e.target.value, m = form.querySelector('[name=mode]:checked')?.value || mode; closeSheet(); setTimeout(() => prep(sid, k, m), 60); return; }
        const c = e.target.closest('[data-new]'); if (c) show(c); tot();
      });
      form.addEventListener('click', (e) => {
        if (e.target.closest('[data-plus]')) { news.insertAdjacentHTML('beforeend', fresh()); show(news.lastElementChild); tot(); return; }
        if (e.target.closest('[data-base]')) {
          news.innerHTML = [...base.contrib.map((c) => fresh({ kind: 'in', who: people.find((x) => norm(x) === norm(c.who)) || c.who, amount: c.amount })), ...base.bills.map((b) => fresh({ kind: 'bill', name: b.name, payer: b.who || JOINT, amount: b.amount }))].join('');
          base.contrib.forEach((c, i) => { const s = news.children[i].querySelector('[data-f=who]'); if (s.value !== c.who && !people.some((x) => norm(x) === norm(c.who))) s.insertAdjacentHTML('beforeend', `<option selected>${esc(c.who)}</option>`); });
          [...news.children].forEach(show); e.target.closest('[data-base]').remove(); tot(); return;
        }
        const b = e.target.closest('[data-x], [data-unx]'); if (!b) return;
        const i = Number(b.dataset.x ?? b.dataset.unx), off = 'x' in b.dataset, c = form.querySelector(`[data-row="${i}"]`);
        if (off) gone.add(i); else gone.delete(i);
        c.querySelector('[data-fields]').hidden = off; c.querySelector('[data-goneline]').hidden = !off; c.querySelector('[data-x]').hidden = off; tot();
      });
      news.querySelectorAll('[data-new]').forEach(show); tot();
    },
    onSubmit(o, form) {
      const bad = (t) => { toast(t); return false; }, put = [], prev = addM(key, -1), from = o.mode === 'from';
      const cut = (x, f) => Object.fromEntries(Object.entries(x || {}).filter(([k]) => f(k)));
      for (const [i, p] of l.entries()) {
        if (gone.has(i)) { put.push([p.id, p.from >= key ? { deleted: true } : { ...p, to: prev }]); continue; }
        const a = euros(form.elements[`a${i}`].value), off = form.elements[`x${i}`].checked, name = p.kind === 'in' ? p.name : form.elements[`n${i}`].value.trim(), rep = form.elements[`r${i}`].value;
        if (!name && p.kind !== 'in') return bad('A algo le falta el concepto.');
        if (!(a >= 0)) return bad(`Revisa el importe de ${nameOf(p)}.`);
        const offs = [...(p.off || []).filter((k) => k !== key), ...(off ? [key] : [])];
        if (rep !== repOf(p)) { // cambia cada cuánto: lo de antes de este mes se queda como estaba
          const rec = { kind: p.kind, name, who: p.who, amount: a, from: key, to: rep === 'una' ? key : '', every: rep === 'anual' ? 12 : 1, ov: {}, steps: {}, off: off ? [key] : [] };
          if (p.from < key) { put.push([p.id, { ...p, to: prev }]); put.push([rid(), rec]); } else put.push([p.id, rec]);
          continue;
        }
        const rec = { ...p, name, off: offs };
        if (!off && a !== r2(amt(p, key))) {
          if (from && rep !== 'una') { rec.ov = cut(p.ov, (k) => k < key); rec.steps = { ...cut(p.steps, (k) => k < key), [key]: a }; } else rec.ov = { ...(p.ov || {}), [key]: a };
        }
        if (JSON.stringify(rec) !== JSON.stringify({ ...p, off: p.off || [] })) put.push([p.id, rec]);
      }
      for (const c of form.querySelectorAll('[data-new]')) {
        const v = (f) => String(c.querySelector(`[data-f=${f}]`)?.value || '').trim(), kind = v('kind'), a = euros(v('amt'));
        if (!v('amt') && (kind === 'in' || !v('name'))) continue;
        if (!(a > 0) || (kind !== 'in' && !v('name')) || (kind === 'in' && !v('who'))) return bad('A lo nuevo le falta el concepto o el importe.');
        put.push([rid(), { kind, name: kind === 'in' ? 'Ingreso' : v('name'), who: kind === 'in' ? v('who') : kind === 'bill' && who() ? v('payer') : '', amount: a, from: key, to: v('rep') === 'una' ? key : '', every: v('rep') === 'anual' ? 12 : 1, ov: {}, steps: {}, off: [] }]);
      }
      const box = [...form.querySelectorAll('[data-pct]')].find((b) => !b.hidden && b.open && euros(b.querySelector('[data-p=salary]').value) > 0);
      if (box) store.setLocal('shareMoney', { ...store.getLocal('shareMoney', {}), salary: box.querySelector('[data-p=salary]').value, pct: box.querySelector('[data-p=pct]').value, mode: 'pct' }, { silent: true });
      if (!put.length) return true;
      const old = put.map(([id]) => [id, plans(sid).find((p) => p.id === id)]);
      put.forEach(([id, r]) => gx().putMoney(sid, 'previsto', id, r));
      toast(`Guardado desde ${monthName(key)}. Lo veis los dos.`, { emoji: '📝', undo: () => old.forEach(([id, r]) => gx().putMoney(sid, 'previsto', id, r || { deleted: true })) });
      return true;
    },
  });
}
const canIn = (sid) => gx().spaces().find((s) => s.sid === sid)?.role !== 'reader';
reg({
  'pv.open'(el) { if (canIn(el.dataset.s)) prep(el.dataset.s, el.dataset.k); },
  'pv.go'(el) { gx().setMonth(el.dataset.k); document.querySelector('.pv-top')?.scrollIntoView({ block: 'start' }); },
  // Ha llegado: pasa a estar apuntado de verdad
  'pv.ok'(el) {
    const { s: sid, k, id } = el.dataset, p = month(sid, k).wait.find((x) => x.id === id); if (!p) return;
    const [c, rec, rr] = p.kind === 'in' ? ['contrib', `${k}-${gx().slug(p.who)}`, { who: p.who, amount: p.v, month: k }] : ['bills', rid(), { name: p.name, amount: p.v, month: k, pid: p.id, ...(p.who ? { who: p.who } : {}) }];
    gx().putMoney(sid, c, rec, rr);
    toast(`«${nameOf(p)}», apuntado: ${money(p.v)}.`, { emoji: '✅', undo: () => gx().putMoney(sid, c, rec, { deleted: true }) });
  },
  'pv.add'(el) {
    const { s: sid, k, id } = el.dataset, p = plans(sid).find((x) => x.id === id); if (!p) return;
    openSheet({ title: `Gasto de «${p.name}»`, size: 'compact', submit: 'Apuntar', body: field('Importe (€)', '<input name="amount" inputmode="decimal" autocomplete="off" required autofocus>') + field('Concepto (opcional)', `<input name="name" maxlength="60" placeholder="${esc(p.name)}">`),
      onSubmit(o) { const a = euros(o.amount); if (!(a > 0)) { toast('Escribe el importe.'); return false; } gx().putMoney(sid, 'bills', rid(), { name: o.name || p.name, amount: a, month: k, pid: p.id }); toast('Apuntado.', { emoji: '🧾' }); return true; } });
  },
});
return { month, mine, waitRow, potCard, ahead, prepBtn, plans, prep };
})();
