// ===== js/fichas.js · Portada y datos de los libros (V3.1) =====
// Busca en Open Library (sin clave). Solo sale el texto que se busca; la portada se enlaza, no se guarda.
// `cover` es siempre «origen:número», nunca una dirección: así un dato compartido o importado no puede cargar cualquier cosa.
const m_fichas = (() => {
const { esc } = m_utils;
const { svg } = m_icons;
const OL = 'https://openlibrary.org';
const EMO = { serie: '📺', libro: '📖', peli: '🎬', anime: '🍥', juego: '🎮' };
const isCover = (c) => /^ol:\d{1,12}$/.test(c || '');
const coverUrl = (c) => (isCover(c) ? `https://covers.openlibrary.org/b/id/${c.slice(3)}-M.jpg?default=false` : '');
// Sin portada, o sin internet, queda el dibujo de siempre
const cover = (m, cls = '') => `<span class="cov ${cls}" aria-hidden="true">${EMO[m.type] || '📖'}${isCover(m.cover) ? `<img src="${coverUrl(m.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
const byline = (m) => [m.author, m.year].filter(Boolean).map((x) => esc(x)).join(' · ');

async function get(path) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(OL + path, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}
const txt = (v, n) => String(v ?? '').replace(/[<>"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const int = (v) => (Number(v) > 0 && Number(v) < 1e12 ? Math.round(Number(v)) : 0);
// De cada libro se prefiere la edición en español, si la hay
function toFicha(d) {
  const e = d.editions?.docs?.[0], es = !!e?.language?.includes('spa'), pic = int((es && e.cover_i) || d.cover_i || e?.cover_i);
  return { title: txt((es && e.title) || d.title, 160), author: txt((d.author_name || []).slice(0, 2).join(', '), 120), year: int(d.first_publish_year) || '', pages: int(d.number_of_pages_median) || '', cover: pic ? `ol:${pic}` : '', es, ed: es && /^\/books\/OL\d+M$/.test(e.key || '') ? e.key : '' };
}
async function search(text) {
  const q = new URLSearchParams({ q: text, lang: 'es', limit: '8', fields: 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,editions,editions.key,editions.title,editions.language,editions.cover_i' });
  return ((await get(`/search.json?${q}`)).docs || []).map(toFicha).filter((f) => f.title);
}
// Las páginas de esa edición; si no las dice, las habituales del libro
async function pagesOf(f) {
  if (!f.ed) return f.pages;
  try { return int((await get(`${f.ed}.json`)).number_of_pages) || f.pages; } catch { return f.pages; }
}

// Dentro del editor de Ocio. Lo que ya estaba escrito no se toca nunca: solo se rellena lo vacío (o lo que puso una búsqueda anterior)
function mount(form, m) {
  const box = form.querySelector('[data-fichas]'), by = (n) => form.querySelector(`[name=${n}]`);
  let cur = { cover: isCover(m?.cover) ? m.cover : '', year: m?.year || '' }, list = null, state = '', turn = 0;
  const auto = {};
  const fill = (name, v) => { const el = by(name); if (!el || !v || (el.value.trim() && el.value !== auto[name])) return; el.value = auto[name] = String(v); };
  const paint = () => {
    box.innerHTML = `${cur.cover && !list ? `<div class="fi-now">${cover({ type: 'libro', cover: cur.cover }, 'big')}<div class="fi-side"><strong>${esc(by('title').value)}</strong><span class="small muted">${byline({ author: by('author').value, year: cur.year })}</span>
        <div class="quick-row"><button type="button" class="btn soft sm" data-fi="go">Buscar otra</button><button type="button" class="btn ghost sm" data-fi="off">Quitar portada</button></div></div></div>`
      : `<button type="button" class="btn soft fi-go" data-fi="go" ${state === 'busy' ? 'disabled' : ''}>${svg('lupa')} ${state === 'busy' ? 'Buscando…' : 'Buscar portada y datos'}</button>`}
      <div role="status">${state === 'none' ? '<p class="small muted">No lo he encontrado. Prueba a añadir el autor o sigue a mano, como siempre.</p>' : state === 'fail' ? '<p class="small muted">Ahora mismo no puedo buscar. Puedes seguir a mano y probar en otro momento.</p>' : state === 'empty' ? '<p class="small muted">Escribe antes el título y te enseño los que encuentre.</p>' : ''}</div>
      ${list?.length ? `<div class="fi-list">${list.map((f, i) => `<button type="button" class="fi-opt" data-fi="pick" data-i="${i}">${cover({ type: 'libro', cover: f.cover })}<span class="fi-side"><strong>${esc(f.title)}</strong><span class="small muted">${[byline(f), f.pages && `${f.pages} págs`, f.es && 'en español'].filter(Boolean).join(' · ')}</span></span></button>`).join('')}</div>
        <button type="button" class="btn ghost sm" data-fi="close">Ninguno de estos</button>` : ''}`;
  };
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fi]'); if (!b) return;
    const what = b.dataset.fi, me = ++turn;
    if (what === 'off') { cur = { cover: '', year: '' }; state = ''; paint(); return; }
    if (what === 'close') { list = null; state = ''; paint(); return; }
    if (what === 'pick') {
      const f = list[+b.dataset.i];
      cur = { cover: f.cover, year: f.year }; list = null; state = '';
      if (!m) by('title').value = f.title; // en uno ya apuntado, el título es el suyo
      fill('author', f.author); fill('totalP', f.pages); paint(); box.scrollIntoView({ block: 'nearest' });
      const n = await pagesOf(f); if (me === turn && form.isConnected) fill('totalP', n);
      return;
    }
    const q = [by('title').value, auto.author === by('author').value ? '' : by('author').value].map((x) => x.trim()).filter(Boolean).join(' ');
    if (!by('title').value.trim()) { state = 'empty'; list = null; paint(); by('title').focus(); return; }
    state = 'busy'; list = []; paint();
    try { const r = await search(q); if (me !== turn || !form.isConnected) return; list = r.length ? r : null; state = r.length ? '' : 'none'; } catch { if (me !== turn || !form.isConnected) return; list = null; state = 'fail'; }
    paint();
  });
  paint();
  return { data: () => ({ cover: cur.cover, year: cur.year }) };
}
return { cover, byline, isCover, mount, toFicha };
})();
