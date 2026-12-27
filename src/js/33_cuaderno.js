// ===== Cuaderno de notas (dentro de Bandeja) =====
const m_notes = (() => {
const { store } = m_store;
const { esc, today, fmtShort, norm, uid } = m_utils;
const { reg, openSheet, closeSheet, toast, tabs, field, chips, toggle, empty, download } = m_ui;
const { icon } = m_icons;
const Inbox = m_views_inbox.default, _i = Inbox.render.bind(Inbox);
const nb = { q: '', index: false };
const BT = { mudanza: '📦 Mudanza', viaje: '✈️ Viaje', examen: '📝 Examen importante', descanso: '🛌 Día de descanso' };
const linkify = (t) => esc(t).replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const urlOf = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
const dbLabel = (b) => `${BT[b.type] || '🚫 Bloqueo'}${b.dest ? ` · ${b.dest}` : ''} (${fmtShort(b.from)}${b.to && b.to !== b.from ? `–${fmtShort(b.to)}` : ''})`;
function rels(n) {
  const out = [];
  const p = n.projectId && store.get('projects', n.projectId); if (p) out.push(`<a class="chip" href="#/proyectos/${p.id}">🗂️ ${esc(p.name)}</a>`);
  const g = n.goalId && store.get('goals', n.goalId); if (g) out.push(`<a class="chip" href="#/objetivos">🎯 ${esc(g.title)}</a>`);
  for (const tk of store.all('tasks', (t) => t.id === n.taskId || t.noteIds?.includes(n.id))) out.push(`<button type="button" class="chip" data-act="task.edit" data-id="${tk.id}">✔ ${esc(tk.title)}</button>`);
  const b = n.dblkId && store.get('dayblocks', n.dblkId); if (b) out.push(`<span class="chip">${esc(dbLabel(b))}</span>`);
  return out;
}
const myTags = () => store.settings.noteTags || [];
const tagsOf = (n) => (n?.tags?.length ? n.tags : n?.tag ? [n.tag] : []);
const tagChips = (cur) => chips('tags', [{ v: 'psi', l: '🩺 Para el psicólogo/psiquiatra' }, ...[...new Set([...myTags(), ...cur.filter((t) => t !== 'psi')])].map((t) => ({ v: t, l: esc(t) }))], cur, { multi: true });
const textOf = (n) => [n.tag === 'psi' ? 'psicólogo psiquiatra' : n.tag, n.title, n.body, ...(n.items || []).map((i) => i.t), ...(n.links || [])].join(' ');
function matches(n, q) {
  if (!q) return true; const k = norm(q), relTxt = rels(n).join(' ').replace(/<[^>]+>/g, ' ');
  return norm(`${textOf(n)} ${relTxt}`).includes(k);
}
function noteTxt(n) {
  const L = [n.title || 'Sin título', `Creada: ${new Date(n.createdAt || Date.now()).toISOString().slice(0, 10)}`];
  if (n.remind) L.push(`Revisar el: ${n.remind}`);
  const r = rels(n).map((x) => x.replace(/<[^>]+>/g, '').trim()); if (r.length) L.push(`Relacionada con: ${r.join(' · ')}`);
  L.push('');
  if (n.kind === 'list') (n.items || []).forEach((i) => L.push(`[${i.done ? 'x' : ' '}] ${i.t}`)); else if (n.body) L.push(n.body);
  if ((n.links || []).length) { L.push('', 'Enlaces:'); n.links.forEach((u) => L.push(`- ${urlOf(u)}`)); }
  return L.join('\n');
}
const slug = (t) => (norm(t || 'nota').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'nota').slice(0, 40);
function noteCard(n) {
  const body = n.kind === 'list'
    ? `<div class="list compact">${(n.items || []).map((i, k) => `<label class="row mini"><input type="checkbox" data-change="note.chk" data-id="${n.id}" data-i="${k}" ${i.done ? 'checked' : ''}><span class="row-title ${i.done ? 'is-done' : ''}">${linkify(i.t)}</span></label>`).join('')}</div>`
    : (n.body ? `<p class="small" style="white-space:pre-wrap">${linkify(n.body.length > 260 ? `${n.body.slice(0, 260)}…` : n.body)}</p>` : '');
  const links = (n.links || []).map((u) => `<a class="chip" href="${esc(urlOf(u))}" target="_blank" rel="noopener noreferrer">🔗 ${esc(u.replace(/^https?:\/\//i, '').slice(0, 40))}</a>`).join('');
  const due = n.remind && !n.reviewed ? `<span class="chip ${n.remind <= today() ? 'on' : ''}">🔔 revisar ${fmtShort(n.remind)}</span><button class="btn ghost sm" data-act="note.rev" data-id="${n.id}">✓ Revisada</button>` : '';
  return `<div class="card note-card">
    <div class="row mini"><button class="row-main" data-act="note.edit" data-id="${n.id}"><strong>${n.pinned ? '📌 ' : ''}${n.tag === 'psi' ? '🩺 ' : ''}${n.kind === 'list' ? '☑️' : '📝'} ${esc(n.title || 'Sin título')}</strong></button>
      <button class="icon-btn sm" data-act="note.pin" data-id="${n.id}" aria-label="${n.pinned ? 'Quitar de fijada' : 'Fijar'}" title="${n.pinned ? 'Quitar de fijada' : 'Fijar (solo 1)'}">📌</button>
      <button class="icon-btn sm" data-act="note.dl" data-id="${n.id}" aria-label="Descargar .txt" title="Descargar .txt">⬇️</button></div>
    ${body}<div class="chips">${tagsOf(n).filter((t) => t !== 'psi').map((t) => `<span class="chip">🏷️ ${esc(t)}</span>`).join('')}${n.shareId && n.tag !== 'psi' ? '<span class="chip">Compartida</span>' : ''}${links}${rels(n).join('')}${due}</div></div>`;
}
function notebook() {
  const all = store.all('notes'), keys = (n) => (tagsOf(n).length ? tagsOf(n) : ['-']), cats = [...new Set(all.flatMap(keys))];
  const sel = (nb.sel || []).filter((c) => cats.includes(c)); nb.sel = sel;
  const list = all.filter((n) => matches(n, nb.q) && (!sel.length || keys(n).some((c) => sel.includes(c))));
  const catName = (c) => (c === '-' ? 'Sin categoría' : c === 'psi' ? '🩺 Psicólogo' : esc(c));
  const catBtn = (c, label, on) => `<button type="button" class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-cat="${esc(c)}" onclick="__noteCat(this.dataset.cat)">${label}</button>`;
  const hasCats = cats.some((c) => c !== '-'), home = hasCats && !sel.length && !nb.all && !nb.q && !nb.index;
  const catBar = !hasCats ? '' : home ? `<p class="label">Elige una o varias categorías</p><div class="sp-cats">${cats.map((c) => catBtn(c, `${catName(c)} <b>${all.filter((n) => keys(n).includes(c)).length}</b>`, false)).join('')}</div>${catBtn('*', 'Ver todas las notas', false)}`
    : `<div class="chips">${catBtn('', '← Categorías', false)}${cats.map((c) => catBtn(c, catName(c), sel.includes(c))).join('')}${catBtn('*', 'Ver todas', !sel.length)}</div>`;
  const head = `<header class="page-head"><div><p class="eyebrow">${globalThis.__space() ? 'Lo que vas descubriendo' : 'Captura rápida'}</p><h1>${icon('cuaderno')} ${globalThis.__space() ? 'Bitácora de a bordo' : 'Cuaderno'}</h1></div></header>`;
  const tb = '' && tabs([{ id: 'tareas', label: '📥 Tareas' }, { id: 'cuaderno', label: '📓 Cuaderno' }], 'cuaderno', 'inbox.tab');
  const bar = `<div class="quick-row"><button class="btn primary sm" data-act="note.new">+ Nota</button><button class="chip-btn ${nb.index ? 'on' : ''}" data-act="note.index">Índice</button><button class="btn ghost sm" data-act="note.dlAll" ${all.length ? '' : 'disabled'}>⬇️ Todas (.txt)</button></div>
    <div class="field"><input id="note-q" type="search" placeholder="Buscar en todo el cuaderno…" value="${esc(nb.q)}" aria-label="Buscar en el cuaderno" oninput="globalThis.__noteQ(this.value)"></div>`;
  let body;
  if (!all.length) body = empty(globalThis.__space() ? '🔭' : '📓', globalThis.__space() ? 'La bitácora está en blanco. Anota lo que quieras, sin orden ni prisa.' : 'Tu cuaderno está vacío. Apunta ideas, listas, enlaces… sin orden ni prisa.', '<button class="btn primary" data-act="note.new">+ Nota</button>');
  else if (home) body = '';
  else if (!list.length) body = '<p class="muted">Nada coincide con esa búsqueda.</p>';
  else if (nb.index) body = `<div class="nbk nbk-index"><h3>Índice</h3><ol>${[...list].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'es')).map((n) => `<li><button type="button" data-act="note.edit" data-id="${n.id}"><span>${n.pinned ? '📌 ' : ''}${n.tag === 'psi' ? '🩺 ' : ''}${esc(n.title || 'Sin título')}</span>${n.tag && n.tag !== 'psi' ? `<small>${esc(n.tag)}</small>` : ''}</button></li>`).join('')}</ol></div>`;
  else body = `<div class="list cards">${[...list].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.updatedAt || 0) - (a.updatedAt || 0)).map(noteCard).join('')}</div>`;
  return globalThis.__space() ? `<div class="sp-log">${head}${tb}${bar}${catBar}${body}</div>` : `${head}${tb}${bar}${catBar}${body}`;
}
globalThis.__noteCat = (c) => { const sel = nb.sel || []; nb.all = c === '*'; nb.sel = !c || c === '*' ? [] : sel.includes(c) ? sel.filter((x) => x !== c) : [...sel, c]; if (!c) { nb.index = false; nb.q = ''; } store.emit({ ui: true }); };
globalThis.__noteQ = (v) => { nb.q = v; store.emit({ ui: true }); };
Inbox.render = function (r) {
  if (r.params[0] === 'cuaderno') return notebook();
  return _i(r);
};
function noteEditor(n = null) {
  const isNew = !n, v = n || { title: '', kind: 'text', body: '', items: [], links: [], remind: '' };
  const text = v.kind === 'list' ? (v.items || []).map((i) => i.t).join('\n') : (v.body || '');
  const sel = (name, list, cur, lab) => `<select name="${name}"><option value="">— ninguno —</option>${list.map((x) => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(lab(x))}</option>`).join('')}</select>`;
  openSheet({
    title: isNew ? 'Nueva nota' : 'Editar nota',
    body: `${field('Título', `<input name="title" value="${esc(v.title)}" placeholder="Ej.: ideas para el viaje" ${isNew ? 'autofocus' : ''}>`)}
      ${field('Tipo', chips('kind', [{ v: 'text', l: '📝 Texto' }, { v: 'list', l: '☑️ Lista' }], v.kind))}
      ${field('Contenido', `<textarea name="body" rows="6" placeholder="Texto libre, o en una lista una línea por elemento">${esc(text)}</textarea>`, 'En las listas podrás marcar cada elemento desde el cuaderno.')}
      ${field('Enlaces (uno por línea)', `<textarea name="links" rows="2" placeholder="https://…">${esc((v.links || []).join('\n'))}</textarea>`)}
      ${field('Revisar esta nota el', `<input type="date" name="remind" value="${esc(v.remind || '')}">`, 'Te aviso ese día para que le eches un vistazo. Opcional.')}
            ${field('Relacionar con proyecto', sel('projectId', store.all('projects'), v.projectId, (p) => p.name))}
      ${field('Relacionar con objetivo del año', sel('goalId', store.all('goals'), v.goalId, (g) => `${g.title} (${g.year})`))}
      ${field('Relacionar con un bloqueo de días', sel('dblkId', store.all('dayblocks'), v.dblkId, dbLabel))}
      ${field('Categoría', `${tagChips(tagsOf(v))}<input name="newtag" maxlength="120" placeholder="+ Nuevas, separadas por comas" aria-label="Nuevas categorías" autocomplete="off">`)}
      ${myTags().length ? `<details class="tag-manage"><summary class="small muted">Borrar etiquetas mías</summary><div class="chips">${myTags().map((t) => `<button type="button" class="chip-btn" data-act="note.tagDel" data-v="${esc(t)}">${esc(t)} ✕</button>`).join('')}</div></details>` : ''}
      ${m_share.shareField(v.shareId, v.tag === 'psi')}
      ${toggle('pinned', '📌 Fijar esta nota (solo se puede fijar 1)', !!v.pinned)}`,
    footer: isNew ? '' : '<button type="button" class="btn ghost" data-act="note.dlOne">⬇️ .txt</button><button type="button" class="btn ghost danger-text" data-act="note.del">Borrar</button>',
    onAction(act, el) {
      if (act === 'note.tagDel') {
        const t = el.dataset.v;
        store.setSettings({ noteTags: myTags().filter((x) => x !== t) });
        store.all('notes', (x) => x.tag === t).forEach((x) => store.patch('notes', x.id, { tag: '' }));
        const r = [...document.querySelectorAll('#sheet-root input[name=tag]')].find((i) => i.value === t);
        if (r) { if (r.checked) document.querySelector('#sheet-root input[name=tag][value=""]').checked = true; r.closest('label').remove(); }
        el.remove(); return true;
      }
      if (act === 'note.del') { const snap = store.snapshot('notes', n.id); store.del('notes', n.id); closeSheet(); toast('Nota borrada.', { undo: () => store.restore('notes', snap) }); return true; }
      if (act === 'note.dlOne') { download(`${slug(n.title)}.txt`, noteTxt(n), 'text/plain;charset=utf-8'); return true; }
      return false;
    },
    onSubmit(o) {
      const lines = String(o.body || '').split(/\r?\n/).map((x) => x.trim());
      const kind = o.kind || 'text';
      const items = kind === 'list' ? lines.filter(Boolean).map((t) => ({ t, done: !!(n?.items || []).find((i) => i.t === t)?.done })) : [];
      const links = String(o.links || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
      if (!String(o.title || '').trim() && !lines.some(Boolean) && !links.length) return false;
      if (o.pinned) store.all('notes', (x) => x.pinned && x.id !== n?.id).forEach((x) => store.patch('notes', x.id, { pinned: false }));
      const tags = [].concat(o.tags || o['tags[]'] || []).filter(Boolean);
      for (const nt of String(o.newtag || '').split(',').map((x) => x.trim()).filter(Boolean)) {
        const same = nt === 'psi' ? 'psi' : [...myTags(), ...tags].find((t) => norm(t) === norm(nt));
        if (!tags.includes(same || nt)) tags.push(same || nt);
        if (!same) store.setSettings({ noteTags: [...myTags(), nt] });
      }
      o.tags = tags; o.tag = tags.includes('psi') ? 'psi' : tags[0] || '';
      store.put('notes', { ...(n || {}), tags: o.tags, shareId: o.tag === 'psi' ? '' : (o.shareId ?? n?.shareId ?? ''), createdAt: n?.createdAt || Date.now(), updatedAt: Date.now(), title: String(o.title || '').trim(), kind, body: kind === 'text' ? String(o.body || '').trim() : '', items, links, remind: o.remind || '', reviewed: o.remind && o.remind === n?.remind ? !!n?.reviewed : false, taskId: n?.taskId || '', projectId: o.projectId || '', goalId: o.goalId || '', dblkId: o.dblkId || '', pinned: !!o.pinned, tag: o.tag || '', shared: !!o.shared });
    },
  });
  document.querySelector('#sheet-root .sheet')?.classList.add('nb-sheet');
}
reg({
  'inbox.tab'(el) { location.hash = el.dataset.v === 'cuaderno' ? '#/bandeja/cuaderno' : '#/bandeja'; },
  'note.new'() { noteEditor(); },
  'note.edit'(el) { noteEditor(store.get('notes', el.dataset.id)); },
  'note.index'() { nb.index = !nb.index; store.emit({ ui: true }); },
  'note.pin'(el) { const n = store.get('notes', el.dataset.id); if (!n) return; if (!n.pinned) store.all('notes', (x) => x.pinned).forEach((x) => store.patch('notes', x.id, { pinned: false })); store.patch('notes', n.id, { pinned: !n.pinned }); },
  'note.rev'(el) { store.patch('notes', el.dataset.id, { reviewed: true }); toast('Revisada. Gracias por pasarte por ella.', { emoji: '✓' }); },
  'note.dl'(el) { const n = store.get('notes', el.dataset.id); if (n) download(`${slug(n.title)}.txt`, noteTxt(n), 'text/plain;charset=utf-8'); },
  'note.dlAll'() { const all = store.all('notes').sort((a, b) => (a.title || '').localeCompare(b.title || '', 'es')); if (!all.length) return; download('cuaderno-de-notas.txt', all.map(noteTxt).join('\n\n=============================\n\n'), 'text/plain;charset=utf-8'); toast('Cuaderno descargado.', { emoji: '⬇️' }); },
});
m_ui.regChange({ 'note.chk'(el) { const n = store.get('notes', el.dataset.id); if (!n) return; const items = n.items.map((x, k) => (k === Number(el.dataset.i) ? { ...x, done: el.checked } : x)); store.patch('notes', n.id, { items }); } });
return {};
})();

