// ===== js/fichas.js · Portadas y datos de Ocio (V3.1; series, películas, animes y juegos, V3.3; enlaces y cartel propio, V3.6) =====
// Libros: Open Library, sin clave, desde el propio dispositivo. Series, películas y animes: TMDB. Videojuegos: RAWG. Estas dos
// piden clave, así que pregunta el servidor (/api/fichas). Solo sale el texto que se busca, al tocar el botón; la imagen se enlaza, no se guarda.
// `cover` es «origen:archivo», nunca una dirección: así un dato compartido o importado no puede cargar cualquier cosa.
// Desde un enlace (V3.6) el servidor lee la página. Si no está en esas bases, el cartel (o una imagen propia) se guarda pequeño dentro del apunte (`MINE`).
const m_fichas = (() => {
const { esc } = m_utils;
const { svg } = m_icons;
const OL = 'https://openlibrary.org';
// Géneros de lo que se ve: los pone TMDB o la persona. «Romcom» es romance y comedia a la vez
const GEN = { accion: 'Acción', aventura: 'Aventura', comedia: 'Comedia', romance: 'Romance', drama: 'Drama', suspense: 'Suspense', terror: 'Terror', scifi: 'Ciencia ficción', fantasia: 'Fantasía', animacion: 'Animación', misterio: 'Misterio', crimen: 'Crimen', familia: 'Familiar', historia: 'Histórica', belica: 'Bélica', musica: 'Musical', western: 'Western', documental: 'Documental' };
// Con quién: nombres sueltos, o «@o:Nombre» y «@g:Nombre» (las dos personas de un espacio compartido)
const name = (v) => String(v ?? '').replace(/[<>"`@]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const withOf = (l) => (Array.isArray(l) ? [...new Set(l.map((x) => { const t = /^@[og](?=:|$)/.exec(x)?.[0], n = name(t ? x.slice(3) : x); return t ? t + (n ? `:${n}` : '') : n; }).filter((x, i, a) => x && (x[0] !== '@' || a.findIndex((y) => y.startsWith(x.slice(0, 2))) === i)))].slice(0, 12) : []);
const gens = (l) => (Array.isArray(l) ? [...new Set(l.filter((g) => GEN[g]))].slice(0, 8) : []);
const EMO = { serie: '📺', libro: '📖', peli: '🎬', anime: '🍥', juego: '🎮' };
const COVER = { ol: /^ol:\d{1,12}$/, tm: /^tm:[A-Za-z0-9]{10,60}\.(jpg|png)$/, rw: /^rw:(games|screenshots)\/[a-z0-9]{2,4}\/[A-Za-z0-9_-]{6,80}\.(jpe?g|png)$/ };
const SRC = /^(tm:[mt]:\d{1,10}|rw:\d{1,10}(:[a-z0-9-]{0,80})?)$/;
const orgOf = (type) => (type === 'libro' ? 'ol' : type === 'juego' ? 'rw' : 'tm');
const MINE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]{200,26000}={0,2}$/;
const isMine = (c) => typeof c === 'string' && c.startsWith('data:') && MINE.test(c);
const isCover = (c) => typeof c === 'string' && (isMine(c) || !!COVER[c.slice(0, 2)]?.test(c));
const img = (src, alt2 = '') => `<img src="${src}" ${alt2 ? `data-o="${alt2}" ` : ''}alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="if(this.dataset.o){this.src=this.dataset.o;delete this.dataset.o}else this.remove()">`;
function pic(c, big) {
  if (c[0] === 'd') return img(c);
  const id = c.slice(3);
  if (c[0] === 'o') return img(`https://covers.openlibrary.org/b/id/${id}-M.jpg?default=false`);
  if (c[0] === 't') return img(`https://image.tmdb.org/t/p/${big ? 'w342' : 'w185'}/${id}`);
  return img(`https://media.rawg.io/media/crop/600/400/${id}`, `https://media.rawg.io/media/${id}`);
}
// Sin imagen, o sin internet, queda el dibujo de siempre. Cada tipo, solo con las de su base
const cover = (m, cls = '') => `<span class="cov ${cls} ${m.type === 'juego' && cls ? 'wide' : ''}" aria-hidden="true">${EMO[m.type] || '📖'}${isCover(m.cover) && (isMine(m.cover) || m.cover.slice(0, 2) === orgOf(m.type)) ? pic(m.cover, !!cls) : ''}</span>`;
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
  const q = new URLSearchParams({ q: text, lang: 'es', limit: '20', fields: 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,editions,editions.key,editions.title,editions.language,editions.cover_i' });
  return ((await get(`/search.json?${q}`)).docs || []).map(toFicha).filter((f) => f.title);
}
// Las páginas de esa edición; si no las dice, las habituales del libro
async function pagesOf(f) {
  if (!f.ed) return f.pages;
  try { return int((await get(`${f.ed}.json`)).number_of_pages) || f.pages; } catch { return f.pages; }
}

// Series, películas, animes y juegos, a través del servidor, que es quien tiene las claves
async function ask(body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try {
    const r = await fetch(`${m_sync.apiBase()}/api/fichas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal, credentials: 'omit' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw Object.assign(new Error(d.error || String(r.status)), { q: d.q || '' });
    return d;
  } finally { clearTimeout(t); }
}
// Una imagen de fuera o de la galería, en pequeño: cabe en el apunte y se ve sin internet
async function shrink(blob) {
  const u = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, (im.width > im.height * 1.15 ? 320 : 220) / im.width, 330 / im.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    for (let q = 0.8; q > 0.25; q -= 0.1) { const s = c.toDataURL('image/jpeg', q); if (s.length < 20000 && isMine(s)) return s; }
    return '';
  } catch { return ''; } finally { URL.revokeObjectURL(u); }
}
// Las imágenes guardadas ocupan sitio en el dispositivo: hay un tope, para que nunca falte para lo demás
const full = () => m_store.store.all('media').reduce((a, x) => a + (isMine(x.cover) ? x.cover.length : 0), 0) > 1600000;
async function photo(f) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try { const r = await fetch(`${m_sync.apiBase()}/api/fichas`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ img: f.img, k: f.k }), signal: c.signal, credentials: 'omit' }); return r.ok && /^image/.test(r.headers.get('Content-Type') || '') ? await shrink(await r.blob()) : ''; } catch { return ''; } finally { clearTimeout(t); }
}
const KIND = { serie: 1, peli: 1, anime: 1, libro: 1, juego: 1 };
// Lo que dice un enlace. Los de Open Library se miran desde aquí; los demás, el servidor
async function fromLink(url, type) {
  const ol = /openlibrary\.org\/(works|books)\/(OL\d+[WM])/i.exec(url);
  if (ol) { const b = (await search(`${ol[1].toLowerCase() === 'works' ? 'key:/works/' : 'edition_key:'}${ol[2].toUpperCase()}`))[0]; if (!b) throw new Error('nada'); return { ...b, type: 'libro', id: '', min: 0, seasons: [] }; }
  const r = (await ask({ url, t: type })).ficha || {}, f = { ...clean(r), type: KIND[r.type] ? r.type : '', pages: int(r.pages), isbn: txt(r.isbn, 13), temp: int(r.temp), jp: !!r.jp, img: /^https:/.test(r.img || '') ? r.img : '', k: txt(r.k, 40) };
  if (f.isbn) { const b = await search(`isbn:${f.isbn}`).then((l) => l[0]).catch(() => null); if (b?.cover) Object.assign(f, { cover: b.cover, img: '', author: f.author || b.author, pages: f.pages || b.pages, year: f.year || b.year }); }
  return f;
}
const site = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const clean = (f) => ({ id: SRC.test(f?.id) ? f.id : '', title: txt(f?.title, 160), year: int(f?.year) || '', cover: isCover(f?.cover) ? f.cover : '', gen: gens(f?.gen), author: txt(f?.author, 120), sinop: txt(f?.sinop, 600), min: int(f?.min), ep: int(f?.ep), horas: int(f?.horas), en: (Array.isArray(f?.en) ? f.en : []).map((x) => txt(x, 30)).filter(Boolean).slice(0, 6), seasons: (Array.isArray(f?.seasons) ? f.seasons : []).slice(0, 60).map((x) => ({ n: int(x?.n), name: txt(x?.name, 60), ep: int(x?.ep), min: int(x?.min), cover: isCover(x?.cover) ? x.cover : '' })).filter((x) => x.n) });
const find = async (type, q) => ((await ask({ t: type, q })).items || []).map(clean).filter((f) => f.title && f.id);
const detail = async (id) => clean((await ask({ id })).ficha);

const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`;
const WEB = { ol: link('https://openlibrary.org', 'Open Library'), tm: link('https://www.themoviedb.org', 'TMDB'), rw: link('https://rawg.io', 'RAWG'), jw: link('https://www.justwatch.com/es', 'JustWatch') };
const WHAT = { tm: 'Carteles y datos de series, películas y animes', rw: 'Imágenes y datos de los videojuegos', ol: 'Portadas y datos de los libros' };
// Lo que piden a cambio: decir de dónde sale, con enlace, en cada pantalla donde se ve
function credits(list) {
  const on = new Set(list.flatMap((m) => [isCover(m.cover) ? m.cover : '', m.src || '']).map((x) => x.slice(0, 2)));
  const L = ['tm', 'rw', 'ol'].filter((k) => on.has(k)).map((k) => `${WHAT[k]}: ${WEB[k]}`);
  return L.length ? `<p class="small muted center fi-credit">${L.join(' · ')}</p>` : '';
}
// Al pie de Personalización. El logo de TMDB, tal cual, en uno de sus colores y más pequeño que el nuestro; el texto en inglés es el que piden
const TMDB = '<svg class="tmdb" viewBox="0 0 24 24" role="img" aria-label="TMDB"><path fill="#01b4e4" d="M6.62 12a2.291 2.291 0 0 1 2.292-2.295h-.013A2.291 2.291 0 0 1 11.189 12a2.291 2.291 0 0 1-2.29 2.291h.013A2.291 2.291 0 0 1 6.62 12zm10.72-4.062h4.266a2.291 2.291 0 0 0 2.29-2.291 2.291 2.291 0 0 0-2.29-2.296H17.34a2.291 2.291 0 0 0-2.291 2.296 2.291 2.291 0 0 0 2.29 2.29zM2.688 20.645h8.285a2.291 2.291 0 0 0 2.291-2.292 2.291 2.291 0 0 0-2.29-2.295H2.687a2.291 2.291 0 0 0-2.291 2.295 2.291 2.291 0 0 0 2.29 2.292zm10.881-6.354h.81l1.894-4.586H15.19l-1.154 3.008h-.013l-1.135-3.008h-1.154zm4.208 0h1.011V9.705h-1.011zm2.878 0h3.235v-.93h-2.223v-.933h1.99v-.934h-1.99v-.855h2.107v-.934h-3.112zM1.31 7.941h1.01V4.247h1.31v-.895H0v.895h1.31zm3.747 0h1.011V5.959h1.958v1.984h1.011v-4.59h-1.01v1.711H6.061V3.351H5.057zm5.348 0h3.242v-.933H11.41v-.934h1.99v-.933h-1.99v-.856h2.107v-.934h-3.112zM.162 14.296h1.005v-3.52h.013l1.167 3.52h.765l1.206-3.52h.013v3.52h1.011v-4.59H3.82L2.755 12.7h-.013L1.686 9.705H.156zm14.534 6.353h1.641a3.188 3.188 0 0 0 .98-.149 2.531 2.531 0 0 0 .824-.437 2.123 2.123 0 0 0 .567-.713 2.193 2.193 0 0 0 .223-.983 2.399 2.399 0 0 0-.218-1.07 1.958 1.958 0 0 0-.586-.716 2.405 2.405 0 0 0-.873-.392 4.349 4.349 0 0 0-1.046-.13h-1.519zm1.013-3.656h.596a2.26 2.26 0 0 1 .606.08 1.514 1.514 0 0 1 .503.244 1.167 1.167 0 0 1 .34.412 1.28 1.28 0 0 1 .13.587 1.546 1.546 0 0 1-.13.658 1.127 1.127 0 0 1-.347.433 1.41 1.41 0 0 1-.518.238 2.797 2.797 0 0 1-.649.07h-.538zm4.686 3.656h1.88a2.997 2.997 0 0 0 .613-.064 1.735 1.735 0 0 0 .554-.214 1.221 1.221 0 0 0 .402-.39 1.105 1.105 0 0 0 .155-.606 1.188 1.188 0 0 0-.071-.415 1.01 1.01 0 0 0-.204-.34 1.087 1.087 0 0 0-.317-.24 1.297 1.297 0 0 0-.413-.13v-.012a1.203 1.203 0 0 0 .575-.366.962.962 0 0 0 .216-.648 1.081 1.081 0 0 0-.149-.603 1.022 1.022 0 0 0-.389-.354 1.673 1.673 0 0 0-.54-.169 4.463 4.463 0 0 0-.6-.041h-1.712zm1.011-3.734h.687a1.4 1.4 0 0 1 .24.022.748.748 0 0 1 .22.075.432.432 0 0 1 .16.147.418.418 0 0 1 .061.236.47.47 0 0 1-.055.233.433.433 0 0 1-.146.156.62.62 0 0 1-.204.084 1.058 1.058 0 0 1-.23.026h-.745zm0 1.835h.765a1.96 1.96 0 0 1 .266.02 1.015 1.015 0 0 1 .26.07.519.519 0 0 1 .204.152.406.406 0 0 1 .08.26.481.481 0 0 1-.06.253.519.519 0 0 1-.16.168.62.62 0 0 1-.217.09 1.155 1.155 0 0 1-.237.027H21.4z"/></svg>';
const about = () => `<section class="fi-about" aria-label="De dónde salen los datos de Ocio"><div class="fi-tmdb"><a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" aria-label="TMDB">${TMDB}</a><p class="small">Series, películas y animes de Ocio: ${WEB.tm}. <span lang="en">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</span></p></div>
  <p class="small">Dónde ver cada cosa: ${WEB.jw} · Videojuegos: ${WEB.rw} · Libros: ${WEB.ol}</p></section>`;

const hm = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
const BTN = { ol: 'Buscar portada y datos', tm: 'Buscar cartel y datos', rw: 'Buscar imagen y datos' }, OFF = { ol: 'Quitar portada', tm: 'Quitar cartel', rw: 'Quitar imagen' };
const WHY = { clave: 'La clave de la base de datos no funciona. Habría que revisarla en el servidor.', tope: 'Ahora mismo hay demasiadas búsquedas. Prueba en un rato o sigue a mano.',
  cerrada: 'Esa página no deja que la lean otras apps. Prueba con el enlace de TMDB o de IMDb, o busca por el título.', nada: 'En ese enlace no encuentro los datos. Prueba con la página de ese título en concreto.', direccion: 'Ese enlace no vale. Tiene que ser una página pública, de las que empiezan por https://.', 'no esta': 'Ese título no está en TMDB. Prueba con otro enlace o sigue a mano.',
  sinurl: 'Pega antes el enlace.', sinimg: 'Los datos ya están, pero el cartel no he podido traerlo. Si lo tienes guardado, puedes poner tu imagen.', mala: 'Esa imagen no la puedo usar. Prueba con otra.', lleno: 'Ya hay muchas imágenes guardadas en este dispositivo. Mejor busca el cartel por el título: esos no ocupan.' };
const PART = / · Temporada \d+$/;
// Dentro del editor de Ocio. Lo que ya estaba escrito no se toca nunca: solo se rellena lo vacío (o lo que puso una búsqueda anterior)
function mount(form, m) {
  const box = form.querySelector('[data-fichas]'), by = (n) => form.querySelector(`[name=${n}]`);
  const kind = () => form.querySelector('[name=type]:checked')?.value || 'serie', org = () => orgOf(kind());
  const none = () => ({ cover: '', year: '', author: '', src: '', temp: 0, fd: '', web: '' });
  // Una por base: cambiar de tipo y volver no pierde lo elegido
  const curs = { ol: none(), tm: none(), rw: none() };
  if (m) { const c = curs[orgOf(m.type)]; Object.assign(c, { cover: isCover(m.cover) ? m.cover : '', year: m.year || '', author: m.author || '', src: SRC.test(m.src) ? m.src : '', temp: int(m.temp), fd: m.fd || '', web: m_utils.linkOf(m.web) || '' }); }
  let list = null, more = null, state = '', turn = 0, all = false, open = false, link = '', from = ''; // from: el enlace del que salen las sugerencias de la lista
  const auto = {};
  const fill = (name, v) => { const el = by(name); if (!el || !v || (el.value.trim() && el.value !== auto[name])) return; el.value = auto[name] = String(v); };
  // Los géneros se marcan solos si no había ninguno puesto a mano
  const boxes = () => [...form.querySelectorAll('[name="gen[]"]')], marked = () => boxes().filter((x) => x.checked).map((x) => x.value).sort().join();
  let autoGen = m && !m.genMine ? gens(m.gen).slice().sort().join() : '';
  const genre = (l) => { if (!l?.length || (marked() && marked() !== autoGen)) return; boxes().forEach((x) => { x.checked = l.includes(x.value); }); autoGen = marked(); form.dispatchEvent(new Event('gen')); };
  const title = (t, now) => { if ((now && !m) || by('title').value === auto.title) by('title').value = auto.title = t; }; // en uno ya apuntado, el título es el suyo
  const say = (t) => `<p class="small muted">${t}</p>`;
  const meta = (f, o) => [byline(f), o === 'ol' && f.pages && `${f.pages} págs`, o === 'ol' && f.es && 'en español', o === 'rw' && f.horas && `unas ${f.horas} h`, o === 'rw' && f.en?.length && esc(f.en.join(', '))].filter(Boolean).join(' · ');
  // Lo que se enseña y no se guarda: de qué va, dónde verla y qué temporada
  const extra = (c) => {
    if (!more || more.id !== c.src) return '';
    if (!c.src) return more.sinop ? `<div class="fi-more"><details class="fi-sin"><summary>De qué va</summary><p class="small">${esc(more.sinop)}</p></details></div>` : '';
    const s = more.seasons, sel = (n) => (c.temp === n ? 'on' : '');
    return `<div class="fi-more">${s.length > 1 ? `<p class="small"><strong>¿Qué quieres apuntar?</strong></p><div class="chips fi-temps"><button type="button" class="chip-btn ${sel(0)}" aria-pressed="${!c.temp}" data-fi="temp" data-n="0">Toda la serie · ${more.ep} cap. · ${hm(more.min)}</button>${s.map((x) => `<button type="button" class="chip-btn ${sel(x.n)}" aria-pressed="${c.temp === x.n}" data-fi="temp" data-n="${x.n}">Temporada ${x.n} · ${x.ep} cap. · ${hm(x.min)}</button>`).join('')}</div>` : more.min ? say(`${more.ep ? `${m_utils.plural(more.ep, 'capítulo', 'capítulos')} · ` : ''}${hm(more.min)}`) : ''}
      ${more.sinop ? `<details class="fi-sin"><summary>De qué va</summary><p class="small">${esc(more.sinop)}</p></details>` : ''}
      ${org() === 'tm' ? (more.en.length ? `<p class="small"><strong>Dónde verla en España</strong> <span class="muted">(según ${WEB.jw}; toca la que tengas)</span></p><div class="chips">${more.en.map((x) => `<button type="button" class="chip-btn" data-fi="plat" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : say(`Ahora mismo no sale en ninguna plataforma de suscripción en España, según ${WEB.jw}.`)) : ''}</div>`;
  };
  const paint = () => {
    const o = org(), c = curs[o], has = c.cover || c.src || c.web, busy = ['busy', 'more', 'url'].includes(state), L = list && (all ? list : list.slice(0, 8));
    box.innerHTML = `${has && !list ? `<div class="fi-now">${cover({ type: kind(), cover: c.cover }, 'big')}<div class="fi-side"><strong>${esc(by('title').value)}</strong><span class="small muted">${byline({ author: o === 'ol' ? by('author').value : c.author, year: c.year })}</span>
        <div class="quick-row">${c.src && o === 'tm' && more?.id !== c.src ? `<button type="button" class="btn soft sm" data-fi="more" ${busy ? 'disabled' : ''}>${state === 'more' ? 'Mirando…' : 'De qué va y dónde verla'}</button>` : ''}<button type="button" class="btn soft sm" data-fi="go">Buscar otra</button><button type="button" class="btn ghost sm" data-fi="off">${OFF[o]}</button></div>${c.web ? `<a class="small" href="${esc(c.web)}" target="_blank" rel="noopener noreferrer">Ver en ${esc(site(c.web))}</a>` : ''}</div></div>${extra(c)}`
      : `<button type="button" class="btn soft fi-go" data-fi="go" ${busy ? 'disabled' : ''}>${svg('lupa')} ${busy && state !== 'url' ? 'Buscando…' : BTN[o]}</button>`}
      <div role="status">${state === 'none' ? say(o === 'ol' ? 'No lo he encontrado. Prueba a añadir el autor o sigue a mano, como siempre.' : 'No lo he encontrado. Prueba con el título original o sigue a mano, como siempre.') : state === 'fail' ? say('Ahora mismo no puedo buscar. Puedes seguir a mano y probar en otro momento.') : state === 'cerrada' && list?.length ? say('Esa página no deja que la lean otras apps. ¿Es alguna de estas?') : WHY[state] ? say(WHY[state]) : state === 'empty' ? say('Escribe antes el título y te enseño los que encuentre.') : ''}</div>
      ${list?.length ? `<div class="fi-list">${L.map((f, i) => `<button type="button" class="fi-opt" data-fi="pick" data-i="${i}">${cover({ type: kind(), cover: f.cover })}<span class="fi-side"><strong>${esc(f.title)}</strong><span class="small muted">${meta(f, o)}</span></span></button>`).join('')}</div>
        <div class="quick-row">${list.length > L.length ? `<button type="button" class="btn soft sm" data-fi="all">Ver ${list.length - L.length} más</button>` : ''}<button type="button" class="btn ghost sm" data-fi="close">Ninguno de estos</button></div>${say('¿No sale? Añade el año, prueba con el título original o pega un enlace.')}` : ''}
      <details class="add-more fi-url" ${open ? 'open' : ''}><summary>Con un enlace o una imagen mía</summary><div><p class="small muted">Pega la página de ese título (TMDB, IMDb, Letterboxd, una librería…) y relleno lo que falte.</p>
        <div class="fi-url-row"><input type="text" inputmode="url" data-fi-link aria-label="Enlace" placeholder="https://…" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(link)}"><button type="button" class="btn soft" data-fi="url" ${busy ? 'disabled' : ''}>${state === 'url' ? 'Leyendo…' : 'Traer'}</button></div>
        <button type="button" class="btn ghost sm" data-fi="foto">Elegir una imagen</button><input type="file" accept="image/*" data-fi-file hidden></div></details>
      ${(c.src || isCover(c.cover) && !isMine(c.cover) || list?.length) ? `<p class="small muted fi-from">Datos de ${WEB[o]}</p>` : ''}`;
  };
  const busyMore = async (id, me) => { // los detalles de lo elegido
    state = 'more'; paint();
    try { const f = await detail(id); if (me !== turn || !form.isConnected) return null; more = { ...f, id }; state = ''; return f; } catch (e) { if (me === turn && form.isConnected) { state = WHY[e.message] ? e.message : 'fail'; paint(); } return null; }
  };
  const minutes = (c) => { // al cambiar de temporada, si los minutos eran los de otra, cambian con ella
    const s = more.seasons.find((x) => x.n === c.temp), v = by('totalH').value.trim();
    if (v && [more, ...more.seasons].some((x) => String(x.min) === v)) auto.totalH = v;
    fill('totalH', s ? s.min : more.min);
  };
  const DO = {
    off() { curs[org()] = none(); more = null; state = ''; },
    close() { list = null; state = ''; },
    all() { all = true; },
    foto() { box.querySelector('[data-fi-file]').click(); },
    // Un enlace: pone el tipo (si es nuevo), los datos que falten y el cartel
    async url(b, me) {
      const here = () => me === turn && form.isConnected, u = m_utils.linkOf((/https?:\/\/\S+/i.exec(link) || [link.trim()])[0]); open = true;
      if (!u) { state = link.trim() ? 'direccion' : 'sinurl'; return; }
      state = 'url'; list = null; paint();
      let f; try { f = await fromLink(u, kind()); } catch (e) {
        if (!here()) return; state = WHY[e.message] ? e.message : 'fail';
        if (e.q && org() !== 'ol') { const l = await find(kind(), e.q).catch(() => []); if (here() && l.length) { list = l; all = false; from = u; } }
        return;
      }
      if (!here()) return;
      if (!f.type && !f.title && !f.img) { state = 'nada'; return; }
      const t = f.type === 'serie' || f.type === 'peli' ? (kind() === 'anime' || (f.jp && !m) ? 'anime' : f.type) : f.type;
      if (t && t !== kind()) {
        if (m && orgOf(t) !== org()) { state = ''; m_ui.toast(`Ese enlace es de ${{ libro: 'un libro', juego: 'un videojuego' }[t] || 'una serie o película'}: apúntalo aparte.`); return; }
        if (!m) { form.querySelector(`[name=type][value=${t}]`).checked = true; was = t; form.dispatchEvent(new Event('change')); }
      }
      const o = org(), old = curs[o], c = curs[o] = f.id ? { ...none(), cover: f.cover || old.cover, src: f.id, fd: m_utils.today() } : { ...old };
      c.year = f.id ? f.year : c.year || f.year; c.author = f.id ? f.author : c.author || f.author; c.web = u; if (f.cover) c.cover = f.cover;
      if (f.title) title(f.title, true);
      more = { ...f, id: c.src };
      if (o === 'ol') { fill('author', f.author); fill('totalP', f.pages); } else if (o === 'rw') fill('totalG', f.horas); else { if (f.temp && f.seasons.some((s) => s.n === f.temp)) DO.temp({ dataset: { n: f.temp } }); else minutes(c); genre(f.gen); }
      link = ''; open = false; state = '';
      if (f.img && !f.cover) { if (full()) { state = 'lleno'; return; } state = 'url'; paint(); const s = await photo(f); if (!here()) return; if (s) { c.cover = s; state = ''; } else state = 'sinimg'; }
      paint(); box.scrollIntoView({ block: 'nearest' });
    },
    async more(b, me) { const c = curs[org()], f = await busyMore(c.src, me); if (f) { minutes(c); genre(f.gen); } },
    temp(b) {
      const c = curs.tm, n = +b.dataset.n, s = more.seasons.find((x) => x.n === n);
      c.temp = n; if (!isMine(c.cover)) c.cover = s?.cover || more.cover; title(more.title + (s ? ` · Temporada ${n}` : '')); minutes(c);
    },
    plat(b) {
      const v = b.dataset.v, chip = [...form.querySelectorAll('[name=platform]')].find((x) => x.value === v), casa = form.querySelector('[name=where][value=casa]');
      if (casa) casa.checked = true;
      if (chip) { chip.checked = true; by('platformOther').value = ''; } else by('platformOther').value = v;
      form.dispatchEvent(new Event('change', { bubbles: true })); m_ui.toast(`Plataforma: ${v}.`, { emoji: '📺' });
    },
    async pick(b, me) {
      const f = list[+b.dataset.i], o = org(), web = from; list = null; state = ''; more = null;
      curs[o] = { ...none(), cover: f.cover, year: f.year, author: f.author, src: f.id || '', fd: f.id ? m_utils.today() : '', web };
      title(f.title, true);
      if (o === 'ol') {
        fill('author', f.author); fill('totalP', f.pages); paint(); box.scrollIntoView({ block: 'nearest' });
        const n = await pagesOf(f); if (me === turn && form.isConnected) fill('totalP', n);
        return;
      }
      if (o === 'rw') fill('totalG', f.horas);
      const d = await busyMore(f.id, me); if (!d) return;
      const c = curs[o]; c.author = d.author; if (d.cover) c.cover = d.cover; c.year = d.year || c.year;
      if (o === 'tm') { minutes(c); genre(d.gen); } else fill('totalG', d.horas);
      paint(); box.scrollIntoView({ block: 'nearest' });
    },
    async go(b, me) {
      const o = org(), name = by('title').value.replace(PART, '').trim(), q = (o === 'ol' ? [name, auto.author === by('author').value ? '' : by('author').value.trim()] : [name]).filter(Boolean).join(' ');
      if (/^https?:\/\//i.test(name)) { link = name; by('title').value = ''; return DO.url(b, me); } // un enlace pegado en el título
      all = false; open = false; from = '';
      if (!name) { state = 'empty'; list = null; paint(); by('title').focus(); return; }
      state = 'busy'; list = []; paint();
      try { const r = o === 'ol' ? await search(q) : q.length < 2 ? [] : await find(kind(), q); if (me !== turn || !form.isConnected) return; list = r.length ? r : null; state = r.length ? '' : 'none'; } catch (e) { if (me !== turn || !form.isConnected) return; list = null; state = WHY[e.message] ? e.message : 'fail'; }
    },
  };
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fi]'); if (!b) return;
    const me = ++turn; await DO[b.dataset.fi]?.(b, me);
    if (me === turn && form.isConnected) paint();
  });
  box.addEventListener('input', (e) => { if (e.target.matches('[data-fi-link]')) link = e.target.value; });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-fi-link]')) { e.preventDefault(); box.querySelector('[data-fi="url"]').click(); } });
  box.addEventListener('toggle', (e) => { if (e.target.matches('.fi-url')) open = e.target.open; }, true);
  box.addEventListener('change', async (e) => {
    const file = e.target.matches('[data-fi-file]') && e.target.files[0]; if (!file) return;
    e.stopPropagation(); const me = ++turn, s = full() ? '' : await shrink(file); if (me !== turn || !form.isConnected) return;
    if (s) { curs[org()].cover = s; state = ''; open = false; } else state = full() ? 'lleno' : 'mala';
    paint();
  });
  let was = kind();
  form.addEventListener('change', (e) => { if (e.target.name !== 'type' || kind() === was) return; was = kind(); turn++; list = null; state = ''; paint(); });
  paint();
  return { known: () => !!more && more.id === curs[org()].src, genMine: () => !!marked() && marked() !== autoGen, data: () => { const o = org(), c = curs[o]; return o === 'ol' ? { cover: c.cover, year: c.year, web: c.web } : c.src || c.cover || c.web || m ? { ...c } : {}; } };
}

// TMDB no deja guardar sus datos más de seis meses: a los cinco se vuelven a pedir, y si no se puede, antes de cumplirlos se quitan (vuelven solos)
// También completa el género de lo que se apuntó antes de la V3.5. Cada cosa se intenta una vez por sesión
const tried = new Set(); let renewing = false;
async function renew() {
  if (renewing) return; renewing = true;
  const { store } = m_store, { today, addDays } = m_utils, old = store.all('media', (x) => !tried.has(x.id) && /^tm:/.test(x.src || '') && SRC.test(x.src) && ((x.fd || '') < addDays(today(), -150) || !Array.isArray(x.gen))).slice(0, 25);
  for (const x of old) {
    tried.add(x.id);
    try { const f = await detail(x.src), s = f.seasons.find((t) => t.n === x.temp); if (f.id) store.patch('media', x.id, { ...(isMine(x.cover) ? {} : { cover: s?.cover || f.cover }), year: f.year, author: f.author, ...(x.genMine ? {} : { gen: f.gen }), fd: today() }); } catch { if ((x.cover || x.year) && (x.fd || '') < addDays(today(), -178)) store.patch('media', x.id, { ...(isMine(x.cover) ? {} : { cover: '' }), year: '', author: '', ...(x.genMine ? {} : { gen: null }), fd: '' }); }
  }
  renewing = false;
}
return { cover, byline, isCover, mount, toFicha, credits, about, renew, detail, hm, SRC, GEN, gens, name, withOf };
})();
