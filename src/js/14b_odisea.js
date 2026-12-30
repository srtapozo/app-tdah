// ===== V2.56 · Cabecera de Hoy en la clásica: la travesía del día =====
// Un barco cruza el mar desde el puerto (cuando empieza el día) hasta Ítaca (cuando acaba). Lo que tiene hora es una isla en su sitio.
// Las islas cambian cada día; al tocarlas dicen qué son. Lo hecho lleva bandera, y lo que quedó atrás no lleva ninguna marca.
const m_odisea = (() => {
const { store } = m_store;
const { esc, today, toMin, nowMin, fmtDur } = m_utils;
const { reg } = m_ui;

const CANTOS = [['I', 'El alba'], ['II', 'La mañana'], ['III', 'El mediodía'], ['IV', 'La tarde'], ['V', 'El ocaso'], ['VI', 'La noche']];
const canto = (n) => (n < 360 || n >= 1290 ? 5 : n < 540 ? 0 : n < 720 ? 1 : n < 960 ? 2 : n < 1110 ? 3 : 4);
const PH = ['alba', 'dia', 'dia', 'tarde', 'ocaso', 'noche'];
const span = () => { const s = store.settings, a = toMin(s.dayStart), z = toMin(s.dayEnd); return [a, Math.max(a + 60, z)]; };
const part = (n) => { const [a, z] = span(); return Math.max(0, Math.min(1, (n - a) / (z - a))); };
const xOf = (n) => 15 + part(n) * 66; // entre el puerto y la costa de Ítaca

// ---------- Dibujos ----------
const SHIP = `<svg viewBox="0 0 96 82" aria-hidden="true">
  <path d="M46 50V7" stroke="#5a2f1c" stroke-width="2.6" stroke-linecap="round"/><path d="M46 8q9-5 17 0-8 1-17 5z" fill="var(--ody-flag)"/>
  <path d="M46 14 14 47M46 14 82 45" stroke="#5a2f1c" stroke-width=".8" opacity=".6"/>
  <path d="M23 17q23 5 46 0 8 14 1 29-23 6-45 0 7-14-2-29z" fill="#fff6df"/><path d="M69 17q8 14 1 29-7 2-14 2.500 7-16 1-30.300z" fill="#e8d3a6" opacity=".7"/>
  <path d="M24 21.500q22 5 47 0M26.500 42.500q21 5 45 0" fill="none" stroke="#b5522f" stroke-width="2.200"/><path d="M21 16.500h50" stroke="#5a2f1c" stroke-width="2.600" stroke-linecap="round"/>
  <path d="M47 28q-5-3.500-11-2v11.500q6-1.500 11 2 5-3.500 11-2V26q-6-1.500-11 2zM47 28v11.500" fill="#fffdf6" stroke="#8a3d20" stroke-width="1.500" stroke-linejoin="round"/><path d="M39 30q3-.5 5.500 1M39 33.500q3-.5 5.500 1M49.500 31q2.500-1.500 5.500-1M49.500 34.500q2.500-1.500 5.500-1" fill="none" stroke="#c98a63" stroke-width="1" stroke-linecap="round"/>
  <path d="M24 60 15 76M33 62 24 78M42 63 34 79M51 63 44 79M60 62 54 78" stroke="#7a4a2e" stroke-width="1.700" stroke-linecap="round"/>
  <path d="M10 50Q3 43 6 33q2-6 8-6-4 4-3 10 2 8 9 10 27 6 56 0 6-3 9-9l6-8q1 9-4 17-7 18-43 18-26 0-34-15z" fill="#a8472a"/><path d="M13 52q30 8 74 1-9 12-43 12-24 0-31-13z" fill="#6e2a16"/>
  <path d="M16 51q28 6 66 0" fill="none" stroke="#f2c879" stroke-width="1.600" stroke-dasharray="3 2.400"/><ellipse cx="79" cy="53.500" rx="4" ry="2.700" fill="#fff6df"/><circle cx="79.600" cy="53.500" r="1.500" fill="#2a1a12"/></svg>`;
const base = `<path d="M3 44q5-9 14-10 5-7 13-6 5-5 13-2 11 3 14 18z" fill="#bfa67b"/><path d="M8 38q4-4 9-4 5-7 13-6 5-5 13-2 8 2 11 10-10-3-20-1-14 0-26 3z" fill="#8fae72"/><path d="M34 44q2-8 9-13 9 3 12 13z" fill="#9c8259" opacity=".45"/>`;
const ISLE = {
  templo: `<path d="M18 11 31 4l13 7v2H18z" fill="#fff8e6"/><path d="M18 13h26" stroke="#d3bd92" stroke-width="1.500"/><path d="M20.500 14v12M27.500 14v12M34.500 14v12M41.500 14v12" stroke="#fff8e6" stroke-width="3.400"/><path d="M22 14v12M29 14v12M36 14v12M43 14v12" stroke="#d8c499" stroke-width="1"/><path d="M17 26h28v3H17z" fill="#efe0ba"/>`,
  lechuza: `<path d="M23 14h16v3H23zM25 17h12v11H25zM22 27h18v3H22z" fill="#fff8e6"/><path d="M28 17v10M31 17v10M34 17v10" stroke="#d8c499" stroke-width="1"/><path d="M25.500 6q-1-4 1-5 2 1.500 4.500 1.500T35.500 1q2 1 1 5 .5 8-5.500 8t-5.500-8z" fill="#8a5a3c"/><circle cx="28.600" cy="5.500" r="2" fill="#ffe9a8"/><circle cx="33.400" cy="5.500" r="2" fill="#ffe9a8"/><circle cx="28.600" cy="5.500" r=".9" fill="#2a1a12"/><circle cx="33.400" cy="5.500" r=".9" fill="#2a1a12"/>`,
  faro: `<path d="M24 29l2.500-18h9L38 29z" fill="#fff8e6"/><path d="M26 17h10M25 23h12" stroke="#c9764f" stroke-width="2.600"/><path d="M27 5h8v6h-8z" fill="#ffe08a"/><path d="M25.500 5h11L31 0z" fill="#a8472a"/>`,
  olivo: `<path d="M31 30q-3-6 0-10t-2-7M31 22q4-2 5-7" fill="none" stroke="#7a5a3c" stroke-width="2.600" stroke-linecap="round"/><g fill="#7f9c66"><ellipse cx="25" cy="12" rx="8" ry="6"/><ellipse cx="37" cy="12" rx="8.500" ry="6.500"/><ellipse cx="31" cy="7" rx="8" ry="6"/></g><g fill="#5f7d4e"><circle cx="24" cy="14" r="1.400"/><circle cx="33" cy="9" r="1.400"/><circle cx="40" cy="14" r="1.400"/></g>`,
  anfora: `<path d="M27 4h8v3h-8z" fill="#8a3d20"/><path d="M28.500 7h5q0 3 3 5 4 3 1 10-2 5-4 6h-5q-2-1-4-6-3-7 1-10 3-2 3-5z" fill="#c0633c"/><path d="M28 8q-6 0-5 7M34 8q6 0 5 7" fill="none" stroke="#8a3d20" stroke-width="1.800"/><path d="M25 16h12M25.500 20h11" stroke="#3a1a10" stroke-width="1.300" stroke-dasharray="2 1.200"/>`,
  lira: `<path d="M24 5q-1 6 1 10t2 9h8q0-5 2-9t1-10" fill="none" stroke="#c98a2e" stroke-width="2.600" stroke-linecap="round"/><path d="M24.500 10h13" stroke="#8a5a1e" stroke-width="1.800"/><path d="M28 10v13M31 10v13M34 10v13" stroke="#fff3cf" stroke-width="1"/><path d="M26 23h10l1.500 6h-13z" fill="#c98a2e"/>`,
};
const isleOf = (i) => ({ event: 'templo', cal: 'templo', shared: 'templo', exam: 'lechuza', study: 'lechuza', review: 'lechuza', plan: 'lira', pstep: 'lira', health: 'anfora', chore: 'olivo' }[i.kind] || (i.ref?.area === 'hogar' ? 'olivo' : i.ref?.area === 'estudio' ? 'lechuza' : i.ref?.area === 'ocio' ? 'lira' : 'faro'));
const FLAG = '<path d="M49 30V13" stroke="#5a2f1c" stroke-width="1.700" stroke-linecap="round"/><path d="M49 13q6-2.500 11 .5-3 3-1 6-5-2-10 .500z" fill="var(--ody-flag)"/>';
const PORT = `<svg class="ody-port" viewBox="0 0 88 104" aria-hidden="true"><path d="M0 46q14-2 22 12 16 2 22 16 18 4 26 30H0z" fill="#b89c70"/><path d="M0 46q14-2 22 12 16 2 22 16 8 2 14 8-16-4-24-1Q18 68 0 70z" fill="#8fae72"/><path d="M0 74q22 0 34 30H0z" fill="#967c55" opacity=".45"/><path d="M4 18h17v34H4z" fill="#f3e4c0"/><path d="M4 18v-5h4v3h3v-3h4v3h3v-3h4v5z" fill="#e3cf9f"/><path d="M10 27h5v7h-5z" fill="#7a5a3c"/><path d="M27 40h20v3H27zM29 43h3.500v17H29zM41.500 43H45v22h-3.500z" fill="#f3e4c0"/><path d="M46 80h34v4H46zM52 84v16M66 84v14M77 84v12" stroke="#7a5a3c" fill="#9a7450" stroke-width="2.200"/></svg>`;
const ITHACA = `<svg class="ody-ithaca" viewBox="0 0 128 132" aria-hidden="true"><path d="M128 34q-16-2-28 10-20-1-28 18-18 2-24 20-22 4-32 50h112z" fill="#b89c70"/><path d="M128 34q-16-2-28 10-20-1-28 18-18 2-24 20 14-8 28-6 14-14 30-10 10-8 22-6z" fill="#8fae72"/><path d="M128 74q-24 4-32 24-22 4-28 34h60z" fill="#967c55" opacity=".4"/><g transform="translate(86 6)"><path d="M0 12 17 2l17 10v3H0z" fill="#fff8e6"/><path d="M3.500 15v18M12.500 15v18M21.500 15v18M30.500 15v18" stroke="#fff8e6" stroke-width="4"/><path d="M5.500 15v18M14.500 15v18M23.500 15v18M32.500 15v18" stroke="#d8c499" stroke-width="1.200"/><path d="M-2 33h38v4H-2z" fill="#efe0ba"/></g><g transform="translate(50 64)"><path d="M0 8h21v15H0z" fill="#fffaf0"/><path d="M-2 8 10.500 0 23 8z" fill="#c0633c"/><path class="ody-win" d="M4 12h5v5H4z"/><path d="M12.500 12h5v11h-5z" fill="#5b7fa6"/></g><path d="M42 98q-2-6 0-9t-1-6" fill="none" stroke="#7a5a3c" stroke-width="2.200"/><g fill="#7f9c66"><ellipse cx="37" cy="83" rx="6" ry="4.500"/><ellipse cx="45" cy="82" rx="6.500" ry="5"/><ellipse cx="41" cy="78" rx="6" ry="4.500"/></g></svg>`;
const gull = (x, y, s) => `<path d="M${x} ${y}q${3 * s}-${4 * s} ${6 * s} 0 ${3 * s}-${4 * s} ${6 * s} 0" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round"/>`;
// El cielo de cada estación, para la noche: [nombre, estrellas, líneas]
const STARS = [
  ['Orión', [[20, 6], [48, 10], [29, 34], [35, 32], [41, 30], [22, 58], [50, 55], [34, 0]], [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 7], [1, 7]]],
  ['El León', [[8, 30], [16, 18], [26, 12], [30, 20], [28, 32], [58, 26], [74, 40], [56, 42]], [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [5, 6], [6, 7], [7, 4]]],
  ['La Lira', [[36, 4], [42, 14], [32, 18], [38, 44], [28, 46]], [[0, 1], [0, 2], [1, 2], [1, 3], [3, 4], [4, 2]]],
  ['Pegaso', [[16, 12], [50, 8], [54, 40], [20, 44], [4, 56], [66, 0], [80, 4]], [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [1, 5], [5, 6]]],
];
const constel = () => { const m = Number(today().slice(5, 7)); return STARS[m === 12 || m < 4 ? 0 : m < 7 ? 1 : m < 10 ? 2 : 3]; };
function sky(ph) {
  if (ph === 'noche') {
    const [name, p, l] = constel();
    return `<svg class="ody-stars" viewBox="0 0 390 230" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 151 + (i * i * 37) % 97) % 388}" cy="${(i * 67 + (i * i * 23) % 71) % 168}" r="${i % 4 ? 0.8 : 1.3}" fill="#fff" opacity="${0.45 + (i % 5) * 0.1}"/>`).join('')}<g transform="translate(228 92) scale(.86)"><path d="${l.map(([a, b]) => `M${p[a].join(' ')}L${p[b].join(' ')}`).join('')}" stroke="#cfdcff" stroke-width=".9" opacity=".6" fill="none"/>${p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`).join('')}<title>${name}</title></g></svg>`;
  }
  return `<svg class="ody-stars" viewBox="0 0 390 230" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g class="ody-cloud" fill="#fff"><path d="M150 112q2-12 15-11 6-12 19-7 14-5 18 7 13-1 14 11z" opacity=".75"/><path d="M262 92q1-8 10-7 5-8 14-4 9-3 12 5 8 0 9 6z" opacity=".55"/></g>${gull(228, 122, 1)}${gull(246, 114, 0.7)}</svg>`;
}
const crest = (w, h, n) => { let d = `M0 ${h}`; for (let i = 0; i < n; i++) d += `q${w / n / 4}-${h} ${w / n / 2} 0t${w / n / 2} 0`; return d; };
const wave = (k, n) => `<svg class="ody-w w${k}" viewBox="0 0 800 40" preserveAspectRatio="none" aria-hidden="true"><path d="${crest(800, 7, n)}V40H0z"/></svg>`;
const greca = '<svg class="ody-greca" width="100%" height="9" aria-hidden="true"><defs><pattern id="ody-g" width="18" height="9" patternUnits="userSpaceOnUse"><path d="M0 8h15V1H5v4h5" fill="none" stroke="currentColor" stroke-width="1.400"/><path d="M15 8h3" stroke="currentColor" stroke-width="1.400"/></pattern></defs><rect width="100%" height="9" fill="url(#ody-g)"/></svg>';

// ---------- Las islas: lo que hoy tiene hora. Dos cosas seguidas comparten isla ----------
function isles(l) {
  const out = [];
  for (const i of l.slice().sort((a, b) => toMin(a.time) - toMin(b.time))) {
    const x = xOf(toMin(i.time)), prev = out.at(-1);
    if (prev && x - prev.x < 10.5) prev.l.push(i); else out.push({ x, l: [i] });
  }
  return out;
}
const label = (g) => g.l.map((i) => `${i.time} ${i.title}`).join(' · ');
let last = [], open = -1;
function say() {
  const n = nowMin(), [a, z] = span();
  if (open >= 0 && last[open]) return esc(label(last[open]));
  if (n < a) return `En el puerto. El viaje empieza a las ${store.settings.dayStart}`;
  if (n >= z) return 'Ya en Ítaca';
  const next = last.flatMap((g) => g.l).find((i) => !i.done && toMin(i.time) > n);
  return next ? `Próxima isla: a las ${next.time}, en ${fmtDur(toMin(next.time) - n)}` : 'Mar en calma hasta Ítaca';
}
function scene({ head, clock, txt, items }) {
  const n = nowMin(), k = canto(n), ph = PH[k];
  last = isles(items); if (open >= last.length) open = -1;
  return `<section class="ody is-${ph}" aria-label="Tu día, en una travesía">${sky(ph)}${head}
    <div class="ody-scene">
      <svg class="ody-far" viewBox="0 0 390 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V40q40-22 78-10 30-26 72-6 40-18 84 6 44-22 92 0 36-12 64 4v26z"/></svg>
      ${wave(1, 14)}
      ${last.map((g, i) => { const done = g.l.every((x) => x.done); return `<button type="button" class="ody-isle ${done ? 'done' : ''} ${open === i ? 'on' : ''}" style="left:${g.x.toFixed(1)}%" data-act="ody.isle" data-i="${i}" aria-pressed="${open === i}" aria-label="${esc(label(g))}${done ? ', hecho' : ''}"><svg viewBox="0 0 62 46" aria-hidden="true">${base}${ISLE[isleOf(g.l[0])]}${done ? FLAG : ''}</svg></button>`; }).join('')}
      ${PORT}${ITHACA}${wave(2, 11)}
      <span class="ody-ship" style="left:${xOf(n).toFixed(1)}%"><i>${SHIP}</i></span>
      ${wave(3, 8)}
    </div>
    <div class="ody-foot"><div class="ody-line"><span id="clock" class="clock">${clock}</span><span class="day-side"><strong id="ody-canto">Canto ${CANTOS[k].join(' · ')}</strong><span class="small" id="dayleft">${txt}</span></span></div>
      <p class="ody-say" id="ody-say" aria-live="polite">${say()}</p>${greca}</div></section>`;
}
// Cada 15 segundos, sin repintar: el barco avanza y cambia lo que dice
function tick() {
  const s = document.querySelector('.ody-ship'); if (!s) return;
  const n = nowMin(), k = canto(n); s.style.left = `${xOf(n).toFixed(1)}%`;
  document.getElementById('ody-canto').textContent = `Canto ${CANTOS[k].join(' · ')}`; document.getElementById('ody-say').innerHTML = say();
  const box = s.closest('.ody'); if (!box.classList.contains(`is-${PH[k]}`)) store.emit({ ui: true });
}
let shut = 0;
function show(i) { open = i; document.querySelectorAll('.ody-isle').forEach((b, j) => { b.classList.toggle('on', j === open); b.setAttribute('aria-pressed', String(j === open)); }); const p = document.getElementById('ody-say'); if (p) p.innerHTML = say(); }
// Al tocar una isla dice qué es; a los diez segundos vuelve a lo de siempre
reg({ 'ody.isle'(el) { const i = Number(el.dataset.i); clearTimeout(shut); show(open === i ? -1 : i); if (open >= 0) shut = setTimeout(() => show(-1), 10000); } });
window.addEventListener('hashchange', () => { open = -1; });
return { scene, tick };
})();
