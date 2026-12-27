// ===== js/views/settings.js =====
const m_views_settings = (() => {
const { store, DEFAULT_SETTINGS, storageOK } = m_store;
const { ONE_FILE, esc, fmtOffset, today } = m_utils;
const { reg, regChange, regSubmit, openSheet, closeSheet, toast, field, toggle, chips, reminderEditor, readReminders, confirmSheet, readFileText, compressImage, download } = m_ui;
const { icon, svg, CUSTOM_ICONS, DEFAULT_EMOJI } = m_icons;
const { requestPermission, permission, showNow, subscribePush, computeSchedule } = m_notify;
const { cfg, syncNow, setupSync, disableSync, serverAvailable, isConfigured } = m_sync;
const { refreshSource, refreshAll, importICSFile } = m_calendar;
const { loadSample } = m_sample;
const { applyAppearance } = m_theme;
// Ajustes: apariencia (temas, fondos, iconos), mi día, avisos, calendarios, sincronización, copias, instalación.










const THEMES = [
  { id: 'calma', l: 'Calma', c: ['#eef4fb', '#4f7cc9'] },
  { id: 'bosque', l: 'Bosque', c: ['#eef4ee', '#4c8a63'] },
  { id: 'atardecer', l: 'Atardecer', c: ['#fbf1ea', '#d9785a'] },
  { id: 'lavanda', l: 'Lavanda', c: ['#f3effa', '#8a6cc9'] },
  { id: 'arena', l: 'Arena (suave)', c: ['#f6f1e7', '#9a7b4f'] },
  { id: 'noche', l: 'Noche', c: ['#151a24', '#7fa7ff'] },
  { id: 'contraste', l: 'Alto contraste', c: ['#000000', '#ffd400'] },
];
const BGS = [
  { id: 'liso', l: 'Liso' }, { id: 'degradado', l: 'Degradado' }, { id: 'puntos', l: 'Puntos' },
  { id: 'hojas', l: '🍃 Hojas' }, { id: 'acuarela', l: '🎨 Acuarela' }, { id: 'cielo', l: '⛰️ Cielo y colinas' }, { id: 'ondas', l: 'Ondas' }, { id: 'burbujas', l: 'Burbujas' }, { id: 'imagen', l: 'Mi imagen' },
];
const ui = { server: null };

function section(title, body, id = '') {
  return `<section class="block settings-sec" ${id ? `id="${id}"` : ''}><h3 class="section-title">${title}</h3>${body}</section>`;
}
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const __default = {
  title: 'Configuración',
  render() {
    const s = store.settings;
    const sc = cfg();
    const perm = permission();
    const sources = store.all('calSources');
    const nextNotifs = computeSchedule(Date.now(), Date.now() + 2 * 86400000).slice(0, 4);
    if (ui.server === null && (!ONE_FILE || globalThis.__TDAH_SYNC)) { ui.server = 'checking'; serverAvailable().then((x) => { ui.server = x || false; store.emit({ ui: true }); }); }
    const srv = ui.server;

    return `
      <header class="page-head"><div><p class="eyebrow">${globalThis.__space() ? 'Sala de máquinas' : 'Hazla tuya'}</p><h1>${icon('ajustes')} Configuración</h1></div></header>

      ${section('🙂 Sobre ti', `<div class="field"><label for="set-name">¿Cómo te llamo?</label>
        <input id="set-name" value="${esc(s.name)}" data-change="set.field" data-k="name" placeholder="Opcional"></div>`)}

      ${section('🌱 Rutinas pequeñas', globalThis.__rtSettings ? globalThis.__rtSettings() : '')}

      ${section('🛠️ Ayuda y mejoras', globalThis.__helpBlock ? globalThis.__helpBlock() : '')}

      ${section('🧩 Módulos', `<p class="small muted">Activa solo lo que vayas a usar. Lo que quites se oculta, pero tus datos se guardan.</p><label class="toggle"><input type="checkbox" data-change="set.modall" ${(globalThis.__MODS_LIST || []).every(([id]) => globalThis.__modOn(id)) ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Todos activos<small>Enciende o apaga todos los módulos a la vez (Agenda siempre se queda)</small></span></label>${(globalThis.__MODS_LIST || []).map(([id, l]) => `<label class=\"toggle\"><input type=\"checkbox\" data-change=\"set.mod\" data-k=\"${id}\" ${globalThis.__modOn(id) ? 'checked' : ''}><span class=\"switch\"></span><span class=\"toggle-text\">${l}</span></label>`).join('')}`)}

      ${section('🎨 Apariencia', `
        <p class="label">Temática</p><div class="chips">${[['off', 'Clásica'], ['on', '🚀 Espacial']].map(([v, l]) => `<button type="button" class="chip-btn ${(v === 'on') === globalThis.__space() ? 'on' : ''}" aria-pressed="${(v === 'on') === globalThis.__space()}" data-act="space.set" data-v="${v}">${l}</button>`).join('')}</div><p class="small muted">La temática espacial va llegando módulo a módulo. De momento: Puente de mando, la barra, Mi Nave, Misión ERIS y Enfermería.</p>
        <p class="label">Tema</p>
        <div class="swatches">${THEMES.map((t) => `<button class="swatch ${s.theme === t.id ? 'on' : ''}" data-act="set.theme" data-v="${t.id}" aria-pressed="${s.theme === t.id}" style="--a:${t.c[0]};--b:${t.c[1]}"><span></span>${t.l}</button>`).join('')}</div>
        <p class="label">Fondo</p>
        <div class="chips">${BGS.map((b) => `<button class="chip-btn ${s.bg === b.id ? 'on' : ''}" data-act="set.bg" data-v="${b.id}">${b.l}</button>`).join('')}</div>
        ${s.bg === 'imagen' ? `<label class="btn soft sm file-btn">${svg('upload')} Elegir imagen<input type="file" accept="image/*" data-change="set.bgImage" hidden></label>
          <p class="small muted">La imagen se guarda solo en este dispositivo.</p>` : ''}
        <p class="label menu-bg">Fondo del menú (La nevera)</p>
        <div class="chips">${[['clasico', 'Sencillo'], ['pizarra', 'Pizarra'], ['carta', 'Carta'], ['nevera', 'Nevera'], ['mantel', 'Mantel']].map(([v, l]) => `<button class="chip-btn ${(s.menuStyle || 'clasico') === v ? 'on' : ''}" data-act="set.menuStyle" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="label">Iconos</p>
        <div class="chips">
          <button class="chip-btn ${s.iconStyle !== 'line' ? 'on' : ''}" data-act="set.icons" data-v="emoji">😀 Emoji (color)</button>
          <button class="chip-btn ${s.iconStyle === 'line' ? 'on' : ''}" data-act="set.icons" data-v="line">${svg('vida')} Línea (sobrio)</button>
        </div>
        ${s.iconStyle !== 'line' ? `<details class="emoji-custom"><summary>Personalizar los emoji de cada sección</summary>
          <div class="emoji-grid">${CUSTOM_ICONS.map((k) => `<label><input class="emoji-input" maxlength="4" value="${esc(s.moduleEmoji?.[k] || DEFAULT_EMOJI[k])}" data-change="set.emoji" data-k="${k}" aria-label="Emoji de ${k}"><span>${k}</span></label>`).join('')}</div>
          <button class="btn ghost sm" data-act="set.emojiReset">Restaurar emoji originales</button></details>` : ''}
        <p class="label">Tamaño del texto</p>
        <div class="chips">${[[0.92, 'Pequeño'], [1, 'Normal'], [1.12, 'Grande'], [1.25, 'Muy grande']].map(([v, l]) => `<button class="chip-btn ${Number(s.fontScale) === v ? 'on' : ''}" data-act="set.font" data-v="${v}">${l}</button>`).join('')}</div>
        <label class="toggle"><input type="checkbox" data-change="set.bool" data-k="reduceMotion" ${s.reduceMotion ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Reducir animaciones</span></label>
      `)}

      ${section('🕰️ Mi día', `<div class="grid2">
        ${field('Empieza', `<input type="time" value="${s.dayStart}" data-change="set.field" data-k="dayStart">`)}
        ${field('Termina', `<input type="time" value="${s.dayEnd}" data-change="set.field" data-k="dayEnd">`)}
        ${field('Hora base para tareas sin hora', `<input type="time" value="${s.defaultHour}" data-change="set.field" data-k="defaultHour">`)}
        ${field('Aviso tras «Ahorro de batería»', `<input type="time" value="${s.batteryHour}" data-change="set.field" data-k="batteryHour">`)}
      </div><p class="small muted">El inicio y fin del día se usan para la barra de tiempo de «Hoy» y la vista por horas. El modo ahorro de batería no se reinicia a las 00:00 sino a la hora de «Empieza».</p>`)}

      ${section('🔔 Avisos', `
        <p>Estado: <strong>${perm === 'granted' ? '✅ Activados' : perm === 'denied' ? '🚫 Bloqueados en el navegador' : perm === 'unsupported' ? 'No disponible aquí' : 'Sin activar'}</strong>
        ${store.getLocal('push') ? ' · 📡 también con la app cerrada' : ''}</p>
        <div class="quick-row">
          ${perm !== 'granted' ? '<button class="btn primary sm" data-act="set.notif">Activar avisos</button>' : '<button class="btn soft sm" data-act="set.testNotif">Probar un aviso</button>'}
          ${perm === 'granted' && (srv || location.protocol === 'https:') && !store.getLocal('push') ? '<button class="btn soft sm" data-act="set.push">Avisos con la app cerrada</button>' : ''}
        </div>
        <div class="list compact">
          <div class="row mini"><span class="row-title">Por defecto en tareas</span><span class="small muted">${(s.defaultReminders || []).map(fmtOffset).join(' · ') || '—'}</span><button class="btn ghost sm" data-act="set.rems" data-k="defaultReminders">Cambiar</button></div>
          <div class="row mini"><span class="row-title">Pagos</span><span class="small muted">${(s.paymentReminders || []).map(fmtOffset).join(' · ')}</span><button class="btn ghost sm" data-act="set.rems" data-k="paymentReminders">Cambiar</button></div>
          <div class="row mini"><span class="row-title">Sesiones de estudio</span><span class="small muted">${(s.studyReminders || []).map(fmtOffset).join(' · ')}</span><button class="btn ghost sm" data-act="set.rems" data-k="studyReminders">Cambiar</button></div>
          <div class="row mini"><label class="toggle" style="margin:0"><input type="checkbox" data-change="set.bool" data-k="remStartOn" ${s.remStartOn !== false ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Recordar iniciar el día</span></label><input type="time" value="${s.remStartAt || '08:30'}" data-change="set.field" data-k="remStartAt" aria-label="Hora del recordatorio de inicio"></div>
          <div class="row mini"><label class="toggle" style="margin:0"><input type="checkbox" data-change="set.bool" data-k="remEndOn" ${s.remEndOn !== false ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Recordar terminar el día</span></label><input type="time" value="${s.remEndAt || '21:30'}" data-change="set.field" data-k="remEndAt" aria-label="Hora del recordatorio de cierre"></div>
        </div>
        ${nextNotifs.length ? `<details><summary class="small">Próximos avisos (48 h)</summary><ul class="small">${nextNotifs.map((n) => `<li>${new Date(n.at).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} — ${esc(n.title)}</li>`).join('')}</ul></details>` : ''}
        <p class="small muted">Cada tarea, evento, sesión, recordatorio de salud o pago admite hasta 5 avisos. ${ONE_FILE ? 'En esta versión de prueba, los avisos llegan mientras la pestaña está abierta.' : srv ? '' : 'Sin el servidor de Node, los avisos llegan mientras la app está abierta o en segundo plano reciente.'}</p>
      `)}

      ${section('📅 Calendarios de Google (Gmail)', `
        ${sources.length ? `<div class="list">${sources.map((c) => `<div class="row">
          <span class="kind-dot" style="background:${esc(c.color || '#a78bfa')}"></span>
          <span class="row-main"><span class="row-title">${esc(c.name)}</span>
          <span class="row-meta">${c.kind === 'file' ? 'Importado de archivo' : 'Suscripción'} · ${c.count ?? 0} eventos${c.lastSync ? ` · ${new Date(c.lastSync).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}${c.error ? ` · ⚠️ ${esc(c.error)}` : ''}</span></span>
          ${c.url ? `<button class="icon-btn sm" data-act="cal.refresh" data-id="${c.id}" aria-label="Actualizar">${svg('refresh')}</button>` : ''}
          <button class="icon-btn sm" data-act="cal.del" data-id="${c.id}" aria-label="Quitar">${svg('trash')}</button></div>`).join('')}</div>` : '<p class="muted small">Aún no hay calendarios. Sus eventos aparecerán en la Agenda.</p>'}
        <div class="quick-row">
          ${ONE_FILE ? '' : '<button class="btn soft sm" data-act="cal.add">+ Conectar por dirección iCal</button>'}
          <label class="btn ghost sm file-btn">${svg('upload')} Importar archivo .ics<input type="file" accept=".ics,text/calendar" data-change="cal.file" hidden></label>
          ${sources.some((c) => c.url) ? '<button class="btn ghost sm" data-act="cal.refreshAll">Actualizar todos</button>' : ''}
        </div>
        ${ONE_FILE ? `<details class="howto"><summary class="small">¿Cómo saco el archivo .ics de Google Calendar?</summary>
          <ol class="small"><li>Abre <strong>calendar.google.com</strong> en un ordenador.</li><li>⚙️ Configuración → <strong>Importar y exportar</strong> → <strong>Exportar</strong>.</li><li>Descomprime el archivo descargado y sube aquí el <strong>.ics</strong>.</li></ol>
          <p class="small muted">Es opcional, y el calendario no sale de este navegador.</p></details>` : `<details class="howto"><summary class="small">¿Cómo saco la dirección iCal de Google Calendar?</summary>
          <ol class="small"><li>Abre <strong>calendar.google.com</strong> en un ordenador.</li><li>⚙️ Configuración → en la izquierda, elige tu calendario.</li><li>Baja hasta <strong>«Integrar el calendario»</strong>.</li><li>Copia la <strong>«Dirección secreta en formato iCal»</strong> y pégala aquí.</li></ol>
          <p class="small muted">Es privada: no la compartas. Se actualiza sola cada pocas horas (necesita el servidor de Node). Alternativa sin servidor: Configuración → Importar y exportar → Exportar, y sube aquí el .ics.</p></details>`}
      `)}

      ${ONE_FILE && globalThis.__TDAH_SYNC ? section('🔄 Sincronizar entre dispositivos', `
        <p class="small">Servidor: <strong>${srv === 'checking' ? 'comprobando…' : srv ? `✅ disponible${srv.version ? ` (v${esc(srv.version)})` : ''}` : '❌ no disponible'}</strong>${isConfigured() ? ` · Código: <strong>${esc(sc.code)}</strong>` : ''}</p>
        ${isConfigured() ? `<p class="small muted">Última sincronización: ${sc.lastSync ? new Date(sc.lastSync).toLocaleString('es-ES') : 'nunca'}${sc.status && sc.status !== 'ok' ? ` · ⚠️ ${esc(sc.status)}` : ''}</p>
          <div class="quick-row"><button class="btn primary sm" data-act="sync.now">${svg('sync')} Sincronizar ahora</button><button class="btn ghost sm" data-act="sync.setup">Cambiar</button><button class="btn ghost sm" data-act="sync.off">Desactivar</button></div>`
        : `<p class="small muted">Usa el mismo <strong>código de sincronización</strong> en tu iPad, tu Android y tu PC para que todo cambio aparezca en los demás.</p>
          <button class="btn soft sm" data-act="sync.setup">Configurar sincronización</button>`}
      `) : ''}

      ${ONE_FILE ? section('🧩 Versión de prueba', `
        <p class="small">Toda la app va en este único archivo. ${storageOK ? 'Lo que apuntes se guarda <strong>solo en este navegador</strong>: no se envía a ningún sitio y puedes cerrarla y volver cuando quieras.' : '⚠️ <strong>Este navegador no deja guardar datos</strong>: al cerrar la pestaña se perderá lo que apuntes.'}</p>
        <p class="small muted">La versión completa además se instala como app, se sincroniza entre móvil, tablet y PC, conecta con Google Calendar y avisa aunque esté cerrada.</p>`) : `
      ${section('🔄 Sincronizar entre dispositivos', `
        <p class="small">Servidor: <strong>${srv === 'checking' ? 'comprobando…' : srv ? `✅ disponible${srv.version ? ` (v${esc(srv.version)})` : ''}` : '❌ no disponible'}</strong>${isConfigured() ? ` · Código: <strong>${esc(sc.code)}</strong>` : ''}</p>
        ${isConfigured() ? `<p class="small muted">Última sincronización: ${sc.lastSync ? new Date(sc.lastSync).toLocaleString('es-ES') : 'nunca'}${sc.status && sc.status !== 'ok' ? ` · ⚠️ ${esc(sc.status)}` : ''}</p>
          <div class="quick-row"><button class="btn primary sm" data-act="sync.now">${svg('sync')} Sincronizar ahora</button><button class="btn ghost sm" data-act="sync.setup">Cambiar</button><button class="btn ghost sm" data-act="sync.off">Desactivar</button></div>`
        : `<p class="small muted">Usa el mismo <strong>código de sincronización</strong> en tu iPad, tu Android y tu PC para que todo cambio aparezca en los demás.</p>
          <button class="btn soft sm" data-act="sync.setup">Configurar sincronización</button>`}
      `)}

      ${section('📲 Instalar la app', isStandalone() ? '<p>✅ Ya la estás usando instalada.</p>' : `
        ${window.__installPrompt ? '<button class="btn primary sm" data-act="app.install">Instalar ahora</button>' : ''}
        <ul class="small">
          <li><strong>iPad / iPhone (Safari):</strong> botón Compartir ⬆️ → «Añadir a pantalla de inicio».</li>
          <li><strong>Android (Chrome):</strong> menú ⋮ → «Instalar aplicación».</li>
          <li><strong>PC (Chrome / Edge):</strong> icono de instalar en la barra de direcciones.</li>
        </ul>`)}`}

      ${section('💾 Copia de seguridad', `<div class="quick-row">
        <button class="btn soft sm" data-act="backup.export">${svg('download')} Exportar</button>
        <label class="btn ghost sm file-btn">${svg('upload')} Importar<input type="file" accept="application/json,.json" data-change="backup.import" hidden></label></div>
        <p class="small muted">Útil también para pasar tus datos a otro dispositivo.</p>`)}

      ${section('🧪 Datos', `<div class="quick-row">
        <button class="btn ghost sm" data-act="welcome.sample">Cargar datos de ejemplo</button>
        <button class="btn ghost sm danger-text" data-act="data.reset">Borrar todos mis datos</button></div>`)}

      <p class="center small muted">App TDAH · V2.44.0.0 CONTROL ESPACIAL · Hecha con cariño, sin culpa 💛</p>`;
  },
};

reg({
  'set.theme'(el) { store.setSettings({ theme: el.dataset.v }); },
  'set.bg'(el) { store.setSettings({ bg: el.dataset.v }); },
  'set.menuStyle'(el) { store.setSettings({ menuStyle: el.dataset.v }); },
  'set.icons'(el) { store.setSettings({ iconStyle: el.dataset.v }); },
  'set.font'(el) { store.setSettings({ fontScale: Number(el.dataset.v) }); },
  'set.emojiReset'() { store.setSettings({ moduleEmoji: {} }); },
  async 'set.notif'() { await requestPermission(); store.emit({ ui: true }); },
  'set.testNotif'() { showNow('🔔 Así se verán tus avisos', 'Sin agobios: solo lo que importa, cuando importa.', '#/hoy', 'test'); },
  async 'set.push'() {
    toast('Conectando…');
    const ok = await subscribePush();
    toast(ok ? 'Listo: recibirás avisos aunque la app esté cerrada.' : store.getLocal('pushErr') || 'No se pudo activar.', { emoji: ok ? '📡' : '⚠️', ms: 6000 });
    store.emit({ ui: true });
  },
  'set.rems'(el) {
    const k = el.dataset.k;
    openSheet({
      title: 'Avisos por defecto',
      body: reminderEditor(store.settings[k] || []),
      onSubmit(o) { store.setSettings({ [k]: readReminders(o) }); toast('Guardado.'); },
    });
  },
  'cal.add'() {
    openSheet({
      title: 'Conectar calendario de Google',
      body: `${field('Nombre', '<input name="name" value="Gmail" required>')}
        ${field('Dirección secreta iCal', '<input name="url" type="url" required placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" autofocus>')}
        ${field('Color', '<input type="color" name="color" value="#a78bfa">')}`,
      submit: 'Conectar',
      onSubmit(o) {
        if (!/^(https?|webcal):\/\//i.test(o.url || '')) { toast('La dirección debe empezar por https:// o webcal://'); return false; }
        const src = store.put('calSources', { name: o.name || 'Calendario', url: o.url, color: o.color, enabled: true });
        toast('Descargando eventos…');
        refreshSource(src).then((n) => toast(`${n} eventos importados.`, { emoji: '📅' })).catch((e) => toast(e.message, { ms: 7000 }));
      },
    });
  },
  async 'cal.refresh'(el) {
    try { const n = await refreshSource(store.get('calSources', el.dataset.id)); toast(`${n} eventos actualizados.`, { emoji: '📅' }); } catch (e) { toast(e.message, { ms: 7000 }); }
  },
  async 'cal.refreshAll'() { const n = await refreshAll(); toast(`${n} eventos en total.`, { emoji: '📅' }); },
  async 'cal.del'(el) {
    if (!(await confirmSheet('¿Quitar este calendario? Sus eventos desaparecerán de la Agenda.', { ok: 'Quitar' }))) return;
    store.del('calCache', el.dataset.id); store.del('calSources', el.dataset.id);
  },
  'sync.setup'() {
    const sc = cfg();
    openSheet({
      title: 'Sincronización',
      body: `<p class="small muted">Inventa un código largo y difícil de adivinar (es como una contraseña) y escríbelo igual en todos tus dispositivos.</p>
        ${field('Código de sincronización', `<input name="code" required minlength="10" value="${esc(sc.code || '')}" placeholder="ej.: luna-cafe-tortuga-73" autocomplete="off" autocapitalize="off" spellcheck="false">`)}
        ${field('Servidor (opcional)', `<input name="server" type="url" value="${esc(sc.server || '')}" placeholder="Vacío = este mismo servidor">`, 'Si abres la app desde la dirección de tu servidor, déjalo vacío. Si abres el archivo .html, escribe aquí la dirección (https://…).')}`,
      submit: 'Guardar y sincronizar',
      async onSubmit(o) {
        if (!o.code || o.code.length < 10) { toast('Usa al menos 10 caracteres.'); return false; }
        setupSync(o.code, o.server);
        closeSheet();
        try { const r = await syncNow({ quiet: false }); toast(`Sincronizado: ${r.sent} enviados, ${r.received} recibidos.`, { emoji: '🔄' }); } catch (e) { toast(`No se pudo sincronizar: ${e.message}`, { ms: 7000 }); }
        store.emit({ ui: true });
        return false;
      },
    });
  },
  async 'sync.now'() {
    try { const r = await syncNow({ quiet: false }); toast(r.skipped ? 'Sin conexión.' : `Sincronizado: ${r.sent} enviados, ${r.received} recibidos.`, { emoji: '🔄' }); } catch (e) { toast(`No se pudo: ${e.message}`, { ms: 7000 }); }
    store.emit({ ui: true });
  },
  async 'sync.off'() { if (await confirmSheet('Este dispositivo dejará de sincronizar (tus datos se quedan aquí).', { ok: 'Desactivar' })) { disableSync(); store.emit({ ui: true }); } },
  async 'app.install'() {
    const p = window.__installPrompt;
    if (!p) return;
    p.prompt();
    await p.userChoice;
    window.__installPrompt = null;
    store.emit({ ui: true });
  },
  'backup.export'() {
    download(`app-tdah-copia-${today()}.json`, JSON.stringify(store.exportJSON()));
    toast('Copia descargada.', { emoji: '💾' });
  },
  'welcome.sample'() { loadSample(); toast('Datos de ejemplo cargados.', { emoji: '✨' }); location.hash = '#/hoy'; },
  async 'data.reset'() {
    if (!(await confirmSheet('Se borrarán TODOS tus datos de este dispositivo (y de los sincronizados). No se puede deshacer. Exporta una copia antes si la quieres.', { ok: 'Borrar todo', danger: true, title: 'Borrar todos los datos' }))) return;
    store.resetAll();
    store.setLocal('welcomed', undefined);
    toast('Datos borrados. Empezamos de cero, con calma.');
    location.hash = '#/hoy';
  },
});

regChange({
  'set.field'(el) { store.setSettings({ [el.dataset.k]: el.value.trim() }); },
  'set.bool'(el) { store.setSettings({ [el.dataset.k]: el.checked }); },
  'set.emoji'(el) { store.setSettings({ moduleEmoji: { ...(store.settings.moduleEmoji || {}), [el.dataset.k]: el.value.trim() || DEFAULT_EMOJI[el.dataset.k] } }); },
  async 'set.bgImage'(el) {
    const f = el.files?.[0];
    if (!f) return;
    try {
      const data = await compressImage(f);
      try { localStorage.setItem('tdah.bgimage', data); } catch { toast('La imagen es demasiado grande.'); return; }
      applyAppearance();
      toast('Fondo cambiado.', { emoji: '🖼️' });
    } catch { toast('No se pudo leer la imagen.'); }
  },
  async 'cal.file'(el) {
    const f = el.files?.[0];
    if (!f) return;
    try { const n = importICSFile(f.name, await readFileText(f)); toast(`${n} eventos importados.`, { emoji: '📅' }); } catch (e) { toast(e.message, { ms: 6000 }); }
  },
  async 'backup.import'(el) {
    const f = el.files?.[0];
    if (!f) return;
    try {
      store.importJSON(JSON.parse(await readFileText(f)));
      toast('Copia importada y combinada con tus datos.', { emoji: '💾' });
    } catch (e) { toast(`No se pudo importar: ${e.message}`); }
  },
});
return { default: __default, DEFAULT_SETTINGS, chips, toggle, regSubmit, THEMES };
})();

