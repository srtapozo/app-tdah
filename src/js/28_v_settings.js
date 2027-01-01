// ===== js/views/settings.js =====
const m_views_settings = (() => {
const { store, DEFAULT_SETTINGS, noSave } = m_store;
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
  { id: 'bosque', l: 'Bosque', c: ['#eef4ee', '#3f7a55'] },
  { id: 'lavanda', l: 'Lavanda', c: ['#f3effa', '#7655b8'] },
  { id: 'noche', l: 'Noche', c: ['#151a24', '#7fa7ff'] },
];
const BGS = [{ id: 'liso', l: 'Liso' }, { id: 'vidrieras', l: 'Vidrieras' }, { id: 'hojas', l: 'Hojas' }, { id: 'acuarela', l: 'Acuarela' }, { id: 'imagen', l: 'Mi imagen' }];
// Miniaturas de las temáticas (también en la bienvenida)
const SKIN_ART = {
  clasica: '<rect width="96" height="60" fill="#eef4ee"/><rect x="10" y="10" width="44" height="6" rx="3" fill="#1e2b22"/><rect x="10" y="23" width="76" height="12" rx="5" fill="#fff" stroke="#d5e3d7"/><rect x="10" y="40" width="54" height="12" rx="5" fill="#fff" stroke="#d5e3d7"/><circle cx="78" cy="46" r="7" fill="#b5522f"/>',
  espacial: '<rect width="96" height="60" fill="#1a1545"/><circle cx="72" cy="17" r="11" fill="#a98bff"/><ellipse cx="72" cy="17" rx="18" ry="4" fill="none" stroke="#ffd9a0" stroke-width="1.6" transform="rotate(-18 72 17)"/><g fill="#fff"><circle cx="14" cy="12" r="1.1"/><circle cx="33" cy="22" r=".9"/><circle cx="48" cy="9" r="1.2"/><circle cx="88" cy="38" r="1"/></g><path d="M28 27c5 4 7 9 7 15l-3 5h-8l-3-5c0-6 2-11 7-15z" fill="#f3f1ff"/><circle cx="28" cy="38" r="2.6" fill="#4fd0dd"/><path d="M25 48h6l-3 7z" fill="#ff8a5c"/>',
  griega: '<rect width="96" height="60" fill="#cfe6ee"/><path d="M0 26h96v18H0z" fill="#fdf0d5"/><path d="M0 40h96v20H0z" fill="#5fa9a6"/><path d="M0 40q12-5 24 0t24 0 24 0 24 0v4H0z" fill="#8cc9c4"/><path d="M96 26q-18-2-24 6-14 1-20 10h44z" fill="#a9c08a"/><path d="M96 36q-22 0-32 8h32z" fill="#c9ae80"/><path d="M66 15 78 9l12 6v2H66z" fill="#fffaf0"/><path d="M68 17v9M73 17v9M78 17v9M83 17v9M88 17v9" stroke="#fffaf0" stroke-width="2.200"/><path d="M65 26h26v2H65z" fill="#e8dcc4"/><path d="M16 46q10 5 22 0l-3 6H19z" fill="#a8472a"/><path d="M27 46V28" stroke="#6e2a16" stroke-width="1.400"/><path d="M20 30h14q2 6 0 12H20q2-6 0-12z" fill="#fff6df"/>',
  jardin: '<rect width="96" height="60" fill="#d6e8f4"/><rect width="96" height="34" y="14" fill="#fbe9dd"/><circle cx="70" cy="22" r="9" fill="#fff6d8"/><path d="M0 40q20-9 46-5t50-5v30H0z" fill="#cfdfc0"/><path d="M0 47q28-7 52-2t44-3v18H0z" fill="#a9c78f"/><path d="M0 7q18 8 38 1M16 12q6 5 13 5" fill="none" stroke="#a4705a" stroke-width="1.6" stroke-linecap="round"/><circle cx="7" cy="7.6" r="2.2" fill="#f3a9bd"/><circle cx="9.280000000000001" cy="9.25" r="2.2" fill="#f3a9bd"/><circle cx="8.41" cy="11.95" r="2.2" fill="#f3a9bd"/><circle cx="5.59" cy="11.95" r="2.2" fill="#f3a9bd"/><circle cx="4.72" cy="9.25" r="2.2" fill="#f3a9bd"/><circle cx="7" cy="10" r="1.5" fill="#fff3c4"/><circle cx="17" cy="10.6" r="2.2" fill="#f3a9bd"/><circle cx="19.28" cy="12.25" r="2.2" fill="#f3a9bd"/><circle cx="18.41" cy="14.95" r="2.2" fill="#f3a9bd"/><circle cx="15.59" cy="14.95" r="2.2" fill="#f3a9bd"/><circle cx="14.719999999999999" cy="12.25" r="2.2" fill="#f3a9bd"/><circle cx="17" cy="13" r="1.5" fill="#fff3c4"/><circle cx="27" cy="13.6" r="2.2" fill="#f3a9bd"/><circle cx="29.28" cy="15.25" r="2.2" fill="#f3a9bd"/><circle cx="28.41" cy="17.95" r="2.2" fill="#f3a9bd"/><circle cx="25.59" cy="17.95" r="2.2" fill="#f3a9bd"/><circle cx="24.72" cy="15.25" r="2.2" fill="#f3a9bd"/><circle cx="27" cy="16" r="1.5" fill="#fff3c4"/><circle cx="33" cy="5.6" r="2.2" fill="#f3a9bd"/><circle cx="35.28" cy="7.25" r="2.2" fill="#f3a9bd"/><circle cx="34.41" cy="9.95" r="2.2" fill="#f3a9bd"/><circle cx="31.59" cy="9.95" r="2.2" fill="#f3a9bd"/><circle cx="30.72" cy="7.25" r="2.2" fill="#f3a9bd"/><circle cx="33" cy="8" r="1.5" fill="#fff3c4"/><circle cx="24" cy="5.6" r="2.2" fill="#f3a9bd"/><circle cx="26.28" cy="7.25" r="2.2" fill="#f3a9bd"/><circle cx="25.41" cy="9.95" r="2.2" fill="#f3a9bd"/><circle cx="22.59" cy="9.95" r="2.2" fill="#f3a9bd"/><circle cx="21.72" cy="7.25" r="2.2" fill="#f3a9bd"/><circle cx="24" cy="8" r="1.5" fill="#fff3c4"/><g stroke="#5c8a52" stroke-width="1.3" fill="none"><path d="M16 60q1-8-1-14M33 60q-1-5 1-10M55 60q1-6-1-11M74 60q-1-7 1-13M88 60q0-4 1-8"/></g><circle cx="15.0" cy="42.44" r="2.3" fill="#e9828f"/><circle cx="17.432000000000002" cy="44.2" r="2.3" fill="#e9828f"/><circle cx="16.504" cy="47.08" r="2.3" fill="#e9828f"/><circle cx="13.496" cy="47.08" r="2.3" fill="#e9828f"/><circle cx="12.568" cy="44.2" r="2.3" fill="#e9828f"/><circle cx="15" cy="45" r="1.6" fill="#fff3c4"/><circle cx="34.0" cy="46.44" r="2.3" fill="#b79ad8"/><circle cx="36.432" cy="48.2" r="2.3" fill="#b79ad8"/><circle cx="35.504" cy="51.08" r="2.3" fill="#b79ad8"/><circle cx="32.496" cy="51.08" r="2.3" fill="#b79ad8"/><circle cx="31.567999999999998" cy="48.2" r="2.3" fill="#b79ad8"/><circle cx="34" cy="49" r="1.6" fill="#fff3c4"/><circle cx="54.0" cy="45.44" r="2.3" fill="#f6c453"/><circle cx="56.432" cy="47.2" r="2.3" fill="#f6c453"/><circle cx="55.504" cy="50.08" r="2.3" fill="#f6c453"/><circle cx="52.496" cy="50.08" r="2.3" fill="#f6c453"/><circle cx="51.568" cy="47.2" r="2.3" fill="#f6c453"/><circle cx="54" cy="48" r="1.6" fill="#fff3c4"/><circle cx="75.0" cy="43.44" r="2.3" fill="#ffffff"/><circle cx="77.432" cy="45.2" r="2.3" fill="#ffffff"/><circle cx="76.504" cy="48.08" r="2.3" fill="#ffffff"/><circle cx="73.496" cy="48.08" r="2.3" fill="#ffffff"/><circle cx="72.568" cy="45.2" r="2.3" fill="#ffffff"/><circle cx="75" cy="46" r="1.6" fill="#fff3c4"/><circle cx="89.0" cy="48.44" r="2.3" fill="#e9828f"/><circle cx="91.432" cy="50.2" r="2.3" fill="#e9828f"/><circle cx="90.504" cy="53.08" r="2.3" fill="#e9828f"/><circle cx="87.496" cy="53.08" r="2.3" fill="#e9828f"/><circle cx="86.568" cy="50.2" r="2.3" fill="#e9828f"/><circle cx="89" cy="51" r="1.6" fill="#fff3c4"/>',
};
const SKIN_INFO = [['clasica', 'Clásica', 'Sobria y clara'], ['griega', 'Griega', 'Dioses, mar y olivos'], ['espacial', 'Espacial', 'Tu nave y las estrellas'], ['jardin', 'Jardín', 'Una mañana de primavera']];
globalThis.__skinCards = (cur) => `<div class="skin-cards" role="group" aria-label="Temática">${SKIN_INFO.map(([v, l, d]) => `<button type="button" class="skin-card ${v === cur ? 'on' : ''}" aria-pressed="${v === cur}" data-act="skin.set" data-v="${v}"><svg viewBox="0 0 96 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SKIN_ART[v]}</svg><strong>${l}</strong><small>${d}</small></button>`).join('')}</div>`;
const ui = { server: null };
// Una temática distinta cada día (m_theme: drawn)
regChange({ 'set.navTheme'(el) { store.setSettings({ navPlain: !el.checked }); } });
function dayDraw() {
  const r = store.settings.skinDia || {}, l = m_theme.pool(), nm = Object.fromEntries(SKIN_INFO.map(([v, n]) => [v, n]));
  return `<label class="toggle day-draw"><input type="checkbox" data-change="set.skinDia" ${r.on ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Una distinta cada día<small>${r.on ? `Hoy, ${nm[m_theme.skin()]}. Si tocas otra aquí arriba, es solo por hoy.` : 'Al azar, sin repetir dos días seguidos.'}</small></span></label>
    ${r.on ? `<p class="label">Entran en el sorteo</p><div class="chips">${SKIN_INFO.map(([v, n]) => `<button type="button" class="chip-btn ${l.includes(v) ? 'on' : ''}" aria-pressed="${l.includes(v)}" data-act="set.skinPool" data-v="${v}">${n}</button>`).join('')}</div>` : ''}`;
}

// Cinco grupos plegables; recuerdan si estaban abiertos al volver a pintar
const open = new Set();
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.setg; if (k) open[e.target.open ? 'add' : 'delete'](k); }, true);
const group = (id, ico, title, sub, body) => `<details class="set-group" data-setg="${id}" ${open.has(id) ? 'open' : ''}><summary><span class="set-ico">${svg(ico)}</span><span class="set-t"><strong>${title}</strong><small>${sub}</small></span>${svg('right')}</summary><div class="set-body">${body}</div></details>`;
const section = (title, body) => `<section class="set-part">${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
const isStandalone = () => !!MOVIL || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ¿Están llegando los avisos con la app cerrada? Cuándo se mandó la lista, cuándo llegó el último y qué mirar en el móvil
function pushState() {
  if (permission() !== 'granted') return '';
  if (MOVIL) return `<p class="small muted push-line">El móvil los enseña a su hora, aunque la app esté cerrada y sin internet. Ábrela al menos una vez a la semana, para que apunte los siguientes.</p>
        <details class="howto"><summary class="small">¿No te llegan?</summary><ol class="small"><li>Toca <strong>Probar un aviso</strong>. Si no lo ves, mira si está puesto <strong>No molestar</strong> o el <strong>ahorro de batería</strong>.</li><li>En los ajustes del móvil: Aplicaciones › esta app › Notificaciones, permitidas. Y en Batería, <strong>Sin restricciones</strong>.</li><li>Si te llegan dos veces, es que también los tienes puestos en la web: quítale el permiso en Chrome.</li></ol></details>`;
  const f = (t) => new Date(t).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }), sent = store.getLocal('pushSent'), got = store.getLocal('pushGot'), err = store.getLocal('pushErr');
  const l = !store.getLocal('push') ? [err && `⚠️ ${esc(err)}`] : [sent && (sent.ok ? `Lista enviada al servidor: ${f(sent.at)}` : `⚠️ El servidor no ha aceptado la lista (${sent.status || 'sin conexión'}). Lo intento otra vez yo solo.`), got ? `Último aviso con la app cerrada: ${f(got)}` : 'Con la app cerrada aún no ha llegado ninguno.'];
  return `${l.filter(Boolean).map((x) => `<p class="small muted push-line">${x}</p>`).join('')}
        <details class="howto"><summary class="small">¿No te llegan?</summary><ol class="small"><li>Toca <strong>Probar un aviso</strong>. Si no lo ves, lo está callando el móvil: mira si está puesto <strong>No molestar</strong> (una luna arriba) o el <strong>ahorro de batería</strong>.</li><li>En los ajustes del móvil: Aplicaciones › Chrome › Notificaciones, permitidas. Y en Batería, <strong>Sin restricciones</strong>.</li><li>Toca <strong>Volver a conectar</strong> aquí arriba.</li><li>Cada dirección de la app lleva su permiso: si has cambiado de una a otra, actívalos también en la nueva.</li></ol></details>`;
}

const __default = {
  title: 'Personalización',
  render() {
    const s = store.settings;
    const sc = cfg();
    const perm = permission();
    const sources = store.all('calSources');
    const nextNotifs = computeSchedule(Date.now(), Date.now() + 2 * 86400000).slice(0, 4);
    if (ui.server === null && (!ONE_FILE || globalThis.__TDAH_SYNC)) { ui.server = 'checking'; serverAvailable().then((x) => { ui.server = x || false; store.emit({ ui: true }); }); }
    const srv = ui.server;

    return `
      <header class="page-head"><div><p class="eyebrow">Hazla tuya</p><h1>${icon('ajustes')} Personalización</h1></div></header>

      ${group('look', 'sparkle', 'Apariencia', 'Temática, colores y tamaño del texto', `
      ${section('', `
        ${globalThis.__skinCards(m_theme.skin())}
        ${m_theme.skin() === 'clasica' ? '' : `<label class="toggle"><input type="checkbox" data-change="set.navTheme" ${store.settings.navPlain ? '' : 'checked'}><span class="switch"></span><span class="toggle-text">Nombres temáticos<small>En todos los menús. Apagado, nombres normales. Los iconos no cambian.</small></span></label>`}
        ${dayDraw()}
        ${m_theme.skin() === 'clasica' ? `<p class="label">Paleta</p>
        <div class="swatches">${THEMES.map((t) => `<button class="swatch ${m_theme.palette() === t.id ? 'on' : ''}" data-act="set.theme" data-v="${t.id}" aria-pressed="${m_theme.palette() === t.id}" style="--a:${t.c[0]};--b:${t.c[1]}"><span></span>${t.l}</button>`).join('')}</div>
        <p class="small muted">${m_theme.autoPalette() ? 'Ahora sigue a tu dispositivo: Noche cuando está en modo oscuro y Bosque el resto del tiempo.' : '<button type="button" class="link" data-act="set.theme" data-v="auto">Seguir el modo oscuro de mi dispositivo</button>'}</p>
        <p class="label">Fondo</p>
        <div class="chips">${BGS.map((b) => `<button class="chip-btn ${m_theme.back() === b.id ? 'on' : ''}" data-act="set.bg" data-v="${b.id}">${b.l}</button>`).join('')}</div>
        ${m_theme.vidOn() ? '<p class="small muted">Con las vidrieras, los colores los ponen ellas. En Hoy, la luz cambia con la hora; de nueve a siete, y con la paleta Noche, es de noche.</p>' : ''}
        ${s.bg === 'imagen' ? `<label class="btn soft sm file-btn">${svg('upload')} Elegir imagen<input type="file" accept="image/*" data-change="set.bgImage" hidden></label>
          <p class="small muted">La imagen se guarda solo en este dispositivo.</p>` : ''}` : ''}
        ${m_theme.skin() === 'griega' ? `<p class="label">Luz</p>
        <div class="chips">${[['auto', 'Según la hora'], ['dia', 'De día'], ['noche', 'De noche']].map(([v, l]) => `<button class="chip-btn ${(s.greekLight || 'auto') === v ? 'on' : ''}" data-act="set.greekLight" data-v="${v}">${l}</button>`).join('')}</div>
        ${(s.greekLight || 'auto') === 'auto' ? '<p class="small muted">De nueve de la noche a siete de la mañana, y siempre que tu dispositivo esté en modo oscuro.</p>' : ''}
        <p class="label">Fondo</p>
        <div class="chips">${[['costa', 'Costa de Ítaca'], ['liso', 'Liso']].map(([v, l]) => `<button class="chip-btn ${(s.greekBg || 'costa') === v ? 'on' : ''}" data-act="set.greekBg" data-v="${v}">${l}</button>`).join('')}</div>` : ''}
        ${m_theme.skin() === 'jardin' ? `<p class="label">Luz del jardín</p>
        <div class="chips">${[['auto', 'Según mi dispositivo'], ['dia', 'De día'], ['noche', 'De noche']].map(([v, l]) => `<button class="chip-btn ${(s.gardenLight || 'auto') === v ? 'on' : ''}" data-act="set.gardenLight" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="label">Fondo</p>
        <div class="chips">${[['prado', 'Prado en flor'], ['liso', 'Liso']].map(([v, l]) => `<button class="chip-btn ${(s.gardenBg || 'prado') === v ? 'on' : ''}" data-act="set.gardenBg" data-v="${v}">${l}</button>`).join('')}</div>` : ''}
        ${m_theme.skin() === 'espacial' ? '' : `<p class="label">Estilo del menú semanal</p>
        <div class="chips">${[['clasico', 'Sencillo'], ['pizarra', 'Pizarra'], ['carta', 'Carta'], ['nevera', 'Nevera'], ['mantel', 'Mantel']].map(([v, l]) => `<button class="chip-btn ${(s.menuStyle || 'clasico') === v ? 'on' : ''}" data-act="set.menuStyle" data-v="${v}">${l}</button>`).join('')}</div>`}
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
      `)}`)}
      ${group('day', 'hoy', 'Mi día', 'Horario, rutinas y calendario', `
      ${section('Horario', `<div class="grid2">
        ${field('Empieza', `<input type="time" value="${s.dayStart}" data-change="set.field" data-k="dayStart">`)}
        ${field('Termina', `<input type="time" value="${s.dayEnd}" data-change="set.field" data-k="dayEnd">`)}
        ${field('Hora base para tareas sin hora', `<input type="time" value="${s.defaultHour}" data-change="set.field" data-k="defaultHour">`)}
        ${field('Aviso tras «Ahorro de batería»', `<input type="time" value="${s.batteryHour}" data-change="set.field" data-k="batteryHour">`)}
      </div><p class="small muted">El inicio y fin del día se usan para la barra de tiempo de «Hoy» y la vista por horas. El modo ahorro de batería no se reinicia a las 00:00 sino a la hora de «Empieza».</p>`)}
      ${section('Rutinas pequeñas', globalThis.__rtSettings ? globalThis.__rtSettings() : '')}
      ${section('Calendario de Google', `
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
      `)}`)}
      ${group('notif', 'bell', 'Avisos', 'Cuándo y cómo te aviso', `
      ${section('', `
        <p>Estado: <strong>${perm === 'granted' ? '✅ Activados' : perm === 'denied' ? '🚫 Bloqueados en el navegador' : perm === 'unsupported' ? 'No disponible aquí' : 'Sin activar'}</strong>
        ${store.getLocal('push') ? ' · 📡 también con la app cerrada' : ''}</p>
        <div class="quick-row">
          ${perm !== 'granted' ? '<button class="btn primary sm" data-act="set.notif">Activar avisos</button>' : '<button class="btn soft sm" data-act="set.testNotif">Probar un aviso</button>'}
          ${perm === 'granted' && (srv || location.protocol === 'https:') ? `<button class="btn soft sm" data-act="set.push">${store.getLocal('push') ? 'Volver a conectar' : 'Avisos con la app cerrada'}</button>` : ''}
        </div>
        ${pushState()}
        <div class="list compact">
          <div class="row mini"><span class="row-title">Por defecto en tareas</span><span class="small muted">${(s.defaultReminders || []).map(fmtOffset).join(' · ') || '—'}</span><button class="btn ghost sm" data-act="set.rems" data-k="defaultReminders">Cambiar</button></div>
          <div class="row mini"><span class="row-title">Pagos</span><span class="small muted">${(s.paymentReminders || []).map(fmtOffset).join(' · ')}</span><button class="btn ghost sm" data-act="set.rems" data-k="paymentReminders">Cambiar</button></div>
          <div class="row mini"><span class="row-title">Sesiones de estudio</span><span class="small muted">${(s.studyReminders || []).map(fmtOffset).join(' · ')}</span><button class="btn ghost sm" data-act="set.rems" data-k="studyReminders">Cambiar</button></div>
          <div class="row mini"><label class="toggle" style="margin:0"><input type="checkbox" data-change="set.bool" data-k="remStartOn" ${s.remStartOn !== false ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Recordar iniciar el día</span></label><input type="time" value="${s.remStartAt || '08:30'}" data-change="set.field" data-k="remStartAt" aria-label="Hora del recordatorio de inicio"></div>
          <div class="row mini"><label class="toggle" style="margin:0"><input type="checkbox" data-change="set.bool" data-k="remEndOn" ${s.remEndOn !== false ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Recordar terminar el día</span></label><input type="time" value="${s.remEndAt || '21:30'}" data-change="set.field" data-k="remEndAt" aria-label="Hora del recordatorio de cierre"></div>
        </div>
        ${nextNotifs.length ? `<details><summary class="small">Próximos avisos (48 h)</summary><ul class="small">${nextNotifs.map((n) => `<li>${new Date(n.at).toLocaleString('es-ES', { weekday: 'short', hour: '2-digit', minute: '2-digit' })} — ${esc(n.title)}</li>`).join('')}</ul></details>` : ''}
        <p class="small muted">Cada tarea, evento, sesión, recordatorio de salud o pago admite hasta 5 avisos. ${ONE_FILE ? (store.getLocal('push') ? '' : 'Para que lleguen también con la app cerrada, activa los avisos en este móvil.') : srv ? '' : 'Sin el servidor de Node, los avisos llegan mientras la app está abierta o en segundo plano reciente.'}</p>
      `)}${MOVIL ? section('Widget en la pantalla de inicio', m_widget.settings()) : ''}`)}
      ${group('mods', 'grid', 'Módulos', 'Qué partes de la app quieres ver', `
      ${section('Estudio', globalThis.__opo.modeToggles())}
      ${section('', `<p class="small muted">Activa solo lo que vayas a usar. Lo que quites se oculta, pero tus datos se guardan.</p><label class="toggle"><input type="checkbox" data-change="set.modall" ${(globalThis.__MODS_LIST || []).every(([id]) => globalThis.__modOn(id)) ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Todos activos<small>Enciende o apaga todos los módulos a la vez (Agenda siempre se queda)</small></span></label>${(globalThis.__MODS_LIST || []).map(([id, l]) => `<label class=\"toggle\"><input type=\"checkbox\" data-change=\"set.mod\" data-k=\"${id}\" ${globalThis.__modOn(id) ? 'checked' : ''}><span class=\"switch\"></span><span class=\"toggle-text\">${l}</span></label>`).join('')}`)}`)}
      ${group('data', 'download', 'Datos y ayuda', 'Copias, sincronizar y mejoras', `
      ${section('Copia de seguridad', `<div class="quick-row">
        <button class="btn soft sm" data-act="backup.export">${svg('download')} Exportar</button>
        <label class="btn ghost sm file-btn">${svg('upload')} Importar<input type="file" accept="application/json,.json" data-change="backup.import" hidden></label></div>
        <p class="small muted">Útil también para pasar tus datos a otro dispositivo.</p>`)}
      ${ONE_FILE && globalThis.__TDAH_SYNC ? section('Sincronizar entre dispositivos', `
        <p class="small">Servidor: <strong>${srv === 'checking' ? 'comprobando…' : srv ? `✅ disponible${srv.version ? ` (v${esc(srv.version)})` : ''}` : '❌ no disponible'}</strong>${isConfigured() ? ` · Código: <strong>${esc(sc.code)}</strong>` : ''}</p>
        ${isConfigured() ? `<p class="small muted">Última sincronización: ${sc.lastSync ? new Date(sc.lastSync).toLocaleString('es-ES') : 'nunca'}${sc.status && sc.status !== 'ok' ? ` · ⚠️ ${esc(sc.status)}` : ''}</p>
          <div class="quick-row"><button class="btn primary sm" data-act="sync.now">${svg('sync')} Sincronizar ahora</button><button class="btn ghost sm" data-act="sync.setup">Cambiar</button><button class="btn ghost sm" data-act="sync.off">Desactivar</button></div>`
        : `<p class="small muted">Usa el mismo <strong>código de sincronización</strong> en tu iPad, tu Android y tu PC para que todo cambio aparezca en los demás.</p>
          <button class="btn soft sm" data-act="sync.setup">Configurar sincronización</button>`}
      `) : ''}
      ${ONE_FILE ? section('Dónde se guardan', `
        <p class="small">${noSave || `Lo que apuntes se guarda <strong>en este ${MOVIL ? 'móvil' : 'navegador'}</strong> y puedes cerrarla y volver cuando quieras. Solo sale de aquí lo que tú decidas: si sincronizas tus dispositivos${MOVIL ? ' o si compartes algo con alguien' : ', si compartes algo con alguien o si activas los avisos con la app cerrada'}.`}</p>`) : `
      ${section('Sincronizar entre dispositivos', `
        <p class="small">Servidor: <strong>${srv === 'checking' ? 'comprobando…' : srv ? `✅ disponible${srv.version ? ` (v${esc(srv.version)})` : ''}` : '❌ no disponible'}</strong>${isConfigured() ? ` · Código: <strong>${esc(sc.code)}</strong>` : ''}</p>
        ${isConfigured() ? `<p class="small muted">Última sincronización: ${sc.lastSync ? new Date(sc.lastSync).toLocaleString('es-ES') : 'nunca'}${sc.status && sc.status !== 'ok' ? ` · ⚠️ ${esc(sc.status)}` : ''}</p>
          <div class="quick-row"><button class="btn primary sm" data-act="sync.now">${svg('sync')} Sincronizar ahora</button><button class="btn ghost sm" data-act="sync.setup">Cambiar</button><button class="btn ghost sm" data-act="sync.off">Desactivar</button></div>`
        : `<p class="small muted">Usa el mismo <strong>código de sincronización</strong> en tu iPad, tu Android y tu PC para que todo cambio aparezca en los demás.</p>
          <button class="btn soft sm" data-act="sync.setup">Configurar sincronización</button>`}
      `)}
      ${section('Instalar la app', isStandalone() ? '<p>✅ Ya la estás usando instalada.</p>' : `
        ${window.__installPrompt ? '<button class="btn primary sm" data-act="app.install">Instalar ahora</button>' : ''}
        <ul class="small">
          <li><strong>iPad / iPhone (Safari):</strong> botón Compartir ⬆️ → «Añadir a pantalla de inicio».</li>
          <li><strong>Android (Chrome):</strong> menú ⋮ → «Instalar aplicación».</li>
          <li><strong>PC (Chrome / Edge):</strong> icono de instalar en la barra de direcciones.</li>
        </ul>`)}`}
      ${section('Fallos e ideas', globalThis.__helpBlock ? globalThis.__helpBlock() : '')}
      ${section('Empezar de nuevo', `<div class="quick-row">
        <button class="btn ghost sm" data-act="welcome.sample">Cargar datos de ejemplo</button>
        <button class="btn ghost sm danger-text" data-act="data.reset">Borrar todos mis datos</button></div>`)}`)}

      <footer class="bh-foot">${m_logo.full()}<p class="center small muted">BrainHouse · V__VERSION__ · Hecha con cariño, sin culpa 💛</p><p class="center small muted">Portadas y datos de los libros: <a href="https://openlibrary.org" target="_blank" rel="noopener noreferrer">Open Library</a></p></footer>`;
  },
};

reg({
  'set.theme'(el) { store.setSettings({ theme: el.dataset.v }); },
  'set.bg'(el) { store.setSettings({ bg: el.dataset.v }); },
  'set.gardenBg'(el) { store.setSettings({ gardenBg: el.dataset.v }); },
  'set.greekLight'(el) { store.setSettings({ greekLight: el.dataset.v }); },
  'set.greekBg'(el) { store.setSettings({ greekBg: el.dataset.v }); },
  'set.skinPool'(el) {
    const v = el.dataset.v, l = m_theme.pool(), next = l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
    if (!next.length) { toast('Deja al menos una.'); return; }
    // La de hoy no cambia mientras se elige, salvo que se quite justo esa
    const now = m_theme.skin(); store.setSettings({ skinDia: { ...store.settings.skinDia, pool: next, ...(next.includes(now) ? { d: m_utils.today(), v: now } : { d: '', v: '' }) } });
  },
  'set.gardenLight'(el) { store.setSettings({ gardenLight: el.dataset.v }); },
  'set.menuStyle'(el) { store.setSettings({ menuStyle: el.dataset.v }); },
  'set.icons'(el) { store.setSettings({ iconStyle: el.dataset.v }); },
  'set.font'(el) { store.setSettings({ fontScale: Number(el.dataset.v) }); },
  'set.emojiReset'() { store.setSettings({ moduleEmoji: {} }); },
  async 'set.notif'() { await requestPermission(); store.emit({ ui: true }); },
  'set.testNotif'() { showNow('🔔 Así se verán tus avisos', 'Sin agobios: solo lo que importa, cuando importa.', '#/hoy', 'test'); },
  async 'set.push'() {
    toast('Conectando…');
    const ok = await subscribePush(true);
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
  'sync.setup'(el) {
    const sc = cfg(), have = el?.dataset?.have;
    openSheet({
      title: have ? 'Tengo mi código' : 'Sincronización',
      body: `<p class="small muted">${have ? 'Escribe el mismo código que pusiste en el otro sitio, tal cual.' : 'Inventa un código largo y difícil de adivinar (es como una contraseña) y escríbelo igual en todos tus dispositivos.'}</p>
        ${field('Código de sincronización', `<input name="code" required minlength="10" value="${esc(sc.code || '')}" placeholder="ej.: luna-cafe-tortuga-73" autocomplete="off" autocapitalize="off" spellcheck="false">`)}
        ${location.protocol !== 'http:' && !sc.server ? '' : field('Servidor (opcional)', `<input name="server" type="url" value="${esc(sc.server || '')}" placeholder="Vacío = este mismo servidor">`, 'Déjalo vacío para usar el de siempre.')}`,
      submit: have ? 'Traer mis cosas' : 'Guardar y sincronizar',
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
    download(`brainhouse-copia-${today()}.json`, JSON.stringify(store.exportJSON()));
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
  'set.skinDia'(el) {
    const now = m_theme.skin(), old = store.settings.skinDia || {};
    if (el.checked) store.setSettings({ skinDia: { ...old, on: true, d: '', v: '' } });
    else store.setSettings({ skinDia: { ...old, on: false, d: '', v: '' }, skin: now, eris: now === 'espacial' }); // se queda la de hoy
  },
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
      closeSheet();
      toast('Copia importada y combinada con tus datos.', { emoji: '💾' });
    } catch (e) { toast(`No se pudo importar: ${e.message}`); }
  },
});
return { default: __default, DEFAULT_SETTINGS, chips, toggle, regSubmit, THEMES };
})();

