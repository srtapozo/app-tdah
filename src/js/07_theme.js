// ===== js/theme.js =====
const m_theme = (() => {
const { store } = m_store;
// Aspecto: temática (clásica, espacial, jardín o griega), paleta, fondo, tamaño de letra y animaciones.

const SKINS = ['clasica', 'espacial', 'jardin', 'griega'];
const PALETTES = ['bosque', 'lavanda', 'noche'];
const BACKS = ['liso', 'vidrieras', 'hojas', 'acuarela', 'imagen'];
const BAR = { bosque: '#eef4ee', lavanda: '#f3effa', noche: '#151a24', espacial: '#070916', jardin: '#fdf8ee', 'jardin-noche': '#1b2438', griega: '#fffdf8', 'griega-noche': '#151e3c', vid: '#efe6d6', 'vid-noche': '#15131f' };
const dark = matchMedia('(prefers-color-scheme: dark)');

// Instalación nueva: empieza en clásica hasta que se elija. Quien ya usaba la app conserva la que tenía.
if (!store.data.settings.main && !store.all('tasks').length) store.setLocal('skinNew', 1, { silent: true });
// ---------- Una temática distinta cada día ----------
// `skinDia`: { on, pool, d, v }. Es un sorteo sin sorpresas raras: cada una sale una vez antes de repetir, nunca dos días seguidos
// la misma, y en todos los dispositivos la misma. `d` y `v` guardan la elegida a mano, solo para ese día.
const POOL = ['griega', 'espacial', 'jardin'];
const pool = () => { const l = SKINS.filter((k) => (store.settings.skinDia?.pool || POOL).includes(k)); return l.length ? l : POOL; };
const daily = () => !!store.settings.skinDia?.on;
function shuffled(l, n) {
  const a = l.slice(); let x = (Math.imul(n + 11, 2654435761) ^ 0x9e3779b9) >>> 0;
  for (let i = a.length - 1; i > 0; i--) { x = (Math.imul(x ^ (x >>> 15), 2246822507) + 0x6d2b79f5) >>> 0; const j = (x >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function drawn(day = m_utils.today()) {
  const l = pool(), m = l.length, n = Math.round(Date.parse(`${day}T00:00:00Z`) / 864e5);
  if (m < 3) return l[n % m];
  const b = Math.floor(n / m), a = shuffled(l, b);
  if (a[0] === shuffled(l, b - 1)[m - 1]) [a[0], a[1]] = [a[1], a[0]];
  return a[n % m];
}
function skin() {
  const s = store.settings, r = s.skinDia;
  if (r?.on) return r.d === m_utils.today() && SKINS.includes(r.v) ? r.v : drawn();
  if (SKINS.includes(s.skin)) return s.skin;
  if (s.eris === false) return 'clasica';
  return store.getLocal('skinNew') ? 'clasica' : 'espacial';
}
// Sin paleta elegida, sigue al dispositivo: Noche si está en modo oscuro.
const autoPalette = () => !PALETTES.includes(store.settings.theme) && store.settings.theme !== 'contraste';
function palette() {
  const t = store.settings.theme;
  if (PALETTES.includes(t)) return t;
  return t === 'contraste' || dark.matches ? 'noche' : 'bosque';
}
const back = () => (BACKS.includes(store.settings.bg) ? store.settings.bg : 'liso');
// Griega: de noche sola (de nueve a siete) o si el dispositivo está en oscuro, salvo que se elija
const greekNight = () => { const v = store.settings.greekLight, h = new Date().getHours(); return v === 'noche' || (v !== 'dia' && (dark.matches || h >= 21 || h < 7)); };
// Vidrieras (fondo de la Clásica): ponen sus propios colores; de nueve a siete, con el modo oscuro o con la paleta Noche, de noche
const vidNight = () => { const h = new Date().getHours(); return palette() === 'noche' || h >= 21 || h < 7; };
const vidOn = () => skin() === 'clasica' && back() === 'vidrieras';
const gardenNight = () => store.settings.gardenLight === 'noche' || (store.settings.gardenLight !== 'dia' && dark.matches);

const bgImage = () => { try { return localStorage.getItem('tdah.bgimage'); } catch { return null; } };

// Jardín: al abrir la app o al elegirlo caen unos pétalos, una sola vez
let last = '', shown = '';
function petals() {
  if (store.settings.reduceMotion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const d = document.createElement('div'); d.className = 'g-petals'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="left:${8 + ((i * 37) % 97)}%;scale:${0.7 + ((i * 7) % 8) / 10};animation-delay:${(i * 0.19).toFixed(2)}s;animation-duration:${(4.6 + ((i * 5) % 7) * 0.4).toFixed(1)}s"></i>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 10500);
}
function applyAppearance() {
  const s = store.settings, b = document.body, sk = skin();
  const theme = sk === 'jardin' ? (gardenNight() ? 'jardin-noche' : 'jardin') : sk === 'griega' ? (greekNight() ? 'griega-noche' : 'griega') : sk === 'espacial' ? 'noche' : vidOn() ? (vidNight() ? 'noche' : 'bosque') : palette();
  const bg = sk === 'clasica' ? back() : 'liso';
  b.className = b.className.split(' ').filter((c) => !/^(theme-|bg-|skin-|garden-|greek-|vid-|reduce-motion)/.test(c)).join(' ');
  b.classList.add(`skin-${sk}`, `theme-${theme}`, `bg-${bg}`);
  if (sk === 'griega') { b.classList.add('theme-griega'); if (s.greekBg === 'liso') b.classList.add('greek-liso'); }
  if (vidOn()) b.classList.add(vidNight() ? 'vid-noche' : 'vid-dia');
  shown = `${sk} ${theme}${vidOn() ? ' vid' : ''}`;
  if (sk === 'jardin') { b.classList.add('theme-jardin'); if (s.gardenBg === 'liso') b.classList.add('garden-liso'); }
  if (sk === 'jardin' && last !== 'jardin') petals();
  last = sk;
  if (s.reduceMotion) b.classList.add('reduce-motion');
  document.documentElement.style.setProperty('--font-scale', s.fontScale || 1);
  const img = bg === 'imagen' ? bgImage() : null;
  document.documentElement.style.setProperty('--bg-image', img ? `url("${img}")` : 'none');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) { meta.content = BAR[sk === 'espacial' ? 'espacial' : vidOn() ? (vidNight() ? 'vid-noche' : 'vid') : theme]; MOVIL?.color(meta.content); }
}
// Al cambiar de día o al hacerse de noche: true si hay que volver a pintar
function refresh() { const sk = skin(), was = shown; if (was.startsWith(`${sk} `) && !(sk === 'griega' && was.endsWith('noche') !== greekNight()) && !(was.endsWith(' vid') && was.includes('noche') !== vidNight())) return false; applyAppearance(); return true; }
dark.addEventListener?.('change', () => { applyAppearance(); store.emit({ ui: true }); });
globalThis.__skin = skin;
globalThis.__space = () => skin() === 'espacial';
globalThis.__garden = () => skin() === 'jardin';
globalThis.__greek = () => skin() === 'griega';
return { applyAppearance, refresh, vidOn, vidNight, daily, pool, drawn, SKINS, greekNight, skin, palette, autoPalette, back, gardenNight };
})();

// ===== js/nombres.js =====
// Un solo nombre por módulo y temática: [clásica, espacial, jardín, griega]. Se usa en la barra, los títulos y el menú.
const m_names = (() => {
const N = {
  hoy: ['Hoy', 'Órbita', 'Cosecha', 'La travesía'], agenda: ['Agenda', 'Carta de navegación', 'Agenda', 'El oráculo'], avisos: ['Avisos', 'Radar', 'Avisos', 'Mensajes de Hermes'], inicio: ['Mi espacio', 'Puente de mando', 'Mi jardín', 'Mi Olimpo'],
  bandeja: ['Bandeja', 'Cinturón de asteroides', 'Cesta de semillas', 'El ánfora'], cuaderno: ['Cuadernos', 'Bitácora de a bordo', 'Cuadernos', 'Papiros'],
  crono: ['Cronómetro', 'Reloj de a bordo', 'Reloj de sol', 'El reloj de Crono'], archivo: ['Archivo', 'Caja negra', 'Archivo', 'Ecos'],
  hogar: ['Hogar', 'Hábitat', 'La casita', 'El fuego de Hestia'], cocina: ['La nevera', 'Bodega de víveres', 'La cocina', 'La mesa de Deméter'], gastos: ['Mi dinero', 'Misión ERIS', 'El huerto', 'El vellocino de oro'], salud: ['Salud', 'Enfermería', 'El manantial', 'El templo de Asclepio'],
  estudio: ['Estudio', 'Academia espacial', 'La academia botánica', 'La academia de Atenea'], proyectos: ['Proyectos', 'Expediciones', 'Semilleros', 'Los trabajos de Heracles'], objetivos: ['Objetivos del año', 'Destinos', 'Árboles', 'Las manzanas de oro'],
  gente: ['Mi gente', 'Tripulación', 'Mi enredadera', 'El ágora'], ocio: ['Ocio', 'Cubierta de recreo', 'El porche', 'El Parnaso'], ejercicio: ['Ejercicio', 'Entrenamiento', 'El sendero', 'Olimpia'],
  rescate: ['Rescate', 'Cápsula de rescate', 'El refugio', 'El hilo de Ariadna'], ajustes: ['Personalización', 'Sala de máquinas', 'El cobertizo', 'La fragua de Hefesto'], perfil: ['Perfil', 'Ficha de tripulante', 'Perfil', 'Conócete'],
  compartido: ['Compartido', 'Canal abierto', 'Compartido', 'El puente de Iris'],
  pareja: ['Pareja', 'Pareja', 'Pareja', 'La isla de Afrodita'], houston: ['Houston, tengo un problema', 'Houston, tengo un problema', 'Houston, tengo un problema', 'Que decida la Pitia'],
  mensajitos: ['Mensajitos', 'Frecuencia Corazón', 'Flores prensadas', 'Flechas de Eros'],
  donde: ['¿Dónde puse…?', 'Baliza', 'El escondite de la ardilla', 'Los cien ojos de Argos'],
  amigos: ['Planes con amigos', 'Salidas de la tripulación', 'Tardes en el jardín', 'Los argonautas'],
  prox: ['Los próximos días con mi gente', 'Los próximos días con la tripulación', 'Los próximos días en mi enredadera', 'Los próximos días en el ágora'],
  hitos: ['Hitos', 'Hitos de la misión', 'Hitos en flor', 'Nuestra epopeya'],
  circulos: ['Círculos', 'Escuadrones', 'Ramos', 'Las polis'], circulo: ['Círculo', 'Escuadrón', 'Ramo', 'Polis'],
};
// Nombre de siempre, en pequeño, bajo el nombre de la temática
const P = { hoy: 'Hoy', amigos: 'Planes con amigos', hitos: 'Hitos', circulos: 'Grupos de gente', mensajitos: 'Mensajitos', pareja: 'Pareja', donde: '¿Dónde puse…?', bandeja: 'Bandeja', cuaderno: 'Cuadernos', crono: 'Cronómetro', hogar: 'Hogar', cocina: 'Cocina', gastos: 'Dinero', salud: 'Salud', estudio: 'Estudio', proyectos: 'Proyectos', objetivos: 'Objetivos', gente: 'Mi gente', ocio: 'Ocio', ejercicio: 'Ejercicio', rescate: 'Rescate', ajustes: 'Personalización', perfil: 'Perfil', agenda: 'Agenda', avisos: 'Avisos', inicio: 'Mi espacio', archivo: 'Archivo', compartido: 'Compartido' };
const at = { clasica: 0, espacial: 1, jardin: 2, griega: 3 };
const name = (id) => N[id]?.[at[globalThis.__skin()]] || N[id]?.[0] || '';
const plain = (id) => { const n = name(id); return globalThis.__skin() === 'clasica' || !P[id] || n.toLowerCase().includes(P[id].toLowerCase()) ? '' : P[id]; };
const SHORT = { espacial: { inicio: 'Puente', agenda: 'Carta' }, griega: { hoy: 'Travesía', agenda: 'Oráculo', avisos: 'Hermes', inicio: 'Olimpo' } };
const short = (id) => SHORT[globalThis.__skin()]?.[id] || name(id); // en la barra no cabe el nombre entero
globalThis.__name = name;
// Con «nombres normales», cambia los rótulos de menús, títulos y pestañas. Solo textos que coinciden enteros.
const MAP = new Map();
for (const v of Object.values(N)) v.slice(1).forEach((t) => { if (t !== v[0]) MAP.set(t, v[0]); });
for (const sk of Object.values(SHORT)) for (const [id, t] of Object.entries(sk)) MAP.set(t, N[id][0]);
Object.entries({ 'Enfermería': 'Salud', 'Academia de astronautas': 'Estudio', 'Entrenamiento de astronauta': 'Ejercicio', 'Control': 'Resumen', 'Bitácora': 'Movimientos', 'En ruta': 'Próximos', 'Misiones': 'Ahorro', 'La Estación': 'Casa', 'Gravedad': 'Va y vuelve' }).forEach(([a, b]) => MAP.set(a, b));
const UI = '#nav, h1, h2, h3, h4, summary, .eyebrow, button, a, .toggle-text';
const plainify = (root) => {
  if (!m_store.store.settings.navPlain) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const m = n.nodeValue.match(/^([^A-Za-zÁÉÍÓÚÑáéíóúñ¿]*)(.*?)(\s*)$/s);
    if (m && MAP.has(m[2]) && n.parentElement?.closest(UI)) n.nodeValue = m[1] + MAP.get(m[2]) + m[3];
  }
};
new MutationObserver(() => plainify(document.body)).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
return { name, plain, short };
})();
