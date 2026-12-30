// ===== js/theme.js =====
const m_theme = (() => {
const { store } = m_store;
// Aspecto: temática (clásica, espacial o jardín), paleta, fondo, tamaño de letra y animaciones.

const SKINS = ['clasica', 'espacial', 'jardin'];
const PALETTES = ['bosque', 'lavanda', 'noche'];
const BACKS = ['liso', 'hojas', 'acuarela', 'imagen'];
const BAR = { bosque: '#eef4ee', lavanda: '#f3effa', noche: '#151a24', espacial: '#100e2a', jardin: '#fdf8ee', 'jardin-noche': '#1b2438' };
const dark = matchMedia('(prefers-color-scheme: dark)');

// Instalación nueva: empieza en clásica hasta que se elija. Quien ya usaba la app conserva la que tenía.
if (!store.data.settings.main && !store.all('tasks').length) store.setLocal('skinNew', 1, { silent: true });
function skin() {
  const s = store.settings;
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
const gardenNight = () => store.settings.gardenLight === 'noche' || (store.settings.gardenLight !== 'dia' && dark.matches);

const bgImage = () => { try { return localStorage.getItem('tdah.bgimage'); } catch { return null; } };

// Jardín: al abrir la app o al elegirlo caen unos pétalos, una sola vez
let last = '';
function petals() {
  if (store.settings.reduceMotion || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const d = document.createElement('div'); d.className = 'g-petals'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="left:${8 + ((i * 37) % 97)}%;scale:${0.7 + ((i * 7) % 8) / 10};animation-delay:${(i * 0.19).toFixed(2)}s;animation-duration:${(4.6 + ((i * 5) % 7) * 0.4).toFixed(1)}s"></i>`).join('');
  document.body.append(d); setTimeout(() => d.remove(), 10500);
}
function applyAppearance() {
  const s = store.settings, b = document.body, sk = skin();
  const theme = sk === 'jardin' ? (gardenNight() ? 'jardin-noche' : 'jardin') : sk === 'espacial' ? 'noche' : palette();
  const bg = sk === 'clasica' ? back() : 'liso';
  b.className = b.className.split(' ').filter((c) => !/^(theme-|bg-|skin-|garden-|reduce-motion)/.test(c)).join(' ');
  b.classList.add(`skin-${sk}`, `theme-${theme}`, `bg-${bg}`);
  if (sk === 'jardin') { b.classList.add('theme-jardin'); if (s.gardenBg === 'liso') b.classList.add('garden-liso'); }
  if (sk === 'jardin' && last !== 'jardin') petals();
  last = sk;
  if (s.reduceMotion) b.classList.add('reduce-motion');
  document.documentElement.style.setProperty('--font-scale', s.fontScale || 1);
  const img = bg === 'imagen' ? bgImage() : null;
  document.documentElement.style.setProperty('--bg-image', img ? `url("${img}")` : 'none');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = BAR[sk === 'espacial' ? 'espacial' : theme];
}
dark.addEventListener?.('change', () => { applyAppearance(); store.emit({ ui: true }); });
globalThis.__skin = skin;
globalThis.__space = () => skin() === 'espacial';
globalThis.__garden = () => skin() === 'jardin';
return { applyAppearance, skin, palette, autoPalette, back, gardenNight };
})();

// ===== js/nombres.js =====
// Un solo nombre por módulo y temática: [clásica, espacial, jardín]. Se usa en la barra, los títulos y el menú.
const m_names = (() => {
const N = {
  hoy: ['Hoy', 'Órbita', 'Cosecha'], agenda: ['Agenda', 'Carta de navegación', 'Agenda'], avisos: ['Avisos', 'Radar', 'Avisos'], inicio: ['Mi espacio', 'Puente de mando', 'Mi jardín'],
  bandeja: ['Bandeja', 'Cinturón de asteroides', 'Cesta de semillas'], cuaderno: ['Cuadernos', 'Bitácora de a bordo', 'Cuadernos'],
  crono: ['Cronómetro', 'Reloj de a bordo', 'Reloj de sol'], archivo: ['Archivo', 'Caja negra', 'Archivo'],
  hogar: ['Hogar', 'Hábitat', 'La casita'], cocina: ['La nevera', 'Bodega de víveres', 'La cocina'], gastos: ['Mi dinero', 'Misión ERIS', 'El huerto'], salud: ['Salud', 'Enfermería', 'El manantial'],
  estudio: ['Estudio', 'Academia espacial', 'La academia botánica'], proyectos: ['Proyectos', 'Expediciones', 'Semilleros'], objetivos: ['Objetivos del año', 'Destinos', 'Árboles'],
  gente: ['Mi gente', 'Tripulación', 'Mi enredadera'], ocio: ['Ocio', 'Cubierta de recreo', 'El porche'], ejercicio: ['Ejercicio', 'Entrenamiento', 'El sendero'],
  rescate: ['Rescate', 'Cápsula de rescate', 'El refugio'], ajustes: ['Configuración', 'Sala de máquinas', 'El cobertizo'], perfil: ['Perfil', 'Ficha de tripulante', 'Perfil'],
  compartido: ['Compartido', 'Canal abierto', 'Compartido'],
  mensajitos: ['Mensajitos', 'Frecuencia Corazón', 'Flores prensadas'],
  donde: ['¿Dónde puse…?', 'Baliza', 'El escondite de la ardilla'],
  amigos: ['Planes con amigos', 'Salidas de la tripulación', 'Tardes en el jardín'],
  hitos: ['Hitos', 'Hitos de la misión', 'Hitos en flor'],
  circulos: ['Círculos', 'Constelaciones', 'Ramos'], circulo: ['Círculo', 'Constelación', 'Ramo'],
};
// Nombre de siempre, en pequeño, bajo el nombre de la temática
const P = { donde: '¿Dónde puse…?', bandeja: 'Bandeja', cuaderno: 'Cuadernos', crono: 'Cronómetro', hogar: 'Hogar', cocina: 'Cocina', gastos: 'Dinero', salud: 'Salud', estudio: 'Estudio', proyectos: 'Proyectos', objetivos: 'Objetivos', gente: 'Mi gente', ocio: 'Ocio', ejercicio: 'Ejercicio', rescate: 'Rescate', ajustes: 'Configuración', perfil: 'Perfil', agenda: 'Agenda', avisos: 'Avisos', inicio: 'Mi espacio', archivo: 'Archivo', compartido: 'Compartido' };
const at = { clasica: 0, espacial: 1, jardin: 2 };
const name = (id) => N[id]?.[at[globalThis.__skin()]] || N[id]?.[0] || '';
const plain = (id) => { const n = name(id); return globalThis.__skin() === 'clasica' || !P[id] || n.toLowerCase().includes(P[id].toLowerCase()) ? '' : P[id]; };
const SHORT = { inicio: 'Puente', agenda: 'Carta' };
const short = (id) => (globalThis.__skin() === 'espacial' && SHORT[id]) || name(id); // en la barra no cabe el nombre entero
globalThis.__name = name;
return { name, plain, short };
})();
