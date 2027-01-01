// ===== V2.57 · Griega: El ánfora (la bandeja) =====
// Cada idea es un ánfora en el muelle, con su dibujo; espera ahí sin prisa. «Embarcar para hoy» la sube al barco de la travesía.
const m_anforas = (() => {
const { store } = m_store;
const { esc, today, plural } = m_utils;
const { reg, toast } = m_ui;
const MAX = 8, K = '#25140e', O = '#cf7145', W = '#ffeccb', G = '#f4c453';
const BAND = [
  (a) => `<path d="M13 40h54v16H13z" fill="${W}"/><path d="M13 53v-10h9v7h-5v-3M26 53v-10h9v7h-5v-3M39 53v-10h9v7h-5v-3M52 53v-10h9v7h-5v-3" fill="none" stroke="${a}" stroke-width="1.700"/>`,
  (a) => `<path d="M13 40h54v16H13z" fill="${W}"/><path d="M13 50q4.500-8 9 0t9 0 9 0 9 0 9 0 9 0" fill="none" stroke="${a}" stroke-width="2.400"/>`,
  (a) => `<path d="M11 38h58v20H11z" fill="${W}"/><path d="M18 50q6 4 18 0l-3 5H21zM27 50V40M22 42h10q1 3 0 6H22q1-3 0-6zM44 50q6 4 18 0l-3 5H47zM53 50V40M48 42h10q1 3 0 6H48q1-3 0-6z" fill="${a}"/>`,
  (a) => `<path d="M11 40h58v16H11z" fill="${W}"/>${[18, 29, 40, 51, 62].map((x) => `<path d="M${x} 54q-6-6 0-12 6 6 0 12z" fill="${a}"/>`).join('')}`,
  (a) => `<path d="M11 38h58v20H11z" fill="${W}"/><path d="M28 48q12-10 24 0-12 10-24 0z" fill="none" stroke="${a}" stroke-width="2"/><circle cx="40" cy="48" r="3.600" fill="${a}"/><path d="M16 42v12M22 42v12M58 42v12M64 42v12" stroke="${a}" stroke-width="1.800"/>`,
  (a) => `<path d="M13 40h54v16H13z" fill="${W}"/><path d="M13 56l6-16 6 16 6-16 6 16 6-16 6 16 6-16 6 16 6-16" fill="none" stroke="${a}" stroke-width="2"/>`,
];
const kind = (t) => [...String(t.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
// Figura negra sobre barro, o roja sobre negro; y dos siluetas
function jar(t) {
  const k = kind(t), dark = k % 2, body = dark ? K : O, line = dark ? O : K, id = `an${k.toString(36)}`, wide = (k >>> 3) % 2;
  const shape = wide ? 'M33 18h14q0 5 8 9 16 8 13 28-4 22-20 31H32Q16 77 12 55 9 35 25 27q8-4 8-9z' : 'M34 18h12q0 6 6 10 13 9 11 29-3 20-15 29H32Q20 77 17 57 15 37 28 28q6-4 6-10z';
  return `<svg viewBox="0 0 80 98" aria-hidden="true"><defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs><path d="M32 20Q14 17 17 36M48 20q18-3 15 16" fill="none" stroke="${body}" stroke-width="4.500" stroke-linecap="round"/><path d="${shape}" fill="${body}"/><g clip-path="url(#${id})">${BAND[(k >>> 5) % BAND.length](dark ? O : K)}<path d="M8 32h64M8 64h64M8 68h64" stroke="${line}" stroke-width="1.600"/>${[22, 28, 34, 40, 46, 52, 58].map((x) => `<path d="M${x} 90 ${x - 2.5} 73h5z" fill="${line}"/>`).join('')}<path d="M8 10h14v90H8z" fill="#fff" opacity=".14"/><path d="M58 10h20v90H58z" fill="#000" opacity=".16"/></g><path d="M29 12h22v6H29z" fill="${body}"/><path d="M29 12h22v2H29z" fill="${G}"/><path d="M29 86h22l3 8H26z" fill="${body}"/></svg>`;
}
const days = (t) => Math.max(0, Math.floor((Date.now() - (t.createdAt || Date.now())) / 864e5));
let on = '';
const pick = (t) => { const d = days(t); return `<p><b>${esc(t.title)}</b><small class="muted">${d ? `En el muelle desde hace ${plural(d, 'día', 'días')}. Sin prisa` : 'Recién llegada'}</small></p><div class="quick-row"><button type="button" class="btn primary sm" data-act="anf.go" data-id="${t.id}">Embarcar para hoy</button><button type="button" class="btn ghost sm" data-act="task.edit" data-id="${t.id}">Editar</button><button type="button" class="btn ghost sm" data-act="inbox.more" data-id="${t.id}">Más</button></div><label class="rd-kw">Palabra clave <input data-change="sm.kw" data-id="${t.id}" value="${esc(m_semillero.word(t))}" maxlength="14"></label>`; };
function view(l) {
  if (!l.length) return '';
  const show = l.slice(0, MAX), sel = show.find((t) => t.id === on), per = Math.min(4, show.length), rows = [];
  for (let i = 0; i < show.length; i += per) rows.push(show.slice(i, i + per));
  return `<section class="anf" aria-label="Tus ánforas"><div class="anf-top" aria-hidden="true"></div><div class="anf-quay">${rows.map((r) => `<div class="anf-row" style="--n:${Math.max(3, per)}">${r.map((t) => `<button type="button" class="anf-one ${t.id === on ? 'on' : ''}" data-act="anf.pick" data-id="${t.id}" aria-pressed="${t.id === on}" aria-label="${esc(t.title)}">${jar(t)}<small>${esc(m_semillero.word(t))}</small></button>`).join('')}</div>`).join('')}</div>
    <div class="anf-pick" aria-live="polite">${sel ? pick(sel) : `<p class="small">Toca un ánfora. Ahí se guardan bien${l.length > MAX ? `; las otras ${l.length - MAX} están en la lista` : ''}.</p>`}</div></section>`;
}
reg({
  'anf.pick'(el) { on = on === el.dataset.id ? '' : el.dataset.id; store.emit({ ui: true }); },
  'anf.go'(el) {
    const id = el.dataset.id, p = document.querySelector(`.anf-one[data-id="${id}"]`), go = () => { const snap = store.snapshot('tasks', id); on = ''; store.patch('tasks', id, { date: today() }); toast('A bordo. La tienes en Hoy.', { emoji: '⛵', undo: () => store.restore('tasks', snap) }); };
    el.disabled = true; if (!p || document.body.classList.contains('reduce-motion')) { go(); return; }
    p.classList.add('go'); setTimeout(go, 620);
  },
});
return { view };
})();
