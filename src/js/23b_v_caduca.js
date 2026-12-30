// ===== V2.56 · Lo que caduca =====
// Es una tarea de casa, pero solo aparece (en Hogar y en Hoy) el día en que caduca. Antes: una notificación tres días antes y,
// en Avisos y Radar, desde una semana antes. En La nevera, la semana entera, con ideas para ponerlo en el menú.
const m_caduca = (() => {
const { store } = m_store;
const { esc, today, addDays, diffDays, norm, fmtShort, cap, plural, relDay, weekStart, at } = m_utils;
const { reg, openSheet, closeSheet, toast, field, chips, actions } = m_ui;
const { svg } = m_icons;
const { MEALS, dishHistory, dayMeals, putDish } = m_views_food;

const on = () => !globalThis.__modOn || !!globalThis.__modOn('cocina');
const PRE = 3, WEEK = 7;
const X = () => globalThis.__shared;
// Lo mío y lo que comparten conmigo, con su fecha
const all = () => (on() ? [...store.all('pantry'), ...(X()?.list('pantry') || [])].filter((p) => p.expiry && p.name) : []);
const left = (p) => diffDays(today(), p.expiry);
const byDate = (a, b) => a.expiry.localeCompare(b.expiry) || a.name.localeCompare(b.name, 'es');
const soon = () => all().filter((p) => left(p) <= WEEK).sort(byDate);
const kid = (p) => `${p.sp || ''}/${p.id}`;
const attr = (p) => `data-id="${esc(p.id)}" data-s="${esc(p.sp || '')}"`;
const get = (id, sp) => (sp ? X().list('pantry').find((p) => p.id === id && p.sp === sp) : store.get('pantry', id));
const when = (n) => (n < -1 ? `Caducó hace ${plural(-n, 'día', 'días')}` : n === -1 ? 'Caducó ayer' : n === 0 ? 'Hoy es el último día' : n === 1 ? 'Te queda 1 día' : `Te quedan ${n} días`);
const names = (l) => { const n = [...new Set(l.map((p) => p.name))]; return n.length > 3 ? `${n.slice(0, 2).join(', ')} y ${n.length - 2} más` : n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0]; };

// ---------- Qué hacer con él: primero tus recetas y platos; después, ideas sencillas ----------
// [palabras del producto, platos con sus ingredientes]
const IDEAS = [
  ['tomate frito', 'Pasta con tomate:pasta, tomate frito', 'Huevos al plato con tomate:huevos, tomate frito', 'Arroz con tomate:arroz, tomate frito'],
  ['carne picada', 'Pasta boloñesa:pasta, carne picada, tomate frito', 'Albóndigas:carne picada, huevos, pan rallado', 'Hamburguesas caseras:carne picada, pan', 'Tacos:carne picada, tortillas, lechuga'],
  ['huevo', 'Tortilla francesa:huevos', 'Tortilla de patatas:huevos, patatas, cebolla', 'Revuelto de verduras:huevos, calabacín', 'Huevos rellenos:huevos, atún, mayonesa', 'Arroz a la cubana:arroz, huevos, tomate frito', 'Bizcocho casero:huevos, harina, azúcar'],
  ['leche', 'Arroz con leche:leche, arroz, azúcar', 'Natillas:leche, huevos, azúcar', 'Crepes:leche, huevos, harina', 'Croquetas:leche, harina, jamón', 'Puré de patatas:patatas, leche'],
  ['yogur', 'Bizcocho de yogur:yogur, huevos, harina', 'Yogur con fruta y avena:yogur, fruta, avena', 'Pollo con salsa de yogur:pollo, yogur, limón', 'Batido de fruta:yogur, fruta'],
  ['nata', 'Pasta carbonara de casa:pasta, nata, bacon', 'Champiñones a la crema:champiñones, nata', 'Quiche de verduras:masa, nata, huevos'],
  ['queso', 'Sándwich de queso a la plancha:pan, queso', 'Pasta con queso:pasta, queso', 'Pizza casera:masa, queso, tomate frito', 'Quesadillas:tortillas, queso', 'Ensalada con queso:lechuga, queso, tomate'],
  ['mozzarella', 'Ensalada caprese:mozzarella, tomate, albahaca', 'Pizza casera:masa, mozzarella, tomate frito', 'Berenjenas gratinadas:berenjena, mozzarella, tomate frito'],
  ['mantequilla', 'Galletas de mantequilla:mantequilla, harina, azúcar', 'Pasta con mantequilla y queso:pasta, mantequilla, queso'],
  ['jamon', 'Croquetas de jamón:leche, harina, jamón', 'Melón con jamón:melón, jamón', 'Guisantes con jamón:guisantes, jamón', 'Sándwich mixto:pan, jamón, queso'],
  ['pavo', 'Sándwich de pavo:pan, pavo, queso', 'Ensalada con pavo:lechuga, pavo, tomate', 'Pavo al horno con patatas:pavo, patatas'],
  ['bacon', 'Pasta con bacon:pasta, bacon, nata', 'Huevos revueltos con bacon:huevos, bacon'],
  ['salchicha', 'Perritos calientes:salchichas, pan', 'Arroz con salchichas:arroz, salchichas, tomate frito'],
  ['chorizo', 'Lentejas:lentejas, chorizo, zanahoria', 'Pasta con chorizo:pasta, chorizo, tomate frito'],
  ['pollo', 'Pollo al horno con patatas:pollo, patatas', 'Arroz con pollo:arroz, pollo, pimiento', 'Fajitas de pollo:pollo, pimiento, cebolla, tortillas', 'Pollo al curry:pollo, leche de coco, arroz'],
  ['ternera', 'Ternera con patatas:ternera, patatas, zanahoria', 'Salteado de ternera y verduras:ternera, pimiento, cebolla'],
  ['cerdo', 'Lomo a la plancha con ensalada:lomo, lechuga', 'Salteado de cerdo con arroz:cerdo, arroz, pimiento'],
  ['lomo', 'Lomo a la plancha con ensalada:lomo, lechuga', 'Bocadillo de lomo:lomo, pan, pimiento'],
  ['salmon', 'Salmón al horno con patatas:salmón, patatas', 'Pasta con salmón:pasta, salmón, nata', 'Ensalada de salmón y aguacate:salmón, aguacate, lechuga'],
  ['merluza', 'Merluza en salsa verde:merluza, ajo, perejil', 'Merluza al horno:merluza, patatas, limón'],
  ['pescado', 'Pescado al horno con patatas:pescado, patatas, limón', 'Pescado a la plancha con ensalada:pescado, lechuga'],
  ['gamba', 'Gambas al ajillo:gambas, ajo', 'Arroz con gambas:arroz, gambas', 'Pasta con gambas:pasta, gambas, ajo'],
  ['atun', 'Ensalada con atún:lechuga, atún, tomate', 'Pasta fría con atún:pasta, atún, tomate', 'Empanada de atún:masa, atún, tomate frito'],
  ['hummus', 'Tostada de hummus y tomate:pan, hummus, tomate', 'Palitos de zanahoria con hummus:zanahoria, hummus'],
  ['tofu', 'Tofu salteado con verduras:tofu, pimiento, calabacín', 'Arroz con tofu:arroz, tofu'],
  ['garbanzo', 'Garbanzos con espinacas:garbanzos, espinacas', 'Ensalada de garbanzos:garbanzos, tomate, cebolla', 'Hummus:garbanzos, limón'],
  ['lenteja', 'Lentejas con verduras:lentejas, zanahoria, cebolla', 'Ensalada de lentejas:lentejas, tomate, pimiento'],
  ['masa', 'Pizza casera:masa, queso, tomate frito', 'Empanada de atún:masa, atún, tomate frito', 'Quiche de verduras:masa, huevos, nata'],
  ['pan', 'Torrijas:pan, leche, huevos', 'Tostadas con tomate:pan, tomate', 'Sopa de ajo:pan, ajo, huevos', 'Migas:pan, ajo, chorizo', 'Sándwich mixto:pan, jamón, queso'],
  ['tomate', 'Gazpacho:tomate, pepino, pimiento', 'Ensalada de tomate:tomate, cebolla', 'Pisto:tomate, calabacín, pimiento', 'Tostadas con tomate:pan, tomate', 'Salsa de tomate casera:tomate, cebolla'],
  ['lechuga', 'Ensalada completa:lechuga, tomate, atún, huevos', 'Tacos con lechuga:lechuga, tortillas, pollo'], ['ensalada', 'Ensalada completa:ensalada, tomate, atún, huevos', 'Pasta fría con ensalada:pasta, ensalada, atún'], ['canonigo', 'Ensalada de canónigos y queso:canónigos, queso, nueces'], ['rucula', 'Pizza con rúcula:masa, rúcula, queso', 'Ensalada de rúcula y queso:rúcula, queso, tomate'],
  ['espinaca', 'Garbanzos con espinacas:garbanzos, espinacas', 'Tortilla de espinacas:huevos, espinacas', 'Pasta con espinacas:pasta, espinacas, nata'], ['acelga', 'Acelgas con patatas:acelgas, patatas', 'Tortilla de acelgas:huevos, acelgas'],
  ['calabacin', 'Crema de calabacín:calabacín, patatas, queso', 'Pisto:calabacín, tomate, pimiento', 'Tortilla de calabacín:huevos, calabacín', 'Calabacín a la plancha:calabacín'],
  ['berenjena', 'Berenjenas rellenas:berenjena, carne picada, queso', 'Berenjenas gratinadas:berenjena, queso, tomate frito'], ['pimiento', 'Pimientos asados:pimiento, ajo', 'Pisto:pimiento, tomate, calabacín', 'Fajitas de pollo:pollo, pimiento, cebolla, tortillas'],
  ['zanahoria', 'Crema de zanahoria:zanahoria, patatas, cebolla', 'Bizcocho de zanahoria:zanahoria, huevos, harina', 'Palitos de zanahoria con hummus:zanahoria, hummus'], ['patata', 'Tortilla de patatas:huevos, patatas, cebolla', 'Patatas al horno:patatas', 'Puré de patatas:patatas, leche', 'Ensaladilla:patatas, atún, huevos, mayonesa'],
  ['cebolla', 'Sopa de cebolla:cebolla, pan, queso', 'Tortilla de patatas:huevos, patatas, cebolla'], ['puerro', 'Crema de puerros:puerro, patatas, leche', 'Quiche de puerros:masa, puerro, huevos'], ['pepino', 'Ensalada de pepino y yogur:pepino, yogur', 'Gazpacho:tomate, pepino, pimiento'],
  ['champinon', 'Champiñones al ajillo:champiñones, ajo', 'Risotto de champiñones:arroz, champiñones, queso', 'Revuelto de champiñones:huevos, champiñones'], ['seta', 'Revuelto de setas:huevos, setas', 'Arroz con setas:arroz, setas'],
  ['brocoli', 'Brócoli con patatas:brócoli, patatas', 'Pasta con brócoli:pasta, brócoli, ajo', 'Crema de brócoli:brócoli, patatas, queso'], ['coliflor', 'Coliflor gratinada:coliflor, leche, queso', 'Coliflor al horno:coliflor, pimentón'], ['calabaza', 'Crema de calabaza:calabaza, patatas, cebolla', 'Calabaza asada:calabaza'], ['judia', 'Judías verdes con patatas:judías, patatas', 'Judías salteadas con jamón:judías, jamón'], ['guisante', 'Guisantes con jamón:guisantes, jamón', 'Arroz con guisantes:arroz, guisantes'],
  ['aguacate', 'Tostada de aguacate:pan, aguacate', 'Guacamole:aguacate, tomate, cebolla, limón', 'Ensalada con aguacate:lechuga, aguacate, tomate'],
  ['platano', 'Bizcocho de plátano:plátano, huevos, harina', 'Tortitas de plátano:plátano, huevos, avena', 'Batido de plátano:plátano, leche'], ['manzana', 'Manzanas asadas:manzana, canela', 'Compota de manzana:manzana, azúcar', 'Tarta de manzana:manzana, masa'], ['fresa', 'Fresas con yogur:fresas, yogur', 'Batido de fresa:fresas, leche'], ['naranja', 'Zumo de naranja:naranja', 'Bizcocho de naranja:naranja, huevos, harina'], ['limon', 'Limonada:limón, azúcar', 'Pollo al limón:pollo, limón'], ['pera', 'Peras al horno:pera, canela', 'Ensalada de pera y queso:pera, queso, lechuga'], ['arandano', 'Yogur con arándanos:arándanos, yogur, avena', 'Tortitas con arándanos:arándanos, huevos, harina'],
].map(([k, ...l]) => [k, l.map((x) => { const [n, i] = x.split(':'); return { n, ing: i.split(', ') }; })]);
const wordsOf = (s) => norm(s).split(/[^a-z0-9ñ]+/).filter(Boolean);
const isWord = (w, k) => w === k || w === `${k}s` || w === `${k}es`;
const singular = (w) => (w.length > 4 ? w.replace(/(?<=[aeiou])s$|(?<=[lnrd])es$/, '') : w);
const LINK = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'en', 'para', 'y', 'a']);
const headOf = (s) => singular(wordsOf(s).find((w) => !LINK.has(w)) || '');
const food = (p) => p.loc !== 'bano' && !['limpieza', 'higiene', 'mascotas', 'farmacia'].includes(p.section);
function ideasFor(p, max = 6) {
  if (!food(p)) return [];
  const head = headOf(p.name), out = new Map(), put = (name, ing, tag, rid) => { const k = norm(name); if (!out.has(k) && out.size < max) out.set(k, { name, ing, tag, rid }); };
  if (!head) return [];
  const uses = (l) => (l || []).some((i) => headOf(i) === head);
  for (const r of [...store.all('recipes'), ...(X()?.list('recipes') || [])]) if (r.name && (headOf(r.name) === head || uses((r.ings || []).map((i) => i.name)))) put(r.name, (r.ings || []).map((i) => i.name), 'Tu receta', r.sp ? '' : r.id);
  for (const [name, ing] of dishHistory()) if (!name.includes(' · ') && uses(ing)) put(name, ing, 'Ya la has puesto en el menú');
  const ws = wordsOf(p.name), text = ` ${ws.join(' ')} `;
  // La primera palabra manda: «pan de leche» es pan. Si no sale nada, vale cualquiera
  const hit = IDEAS.find(([k]) => k.includes(' ') && text.includes(` ${k} `)) || IDEAS.find(([k]) => isWord(ws.find((w) => !LINK.has(w)) || '', k)) || IDEAS.find(([k]) => ws.some((w) => isWord(w, k)));
  hit?.[1].forEach((x) => put(x.n, x.ing, ''));
  return [...out.values()];
}
// Una idea distinta cada día, siempre la misma ese día
const oneIdea = (p) => { const l = ideasFor(p); return l.length ? l[Number(today().slice(-2)) % l.length] : null; };

// ---------- La hoja de un producto: qué hago con esto y cuándo ----------
const nextMeal = () => { const h = new Date().getHours(); return h < 16 ? 'comida' : 'cena'; };
function sheet(p) {
  const n = left(p), l = n >= 0 ? ideasFor(p) : [], days = n >= 0 ? Array.from({ length: Math.min(WEEK, n) + 1 }, (_, i) => addDays(today(), i)) : [], can = !p.sp || p.can;
  const day = (d) => (d === today() ? 'Hoy' : d === addDays(today(), 1) ? 'Mañana' : cap(fmtShort(d)));
  const menu = food(p) && n >= 0;
  openSheet({
    title: p.name, submit: 'Al menú',
    body: `<p class="cad-when ${n <= 0 ? 'now' : ''}">${svg('clock')}<span><strong>${when(n)}</strong>${n > 0 || n < -1 ? `<small>${n < 0 ? 'Caducó' : 'Caduca'} el ${fmtShort(p.expiry)}</small>` : ''}</span></p>
      ${n < 0 ? '<p class="muted small">Si en el envase pone «consumir preferentemente», quizá aún esté bien. Si pone «fecha de caducidad», mejor no.</p>' : ''}
      ${menu ? `<p class="label">${l.length ? '¿Y si haces…?' : '¿Qué vas a hacer?'}</p>
        ${l.length ? `<div class="cad-ideas">${l.map((x, i) => `<label class="cad-idea"><input type="radio" name="idea" value="${i}" ${i === 0 ? 'checked' : ''}><span><strong>${esc(x.name)}</strong>${x.tag ? `<small>${x.tag}</small>` : ''}</span></label>`).join('')}</div>` : ''}
        <input name="own" maxlength="80" placeholder="${l.length ? 'O escribe otra cosa' : 'Ej.: algo al horno'}" aria-label="Otra idea">
        ${field('¿Qué día?', chips('day', days.map((d) => ({ v: d, l: day(d) })), today()))}
        ${field('¿En qué comida?', chips('meal', MEALS.map(([k, t]) => ({ v: k, l: t })), nextMeal()))}` : ''}
      ${can ? `<p class="label">¿Ya no está?</p><div class="quick-row"><button type="button" class="btn soft sm" data-act="${p.sp ? 'sh.panout' : 'pantry.out'}" data-s="${esc(p.sp || '')}" data-id="${esc(p.id)}">Se acabó</button><button type="button" class="btn ghost sm" data-act="cad.toss" ${attr(p)}>Lo he tirado</button></div>` : ''}`,
    onOpen(f) { f.querySelector('[name=own]')?.addEventListener('input', (e) => { if (e.target.value) f.querySelectorAll('[name=idea]').forEach((r) => { r.checked = false; }); }); },
    onAction(act, el) {
      if (act === 'pantry.out' || act === 'sh.panout') { closeSheet(); setTimeout(() => actions[act](el), 40); return true; }
      if (act === 'cad.toss') { closeSheet(); toss(p); return true; }
      return false;
    },
    ...(menu ? { onSubmit(o) {
      const own = String(o.own || '').trim(), x = own ? { name: cap(own), ing: [p.name] } : l[Number(o.idea)];
      if (!x || !o.day || !o.meal) { toast(!x ? 'Elige una idea o escríbela.' : 'Elige el día y la comida.'); return false; }
      const undo = putDish(o.day, o.meal, x);
      if (!undo) { toast('Ese día ya tiene tres platos. Prueba con otro.'); return false; }
      toast(`${x.name}: al menú, ${relDay(o.day).toLowerCase()}.`, { emoji: '🍽️', undo }); return true;
    } } : {}),
  });
}
function toss(p) {
  if (p.sp) { actions['sh.del']({ dataset: { s: p.sp, id: p.id, c: 'pantry' } }); return; }
  const snap = store.snapshot('pantry', p.id); globalThis.__markLost?.(p); store.del('pantry', p.id);
  toast(`«${p.name}», fuera.`, { emoji: '🗑️', undo: () => store.restore('pantry', snap) });
}

// ---------- Hogar y Hoy: solo el día en que caduca ----------
// Si ese día no se abrió la app, sale el primero que se abra después (dos como mucho), y se ve un solo día
const stage = (n) => (n <= 0 && n >= -2 ? 'fin' : '');
function forToday() {
  const seen = store.getLocal('cadDia', {}), ok = store.settings.cadVisto || {}, out = [], next = {};
  for (const p of soon()) {
    const st = stage(left(p)); if (!st) continue;
    const k = `${kid(p)}|${p.expiry}|${st}`; next[k] = seen[k] || today();
    if (next[k] === today() && ok[kid(p)] !== `${p.expiry}|${st}`) out.push(p);
  }
  if (JSON.stringify(next) !== JSON.stringify(seen)) store.setLocal('cadDia', next, { silent: true });
  return out;
}
const dayRow = (p) => `<div class="row cad-row now"><button type="button" class="check" data-act="cad.ok" ${attr(p)} aria-label="Hecho: ${esc(p.name)}"></button><button type="button" class="row-main" data-act="cad.see" ${attr(p)}><span class="row-title">⏳ ${esc(p.name)}</span><span class="row-meta">${when(left(p))}${p.sp ? ` · ${X().tag(p)}` : ''}</span></button>${ideaBtn(p)}</div>`;
const ideaBtn = (p) => (food(p) && left(p) >= 0 ? `<button type="button" class="btn soft sm" data-act="cad.see" ${attr(p)} aria-label="Ideas para gastar: ${esc(p.name)}">Ideas</button>` : '');
function todayCard() {
  const l = forToday(); if (!l.length) return '';
  const show = l.slice(0, 3);
  return `<section class="block cad-today"><h3 class="section-title">Lo que caduca</h3><div class="list">${show.map(dayRow).join('')}</div>${l.length > 3 ? `<p class="small more-note"><a href="#/hogar">Y ${l.length - 3} más en ${esc(globalThis.__name('hogar'))}</a></p>` : ''}</section>`;
}
const homeRows = () => forToday().map(dayRow).join('');
// En La nevera, lo de los próximos siete días y lo que ya pasó, con una idea para el menú
function kitchenCard() {
  const l = soon(); if (!l.length) return '';
  return `<section class="block cad-kit"><h3 class="section-title">Para gastar pronto</h3><div class="list">${l.slice(0, 6).map((p) => { const i = left(p) >= 0 && oneIdea(p);
    return `<div class="row cad-row ${left(p) <= 0 ? 'now' : ''}"><button type="button" class="row-main" data-act="cad.see" ${attr(p)}><span class="row-title">${esc(p.name)}</span><span class="row-meta">${when(left(p))}${p.sp ? ` · ${X().tag(p)}` : ''}</span>${i ? `<span class="cad-tip">¿Y si haces ${esc(i.name.charAt(0).toLowerCase() + i.name.slice(1))}?</span>` : ''}</button>${ideaBtn(p) || `<button type="button" class="btn soft sm" data-act="cad.see" ${attr(p)}>Ver</button>`}</div>`; }).join('')}</div>${l.length > 6 ? `<p class="small more-note"><a href="#/cocina/despensa">Y ${l.length - 6} más en la despensa</a></p>` : ''}</section>`;
}

// ---------- Avisos (desde siete días antes), Agenda (en su día) y notificaciones (tres días antes y el último día) ----------
const onDay = (d) => all().filter((p) => p.expiry === d).sort(byDate);
const itemOf = (d, title) => { const l = onDay(d); return l.length ? [{ key: `cad-${d}`, kind: 'caduca', title: title(names(l)), time: null, duration: null, important: false, ref: { id: `cad-${d}`, l: l.map((p) => ({ id: p.id, sp: p.sp || '' })) }, emoji: '⏳' }] : []; };
const items = (d) => (d >= today() ? itemOf(d, (n) => `Último día para gastar: ${n}`) : []);
const board = (d) => (d >= today() && diffDays(today(), d) <= WEEK ? itemOf(d, (n) => `Para gastar: ${n}`) : []);
const boardAct = (r) => (r.l.length === 1 ? `data-act="cad.see" data-id="${esc(r.l[0].id)}" data-s="${esc(r.l[0].sp)}"` : 'data-act="nav" data-href="#/cocina"');
const boardBtn = (r) => `<div class="ck-ask"><button type="button" class="btn soft sm" ${boardAct(r)}>Ideas para gastarlo</button></div>`;
function schedule() {
  const out = [], hour = store.settings.defaultHour || '09:00';
  for (const d of new Set(all().map((p) => p.expiry))) {
    if (d < today()) continue;
    const n = names(onDay(d));
    out.push({ key: `cad:${d}:3`, at: at(addDays(d, -PRE), hour), title: `⏳ Para gastar: ${n}`, body: 'Quedan 3 días. Toca y te doy ideas.', url: '#/cocina' }, { key: `cad:${d}:0`, at: at(d, hour), title: `⏳ Hoy es el último día: ${n}`, body: 'Toca y te doy ideas.', url: '#/hogar' });
  }
  return out;
}

reg({
  'cad.see'(el) { const p = get(el.dataset.id, el.dataset.s); if (p) sheet(p); },
  'cad.ok'(el) {
    const p = get(el.dataset.id, el.dataset.s); if (!p) return;
    const old = store.settings.cadVisto || {}, live = new Set(all().map(kid));
    store.setSettings({ cadVisto: { ...Object.fromEntries(Object.entries(old).filter(([k]) => live.has(k))), [kid(p)]: `${p.expiry}|${stage(left(p))}` } });
    toast('Hecho.', { undo: () => store.setSettings({ cadVisto: old }) });
  },
});
// Hasta la V2.55 cada caducidad era una tarea del hogar, a la vista desde un mes antes: se retiran las que quedaran (ahora no se guarda ninguna: sale de la despensa)
const sweep = () => store.all('tasks', (x) => x.status === 'todo' && /^(cad-(\d{4}|antes)|exp-\d{4})/.test(x.id)).forEach((x) => store.del('tasks', x.id));
setTimeout(sweep, 1500); setInterval(sweep, 1800000);

globalThis.__caduca = { items, board, boardAct, boardBtn, todayCard, homeRows, kitchenCard, schedule };
return { ideasFor, left, soon };
})();
