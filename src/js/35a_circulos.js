// ===== V2.55 · CÍRCULOS (dentro de Mi gente) =====
// Familia, amigos de la infancia, trabajo… Una persona puede estar en varios. Son solo míos: no se comparten.
// Cada persona guarda en `circ` los círculos en los que está; el círculo solo tiene nombre y dibujo.
const m_circles = (() => {
const { store } = m_store;
const { esc, uid, norm, plural } = m_utils;
const { reg, openSheet, closeSheet, confirmSheet, toast, field } = m_ui;
const { svg } = m_icons;

const IDEAS = [['👪', 'Familia'], ['🧒', 'Amigos de la infancia'], ['💼', 'Amigos del trabajo'], ['🎓', 'Amigos de clase'], ['🏡', 'Vecindario'], ['🏃', 'Deporte']];
const ICONS = ['👪', '🧒', '💼', '🎓', '🏡', '🏃', '🎲', '🎵', '☕', '💛'];
const clean = (t, n = 40) => String(t || '').trim().replace(/\s+/g, ' ').slice(0, n);
const all = () => store.all('circulos').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const of = (p) => all().filter((c) => p.circ?.includes(c.id));
const members = (id) => m_gente.people().filter((p) => p.circ?.includes(id));
const one = () => globalThis.__name('circulo');
const fem = () => !!globalThis.__greek(); // «polis» es femenino; «círculo», «escuadrón» y «ramo», no

// ---------- Elegir personas, buscando por nombre o por grupo ----------
const pickList = () => m_gente.people();
function picker(list, con = [], { label = '¿Con quién?', groups = true, extra = true } = {}) {
  const gs = groups ? all().filter((c) => list.some((p) => p.circ?.includes(c.id))) : [], key = (p) => norm([p.name, ...of(p).map((c) => c.name)].join(' · '));
  return `<div class="field who" data-who><label>${label}</label>
    ${list.length > 6 || gs.length ? `<input type="search" data-who-q placeholder="${gs.length ? 'Busca un nombre o un grupo' : 'Busca un nombre'}" aria-label="${gs.length ? 'Buscar por nombre o por grupo' : 'Buscar por nombre'}" autocomplete="off">` : ''}
    ${gs.length ? `<div class="chips who-g" role="group" aria-label="Grupos">${gs.map((c) => `<button type="button" class="chip-btn" data-g="${c.id}" data-n="${esc(norm(c.name))}" aria-pressed="false">${esc(c.emoji || '💛')} ${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="chips who-p">${list.map((p) => `<label class="chip" data-n="${esc(key(p))}" data-c="${(p.circ || []).join(' ')}"><input type="checkbox" name="con[]" value="${p.id}" ${con.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('')}</div>` : ''}
    <p class="muted small" data-who-none hidden>Nadie con ese nombre.</p>
    <button type="button" class="btn ghost sm" data-who-all hidden>Marcar a todo el grupo</button>
    ${extra ? `<input name="nuevo" maxlength="40" placeholder="${list.length ? 'O alguien más' : 'Su nombre'}" aria-label="Nombre de otra persona">` : ''}</div>`;
}
// Al tocar un grupo sale solo su gente; quien ya está marcado se sigue viendo siempre
function bind(form, start = '') {
  const box = form.querySelector('[data-who]'); if (!box) return;
  const q = box.querySelector('[data-who-q]'), rows = [...box.querySelectorAll('.who-p .chip')], gs = [...box.querySelectorAll('[data-g]')], allBtn = box.querySelector('[data-who-all]'), none = box.querySelector('[data-who-none]');
  let g = start && gs.some((b) => b.dataset.g === start) ? start : '';
  const inG = (r) => r.dataset.c.split(' ').includes(g), box1 = (r) => r.querySelector('input');
  const draw = () => {
    const t = norm(q?.value || '').trim(); let n = 0;
    for (const r of rows) { const fits = (!g || inG(r)) && (!t || r.dataset.n.includes(t)); r.hidden = !fits && !box1(r).checked; if (fits) n++; }
    gs.forEach((b) => { const on = b.dataset.g === g; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (none) none.hidden = !!n || !t;
    const l = rows.filter(inG); allBtn.hidden = !g || !l.length; allBtn.textContent = l.every((r) => box1(r).checked) ? 'Quitar a todo el grupo' : 'Marcar a todo el grupo';
  };
  q?.addEventListener('input', draw);
  q?.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
  gs.forEach((b) => b.addEventListener('click', () => { g = g === b.dataset.g ? '' : b.dataset.g; if (q) q.value = ''; draw(); }));
  allBtn?.addEventListener('click', () => { const l = rows.filter(inG), v = !l.every((r) => box1(r).checked); l.forEach((r) => { box1(r).checked = v; }); draw(); });
  rows.forEach((r) => box1(r).addEventListener('change', draw));
  draw();
}
// Lo marcado, más quien se haya escrito a mano (si ya existe, es esa ficha)
function read(o, circ = '') {
  const con = [].concat(o.con || []), n = clean(o.nuevo); if (!n) return con;
  const old = m_gente.people().find((p) => norm(p.name) === norm(n)), id = old?.id || store.put('people', { id: uid(), name: n, birthday: '', things: [], wishes: [], ...(circ ? { circ: [circ] } : {}) }).id;
  return con.includes(id) ? con : [...con, id];
}

// ---------- Crear y cambiar un círculo ----------
function editor(c = null, pre = {}) {
  const v = c || { name: '', emoji: '💛', ...pre }, cur = c ? members(c.id).map((p) => p.id) : [], icons = [...new Set([v.emoji, ...ICONS])];
  openSheet({
    title: c ? `Editar ${one().toLowerCase()}` : `${fem() ? 'Nueva' : 'Nuevo'} ${one().toLowerCase()}`,
    body: `${field('Nombre', `<input name="name" maxlength="40" required value="${esc(v.name)}" placeholder="Ej.: amigos del instituto" ${v.name ? '' : 'autofocus'}>`)}
      <div class="field"><label>Dibujo</label><div class="chips circ-ico">${icons.map((e) => `<label class="chip"><input type="radio" name="emoji" value="${esc(e)}" ${e === v.emoji ? 'checked' : ''}><span>${esc(e)}</span></label>`).join('')}</div></div>
      ${picker(pickList(), cur, { label: '¿Quiénes están?', groups: false })}
      <small class="hint">Una persona puede estar en varios.</small>`,
    footer: c ? '<button type="button" class="btn ghost danger-text" data-act="ci.del">Borrar</button>' : '',
    onOpen(form) { bind(form); },
    onAction(act) {
      if (act !== 'ci.del') return false;
      closeSheet();
      setTimeout(() => confirmSheet(`Se borra «${c.name}». Su gente sigue en ${globalThis.__name('gente')}.`, { ok: 'Borrar', danger: true }).then((yes) => {
        if (!yes) return;
        const snap = store.snapshot('circulos', c.id); store.del('circulos', c.id); if (location.hash.includes('/circulo/')) location.hash = '#/gente';
        toast('Borrado.', { undo: () => store.restore('circulos', snap) });
      }), 60);
      return true;
    },
    onSubmit(o) {
      const name = clean(o.name); if (!name) return false;
      if (all().some((x) => x.id !== c?.id && norm(x.name) === norm(name))) { toast(`Ya tienes «${name}».`); return false; }
      const id = c?.id || uid(), con = read(o, id);
      store.put('circulos', { ...(c || {}), id, name, emoji: o.emoji || v.emoji });
      for (const p of m_gente.people()) { const was = !!p.circ?.includes(id), is = con.includes(p.id); if (was !== is) store.patch('people', p.id, { circ: is ? [...(p.circ || []), id] : p.circ.filter((x) => x !== id) }); }
      toast(c ? 'Cambios guardados.' : `«${name}», con ${plural(con.length, 'persona', 'personas')}.`, { emoji: o.emoji || v.emoji });
      return true;
    },
  });
}

// ---------- Piezas para Mi gente ----------
const chip = (p) => `<a class="chip-btn" href="#/gente/${p.id}">${esc(p.name)}</a>`;
// Las personas, por ramas: cada círculo con su gente debajo y, al final, quien no está en ninguno
function block(list) {
  const cs = all(), free = list.filter((p) => !of(p).length), used = cs.map((c) => norm(c.name)), sug = IDEAS.filter(([, n]) => !used.includes(norm(n)));
  return `<section class="block gt-people"><div class="section-head"><h3 class="section-title">Personas</h3><button type="button" class="btn soft sm" data-act="ci.new">+ ${one()}</button></div>
    ${list.length > 8 || cs.length ? `<input type="search" class="gt-find" placeholder="${cs.length ? 'Busca un nombre o un grupo' : 'Busca un nombre'}" aria-label="Buscar en tu gente" autocomplete="off" oninput="globalThis.__gtFind(this)">` : ''}
    ${cs.map((c) => { const l = members(c.id); return `<div class="circ" data-n="${esc(norm(c.name))}"><a class="circ-h" href="#/gente/circulo/${c.id}"><span class="circ-e" aria-hidden="true">${esc(c.emoji || '💛')}</span><strong>${esc(c.name)}</strong><small>${l.length ? plural(l.length, 'persona', 'personas') : 'Sin gente todavía'}</small>${svg('right')}</a>${l.length ? `<div class="chips">${l.map(chip).join('')}</div>` : ''}</div>`; }).join('')}
    ${free.length ? `<div class="circ" data-n="">${cs.length ? '<p class="label">Sin grupo</p>' : ''}<div class="chips">${free.map(chip).join('')}</div></div>` : ''}
    <p class="muted small" data-gt-none hidden>Nadie con ese nombre.</p>
    ${!cs.length && list.length > 1 ? `<div class="circ-sug"><p class="muted small">Junta a tu gente por grupos y, al hacer un plan, solo tendrás que marcar quién viene.</p><div class="chips">${sug.slice(0, 4).map(([e, n]) => `<button type="button" class="chip-btn" data-act="ci.new" data-e="${e}" data-n="${n}">${e} ${n}</button>`).join('')}</div></div>` : ''}</section>`;
}
globalThis.__gtFind = (el) => {
  const t = norm(el.value).trim(), box = el.closest('.gt-people'); let n = 0;
  box.querySelectorAll('.circ').forEach((c) => { const whole = !!t && !!c.dataset.n && c.dataset.n.includes(t); let k = 0; c.querySelectorAll('.chip-btn').forEach((x) => { const on = !t || whole || norm(x.textContent).includes(t); x.hidden = !on; if (on) k++; }); c.hidden = !!t && !k && !whole; if (!c.hidden) n++; });
  box.querySelector('[data-gt-none]').hidden = !t || !!n; const s = box.querySelector('.circ-sug'); if (s) s.hidden = !!t;
};
// La pantalla de un círculo: quiénes son, un plan con ellos y lo que ya habéis hecho
function view(id) {
  const c = store.get('circulos', id); if (!c) return '';
  const l = members(id), ids = l.map((p) => p.id);
  return `<header class="page-head"><div><p class="eyebrow"><a href="#/gente">Mi gente</a></p><h1>${esc(c.emoji || '💛')} ${esc(c.name)}</h1></div><button type="button" class="btn soft sm" data-act="ci.edit" data-id="${id}">Editar</button></header>
    ${l.length ? `<section class="block"><h3 class="section-title">${plural(l.length, 'persona', 'personas')}</h3><div class="chips">${l.map(chip).join('')}</div></section>
    <button type="button" class="btn primary wide" data-act="ci.plan" data-id="${id}">${svg('heart')} Hacer un plan con este grupo</button>` : `<p class="card">Aún no hay nadie. Toca «Editar» y marca quiénes están.</p>`}
    ${m_friends.groupBlock(ids)}`;
}
const tags = (p) => { const l = of(p); return l.length ? `<div class="chips circ-tags">${l.map((c) => `<a class="chip-btn" href="#/gente/circulo/${c.id}">${esc(c.emoji || '💛')} ${esc(c.name)}</a>`).join('')}</div>` : ''; };
const personField = (p) => { const cs = all(); return `<div class="field"><label>Grupos (opcional)</label>${cs.length ? `<div class="chips">${cs.map((c) => `<label class="chip"><input type="checkbox" name="circ[]" value="${c.id}" ${p?.circ?.includes(c.id) ? 'checked' : ''}><span>${esc(c.emoji || '💛')} ${esc(c.name)}</span></label>`).join('')}</div>` : ''}<input name="circn" maxlength="40" placeholder="${cs.length ? 'U otro nuevo' : 'Ej.: familia, trabajo…'}" aria-label="Nombre de un grupo nuevo"></div>`; };
function readPerson(o) {
  const l = [].concat(o.circ || []), n = clean(o.circn); if (!n) return l;
  const old = all().find((c) => norm(c.name) === norm(n)), id = old?.id || store.put('circulos', { id: uid(), name: n, emoji: IDEAS.find(([, x]) => norm(x) === norm(n))?.[0] || '💛' }).id;
  return l.includes(id) ? l : [...l, id];
}
reg({
  'ci.new'(el) { const { e, n } = el?.dataset || {}; editor(null, n ? { name: n, emoji: e } : {}); },
  'ci.edit'(el) { const c = store.get('circulos', el.dataset.id); if (c) editor(c); },
  'ci.plan'(el) { m_friends.planFor(el.dataset.id); },
});
return { all, of, members, picker, bind, read, block, view, tags, personField, readPerson };
})();
