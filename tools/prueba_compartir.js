// Ayudas para probar con dos personas (ver tools/local.mjs). En la consola de cada pestaña:
//   await import("http://localhost:8797/app-tdah/tools/prueba_compartir.js")
// Deja: W(ms), A(accion, datos), F(valores de la hoja abierta), go(ruta), syn(), libros(), errs.
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const errs = [], ce = console.error;
addEventListener('error', (e) => errs.push(e.message)); console.error = (...a) => { errs.push(a.map(String).join(' ')); ce(...a); };
const A = async (n, d = {}) => { m_ui.actions[n]({ dataset: d }); await W(140); };
const F = async (v) => {
  const f = document.querySelector('#sheet-root form'); if (!f) { errs.push('sin hoja'); return; }
  for (const [k, x] of Object.entries(v)) {
    const all = [...f.querySelectorAll(`[name="${k}"]`)], e = all[0]; if (!e) { errs.push(`campo ${k}`); continue; }
    if (e.type === 'radio') all.forEach((r) => { r.checked = r.value === String(x); }); else if (e.type === 'checkbox') e.checked = x; else { e.value = x; e.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  f.requestSubmit(); await W(250);
};
const go = async (h) => { location.hash = h; await W(350); return document.querySelector('#view').innerText.replace(/\n+/g, ' | '); };
const syn = async () => { m_ui.actions['sh.refresh']({ dataset: {} }); await W(600); };
const libros = () => m_notes.books().map((b) => `${b.src ? '(ajeno) ' : ''}${b.name} [${b.kind}]: ${m_notes.notesOf(b).map((n) => n.title).join(', ')}`);
Object.assign(globalThis, { W, A, F, go, syn, libros, errs });
