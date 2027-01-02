// ===== js/views/board.js =====
const m_views_board = (() => {
const { store } = m_store;
const { SW, esc, today, addDays, fmtDate, fmtShort, cap, plural, diffDays, at } = m_utils;
const { itemsForDate } = m_core;
const { reg, regChange, openSheet, closeSheet, toast, field, empty, confirmSheet, compressImage } = m_ui;
const { icon, svg } = m_icons;
const { itemRow } = m_views_agenda;
// Avisos (tablón de lo que viene dentro de 8 a 30 días) y Perfil (nombre, icono o foto).

const BOARD_KINDS = ['task', 'step', 'event', 'cal', 'exam', 'plan', 'notice', 'shared'];
const boardPays = () => (globalThis.__modOn?.('gastos') && globalThis.__eris?.pays()) || [];
const linked = () => store.settings.linkBoard !== false;
const noticeItem = (n) => ({ key: `n-${n.id}`, kind: 'notice', title: n.title, time: n.time || null, duration: null, important: false, ref: n, emoji: '📢' });

// Los avisos sueltos, llegado su día y hora, preguntan si ya se pueden quitar. Los anteriores a esta versión no preguntan
const ASK_SINCE = '2026-12-28';
const noticeAt = (n) => at(n.date, n.time || store.settings.defaultHour || '09:00');
const askable = (n) => !!n.date && n.date >= ASK_SINCE && !n.radarOff && noticeAt(n) <= Date.now();
const asking = (n) => askable(n) && !(n.askFrom > Date.now());
const resting = (n) => n.restOn === today(); // «Revisar mañana»: hoy no se ve
const noticeAsks = () => store.all('notices', asking).sort((a, b) => noticeAt(a) - noticeAt(b));
const radarName = () => (globalThis.__space() ? 'del Radar' : 'de Avisos');
const askBtnsN = (n) => `<div class="ck-ask"><button type="button" class="btn primary sm" data-act="nq.off" data-id="${n.id}">Sí, sacarlo</button><button type="button" class="btn ghost sm" data-act="nq.keep" data-id="${n.id}">Todavía no</button><button type="button" class="btn ghost sm" data-act="nq.later" data-id="${n.id}">Revisar mañana</button></div>`;
const askNotice = (n) => ({ ...corkItem({ d: n.date, i: noticeItem(n) }), t: `¿Sacar ${radarName()}? ${n.title}`, extra: askBtnsN(n) });
globalThis.__noticeAskCount = () => noticeAsks().length;
// Lo que Hoy no repite en la lista del día: por lo que ya se pregunta, lo que se dejó para mañana y lo que ya se sacó
globalThis.__noticeHide = () => new Set(store.all('notices', (n) => asking(n) || resting(n) || n.radarOff).map((n) => n.id));
globalThis.__noticeAskCard = () => noticeAsks().map((n) => `<div class="hint-card nq"><p><strong>¿Sacar ${radarName()}?</strong> ${esc(n.title)} <span class="muted small">${n.date === today() ? 'Hoy' : cap(fmtShort(n.date))}${n.time ? ` · ${n.time}` : ''}</span></p>${askBtnsN(n)}</div>`).join('');
reg({
  'nq.off'(el) { const snap = store.snapshot('notices', el.dataset.id); store.patch('notices', el.dataset.id, { radarOff: true }); toast('Fuera. Sigue apuntado en la Agenda.', { undo: () => store.restore('notices', snap) }); },
  // «Todavía no»: sigue a la vista. «Revisar mañana»: hoy se quita de en medio. En los dos casos, mañana pregunta otra vez
  'nq.keep'(el) { store.patch('notices', el.dataset.id, { askFrom: at(addDays(today(), 1), '00:00') }); toast('Ahí se queda. Mañana te lo vuelvo a preguntar.'); },
  'nq.later'(el) { const snap = store.snapshot('notices', el.dataset.id); store.patch('notices', el.dataset.id, { askFrom: at(addDays(today(), 1), '00:00'), restOn: today() }); toast('Hoy ya no sale. Mañana lo miramos.', { undo: () => store.restore('notices', snap) }); },
});

// «Ver en Radar» manda; en automático, las tareas solo si son importantes o de burocracia
const onRadar = (x) => {
  const v = x.ref?.radar;
  if (v === 'no') return false;
  if (x.kind === 'notice' && (x.ref.radarOff || resting(x.ref) || asking(x.ref))) return false;
  if (x.kind === 'task') return v === 'si' || !!(x.ref.important || x.ref.buro);
  return v === 'si' || (x.kind !== 'step' && BOARD_KINDS.includes(x.kind)) || (x.kind === 'health' && x.ref.sched === 'once');
};
// Lo que hay en cada día, de «from» a «to» días vista
function boardDays(from = 8, to = 30) {
  const out = [], pays = boardPays();
  for (let i = from; i <= (from === 8 ? 90 : to); i++) {
    const d = addDays(today(), i);
    let items;
    if (linked()) items = itemsForDate(d).filter((x) => !x.done && x.kind !== 'gente' && onRadar(x));
    else items = store.all('notices', (n) => n.date === d && !n.radarOff && !resting(n) && !asking(n)).map(noticeItem);
    // Lo que se dijo que «todavía no» sigue a la vista, aunque su día ya pasara
    if (i === 0) items.push(...store.all('notices', (n) => n.date < today() && askable(n) && !resting(n) && !asking(n)).map(noticeItem));
    items.push(...(globalThis.__gente?.board(d) || []));
    if (from === 0) items.push(...(globalThis.__caduca?.board(d) || []));
    for (const h of store.all('health', (h) => h.refill && h.active !== false)) {
      const a = addDays(h.refill, -(h.rBefore ?? 10)), z = addDays(h.refill, h.rAfter ?? 10), t = today();
      if (d === (a > t ? a : t) && z >= t) items.push({ key: `rf-${h.id}`, kind: 'health', ico: '🛍️', title: `Recoger medicación: ${h.title} (hasta el ${z.slice(8, 10)}/${z.slice(5, 7)})`, time: null, ref: h, emoji: '🛍️' });
    }
    // Los pagos salen aquí según tu recordatorio: el día o la semana, arriba; el mensual, abajo
    for (const p of pays) if (p.date === d && (from === 0 ? !p.monthly : (p.monthly || i > 7))) items.push(payItem(p));
    if (from === 8 && i > to) items = items.filter((x) => rdOf(x) === 'buro');
    if (items.length) out.push({ d, items });
  }
  return out;
}
const payItem = (p) => ({ key: `pay-${p.id}`, kind: 'payment', title: p.title, time: null, important: false, ref: p, emoji: '💶' });
const erisAsks = () => (globalThis.__modOn?.('gastos') && globalThis.__eris?.questions()) || [];
const boardCount = () => noticeAsks().length + erisAsks().length + boardDays().reduce((a, x) => a + x.items.length, 0) + boardDays(0, 7).reduce((a, x) => a + x.items.filter((i) => i.kind === 'gente' || (i.kind === 'payment' && !i.ref.done && !i.ref.daily && i.ref.due <= today())).length, 0);
// Pagos con recordatorio mensual: se ven todos juntos aunque toquen antes de 8 días
const monthlyPays = () => boardPays().filter((p) => p.monthly && p.date <= addDays(today(), 7));
// Cada pago lleva su «Hecho»; los diarios se quedan fijos y se vuelven a marcar al día siguiente
const payDone = (p) => (p.done ? `<div class="ck-ask"><button type="button" class="btn ghost sm" data-act="pay.undo" data-id="${esc(p.id)}">✓ Hecho hoy</button></div>` : `<div class="ck-ask"><button type="button" class="btn soft sm" data-act="pay.ok" data-id="${esc(p.id)}" aria-label="${esc(`Hecho: ${p.title}`)}">Hecho</button></div>`);
// Cada cosa de Avisos que se puede hacer antes lleva su «Hecho» (lo que solo pasa, como un evento o un examen, no)
const hecho = (attrs, title, label = 'Hecho') => `<div class="ck-ask"><button type="button" class="btn soft sm" ${attrs} aria-label="${esc(`${label}: ${title}`)}">${label}</button></div>`;
function doneBtn(d, i) {
  const r = i.ref, id = esc(r?.id || '');
  if (i.kind === 'payment') return payDone(r);
  if (i.kind === 'notice') return hecho(`data-act="av.done" data-kind="notice" data-id="${id}"`, i.title);
  if (i.kind === 'task') return hecho(`data-act="task.done" data-id="${id}"`, i.title);
  if (i.kind === 'step') return hecho(`data-act="av.done" data-kind="step" data-id="${id}" data-step="${esc(i.step.id)}"`, i.title);
  if (i.kind === 'plan') return hecho(r.amigos ? `data-act="fr.done" data-id="${id}"` : `data-act="av.done" data-kind="plan" data-id="${id}"`, i.title);
  if (i.kind === 'health' && i.key.startsWith('rf-')) return hecho(`data-act="av.done" data-kind="refill" data-id="${id}"`, i.title);
  if (i.kind === 'health') return hecho(`data-act="health.log" data-hid="${id}" data-time="${esc(i.time || '')}" data-date="${d}"`, i.title);
  if (i.kind === 'gente' && r.gk) return hecho(`data-act="gt.ok" data-id="${id}" data-k="${r.gk}" data-i="${esc(r.gi || '')}" data-d="${d}"`, i.title, 'Ya está 💛');
  return '';
}
reg({
  'av.done'(el) {
    const { kind, id, step } = el.dataset, col = { notice: 'notices', plan: 'plans', refill: 'health', step: 'tasks' }[kind], x = store.get(col, id);
    if (!x) return;
    if (kind === 'plan' && x.pair && globalThis.__pairDone?.(id)) return;
    const snap = store.snapshot(col, id);
    if (kind === 'step') { store.patch(col, id, { steps: x.steps.map((s) => (s.id === step ? { ...s, done: true } : s)) }); m_core.afterSteps(id); toast('Paso hecho.', { emoji: '👣', undo: () => store.restore(col, snap) }); return; }
    store.patch(col, id, kind === 'notice' ? { done: true, radarOff: true } : kind === 'plan' ? { done: true } : { refill: addDays(x.refill, Number(x.refillEvery) || 30) });
    toast(kind === 'refill' ? 'Recogida. Apunto la siguiente.' : 'Hecho. Una menos.', { emoji: '✅', undo: () => store.restore(col, snap) });
  },
});
// «¿Repasamos el presupuesto?» a principios de mes y «¿Has hecho este pago?» el último día
const askItem = (q) => (q.left
  ? { k: 'dinero', t: globalThis.__eris.leftText(q), w: '', act: 'data-act="nav" data-href="#/gastos/control"', extra: `<div class="ck-ask">${globalThis.__eris.leftBtns(q)}</div>` }
  : q.bote ? { k: 'dinero', t: globalThis.__eris.fundText(q), w: '', act: 'data-act="nav" data-href="#/gastos/misiones"', extra: `<div class="ck-ask">${globalThis.__eris.fundBtns()}</div>` }
  : q.review
  ? { k: 'dinero', t: `¿Confirmamos el presupuesto de ${globalThis.__eris.monthName(q.key)}?`, w: '', act: 'data-act="nav" data-href="#/gastos/control"', extra: `<div class="ck-ask"><button type="button" class="btn soft sm" data-act="nav" data-href="#/gastos/control">Abrir ${globalThis.__eris.on() ? 'Control' : 'el resumen'}</button></div>` }
  : { k: 'dinero', t: `¿Has hecho este pago? ${globalThis.__eris.nameOf(q.i)}, ${globalThis.__eris.money(q.i.unit)}`, w: '', act: `data-act="pay.edit" data-id="${esc(q.i.id)}"`, extra: `<div class="ck-ask">${globalThis.__eris.askBtns(q.i)}</div>` });

function openNotice(n = null, def = {}) {
  const v = n || { title: '', date: today(), time: '', notes: '', ...def };
  openSheet({
    title: n ? 'Editar aviso' : 'Nuevo aviso',
    body: `
      ${field('¿Qué quieres tener en el radar?', `<input name="title" required value="${esc(v.title)}" placeholder="Ej.: renovar el DNI, cumpleaños de Ana" ${n ? '' : 'autofocus'}>`)}
      <div class="grid2">
        ${field('Día', `<input type="date" name="date" required value="${esc(v.date || '')}">`)}
        ${field('Hora (opcional)', `<input type="time" name="time" value="${esc(v.time || '')}">`)}
      </div>
      ${field('Categoría', `<select name="cat">${rdOptions(v.cat || 'carta')}</select>`)}
      ${field('Notas', `<textarea name="notes" rows="2" placeholder="Opcional">${esc(v.notes || '')}</textarea>`)}
      <p class="muted small">Te lo recordaré una semana antes y el día anterior.</p>`,
    footer: n ? '<button type="button" class="btn ghost danger-text" data-act="notice.del">Borrar</button>' : '',
    onAction(act) {
      if (act === 'notice.del') {
        const snap = store.snapshot('notices', n.id);
        store.del('notices', n.id); closeSheet();
        toast('Aviso borrado.', { undo: () => store.restore('notices', snap) });
        return true;
      }
      return false;
    },
    onSubmit(o) {
      if (!o.title || !o.date) { toast('Falta el nombre o el día.'); return false; }
      const moved = n && (n.date !== o.date || (n.time || null) !== (o.time || null));
      store.put('notices', { ...(n || {}), ...(moved ? { done: false, radarOff: false } : {}), title: o.title, date: o.date, time: o.time || null, notes: o.notes || '', cat: o.cat || 'carta' });
      toast(n ? 'Cambios guardados.' : 'Aviso guardado.', { emoji: '📢' });
    },
  });
}

const CHANGELOG = [
  ['V3.7.0.0', 'La Estación (la cuenta común): ya no son solo facturas. Apunta cualquier pago, presupuesto o ingreso, y se ve como lo personal, por grupos y con lo que queda libre · Presupuesto conjunto: lo que suma lo previsto, o la cantidad que pongáis. A partir de ahí, cuánto pone cada parte: a medias, por porcentaje o según lo que gana cada uno (los sueldos no salen de tu dispositivo) · Lo que se paga una vez al año se va dejando poco a poco · Misiones prioritarias: un bote para tus pagos anuales, con una sola cantidad al mes. Se activa en los Ajustes de Mi dinero · Bitácora: lo tuyo y lo de la Estación, cada uno de su color, y puedes ver solo una parte · Ocio compartido: cada cual pone su valoración y se ven las dos · «Los próximos días con mi gente»: siete días justos, con el nombre de cada temática · En el menú, «Repetir en los próximos días».'],
  ['V3.6.0.0', 'Ocio: valora con 10 estrellas y con medias (7,5); en los Ajustes de Ocio puedes volver a 5 o a enteras, y lo ya valorado se pasa solo · Apunta con quién la viste: si compartes el ocio, a la otra persona también le sale, con tu nombre · Pega un enlace (TMDB, IMDb, Letterboxd, una librería…) y se rellenan los datos que falten y el cartel; si no está en ninguna base, el cartel se guarda en tu lista. También puedes poner una imagen tuya · Al buscar salen más resultados, y puedes añadir el año · «Pelis» pasa a ser «Películas» · «¿La vemos?»: «Ahora no» ya no las aparta un mes. Vuelven al elegir su género, en otra ronda o al día siguiente · Los planes están solo en Mi gente, con los que tenías sueltos en Ocio · Mi gente y Hoy: «Esta semana» es solo lo de esta semana; lo demás va en «Dentro de poco», con cuánto falta.'],
  ['V3.5.0.0', 'Ocio compartido: «¿La vemos?» Cada cual dice qué pelis le apetecen y salen las que os apetecen a los dos, por géneros · La cuenta común se planifica entre los dos, hasta 12 meses, y ya sale el % del sueldo · La compra: cuánto trae cada envase y a cómo sale el kilo, el litro o la unidad · Leer ticket: el botón se bloquea mientras lee · En la Espacial, «Escuadrón» en vez de «Constelación»'],
  ['V3.4.0.0', 'La compra: en «Comprar hoy» escribes directamente lo de hoy, o lo marcas, y la foto de la lista sale con un toque · Si no marcas nada, la foto es de toda la lista · Lo marcado para hoy lo veis los dos si compartís la compra · En la app de Android, la foto se guarda en la galería'],
  ['V3.3.0.0', 'Ocio: series, pelis, animes y videojuegos también se rellenan solos. Escribe el título, toca «Buscar cartel y datos» y elige: pone el cartel, el año y cuánto dura. En las series puedes apuntar la serie entera o una temporada, y te dice de qué va y en qué plataformas está en España. Lo que ya tenías escrito no se toca.'],
  ['V3.2.0.0', 'El faro te enseña la app: cinco primeros pasos y una Guía en Personalización · En Android, avisos que resisten aunque el móvil cierre la app, con una prueba para comprobarlo · Ocio: animes y videojuegos · Compra: quita cosas con la ✕ y elige qué no vuelves a comprar · Al empezar, la temática puede ser al azar'],
  ['V3.1.0.0', 'Tus libros, con portada: busca por el título y se rellenan solos el autor, el año y las páginas. Y «Configuración» pasa a llamarse «Personalización» y está en Hoy, junto a la Bandeja y el Cuaderno'],
  ['V3.0.0.0', 'BrainHouse 3: el widget te deja iniciar el día por la mañana y terminarlo por la noche, con sus preguntas. En Vidrieras, el unicornio en Mi espacio. Y adiós al último «App TDAH»'],
  ['V2.77.0.0', 'Dos widgets para la pantalla de inicio en la app de Android, con tu temática: «Ahora toca» y uno pequeño para apuntar o ir a Rescate'],
  ['V2.76.0.0', 'Con el fondo Vidrieras, cada ejercicio es un trozo de vidrio: el mes llena de color una ventana gótica y el año, un rosetón con un pétalo por mes'],
  ['V2.75.1.0', 'Clásica: la cabecera de Hoy lleva lo mismo que en las demás temáticas, también con Vidrieras: saludo arriba y, bajo el dibujo, la hora y lo que queda de día. La luz avanza sola con la pantalla abierta'],
  ['V2.75.0.0', 'La app ya tiene nombre: BrainHouse, el faro para tu cabeza. Logo nuevo arriba, en la pestaña, en la bienvenida y en la app de Android'],
  ['V2.74.0.0', 'Rescate: salvavidas nuevo, naranja y con un borde de luz que late, arriba al lado del nombre de la app'],
  ['V2.73.0.0', 'Lista para la app de Android: los avisos los da el propio móvil, aunque esté cerrada y sin internet'],
  ['V2.72.0.0', 'Espacial, nuevo por completo: tu nave en 3D en toda la app, la órbita de Hoy con amanecer, atardecer y aurora, un mundo distinto para cada módulo, y radar, cinturón, agujero negro y Estación con luz de verdad'],
  ['V2.71.0.0', 'Clásica: fondo «Vidrieras», con un animal fantástico en cada pantalla y una capilla en Hoy donde la luz se mueve con la hora. En Ajustes › Apariencia › Fondo'],
  ['V2.70.0.0', 'Presupuestos: se pueden repetir cada año en el mismo mes y elegir dónde cuenta cada cosa. Palabra clave también en la bandeja griega y espacial'],
  ['V2.69.2.0', 'Jardín: cada maceta de la Cesta de semillas lleva una palabra clave, que se puede cambiar'],
  ['V2.69.1.0', 'Mi semana, a semana vista: de hoy al mismo día de la que viene'],
  ['V2.69.0.0', 'Estudio: «Mi semana». Pon tus huecos y se llenan solos con lo que toca de cada tema, según tus pasos. Repasos y simulacros, comunes a todas las oposiciones'],
  ['V2.68.0.0', 'Estudio: como mucho 2 repasos al día (se cambia en sus Ajustes) · el temario, en desplegables: troncales, coincidentes y de una sola'],
  ['V2.67.0.0', 'Estudio: el Excel puede traer la columna «Estudiado» y sus repasos quedan programados'],
  ['V2.67.0.0', 'Avisos: «Hecho» en cada cosa que puedes adelantar · Estudio: botón «Ajustes» al final para quedarte solo con oposiciones'],
  ['V2.66.0.0', 'Estudio: modo oposiciones (se elige en Ajustes): temarios cruzados con TRONCAL y COINCIDENTE, ordenados por cuántas lo tienen y por peso'],
  ['V2.66.0.0', 'Perfil: la foto con icono ya no sale estirada · «Foto» o «Ambos» sin foto abren la galería'],
  ['V2.65.0.0', 'Estudio: páginas vigiladas. Pega la página de una convocatoria y, si hay algo nuevo, te llega una tarea «OPOS» (también en Radar)'],
  ['V2.65.0.0', 'Ejercicio: el año, en una sola imagen (toca y ves mes, actividad y tiempo) · el color dice si fue moderado o intenso'],
  ['V2.64.1.0', 'Presupuesto: una ✕ que quita de verdad, también lo antiguo, y «Este mes no» en el presupuesto del mes'],
  ['V2.64.0.0', 'Ejercicio en dibujos: manta de retales, sandalias sobre la isla y plantas'],
  ['V2.63.1.0', 'Los nombres normales se aplican a todos los menús'],
  ['V2.63.0.0', 'Eliges si el menú de abajo usa nombres de la temática o normales'],
  ['V2.62.0.1', 'El rincón sin efectos y sin el símbolo suelto'],
  ['V2.62.0.0', 'El rincón de lectura ilustrado, con tres luces'],
  ['V2.61.0.0', 'La escena de la Clásica, redibujada en acuarela · Avisos de la Clásica en corcho, sin elementos griegos'],
  ['V2.60.0.0', 'Margaritas en los avisos · Ventana con rincón de lectura en la Clásica'],
  ['V2.59.0.0', 'Barquitos en la Griega · Botón Copiar en las notas · Las notas son de texto salvo que marques Lista'],
  ['V2.58.0.0 MAR Y SEMILLAS', 'Cuadernos: arrastra una nota por su asa ⠿ a otro apartado'],
  ['V2.58.0.0 MAR Y SEMILLAS', 'Avisos: el aviso nuevo empieza con el día de hoy, y el mar y el semillero llegan hasta 30 días'],
  ['V2.58.0.0 MAR Y SEMILLAS', 'Pareja: los pasos van dentro de la tarjeta de su cita y salen a quien se encarga, aunque no tengan día'],
  ['V2.58.0.0 MAR Y SEMILLAS', 'Fichas: cumpleaños y aniversario se pueden guardar sin año o borrar'],
  ['V2.58.0.0 MAR Y SEMILLAS', 'Avisos: mar con las sandalias de Hermes (Griega) y semillero (Jardín), con palabras clave'],
  ['V2.57.0.0 LA COSTA DE ÍTACA', 'Temática nueva: Griega. Dioses, mar y olivos; de noche, constelaciones. El nombre de siempre, debajo de cada uno'],
  ['V2.57.0.0 LA COSTA DE ÍTACA', 'Una temática distinta cada día, al azar y sin repetir dos días seguidos. En Configuración › Apariencia eliges cuáles entran'],
  ['V2.57.0.0 LA COSTA DE ÍTACA', 'Arreglado: Avisos no se abría si una tarea importante había pasado sola a la Bandeja y luego se le ponía otro día'],
  ['V2.57.0.0 LA COSTA DE ÍTACA', 'Mi espacio: Bandeja, Cuadernos, Cronómetro y Archivo llevan debajo su nombre de siempre, en todas las temáticas'],
  ['V2.56.1.0 CADA COSA EN SU DÍA', 'Lo que caduca sale en Hogar y en Hoy solo el día que toca. Antes, una notificación tres días antes y, en Avisos, desde una semana antes'],
  ['V2.56.1.0 CADA COSA EN SU DÍA', '¿Dónde puse…? con botones (lo último, lo importante y cada habitación) en las tres temáticas'],
  ['V2.56.0.0 LA TRAVESÍA Y EL SEMILLERO', 'La nevera: ideas para gastar lo que caduca y ponerlo en el menú'],
  ['V2.56.0.0 LA TRAVESÍA Y EL SEMILLERO', 'Clásica: tu día es una travesía hasta Ítaca (cada isla, algo con hora) · Avisos, en la biblioteca del Olimpo · ¿Dónde puse…? con botones para lo último, lo importante y cada habitación'],
  ['V2.56.0.0 LA TRAVESÍA Y EL SEMILLERO', 'Jardín: las ideas de la Cesta de semillas crecen en su maceta · Tu gente: todos los recordatorios llevan «Ya está»'],
  ['V2.55.0.0 PAREJA, GRUPOS Y AYER', 'Pareja: los mensajitos, solo en su sitio · ideas con fecha y «Más detalles» · «Ya la hicimos», con día y una carita por persona: vuelven a salir con el tiempo si gustaron · numerar las citas (en Ajustes), con ideas especiales para las redondas · hitos · 30 ideas más'],
  ['V2.55.0.0 PAREJA, GRUPOS Y AYER', 'Mi gente: grupos (familia, trabajo…) para elegir rápido quién viene · los planes con amigos, en un solo botón, con lo ya hecho y con quién'],
  ['V2.55.0.0 PAREJA, GRUPOS Y AYER', 'Hoy: nada sale dos veces, «Ver ayer» para marcar lo que se olvidó y botón a tus muebles · «Otra» emoción, con tus palabras · Anclaje con enlaces · Tickets: varias capturas a la vez y los de Dia bien leídos · Avisos: al abrir, te dice lo que tocó mientras no estabas'],
  ['V2.54.2.0', 'Medicación con varias horas: si son la misma toma, al apuntarla ya no vuelve a salir ni a avisar ese día. La app te pregunta una vez si son la misma o tomas distintas'],
  ['V2.54.1.0', 'Radar y Avisos, con más calma: «Todo» ya no mezcla los pagos. Misión ERIS (o Mi dinero) va en su propio botón, con un número solo si hay algo que confirmar'],
  ['V2.54.0.0', '«¿Dónde puse…?»: si algo no aparece, te acompaño a buscarlo sitio a sitio, sin repetir y pudiendo parar · Al aparecer, se queda apuntado · «Se lo dejé a…», con la persona de Mi gente y un día para preguntarte si ha vuelto · Lo que tiene cada persona, también en su ficha'],
  ['V2.53.0.0', 'Módulo nuevo, «¿Dónde puse…?» (se activa en Configuración): una sola hoja para buscar y guardar, desde Hoy, Mi espacio, el «+» y Rescate · Entiende tildes, erratas y palabras parecidas, y aprende cómo llamas a cada cosa · Muebles con cajones, puertas y baldas, por habitaciones · «Terminar de rellenar más tarde», «Lo he movido» y «Recuérdamelo el…» · Cada cosa es tuya; si quieres, se comparte'],
  ['V2.52.0.0', 'Lo compartido sale en la lista de cada módulo, con su marca; Compartido queda solo para elegir con quién y qué · Mi gente: notas de cada persona, aniversarios y planes con amigos (ideas al azar, con quién y una sugerencia de vez en cuando) · Pareja vinculada con su ficha y vuestro aniversario a la vista · «Revisar mañana» en los avisos que preguntan · Las fechas se escriben bien con el teclado'],
  ['V2.51.0.0', 'Citas con pasos: día, hora y quién se encarga · Un sitio para los mensajitos enviados y recibidos, con «Dejar de enviarlo» o «Borrarlo del todo» · Radar y Avisos: varias categorías a la vez, o «Todo» y el dinero aparte (se elige en Ajustes) · Comprar medicación, con su propio icono · Revisar la despensa cada semana, 15 días o mes · Lo que caduca sale el día exacto · Fuera la pregunta de los rollos de papel'],
  ['V2.50.0.0', 'Mensajitos para un solo día y a su hora, con aviso y un corazoncito en Hoy · Misión ERIS con el menú general abajo y sus apartados arriba · Carta de navegación con su nombre entero · Deslizar en la Agenda cambia de mes · Mi dinero: borrar un mes o los presupuestos (preguntando antes), un año como máximo, lo que aportas a cada misión a la vista, tirar de misiones si un mes no llega y decidir qué hacer con lo que sobró'],
  ['V2.49.0.0', 'Buscador en la Agenda, Ciclo aparte de «Todo» y elegir qué sale · Autocuidado con lo próximo y botón de agua · Paso del día espacial con tu nave · Avisos a tu medida (hasta 3 meses antes) · Mensajitos en pareja · El Radar pregunta si ya puede quitar un aviso'],
  ['V2.48.2.0', 'La app en un solo archivo funciona también al abrirla en el móvil: arranca bien, puede sincronizar y compartir, y avisa si ahí no se guarda lo que apuntas'],
  ['V2.48.1.0', 'Al estrenar otro móvil puedes traer tus cosas desde la bienvenida, con tu código o con una copia: se conservan tus ajustes y tus espacios compartidos · La app se actualiza sola'],
  ['V2.48.0.0 CUADERNOS Y PAREJA', 'Notas en cuadernos con nombre, divididos en apartados; se puede compartir el cuaderno entero, un apartado o una sola nota · Pareja, dentro de Mi gente: ideas para citas, un sorteo por precio, tipo, sitio y tiempo, y lo elegido va a Planes y a la Agenda · Lo que comparten contigo sale en su sitio: la compra en Compra, los planes en Planes, las notas en Cuadernos'],
  ['V2.47.0.0 LLEGA LA PRIMAVERA', 'El Jardín, en toda la app y con un fondo nuevo: prado en flor, cerezo y cielo de acuarela (puedes dejarlo liso) · Espacial: Puente de mando, asteroides de roca en la Bandeja y un planeta para cada pantalla · Nueva tarea más corta: qué, cuándo y cuánto; el resto, en «Más detalles» · Un solo interruptor «Avisarme» para toda la tarea, también para sus pasos · Agenda con los filtros recogidos · Hogar sin tareas repetidas · Configuración en cinco grupos · Botones, tarjetas, pestañas y ventanas iguales en todas partes'],
  ['V2.46.0.0', 'Tres temáticas: clásica, espacial y la nueva Jardín · Paletas Bosque, Lavanda y Noche, con modo oscuro automático · En Hoy, todo lo del día · Cocina día a día · El botón + abre lo de cada pantalla · Botón atrás igual en toda la app'],
  ['V2.45.0.0', 'Reparto compartido corregido · Módulos activos al instalar · Este mes no y Cambiar tipo · Ahorro mensual · Recoger medicación · Destinos y misiones espaciales'],
  ['V2.44.0.0', 'Botón «Añadir producto» · Rollos de papel · Modificar y confirmar presupuesto · Lo previsto, solo del año y por grupos'],
  ['V2.43.0.0', 'Academia de astronautas · Subir Excel · Peso, nivel y prioridad de cada tema'],
  ['V2.42.0.1', 'Corregido el error al abrir la app'],
  ['V2.42.0.0', 'Los tickets aprenden tus correcciones y cotejan la lista · Diseño espacial de Bodega de víveres'],
  ['V2.41.0.0', 'Compra en 3 pestañas · Comparación de precios · Comidas hechas fuera del menú · Ciclo solo con su botón'],
  ['V2.40.0.0', 'Menú con autocompletado · Recetas por categorías · Despensa por sitios, con buscador'],
  ['V2.39.0.0', 'Categorías en avisos · Burocracia en la clásica · El puntito solo sale con novedades · Avisos a las 15h y 21h'],
  ['V2.38.0.0', 'Burocracia avisa en el Radar con 3 meses'],
  ['V2.37.0.0', 'Burocracia en el Radar · «Ver en Radar» en tareas y eventos · Las tareas importantes entran solas'],
  ['V2.36.0.0', 'Radar con categorías de colores, filtro y palabra clave en cada punto'],
  ['V2.35.0.0', 'Agenda con el mes arriba y lista, horas o semana debajo · Radar con puntos que se tocan'],
  ['V2.34.0.0', 'Carta de navegación y Radar con diseño espacial · Ciclo menstrual y relaciones en la vista mensual'],
  ['V2.33.0.0', 'Temática espacial: Puente de mando con tu nave, barra nueva y Mi Nave'],
  ['V2.32.0.0', 'Mi espacio espacial · Entrenamiento de astronauta en su propia zona · Ciclo menstrual · Una toma marcada no vuelve a avisar · Tu símbolo privado queda predeterminado'],
  ['V2.31.0.0', 'Salud ordenada: lo de hoy primero y el resto en tarjetas · Ciclo con sus síntomas, aparte de los demás · Enfermería en la temática espacial'],
  ['V2.30.0.0', 'Temática clásica o espacial en Configuración · Ejercicio: lista en la clásica, Entrenamiento de astronauta en la espacial'],
  ['V2.29.0.0', 'Ejercicio vive ahora dentro de Salud'],
  ['V2.28.0.0', 'Simulador: aplica los cambios solo a este mes o también a los siguientes'],
  ['V2.27.0.0', 'Simulador: juega con tus presupuestos y mira el gráfico antes de guardar'],
  ['V2.26.0.0', 'El Radar te propone apartar poquito a poco para los pagos que no son de cada mes'],
  ['V2.25.0.0', 'Los presupuestos anuales aparecen cuando empiezan a contar · Nuevo icono de la Estación en Misión ERIS'],
  ['V2.24.0.0', 'Qué significa Misión ERIS · Cubrir un presupuesto con combustible · Lo que ya había en el bote · Nombres y avatares en la Estación'],
  ['V2.23.0.0', 'Misión ERIS: Gravedad con su agujero negro · Nuevo Hangar para personalizar tu nave'],
  ['V2.22.0.0', 'Misión ERIS: la Estación estrena diseño, con su base espacial y el fondo común'],
  ['V2.21.0.0', 'Misión ERIS: Radar con pantalla de seguimiento · Misiones con planetas, cohetes y tu galaxia conquistada'],
  ['V2.20.0.0', 'Misión ERIS: la Bitácora estrena diseño espacial'],
  ['V2.19.0.0', 'Tu mes empieza cuando tú elijas · Presupuestos anuales · Energía solar · Escudo protector · Facturas compartidas'],
  ['V2.18.0.0', 'Misión ERIS: Centro de Control con cielo estrellado, nave y anillo de combustible · Barra propia de Misión ERIS'],
  ['V2.17.0.0', 'Despensa editable · Bandeja en ventana · Notas desde la tarea · Spotify en el cronómetro · Recetas compartidas · Medicación · Sin productos repetidos'],
  ['V2.16.0.0 MISIÓN ERIS COMPLETA', 'Seis pantallas: Control, Bitácora, Radar, Misiones, La Estación y Gravedad (con el tema apagado, «Mi dinero») · Pagos que se repiten cada día, semana, quincena o mes, con «Hecho» en Avisos · «¿Repasamos el presupuesto?» y «¿Has hecho este pago?» · Al leer un ticket eliges si reflejarlo entero o en parte · Misiones unidas a Objetivos y Proyectos · Todo se añade desde el botón +'],
  ['V2.15.0.0 MISIÓN ERIS 1', 'Centro de Control con tus gastos y presupuestos variables · Tema Misión ERIS o «Mi dinero»'],
  ['V2.14.0.0 RECUPERADO', '«¿Cada cuánto?» unificado en Hogar y Salud · Desprogramar tareas de casa · Compartir pide los dos nombres y las tareas muestran cada persona'],
  ['V2.13.0.0 ESTADÍSTICAS DE DESPENSA', 'Lo que más compras, cuánto te dura, gasto y caducados · «Toca reponer» en Hoy, Compra y Despensa cuando se acerca el día'],
  ['V2.12.0.0 TICKET DE COMPRA', '«Comprar hoy» crea un ticket para guardar o compartir · La lista de la compra con forma de cuaderno · Monedas por hábitos a los 7, 30 y 100 días'],
  ['V2.11.0.0 NEVERA Y COLORES', 'La nevera: nuevo nombre para menú, recetas, despensa y compra · Cuatro fondos para el menú y tres para la app (en Configuración) · Colores por categoría en Hoy, Agenda y Avisos'],
  ['V2.10.1.0 CUADERNO', 'La nota mantiene forma de cuaderno mientras escribes · Etiquetas propias para las notas · Índice en forma de cuaderno · El + grande del Cuaderno crea una nota'],
  ['V2.10.0.0 MONEDAS', 'Las monedas llegan a quien hizo la tarea aunque la marque otra persona · Menú, recetas, despensa y compra editables también desde tu lado de Compartido'],
  ['V2.9.0.0 TURNOS', 'Al hacer una tarea de casa se confirma quién, cuánto tardó y cuánto costó · Turnos en equipo · Quién hace qué y sugerencia de reasignar cada 6 meses'],
  ['V2.8.0.0 AGENDA Y MENÚ', 'Etiquetas de recetas, varios platos por comida y varios días a la vez · Tarea o evento en el + de Agenda · Semana desde hoy · Notas ligadas a tareas y con forma de cuaderno · Botón Atrás'],
  ['V2.7.0.0 CORCHO', 'Tablón y Avisos en un corcho, con etiqueta y color por tipo (toca una para filtrar) y las notas arriba'],
  ['V2.6.10.0 CUADERNO', 'Las notas se comparten solo una a una, eligiendo con quién · Fuera «Elegir uno a uno» · Quien edita elige cada cuánto se repite una tarea nueva'],
  ['V2.6.9.0 TABLÓN', 'Tablón compartido al estilo de Avisos · Marcar comidas como hechas y descontar de la despensa · Cantidad con unidades · Quien edita puede crear notas y tareas'],
  ['V2.6.8.0 COMPARTIR', 'Compartido con pestañas (Tablón, Menú y despensa, Recetas, Lista de la compra, Gastos, Cuaderno) y Ajustes desplegable con todos los interruptores · Ocio en minutos · Menú desde hoy hasta el mismo día de la semana que viene'],
  ['V2.6.7.0 OCIO', 'Estadísticas de Ocio por mes o año: cine o casa, plataformas, lo terminado y lo mejor valorado · En Hogar puedes abrir y modificar las tareas de hoy desde Próximas'],
  ['V2.6.6.0 CASA Y GASTOS', 'Tareas del hogar con pasos, desglosados en Hogar, Hoy y Agenda · «¿Quién la hace?»: yo, otra persona o En equipo · Gastos: categorías nuevas con emoji, fuera las etiquetas, «Domiciliado», gastos sueltos sin presupuesto y monedero solo con Ahorro · Ajustes con el mismo diseño en todos los módulos'],
  ['V2.6.0.0 AVISOS Y MI GENTE', 'Avisos tiene una zona «Esta semana» (los 10 primeros en grande) y debajo de 8 a 30 días, con los pagos según tu recordatorio · Módulo «Mi gente»: cumpleaños, cosas que quieres tener presentes y «me gustaría llamar o escribir», en Hoy, calendario y Avisos, sin notificaciones · Actívalo en Configuración'],
  ['V2.5.5.0 GASTOS Y CASA', 'El botón «Hecho» de las notificaciones ya sale y marca la tarea, el paso o el recordatorio de salud · Gastos compartidos: con quién, cómo se reparte, quién ha pagado y pestaña «Cuentas» con lo que debes y te deben · Tipo de pago, etiquetas y «Cada cuánto» en chips · Si un gasto termina, se crea la tarea «Anular» · Hogar: «Próximas tareas de casa» y «Todas las tareas de casa»'],
  ['V2.4.7.0 COMPARTIR', 'Mi espacio → Compartido: crea un espacio con un código de editor y otro de lector · Comparte notas y tareas del hogar una a una, y la compra y la despensa enteras · Estilo sobrio repasado'],
  ['V2.4.6.1 DIFICULTAD Y MONEDAS', '«¿Cuánto te cuesta?» (Poco, Algo, Mucho, Muchísimo) sustituye a la dificultad y a «Auto» · Las monedas suman el tiempo dedicado y lo que te cuesta · 100 monedas = 1 diamante (solo de monedas a diamantes) · Cumpleaños: 1 diamante · Proyectos y objetivos: 10 monedas por tarea o hito'],
  ['V2.4.6.0 SINCRONIZAR', 'Bienvenida con tres puntos de partida (Lo mínimo, A mi ritmo, Quiero todo) · Cuatro rutinas pequeñas con 5 pasos cada una que se desbloquean de uno en uno (cuando cumples 5 de los últimos 7 días, te pregunto «¿Añadimos algo nuevo?»; el primer paso nunca se salta, los demás se pueden cambiar) · Una rutina te enseña las tareas esenciales y otra te pide, durante 5 a 7 días, una cosa para tu Anclaje · «Hoy solo el primer paso» y «Saltar hoy» · Al terminar el día: «¡Enhorabuena por construir una rutina!» y monedas (tantas como pasos tengan tus rutinas activas, una vez al día, sin avisar antes) · En «A mi ritmo», cada semana se te ofrece un módulo nuevo, descartable · Ajustes en Configuración > Rutinas pequeñas'],
  ['V2.4.3.4 SOBRIO Y GESTOS', 'Agenda con gestos: desliza a izquierda o derecha para pasar al día, la semana o el mes siguiente o anterior (en Lista y Horas, de día en día; en Semana, de semana en semana; en Mes, de mes en mes), con las flechas del teclado en el ordenador · Estilo más sobrio en todos los módulos: botones de cabecera suaves, hora «Sin hora» más discreta, formularios cuidados y sin textos de versión sueltos'],
  ['V2.4.3.3 LÍNEAS EN TODAS PARTES', 'Los iconos de línea son lo predeterminado en toda la app: se quitan los emojis de pestañas, categorías, títulos y pantallas vacías (se mantienen las caras de ánimo, los avatares y las monedas) · Se puede volver a los emojis en Configuración > Apariencia · En Mi espacio, «Crecer» pasa a llamarse «Construir»'],
  ['V2.4.3.2 MI ESPACIO', 'Mi espacio reorganizado: accesos rápidos arriba (Bandeja, Cronómetro, Archivo), un resumen de una línea de lo pendiente y los módulos en tres bloques («Día a día», «Crecer» y «Para mí») con filas compactas que muestran su estado real'],
  ['V2.4.3.1 DISEÑO SOBRIO', 'Barra superior más limpia (el nombre se oculta en pantallas estrechas y los botones se compactan) · Iconos de línea por defecto, y se quitan los emojis sueltos de botones, avisos y títulos (los de ánimo se mantienen) · Títulos más ligeros y grandes, más aire entre tarjetas, sombras y bordes más suaves, avisos en tono neutro con una barra de color · Se puede volver a los emojis en Configuración > Apariencia'],
  ['V2.4.3.0 ENERGÍA Y RESCATE', 'La app gira en torno a tu energía: Alta (todo en una lista), Media (urgentes y esenciales primero, el resto plegado, con semáforo) y Ahorro de batería (solo esenciales, calendario, comidas de hoy y cosas amables, con botón de salida siempre visible) · Botón de energía y de Rescate en la barra superior de todas las pantallas · Al subir de energía te pregunto cómo estás (y lo guardo) · Tarea nueva para hoy: «¿urgente o puede esperar a mañana?» · Si olvidaste cerrar el día, las tareas atrasadas pasan a la Bandeja con aviso · «Más» pasa a llamarse «Mi espacio» · Rescate nuevo: Descanso sin culpa (temporizador de 10 min, suma 1 moneda y puntos de descanso), Vaciar la cabeza (al Cuaderno, con etiqueta para el psicólogo/psiquiatra), Palabras de ánimo (30 frases) · Notas: etiqueta y casilla «compartible» · Ayuda y mejoras en Configuración'],
  ['V2.4.2.3 AGENDA: LISTA, MES Y URGENTE', 'Interruptor «Urgente 🚨» en las tareas (sale primero en el semáforo, donde solo se confirma) · Los pasos con fecha salen siempre en Hoy («Pasos de hoy»), Lista, Horas, Semana y Mes, aunque la tarjeta no tenga fecha · Un solo interruptor de avisos de pasos por tarjeta · En Lista, lo hecho baja a un desplegable («Hoy has hecho X cosas») donde se puede desmarcar · Botón 📋 para copiar una tarea a otros días · «Todos activos» para los módulos en Configuración · Vista Mes con botones para elegir qué mostrar (Todo, Esenciales, Eventos, Bloques, Tareas, Hábitos; combinables salvo Todo)'],
  ['V2.4.2.2 AGENDA: PASOS', 'Pasos sugeridos por palabras clave (16 reglas editables, con las tuyas y interruptores en Ajustes de Agenda; sin coincidencia, ideas generales) · Añadir sugerencias uno a uno o todos de golpe · Pasos con casilla y programables (día, hora y aviso opcional); los programados salen en la Agenda a su hora · En Lista, chip «☑ 1/4 pasos» que despliega los pasos dentro de la tarjeta con campo «Añadir un paso…» · «¿Sugerir pasos?» en modo enfoque · Corregido: al editar una tarea ya no se pierde el día asignado a cada paso'],
  ['V2.4.2.1 RECETARIO Y CUADERNO DE NOTAS', 'Recetas conectadas con Menú, Despensa y Compra (al añadir una receta al menú, lo que falta o no alcanza pasa solo a la compra) · Compra con supermercados editables, precio aproximado y recuerdo del súper y precio habituales de cada producto · Menú con Desayuno, Almuerzo, Comida, Merienda y Cena · Despensa por ubicación (nevera, alacena, congelador) con traslados confirmados, reparto de raciones al cocinar y «Quizás también quieras comprar…» · tarea semanal para tirar lo caducado (sin avisos diarios) · Cuaderno de notas en Bandeja: texto y listas, enlaces, recordatorio para revisar, nota fijada, índice alfabético, búsqueda, relación con proyectos, objetivos y bloqueos de días, y descarga en .txt'],
  ['V2.4.2 MISCELÁNEA', 'Gamificación activada por defecto con regalos de bienvenida (+10 monedas por instalar, +10 por rellenar el perfil y +15 por hacer tus 3 primeras tareas) · +12 diamantes el día de tu cumpleaños · «Mi espacio de juego» ya no muestra la tabla de lo que se paga y se quita «Espacio exterior» · Novedades en Avisos como desplegable con las 3 últimas'],
  ['V2.4.1.9 CONFIGURACIÓN Y MODO AHORRO', '«Ajustes» pasa a llamarse «Configuración» (con botón para activar o quitar cada módulo; por defecto solo Agenda y Gamificación) · los ajustes de cada módulo van abajo en su pantalla · modo ahorro: el día se reinicia a la hora de inicio del día, no a las 00:00 · en modo básico se ven los eventos, citas y exámenes de hoy · en modo ahorro sigue el aviso de «Terminar el día» pero no el de «Inicio del día» · perfil: fecha de nacimiento en vez de edad y avatar Foto / Icono / Ambos'],
  ['V2.4.1.8 HOY Y MODO BÁSICO', 'Inicio del día: energía y «¿Has descansado bien?» · Terminar el día: 5 caras con su emoción, comida (8 respuestas) y «¿Estás muy cansada ahora?» · quitadas las preguntas sí/no personalizadas · el modo básico es ahora una sola pantalla (como Inicio) con acceso solo a Agenda (esenciales y eventos), Salud (recordatorios), Cronómetro, Anclaje, Ejercicio anual y Tienda · al activarlo te ofrezco un anclaje · con más de 3 esenciales sugiero «Lo urgente manda» · en modo básico solo suenan los avisos de salud, eventos y esenciales.'],
  ['V2.4.1.7 HOY', 'Quitados «¿Cómo vas hoy?» y «¿Dormiste bien?» de la pantalla de Hoy (ahora viven en los botones de inicio y fin del día) · «Inicio del día»: energía, preguntas del día (sueño…) y «¿Estás muy cansada ahora?» · «Terminar el día»: 5 caras con emoción, descanso y «¿Has comido bien hoy?» · Estadísticas: añadir a mano los días que se pasaron, ánimo en 5 caras y patrones con cansancio y comidas · recordatorios de iniciar y terminar el día con hora y ON/OFF en Ajustes.'],
  ['V2.4.1.6 HOY', 'Botón «Inicio del día» (eliges tu energía) y botón «Terminar el día» (cómo ha ido, si has descansado bien y ánimo con 5 caras, con la emoción predominante de cada valoración) · el cierre del modo básico y el de los días de Rescate usan el mismo formulario.'],
  ['V2.4.1.5 RESCATE', 'Houston: la tarea se propone y el cronómetro solo arranca al pulsar «Empezar» (así puedes cambiarla sin que cuente el tiempo) · Ahorro de batería: la app pasa al modo básico, muestra solo tus mínimos esenciales y, al terminarlos, sugiere anclaje o terminar el día por hoy.'],
  ['V2.4.1.4 AGENDA', 'Copiar bloques fijos y huecos útiles desde uno ya hecho (📋 Copiar) · el hueco útil ya no lleva textura de puntos · la fecha de arriba a la izquierda en Agenda es un poco más grande.'],
  ['V2.4.1.3 AGENDA', 'Los bloques pasan a llamarse «Bloque fijo» (trabajo, sin tareas) y «Hueco útil» (trayectos, con tareas) · en tareas de varios días puedes mover cada paso a otro día con ◀ ▶ · las tareas de varios días ya hechas se ven en todos sus días.'],
  ['V2.4.1.2 AGENDA', 'Selector de fecha más pequeño · Ajustes de Agenda con más espacio y vistas a la derecha · ciclo y relaciones solo en el calendario menstrual · fecha de inicio en bloques · tareas de varios días visibles cada día con sus pasos · puntos de textura más separados.'],
  ['V2.4.1.1 AGENDA', 'Navegación con símbolos (< HOY > >> >>> >>>> >>>>>) · prioridad +1 al cambiar de día · fecha de fin en tareas y eventos · Ajustes de Agenda desplegables con vistas activables · Semana según tu día de inicio · bloques con calendario para fechas, transporte automático de ida y vuelta y textura de puntos en Horas · asignar tareas y proyectos a bloques utilizables.'],
  ['V2.4.1', 'Novedades en Avisos · Agenda con Ayer, Mañana, Próxima semana, Próximo mes y Próximo año · máximo 4 tareas por vista con «Ver más» · reordenar tareas arrastrando · bloqueo de días (mudanza, viaje, examen, descanso) con desplazamiento automático · planificación automática de viajes (se activa en Ajustes).'],
  ['V2.4', 'Gastos: botón «Gasto del día» siempre visible · gestor de categorías · gráfico en Personal y Hogar · ingresos con fecha · monederos con movimientos de 3 meses, fecha por mes o día y vínculo con casilla.'],
  ['V2.3', 'Gastos: categorías con colores, monedas por categoría y gastos de fecha variable.'],
  ['V2.2', 'Gastos: Planificación, confirmación de movimientos, monederos de ahorro y números rojos.'],
];
const linkedNow = () => store.settings.linkBoard !== false;
globalThis.__avisosSet = () => { const linked = linkedNow; return globalThis.__setSec('Avisos y Agenda', `<label class="toggle board-switch"><input type="checkbox" data-change="board.link" ${linked() ? 'checked' : ''}><span class="switch"></span>
        <span class="toggle-text">Avisos y Agenda se reflejan<small>${linked() ? 'Aquí ves también lo de tu agenda, y tus avisos aparecen en ella.' : 'Separados: aquí solo ves tus avisos y la agenda no los muestra.'}</small></span></label>`) + globalThis.__setSec('Filtrar por categorías', `<div class="chips">${[['cats', 'Varias a la vez'], ['dos', `«Todo» y «${esc(globalThis.__eris.name())}»`]].map(([v, l]) => { const on = (store.settings.rdMode === 'dos' ? 'dos' : 'cats') === v; return `<button type="button" class="chip-btn ${on ? 'on' : ''}" aria-pressed="${on}" data-act="rd.mode" data-v="${v}">${l}</button>`; }).join('')}</div><small class="hint">${store.settings.rdMode === 'dos' ? `Solo esos dos botones${rdSplit() ? '' : '. Ahora ese módulo está desactivado'}.` : `Marca las que quieras ver juntas. ${rdSplit() ? `«Todo» son todas menos ${esc(globalThis.__eris.name())}, que va en su propio botón.` : '«Todo» las quita todas.'}`}</small>`) + globalThis.__setSec('Radar', `<label class="toggle"><input type="checkbox" data-change="rd.notif" ${store.settings.rdNotify !== false ? 'checked' : ''}><span class="switch"></span><span class="toggle-text">Notificaciones a las 15h y 21h<small>Si hay avisos nuevos sin mirar. Necesita las notificaciones permitidas y la app abierta o en segundo plano.</small></span></label>`) + globalThis.__setSec('Con la app cerrada', `<p class="small muted">Avisos con la app cerrada: <strong>${store.getLocal('push') ? 'activados en este móvil' : 'sin activar'}</strong>${store.getLocal('pushErr') ? ` · ${esc(store.getLocal('pushErr'))}` : ''}</p>
      <button class="btn primary sm" data-act="${MOVIL ? 'av.open' : 'set.push'}">${MOVIL ? 'Que los avisos suenen' : store.getLocal('push') ? 'Volver a conectar' : 'Activar avisos con la app cerrada'}</button>`); };
const novedades = () => `<details class="card" ${globalThis.__newsOpen ? 'open' : ''} ontoggle="globalThis.__newsOpen=this.open"><summary class="section-title">🆕 Novedades</summary>${CHANGELOG.slice(0, 3).map(([v, t], i) => `<details ${i === 0 ? 'open' : ''}><summary><strong>${v}</strong></summary><p class="small">${esc(t)}</p></details>`).join('')}</details>`;
const catOf = (kind, ref) => {
  if (kind === 'task' || kind === 'step') return { hogar: 'hogar', estudio: 'estudio', salud: 'salud', ocio: 'plan' }[ref?.area] || 'tarea';
  return { chore: 'hogar', event: 'evento', cal: 'evento', shared: ref?.c === 'plans' ? 'plan' : 'evento', study: 'estudio', exam: 'estudio', review: 'estudio', health: 'salud', payment: 'pago', plan: 'plan', notice: 'aviso', caduca: 'hogar', gente: ref?.cumple ? 'cumple' : 'gente' }[kind] || 'aviso';
};
const CK = { buro: ['Burocracia', '#8c6d46'], hogar: ['Hogar', '#b4573c'], estudio: ['Estudio', '#4f46b8'], tarea: ['Tarea', '#3f8f63'], evento: ['Evento', '#3f73c4'], plan: ['Ocio', '#8560bd'], pago: ['Pago', '#d08a1e'], cumple: ['Cumple', '#d35d8c'], salud: ['Salud', '#23959a'], gente: ['Gente', '#8a6d3b'], aviso: ['Aviso', '#6b7280'], nota: ['Nota', '#c2a011'], get dinero() { return [globalThis.__eris.name(), '#5b47d6']; } };
// El dinero va siempre en su propio botón (V2.54.1): mezclado con lo demás, confirmar pagos agobiaba.
// En Ajustes se elige si al lado de «Todo» salen las demás categorías (varias a la vez) o solo esos dos botones
const rdSplit = () => !!globalThis.__modOn?.('gastos');
const rdTwo = () => store.settings.rdMode === 'dos' && rdSplit();
const rdPick = () => (rdSplit() && store.getLocal('rdTwo') === 'dinero' ? 'dinero' : 'todo');
// El número del botón: solo lo que hay que confirmar ya, no lo que está por venir
const toConfirm = () => erisAsks().length + boardPays().filter((p) => !p.done && !p.daily && p.due <= today() && rdOf(payItem(p)) === 'eris').length;
const rdClear = () => { for (const k of ['ckCats', 'ckShare', 'rdCats']) store.setLocal(k, [], { silent: true }); };
// Marcarlas todas es lo mismo que «Todo»: como mucho, una menos de las que hay
function rdToggle(key, v, all) {
  const cur = store.getLocal(key, []).filter((k) => all.includes(k)), next = !v ? [] : cur.includes(v) ? cur.filter((k) => k !== v) : [...cur, v];
  store.setLocal(key, next.length >= all.length ? [] : next, { silent: true }); store.setLocal('rdTwo', 'todo', { silent: true }); store.emit({ ui: true });
}
reg({
  'rd.two'(el) { const v = el.dataset.v; rdClear(); store.setLocal('rdTwo', v === 'dinero' && rdPick() === 'dinero' ? 'todo' : v, { silent: true }); rdSel = ''; store.emit({ ui: true }); },
  'rd.mode'(el) { store.setSettings({ rdMode: el.dataset.v }); globalThis.__reopenSet('avisos'); },
});
globalThis.__cat = (kind, ref) => { const k = catOf(kind, ref); return `--cat:${CK[k][1]}`; };
globalThis.__catName = (kind, ref) => CK[catOf(kind, ref)][0];
globalThis.__cork = (secs, key = 'ckShare') => {
  const split = key === 'ckCats' && rdSplit(), two = split && rdTwo(), eris = split && rdPick() === 'dinero', isM = (i) => split && (i.k === 'pago' || i.k === 'dinero');
  const types = [...new Set(secs.flatMap((x) => x.items).filter((i) => !isM(i)).map((i) => i.k))];
  const f = two || eris ? [] : store.getLocal(key, []).filter((k) => types.includes(k)), ok = (i) => isM(i) === eris && (!f.length || f.includes(i.k)), n = split ? toConfirm() : 0;
  const tag = (on, c, act, v, l) => `<button type="button" class="${on ? 'on' : ''}" aria-pressed="${on}" ${c ? `style="--c:${c}"` : ''} ${act} data-v="${v}">${c ? '<i></i>' : ''}${l}</button>`;
  // En la clásica, las categorías de Avisos son libros de un estante (29b_olimpo.js)
  const ol = key === 'ckCats' && globalThis.__skin() === 'griega';
  const books = () => m_olimpo.shelf([{ k: 'todo', on: !f.length && !eris, act: 'data-act="cork.f" data-v=""', label: 'Todo' },
    ...(split ? [{ k: 'dinero', on: eris, c: CK.dinero[1], act: 'data-act="rd.two" data-v="dinero"', label: m_names.plain('gastos') || CK.dinero[0], n, aria: n ? `${CK.dinero[0]}, ${n} por confirmar` : '' }] : []),
    ...(two || types.length < 2 ? [] : types.map((k) => ({ k, on: f.includes(k), c: CK[k][1], act: `data-act="cork.f" data-key="${key}" data-all="${types.join(',')}" data-v="${k}"`, label: CK[k][0] })))]);
  const tags = !split && types.length < 2 ? '' : ol ? books() : tag(!f.length && !eris, '', 'data-act="cork.f"', '', 'Todo') + (split ? tag(eris, CK.dinero[1], `data-act="rd.two"${n ? ` aria-label="${esc(CK.dinero[0])}, ${n} por confirmar"` : ''}`, 'dinero', `${esc(CK.dinero[0])}${n ? ` · ${n}` : ''}`) : '')
    + (two || types.length < 2 ? '' : types.map((k) => tag(f.includes(k), CK[k][1], `data-act="cork.f" data-key="${key}" data-all="${types.join(',')}"`, k, CK[k][0])).join(''));
  const card = (i) => `<div class="ck-n ${i.k === 'nota' ? 'post' : ''}" style="--c:${CK[i.k][1]}"><${i.act ? `button type="button" ${i.act}` : 'div'} class="ck-b"><span class="ck-t">${i.tag || CK[i.k][0]}</span>${i.w ? `<span class="ck-w">${esc(i.w)}</span>` : ''}<strong>${i.ico ? `<span data-noemo>${i.ico}</span> ` : ''}${esc(i.t)}</strong></${i.act ? 'button' : 'div'}>${i.extra || ''}</div>`;
  const body = secs.map((x) => { const l = x.items.filter(ok); return l.length ? `<section class="ck-sec"><h3>${x.h}</h3><div class="ck-grid ${x.small ? 'sm' : ''}">${l.map(card).join('')}</div></section>` : ''; }).join('');
  if (ol) return `<div class="ol">${tags}<div class="ol-page">${m_olimpo.epigraph(eris ? ['dinero'] : f)}<div class="ck">${body || '<section class="ck-sec"><h3>Todo despejado</h3></section>'}</div></div></div>`;
  return `<div class="ck-tags" role="group" aria-label="Categorías">${tags}</div><div class="ck">${body || '<section class="ck-sec"><h3>Todo despejado</h3></section>'}</div>`;
};
reg({ 'cork.f'(el) { const { v, key, all } = el.dataset; if (v) rdToggle(key, v, all.split(',')); else { rdClear(); store.setLocal('rdTwo', 'todo', { silent: true }); store.emit({ ui: true }); } } });
// Si un aviso viene con algún dato raro, sale sencillo: uno solo nunca puede dejar sin ver los demás
const corkItem = (x) => { try { return corkCard(x); } catch (e) { console.error(e); return { k: 'aviso', ico: '', t: String(x.i?.title || 'Aviso'), w: '', extra: '', act: 'data-act="nav" data-href="#/agenda"' }; } };
const corkCard = ({ d, i }) => ({
  k: rdSet(i) ? { eris: 'pago', estudio: 'estudio', carta: 'evento', trip: 'gente', salud: 'salud', ocio: 'plan', buro: 'buro' }[rdSet(i)] : catOf(i.kind, i.ref),
  ico: i.ico || (i.kind === 'health' ? i.emoji : ''), t: i.title, w: `${i.kind === 'payment' && i.ref.late ? `Desde el ${fmtShort(i.ref.due)}` : d === today() ? 'Hoy' : d === addDays(today(), 1) ? 'Mañana' : cap(fmtShort(d))}${i.time ? ` · ${i.time}` : ''}${i.ref?.rep && i.kind === 'payment' ? ` · ${i.ref.rep}` : ''}`,
  extra: i.kind === 'caduca' ? globalThis.__caduca.boardBtn(i.ref) : doneBtn(d, i),
  act: i.kind === 'caduca' ? globalThis.__caduca.boardAct(i.ref) : i.kind === 'payment' ? `data-act="pay.edit" data-id="${esc(i.ref.id)}"` : i.kind === 'gente' ? `data-act="nav" data-href="#/gente/${i.ref.id}"` : i.kind === 'task' || i.kind === 'step' ? `data-act="task.edit" data-id="${i.ref.id}"` : i.kind === 'event' ? `data-act="event.edit" data-id="${i.ref.id}"` : i.kind === 'notice' ? `data-act="notice.edit" data-id="${i.ref.id}"` : i.kind === 'plan' ? `data-act="plan.edit" data-id="${i.ref.id}"` : i.kind === 'shared' && i.ref.can ? `data-act="sh.item2" data-s="${i.ref.sid}" data-c="${i.ref.c}" data-id="${i.ref.id}"` : 'data-act="nav" data-href="#/agenda"',
});
let rdSel = '';
reg({ 'rd.sel'(el) { rdSel = rdSel === el.dataset.k ? '' : el.dataset.k; store.emit({ ui: true }); } });
const rdRow = (c) => `<div class="rd-row" ${c.c ? `style="border-left:4px solid ${c.c};padding-left:10px"` : ''}><${c.act ? `button type="button" ${c.act}` : 'div'} class="rd-b">${c.w || c.n ? `<small>${esc([c.n, c.w].filter(Boolean).join(', '))}</small>` : ''}<strong>${c.ico ? `<span data-noemo>${c.ico}</span> ` : ''}${esc(c.t)}</strong></${c.act ? 'button' : 'div'}>${c.extra || ''}</div>`;
const RD = [['eris', 'Misión ERIS', '#ffc24d', 'gastos'], ['estudio', 'Academia espacial', '#6fe3ff', 'estudio'], ['carta', 'Carta', '#a98bff', 'agenda'], ['trip', 'Tripulación', '#ff79b4', 'gente'], ['salud', 'Enfermería', '#6ff0a5', 'salud'], ['buro', 'Burocracia', '#e3c9a3', 'agenda'], ['ocio', 'Ocio', '#ff8a5c', 'ocio']];
// Una categoría que ya no existe no cuenta («cocina» estuvo solo en la V2.56.0)
const rdSet = (i) => { const c = i.kind === 'notice' ? i.ref?.cat : store.settings.rdCats?.[rdKey(i)]; return RD.some(([k]) => k === c) ? c : i.ref?.buro ? 'buro' : i.ref?.opos ? 'estudio' : ''; };
const rdOf = (i) => rdSet(i) || ({ payment: 'eris', study: 'estudio', exam: 'estudio', review: 'estudio', gente: 'trip', health: 'salud', plan: 'ocio' }[i.kind] || 'carta');
const rdKey = (i) => `${i.kind}:${i.ref?.id || i.title}`;
const rdWord = (i) => store.settings.rdKw?.[rdKey(i)] || m_semillero.word({ title: i.title });
const RD_PLAIN = { eris: 'Gastos', estudio: 'Estudio', carta: 'Agenda', trip: 'Mi gente', salud: 'Salud' };
const rdName = (c) => (globalThis.__space() ? c[1] : RD_PLAIN[c[0]] || c[1]);
const rdOptions = (cur) => RD.filter((c) => c[0] === cur || c[0] === 'buro' || globalThis.__modOn(c[3])).map((c) => `<option value="${c[0]}" ${c[0] === cur ? 'selected' : ''}>${rdName(c)}</option>`).join('');
const rdSelect = (i) => `<label class="rd-kw">Categoría <select data-change="rd.setcat" data-kind="${i.kind}" data-id="${esc(i.ref?.id || '')}" data-k="${esc(rdKey(i))}">${rdOptions(rdOf(i))}</select></label>`;
const rdCard = (x) => { const c = corkItem(x); return { ...c, extra: (c.extra || '') + rdSelect(x.i) }; };
const rdTint = (i, c) => { const r = RD.find((k) => k[0] === c); return { ...i, c: r[2], n: rdName(r) }; };
regChange({ 'rd.setcat'(el) { const d = el.dataset; if (d.kind === 'notice') store.patch('notices', d.id, { cat: el.value }); else store.setSettings({ rdCats: { ...(store.settings.rdCats || {}), [d.k]: el.value } }); toast('Categoría cambiada.'); }, 'rd.notif'(el) { store.setSettings({ rdNotify: el.checked }); } });
// Puntito: solo si hay algo a 7 días o menos que aún no has visto
const rdLoad = () => { try { return JSON.parse(localStorage.getItem('tdah.rdSeen')) || {}; } catch { return {}; } };
function rdState(active) {
  const now = Date.now(), old = rdLoad(), map = {};
  const keys = [...boardDays(0, 7).flatMap(({ d, items }) => items.filter((i) => !i.done && !i.ref?.done).map((i) => `${rdKey(i)}:${d}`)), ...monthlyPays().filter((p) => !p.done).map((p) => `payment:${p.id}:${p.date}`), ...erisAsks().map((q) => `ask:${q.left || q.bote ? `${q.left ? 'left' : 'bote'}-${q.key}` : q.review ? q.key : q.i.id}`), ...noticeAsks().map((n) => `nq:${n.id}:${n.date}`)];
  keys.forEach((k) => { map[k] = old[k] || { t: now }; if (active === 'avisos') map[k].v = 1; });
  try { localStorage.setItem('tdah.rdSeen', JSON.stringify(map)); } catch {}
  return map;
}
globalThis.__rdDot = (active) => Object.values(rdState(active)).some((x) => !x.v);
// Notificaciones de lo que sigue sin ver: a las 15h y a las 21h
globalThis.__rdTick = async () => {
  const map = rdState(location.hash.startsWith('#/avisos') && !document.hidden ? 'avisos' : ''), h = new Date().getHours();
  if (h < 15 || store.settings.rdNotify === false || globalThis.Notification?.permission !== 'granted') return;
  const slot = h >= 21 ? 'b' : 'a', limit = new Date().setHours(h >= 21 ? 21 : 15, 0, 0, 0);
  const due = Object.values(map).filter((x) => !x.v && !x[slot] && x.t < limit);
  if (!due.length) return;
  due.forEach((x) => { x[slot] = 1; });
  try { localStorage.setItem('tdah.rdSeen', JSON.stringify(map)); } catch {}
  const title = globalThis.__space() ? '📡 Radar' : 'Avisos', opts = { body: `Tienes ${plural(due.length, 'aviso nuevo', 'avisos nuevos')} sin mirar.`, tag: 'radar', data: { url: '#/avisos' } };
  try { const r = await SW?.getRegistration(); if (r) await r.showNotification(title, opts); else new Notification(title, opts).onclick = () => { window.focus(); location.hash = '#/avisos'; }; } catch {}
};
const rdCats = () => RD.filter((c) => globalThis.__modOn(c[3]));
reg({ 'rd.cat'(el) { rdSel = ''; rdToggle('rdCats', el.dataset.v, rdCats().map((c) => c[0]).filter((k) => k !== 'eris')); } });
regChange({ 'rd.kw'(el) { store.setSettings({ rdKw: { ...(store.settings.rdKw || {}), [el.dataset.k]: el.value.trim().slice(0, 14) } }); } });
const SANDAL = '<svg class="rd-boat" viewBox="0 0 40 32" aria-hidden="true"><path d="M20 2v20" stroke="#5c3b1c" stroke-width="2"/><path d="M22 4q13 7 12 15H22z" fill="#fff" stroke="#5c3b1c"/><path d="M18 8Q9 12 7 19h11z" fill="var(--cat)" stroke="#5c3b1c"/><path d="M3 22h34q-4 9-12 9H14q-8 0-11-9z" fill="#a9743f" stroke="#5c3b1c"/></svg>';
const seed = (day) => `<svg viewBox="0 0 32 32" aria-hidden="true">${day <= 0 ? `<path d="M16 30V17" stroke="#3c6e47" stroke-width="2.5"/>${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<ellipse cx="16" cy="6" rx="2.6" ry="6.5" fill="var(--cat)" stroke="#fff" stroke-width=".8" transform="rotate(${a} 16 13)"/>`).join('')}<circle cx="16" cy="13" r="4.5" fill="#f6b91f" stroke="#8a5a10"/>` : day < 4 ? '<path d="M16 28V15" stroke="#3c6e47" stroke-width="3"/><path d="M16 18Q4 19 4 8q11-1 12 10zM16 15q0-11 12-10 0 11-12 10z" fill="#7fb069" stroke="#3c6e47"/><circle cx="16" cy="28" r="3.5" fill="var(--cat)"/>' : '<path d="M16 9q10 9 6 17-6 7-12 0-4-8 6-17z" fill="#c99a5b" stroke="var(--cat)" stroke-width="2.5"/>'}</svg>`;
function radarSpace(week, days, month, kind = '') {
  const split = rdSplit(), two = rdTwo(), eris = rdPick() === 'dinero', cats = rdCats().filter((c) => c[0] !== 'eris'), f = two || eris ? [] : store.getLocal('rdCats', []).filter((k) => cats.some((c) => c[0] === k)), ok = (k) => (split && (k === 'eris') !== eris ? false : !f.length || f.includes(k));
  const id = (x) => `${rdKey(x.i)}:${x.d}`, pool = kind ? [...store.all('notices', (n) => !n.radarOff && asking(n)).map((n) => ({ d: n.date, i: noticeItem(n) })), ...week, ...days.filter((x) => x.d <= addDays(today(), 30)).flatMap((x) => x.items.map((i) => ({ d: x.d, i })))] : week, shown = pool.filter((x) => ok(rdOf(x.i))), sel = shown.find((x) => id(x) === rdSel);
  const col = (i) => RD.find((c) => c[0] === rdOf(i))[2];
  const dist = (x) => Math.max(0, Math.min(30, Math.round((new Date(x.d) - new Date(today())) / 864e5)));
  const scene = () => shown.map((x, n) => { const day = dist(x), left = [22, 68, 45, 84, 33, 57, 76, 16][n % 8], top = (day <= 7 ? 80 - day * 5.5 : 41.5 - (day - 7) * 1.35) + (Math.floor(n / 8) % 2) * 4 + (n % 3) * 1.5; return `<button type="button" class="${x === sel ? 'on' : ''}" data-act="rd.sel" data-k="${esc(id(x))}" aria-label="${esc(x.i.title)}" aria-pressed="${x === sel}" style="--cat:${col(x.i)};left:${left}%;top:${top}%">${kind === 'sea' ? SANDAL : seed(day)}<span>${esc(rdWord(x.i))}</span></button>`; }).join('');
  const space = () =>  shown.map((x, n) => { const r = 8 + Math.max(0, Math.min(7, Math.round((new Date(x.d) - new Date(today())) / 864e5))) * 4.6, a = n * 2.4; return `<button type="button" class="${x === sel ? 'on' : ''}" data-act="rd.sel" data-k="${esc(id(x))}" aria-label="${esc(x.i.title)}" aria-pressed="${x === sel}" style="--cat:${col(x.i)};left:${50 + r * Math.cos(a)}%;top:${50 + r * Math.sin(a)}%"><span>${esc(rdWord(x.i))}</span></button>`; }).join('');

  const sec = (h, l) => (l.length ? `<section class="rd-sec"><h3>${h}</h3>${l.map(rdRow).join('')}</section>` : '');
  const paid = new Set(week.filter((x) => x.i.kind === 'payment').map((x) => x.i.ref.id));
  const chip = (on, act, k, l, c, aria = '') => `<button type="button" class="chip-btn ${on ? 'on' : ''}" data-act="${act}" data-v="${k}" aria-pressed="${on}"${aria ? ` aria-label="${aria}"` : ''}><i style="background:${c}"></i>${l}</button>`;
  const n = split ? toConfirm() : 0;
  const tabsRd = chip(!f.length && !eris, 'rd.cat', '', 'Todo', '#f3f1ff') + (split ? chip(eris, 'rd.two', 'dinero', `${kind ? rdName(RD[0]) : RD[0][1]}${n ? ` · ${n}` : ''}`, RD[0][2], n ? `${RD[0][1]}, ${n} por confirmar` : '') : '')
    + (two ? '' : cats.map((r) => chip(f.includes(r[0]), 'rd.cat', r[0], kind ? rdName(r) : r[1], r[2])).join(''));
  return `<figure class="rd"><div class="${kind ? `rx-map` : 'rd-scope'}">${kind ? `<i class="rx-l" style="top:80%">Hoy</i><i class="rx-l" style="top:41%">1 semana</i><i class="rx-l" style="top:10%">1 mes</i>${scene()}` : `${[[2, 17.2], [4, 26.4], [6, 35.6]].map(([d, r]) => `<i class="rd-day" style="left:${50 - r * .866}%;top:${50 - r * .5}%">${d} días</i>`).join('')}<span class="rd-me">${m_espacio.nave()}</span>${space()}`}</div><figcaption>${shown.length ? (sel ? '' : kind === 'sea' ? 'Barquitos: cuanto más cerca de la orilla, antes llega.' : kind ? 'Semilla: aún queda. Brote: en pocos días. Flor: hoy.' : 'Toca un punto para ver qué es. Los del centro llegan antes.') : kind === 'sea' ? 'Mar en calma los próximos 30 días.' : kind ? 'Nada sembrado para los próximos 30 días.' : 'Sin señales en los próximos 7 días.'}</figcaption></figure>
    <div class="chips rd-tabs" role="group" aria-label="Categorías">${tabsRd}</div>
    <div aria-live="polite">${sel ? `<div class="rd-pick">${rdRow(corkItem(sel))}${rdSelect(sel.i)}<label class="rd-kw">Palabra clave <input data-change="rd.kw" data-k="${esc(rdKey(sel.i))}" value="${esc(rdWord(sel.i))}" maxlength="14"></label></div>` : ''}</div>
    ${sec('¿Lo sacamos?', noticeAsks().map(askNotice))}
    ${ok('eris') ? sec('Te pregunto', erisAsks().map((q) => rdTint(askItem(q), 'eris'))) + sec('Pagos del mes', month.filter((p) => !paid.has(p.id)).map((p) => rdTint(corkItem({ d: p.date, i: payItem(p) }), rdOf(payItem(p))))) : ''}${sec('Más adelante', days.flatMap((x) => x.items.filter((i) => ok(rdOf(i))).map((i) => rdTint(corkItem({ d: x.d, i }), rdOf(i)))))}`;
}
const Avisos = {
  title: 'Avisos',
  render() {
    const week = boardDays(0, 7).flatMap(({ d, items }) => items.map((i) => ({ d, i })));
    const days = boardDays();
    const month = monthlyPays();
    return `
      <header class="page-head">
        <div><p class="eyebrow">Del ${fmtShort(today())} al ${fmtShort(addDays(today(), 30))}</p><h1>${icon('avisos')} Avisos</h1></div>
        <button class="btn soft sm" data-act="notice.new">+ Aviso</button>
      </header>
      ${globalThis.__space() ? radarSpace(week, days, month) : globalThis.__greek() || globalThis.__garden() ? `<div class="rx rx-${globalThis.__greek() ? 'sea' : 'garden'}">${radarSpace(week, days, month, globalThis.__greek() ? 'sea' : 'garden')}</div>` : globalThis.__cork([
        { h: 'Te pregunto', items: [...noticeAsks().map(askNotice), ...erisAsks().map(askItem)] },
        { h: 'Esta semana', items: week.map(rdCard) },
        { h: 'Pagos del mes', small: true, items: month.map((p) => rdCard({ d: p.date, i: payItem(p) })) },
        { h: 'Más adelante', small: true, items: days.flatMap((x) => x.items.map((i) => rdCard({ d: x.d, i }))) },
      ], 'ckCats')}
      ${novedades()}
`;
  },
};

// ---------- Perfil ----------
const AVATARS = ['🙂', '😊', '🦊', '🐱', '🐶', '🦉', '🌸', '🌿', '🌙', '⭐', '🔥', '🎧'];
const photo = () => { try { return localStorage.getItem('tdah.avatar'); } catch { return null; } };
function avatarHTML(cls = '') {
  const p = photo();
  const s = store.settings;
  const mode = (s.avatarMode || 'auto') === 'auto' ? (p ? 'photo' : 'icon') : s.avatarMode;
  const emo = esc(s.avatar || '🙂');
  if (mode === 'both' && p) return `<span class="avatar-combo"><img class="avatar-img ${cls}" src="${p}" alt=""><span class="avatar-badge">${emo}</span></span>`;
  if (mode !== 'icon' && p) return `<img class="avatar-img ${cls}" src="${p}" alt="">`;
  return `<span class="avatar-emo ${cls}">${emo}</span>`;
}

const Perfil = {
  title: 'Perfil',
  render() {
    const s = store.settings;
    return `
      <header class="page-head"><div><h1>Perfil</h1></div></header>
      <section class="card profile-card">
        <div class="profile-avatar">${avatarHTML('xl')}</div>
        <div class="field"><label for="prof-name">¿Cómo te llamo?</label>
          <input id="prof-name" value="${esc(s.name)}" data-change="set.field" data-k="name" placeholder="Tu nombre"></div>
        <p class="label">Tu icono</p>
        <div class="avatar-grid">${AVATARS.map((a) => `<button type="button" class="avatar-opt ${(s.avatar || '🙂') === a ? 'on' : ''}" data-act="prof.emoji" data-v="${a}" aria-label="Icono ${a}">${a}</button>`).join('')}</div>
        <div class="quick-row">
          <label class="btn soft sm file-btn">Usar una foto<input type="file" accept="image/*" hidden data-change="prof.photo"></label>
          ${photo() ? '<button type="button" class="btn ghost sm" data-act="prof.photoDel">Quitar la foto</button>' : ''}
        </div>
        <p class="muted small">La foto se queda solo en este dispositivo.</p>
      </section>
      ${m_views_health.aboutCard()}`;
  },
};

reg({
  'notice.new'(el) { openNotice(null, el?.dataset?.date ? { date: el.dataset.date } : {}); },
  'notice.edit'(el) { const n = store.get('notices', el.dataset.id); if (n) openNotice(n); },
  'prof.emoji'(el) { try { localStorage.removeItem('tdah.avatar'); } catch {} store.setSettings({ avatar: el.dataset.v }); },
  'prof.photoDel'() { try { localStorage.removeItem('tdah.avatar'); } catch {} store.emit({ local: 'avatar' }); },
});
regChange({
  'board.link'(el) { store.setSettings({ linkBoard: el.checked }); },
  async 'prof.photo'(el) {
    const f = el.files?.[0];
    if (!f) return;
    try {
      const data = await compressImage(f, 256, 0.85);
      try { localStorage.setItem('tdah.avatar', data); } catch { toast('La imagen es demasiado grande.'); return; }
      store.emit({ local: 'avatar' });
      if (el.dataset.mode) store.setSettings({ avatarMode: el.dataset.mode });
      toast('Foto guardada.', { emoji: '📷' });
    } catch { toast('No se pudo leer la imagen.'); }
  },
});
return { Avisos, Perfil, boardCount, avatarHTML };
})();

