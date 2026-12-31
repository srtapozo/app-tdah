// ===== Cuadernos: cuaderno → apartados → notas (dentro de Bandeja) =====
// Un «libro» (b) es un cuaderno mío (src '') o algo que me comparten (src = espacio): un cuaderno, un apartado o notas sueltas.
const m_notes = (() => {
const { store } = m_store;
const { esc, today, fmtShort, norm, uid, plural } = m_utils;
const { reg, regChange, regSubmit, actions, openSheet, closeSheet, toast, field, chips, toggle, empty, download } = m_ui;
const { icon, svg } = m_icons;
const Inbox = m_views_inbox.default, _i = Inbox.render.bind(Inbox);
const nb = { q: '', tag: '' };
const BT = { mudanza: '📦 Mudanza', viaje: '✈️ Viaje', examen: '📝 Examen importante', descanso: '🛌 Día de descanso' };
const COLORS = [['hoja', 'Verde'], ['cielo', 'Azul'], ['lila', 'Lila'], ['rosa', 'Rosa'], ['teja', 'Teja'], ['miel', 'Miel']];
const linkify = (t) => esc(t).replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const urlOf = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
const dbLabel = (b) => `${BT[b.type] || '🚫 Bloqueo'}${b.dest ? ` · ${b.dest}` : ''} (${fmtShort(b.from)}${b.to && b.to !== b.from ? `–${fmtShort(b.to)}` : ''})`;
const slug = (t) => (norm(t || 'nota').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'nota').slice(0, 40);
const isPsi = (n) => n?.tag === 'psi' || !!n?.tags?.includes('psi');
const other = (r) => !!r?.bid && r.bid !== store.settings.pid; // lo creó otra persona

// ---------- Dónde está cada nota ----------
// «Mis notas» existe siempre: ahí van las notas sin cuaderno. Solo se guarda como cuaderno cuando se cambia o se comparte.
const MAIN = 'mis-notas';
const mainRec = () => store.get('notebooks', store.settings.nbMain);
const mainId = () => mainRec()?.id || MAIN;
function keepMain() {
  if (mainRec()) return mainId();
  const r = store.put('notebooks', { name: 'Mis notas', color: 'hoja', shareId: '', order: 1 });
  store.setSettings({ nbMain: r.id });
  return r.id;
}
const nbIdOf = (n) => (n.nbId && store.get('notebooks', n.nbId) ? n.nbId : n.nbId && other(n) ? '' : mainId());
const secIdOf = (n) => { const s = n.secId && store.get('sections', n.secId); return s && s.nbId === n.nbId ? s.id : ''; };
const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name), 'es');
function sharedBooks(sp) {
  const src = sp.sid, can = sp.role === 'editor', nbs = m_share.seen(src, 'notebooks'), has = new Set(nbs.map((x) => x.id));
  const lone = m_share.seen(src, 'sections').filter((s) => !has.has(s.nbId)), ids = new Set(lone.map((s) => s.id));
  const out = nbs.sort(byOrder).map((r) => ({ ref: `${src}~${r.id}`, src, can, kind: 'nb', id: r.id, rec: r, name: r.name === 'Mis notas' ? `Notas de ${m_share.whoOf(src)}` : r.name }));
  lone.sort(byOrder).forEach((s) => out.push({ ref: `${src}~s~${s.id}`, src, can, kind: 'sec', id: s.nbId, sec: s.id, rec: s, name: s.name }));
  if (m_share.seen(src, 'notes').some((n) => !has.has(n.nbId) && !ids.has(n.secId))) out.push({ ref: `${src}~`, src, can, kind: 'loose', id: '', rec: {}, name: 'Notas sueltas', has, ids });
  return out;
}
function books() {
  const mine = store.all('notebooks').sort((a, b) => Number(b.id === mainId()) - Number(a.id === mainId()) || byOrder(a, b)), notes = store.all('notes');
  if (!mainRec() && (!mine.length || notes.some((n) => nbIdOf(n) === MAIN))) mine.unshift({ id: MAIN, name: 'Mis notas', color: 'hoja' });
  const out = mine.map((r) => ({ ref: r.id, src: '', can: true, kind: 'nb', id: r.id, rec: r, name: r.name }));
  // Apartados y notas sueltas que otra persona comparte conmigo y ya viven en mis datos
  store.all('sections', (s) => !store.get('notebooks', s.nbId)).forEach((s) => out.push({ ref: `~s~${s.id}`, src: '', can: true, kind: 'sec', id: s.nbId, sec: s.id, rec: s, name: s.name }));
  if (notes.some((n) => !nbIdOf(n) && !secIdOf(n))) out.push({ ref: '~', src: '', can: true, kind: 'loose', id: '', rec: { bid: '-' }, name: 'Notas sueltas' });
  return out.concat(m_share.guests().flatMap(sharedBooks));
}
const listIn = (b, coll) => (b.src ? m_share.seen(b.src, coll) : store.all(coll));
const secsOf = (b) => (b.kind === 'nb' ? listIn(b, 'sections').filter((s) => s.nbId === b.id).sort(byOrder) : []);
function notesOf(b) {
  const l = listIn(b, 'notes');
  if (b.kind === 'sec') return l.filter((n) => n.secId === b.sec);
  if (b.kind === 'loose') return l.filter((n) => (b.src ? !b.has.has(n.nbId) && !b.ids.has(n.secId) : !nbIdOf(n) && !secIdOf(n)));
  return l.filter((n) => (b.src ? n.nbId : nbIdOf(n)) === b.id);
}
const bookOf = (ref) => { const id = ref === MAIN ? mainId() : ref; return books().find((b) => b.ref === id); };
const allNotes = () => books().flatMap((b) => notesOf(b).map((n) => ({ n, b })));
const findNote = (id, src) => allNotes().find((x) => x.n.id === id && (src === undefined || x.b.src === src));
const secName = (b, n) => secsOf(b).find((s) => s.id === n.secId)?.name || '';
const bookHref = (b) => `#/bandeja/cuaderno/${b.ref}`;
const noteHref = (b, n) => `${bookHref(b)}/${n.id}`;
const hrefById = (id, src) => { const x = findNote(id, src); return x ? noteHref(x.b, x.n) : ''; };
const write = (b, coll, r) => { if (b.src) { const id = r.id || uid(); m_share.edit(b.src, coll, id, r); return { ...r, id }; } return store.put(coll, r); };
const erase = (b, coll, id) => (b.src ? m_share.edit(b.src, coll, id, { deleted: true }) : store.del(coll, id));
// Al compartir (o dejar de hacerlo) un cuaderno o un apartado, lo de dentro también cambia para la otra persona
function touch(coll, id) {
  const into = (n) => (coll === 'sections' ? secIdOf(n) === id : nbIdOf(n) === id);
  if (coll === 'notebooks') store.all('sections', (s) => s.nbId === id).forEach((s) => store.patch('sections', s.id, {}));
  store.all('notes', into).forEach((n) => store.patch('notes', n.id, {}));
}
function setShare(coll, id, sid) {
  const real = coll === 'notebooks' && id === MAIN ? keepMain() : id;
  if ((store.get(coll, real)?.shareId || '') === sid) return;
  store.patch(coll, real, { shareId: sid });
  if (coll !== 'notes') touch(coll, real);
  toast(sid ? `Compartido con ${m_share.whoOf(sid)}.` : 'Ya solo lo ves tú.', { emoji: sid ? '🤝' : '' });
}

// ---------- Piezas ----------
function rels(n) {
  const out = [];
  const p = n.projectId && store.get('projects', n.projectId); if (p) out.push(`<a class="chip" href="#/proyectos/${p.id}"><span>${esc(p.name)}</span></a>`);
  const g = n.goalId && store.get('goals', n.goalId); if (g) out.push(`<a class="chip" href="#/objetivos"><span>${esc(g.title)}</span></a>`);
  for (const tk of store.all('tasks', (t) => t.id === n.taskId || t.noteIds?.includes(n.id))) out.push(`<button type="button" class="chip" data-act="task.edit" data-id="${tk.id}"><span>✔ ${esc(tk.title)}</span></button>`);
  const b = n.dblkId && store.get('dayblocks', n.dblkId); if (b) out.push(`<span class="chip"><span>${esc(dbLabel(b))}</span></span>`);
  return out;
}
const plainRels = (n) => rels(n).map((x) => x.replace(/<[^>]+>/g, '').trim());
const myTags = () => store.settings.noteTags || [];
const tagsOf = (n) => (n?.tags?.length ? n.tags : n?.tag ? [n.tag] : []);
const tagName = (t) => (t === 'psi' ? 'Para el psicólogo/psiquiatra' : t);
const tagChips = (cur) => chips('tags', [{ v: 'psi', l: '🩺 Para el psicólogo/psiquiatra' }, ...[...new Set([...myTags(), ...cur.filter((t) => t !== 'psi')])].map((t) => ({ v: t, l: esc(t) }))], cur, { multi: true });
const textOf = ({ n, b }) => [isPsi(n) ? 'psicólogo psiquiatra' : '', ...tagsOf(n), n.title, n.body, ...(n.items || []).map((i) => i.t), ...(n.links || []), b.name, secName(b, n), ...(b.src ? [] : plainRels(n))].join(' ');
function noteTxt(n, path = '') {
  const L = [n.title || 'Sin título', ...(path ? [`En: ${path}`] : []), ...(n.createdAt ? [`Creada: ${new Date(n.createdAt).toISOString().slice(0, 10)}`] : [])];
  if (n.remind) L.push(`Revisar el: ${n.remind}`);
  const r = plainRels(n); if (r.length) L.push(`Relacionada con: ${r.join(' · ')}`);
  L.push('');
  if (n.kind === 'list') (n.items || []).forEach((i) => L.push(`[${i.done ? 'x' : ' '}] ${i.t}`)); else if (n.body) L.push(n.body);
  if ((n.links || []).length) { L.push('', 'Enlaces:'); n.links.forEach((u) => L.push(`- ${urlOf(u)}`)); }
  return L.join('\n');
}
const pathOf = (b, n) => [b.name, secName(b, n)].filter(Boolean).join(' › ');
const saveTxt = (name, list) => download(`${slug(name)}.txt`, list.map(({ n, b }) => noteTxt(n, pathOf(b, n))).join('\n\n=============================\n\n'), 'text/plain;charset=utf-8');
const peek = (n) => (n.kind === 'list' ? (n.items?.length ? `${n.items.filter((i) => i.done).length} de ${n.items.length} hechas` : 'Lista por empezar') : String(n.body || (n.links || [])[0] || '').replace(/\s+/g, ' ').slice(0, 80));
const byRecent = (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.updatedAt || 0) - (a.updatedAt || 0);
const seenBy = (coll, r) => m_share.whoSees(coll, r);
const noteRow = ({ n, b }, path) => `<a class="row nt-row" href="${noteHref(b, n)}"><span class="nt-ico">${svg(n.kind === 'list' ? 'list' : 'notes')}</span><span class="row-main"><span class="row-title">${esc(n.title || peek(n) || 'Sin título')}</span><span class="row-meta">${esc(path ? `${pathOf(b, n)}${b.src ? ` · ${m_share.whoOf(b.src)}` : ''}` : n.title ? peek(n) : '')}</span></span>${n.pinned ? `<span class="nt-mark" title="Fijada">${svg('star')}</span>` : ''}${isPsi(n) ? '<span class="nt-mark">Privada</span>' : n.shareId && !b.src ? `<span class="nt-mark" title="Compartida">${svg('send')}</span>` : ''}</a>`;
const wrap = (html) => (globalThis.__space() ? `<div class="sp-log">${html}</div>` : html);
const moreBtn = (act, data, label) => `<button type="button" class="icon-btn" data-act="${act}" ${data} aria-label="${esc(label)}">${svg('more')}</button>`;

// ---------- Pantalla 1: la estantería ----------
function bookCard(b) {
  const n = notesOf(b).length, s = secsOf(b).length;
  const who = b.src ? `De ${m_share.whoOf(b.src)}` : other(b.rec) && b.rec.by ? `De ${b.rec.by}` : b.kind !== 'loose' && b.rec.shareId ? `Con ${m_share.whoOf(b.rec.shareId)}` : '';
  return `<a class="bk c-${b.rec.color || (b.kind === 'nb' ? 'hoja' : 'miel')}" href="${bookHref(b)}"><span class="bk-cover"><strong>${esc(b.name)}</strong></span><small>${[s ? plural(s, 'apartado', 'apartados') : '', plural(n, 'nota', 'notas')].filter(Boolean).join(' · ')}</small>${who ? `<small class="bk-who">${svg('send')} ${esc(who)}</small>` : ''}</a>`;
}
function shelf() {
  const list = books(), all = allNotes(), tags = [...new Set(all.flatMap(({ n }) => tagsOf(n)))];
  if (nb.tag && !tags.includes(nb.tag)) nb.tag = '';
  const grid = (l) => `<div class="bk-grid">${l.map(bookCard).join('')}</div>`;
  const theirs = (b) => !!b.src || other(b.rec);
  const head = `<header class="page-head"><div><h1>${icon('cuaderno')} Cuadernos</h1></div><button class="btn primary sm" data-act="bk.new">+ Cuaderno</button></header>`;
  if (!all.length && !store.count('notebooks') && list.length < 2) return wrap(`${head}${empty('📓', globalThis.__space() ? 'La bitácora está en blanco. Crea un cuaderno, divídelo en apartados y anota lo que quieras.' : 'Crea un cuaderno con el nombre que quieras, divídelo en apartados y guarda dentro tus notas.', '<div class="stack"><button class="btn primary" data-act="bk.new">Crear mi primer cuaderno</button><button class="btn soft" data-act="note.new">Escribir una nota suelta</button></div>')}`);
  const find = `<div class="field"><input id="note-q" type="search" placeholder="Buscar en todas las notas…" value="${esc(nb.q)}" aria-label="Buscar en todas las notas" oninput="globalThis.__noteQ(this.value)"></div>
    ${tags.length ? `<div class="chips bk-tags">${tags.map((t) => `<button type="button" class="chip-btn ${nb.tag === t ? 'on' : ''}" aria-pressed="${nb.tag === t}" data-act="bk.tag" data-v="${esc(t)}">${esc(tagName(t))}</button>`).join('')}</div>` : ''}`;
  if (nb.q || nb.tag) {
    const hit = all.filter((x) => (!nb.tag || tagsOf(x.n).includes(nb.tag)) && (!nb.q || norm(textOf(x)).includes(norm(nb.q)))).sort((a, b) => byRecent(a.n, b.n));
    return wrap(`${head}${find}${hit.length ? `<div class="list">${hit.map((x) => noteRow(x, true)).join('')}</div>` : '<p class="card">Nada coincide con esa búsqueda. Prueba con otra palabra.</p>'}`);
  }
  const mine = list.filter((b) => !theirs(b)), shared = list.filter(theirs);
  const due = all.filter(({ n }) => n.remind && !n.reviewed && n.remind <= today()), pin = all.filter(({ n }) => n.pinned);
  const sec = (t, body) => `<section class="block"><h3 class="section-title">${t}</h3>${body}</section>`;
  return wrap(`${head}${find}
    ${due.length ? sec('Para revisar hoy', `<div class="list">${due.map((x) => noteRow(x, true)).join('')}</div>`) : ''}
    ${pin.length ? sec('Fijada', `<div class="list">${pin.map((x) => noteRow(x, true)).join('')}</div>`) : ''}
    ${shared.length || due.length || pin.length ? sec('Mis cuadernos', grid(mine)) : grid(mine)}
    ${shared.length ? sec('Compartidos conmigo', grid(shared)) : ''}
    ${all.length ? '<div class="stack"><button class="btn ghost" data-act="note.dlAll">Descargar todas las notas (.txt)</button></div>' : ''}`);
}

// ---------- Pantalla 2: un cuaderno, con sus apartados ----------
const folded = () => store.getLocal('nbFold', []);
function bookView(b) {
  const secs = secsOf(b), notes = notesOf(b).sort(byRecent), ids = secs.map((s) => s.id), loose = notes.filter((n) => !ids.includes(n.secId)), fold = folded();
  const who = b.src ? [m_share.whoOf(b.src)] : b.kind === 'loose' ? [] : seenBy(b.kind === 'sec' ? 'sections' : 'notebooks', b.rec);
  const add = (sec, l = 'Nota') => (b.can && b.kind !== 'loose' ? `<button type="button" class="bk-add" data-act="note.new" data-b="${b.ref}" data-sec="${sec}">${svg('plus')} ${l}</button>` : '');
  const drag = b.can && b.kind === 'nb' && secs.length;
  const grip = (n) => (drag ? `<div class="nt-drag">${noteRow({ n, b })}<button type="button" class="nt-grip" data-act="bk.grip" data-b="${b.ref}" data-id="${n.id}" aria-label="Arrastrar a otro apartado">⠿</button></div>` : noteRow({ n, b }));
  const rows = (l) => (l.length ? `<div class="list">${l.map(grip).join('')}</div>` : '');
  const part = (s) => {
    const l = notes.filter((n) => n.secId === s.id), shut = fold.includes(s.id);
    return `<section class="bk-sec" data-sec="${s.id}"><header><button type="button" class="bk-sec-t" data-act="bk.fold" data-id="${s.id}" aria-expanded="${!shut}">${svg('right')}<strong>${esc(s.name)}</strong><small>${l.length}</small>${s.shareId && !b.src ? `<span class="nt-mark" title="Compartido">${svg('send')}</span>` : ''}</button>${b.can ? moreBtn('bk.secMenu', `data-b="${b.ref}" data-id="${s.id}"`, `Opciones de ${s.name}`) : ''}</header>${shut ? '' : `${rows(l)}${add(s.id)}`}</section>`;
  };
  const sum = [secs.length ? plural(secs.length, 'apartado', 'apartados') : '', plural(notes.length, 'nota', 'notas'), who.length ? `${b.src ? 'De' : 'Con'} ${who.join(' y ')}` : '', b.src && !b.can ? 'Solo lectura' : ''].filter(Boolean).join(' · ');
  return wrap(`<header class="page-head"><div><h1>${esc(b.name)}</h1><p class="h-plain">${esc(sum)}</p></div>${b.kind === 'loose' ? '' : moreBtn('bk.menu', `data-b="${b.ref}"`, `Opciones de ${b.name}`)}</header>
    <div class="nbk bk-in c-${b.rec.color || 'hoja'}">
      ${!notes.length && !secs.length ? `<p class="muted">${b.can ? 'Por estrenar. Escribe una nota o divídelo en apartados.' : 'Todavía no hay notas.'}</p>` : ''}
      ${secs.length && (loose.length || b.can) ? `<section class="bk-sec" data-sec=""><header><p class="bk-sec-t"><strong>Sin apartado</strong><small>${loose.length}</small></p></header>${rows(loose)}${add('')}</section>` : secs.length ? '' : `${rows(loose)}${add('')}`}
      ${secs.map(part).join('')}</div>
    ${b.can && b.kind === 'nb' ? `<button type="button" class="btn soft wide" data-act="bk.secNew" data-b="${b.ref}">${svg('plus')} Apartado</button>` : ''}`);
}

// ---------- Pantalla 3: una nota ----------
reg({ async 'note.copy'(el) {
  const t = el.dataset.t;
  try { await navigator.clipboard.writeText(t); } catch {
    const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select();
    const ok = document.execCommand('copy'); a.remove();
    if (!ok) { toast('No he podido copiar.'); return; }
  }
  toast('Copiado.');
} });
function noteView(b, n) {
  const who = b.src ? [] : seenBy('notes', n), at = `data-b="${b.ref}" data-id="${n.id}"`, off = b.can ? '' : 'disabled';
  const by = other(n) && n.by ? `La escribió ${n.by}` : b.src && b.kind === 'loose' ? `De ${m_share.whoOf(b.src)}` : '';
  const list = n.kind === 'list', due = !b.src && n.remind && !n.reviewed;
  const info = [by, who.length ? `La ve ${who.join(' y ')}` : '', isPsi(n) ? 'Solo la ves tú: esta no se comparte nunca' : '', n.updatedAt ? `Cambiada: ${fmtShort(new Date(n.updatedAt).toLocaleDateString('sv-SE'))}` : ''].filter(Boolean).join(' · ');
  const tags = b.src ? [] : [...tagsOf(n).map((t) => `<span class="chip"><span>${esc(tagName(t))}</span></span>`), ...rels(n)];
  const copy = [n.title, list ? (n.items || []).map((i) => `${i.done ? '✓' : '-'} ${i.t}`).join('\n') : n.body, ...(n.links || [])].filter(Boolean).join('\n');
  return wrap(`<header class="page-head"><div><h1>${esc(n.title || 'Sin título')}</h1></div><div class="quick-row"><button type="button" class="btn soft sm" data-act="note.copy" data-t="${esc(copy)}">Copiar</button>${b.can ? `<button type="button" class="icon-btn" data-act="note.edit" ${at} aria-label="Editar">${svg('edit')}</button>` : ''}${moreBtn('note.menu', at, 'Más opciones')}</div></header>
    <p class="bk-path"><a href="${bookHref(b)}">${esc(pathOf(b, n))}</a></p>
    <article class="note-card nt-page">
      ${list ? `<div class="list compact">${(n.items || []).map((i, k) => `<label class="row mini"><input type="checkbox" data-change="note.chk" ${at} data-i="${k}" ${i.done ? 'checked' : ''} ${off}><span class="row-title ${i.done ? 'is-done' : ''}">${linkify(i.t)}</span></label>`).join('')}</div>` : n.body ? `<p class="nt-text">${linkify(n.body)}</p>` : n.links?.length ? '' : '<p class="muted">Está en blanco.</p>'}
      ${(n.links || []).length ? `<div class="chips">${n.links.map((u) => `<a class="chip" href="${esc(urlOf(u))}" target="_blank" rel="noopener noreferrer"><span>${esc(u.replace(/^https?:\/\//i, '').slice(0, 40))}</span></a>`).join('')}</div>` : ''}
    </article>
    ${list && b.can ? `<form class="capture slim" data-submit="note.item" ${at}><input id="nt-item" name="t" maxlength="300" placeholder="Añadir a la lista…" aria-label="Añadir a la lista" autocomplete="off"><button class="btn soft" type="submit">Añadir</button></form>` : ''}
    ${due ? `<div class="hint-card nt-due"><span>Revisar el ${fmtShort(n.remind)}</span><button class="btn soft sm" data-act="note.rev" data-id="${n.id}">Ya la he revisado</button></div>` : ''}
    ${tags.length ? `<div class="chips">${tags.join('')}</div>` : ''}
    ${info ? `<p class="muted small">${esc(info)}</p>` : ''}
    ${b.can && !list ? `<button type="button" class="btn soft wide" data-act="note.edit" ${at}>Editar</button>` : ''}`);
}
Inbox.render = function (r) {
  if (r.params[0] !== 'cuaderno') return _i(r);
  const b = r.params[1] && bookOf(r.params[1]); if (!b) return shelf();
  const n = r.params[2] && notesOf(b).find((x) => x.id === r.params[2]);
  return n ? noteView(b, n) : bookView(b);
};
globalThis.__noteQ = (v) => { nb.q = v; store.emit({ ui: true }); };

// ---------- Editores ----------
const here = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); // bandeja/cuaderno/<libro>/<nota>
const openBook = () => { const p = here(); return p[0] === 'bandeja' && p[1] === 'cuaderno' && p[2] ? bookOf(p[2]) : null; };
const opts = (list) => `<div class="list">${list.filter(Boolean).map(([act, ico, l, sub, cls]) => `<button type="button" class="row menu-opt ${cls || ''}" data-act="${act}">${svg(ico)}<span class="row-main"><span class="row-title">${l}</span>${sub ? `<span class="row-meta">${esc(sub)}</span>` : ''}</span></button>`).join('')}</div>`;
// Menú «···»: cada opción cierra el menú y hace lo suyo
function menu(title, list) {
  const run = Object.fromEntries(list.filter(Boolean).map((x) => [x[0], x[5]]));
  openSheet({ title, size: 'compact', body: opts(list), onAction(act) { if (!run[act]) return false; closeSheet(); setTimeout(run[act], 60); return true; } });
}
const colorField = (cur) => field('Color', `<div class="bk-colors">${COLORS.map(([k, l]) => `<label class="c-${k}"><input type="radio" name="color" value="${k}" ${k === cur ? 'checked' : ''} aria-label="${l}"><i></i></label>`).join('')}</div>`);
function bookEditor(b = null) {
  const next = COLORS[store.count('notebooks') % COLORS.length][0];
  openSheet({
    title: b ? 'Nombre y color' : 'Cuaderno nuevo', submit: b ? 'Guardar' : 'Crear',
    body: field('Nombre', `<input name="name" maxlength="60" required value="${esc(b?.name || '')}" placeholder="Ej.: Casa, Ideas, Viajes" ${b ? '' : 'autofocus'}>`) + (b?.kind === 'sec' ? '' : colorField(b?.rec.color || next)) + (b ? '' : m_share.shareField('')),
    onSubmit(o) {
      const name = String(o.name || '').trim(); if (!name) return false;
      if (b?.kind === 'sec') { write(b, 'sections', { ...b.rec, name }); return; }
      if (b) { const id = b.id === MAIN ? keepMain() : b.id; write(b, 'notebooks', { ...(b.id === MAIN ? store.get('notebooks', id) : b.rec), name, color: o.color || 'hoja' }); return; }
      const r = store.put('notebooks', { name, color: o.color || next, shareId: o.shareId || '', order: Date.now() });
      location.hash = `#/bandeja/cuaderno/${r.id}`;
    },
  });
}
function secEditor(b, s = null) {
  openSheet({
    title: s ? 'Nombre del apartado' : 'Apartado nuevo', size: 'compact', submit: s ? 'Guardar' : 'Crear',
    body: field(s ? 'Nombre' : `En «${esc(b.name)}»`, `<input name="name" maxlength="60" required value="${esc(s?.name || '')}" placeholder="Ej.: Recetas de la abuela" autofocus>`),
    onSubmit(o) {
      const name = String(o.name || '').trim(); if (!name) return false;
      if (s) { write(b, 'sections', { ...s, name }); return; }
      const nbId = b.id === MAIN ? keepMain() : b.id;
      write(b, 'sections', { nbId, name, shareId: '', order: Date.now() });
    },
  });
}
function shareSheet(coll, id, name) {
  if (!m_share.targets().length) {
    openSheet({ title: `Compartir «${name}»`, size: 'compact', submit: 'Crear un espacio', body: '<p>Para compartir, crea primero un espacio con la otra persona. Solo se hace una vez.</p>', onSubmit() { setTimeout(() => actions['sh.new']({ dataset: {} }), 80); } });
    return;
  }
  const r = store.get(coll, id) || {}, what = coll === 'notebooks' ? 'Se comparten todos sus apartados y notas, también lo que añadas después.' : coll === 'sections' ? 'Se comparten todas sus notas, también las que añadas después.' : '';
  openSheet({ title: `Compartir «${name}»`, size: 'compact', body: `${m_share.shareField(r.shareId || '')}${what ? `<p class="muted small">${what} Las notas para el psicólogo/psiquiatra no se comparten nunca.</p>` : ''}`, onSubmit(o) { setShare(coll, id, o.shareId || ''); } });
}
function dropBook(b, withNotes) {
  const list = [...notesOf(b).map((n) => ['notes', n.id]), ...secsOf(b).map((s) => ['sections', s.id]), ['notebooks', b.id]], snaps = list.map(([c, id]) => [c, store.snapshot(c, id)]);
  notesOf(b).forEach((n) => (withNotes ? store.del('notes', n.id) : store.patch('notes', n.id, { nbId: '', secId: '' })));
  secsOf(b).forEach((s) => store.del('sections', s.id));
  store.del('notebooks', b.id);
  location.hash = '#/bandeja/cuaderno';
  toast(withNotes ? 'Cuaderno borrado.' : 'Cuaderno borrado. Sus notas están en «Mis notas».', { undo: () => [...snaps].reverse().forEach(([c, s]) => store.restore(c, s)) });
}
function askDrop(b) {
  const n = notesOf(b).length, who = seenBy('notebooks', b.rec);
  if (!n) { dropBook(b, false); return; }
  menu(`Borrar «${b.name}»`, [
    b.id !== mainId() && ['a', 'cuaderno', 'Guardar sus notas', `Pasan a «${mainRec()?.name || 'Mis notas'}»`, '', () => dropBook(b, false)],
    ['b', 'trash', `Borrar también sus ${plural(n, 'nota', 'notas')}`, who.length ? `${who.join(' y ')} también dejará de verlas` : '', 'danger-text', () => dropBook(b, true)],
  ]);
}
// Sitios donde puede ir una nota. Una nota de un espacio ajeno solo se mueve dentro de ese espacio.
function placeField(b, sec, n) {
  const list = books().filter((x) => x.can && x.kind !== 'loose' && (!n || !b?.src || x.src === b.src)), cur = `${b?.ref}|${sec || ''}`;
  const o = (x, s, l) => { const v = `${x.ref}|${s}`; return `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`; };
  const group = (x) => { const ss = secsOf(x), from = x.src ? ` (con ${m_share.whoOf(x.src)})` : ''; return ss.length ? `<optgroup label="${esc(x.name + from)}">${o(x, '', `${x.name}: sin apartado`)}${ss.map((s) => o(x, s.id, `${x.name} › ${s.name}`)).join('')}</optgroup>` : o(x, '', x.name + from); };
  return `<select name="place">${b?.kind === 'loose' ? `<option value="${esc(cur)}" selected>Donde está ahora</option>` : ''}${list.map(group).join('')}</select>`;
}
const placeOf = (v) => { const [ref, sec = ''] = String(v || '').split('|'), b = bookOf(ref); return b ? { b, sec: b.kind === 'sec' ? b.sec : sec } : { b: books().find((x) => x.id === mainId()) || { ref: MAIN, src: '', kind: 'nb', id: MAIN, can: true, rec: {}, name: 'Mis notas' }, sec: '' }; };
// Guarda la nota en su sitio. Si una nota mía pasa a un cuaderno de otra persona, se crea allí y deja de estar en lo mío.
function saveNote(n, from, to, sec, ch) {
  const spot = to.kind === 'loose' ? {} : { nbId: to.id === MAIN ? '' : to.id, secId: sec };
  store.setLocal('nbLast', `${to.ref}|${sec}`, { silent: true });
  if (!to.src) return store.put('notes', { ...(n || {}), ...ch, ...spot });
  const moved = n && !from.src, id = !n || moved ? uid() : n.id;
  m_share.edit(to.src, 'notes', id, { ...(moved ? { title: n.title, kind: n.kind, body: n.body, items: n.items, links: n.links } : n || {}), ...ch, ...spot });
  if (moved) store.del('notes', n.id);
  return { id };
}
const follow = (id, src) => { if (here()[1] === 'cuaderno' && here()[3]) setTimeout(() => { const h = hrefById(id, src); if (h && h !== location.hash) location.hash = h; }, 0); };
function noteEditor(n = null, b = null, sec = '') {
  const isNew = !n, v = n || { title: '', kind: 'text', body: '', items: [], links: [], remind: '' };
  if (isNew && !b) { const last = placeOf(store.getLocal('nbLast', '')), cur = openBook(); if (cur?.can && cur.kind !== 'loose') b = cur; else { b = last.b; sec = last.sec; } }
  const text = v.kind === 'list' ? (v.items || []).map((i) => i.t).join('\n') : (v.body || '');
  const sel = (name, list, cur, lab) => `<select name="${name}"><option value="">Ninguno</option>${list.map((x) => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`;
  const held = !b.src && n ? seenBy('notes', { ...n, shareId: '' }) : [];
  const extra = !!(v.links?.length || tagsOf(v).length || v.remind || v.projectId || v.goalId || v.dblkId);
  openSheet({
    title: isNew ? 'Nota nueva' : 'Editar nota',
    body: `${field('Título', `<input name="title" value="${esc(v.title)}" placeholder="Ej.: ideas para el viaje" ${isNew ? 'autofocus' : ''}>`)}
      ${toggle('isList', 'Lista para marcar', v.kind === 'list')}
      ${field('Contenido', `<textarea name="body" rows="7" placeholder="Escribe libremente. En una lista, una línea por elemento">${esc(text)}</textarea>`)}
      ${field('Dónde se guarda', placeField(b, b.kind === 'sec' ? '' : sec || v.secId, n))}
      <details class="nt-more" ${extra ? 'open' : ''}><summary>Más opciones</summary>
      ${field('Enlaces (uno por línea)', `<textarea name="links" rows="2" placeholder="https://…">${esc((v.links || []).join('\n'))}</textarea>`)}
      <div data-mine ${b.src ? 'hidden' : ''}>
      ${field('Revisar esta nota el', `<input type="date" name="remind" value="${esc(v.remind || '')}">`, 'Te aviso ese día para que le eches un vistazo.')}
      ${field('Categorías', `${tagChips(tagsOf(v))}<input name="newtag" maxlength="120" placeholder="+ Nuevas, separadas por comas" aria-label="Nuevas categorías" autocomplete="off">`)}
      ${myTags().length ? `<details class="tag-manage"><summary class="small muted">Borrar categorías mías</summary><div class="chips">${myTags().map((t) => `<button type="button" class="chip-btn" data-act="note.tagDel" data-v="${esc(t)}">${esc(t)} ✕</button>`).join('')}</div></details>` : ''}
      ${field('Relacionar con proyecto', sel('projectId', store.all('projects'), v.projectId, (p) => p.name))}
      ${field('Relacionar con objetivo del año', sel('goalId', store.all('goals'), v.goalId, (g) => `${g.title} (${g.year})`))}
      ${field('Relacionar con un bloqueo de días', sel('dblkId', store.all('dayblocks'), v.dblkId, dbLabel))}
      ${held.length ? `<p class="muted small">Ya la ve ${esc(held.join(' y '))}: se comparte con su cuaderno o su apartado.</p>` : m_share.shareField(v.shareId, isPsi(v))}
      ${toggle('pinned', 'Fijar esta nota arriba', !!v.pinned, 'Solo una a la vez')}</div></details>
      <p class="muted small" data-theirs hidden>Va a un cuaderno compartido: allí se guardan el título, el texto y los enlaces.</p>`,
    onOpen(form) {
      const p = form.elements.place, draw = () => { const src = placeOf(p.value).b.src; form.querySelector('[data-mine]').hidden = !!src; form.querySelector('[data-theirs]').hidden = !src || !!b.src || isNew; };
      p?.addEventListener('change', draw); draw();
    },
    onAction(act, el) {
      if (act !== 'note.tagDel') return false;
      const t = el.dataset.v;
      store.setSettings({ noteTags: myTags().filter((x) => x !== t) });
      store.all('notes', (x) => tagsOf(x).includes(t)).forEach((x) => { const tags = tagsOf(x).filter((y) => y !== t); store.patch('notes', x.id, { tags, tag: tags[0] || '' }); });
      [...document.querySelectorAll('#sheet-root input[name="tags[]"]')].find((i) => i.value === t)?.closest('label').remove();
      el.remove(); return true;
    },
    onSubmit(o) {
      const lines = String(o.body || '').split(/\r?\n/).map((x) => x.trim()), kind = o.isList ? 'list' : 'text', now = (n && (b.src ? m_share.recOf(b.src, 'notes', n.id) : store.get('notes', n.id))) || n;
      const items = kind === 'list' ? lines.filter(Boolean).map((t) => ({ t, done: !!(now?.items || []).find((i) => i.t === t)?.done })) : [];
      const links = String(o.links || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      if (!String(o.title || '').trim() && !lines.some(Boolean) && !links.length) { toast('Escribe algo, aunque sea una palabra.'); return false; }
      const { b: to, sec: s } = placeOf(o.place), base = { title: String(o.title || '').trim(), kind, body: kind === 'text' ? String(o.body || '').trim() : '', items, links };
      let ch = base;
      if (!to.src) {
        const tags = [].concat(o.tags || []).filter(Boolean);
        for (const nt of String(o.newtag || '').split(',').map((x) => x.trim()).filter(Boolean)) {
          const same = nt === 'psi' ? 'psi' : [...myTags(), ...tags].find((t) => norm(t) === norm(nt));
          if (!tags.includes(same || nt)) tags.push(same || nt);
          if (!same) store.setSettings({ noteTags: [...myTags(), nt] });
        }
        const psi = tags.includes('psi');
        if (o.pinned) store.all('notes', (x) => x.pinned && x.id !== n?.id).forEach((x) => store.patch('notes', x.id, { pinned: false }));
        ch = { ...base, tags, tag: psi ? 'psi' : tags[0] || '', shareId: psi ? '' : (o.shareId ?? n?.shareId ?? ''), remind: o.remind || '', reviewed: o.remind && o.remind === n?.remind ? !!n?.reviewed : false, projectId: o.projectId || '', goalId: o.goalId || '', dblkId: o.dblkId || '', pinned: !!o.pinned };
      } else if (n && !b.src && isPsi(n)) { toast('Las notas para el psicólogo/psiquiatra no se comparten nunca.'); return false; }
      const r = saveNote(now, b, to, s, ch);
      if (isNew) { const cur = openBook(); if (!cur || cur.ref !== to.ref) toast(`Guardada en «${pathOf(to, { secId: s })}».`); } else follow(r.id, to.src);
    },
  });
  document.querySelector('#sheet-root .sheet')?.classList.add('nb-sheet');
}
// Arrastrar una nota por su asa a otro apartado del mismo cuaderno (dedo o ratón)
let dragged = false;
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest?.('.nt-grip'); if (!grip || e.button) return;
  e.preventDefault();
  const row = grip.closest('.nt-drag'), from = row.closest('.bk-sec'), y0 = e.clientY;
  let over = null, y = y0, moving = false, timer = 0;
  const mark = () => {
    const t = document.elementsFromPoint(e.clientX, y).map((el) => el.closest('.bk-sec[data-sec]')).find(Boolean) || null;
    over?.classList.remove('nt-over'); over = t === from ? null : t; over?.classList.add('nt-over');
  };
  const move = (ev) => {
    y = ev.clientY; if (!moving && Math.abs(y - y0) < 6) return;
    if (!moving) { moving = true; row.classList.add('nt-moving'); timer = setInterval(() => { const d = y < 110 ? -12 : y > innerHeight - 130 ? 12 : 0; if (d) { scrollBy(0, d); mark(); } }, 30); }
    row.style.transform = `translateY(${y - y0}px)`; mark();
  };
  const end = (ev) => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    clearInterval(timer); row.classList.remove('nt-moving'); row.style.transform = ''; over?.classList.remove('nt-over');
    if (!moving) return;
    dragged = true; setTimeout(() => { dragged = false; }, 80);
    const x = over && ev.type === 'pointerup' ? at(grip) : null; if (!x) return;
    const sec = over.dataset.sec, name = secsOf(x.b).find((s) => s.id === sec)?.name || 'Sin apartado';
    saveNote(x.n, x.b, x.b, sec, {}); store.emit({ ui: true }); toast(`Ahora está en «${name}».`);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
document.addEventListener('click', (e) => { if (dragged && e.target.closest('.nt-drag')) { e.preventDefault(); e.stopPropagation(); } }, true);
function moveSheet({ n, b }) {
  openSheet({ title: 'Mover la nota', size: 'compact', submit: 'Mover', body: field('A dónde', placeField(b, n.secId, n)),
    onSubmit(o) {
      const { b: to, sec } = placeOf(o.place);
      if (to.src && !b.src && isPsi(n)) { toast('Las notas para el psicólogo/psiquiatra no se comparten nunca.'); return false; }
      const r = saveNote(n, b, to, sec, {}); toast(`Ahora está en «${pathOf(to, { secId: sec })}».`); follow(r.id, to.src);
    } });
}
function dropNote({ n, b }) {
  const back = bookHref(b), who = b.src ? [m_share.whoOf(b.src)] : seenBy('notes', n), snap = b.src ? { ...n } : store.snapshot('notes', n.id);
  erase(b, 'notes', n.id); location.hash = back;
  toast(who.length ? `Nota borrada, también para ${who.join(' y ')}.` : 'Nota borrada.', { undo: () => (b.src ? m_share.edit(b.src, 'notes', n.id, snap) : store.restore('notes', snap)) });
}
function dropSec(b, s) {
  const notes = notesOf(b).filter((n) => n.secId === s.id), snap = b.src ? null : store.snapshot('sections', s.id);
  notes.forEach((n) => write(b, 'notes', { ...n, secId: '' }));
  erase(b, 'sections', s.id);
  toast(notes.length ? 'Apartado borrado. Sus notas siguen en el cuaderno.' : 'Apartado borrado.', { undo: () => { if (b.src) m_share.edit(b.src, 'sections', s.id, s); else store.restore('sections', snap); notes.forEach((n) => write(b, 'notes', { ...n, secId: s.id })); } });
}
const at = (el) => { const b = el.dataset.b ? bookOf(el.dataset.b) : null, n = b ? notesOf(b).find((x) => x.id === el.dataset.id) : null; return n ? { n, b } : el.dataset.id ? findNote(el.dataset.id) : null; };
reg({
  'inbox.tab'(el) { location.hash = el.dataset.v === 'cuaderno' ? '#/bandeja/cuaderno' : '#/bandeja'; },
  'bk.new'() { bookEditor(); },
  'bk.grip'(el) { const x = at(el); if (x) moveSheet(x); },
  'bk.tag'(el) { nb.tag = nb.tag === el.dataset.v ? '' : el.dataset.v; store.emit({ ui: true }); },
  'bk.fold'(el) { const f = folded(), id = el.dataset.id; store.setLocal('nbFold', f.includes(id) ? f.filter((x) => x !== id) : [...f, id]); },
  'bk.secNew'(el) { const b = bookOf(el.dataset.b); if (b) secEditor(b); },
  'bk.menu'(el) {
    const b = bookOf(el.dataset.b); if (!b) return;
    const theirs = b.src || other(b.rec), coll = b.kind === 'sec' ? 'sections' : 'notebooks', id = b.kind === 'sec' ? b.sec : b.id;
    menu(b.name, [
      b.can && ['n', 'edit', b.kind === 'sec' ? 'Cambiar nombre' : 'Nombre y color', '', '', () => bookEditor(b)],
      b.can && b.kind === 'nb' && ['s', 'plus', 'Añadir un apartado', '', '', () => secEditor(b)],
      !theirs && ['c', 'send', 'Compartir', b.rec.shareId ? `Con ${m_share.whoOf(b.rec.shareId)}` : 'El cuaderno entero', '', () => shareSheet(coll, id, b.name)],
      ['d', 'download', 'Descargar (.txt)', '', '', () => saveTxt(b.name, notesOf(b).map((n) => ({ n, b })))],
      !theirs && b.kind === 'nb' && (b.id !== MAIN) && ['x', 'trash', 'Borrar', '', 'danger-text', () => askDrop(b)],
    ]);
  },
  'bk.secMenu'(el) {
    const b = bookOf(el.dataset.b), secs = b ? secsOf(b) : [], i = secs.findIndex((s) => s.id === el.dataset.id), s = secs[i]; if (!s) return;
    const swap = (o) => { const a = secs.map((x) => x.id); [a[i], a[i + o]] = [a[i + o], a[i]]; a.forEach((id, k) => { const x = secs.find((y) => y.id === id); if (x.order !== k + 1) write(b, 'sections', { ...x, order: k + 1 }); }); };
    const inBook = !b.src && b.rec.shareId;
    menu(s.name, [
      ['w', 'notes', 'Añadir una nota aquí', '', '', () => noteEditor(null, b, s.id)],
      ['n', 'edit', 'Cambiar nombre', '', '', () => secEditor(b, s)],
      !b.src && !other(s) && !inBook && ['c', 'send', 'Compartir', s.shareId ? `Con ${m_share.whoOf(s.shareId)}` : 'Solo este apartado', '', () => shareSheet('sections', s.id, s.name)],
      i > 0 && ['u', 'left', 'Subir', '', 'is-up', () => swap(-1)],
      i < secs.length - 1 && ['v', 'left', 'Bajar', '', 'is-down', () => swap(1)],
      ['x', 'trash', 'Borrar el apartado', 'Sus notas se quedan en el cuaderno', 'danger-text', () => dropSec(b, s)],
    ]);
  },
  'note.new'(el) { const b = el?.dataset?.b ? bookOf(el.dataset.b) : null; noteEditor(null, b, el?.dataset?.sec || ''); },
  'note.edit'(el) { const x = at(el); if (x) noteEditor(x.n, x.b, x.n.secId); },
  'note.menu'(el) {
    const x = at(el); if (!x) return;
    const { n, b } = x, mine = !b.src;
    menu(n.title || 'Nota', [
      b.can && ['m', 'cuaderno', 'Mover a otro sitio', pathOf(b, n), '', () => moveSheet(x)],
      mine && !isPsi(n) && !other(n) && ['c', 'send', 'Compartir', seenBy('notes', n).length ? `La ve ${seenBy('notes', n).join(' y ')}` : 'Solo esta nota', '', () => (seenBy('notes', { ...n, shareId: '' }).length ? toast('Ya se comparte con su cuaderno o su apartado.') : shareSheet('notes', n.id, n.title || 'Nota'))],
      mine && ['p', 'star', n.pinned ? 'Quitar de fijada' : 'Fijar arriba', '', '', () => actions['note.pin']({ dataset: { id: n.id } })],
      ['d', 'download', 'Descargar (.txt)', '', '', () => saveTxt(n.title, [x])],
      b.can && ['x', 'trash', 'Borrar', '', 'danger-text', () => dropNote(x)],
    ]);
  },
  'note.pin'(el) { const n = store.get('notes', el.dataset.id); if (!n) return; if (!n.pinned) store.all('notes', (x) => x.pinned).forEach((x) => store.patch('notes', x.id, { pinned: false })); store.patch('notes', n.id, { pinned: !n.pinned }); },
  'note.rev'(el) { store.patch('notes', el.dataset.id, { reviewed: true }); toast('Revisada. Gracias por pasarte por ella.', { emoji: '✓' }); },
  'note.dlAll'() { const all = allNotes(); if (!all.length) return; saveTxt('mis-cuadernos', all); toast('Notas descargadas.'); },
});
const setItems = (x, items) => write(x.b, 'notes', { ...x.n, items });
regChange({ 'note.chk'(el) { const x = at(el); if (x) setItems(x, x.n.items.map((i, k) => (k === Number(el.dataset.i) ? { ...i, done: el.checked } : i))); } });
regSubmit({ 'note.item'(o, form) { const x = at(form), t = String(o.t || '').trim(); if (!x || !t) return; form.reset(); setItems(x, [...(x.n.items || []), { t, done: false }]); } });
return { nbIdOf, secIdOf, isPsi, other, hrefById, books, bookHref, notesOf, setShare };
})();
