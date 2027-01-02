// ===== js/movil.js =====
// Dentro de la app de Android (tools/android): lo que un navegador hace solo, aquí se le pide al móvil. En la web, MOVIL es null y nada cambia
const MOVIL = globalThis.__movil || null;
const m_movil = (() => {
const b64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = mal; r.readAsDataURL(blob); });
// A la carpeta Descargas
const save = async (name, blob) => { try { return MOVIL.guardar(name, blob.type || 'application/octet-stream', await b64(blob)); } catch { return false; } };
// Una imagen, a la galería (álbum BrainHouse). Una apk anterior a la V3.4 solo sabe dejarla en Descargas. Dice dónde está, o nada si no ha podido
const photo = async (name, blob) => {
  try { if (typeof MOVIL.galeria === 'function' && MOVIL.galeria(name, blob.type || 'image/png', await b64(blob))) return 'tu galería, en el álbum BrainHouse'; } catch {}
  return (await save(name, blob)) ? 'Descargas' : '';
};
let waiting = [];
globalThis.__movilPermiso = (p) => { waiting.forEach((f) => f(p)); waiting = []; };
const ask = () => new Promise((ok) => { waiting.push(ok); MOVIL.pedirPermiso(); });
const read = (t, alt) => { try { return JSON.parse(t); } catch { return alt; } };
if (MOVIL) {
  const put = (k, value) => { try { Object.defineProperty(navigator, k, { value, configurable: true }); } catch {} };
  put('clipboard', { writeText: async (t) => MOVIL.copiar(String(t)) });
  put('canShare', (d) => d?.files?.length === 1);
  put('share', async (d) => { const f = d.files[0]; if (!MOVIL.compartir(f.name, f.type, await b64(f))) throw new Error('No se pudo'); });
}
// Cómo trata el móvil a la app (Avisos.estado). Una apk anterior a la V3.2 no lo dice
const state = () => { try { return read(MOVIL.estado(), {}); } catch { return {}; } };
return { save, photo, ask, state, got: () => read(MOVIL.entregados(), { at: 0, keys: {} }), shown: () => read(MOVIL.aLaVista(), []) };
})();
