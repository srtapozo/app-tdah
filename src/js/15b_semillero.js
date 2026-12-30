// ===== V2.56 · Jardín: el semillero de la Cesta de semillas =====
// Cada idea es una maceta y crece sola con los días: semilla, brote, plantita y a punto de florecer. Nada se marchita ni caduca:
// cuanto más tiempo lleva, más bonita. «Plantar en Hoy» la saca al jardín. Dibujos: src/img/semillero.webp (tools/acuarela).
const m_semillero = (() => {
const { store } = m_store;
const { esc, today, plural } = m_utils;
const { reg, toast } = m_ui;
const KIND = 6, MAX = 8;
const STAGE = [[0, 'Recién sembrada'], [1, 'Ya asoma'], [4, 'Va creciendo'], [10, 'A punto de florecer']];
const days = (t) => Math.max(0, Math.floor((new Date(`${today()}T12:00`) - new Date(new Date(t.createdAt || Date.now()).setHours(12, 0, 0, 0))) / 864e5 + 0.1));
const stage = (t) => { const d = days(t); return STAGE.findLastIndex(([n]) => d >= n); };
// Siempre la misma planta para la misma idea
const kind = (t) => [...String(t.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % KIND;
const pot = (t) => `<i class="sm-pot" style="background-position:${kind(t) * (100 / (KIND - 1))}% ${stage(t) * (100 / 3)}%"></i>`;
let on = '';
function pick(t) {
  const d = days(t);
  return `<p><b>${esc(t.title)}</b><small>${STAGE[stage(t)][1]}${d ? ` · ${plural(d, 'día', 'días')} contigo` : ''}</small></p><div class="quick-row"><button type="button" class="btn primary sm" data-act="sm.plant" data-id="${t.id}">Plantar en Hoy</button><button type="button" class="btn ghost sm" data-act="task.edit" data-id="${t.id}">Editar</button><button type="button" class="btn ghost sm" data-act="inbox.more" data-id="${t.id}">Más</button></div>`;
}
function view(l) {
  if (!l.length) return '';
  const show = l.slice(0, MAX), sel = show.find((t) => t.id === on), per = show.length < 4 ? show.length : 4;
  const rows = []; for (let i = 0; i < show.length; i += per) rows.push(show.slice(i, i + per));
  return `<section class="semi" aria-label="Tu semillero"><div class="sm-top" aria-hidden="true"></div><div class="sm-glass">
      ${rows.map((r) => `<div class="sm-shelf" style="--n:${Math.max(3, per)}">${r.map((t) => `<button type="button" class="sm-plant ${t.id === on ? 'on' : ''}" data-act="sm.pick" data-id="${t.id}" aria-pressed="${t.id === on}" aria-label="${esc(t.title)}. ${STAGE[stage(t)][1]}">${pot(t)}<small>${esc(t.kw || t.title)}</small></button>`).join('')}</div>`).join('')}
    </div><div class="sm-pick" aria-live="polite">${sel ? pick(sel) : `<p class="small">Toca una maceta. Crecen solas, sin prisa${l.length > MAX ? `; las otras ${l.length - MAX} están en la lista` : ''}.</p>`}</div></section>`;
}
reg({
  'sm.pick'(el) { on = on === el.dataset.id ? '' : el.dataset.id; store.emit({ ui: true }); },
  'sm.plant'(el) {
    const id = el.dataset.id, p = document.querySelector(`.sm-plant[data-id="${id}"]`), go = () => { const snap = store.snapshot('tasks', id); on = ''; store.patch('tasks', id, { date: today() }); toast('Plantada. La tienes en Hoy.', { emoji: '🌱', undo: () => store.restore('tasks', snap) }); };
    el.disabled = true; if (!p || document.body.classList.contains('reduce-motion')) { go(); return; }
    p.classList.add('go'); setTimeout(go, 620);
  },
});
return { view, stage, kind };
})();
