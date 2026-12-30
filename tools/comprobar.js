// Repasa todas las pantallas a tamaño de móvil: errores, desbordes, contraste y tamaño táctil.
// Uso, en la consola de http://localhost:8797/app-tdah/tools/revisar.html?r=hoy&s=1 :  await comprobar(['clasica','bosque'])
window.comprobar = async (skin, theme, extra = {}) => {
  const F = document.querySelector('iframe'), W = F.contentWindow, D = F.contentDocument, sl = (n) => new Promise((r) => setTimeout(r, n));
  const R = 'hoy,hoy/ayer,inicio,agenda,avisos,bandeja,bandeja/cuaderno,crono,archivo,hogar,cocina,cocina/recetas,cocina/despensa,cocina/compra,gastos,gastos/radar,gastos/misiones,gastos/movimientos,salud,estudio,proyectos,objetivos,gente,gente/amigos,gente/pareja,gente/pareja/mensajitos,gente/pareja/hitos,ocio,ocio/planes,ejercicio,compartido,rescate,rescate/semaforo,rescate/descanso,rescate/animo,ajustes,perfil,juego,donde,donde/muebles'.split(',').concat(W.eval(`(() => { const o = [], b = m_notes.books(); b.slice(0, 6).forEach((x) => { o.push(m_notes.bookHref(x).slice(2)); const n = m_notes.notesOf(x)[0]; if (n) o.push(m_notes.bookHref(x).slice(2) + '/' + n.id); }); if (m_pair.on()) o.push('gente/pareja'); m_store.store.all('muebles').slice(0, 1).forEach((m) => o.push('donde/' + m.id)); m_gente.people().slice(0, 1).forEach((p) => o.push('gente/' + p.id)); m_share.spaces().forEach((s) => o.push('compartido/' + s.sid)); return o; })()`));
  const errs = []; W.addEventListener('error', (e) => errs.push(e.message)); const ce = W.console.error; W.console.error = (...a) => { errs.push(a.join(' ').slice(0, 160)); };
  W.eval(`m_store.store.setSettings(${JSON.stringify({ skin, eris: skin === 'espacial', ...(theme ? { theme } : {}), ...extra })})`); await sl(400);
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const lum = (c) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const mix = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3]));
  const bgOf = (e) => { const st = []; let img = false; for (let n = e; n && n !== D.documentElement; n = n.parentElement) { const c = W.getComputedStyle(n); if (c.backgroundImage !== 'none' && n !== D.body) { const m = c.backgroundImage.match(/rgba?\([^)]+\)|color\([^)]+\)/g); if (m && !/url\(/.test(c.backgroundImage)) st.push(rgba(m[0])); else img = true; } const b = rgba(c.backgroundColor); if (b[3] > 0) st.push(b); if (b[3] === 1) break; } let base = rgba(W.getComputedStyle(D.body).backgroundColor); if (!base[3]) base = [255, 255, 255, 1]; for (const x of st.reverse()) base = [...mix(x, base), 1]; return [base, img]; };
  const out = { over: [], low: {}, tap: {}, dup: [], font: {}, vacias: [] };
  for (const r of R) {
    W.location.hash = '#/' + r; await sl(330);
    const v = D.getElementById('view'); if (!v || v.innerText.trim().length < 20) out.vacias.push(r);
    const sw = D.documentElement.scrollWidth, cw = D.documentElement.clientWidth; if (sw > cw + 1) out.over.push(`${r}: ${sw - cw}px`);
    const ids = {}; D.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; }); Object.entries(ids).filter(([, n]) => n > 1).forEach(([k]) => out.dup.push(`${r}#${k}`));
    D.querySelectorAll('#view *, #top *, #nav *, #fab').forEach((e) => {
      if (!e.offsetParent && W.getComputedStyle(e).position !== 'fixed') return; const c = W.getComputedStyle(e), b = e.getBoundingClientRect(); if (!b.width || !b.height || c.visibility === 'hidden') return;
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.nodeValue));
      if (own) {
        const f = parseFloat(c.fontSize); if (f < 12) out.font[`${r} ${e.className || e.tagName}`] = f;
        const [bg] = bgOf(e), fg0 = rgba(c.color), fg = mix(fg0, bg), a = lum(fg), z = lum(bg), k = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
        let op = 1; for (let n = e; n && n !== D.body; n = n.parentElement) op *= +W.getComputedStyle(n).opacity; if (op < 0.99) return;
        const big = f >= 24 || (f >= 18.6 && +c.fontWeight >= 700); if (k < (big ? 3 : 4.5)) { const key = `${(e.className?.baseVal ?? e.className) || e.tagName}`.slice(0, 40) + ' ' + k.toFixed(2); (out.low[key] ||= []).push(r + ':' + e.textContent.trim().slice(0, 22)); }
        if (e.scrollWidth > e.clientWidth + 2 && c.overflow !== 'visible' && c.textOverflow === 'ellipsis' && !e.closest('.nav')) (out.cut ||= []).push(r + ':' + e.textContent.trim().slice(0, 30));
      }
      if (e.matches('button,a,summary,select')) { const af = W.getComputedStyle(e, '::after'), be = W.getComputedStyle(e, '::before'); let h = b.height, w = b.width; for (const p of [af, be]) if (p.content !== 'none' && p.position === 'absolute') { h = Math.max(h, parseFloat(p.height) || 0); w = Math.max(w, parseFloat(p.width) || 0); } if (h < 43.5 || w < 40) { const key = `${(e.className?.baseVal ?? e.className) || e.tagName}`.slice(0, 36) + ` ${Math.round(w)}×${Math.round(h)}`; out.tap[key] = (out.tap[key] || 0) + 1; } }
    });
  }
  Object.keys(out.low).forEach((k) => { out.low[k] = [...new Set(out.low[k])].slice(0, 2).join(' | '); });
  W.console.error = ce; return { skin, theme, errs: [...new Set(errs)], ...out, dup: [...new Set(out.dup)].slice(0, 8) };
};
