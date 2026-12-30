// ===== V2.56 · Avisos en la clásica: la biblioteca del Olimpo =====
// Cada categoría es un libro con su dios. Tocar un libro lo saca del estante (se pueden sacar varios); «Todo» los devuelve.
// El nombre que manda es el de siempre: el dios acompaña, no hay que sabérselo.
const m_olimpo = (() => {
const { esc } = m_utils;
const line = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// [dios, por qué está ahí, emblema]
const DIOS = {
  todo: ['Hermes', 'El mensajero. Te los trae de uno en uno.', '<path d="M12 5v16"/><circle cx="12" cy="3.500" r="1.500"/><path d="M12 7C9.500 4 6 3.500 2.500 4.500 4 7.500 8 9 12 8.500M12 7c2.500-3 6-3.500 9.500-2.500C20 7.500 16 9 12 8.500"/><path d="M8.500 11.500c7 1 7 4 3.500 4.500s-2.500 3 0 3.500M15.500 11.500c-7 1-7 4-3.500 4.500s2.500 3 0 3.500"/>'],
  tarea: ['Heracles', 'Doce trabajos, y los hizo de uno en uno.', '<path d="m5 21 7-11"/><path d="M11 11c-1.500-4 1-8.500 5-8.500s5.500 4 2.500 7-6.500 3.500-7.500 1.500z"/><path d="M14.500 6h.01M17.500 5.500h.01M16.500 8.500h.01"/>'],
  evento: ['Crono', 'El tiempo. Cada cosa, a su hora.', '<path d="M6 3h12M6 21h12M7.500 3c0 5 4.500 6 4.500 9s-4.500 4-4.500 9M16.500 3c0 5-4.500 6-4.500 9s4.500 4 4.500 9"/><path d="M10 18.500h4"/>'],
  hogar: ['Hestia', 'Cuida el fuego de casa.', '<path d="M12 2.500c4 4 5 6 5 8.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .500 1.500 1 2 2 2 0-2 0-4 1-6.500z"/><path d="M5 18.500h14M8 18.500 6.500 22M16 18.500l1.500 3.500"/>'],
  estudio: ['Atenea', 'La sabiduría. Su mochuelo vela tus repasos.', '<path d="M5.500 4c1 1 2.500 1.500 4 1.500h5c1.500 0 3-.500 4-1.500.500 3 .500 5 0 8-.500 5-3 8-6.500 9-3.500-1-6-4-6.500-9-.500-3-.500-5 0-8z"/><circle cx="9" cy="10" r="2"/><circle cx="15" cy="10" r="2"/><path d="m12 12-1 2h2z"/>'],
  salud: ['Asclepio', 'La medicina. Cuidarte también cuenta.', '<path d="M12 2v20"/><path d="M15.500 4.500c-1.500-1.500-6-1-6 1.500s6 2 6 5-6 2.500-6 5 4 2.500 4 4"/><path d="M15.500 4.500h1.500"/>'],
  plan: ['Apolo', 'La música y el sol. Lo que te apetece.', '<path d="M6 3c-1.500 5 1 7 1.500 13h9C17 10 19.500 8 18 3"/><path d="M6.500 7.500h11M10 7.500V16M12 7.500V16M14 7.500V16M8 16l-1 4.500h10L16 16"/>'],
  cumple: ['Dioniso', 'Donde hay fiesta, está él.', '<path d="M12 6V2.500M12 4c2-2 4-2 6-1-1 2-3.500 2.500-6 1"/><circle cx="8" cy="9" r="2.300"/><circle cx="16" cy="9" r="2.300"/><circle cx="12" cy="8.500" r="2.300"/><circle cx="10" cy="13.500" r="2.300"/><circle cx="14" cy="13.500" r="2.300"/><circle cx="12" cy="18.500" r="2.300"/>'],
  gente: ['Afrodita', 'El cariño. Tu gente.', '<path d="M12 20c-5-2-8.500-6-8.500-10.500C5 7 7 5.500 8.500 6 9.500 4 11 3.500 12 3.500s2.500.500 3.500 2.500c1.500-.500 3.500 1 5 3.500C20.500 14 17 18 12 20z"/><path d="M12 20V7M12 20 8 8.500M12 20l4-11.500M9.500 21.500h5"/>'],
  aviso: ['Iris', 'Baja del cielo por el arcoíris para contártelo.', '<path d="M3 18a9 9 0 0 1 18 0M6.500 18a5.500 5.500 0 0 1 11 0M10 18a2 2 0 0 1 4 0"/><path d="M2 21h20"/>'],
  buro: ['Temis', 'El orden. Los papeles, en su sitio.', '<path d="M12 3v18M8 21h8M4 6.500h16"/><path d="m4 6.500-2.500 7h5zM20 6.500l-2.500 7h5z"/><path d="M1.500 13.500c.500 2 4.500 2 5 0M17.500 13.500c.500 2 4.500 2 5 0"/>'],
  cocina: ['Deméter', 'La cosecha. Que no se pierda nada.', '<path d="M12 22V8"/><path d="M12 8c-2-1.500-2-4 0-6 2 2 2 4.500 0 6zM12 13c-3 0-4.500-1.500-4.500-4C10 9 12 10.500 12 13zM12 13c3 0 4.500-1.500 4.500-4-2.500 0-4.500 1.500-4.500 4zM12 18c-3 0-4.500-1.500-4.500-4 2.500 0 4.500 1.500 4.500 4zM12 18c3 0 4.500-1.500 4.500-4-2.500 0-4.500 1.500-4.500 4z"/>'],
  dinero: ['Tique', 'La fortuna. Aquí, tus cuentas.', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6.200"/><path d="M14 9.500c-1-1-4-1-4 .800s4 1.500 4 3.400-3 2-4.200.8M12 7.500v9"/>'],
  nota: ['Clío', 'La historia. Lo que apuntaste.', '<path d="M6 4h12v13a3 3 0 0 0 3 3H9a3 3 0 0 1-3-3z"/><path d="M6 4a2.500 2.500 0 0 0-2.500 2.500V8H6M9.500 8.500h5M9.500 12h5"/>'],
};
DIOS.pago = DIOS.dinero;
const of = (k) => DIOS[k] || DIOS.aviso;
const mark = (k) => line(of(k)[2]);
const H = [0, 8, 3, 10, 5, 1, 9, 4]; // cada lomo, un poco distinto
// l: [{ k, on, c, act, label, n, aria }]
function shelf(l) {
  const books = l.map((b, i) => `<button type="button" class="ol-b ${b.on ? 'on' : ''}" aria-pressed="${b.on}" ${b.aria ? `aria-label="${esc(b.aria)}"` : ''} style="${b.c ? `--c:${b.c};` : ''}--h:${b.label.length > 8 ? 0 : H[i % H.length]}px" ${b.act}>${mark(b.k)}<span>${esc(b.label)}</span>${b.n ? `<b class="ol-n">${b.n}</b>` : ''}</button>`).join('');
  return `<div class="ol-temple"><svg class="ol-roof" viewBox="0 0 360 52" preserveAspectRatio="none" aria-hidden="true"><path d="M2 44 180 3l178 41z" fill="var(--ol-1)" stroke="var(--ol-3)" stroke-width="1.500"/><path d="M34 41 180 9l146 32z" fill="var(--ol-2)"/><path d="M0 44h360v8H0z" fill="var(--ol-1)" stroke="var(--ol-3)" stroke-width="1.200"/></svg><i class="ol-seal">${mark('todo')}</i>
    <div class="ol-in"><i class="ol-col" aria-hidden="true"></i><div class="ck-tags ol-shelf" role="group" aria-label="Categorías">${books}</div><i class="ol-col" aria-hidden="true"></i></div><i class="ol-step" aria-hidden="true"></i></div>`;
}
const epigraph = (ks) => { const [n, t] = of(ks.length === 1 ? ks[0] : 'todo'); return `<p class="ol-god">${mark(ks.length === 1 ? ks[0] : 'todo')}<span><strong>${n}</strong><small>${t}</small></span></p>`; };
return { shelf, epigraph, mark };
})();
