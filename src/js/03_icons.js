// ===== js/icons.js =====
const m_icons = (() => {
const { store } = m_store;
// Iconos: dos estilos intercambiables (emoji o línea) + emoji personalizable por módulo.


const P = {
  hoy: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  agenda: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  rescate: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M4.9 4.9l4.3 4.3M14.8 14.8l4.3 4.3M14.8 9.2l4.3-4.3M4.9 19.1l4.3-4.3"/>',
  vida: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  inicio: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  avisos: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
  ajustes: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  cuaderno: '<path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z"/><path d="M4 7h4M4 12h4M4 17h4M11 8h5"/>',
  bandeja: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  crono: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  estudio: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  hogar: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  cocina: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M3 12h2M19 12h2M4 10h16M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3"/>',
  compra: '<circle cx="9" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>',
  gente: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  cama: '<path d="M3 19V6M3 12h18v7M21 16H3"/><path d="M7 12V9.500h6a4 4 0 0 1 4 2.500"/>',
  olla: '<path d="M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M3 12h2M19 12h2M4 10h16M12 10V7M10 7h4"/>',
  banera: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM5 12V6a2.500 2.500 0 0 1 5 0M7 19l-1 2M17 19l1 2"/>',
  puerta: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14.500 12v1"/>',
  lampara: '<path d="M8 3h8l3 8H5zM12 11v9M8 21h8"/>',
  sol: '<path d="M3 17h18M6 17a6 6 0 0 1 12 0M12 5v3M4.500 9.500l2 1.500M19.500 9.500l-2 1.500M7 21h10"/>',
  caja: '<path d="M4 8.500 12 4l8 4.500v8L12 21l-8-4.500zM4 8.500l8 4.500 8-4.500M12 13v8"/>',
  comoda: '<rect x="4" y="3" width="16" height="17" rx="2"/><path d="M4 8.7h16M4 14.3h16M10.500 5.800h3M10.500 11.500h3M10.500 17.200h3M6.500 20v1.500M17.500 20v1.500"/>',
  baliza: '<path d="M12 11v10M8.500 21h7"/><circle cx="12" cy="8.500" r="2.200"/><path d="M7.800 12.700a6 6 0 0 1 0-8.400M16.200 4.300a6 6 0 0 1 0 8.400M5 15.500a10 10 0 0 1 0-14M19 1.500a10 10 0 0 1 0 14"/>',
  get donde() { return globalThis.__space?.() ? P.baliza : P.comoda; },
  pasos: '<circle cx="6" cy="18.500" r="2.500"/><circle cx="18" cy="5.500" r="2.500"/><path d="M8.500 18.500H15a3.500 3.500 0 0 0 0-7H9a3 3 0 0 1 0-6h6.500"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/>',
  pin: '<path d="M12 21.500s-7-6.300-7-11.500a7 7 0 0 1 14 0c0 5.200-7 11.500-7 11.500z"/><circle cx="12" cy="10" r="2.500"/>',
  m_gasto: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  m_ingreso: '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  m_pago: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15.5l2 2 4-4"/>',
  m_previsto: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 15.5h.01M12 15.5h.01M16 15.5h.01"/>',
  m_presu: '<path d="M4.5 18.5a9.5 9.5 0 1 1 15 0"/><path d="m12 14 4-5"/><circle cx="12" cy="14" r="1.5"/>',
  m_mision: '<path d="M12 2.5c3.3 2.6 5 6 5 9.8L14.5 16h-5L7 12.3c0-3.8 1.7-7.2 5-9.8z"/><circle cx="12" cy="9.5" r="1.7"/><path d="M9.5 16 8 21.5M14.5 16l1.5 5.5"/>',
  m_deuda: '<circle cx="12" cy="12" r="5"/><path d="M7.3 14.2c-3 1.9-4.9 3.7-4.3 4.5.8 1.2 6-1.2 11.5-5.2s9.3-8.2 8.5-9.3c-.6-.9-3.1-.2-6.3 1.6"/>',
  m_medeben: '<circle cx="12" cy="12" r="2.5"/><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3v4h-4"/>',
  gastos: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/><path d="M6 6V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  salud: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  proyectos: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  ocio: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/>',
  objetivos: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  archivo: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  houston: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  ejercicio: '<path d="m12 2 2.4 6.6 6.9.3-5.4 4.3 1.9 6.8L12 16l-5.8 4 1.9-6.8L2.7 8.9l6.9-.3z"/>',
  juego: '<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M7 10v4M5 12h4M16 11h.01M18 13h.01"/>',
  urgente: '<rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="7" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="17" r="1.6"/>',
  bateria: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>',
  ancla: '<circle cx="12" cy="5" r="3"/><path d="M12 22V8M5 12H2a10 10 0 0 0 20 0h-3"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  skip: '<path d="M5 4l10 8-10 8zM19 5v14"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  filter: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  sync: '<path d="M21 2v6h-6M3 22v-6h6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 12a9 9 0 0 1-15 6.7L3 16"/>',
  sparkle: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  energia: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  musica: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  enlace: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  sofa: '<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z"/><path d="M6 18v2M18 18v2"/>',
  notes: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 11h8M8 15h6"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>',
};

const EMOJI = {
  hoy: '☀️', agenda: '🗓️', rescate: '🛟', vida: '🧩', inicio: '🧭', avisos: '📢', ajustes: '⚙️',
  bandeja: '📥', crono: '⏱️', estudio: '📚', hogar: '🏠', cocina: '🍲', gastos: '💶',
  salud: '💚', proyectos: '🗂️', ocio: '🎬', objetivos: '🎯', archivo: '🗃️',
  houston: '🚀', urgente: '🚦', bateria: '🪫', ancla: '⚓', star: '⭐', bell: '🔔',
  clock: '🕒', donde: '🔎', energia: '⚡', ejercicio: '🌌', juego: '🎮',
};

// Módulos cuyo emoji puede personalizar el usuario
const CUSTOM_ICONS = ['inicio', 'hoy', 'agenda', 'avisos', 'rescate', 'bandeja', 'crono', 'estudio', 'hogar', 'cocina', 'gastos', 'salud', 'donde', 'proyectos', 'ocio', 'objetivos', 'archivo', 'houston', 'urgente', 'bateria', 'ancla'];
const DEFAULT_EMOJI = EMOJI;

// Icono de interfaz (respeta el estilo elegido). `force` = 'line' para iconos de botones.
function icon(name, { force, cls = '' } = {}) {
  const s = store.settings;
  const style = force || s.iconStyle;
  if (name === 'rescate' && !s.moduleEmoji?.rescate) return buoy(cls);
  if (style !== 'line' && (EMOJI[name] || s.moduleEmoji?.[name])) {
    return `<span class="ico ico-emoji ${cls}" aria-hidden="true">${s.moduleEmoji?.[name] || EMOJI[name]}</span>`;
  }
  return svg(name, cls);
}
// El salvavidas de Rescate: el único icono con color propio, para encontrarlo de un vistazo. Igual en todas las temáticas
const buoy = (cls = '') => `<svg class="ico ico-buoy ${cls}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <circle cx="16" cy="16" r="10.9" stroke="#a8430f" stroke-width="9"/><circle cx="16" cy="16" r="10.9" stroke="#ff8423" stroke-width="7"/>
  <circle cx="16" cy="16" r="10.9" stroke="#fffaf2" stroke-width="7" stroke-dasharray="5.4 11.722" stroke-dashoffset="-5.861"/>
  <path d="M10.2 4.9A12.5 12.5 0 0 1 21.8 4.9" stroke="#fff" stroke-opacity=".55" stroke-width="1.5" stroke-linecap="round"/></svg>`;
function svg(name, cls = '') {
  const p = P[name] || P.sparkle;
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
return { CUSTOM_ICONS, DEFAULT_EMOJI, icon, svg };
})();

