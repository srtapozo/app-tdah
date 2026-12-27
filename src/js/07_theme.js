// ===== js/theme.js =====
const m_theme = (() => {
const { store } = m_store;
// Aplica tema, fondo, tamaño de letra y animaciones según los ajustes.


const THEME_COLORS = { calma: '#eef4fb', bosque: '#eef4ee', atardecer: '#fbf1ea', lavanda: '#f3effa', arena: '#f6f1e7', noche: '#151a24', contraste: '#000000' };

const bgImage = () => { try { return localStorage.getItem('tdah.bgimage'); } catch { return null; } };

function applyAppearance() {
  const s = store.settings;
  const b = document.body;
  b.className = b.className.split(' ').filter((c) => !/^(theme-|bg-|reduce-motion)/.test(c)).join(' ');
  b.classList.add(`theme-${s.theme}`, `bg-${s.bg}`);
  if (s.reduceMotion) b.classList.add('reduce-motion');
  document.documentElement.style.setProperty('--font-scale', s.fontScale || 1);
  const img = s.bg === 'imagen' ? bgImage() : null;
  document.documentElement.style.setProperty('--bg-image', img ? `url("${img}")` : 'none');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = THEME_COLORS[s.theme] || '#eef4fb';
}
return { applyAppearance };
})();

