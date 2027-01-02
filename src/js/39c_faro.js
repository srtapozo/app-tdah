// ===== js/faro.js · El tutorial: el faro ilumina el botón del que habla (V3.2) =====
// Tres piezas: cinco «primeros pasos» que se hacen de verdad, una tarjeta la primera vez en cada módulo (solo en una instalación nueva)
// y la Guía de Personalización, para repetir cualquiera. Siempre se puede dejar para luego, y nada insiste.
// `settings.faro`: { nuevo, pasos (por cuál va; 5, acabados), no (1: no lo quiere en Hoy), visto: { id: 1 } }
const m_faro = (() => {
const { store } = m_store;
const { esc, today } = m_utils;
const { reg, isSheetOpen, toast } = m_ui;
const { svg } = m_icons;
const F = () => store.settings.faro || {};
const setF = (o) => store.setSettings({ faro: { ...F(), ...o } });
const seen = (id) => setF({ visto: { ...(F().visto || {}), [id]: 1 } });
const on = (id) => !globalThis.__modOn || globalThis.__modOn(id);
const basic = () => !!globalThis.__isBasic?.();
const A = (act, v) => `#view [data-act="${act}"]${v ? `[data-v="${v}"]` : ''}`;
const written = () => ['tasks', 'notes', 'events', 'notices', 'shopping', 'media', 'plans', 'ideas', 'people', 'cosas'].reduce((a, c) => a + store.count(c), 0);
const finished = () => store.count('tasks', (t) => t.status === 'done');

// ---------- Qué se enseña ----------
// r: pantalla · s: qué ilumina (el primero que se vea) · t y d: lo que dice · hecho: cuándo se da por hecho solo · b: el botón
const PASOS = [
  { r: 'hoy', s: '#fab', t: 'Suelta aquí lo que tengas en la cabeza', d: 'Una idea, un recado, lo que sea. Ya lo ordenaremos.', base: written, hecho: (b) => written() > b },
  { r: 'hoy', s: A('day.start'), t: 'Por la mañana, empieza por aquí', d: 'Un par de preguntas para saber con qué energía vas. Así el día se ajusta a ti.', hecho: () => !!m_core.day().started, si: () => new Date().getHours() < 20 },
  { r: 'hoy', s: `#view .now-card [data-act="task.done"], ${A('task.done')}`, t: 'Cuando hagas algo, márcalo', d: 'Lo de «Ahora toca» es solo una propuesta: una cosa cada vez.', base: finished, hecho: (b) => finished() > b },
  { r: 'hoy', s: '.rescue-btn', t: 'Para cuando todo es demasiado', d: 'El salvavidas está siempre arriba, en cualquier pantalla. Tócalo.', hecho: () => location.hash.startsWith('#/rescate') },
  { r: 'rescate', s: `${A('rescue.houston')}, #view a[href="#/rescate/urgente"]`, t: 'Elige cómo estás y te acompaño', d: 'Ahora no hace falta que hagas nada. Solo recuerda que está aquí.', b: 'Entendido', junto: true },
  { r: 'hoy', s: A('day.end'), t: 'Y por la noche, ciérralo', d: 'Cómo ha ido, sin notas ni reproches. Lo que quede, para otro día.', hecho: () => !!m_core.day().end, b: 'Entendido' },
];
const TOURS = {
  rescate: { n: 'Un mal día: Rescate', p: [
    { r: 'rescate', s: `${A('rescue.houston')}, #view a[href="#/rescate/urgente"]`, t: 'Elige lo que más se parezca', d: 'No hace falta saber explicarlo. Cada opción te lleva paso a paso.' },
    { r: 'rescate', s: A('energy.open'), t: 'Baja el día a tu energía', d: 'Con «Ahorro de batería» se queda solo lo imprescindible. Lo demás espera.' }] },
  medicacion: { n: 'La medicación y sus avisos', mod: 'salud', p: [
    { r: 'salud', s: A('hl.new'), t: 'Añade aquí cada medicina', d: 'Con su hora. Si son varias tomas, pon todas las horas.' },
    { r: 'salud', t: 'Cuando suene, márcala', d: MOVIL ? 'Desde el aviso, el widget o aquí. Comprueba también que tu móvil deja sonar los avisos.' : 'Desde el aviso o aquí. Al marcarla, deja de avisarte.', extra: MOVIL && ['av.open', 'Comprobarlo'] }] },
  compra: { n: 'La compra y la despensa', mod: 'cocina', p: [
    { r: 'cocina/compra', s: '#shop-in', t: 'Escribe lo que falta', d: 'Se ordena solo por secciones. Con la ✕ lo quitas.' },
    { r: 'cocina/compra', s: '#view .shop-tabs', t: 'Para el día de la compra', d: 'En «Comprar hoy» escribes o marcas lo de hoy y te lo saco en foto. «Subir ticket» lo apunta todo de una foto.' },
    { r: 'cocina/compra', s: A('food.tab', 'despensa'), t: 'Lo comprado pasa a la despensa', d: 'Cuando algo se acabe, te pregunto si lo vuelves a comprar.' }] },
  compartir: { n: 'Compartir con alguien', p: [
    { r: 'compartido', s: A('sh.new'), t: 'Crea un espacio y pasa el código', d: 'Tú eliges qué se comparte: la compra, la casa, los planes…' },
    { r: 'compartido', s: A('sh.join'), t: '¿Te han dado un código?', d: 'Escríbelo aquí y lo suyo aparecerá en tus pantallas de siempre.' }] },
  agenda: { n: 'La Agenda', card: ['Tu mes de un vistazo', 'Toca un día y verás lo que hay. Deslizando cambias de mes.'], p: [
    { r: 'agenda', s: A('ag.sel'), t: 'Toca un día', d: 'Debajo sale lo que hay ese día. Deslizando a los lados, cambias de mes.' },
    { r: 'agenda', s: A('ag.fopen'), t: '¿Demasiado junto?', d: 'Elige aquí qué quieres ver y qué no.' }] },
  avisos: { n: 'Los avisos', card: ['Lo que no quieres que se te pase', 'Trámites, plazos y recados que conviene tener a la vista.'], p: [
    { r: 'avisos', s: A('notice.new'), t: 'Apunta algo importante', d: 'Con su día. Te aviso una semana antes y el día de antes.' },
    { r: 'avisos', s: `${A('rd.two', 'dinero')}, ${A('rd.two')}`, t: 'El dinero va aparte', d: 'Así los pagos no se mezclan con lo demás.' }] },
  bandeja: { n: 'La Bandeja', p: [{ r: 'bandeja', s: '#inbox-input', t: 'Aquí cae lo que aún no tiene día', d: 'Suéltalo y míralo cuando puedas. No caduca ni se queja.' }] },
  cuaderno: { n: 'El Cuaderno', p: [{ r: 'bandeja/cuaderno', s: A('bk.new'), t: 'Un cuaderno para cada tema', d: 'Dentro, apartados y notas. Puedes compartir uno entero o una sola nota.' }] },
  hogar: { n: 'Las tareas de casa', mod: 'hogar', card: ['Tareas que vuelven solas', 'Dices cada cuánto tocan y salen en Hoy cuando les llega el día.'], p: [
    { r: 'hogar', s: A('chore.quick'), t: 'Empieza con varias de golpe', d: 'Elige de una lista ya hecha. Luego cambias lo que quieras.' },
    { r: 'hogar', s: A('chore.new'), t: 'O añade la tuya', d: 'Con cada cuánto toca y, si te ayuda, sus pasos.' }] },
  cocina: { n: 'El menú de la semana', mod: 'cocina', card: ['Lo que hay, lo que falta y qué comer', 'Menú, recetas, despensa y compra, unidos entre sí.'], p: [
    { r: 'cocina', s: A('menu.edit'), t: 'Apunta qué vais a comer', d: 'Solo lo que te sirva. Un hueco vacío no pasa nada.' },
    { r: 'cocina', s: A('menu.toShop'), t: 'Los ingredientes, a la compra', d: 'Miro lo que ya hay en la despensa y añado lo que falte.' },
    { r: 'cocina', s: A('food.tab', 'compra'), t: 'Y aquí tienes la lista', d: 'Cuando compres, pasa a la despensa.' }] },
  gastos: { n: 'Mi dinero', mod: 'gastos', card: ['Saber cuánto te queda, sin agobios', 'Empieza por lo que entra al mes. Lo demás, poco a poco.'], p: [
    { r: 'gastos', s: '#fab', t: 'Apunta un gasto en dos toques', d: 'Con el «+», desde cualquier pantalla.' },
    { r: 'gastos', s: A('sim.open'), t: 'Deja listos los meses que vienen', d: 'Tus gastos fijos ya salen puestos. Solo repasas.' }] },
  salud: { n: 'Salud', oculto: true, mod: 'salud', card: ['Medicación, citas y cuidarte', 'Te recuerdo cada toma a su hora y te ayudo a ver cómo vas.'], de: 'medicacion' },
  ejercicio: { n: 'El ejercicio', mod: 'salud', card: ['Cada vez cuenta, aunque sea un rato', 'Lo que te mueves va formando un dibujo, mes a mes.'], p: [
    { r: 'ejercicio', s: A('ex.new'), t: 'Anota lo que hayas hecho', d: 'Actividad, rato e intensidad. Todas las del día cuentan.' },
    { r: 'ejercicio', s: A('ex.view', 'anio'), t: 'Y el año, en una imagen', d: 'Toca cualquier trozo para ver qué hiciste.' }] },
  estudio: { n: 'El estudio', mod: 'estudio', card: ['Temas, repasos y cuenta atrás', 'Te digo qué toca y cuándo repasar para que no se olvide.'], p: [
    { r: 'estudio', s: A('opo.mode'), t: 'Dime qué estudias', d: 'Clases, oposiciones o las dos cosas.' },
    { r: 'estudio', s: A('subj.new'), t: 'Añade lo primero', d: 'Con sus temas. Los repasos se programan solos.' }] },
  gente: { n: 'Mi gente', mod: 'gente', card: ['Que no se te pase nadie', 'Cumpleaños, cosas que le gustan y un empujoncito para escribir.'], p: [{ r: 'gente', s: A('gt.new'), t: 'Añade a quien quieras tener cerca', d: 'Con su cumpleaños y cada cuánto te gusta hablar.' }] },
  donde: { n: '¿Dónde puse…?', mod: 'donde', card: ['Para encontrar las cosas', 'Apunta dónde guardas algo y pregúntamelo cuando no aparezca.'], p: [{ r: 'donde', s: A('dp.open'), t: 'Busca o guarda, en el mismo sitio', d: 'Escribe qué es. Si no está apuntado, lo guardas ahí mismo.' }] },
  proyectos: { n: 'Los proyectos', mod: 'proyectos', card: ['Para lo que lleva muchos pasos', 'Lo partes en trozos y solo miras el siguiente.'], p: [{ r: 'proyectos', s: A('proj.new'), t: 'Empieza por ponerle nombre', d: 'Los pasos, después. Con uno basta para arrancar.' }] },
  ocio: { n: 'El ocio', mod: 'ocio', card: ['Lo que ves, lees y juegas', 'Lo que tienes pendiente y lo que te ha gustado, en un sitio.'], p: [
    { r: 'ocio', s: A('media.new'), t: 'Apunta lo que te recomienden', d: 'Series, películas, animes, libros y juegos. Escribe el título y te busco el cartel y los datos.' },
    { r: 'ocio', s: A('ocio.tab', 'stats'), t: 'Y lo que llevas', d: 'Lo que has terminado cada mes y lo que más te ha gustado.' }] },
  objetivos: { n: 'Los objetivos del año', mod: 'objetivos', card: ['Pocos y sin prisa', 'Lo que te gustaría haber hecho al acabar el año.'], p: [{ r: 'objetivos', s: A('goal.new'), t: 'Añade uno', d: 'Con un número o con pasos, para ver cómo avanza.' }] },
  crono: { n: 'El cronómetro', mod: 'crono', p: [{ r: 'crono', s: '#view .seg:has([data-act="crono.mode"])', t: 'Cuatro formas de medir el rato', d: 'Libre, con descansos, para frenar el hiperfoco o con cuenta atrás.' }] },
};
const stepsOf = (id) => (id === 'pasos' ? PASOS : TOURS[id]?.p || TOURS[TOURS[id]?.de]?.p || []);

// ---------- El dibujo ----------
let now = null; // { id, i, base, go }
let root = null, loop = 0, drawn = '';
const calm = () => store.settings.reduceMotion || matchMedia('(prefers-reduced-motion:reduce)').matches;
const findTarget = (s) => (s ? [...document.querySelectorAll(s)].find((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed') || null : null);
// Parte de la pantalla que no tapan la barra de arriba ni el menú
function clear() {
  const t = document.getElementById('top'), n = document.getElementById('nav'), nr = n?.getBoundingClientRect(), low = nr && nr.width > innerWidth * .6;
  return { a: t && !t.hidden ? t.getBoundingClientRect().bottom : 0, b: low ? nr.top : innerHeight };
}
function place(el, again = false) {
  const W = innerWidth, H = innerHeight, c = clear(), free = el && (el.closest('#top') || el.id === 'fab');
  let r = el?.getBoundingClientRect();
  if (r && !free && (r.top < c.a + 8 || r.bottom > c.b - 8)) { scrollBy({ top: r.top - (c.a + (c.b - c.a) * (H < 680 ? .04 : .3)), behavior: 'instant' }); r = el.getBoundingClientRect(); }
  const box = root.querySelector('.fa-box'), m = 16, wide = Math.min(420, W - m * 2), L = 64;
  box.style.width = `${wide}px`;
  const bh = box.offsetHeight;
  if (!r) { // sin nada que señalar: en el centro
    const y = Math.max(c.a + 90, (H - bh) / 2 + 20);
    return { h: null, box: { x: (W - wide) / 2, y }, lamp: { x: W / 2, y: y - 52 } };
  }
  const round = r.width < 90 && Math.abs(r.width - r.height) < 26, p = round ? 9 : 7;
  const h = { x: Math.max(4, r.left - p), y: Math.max(4, r.top - p), r: Math.min(W - 4, r.right + p), b: Math.min(r.bottom + p, r.top + H * .36) };
  h.rx = round ? (h.r - h.x) / 2 : Math.min(18, (h.b - h.y) / 2);
  const cx = (h.x + h.r) / 2, below = (h.y + h.b) / 2 < H * .47, left = cx > W * .42;
  // Entre el faro y lo que ilumina, 46 px. Si no cabe todo (móvil pequeño, letra grande), se acercan; y si aún no, se ilumina un trozo
  const need = L + 14 + bh + 8, room = below ? H - h.b - need : h.y - need, gap = Math.max(12, Math.min(46, room));
  if (room < 12 && !free && !again) { scrollBy({ top: r.top - c.a - 12, behavior: 'instant' }); return place(el, true); }
  if (room < 12) { if (below) h.b = Math.max(h.y + 40, H - need - 12); else h.y = Math.min(h.b - 40, need + 12); h.rx = Math.min(h.rx, (h.b - h.y) / 2); }
  let by = below ? h.b + gap + L + 14 : h.y - gap - L - 14 - bh;
  by = Math.max(8, Math.min(H - bh - 8, by));
  const bx = Math.max(m, Math.min(W - wide - m, cx - wide / 2)), ly = below ? by - 14 - L / 2 : by + bh + 14 + L / 2;
  return { h, tight: room < 12, box: { x: bx, y: by }, lamp: { x: left ? bx + L / 2 + 2 : bx + wide - L / 2 - 2, y: ly } };
}
function paint(el) {
  const q = place(el), W = innerWidth, H = innerHeight, key = JSON.stringify(q) + W + H;
  if (key === drawn) return;
  drawn = key;
  const { h, box, lamp } = q, art = root.querySelector('.fa-art'), b = root.querySelector('.fa-box'), l = root.querySelector('.fa-lamp');
  b.style.left = `${box.x}px`; b.style.top = `${box.y}px`; l.style.left = `${lamp.x - 32}px`; l.style.top = `${lamp.y - 32}px`;
  let beam = '';
  l.hidden = !!q.tight; // sin sitio para el faro, al menos se ve lo iluminado
  if (h && !q.tight) { // del faro a los dos bordes de lo iluminado
    const o = { x: lamp.x, y: lamp.y - 10 }, mid = Math.atan2((h.y + h.b) / 2 - o.y, (h.x + h.r) / 2 - o.x);
    const pts = [[h.x, h.y], [h.r, h.y], [h.x, h.b], [h.r, h.b]].map(([x, y]) => { let a = Math.atan2(y - o.y, x - o.x) - mid; a = Math.atan2(Math.sin(a), Math.cos(a)); return { x, y, a }; }).sort((x, y) => x.a - y.a);
    const [p, z] = [pts[0], pts.at(-1)];
    beam = `<defs><linearGradient id="fa-g" gradientUnits="userSpaceOnUse" x1="${o.x}" y1="${o.y}" x2="${(h.x + h.r) / 2}" y2="${(h.y + h.b) / 2}"><stop offset="0" stop-color="#ffd466" stop-opacity=".8"/><stop offset="1" stop-color="#ffd466" stop-opacity=".1"/></linearGradient></defs><path class="fa-beam" d="M${o.x} ${o.y}L${p.x} ${p.y}L${z.x} ${z.y}Z" fill="url(#fa-g)"/>`;
  }
  const hole = h ? `<rect x="${h.x}" y="${h.y}" width="${h.r - h.x}" height="${h.b - h.y}" rx="${h.rx}"` : '';
  art.setAttribute('viewBox', `0 0 ${W} ${H}`);
  art.innerHTML = `<mask id="fa-m"><rect width="${W}" height="${H}" fill="#fff"/>${h ? `${hole} fill="#000"/>` : ''}</mask><rect width="${W}" height="${H}" fill="#070d1c" opacity=".74" mask="url(#fa-m)"/>${beam}${h ? `${hole} fill="none" stroke="#ffcf5c" stroke-width="3"/>` : ''}`;
  // Solo se puede tocar lo iluminado; lo demás no hace nada
  const B = root.querySelectorAll('.fa-off'), set = (e, x, y, w, t) => { e.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(0, w)}px;height:${Math.max(0, t)}px`; };
  if (h && now.id === 'pasos') { set(B[0], 0, 0, W, h.y); set(B[1], 0, h.b, W, H - h.b); set(B[2], 0, h.y, h.x, h.b - h.y); set(B[3], h.r, h.y, W - h.r, h.b - h.y); } else { set(B[0], 0, 0, W, H); [1, 2, 3].forEach((i) => set(B[i], 0, 0, 0, 0)); }
}

// ---------- El paseo ----------
const usable = (x) => !x.si || x.si();
function build() {
  const l = stepsOf(now.id), x = l[now.i], pasos = now.id === 'pasos', last = now.i === l.length - 1;
  const shown = pasos ? l.filter((y) => !y.junto) : l, pos = pasos ? shown.indexOf(x.junto ? l[now.i - 1] : x) : now.i;
  if (!root) { root = document.createElement('div'); root.id = 'faro'; document.body.append(root); }
  root.className = calm() ? 'still' : '';
  root.innerHTML = `<svg class="fa-art" aria-hidden="true"></svg><i class="fa-off"></i><i class="fa-off"></i><i class="fa-off"></i><i class="fa-off"></i>
    <div class="fa-lamp" aria-hidden="true">${m_logo.mark()}</div>
    <div class="fa-box" role="dialog" aria-labelledby="fa-t" aria-describedby="fa-d" tabindex="-1">
      <small>${pasos ? `Primeros pasos · ${pos + 1} de ${shown.length}` : esc(TOURS[now.id].n)}</small><strong id="fa-t">${esc(x.t)}</strong><p id="fa-d">${esc(x.d)}</p>
      ${x.extra ? `<button type="button" class="fa-x" data-act="faro.extra" data-v="${x.extra[0]}">${esc(x.extra[1])}</button>` : ''}
      <div class="fa-row"><span class="fa-dots" aria-hidden="true">${shown.length > 1 ? shown.map((_, i) => `<u class="${i === pos ? 'on' : ''}"></u>`).join('') : ''}</span>
        <span>${last && !pasos ? '' : '<button type="button" class="fa-q" data-act="faro.stop">Ahora no</button>'}<button type="button" class="${x.hecho && !x.b ? 'fa-q' : 'fa-ok'}" data-act="faro.next">${x.b || (x.hecho ? 'Saltar' : last ? 'Entendido' : 'Siguiente')}</button></span></div></div>`;
  drawn = ''; now.base = x.base?.(); now.moved = 0;
  setTimeout(() => root?.querySelector('.fa-box')?.focus({ preventScroll: true }), 30);
}
function tick() {
  if (!now) return;
  const x = stepsOf(now.id)[now.i], here = location.hash.replace(/^#\/?/, '').split('?')[0];
  if (isSheetOpen() || document.querySelector('.add-fan, .add-box') || here.startsWith('enfoque')) { // mientras se hace el paso, el faro se aparta
    if (root) root.hidden = true; return;
  }
  if (x.hecho?.(now.base)) { next(true); return; }
  if (here !== x.r) { // va a la pantalla del paso; si ya estaba en ella, es que la persona se ha ido a otra: se deja
    if (now.at === now.i) { stop(); return; }
    if (now.moved++ > 12) { stop(); return; }
    if (now.moved % 4 === 1) location.hash = `#/${x.r}`;
    if (root) root.hidden = true; return;
  }
  now.moved = 0; now.at = now.i;
  if (!root || root.dataset.k !== `${now.id}${now.i}`) { build(); root.dataset.k = `${now.id}${now.i}`; }
  root.hidden = false;
  paint(findTarget(x.s));
}
function next(done) {
  const l = stepsOf(now.id); let i = now.i + 1;
  while (i < l.length && (!usable(l[i]) || (now.id === 'pasos' && !l[i].base && l[i].hecho?.()))) i++;
  if (now.id === 'pasos') setF({ pasos: Math.min(i, l.length) });
  if (i >= l.length) { finish(); return; }
  now.i = i; if (done) m_ui.buzz?.(12);
  tick();
}
function close() { clearInterval(loop); now = null; root?.remove(); root = null; drawn = ''; }
function stop() {
  const id = now?.id; close();
  if (id === 'pasos') toast('Cuando quieras. Está en Personalización › Guía.', { emoji: '🗼' }); else if (id) seen(id);
  store.emit({ ui: true });
}
function finish() {
  const id = now.id; close();
  if (id === 'pasos') { setF({ pasos: PASOS.length }); toast('Ya sabes lo básico. El resto te lo enseño cuando llegues a cada sitio.', { emoji: '🎉', ms: 6000 }); } else seen(id);
  store.emit({ ui: true });
}
function start(id) {
  const l = stepsOf(id); if (!l.length || basic()) return;
  m_ui.closeSheet(); if (now) close();
  let i = id === 'pasos' ? F().pasos || 0 : 0; if (i >= l.length) i = 0;
  while (i < l.length - 1 && !usable(l[i])) i++;
  if (id === 'pasos' && i > 0 && l[i].junto) i++;
  now = { id, i, moved: 0 }; store.emit({ ui: true }); clearInterval(loop); loop = setInterval(tick, 250); tick();
}

// ---------- Dónde se ofrece ----------
const total = PASOS.filter((x) => !x.junto).length, doneN = () => PASOS.slice(0, F().pasos || 0).filter((x) => !x.junto).length;
const offer = (t, d, go, no) => `<section class="card fa-card"><span class="fa-ico" aria-hidden="true">${m_logo.mark()}</span><div><h2>${t}</h2><p>${d}</p><div class="quick-row"><button type="button" class="btn primary sm" data-act="faro.go" data-v="pasos">${go}</button><button type="button" class="btn ghost sm" data-act="faro.no">${no}</button></div></div></section>`;
// En Hoy: seguir donde se dejó o, a quien ya usaba la app, una sola vez
function card() {
  const f = F(); if (now || basic() || f.no || !store.settings.rt) return '';
  if (f.pasos >= PASOS.length) return '';
  if (f.pasos !== undefined) return doneN() ? offer('Seguimos donde lo dejaste', `Primeros pasos: ${doneN()} de ${total}.`, 'Seguir', 'Ya no hace falta') : offer('Primeros pasos', 'Son cinco, de uno en uno. El faro te va señalando dónde está cada cosa.', 'Empezar', 'No hace falta');
  return f.nuevo ? '' : offer('El faro te enseña la app', 'Un minuto y cinco pasos. También lo tienes en Personalización, para repasar lo que quieras.', 'Enséñame', 'No hace falta');
}
// La primera vez en cada módulo, solo en una instalación nueva
function greet(view, r) {
  const id = r.name, t = TOURS[id];
  if (now || basic() || !F().nuevo || !t?.card || F().visto?.[id] || r.params.length) return;
  const head = view.querySelector('.page-head, .er-top'); if (!head) return;
  head.insertAdjacentHTML('afterend', `<section class="card fa-card fa-first"><span class="fa-ico" aria-hidden="true">${m_logo.mark()}</span><div><p class="eyebrow">Primera vez aquí</p><h2>${esc(t.card[0])}</h2><p>${esc(t.card[1])}</p><div class="quick-row"><button type="button" class="btn primary sm" data-act="faro.go" data-v="${id}">Enséñame</button><button type="button" class="btn ghost sm" data-act="faro.seen" data-v="${id}">Ya lo veo yo</button></div></div></section>`);
}
function guide() {
  const f = F(), row = (id, n, sub, done, go) => `<button type="button" class="fa-g" data-act="faro.go" data-v="${id}"><span><strong>${esc(n)}</strong>${sub ? `<small>${sub}</small>` : ''}</span><b>${done ? svg('check') : go}</b></button>`;
  const can = (id) => { const t = TOURS[id]; return !t.oculto && (!t.mod || on(t.mod)); }, first = ['rescate', 'medicacion', 'compra', 'compartir'].filter(can), rest = Object.keys(TOURS).filter((id) => can(id) && !first.includes(id));
  const r = (id) => row(id, TOURS[id].n, f.visto?.[id] ? 'Vista' : '', f.visto?.[id], 'Ver'), end = f.pasos >= PASOS.length;
  return `<section class="card fa-guide"><div class="fa-gh"><span class="fa-ico" aria-hidden="true">${m_logo.mark()}</span><div><h2>Guía</h2><p class="small muted">Te llevo al sitio y te lo señalo</p></div></div>
    ${row('pasos', 'Primeros pasos', end ? 'Hechos' : `${doneN()} de ${total} · cuando quieras`, end, f.pasos ? 'Seguir' : 'Empezar')}${first.map(r).join('')}
    <details><summary class="small">Ver lo demás (${rest.length})</summary>${rest.map(r).join('')}</details></section>`;
}
reg({
  'faro.go'(el) { const v = el.dataset.v; if (v === 'pasos' && (F().pasos || 0) >= PASOS.length) setF({ pasos: 0 }); start(v); },
  'faro.next'() { if (now) next(false); },
  'faro.stop'() { stop(); },
  'faro.no'() { setF({ no: 1 }); toast('Vale. Lo tienes en Personalización › Guía.', { emoji: '🗼' }); },
  'faro.seen'(el) { seen(el.dataset.v); },
  'faro.extra'(el) { const v = el.dataset.v; finish(); m_ui.actions[v]?.(el); },
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && now && !isSheetOpen()) stop(); });
for (const ev of ['resize', 'scroll']) addEventListener(ev, () => { if (now && root && !root.hidden) tick(); }, { passive: true });
// Al acabar la bienvenida, en una instalación nueva
const begin = (go = true) => { if (!store.getLocal('skinNew') || store.settings.faro) return; setF({ nuevo: true, pasos: 0 }); if (go) setTimeout(() => { if (!isSheetOpen() && !now && /^#\/hoy\b/.test(location.hash || '#/hoy')) start('pasos'); }, 900); };
return { start, stop, card, greet, guide, begin, active: () => !!now, TOURS, PASOS, stepsOf };
})();
