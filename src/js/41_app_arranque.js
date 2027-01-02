const m_app = (() => {
const { store } = m_store;
const { actions, changes, submits, sheetHandles, closeSheet, isSheetOpen, formData, toast } = m_ui;
const { icon, svg } = m_icons;
const { ensureGenerated } = m_core;
const { applyAppearance } = m_theme;
const { ONE_FILE, SW, fmtClock, today, esc } = m_utils;
const notify = m_notify;
const sync = m_sync;
const { refreshAll } = m_calendar;
const Today = m_views_today.default;
const Inbox = m_views_inbox.default;
const Focus = m_views_focus.default;
const { checkFocus } = m_views_focus;
const Stopwatch = m_views_stopwatch.default;
const Agenda = m_views_agenda.default;
const Rescue = m_views_rescue.default;
const Life = m_views_life.default;
const Study = m_views_study.default;
const Home = m_views_home.default;
const Food = m_views_food.default;
const Money = m_views_money.default;
const Health = m_views_health.default;
const { Projects, Leisure, Goals } = m_views_personal;
const Archive = m_views_archive.default;
const Settings = m_views_settings.default;
const Extra = m_extra;
const { Avisos, Perfil, boardCount, avatarHTML } = m_views_board;
// Arranque de la app: rutas, delegación de eventos, ciclo de render, avisos y sincronización.



























const ROUTES = {
  hoy: Today, bandeja: Inbox, enfoque: Focus, crono: Stopwatch, agenda: Agenda, rescate: Rescue, inicio: Life, vida: Life, avisos: Avisos, perfil: Perfil,
  estudio: Study, hogar: Home, cocina: Food, gastos: Money, salud: Health, proyectos: Projects, ocio: Leisure,
  objetivos: Goals, archivo: Archive, ajustes: Settings, gente: m_gente.View, ejercicio: Extra.Exercise, juego: Extra.Game, compartido: m_share.View, donde: m_donde.View,
};
const NAV = [['hoy', 'Hoy'], ['agenda', 'Agenda'], ['avisos', 'Avisos'], ['inicio', 'Mi espacio']];
const NAV_OF = { donde: 'inicio', gente: 'inicio', compartido: 'inicio', bandeja: 'hoy', enfoque: 'hoy', crono: 'hoy', vida: 'inicio', estudio: 'inicio', hogar: 'inicio', cocina: 'inicio', gastos: 'inicio', salud: 'inicio', proyectos: 'inicio', ocio: 'inicio', objetivos: 'inicio', archivo: 'inicio', ejercicio: 'inicio', juego: 'inicio' };

function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: ROUTES[parts[0]] ? parts[0] : 'hoy', params: parts.slice(1), query: new URLSearchParams(query || '') };
}

let current = null;
let lastKey = '';

// ---------- Volver: a la pantalla anterior de verdad (cambiar de pestaña no cuenta como pantalla) ----------
const TOP = ['hoy', 'agenda', 'avisos', 'inicio', 'vida'];
const DETAIL = ['estudio', 'proyectos', 'rescate', 'gente', 'compartido', 'enfoque', 'donde'];
const inBook = (r) => r.name === 'bandeja' && r.params[0] === 'cuaderno'; // la estantería, un cuaderno y una nota son pantallas distintas
const inNotes = (r) => r.name === 'gente' && r.params[0] === 'pareja' && !!r.params[1]; // los mensajitos, dentro de Pareja
const inPast = (r) => r.name === 'hoy' && !!r.params[0]; // un día que ya pasó
const isDetail = (r) => inPast(r) || (DETAIL.includes(r.name) && !!r.params[0] && r.params[0] !== 'pareja') || (inBook(r) && !!r.params[1]) || inNotes(r) || (r.name === 'ocio' && r.params[0] === 'vemos');
const trail = [];
function track(r) {
  const key = r.name + (inBook(r) ? `/${r.params.join('/')}` : inNotes(r) ? `/pareja/${r.params[1]}` : inPast(r) ? '/dia' : isDetail(r) ? `/${r.params[0]}` : ''), hash = location.hash || '#/hoy';
  if (trail.at(-1)?.key === key) trail.at(-1).hash = hash;
  else if (trail.at(-2)?.key === key) { trail.pop(); trail.at(-1).hash = hash; }
  else { trail.push({ key, hash }); if (trail.length > 40) trail.shift(); }
}
function goBack() {
  const r = parseRoute(), prev = trail.at(-2);
  location.hash = prev ? prev.hash : inBook(r) && r.params[1] ? `#/${[r.name, ...r.params.slice(0, -1)].join('/')}` : inNotes(r) ? '#/gente/pareja' : isDetail(r) ? `#/${r.name}` : `#/${NAV_OF[r.name] || 'inicio'}`;
}

// ---------- Cabecera única: botón atrás circular, título y, a la derecha, la acción de la pantalla ----------
const mkBack = (label = 'Volver') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'back-btn'; b.dataset.act = 'go.back'; b.setAttribute('aria-label', label); b.innerHTML = svg('left'); return b; };
// Dibujo de cada pantalla según la temática: planeta, ilustración del Jardín o icono sencillo
const pageId = (r) => (r.name === 'vida' ? 'inicio' : r.name === 'bandeja' && r.params[0] === 'cuaderno' ? 'cuaderno' : inNotes(r) ? r.params[1] : r.name === 'gente' && r.params[0] === 'pareja' && globalThis.__greek() && m_pair.on() ? 'pareja' : r.name === 'enfoque' ? 'crono' : r.name);
const lineIcon = (id) => (id === 'compartido' ? svg('send') : icon(id));
globalThis.__badge = (id) => m_espacio.badge(id, lineIcon(id));
globalThis.__emptyArt = () => { const id = pageId(parseRoute()); return globalThis.__garden() ? m_garden.art(id) || m_garden.art('proyectos') : globalThis.__greek() && m_griega.art(id) ? m_griega.art(id) : ['hoy', 'juego', 'perfil'].includes(id) ? '' : globalThis.__space() ? globalThis.__badge(id) : lineIcon(id); };
function unifyHead(root, r) {
  // La pestaña activa, siempre a la vista
  root.querySelectorAll('.seg button.on').forEach((b) => { const g = b.parentElement; if (g.scrollWidth > g.clientWidth + 2) g.scrollLeft = b.offsetLeft - (g.clientWidth - b.offsetWidth) / 2; });
  // «+ Lo que sea» pasa a un círculo con su nombre para lectores de pantalla: deja sitio al título
  root.querySelectorAll('.page-head > .btn, .page-head > div:not(:first-of-type) > .btn').forEach((b) => { const t = b.textContent.trim(); if (!t.startsWith('+')) return; const l = `Añadir ${t.slice(1).trim().toLowerCase().replace(/^añadir$/, '')}`.trim(); b.className = 'icon-btn head-add'; b.innerHTML = svg('plus'); b.setAttribute('aria-label', l); b.title = l; });
  const basic = !!globalThis.__isBasic?.(), detail = isDetail(r), top = TOP.includes(r.name) && !detail;
  if (!top || (basic && r.name !== 'hoy')) {
    const focus = root.querySelector('.focus-top'), eris = root.querySelector('.er-back');
    let head = root.querySelector('.page-head, .er-top');
    if (eris) eris.replaceWith(mkBack());
    else if (focus) {
      const a = focus.querySelector('a.btn'), b = mkBack(a?.textContent.trim() || 'Volver'), h1 = focus.nextElementSibling;
      if (a) a.replaceWith(b); else focus.prepend(b);
      if (h1?.tagName === 'H1') { focus.querySelector('span.muted')?.remove(); focus.append(h1); }
    } else {
      if (!head) { head = document.createElement('header'); head.className = 'page-head'; root.prepend(head); }
      head.prepend(mkBack());
    }
    const old = [...root.querySelectorAll('a.btn')].find((a) => a.textContent.trim().startsWith('←')); if (old) (old.parentElement.tagName === 'P' ? old.parentElement : old).remove();
  }
  root.querySelectorAll('.page-head .eyebrow').forEach((e) => { if (e.querySelector('a[href]')) e.remove(); });
  const id = pageId(r);
  const h1 = root.querySelector('.page-head h1');
  if (!h1 || basic || detail || id === 'hoy' || !m_names.name(id)) return;
  if (id === 'rescate' && globalThis.__greek()) { const e = root.querySelector('.page-head .eyebrow'); if (e) e.textContent = m_names.name('rescate'); h1.querySelector('.ico')?.replaceWith(document.createRange().createContextualFragment(m_griega.titleIcon('rescate'))); }
  if (id !== 'rescate') {
    const year = id === 'objetivos' && h1.textContent.match(/\d{4}/)?.[0], n = m_names.name(id);
    h1.innerHTML = `${globalThis.__garden() ? m_garden.titleIcon(id) : id === 'perfil' ? '' : globalThis.__greek() ? m_griega.titleIcon(id) : globalThis.__space() ? globalThis.__badge(id) : lineIcon(id)} <span>${year ? `${n.replace(' del año', '')} ${year}` : n}</span>`;
  }
  const plain = id === 'inicio' ? '' : m_names.plain(id);
  if (plain) h1.insertAdjacentHTML('afterend', `<p class="h-plain">${plain}</p>`);
}
function render(fresh = false) {
  const r = parseRoute();
  if (!globalThis.__modOn(r.name)) { toast('Ese módulo está desactivado. Puedes activarlo en Personalización.', { emoji: '⚙️' }); location.hash = '#/ajustes'; return; }
  if (globalThis.__isBasic?.() && !globalThis.__basicAllowed(r)) { globalThis.__basicBlocked?.(); location.hash = '#/hoy'; return; }
  const view = ROUTES[r.name];
  const root = document.getElementById('view');
  const key = location.hash;
  const routeChanged = key !== lastKey;
  if (typing && !routeChanged && typing === document.activeElement && root.contains(typing)) { held = true; return; } // se está escribiendo una fecha
  lastKey = key;
  if (routeChanged) track(r);
  // Conserva el texto y el foco de un campo que estés escribiendo
  const ae = document.activeElement;
  const keep = ae && root.contains(ae) && ae.id && 'value' in ae ? { id: ae.id, v: ae.value, s: ae.selectionStart, e: ae.selectionEnd } : null;
  try { current?.unmount?.(); } catch (e) { console.error(e); }
  current = view;
  try {
    root.innerHTML = view.render({ ...r, fresh: fresh || routeChanged }) + (globalThis.__modSetBtn?.(r) || '');
    unifyHead(root, r);
    m_faro.greet(root, r);
    view.mount?.(root, r);
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="empty"><div class="empty-emoji">🫠</div><p>Algo se ha liado al mostrar esta pantalla. No es culpa tuya.</p><pre class="small muted">${esc(e.message)}</pre><a class="btn" href="#/hoy">Volver a Hoy</a></div>`;
  }
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.value = keep.v; el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.s, keep.e); } catch {} }
  }
  if (routeChanged) { window.scrollTo(0, 0); root.focus?.({ preventScroll: true }); }
  renderNav(NAV_OF[r.name] || r.name);
  document.body.classList.toggle('basic-mode', !!globalThis.__isBasic?.());
  renderTop(r.name);
  document.getElementById('fab').hidden = ['enfoque', 'ajustes', 'perfil'].includes(r.name) || (r.name === 'ocio' && r.params[0] === 'vemos') || !!globalThis.__isBasic?.();
  document.title = `${m_names.name(pageId(r)) || view.title || 'Hoy'} · BrainHouse`;
  updatePill();
}

const EMO_RE = /^\s*(?:\p{Extended_Pictographic}\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u;
const SKIP = '.icon-btn, .chip-btn, .energy-btn, .avatar-btn, .day-pick, .face-grid, textarea, input, select';
const KEEP_CHIP = 'input[name="mood"], input[name="emo"], input[name^="avatar"], input[name="emoji"], input[name="icon"]';
function stripEmojis(root) {
  if (store.settings.iconStyle !== 'line' || !root?.querySelectorAll) return;
  root.querySelectorAll('.empty-emoji').forEach((e) => { if (e.dataset.ln) return; e.dataset.ln = 1; e.innerHTML = svg('sparkle'); e.classList.add('empty-line'); });
  root.querySelectorAll('label, small, span, a, button, h1, h2, h3, h4, p, summary, strong, b, .btn, .hint-card, .hint-card a, .hint-card .link, .section-title, .eyebrow, .toggle-text, .lead, .settings-sec > h2, .settings-sec > summary, .rc-sub, .mc-sub').forEach((el) => {
    if (el.closest(SKIP) || el.dataset.noemo !== undefined) return;
    if (el.closest('label')?.querySelector(KEEP_CHIP) || el.matches('.avatar-emo, .ico-emoji, .empty-emoji') || el.closest('.row, .note-card, .now-card, .wallet-chip, [class*=wallet], [class*=shop], [class*=coin], .reward, .avatar-btn')) return;
    if (/^#\/(juego|perfil)/.test(location.hash)) return;
    const n = el.firstChild;
    if (!n || n.nodeType !== 3) return;
    const m = n.nodeValue.match(EMO_RE);
    if (!m || !m[0].trim()) return;
    const rest = n.nodeValue.slice(m[0].length);
    if (rest.trim() || el.textContent.length > m[0].length + 1) n.nodeValue = rest;
  });
}
{
  const mo = new MutationObserver((list) => { for (const r of list) r.addedNodes.forEach((x) => x.nodeType === 1 && stripEmojis(x)); });
  const go = () => { ['view', 'sheet-root', 'toast'].forEach((id) => { const e = document.getElementById(id); if (e) mo.observe(e, { childList: true, subtree: true }); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
}
try { if (!store.getLocal('lineMig')) { store.setLocal('lineMig', 1, { silent: true }); if (store.settings.iconStyle !== 'line') store.setSettings({ iconStyle: 'line' }); } } catch {}
// Vidrieras: ocho momentos de luz calculados (tools/vitral). Entre uno y otro se funden, así la luz avanza todo el día
const VID = [[6, 'h'], [7, 'a'], [9, 'b'], [11.5, 'c'], [14, 'd'], [16.5, 'e'], [19, 'f'], [21, 'g'], [22.5, 'h']];
const VID_TXT = { a: 'Primera luz', b: 'Luz de la mañana', c: 'Luz de mediodía', d: 'Luz de sobremesa', e: 'Luz de la tarde', f: 'Luz dorada', g: 'Se encienden las velas', h: 'Luz de velas' };
function vidNow() {
  const n = new Date(), t = n.getHours() + n.getMinutes() / 60, i = VID.findLastIndex(([h]) => t >= h), a = VID[i], b = VID[i + 1], mix = a && b ? (t - a[0]) / (b[0] - a[0]) : 0;
  return { k: a ? a[1] : 'h', over: mix > .02 ? `<i class="vid-${b[1]}" style="opacity:${mix.toFixed(2)}"></i>` : '' };
}
const winNow = () => { const h = new Date().getHours(); return h >= 21 || h < 7 ? 'noche' : h >= 18 ? 'tarde' : 'dia'; };
// La cabecera de Hoy lleva lo mismo en todas las temáticas: fecha, saludo, Bandeja, Cuaderno y Personalización; el dibujo; y la hora con lo que queda de día
function winScene({ head, clock = '', txt = '' }) {
  const vid = m_theme.vidOn(), v = vid && vidNow();
  return `<div class="win ${vid ? 'vid' : ''}">${head}${vid ? `<div class="vid-img vid-${v.k}" role="img" aria-label="Una capilla con tres vidrieras: un unicornio, un dragón y un fénix">${v.over}</div>` : `<div class="win-img win-${winNow()}" role="img" aria-label="Tu rincón de lectura, con el gato dormido"></div>`}
    <div class="daybar-top win-foot"><span id="clock" class="clock">${clock}</span><span class="day-side">${vid ? `<strong id="win-luz">${VID_TXT[v.k]}</strong>` : ''}<span class="muted small" id="dayleft">${txt}</span></span></div></div>`;
}
// Con Hoy abierto, la luz avanza sola (lo llama el reloj de Hoy)
globalThis.__winTick = () => {
  const img = document.querySelector('.vid-img'), w = document.querySelector('.win-img');
  if (img) { const v = vidNow(); img.className = `vid-img vid-${v.k}`; img.innerHTML = v.over; document.getElementById('win-luz').textContent = VID_TXT[v.k]; }
  if (w) w.className = `win-img win-${winNow()}`;
};
globalThis.__win = winScene;
function renderNav(active) {
  const nav = document.getElementById('nav');
  globalThis.__skinBody?.();
  const alert = globalThis.__rdDot(active), love = globalThis.__loveDot?.();
  const sp = globalThis.__space(); if (sp) m_espacio.sync();
  nav.innerHTML = NAV.filter(([id]) => globalThis.__modOn(id) && !(id === 'avisos' && globalThis.__isBasic?.())).map(([id]) => `<a href="#/${id}" class="nav-item ${id === 'rescate' ? 'nav-rescue' : ''} ${id === 'avisos' && alert ? 'nav-alert' : ''} ${active === id ? 'on' : ''}" ${active === id ? 'aria-current="page"' : ''}>
    <span class="nav-ico">${sp ? m_espacio.navIcon(id) : globalThis.__garden() ? m_garden.navIcon(id) : globalThis.__greek() ? m_griega.navIcon(id) : icon(id)}${id === 'avisos' && alert ? '<i class="nav-dot" title="Hay avisos nuevos"></i>' : ''}${id === 'hoy' && love ? `<i class="nav-love" role="img" aria-label="Tienes un mensajito" title="Tienes un mensajito">${svg('heart')}</i>` : ''}</span><span class="nav-label">${m_store.store.settings.navPlain ? Object.fromEntries(NAV)[id] : m_names.short(id)}</span></a>`).join('');
}

// Cabecera fija: Energía y Perfil (con tu icono o foto) siempre a mano arriba a la derecha
function renderTop(name) {
  const top = document.getElementById('top');
  const hide = name === 'enfoque';
  top.hidden = hide;
  document.body.classList.toggle('no-top', hide);
  if (hide) return;
  // El latido sigue por donde iba aunque la barra se vuelva a pintar (--t)
  top.innerHTML = `<div class="top-left"><a class="brand" href="#/hoy" aria-label="BrainHouse, ir a Hoy">${m_logo.mark()}${m_logo.word()}</a><a class="rescue-btn ${name === 'rescate' ? 'on' : ''}" style="--t:-${Date.now() % 3200}ms" href="#/rescate" aria-label="Rescate" title="Rescate">${icon('rescate')}</a></div>
    <div class="top-actions">${globalThis.__energyChip ? globalThis.__energyChip() : ''}<a class="avatar-btn ${name === 'perfil' ? 'on' : ''}" href="#/perfil" aria-label="Perfil" title="Perfil">${avatarHTML()}</a>
    </div>`;
}

// Pastilla flotante con el temporizador en marcha (para no perder la noción del tiempo)
function updatePill() {
  const pill = document.getElementById('pill');
  const f = store.getLocal('focus', null);
  const w = store.getLocal('stopwatch', null);
  const r = parseRoute();
  if (f && !f.pending && r.name !== 'enfoque') {
    const t = store.get('tasks', f.taskId);
    const rem = f.endsAt ? f.endsAt - Date.now() : f.left;
    pill.innerHTML = `<a href="#/enfoque/${f.taskId}">⏱ ${f.ended ? '¡Tiempo!' : fmtClock(Math.max(0, rem))}${f.endsAt ? '' : f.ended ? '' : ' (pausa)'} · ${esc(t?.title || 'Enfoque')}</a>`;
    pill.hidden = false;
  } else if (w?.since && r.name !== 'crono') {
    pill.innerHTML = `<a href="#/crono">⏱ ${fmtClock(w.acc + Date.now() - w.since)} · Cronómetro</a>`;
    pill.hidden = false;
  } else {
    const x = globalThis.__pillExtra ? globalThis.__pillExtra(r) : null;
    if (x) { pill.innerHTML = x; pill.hidden = false; } else pill.hidden = true;
  }
  document.body.classList.toggle('has-pill', !pill.hidden);
}

actions['go.back'] = goBack;

// ---------- Delegación de eventos ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (el.tagName === 'A' && !el.getAttribute('href')) ev.preventDefault();
  if (sheetHandles(act, el, ev)) return;
  if (act === 'sheet.close') { closeSheet(); return; }
  if (act === 'nav') { closeSheet(); location.hash = el.dataset.href; return; }
  const fn = actions[act];
  if (fn) { ev.preventDefault(); try { fn(el, ev); } catch (e) { console.error(e); toast('Ups, algo falló. Inténtalo de nuevo.'); } }
});
// Al escribir una fecha con el teclado, el navegador avisa en cada cifra («1» ya es el año 0001). Si se guardara ahí,
// la pantalla se repintaría a medias: se guarda al salir del campo, con Intro o tras una pausa, y no se repinta mientras
// se escribe. Una fecha a medias no borra la de antes. Con el calendario se guarda al momento.
const DATE = 'input[type=date], input[type=time], input[type=month], input[type=datetime-local]';
let typing = null, waiting = null, held = false, pause;
const runChange = (el, ev) => { const fn = el && changes[el.dataset.change]; if (fn) fn(el, ev); };
function doneTyping(ev) {
  const el = waiting, late = held; typing = waiting = null; held = false; clearTimeout(pause);
  const half = el?.validity?.badInput;
  if (el && !half) runChange(el, ev);
  if (late || half) render();
}
document.addEventListener('keydown', (ev) => {
  const el = ev.target;
  if (!el.matches?.(DATE) || !el.dataset.change) return;
  if (ev.key === 'Enter') doneTyping(ev); else if (ev.key !== 'Tab') typing = el;
});
document.addEventListener('focusout', (ev) => { if (typing && ev.target === typing) doneTyping(ev); });
// Sin tope, el año admite seis cifras y no se puede escribir bien
document.addEventListener('focusin', (ev) => { if (ev.target.matches?.('input[type=date]') && !ev.target.max) ev.target.max = '9999-12-31'; });
document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-change]');
  if (el && el === typing) {
    waiting = el; clearTimeout(pause);
    pause = setTimeout(() => { if (waiting && !waiting.validity?.badInput && !(waiting.type === 'date' && waiting.value && waiting.value < '1000')) { const x = waiting; waiting = null; runChange(x, ev); } }, 1200);
    return;
  }
  runChange(el, ev);
});
document.addEventListener('submit', (ev) => {
  const form = ev.target.closest('form[data-submit]');
  if (!form) return;
  ev.preventDefault();
  const fn = submits[form.dataset.submit];
  if (fn) fn(formData(form), form);
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && isSheetOpen()) closeSheet();
});
document.getElementById('fab').addEventListener('click', () => actions['quick.capture']());

// ---------- Ciclo ----------
// Redibuja en el siguiente fotograma; si el navegador congela los fotogramas
// (pestaña tapada, app en segundo plano), lo hace igualmente a los 150 ms.
let scheduled = false;
const flush = () => { if (!scheduled) return; scheduled = false; render(); };
store.on((info) => {
  if (info.data || info.remote) {
    applyAppearance();
    notify.uploadSchedule();
  }
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(flush);
  setTimeout(flush, 150);
});
window.addEventListener('hashchange', () => { closeSheet(); render(true); });

let lastDay = today();
setInterval(() => {
  checkFocus();
  updatePill();
}, 1000);
setInterval(() => {
  const look = m_theme.refresh();
  if (today() !== lastDay || look) { lastDay = today(); ensureGenerated(); render(); }
  notify.tick();
  globalThis.__rdTick();
  if ((document.querySelector('.nav-alert') && !globalThis.__rdDot('')) || globalThis.__loveNew?.()) render();
}, 30000);

// ---------- Instalación PWA ----------
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
window.addEventListener('appinstalled', () => { window.__installPrompt = null; toast('¡App instalada! Ya la tienes en tu pantalla de inicio.', { emoji: '📲' }); });

if (!ONE_FILE && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          toast('Hay una versión nueva. Se aplicará al recargar.', { ms: 6000, emoji: '✨' });
        }
      });
    });
  }).catch((e) => console.warn('SW', e));
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'navigate' && e.data.url) location.hash = e.data.url.replace(/^.*#/, '#');
  });
}

// ---------- «Hecho» desde una notificación ----------
// `day`: el día en que se marcó (desde el widget puede haber sido ayer). Devuelve si ha cambiado algo
function notifDone(key, { day = today(), quiet = false } = {}) {
  const [kind, id, a, ...rest] = String(key || '').split('|')[0].split(':');
  let ok = false, asks = false;
  if (kind === 't') { const t = store.get('tasks', id); if (t && t.status !== 'done') { m_core.completeTask(id, { day, silent: quiet }); ok = true; } }
  else if (kind === 'sp') { const t = store.get('tasks', id); if (t?.steps?.some((x) => x.id === a && !x.done)) { store.patch('tasks', id, { steps: t.steps.map((x) => (x.id === a ? { ...x, done: true } : x)) }); ok = true; } }
  else if (kind === 'h') { const time = rest.join(':'), hid = m_core.hlogId(id, a, time), h = store.get('health', id); if (h ? m_core.doseOpen(h, a, time) : !store.get('hlog', hid)) { store.put('hlog', { id: hid, done: true }); ok = true; if (h?.kind === 'medicacion' && h.one == null && m_core.doseTimes(h).length > 1 && (asks = true)) setTimeout(() => globalThis.__askDose?.(h, a, time), 60); } globalThis.__dose?.(id, a, time); }
  else if (kind === 'p') { globalThis.__eris.payDone(String(key).split('|')[0]); return; }
  if (ok) { if (!asks && !quiet) toast('Marcado como hecho.', { emoji: '✅' }); render(true); }
  return ok;
}
function doneFromUrl() {
  const [path, query] = location.hash.split('?');
  const key = new URLSearchParams(query || '').get('done');
  // «Iniciar día» y «Terminar día» (widget y avisos): directo a las preguntas. Si ya está hecho, no se vuelve a preguntar
  const ask = new URLSearchParams(query || '').get('dia');
  if (ask) {
    try { history.replaceState(null, '', path); } catch {}
    setTimeout(() => { const dd = m_core.day() || {}, end = ask === 'terminar'; if (end ? dd.end : dd.started) toast(end ? 'El día ya está terminado. A descansar.' : 'El día ya está iniciado.', { emoji: end ? '🌙' : '☀️' }); else actions[end ? 'day.end' : 'day.start'](); }, 120); return;
  }
  // El «+» del widget: directo a escribir
  if (new URLSearchParams(query || '').has('apuntar')) { try { history.replaceState(null, '', path); } catch {} setTimeout(() => { m_editors.openQuickCapture(); MOVIL?.teclado?.(); }, 120); return; }
  if (!key) return;
  try { history.replaceState(null, '', path); } catch {}
  notifDone(key);
}
window.addEventListener('hashchange', doneFromUrl);
SW?.addEventListener('message', (e) => { if (e.data?.done) notifDone(e.data.done); });
window.__notifDone = notifDone;

// ---------- Inicio ----------
applyAppearance();
ensureGenerated();
if (!location.hash) { try { history.replaceState(null, '', '#/hoy'); } catch { location.hash = '#/hoy'; } }
render(true);
doneFromUrl();
m_widget.start();
notify.tick();
if (ONE_FILE && globalThis.__TDAH_SYNC) sync.startAutoSync();
if (ONE_FILE && location.protocol === 'https:' && notify.permission() === 'granted') notify.subscribePush();
if (!ONE_FILE) {
  sync.startAutoSync();
  if (notify.permission() === 'granted') notify.subscribePush();
  refreshAll({ onlyStale: true }).catch(() => {});
}

// Para depurar desde la consola
window.__app = { store, notify, sync };
return {  };
})();
