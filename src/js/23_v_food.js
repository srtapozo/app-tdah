// ===== js/views/food.js =====
const m_views_food = (() => {
const { store } = m_store;
const { esc, today, addDays, weekday, weekStart, fmtShort, fmtDate, cap, DAYS_LONG, WEEK_ORDER, diffDays, fmtMoney, num, norm, plural, relDay } = m_utils;
const { SECTIONS, guessSection, addToShopping, inPantry, ensureGenerated } = m_core;
const { actions, reg, regChange, regSubmit, openSheet, closeSheet, toast, tabs, field, empty, confirmSheet, toggle } = m_ui;
const { icon, svg } = m_icons;
// Menú semanal, Despensa y Compra conectados entre sí.






const ui = { ws: null, shopBy: 'seccion' };
const MEALS = [['desayuno', '☕ Desayuno'], ['almuerzo', '🥪 Almuerzo'], ['comida', '🍲 Comida'], ['merienda', '🍪 Merienda'], ['cena', '🌙 Cena']];
const secLabel = (id) => SECTIONS.find((s) => s.id === id)?.l || '📦 Otros';
const tagsOf = (r) => (r.tags?.length ? r.tags : ['Sin etiqueta']);
const byTag = (first) => [...new Set(store.all('recipes').flatMap(tagsOf))].sort((a, b) => (b === first) - (a === first) || a.localeCompare(b, 'es'))
  .map((t) => [t, store.all('recipes', (r) => tagsOf(r).includes(t))]);
const splitIng = (txt) => String(txt || '').split(/[,\n;]+/).map((x) => x.trim()).filter(Boolean);

function menuRec(ws) { return store.get('menus', ws) || { id: ws, days: {} }; }
function dishHistory() {
  const map = new Map();
  for (const m of store.all('menus').sort((a, b) => a.id.localeCompare(b.id))) {
    for (const d of Object.values(m.days || {})) for (const meal of Object.values(d || {})) {
      if (meal?.name) map.set(meal.name, meal.ing || []);
    }
  }
  return map;
}

const menuDates = () => Array.from({ length: 8 }, (_, n) => addDays(today(), (ui.off || 0) + n));
globalThis.__menuWrap = (html, head = 'Menú de la semana') => {
  const m = globalThis.__space() ? 'clasico' : store.settings.menuStyle || 'clasico';
  if (m === 'clasico') return html;
  const deco = m === 'nevera' ? '<div class="fridge-top" aria-hidden="true"><i>🍋</i><i>🍓</i><i>🥑</i></div>' : '';
  const title = m === 'carta' ? 'MENÚ' : head;
  return `<div class="mst mst-${m}">${deco}<div class="mst-in"><h2 class="mst-title">${title}</h2>${html}</div></div>`;
};
const mealBtn = (m, d) => `data-act="menu.edit" data-w="${weekStart(d)}" data-i="${diffDays(weekStart(d), d)}" data-k="${m}"`;
const dayMeals = (d) => menuRec(weekStart(d)).days?.[diffDays(weekStart(d), d)] || {};
// Los platos que comparten conmigo ese día
const X = () => globalThis.__shared, i7 = (d) => diffDays(weekStart(d), d);
const theirMeals = (d) => X().list('menus').filter((m) => m.id === weekStart(d)).flatMap((m) => Object.entries(m.days?.[i7(d)] || {}).filter(([, x]) => x?.name).map(([k, meal]) => ({ k, meal, m })));
const shMeal = ({ k, m }, d) => (m.can ? `data-act="sh.meal" data-s="${m.sp}" data-day="${d}" data-meal="${k}"` : 'disabled');
// El día de hoy, comida a comida
function todayMenu() {
  const d = today(), day = dayMeals(d), more = theirMeals(d);
  return `<section class="menu-day is-today menu-today"><div class="md-head">Hoy <span class="muted small">${cap(fmtDate(d))}</span></div>
    ${MEALS.map(([k, l]) => { const meal = day[k], has = !!meal?.name, sh = more.filter((x) => x.k === k).map((x) => `<div class="meal-row"><button type="button" class="meal-main" ${shMeal(x, d)}><span class="meal-k">${l}</span><span class="meal-n">${esc(x.meal.name)}</span><span class="meal-i">${X().tag(x.m)}${x.meal.ing?.length ? ` · ${esc(x.meal.ing.join(', '))}` : ''}</span></button></div>`).join('');
      if (!has && sh) return sh;
      return `${sh}<div class="meal-row ${has ? '' : 'is-free'} ${meal?.done ? 'is-done' : ''}"><button type="button" class="meal-main" ${mealBtn(k, d)}><span class="meal-k">${l}</span><span class="meal-n">${has ? esc(meal.name) : '+ Añadir'}</span>${has && meal.ing?.length ? `<span class="meal-i">${esc(meal.ing.join(', '))}</span>` : ''}</button>
        ${has ? meal.done ? '<span class="meal-ok">✓ Hecha</span>' : `<button type="button" class="check" data-act="meal.done" data-w="${weekStart(d)}" data-i="${diffDays(weekStart(d), d)}" data-k="${k}" aria-label="Marcar ${esc(meal.name)} como hecha"></button>` : ''}</div>`; }).join('')}</section>`;
}
// Cada día de la semana: lo que hay puesto y, en pequeño, lo que se puede añadir
function weekDay(d) {
  const day = dayMeals(d), more = theirMeals(d), set = MEALS.filter(([k]) => day[k]?.name && !day[k].done), free = MEALS.filter(([k]) => !day[k]?.name && !more.some((x) => x.k === k));
  return `<div class="menu-day"><div class="md-head">${cap(DAYS_LONG[WEEK_ORDER[diffDays(weekStart(d), d)]])} <span class="muted small">${fmtShort(d)}</span></div>
    ${set.map(([k, l]) => `<button type="button" class="meal" ${mealBtn(k, d)}><span class="meal-k">${l}</span><span class="meal-n">${esc(day[k].name)}</span>${day[k].ing?.length ? `<span class="meal-i">${esc(day[k].ing.join(', '))}</span>` : ''}</button>`).join('')}
    ${more.map((x) => `<button type="button" class="meal" ${shMeal(x, d)}><span class="meal-k">${MEALS.find(([k]) => k === x.k)?.[1] || ''}</span><span class="meal-n">${esc(x.meal.name)}</span><span class="meal-i">${X().tag(x.m)}</span></button>`).join('')}
    ${free.length ? `<div class="meal-free">${free.map(([k, l]) => `<button type="button" class="chip-btn" ${mealBtn(k, d)}>+ ${l.replace(/^\S+\s/, '')}</button>`).join('')}</div>` : ''}</div>`;
}
function menuTab() {
  const start = addDays(today(), ui.off || 0), days = menuDates().filter((d) => d !== today());
  const planned = days.filter((d) => MEALS.some(([k]) => dayMeals(d)[k]?.name) || theirMeals(d).length).length;
  return `
    ${globalThis.__caduca.kitchenCard()}
    ${globalThis.__menuWrap(`<div class="menu-one">${todayMenu()}</div>`, 'Menú de hoy')}
    <button type="button" class="fold-btn" data-act="menu.fold" aria-expanded="${!!ui.week}">${svg('agenda')}<span><strong>La semana</strong><small>${planned ? `${plural(planned, 'día', 'días')} con algo pensado` : 'Aún por pensar, sin prisa'}</small></span>${svg(ui.week ? 'x' : 'right')}</button>
    ${ui.week ? `<div class="week-nav">
      <button class="icon-btn" data-act="menu.week" data-v="-7" aria-label="7 días antes">${svg('left')}</button>
      <strong>${fmtShort(start)} – ${fmtShort(addDays(start, 7))}</strong>
      <button class="icon-btn" data-act="menu.week" data-v="7" aria-label="7 días después">${svg('right')}</button>
    </div>
    ${globalThis.__menuWrap(`<div class="menu-grid">${days.map(weekDay).join('')}</div>`)}` : ''}
    <div class="quick-row">
      <button class="btn soft" data-act="menu.toShop">🛒 Ingredientes a la compra</button>
      ${ui.week ? '<button class="btn soft" data-act="menu.copyPrev">📋 Repetir los 7 días anteriores</button>' : ''}
      ${X().addBtns('menus')}
    </div>`;
}

const LOCS = [['nevera', '🧊 Nevera'], ['alacena', '🗄️ Alacena'], ['congelador', '❄️ Congelador'], ['bano', '🛁 Baño']];
const guessLoc = (sec) => (sec === 'congelados' ? 'congelador' : ['lacteos', 'carne', 'fruta'].includes(sec) ? 'nevera' : 'alacena');
const locOf = (p) => p.loc || guessLoc(p.section);
const locLabel = (id) => (LOCS.find((l) => l[0] === id) || [id, id])[1];
const isoOf = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : today());
const stores = () => store.settings.stores || [];
function learn(name, patch) {
  const id = norm(name); if (!id) return;
  const cur = store.get('prodmem', id) || { id, name: name.trim(), durs: [] };
  if (patch.lastIn) {
    const buys = (cur.buys || []).filter((b) => b.d !== patch.lastIn), prev = (cur.buys || []).find((b) => b.d === patch.lastIn);
    patch = { ...patch, buys: [...buys, { d: patch.lastIn, p: num(patch.price ?? prev?.p ?? cur.price) || 0 }].slice(-60), snooze: '' };
  }
  if (patch.store && num(patch.price)) patch = { ...patch, prices: { ...(cur.prices || {}), [patch.store]: num(patch.price) } };
  // El tamaño se recuerda por supermercado: en cada uno puede ser distinto
  if (patch.store && 'size' in patch) patch = { ...patch, sizes: { ...(cur.sizes || {}), [patch.store]: patch.size || '' } };
  store.put('prodmem', { ...cur, ...patch });
}
globalThis.__shopLearn = (...a) => learn(...a);
// ¿Se vuelve a comprar cuando se acaba? `prodmem.re`: 'si', 'no' o sin contestar. Se pregunta la primera vez y se recuerda (V3.2).
// Se apunta antes de preguntar: si se cierra sin contestar, no se pierde nada.
const again = (name) => store.get('prodmem', norm(name))?.re || '';
function askAgain(name, drop, undo) {
  const opt = (v, t, s) => `<button type="button" class="energy-opt" data-act="re.${v}"><span><strong>${t}</strong><small>${s}</small></span></button>`;
  openSheet({
    title: `¿Vuelves a comprar «${name}»?`,
    body: `<p class="muted">Lo he puesto en la lista de la compra. Te lo pregunto solo esta vez.</p>${opt('si', 'Sí, siempre', 'Cada vez que se acabe, a la lista')}${opt('hoy', 'Esta vez no', 'Lo quito de la lista y ya te preguntaré')}${opt('no', 'No lo compro más', 'No vuelve solo a la lista')}${undo ? '<div class="stack"><button type="button" class="btn ghost" data-act="re.undo">Aún queda: a la despensa otra vez</button></div>' : ''}`,
    onAction(act) {
      if (!act.startsWith('re.')) return false;
      const v = act.slice(3); closeSheet();
      if (v === 'undo') { undo(); return true; }
      if (v !== 'hoy') learn(name, { re: v });
      if (v !== 'si') drop();
      toast(v === 'si' ? `«${name}», siempre a la lista cuando se acabe.` : v === 'no' ? `Vale, «${name}» no vuelve solo. Se cambia en Ajustes de La nevera.` : 'Vale, esta vez no.', { emoji: '🛒' });
      return true;
    },
  });
}
globalThis.__buyAgain = { of: again, ask: askAgain };
const againToggle = (name) => toggle('re', 'Volver a comprarlo cuando se acabe', again(name) !== 'no', 'Si lo apagas, no vuelve solo a la lista');
const saveAgain = (name, o) => { const v = o.re ? 'si' : 'no'; if (v === 'no' || again(name) === 'no') learn(name, { re: v }); };
function expired() { return store.all('pantry', (p) => p.expiry && p.expiry < today()); }
const parseQ = (txt) => { const m = String(txt || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*([a-zA-ZáéíóúñÁÉÍÓÚ]*)/); if (!m) return null; const u = norm(m[2] || ''), f = { kg: 1000, g: 1, l: 1000, ml: 1, cl: 10 }[u]; return f ? { v: parseFloat(m[1]) * f, k: u === 'kg' || u === 'g' ? 'm' : 'v' } : { v: parseFloat(m[1]), k: 'u' }; };
const fmtQ = (v, k) => (k === 'm' ? (v >= 1000 ? `${Math.round(v / 100) / 10} kg` : `${Math.round(v)} g`) : k === 'v' ? (v >= 1000 ? `${Math.round(v / 100) / 10} l` : `${Math.round(v)} ml`) : `${Math.round(v * 10) / 10}`);
window.__parseIng = (l) => parseIng(l);
function parseIng(line) {
  const m = String(line).trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|cl|ud|uds|u|unidades?|cucharadas?|cucharaditas?|latas?|dientes?)?\s+(?:de\s+)?(.+)$/i);
  return m ? { name: m[3].trim(), amount: parseFloat(m[1].replace(',', '.')), unit: (m[2] || '').toLowerCase() } : { name: String(line).trim(), amount: '', unit: '' };
}
// Pasa a la compra lo que falta o no alcanza (descontando la despensa)
function recipeToShop(r) {
  let added = 0, short = 0, have = 0;
  for (const ing of r.ings || []) {
    const pan = store.all('pantry', (p) => norm(p.name) === norm(ing.name))[0];
    const need = ing.amount ? parseQ(`${ing.amount} ${ing.unit || ''}`) : null;
    if (!pan) { if (addToShopping(ing.name, { qty: ing.amount ? `${ing.amount} ${ing.unit || ''}`.trim() : '' })) added++; continue; }
    const hv = parseQ(pan.qty);
    if (need && hv && need.k === hv.k && need.v > hv.v) { if (addToShopping(ing.name, { qty: fmtQ(need.v - hv.v, need.k) })) short++; } else have++;
  }
  return { added, short, have };
}
const avgOf = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
function lasts(m) {
  if (m.durs?.length) return Math.max(1, avgOf(m.durs));
  const d = (m.buys || []).map((b) => b.d).sort();
  return d.length > 1 ? Math.max(1, avgOf(d.slice(1).map((x, i) => diffDays(d[i], x)))) : 0;
}
function suggestions() {
  const t = today(), out = [];
  for (const m of store.all('prodmem')) {
    const avg = lasts(m); if (m.re === 'no' || !avg || !m.lastIn || (m.snooze && m.snooze > t)) continue;
    const due = addDays(m.lastIn, avg), left = diffDays(t, due);
    if (left > (avg >= 7 ? 2 : 1) || left < -Math.max(14, avg)) continue;
    if (store.all('shopping', (x) => prodKey(x.name) === prodKey(m.name)).length || store.all('pantry', (x) => prodKey(x.name) === prodKey(m.name)).length) continue;
    out.push({ m, avg, left });
  }
  return out.sort((a, b) => a.left - b.left).slice(0, 8);
}
function restockCard() {
  const l = suggestions();
  if (!l.length) return '';
  return `<section class="card restock"><h3 class="section-title">🔁 Toca reponer</h3>${l.map(({ m, avg, left }) => `<div class="row mini"><span class="row-main"><span class="row-title">${esc(m.name)}</span><span class="row-meta">Te dura unos ${plural(avg, 'día', 'días')} · ${left > 1 ? `quedarían ${left}` : left === 1 ? 'quedaría 1' : left === 0 ? 'toca hoy' : 'puede que ya no quede'}</span></span><button type="button" class="btn soft sm" data-act="rs.add" data-id="${esc(m.id)}">+ Lista</button><button type="button" class="btn ghost sm" data-act="rs.no" data-id="${esc(m.id)}">Aún queda</button><button type="button" class="btn ghost sm" data-act="rs.have" data-id="${esc(m.id)}">Ya está comprado</button><button type="button" class="btn ghost sm" data-act="rs.never" data-id="${esc(m.id)}">No lo compro más</button></div>`).join('')}</section>`;
}
globalThis.__restock = () => ((!globalThis.__modOn || globalThis.__modOn('cocina')) ? restockCard() : '');
const stU = { open: false, per: 'mes' };
function pantryStats() {
  const t = today(), pre = stU.per === 'mes' ? t.slice(0, 7) : t.slice(0, 4);
  const mem = store.all('prodmem');
  const rows = mem.map((m) => ({ m, b: (m.buys || []).filter((x) => x.d.startsWith(pre)), lost: (m.lost || []).filter((d) => d.startsWith(pre)).length, avg: lasts(m) }));
  const top = rows.filter((r) => r.b.length).sort((a, b) => b.b.length - a.b.length || a.m.name.localeCompare(b.m.name, 'es')).slice(0, 8);
  const max = top[0]?.b.length || 1;
  const spent = rows.reduce((a, r) => a + r.b.reduce((x, y) => x + (y.p || 0), 0), 0);
  const noPrice = rows.reduce((a, r) => a + r.b.filter((x) => !x.p).length, 0);
  const dur = rows.filter((r) => r.avg).sort((a, b) => a.avg - b.avg).slice(0, 8);
  const lost = rows.filter((r) => r.lost).sort((a, b) => b.lost - a.lost);
  const sec = (h, body, none) => `<p class="label">${h}</p>${body || `<p class="small muted">${none}</p>`}`;
  return `<details class="card pstats" ${stU.open ? 'open' : ''} data-pst><summary><strong>📊 Estadísticas</strong></summary>
    <div class="chips">${[['mes', 'Este mes'], ['año', 'Este año']].map(([k, l]) => `<button type="button" class="chip-btn ${stU.per === k ? 'on' : ''}" data-act="pst.per" data-v="${k}">${l}</button>`).join('')}</div>
    ${sec('Lo que más compras', top.map((r) => `<div class="st-bar"><span>${esc(r.m.name)}</span><i style="width:${Math.round((r.b.length / max) * 100)}%"></i><b>${r.b.length}</b></div>`).join(''), 'Se irá llenando con lo que pases de la compra a la despensa.')}
    ${sec('Cuánto te suele durar', dur.map((r) => `<div class="st-line"><span>${esc(r.m.name)}</span><b>${plural(r.avg, 'día', 'días')}</b></div>`).join(''), 'Pulsa «Se acabó» cuando algo se termine y lo calculo.')}
    ${sec('Gasto en compra (aprox.)', spent ? `<p class="st-big">${fmtMoney(spent)}</p>${noPrice ? `<p class="small muted">${plural(noPrice, 'compra sin precio', 'compras sin precio')}, no ${noPrice === 1 ? 'suma' : 'suman'}.</p>` : ''}` : '', 'Sin precios apuntados todavía.')}
    ${sec('Se te caducó', lost.map((r) => `<div class="st-line"><span>${esc(r.m.name)}</span><b>${plural(r.lost, 'vez', 'veces')}</b></div>`).join(''), 'Nada apuntado. 💚')}
  </details>`;
}
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details[data-pst]')) stU.open = e.target.open; }, true);
function markLost(p) { if (p && p.expiry && p.expiry < today()) { const m = store.get('prodmem', norm(p.name)); learn(p.name, { lost: [...(m?.lost || []), today()].slice(-40) }); } }
globalThis.__markLost = markLost;
reg({
  'pst.per'(el) { stU.per = el.dataset.v; store.emit({ ui: true }); },
  'rs.add'(el) { const m = store.get('prodmem', el.dataset.id); if (!m) return; addToShopping(m.name, { price: m.price, store: m.store }); toast(`«${m.name}» en la lista.`, { emoji: '🛒' }); },
  'rs.never'(el) { const m = store.get('prodmem', el.dataset.id); if (!m) return; learn(m.name, { re: 'no' }); toast(`«${m.name}» no vuelve solo a la lista.`, { emoji: '🛒', undo: () => learn(m.name, { re: m.re || '' }) }); },
  're.back'(el) { const m = store.get('prodmem', el.dataset.id); if (!m) return; learn(m.name, { re: 'si' }); globalThis.__reopenSet('cocina'); toast(`«${m.name}», otra vez a la lista cuando se acabe.`, { emoji: '🛒' }); },
  'shop.quit'(el) { const x = store.get('shopping', el.dataset.id); if (!x) return; store.del('shopping', x.id); toast(`«${x.name}» fuera de la lista.`, { emoji: '🛒', undo: () => store.put('shopping', x) }); },
  'rs.no'(el) { store.patch('prodmem', el.dataset.id, { snooze: addDays(today(), 3) }); toast('Vale, te lo recuerdo en 3 días.'); },
});
globalThis.__shopFill = (inp) => { const m = store.get('prodmem', norm(inp.value)), f = inp.form; if (!m || !f) return; if (m.price && f.price && !f.price.value) f.price.value = m.price; if (m.store && f.store) f.store.value = m.store; const z = m_envase.parse(m.sizes?.[m.store] || m.size); if (z && f.sizeN && !f.sizeN.value) { f.sizeN.value = z.n > 1 ? `${z.n} x ${z.one}` : String(z.one).replace('.', ','); f.sizeU.value = z.u; } };
const storeSel = (name, val) => `<select name="${name}" aria-label="Supermercado" class="sm-input"><option value="">Súper…</option>${stores().map((x) => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;

function pantryCards(items, groups) {
  const names = [...new Set(groups.flatMap((g) => g.list).map((p) => norm(p.name)))], order = LOCS.map(([id]) => id);
  return `<div class="list">${names.map((n) => { const all = items.filter((p) => norm(p.name) === n).sort((a, b) => order.indexOf(locOf(a)) - order.indexOf(locOf(b)));
    return `<div class="card pa-card"><h4>${esc(all[0].name)}</h4>${all.map((p) => { const d = p.expiry ? diffDays(today(), p.expiry) : null, at = p.sp ? `data-change="sh.panset" ${X().at(p)} ${p.can ? '' : 'disabled'}` : `data-change="pantry.set" data-id="${p.id}"`;
      return `<div class="pa-loc ${d !== null && d <= 3 ? 'soon' : ''}"><b>${(LOCS.find(([id]) => id === locOf(p)) || ['', ''])[1]}</b>${d !== null && d < 0 ? ' · caducado' : ''}${p.sp ? ` · ${X().tag(p)}` : ''}
        <div class="pa-grid"><label>Cantidad<input ${at} data-f="qty" value="${esc(p.qty || '')}"></label><label>Supermercado${p.sp ? `<input ${at} data-f="store" value="${esc(p.store || '')}">` : storeSel('store', p.store || '').replace('<select ', `<select ${at} data-f="store" `)}</label><label>Caduca<input type="date" ${at} data-f="expiry" value="${p.expiry || ''}"></label></div>
        ${p.sp ? (p.can ? `<div class="quick-row"><button type="button" class="btn ghost sm" data-act="sh.pan" ${X().at(p)}>Editar</button><button type="button" class="btn soft sm" data-act="sh.panout" ${X().at(p)}>Se acabó</button><button type="button" class="icon-btn sm" data-act="sh.del" ${X().at(p, 'pantry')} aria-label="Quitar">${svg('x')}</button></div></div>` : '</div>') : `<div class="quick-row"><button class="btn ghost sm" data-act="pantry.edit" data-id="${p.id}">Editar</button><button class="btn ghost sm" data-act="pantry.move" data-id="${p.id}">Mover</button><button class="btn soft sm" data-act="pantry.out" data-id="${p.id}">Se acabó</button><button class="icon-btn sm" data-act="pantry.del" data-id="${p.id}" aria-label="Quitar">${svg('x')}</button></div></div>`}`; }).join('')}</div>`; }).join('')}</div>`;
}
regChange({ 'pantry.set'(el) { const f = el.dataset.f; store.patch('pantry', el.dataset.id, { [f]: el.value || (f === 'expiry' ? null : '') }); } });
let paAdd = false;
// Lleva el cursor al campo en cuanto la pantalla lo muestre
function focusSoon(id) { let n = 0; const t = setInterval(() => { const e = document.getElementById(id); if (e?.offsetParent) { e.focus(); clearInterval(t); } else if (++n > 24) clearInterval(t); }, 40); }
reg({ 'pa.add'() { paAdd = !paAdd; store.emit({ ui: true }); if (paAdd) focusSoon('pantry-in'); } });

// ---------- Revisar la despensa: cada cuánto, a elegir en Ajustes. Es una tarea más del hogar ----------
const REV = 'rev-despensa', REV_OPT = [[0, 'No, gracias'], [7, 'Cada semana'], [14, 'Cada 15 días'], [30, 'Cada mes']];
const revChore = () => { const c = store.get('chores', REV); return c && !c.archived ? c : null; };
globalThis.__cocinaSet = () => {
  const c = revChore(), n = c ? Number(c.every) || 0 : 0, own = c && (c.mode === 'weekdays' || !REV_OPT.some(([v]) => v === n));
  return globalThis.__setSec('Revisar la despensa', `<div class="chips">${REV_OPT.map(([v, l]) => { const on = !own && n === v; return `<button type="button" class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-act="pan.rev" data-v="${v}">${l}</button>`; }).join('')}</div>
    ${c ? `${own ? `<p class="small">Ahora: ${esc(m_core.freqLabel(c))}.</p>` : ''}${field('Próxima revisión', `<input type="date" value="${esc(c.nextDue || today())}" min="${today()}" data-change="pan.revday">`)}` : ''}
    <small class="hint">${c ? `Sale como tarea de ${esc(globalThis.__name('hogar'))} el día que toca y, al hacerla, vuelve sola.` : `Si eliges una, saldrá como tarea de ${esc(globalThis.__name('hogar'))} cuando toque.`} Lo que caduca va aparte: te aviso tres días antes y sale en ${esc(globalThis.__name('hogar'))} el día que caduca.</small>`) + neverSet();
};
function neverSet() {
  const l = store.all('prodmem', (m) => m.re === 'no').sort((x, y) => x.name.localeCompare(y.name, 'es'));
  return l.length ? globalThis.__setSec('Lo que no vuelves a comprar', `<div class="list compact">${l.map((m) => `<div class="row mini"><span class="row-title">${esc(m.name)}</span><button type="button" class="btn ghost sm" data-act="re.back" data-id="${esc(m.id)}">Volver a comprarlo</button></div>`).join('')}</div><small class="hint">No vuelve solo a la lista al acabarse. Puedes apuntarlo a mano cuando quieras.</small>`) : '';
}
reg({
  'pan.rev'(el) {
    const v = Number(el.dataset.v), cur = store.get('chores', REV), on = revChore();
    if (!v) { if (on) { store.patch('chores', REV, { archived: true }); store.all('tasks', (t) => t.choreId === REV && m_core.isOpen(t)).forEach((t) => store.del('tasks', t.id)); } }
    else {
      // La primera, el próximo sábado
      const first = addDays(today(), (6 - weekday(today()) + 7) % 7 || 7);
      store.put('chores', { title: 'Revisar la despensa', emoji: '🥫', duration: 15, time: null, who: '', steps: [], ...(cur || {}), id: REV, mode: 'every', every: v, days: [], nextDue: on ? on.nextDue : first, archived: false });
      m_core.refreshChore(REV); ensureGenerated();
    }
    globalThis.__reopenSet('cocina');
  },
});
regChange({ 'pan.revday'(el) { if (!el.value || !revChore()) return; store.patch('chores', REV, { nextDue: el.value < today() ? today() : el.value }); m_core.refreshChore(REV); ensureGenerated(); toast('Cambiada.', { emoji: '🥫' }); } });

function pantryTab() {
  const items = [...store.all('pantry'), ...X().list('pantry')];
  const exp = expired();
  const groups = LOCS.map(([id, l]) => ({ id, l, list: items.filter((p) => (paQ || locOf(p) === paLoc) && locOf(p) === id && p.name.toLowerCase().includes(paQ)).sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999') || a.name.localeCompare(b.name)) }));
  return `
    ${restockCard()}
    <button type="button" class="btn primary wide" style="margin-bottom:10px" data-act="pa.add" aria-expanded="${paAdd}">${paAdd ? '✕ Cerrar' : '➕ Añadir producto'}</button>
    ${ticketBtn}
    <form class="add-form" data-submit="pantry.add" ${paAdd ? '' : 'hidden'}>
      <input id="pantry-in" name="name" list="shop-names" placeholder="Producto" required aria-label="Producto">
      <input name="price" inputmode="decimal" placeholder="Precio €" class="xs-input" aria-label="Precio (opcional)">
      ${storeSel('store', '')}
      <input name="qty" inputmode="decimal" placeholder="Cantidad" class="sm-input" aria-label="Cantidad">
      <select name="unit" class="sm-input" aria-label="Unidad">${['uds', 'g', 'kg', 'ml', 'l', 'raciones', 'latas'].map((u) => `<option>${u}</option>`).join('')}</select>
      <select name="loc" class="sm-input" aria-label="Ubicación">${LOCS.map(([id, l]) => `<option value="${id}">${l}</option>`).join('')}</select>
      <input type="date" name="expiry" aria-label="Caducidad (opcional)" title="Caducidad (opcional)">
      <button class="btn soft" type="submit">${svg('plus')}</button>
      ${X().destChips('pantry')}
    </form>
    ${exp.length ? `<div class="hint-card">🗑️ Hay ${plural(exp.length, 'producto caducado', 'productos caducados')}. <button class="link" data-act="pantry.toss">Tirarlos ahora</button></div>` : ''}
    ${findBox('pa.q', paQ, 'Buscar en toda la despensa')}${menuBtns('pa.loc', paLoc, LOCS.map(([id, l]) => [id, l, items.filter((p) => locOf(p) === id).length]))}
    ${items.length ? pantryCards(items, groups) : empty('🥫', 'Despensa vacía. Añade lo que tienes en casa (la caducidad es opcional).')}
    ${pantryStats()}`;
}

// Una sección que no existe (datos antiguos o de otra persona) cuenta como «Otros»: antes ese producto no salía ni en la lista ni en la foto
const secOf = (x) => (SECTIONS.some((s) => s.id === x.section) ? x.section : 'otros');
const bySec = (list) => SECTIONS.map((sec) => ({ l: sec.l, items: list.filter((x) => secOf(x) === sec.id).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')) })).filter((g) => g.items.length);
function ticketCanvas(list, head) {
  const W = 720, P = 48, F = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
  const m = document.createElement('canvas').getContext('2d');
  const wrap = (t, w, font) => { m.font = font; const out = []; let l = ''; for (let word of String(t).split(/\s+/)) {
    while (m.measureText(word).width > w) { let k = word.length - 1; while (k > 1 && m.measureText(word.slice(0, k)).width > w) k--; if (l) { out.push(l); l = ''; } out.push(word.slice(0, k)); word = word.slice(k); }
    const n = l ? `${l} ${word}` : word; if (m.measureText(n).width > w && l) { out.push(l); l = word; } else l = n; } if (l) out.push(l); return out; };
  const ops = []; let y = 78;
  const text = (t, size, o = {}) => ops.push({ t, y, x: o.x ?? (o.center ? W / 2 : P), a: o.center ? 'center' : o.right ? 'right' : 'left', f: `${o.b ? 'bold ' : ''}${size}px ${F}` });
  const rule = () => { ops.push({ rule: y }); y += 40; };
  text('LA NEVERA', 46, { center: true, b: true }); y += 46;
  text(head, 30, { center: true }); y += 38;
  text(fmtDate(today()), 24, { center: true }); y += 34; rule();
  for (const g of bySec(list)) {
    text(g.l.toUpperCase(), 24, { b: true }); y += 40;
    for (const it of g.items) {
      const price = num(it.price) ? fmtMoney(num(it.price)) : '';
      const lines = wrap(`${it.name}${it.size ? ` ${m_envase.canon(it.size)}` : ''}${it.qty ? ` x ${it.qty}` : ''}`, W - P * 2 - 46 - (price ? 150 : 0), `30px ${F}`);
      ops.push({ box: y - 23 });
      lines.forEach((l, i) => { text(l, 30, { x: P + 46 }); if (!i && price) text(price, 26, { x: W - P, right: true }); y += 40; });
      y += 6;
    }
    y += 10;
  }
  rule();
  const total = list.reduce((a, x) => a + num(x.price), 0);
  text(plural(list.length, 'producto', 'productos'), 26); if (total) text(`Aprox. ${fmtMoney(total)}`, 30, { x: W - P, right: true, b: true }); y += 56;
  text('¡Buena compra!', 26, { center: true }); y += 50;
  // Una lista larguísima se encoge un poco: hay móviles que no pintan una imagen tan alta
  const c = document.createElement('canvas'), k = Math.min(1, 12000 / y); c.width = Math.round(W * k); c.height = Math.round(y * k);
  const x = c.getContext('2d'); x.scale(k, k);
  x.fillStyle = '#fffdf8'; x.beginPath(); x.moveTo(0, 14);
  for (let i = 0; i < W; i += 24) { x.lineTo(i + 12, 0); x.lineTo(i + 24, 14); }
  x.lineTo(W, y - 14);
  for (let i = W; i > 0; i -= 24) { x.lineTo(i - 12, y); x.lineTo(i - 24, y - 14); }
  x.closePath(); x.fill();
  x.fillStyle = x.strokeStyle = '#1f1b16'; x.lineWidth = 2.5;
  for (const o of ops) {
    if (o.rule) { x.setLineDash([10, 8]); x.beginPath(); x.moveTo(P, o.rule - 14); x.lineTo(W - P, o.rule - 14); x.stroke(); x.setLineDash([]); }
    else if (o.box !== undefined) x.strokeRect(P, o.box, 24, 24);
    else { x.font = o.f; x.textAlign = o.a; x.fillText(o.t, o.x, o.y); }
  }
  return c;
}
async function showTicket(list, head = 'Comprar hoy') {
  let blob = null;
  try { const c = ticketCanvas(list, head); blob = await new Promise((ok) => c.toBlob(ok, 'image/png')) || await (await fetch(c.toDataURL('image/png'))).blob(); } catch (e) { console.error(e); }
  if (!blob) { toast('No he podido hacer la foto. Prueba otra vez.'); return; }
  const file = new File([blob], `${norm(head).replace(/\s+/g, '-')}-${today()}.png`, { type: 'image/png' }), url = URL.createObjectURL(blob);
  const canShare = !!navigator.canShare?.({ files: [file] });
  openSheet({
    title: '🧾 Tu lista, en foto',
    body: `<img class="tk-img" src="${url}" alt="${esc(head)}: ${esc(list.map((x) => x.name).join(', '))}">`,
    footer: `<button type="button" class="btn ${canShare ? 'soft' : 'primary'}" data-act="tk.save">⬇️ Guardar</button>${canShare ? '<button type="button" class="btn primary" data-act="tk.share">📤 Compartir</button>' : ''}`,
    onAction(act) {
      if (act === 'tk.save' && MOVIL) { m_movil.photo(file.name, blob).then((to) => toast(to ? `Guardada en ${to}.` : `No se ha podido guardar.${canShare ? ' Prueba con «Compartir».' : ''}`, { emoji: '🧾' })); return true; }
      if (act === 'tk.save') { const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); toast('Descargada. La tienes en Descargas.', { emoji: '🧾' }); return true; }
      if (act === 'tk.share') { navigator.share({ files: [file], title: head }).catch((e) => { if (e?.name !== 'AbortError') toast('No se ha podido compartir. Usa «Guardar».'); }); return true; }
      return false;
    },
  });
}
// ---------- Comprar hoy (V3.4) ----------
// Se escribe aquí mismo y queda marcado para hoy; también está en «Necesito», que es la misma lista. La marca vale solo ese día.
// Lo compartido viaja con su marca, así lo ven los dos. Con código de lector se marca solo en este dispositivo
const hoyLocal = () => { const h = store.getLocal('shopHoy', {}); return h.d === today() ? h.ids || [] : []; };
const isHoy = (x) => x.today === today() || hoyLocal().includes(x.id);
const pendingShop = () => [...store.all('shopping'), ...X().list('shopping')].filter((x) => !x.bought);
function markHoy(x, on) {
  if (isHoy(x) === on) return;
  if (!x.sp) store.patch('shopping', x.id, { today: on ? today() : '' });
  else if (x.can) X().hoy(x.sp, x.id, on);
  else { store.setLocal('shopHoy', { d: today(), ids: on ? [...hoyLocal(), x.id] : hoyLocal().filter((i) => i !== x.id) }, { silent: true }); store.emit({ ui: true }); }
}
function todayTab() {
  const list = pendingShop(), n = list.filter(isHoy).length, sp = globalThis.__space();
  const row = (x) => { const on = isHoy(x), at = x.sp ? X().at(x, 'shopping') : `data-id="${x.id}"`, mine = !x.sp || x.can;
    return `<div class="row mini hoy-row"><label class="hoy-l"><input type="checkbox" id="hoy-${x.id}" data-change="shop.hoy" ${at} ${on ? 'checked' : ''}><span class="row-main"><span class="row-title">${esc(x.name)}${((t) => (t ? ` <span class="muted">· ${esc(t)}</span>` : ''))(m_envase.both(on && mine ? '' : x.qty, x.size))}</span>${x.sp ? `<span class="row-meta">${X().tag(x)}</span>` : ''}</span></label>
      ${mine ? `<span class="hoy-r">${on ? `<span class="sh-n">${[['-1', 'Uno menos', '−'], ['1', 'Uno más', '+']].map(([d, l, t]) => `<button type="button" class="icon-btn sm" data-act="${x.sp ? 'sh.n' : 'shop.n'}" ${at} data-d="${d}" aria-label="${l}: ${esc(x.name)}">${t}</button>`).join(`<b>${globalThis.__units(x.qty)}</b>`)}</span>` : ''}<button type="button" class="icon-btn sm sh-x" data-act="${x.sp ? 'sh.quit' : 'shop.quit'}" ${at} aria-label="Quitar ${esc(x.name)} de la lista" title="Quitar">${svg('x')}</button></span>` : ''}</div>`; };
  return `<form class="add-form add-one" data-submit="shop.addHoy">
      <input id="hoy-in" name="name" list="shop-names" placeholder="¿Qué compras hoy?" required aria-label="Añadir a lo de hoy" autocomplete="off" enterkeyhint="done">
      <button class="btn primary" type="submit" aria-label="Añadir a lo de hoy">${svg('plus')}</button>
    </form>${X().destChips('shopping')}
    ${list.length ? `<div class="nbk shop-nb"><h3>${sp ? 'Víveres de hoy' : 'Comprar hoy'}</h3><p class="small muted">${n ? `${plural(n, 'producto', 'productos')} para hoy.` : 'Escribe arriba o marca lo que vas a comprar.'}</p>
      <button type="button" class="btn primary wide" data-act="shop.today">🧾 ${n ? `Foto de lo de hoy (${n})` : `Foto de toda la lista (${list.length})`}</button>
      <div class="quick-row">${n < list.length ? '<button type="button" class="btn soft sm" data-act="shop.hoyAll" data-v="1">Marcar todo</button>' : ''}${n ? '<button type="button" class="btn ghost sm" data-act="shop.hoyAll">Quitar marcas</button>' : ''}</div>
      ${bySec(list).map((g) => `<section class="shop-sec"><h4>${g.l}</h4><div class="list compact">${g.items.map(row).join('')}</div></section>`).join('')}</div>`
    : empty('🛒', 'Escribe arriba lo que vas a comprar y te lo saco en una foto.')}`;
}
reg({
  // Sin nada marcado, la foto es de toda la lista: nunca se queda en nada
  'shop.today'() {
    const all = pendingShop(), on = all.filter(isHoy); if (!all.length) { toast('Escribe antes lo que vas a comprar.'); document.getElementById('hoy-in')?.focus(); return; }
    return showTicket(on.length ? on : all, on.length ? 'Comprar hoy' : 'Lista de la compra');
  },
  'shop.hoyAll'(el) { pendingShop().forEach((x) => markHoy(x, !!el.dataset.v)); },
});
regChange({ 'shop.hoy'(el) { const x = pendingShop().find((y) => y.id === el.dataset.id && (y.sp || '') === (el.dataset.s || '')); if (x) markHoy(x, el.checked); } });
regSubmit({
  async 'shop.addHoy'(o, form) {
    if (!o.name) return;
    form.reset();
    const had = pendingShop().find((x) => (!x.sp || x.can) && norm(x.name) === norm(o.name));
    if (had && !isHoy(had)) { markHoy(had, true); toast('Ya estaba en la lista: lo he puesto para hoy.', { emoji: '🛒' }); return; }
    if (had) { actions[had.sp ? 'sh.n' : 'shop.n']({ dataset: { s: had.sp || '', id: had.id, d: '1' } }); toast('Ya estaba: he sumado uno.'); return; }
    const to = X().destOf('shopping');
    if (to) { X().add(to, 'shopping', { name: o.name, price: store.get('prodmem', norm(o.name))?.price || '', today: today() }); return; }
    if (inPantry(o.name) && !(await confirmSheet(`Ya tienes «${o.name}» en la despensa. ¿Lo apunto igualmente?`, { ok: 'Apuntar' }))) return;
    addToShopping(o.name, { today: today() });
  },
});
reg({ 'rs.have'(el) { const m = store.get('prodmem', el.dataset.id); if (m) { learn(m.name, { lastIn: today() }); toast('Anotado.'); } } });
function priceLine(name) {
  const c = m_envase.compare(store.get('prodmem', norm(name))), one = (x) => `${esc(x.store)} ${x.per ? `${x.per.txt}<small> (${esc(x.size)}, ${fmtMoney(x.price)})</small>` : fmtMoney(x.price)}`;
  return `<button type="button" class="link price-l" data-act="shop.price" data-n="${esc(name)}">${c.list.length ? c.list.map((x) => `${x === c.best ? '✅ Más barato: ' : ''}${one(x)}`).join(', ') : '+ Comparar precios'}</button>`;
}
reg({ 'shop.n'(el) {
  const x = store.get('shopping', el.dataset.id); if (!x) return;
  const q = String(Math.max(1, globalThis.__units(x.qty) + Number(el.dataset.d)));
  store.patch('shopping', x.id, { qty: q, price: globalThis.__total(globalThis.__one(x.price, x.qty), q) });
} });
reg({ 'shop.price'(el) {
  const name = el.dataset.n, mem = store.get('prodmem', norm(name)), c = m_envase.compare(mem);
  openSheet({ title: `Precio de ${name}`, submit: 'Guardar',
    body: `${c.list.length ? `<div class="list compact">${c.list.map((x) => `<div class="row mini pr-row"><span class="row-main"><span class="row-title">${x === c.best ? '✅ ' : ''}${esc(x.store)}</span><span class="row-meta">${[fmtMoney(x.price), esc(x.size)].filter(Boolean).join(' · ')}</span></span><strong>${x.per ? x.per.txt : ''}</strong><button type="button" class="icon-btn sm" data-act="pr.del" data-v="${esc(x.store)}" aria-label="Quitar el precio de ${esc(x.store)}">${svg('x')}</button></div>`).join('')}</div>${c.some ? '<p class="small muted">Para comparar bien, pon también cuánto trae cada envase.</p>' : ''}<p class="label">Apuntar otro</p>` : ''}
      ${field('Supermercado', storeSel('store', ''))}${field('Precio de un envase (€)', '<input name="price" inputmode="decimal" required>')}${m_envase.fields(mem?.size || '')}`,
    onOpen: m_envase.live,
    onAction(act, el2) { if (act !== 'pr.del') return false; const k = el2.dataset.v, m = store.get('prodmem', norm(name)), drop = (o) => Object.fromEntries(Object.entries(o || {}).filter(([x]) => x !== k)); store.put('prodmem', { ...m, prices: drop(m.prices), sizes: drop(m.sizes) }); closeSheet(); toast(`Quitado el precio de ${k}.`, { undo: () => store.put('prodmem', m) }); return true; },
    onSubmit(o) { if (!o.store || !num(o.price)) { toast('Elige supermercado y precio.'); return false; } learn(name, { store: o.store, price: o.price, size: m_envase.read(o) }); } });
}, 'shop.sub'(el) { ui.sub = el.dataset.v; store.emit({ ui: true }); } });
function shopTab() {
  const all = store.all('shopping'), old = all.filter((x) => x.bought && x.boughtAt && x.boughtAt < today());
  if (old.length) setTimeout(() => old.forEach((x) => store.del('shopping', x.id)));
  const items = [...all.filter((x) => !old.includes(x)), ...X().list('shopping')];
  const pending = items.filter((s) => !s.bought);
  const bought = items.filter((s) => s.bought), mineBought = bought.filter((s) => !s.sp).length;
  const total = items.reduce((a, s) => a + num(s.price), 0);
  const inCart = bought.reduce((a, s) => a + num(s.price), 0);
  const bySuper = ui.shopBy === 'super';
  const groups = bySuper
    ? [...new Set(items.map((s) => s.store || ''))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b))).map((k) => ({ l: k ? `🏪 ${esc(k)}` : '🏪 Sin supermercado', list: items.filter((s) => (s.store || '') === k) }))
    : SECTIONS.map((sec) => ({ l: sec.l, list: items.filter((s) => secOf(s) === sec.id) })).filter((g) => g.list.length);
  groups.forEach((g) => { g.list = g.list.filter((x) => !x.bought); });
  groups.splice(0, groups.length, ...groups.filter((g) => g.list.length), ...(bought.length ? [{ l: '✓ Marcado (se quita mañana)', list: bought }] : []));
  groups.forEach((g) => g.list.sort((a, b) => Number(a.bought) - Number(b.bought) || a.name.localeCompare(b.name)));
  const names = [...new Set([...store.all('prodmem').map((m) => m.name), ...store.all('pantry').map((p) => p.name)])];
  return `
    <datalist id="shop-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="chips shop-tabs">${[['need', 'Necesito'], ['today', 'Comprar hoy'], ['ticket', 'Subir ticket']].map(([v, l]) => `<button type="button" class="chip-btn ${(ui.sub || 'need') === v ? 'on' : ''}" data-act="shop.sub" data-v="${v}">${l}</button>`).join('')}</div>
    ${ui.sub === 'today' ? todayTab() : ui.sub === 'ticket' ? ticketBtn : `${restockCard()}
    <form class="add-form add-one" data-submit="shop.add">
      <input id="shop-in" name="name" list="shop-names" oninput="globalThis.__shopFill(this)" placeholder="¿Qué hace falta?" required aria-label="Producto" autocomplete="off">
      <button class="btn primary" type="submit" aria-label="Añadir a la lista">${svg('plus')}</button>
      <details class="add-more"><summary>Precio, tamaño y supermercado (opcional)</summary><div><input name="price" inputmode="decimal" placeholder="€ aprox." class="xs-input" aria-label="Precio aproximado (opcional)">${storeSel('store', '')}${m_envase.fields('', { label: false })}</div></details>
    </form>${X().destChips('shopping')}
    <div class="quick-row"><button class="chip-btn ${!bySuper ? 'on' : ''}" data-act="shop.by" data-v="seccion">Por sección</button><button class="chip-btn ${bySuper ? 'on' : ''}" data-act="shop.by" data-v="super">Por supermercado</button><button class="btn ghost sm" data-act="shop.stores">🏪 Mis supermercados</button></div>
    ${items.length ? `
      <p class="small muted">${plural(pending.length, 'pendiente', 'pendientes')}${total ? ` · Estimado: <strong>${fmtMoney(total)}</strong>${inCart ? ` · En el carro: ${fmtMoney(inCart)}` : ''}` : ''}${items.some((s) => !num(s.price)) ? ` · ${items.filter((s) => !num(s.price)).length} sin precio` : ''}</p>
      <div class="nbk shop-nb"><h3>Lista de la compra</h3>${groups.map((g) => { const sub = g.list.reduce((a, s) => a + num(s.price), 0); return `<section class="shop-sec"><h4>${g.l}${bySuper && sub ? ` <span class="muted small">· ${fmtMoney(sub)}</span>` : ''}</h4><div class="list compact">${g.list.map((s) => `<div class="row mini ${s.bought ? 'is-done' : ''}">
        <label class="check-wrap"><input type="checkbox" ${s.sp ? `data-change="sh.buy" ${X().at(s)} ${s.can ? '' : 'disabled'}` : `data-change="shop.toggle" data-id="${s.id}"`} ${s.bought ? 'checked' : ''} aria-label="Comprado"><span class="check ${s.bought ? 'on' : ''}"></span></label>
        <button class="row-main" ${s.sp ? (s.can ? `data-act="sh.shop" ${X().at(s)}` : 'disabled') : `data-act="shop.edit" data-id="${s.id}"`}><span class="row-title">${esc(s.name)}${s.qty || s.size ? ` <span class="muted">· ${esc(m_envase.both(s.qty, s.size))}</span>` : ''}</span>${s.sp || (!bySuper && s.store) ? `<span class="row-meta">${[s.sp && X().tag(s), !bySuper && s.store && `🏪 ${esc(s.store)}`].filter(Boolean).join(' · ')}</span>` : ''}</button>
        ${s.sp && !s.can ? '' : s.bought ? (s.sp ? `<button type="button" class="icon-btn sm" data-act="sh.del" ${X().at(s, 'shopping')} aria-label="Quitar ${esc(s.name)}">${svg('x')}</button>` : '') : `<span class="sh-n">${[['-1', 'Uno menos', '−'], ['1', 'Uno más', '+']].map(([n, l, t]) => `<button type="button" class="icon-btn sm" ${s.sp ? `data-act="sh.n" ${X().at(s)}` : `data-act="shop.n" data-id="${s.id}"`} data-d="${n}" aria-label="${l}">${t}</button>`).join(`<b>${globalThis.__units(s.qty)}</b>`)}</span><button type="button" class="icon-btn sm sh-x" data-act="${s.sp ? 'sh.quit' : 'shop.quit'}" ${s.sp ? X().at(s, 'shopping') : `data-id="${s.id}"`} aria-label="Quitar ${esc(s.name)} de la lista" title="Quitar">${svg('x')}</button>`}${s.price ? `<span class="small muted">${fmtMoney(num(s.price))}${globalThis.__units(s.qty) > 1 ? `<br>${fmtMoney(num(globalThis.__one(s.price, s.qty)))} c/u` : ''}</span>` : ''}
        ${s.bought ? '' : priceLine(s.name)}
      </div>`).join('')}</div></section>`; }).join('')}</div>
      ${mineBought ? `<button class="btn primary wide sticky-cta" data-act="shop.toPantry">🥫 Pasar ${plural(mineBought, 'comprado', 'comprados')} a la despensa</button>` : ''}`
    : empty('🛒', 'Lista vacía. Añade cosas o envía los ingredientes del menú.')}`}
    `;
}

const RC = ['Pasta', 'Pizza', 'Arroces', 'Carne', 'Pescado', 'Ensaladas', 'Legumbres', 'Sopas y cremas', 'Postres', 'Otros'];
const rcOf = (r) => r.cat || [['Pizza', /pizza/i], ['Pasta', /pasta|macarr|espagu|tallar|lasa/i], ['Arroces', /arroz|paella|risotto/i], ['Ensaladas', /ensalada/i], ['Sopas y cremas', /sopa|crema de|puré/i], ['Legumbres', /lenteja|garbanzo|alubia/i], ['Pescado', /pescado|merluza|salm|atún|bacalao/i], ['Carne', /carne|pollo|cerdo|ternera|albóndiga/i], ['Postres', /tarta|bizcocho|flan|galleta/i]].find(([, x]) => x.test(r.name || ''))?.[0] || 'Otros';
let rcCat = '', rcQ = '', paLoc = '', paQ = '';
const findBox = (k, v, l) => `<input type="search" class="bod-q" data-change="${k}" value="${esc(v)}" placeholder="${l}" aria-label="${l}">`;
const menuBtns = (act, cur, list) => `<div class="bod-menu">${list.map(([id, l, n]) => `<button type="button" class="chip-btn ${cur === id ? 'on' : ''}" aria-pressed="${cur === id}" data-act="${act}" data-v="${esc(id)}">${l} <small>${n}</small></button>`).join('')}</div>`;
const rcHead = () => { const all = [...store.all('recipes'), ...X().list('recipes')]; return findBox('rc.q', rcQ, 'Buscar receta') + menuBtns('rc.cat', rcCat, RC.map((c) => [c, c, all.filter((r) => rcOf(r) === c).length])); };
reg({ 'rc.cat'(el) { rcCat = rcCat === el.dataset.v ? '' : el.dataset.v; store.emit({ ui: true }); }, 'pa.loc'(el) { paLoc = paLoc === el.dataset.v ? '' : el.dataset.v; store.emit({ ui: true }); } });
regChange({ 'rc.q'(el) { rcQ = el.value.trim().toLowerCase(); store.emit({ ui: true }); }, 'pa.q'(el) { paQ = el.value.trim().toLowerCase(); store.emit({ ui: true }); } });
function recetasTab() {
  const every = [...store.all('recipes'), ...X().list('recipes')], list = every.filter((r) => (!rcCat || rcOf(r) === rcCat) && r.name.toLowerCase().includes(rcQ)).sort((a, b) => tagsOf(a)[0].localeCompare(tagsOf(b)[0], 'es') || a.name.localeCompare(b.name));
  return `<div class="quick-row"><button class="btn primary sm" data-act="rec.new">+ Receta</button>${X().addBtns('recipes')}</div>
    ${rcHead()}
    ${!rcCat && !rcQ && every.length ? '<p class="muted small">Elige una categoría o busca.</p>' : list.length ? `<div class="list cards">${list.map((r) => (r.sp ? `<div class="card"><button class="row-main" ${r.can ? `data-act="sh.item2" ${X().at(r, 'recipes')}` : 'disabled'}><strong>📖 ${esc(r.name)}</strong><span class="small muted">${X().tag(r)}${r.minutes ? ` · ⏱️ ${r.minutes} min` : ''}${r.servings ? ` · ${plural(r.servings, 'ración', 'raciones')}` : ''}</span></button></div>` : `<div class="card">
      <button class="row-main" data-act="rec.edit" data-id="${r.id}"><strong>📖 ${esc(r.name)}</strong>${r.from ? `<span class="small muted">Del recetario de ${esc(r.from)}</span>` : ''}<span class="small muted">${r.minutes ? `⏱️ ${r.minutes} min · ` : ''}${r.servings ? `${plural(r.servings, 'ración', 'raciones')} · ` : ''}${plural((r.ings || []).length, 'ingrediente', 'ingredientes')}${r.tags?.length ? ` · 🏷️ ${esc(r.tags.join(', '))}` : ''}</span></button>
      <div class="quick-row"><button class="btn soft sm" data-act="rec.menu" data-id="${r.id}">📅 Al menú</button><button class="btn soft sm" data-act="rec.shop" data-id="${r.id}">🛒 Lo que falta</button><button class="btn ghost sm" data-act="rec.cook" data-id="${r.id}">👩‍🍳 Cociné</button></div></div>`)).join('')}</div>`
    : empty('📖', 'Aún no hay recetas. Añade las que sueles hacer y las uso para el menú y la compra.', '<button class="btn primary" data-act="rec.new">+ Receta</button>')}`;
}

const __default = {
  title: 'La nevera',
  render({ params }) {
    if (!ui.ws) ui.ws = weekStart(today());
    const tab = params[0] || 'menu';
    const shopN = store.count('shopping', (s) => !s.bought) + X().list('shopping').filter((s) => !s.bought).length;
    return `
      <header class="page-head"><div><p class="eyebrow"><a href="#/inicio">Mi espacio</a></p><h1>${icon('cocina')} La nevera</h1></div><a class="icon-btn" href="#/compartido" aria-label="Compartir" title="Compartir">${svg('send')}</a></header>
      ${globalThis.__garden() ? m_garden.header('cocina') : ''}
      ${tabs([{ id: 'menu', label: '🍽️ Menú' }, { id: 'recetas', label: '📖 Recetas' }, { id: 'despensa', label: '🥫 Despensa' }, { id: 'compra', label: `🛒 Compra${shopN ? ` (${shopN})` : ''}` }], tab, 'food.tab')}
      <div class="tab-body">${tab === 'despensa' ? pantryTab() : tab === 'compra' ? shopTab() : tab === 'recetas' ? recetasTab() : menuTab()}</div>`;
  },
};

reg({
  'food.tab'(el) { location.hash = `#/cocina/${el.dataset.v}`; },
  'menu.fold'() { ui.week = !ui.week; if (!ui.week) ui.off = 0; store.emit({ ui: true }); },
  // Del botón «+»: abre la siguiente comida de hoy que esté libre
  'menu.next'() {
    const d = today(), h = new Date().getHours(), from = h < 10 ? 0 : h < 13 ? 1 : h < 16 ? 2 : h < 19 ? 3 : 4, day = dayMeals(d);
    const k = [...MEALS.slice(from), ...MEALS.slice(0, from)].map(([x]) => x).find((x) => !day[x]?.name) || MEALS[from][0];
    actions['menu.edit']({ dataset: { w: weekStart(d), i: String(diffDays(weekStart(d), d)), k } });
  },
  'shop.focus'() { if ((ui.sub || 'need') !== 'need') { ui.sub = 'need'; store.emit({ ui: true }); } focusSoon('shop-in'); },
  'menu.week'(el) { ui.off = (ui.off || 0) + Number(el.dataset.v); store.emit({ ui: true }); },
  'menu.edit'(el) {
    const i = el.dataset.i, k = el.dataset.k;
    ui.ws = el.dataset.w;
    const m = menuRec(ui.ws);
    const meal = m.days?.[i]?.[k] || { name: '', ing: [] };
    const hist = dishHistory();
    openSheet({
      title: `${cap(DAYS_LONG[WEEK_ORDER[i]])} · ${(MEALS.find((x) => x[0] === k) || [k, k])[1].replace(/^\S+\s/, '')}`,
      body: `
        <div hidden>${field('', `<select name="pick"><option value="">Elegir…</option>${byTag(cap(k)).map(([t, l]) => `<optgroup label="${esc(t)}">${l.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}${(window.__sharedRecipes?.() || []).map((r) => `<option value="${r.key}">${esc(r.name)} (de ${esc(r.from)})</option>`).join('')}</select>`)}</div>
        ${field('Plato o primero', `<input name="name" list="dishes" value="${esc((meal.name || '').split(' · ')[0])}" placeholder="Ej.: lentejas">
          <datalist id="dishes">${[...new Set([...store.all('recipes').map((r) => r.name), ...hist.keys()])].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`)}
        ${field('Segundo (opcional)', `<input name="name2" list="dishes" value="${esc((meal.name || '').split(' · ')[1] || '')}">`)}
        ${field('Postre u otro (opcional)', `<input name="name3" list="dishes" value="${esc((meal.name || '').split(' · ').slice(2).join(' · '))}">`)}
        ${field('Ingredientes', `<textarea name="ing" rows="3" placeholder="Separados por comas: lentejas, zanahoria, cebolla">${esc((meal.ing || []).join(', '))}</textarea>`, 'Si eliges un plato que ya usaste, se rellenan solos.')}${repeatHTML(Number(i), k)}`,
      footer: meal.name ? '<button type="button" class="btn ghost danger-text" data-act="meal.clear">Vaciar</button>' : '',
      onOpen(form) {
        sheetForm = form;
        const nameIn = form.querySelector('[name=name]');
        const ingIn = form.querySelector('[name=ing]');
        ['name', 'name2', 'name3'].forEach((n) => form.querySelector(`[name=${n}]`).addEventListener('change', (e) => {
          const t = e.target.value.trim(), box = e.target.parentElement; box.querySelector('.new-rec')?.remove(); if (!t) return;
          const r = store.all('recipes').find((x) => x.name.toLowerCase() === t.toLowerCase());
          if (r) { const p = form.querySelector('[name=pick]'); p.value = r.id; if (n === 'name') p.value = r.id; ingIn.value = [...new Set([...splitIng(ingIn.value), ...(r.ings || []).map((x) => x.name)])].join(', '); return; }
          const b = document.createElement('button'); b.type = 'button'; b.className = 'btn soft sm new-rec'; b.textContent = `¿Crear receta nueva «${t}»? Sí`;
          b.onclick = () => { form.requestSubmit(); setTimeout(() => recipeEditor({ name: t, servings: 2, ingText: '', notes: '' }), 350); };
          box.appendChild(b);
        }));
        form.querySelector('[name=pick]').addEventListener('change', (e) => {
          const r = store.get('recipes', e.target.value) || window.__sharedRecipes?.().find((x) => x.key === e.target.value); if (!r) return;
          const free = ['name', 'name2', 'name3'].map((n) => form.querySelector(`[name=${n}]`)).find((x) => !x.value.trim());
          if (!free) return;
          free.value = r.name;
          ingIn.value = [...splitIng(ingIn.value), ...(r.ings || []).map((x) => x.name)].join(', ');
        });
        nameIn.addEventListener('input', () => {
          const h = hist.get(nameIn.value);
          if (h && !ingIn.value.trim()) ingIn.value = h.join(', ');
        });
      },
      onAction(act) {
        if (act === 'meal.clear') { saveMeal(i, k, null); closeSheet(); return true; }
        return false;
      },
      onSubmit(o) {
        o.name = [o.name, o.name2, o.name3].filter(Boolean).join(' · ');
        for (const x of window.__sharedRecipes?.() || []) if (o.name.split(' · ').includes(x.name) && !store.all('recipes', (r) => r.name === x.name).length) { const { key, id, ...rest } = x; store.put('recipes', { ...rest, id: `sh-${id}`, ings: String(x.ingText || '').split('\n').filter(Boolean).map(window.__parseIng) }); }
        const rid = store.all('recipes', (r) => r.name === o.name)[0]?.id;
        const dish = o.name ? { name: o.name, ing: splitIng(o.ing), ...(rid ? { recipeId: rid } : {}) } : null;
        saveMeal(i, k, dish && meal.frozen && meal.name === o.name ? { ...dish, frozen: true } : dish);
        if (!dish) return;
        const over = sheetForm.querySelector('[name=over]').checked, frozen = sheetForm.querySelector('[name=frz]').checked;
        let skipped = 0;
        for (const box of sheetForm.querySelectorAll('[name=d]:checked')) {
          const ws = weekStart(box.value), n = diffDays(ws, box.value), days = JSON.parse(JSON.stringify(menuRec(ws).days || {}));
          if (days[n]?.[k]?.name && !over) { skipped++; continue; }
          days[n] = { ...(days[n] || {}), [k]: frozen ? { ...dish, frozen: true } : dish };
          store.put('menus', { id: ws, days });
        }
        if (skipped) toast(`${plural(skipped, 'día ya tenía plato y se ha quedado', 'días ya tenían plato y se han quedado')} igual.`);
      },
    });
  },
  'menu.toShop'() {
    let added = 0, skipped = 0, already = 0;
    const seen = new Set();
    for (const d of menuDates().map((x) => menuRec(weekStart(x)).days?.[diffDays(weekStart(x), x)])) for (const meal of Object.values(d || {})) {
      for (const ing of (meal?.frozen ? [] : meal?.ing || [])) {
        const n = norm(ing);
        if (seen.has(n)) continue;
        seen.add(n);
        if (inPantry(ing)) { skipped++; continue; }
        if (addToShopping(ing)) added++; else already++;
      }
    }
    if (!seen.size) { toast('Este menú aún no tiene ingredientes.'); return; }
    toast(`${plural(added, 'añadido', 'añadidos')} a la compra${skipped ? ` · ${skipped} ya en la despensa` : ''}${already ? ` · ${already} ya estaban en la lista` : ''}.`, { emoji: '🛒' });
  },
  'menu.copyPrev'() {
    let n = 0;
    for (const d of menuDates()) {
      const p = addDays(d, -7), from = menuRec(weekStart(p)).days?.[diffDays(weekStart(p), p)] || {};
      const ws = weekStart(d), i = diffDays(ws, d), days = JSON.parse(JSON.stringify(menuRec(ws).days || {}));
      for (const [k, meal] of Object.entries(from)) if (meal?.name && !days[i]?.[k]?.name) { days[i] = { ...(days[i] || {}), [k]: { ...meal } }; n++; }
      store.put('menus', { id: ws, days });
    }
    toast(n ? `${plural(n, 'plato copiado', 'platos copiados')} en los huecos libres.` : 'No había nada que copiar.');
  },
  'pantry.out'(el) {
    const p = store.get('pantry', el.dataset.id);
    store.del('pantry', p.id);
    addToShopping(p.name, { section: p.section, price: p.price, store: p.store });
    toast(`«${p.name}» pasa a la lista de la compra.`, { emoji: '🛒', undo: () => { store.put('pantry', p); const s = store.all('shopping', (x) => norm(x.name) === norm(p.name) && !x.bought)[0]; if (s) store.del('shopping', s.id); } });
  },
  'pantry.del'(el) { globalThis.__markLost?.(store.get('pantry', el.dataset.id)); const snap = store.snapshot('pantry', el.dataset.id); store.del('pantry', el.dataset.id); toast('Quitado.', { undo: () => store.restore('pantry', snap) }); },
  'shop.edit'(el) {
    const s = store.get('shopping', el.dataset.id);
    openSheet({
      title: 'Editar producto',
      body: `${field('Producto', `<input name="name" value="${esc(s.name)}" required>`)}
        <div class="grid2">${field('Cantidad', `<input name="qty" value="${esc(s.qty || '')}">`)}${field('Precio estimado (€)', `<input name="price" inputmode="decimal" value="${esc(s.price || '')}">`)}</div>
        ${field('Sección', `<select name="section">${SECTIONS.map((x) => `<option value="${x.id}" ${x.id === s.section ? 'selected' : ''}>${x.l}</option>`).join('')}</select>`)}`,
      footer: '<button type="button" class="btn ghost danger-text" data-act="shop.del">Quitar</button>',
      onAction(act) { if (act === 'shop.del') { store.del('shopping', s.id); closeSheet(); return true; } return false; },
      onSubmit(o) { store.patch('shopping', s.id, { name: o.name, qty: o.qty, price: o.price, section: o.section }); },
    });
  },
  'shop.toPantry'() {
    const bought = store.all('shopping', (s) => s.bought);
    for (const s of bought) {
      if (!inPantry(s.name)) store.put('pantry', { name: s.name, qty: s.qty || '', section: s.section, expiry: null });
      store.del('shopping', s.id);
    }
    toast(`${plural(bought.length, 'producto guardado', 'productos guardados')} en la despensa.`, { emoji: '🥫' });
  },
});

// ---------- Leer un ticket ----------
// Se lee renglón a renglón. Lo que la lectura suele perder se arregla aquí: la coma de un precio («190 €»), el «1 ud» leído como «lud» o un nombre en dos renglones
const TK = {
  money: /-?\d+,\d{2}~?(?!\d)/g,
  val: (t) => num(String(t).replace('~', '')),
  out: (n) => n.toFixed(2).replace('.', ','),
  line: (raw) => raw.replace(/[|¦]/g, ' ').replace(/(\d)\s*[.,]\s*(\d{2})(?!\d)/g, '$1,$2').replace(/-\s+(?=\d+,\d{2})/g, '-').replace(/%\s?€/g, '€').replace(/(?<![\d,])(\d{1,4})(\d{2}) ?€/g, '$1,$2~ ').replace(/€|EUR/g, ' ').replace(/\s+/g, ' ').trim(),
};
function parseTicket(text) {
  const items = []; let total = '', pay = '', sold = 0, day = '', prev = '', table = false, closed = false;
  const add = (name, qty, price) => { if (/[a-záéíóúñ]{2}/i.test(name)) items.push({ name: name.charAt(0).toUpperCase() + name.slice(1).toLowerCase(), qty, price }); };
  for (const raw of text.split('\n')) {
    const l = TK.line(raw), nums = l.match(TK.money);
    const dt = !day && l.match(/\b(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})\b/);
    if (dt) { const d = `${dt[3].length === 2 ? '20' : ''}${dt[3]}-${dt[2]}-${dt[1]}`; if (!Number.isNaN(Date.parse(d)) && d <= today() && diffDays(d, today()) < 120) day = d; }
    // La cabecera de los productos: lo de antes era el resumen, no la compra. Puede haber más de una (varios vendedores)
    if (/descripci[oó]n/i.test(l) && !nums) { if (!closed) items.length = 0; closed = false; table = /cantidad|\bcant\b/i.test(l); prev = ''; continue; }
    if (/\btotal\b/i.test(l) && !/sub ?total/i.test(l) && nums) {
      const v = nums.at(-1).replace('~', ''); prev = '';
      if (/sin (promo|dto|desc)|ahorr|descuento|total (de )?iva\b/i.test(l)) continue;
      if (/a pagar/i.test(l)) pay ||= v; else if (/\bventa\b/i.test(l)) sold += TK.val(v); else total ||= v;
      if (items.length) { closed = true; if (!/\bventa\b/i.test(l)) break; }
      continue;
    }
    if (closed) continue;
    if (/\biva\b|tarjeta|efectivo|cambio|entrega|sub ?total|\bc\.?i\.?f\b|\bn\.?i\.?f\b|tel[eé]f|factura/i.test(l)) { prev = ''; continue; }
    // «2 ud 0,95 1,90»: cuántas, a cuánto y el total
    const u = l.match(/^(.*?)(?:^|\s)(\d{1,3}|[lI|])\s?uds?\b\.?\s*(.*)$/i);
    if (u) {
      const n = Number(u[2]) || 1, rest = u[3].replace(/(?<![\d,])(\d{1,4})(\d{2})(?![\d,])/g, '$1,$2~'), m = rest.match(TK.money) || [], unit = m.length > 1 || (m[0] && /\d/.test(rest.slice(rest.indexOf(m[0]) + m[0].length))) ? TK.val(m[0]) * n : 0;
      let v = m.length ? TK.val(m.at(-1)) : 0;
      if (unit && Math.abs(v - unit) > 0.02 && (m.length < 2 || m.at(-1).endsWith('~'))) v = unit; // el precio por unidad se ha leído mejor que el total
      if (v > 0) { add([table && prev, u[1]].filter(Boolean).join(' ').trim(), String(n), TK.out(v)); prev = ''; continue; }
    }
    if (!nums) { prev = /[a-záéíóúñ]{3}/i.test(l) ? l : ''; continue; }
    const price = l.match(/(-?\d+,\d{2})~?(?: ?[A-Z*]{1,2})?$/i);
    if (!price) continue;
    // Una oferta: se resta de la compra, no es un producto
    if (price[1].startsWith('-')) { if (items.length) items.at(-1).off = TK.out(TK.val(items.at(-1).off || 0) + Math.abs(TK.val(price[1]))); prev = ''; continue; }
    if (/^(ofertas?|cup[oó]n|descuento|dto|promoci[oó]n|ahorr)/i.test(l)) { prev = ''; continue; }
    const weight = l.match(/(\d+[.,]\d{1,3}) ?kg/i), by = !weight && l.match(/\d+,\d{2}~? ?x ?(\d{1,2})(?=\s)/i);
    let name = l.slice(0, by ? by.index : price.index).replace(/\d+[.,]\d{1,3}~? ?(kg)?( ?x)?|\/ ?kg|€/gi, '').trim(), qty = '';
    const q = name.match(/^(\d{1,2}) ?[xX]? +(?=\D)/);
    if (q) { qty = q[1]; name = name.slice(q[0].length); } else if (by) qty = by[1];
    name = name.replace(/ x$/i, '').trim();
    if (weight) { qty = `${weight[1]} kg`; if (!/[a-záéíóúñ]{3}/i.test(name)) name = prev.replace(/^\d{1,2} /, ''); else if (table && prev) name = `${prev} ${name}`; }
    prev = '';
    add(name, qty, price[1]);
  }
  return { items, total: pay || total || (sold ? TK.out(sold) : ''), pay: !!pay, day };
}
// Los renglones, por dónde está cada palabra en la foto: así un nombre en dos líneas se queda junto a su precio
function ticketRows(words) {
  const ws = (words || []).filter((w) => w.text?.trim() && w.bbox).map((w) => ({ t: w.text.trim(), x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 }));
  if (!ws.length) return '';
  const hs = ws.map((w) => w.h).sort((a, b) => a - b), H = hs[hs.length >> 1], rows = [];
  for (const w of ws.sort((a, b) => a.y - b.y)) { const r = rows.slice(-4).find((x) => Math.abs(x.y - w.y) < H * 0.42); if (r) { r.w.push(w); r.y = r.w.reduce((a, x) => a + x.y, 0) / r.w.length; } else rows.push({ y: w.y, w: [w] }); }
  rows.forEach((r) => { r.w.sort((a, b) => a.x - b.x); r.num = r.w.some((w) => /\d\s?[€%]|\d[.,]\d{2}|^\S{0,3}uds?$/i.test(w.t)); r.pre = []; r.post = []; });
  for (const r of rows.filter((x) => !x.num && !x.w.some((w) => /\d/.test(w.t)))) {
    const n = rows.filter((x) => x.num).sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y))[0];
    if (n && Math.abs(n.y - r.y) < H * 0.98) { (r.y < n.y ? n.pre : n.post).push(...r.w); r.gone = true; }
  }
  const order = (l) => l.sort((a, b) => (Math.abs(a.y - b.y) < H * 0.6 ? a.x - b.x : a.y - b.y));
  return rows.filter((r) => !r.gone).map((r) => { order(r.pre); order(r.post); const k = r.w.findIndex((w) => /\d/.test(w.t) || /^\S{0,3}uds?$/i.test(w.t)), at = r.num && k >= 0 ? k : r.w.length; return [...r.pre, ...r.w.slice(0, at), ...r.post, ...r.w.slice(at)].map((w) => w.t).join(' '); }).join('\n');
}
const tkSum = (t) => Math.round(t.items.reduce((a, p) => a + num(p.price) - num(p.off || 0), 0) * 100) / 100;
const tkFits = (t) => !!t.total && !!t.items.length && Math.abs(tkSum(t) - num(t.total)) < 0.02;
// De las dos formas de leerlo, la que cuadra con el total; si no, la que encuentra más productos
function readTicket(data) {
  const a = parseTicket(data.text || ''), b = parseTicket(ticketRows(data.words));
  const best = tkFits(b) ? b : tkFits(a) ? a : b.items.length > a.items.length ? b : a, other = best === a ? b : a;
  return { ...best, total: best.total || other.total, day: best.day || other.day };
}
// Varias capturas del mismo ticket: lo que se repite entre una y otra cuenta una sola vez
function mergeTickets(list) {
  const key = (p) => norm(p.name).replace(/[^a-z0-9]/g, ''), alike = (a, b) => { const x = key(a), y = key(b); if (x === y || (x.length > 3 && y.length > 3 && (x.includes(y) || y.includes(x)))) return true; const g = (s) => new Set([...s].slice(1).map((c, i) => s[i] + c)), A = g(x), B = g(y); return [...A].filter((k) => B.has(k)).length * 2 >= (A.size + B.size) * 0.6; };
  const same = (a, b) => alike(a, b) && (num(a.price) === num(b.price) || (a.qty || '') === (b.qty || ''));
  const both = (a, b) => ({ ...(key(b).length > key(a).length ? b : a), ...(a.off || b.off ? { off: num(a.off || 0) >= num(b.off || 0) ? a.off : b.off } : {}) });
  const at = (A, B, i) => B.every((p, j) => !A[i + j] || same(A[i + j], p)); // B puesta sobre A a partir de i
  let acc = list[0].items;
  for (const { items: B } of list.slice(1)) {
    let best = null;
    for (let i = -(B.length - 1); i < acc.length; i++) { const n = Math.min(acc.length, i + B.length) - Math.max(0, i); if (n > 0 && (i >= 0 ? at(acc, B, i) : at(B, acc, -i)) && (!best || n > best.n)) best = { i, n }; }
    if (!best) { acc = [...acc, ...B]; continue; }
    const from = Math.min(0, best.i), to = Math.max(acc.length, best.i + B.length), out = [];
    for (let k = from; k < to; k++) { const a = acc[k], b = B[k - best.i]; out.push(a && b ? both(a, b) : a || b); }
    acc = out;
  }
  const t = list.find((x) => x.pay && x.total) || list.find((x) => x.total);
  return { items: acc, total: t?.total || '', day: list.find((x) => x.day)?.day || '' };
}

let ocrLib = null;
const loadOcr = () => ocrLib || (ocrLib = new Promise((ok, ko) => {
  const t = document.createElement('script');
  t.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  t.onload = () => ok(window.Tesseract); t.onerror = () => { ocrLib = null; ko(new Error('red')); };
  document.head.appendChild(t);
}));
async function ticketImage(file) {
  const img = await createImageBitmap(file), k = Math.min(1, Math.max(2200 / Math.max(img.width, img.height), Math.min(1080 / Math.min(img.width, img.height), Math.sqrt(16e6 / (img.width * img.height))))); // una captura larga no se encoge: dejaría de leerse
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  const x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(1.4)'; x.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function ticketStart() {
  let form, busy = false;
  openSheet({
    title: 'Leer ticket',
    body: `<p class="small muted">La foto se lee en tu móvil. La primera vez necesita internet. Ponlo liso, con buena luz y sin sombras. Si no cabe entero, elige varias fotos o capturas a la vez: lo que se repita cuenta una sola vez.</p>
      ${field('Supermercado', storeSel('store', ''))}
      ${field('Fotos o capturas del ticket', '<input type="file" name="photo" accept="image/*" multiple>')}
      <p class="small" data-status aria-live="polite"></p>`,
    submit: 'Leer',
    onOpen(f) { form = f; },
    onSubmit(o) {
      const files = [...form.querySelector('[name=photo]').files].slice(0, 8), status = form.querySelector('[data-status]');
      if (!files.length) { status.textContent = 'Elige o haz una foto primero.'; return false; }
      if (busy) return false;
      const go = form.querySelector('.sheet-foot [type=submit]'), lock = (on) => { busy = on; if (go) { go.disabled = on; go.classList.toggle('is-busy', on); go.textContent = on ? 'Leyendo…' : 'Leer'; } form.querySelectorAll('input, select').forEach((x) => { x.disabled = on; }); };
      lock(true); status.textContent = 'Leyendo el ticket… puede tardar un poco.';
      (async () => {
        try {
          const T = await loadOcr(), w = await T.createWorker('spa');
          const read = []; let text = '';
          for (const [i, file] of files.entries()) {
            if (files.length > 1) { status.textContent = `Leyendo ${i + 1} de ${files.length}…`; if (go) go.textContent = `Leyendo ${i + 1} de ${files.length}…`; }
            const { data } = await w.recognize(await ticketImage(file)); read.push(readTicket(data)); text += `\n${data.text}`;
          }
          await w.terminate();
          if (!form.isConnected) return;
          const t = mergeTickets(read), shop = o.store || stores().find((x) => norm(x) && ` ${norm(text).replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${norm(x).replace(/[^a-z0-9]+/g, ' ').trim()} `)) || '';
          closeSheet(); setTimeout(() => ticketReview(t, shop), 250);
        } catch { lock(false); status.textContent = 'No se ha podido leer. Revisa la conexión o prueba con otra foto.'; }
      })();
      return false;
    },
  });
}
const words = (n) => prodKey(n).split(' ').filter((w) => w.length > 3);
// Lo que corriges en un ticket se recuerda para el siguiente
const tkFix = (raw) => { const m = store.settings.tkFix || {}; return m[norm(raw)] || String(raw).split(' ').map((w) => m[`w:${norm(w)}`] || w).join(' '); };
function tkLearn(raw, name) {
  if (!raw || raw === name) return;
  const m = { ...(store.settings.tkFix || {}), [norm(raw)]: name }, a = raw.split(' '), b = name.split(' ');
  if (a.length === b.length) a.forEach((w, i) => { if (norm(w) !== norm(b[i])) m[`w:${norm(w)}`] = b[i]; });
  store.setSettings({ tkFix: m });
}
const similar = (n) => (n && !store.all('shopping', (x) => prodKey(x.name) === prodKey(n)).length ? store.all('shopping', (x) => words(x.name).some((w) => words(n).includes(w)))[0] : null);
const tkAsk = (p) => { const x = similar(p.name); return x ? `<label class="tk-same"><input type="checkbox" class="tk-is" data-id="${esc(x.id)}"> ¿Es «${esc(x.name)}» de tu lista?</label>` : ''; };
const tkRow = (p) => `<div class="tk-row" data-raw="${esc(p.raw || '')}"><input class="tk-name" value="${esc(p.name || '')}" placeholder="Producto" aria-label="Producto"><input class="tk-size" value="${esc(p.size || '')}" placeholder="Trae: 1 kg" aria-label="Cuánto trae el envase (opcional)"><button type="button" data-tk-del aria-label="Borrar">×</button><input class="tk-qty" value="${esc(p.qty || '')}" placeholder="Cant." aria-label="Cantidad"><input class="tk-price" inputmode="decimal" value="${esc(p.price || '')}" placeholder="€" aria-label="Precio"><input class="tk-exp" type="date" aria-label="Caducidad (opcional)">${tkAsk(p)}</div>`;
function ticketReview({ items, total, day = '' }, shop) {
  items = items.map((p) => ({ ...p, raw: p.name, name: tkFix(p.name), size: m_envase.parse(p.qty) && !/^\d+$/.test(p.qty) ? '' : m_envase.canon(p.name) }));
  let form;
  const adds = tkSum({ items }), off = items.reduce((a, p) => a + num(p.off || 0), 0), sum = total || TK.out(adds);
  const check = !items.length || !total ? '' : tkFits({ items, total }) ? `Cuadra con el total del ticket${off ? `, contando ${TK.out(off)} € de ofertas` : ''}.` : `Los productos suman ${TK.out(adds)} € y el ticket dice ${total} €: mira si falta alguno o si hay un precio mal leído.`;
  openSheet({
    title: 'Revisa antes de guardar',
    body: `<p class="small muted">${items.length ? 'Corrige lo que haga falta. La fecha es la caducidad (opcional).' : 'No he reconocido productos. Puedes escribirlos o probar con otra foto.'}</p>
      ${check ? `<p class="small tk-check" role="status">${check}</p>` : ''}
      ${field('Supermercado', storeSel('store', shop))}
      <div data-rows>${(items.length ? items : [{}]).map(tkRow).join('')}</div>
      <button type="button" class="btn ghost sm" data-tk-add>+ Añadir producto</button>
      ${field('Total (€)', `<input name="total" inputmode="decimal" value="${esc(sum)}">`)}`,
    submit: 'Guardar',
    onOpen(f) {
      form = f;
      f.addEventListener('click', (e) => {
        if (e.target.closest('[data-tk-del]')) e.target.closest('.tk-row').remove();
        if (e.target.closest('[data-tk-add]')) f.querySelector('[data-rows]').insertAdjacentHTML('beforeend', tkRow({}));
      });
    },
    onSubmit(o) {
      let n = 0;
      for (const r of form.querySelectorAll('.tk-row')) {
        const v = (c) => r.querySelector(c).value.trim();
        let name = v('.tk-name');
        if (!name) continue;
        const is = r.querySelector('.tk-is:checked'), listed = is ? store.get('shopping', is.dataset.id) : null;
        if (listed) name = listed.name;
        tkLearn(r.dataset.raw, name);
        const section = guessSection(name), old = store.all('pantry', (p) => prodKey(p.name) === prodKey(name))[0];
        const data = { addedAt: today() };
        if (v('.tk-qty')) data.qty = v('.tk-qty');
        if (v('.tk-price')) data.price = v('.tk-price');
        if (v('.tk-exp')) data.expiry = v('.tk-exp');
        if (o.store) data.store = o.store;
        const loose = m_envase.parse(data.qty), size = m_envase.canon(v('.tk-size')); // al peso, lo que pesa es lo que trae
        if (size) data.size = size;
        // Si ya había existencias de otro día, las unidades se suman; si es de hoy, no se duplica
        const num1 = /^\d+$/;
        if (old && old.addedAt !== today() && num1.test(old.qty || '') && num1.test(data.qty || '')) data.qty = String(Number(old.qty) + Number(data.qty));
        if (old) store.patch('pantry', old.id, data); else store.put('pantry', { name, section, loc: guessLoc(section), qty: '', price: '', store: '', expiry: null, ...data });
        learn(name, { lastIn: today(), ...(data.price ? { price: loose ? data.price : globalThis.__one(data.price, v('.tk-qty')) || data.price } : {}), ...(data.store ? { store: data.store } : {}), ...(size || loose ? { size: size || m_envase.canon(data.qty) } : {}) });
        store.all('shopping', (x) => x.id === listed?.id || prodKey(x.name) === prodKey(name)).forEach((x) => store.del('shopping', x.id));
        n++;
      }
      toast(`${plural(n, 'producto guardado', 'productos guardados')} en la despensa.`);
      // ¿Lo reflejamos en la Bitácora, entero o en parte?
      const total2 = globalThis.__eris.euros(o.total);
      if (n || total2) setTimeout(() => window.__ticketAsk?.(total2, o.store || '', day), 300);
    },
  });
}
reg({ 'ticket.scan': () => ticketStart() });
const ticketBtn = '<button type="button" class="btn soft wide" data-act="ticket.scan">📷 Leer ticket</button>';

let sheetForm = null;
let afterCook = null;
const prodKey = (n) => norm(n).split(/\s+/).filter((w) => w && !/^(de|del|la|el|en|para)$/.test(w)).map((w) => w.replace(/(?<=..[aeiou])s$|(?<=..[lnrd])es$/, '')).sort().join(' ');
function takeOne(name) {
  const pan = store.all('pantry', (p) => prodKey(p.name) === prodKey(name))[0]; if (!pan) return false;
  const q = parseQ(pan.qty); if (!q || q.k !== 'u') return false;
  if (q.v <= 1) { store.del('pantry', pan.id); addToShopping(pan.name, { section: pan.section, auto: true }); } else store.patch('pantry', pan.id, { qty: String(pan.qty).replace(/^[\d.,]+/, fmtQ(q.v - 1, 'u')) });
  return true;
}
function takeFromPantry(ing, factor = 1) {
  const pan = store.all('pantry', (p) => norm(p.name) === norm(ing.name))[0];
  const need = ing.amount ? parseQ(`${ing.amount} ${ing.unit || ''}`) : null, hv = pan ? parseQ(pan.qty) : null;
  if (!pan || !need || !hv || need.k !== hv.k) return false;
  const left = hv.v - need.v * factor, unit = hv.k === 'u' ? ` ${String(pan.qty).replace(/^[\d.,\s]+/, '')}` : '';
  if (left <= 0) { store.del('pantry', pan.id); addToShopping(pan.name, { section: pan.section, auto: true }); } else store.patch('pantry', pan.id, { qty: `${fmtQ(left, hv.k)}${unit}`.trim() });
  return true;
}
reg({
  'meal.done'(el) {
    const { w, i, k } = el.dataset, meal = menuRec(w).days?.[i]?.[k];
    if (!meal || meal.done) return;
    const mark = () => { const days = JSON.parse(JSON.stringify(menuRec(w).days)); days[i][k].done = true; store.put('menus', { id: w, days }); };
    if (meal.recipeId && store.get('recipes', meal.recipeId)) { m_ui.actions['rec.cook']({ dataset: { id: meal.recipeId } }); afterCook = mark; return; }
    const left = meal.frozen ? [] : meal.ing?.length ? meal.ing.filter((x) => !takeFromPantry(parseIng(x))) : String(meal.name || '').split(' · ').filter((x) => !takeOne(x));
    mark();
    toast(left.length ? `Hecha. Revisa en la despensa: ${left.join(', ')}.` : 'Hecha. Despensa al día.');
  },
});
function repeatHTML(i, k) {
  const cur = addDays(ui.ws, i);
  const box = (d, label) => {
    const ws = weekStart(d), has = menuRec(ws).days?.[diffDays(ws, d)]?.[k]?.name;
    return d === cur ? `<span class="rp on">${label}</span>` : `<label class="rp" title="${has ? esc(has) : 'Libre'}"><input type="checkbox" name="d" value="${d}">${label}${has ? '•' : ''}</label>`;
  };
  // A semana vista, como el menú: ocho días. Las otras cinco semanas, en su calendario de lunes a domingo
  const view = menuDates().includes(cur) ? menuDates() : Array.from({ length: 8 }, (_, n) => addDays(cur, n)), from = addDays(view[7], 1), mon = weekStart(from);
  const week = view.map((d) => box(d, `<small>${m_utils.DAYS_LETTER[weekday(d)]}</small>${Number(d.slice(8))}`)).join('');
  const next = Array.from({ length: 42 }, (_, n) => { const d = addDays(mon, n); return d < from ? '<span></span>' : box(d, Number(d.slice(8))); }).join('');
  return `<p class="label">Repetir en los próximos días</p><div class="rp-grid rp-8">${week}</div>
    <details><summary>Otras fechas (próximas 5 semanas)</summary><div class="rp-grid">${'LMXJVSD'.split('').map((l) => `<small>${l}</small>`).join('')}${next}</div></details>
    <label class="check-line"><input type="checkbox" name="frz"> <span>Lo cocino una vez y congelo (las repeticiones no suman a la compra)</span></label>
    <label class="check-line"><input type="checkbox" name="over"> <span>Sustituir los platos que ya haya (•)</span></label>`;
}

function saveMeal(i, k, meal) {
  const m = menuRec(ui.ws);
  const days = JSON.parse(JSON.stringify(m.days || {}));
  days[i] = { ...(days[i] || {}) };
  if (meal) days[i][k] = meal; else delete days[i][k];
  store.put('menus', { id: ui.ws, days });
}

regChange({
  'shop.toggle'(el) { store.patch('shopping', el.dataset.id, { bought: el.checked }); },
});

regSubmit({
  'pantry.add'(o, form) {
    if (!o.name) return;
    store.put('pantry', { name: o.name, qty: o.qty, expiry: o.expiry || null, section: guessSection(o.name), price: o.price || '', store: o.store || '' });
    if (o.price || o.store) learn(o.name, { ...(o.price ? { price: o.price } : {}), ...(o.store ? { store: o.store } : {}) });
    form.reset();
  },
  'shop.add'(o, form) {
    if (!o.name) return;
    if (!addToShopping(o.name, { price: o.price })) toast('Ya estaba en la lista.');
    form.reset();
  },
});

// ---------- Recetario, despensa por ubicación, súper y caducados ----------
function recipeEditor(r = null) {
  const v = r || { name: '', servings: 2, ingText: '', notes: '' };
  openSheet({
    title: r?.id ? 'Editar receta' : 'Nueva receta',
    body: `${field('Nombre', `<input name="name" required value="${esc(v.name)}" placeholder="Ej.: lentejas" ${r ? '' : 'autofocus'}>`)}
      ${field('Categoría', `<select name="cat">${RC.map((c) => `<option ${rcOf(v) === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}
      ${field('Etiquetas', m_ui.chips('tags', [...new Set([...MEALS.map(([k]) => cap(k)), ...(v.tags || [])])].map((t) => ({ v: t, l: esc(t) })), v.tags || [], { multi: true }) + '<input name="newTag" placeholder="Otra etiqueta">')}
      ${field('Raciones', `<input type="number" name="servings" min="1" value="${esc(v.servings || '')}">`)}${field('Tiempo de preparación (minutos)', `<input type="number" name="minutes" min="1" value="${esc(v.minutes || '')}">`)}
      ${field('Ingredientes (uno por línea)', `<textarea name="ing" rows="6" placeholder="200 g lentejas&#10;1 cebolla&#10;2 zanahorias&#10;sal">${esc(v.ingText || '')}</textarea>`, 'Con cantidad si quieres que calcule lo que no alcanza: «200 g arroz», «2 huevos».')}
      ${field('Notas', `<textarea name="notes" rows="2">${esc(v.notes || '')}</textarea>`)}`,
    footer: r?.id ? '<button type="button" class="btn ghost danger-text" data-act="rec.del">Borrar</button>' : '',
    onAction(act) { if (act === 'rec.del') { store.del('recipes', r.id); closeSheet(); return true; } return false; },
    onSubmit(o) {
      if (!o.name) return false;
      const lines = String(o.ing || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      store.put('recipes', { ...(r || {}), name: o.name.trim(), cat: o.cat, servings: num(o.servings) || 2, minutes: num(o.minutes) || null, ingText: lines.join('\n'), ings: lines.map(parseIng), notes: o.notes || '', tags: [...new Set([...(o.tags || []), String(o.newTag || '').trim()].filter(Boolean))] });
    },
  });
}
reg({
  'rec.new'() { recipeEditor(); },
  'rec.edit'(el) { recipeEditor(store.get('recipes', el.dataset.id)); },
  'rec.shop'(el) {
    const r = store.get('recipes', el.dataset.id), x = recipeToShop(r);
    toast(`${plural(x.added + x.short, 'ingrediente añadido', 'ingredientes añadidos')} a la compra${x.short ? ` (${x.short} no alcanzaba${x.short > 1 ? 'n' : ''})` : ''} · ${x.have} ya ${x.have === 1 ? 'lo tienes' : 'los tienes'}.`, { emoji: '🛒' });
  },
  'rec.menu'(el) {
    const r = store.get('recipes', el.dataset.id);
    ui.ws = weekStart(today());
    openSheet({
      title: `«${r.name}» al menú`,
      body: `<p class="small muted">Se añade a esta semana.</p>
        ${field('Días (puedes elegir varios)', m_ui.chips('day', menuDates().map((d) => ({ v: d, l: `${cap(DAYS_LONG[new Date(`${d}T12:00:00`).getDay()]).slice(0, 3)} ${Number(d.slice(8))}` })), [today()], { multi: true }))}
        ${field('Comidas', m_ui.chips('meal', MEALS.map(([k, l]) => ({ v: k, l })), ['comida'], { multi: true }))}`,
      submit: 'Añadir al menú',
      onSubmit(o) {
        if (!o.day?.length || !o.meal?.length) { toast('Elige al menos un día y una comida.'); return false; }
        const ing = (r.ings || []).map((i) => i.name);
        for (const d of o.day) for (const k of o.meal) {
          ui.ws = weekStart(d);
          const i = diffDays(ui.ws, d), old = menuRec(ui.ws).days?.[i]?.[k];
          saveMeal(i, k, old?.name ? { name: `${old.name} · ${r.name}`, ing: [...(old.ing || []), ...ing] } : { name: r.name, ing, recipeId: r.id });
        }
        recipeToShop(r);
        toast('Añadida al menú. Lo que falta está en la compra.');
      },
    });
  },
  'rec.cook'(el) {
    afterCook = null;
    const r = store.get('recipes', el.dataset.id), n = Number(r.servings) || 2;
    const fr = Math.max(0, Math.ceil((n - 1) / 2));
    openSheet({
      title: `Cociné «${r.name}»`,
      body: `<p class="small muted">Reparte las raciones que han salido. Lo que guardes aparece en la despensa.</p>
        <div class="grid2">${field('Raciones que salen', `<input type="number" name="n" min="1" value="${n}">`)}${field('Comes ahora', `<input type="number" name="eat" min="0" value="1">`)}</div>
        <div class="grid2">${field('🧊 A la nevera', `<input type="number" name="fr" min="0" value="${fr}">`)}${field('❄️ Al congelador', `<input type="number" name="fz" min="0" value="${Math.max(0, n - 1 - fr)}">`)}</div>`,
      submit: 'Guardar',
      onSubmit(o) {
        const add = (loc, k, days) => { if (k > 0) store.put('pantry', { name: `Raciones de ${r.name}`, qty: `${k} raciones`, loc, section: loc === 'congelador' ? 'congelados' : 'otros', expiry: addDays(today(), days), addedAt: today() }); };
        add('nevera', num(o.fr), 3); add('congelador', num(o.fz), 90);
        for (const ing of r.ings || []) takeFromPantry(ing, (num(o.n) || n) / n);
        afterCook?.(); afterCook = null;
        toast('Listo. Raciones repartidas y despensa al día.', { emoji: '👩‍🍳' });
      },
    });
  },
  'pantry.move'(el) {
    const p = store.get('pantry', el.dataset.id), cur = locOf(p);
    const opts = LOCS.filter(([id]) => id !== cur);
    openSheet({
      title: `Mover «${p.name}»`,
      body: `<p class="small muted">Ahora está en ${locLabel(cur)}.</p>${field('¿A dónde lo pasas?', m_ui.chips('loc', opts.map(([id, l]) => ({ v: id, l })), opts[0][0]))}`,
      submit: 'Confirmar traslado',
      onSubmit(o) { store.patch('pantry', p.id, { loc: o.loc || opts[0][0] }); toast(`«${p.name}» pasa a ${locLabel(o.loc || opts[0][0])}.`, { emoji: '↔️' }); },
    });
  },
  'pantry.toss'() {
    const list = expired(), snaps = list.map((p) => store.snapshot('pantry', p.id));
    list.forEach((p) => { markLost(p); store.del('pantry', p.id); });
    toast(`${plural(list.length, 'producto tirado', 'productos tirados')}. Despensa al día.`, { emoji: '🗑️', undo: () => snaps.forEach((sn) => store.restore('pantry', sn)) });
  },
  'pantry.out'(el) {
    const p = store.get('pantry', el.dataset.id); if (!p) return;
    const since = p.addedAt || isoOf(p.createdAt), days = Math.max(1, diffDays(since, today())), mem = store.get('prodmem', norm(p.name));
    learn(p.name, { durs: [...(mem?.durs || []), days].slice(-8) });
    store.del('pantry', p.id);
    const re = again(p.name), added = addToShopping(p.name, { section: p.section, price: p.price, store: p.store, size: p.size, auto: true });
    const drop = () => { const s2 = added && store.all('shopping', (x) => norm(x.name) === norm(p.name) && !x.bought)[0]; if (s2) store.del('shopping', s2.id); }, undo = () => { store.put('pantry', p); drop(); };
    if (re === 'no') toast(`«${p.name}», fuera de la despensa. No lo pongo en la compra.`, { emoji: '🥫', undo });
    else if (re || !added) toast(`«${p.name}» pasa a la lista de la compra.`, { emoji: '🛒', undo });
    else askAgain(p.name, drop, undo);
  },
  'pantry.edit'(el) {
    const p = store.get('pantry', el.dataset.id); if (!p) return;
    const mem = store.get('prodmem', norm(p.name));
    openSheet({
      title: `${p.name}: tienda y precio`,
      body: `${field('Supermercado', storeSel('store', p.store || mem?.store || ''))}${field('Precio (€)', `<input name="price" inputmode="decimal" value="${esc(p.price || mem?.price || '')}">`)}${againToggle(p.name)}`,
      submit: 'Guardar',
      onSubmit(o) { store.patch('pantry', p.id, { price: o.price || '', store: o.store || '' }); learn(p.name, { price: o.price || '', store: o.store || '' }); saveAgain(p.name, o); },
    });
  },
  'shop.by'(el) { ui.shopBy = el.dataset.v; store.emit({ ui: true }); },
  'shop.sugg'(el) { addToShopping(el.dataset.n); toast('Añadido a la lista.', { emoji: '🛒' }); },
  'shop.stores'() {
    openSheet({
      title: '🏪 Mis supermercados',
      body: field('Uno por línea', `<textarea name="st" rows="6" placeholder="Mercadona&#10;Lidl&#10;Carrefour">${esc(stores().join('\n'))}</textarea>`, 'Añade o quita los que quieras. Los productos recordarán dónde los compras.'),
      submit: 'Guardar',
      onSubmit(o) { store.setSettings({ stores: [...new Set(String(o.st || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean))] }); },
    });
  },
  'shop.edit'(el) {
    const s2 = store.get('shopping', el.dataset.id);
    openSheet({
      title: 'Editar producto',
      body: `${field('Producto', `<input name="name" value="${esc(s2.name)}" required>`)}
        <div class="grid2">${field('Cantidad', `<input name="qty" value="${esc(s2.qty || '')}">`)}${field('Precio de 1 (€)', `<input name="price" inputmode="decimal" value="${esc(globalThis.__one(s2.price, s2.qty))}">`)}</div>
        ${m_envase.fields(s2.size || '')}
        ${field('Supermercado', storeSel('store', s2.store || ''))}
        ${field('Sección', `<select name="section">${SECTIONS.map((x) => `<option value="${x.id}" ${x.id === s2.section ? 'selected' : ''}>${x.l}</option>`).join('')}</select>`)}${againToggle(s2.name)}`,
      footer: '<button type="button" class="btn ghost danger-text" data-act="shop.del">Quitar</button>',
      onAction(act) { if (act === 'shop.del') { store.del('shopping', s2.id); closeSheet(); return true; } return false; },
      onOpen: m_envase.live,
      onSubmit(o) { const size = m_envase.read(o); store.patch('shopping', s2.id, { name: o.name, qty: o.qty, size, price: globalThis.__total(o.price, o.qty), store: o.store || '', section: o.section }); learn(o.name, { store: o.store || '', price: o.price || '', size }); saveAgain(o.name, o); },
    });
  },
  'shop.toPantry'() {
    const bought = store.all('shopping', (x) => x.bought);
    for (const x of bought) {
      const loc = guessLoc(x.section), price1 = x.price ? globalThis.__one(x.price, x.qty) : '';
      if (!inPantry(x.name)) store.put('pantry', { name: x.name, qty: x.qty || '', section: x.section, loc, expiry: null, addedAt: today(), price: price1, store: x.store || '', ...(x.size ? { size: x.size } : {}) });
      else { const pan = store.all('pantry', (p) => norm(p.name) === norm(x.name))[0]; if (pan) store.patch('pantry', pan.id, { addedAt: today(), ...(x.price ? { price: price1 } : {}), ...(x.store ? { store: x.store } : {}), ...(x.size ? { size: x.size } : {}) }); }
      learn(x.name, { lastIn: today(), ...(x.store ? { store: x.store } : {}), ...(x.price ? { price: price1 } : {}), ...(x.size ? { size: x.size } : {}) });
      store.del('shopping', x.id);
    }
    toast(`${plural(bought.length, 'producto guardado', 'productos guardados')} en la despensa.`, { emoji: '🥫' });
  },
});
regChange({ 'shop.toggle'(el) { const x = store.get('shopping', el.dataset.id); store.patch('shopping', el.dataset.id, { bought: el.checked, boughtAt: el.checked ? today() : '' }); if (el.checked && x) learn(x.name, { ...(x.store ? { store: x.store } : {}), ...(x.price ? { price: globalThis.__one(x.price, x.qty) } : {}), ...(x.size ? { size: x.size } : {}) }); } });
regSubmit({
  'pantry.add'(o, form) {
    if (!o.name) return;
    const sec = guessSection(o.name);
    store.put('pantry', { name: o.name, qty: o.qty ? `${o.qty} ${o.unit || ''}`.trim() : '', expiry: o.expiry || null, section: sec, loc: o.loc || guessLoc(sec), addedAt: today() });
    learn(o.name, { lastIn: today() });
    form.reset();
  },
  'shop.add'(o, form) {
    if (!o.name) return;
    if (!addToShopping(o.name, { price: o.price, store: o.store })) toast('Ya estaba en la lista.');
    else if (o.store || o.price) learn(o.name, { store: o.store || undefined, price: o.price || undefined });
    form.reset();
  },
});
// Pone un plato en un día y una comida; si ya hay algo, lo suma (hasta tres platos). Devuelve cómo deshacerlo
function putDish(d, k, x) {
  const ws = weekStart(d), old = store.snapshot('menus', ws), had = dayMeals(d)[k], ing = x.ing || [];
  if (had?.name && had.name.split(' · ').length > 2) return null;
  ui.ws = ws; saveMeal(diffDays(ws, d), k, had?.name ? { ...had, name: `${had.name} · ${x.name}`, ing: [...new Set([...(had.ing || []), ...ing])], done: false } : { name: x.name, ing, ...(x.rid ? { recipeId: x.rid } : {}) });
  return () => store.restore('menus', old);
}
return { default: __default, fmtDate, MEALS, dishHistory, dayMeals, putDish };
})();

