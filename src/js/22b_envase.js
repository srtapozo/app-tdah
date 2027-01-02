// ===== js/envase.js · Cuánto trae cada envase y a cómo sale (V3.5) =====
// El tamaño va aparte de la cantidad: «2» botes de «500 g». Con él y el precio sale lo que dicen las etiquetas del súper: €/kg, €/L o €/ud
const m_envase = (() => {
const { esc, num } = m_utils;
const U = { g: ['m', 1], kg: ['m', 1000], ml: ['v', 1], cl: ['v', 10], L: ['v', 1000], uds: ['u', 1] };
const AKA = { gr: 'g', grs: 'g', gramos: 'g', kgs: 'kg', kilo: 'kg', kilos: 'kg', l: 'L', lt: 'L', litro: 'L', litros: 'L', ud: 'uds', unid: 'uds', unidad: 'uds', unidades: 'uds' };
const RE = /(?:(\d{1,2}) ?[x×*] ?)?(\d{1,5}(?:[.,]\d{1,3})?) ?(kilos?|kgs?|gramos|grs?|g|ml|cl|litros?|lt|l|unidades|unidad|unid|uds?)(?![a-záéíóúñ0-9])/i;
function parse(txt) {
  const m = String(txt || '').match(RE); if (!m) return null;
  const low = m[3].toLowerCase(), u = U[low] ? low : AKA[low], one = Number(m[2].replace(',', '.')), n = Number(m[1]) || 1;
  if (!U[u] || !(one > 0)) return null;
  return { k: U[u][0], v: one * n * U[u][1], n, one, u };
}
const es = (n) => String(Math.round(n * 1000) / 1000).replace('.', ',');
const canon = (txt) => { const p = parse(txt); return p ? `${p.n > 1 ? `${p.n} x ` : ''}${es(p.one)} ${p.u}` : ''; };
const eur = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: n < 0.1 ? 3 : 2 });
// A cómo sale: { k, n, txt }. Sin precio o sin tamaño, nada
function per(price, size) {
  const p = parse(size), v = num(price); if (!p || !(v > 0)) return null;
  const n = p.k === 'u' ? v / p.v : (v / p.v) * 1000;
  return { k: p.k, n, txt: `${eur(n)} €/${{ m: 'kg', v: 'L', u: 'ud' }[p.k]}` };
}
// «2 × 500 g», «500 g» o «2»
const both = (qty, size) => { const s = canon(size), q = String(qty || '').trim(); return s && q ? (/^\d+$/.test(q) ? `${q} × ${s}` : `${q} · ${s}`) : s || q; };
const fields = (size = '', { label = true } = {}) => {
  const p = parse(size), n = p ? `${p.n > 1 ? `${p.n} x ` : ''}${es(p.one)}` : '';
  const html = `<div class="env"><input name="sizeN" inputmode="decimal" value="${esc(n)}" placeholder="Ej.: 500" aria-label="Cuánto trae" autocomplete="off"><select name="sizeU" aria-label="En qué">${Object.keys(U).map((u) => `<option ${u === (p?.u || 'g') ? 'selected' : ''}>${u}</option>`).join('')}</select></div>`;
  return label ? m_ui.field('Cuánto trae el envase (opcional)', `${html}<p class="small env-out" aria-live="polite"></p>`, 'Lo que trae uno, no cuántos compras. Sirve para saber a cómo sale.') : html;
};
const read = (o) => (String(o.sizeN || '').trim() ? canon(`${o.sizeN} ${o.sizeU || 'g'}`) : '');
// Mientras se escribe, a cómo sale
function live(form) {
  const out = form.querySelector('.env-out'); if (!out) return;
  const draw = () => { const e = form.elements, p = per(e.price?.value, read({ sizeN: e.sizeN.value, sizeU: e.sizeU.value })); out.textContent = p ? `Sale a ${p.txt}.` : ''; };
  form.addEventListener('input', draw); form.addEventListener('change', draw); draw();
}
// Lo que se sabe de un producto en cada supermercado, del más barato al más caro. Solo se compara lo comparable: kilos con kilos y litros con litros
function compare(mem) {
  const l = Object.entries(mem?.prices || {}).filter(([, p]) => num(p) > 0).map(([store, p]) => ({ store, price: num(p), size: canon(mem.sizes?.[store]), per: per(p, mem.sizes?.[store]) }));
  const by = {}; l.forEach((x) => { if (x.per) (by[x.per.k] ||= []).push(x); });
  const same = Object.values(by).sort((a, b) => b.length - a.length)[0] || [], none = l.every((x) => !x.per);
  const top = (none ? l : same).slice().sort((a, b) => (none ? a.price - b.price : a.per.n - b.per.n));
  return { list: [...top, ...l.filter((x) => !top.includes(x)).sort((a, b) => a.price - b.price)], best: top.length > 1 ? top[0] : null, some: l.length > 1 && l.some((x) => !x.per) };
}
return { parse, canon, per, both, fields, read, live, compare };
})();
